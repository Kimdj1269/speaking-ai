# OpenAI Audio API를 활용한 영어회화 서비스 구현 가이드

## 현재 프로젝트 상태
- **프레임워크**: SvelteKit
- **녹음 형식**: WebM (Blob)
- **저장 위치**: 메모리 (audioBlob 변수)

## 구현 방법 선택

### 방법 1: 실시간 대화 (Realtime API) - 추천 ⭐
**언제 사용**: 실시간 영어 대화 연습이 필요할 때

**필요한 문서**:
1. [Realtime API 가이드](https://platform.openai.com/docs/guides/realtime)
2. [Realtime API 참조](https://platform.openai.com/docs/api-reference/realtime)
3. [Realtime Conversations 가이드](https://platform.openai.com/docs/guides/realtime-conversations)

**특징**:
- ✅ 가장 낮은 지연시간 (low latency)
- ✅ 실시간 오디오 스트리밍 (양방향)
- ✅ 자연스러운 대화 흐름
- ❌ WebSocket 연결 필요
- ❌ 구현이 상대적으로 복잡

**구현 단계**:
1. WebSocket으로 Realtime API 연결
2. 녹음된 오디오를 실시간으로 스트리밍
3. 응답 오디오를 실시간으로 수신 및 재생

---

### 방법 2: Chat Completions API (오디오 모드) - 간단함 ⭐
**언제 사용**: 실시간이 필수는 아니지만 오디오 입력/출력이 필요할 때

**필요한 문서**:
1. [Voice Agents 가이드](https://platform.openai.com/docs/guides/voice-agents)
2. [Chat Completions API 참조](https://platform.openai.com/docs/api-reference/chat)
3. [Audio input/output 예제](https://platform.openai.com/docs/guides/audio-and-speech#audio-input-to-model)

**특징**:
- ✅ 구현이 상대적으로 간단
- ✅ Function calling 등 추가 기능 사용 가능
- ✅ 오디오 입력/출력 모두 지원
- ❌ Realtime API보다 지연시간이 약간 더 높음

**구현 단계**:
1. 녹음된 WebM 파일을 WAV/MP3로 변환 (필요시)
2. Base64로 인코딩
3. Chat Completions API 호출 (오디오 입력)
4. 응답 오디오를 Base64 디코딩하여 재생

**코드 예시**:
```javascript
// 1. WebM을 WAV로 변환 (필요시 ffmpeg.wasm 사용)
// 2. Base64 인코딩
const base64Audio = await blobToBase64(audioBlob);

// 3. API 호출
const response = await fetch('https://api.openai.com/v1/chat/completions', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${OPENAI_API_KEY}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    model: 'gpt-audio',
    modalities: ['text', 'audio'],
    audio: { voice: 'alloy', format: 'wav' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Please help me practice English conversation.' },
          {
            type: 'input_audio',
            input_audio: {
              data: base64Audio,
              format: 'webm' // 또는 변환된 형식
            }
          }
        ]
      }
    ]
  })
});

// 4. 응답 오디오 재생
const audioData = response.choices[0].message.audio.data;
const audioBlob = base64ToBlob(audioData, 'audio/wav');
const audioUrl = URL.createObjectURL(audioBlob);
```

---

### 방법 3: 체인 방식 (Transcription + LLM + Speech) - 가장 유연함
**언제 사용**: 응답을 완전히 제어하고 싶을 때

**필요한 문서**:
1. [Speech-to-text 가이드](https://platform.openai.com/docs/guides/speech-to-text)
2. [Text-to-speech 가이드](https://platform.openai.com/docs/guides/text-to-speech)
3. [Transcription API 참조](https://platform.openai.com/docs/api-reference/audio/createTranscription)
4. [Speech API 참조](https://platform.openai.com/docs/api-reference/audio/createSpeech)

**특징**:
- ✅ 응답 내용을 완전히 제어 가능
- ✅ 각 단계별로 처리 가능 (디버깅 용이)
- ✅ LLM 응답을 수정/필터링 가능
- ❌ 지연시간이 가장 높음 (3단계 처리)
- ❌ 구현이 복잡함

**구현 단계**:
1. Transcription API: 녹음 → 텍스트 변환
2. Chat Completions API: 텍스트 → 영어 회화 응답 생성
3. Speech API: 응답 텍스트 → 오디오 변환
4. 오디오 재생

---

## 현재 프로젝트에 적용하기

### 즉시 시작할 수 있는 방법 (방법 2 추천)

**필요한 패키지 설치**:
```bash
npm install openai
```

**서버 API 라우트 생성** (`src/routes/api/chat/+server.js`):
```javascript
import { OpenAI } from 'openai';
import { json } from '@sveltejs/kit';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export async function POST({ request }) {
  try {
    const { audioBase64, format } = await request.json();
    
    const completion = await openai.chat.completions.create({
      model: 'gpt-audio',
      modalities: ['text', 'audio'],
      audio: { voice: 'alloy', format: 'wav' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Please help me practice English conversation. Respond naturally.' },
            {
              type: 'input_audio',
              input_audio: {
                data: audioBase64,
                format: format || 'webm'
              }
            }
          ]
        }
      ]
    });

    return json({
      text: completion.choices[0].message.content,
      audio: completion.choices[0].message.audio?.data
    });
  } catch (error) {
    return json({ error: error.message }, { status: 500 });
  }
}
```

**프론트엔드 수정** (`src/routes/+page.svelte`):
```javascript
async function sendToOpenAI() {
  if (!audioBlob) return;
  
  // WebM을 Base64로 변환
  const base64 = await blobToBase64(audioBlob);
  
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64: base64,
      format: 'webm'
    })
  });
  
  const data = await response.json();
  
  // 응답 오디오 재생
  if (data.audio) {
    const responseAudioBlob = base64ToBlob(data.audio, 'audio/wav');
    const responseAudioUrl = URL.createObjectURL(responseAudioBlob);
    // 재생 로직...
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64, mimeType) {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}
```

---

## 환경 변수 설정

`.env` 파일 생성:
```
OPENAI_API_KEY=your_api_key_here
```

---

## 참고 문서 링크

### 필수 문서
1. **Realtime API**: https://platform.openai.com/docs/guides/realtime
2. **Voice Agents**: https://platform.openai.com/docs/guides/voice-agents
3. **Chat Completions (Audio)**: https://platform.openai.com/docs/api-reference/chat
4. **Audio API 개요**: https://platform.openai.com/docs/guides/audio-and-speech

### API 참조
- Realtime API: https://platform.openai.com/docs/api-reference/realtime
- Transcription API: https://platform.openai.com/docs/api-reference/audio/createTranscription
- Speech API: https://platform.openai.com/docs/api-reference/audio/createSpeech

### 예제 코드
- JavaScript 예제: 제공된 문서의 코드 블록 참조
- Python 예제: https://github.com/openai/openai-python

---

## 다음 단계

1. **OpenAI API 키 발급**: https://platform.openai.com/api-keys
2. **방법 선택**: 실시간 대화 vs 간단한 구현
3. **서버 API 라우트 생성**: SvelteKit의 API 라우트 활용
4. **오디오 형식 변환**: WebM → WAV (필요시)
5. **에러 처리**: API 호출 실패 시 사용자 피드백
6. **로딩 상태**: API 호출 중 UI 표시

---

## 주의사항

1. **오디오 형식**: 
   - Realtime API: 실시간 스트리밍
   - Chat Completions: WAV, MP3, WebM 등 지원
   - Transcription: WAV, MP3, M4A, MPEG, MPGA, MP4, WEBM 등

2. **파일 크기 제한**: API별로 제한이 있을 수 있음

3. **비용**: API 사용량에 따라 과금됨

4. **보안**: API 키는 서버에서만 사용 (환경 변수)



