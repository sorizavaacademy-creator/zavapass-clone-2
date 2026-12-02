// 실행: node scripts/tests/test_docq.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// index.html의 DocQ를 그대로 잘라 와 견본 서류로 시험 (지어낸 학생, 실존 인물 아님)
const fs = require('fs'), vm = require('vm');
const L = fs.readFileSync(process.argv[2], 'utf8').split('\n');
const s = L.findIndex(l => l.startsWith('const DocQ = {'));
let e = s; while (L[e] !== '};') e++;
const ctx = vm.createContext({ console, Math, String, Object, Array, JSON, Map, Set, RegExp, state: {}, localStorage: { getItem: () => null, setItem() {} } });
vm.runInContext(L.slice(s, e + 1).join('\n') + '\nthis.DocQ = DocQ;', ctx);
const DocQ = ctx.DocQ;
const S = {
  sensitive: `1. 성장 과정\n저는 경제 동아리에서 회계 담당을 맡았고, 아버지의 가게 일을 도우며 손님을 응대했습니다. 고등학생 때 투병 중인 가족을 돌보며 책임감을 배웠습니다.\n2. 직무 역량\n교내 축제 예산 300만 원을 관리하며 영수증 대조표를 만들었고, 그 결과 정산 오류를 0건으로 줄였습니다.`,
  pii: `1. 성장 과정\n성명: 김가상 연락처 010-0000-0000 이메일 sample@example.com 입니다. 저는 고등학생 때부터 학급 회계를 맡아 예산 장부를 정리했습니다.\n2. 지원 동기\n아버지께서 은행에 다니셔서 금융에 관심을 갖게 되었고, 경제 동아리에서 모의 투자 대회에 참가해 3위를 했습니다.`,
  nursing: `[성장 과정] 어릴 때부터 사람을 돕는 일에 관심이 많았습니다. [지원 동기] 성인간호학 실습에서 환자의 낙상 위험을 먼저 발견해 담당 간호사에게 보고한 경험이 있습니다. 그때 작은 관찰이 환자 안전을 지킨다는 것을 배웠습니다. [직무 역량] 내과 병동 실습에서 입원 환자의 활력징후를 기록하고, 환자 가족에게 낙상 예방 수칙을 설명했습니다. 장애학생지원센터에서 강의 문자통역 봉사를 1년간 하며 정확하게 기록하는 습관을 길렀습니다.`,
  marketing: `1. 지원 동기\n대학교 마케팅 동아리에서 지역 카페 홍보 프로젝트를 진행하며 고객 데이터를 분석하는 일에 흥미를 느꼈습니다. 이 경험을 계기로 소비자를 이해하는 마케터가 되고 싶어 지원했습니다.`,
  cv: `경력 2022.07 ~ 2022.08 가상카페 아르바이트 (주말, 음료 제조) 병역 2019.03 ~ 2020.12 육군 병장 만기 전역 활동 2023.03 ~ 2023.12 교내 신문사 기자 (기사 12편 작성)`,
};
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
const SENS = /(아버지|어머니|부모님|투병|가족을|전역|병장|군\s?(생활|복무))/;
for (const [k, t] of Object.entries(S)) {
  const list = k === 'cv' ? DocQ.fromCv(t) : DocQ.fromResume(t);
  console.log(`[${k}] ${list.length}개`);
  list.forEach(x => console.log(`  (${x.kind}) ${x.q}`));
  ok(list.every(x => !SENS.test(x.q) && !SENS.test(x.src || '')), `${k}: 신상 문장이 질문·근거에 없음`);
  ok(list.every(x => !/(010-|@|성명|김가상)/.test(x.q)), `${k}: 개인정보 없음`);
  ok(list.every(x => !/'(그때|이때|그 후|그 뒤)/.test(x.q)), `${k}: '그때'로 시작하는 인용 없음`);
  ok(list.every(x => x.kind !== 'interest' || /(흥미|재미|보람|관심)/.test(x.q)), `${k}: 관심 질문은 인용에 관심·흥미가 있을 때만`);
}
ok(DocQ.fromResume(S.nursing).some(x => /환자 가족에게/.test(x.q)), '"환자 가족"은 신상으로 보지 않음');
ok(DocQ.fromResume(S.pii).every(x => !/모의 투자/.test(x.q)), '가족 이야기가 든 문장은 뒷부분도 쓰지 않음');
// 2026-12-02 질문 길이 100자 이하 · 다짐('~겠습니다')에 이미 한 일을 묻지 않기 (긴 문장·긴 경력 이름으로 여러 번)
const LONG = `1. 입사 후 포부\n입사 후에는 현장의 목소리를 데이터로 정리해 업무 절차를 개선하는 직원이 되겠습니다.\n2. 직무 역량\n학과 사무실 근로장학생으로 일하며 학생들의 장학금 서류 접수와 문의 응대를 맡았고 자주 묻는 질문을 정리한 안내문을 만들어 문의를 절반으로 줄였습니다. 카페 아르바이트를 하면서 주문 실수가 잦아 주문표 양식을 새로 만들어 매장에 제안했고 그 뒤 실수가 한 달에 열 건에서 두 건으로 줄었습니다.`;
const LONGCV = `경력 2023.01 ~ 2023.12 한국가상산업진흥원 디지털전환사업본부 데이터관리팀 행정보조 계약직 근무 활동 2021.03 ~ 2022.02 대학생 지역사회 공헌 프로젝트 기획단 홍보팀장 (SNS 운영) 봉사 2020.05 ~ 2021.04 가상시 장애인종합복지관 청각장애 학생 학습 지원 문자통역 봉사`;
let maxLen = 0, planPast = [];
for (let r = 0; r < 50; r++) {
  for (const x of [...DocQ.fromResume(LONG), ...DocQ.fromCv(LONGCV), ...Object.values(S).flatMap(t => [...DocQ.fromResume(t), ...DocQ.fromCv(t)])]) maxLen = Math.max(maxLen, x.q.length);
  for (const x of DocQ.fromResume(LONG)) if (/겠다'/.test(x.q) && /(손댄|맡은 역할|바꾼 것|하셨는지|무엇이었)/.test(x.q)) planPast.push(x.q);
}
console.log(`[길이] 가장 긴 서류 질문 ${maxLen}자 · 다짐에 이미 한 일을 물음 ${planPast.length}`);
ok(maxLen <= 100, `서류 질문 100자 이하 (가장 긴 것 ${maxLen}자)`);
ok(planPast.length === 0, `다짐에 이미 한 일을 묻지 않음 — 예: ${planPast[0]}`);
// 2026-12-02 기업 자소서의 긴 문항 한 줄을 항목으로 나누기 (예전: 항목 없이 한 덩어리 → 문항 문장까지 본문으로 봄)
const SEC = [
  [`1. 지원 동기\n가\n2. 직무 역량\n나`, 'motive,competency'],
  [`[지원 동기] 가 [입사 후 포부] 나`, 'motive,plan'],
  [`1. 우리 회사에 지원한 이유와 입사 후 이루고 싶은 목표를 작성해 주세요. (700자)\n가\n2. 본인이 경험한 가장 큰 도전과 이를 극복한 과정을 구체적으로 기술해 주십시오\n나\n3. 공동의 목표를 위해 다른 사람과 협력했던 경험과 본인의 역할을 서술하시오 (공백 포함 500자 이내)\n다`, 'motive,competency,conflict'],
  [`회사 지원서\n지원 동기와 입사 후 포부를 작성해 주세요.\n가\n본인이 겪은 가장 큰 실패 경험과 그 과정에서 배운 점을 기술해 주십시오.\n나`, 'motive,competency'],
  [`Q1. 지원하신 직무에 필요한 역량을 갖추기 위해 노력한 경험을 작성해 주세요.\n가\nQ2. 의견이 다른 사람과 함께 일한 경험을 서술해 주십시오.\n나`, 'competency,conflict'],
];
for (const [t, want] of SEC) { const got = DocQ._sections(DocQ.clean(t)).map(x => x.kind).join(','); ok(got === want, `항목 나누기 ${want} ← ${got} (${t.slice(0, 20)}…)`); }
console.log(`[항목] 형식 ${SEC.length}가지 나누기 확인`);
const longQ = DocQ.fromResume(`1. 공동의 목표를 위해 다른 사람과 협력했던 경험과 본인의 역할을 서술하시오 (500자)\n팀 프로젝트에서 발표 자료의 방향을 두고 팀원과 의견이 달랐지만, 각자의 안을 표로 비교해 보자고 제안해 함께 결론을 냈습니다.`);
ok(longQ.length > 0 && longQ.every(x => !/서술하시오|주십시오/.test(x.q)), '긴 문항 문장은 질문에 넣지 않음');
console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
