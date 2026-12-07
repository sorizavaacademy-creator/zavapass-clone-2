// 실행: node scripts/tests/test_followup_e2e.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// 규칙 꼬리질문을 처음부터 끝까지 실제 코드로 시험 (AI 꼬리질문이 꺼져 있을 때 학생이 받는 그대로)
//   답변 문장 → 답변 분석(Rubric.evaluate) → 규칙 꼬리질문(mockFollowup) → 면접관 성격 말투(PersonaTalk.tune, 면접관 고르기 IvPanel) → 안전장치(safeTemplate)
//   ① 가정 질문("~하겠습니까?")에 겪은 일을 묻는 꼬리질문이 나가지 않는지 · 한 면접 안에서 같은 꼬리질문이 반복되지 않는지
//   ② 면접관 성격 문장이 질문 종류에 맞게 여전히 나오는지
//   ③ 질문에 맞게 쓴 답(예시 답변 UNIV_EX)을 '관계없는 이야기'로 잘못 보지 않는지 · 정말 엉뚱한 답은 여전히 잡는지
const fs = require('fs'), vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
const seg = (a, b) => L.slice(a, b + 1).join('\n');
const A = seg(at(l => l.startsWith('const UNIV_QA = {')), at(l => l.startsWith('const UNIV_MAJOR_DUP')));
// 2026-12-03 예시 답변(UNIV_EX)은 js/00b-univ-examples.js로 옮겨져 위 범위 밖에 있음 → 그 줄들만 따로 붙임
const EXD = L.filter(l => l.startsWith('const UNIV_EX = {') || l.startsWith('Object.assign(UNIV_EX, {')).join('\n');
const K = seg(at(l => l.startsWith('const FEEDBACK_STOPWORDS')), at(l => l.startsWith('const STENO_TERMS')) - 1);
const R = seg(at(l => l.startsWith('const STENO_TERMS')), at(l => l.startsWith('const LF_TPL_NEXT')) - 1);
const iG = at(l => l.startsWith('const LF_TPL_NEXT')); const G = seg(iG, at(l => l === '};', at(l => l.startsWith('const RULE_LINES = {'))));
const iE = at(l => l.startsWith('  mockFollowup(answer, tone, opt){')); const E = seg(iE, at(l => l.includes('/* ④ 목소리로 읽기 */'), iE) - 1);
const iS = at(l => l.startsWith('  safeTemplate(m, answer, lang, force, done')); const S = seg(iS, at(l => l === '  },', iS));
const iP = at(l => l.startsWith('  PEOPLE:[ {')); const P = seg(iP, at(l => /\} \],$/.test(l), iP));
const iI = at(l => l.startsWith('const IvPanel = {')); const I = seg(iI, at(l => l === '};', iI));
const iT = at(l => l.startsWith('const PersonaTalk = {')); const T = seg(iT, at(l => l === '};', iT));
// 2026-12-02 실제 앱과 같게 대학생 모드로 (예전엔 빠져 있어 관계 판정이 속기 낱말(STENO_TERMS)로 돌았음 → 6-13·6-15 수치가 실제와 달랐음)
const code = `
const DEMO_UNIV_FIELDS = true;
var state = { flowCtx: null, currentUser: { id: 'test' }, selectedField: null };
const localStorage = { getItem: () => null, setItem() {} };
const VoiceBank = { loaded: true, lines: [], urlFor: () => null };          // 클론2는 녹음 문장 표가 비어 있음 → 기본 문장(RULE_LINES)
const DocQ = { nextFollow: () => null, _j: (w, p) => w + p.split('/')[1] };
const ScriptDemo = { on: () => false, people: [] };
const CompanyData = { active: () => null }; const CompanyCard = { flat: x => x };
const StartFlow = { ${P} };
${A}
${EXD}
${K}
${R}
${G}
const Dialog = {
${E}
${S}
};
${I}
${T}
this.X = { Dialog, IvPanel, PersonaTalk, Rubric, UNIV_QA, UNIV_ROLEQ, UNIV_MAJORQ, UNIV_EX, state };
`;
const ctx = vm.createContext({ console, Math, Set, Map, JSON, String, Object, Array, RegExp, Number, Date, isNaN, parseInt });
vm.runInContext(code, ctx, { filename: 'extracted.js' });
const { Dialog, IvPanel, PersonaTalk, Rubric, UNIV_QA, UNIV_ROLEQ, UNIV_MAJORQ, UNIV_EX, state } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };

