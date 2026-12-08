# 시험 안내 — 새 기능에는 실패 상황 시험을 같이 (2026-12-02)

DEV-02 안정화에서 고친 문제 대부분은 **잘 될 때가 아니라 실패할 때**(서버 없음·키 없음·늦음·1,000행 넘음·두 번 누름) 생기는 것이었습니다.
그래서 새 기능을 넣거나 고칠 때는 **잘 되는 경우 1개 + 실패하는 경우 여러 개**를 시험으로 같이 만듭니다.

## 한 번에 돌리기

```bash
# Node가 있으면
node scripts/tests/run_all.js
# Node가 없으면 (Windows · Cursor 실행 파일을 Node처럼 씀)
ELECTRON_RUN_AS_NODE=1 "/c/Users/user/AppData/Local/Programs/cursor/Cursor.exe" scripts/tests/run_all.js
```

- `scripts/tests/` 안의 `test_*.js`, `check_*.js`, `check_*.mjs`를 저절로 찾아 모두 돌립니다. 새 시험은 이름만 이렇게 지으면 됩니다.
- 하나라도 실패하면 `✗` 줄과 실패한 내용이 나오고 종료 코드가 1입니다.
- **커밋 전에 반드시 `run_all`이 모두 `✓`여야 합니다.**
- 시험 하나만 돌릴 때: `node scripts/tests/test_sball.js index.html`

## 시험 공용 도구 `scripts/tests/lib/app.js`

| 이름 | 하는 일 |
|---|---|
| `readApp(file)` | `index.html`과 나눠 둔 `js/`·`css/` 파일을 화면이 읽는 순서대로 한 글로 합침. 파일을 나눠도 시험은 그대로 |
| `finders(L)` → `at`, `obj`, `fnSrc` | 코드 줄 찾기. `obj('ServerStt')`는 `const ServerStt = {` … `};` 통째로, `fnSrc('async function sbAll(')`은 함수 하나 |
| `checker()` → `ok`, `done` | `ok(조건, '설명')`으로 세고, `done()`이 '모두 통과'/'실패 N건'과 종료 코드를 정함 |
| `mkClock()` | 가짜 시계. `tick(30000)`으로 30초가 흐른 것처럼 타이머를 부름 (실제로 기다리지 않음) |
| `fail.*` | 서버 실패 흉내 (아래 표) |

### `fail` — supabase-js가 실제로 돌려주는 모양 그대로

| 흉내 | 언제 생기나 | 앱이 해야 할 것 |
|---|---|---|
| `fail.network` | Edge Function이 배포 안 됨 · 인터넷 끊김 | 멈추지 않고 대체 동작(브라우저 음성인식·기본 질문 등) + 안내 |
| `fail.http('no_key')` | 서버에 API 키 없음 (`OPENAI_API_KEY` 등) | 이 면접 동안 그 기능 끄기 · 같은 요청 반복 안 함 |
| `fail.http('limit', 429)` | 오늘 한도 초과 | 끄지 말고 '한도' 안내 |
| `fail.hang` | 답이 안 옴 | 시간 초과 후 실패 처리 (영원히 기다리지 않음) |
| `fail.rls` | DB 권한 정책에 막힘 (42501) | 오류를 숨기지 말고 알림 · 빈 목록으로 바꾸지 않음 |
| `fail.dup` | 같은 것을 두 번 저장 (23505) | 이미 저장된 것을 찾아 씀 · 두 번 저장 안 됨 |
| `fail.none` | `.single()`에 행 없음 (PGRST116) | 가입 직후 프로필 없음 등 → 만들어 주거나 안내 |
| `fail.rows(2500)` | 1,000행이 넘는 목록 | `sbAll`로 나눠 받아 모두 보임 |

## 새 기능을 넣을 때 확인할 실패 상황

기능에 해당하는 줄만 시험으로 만듭니다.

- [ ] **서버 함수 없음·키 없음** — `fail.network`, `fail.http('no_key')`: 화면이 멈추거나 답을 버리지 않는가
- [ ] **늦음** — `fail.hang` + 시간 초과: 버튼이 '처리 중'에 멈춰 있지 않은가
- [ ] **인터넷 끊김 → 다시 연결** — 저장 못 한 것이 보관됐다가 다시 올라가는가
- [ ] **1,000행 넘음** — 관리자 목록·통계가 잘리지 않는가 (`sbAll`)
- [ ] **권한 없음(RLS)** — 학생이 남의 것·관리용 칸을 못 건드리는가, 막혔을 때 안내가 나오는가
- [ ] **두 번 누름·두 번 저장** — 같은 기록이 두 개 생기지 않는가
- [ ] **휴대폰** — 소리 자동재생 막힘, 화면 꺼짐, 마이크 권한 거절
- [ ] **빈 값·이상한 값** — 점수 없음, 0, 6점 이상, 글자 수 0
- [ ] **기능을 끈 상태** — AI 끔·한도 0일 때도 화면이 끝까지 가는가

DB(정책·트리거)를 바꾸면 SQL로도 시험합니다: 학생·관리자 계정으로 바꿔 해 보고 마지막에 일부러 오류를 내서 되돌리는 DO 블록
(예: `supabase/prod_security_2026-12-02/03_verify.sql`).

## 시험 파일 틀

`scripts/tests/test_sball.js`가 실제 예시입니다. 새 파일은 이 모양을 복사해 씁니다.

```js
// 실행: node scripts/tests/test_<기능>.js index.html
// <기능>: 무엇이 실패할 때 어떻게 돼야 하는지 한 줄
const vm = require('vm');
const { readApp, finders, checker, fail } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();

// 시험할 코드만 꺼내 빈 상자에서 실행 (필요한 전역만 넣어 줌)
const ctx = vm.createContext({ Promise, console, setTimeout, clearTimeout,
  sb: { functions: { invoke: fail.network } } });
vm.runInContext(obj('MyFeature') + '\nthis.F = MyFeature;', ctx);

(async () => {
  console.log('[1] 잘 될 때');
  // ok(..., '…');
  console.log('[2] 서버가 없을 때');
  // ok(..., '멈추지 않고 대체 동작');
  console.log('[3] 늦을 때 / 두 번 누를 때 / 1,000행 넘을 때 …');
  done();
})();
```

## 화면으로 확인

시험이 모두 통과해도, 화면을 바꾼 경우에는 로컬 서버(`http://localhost:5500/`)에서 직접 눌러 보거나 headless Edge로 페이지 오류가 0인지 확인합니다.

2026-12-08부터 크롬 확인 도구가 레포에 있습니다(`scripts/e2e/`, 사용법은 `scripts/e2e/README.md`). 서버를 막은 크롬에서 가짜 학생·교직원으로 화면을 확인하므로 시험 계정도, 지울 시험 자료도 생기지 않습니다. 실제 로그인·저장까지 봐야 할 때만 클론2 시험 계정을 만듭니다.
