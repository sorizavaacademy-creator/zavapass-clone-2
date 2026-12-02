// 2026-12-01 AI 면접 질문 품질 점검 (클론2 ZAVAPASS-clone-2 전용)
// 클론2 DB의 실제 데이터(qb_polished 345문장·qb_questions 167,100문장)를 점검해 찾은 문제를 서버에서 한 번 더 거름
//   ① 유형 불일치: '지원 이유·동기'를 묻는 문장이 기업·산업·경험·역량 같은 다른 칸에 들어감 → 지원동기 칸과 한 면접에서 겹침
//   ② 단정: 학생 사정을 전제한 문장 (이과 전공자로서 …, 해외 경험을 말씀해 주세요, 조직생활 중 …)
//   ③ 맥락 없음: 화면에 없는 자료를 전제 (The email was written in English … / 이 그래프를 보고 …)
//   ④ 다른 회사 이름: 회사를 고르지 않은(대기업·공기업 묶음) 면접에 'KT그룹에 지원하신 동기'처럼 특정 회사 이름이 남음
//   ⑤ 다른 세부 직무: 병원 면접에서 언어재활사 학생에게 '임상 간호사를 선택하신 이유'
//   ⑥ 주제 중복: 같은 면접 안에서 '갈등 경험'·'어려웠던 경험'처럼 같은 주제를 두 칸이 물음 (지금까지는 글자가 똑같을 때만 걸렀음)
//   ⑦ 꼬리질문: 지원자가 말하거나 서류에 쓰지 않은 경험(인턴·동아리·해외 …)을 전제, 이미 한 질문과 거의 같은 꼬리질문
// 정규식은 SQL 점검(supabase/clone/tests/040_question_quality_check.sql)과 같은 글을 씀 — 한쪽을 고치면 다른 쪽도 고칠 것

/** 지원 이유·동기를 묻는 문장 */
export const MOTIVE_SRC = String.raw`(지원(하신|한|하게\s?된|하시게\s?된)\s?(이유|동기|계기)|선택(하신|한)\s?(이유|계기)|입사(하고\s?싶은|하려는)\s?이유|지원\s?동기|why (did )?you (apply|applied)|why do you want to (join|work))`;
const MOTIVE_RE = new RegExp(MOTIVE_SRC, "i");
/** 지원 이유가 아닌 '선택한 이유' (기술·방법을 고른 이유) — 점검 전에 지움. 데이터 점검에서 "사용한 기술과 이를 선택한 이유"가 잘못 걸렸음 */
export const CHOICE_SRC = String.raw`(이를|그것을|그\s?방법을|기술을|방법을|도구를|언어를|프레임워크를|알고리즘을|주제를|모델을|자료구조를)\s?선택`;
const CHOICE_RE = new RegExp(CHOICE_SRC, "gi");
const stripChoice = (t: string) => t.replace(CHOICE_RE, "");

/** 늘 단정인 표현 (조건을 붙여도 학생에게 맞지 않을 수 있음) */
//   2026-12-02 특정 학문 + your major 추가 (게임 회사 보관함의 "Could you explain an economics concept related to your major?")
export const ASSUME_HARD_SRC = String.raw`((이과|문과|비전공|공대|상경계?)\s?(전공자|출신)|(성적|학점)(이|은)?\s?(낮|안\s?좋|나쁜)|\b(economics|accounting|marketing|finance|physics|chemistry|biology)\b[^.?]{0,30}\byour major\b)`;
/** 조건("있다면·있으면·if you")이 없을 때만 단정인 표현
 *   2026-12-02 포트폴리오에 기재한 …, 대학원 대신 …, (은행) 서포터즈·기자단·홍보대사에 지원 … 추가 — 보관함 345문장 중 4개, 원문 136,641개 중 7개가 걸리고 모두 실제로 전제한 문장 */
