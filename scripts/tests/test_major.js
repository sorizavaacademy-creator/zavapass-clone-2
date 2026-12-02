// 실행: node scripts/tests/test_major.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// index.html의 실제 코드를 잘라 와서(손으로 다시 쓰지 않음) 전공 질문·질문 고르기·규칙 꼬리질문을 시험
const fs = require('fs'), vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (pred, from = 0) => { for (let i = from; i < L.length; i++) if (pred(L[i])) return i; throw new Error('not found: ' + pred); };
const seg = (a, b) => L.slice(a, b + 1).join('\n');

const iRoles = at(l => l.startsWith('const UNIV_ROLES = '));
const A = seg(at(l => l.startsWith('const UNIV_QA = {')), at(l => l.startsWith('const UNIV_MAJOR_DUP')));
const B = seg(iRoles, iRoles + 1);
const iPool = at(l => l.startsWith('function buildQuestionPool('));
const C = seg(iPool, at(l => l.startsWith('function countByDifficulty(')) - 1);
const iD = at(l => l === "    const pool0 = buildQuestionPool(field, diff || '중');");
const iU = at(l => l.startsWith('const UnivRecent = {'));
const U = seg(iU, at(l => l === '};', iU));
const D = seg(iD, at(l => l === '    return pool.slice(0, count);', iD));
const iF = at(l => l.startsWith('const LF_DEMAND = ['));
const F = seg(iF, at(l => l === '];', iF));
const iG = at(l => l.startsWith('const FOLLOWUP_TEMPLATES = ['));
const G = seg(iG, at(l => l === '};', at(l => l.startsWith('const RULE_LINES = {'))));
const iE = at(l => l.startsWith('  mockFollowup(answer, tone, opt){'));
const E = seg(iE, at(l => l.includes('/* ④ 목소리로 읽기 */'), iE) - 1);

const code = `
var state = { flowCtx: null, currentUser: { id: 'test' } };
var STORE = {}; const localStorage = { getItem: k => (k in STORE ? STORE[k] : null), setItem: (k, v) => { STORE[k] = String(v); } };
${U}
const COMMON_QA = {}, EXAM_QA = {}, PUBLIC_COMMON_QA = []; const DEMO_UNIV_FIELDS = true;
const koKeyword = w => w; const LF_WEAK = new Set();
const VoiceBank = { loaded: true, lines: [], urlFor: () => null };
const DocQ = { nextFollow: () => null, _j: (w, p) => w + p.split('/')[1] };
var RB = null; const Rubric = { evaluate: () => RB };
${B}
${A}
${C}
${F}
${G}
const Dialog = {
${E}
};
function pickLocal(field, diff, count){
${D}
}
`;
const ctx = vm.createContext({ console, Math, Set, Map, JSON, String, Object, Array });
vm.runInContext(code, ctx, { filename: 'extracted.js' });
const run = (s) => vm.runInContext(s, ctx);

let fails = 0; const ok = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } };

// ---------- 1. 학과 → 전공 묶음 ----------
const depts = [['국어국문학과','국어국문'],['영어영문학과','외국어·어문'],['사학과','사학'],['철학과','철학'],['심리학과','심리'],['사회학과','사회학'],['미디어커뮤니케이션학과','미디어·커뮤니케이션'],['법학과','법학'],['사회복지학과','사회복지'],['경영학과','경영'],['경제학과','경제·금융'],['회계학과','회계·세무'],['화학과','화학·소재'],['생명과학과','생명과학'],['물리학과','수리·물리'],['컴퓨터공학과','컴퓨터·소프트웨어'],['전자공학과','전자·통신'],['정보통신공학과','전자·통신'],['의예과','의학'],['의학과','의학'],['간호학과','간호·보건'],['소프트웨어학부','컴퓨터·소프트웨어'],['산업디자인학과','디자인·예술'],['문헌정보학과',null],['체육교육과','교육'],['물리치료학과','간호·보건'],['통계학과','컴퓨터·소프트웨어'],['기계공학과','공학'],['  경영 학과 ','경영'],['',null]];
console.log('[1] 학과 → 전공 묶음');
for (const [d, want] of depts) { const g = run(`univMajorGroup(${JSON.stringify(d)})`); ok((g ? g.name : null) === want, `${JSON.stringify(d)} → ${g && g.name} (기대 ${want})`); }
const groups = run('UNIV_MAJORQ.map(g=>({ n:g.name, k:g.qs.length, w:g.qs.filter(x=>x.w).length }))');
ok(groups.every(g => g.k === 4 && g.w === 1), '모든 묶음이 질문 4개, 일에 쓰는 질문(w) 1개');
console.log(`  묶음 ${groups.length}개 · 학과 ${depts.length}개 확인`);

