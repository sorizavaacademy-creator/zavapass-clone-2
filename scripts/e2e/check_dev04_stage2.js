// 2026-12-08 DEV-04 2단계·토론 기본 점검을 서버 막은 크롬에서 확인 (가짜 자료 — DB에 아무것도 보내지 않음)
// 먼저 fake_login.js로 가짜 사용자 홈을 연 뒤: cdp.js <포트> scripts/e2e/check_dev04_stage2.js 2000 -- <home|debate|staff>
//   home   학생 홈: 새 한마디 알림 · 과제 카드(점수 기준·기관 이름) · 카드를 누르면 그 기관이 골라진 면접 준비 · 지난 기록 한마디
//   debate 토론 연습: AI 없이 주제 → 말하기 → 예상 반론 → 다시 말하기 → 기본 점검 피드백 (토론·토의·발표)
//   staff  교직원: 새 과제 양식의 점수 기준 칸 · 잘못된 값 막기 · 학생 기록 창의 한마디 칸(표 있음 흉내)
//   comment-report (12-08) 이용 보고서 '교직원 피드백' 절: 학교 관리 자료·한마디를 흉내 내 진짜 rpPeriod·rpDelta로 그림 → 보고서 모양에 넣어 봄 · 엑셀 줄
//   comment-seen  (12-08) 한마디 읽음(052 흉내): 교직원 기록 창 '학생이 읽음 · 날짜'/'아직 안 읽음' · 학교 관리 학생 상세 목록 · 학생이 읽으면 읽음 함수를 부름(안 읽은 것만)
//   comment-retry (12-08) 학생: 질문에 남긴 한마디의 '이 질문 다시 연습하기' → 그 질문 하나로 복습 면접 준비 화면 (꼬리질문·면접 전체엔 버튼 없음)
//   comment-after (12-08) 한마디 뒤 다시 연습했는지: 교직원 기록 창 한마디 줄 '학생이 이 질문을 다시 연습했어요 · 날짜 · 처음 → 다시' / '아직 …' · 남기기 뒤 다시 그려도 · 학교 관리 학생 상세 목록 짧은 글
//   comment-tpl   (12-08) 한마디 틀: 교직원 쓰는 칸의 '자주 쓰는 문장' 펼치기 → 문장 누르기(끝에·커서 자리·같은 문장 두 번 안 넣음) → 남기기 뒤에도 펼친 채 · 서버엔 남기기 1번만
//   school-help   (12-08) 학교 관리 › 현황 '다음 상담에 참고'에 더한 사유(점수 떨어짐·과제 0회·한마디 안 읽음): 학교 관리 자료를 흉내 내 진짜 School.load → 현황 → 학생 목록 칩
//   stu-tasks     (12-08) 학교 관리 학생 상세 '받은 연습 과제'(진행 n/need·시작 전·최근 끝남, 다른 학과 빼기, 누르면 과제 상세) · 현황 '다음 상담에 참고' 줄 '최근 기록' 버튼(닫으면 현황 그대로)
//   comment-mine  (12-08) 한마디 틀 '내 문장': 빈 글 막기 → 지금 쓴 글 넣기 → 같은 글 두 번 막기 → 누르면 칸에 넣기 → 다시 열어도 남음 → 지우기 (서버엔 아무것도 안 보냄)
//   fixes-1208    (12-08 코드 점검) 교직원: 학교 관리 메뉴를 빨리 눌러도 읽기 한 번 · 메모·공지 두 번 눌러도 한 번 · 기록 창 늦게 온 앞 기록이 뒤 기록·목록을 덮지 않음
//   fixes-1208-stu (12-08 코드 점검) 학생(fake_login student): 지난 기록 → 결과 화면(예전 그대로) · 0.5초 넘으면 '여는 중' · 마지막에 누른 것만 · 그사이 다른 화면이면 열지 않음
//   comment-edit  (12-08) 교직원 한마디 고치기: 051 뒤 흉내(고친 때 칸 있음) · 고치기 → 글 칸 → 저장 → '고침' · 취소 · 051 전(칸 없음)엔 버튼 없음 · 학생 쪽 '고침'
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vis = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
let blocked = 'unknown'; try { await fetch(window.ZAVAPASS_ENV.VITE_SUPABASE_URL + '/rest/v1/', { method: 'HEAD' }); blocked = false; } catch (_) { blocked = true; }
if (!blocked) return { stop: '서버가 막혀 있지 않아 멈춤' };
const uid = state.currentUser && state.currentUser.id; if (!uid) return { stop: '먼저 fake_login.js' };
// 가짜 자료: 표 이름 → 돌려줄 행. 넣기·지우기는 받은 것을 그대로 돌려줌 (화면에서만)
const T = window.__zvT = window.__zvT || {}, sent = window.__zvSent = [];
const fake = (t) => { const ops = []; const res = () => { const w = ops.find(o => o[0] === 'insert' || o[0] === 'update' || o[0] === 'delete'); sent.push([t, ops.map(o => o[0]).join('.')]);
    if (w && w[0] === 'insert') return { data: Object.assign({ id: Date.now() % 100000, created_at: new Date().toISOString() }, w[1]), error: null };
    if (w && w[0] === 'delete') return { data: [{ id: 1 }], error: null };
    if (w && w[0] === 'update') { const rows = typeof T[t] === 'function' ? T[t](ops) : T[t]; return { data: (rows || []).slice(0, 1).map(r => Object.assign({}, r, w[1], { edited_at: new Date().toISOString() })), error: null }; }   // 12-08 고치기: 고친 때는 DB 트리거 흉내
    const rows = typeof T[t] === 'function' ? T[t](ops) : T[t]; return { data: rows, error: null }; };
  const q = new Proxy({}, { get(_, k) { if (k === 'then') { const p = Promise.resolve().then(res); return p.then.bind(p); }
    if (k === 'single' || k === 'maybeSingle') return () => ({ then: (a, b) => Promise.resolve().then(() => { const r = res(); return { data: Array.isArray(r.data) ? r.data[0] || null : r.data, error: r.error }; }).then(a, b) });
    return (...a) => { ops.push([k, ...a]); return q; }; } });
  return q; };
if (!window.__zvFrom) { window.__zvFrom = sb.from.bind(sb); window.__zvRpc = sb.rpc.bind(sb); }
sb.from = t => t in T ? fake(t) : window.__zvFrom(t);
const R = window.__zvR = window.__zvR || {}; sb.rpc = (n, a) => n in R ? Promise.resolve({ data: R[n](a), error: null }) : window.__zvRpc(n, a);
const ymd = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ago = n => new Date(Date.now() - n * 86400000).toISOString();
const out = { scenario: ARGS[0] };