export const ASSUME_SOFT_SRC = String.raw`(휴학|공백\s?기|(직장|조직)\s?생활\s?(중|하면서|에서|을\s?하며)|상사|상급자|해외\s?(경험|생활|연수|봉사)|교환\s?학생|overseas|abroad|internship|previous (job|company)|포트폴리오(에|에서|의)\s?(기재|담긴|적은|넣은|정리한)|대학원\s?대신|(서포터즈|기자단|홍보대사)(에|로|으로)?\s?(지원|활동))`;
export const COND_SRC = String.raw`(있다면|있으면|있었다면|있었으면|경우|if you|if any|any )`;
const ASSUME_HARD_RE = new RegExp(ASSUME_HARD_SRC, "i");
const ASSUME_SOFT_RE = new RegExp(ASSUME_SOFT_SRC, "i");
const COND_RE = new RegExp(COND_SRC, "i");

/** 화면에 없는 자료를 전제한 문장 */
export const CONTEXT_SRC = String.raw`(the email|this email|that email|the (picture|photo|image|graph|chart|article|document|video)|이\s?(사진|그림|자료|그래프|기사|문서|영상)(을|를|에|의)|위\s?(자료|그래프)|방금\s?(본|보신|들은|들으신))`;
const CONTEXT_RE = new RegExp(CONTEXT_SRC, "i");

/** 2026-12-02 묻는 내용이 없는 문장 (실제 면접에서 "이제부터 영어로 답해 보세요"처럼 넘어가는 말이 질문으로 남음) · 앞 문제를 전제 ("your algorithm")
 *   보관함 영어 칸 4개: "Could you answer the interview questions in English?", "Could you explain a specific situation in English?" … */
export const VAGUE_SRC = String.raw`((answer|respond to) the interview questions|explain a specific situation|\byour (algorithm|code|solution)\b)`;
const VAGUE_RE = new RegExp(VAGUE_SRC, "i");

/** 같은 면접 안에서 겹치면 안 되는 주제 (한 문장이 여러 주제를 가질 수 있음) */
export const TOPICS: [string, string][] = [
  ["지원이유", MOTIVE_SRC],
  ["갈등", String.raw`(갈등|의견\s?(충돌|차이|대립)|충돌|conflict|disagree)`],
  ["실패", String.raw`(실패|좌절|fail)`],
  ["어려움", String.raw`(어려웠던|어려움을|힘들었던|가장\s?힘든|극복|난관|역경|difficult)`],
  ["리더십", String.raw`(리더십|리더\s?역할|leader)`],
  ["협업", String.raw`(협업|협력|팀워크|teamwork|collaborat)`],
  // 지원자 본인의 장단점만 ("삼성전자의 강점"과 "본인의 강점"은 다른 질문 — 데이터 점검에서 잘못 겹쳤음)
  ["장단점", String.raw`((본인|자신|지원자|성격)[^.?]{0,8}(장점|단점|강점|약점|보완할\s?점)|^(장점|단점|강점|약점)|your (strength|weakness))`],
  ["가치관", String.raw`(가치관|좌우명|values)`],
  ["자기계발", String.raw`(자기\s?계발|자기\s?개발|역량을\s?키우)`],
  ["스트레스", String.raw`(스트레스|소진|stress)`],
  ["직무이해", String.raw`((직무|포지션|업무)(의|가|는|에서)?\s?(주요\s?)?(업무|역할|하는\s?일)|담당하게\s?될\s?업무)`],
  ["기업이해", String.raw`(주요\s?사업|사업\s?(영역|방향|전략)|추진\s?(중인|한)\s?사업)`],
];
const TOPIC_RES: [string, RegExp][] = TOPICS.map(([k, s]) => [k, new RegExp(s, "i")]);

/** 이 칸에서는 지원 이유를 물으면 안 됨 (지원동기 칸과 겹침) */
const NO_MOTIVE_TYPES = new Set(["경험·역량", "인성·가치관", "직무·전공지식", "기업·산업", "상황대처"]);