// ---------- ① 면접 시뮬레이션 ----------
const ANS = {   // 질문 유형별 가상 답변 (지어낸 학생)
  experience: ['팀 과제에서 자료 조사를 맡았습니다. 마감이 가까워서 다 같이 밤늦게까지 준비했고 발표를 무사히 마쳤습니다.',
    '저는 카페 아르바이트를 할 때 주문 실수가 많아서 주문표를 새로 만들었습니다. 그 뒤로 실수가 한 달에 열 건에서 두 건으로 줄었습니다. 작은 도구로도 일을 바꿀 수 있다는 것을 배웠습니다.'],
  situation: ['먼저 상황을 정확히 파악하고 관련 규정을 확인하겠습니다. 그리고 상급자에게 보고해서 함께 해결 방법을 찾겠습니다.',
    '우선 상대방의 이야기를 끝까지 듣겠습니다. 그다음 가능한 방법을 설명드리고 안 되는 부분은 다른 방법을 안내하겠습니다.'],
  method: ['체크리스트를 만들어서 하나씩 확인하는 방법을 쓰겠습니다. 실수가 반복되는 부분은 따로 표시해 두겠습니다.'],
  knowledge: ['손익계산서는 일정 기간의 수익과 비용을 보여 주고 재무상태표는 특정 시점의 자산과 부채를 보여 줍니다.'],
  value: ['공정함이 가장 중요하다고 생각합니다. 같은 상황의 사람에게 같은 기준을 적용해야 신뢰가 생기기 때문입니다.'],
  motive: ['사람들의 불편을 줄이는 일에 보람을 느껴서 지원했습니다. 학과 사무실 근로를 하면서 안내 자료를 만들어 문의를 줄인 경험이 있습니다.'],
  plan: ['입사 후 첫 1년은 업무 규정을 빠르게 익히고 이후에는 개선 아이디어를 내는 직원이 되겠습니다.'],
  personality: ['제 강점은 꼼꼼함입니다. 축제 회계를 맡았을 때 영수증을 하나씩 대조해서 정산 오류를 찾아냈습니다.'],
  general: ['그 부분은 중요하다고 생각합니다. 상황에 맞게 판단하고 주변과 소통하겠습니다.'],
};
const FU_ANS = ['네 그 부분은 제가 직접 자료를 정리해서 팀원들에게 공유했습니다.', '먼저 담당자에게 확인하고 정해진 절차대로 처리하겠습니다.', '결과적으로 발표를 잘 마쳤고 좋은 평가를 받았습니다.'];
const PAST = /(셨습니까|셨나요|였나요|었습니까|었나요|셨는지|었는지|였는지|했던|났던|맡았던|무엇이었|그 경험|그 일에서|그 일을 하며|지키셨|확인하셨|달라졌나요|겪으셨)/;
const HYPO = new Set(['situation', 'method', 'knowledge', 'value']);
const BANK = [...new Set([...['common', 'gov', 'pubcorp', 'corp', 'startup', 'medical', 'welfare', 'major'].flatMap(k => UNIV_QA[k] || []).map(x => x.q),
  ...Object.values(UNIV_ROLEQ).flatMap(gs => Object.values(gs).flat().map(x => x.q)), ...UNIV_MAJORQ.flatMap(g => g.qs.map(x => x.q))])];