if (ARGS[0] === 'home') {
  R.list_companies = () => [{ id: 'zv-co-1', name: '시험공사', category: '공기업' }]; CompanyData._list = null;
  T.record_comments = ops => (ops.find(o => o[0] === 'eq') || [])[1] === 'record_id' ? [{ id: 901, record_id: 'rec-1', student_id: uid, author_id: 'x', author_name: '김교수', answer_index: 1, body: '두 번째 답에서 숫자로 근거를 든 점이 좋았어요. 결론을 먼저 말해 보세요.', created_at: ago(0) }]
    : [{ id: 901, record_id: 'rec-1', student_id: uid, author_name: '김교수', answer_index: 1, created_at: ago(0) }];
  T.practice_tasks = [{ id: 1, title: '공기업 대비 연습', memo: '70점 넘게 세 번!', kind: 'job', company_id: 'zv-co-1', company_name: '시험공사', need: 3, min_score: 70, starts_on: ymd(-2), due_on: ymd(5), depts: null, active: true }];
  T.interview_records = [{ id: 'rec-1', user_id: uid, created_at: ago(1), score: 82, purpose: 'job', company_id: 'zv-co-1' }, { id: 'rec-2', user_id: uid, created_at: ago(1), score: 61, purpose: 'job', company_id: 'zv-co-1' }];
  try { localStorage.removeItem('zp_rc_seen:' + uid); } catch (_) {}
  await renderDashboard(); showScreen('screen-dashboard'); await sleep(2500);
  const rc = document.getElementById('hz-rc'), card = document.querySelector('#hz-tasks .hzt-card');
  out.notice = rc && vis(rc) ? rc.innerText.replace(/\s+/g, ' ') : null;
  out.card = card && vis(card) ? card.innerText.replace(/\s+/g, ' ') : null;
  out.cardOnTop = rc && card ? rc.getBoundingClientRect().top <= card.getBoundingClientRect().top : null;
  const go = card && card.querySelector('[data-hztco]'); out.btn = go ? [go.dataset.hzt, go.dataset.hztco, go.dataset.hztcn] : null;
  if (go) { go.click(); await sleep(2500); const s = StartFlow.s; out.flow = s ? { open: document.getElementById('modal-flow').classList.contains('active'), kind: s.kind, companyId: s.job && s.job.companyId, company: s.job && s.job.company, field: s.job && s.job.field } : null;
    out.flowText = (document.querySelector('#modal-flow') || {}).innerText ? document.querySelector('#modal-flow').innerText.includes('시험공사') : null; try { StartFlow.close(); } catch (_) {} await sleep(600); }
  // 지난 기록(예전 기록 창 자리)에 학생 한마디
  const host = document.createElement('div'); host.id = 'zv-rc-host'; document.querySelector('.screen.active').appendChild(host);
  await RecordComments.mountStudent(host, 'rec-1'); const sb2 = host.querySelector('.rc-student');
  out.student = sb2 ? { text: sb2.innerText.replace(/\s+/g, ' ').slice(0, 120), h: Math.round(sb2.getBoundingClientRect().height), bg: getComputedStyle(sb2).backgroundColor } : null;
  out.seen = localStorage.getItem('zp_rc_seen:' + uid); out.noticeAfter = rc ? rc.hidden : null; host.remove();
}

if (ARGS[0] === 'debate') {
  R.list_review_orgs = () => [{ talent_id: 'DBT-COMMON', name: '공통 토론 주제(예시)', grp: '공통', questions: 0, topics: 3 }];
  R.list_review_questions = () => [{ id: 'HLR-9001', talent_id: 'DBT-COMMON', company: '공통 토론 주제(예시)', qtype: 'PT·토론', question: '토론 주제: 공공기관에 주 4일 근무제를 도입해야 한다' },
    { id: 'HLR-9011', talent_id: 'DBT-COMMON', company: '공통 토론 주제(예시)', qtype: 'PT·토론', question: '토의 주제: 지역 축제에 사람을 모을 방법을 함께 정해 주세요' },
    { id: 'HLR-9018', talent_id: 'DBT-COMMON', company: '공통 토론 주제(예시)', qtype: 'PT·토론', question: '발표 주제: 기관 업무에 생성형 AI를 들여오는 계획을 발표해 주세요' }];
  Debate.orgs = null; Debate.topics = null; Debate.s = null; try { localStorage.setItem('zp_dbt_real', '0'); } catch (_) {}
  const A1 = '저는 이 주제에 찬성합니다. 이유는 두 가지입니다. 첫째, 일하는 사람의 집중도가 높아지기 때문입니다. 둘째, 인재를 모으기 쉬워집니다. 예를 들어 실제로 시범 운영한 기관은 만족도가 올랐습니다.';
  const A2 = '말씀하신 업무 공백 걱정은 맞습니다. 다만 부서별로 요일을 나눠 쉬면 공백을 줄일 수 있습니다. 따라서 먼저 한 부서에서 시범 운영하고 결과를 보고 넓히겠습니다.';
  const runs = [];
  for (const [kind, id] of [['debate', 'HLR-9001'], ['group', 'HLR-9011'], ['pt', 'HLR-9018']]) {
    navGo('debate'); await sleep(1800); Debate.s.real = false; Debate.setKind(kind); await sleep(300);
    const listed = [...document.querySelectorAll('#d3-debate .dbt-list li')].length;
    Debate.prep(id); await sleep(300); await Debate.speak(1); await sleep(800);
    const first = [...document.querySelectorAll('#d3-debate .dbt-mem b')].map(b => b.innerText.split('\n')[0]);
    const ta = document.querySelector('#d3-debate #pk-ans'); ta.value = A1; await Debate.submit(1); await sleep(900);
    const ai = document.querySelector('#d3-debate .dbt-ai b, #d3-debate .dbt-grp-h'); const label = ai ? ai.innerText : null;
    const ta2 = document.querySelector('#d3-debate #pk-ans'); ta2.value = A2; await Debate.submit(2); await sleep(900);
    const sc = document.querySelector('#d3-debate .dbt-score b'), fine = document.querySelector('#d3-debate .hx-fine');
    runs.push({ kind, listed, first, label, score: sc ? sc.innerText : null, axes: [...document.querySelectorAll('#d3-debate .dbt-axes li span')].map(x => x.innerText).join('·'), fine: fine ? fine.innerText.slice(0, 40) : null, step: Debate._stepK, noAi: Debate.s.noAi });
  }
  out.runs = runs; navGo('home'); await sleep(500);
}

