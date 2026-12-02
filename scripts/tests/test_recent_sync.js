// 실행: node scripts/tests/test_recent_sync.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// 최근에 낸 질문 기억(UnivRecent)이 다른 기기에서 본 면접 기록(DB)까지 합치는지 실제 코드로 시험
//   기기 A에서 면접을 보고(기록은 DB에 저장) → 처음 쓰는 기기 B에서 면접을 볼 때 A의 최근 질문을 피하는지
//   DB가 늦거나(1.5초 넘음) 오류가 나도 면접 시작이 막히지 않는지. DB는 흉내(sb 객체)로 대신함
const fs = require('fs'), vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
const seg = (a, b) => L.slice(a, b + 1).join('\n');
const A = seg(at(l => l.startsWith('const UNIV_QA = {')), at(l => l.startsWith('const UNIV_MAJOR_DUP')));
const iRoles = at(l => l.startsWith('const UNIV_ROLES = ')); const B = seg(iRoles, iRoles + 1);
const iPool = at(l => l.startsWith('function buildQuestionPool(')); const C = seg(iPool, at(l => l === '}', iPool));
const iU = at(l => l.startsWith('const UnivRecent = {')); const U = seg(iU, at(l => l === '};', iU));
const iD = at(l => l === "    const pool0 = buildQuestionPool(field, diff || '중');");
const D = seg(iD, at(l => l === '    return pool.slice(0, count);', iD));
const code = `
var state = { flowCtx: null, currentUser: { id: 'stu1' } };
var DEV = 'A', STORES = { A: {}, B: {} };
const localStorage = { getItem: k => (k in STORES[DEV] ? STORES[DEV][k] : null), setItem: (k, v) => { STORES[DEV][k] = String(v); } };
var DB = { records: [], answers: [], delay: 0, fail: false, calls: 0 };
// supabase 흉내: from(t).select().eq().order().limit() / .in() 를 await 하면 { data, error }
const sb = { from(t){ DB.calls++; const q = { _t: t, _in: null,
  select(){ return q; }, eq(){ return q; }, order(){ return q; }, limit(n){ q._lim = n; return q; }, in(c, ids){ q._in = ids; return q; },
  then(res){ const out = () => DB.fail ? { data: null, error: { message: 'x' } }
      : q._t === 'interview_records' ? { data: DB.records.slice().sort((a, b) => b.created_at - a.created_at).slice(0, q._lim || 999), error: null }
      : { data: DB.answers.filter(a => q._in.includes(a.record_id)), error: null };
    setTimeout(() => res(out()), DB.delay); } }; return q; } };
const COMMON_QA = {}, EXAM_QA = {}, PUBLIC_COMMON_QA = []; const DEMO_UNIV_FIELDS = true;
${U}
${B}
${A}
${C}
function pickLocal(field, diff, count){
${D}
}
this.X = { UnivRecent, pickLocal, state, setDev: d => { DEV = d; }, DB, STORES };
`;
const ctx = vm.createContext({ console, Math, Set, Map, JSON, String, Object, Array, RegExp, Number, Date, Promise, setTimeout });
vm.runInContext(code, ctx, { filename: 'extracted.js' });
const { UnivRecent, pickLocal, state, setDev, DB, STORES } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
const field = { id: 'corp', name: '대기업', group: '' };

