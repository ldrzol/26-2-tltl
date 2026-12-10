# 또랑또랑 (Team MZ)

창의적공학설계입문 팀 프로젝트

## 프로젝트 소개
10대 후반~20대 후반을 위한 스토리형 문해력 학습 앱입니다.

## 개발 목표
- 단계별 문해력 학습
- 고전 문학 기반 스토리 모드
- 어휘·독해 퀴즈
- 글쓰기 퀘스트 및 피드백
- 학습 결과 및 진행 상태 관리

## 개발 형태
PWA 웹 애플리케이션

## 브랜치 전략
- main: 안정 버전
- dev: 개발 통합
- feature/*: 기능별 작업

## 실행 방법

Node 18 이상이 필요합니다. 프로젝트 최상위 폴더에서 터미널 하나로 실행합니다.

```
npm start
```

- 처음 실행하면 Firebase 설정값과 Gemini API 키를 물어봅니다. 입력한 값은 `app/.env.local`, `server/.env`에 저장되고 `.gitignore`에 걸려 GitHub에 올라가지 않습니다.
  - Firebase 설정값: Firebase 콘솔 > 프로젝트 설정 > 내 앱(`tltl_web`) > firebaseConfig
  - Gemini API 키: 시스템 환경변수 `GEMINI_API_KEY`가 이미 있으면 묻지 않고 그 값을 사용합니다 (시스템 환경변수가 `server/.env`보다 우선).
  - 직접 만들려면 `app/.env.example` → `app/.env.local`, `server/.env.example` → `server/.env`로 복사해 값을 채웁니다.
- `app`, `server` 패키지가 없으면 자동으로 설치합니다.
- 프론트엔드(`http://localhost:5173`)와 백엔드(`http://localhost:3000`)를 함께 실행하고, `/api/health` 연결 확인까지 마치면 접속 주소를 안내합니다.
- 종료: `Ctrl+C` (둘 다 함께 종료)
- 설정값을 다시 입력하려면: `npm run setup`
- 터미널을 따로 열어 `npm --prefix app run dev`, `node .\server\index.mjs`로 실행해도 됩니다. 백엔드는 `server/.env`를 스스로 읽습니다.

> `.env.local`, `.env` 파일과 API 키는 절대 커밋하지 않습니다.