if (ARGS[0] === 'staff') {
  // 학교 관리 › 연습 과제 › 새 과제 (화면에 양식만 그려 칸·확인 동작을 봄)
  const real = document.getElementById('schl-main'); if (real) real.id = 'schl-main-real';   // 진짜 학교 관리 자리는 잠깐 이름을 바꿔 둠 (grab이 이 양식을 읽게)
  const host = document.createElement('div'); host.id = 'schl-main'; host.style.cssText = 'position:fixed;inset:40px;z-index:9999;overflow:auto;background:#fff;padding:20px'; document.body.appendChild(host);
  const old = School.render; School.d = School.d || { at: Date.now(), students: [] }; School.render = () => { host.innerHTML = SchoolTasks.view(); };
  SchoolTasks.sync(); SchoolTasks.list = []; SchoolTasks.recs = {}; SchoolTasks.recKey = 'none'; SchoolTasks.newForm(null); School.render();
  const ms = host.querySelector('#spt-ms'); out.field = ms ? { vis: vis(ms), type: ms.type, min: ms.min, max: ms.max, label: ms.closest('label').innerText.replace(/\s+/g, ' ') } : null;
  host.querySelector('#spt-title').value = '점수 기준 시험'; ms.value = '150'; SchoolTasks.grab(); out.bad = SchoolTasks.check(SchoolTasks.form, School.can('manage'));
  ms.value = '70'; SchoolTasks.grab(); out.good = SchoolTasks.check(SchoolTasks.form, School.can('manage')) || '통과';
  School.render = old; host.remove(); if (real) real.id = 'schl-main';
  // 학생 기록 창의 한마디 칸 (표 있음 흉내)
  T.interview_records = [{ user_id: '00000000-0000-4000-8000-00000000f1f1' }];
  T.record_comments = [{ id: 7, record_id: 'rec-1', student_id: '00000000-0000-4000-8000-00000000f1f1', author_id: uid, author_name: state.currentUser.name, answer_index: null, body: '전체적으로 차분했어요.', created_at: ago(1) }];
  const h2 = document.createElement('div'); h2.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px'; document.body.appendChild(h2);
  await RecordComments.mountStaff(h2, 'rec-1', [0, 1, 2]); const box = h2.querySelector('.rc-staff');
  out.staffBox = box ? { vis: vis(box), items: box.querySelectorAll('.rc-item').length, del: box.querySelectorAll('[data-rcdel]').length, opts: box.querySelectorAll('[data-rcq] option').length } : null;
  box.querySelector('[data-rcbody]').value = '세 번째 답은 결론을 먼저 말해 보세요.'; box.querySelector('[data-rcq]').value = '2'; box.querySelector('[data-rcadd]').click(); await sleep(600);
  out.afterAdd = { items: box.querySelectorAll('.rc-item').length, text: (box.querySelector('.rc-item:last-child') || {}).innerText };
  box.querySelector('[data-rcdel]').click(); await sleep(600); out.afterDel = box.querySelectorAll('.rc-item').length;
  h2.remove();
}
if (ARGS[0] === 'comment-edit') {
  const sid = '00000000-0000-4000-8000-00000000f1f1', box2 = el => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x) }; };
  T.interview_records = [{ user_id: sid }];
  // 051 전: 고친 때 칸이 없음 → 고치기 버튼 없음
  T.record_comments = [{ id: 7, record_id: 'rec-1', student_id: sid, author_id: uid, author_name: state.currentUser.name, answer_index: null, body: '전체적으로 차분했어요.', created_at: ago(1) }];
  const h0 = document.createElement('div'); document.body.appendChild(h0); await RecordComments.mountStaff(h0, 'rec-1', [0, 1]);
  out.before051 = { edit: h0.querySelectorAll('[data-rcedit]').length, del: h0.querySelectorAll('[data-rcdel]').length }; h0.remove();
  // 051 뒤
  T.record_comments = [{ id: 7, record_id: 'rec-1', student_id: sid, author_id: uid, author_name: state.currentUser.name, answer_index: null, body: '전체적으로 차분했어요.', created_at: ago(1), edited_at: null },
    { id: 8, record_id: 'rec-1', student_id: sid, author_id: 'someone-else', author_name: '박교수', answer_index: 1, body: '두 번째 답이 좋았어요.', created_at: ago(1), edited_at: ago(0) }];
  const h2 = document.createElement('div'); h2.id = 'zv-rc-edit'; h2.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px;max-width:720px'; document.body.appendChild(h2);
  await RecordComments.mountStaff(h2, 'rec-1', [0, 1, 2]); const box = h2.querySelector('.rc-staff');
  const e1 = box.querySelector('[data-rcedit]'), d1 = box.querySelector('[data-rcdel]');
  out.after051 = { edit: box.querySelectorAll('[data-rcedit]').length, del: box.querySelectorAll('[data-rcdel]').length, editBtn: e1 && { vis: vis(e1), ...box2(e1) }, delBtn: d1 && { vis: vis(d1), ...box2(d1) }, otherMeta: box.querySelectorAll('.rc-meta')[1].innerText.replace(/\s+/g, ' ') };
  box.querySelector('[data-rcbody]').value = '새로 쓰던 글'; e1.click(); await sleep(100);
  const ta = box.querySelector('[data-rcebody]'), sv = box.querySelector('[data-rcsave]'), cc = box.querySelector('[data-rccancel]');
  out.editing = { ta: ta && { vis: vis(ta), value: ta.value, focused: document.activeElement === ta, ...box2(ta) }, save: sv && { vis: vis(sv), text: sv.innerText }, cancel: cc && { vis: vis(cc), text: cc.innerText }, draftKept: box.querySelector('[data-rcbody]').value, delHidden: !box.querySelector('[data-rcdel="7"]'), item: box2(box.querySelector('.rc-editing')) };
  cc.click(); await sleep(100); out.cancelled = { ta: !!box.querySelector('[data-rcebody]'), body: box.querySelector('.rc-item p').innerText, sentUpdate: sent.some(x => /update/.test(x[1])) };
  box.querySelector('[data-rcedit]').click(); await sleep(100); box.querySelector('[data-rcebody]').value = '전체적으로 차분했어요. 다음엔 결론부터 말해 보세요.'; box.querySelector('[data-rcsave]').click(); await sleep(600);
  out.saved = { ta: !!box.querySelector('[data-rcebody]'), meta: box.querySelector('.rc-meta').innerText.replace(/\s+/g, ' '), body: box.querySelector('.rc-item p').innerText, toast: (document.querySelector('.toast, #toast') || {}).innerText, draftKept: box.querySelector('[data-rcbody]').value };
  // 학생 쪽: 고친 것에 '고침'
  T.record_comments = T.record_comments.map(r => Object.assign({}, r, { student_id: uid }));
  const h3 = document.createElement('div'); document.body.appendChild(h3); await RecordComments.mountStudent(h3, 'rec-1');
  out.student = { metas: [...h3.querySelectorAll('.rc-meta')].map(m => m.innerText.replace(/\s+/g, ' ')), edit: h3.querySelectorAll('[data-rcedit],[data-rcdel],[data-rcebody]').length }; h3.remove();
  if (!ARGS.includes('keep')) h2.remove();
}
if (ARGS[0] === 'comment-retry') {
  T.record_comments = [{ id: 31, record_id: 'rec-9', student_id: uid, author_id: 'x', author_name: '김교수', answer_index: 0, body: '결론을 먼저 말해 보세요.', created_at: ago(0) },
    { id: 32, record_id: 'rec-9', student_id: uid, author_id: 'x', author_name: '김교수', answer_index: 1, body: '꼬리질문 답도 좋았어요.', created_at: ago(0) },
    { id: 33, record_id: 'rec-9', student_id: uid, author_id: 'x', author_name: '김교수', answer_index: null, body: '전체적으로 차분했어요.', created_at: ago(0) }];
  T.interview_answers = [{ question_index: 0, question_text: '우리 기관에 지원한 동기를 말해 보세요.', kind: 'question' }, { question_index: 1, question_text: '그 경험에서 무엇을 배웠나요?', kind: 'followup' }];
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px;max-width:720px'; document.body.appendChild(host);
  await RecordComments.mountStudent(host, 'rec-9'); const box = host.querySelector('.rc-student');
  const btns = box ? [...box.querySelectorAll('[data-rcretry]')] : [];
  out.list = box ? { items: box.querySelectorAll('.rc-item').length, buttons: btns.map(b => ({ i: b.dataset.rcretry, text: b.innerText, vis: vis(b), h: Math.round(b.getBoundingClientRect().height) })) } : null;
  if (btns[0]) { btns[0].click(); await sleep(1200); }
  host.remove();
  const s = StartFlow.s; out.flow = s ? { step: s.step, label: s.review && s.review.label, list: s.review && s.review.list.map(x => x.q), qcount: s.qcount } : null;
  const fl = document.querySelector('#modal-flow.active, #modal-flow[open], .fl-wrap'); out.flowVisible = !!(fl && vis(fl)); out.flowText = fl ? fl.innerText.replace(/\s+/g, ' ').slice(0, 300) : '';
  out.screen = (document.querySelector('.screen.active') || {}).id;
  if (!ARGS.includes('keep')) { try { StartFlow.close(); } catch (_) {} }
}
if (ARGS[0] === 'comment-seen') {
  const sid = '00000000-0000-4000-8000-00000000f1f1', rows = who => [{ id: 41, record_id: 'rec-5', student_id: who, author_id: uid, author_name: '김교수', answer_index: 0, body: '결론을 먼저 말해 보세요.', created_at: ago(1), edited_at: null, seen_at: null },
    { id: 42, record_id: 'rec-5', student_id: who, author_id: 'other', author_name: '박교수', answer_index: null, body: '전체적으로 차분했어요.', created_at: ago(2), edited_at: null, seen_at: ago(0) }];
  T.interview_records = [{ user_id: sid }]; T.record_comments = rows(sid);
  const h1 = document.createElement('div'); h1.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px;max-width:720px'; document.body.appendChild(h1);
  await RecordComments.mountStaff(h1, 'rec-5', [0]); const tags = [...h1.querySelectorAll('.rc-seen')];
  out.staff = tags.map(t => ({ text: t.innerText, vis: vis(t), bg: getComputedStyle(t).backgroundColor, color: getComputedStyle(t).color })); h1.remove();
  // 학교 관리 › 학생 상세의 한마디 칸 (같은 자리 이름으로 흉내)
  const h2 = document.createElement('div'); h2.className = 'schl-dr-body'; h2.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px;max-width:720px';
  h2.innerHTML = '<section id="schl-rc-sec"><h3>학생에게 남긴 한마디</h3><div id="schl-rc"><p class="schl-dim">불러오는 중…</p></div></section>'; document.body.appendChild(h2);
  await RecordComments.stuLoad(sid, () => true); const li = h2.querySelector('.rc-stu-list li .schl-link');
  out.school = { sum: (h2.querySelector('.rc-stu-sum') || {}).innerText, items: h2.querySelectorAll('.rc-stu-list li').length, row: li ? li.innerText.replace(/\s+/g, ' ') : null, rowH: li ? Math.round(li.getBoundingClientRect().height) : 0, cols: li ? getComputedStyle(li).gridTemplateColumns : '' };
  if (!ARGS.includes('keep')) h2.remove();
  // 학생이 읽음 → 읽음 함수
  const got = []; R.record_comments_seen = a => { got.push(a.p_ids); return a.p_ids.length; };
  T.record_comments = rows(uid); const h3 = document.createElement('div'); document.body.appendChild(h3);
  await RecordComments.mountStudent(h3, 'rec-5'); await sleep(300);
  out.student = { rpc: got, seenTags: h3.querySelectorAll('.rc-seen').length, items: h3.querySelectorAll('.rc-item').length }; h3.remove(); delete R.record_comments_seen;
}
if (ARGS[0] === 'comment-report') {
  const P = School.rpPeriod('d30'), d = n => new Date(Date.now() - n * 86400000).toISOString();
  const keep = { d: School.d, view: School.view, sel: School.sel, render: School.render, av: state.adminView }; let renders = 0;
  School.d = { at: 'e2e', sMap: { s1: { id: 's1', dept: '심리학과', college: '사회과학대학' }, s2: { id: 's2', dept: '경제학과', college: '사회과학대학' } }, students: [], recs: [{ id: 'q1', user_id: 's1', created_at: d(10), score: 62 }, { id: 'q2', user_id: 's1', created_at: d(3), score: 78 }, { id: 'q3', user_id: 's2', created_at: d(9), score: 55 }] };
  School.view = 'report'; School.sel = null; state.adminView = 'sch-report'; School.render = () => { renders++; };
  T.record_comments = [{ id: 51, record_id: 'q1', student_id: 's1', author_id: 'a1', author_name: '김교수', answer_index: 0, body: 'x', created_at: d(9), edited_at: null, seen_at: d(8) },
    { id: 52, record_id: 'q3', student_id: 's2', author_id: 'a2', author_name: '박교수', answer_index: null, body: 'y', created_at: d(8), edited_at: null, seen_at: null },
    { id: 53, record_id: 'q0', student_id: 's1', author_id: 'a1', author_name: '김교수', answer_index: null, body: 'z', created_at: d(40), edited_at: null, seen_at: d(39) }];
  try {
    RecordComments._rp = null; const h0 = RecordComments.rpSec(P); await sleep(500); const h = RecordComments.rpSec(P);
    const host = document.createElement('div'); host.className = 'rp-wrap'; host.style.cssText = 'position:fixed;inset:40px;z-index:9999;overflow:auto;background:#f4f4f2;padding:20px'; host.innerHTML = '<article class="rp-doc">' + h + '</article>'; document.body.appendChild(host);
    const sec = host.querySelector('#rp-fb'), kp = [...host.querySelectorAll('#rp-fb .rp-kpi')];
    out.report = { loadingFirst: /불러오는 중/.test(h0), renders, sum: (sec.querySelector('.rp-sum') || {}).innerText, kpis: kp.map(k => k.innerText.replace(/\s+/g, ' ')), kpiTop: [...new Set(kp.map(k => Math.round(k.getBoundingClientRect().top)))].length, rows: [...sec.querySelectorAll('tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')), secW: Math.round(sec.getBoundingClientRect().width) };
    out.csv = RecordComments.csvRows(P).filter(r => r.length).slice(0, 6).map(r => r.join(','));
    if (!ARGS.includes('keep')) host.remove();
  } finally { School.d = keep.d; School.view = keep.view; School.sel = keep.sel; School.render = keep.render; state.adminView = keep.av; RecordComments._rp = null; }
}
if (ARGS[0] === 'comment-after') {
  const sid = '00000000-0000-4000-8000-00000000f1f1', sel = ops => (ops.find(o => o[0] === 'select') || [])[1] || '';
  T.interview_records = ops => /^user_id$/.test(sel(ops)) ? [{ user_id: sid }] : [{ id: 'rB', created_at: ago(1), purpose: 'review' }, { id: 'rC', created_at: ago(0), purpose: null }];
  T.interview_answers = ops => /question_index/.test(sel(ops)) ? [{ id: 'a0', record_id: 'rec-1', question_index: 0, question_text: '자기소개 해 주세요.', score: 70, kind: 'question' }, { id: 'a1', record_id: 'rec-1', question_index: 1, question_text: '최근 관심 있는 사회 이슈는?', score: 59, kind: 'question' }]
    : [{ id: 'b1', record_id: 'rB', question_text: '최근 관심 있는 사회 이슈는?', score: 72, kind: 'question' }, { id: 'c1', record_id: 'rC', question_text: '최근 관심 있는 사회 이슈는?', score: 78, kind: 'question' }];
  T.record_comments = [{ id: 7, record_id: 'rec-1', student_id: sid, author_id: uid, author_name: state.currentUser.name, answer_index: 1, body: '결론을 먼저 말해 보세요.', created_at: ago(3), edited_at: null, seen_at: ago(2) },
    { id: 8, record_id: 'rec-1', student_id: sid, author_id: uid, author_name: state.currentUser.name, answer_index: 0, body: '경험을 하나 넣어 보세요.', created_at: ago(3), edited_at: null, seen_at: null },
    { id: 9, record_id: 'rec-1', student_id: sid, author_id: uid, author_name: state.currentUser.name, answer_index: null, body: '전체적으로 차분했어요.', created_at: ago(3), edited_at: null, seen_at: ago(2) }];
  const h = document.createElement('div'); h.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px;max-width:720px'; document.body.appendChild(h);
  await RecordComments.mountStaff(h, 'rec-1', [0, 1]); await sleep(800);
  const box = h.querySelector('.rc-staff');
  out.staff = [...box.querySelectorAll('.rc-item')].map(li => ({ txt: li.innerText.replace(/\s+/g, ' ').slice(0, 140), after: (li.querySelector('.rc-after') || {}).innerText || null, on: !!li.querySelector('.rc-after.on') }));
  box.querySelector('[data-rcbody]').value = '새 한마디'; box.querySelector('[data-rcadd]').click(); await sleep(500);
  out.afterRepaint = [...box.querySelectorAll('.rc-after')].map(x => x.innerText);
  if (!ARGS.includes('keep')) h.remove();
  const sec = document.createElement('section'); sec.id = 'schl-rc-sec'; sec.innerHTML = '<div id="schl-rc"></div>'; sec.style.cssText = 'position:fixed;inset:60px;z-index:9999;background:#fff;padding:20px;max-width:720px'; document.body.appendChild(sec);
  await RecordComments.stuLoad(sid); await sleep(300);
  out.detail = [...sec.querySelectorAll('[data-rcrec] small')].map(x => x.innerText);
  sec.remove();
}
if (ARGS[0] === 'comment-tpl') {
  const sid = '00000000-0000-4000-8000-00000000f1f1';
  T.interview_records = [{ user_id: sid }];
  T.record_comments = [{ id: 7, record_id: 'rec-1', student_id: sid, author_id: uid, author_name: state.currentUser.name, answer_index: null, body: '전체적으로 차분했어요.', created_at: ago(1), edited_at: null, seen_at: null }];
  const h = document.createElement('div'); h.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px;max-width:720px'; document.body.appendChild(h);
  await RecordComments.mountStaff(h, 'rec-1', [0, 1, 2]); const box = h.querySelector('.rc-staff') || h;
  const det = box.querySelector('.rc-tpl'), ta = () => box.querySelector('[data-rcbody]');
  out.tpl = { closed: det && !det.open, closedH: Math.round(det.getBoundingClientRect().height) };
  det.querySelector('summary').click(); await sleep(100); out.tpl.openH = Math.round(det.getBoundingClientRect().height);
  const bs = [...box.querySelectorAll('[data-rctpl]')]; out.tpl.n = bs.length; out.tpl.visible = bs.filter(vis).length;
  out.tpl.rows = [...new Set(bs.map(b => Math.round(b.getBoundingClientRect().top)))].length;
  ta().value = '두 번째 답이 좋았어요.'; bs[3].click(); await sleep(50); out.tpl.afterEnd = ta().value;
  ta().focus(); ta().dispatchEvent(new Event('focus')); ta().setSelectionRange(0, 0); bs[0].click(); await sleep(50); out.tpl.atCursor = ta().value;
  bs[0].click(); await sleep(50); out.tpl.twice = ta().value === out.tpl.atCursor;
  out.tpl.focusIsTa = document.activeElement === ta();
  const before = sent.length; out.tpl.sentBeforeAdd = sent.slice(before).length;
  box.querySelector('[data-rcadd]').click(); await sleep(400);
  out.tpl.afterAdd = { open: !!(box.querySelector('.rc-tpl') || {}).open, items: box.querySelectorAll('.rc-item').length, cleared: ta().value === '' };
  if (!ARGS.includes('keep')) h.remove();
}
if (ARGS[0] === 'school-help') {
  const sc = (u, n, list) => list.map((v, i) => ({ id: u + '-' + i, user_id: u, field_id: null, field_name: '전공', company_id: null, company_name: null, score: v, question_count: 5, duration_label: '', created_at: ago(n + i), mode: 'practice', set_kind: null, purpose: 'major' }));
  const P = [['s1', '김가영', '심리학과', 60], ['s2', '이나래', '경제학과', 60], ['s3', '박다온', '심리학과', 20], ['s4', '최라희', '경제학과', 60]].map(([id, name, dept, j]) => ({ id, name, note: '', role: 'student', college: '사회과학대학', dept, scope_depts: null, status: null, created_at: ago(j), phone: '', is_test: false }));
  const recs = [].concat(sc('s1', 1, [40, 40, 40, 70, 70]), sc('s2', 1, [70, 72, 68, 90, 92]), sc('s4', 1, [85, 88])).sort((a, b) => a.created_at < b.created_at ? 1 : -1);
  Object.assign(T, { profiles: P, interview_records: recs, career_inbody: [], user_resumes: [], prep_state: [], activity_log: [], debate_practice: [],
    practice_tasks: [{ id: 7, title: '이번 주 3회', memo: null, kind: 'any', company_id: null, company_name: null, need: 3, min_score: null, starts_on: ymd(-4), due_on: ymd(2), depts: null, active: true, created_by: uid }],
    record_comments: [{ id: 61, student_id: 's2', created_at: ago(6), seen_at: null }] });
  R.school_user_emails = () => [];
  School.d = null; SchoolTasks.reset(); SchoolTasks.sel = null; SchoolTasks.form = null; SchoolHelp.key = '';
  await School.open('overview'); await sleep(2000);
  const card = [...document.querySelectorAll('#schl-main .schl-card')].find(c => /다음 상담에 참고/.test(c.innerText));
  out.overview = card ? { sub: (card.querySelector('small') || {}).innerText, rows: [...card.querySelectorAll('.schl-help li')].map(li => li.innerText.replace(/\s+/g, ' ')), tagTops: [...card.querySelectorAll('.schl-help li')].map(li => [...new Set([...li.querySelectorAll('.schl-tag')].map(t => Math.round(t.getBoundingClientRect().top)))].length), note: [...card.querySelectorAll('.schl-help-note')].map(x => x.innerText) } : null;
  await School.open('students'); await sleep(800);
  out.chips = [...document.querySelectorAll('#schl-main [data-chip]')].map(b => b.innerText);
  out.byChip = {}; for (const k of ['help', 'drop', 'task', 'unread']) { const b = document.querySelector('#schl-main [data-chip="' + k + '"]'); if (!b) { out.byChip[k] = null; continue; } b.click(); await sleep(150); out.byChip[k] = [...document.querySelectorAll('#schl-main .schl-stu tbody tr b')].map(x => x.innerText); }
  if (!ARGS.includes('keep')) { const b = document.querySelector('#schl-main [data-chip=""]'); if (b) b.click(); await School.open('overview'); }
}
if (ARGS[0] === 'stu-tasks') {   // 12-08 학생 상세 '받은 연습 과제' · 현황 '다음 상담에 참고' 줄의 '최근 기록'
  const sc = (u, n, list) => list.map((v, i) => ({ id: u + '-' + i, user_id: u, field_id: null, field_name: '전공', company_id: null, company_name: null, score: v, question_count: 5, duration_label: '', created_at: ago(n + i), mode: 'practice', set_kind: null, purpose: 'major' }));
  const P = [['s1', '김가영', '심리학과', 60], ['s2', '이나래', '경제학과', 60]].map(([id, name, dept, j]) => ({ id, name, note: '', role: 'student', college: '사회과학대학', dept, scope_depts: null, status: null, created_at: ago(j), phone: '', is_test: false }));
  const recs = [].concat(sc('s1', 1, [40, 40, 40, 70, 70]), sc('s2', 1, [70, 72])).sort((a, b) => a.created_at < b.created_at ? 1 : -1);
  const tk = (id, title, o) => Object.assign({ id, title, memo: null, kind: 'any', company_id: null, company_name: null, need: 3, min_score: null, starts_on: ymd(-4), due_on: ymd(3), depts: null, active: true, created_by: uid }, o);
  Object.assign(T, { profiles: P, interview_records: recs, interview_answers: [], career_inbody: [], user_resumes: [], prep_state: [], activity_log: [], debate_practice: [], record_comments: [],
    practice_tasks: [tk(1, '이번 주 3회'), tk(2, '전공 2회 (60점 이상)', { kind: 'major', need: 2, min_score: 60, due_on: ymd(1) }), tk(3, '경제학과만', { depts: ['경제학과'] }), tk(4, '다음 주 과제', { starts_on: ymd(3), due_on: ymd(10) }), tk(5, '지난 과제', { starts_on: ymd(-20), due_on: ymd(-8) })] });
  R.school_user_emails = () => [];
  School.d = null; SchoolTasks.reset(); SchoolTasks.sel = null; SchoolTasks.form = null; SchoolHelp.key = '';
  await School.open('overview'); await sleep(2000);
  const card = [...document.querySelectorAll('#schl-main .schl-card')].find(c => /다음 상담에 참고/.test(c.innerText));
  const rb = card && card.querySelector('[data-hrec]'); out.recBtn = rb ? { text: rb.innerText, rec: rb.dataset.hrec, vis: vis(rb), sameLine: Math.abs(rb.getBoundingClientRect().top - rb.closest('li').querySelector('b').getBoundingClientRect().top) < 30 } : null;
  if (rb) { rb.click(); await sleep(1500); const m = document.getElementById('modal-record'); out.recOpen = m && m.classList.contains('active'); out.drawerOpen = !!document.querySelector('.schl-drawer.open, #schl-drawer.open');
    const back = [...m.querySelectorAll('button')].find(b => vis(b) && /닫기|뒤로|←|✕|×/.test(b.innerText + (b.getAttribute('aria-label') || ''))); if (back) back.click(); else closeRecordModal(); await sleep(500);
    out.afterClose = { modal: m.classList.contains('active'), view: School.view, drawer: !!document.querySelector('.schl-drawer.open, #schl-drawer.open') }; }
  await School.openStudent('s1'); await sleep(1500);
  const sec = document.getElementById('schl-tk-sec'), box = document.getElementById('schl-tk');
  out.stu = sec ? { order: [...sec.previousElementSibling ? [sec.previousElementSibling.querySelector('h3') && sec.previousElementSibling.querySelector('h3').innerText] : []], next: sec.nextElementSibling && sec.nextElementSibling.id, rows: [...box.querySelectorAll('li')].map(li => li.innerText.replace(/\s+/g, ' ')), oneLine: [...box.querySelectorAll('li .schl-link')].map(b => [...new Set([...b.children].map(c => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2)))].length) } : null;
  const go = box && box.querySelector('[data-tkgo="2"]'); if (go) { go.click(); await sleep(1500); out.toTask = { view: School.view, sel: SchoolTasks.sel, head: ((document.querySelector('#schl-main h2, #schl-main h3') || {}).innerText || '').slice(0, 60) }; }
  if (!ARGS.includes('keep')) { await School.open('overview'); }
}
if (ARGS[0] === 'comment-mine') {   // 12-08 한마디 틀 '내 문장' (이 기기에만)
  const sid = '00000000-0000-4000-8000-00000000f1f1', key = 'zp_rc_mytpl:' + uid;
  if (!ARGS.includes('keepls')) localStorage.removeItem(key);
  T.interview_records = [{ user_id: sid }]; T.record_comments = [];
  const h = document.createElement('div'); h.style.cssText = 'position:fixed;inset:60px;z-index:9999;overflow:auto;background:#fff;padding:20px;max-width:720px'; document.body.appendChild(h);
  await RecordComments.mountStaff(h, 'rec-1', [0, 1, 2]); const box = () => h.querySelector('.rc-staff') || h, ta = () => box().querySelector('[data-rcbody]');
  box().querySelector('.rc-tpl summary').click(); await sleep(100);
  const g = () => box().querySelector('.rc-tpl-mine'), toast = () => [...document.querySelectorAll('#toast-container .toast:not(.out) .toast-msg')].map(x => x.textContent).pop() || '';
  out.mine = { empty: g() ? g().innerText.replace(/\s+/g, ' ') : null };
  box().querySelector('[data-rctpladd]').click(); await sleep(150); out.mine.emptyAdd = toast();
  ta().value = '면접관 눈을 보며 천천히 말해 보세요.'; box().querySelector('[data-rctpladd]').click(); await sleep(200);
  out.mine.added = { open: !!box().querySelector('.rc-tpl').open, chips: [...box().querySelectorAll('[data-rctplm]')].map(b => b.innerText), text: ta().value, ls: localStorage.getItem(key), toast: toast() };
  box().querySelector('[data-rctpladd]').click(); await sleep(150); out.mine.dupToast = toast(); out.mine.dupN = box().querySelectorAll('[data-rctplm]').length;
  ta().value = ''; box().querySelector('[data-rctplm]').click(); await sleep(50); out.mine.ins = ta().value;
  const x = box().querySelector('[data-rctplx]'); out.mine.xLabel = x && x.getAttribute('aria-label'); out.mine.xSize = x ? [Math.round(x.getBoundingClientRect().width), Math.round(x.getBoundingClientRect().height)] : null;
  h.remove(); const h2 = document.createElement('div'); h2.style.cssText = h.style.cssText; document.body.appendChild(h2); await RecordComments.mountStaff(h2, 'rec-1', [0, 1, 2]);
  out.mine.reopen = [...h2.querySelectorAll('[data-rctplm]')].map(b => b.textContent);
  h2.querySelector('.rc-tpl summary').click(); await sleep(50); const x2 = h2.querySelector('[data-rctplx]'); if (x2) x2.click(); await sleep(150);
  out.mine.afterDel = { chips: h2.querySelectorAll('[data-rctplm]').length, ls: localStorage.getItem(key), open: !!(h2.querySelector('.rc-tpl') || {}).open, keepText: (h2.querySelector('[data-rcbody]') || {}).value };
  out.mine.serverWrites = sent.filter(s => /insert|update|delete/.test(s[1])).length;
  if (!ARGS.includes('keep')) h2.remove();
}
// 12-08 코드 점검 고친 것: 기록 하나의 답만 늦게 돌려주는 흉내 (그 기록 번호로 eq 하면 1.5초 늦게)
const slowAns = slowId => { const f0 = sb.from; sb.from = t => { const q = f0(t); if (t !== 'interview_answers') return q; let slow = false;
  const w = new Proxy(q, { get(o, k) { if (k === 'then') return (a, b) => sleep(slow ? 1500 : 0).then(() => new Promise((r, j) => o.then(r, j))).then(a, b);
    if (k === 'eq') return (c, v) => { if (v === slowId) slow = true; o.eq(c, v); return w; }; const f = o[k]; return typeof f === 'function' ? (...x) => { f(...x); return w; } : f; } }); return w; };
  return () => { sb.from = f0; }; };