// ---------- 2. 본 면접 질문 고르기 ----------
console.log('[2] 본 면접 질문 고르기 (각 300번)');
const field = { id: 'corp', name: '대기업·중견기업', group: '' };
const dupRe = run('UNIV_MAJOR_DUP');
function sim(fc, count, N = 300) {
  run(`state.flowCtx = ${JSON.stringify(fc)}`);
  const st = { mj: [], role: [], dupGeneric: 0, dupText: 0, len: new Set(), firstLast: 0 };
  for (let i = 0; i < N; i++) {
    run('STORE = {}');   // 한 번 고를 때의 구성 (이전 면접 기억 없음)
    const qs = run(`pickLocal(${JSON.stringify(field)}, '중', ${count})`);
    st.len.add(qs.length);
    const mid = qs.slice(1, -1);
    st.mj.push(mid.filter(x => x.mj).length); st.role.push(mid.filter(x => x.role).length);
    if (fc.purpose === 'major' && fc.major && run(`univMajorGroup(${JSON.stringify(fc.major.dept)})`)) st.dupGeneric += mid.filter(x => !x.mj && dupRe.test(x.q)).length;
    if (new Set(qs.map(x => x.q)).size !== qs.length) st.dupText++;
    if (qs[0].q !== run('UNIV_QA.first.q') || qs[qs.length - 1].q !== run('UNIV_QA.last.q')) st.firstLast++;
  }
  const r = a => [Math.min(...a), Math.max(...a)].join('~');
  return { 전공질문: r(st.mj), 직군질문: r(st.role), 겹치는일반질문: st.dupGeneric, 같은문장: st.dupText, 문항수: [...st.len].join(','), 처음끝이상: st.firstLast };
}
const cases = [
  ['전공·경험 · 경영학과 · 5문항', { purpose: 'major', major: { dept: '경영학과' } }, 5, { 전공질문: '2~2' }],
  ['전공·경험 · 국어국문학과 · 7문항', { purpose: 'major', major: { dept: '국어국문학과' } }, 7, { 전공질문: '2~2' }],
  ['전공·경험 · 소프트웨어학부 · 3문항', { purpose: 'major', major: { dept: '소프트웨어학부' } }, 3, { 전공질문: '1~1' }],
  ['전공·경험 · 문헌정보학과(묶음 없음) · 5문항', { purpose: 'major', major: { dept: '문헌정보학과' } }, 5, { 전공질문: '0~0' }],
  ['기관·직무 · 경영학과 · 영업(직군 있음) · 5문항', { purpose: 'job', major: { dept: '경영학과' }, job: { field: 'corp', role: '영업' } }, 5, { 전공질문: '0~0' }],   // 직군 질문 2개로 남는 칸이 1개뿐이면 전공 질문 없음
  ['기관·직무 · 경영학과 · 영업(직군 있음) · 7문항', { purpose: 'job', major: { dept: '경영학과' }, job: { field: 'corp', role: '영업' } }, 7, { 전공질문: '1~1' }],
  ['기관·직무 · 간호학과 · 직군 없는 직무 · 5문항', { purpose: 'job', major: { dept: '간호학과' }, job: { field: 'corp', role: '아무직무' } }, 5, { 전공질문: '1~1' }],
];
for (const [name, fc, count, want] of cases) {
  const s = sim(fc, count);
  console.log(`  ${name}: ${JSON.stringify(s)}`);
  for (const k of Object.keys(want)) ok(s[k] === want[k], `${name}: ${k} ${s[k]} (기대 ${want[k]})`);
  if (fc.job && run(`univRoleGroup(${JSON.stringify(fc.job.field)}, ${JSON.stringify(fc.job.role)})`)) ok(s.직군질문 === '2~2', `${name}: 직군 질문 정확히 2개 (${s.직군질문})`);
  ok(s.겹치는일반질문 === 0 && s.같은문장 === 0 && s.처음끝이상 === 0 && s.문항수 === String(count), `${name}: 겹침·문항수·처음끝`);
}
// 직무 면접에서는 일에 쓰는 질문(w)만 나오는지
run(`state.flowCtx = ${JSON.stringify({ purpose: 'job', major: { dept: '간호학과' }, job: { field: 'corp', role: '아무직무' } })}`);
const jobMj = new Set(); for (let i = 0; i < 200; i++) { run('STORE = {}'); run(`pickLocal(${JSON.stringify(field)}, '중', 5)`).filter(x => x.mj).forEach(x => jobMj.add(x.q)); }
const wq = run(`univMajorGroup('간호학과').qs.filter(x=>x.w).map(x=>x.q)`);
ok(jobMj.size === 1 && jobMj.has(wq[0]), `직무 면접 전공 질문은 w 1개만: ${[...jobMj].join(' / ')}`);
console.log(`  직무 면접에 나온 전공 질문: ${[...jobMj].join(' / ')}`);

