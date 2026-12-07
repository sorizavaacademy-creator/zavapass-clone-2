// 실행: node scripts/tests/test_debate_empty.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-07 PC 한 바퀴 확인 때 클론2에 토론·발표 주제가 0개라 '주제 고르기'에 빈 목록만 보이던 것 → 안내 글을 띄움
//   실제 Debate 코드를 꺼내 시험: ① 주제 0개 → 안내 글 ② 주제 있음 → 안내 글 없고 목록 ③ 서버 오류 → 던짐(open이 받아 "불러오지 못했어요") ④ data가 null → 0개
const vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
const i0 = at(l => l.startsWith('const Debate = {')); const D = L.slice(i0, at(l => l === '};', i0) + 1).join('\n');
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('  FAIL', m); } };
function make(rpc) {
  const out = { body: '', foot: '' };
  const ctx = vm.createContext({ console, Math, JSON, String, Object, Array, RegExp, Number, Promise, setInterval, clearInterval, localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: () => null, querySelector: () => null }, escapeHtml: s => String(s), showToast() {}, sb: { rpc } });
  vm.runInContext(D + '\nthis.Debate = Debate;', ctx);
  const d = ctx.Debate;
  Object.assign(d, { title() {}, stepNames() {}, step() {}, stopTimer() {}, closeBtn: () => '', body: h => { out.body = h; }, foot: h => { out.foot = h; } });
  return { d, out };
}
(async () => {
  console.log('[1] 주제 0개 → 안내 글');
  { const { d, out } = make(async () => ({ data: [], error: null })); await d.loadTopics(); d.orgs = []; d.s = { tid: '', kind: 'debate', seed: 0.5, real: true }; d.pickView();
    ok(/dbt-empty/.test(out.body), '안내 글이 없음'); ok(/주제가 준비되지 않았어요/.test(out.body), '안내 문장이 없음'); ok(!/Debate\.prep\(/.test(out.body), '빈데 목록 단추가 있음'); ok(/전체 기관 \(0개 주제\)/.test(out.body), '0개 표시'); }
  console.log('[2] 주제 있음 → 안내 글 없음');
  { const rows = [1, 2, 3].map(i => ({ id: 'HLR-' + i, talent_id: 'T1', company: '어느 공사', qtype: 'PT·토론', question: '주제 ' + i, job_detail: '', year: 2025 }));
    const { d, out } = make(async () => ({ data: rows, error: null })); await d.loadTopics(); d.orgs = [{ talent_id: 'T1', name: '어느 공사', grp: '공공', topics: 3 }]; d.s = { tid: '', kind: 'debate', seed: 0.5, real: true }; d.pickView();
    ok(!/dbt-empty/.test(out.body), '주제가 있는데 안내 글'); ok((out.body.match(/Debate\.prep\(/g) || []).length === 3, '목록 3개가 아님'); }
  console.log('[3] 서버 오류 → 던짐');
  { const { d } = make(async () => ({ data: null, error: new Error('권한 없음') })); let th = null; try { await d.loadTopics(); } catch (e) { th = e; } ok(th && /권한 없음/.test(th.message), '오류를 던지지 않음'); ok(!d.topics, '실패했는데 주제를 기억함'); }
  console.log('[4] data가 null → 0개');
  { const { d } = make(async () => ({ data: null, error: null })); const t = await d.loadTopics(); ok(Array.isArray(t) && t.length === 0, '빈 배열이 아님'); }
  console.log(fails ? `실패 ${fails}건` : `OK · 확인 ${n}건`);
  process.exitCode = fails ? 1 : 0;
})();