async function scenario(useSync) {
  DB.records.length = 0; DB.answers.length = 0; DB.delay = 0; DB.fail = false;
  Object.keys(STORES.A).forEach(k => delete STORES.A[k]); Object.keys(STORES.B).forEach(k => delete STORES.B[k]);
  UnivRecent._syncAt = 0; UnivRecent._syncUser = null;
  state.flowCtx = { purpose: 'major', major: { dept: '경영학과' } };
  // 기기 A에서 면접 1번 → DB에 저장 (처음 쓰는 기기는 난이도 순서 때문에 같은 질문부터 고르므로, 기억을 합치지 않으면 A와 겹침)
  setDev('A'); let last = [];
  for (let n = 1; n <= 1; n++) {
    const qs = pickLocal(field, '중', 5);
    DB.records.push({ id: 'r' + n, created_at: n });
    qs.forEach((x, i) => DB.answers.push({ record_id: 'r' + n, question_text: x.q, question_index: i }));
    last = qs.slice(1, -1).map(x => x.q);   // 바로 앞 면접 (전공 질문은 묶음에 4개뿐이라 두 번 전 면접과는 겹칠 수 있음)
  }
  // 처음 쓰는 기기 B에서 면접
  setDev('B'); UnivRecent._syncAt = 0;
  if (useSync) await UnivRecent.sync();
  const mid = pickLocal(field, '중', 5).slice(1, -1).map(x => x.q);
  return mid.filter(q => last.includes(q)).length;
}
(async () => {
  console.log('[1] 기기 A에서 전공·경험 면접 1번(경영학과, 5문항) → 기기 B에서 면접 (200번)');
  let w = 0, wo = 0;
  for (let i = 0; i < 200; i++) { wo += await scenario(false); w += await scenario(true); }
  console.log(`  기기 B 면접이 A의 바로 앞 면접과 겹친 질문 (평균): 합치기 전 ${(wo / 200).toFixed(2)}개 → 합친 뒤 ${(w / 200).toFixed(2)}개`);
  ok(w / 200 === 0, '다른 기기의 최근 면접 질문과 겹치지 않음');
  ok(wo / 200 > 0.5, '(비교) 합치지 않으면 겹침이 생김');

  console.log('[2] 합치는 순서');
  DB.records.length = 0; DB.answers.length = 0; DB.delay = 0; DB.fail = false; setDev('B');
  STORES.B = {}; UnivRecent._syncAt = 0; UnivRecent._syncUser = null;
  UnivRecent.add(['이 기기만1', '공통Q']);
  DB.records.push({ id: 'old', created_at: 1 }, { id: 'new', created_at: 2 });
  DB.answers.push({ record_id: 'old', question_text: '옛날Q', question_index: 0 }, { record_id: 'new', question_text: '최근Q2', question_index: 1 },
    { record_id: 'new', question_text: '최근Q1', question_index: 0 }, { record_id: 'new', question_text: '공통Q', question_index: 2 });
  await UnivRecent.sync();
  const got = UnivRecent.list().join(',');
  console.log('  ' + got);
  ok(got === '최근Q1,최근Q2,공통Q,옛날Q,이 기기만1', 'DB 기록(최근 면접부터, 면접 안에서는 문항 순서) → 이 기기에만 있는 기록, 중복 없음');

  console.log('[3] DB가 늦거나 오류일 때');
  STORES.B = {}; UnivRecent.add(['이 기기Q']);
  UnivRecent._syncAt = 0; UnivRecent._syncUser = null; DB.delay = 3000;
  let t0 = Date.now(); await UnivRecent.sync(); const ms = Date.now() - t0;
  console.log(`  3초 늦는 DB: ${ms}ms 만에 넘어감 · 기억 ${UnivRecent.list().join(',')}`);
  ok(ms < 1800 && UnivRecent.list().join(',') === '이 기기Q', '1.5초 뒤 이 기기 기록만으로 진행');
  DB.delay = 0; DB.fail = true; UnivRecent._syncAt = 0;
  await UnivRecent.sync();
  ok(UnivRecent.list().join(',') === '이 기기Q', 'DB 오류면 이 기기 기록 그대로');
  DB.fail = false; state.currentUser = null; UnivRecent._syncAt = 0; const c0 = DB.calls;
  await UnivRecent.sync();
  ok(DB.calls === c0, '로그인 안 했으면 DB를 부르지 않음');
  state.currentUser = { id: 'stu1' };
  const c1 = DB.calls; UnivRecent._syncAt = Date.now(); UnivRecent._syncUser = 'stu1'; await UnivRecent.sync();
  ok(DB.calls === c1, '1분 안에 다시 부르면 DB를 다시 묻지 않음');
  console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
  setTimeout(() => process.exit(fails ? 1 : 0), 50);   // 늦는 DB 흉내의 타이머를 기다리지 않음
})();
