// 실행: node scripts/tests/test_presence_auth.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-07 접속 표시(Activity, user_presence)의 실패 상황
//   ① 로그인이 끊긴 채 화면이 열려 있으면 30초마다 401이 끝없이 쌓였음 (12-03 클론2 서버 기록 114건)
//      → 401이면 반복을 멈추고, 다음 setPresence(화면 옮김·다시 로그인)에서 다시 시작
//   ② 오류 글에 표 이름만 있어도(권한 거절·지운 계정의 409) '표가 없다'고 보고 접속 기록을 끝까지 꺼 버렸음 → 정말 표가 없을 때만 끔
const vm = require('vm');
const { readApp, finders, checker, mkClock } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { obj } = finders(L);
const { ok, done } = checker();
const SRC = obj('Activity');

/** plan(): 부를 때마다 돌려줄 결과 — { status, error } 또는 'throw'(인터넷 끊김) */
function make(planFn) {
  const clock = mkClock(0), calls = [], warns = [];
  const sb = { from: t => ({ upsert: row => { calls.push(row.screen); const p = planFn(calls.length);
    return p === 'throw' ? Promise.reject(new Error('Failed to fetch')) : Promise.resolve(Object.assign({ data: null, error: null, status: 201 }, p)); },
    insert: () => Promise.resolve({ error: null, status: 201 }) }) };
  const ctx = vm.createContext({ sb, state: { currentUser: { id: 'u1' } }, document: { visibilityState: 'visible' }, Object, Promise, String, Date,
    setInterval: clock.setInterval, clearInterval: clock.clearInterval, console: { warn: (...a) => warns.push(a.join(' ')), log() {} } });
  vm.runInContext(SRC + '\nthis.A = Activity;', ctx);
  return { A: ctx.A, clock, calls, warns };
}
const flush = () => new Promise(r => setTimeout(r, 0));
const run = async (clock, ms) => { for (let t = 0; t < ms; t += 30000) { clock.tick(30000, 30000); await flush(); await flush(); } };
const OK = { status: 201 }, NOAUTH = { status: 401, error: { code: 'PGRST301', message: 'JWT expired' } };

(async () => {
  console.log('[1] 평소');
  { const { A, clock, calls } = make(() => OK);
    await A.setPresence('home'); await run(clock, 300000);
    ok(A.hb && calls.length === 11, `5분 동안 처음 1번 + 30초마다 10번 (${calls.length})`); }

  console.log('[2] 로그인이 끊김 (401)');
  { const { A, clock, calls, warns } = make(n => n <= 2 ? OK : NOAUTH);
    await A.setPresence('home'); await run(clock, 600000);
    ok(calls.length === 3 && !A.hb, `세 번째에 401 → 반복 멈춤, 10분 동안 더 보내지 않음 (${calls.length}번, 예전엔 21번)`);
    ok(!A.disabled && warns.length === 0, '접속 기록을 끄거나 경고를 쌓지 않음 (다시 로그인하면 바로 다시 씀)'); }
  { const { A, clock, calls } = make(() => NOAUTH);
    await A.setPresence('home'); await run(clock, 300000);
    ok(calls.length === 1 && !A.hb, `처음부터 401 → 한 번만 보내고 반복을 켜지 않음 (${calls.length})`); }
  { let auth = false; const { A, clock, calls } = make(() => auth ? OK : NOAUTH);
    await A.setPresence('home'); await run(clock, 120000); const before = calls.length;
    auth = true; await A.setPresence('dashboard'); await run(clock, 120000);
    ok(before === 1 && A.hb && calls.length === 1 + 1 + 4, `다시 로그인한 뒤 화면을 옮기면 반복이 다시 켜짐 (${before} → ${calls.length})`); }

  console.log('[3] 표는 있는데 난 오류 — 끄지 않음');
  { const { A, clock, calls, warns } = make(n => n === 2 ? { status: 403, error: { code: '42501', message: 'new row violates row-level security policy for table "user_presence"' } } : OK);
    await A.setPresence('home'); await run(clock, 120000);
    ok(!A.disabled && A.hb && calls.length === 5 && warns.some(w => /접속 기록 실패/.test(w)), `권한 거절 한 번 → 경고만 남기고 계속 (${calls.length}번, 예전엔 표 이름 때문에 꺼짐)`); }
  { const { A, clock, calls } = make(n => n === 1 ? { status: 409, error: { code: '23503', message: 'insert or update on table "user_presence" violates foreign key constraint' } } : OK);
    await A.setPresence('home'); await run(clock, 60000);
    ok(!A.disabled && calls.length === 3, `지운 계정의 409 → 끄지 않음 (${calls.length})`); }
  { const { A, clock, calls } = make(n => n === 2 ? 'throw' : OK);
    await A.setPresence('home'); await run(clock, 90000);
    ok(!A.disabled && A.hb && calls.length === 4, `인터넷이 잠깐 끊김 → 계속 (${calls.length})`); }

  console.log('[4] 정말 표가 없을 때 — 예전처럼 끔');
  { const { A, clock, calls, warns } = make(() => ({ status: 404, error: { code: 'PGRST205', message: "Could not find the table 'public.user_presence' in the schema cache" } }));
    await A.setPresence('home'); await run(clock, 60000); await A.setPresence('x');
    ok(A.disabled && calls.length === 1 && warns.length === 1, `표 없음 → 끄고 안내는 한 번, 그 뒤로 보내지 않음 (${calls.length}번 · 경고 ${warns.length})`); }
  { const { A } = make(() => ({ status: 404, error: { code: '42P01', message: 'relation "public.user_presence" does not exist' } }));
    await A.setPresence('home');
    ok(A.disabled, 'relation … does not exist(42P01) → 끔'); }

  console.log('[5] 로그아웃');
  { const { A, clock, calls } = make(() => OK);
    await A.setPresence('home'); await A.offline(); await run(clock, 120000);
    ok(!A.hb && calls[calls.length - 1] === 'offline' && calls.length === 2, `offline 한 번 보내고 반복 멈춤 (${calls.join(',')})`); }

  done();
})();