const ansRows = (rid, tag) => [0, 1].map(i => ({ id: rid + '-' + i, record_id: rid, question_index: i, question_text: tag + ' 질문 ' + (i + 1), answer_text: tag + ' 답 ' + (i + 1), score: 70 + i, feedback: '', kind: null }));
if (ARGS[0] === 'fixes-1208') {   // 교직원: 학교 관리 읽기 한 번 · 메모·공지 두 번 눌러도 한 번 · 기록 창 늦게 온 앞 기록
  const P = [['s1', '김가영', '심리학과']].map(([id, name, dept]) => ({ id, name, note: '', role: 'student', college: '사회과학대학', dept, scope_depts: null, status: null, created_at: ago(30), phone: '', is_test: false }));
  Object.assign(T, { profiles: P, interview_records: ops => { const e = (ops.find(o => o[0] === 'eq') || []); return e[1] === 'id' ? [{ id: e[2], user_id: 's1', set_kind: null }] : [{ id: 'rec-A', user_id: 's1', field_id: null, field_name: '전공', score: 70, question_count: 2, duration_label: '', created_at: ago(2), mode: 'practice', purpose: 'major' }]; },
    interview_answers: ops => { const e = (ops.find(o => o[0] === 'eq') || []); return e[2] === 'rec-A' ? ansRows('rec-A', 'A기록') : e[2] === 'rec-B' ? ansRows('rec-B', 'B기록') : []; },
    career_inbody: [], user_resumes: [], prep_state: [], activity_log: [], debate_practice: [], practice_tasks: [], record_comments: [], staff_notes: [], notices: [], feedback: [] });
  R.school_user_emails = () => [];
  School.d = null; School._ldP = null; SchoolTasks.reset(); SchoolHelp.key = '';
  const n0 = sent.length; School.open('overview'); School.open('students'); School.open('records'); await sleep(2000);
  out.load = { profilesReads: sent.slice(n0).filter(x => x[0] === 'profiles').length, view: School.view, main: (document.querySelector('#schl-main h2') || {}).innerText };
  await School.openStudent('s1'); await sleep(800);
  const ta = document.getElementById('schl-note'), nb = document.querySelector('[data-noteadd]'); ta.value = '두 번 눌러 보는 메모'; const n1 = sent.length; nb.click(); const dis = nb.disabled; nb.click(); nb.click(); await sleep(800);
  out.note = { inserts: sent.slice(n1).filter(x => x[0] === 'staff_notes' && /insert/.test(x[1])).length, disabledWhileSaving: dis, after: { disabled: nb.disabled, cleared: ta.value === '' } };
  School.closeStudent(); await School.open('talk'); await sleep(800);
  const nt = document.getElementById('schl-nt-t'), ntb = document.querySelector('[data-ntadd]'); nt.value = '두 번 눌러 보는 공지'; const n2 = sent.length; ntb.click(); ntb.click(); await sleep(800);
  out.notice = { inserts: sent.slice(n2).filter(x => x[0] === 'notices' && /insert/.test(x[1])).length, after: { disabled: ntb.disabled, cleared: nt.value === '' } };
  // 기록 창: A(늦게 옴)를 열고 바로 B를 엶 → B만
  state.historyRecords = [{ id: 'rec-A', fieldName: 'A분야', score: 70, durationLabel: '', dateLabel: 'A날' }, { id: 'rec-B', fieldName: 'B분야', score: 80, durationLabel: '', dateLabel: 'B날' }];
  const undo = slowAns('rec-A'); state.recordViewOther = true; openRecordDetail('rec-A'); await sleep(300); state.recordViewOther = true; openRecordDetail('rec-B'); await sleep(2600); undo();
  const body = document.getElementById('record-modal-body');
  out.recRace = { title: document.getElementById('record-modal-title').textContent, hasB: /B기록 답 1/.test(body.innerText), hasA: /A기록/.test(body.innerText), staffBoxes: body.querySelectorAll('.rc-staff').length, rid: body.dataset.rid, pdfName: RecordPdf.ctx && RecordPdf.ctx.recordId };
  // 기록 A(늦게 옴)를 열고 '목록으로' → 목록이 덮이지 않음
  const undo2 = slowAns('rec-A'); state.recordViewOther = true; openRecordDetail('rec-A', true); for (let i = 0; i < 40 && !(body.dataset.rid === 'rec-A' && /불러오는 중/.test(body.innerText)); i++) await sleep(100); const wasLoading = /불러오는 중/.test(body.innerText); state.currentUser.isAdmin = true; try{ openAllHistory(); }finally{ state.currentUser.isAdmin = false; } const listHtml = body.innerHTML; await sleep(3000); undo2();   // 목록을 이 창에 그리는 길(관리자)로
  out.recBackList = { wasLoading, kept: body.innerHTML === listHtml, hasA: /A기록/.test(body.innerText), isList: /record-list-row/.test(body.innerHTML) };
  closeRecordModal();
}
if (ARGS[0] === 'fixes-1208-stu') {   // 학생: 지난 기록 열기 — 예전처럼 결과 화면 · "여는 중" · 마지막에 누른 것만 · 다른 화면으로 가면 열지 않음
  const recOf = id => ({ id, user_id: uid, field_id: null, field_name: '전공', score: 72, question_count: 2, duration_label: '3분', created_at: ago(1), mode: 'dialog', purpose: 'major', company_name: null, nonverbal: null });
  T.interview_records = ops => { const e = (ops.find(o => o[0] === 'eq') || []); return e[1] === 'id' ? [recOf(e[2])] : [recOf('rec-A'), recOf('rec-B')]; };
  T.interview_answers = ops => { const e = (ops.find(o => o[0] === 'eq') || []); return e[2] === 'rec-A' ? ansRows('rec-A', 'A기록') : e[2] === 'rec-B' ? ansRows('rec-B', 'B기록') : []; };
  T.record_comments = []; T.answer_retries = [];
  showScreen('screen-dashboard'); await sleep(300);
  await openRecordDetail('rec-B'); await sleep(800);
  out.normal = { screen: (document.querySelector('.screen.active') || {}).id, saved: state.savedRecordId, q: (state.interviewQuestions || []).map(q => q.q).join('|') };
  showScreen('screen-dashboard'); await sleep(300);
  const toasts0 = document.querySelectorAll('#toast-container .toast').length;
  const undo = slowAns('rec-A'); const pA = openRecordDetail('rec-A'); await sleep(700);
  out.toast = [...document.querySelectorAll('#toast-container .toast-msg')].map(x => x.textContent).filter(t => /여는 중/.test(t));
  const pB = openRecordDetail('rec-B'); await Promise.all([pA, pB]); await sleep(300); undo();
  out.race = { screen: (document.querySelector('.screen.active') || {}).id, saved: state.savedRecordId, recordModal: document.getElementById('modal-record').classList.contains('active') };
  showScreen('screen-dashboard'); await sleep(300);
  const undo2 = slowAns('rec-A'); const pC = openRecordDetail('rec-A'); await sleep(300); const other = [...document.querySelectorAll('.screen')].find(s => s.id !== 'screen-dashboard' && s.id !== 'screen-result' && s.id !== 'screen-login' && /mypage|history|prep|practice/.test(s.id)); if (other) showScreen(other.id);
  await pC; await sleep(300); undo2();
  out.away = { went: other && other.id, screen: (document.querySelector('.screen.active') || {}).id, recordModal: document.getElementById('modal-record').classList.contains('active') };
  showScreen('screen-dashboard');
}
out.sent = sent.map(x => x.join(':')).filter((x, i, a) => a.indexOf(x) === i);
return out;
