// 실행: node scripts/tests/test_sball.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 많은 행 나눠 받기(sbAll): Supabase가 한 번에 1,000행까지만 주는 것 때문에 목록이 잘리지 않는지, 중간에 실패하면 어떻게 되는지
// docs/testing-guide.md 의 '실패 상황 시험' 예시 — 새 시험은 이 모양을 따라 만들면 됨
const vm = require('vm');
const { readApp, finders, checker, fail } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { fnSrc } = finders(L);
const { ok, done } = checker();

// 1) 앱 코드에서 시험할 함수만 꺼내 빈 상자(vm)에서 실행 — 화면·DB 없이 그 함수만 돌려 봄
const ctx = vm.createContext({ Promise, console });
vm.runInContext(fnSrc('async function sbAll(make, max)') + '\nthis.sbAll = sbAll;', ctx);
const { sbAll } = ctx;

// 2) 가짜 DB 질의: make()가 돌려준 것에 .range(from, to)를 부르면 결과를 줌
const q = (rangeFn) => () => ({ range: (from, to) => rangeFn(from, to) });

(async () => {
  console.log('[1] 행이 많을 때');
  { const r = await sbAll(q(fail.rows(2500)));
    ok(r.data && r.data.length === 2500 && !r.error, `2,500행 → 2,500행 모두 받음 (${r.data && r.data.length})`); }
  { const r = await sbAll(q(fail.rows(1000)));
    ok(r.data.length === 1000, '딱 1,000행 → 1,000행 (다음 쪽을 한 번 더 물어 0행 확인)'); }
  { const r = await sbAll(q(fail.rows(5000)), 2000);
    ok(r.data.length === 2000, '최대치(2,000)를 주면 거기서 멈춤'); }

  console.log('[2] 중간에 실패할 때');
  { const rows = fail.rows(2500); let n = 0;
    const r = await sbAll(q((f, t) => (++n === 2 ? fail.network() : rows(f, t))));
    ok(r.data && r.data.length === 1000 && r.partial === true && !r.error, '둘째 쪽에서 끊김 → 받은 1,000행 + partial 표시 (빈 목록으로 바꾸지 않음)'); }
  { const r = await sbAll(q(fail.rls));
    ok(r.data === null && r.error && r.error.code === '42501', '첫 쪽부터 권한 없음 → 오류를 그대로 돌려줌 (빈 목록으로 숨기지 않음)'); }
  { const r = await sbAll(q(() => Promise.resolve({ data: null, error: null })));
    ok(Array.isArray(r.data) && r.data.length === 0 && !r.error, '행 없음(data=null) → 빈 목록'); }

  // 2026-12-03 sbAllIn: id를 100개씩 나눠 받는 것 — 한 묶음 안에서 중간에 끊겨도 '일부만 받음'(partial)이 사라지지 않아야 함
  console.log('[3] 긴 id 목록 (sbAllIn)');
  vm.runInContext(fnSrc('async function sbAllIn(make, col, ids, max)') + '\nthis.sbAllIn = sbAllIn;', ctx);
  const { sbAllIn } = ctx;
  const qi = (rangeFn) => () => { const o = { ids: [] }; o.in = (c, ids) => { o.ids = ids; return o; }; o.range = (f, t) => rangeFn(o.ids, f, t); return o; };
  const many = (ids, f, t) => Promise.resolve({ data: ids.flatMap(id => Array.from({ length: 12 }, () => ({ id }))).slice(f, t + 1), error: null });
  const ids = Array.from({ length: 250 }, (_, i) => i);
  { const r = await sbAllIn(qi(many), 'id', ids);
    ok(r.data.length === 3000 && !r.error && !r.partial, `id 250개 · 행 3,000개 → 모두 받음, partial 없음 (${r.data.length})`); }
  { let n = 0; const r = await sbAllIn(qi((x, f, t) => (++n === 2 ? fail.network() : many(x, f, t))), 'id', ids);
    ok(r.partial === true && !r.error && r.data.length > 0, '첫 묶음 안 둘째 쪽에서 끊김 → 받은 만큼 + partial 표시 (예전엔 표시가 사라졌음)'); }
  { let n = 0; const r = await sbAllIn(qi((x, f, t) => (++n === 3 ? fail.rls() : many(x, f, t))), 'id', ids);
    ok(r.partial === true && !r.error && r.data.length === 1200, '둘째 묶음 첫 쪽부터 막힘 → 첫 묶음 1,200행 + partial'); }
  { const r = await sbAllIn(qi(fail.rls), 'id', ids);
    ok(r.data === null && r.error && r.error.code === '42501', '처음부터 권한 없음 → 오류 그대로'); }

  // 2026-12-07 관리자 '실전 세트·자기소개 코치'(loadRealSetView): 저장된 대본(user_resumes)을 한 번에 읽어 1,000명이 넘으면 나머지가 빠졌음
  console.log('[4] 저장된 대본 모아보기 — 학생 1,000명 넘음 (loadRealSetView)');
  async function rsv(plan) {
    const c = vm.createContext({ Promise, console: { warn() {}, log() {} }, Date, state: { adminRecords: [] }, renderAdmin: async () => {}, renderRealSetView() {}, josa: (w) => w,
      document: { getElementById: () => note } });
    const note = { style: {}, textContent: '' };
    c.sb = { from: t => { const b = { select: () => b, order: () => b, in: () => b, gte: () => b, range: (f, to) => plan(t, f, to), then: (res, rej) => plan(t, 0, 999).then(res, rej) }; return b; } };   // range 없이 읽으면 Supabase처럼 1,000행까지만
    vm.runInContext(fnSrc('async function sbAll(make, max)') + '\n' + fnSrc('async function loadRealSetView(force)') + '\nthis.go = loadRealSetView;', c);
    await c.go(); return { scripts: c.state.rsScripts, note }; }
  const resumes = (n) => Array.from({ length: n }, (_, i) => ({ user_id: 'u' + i, intro_script_at: '2026-12-0' + (1 + i % 7) }));
  { const all = resumes(2500); const r = await rsv((t, f, to) => Promise.resolve({ data: t === 'user_resumes' ? all.slice(f, to + 1) : [], error: null }));
    ok(Object.keys(r.scripts).length === 2500 && r.note.style.display === 'none', `학생 2,500명 → 대본 2,500개 모두 (${Object.keys(r.scripts).length}, 예전엔 1,000)`); }
  { const r = await rsv((t) => t === 'user_resumes' ? fail.rls() : Promise.resolve({ data: [], error: null }));
    ok(Object.keys(r.scripts).length === 0 && /저장된 대본/.test(r.note.textContent), '권한 없음 → 빈 칸으로 숨기지 않고 \'저장된 대본을 읽지 못해\' 안내'); }

  // 2026-12-07 사람마다 한 줄씩 돌려주는 관리자용 DB 함수는 끝까지 나눠 받아야 함 (1,000명 넘으면 잘림)
  console.log('[5] 사람마다 한 줄인 관리자용 DB 함수');
  for (const fn of ['admin_user_emails', 'school_user_emails', 'ai_usage_admin_summary']) {
    const at = L.filter(l => l.includes(`sb.rpc('${fn}'`));
    ok(at.length > 0 && at.every(l => l.includes(`sbAll(()=>sb.rpc('${fn}')`) && /\.order\(/.test(l.slice(l.indexOf(`'${fn}'`)))), `${fn}: sbAll로 차례대로 끝까지 받음 (${at.length}곳)`);
  }

  done();
})();
