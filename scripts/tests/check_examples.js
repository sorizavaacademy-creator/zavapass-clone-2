// 실행: node scripts/tests/check_examples.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// 대학 질문 은행의 예시 답변(UNIV_EX) 점검 — index.html에서 그대로 꺼냄
//   · 모든 기본 질문(공통·분야·직군·전공)에 예시 답변이 있는지
//   · 새 질문(전공 92 + 직군 추가 60)의 예시가 4~5단락·팁 2~3개·공백 빼고 120~330자인지
//   · 예시에 신상(가족·건강·병역 등) 이야기, 누구나 해 보지는 않은 경험(인턴·연구실·해외 등), 빈칸 기호가 없는지
const fs = require('fs'), vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('nf'); };
const a = at(l => l.startsWith('const UNIV_QA = {')), b = at(l => l.startsWith('const UNIV_MAJOR_DUP'));
const ctx = vm.createContext({ state: {} });
// 2026-12-03 예시 답변(UNIV_EX)은 js/00b-univ-examples.js로 옮겨져 위 범위 밖에 있음 → 그 줄들만 따로 붙임
const EXD = L.filter(l => l.startsWith('const UNIV_EX = {') || l.startsWith('Object.assign(UNIV_EX, {')).join('\n');
vm.runInContext(L.slice(a, b + 1).join('\n') + '\n' + EXD + '\nthis.X = { QA: UNIV_QA, RQ: UNIV_ROLEQ, ADD: UNIV_ROLEQ_ADD, MQ: UNIV_MAJORQ, EX: UNIV_EX };', ctx);
const { QA, RQ, ADD, MQ, EX } = ctx.X;
const SENS = /(아버지|어머니|부모님|가족이|형제|종교|교회|투병|지병|결혼|연애|군\s?(생활|복무)|입대|전역|나이가|출신 지역|고향)/;
const EXP = /(인턴|연구실|교환학생|해외|창업|공모전 수상|대외활동)/;
let issues = 0; const bad = m => { issues++; console.log('  ' + m); };

const bank = [QA.first, QA.last, ...['common', 'gov', 'pubcorp', 'corp', 'startup', 'medical', 'welfare', 'major'].flatMap(k => QA[k] || [])]
  .concat(Object.values(RQ).flatMap(gs => Object.values(gs).flat()), MQ.flatMap(g => g.qs)).map(x => x.q);
const missing = [...new Set(bank)].filter(q => !EX[q]);
console.log(`기본 질문 ${new Set(bank).size}개 중 예시 없음 ${missing.length}개`);
missing.forEach(q => bad('예시 없음: ' + q));

const fresh = MQ.flatMap(g => g.qs.map(x => x.q)).concat(Object.values(ADD).flatMap(gs => Object.values(gs).flat().map(x => x.q)));
const lens = [];
for (const q of fresh) {
  const e = EX[q]; if (!e) continue;
  if (e.a.length < 4 || e.a.length > 5) bad(`단락 ${e.a.length}: ${q}`);
  if (e.p.length < 2 || e.p.length > 3) bad(`팁 ${e.p.length}: ${q}`);
  const n = e.a.reduce((s, x) => s + x[1].replace(/\s/g, '').length, 0); lens.push(n);
  if (n < 120 || n > 330) bad(`길이 ${n}: ${q}`);
  const all = e.a.map(x => x[1]).join(' ');
  if (SENS.test(all)) bad('신상 낱말: ' + q);
  if (EXP.test(all)) bad('경험 전제 낱말: ' + q);
  if (/[○△□◇]/.test(all)) bad('빈칸 기호: ' + q);
}
// 원래 있던 예시까지 모든 예시: 본인 가족 사정·건강·병역·종교 이야기 (2026-12-02 "부모님이 운영하시는 분식집" → "아르바이트하던 분식집"으로 고침)
const SENS_ALL = /(부모님(이|께서)\s?(운영|하시는|일하)|아버지|어머니|투병|지병|군\s?(생활|복무)|입대|전역|종교|교회)/;
for (const [q, e] of Object.entries(EX)) if (SENS_ALL.test(e.a.map(x => x[1]).join(' '))) bad('모든 예시 — 신상 이야기: ' + q);
lens.sort((x, y) => x - y);
console.log(`새 질문 ${fresh.length}개 예시 길이(공백 제외) 최소 ${lens[0]} · 중간 ${lens[lens.length >> 1]} · 최대 ${lens[lens.length - 1]}`);
console.log(issues ? `문제 ${issues}건` : '문제 없음 (모든 기본 질문에 예시 · 단락·팁·길이 · 신상·경험 전제·빈칸 기호 0)');
