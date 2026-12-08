# zavapass-clone-2 작업 규칙

이 레포는 ZAVAPASS 클론(`zavapass_clone`)을 정리해 새로 시작한 레포입니다. 예전 커밋 기록은 들어 있지 않습니다.

**이미 운영 중인 프로그램입니다.** 운영 ZAVAPASS에는 실제 학생·관리자와 면접 기록이 있고, 이 레포에서 고친 것은 나중에 운영으로 옮겨 갑니다. 클론2는 그 전에 고치고 시험하는 곳이지만, 운영과 똑같이 조심해서 다룹니다.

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

## 먼저 물어볼 것 (실제 데이터·사용자가 있음)

다음은 **하기 전에 반드시 사용자에게 무엇을·왜·되돌리는 방법을 보여 주고 허락을 받습니다.** "묻지 말고 이어서 진행"이라는 평소 방침보다 이것이 먼저입니다.

- DB 구조 변경: 표·칸 추가·삭제·이름 변경, 보안 정책(RLS), 트리거, DB 함수(RPC), 인덱스. SQL 파일(`supabase/clone/NNN_이름.sql`)을 만들어 보여 주고, 사용자가 SQL Editor에서 실행합니다.
- 데이터를 여러 행 고치거나 지우는 일(위 5번 규칙대로 백업·목록·건수 먼저).
  - 예외(2026-12-08 사용자 결정): 클론2 시험 계정(Claude가 만든 `@test.invalid` 계정과 그 자료)은 Claude가 직접 만들고(execute_sql), 확인 뒤 백업하고 묻지 않고 지웁니다. 다만 Supabase 커넥터가 DELETE를 거절하므로 지우기는 `backups/delete_*.sql`을 사용자가 Editor에서 실행합니다. 지운 뒤 0인지는 Claude가 확인합니다.
- 대규모 수정: 여러 파일에 걸친 구조 변경, 파일 나누기·합치기, 큰 객체(`StartFlow`·`Imv`·`Rubric`·`ResultView` 등) 다시 쓰기, 라이브러리 교체·추가, 화면 흐름 변경.
- Edge Function 배포·시크릿 변경, 배포 설정(`vercel.json`·`scripts/build.mjs`) 변경.
- 사용자가 "코드는 고치지 말고 읽기만"이라고 하면 그 요청 동안은 코드 파일을 고치지 않습니다.

## 연결 정보

- 앱은 `config.js`의 `window.ZAVAPASS_ENV`에서 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 읽습니다. 지금은 클론2(`dofmvcvulvxzeclvvfoi`) 주소와 공개용(anon) 키가 들어 있습니다(2026-12-01부터). 그 밖의 코드에 주소나 키를 직접 쓰지 않습니다.
- `vercel.json` → `node scripts/build.mjs`로 `dist/`를 만들고, 환경 변수로 `dist/config.js`를 씁니다.
- 앱(`js/00-core.js` 맨 앞 연결 검사)과 `scripts/build.mjs` 모두 운영 프로젝트 ref가 보이면 연결·빌드를 멈춥니다. 앱 쪽은 검사가 막으면 `window.__ZV_HALT`를 보고 `js/00b`·`js/01~17`도 첫 줄에서 멈춥니다. 이 막는 장치를 지우거나 우회하지 않습니다.

## 코드 구조 (2026-12-02부터)

- `index.html`은 화면 틀이고, 앱 코드는 `js/00~17`(+ 예시 답변 데이터 `js/00b`), 꾸밈은 `css/01~09`에 기능별로 나뉘어 있습니다. 어느 파일에 무엇이 있는지는 `docs/code-structure.md`.
- 파일은 순서대로 읽히며 같은 전역을 씁니다. 어느 파일이든 읽히는 즉시 뒤 파일의 함수를 부르지 않습니다(`scripts/tests/check_load_order.js`가 검사).
- CSS를 고치면 `node scripts/gen_cvd.js`로 색약용 CSS(`css/07-cvd.css`)를 다시 만듭니다.

## 시험 (2026-12-02부터)