const rnd = n => Math.floor(Math.random() * n);
function interview(people, nQ, fuPerQ) {
  state.flowCtx = { interviewers: people };
  Object.assign(IvPanel, { fu: 0, cur: -1, qn: 0, ask: 0, spoken: {}, curQ: null, _fuKey: null, _fuPick: null });
  Dialog._used = new Set(); Dialog._root = null;
  const qs = []; while (qs.length < nQ) { const q = BANK[rnd(BANK.length)]; if (!qs.includes(q)) qs.push(q); }
  const asked = [], r = { n: 0, past: [], repeat: [] };
  for (const q of qs) {
    const qo = { q }, a = IvPanel.askerFor(qo); IvPanel.curQ = qo; IvPanel.ask = a.k; IvPanel.qn++; IvPanel.spoken[a.k] = (IvPanel.spoken[a.k] || 0) + 1; IvPanel.cur = a.k;
    const t = Rubric.detectType(q), pool = ANS[t] || ANS.general; let ans = pool[rnd(pool.length)], last = q;
    for (let f = 0; f < fuPerQ; f++) {
      IvPanel.fu = f;
      let m = Dialog.mockFollowup(ans, 'normal', { question: last, rootQuestion: q, followupsDone: f });   // 실제 호출과 같은 순서
      m = m && Dialog.safeTemplate(PersonaTalk.tune(m, ans, { root: q, used: Dialog._used }), ans, 'ko', false, f);
      if (!m) break;
      r.n++;
      if (HYPO.has(t) && PAST.test(m.followup) && !/(겠습니까|셨을지|하시겠)/.test(m.followup)) r.past.push(`[${m.persona}] ${q} → ${m.followup}`);
      if (asked.includes(m.followup)) r.repeat.push(`[${m.persona}] ${m.followup}`);
      asked.push(m.followup); last = m.followup; ans = FU_ANS[rnd(FU_ANS.length)];
      IvPanel.cur = IvPanel.nextFu().k;
    }
  }
  return r;
}
console.log('[1] 면접 시뮬레이션 (면접관 조합마다 200번 · 질문 6개 · 질문마다 꼬리질문 2개까지)');
for (const ppl of [['hr', 'lead'], ['hr', 'lead', 'exec'], ['hr', 'press', 'logic'], ['hr', 'data', 'ethics'], ['senior'], ['hr', 'value', 'quiet']]) {
  let n = 0, past = [], rep = [];
  for (let i = 0; i < 200; i++) { const r = interview(ppl, 6, 2); n += r.n; past = past.concat(r.past); rep = rep.concat(r.repeat); }
  console.log(`  ${ppl.join('+').padEnd(15)} 꼬리질문 ${n}개 · 가정 질문에 겪은 일 ${past.length} · 같은 꼬리질문 반복 ${rep.length} (${(rep.length / n * 100).toFixed(2)}%)`);
  ok(past.length === 0, `${ppl}: 가정 질문에 겪은 일 0 — 예: ${past[0]}`);
  ok(rep.length / n <= 0.003, `${ppl}: 반복 0.3% 이하 — 예: ${rep[0]}`);
}

// ---------- ② 면접관 성격 문장이 질문 종류에 맞게 나오는지 ----------
console.log('[2] 면접관 성격 문장');
const EXPQ = '가장 기억에 남는 수업 프로젝트에서 맡은 역할과 결과를 말씀해 주세요.', EXPA = '경영학원론 수업 프로젝트에서 자료 조사를 맡았습니다. 마감이 가까워서 다 같이 준비했고 발표를 무사히 마쳤습니다.';
const SITQ = '동료가 규칙을 어기는 것을 봤다면 어떻게 하겠습니까?', SITA = '먼저 상황을 정확히 파악하고 관련 규정을 확인하겠습니다. 그리고 상급자에게 보고하겠습니다.';
const KNQ = '재무제표를 처음 보는 사람에게 손익계산서와 재무상태표의 차이를 쉽게 설명해 주세요.', KNA = '손익계산서는 일정 기간의 수익과 비용을 보여 주고 재무상태표는 특정 시점의 자산과 부채를 보여 줍니다.';
function one(pid, q, a) { state.flowCtx = { interviewers: [pid] }; Dialog._used = new Set(); Dialog._root = null; const m = Dialog.mockFollowup(a, 'normal', { question: q, rootQuestion: q }); return m && PersonaTalk.tune(m, a, { root: q, used: Dialog._used }).followup; }
const want = [
  ['lead', EXPQ, EXPA, /본인이 직접 맡은 부분은 정확히 무엇이었나요/, '경험 질문 · 현업 팀장: 맡은 부분'],
  ['data', EXPQ, EXPA, /숫자로 말씀해 주실 수 있나요/, '경험 질문 · 데이터형: 결과 숫자'],
  ['data', SITQ, SITA, /어떤 숫자로 확인하시겠습니까/, '가정 질문 · 데이터형: 앞으로 확인할 숫자'],
  ['press', SITQ, SITA, /본인이라면 구체적으로 무엇부터 하시겠습니까/, '가정 질문 · 압박형'],
  ['logic', SITQ, SITA, /하시려는 이유는 무엇인가요/, '가정 질문 · 논리 검증형'],
];
for (const [pid, q, a, re, label] of want) { const got = one(pid, q, a); ok(re.test(got || ''), `${label} → ${got}`); console.log(`  ${label} → ${got}`); }
for (const pid of ['lead', 'exec', 'data', 'value', 'logic', 'ethics', 'press']) {
  for (let i = 0; i < 30; i++) { const got = one(pid, KNQ, KNA) || ''; if (PAST.test(got)) { ok(false, `지식 질문 · ${pid}: 겪은 일 → ${got}`); break; } }
}

