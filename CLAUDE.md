# zavapass-clone-2 작업 규칙

이 레포는 ZAVAPASS 클론(`zavapass_clone`)을 정리해 새로 시작한 레포입니다. 예전 커밋 기록은 들어 있지 않습니다.

## 소통 방식

- 답은 항상 한국어로 합니다.
- 커밋·푸시는 사용자가 하라고 할 때만 합니다. 수정을 마쳐도 스스로 커밋·푸시하지 않습니다.
- 푸시하기 전에는 반드시 바뀐 내용을 정리해 사용자에게 먼저 보여 줍니다. 사용자가 "배포하고 커밋해"처럼 직접 말해야 그때 커밋·푸시합니다.

## 반드시 지킬 것

1. 이 레포의 작업은 이 레포(`sorizavaacademy-creator/zavapass-clone-2`)의 `main`에만 커밋·푸시합니다. 원본 레포 `sorizavaacademy-creator/stenotalk`과 예전 클론 레포 `sorizavaacademy-creator/zavapass_clone`에는 커밋·푸시하지 않습니다.
2. 이 레포가 쓰는 Supabase는 **ZAVAPASS-clone-2 (`dofmvcvulvxzeclvvfoi`)** 하나뿐입니다. DB 작업·테스트·함수 배포는 여기에서만 합니다.
3. 예전 클론 Supabase **ZAVAPASS-clone (`yiuraowvnadqdrnysdce`)** 은 예전 클론 레포·사이트용으로 그대로 둡니다. 이 레포 작업으로 그 DB에 쓰지 않고, 두 DB의 데이터를 섞지 않습니다.
4. 운영 Supabase 프로젝트 **ZAVAPASS (`aqkukxcjcbfxqfesmuva`)** 에는 쓰기를 하지 않습니다. SQL 실행, 마이그레이션, Edge Function 배포, 시크릿 변경, 데이터 수정 모두 금지입니다.
5. 데이터를 지우기 전에는 지울 데이터를 백업 파일로 먼저 저장하고, 지울 목록과 건수를 보여 준 뒤 사용자가 확인하면 지웁니다.
6. 강제 푸시는 하지 않고, PR은 만들지 않습니다.

## 연결 정보

- 앱은 `config.js`의 `window.ZAVAPASS_ENV`에서 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 읽습니다. 지금은 빈칸이며, 쓸 Supabase 프로젝트가 정해지면 넣습니다. 코드에 주소나 키를 직접 쓰지 않습니다.
- `vercel.json` → `node scripts/build.mjs`로 `dist/`를 만들고, 환경 변수로 `dist/config.js`를 씁니다.
- `index.html`과 `scripts/build.mjs` 모두 운영 프로젝트 ref가 보이면 연결·빌드를 멈춥니다. 이 막는 장치를 지우거나 우회하지 않습니다.
