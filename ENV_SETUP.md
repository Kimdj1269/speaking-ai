# 환경 변수 설정 가이드

## 문제 해결

API 키가 `undefined`로 표시되는 경우, 다음 단계를 따라주세요:

## 1. .env 파일 생성

프로젝트 루트 디렉토리에 `.env` 파일을 생성하세요:

```bash
# Windows (PowerShell)
New-Item -Path .env -ItemType File

# Windows (CMD)
type nul > .env

# Mac/Linux
touch .env
```

## 2. API 키 추가

`.env` 파일에 다음 내용을 추가하세요:

```env
OPENAI_API_KEY=sk-your-actual-api-key-here
```

**중요**: `sk-your-actual-api-key-here`를 실제 API 키로 교체하세요.

## 3. API 키 발급 방법

1. https://platform.openai.com/api-keys 접속
2. 로그인 후 "Create new secret key" 클릭
3. 생성된 키를 복사하여 `.env` 파일에 붙여넣기

## 4. 서버 재시작

환경 변수를 변경한 후에는 **반드시 개발 서버를 재시작**해야 합니다:

```bash
# 현재 서버 중지 (Ctrl+C)
# 그 다음 다시 시작
npm run dev
```

## 5. 확인 방법

서버를 재시작한 후 브라우저 콘솔에서 에러가 사라졌는지 확인하세요.

## 문제가 계속되면

1. `.env` 파일이 프로젝트 루트에 있는지 확인
2. 파일 이름이 정확히 `.env`인지 확인 (`.env.txt`가 아님)
3. API 키 앞뒤에 공백이나 따옴표가 없는지 확인
4. 서버를 완전히 종료하고 다시 시작

## 보안 주의사항

- `.env` 파일은 절대 Git에 커밋하지 마세요 (이미 .gitignore에 포함됨)
- API 키를 코드에 직접 작성하지 마세요
- 프로덕션 환경에서는 환경 변수 관리 시스템을 사용하세요