// ---------- ③ 관계없는 이야기 판정 ----------
console.log('[3] 관계없는 이야기 판정');
const offOf = n => Object.entries(UNIV_EX).filter(([q, e]) => Rubric.evaluate({ q }, e.a.slice(0, n).map(x => x[1]).join(' '), null).gate === 'offtopic').map(([q]) => q);
const offFull = offOf(9), offShort = offOf(2), offOne = offOf(1), nEx = Object.keys(UNIV_EX).length;
console.log(`  질문에 맞게 쓴 답 ${nEx}개를 '관계없는 이야기'로 봄: 전체 답 ${offFull.length}개 · 앞 두 단락 ${offShort.length}개 · 첫 문장만 ${offOne.length}개`);
ok(offFull.length === 0, '전체 답 잘못 판정 0 (처음 4개)');
ok(offShort.length === 0, '앞 두 단락 잘못 판정 0 (처음 29개, 10% → 6-13 뒤 1개)');
ok(offOne.length <= 1, '첫 문장만 잘못 판정 1개 이하 (처음 20개 → 6-13 뒤 6개 → 6-15 뒤 2개 → 6-20 뒤 1개)');
// 2026-12-02 질문 낱말 떼기 버그(태도는 → 태도 → 지움) · 같은 뜻 묶음(손님↔고객, 받지 못했다·떨어졌다↔실패)
const kg = (q, a) => Rubric.evaluate({ q }, a, null).gate;
ok(kg('도움이 필요한 사람을 대할 때 가장 중요하게 생각하는 태도는 무엇인가요?', '저는 상대의 속도에 맞춰 기다려 주는 태도가 가장 중요하다고 생각합니다.') !== 'offtopic', "질문의 '태도·중요'를 되받은 답은 관계있는 답");
ok(kg('고객의 불만을 들어 본 경험을 말씀해 주세요.', '편의점에서 일할 때 유통기한이 지난 우유를 판 일로 손님이 화를 내셨습니다.') !== 'offtopic', '손님 ↔ 고객');
ok(kg('실패한 경험에서 무엇을 배웠나요?', '1학년 때 장학금 신청 서류를 하루 늦게 내서 받지 못했습니다.') !== 'offtopic', '받지 못했다 ↔ 실패');
const OFF = ['어제 친구랑 영화를 봤는데 정말 재미있었습니다. 주인공 연기가 좋았고 음악도 아주 좋았습니다.', '요즘 날씨가 너무 추워서 아침에 일어나기 힘듭니다. 따뜻한 나라로 여행을 가고 싶다는 생각이 듭니다.',
  '저는 고양이를 좋아합니다. 고양이는 귀엽고 혼자서도 잘 지내서 키우기 좋은 동물이라고 생각합니다.', '점심으로 김치찌개를 먹었는데 너무 맛있었습니다. 다음에도 그 식당에 꼭 다시 가고 싶습니다.',
  '주말에는 보통 집에서 쉬면서 드라마를 봅니다. 요즘 보는 드라마가 너무 재미있어서 밤을 새웠습니다.', '제가 좋아하는 가수의 콘서트가 다음 달에 있어서 표를 사려고 기다리고 있습니다. 정말 기대됩니다.',
  '오늘 아침에 버스를 놓쳐서 택시를 탔습니다. 길이 막혀서 생각보다 시간이 오래 걸렸습니다.', '축구를 좋아해서 주말마다 경기를 챙겨 봅니다. 응원하는 팀이 이번 시즌에 우승하면 좋겠습니다.'];