/** 병원 세부 직무 묶음 (DB의 qb_role_group과 같은 규칙) */
export function roleGroup(s: string | null | undefined): string {
  const t = String(s ?? "");
  if (!t) return "";
  if (/간호/.test(t)) return "간호";
  if (/언어/.test(t)) return "언어";
  if (/청능|청각/.test(t)) return "청각";
  if (/보건의료기사|의료기사/.test(t)) return "기사공통";
  if (/방사선/.test(t)) return "방사선";
  if (/임상병리/.test(t)) return "임상병리";
  if (/물리치료/.test(t)) return "물리치료";
  if (/작업치료/.test(t)) return "작업치료";
  if (/사회복지/.test(t)) return "복지";
  if (/원무|행정|보험심사|의무기록|홍보|전산|사무/.test(t)) return "행정";
  return "";
}

/** 회사 이름 → 문장에서 찾을 낱말들 ("LG CNS(LG씨엔에스)" → ["LG CNS","LG씨엔에스"]). 너무 짧은 낱말(1자)은 뺌 */
export function companyTokens(name: string): string[] {
  const main = name.replace(/\(.*?\)/g, " ").replace(/^\(주\)|\(주\)/g, "").trim();
  const inner = [...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).join("·");
  const parts = [main, ...inner.split(/[·,]/)].map((x) => x.replace(/^구\s+/, "").replace(/\s?등$/, "").trim());
  parts.slice().forEach((x) => { if (/그룹$/.test(x)) parts.push(x.replace(/\s?그룹$/, "")); });   // "롯데그룹" → "롯데"도
  return [...new Set(parts.filter((x) => x.length >= 2 && x !== "주"))];
}

export type CheckCtx = {
  qtype: string;            // 이 칸의 유형
  targetName?: string | null;   // 지원 회사 이름 (없으면 묶음 면접)
  companies?: { key: string; name: string }[];   // 그 판의 회사 목록 (다른 회사 이름 찾기용)
  targetKey?: string | null;
  role?: string | null;     // 병원 세부 직무
};

/** 다듬은 질문 한 문장 점검. 문제가 있으면 이유, 없으면 null */
export function questionIssue(text: string, c: CheckCtx): string | null {
  const t = String(text || "");
  if (NO_MOTIVE_TYPES.has(c.qtype) && MOTIVE_RE.test(stripChoice(t))) return "유형";
  if (ASSUME_HARD_RE.test(t)) return "단정";
  if (ASSUME_SOFT_RE.test(t) && !COND_RE.test(t)) return "단정";
  if (CONTEXT_RE.test(t)) return "맥락없음";
  if (VAGUE_RE.test(t)) return "내용없음";
  if (c.companies?.length) {
    const own = c.targetKey ? c.companies.find((x) => x.key === c.targetKey) : undefined;
    // 지원 회사 낱말: 목록에서 고른 회사, 아니면 학생이 직접 입력한 회사 이름
    const ownTokens = own ? companyTokens(own.name) : c.targetName ? [c.targetName, ...companyTokens(c.targetName)] : [];
    const mentionsOwn = ownTokens.some((w) => t.includes(w));
    for (const co of c.companies) {
      if (own && co.key === own.key) continue;
      if (companyTokens(co.name).some((w) => t.includes(w) && !ownTokens.some((o) => o.includes(w) || w.includes(o)))) {
        // 지원 회사가 있는 면접에서 지원 회사와 비교하는 질문("삼성전자와 LG전자의 차이")은 괜찮음
        if (!ownTokens.length || !mentionsOwn) return "다른회사";
      }
    }
  }
  const rg = roleGroup(c.role);
  if (rg) {
    const tg = roleGroup(t);
    if (tg && tg !== rg && !(tg === "기사공통" && ["방사선", "임상병리", "물리치료", "작업치료"].includes(rg))) return "직무";
  }
  return null;
}

