// 실행: node scripts/tests/check_roleq.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// 새 직군 질문(UNIV_ROLEQ_ADD) 문장 점검 — index.html에서 그대로 꺼냄
const fs = require('fs'), vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('nf'); };
const a = at(l => l.startsWith('const UNIV_QA = {')), b = at(l => l.startsWith('const UNIV_MAJOR_DUP'));
const ctx = vm.createContext({ state: {} });
vm.runInContext(L.slice(a, b + 1).join('\n') + '\nthis.X = { QA: UNIV_QA, RQ: UNIV_ROLEQ, ADD: UNIV_ROLEQ_ADD, MQ: UNIV_MAJORQ };', ctx);
const { QA, ADD, RQ, MQ } = ctx.X;
const add = Object.entries(ADD).flatMap(([f, gs]) => Object.entries(gs).flatMap(([g, qs]) => qs.map(x => ({ f, g, q: x.q, d: x.d }))));
const addSet = new Set(add.map(x => x.q));
const others = [...QA.common, ...['gov','pubcorp','corp','startup','medical','welfare','major'].flatMap(k => QA[k] || [])].map(x => x.q)
  .concat(Object.values(RQ).flatMap(gs => Object.values(gs).flat().map(x => x.q)).filter(q => !addSet.has(q)))
  .concat(MQ.flatMap(g => g.qs.map(x => x.q)));
const norm = s => String(s).toLowerCase().replace(/(말씀해\s?주세요|무엇인가요|하겠습니까|생각하나요|있나요|인가요)/g, '').replace(/[^가-힣a-z0-9]/g, '');
const sim = (x, y) => { x = norm(x); y = norm(y); const g = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; }; const A = g(x), B = g(y); let n = 0; for (const [k, c] of A) n += Math.min(c, B.get(k) || 0); return 2 * n / (x.length - 1 + y.length - 1); };
let issues = 0;
const bad = (m) => { issues++; console.log('  ' + m); };
console.log(`새 직군 질문 ${add.length}개`);
for (const x of add) {
  if (!/(니까\?|요\?|주세요\.)$/.test(x.q)) bad(`끝맺음: ${x.q}`);
  if (x.q.length > 60) bad(`길이 ${x.q.length}: ${x.q}`);
  if (!['하', '중', '상'].includes(x.d)) bad(`난이도: ${x.q}`);
  if (/(인턴|아르바이트|동아리|학생회|캡스톤|교환학생|해외|공모전|대외활동|연구실|창업)/.test(x.q)) bad(`경험 전제: ${x.q}`);
  if (/(결혼|연애|가족|부모|종교|정치|나이|군대|병역|건강|장애가)/.test(x.q)) bad(`신상: ${x.q}`);
  let best = 0, hit = '';
  for (const o of others) { const s = sim(x.q, o); if (s > best) { best = s; hit = o; } }
  for (const o of add) if (o !== x) { const s = sim(x.q, o.q); if (s > best) { best = s; hit = o.q; } }
  if (best >= 0.5) bad(`비슷함 ${best.toFixed(2)}: ${x.q}  ↔  ${hit}`);
}
console.log(issues ? `문제 ${issues}건` : '문제 없음 (끝맺음·60자·경험 전제·신상·비슷한 문장 0.5 이상 모두 0)');