let caught = 0, nOff = 0, asOk = 0;
for (const q of [EXPQ, SITQ, KNQ, '이 분야에 지원한 이유는 무엇인가요?', '주민이 담당이 아닌 업무를 문의해 오면 어떻게 안내하겠습니까?', '본인의 강점과 그 강점이 드러난 경험을 말씀해 주세요.'])
  for (const a of OFF) { nOff++; const g = Rubric.evaluate({ q }, a, null).gate; if (/^(offtopic|offtone)$/.test(g)) caught++; else if (g === 'ok') asOk++; }
console.log(`  엉뚱한 답 ${nOff}개: 관계없는 이야기 ${caught}개 · 짧은 답 ${nOff - caught - asOk}개 · 보통 답 ${asOk}개 (길이 기준 40자일 때: 24 · 18 · 6)`);
ok(caught >= 45 && asOk === 0, '엉뚱한 답은 관계없는 이야기로 (45개 이상), 보통 답으로 보는 것 0');
// 2026-12-02 같은 뜻 묶음(고치다·바뀌다·고르다·다루다)을 넣은 뒤: 그 말이 든 엉뚱한 답은 여전히 잡는지
//   (동아리·학년·'~야 한다고'를 관련 낱말로 쳐 보니 아래 앞의 세 문장이 빠져나가서 넣지 않음)
const OFF2 = ['어제 동아리 친구들이랑 노래방에 갔는데 정말 재미있었습니다. 다음 주에도 또 가기로 했습니다.', '저는 2학년 때 제주도로 여행을 갔는데 바다가 정말 예뻤습니다. 또 가고 싶습니다.',
  '고양이 밥은 하루에 두 번 줘야 한다고 동물병원에서 들었습니다. 그래서 요즘 시간을 맞춰 주고 있습니다.', '요즘 머리 스타일이 바뀌어서 친구들이 못 알아봅니다. 저는 마음에 듭니다.',
  '마트에서 과자를 하나 고르는 데 삼십 분이 걸렸습니다. 종류가 너무 많았습니다.', '휴대폰 케이스를 바꾸고 나니 기분이 새로워졌습니다. 색깔이 아주 예쁩니다.',
  // 2026-12-02 '팀' 한 글자가 대학 직무 낱말·같은 뜻 묶음(동료)에 있어 관계있는 답으로 셌던 것
  '응원하는 팀이 어제 경기에서 이겨서 기분이 정말 좋았습니다. 다음 경기도 꼭 보러 갈 생각입니다.', '친구들과 팀을 짜서 볼링을 쳤는데 저희 팀이 이겼습니다. 정말 재미있었습니다.'];
let caught2 = 0, n2 = 0;
for (const q of [EXPQ, SITQ, '이 분야에 지원한 이유는 무엇인가요?', '공직자가 갖춰야 할 가장 중요한 자세는 무엇인가요?', '본인의 강점과 그 강점이 드러난 경험을 말씀해 주세요.'])
  for (const a of OFF2) { n2++; if (/^(offtopic|offtone)$/.test(Rubric.evaluate({ q }, a, null).gate)) caught2++; }
console.log(`  같은 뜻 묶음 낱말이 든 엉뚱한 답 ${n2}개: 관계없는 이야기 ${caught2}개`);
ok(caught2 === n2, '같은 뜻 묶음 낱말이 든 엉뚱한 답도 모두 관계없는 이야기로');