- 새 기능을 넣거나 고칠 때는 **실패 상황 시험을 같이** 만듭니다(서버·키 없음, 늦음, 1,000행 넘음, 권한 없음, 두 번 저장 등). 방법과 틀은 `docs/testing-guide.md`, 예시는 `scripts/tests/test_sball.js`.
- 커밋 전에 `scripts/tests/run_all.js`가 모두 통과해야 합니다. Node가 없으면 `ELECTRON_RUN_AS_NODE=1`로 Cursor 실행 파일을 씁니다.
- 시험은 앱 코드를 `scripts/tests/lib/app.js`의 `readApp()`으로 읽습니다(`index.html`과 나눠 둔 `js/`·`css/`를 합쳐 읽음). 파일을 직접 `readFileSync`로 읽지 않습니다.
- DB 정책·트리거를 바꾸면 학생·관리자 계정으로 해 본 뒤 되돌리는 SQL 시험도 같이 남깁니다.

## 잘 작동하는 기능 — 함부로 건드리지 않을 것 (2026-12-03 기준)

아래는 실제 브라우저(크롬)와 시험으로 확인했고 사용자가 쓰고 있는 부분입니다. 고쳐야 하면 이유를 먼저 말하고, 고친 뒤 관련 시험과 크롬 확인을 다시 합니다.

- **로그인·가입·세션 복원**(`02`·`15`·`16`), 홈 화면(`03`·`16`), 면접 준비 흐름 `StartFlow`(`04`)와 장치 점검 — 12-08부터 장치 점검에서 직접 끈 '카메라 사용'을 기기에 계정별로 기억(`StartFlow.camOff`·`camSave`, `zp_cam_off:<id>`), 끈 채면 준비 창·면접 시작 때 카메라를 켜지 않음(`09` `startCamera`), 시험 `test_cam_pref.js`.
- **몰입형 영상 면접**(`17-imv.js` `Imv`·`ImvLoop`): 인사 영상 → 질문 → 답변 → 꼬리질문 → 끝인사. 말하는 영상은 0.6초부터 틀고 끝 0.5초 전보다 앞에서 되돌림(영상 파일 앞뒤의 겹친 이음새를 피함, `SEAM`. 되돌리는 두 장면은 얼굴 자리 기록에서 가장 비슷한 것으로 고름 `talkLoop`. 시작 자리는 0.6~2.6초 중 첫 1초가 가장 차분한 곳 `talkCalm` — 고개 끄덕임을 피함), 얼굴 자리 영상은 겹쳐 바꾸지 않음(투명도 0초). 이 값들을 되돌리면 입술이 두 겹으로 보임. 질문 끝·시작 때 말하는 영상 얼굴을 듣는 영상 얼굴 자리로 옮겨 바꿈(`alSettle`·`alIn`, 기록 `imv-track.json`) — 영상을 바꾸면 기록을 다시 만듦(`scripts/imv_track_measure.js` → `scripts/gen_imv_track.js`). 기록이 없거나 깨지면 예전처럼 바로 바꿈. 다른 자리 면접관이 이어서 말하면 앞사람은 맞추기를 마친 뒤 내림(`alLeave`·`alLeft`, 가림막 있을 때만). 가림막 없는 영상이 나타나는 0.25초 동안은 듣는 얼굴 자리를 장면마다 따라감(`alIn`), 말하는 동안 아래 듣는 영상은 얼굴이 제자리 근처일 때 멈춤(`idleCalm`, 최대 2초) — 고개 끄덕임 도중 겹치면 얼굴이 18~60화소 튀던 것. 옮기기(`alSlide`)가 끝나면 그 장면을 한 번 그린 다음 장면에서 바꿈(12-07, 화면이 잠깐 멈췄다 풀리면 끝 자리가 안 그려진 채 바뀌어 58.9화소 튀던 것 — 장면 알림 두 번, 0.45초 안전장치는 그대로).
- **음성 인식과 '답변 완료'**(`11` `StenoListener.finish`, `08` `AnsConfirm`): 답변 완료를 누르면 마지막 말을 받아 적은 뒤 묻지 않고 바로 넘어감(말하는 도중·짧은 답이어도). '넘길까요?'·'이어서 말할까요?' 같은 확인 창을 다시 넣지 않음. 듣는 도중 `rec.phrases`(용어 힌트)를 바꾸지 않음 — 크롬 158이 통째로 꺼지던 원인(12-08, 서버로 듣는 인식은 힌트를 안 받아 `applySttPhrases`는 `processLocally`일 때만, 오류가 나도 끝난 뒤 비움, 시험 `test_sr_phrases.js`).
- **면접관 목소리**(`11` `StenoVoice`, `12` `IvVoice`): 서버 목소리가 없거나 늦으면 몇 초 안에 브라우저 목소리로 넘어감(`ttsNoReply`).
- **표정·시선 분석 미리 준비**(`08` `FaceCoach.warm`, `04` 장치 점검에서 부름): 처음 쓰는 기기에서 면접 중 화면이 2초 멈추던 것을 막음. 12-07부터 분석은 일꾼(Web Worker, `FaceWorkerBody`·`FaceCoach.wkLoad`·`wkTick`)에서 함 — 새 기기 첫 장치 점검 때 화면이 약 7초 멈추던 것(그래픽 카드 첫 분석). 일꾼을 못 쓰면 예전 방식(화면에서), 세는 일(`add`·`summarize`)은 그대로. 시험 `test_face_worker.js`.
- **면접 기록 저장**(`09`): 한 번만 저장(중복 없음), 실패하면 기기에 보관했다가 다시 올림(`PendingSave`·`InterviewDraft`). 이어하기 보관본에 면접 준비에서 고른 것(`flowCtx`)도 같이 넣고 되살림(12-07, 새로고침 뒤 이어 간 면접이 자막만 나오고 기록의 면접 종류·기관이 비던 것, 시험 `test_draft_flowctx.js`).
- **채점·결과·PDF**(`07`·`09`·`05`): AI 채점이 없으면 기기 안 채점(`Rubric`)으로 대신함.
- **운영 DB 연결 막는 장치**(`00-core.js`, `scripts/build.mjs`, `__ZV_HALT`).

