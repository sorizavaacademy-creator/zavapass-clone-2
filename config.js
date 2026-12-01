// DB 연결 정보 — 사용할 Supabase 프로젝트의 주소(URL)와 공개 키(anon key)를 넣어 주세요.
// 로컬·GitHub 주소로 열 때 이 파일을 씀. Vercel 배포 때는 scripts/build.mjs가
// 환경 변수 VITE_SUPABASE_URL·VITE_SUPABASE_ANON_KEY로 이 파일을 새로 만듦.
// 운영 ZAVAPASS DB 값은 절대 넣지 말 것 (index.html이 연결을 막음).
window.ZAVAPASS_ENV = {
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_ANON_KEY: ''
};