// 2026-12-02 영어 답: 예전엔 한국어 판정에 넣어 흔한 낱말(you·the …)이 겹쳐 엉뚱한 답도 '보통 답', 꼬리질문은 답과 상관없이 겪은 일 3개를 차례로
//   ENQ = 보관함 실제 영어 질문 26개 + 맞는 답 · H3·H4 = 보관함에 없는 새 질문 28개 + 맞는 답 (지어낸 학생)
console.log('\n[4] 영어 답 판정 · 영어 꼬리질문');
const ENQ = [
 ['Could you explain the key points of your application to KT Group in English?', 'In my application, I focused on my experience analyzing customer complaints at a call center and my interest in network services.'],
 ['Could you tell us about your overseas experience in English?', 'I have not lived abroad, but I joined a two-week online exchange program with students from Vietnam and we made a short video together.'],
 ['What do you think is important for effective teamwork?', 'I think clear communication matters most. Everyone should know who is doing what and by when.'],
 ['Could you tell us about your hobbies in English?', 'I enjoy playing badminton with my friends every Sunday morning. It helps me relax after a busy week.'],
 ['Could you tell us in English what you were thinking about while waiting to enter the interview room?', 'Honestly, I was a little nervous, so I took a deep breath and reviewed the main points I wanted to say.'],
 ["Could you promote one of Krafton's products in English?", 'PUBG is a game where one hundred players compete to be the last one standing, and every match feels new and exciting.'],
 ['What did you do last weekend?', 'On Saturday I visited my grandparents in the countryside, and on Sunday I cleaned my room and read a novel.'],
 ["Could you briefly introduce KRAFTON's vision in English?", 'KRAFTON wants to create games that many people around the world enjoy for a long time, with creativity at the center.'],
 ['Could you speak in English about any topic you choose?', 'I would like to talk about my favorite season, autumn. The weather is cool and the trees in my neighborhood turn red and yellow.'],
 ['Could you explain your understanding of the responsibilities of this position in English?', 'This position manages schedules and budgets for game projects and makes sure the developers and the marketing team share the same goals.'],
 ['Could you explain an undergraduate project you worked on in English?', 'In my database course, our team built a simple library app where students could search and reserve books.'],
 ['Could you tell us about your life goals?', 'My life goal is to become a person who makes public services easier to use for elderly people.'],
 ['Could you share your thoughts on the role of AI in education?', 'AI can give students quick feedback, but teachers are still needed to motivate students and check what they really understand.'],
 ['When choosing a career, is money the most important factor for you?', 'Money is important, but it is not the most important factor for me. I care more about whether I can grow and enjoy the work.'],
 ['Could you briefly introduce yourself in English?', 'Hello, my name is Minji and I study economics. I am curious, and I like to plan things carefully before I start.'],
 ['Could you describe your personality in English?', 'I am a calm and patient person. My friends often ask me for advice when they have problems.'],
 ['Could you briefly explain your understanding of your target role in English?', 'The role is to test semiconductor products and find the causes of defects so that the production line can improve quality.'],
 ['What can you do for Samsung Electronics, why, and how would you do it?', 'I can help improve the quality of products by analyzing test data carefully, because I practiced this in my statistics projects.'],
 ['The email was written in English. Did that imply anything else?', 'I thought it meant that English communication is important in this role, so I prepared to answer some questions in English.'],
 ['Could you explain in English why you applied to Samsung Electronics in up to one minute?', 'I applied because I want to work on memory chips that are used all over the world, and I studied semiconductor processes in my major.'],
 ['Some people compare learning programming languages to learning foreign languages. Why do you think this comparison is valid? Please answer in English.', 'Both need daily practice, and you learn faster by actually using them to communicate or to build something.'],
 ['Imagine a client is visiting our office. In English, how would you guide them from the parking lot to the meeting room?', 'Welcome to our office. Please follow me to the elevator. The meeting room is on the third floor, the second door on the left.'],
 ['Why did you choose this field, and what would you like to do in this job?', 'I chose this field because I like helping people find the right information. In this job I want to make guides that are easy to understand.'],
 ['Could you tell us about a class project that you are proud of, and what you did in it?', 'In a marketing class, I interviewed twenty students and wrote the survey report that our team presented.'],
 ['What is one strength that would help you in this job? Please give an example.', 'My strength is patience. At my part-time job, I calmly explained the refund policy to an angry customer until he understood.'],
 ['How do you usually handle it when you have many tasks at the same time?', 'I list everything, mark the deadlines, and start with the task that affects other people first.'],
];
const OFFE = ['Yesterday I watched a really funny movie with my friends. The main actor was great.', 'My cat sleeps all day on the sofa and only wakes up when it is time to eat.', 'The bus was so crowded this morning that I could not find a seat for an hour.', 'I bought new shoes online last month, but they were too small, so I sent them back.'];
const H3 = [
 ['Tell us about a time you failed and what you learned.', 'In my first year I missed a scholarship deadline. Since then I write every due date in a calendar on the first day of the semester.'],
 ['How would you handle a disagreement with a coworker?', 'I would ask to talk privately, listen to their reasons, and look for a solution that works for both of us.'],
 ['What do you know about our company?', 'Your company is a leading battery maker, and last year it opened a new factory in Hungary for electric car batteries.'],
 ['Why should we hire you?', 'I learn quickly and I am reliable. During my internship my manager trusted me with weekly sales reports after just one month.'],
 ['Where do you see yourself in five years?', 'In five years I hope to lead a small team and be the person new employees come to with questions.'],
 ['Tell us about a challenge you overcame.', 'English was hard for me, so I joined a speaking club and gave a short talk every week until I felt confident.'],
 ['What is your biggest weakness?', 'Sometimes I spend too long on small details. Now I set a time limit for each part so I can finish on time.'],
 ['Describe a situation where you showed leadership.', 'When our festival booth was short of volunteers, I divided the shifts and trained two freshmen on the cash register.'],
 ['How do you deal with stress?', 'I go for a short run in the evening and write down what is bothering me, which helps me see it more clearly.'],
 ['What would you do if you could not meet a deadline?', 'I would tell my manager early, explain what is finished, and suggest a new date or ask which part matters most.'],
 ['Can you explain a difficult concept from your major in simple words?', 'Opportunity cost means what you give up when you choose something. If you study tonight, you lose the time to watch a movie.'],
 ['Why are you interested in the marketing department?', 'I enjoy finding out why people pick one brand over another, and I ran the social media account for my department.'],
 ['How would you introduce our new app to elderly users?', 'I would hold small hands-on sessions at community centers and give out a one-page guide with big letters and pictures.'],
 ['What did you learn from your part-time job?', 'Working at a convenience store taught me to stay polite even when it was busy, and to double-check the cash at closing.'],
 ['If you joined our team, what would you do in your first month?', 'I would meet each team member, read past project documents, and ask for one small task I could finish on my own.'],
 ['Tell us about a book that influenced you.', 'Atomic Habits showed me that small changes add up, so I started reading ten pages every morning before class.'],
];
const OFF3 = ['My grandmother makes the best kimchi stew, and we eat it together every holiday.', 'The new superhero movie was too long, but the special effects were amazing.',
  'Our neighbor’s dog barks every morning at six, so I always wake up early.', 'I really want to visit Paris someday and see the Eiffel Tower at night.',
  'My brother and I fought over the TV remote yesterday and both got scolded.', 'The ice cream shop downtown has a new mint chocolate flavor that I love.',
  'I lost my wallet on the subway last week, but someone returned it to the station.', 'Winter in my city is really cold, so I always wear two jackets outside.'];
