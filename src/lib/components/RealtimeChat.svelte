<script>
	import { createEventDispatcher, onMount } from 'svelte';
	
	const dispatch = createEventDispatcher();
	
	let RealtimeAgent, RealtimeSession;
	let realtimeSession = null;
	let isRealtimeMode = false;
	let isRealtimeConnected = false;
	let realtimeError = null;
	let debugInfo = null;
	let showDebug = false;
	let showTranscript = true;
	let conversationTranscript = []; // 대화 기록 저장

	// Realtime Agents SDK 동적 로드
	onMount(async () => {
		try {
			const agentsModule = await import('@openai/agents-realtime');
			RealtimeAgent = agentsModule.RealtimeAgent;
			RealtimeSession = agentsModule.RealtimeSession;
		} catch (error) {
			console.warn('Realtime Agents SDK not available:', error);
			realtimeError = 'Realtime SDK를 로드할 수 없습니다. 패키지가 설치되었는지 확인하세요.';
		}
	});

	async function startRealtimeConversation() {
		if (!RealtimeAgent || !RealtimeSession) {
			realtimeError = 'Realtime SDK를 로드할 수 없습니다. 패키지가 설치되었는지 확인하세요.';
			return;
		}

		// 이미 연결되어 있거나 세션이 있으면 먼저 정리
		if (realtimeSession || isRealtimeConnected) {
			console.log('[DEBUG] 기존 세션 정리 중...');
			await stopRealtimeConversation();
			// 정리 후 잠시 대기
			await new Promise(resolve => setTimeout(resolve, 500));
		}

		try {
			realtimeError = null;
			debugInfo = null;
			isRealtimeConnected = false;

			console.log('[DEBUG] Realtime 연결 시작', {
				hasExistingSession: !!realtimeSession,
				timestamp: new Date().toISOString()
			});

			const requestBody = {
				voice: 'alloy',
				instructions: `You are a friendly English conversation tutor. 
Help the user practice English by having natural conversations. 
Speak clearly and at a moderate pace. 
Provide gentle corrections when needed.
Keep the conversation engaging and fun.`
			};

			console.log('[DEBUG] API 요청 전송', {
				url: '/api/realtime/key',
				method: 'POST',
				body: requestBody
			});

			const response = await fetch('/api/realtime/key', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(requestBody)
			});

			console.log('[DEBUG] API 응답 받음', {
				status: response.status,
				statusText: response.statusText,
				ok: response.ok,
				headers: Object.fromEntries(response.headers.entries())
			});

			const responseData = await response.json();
			console.log('[DEBUG] 응답 데이터', responseData);

			if (!response.ok) {
				debugInfo = responseData.debug || null;
				const errorMessage = responseData.error || 'Failed to get client secret';
				const apiError = responseData.apiError;
				
				console.error('[DEBUG] API 오류 상세', {
					status: response.status,
					error: errorMessage,
					debug: debugInfo,
					apiError: apiError
				});
				
				throw new Error(errorMessage);
			}

			debugInfo = responseData.debug || null;
			const { clientSecret } = responseData;
			
			if (!clientSecret) {
				throw new Error('Client secret이 응답에 포함되지 않았습니다.');
			}

			console.log('[DEBUG] Client secret 받음', {
				hasClientSecret: !!clientSecret,
				secretLength: clientSecret.length,
				secretPrefix: clientSecret.substring(0, 10) + '...'
			});

			const agent = new RealtimeAgent({
				name: "English Tutor",
				instructions: `You are a friendly English conversation tutor. 
Help the user practice English by having natural conversations. 
Speak clearly and at a moderate pace. 
Provide gentle corrections when needed.
Keep the conversation engaging and fun.`,
			});

			// 기존 세션이 있으면 완전히 정리
			if (realtimeSession) {
				try {
					await realtimeSession.disconnect();
				} catch (e) {
					console.warn('[DEBUG] 기존 세션 정리 중 오류 (무시):', e);
				}
				realtimeSession = null;
			}

			// 새 세션 생성
			realtimeSession = new RealtimeSession(agent);
			
			// 대화 기록 초기화
			conversationTranscript = [];
			
			// 오디오 중복 재생 방지를 위한 이벤트 리스너
			realtimeSession.on('error', (error) => {
				console.error('[DEBUG] Realtime 세션 오류:', error);
				realtimeError = `세션 오류: ${error.message || error}`;
			});

			// 대화 이벤트 리스너 추가
			realtimeSession.on('conversation.item.created', (event) => {
				console.log('[DEBUG] 대화 항목 생성:', event);
			});

			// 사용자 입력 (음성 → 텍스트) 이벤트
			realtimeSession.on('conversation.item.input_audio_transcription.completed', (event) => {
				console.log('[DEBUG] 사용자 음성 전사 완료:', event);
				if (event.item && event.item.transcript) {
					const userMessage = {
						type: 'user',
						text: event.item.transcript,
						timestamp: new Date().toISOString()
					};
					conversationTranscript = [...conversationTranscript, userMessage];
					console.log('[DEBUG] 사용자 메시지 추가:', userMessage);
				}
			});

			// AI 응답 텍스트 (델타)
			realtimeSession.on('conversation.item.output_text.delta', (event) => {
				console.log('[DEBUG] AI 응답 델타:', event);
				// 델타는 실시간 업데이트용이므로 여기서는 로그만
			});

			// AI 응답 텍스트 완료
			realtimeSession.on('conversation.item.output_text.done', (event) => {
				console.log('[DEBUG] AI 응답 완료:', event);
				if (event.item && event.item.text) {
					const aiMessage = {
						type: 'ai',
						text: event.item.text,
						timestamp: new Date().toISOString()
					};
					conversationTranscript = [...conversationTranscript, aiMessage];
					console.log('[DEBUG] AI 메시지 추가:', aiMessage);
				}
			});

			// 대화 항목 추가 이벤트 (대체 방법)
			realtimeSession.on('conversation.item.added', (event) => {
				console.log('[DEBUG] 대화 항목 추가:', event);
				if (event.item) {
					if (event.item.type === 'input_audio_transcription' && event.item.transcript) {
						const userMessage = {
							type: 'user',
							text: event.item.transcript,
							timestamp: new Date().toISOString()
						};
						conversationTranscript = [...conversationTranscript, userMessage];
					} else if (event.item.type === 'output_text' && event.item.text) {
						const aiMessage = {
							type: 'ai',
							text: event.item.text,
							timestamp: new Date().toISOString()
						};
						conversationTranscript = [...conversationTranscript, aiMessage];
					}
				}
			});

			// 연결
			await realtimeSession.connect({
				apiKey: clientSecret,
			});

			console.log('[DEBUG] Realtime 세션 연결 완료');

			isRealtimeConnected = true;
			isRealtimeMode = true;
			dispatch('connected');

		} catch (error) {
			console.error('[DEBUG] Realtime 연결 실패', {
				error: error.message,
				stack: error.stack,
				debug: debugInfo
			});
			
			realtimeError = error.message || '연결 실패';
			isRealtimeConnected = false;
			dispatch('error', { message: realtimeError, debug: debugInfo });
		}
	}

	async function stopRealtimeConversation() {
		try {
			console.log('[DEBUG] 연결 종료 시작', {
				hasSession: !!realtimeSession,
				isConnected: isRealtimeConnected
			});

			// 상태를 먼저 업데이트하여 중복 연결 방지
			isRealtimeConnected = false;
			isRealtimeMode = false;

			if (realtimeSession) {
				try {
					// 모든 이벤트 리스너 제거
					realtimeSession.removeAllListeners?.();
					
					await realtimeSession.disconnect();
					console.log('[DEBUG] 세션 연결 해제 완료');
				} catch (disconnectError) {
					console.warn('[DEBUG] disconnect() 오류 (무시하고 계속):', disconnectError);
				} finally {
					realtimeSession = null;
				}
			}
			
			realtimeError = null;
			
			console.log('[DEBUG] 상태 업데이트 완료', {
				isRealtimeConnected,
				isRealtimeMode,
				hasSession: !!realtimeSession
			});
			
			dispatch('disconnected');
		} catch (error) {
			console.error('[DEBUG] 연결 종료 중 오류:', error);
			// 오류가 발생해도 상태는 초기화
			isRealtimeConnected = false;
			isRealtimeMode = false;
			realtimeSession = null;
			realtimeError = error.message || '연결 종료 중 오류 발생';
			dispatch('disconnected');
		}
	}

	export { isRealtimeMode, isRealtimeConnected };
