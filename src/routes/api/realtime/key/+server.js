import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

/** @type {import('./$types').RequestHandler} */
export async function POST({ request }) {
	const debugInfo = {
		timestamp: new Date().toISOString(),
		step: '',
		details: {}
	};

	try {
		// 환경 변수 확인 - 여러 소스에서 시도
		debugInfo.step = '환경 변수 확인';
		
		// 방법 1: $env/dynamic/private
		let OPENAI_API_KEY = env.OPENAI_API_KEY;
		let source1 = '$env/dynamic/private';
		
		// 방법 2: process.env
		if (!OPENAI_API_KEY) {
			OPENAI_API_KEY = process.env.OPENAI_API_KEY;
			source1 = 'process.env';
		}
		
		// 방법 3: Vite의 import.meta.env (서버 사이드에서는 작동하지 않을 수 있음)
		if (!OPENAI_API_KEY && typeof import.meta !== 'undefined' && import.meta.env) {
			OPENAI_API_KEY = import.meta.env.OPENAI_API_KEY || import.meta.env.VITE_OPENAI_API_KEY;
			if (OPENAI_API_KEY) source1 = 'import.meta.env';
		}
		
		// 방법 4: .env 파일 직접 읽기 (최후의 수단)
		if (!OPENAI_API_KEY) {
			try {
				const envPath = join(process.cwd(), '.env');
				debugInfo.details.envFileCheck = {
					path: envPath,
					exists: existsSync(envPath)
				};
				
				if (existsSync(envPath)) {
					const envFile = readFileSync(envPath, 'utf-8');
					const envLines = envFile.split('\n');
					
					debugInfo.details.envFileContent = {
						lineCount: envLines.length,
						hasOpenAILine: envLines.some(line => line.includes('OPENAI_API_KEY'))
					};
					
					for (const line of envLines) {
						const trimmed = line.trim();
						if (trimmed && !trimmed.startsWith('#')) {
							const [key, ...valueParts] = trimmed.split('=');
							const trimmedKey = key.trim();
							if (trimmedKey === 'OPENAI_API_KEY') {
								OPENAI_API_KEY = valueParts.join('=').trim();
								// 따옴표 제거
								if ((OPENAI_API_KEY.startsWith('"') && OPENAI_API_KEY.endsWith('"')) ||
								    (OPENAI_API_KEY.startsWith("'") && OPENAI_API_KEY.endsWith("'"))) {
									OPENAI_API_KEY = OPENAI_API_KEY.slice(1, -1);
								}
								// 공백 제거
								OPENAI_API_KEY = OPENAI_API_KEY.trim();
								source1 = '.env file (direct read)';
								break;
							}
						}
					}
				}
			} catch (fileError) {
				debugInfo.details.envFileReadError = {
					message: fileError.message,
					code: fileError.code,
					name: fileError.name
				};
			}
		}
		
		// 모든 환경 변수 키 확인 (디버깅용, 실제 값은 표시하지 않음)
		const allEnvKeys = Object.keys(process.env).filter(key => 
			key.includes('OPENAI') || key.includes('API') || key.includes('KEY')
		);
		
		debugInfo.details = {
			envKeyExists: !!env.OPENAI_API_KEY,
			processEnvKeyExists: !!process.env.OPENAI_API_KEY,
			importMetaEnvExists: typeof import.meta !== 'undefined' && !!import.meta.env?.OPENAI_API_KEY,
			keyLength: OPENAI_API_KEY ? OPENAI_API_KEY.length : 0,
			keyPrefix: OPENAI_API_KEY ? OPENAI_API_KEY.substring(0, 7) + '...' : '없음',
			source: source1,
			allEnvKeys: allEnvKeys,
			cwd: process.cwd(),
			nodeEnv: process.env.NODE_ENV,
			// 추가 디버깅 정보
			envObjectKeys: Object.keys(env).slice(0, 10), // 처음 10개만
			processEnvSample: Object.keys(process.env).slice(0, 10) // 처음 10개만
		};
		
		if (!OPENAI_API_KEY) {
			console.error('OPENAI_API_KEY is not set', debugInfo);
			return json(
				{ 
					error: 'OPENAI_API_KEY 환경 변수가 설정되지 않았습니다. .env 파일을 확인하세요.',
					debug: debugInfo,
					hint: '서버를 재시작했는지 확인하세요. .env 파일이 프로젝트 루트에 있고 OPENAI_API_KEY=sk-... 형식으로 작성되어 있는지 확인하세요.'
				},
				{ status: 500 }
			);
		}

		// 요청 본문에서 세션 설정 가져오기 (선택사항)
		debugInfo.step = '요청 본문 파싱';
		const body = await request.json().catch((err) => {
			debugInfo.details.parseError = err.message;
			return {};
		});
		
		debugInfo.details.requestBody = {
			hasVoice: !!body.voice,
			hasLowLatency: body.lowLatency !== undefined,
			lowLatency: body.lowLatency,
			hasInstructions: !!body.instructions
		};
		
		// Ephemeral key 생성을 위한 세션 설정
		// Realtime API GA 버전: client_secrets 엔드포인트는 최소한의 설정만 지원
		const sessionConfig = {
			session: {
				type: "realtime",
				model: body.model || "gpt-realtime",
				audio: {
					output: { 
						voice: body.voice || "alloy", // alloy, echo, fable, onyx, nova, shimmer
					},
				},
				instructions: body.instructions || `You are a friendly English conversation tutor. 
Help the user practice English by having natural conversations. 
Speak clearly and at a moderate pace. 
Provide gentle corrections when needed.
Keep the conversation engaging and fun.`,
			},
		};

		// OpenAI API 호출
		debugInfo.step = 'OpenAI API 호출';
		debugInfo.details.apiRequest = {
			url: 'https://api.openai.com/v1/realtime/client_secrets',
			method: 'POST',
			hasAuthHeader: true,
			configKeys: Object.keys(sessionConfig.session)
		};

		const response = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
			method: 'POST',
			headers: {
				'Authorization': `Bearer ${OPENAI_API_KEY}`,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(sessionConfig),
		});

		debugInfo.details.apiResponse = {
			status: response.status,
			statusText: response.statusText,
			ok: response.ok,
			headers: Object.fromEntries(response.headers.entries())
		};

		if (!response.ok) {
			const errorText = await response.text();
			let errorData;
			try {
				errorData = JSON.parse(errorText);
			} catch {
				errorData = { raw: errorText };
			}
			
			debugInfo.details.apiError = errorData;
			console.error('OpenAI API error:', response.status, errorText);
			
			return json(
				{ 
					error: `OpenAI API 오류 (${response.status}): ${errorData.error?.message || errorText}`,
					debug: debugInfo,
					apiError: errorData
				},
				{ status: response.status }
			);
		}

		const data = await response.json();
		debugInfo.step = '성공';
		debugInfo.details.success = {
			hasClientSecret: !!data.value,
			hasSessionId: !!data.id
		};
		
		return json({ 
			clientSecret: data.value,
			sessionId: data.id,
			debug: debugInfo
		});
	} catch (error) {
		debugInfo.step = '예외 발생';
		debugInfo.details.exception = {
			name: error.name,
			message: error.message,
			stack: error.stack?.split('\n').slice(0, 5) // 스택의 처음 5줄만
		};
		
		console.error('Error creating client secret:', error, debugInfo);
		return json(
			{ 
				error: error.message || 'Failed to create client secret',
				debug: debugInfo,
				stack: error.stack
			},
			{ status: 500 }
		);
	}
}

