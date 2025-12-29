# Realtime API 통합 가이드

## 현재 프로젝트에 Realtime API 적용하기

### 방법 1: Agents SDK 사용 (가장 간단) ⭐ 추천

**장점**:
- 구현이 매우 간단
- WebRTC 연결 자동 처리
- 마이크/스피커 자동 연결
- 최소한의 코드로 시작 가능

**설치**:
```bash
npm install @openai/agents
```

**기본 구현** (`src/routes/+page.svelte`에 추가):

```javascript
import { RealtimeAgent, RealtimeSession } from "@openai/agents/realtime";

let realtimeSession = null;
let isConnected = false;

// Realtime 세션 시작
async function startRealtimeConversation() {
  try {
    // 1. 서버에서 ephemeral key 생성 필요
    const response = await fetch('/api/realtime/key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const { clientSecret } = await response.json();

    // 2. Agent 생성
    const agent = new RealtimeAgent({
      name: "English Tutor",
      instructions: `You are a friendly English conversation tutor. 
      Help the user practice English by having natural conversations. 
      Speak clearly and at a moderate pace. 
      Provide gentle corrections when needed.`,
    });

    // 3. Session 생성 및 연결
    realtimeSession = new RealtimeSession(agent);
    
    await realtimeSession.connect({
      apiKey: clientSecret, // ephemeral key 사용
    });

    isConnected = true;
    console.log('Connected to Realtime API');
    
  } catch (error) {
    console.error('Realtime connection failed:', error);
    alert('연결 실패: ' + error.message);
  }
}

// 세션 종료
async function stopRealtimeConversation() {
  if (realtimeSession) {
    await realtimeSession.disconnect();
    realtimeSession = null;
    isConnected = false;
  }
}
```

**서버 API 라우트 생성** (`src/routes/api/realtime/key/+server.js`):

```javascript
import { json } from '@sveltejs/kit';
import { OPENAI_API_KEY } from '$env/static/private';

export async function POST() {
  try {
    // Ephemeral key 생성
    const sessionConfig = JSON.stringify({
      session: {
        type: "realtime",
        model: "gpt-realtime",
        audio: {
          output: { voice: "alloy" }, // 또는 "echo", "fable", "onyx", "nova", "shimmer"
        },
        instructions: "You are a friendly English conversation tutor.",
      },
    });

    const response = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: sessionConfig,
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return json({ 
      clientSecret: data.value 
    });
  } catch (error) {
    console.error('Error creating client secret:', error);
    return json(
      { error: error.message },
      { status: 500 }
    );
  }
}
```

---

### 방법 2: WebRTC 직접 구현 (더 많은 제어)

**장점**:
- 더 세밀한 제어 가능
- 커스텀 이벤트 처리
- Agents SDK 없이도 작동

**구현 예시**:

```javascript
let peerConnection = null;
let localStream = null;
let remoteStream = null;

async function startWebRTCRealtime() {
  try {
    // 1. Ephemeral key 생성
    const keyResponse = await fetch('/api/realtime/key', { method: 'POST' });
    const { clientSecret } = await keyResponse.json();

    // 2. 마이크 스트림 가져오기
    localStream = await navigator.mediaDevices.getUserMedia({ 
      audio: true 
    });

    // 3. RTCPeerConnection 생성
    peerConnection = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    // 4. 로컬 스트림 추가
    localStream.getTracks().forEach(track => {
      peerConnection.addTrack(track, localStream);
    });

    // 5. 원격 스트림 처리
    peerConnection.ontrack = (event) => {
      remoteStream = event.streams[0];
      // 오디오 재생
      const audio = new Audio();
      audio.srcObject = remoteStream;
      audio.play();
    };

    // 6. Offer 생성
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    // 7. SDP를 OpenAI에 전송
    const sdpResponse = await fetch('https://api.openai.com/v1/realtime/calls', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${clientSecret}`,
        'Content-Type': 'application/sdp',
      },
      body: offer.sdp,
    });

    const answerSdp = await sdpResponse.text();
    const answer = { type: 'answer', sdp: answerSdp };
    await peerConnection.setRemoteDescription(answer);

    console.log('WebRTC connected');
  } catch (error) {
    console.error('WebRTC connection failed:', error);
  }
}
```

---

### 방법 3: WebSocket 직접 구현 (서버 사이드)

**서버 사이드에서 사용할 때**:

```javascript
// src/routes/api/realtime/ws/+server.js
import { OPENAI_API_KEY } from '$env/static/private';
import WebSocket from 'ws';

