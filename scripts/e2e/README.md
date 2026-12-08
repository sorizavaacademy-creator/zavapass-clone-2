# 크롬 확인 도구 (scripts/e2e)

2026-12-08 만듦. 세션 임시 폴더에 흩어져 있던 크롬 확인 스크립트를 레포로 옮긴 것입니다.
**시험 계정 없이**, 서버(Supabase)를 막은 브라우저에서 가짜 사용자로 화면을 확인할 때 씁니다. DB에 아무것도 보내지 않으므로 지울 시험 자료가 남지 않습니다.

`run_all.js`에는 들어가지 않습니다(브라우저가 필요함). 커밋 전 시험은 여전히 `scripts/tests/run_all.js`입니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `serve.js` | 이 컴퓨터에서만 열리는 정적 파일 서버(127.0.0.1). `.git`·`.claude`는 막음 |
| `launch.sh` | 크롬·엣지를 새 프로필로 띄움. **모든 `*.supabase.co` 주소를 못 찾게** 하고(`--host-resolver-rules`), 가짜 카메라·마이크를 씀 |
| `cdp.js` | 띄운 브라우저의 앱 탭에서 JS를 실행하고, 그동안 생긴 예외·경고·실패 요청을 같이 보여 줌. `--` 뒤 인자는 스크립트 안에서 `ARGS` |
| `fake_login.js` | 서버가 막혀 있는지 먼저 확인한 뒤(안 막혀 있으면 멈춤) 가짜 학생·교직원·학과 담당으로 홈을 엶 |
| `login.js` | (12-08) **시험 계정으로 실제 로그인**. `E2E_ONLINE=1`로 띄운 브라우저에서만 씀. `@test.invalid` 계정이 아니거나 클론2가 아니면 멈춤 |
| `check_stage2_live.js` | (12-08) 시험 계정으로 실제 확인: 교직원 과제 내기(`staff-task`) · 한마디 남기기(`comment <학생 이름> <질문 번호|all> <글>`) · 지우기(`comment-del`) · 학생 홈·기록(`student`) |
| `check_1208_live.js` | (12-08) 시험 계정으로 12-08에 만든 것 실제 확인: 교직원 현황·칩·보고서(`staff-help`) · 한마디 틀로 남기고 고치기(`staff-comment`) · 학생 읽음·다시 연습(`student`) · 교직원 읽음 확인(`staff-after`) |
| `check_dev04_stage2.js` | 12-08 확인: 학생 홈(한마디 알림·과제 카드·기관 미리 고르기)·토론 기본 점검·교직원(점수 기준 칸·한마디 칸)·한마디 고치기(`comment-edit`)·학생 이 질문 다시 연습(`comment-retry`)·한마디 읽음(`comment-seen`)·보고서 교직원 피드백 절(`comment-report`)·현황 상담 참고 사유(`school-help`)·한마디 틀(`comment-tpl`)·한마디 뒤 다시 연습(`comment-after`) — 끝에 `keep`을 붙이면 화면에 남김. 표·함수 결과는 화면 안에서만 흉내 |

## 쓰는 법 (Git Bash)

```bash
N=/c/Users/user/AppData/Local/Programs/cursor/Cursor.exe     # Node가 없으면 Cursor 실행 파일을 Node처럼
ELECTRON_RUN_AS_NODE=1 $N scripts/e2e/serve.js . 5500 &        # 1) 앱 서버 (이미 떠 있으면 건너뜀)
bash scripts/e2e/launch.sh chrome 9341                         # 2) 서버 막은 크롬 (엣지는 edge)
ELECTRON_RUN_AS_NODE=1 $N scripts/e2e/cdp.js 9341 scripts/e2e/fake_login.js 2000 -- student   # 3) 가짜 학생 (staff·dept)
ELECTRON_RUN_AS_NODE=1 $N scripts/e2e/cdp.js 9341 scripts/e2e/check_dev04_stage2.js 1500 -- home   # 4) 확인 (home·debate·staff·comment-edit·comment-retry·comment-seen·comment-report·school-help·comment-tpl·comment-after·stu-tasks·comment-mine·fixes-1208·fixes-1208-stu(학생))
ELECTRON_RUN_AS_NODE=1 $N scripts/e2e/cdp.js 9341 -e "return document.title" 300            # 한 줄 실행도 됨
```

- 들려줄 소리 파일이 있으면 `E2E_WAV=파일.wav bash scripts/e2e/launch.sh chrome 9341` (없으면 크롬의 삐 소리).
- 프로필은 `%TEMP%/zv-e2e-<포트>`라 평소 쓰는 크롬과 섞이지 않습니다. 같은 포트로 다시 띄우면 앞 창은 닫힙니다.
- 실제 로그인·저장까지 볼 때(12-08부터): 클론2 시험 계정을 만든 뒤 `E2E_ONLINE=1 bash scripts/e2e/launch.sh chrome 9342` → `cdp.js 9342 scripts/e2e/login.js 6000 -- <이메일> <비밀번호>`. 시험 계정이 필요한 확인(면접 저장 1번 등)은 이렇게 합니다. 그때는 시험 계정을 만들고 백업·지우기 SQL을 `backups/`에 둡니다(CLAUDE.md 규칙). 비밀번호는 레포에 넣지 않습니다.

## 주의

- 이 도구로 운영(ZAVAPASS) 주소를 열지 않습니다. 앱의 연결 막는 장치(`__ZV_HALT`)는 그대로 둡니다.
- `fake_login.js`는 서버가 막혀 있지 않으면 아무것도 하지 않습니다. 막지 않은 브라우저에서 가짜 사용자로 DB에 쓰는 일을 막기 위해서입니다.