// ---------- 2-1. 면접을 여러 번 볼 때 반복 (6번 연속 × 200번) ----------
console.log('[2-1] 면접 6번 연속 볼 때 반복 (200번)');
function repeatStat(fc, count, memory) {
  run(`state.flowCtx = ${JSON.stringify(fc)}`);
  let pairs = 0, overlap = 0, mjRepeat = 0, anyRepeat = 0;
  for (let t = 0; t < 200; t++) {
    run('STORE = {}');
    let prev = null;
    for (let k = 0; k < 6; k++) {
      if (!memory) run('STORE = {}');
      const mid = run(`pickLocal(${JSON.stringify(field)}, '중', ${count})`).slice(1, -1);
      if (prev) {
        const o = mid.filter(x => prev.some(p => p.q === x.q));
        pairs++; overlap += o.length; if (o.length) anyRepeat++; if (o.some(x => x.mj)) mjRepeat++;
      }
      prev = mid;
    }
  }
  return { 직전면접과겹친질문수평균: +(overlap / pairs).toFixed(2), 하나라도겹친면접비율: Math.round(anyRepeat / pairs * 100) + '%', 전공질문겹친비율: Math.round(mjRepeat / pairs * 100) + '%' };
}
for (const [name, fc, count] of [['전공·경험 · 경영학과 · 5문항', { purpose: 'major', major: { dept: '경영학과' } }, 5], ['기관·직무 · 간호학과 · 직군 없는 직무 · 5문항', { purpose: 'job', major: { dept: '간호학과' }, job: { field: 'corp', role: '아무직무' } }, 5]]) {
  const before = repeatStat(fc, count, false), after = repeatStat(fc, count, true);
  console.log(`  ${name}\n    기억 없이(예전): ${JSON.stringify(before)}\n    기억하고(지금): ${JSON.stringify(after)}`);
  if (fc.purpose === 'major') ok(after.직전면접과겹친질문수평균 === 0, `${name}: 연속 면접에서 직전 면접과 겹치는 질문 0`);
  else ok(after.전공질문겹친비율 === '0%', `${name}: 직무 면접 전공 질문이 연속 면접에 겹치지 않음`);
}
run('STORE = {}');

// ---------- 2-2. 직군 질문 보강 (2026-12-02: 직군마다 2개 → 4개, 병원 직군 0 → 4) ----------
console.log('[2-2] 직군 질문 보강');
const roleCount = run(`(()=>{ const out = []; for (const [f, gs] of Object.entries(UNIV_ROLES)) for (const [g] of gs) out.push([f, g, ((UNIV_ROLEQ[f] || {})[g] || []).length]); return out; })()`);
const few = roleCount.filter(([, , n]) => n < 4);
console.log(`  직군 ${roleCount.length}개, 질문 4개 미만 직군: ${few.length ? few.map(x => x.join('/')).join(', ') : '없음'}`);
ok(few.length === 0, '모든 직군(병원 포함)에 질문 4개 이상');
const allRoleQ = run(`Object.values(UNIV_ROLEQ).flatMap(gs => Object.values(gs).flat().map(x => x.q))`);
ok(new Set(allRoleQ).size === allRoleQ.length, '직군 질문끼리 같은 문장 없음');
const jobFc = { purpose: 'job', major: { dept: '경영학과' }, job: { field: 'corp', role: '영업' } };
const saved = run(`JSON.stringify(UNIV_ROLEQ.corp['영업·마케팅'])`);
run(`UNIV_ROLEQ.corp['영업·마케팅'] = UNIV_ROLEQ.corp['영업·마케팅'].slice(0, 2)`);
const rb = repeatStat(jobFc, 5, true);
run(`UNIV_ROLEQ.corp['영업·마케팅'] = ${saved}`);
const ra = repeatStat(jobFc, 5, true);
console.log(`  기관·직무 · 대기업 영업 · 5문항 (최근 질문 기억 켬)\n    보강 전(직군 질문 2개): ${JSON.stringify(rb)}\n    보강 후(4개): ${JSON.stringify(ra)}`);
ok(ra.직전면접과겹친질문수평균 === 0, '보강 후 연속 면접에서 직전 면접과 겹치는 질문 0');
run(`state.flowCtx = ${JSON.stringify({ purpose: 'job', major: { dept: '간호학과' }, job: { field: 'medical', role: '간호사' } })}`);
const medRg = run(`univRoleGroup('medical', '간호사')`);
ok(medRg && medRg.qs.length === 4, `병원 간호사 직군 질문: ${medRg && medRg.qs.length}개`);
run('STORE = {}');
const medQs = run(`pickLocal({ id:'medical', name:'병원·의료', group:'' }, '중', 5)`).slice(1, -1);
console.log(`  병원·간호사 직무 면접 가운데 질문: ${medQs.map(x => (x.role ? '[직군] ' : x.mj ? '[전공] ' : '') + x.q).join(' / ')}`);
ok(medQs.filter(x => x.role).length === 2, '병원 직무 면접에 직군 질문 2개');
run('STORE = {}');