/** 문장의 주제들 */
export function topicsOf(text: string): string[] {
  const t = stripChoice(String(text || ""));
  return TOPIC_RES.filter(([, re]) => re.test(t)).map(([k]) => k);
}

/** 같은 면접 안에서 앞 칸들과 주제가 겹치는지 (자기소개·마무리는 검사하지 않음). 겹치면 겹친 주제 */
export function topicClash(text: string, qtype: string, others: { qtype: string; text: string }[]): string | null {
  if (qtype === "자기소개" || qtype === "마무리") return null;
  const mine = topicsOf(text);
  if (!mine.length) return null;
  for (const o of others) {
    if (o.qtype === "자기소개" || o.qtype === "마무리") continue;
    const hit = topicsOf(o.text).find((k) => mine.includes(k));
    if (hit) return hit;
  }
  return null;
}

// ---------------- 꼬리질문 ----------------

/** 꼬리질문이 전제하면 안 되는 경험 낱말 — 답변·대화·서류 어디에도 없으면 '지어낸 경험' */
//   (실습은 병원 지원자에게 늘 있는 경험이라 넣지 않음. "…같은 경험이 있다면"처럼 열어 두고 묻는 문장은 괜찮음)
export const EXP_WORDS = ["인턴", "아르바이트", "알바", "동아리", "학생회", "캡스톤", "봉사", "교환학생", "해외", "공모전", "대외활동", "연구실", "군", "창업", "프리랜서", "internship", "volunteer", "club", "overseas", "part-time"];
const OPEN_ASK_RE = /(있다면|있으면|있었다면|있었으면|떠올려|예를\s?들어|같은\s?경험|if you|any )/i;
export function unsupportedExperience(followup: string, context: string): string | null {
  const f = String(followup || "").toLowerCase(), ctx = String(context || "").toLowerCase();
  if (OPEN_ASK_RE.test(f)) return null;
  for (const w of EXP_WORDS) {
    if (w === "군") { if (/(^|[^가-힣])군\s?(생활|복무|대)/.test(f) && !/군\s?(생활|복무|대)|입대|전역/.test(ctx)) return w; continue; }
    if (f.includes(w) && !ctx.includes(w) && !(w === "알바" && ctx.includes("아르바이트")) && !(w === "아르바이트" && ctx.includes("알바"))) return w;
  }
  return null;
}

/** 두 문장이 얼마나 비슷한지 (글자 두 개씩 묶어 비교, 0~1). 띄어쓰기·문장부호·끝맺음 말은 무시 */
export function similarity(a: string, b: string): number {
  const norm = (s: string) => String(s || "").toLowerCase().replace(/(말씀해\s?주세요|설명해\s?주세요|궁금합니다|주시겠습니까|무엇인가요|무엇이라고\s?생각하시나요|생각하시나요|있으신가요|있나요|인가요|하시나요|해\s?주세요)/g, "").replace(/[^가-힣a-z0-9]/g, "");
  const grams = (s: string) => { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) ?? 0) + 1); } return m; };
  const x = norm(a), y = norm(b);
  if (x.length < 2 || y.length < 2) return x === y ? 1 : 0;
  const A = grams(x), B = grams(y);
  let inter = 0; for (const [g, n] of A) inter += Math.min(n, B.get(g) ?? 0);
  return (2 * inter) / (x.length - 1 + y.length - 1);
}
/** 이미 한 질문 중 가장 비슷한 것 (기준 이상이면 그 문장, 아니면 null)
 *  기준 0.55: 클론2 qb_polished로 잰 값 — 서로 다른 질문 1,000쌍은 0.55를 넘은 것이 실제 중복 1건뿐, 말만 바꾼 같은 질문은 53%를 잡음 */
export function nearDuplicate(text: string, asked: string[], threshold = 0.55): string | null {
  let best = 0, hit: string | null = null;
  for (const q of asked) { const s = similarity(text, q); if (s > best) { best = s; hit = q; } }
  return best >= threshold ? hit : null;
}