export async function GET({ request }) {
  // WebSocket 연결 처리
  // 클라이언트와 서버 사이의 프록시 역할
}
```

---

## 현재 녹음 기능과 통합하기

### 옵션 A: 기존 녹음 기능을 Realtime로 대체

기존의 `startRecording()` 함수를 Realtime 세션으로 교체:

```javascript
// 기존 녹음 대신 Realtime 사용
async function startRecording() {
  // 기존 녹음 코드 주석 처리
  // await startRealtimeConversation();
}
```

### 옵션 B: 두 가지 모드 제공

사용자가 선택할 수 있도록:

```javascript
let recordingMode = 'local'; // 'local' 또는 'realtime'

async function startRecording() {
  if (recordingMode === 'realtime') {
    await startRealtimeConversation();
  } else {
    // 기존 녹음 로직
  }
}
```

---

## UI 통합 예시

```svelte
<script>
  // ... 기존 코드 ...
  
  let realtimeMode = false;
  let isRealtimeConnected = false;

  async function toggleRealtimeMode() {
    if (realtimeMode && !isRealtimeConnected) {
      await startRealtimeConversation();
    } else if (isRealtimeConnected) {
      await stopRealtimeConversation();
    }
    realtimeMode = !realtimeMode;
  }
</script>

<!-- UI에 Realtime 모드 토글 추가 -->
<div class="mb-4">
  <label class="flex items-center gap-2">
    <input 
      type="checkbox" 
      bind:checked={realtimeMode}
      onchange={toggleRealtimeMode}
      class="w-4 h-4"
    />
    <span class="text-sm">실시간 영어 회화 모드</span>
  </label>
  {#if isRealtimeConnected}
    <div class="text-green-600 text-sm mt-1">✓ Realtime 연결됨</div>
  {/if}
</div>
```

---

## 환경 변수 설정

`.env` 파일:
```
OPENAI_API_KEY=sk-...
```

`.env`를 `.gitignore`에 추가되어 있는지 확인:
```
.env
.env.local
```

---

## 주요 설정 옵션

### 음성 선택
```javascript
audio: {
  output: { 
    voice: "alloy" // "alloy", "echo", "fable", "onyx", "nova", "shimmer"
  }
}
```

### 모델 선택
```javascript
session: {
  type: "realtime",
  model: "gpt-realtime", // 또는 다른 모델
}
```

### 지시사항 커스터마이징
```javascript
instructions: `You are a friendly English conversation tutor.
- Speak at a moderate pace
- Use simple vocabulary for beginners
- Provide gentle corrections
- Ask engaging questions
- Keep conversations natural and fun`
```

---

## 이벤트 처리

Agents SDK를 사용하면 자동으로 처리되지만, 커스텀 이벤트가 필요하면:

```javascript
realtimeSession.on('conversation.item.added', (event) => {
  console.log('New conversation item:', event.item);
});

realtimeSession.on('response.output_audio.delta', (event) => {
  // 오디오 스트림 처리
});
```

---

## 에러 처리

```javascript
try {
  await realtimeSession.connect({ apiKey: clientSecret });
} catch (error) {
  if (error.message.includes('API key')) {
    alert('API 키가 유효하지 않습니다.');
  } else if (error.message.includes('network')) {
    alert('네트워크 연결을 확인해주세요.');
  } else {
    console.error('Realtime error:', error);
    alert('연결 중 오류가 발생했습니다.');
  }
}
```

---

## 비용 관리

Realtime API는 사용 시간에 따라 과금됩니다:
- 세션 시작/종료를 명확히 관리
- 사용자가 연결을 끊었는지 확인
- 타임아웃 설정

```javascript
// 자동 타임아웃 (5분)
setTimeout(() => {
  if (isRealtimeConnected) {
    stopRealtimeConversation();
    alert('세션이 자동으로 종료되었습니다.');
  }
}, 5 * 60 * 1000);
```

---

## 다음 단계

1. **패키지 설치**: `npm install @openai/agents`
2. **서버 API 라우트 생성**: `/api/realtime/key/+server.js`
3. **환경 변수 설정**: `.env`에 API 키 추가
4. **프론트엔드 통합**: `+page.svelte`에 Realtime 세션 추가
5. **테스트**: 마이크 권한 확인 및 연결 테스트

---

## 참고 문서

- [Agents SDK 문서](https://openai.github.io/openai-agents-js/guides/voice-agents/)
- [Realtime API 가이드](https://platform.openai.com/docs/guides/realtime)
- [WebRTC 연결 가이드](https://platform.openai.com/docs/guides/realtime-webrtc)
- [Realtime API 참조](https://platform.openai.com/docs/api-reference/realtime)