const H4 = [
 ['What motivates you at work?', 'Seeing that something I made is actually used by people motivates me the most.'],
 ['How do you keep learning new things?', 'I watch one lecture video a day on my commute and try what I learned on a small side project on weekends.'],
 ['Tell us about a time you helped someone.', 'A classmate from China struggled with Korean lecture notes, so I met her twice a week to explain them.'],
 ['What kind of manager do you want to work with?', 'I want a manager who gives clear feedback and lets me try things my own way after explaining the goal.'],
 ['How would you explain our service to a friend?', 'I would say it is an app that finds the cheapest flights and tells you the best day to book.'],
 ['What is the most important quality for a nurse?', 'Empathy, because patients are scared and they need someone who listens before giving instructions.'],
 ['What would you change about your university?', 'I would add more evening study rooms, since the library closes too early during exam periods.'],
 ['Why did you major in mechanical engineering?', 'I loved taking apart toys as a child to see how the gears moved, and I wanted to design machines myself.'],
 ['Describe your ideal work environment.', 'A quiet office where people respect focus time, but also short daily check-ins so no one gets stuck alone.'],
 ['How do you make decisions when you have little information?', 'I gather what I can quickly, ask someone with experience, and choose the option that is easiest to undo.'],
 ['What do you do when a customer is angry?', 'I stay calm, apologize for the trouble, and repeat their problem back to them so they know I understand.'],
 ['Tell us about your favorite subject in school.', 'History was my favorite because every event felt like a story with real people making choices.'],
];
const OFF4 = ['My little cousin visited yesterday and we built a huge tower out of blocks.', 'The pizza place near campus gives a free drink if you order before noon.',
  'I saw a beautiful rainbow on my way home after the storm last night.', 'My favorite singer is releasing a new album next month and I cannot wait.',
  'The air conditioner in my room broke, so I slept on the living room floor.', 'We had a barbecue at the park and the mosquitoes were terrible.'];