</script>

<!-- Realtime 모드 컨트롤 -->
<div class="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
	<div class="flex items-center justify-between mb-3">
		<div class="flex items-center gap-3">
			<span class="font-semibold text-gray-700">실시간 영어 회화 모드</span>
		</div>
		{#if isRealtimeConnected}
			<div class="flex items-center gap-2 text-green-600">
				<div class="w-2 h-2 bg-green-600 rounded-full animate-pulse"></div>
				<span class="text-sm font-medium">연결됨</span>
			</div>
		{/if}
	</div>
	
	<!-- 연결/해제 버튼 -->
	<div class="flex items-center gap-3">
		<button
			onclick={async () => {
				// 중복 클릭 방지
				if (isRealtimeConnected) {
					await stopRealtimeConversation();
				} else if (!isRealtimeConnected && !realtimeSession) {
					await startRealtimeConversation();
				}
			}}
			disabled={!RealtimeAgent}
			class="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg flex items-center justify-center gap-2"
		>
			{#if isRealtimeConnected}
				<svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
					<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clip-rule="evenodd" />
				</svg>
				연결 종료
			{:else}
				<svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
					<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clip-rule="evenodd" />
				</svg>
				연결 시작
			{/if}
		</button>
	</div>
	
	{#if realtimeError}
		<div class="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
			<div class="flex items-start justify-between mb-2">
				<div class="text-sm text-red-800 font-semibold">❌ 오류 발생</div>
				<button
					onclick={() => showDebug = !showDebug}
					class="text-xs text-red-600 hover:text-red-800 underline"
				>
					{showDebug ? '디버그 정보 숨기기' : '디버그 정보 보기'}
				</button>
			</div>
			<div class="text-sm text-red-700 mb-2">{realtimeError}</div>
			
			{#if showDebug && debugInfo}
				<div class="mt-3 pt-3 border-t border-red-200">
					<div class="text-xs font-mono bg-red-100 p-2 rounded overflow-auto max-h-64">
						<div class="mb-2 font-semibold">디버그 정보:</div>
						<div class="space-y-1">
							<div><strong>단계:</strong> {debugInfo.step}</div>
							<div><strong>타임스탬프:</strong> {debugInfo.timestamp}</div>
							{#if debugInfo.details}
								<div class="mt-2">
									<strong>상세 정보:</strong>
									<pre class="mt-1 text-xs whitespace-pre-wrap">{JSON.stringify(debugInfo.details, null, 2)}</pre>
								</div>
							{/if}
						</div>
					</div>
				</div>
			{/if}
		</div>
	{/if}
	{#if !RealtimeAgent}
		<div class="mt-2 text-sm text-amber-600">
			⚠️ Realtime Agents SDK가 설치되지 않았습니다. <code class="bg-amber-100 px-1 rounded">npm install @openai/agents</code> 실행 후 페이지를 새로고침하세요.
		</div>
	{/if}
</div>

{#if isRealtimeConnected}
	<!-- Realtime 모드 안내 및 컨트롤 -->
	<div class="mb-8 p-4 bg-green-50 rounded-lg border border-green-200">
		<div class="flex items-center justify-between mb-3">
			<p class="text-green-800 font-medium">
				🎤 실시간 영어 회화 모드가 활성화되었습니다. 말씀하시면 AI 튜터가 응답합니다.
			</p>
			<div class="flex gap-2">
				<button
					onclick={() => showTranscript = !showTranscript}
					class="px-3 py-1.5 text-xs font-medium rounded-lg transition-colors {showTranscript ? 'bg-green-600 text-white' : 'bg-white text-green-700 border border-green-300'}"
				>
					{showTranscript ? '📝 대화 기록 숨기기' : '📝 대화 기록 보기'}
				</button>
				<button
					onclick={() => showDebug = !showDebug}
					class="px-3 py-1.5 text-xs font-medium rounded-lg transition-colors {showDebug ? 'bg-blue-600 text-white' : 'bg-white text-blue-700 border border-blue-300'}"
				>
					{showDebug ? '🔧 디버그 숨기기' : '🔧 디버그 보기'}
				</button>
			</div>
		</div>

		<!-- 대화 기록 -->
		{#if showTranscript}
			<div class="mt-4 p-3 bg-white rounded-lg border border-green-200 max-h-96 overflow-y-auto">
				<div class="flex items-center justify-between mb-2">
					<h3 class="text-sm font-semibold text-gray-700">대화 기록</h3>
					{#if conversationTranscript.length > 0}
						<button
							onclick={() => {
								conversationTranscript = [];
							}}
							class="text-xs text-gray-500 hover:text-gray-700 underline"
						>
							기록 지우기
						</button>
					{/if}
				</div>
				{#if conversationTranscript.length === 0}
					<p class="text-sm text-gray-500 text-center py-4">아직 대화가 없습니다. 말씀하시면 여기에 표시됩니다.</p>
				{:else}
					<div class="space-y-3">
						{#each conversationTranscript as message}
							<div class="flex {message.type === 'user' ? 'justify-end' : 'justify-start'}">
								<div class="max-w-[80%] p-2.5 rounded-lg {message.type === 'user' ? 'bg-blue-100 text-blue-900' : 'bg-gray-100 text-gray-900'}">
									<div class="text-xs font-medium mb-1 {message.type === 'user' ? 'text-blue-700' : 'text-gray-600'}">
										{message.type === 'user' ? '👤 나' : '🤖 AI 튜터'}
									</div>
									<div class="text-sm whitespace-pre-wrap">{message.text}</div>
									<div class="text-xs text-gray-500 mt-1">
										{new Date(message.timestamp).toLocaleTimeString()}
									</div>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{/if}

		<!-- 디버그 정보 -->
		{#if showDebug && debugInfo}
			<div class="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
				<div class="flex items-center justify-between mb-2">
					<h3 class="text-sm font-semibold text-gray-700">디버그 정보</h3>
				</div>
				<div class="text-xs font-mono bg-white p-2 rounded overflow-auto max-h-64">
					<div class="space-y-1">
						<div><strong>단계:</strong> {debugInfo.step}</div>
						<div><strong>타임스탬프:</strong> {debugInfo.timestamp}</div>
						{#if debugInfo.details}
							<div class="mt-2">
								<strong>상세 정보:</strong>
								<pre class="mt-1 text-xs whitespace-pre-wrap">{JSON.stringify(debugInfo.details, null, 2)}</pre>
							</div>
						{/if}
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

