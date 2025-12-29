# Realtime API 설정 가이드

## 1. 패키지 설치

```bash
npm install @openai/agents
```

## 2. 환경 변수 설정

프로젝트 루트에 `.env` 파일을 생성하고 OpenAI API 키를 추가하세요:

```env
OPENAI_API_KEY=sk-your-api-key-here
```

**중요**: `.env` 파일은 `.gitignore`에 포함되어 있어야 합니다.

## 3. 서버 실행

```bash
npm run dev
```

## 4. 사용 방법

1. 브라우저에서 `http://localhost:5173` 접속
2. "실시간 영어 회화 모드" 체크박스를 활성화
3. 마이크 권한 허용
4. 말하기 시작하면 AI 튜터가 실시간으로 응답합니다

## 5. 문제 해결

### 패키지 설치 오류
```bash
# 캐시 정리 후 재설치
rm -rf node_modules package-lock.json
npm install
```

### API 키 오류
- `.env` 파일이 프로젝트 루트에 있는지 확인
- API 키가 올바른지 확인
- 서버를 재시작하세요

### 마이크 권한 오류
- 브라우저 설정에서 마이크 권한을 허용하세요
- HTTPS 또는 localhost에서만 작동합니다

### Realtime 연결 실패
- 네트워크 연결 확인
- OpenAI API 상태 확인: https://status.openai.com
- 브라우저 콘솔에서 에러 메시지 확인

## 6. 기능

### 로컬 녹음 모드 (기본)
- 음성을 녹음하고 재생할 수 있습니다
- 웨이브폼 시각화 제공

### Realtime 모드
- 실시간 영어 회화 연습
- AI 튜터와 자연스러운 대화
- 낮은 지연시간

## 7. API 비용

Realtime API는 사용 시간에 따라 과금됩니다. 자세한 내용은 OpenAI 가격 페이지를 참조하세요.