const fuEn = (q, a) => { Dialog._used = new Set(); Dialog._root = null; state.flowCtx = { interviewers: ['hr', 'lead'] }; return Dialog.safeTemplate(PersonaTalk.tune(Dialog.mockFollowup(a, 'normal', { question: q, rootQuestion: q, followupsDone: 0 }), a, { root: q, used: Dialog._used }), a, 'en', false, 0, q); };
const gEn = (q, a) => Rubric.evaluate({ q, lang: 'en' }, a, null).gate;
const goodEn = [...ENQ, ...H3, ...H4], badEn = [...OFFE, ...OFF3, ...OFF4];
const enWrong = goodEn.filter(([q, a]) => gEn(q, a) === 'offtopic').map(([q]) => q);
let enHypo = [], enOffN = 0, enCaught = 0, enOffFu = 0;
for (const [q, a] of goodEn) {
  const m = fuEn(q, a);
  if (m && /\b(would you|imagine|how do you usually|what would you do)\b/i.test(q) && /(personally did|what was the result|that experience)/i.test(m.followup)) enHypo.push(q + ' → ' + m.followup);
  if (Rubric._EN_OPEN.test(q)) continue;
  for (const o of badEn) { enOffN++; if (/^(offtopic|offtone)$/.test(gEn(q, o))) enCaught++; if (fuEn(q, o)) enOffFu++; }
}
console.log(`  맞는 영어 답 ${goodEn.length}개: 관계없는 이야기로 잘못 봄 ${enWrong.length}`); enWrong.forEach(q => console.log('    ' + q));
console.log(`  가정 질문에 겪은 일을 묻는 영어 꼬리질문 ${enHypo.length}`); enHypo.forEach(x => console.log('    ' + x));
console.log(`  엉뚱한 영어 답 ${enOffN}개 (일상 질문 제외): 관계없는 이야기 ${enCaught}개 · 그래도 꼬리질문 ${enOffFu}개`);
ok(enWrong.length === 0, '맞는 영어 답을 관계없는 이야기로 보지 않음 (고치기 전 54개 중 6개)');
ok(enHypo.length === 0, '영어 가정 질문에 겪은 일을 묻지 않음 (고치기 전 10)');
ok(enCaught >= enOffN * 0.85, '엉뚱한 영어 답 85% 이상 관계없는 이야기로 (고치기 전 828개 중 278개, 34%)');
ok(enOffFu <= enOffN * 0.15, '엉뚱한 영어 답에 꼬리질문 15% 이하 (고치기 전 100%)');
ok(OFFE.every(o => gEn('Could you tell us about your hobbies in English?', o) !== 'offtopic'), '취미 같은 일상 질문은 어떤 이야기든 관계없는 이야기로 보지 않음');
ok(gEn('Where do you see yourself in five years?', OFFE[1]) === 'offtopic', "'yourself'만으로 일상 질문으로 보지 않음 (five years 질문)");
ok(gEn(ENQ[2][0], "I don't know, sorry.") === 'dontKnow' && gEn(ENQ[2][0], 'Pass, please.') === 'pass', '영어 모름·패스 판정');
const fHypo = fuEn('How would you handle a disagreement with a coworker?', 'I would ask to talk privately, listen to their reasons, and look for a solution that works for both of us.');
ok(fHypo && !/(personally did|that experience)/i.test(fHypo.followup), '영어 가정 질문 꼬리질문은 할 일·확인 방법을 물음: ' + (fHypo && fHypo.followup));

console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