## 지금까지 정해진 방식 — 기존 코드 스타일 유지

- 새로 짜지 말고 **기존 방식에 맞춰 조금씩** 고칩니다. 기존 줄을 다시 줄바꿈·정렬하거나 이름을 바꾸지 않습니다(긴 한 줄 코드도 그대로 둠).
- 기능은 전역 객체 하나(`const 이름 = { 메서드(){…}, … };`)로 묶는 방식입니다. 새 기능도 맞는 `js/NN-*.js` 파일 끝에 같은 모양으로 넣습니다.
- 고친 곳에는 **날짜와 이유를 한국어 주석**으로 남깁니다. 예: `// 2026-12-03 질문 끝에 머리가 툭 튀던 것: …`. 쉬운 우리말로 씁니다.
- 화면이 멈추지 않게 바깥 호출은 `try{ … }catch(_){}`로 감싸는 방식입니다. 다만 **DB 쓰기는 `{ error }` 결과를 꼭 확인**합니다(supabase-js는 오류를 던지지 않음).
- 서버 기능(Edge Function·목소리·AI)이 없거나 실패해도 면접은 계속돼야 합니다. 대신하는 동작(브라우저 목소리·기기 안 채점·기본 질문)을 같이 둡니다.
- 사용자가 버튼을 눌러 한 일 뒤에 "정말 할까요?" 같은 확인 창을 덧붙이지 않습니다.
- 파일 줄 끝은 LF입니다(`git stash pop` 등으로 CRLF가 되면 시험이 깨짐 — 고친 뒤 `tr -cd '\r' < 파일 | wc -c`가 0인지 확인).
- 면접관 영상·목소리 파일은 맨 위 폴더에 둡니다(하위 폴더 X). 영상을 바꾸면 이음새 확인과 얼굴 자리 기록(`scripts/imv_track_measure.js` → `scripts/gen_imv_track.js`)을 다시 합니다.
- 문서는 `docs/`에, 큰 작업은 `docs/dev-02-stability-2026-12-02.md`처럼 원인·고친 것·확인한 것·시험을 절로 나눠 남깁니다.

## 알려진 문제와 앞으로 할 작업 (2026-12-03 기준)