// ---------- 3. 규칙 꼬리질문 (녹음 문장 없음 → RULE_LINES) ----------
console.log('[3] 규칙 꼬리질문');
const isPastRe = /(셨습니까|셨나요|였나요|었습니까|었나요|셨는지|었는지|였는지|했던|났던|그 경험|그 일을|그때|그 과정|맡았던|걸렸|다시 그 상황|또 겪는다면)/;
function follow(rb, answer, root) {
  run(`RB = ${JSON.stringify(rb)}`);
  return run(`Dialog.mockFollowup(${JSON.stringify(answer)}, 'normal', { question: ${JSON.stringify(root)}, rootQuestion: ${JSON.stringify(root)} })`);
}
const expRoot = '가장 기억에 남는 수업 프로젝트에서 맡은 역할과 결과를 말씀해 주세요.';
const f1 = follow({ gate: 'ok', type: 'experience', rootType: 'experience', ctx: { exp: true, when: true, myAction: false, result: false, learn: false, chars: 120 } }, '팀 발표 준비를 같이 했습니다', expRoot);
const f2 = follow({ gate: 'ok', type: 'experience', rootType: 'experience', ctx: { exp: true, when: true, myAction: false, result: false, learn: false, chars: 120 } }, '팀 발표 준비를 같이 했습니다', expRoot);
const f3 = follow({ gate: 'ok', type: 'experience', rootType: 'experience', ctx: { exp: true, when: true, myAction: false, result: false, learn: false, chars: 120 } }, '팀 발표 준비를 같이 했습니다', expRoot);
console.log(`  경험 질문, 역할·결과·배운 점 없음 → ① ${f1.followup} [${f1.rule}] ② ${f2.followup} [${f2.rule}] ③ ${f3.followup} [${f3.rule}]`);
ok(f1.rule === 'role' && f2.rule === 'result' && f3.rule === 'learning', '빠진 순서대로 역할 → 결과 → 배운 점');
const RL = run('RULE_LINES');
ok(RL.role.includes(f1.followup) && RL.result.includes(f2.followup) && RL.learning.includes(f3.followup), '기본 문장(RULE_LINES)에서 나옴');
const sitRoot = '동료가 규칙을 어기는 것을 봤다면 어떻게 하겠습니까?';
const pastHits = [];
for (let i = 0; i < 50; i++) {
  run('Dialog._used = new Set(); Dialog._root = null;');
  const f = follow({ gate: 'ok', type: 'situation', rootType: 'situation', ctx: { firstStep: false, principle: false, reason: false, report: false, after: false, chars: 80 } }, '상황을 보고 판단하겠습니다', sitRoot);
  if (isPastRe.test(f.followup) && !/(겠습니까|셨을지)/.test(f.followup)) pastHits.push(f.followup);
}
const fs1 = (run('Dialog._used = new Set(); Dialog._root = null;'), follow({ gate: 'ok', type: 'situation', rootType: 'situation', ctx: { firstStep: false, chars: 80 } }, '상황을 보고 판단하겠습니다', sitRoot));
console.log(`  가정 질문, 첫 대응 없음 → ${fs1.followup} [${fs1.rule}] · 50번 중 과거형 ${pastHits.length}번`);
ok(fs1.rule === 'first' && pastHits.length === 0, '가정 질문에는 첫 대응부터, 과거형 없음');
const fd = follow({ gate: 'dontKnow', type: 'experience', ctx: {} }, '잘 모르겠습니다', expRoot);
ok(fd === null, '모르겠다는 답에는 꼬리질문 없음');

console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
