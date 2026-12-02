// 실행: node scripts/tests/check_qcheck.mjs supabase/functions/_shared/qcheck.ts   (Node 22.18 이상은 .ts를 그대로 읽음. Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 서버 질문 점검(qcheck.ts questionIssue)을 실제 파일 그대로 불러와 시험: 보관함(qb_polished)에서 찾은 문제 문장은 걸리고, 비슷하지만 괜찮은 문장은 통과하는지
import { pathToFileURL } from 'url';
const m = await import(pathToFileURL(process.argv[2]).href);
const cases = [
  ['Could you explain an economics concept related to your major?', '영어', '단정'],
  ['Could you answer the interview questions in English?', '영어', '내용없음'],
  ['Could you respond to the interview questions in English?', '영어', '내용없음'],
  ['Could you explain a specific situation in English?', '영어', '내용없음'],
  ['Could you explain your algorithm and adapt it as new conditions are added?', '영어', '내용없음'],
  ['KB국민은행 디지털 서포터즈에 지원하신 동기를 말씀해 주세요.', '지원동기', '단정'],
  ['포트폴리오에 담긴 프로젝트 중 하나를 골라 본인의 역할과 결과를 설명해 주세요.', '경험·역량', '단정'],
  ['대학원 대신 삼성전자에 지원한 이유를 말씀해 주세요.', '지원동기', '단정'],
  // 걸리면 안 되는 것
  ['Could you speak in English about any topic you choose?', '영어', null],
  ['Could you explain an undergraduate project you worked on in English?', '영어', null],
  ['포트폴리오가 있다면 그중 하나를 골라 설명해 주세요.', '경험·역량', null],
  ['전공과 관련된 기초 지식을 설명해 주세요.', '직무·전공지식', null],
  ['What do you think is important for effective teamwork?', '영어', null],
  ['진행한 프로젝트 중 하나를 골라 사용한 기술과 이를 선택한 이유를 설명해 주세요.', '직무·전공지식', null],
];
let f = 0;
for (const [t, qt, want] of cases) { const got = m.questionIssue(t, { qtype: qt }); const ok = got === want; if (!ok) f++; console.log(`${ok ? 'ok ' : 'FAIL'} ${got} ← ${t}`); }
console.log(f ? `실패 ${f}` : '모두 통과');