- **시험 계정 정리 (끝남 2026-12-03, 크롬 시험용으로 다시 만든 계정도 같은 날 지움 `backups/delete_e2e-test-user_2026-12-03_second.sql`. 전체 확인용 세 번째·네 번째 계정도 `…_third.sql`·`…_fourth.sql`로 지움, 모두 0 확인. 다섯 번째(직접 해 보기용)도 `…_fifth.sql`로 지움, 모두 0 확인)**: 클론2의 `zv-e2e-test@test.invalid`와 그 기록(면접 4·답변 20·활동 121 등)을 사용자가 SQL Editor에서 지움(`backups/delete_e2e-test-user_2026-12-03.sql`, 지운 뒤 모두 0 확인). 백업은 `backups/`(12-02 + 12-03 보충). 크롬 자동 시험을 다시 하려면 시험 계정을 새로 만들어야 함.
- **운영 DB 보안 꾸러미**: `supabase/prod_security_2026-12-02/`. 사용자가 운영에서 `00_precheck`·`01_dry_run`을 실행해 결과를 주면 다음 단계 진행(운영 SQL은 직접 실행하지 않음).
- **클론2에 서버 함수 일부 없음**: `speak-text`(목소리)·`grade-answer`(AI 채점) 등은 코드는 있으나 클론2에 배포·키 설정 전. 타입캐스트 키는 사용자가 나중에 등록함(먼저 권하지 않음). OpenAI 관련 작업은 보류.
- **서버 쪽 허점**(고치기 전 반드시 먼저 물어봄): AI 횟수·승인 확인이 실패하거나 `interview_id`가 없으면 통과시킴(`grade-answer`·`followup-question`·`rewrite-answer` 등), AI 켜고 끄기(`AiSwitch`)는 화면에서만 적용, 가입하면 바로 모든 분야가 열림(`DEMO_AUTO_APPROVE`).
- **서버 기록 점검 (2026-12-07, `docs/server-log-check-2026-12-07.md`)**: 접속 표시(`js/06` `Activity`)가 로그인이 끊긴 채 30초마다 401을 쌓던 것·오류 글에 표 이름만 있어도 접속 기록을 꺼 버리던 것을 고침(시험 `test_presence_auth.js`). 결과를 버리던 DB 쓰기 남은 2곳(`02` 승인 캡처 지운 표시·`14` 목소리 문장 켜기)도 고치고, 앱 전체에 그런 줄이 다시 생기지 않게 시험을 둠(`test_db_write_errors.js` [5]~[7]). 1,000행에서 잘리던 관리자 읽기 2곳(`06` 저장된 대본·`10` AI 사용량)도 `sbAll`로(`test_sball.js` [4]·[5]). 면접관 녹음 문장(`VoiceBank`)·회사 목록은 면접·홈 쪽이라 그대로 둠. 로그인이 저절로 끊기면(계정 삭제·다른 창 로그아웃·갱신 실패) "로그인이 끊겼어요" 띠와 "다시 로그인" 버튼을 띄움(사용자 허락 12-07, `js/02` 끝 `AuthWatch`, supabase-js `SIGNED_OUT`을 1.5초 뒤 확인 — 직접 로그아웃은 그사이 currentUser가 비어 알리지 않음, 면접 중에는 숨겨 두고 끝나면 띄움, 시험 `test_auth_watch.js`는 실제 supabase-js 2.118.0으로도 확인, 크롬 확인함). 로그인·세션 복원 코드는 그대로. `handleLogout(opt)`의 `{ quiet:true }`는 "로그아웃했어요"만 빼는 것(다시 로그인·기간 만료 때 알림이 두 개 겹치던 것, 12-07 사용자 요청) — 로그아웃 버튼은 인자 없이 예전 그대로. 로그인 없이 부를 수 있는 DB 함수 경고 7개는 토큰·관리자 확인이 있어 문제 아님. 정책 성능 경고(`(select auth.uid())`, 45건)는 `supabase/clone/045_rls_initplan.sql`(+ `_rollback`, 시험 `tests/045_rls_same_rows.sql`·`check_sql_045.js`)로 정리함 — 12-07 사용자가 클론2에서 실행, 실행 전·뒤 보이는 행(50·지문 31d9aa62…) 같음, 경고 45→0. 같은 동작 정책 여러 개 32건은 `supabase/clone/046_rls_merge_policies.sql`(+ `_rollback`, 시험 `check_sql_046.js`·`tests/046_rls_same_access.sql`, 문서 14절)로 합침 — 12-07 사용자 허락, 원래 조건을 글자 그대로 OR로 이음, 파일 안에서 전·뒤 계정별 읽기·고치기·지우기 지문이 다르면 스스로 전체 취소. 12-07 사용자가 클론2에서 실행·적용, 겹친 정책 0·정책 130, 경고 32→0. Supabase SQL Editor는 새 표(임시 표 포함)를 만드는 스크립트 끝에 `ALTER TABLE … ENABLE ROW LEVEL SECURITY`를 덧붙임 — Editor에서 돌릴 SQL에는 표를 만들지 않음(046 시험 도구도 표 없이 바꿈). 운영은 정책이 다를 수 있어 따로 만들어야 함. 12-07 고친 것 전체를 시험 학생·관리자 계정(`backups/create_full-check_2026-12-07.sql`)으로 크롬 확인함(문서 12절) — 백업 `backups/clone2_full-check_2026-12-07.json`, 지우는 SQL `backups/delete_full-check_2026-12-07.sql` — 같은 날 사용자가 클론2에서 지움, 모두 0 확인(남은 계정 8·기록 1, 확인 전과 같음). '다시 로그인' 때 서버에 3건 쓰다 401 나던 것은 `handleLogout({ quiet:true, gone:true })`로 쓰지 않음(문서 13절, `test_auth_watch.js` [8]).
- **DEV-03 대학용 성과관리 (2026-12-03 만듦, 9a7daf0 푸시)**: 학교 관리 › '역량 성장' 칸·학생 상세 '역량 변화'·보고서 '역량별 성장' 절(`js/04` 끝 `SchoolGrowth`, 시험 `test_school_growth.js`, 문서 `docs/dev-03-competency-growth-2026-12-03.md`). 기간 안 첫 연습 1회 vs 마지막 연습 1회, 학생 이름 목록 보임(사용자 결정). DB 변경 없음. 12-03 시험 교직원·학생 계정(`backups/create_growth-test_2026-12-03.sql`)으로 실제 클론2에서 크롬 확인함 — 확인 뒤 같은 날 `backups/delete_growth-test_2026-12-03.sql`로 지움, 모두 0 확인. 학과 담당 계정(`…_dept.sql`, 맡은 학과 심리학과·경제학과)으로도 확인함: 맡은 학과만 보이고 다른 학과 기록·답변은 DB가 막음. 이 두 번째 시험 계정 8개도 같은 날 `backups/delete_growth-test_2026-12-03_dept.sql`로 지움, 모두 0 확인.
- **DEV-04 교직원 연습 과제 (2026-12-07 검토·시안 → 같은 날 사용자 "만들어"로 만듦)**: 교직원·학과 담당(맡은 학과에만)이 "기관·직무 맞춤 면접 3회" 같은 과제를 내고, 진행은 이미 저장되는 `interview_records`(`created_at`·`purpose`·`company_id`)로 셈(학생 쪽 쓰기 없음, 다 했는지는 횟수만, 알림은 홈 카드만 — 사용자 결정). 학교 관리 › 연습 과제(`js/04` 끝 `TaskCalc`·`SchoolTasks`), 학생 홈 맨 위 카드(`js/16` 끝 `HomeTasks`, `03` `renderDashboard`에서 try로 한 줄). 표는 `supabase/clone/047_practice_tasks.sql`(+ `_rollback`, 시험 `tests/047_practice_tasks.sql`·`check_sql_047.js`) — 12-07 사용자가 클론2에서 실행·적용(시험 `OK · 확인 26건`, 정책 4, 새 WARN 없음), 표가 없으면 "아직 준비되지 않았어요"·학생 홈은 예전 그대로. 시험 `test_practice_tasks.js`, 크롬은 가짜 자료로 확인(DB에 안 보냄), 12-07 시험 계정(`backups/create_task-test_2026-12-07.sql`, 레포에 안 올림)으로 교직원·학과 담당·학생 실제 크롬 확인함(문서 10절) — 같은 창에서 계정이 바뀌면 앞 사람 과제 상세·양식·기록이 남던 것을 `SchoolTasks.forUid`로 고침(시험 [7]). 같은 날 사용자 확인 뒤 `backups/delete_task-test_2026-12-07.sql`로 지움(백업 `clone2_task-test_2026-12-07.json`), 모두 0·계정 8 확인 — DEV-04 클론2에서 끝. `StartFlow`는 고치지 않음(기관 미리 고르기는 2단계). 지우기 버튼 없음(과제 닫기·다시 열기). 시안 `docs/dev-04-practice-tasks-mockup.html`, 문서 `docs/dev-04-practice-tasks-review-2026-12-07.md`(10절 만든 것). 클론2에 적용하면 끝 — 운영으로 옮기는 일은 별개. **2단계(12-07, DEV-05 결정 1번 "보고서 절 + 과제 틀")**: 이용 보고서 '연습 과제' 절·엑셀 줄(`SchoolTasks.rpSec`·`csvRows`, 보고서 기간과 겹치는 과제, 다 했는지는 과제 기간 기준, 표가 없으면 절 없음 — `School.rpBuild`·`rpCsv`에 try로 한 줄씩), 새 과제 양식의 과제 틀 4개(`TPL`·`useTpl`, 직접 적은 이름·대상 학과는 그대로), 상세 '이 과제 다시 내기'(`newForm(t, true)`, 학과 담당은 맡은 학과만). 목록·보고서가 같이 쓰는 정리는 `sync()`. DB 변경 없음, 시험 [8]·[9](모두 127건), 가짜 자료로 크롬 확인(문서 11절). **2단계 나머지(12-08, 사용자 "1~5번까지 진행", 문서 12절)**: 과제 카드에서 기관을 정한 과제는 그 기관이 골라진 채로 면접 준비가 열림(`StartFlow.pickFromHome(kind, co)` → 새 `preCo`, 다른 StartFlow는 그대로) · 점수 기준(`min_score` 1~100, `TaskCalc.ms`·`whatMs`, `supabase/clone/049_practice_tasks_score.sql` + created_by 색인 — 049 전에도 앱은 예전대로, 학생 홈은 `select('*')`) · 교직원 한마디(`js/05` 끝 `RecordComments`, 새 표 `supabase/clone/050_record_comments.sql`(+ `_rollback`, 권한 시험 `tests/050_record_comments.sql`), 학생은 지난 기록·홈 알림에서 읽음, 표가 없으면 안 보임 — 12-08 고치기 추가: 쓴 사람만 글만, `supabase/clone/051_record_comments_edit.sql`(+ `_rollback`, 권한 시험 `tests/051_record_comments_edit.sql`, 고친 때 `edited_at`은 트리거가 채움, 051 전엔 고치기 버튼 없음, 시험 `test_record_comments.js` [8]·`check_sql_051.js`, 문서 12-11절, 12-08 사용자가 클론2에 051·tests/051 실행 — 읽기로 확인함 · 12-08 학생이 질문에 받은 한마디에서 '이 질문 다시 연습하기' → 그 질문 하나로 복습 면접(`RecordComments.retry`, 결과 화면 '약한 문항 다시'와 같은 `reviewOverride` 길이라 StartFlow는 그대로, 꼬리질문 빼고, DB 변경 없음, 시험 [9], 문서 12-12절) · 12-08 한마디 읽음: `supabase/clone/052_record_comments_seen.sql`(+ `_rollback`, 시험 `tests/052_record_comments_seen.sql`, 칸 `seen_at`은 함수 `record_comments_seen`만 채움 — 표 권한·정책 그대로), 교직원 기록 창 '학생이 읽음/아직 안 읽음'·학교 관리 학생 상세 '학생에게 남긴 한마디'(`RecordComments.stuLoad`), 다른 기기에서 읽었으면 홈 알림 없음, 052 전엔 예전 그대로, 시험 [10]·`check_sql_052.js`, 문서 12-13절, 12-08 사용자가 클론2에 052 실행(두 번째에 적용됨) — 읽기로 확인함 · 12-08 이용 보고서 '교직원 피드백 (한마디)' 절·엑셀 줄(`RecordComments.rpLoad`·`rpCalc`·`rpSec`·`csvRows`, `School.rpBuild`·`rpCsv`에 try로 한 줄씩, 남긴 한마디·받은 학생·읽음 %·받은 뒤 다시 연습·점수 전→후·학과별, 표가 없으면 절 없음, DB 변경 없음, 시험 [11], 문서 12-14절) · 12-08 현황 '다음 상담에 참고'에 사유 셋(점수 떨어짐·과제 0회·한마디 안 읽음)과 학생 목록 칩(`js/04` 끝 `SchoolHelp`, 과제는 `SchoolTasks`가 읽은 것을 같이 씀, 표·칸이 없으면 그 사유 없음, DB 변경 없음, 시험 `test_school_help.js`, 문서 12-15절) · 12-08 한마디 틀: 교직원 쓰는 칸 위 접어 둔 '자주 쓰는 문장' 9개(역량 7가지에 맞춤, 누르면 커서 자리에 넣고 고쳐 씀, 보내는 건 남기기 때만, `RecordComments.TPL`·`tplIns`, DB 변경 없음, 시험 [12], 문서 12-16절) · 12-08 위 것 모두 시험 계정(`backups/create_s3-check_2026-12-08.sql`, Claude가 직접 만듦 — 사용자 요청)으로 실제 크롬 확인(`scripts/e2e/check_1208_live.js`, 문서 12-17절) — 같은 날 사용자가 `backups/delete_s3-check_2026-12-08.sql`로 지움, 모두 0·계정 8·기록 1 확인 · 12-08 한마디 뒤 학생이 그 질문을 다시 연습했는지(교직원 기록 창 "다시 연습했어요 · 59점 → 72점"·학생 상세 짧은 글, 한마디 뒤 기록에서 같은 질문 글, `RecordComments.afterFor`, 못 읽으면 안 보임, DB 변경 없음, 시험 [13], 문서 12-18절). · 12-08 학교 관리 학생 상세 '받은 연습 과제'(진행 중·시작 전·30일 안 끝난 것, 진행 n/need회, 누르면 과제 상세, 과제·기록은 연습 과제 칸이 읽은 것을 같이 씀 — `SchoolHelp.stuTasks`·`paintStu`, 표 없으면 칸 숨김, 기록 못 읽으면 "–")·'다음 상담에 참고' 줄 '최근 기록' 버튼(닫으면 현황 그대로, `recBtn`), DB 변경 없음, 시험 `test_school_help.js` [7], 문서 12-19절 · 12-08 한마디 틀 '내 문장'(교직원이 자기 문장을 이 기기에만 계정별로 `zp_rc_mytpl:<id>`, 12개·120자, 서버 안 보냄, `RecordComments.my*`, 시험 [14], 문서 12-20절) 시험 `test_practice_tasks.js` [10]·`test_record_comments.js`·`check_sql_048_050.js`. 12-08 사용자가 클론2에서 048·049·050·tests/050 실행 — 읽기로 확인함(주제 24·칸·색인·정책 3·남은 시험 자료 0·새 WARN 없음, 문서 12-9절). 같은 날 시험 계정 4개(`backups/create_stage2-check_2026-12-08.sql`, 레포에 안 올림)로 교직원·학과 담당·학생 실제 크롬 확인함(문서 12-10절, `scripts/e2e/login.js`·`check_stage2_live.js`, `E2E_ONLINE=1`) — 백업 `backups/clone2_stage2-check_2026-12-08.json` 뒤 `backups/delete_stage2-check_2026-12-08.sql`로 사용자가 지움, 모두 0·계정 8·기록 1 확인.
- **DEV-05 개발 결과 및 향후 개발 계획 (2026-12-07)**: DEV-01~04 결과와 다음 계획·결정할 것 4가지를 `docs/dev-05-results-and-plan-2026-12-07.md`에 정리(공유용 같은 내용 문서 https://claude.ai/artifact/MVsjgqoLHKbSmhpBu28MeA — 이 세션 연결(회사 계정) Claude에 있어 그 계정으로 로그인한 브라우저에서 열림, 로그인 없이 보는 `docs/dev-05-results-and-plan-2026-12-07.html`은 md에서 만듦 — md를 고치면 Docs 문서와 html도 같이). 12-07 사용자 결정: 1번 연습 과제 2단계는 보고서 절 + 과제 틀(만듦, DEV-04 줄), 2번 서버 쪽 허점·승인제는 보류(꺼내지 않음), 3번 전공 질문 검토는 검토표만(`docs/review/전공질문_예시답변_검토표_2026-12-07.xlsx`, 학과 묶음 23 시트 + 직군 60 + 기존 16 = 예시 168, 검토할 사람은 나중), 4번 Vercel은 아직 안 정함.
- **PC 한 바퀴 확인 (2026-12-07, `docs/pc-check-2026-12-07.md`)**: 기관 맞춤 면접·결과 PDF·복습 면접을 시험 학생 계정으로 크롬에서 끝까지 해 봄 — 저장 1번·미저장 0·예외 0. 토론 연습은 클론2에 토론 주제(`qb_additions`의 `HLR-`·`HLQ-` 'PT·토론')가 0개라 빈 목록 → 안내 글을 띄움(`js/13` `Debate.pickView`, 시험 `test_debate_empty.js`). 토론은 주제 자료와 AI(`debate-coach`)를 붙일 때 확인. 남은 것: 새 기기 첫 장치 점검 때 약 7초 멈춤(`FaceCoach.warm` 모델 첫 불러오기)·면접관 얼굴 58.9px 튐 1번(t1→idle, 옮기기가 0.12초 만에 끊김) — 둘 다 같은 날 고침(사용자 허락, 문서 7절: 분석을 일꾼으로·옮기기 끝 장면을 그린 뒤 바꿈 — 시험 계정으로 면접 6번 크롬 확인, 백업 `backups/clone2_imv-check_2026-12-07.json`, 지우는 SQL `backups/delete_imv-check_2026-12-07.sql`로 같은 날 사용자가 지움, 모두 0·남은 계정 8·기록 1 확인). 시험 계정은 백업(`backups/clone2_pc-check_2026-12-07.json`) 뒤 `backups/delete_pc-check_2026-12-07.sql`로 같은 날 사용자가 지움, 모두 0·남은 계정 8·기록 1 확인.
- **토론 주제·기본 점검·크롬 확인 도구 (2026-12-08)**: 클론2 토론 주제 0개 → `supabase/clone/048_common_debate_topics.sql`(직접 쓴 연습용 예시 24개, 기관 '공통 토론 주제(예시)', 실제 후기 아님, 데이터만, 사용자가 실행). `debate-coach`가 없거나 AI가 꺼져도 토론·토의·발표가 끝까지 가게 `js/13` `Debate.ask` → 기기 안 `DebateLocal`(예상 반론·짜임만 보는 기본 점검, 화면에 "AI 채점 아님", 시험 `test_debate_local.js`). 시험 계정 없이 서버 막은 크롬으로 확인하는 도구를 `scripts/e2e/`에 둠(사용법 README, 모든 `*.supabase.co` 막음, 서버가 안 막혔으면 가짜 로그인이 멈춤, run_all에는 안 들어감).
- **PC 추가 확인 1~5번 (2026-12-07 시작 → 12-08 모두 끝, 문서 8절)**: 시험 계정 `zv-pc2-check@test.invalid`(`backups/create_pc2-check_2026-12-07.sql`). 3번 새로고침·브라우저 꺼짐 → 이어서 하기(위 `flowCtx` 고침)·저장 직전 인터넷 끊김 → 기기 보관 → 다시 연결 때 1번만 저장, 5번 한 창 면접 4번 메모리 쌓임 없음. 12-08: 1번 엣지(저장 1번·일꾼·엣지 한국어 목소리, 매끄러움 크롬과 비슷, 가짜 마이크 소리는 엣지가 글로 못 바꿔 빈 '답변 완료' → 글로 답하기)·웨일(크롬 UA, 첫 답만 서버 받아 적기 없어 글로 → 둘째부터 브라우저 인식, 클론2에 서버 함수 없어서), 2번 작은 화면 125%·150%(못 누르는 곳 없음, 면접 매끄러움, 떠 있는 도움말·의견 버튼이 낮은 홈 일부 가림 — 안 고침), 4번 실전형·카메라 끔·글로 답하기(엣지, 16문항 저장 1번, 분석 0번·`nonverbal` null). 코드 변경은 `flowCtx` 하나뿐. 12-08 이어서 작은 것 고침(문서 8-8절): 낮은 PC 화면에서 떠 있는 두 버튼을 아이콘만 나란히(`css/01`, 높이 560px 이하), '카메라 끔' 기억(위 `StartFlow` 줄), 엣지 목소리 시작 멈춤은 다시 재 보니 나오지 않아 고칠 것 없음(코드 변경 없음). 시험 계정은 백업(`backups/clone2_pc2-check_2026-12-07.json`) 뒤 `backups/delete_pc2-check_2026-12-07.sql`로 12-08 사용자가 지움, 모두 0·남은 계정 8·기록 1 확인(의견함 자동 알림 2건은 SET NULL이라 SQL에서 따로 지움). 크롬 158 음성 인식 안쪽 오류로 브라우저가 통째로 꺼지던 것(12-03에도 3번)은 12-08 원인을 찾아 고침 — 앱이 듣는 도중 용어 힌트를 비우던 것이 크롬이 꺼지는 길이었음(문서 8-9), 그래도 꺼지면 이어하기로 복구됨.
- **정리한 것 (2026-12-03)**: 결과를 안 보던 DB 쓰기 6곳(`05`·`13`·`14`)이 이제 `{ error }`를 봄(시험 `test_db_write_errors.js`). `docs/ai-voice-setup.md`·서버 함수 첫 줄이 클론2를 가리킴. `supabase/clone/0xx.sql` 첫 줄의 예전 클론 주소는 만든 때 기록(`supabase/clone/README.md`). 코드 안내 글의 `supabase/sql/step*.sql`은 원본 시절 손으로 실행해 파일이 없음 — 이름마다 클론2에서 만든 `supabase/clone` 파일을 `supabase/sql/README.md`에 적음(클론2에 모두 있는 것 읽기로 확인, 코드 글은 그대로). 날짜 기준(화면=기기 날짜, 서버 횟수=한국 시간, 그냥 UTC 날짜 쓰지 않음 — UTC 4곳 고침, `test_date_basis.js`)·예시 답변 데이터를 `js/00b-univ-examples.js`로·js 안 꾸밈(`IMV_CSS` 등)을 `css/09-home-imv.css`로 옮김(`test_cleanup_split.js`, 문서 `docs/cleanup-2026-12-03.md`). 인쇄 창용 `RP_CSS`·`OrgSheet.CSS`는 js에 둠.
