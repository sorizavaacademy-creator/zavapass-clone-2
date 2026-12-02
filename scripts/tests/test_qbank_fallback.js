// 실행: node scripts/tests/test_qbank_fallback.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// 대기업·공기업·병원 맞춤 면접(질문 8칸)에서 질문은행이 일부 칸만 채웠을 때, 나머지 칸을 채우는 QBank.fallback·withMajor를 실제 코드로 시험
//   OpenAI 키가 없으면 질문은행 보관함(qb_polished)에 다듬어 둔 문장이 있는 칸만 채워짐 (클론2: 대상 10곳, 345문장) → 빈 칸이 자주 생김
//   ① 칸 종류에 맞는 질문인지 (지원동기 칸 ← 지원동기 질문, 경험·역량 칸 ← 경험 질문 …) ② 직군 질문 2개 이하 ③ 영어 칸은 영어 질문
//   ④ 전공 반영 ⑤ 연속 면접에서 같은 질문 반복
const fs = require('fs'), vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
const seg = (a, b) => L.slice(a, b + 1).join('\n');
const A = seg(at(l => l.startsWith('const UNIV_QA = {')), at(l => l.startsWith('const UNIV_MAJOR_DUP')));
const iRoles = at(l => l.startsWith('const UNIV_ROLES = ')); const B = seg(iRoles, iRoles + 1);
const iPool = at(l => l.startsWith('function buildQuestionPool(')); const C = seg(iPool, at(l => l === '}', iPool));
const K = seg(at(l => l.startsWith('const FEEDBACK_STOPWORDS')), at(l => l.startsWith('const STENO_TERMS')) - 1);
const R = seg(at(l => l.startsWith('const STENO_TERMS')), at(l => l.startsWith('const LF_TPL_NEXT')) - 1);
const iU = at(l => l.startsWith('const UnivRecent = {')); const U = seg(iU, at(l => l === '};', iU));
const iQ = at(l => l.startsWith('const QBank = {')); const Q = seg(iQ, at(l => l === '};', iQ));
const code = `
var state = { flowCtx: null, currentUser: { id: 'test' } };
var STORE = {}; const localStorage = { getItem: k => (k in STORE ? STORE[k] : null), setItem: (k, v) => { STORE[k] = String(v); } };
const COMMON_QA = {}, EXAM_QA = {}, PUBLIC_COMMON_QA = []; const DEMO_UNIV_FIELDS = true;
const FIELDS = [{ id: 'corp', name: '대기업', group: '' }, { id: 'pubcorp', name: '공기업', group: '' }, { id: 'medical', name: '병원', group: '' }];
const showToast = () => {}; const sb = null; const QB_JOBS = [];
${U}
${B}
${A}
${C}
${K}
${R}
${Q}
this.X = { QBank, Rubric, UnivRecent, univMajorGroup, state, reset: () => { STORE = {}; } };
`;
const ctx = vm.createContext({ console, Math, Set, Map, JSON, String, Object, Array, RegExp, Number, Date, isNaN, parseInt });
vm.runInContext(code, ctx, { filename: 'extracted.js' });
const { QBank, Rubric, UnivRecent, state } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };

const SLOTS = (eng, co) => ['자기소개', '지원동기', '경험·역량', '경험·역량', eng ? '영어' : '인성·가치관', '직무·전공지식', co ? '기업·산업' : '직무·전공지식', '마무리'];
const FIT = { '지원동기': /^(motive|plan)$/, '경험·역량': /^experience$/, '인성·가치관': /^(personality|value)$/ };
// 서버 응답 흉내: 칸마다 확률 p로 보관함 문장이 있음 (없으면 text 없음 → fallback)
function interview(field, eng, co, p) {
  const items = SLOTS(eng, co).map((qt, i) => Math.random() < p ? { qtype: qt, text: `보관함 문장 ${qt} ${i} ${Math.random()}`, qid: i } : { qtype: qt });
  if (!items.some(it => it.text)) items[0].text = '보관함 자기소개';   // 하나도 없으면 예전 방식(다른 경로)이라 여기서는 1칸 이상 채움
  const fb = QBank.fallback(field);
  const out = items.map(it => it.text ? { q: it.text, qtype: it.qtype, qb: {} } : fb(it.qtype));
  if (QBank.withMajor) QBank.withMajor(out);
  if (QBank.withMajor) UnivRecent.add(out.filter(x => !x.qb && x.univ).map(x => x.q));   // questions()와 같은 기록 (고치기 전 코드에는 없음)
  return out;
}
const runs = 400;
for (const [field, role, dept] of [['corp', '영업', '경영학과'], ['pubcorp', '행정', '행정학과'], ['medical', '간호사', '간호학과']]) {
  for (const [eng, co] of [[false, false], [true, true]]) {
    ctx.X.reset(); state.flowCtx = { purpose: 'job', job: { field, role }, major: { dept } };
    let mismatch = 0, slots = 0, roleOver = 0, engKo = 0, engSlots = 0, withMj = 0, repeat = 0, fbN = 0, prev = [];
    const ex = [];
    for (let i = 0; i < runs; i++) {
      const out = interview(field, eng, co, 0.5);
      out.forEach(x => { if (x.qb) return; fbN++;
        const re = FIT[x.qtype]; if (re) { slots++; if (!re.test(Rubric.detectType(x.q))) { mismatch++; if (ex.length < 2) ex.push(`${x.qtype} 칸 ← ${x.q}`); } }
        if (x.qtype === '영어') { engSlots++; if (/[가-힣]/.test(x.q) || x.lang !== 'en') engKo++; } });
      if (out.filter(x => x.role).length > 2) roleOver++;
      if (out.some(x => x.mj)) withMj++;
      const mine = out.filter(x => !x.qb && x.univ).map(x => x.q);
      repeat += mine.filter(q => prev.includes(q)).length; prev = mine;
    }
    const tag = `${field}·${role}·${dept}·${eng ? '영어+회사' : '회사 없음'}`;
    console.log(`  ${tag}: 빈 칸 ${fbN} · 칸 종류 안 맞음 ${mismatch}/${slots} · 직군 질문 3개 이상 면접 ${roleOver}/${runs} · 영어 칸에 한국어 ${engKo}/${engSlots} · 전공 질문 든 면접 ${withMj}/${runs} · 직전 면접과 겹친 질문 ${(repeat / runs).toFixed(2)}개`);
    ex.forEach(x => console.log('      예: ' + x));
    ok(mismatch === 0, `${tag}: 칸 종류에 맞는 질문`);
    ok(roleOver === 0, `${tag}: 직군 질문 2개 이하`);
    ok(engKo === 0, `${tag}: 영어 칸은 영어 질문`);
    // 최근 면접 6개 질문 안에 낸 전공 질문은 쉬므로 연속 면접에서는 대략 세 번에 한 번 (일반 기관·직무 면접과 같은 규칙)
    if (!co) ok(withMj / runs >= 0.3, `${tag}: 직무·전공지식 칸이 2개면 전공 질문이 들어감 (최근 낸 것이면 쉼)`);
    ok(repeat / runs <= 0.5, `${tag}: 직전 면접과 겹친 질문 평균 0.5개 이하`);
  }
}
console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
