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
console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
