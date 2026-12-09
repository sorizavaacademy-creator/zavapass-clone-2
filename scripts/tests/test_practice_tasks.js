// 실행: node scripts/tests/test_practice_tasks.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-07 DEV-04 교직원 연습 과제 (js/04 TaskCalc·SchoolTasks, js/16 HomeTasks)
//  [1] 세기: 기간 경계(시작일 0시·마감일 끝·다음 날 0시), 종류별(복습 빼기·전공·기관 맞춤·기관 지정), 대상 학과, 학생마다 need에서 멈춤
//  [2] 새 과제 확인: 이름·횟수·날짜·학과
//  [3] 서버 실패: 표 없음(047 전)·인터넷 끊김·권한 없음(42501)·고칠 수 없음(PGRST116)·두 번 누름·1,000행 넘음·일부만 받음·기록 못 읽음 → 다시 불러오기
//  [4] 화면: 빈 목록·세는 중·상세·이름에 HTML이 섞여도 글자로만
//  [5] 학생 홈 카드: 학생만·표 없음/서버 안 됨이면 카드 없음·내 학과만·횟수·늦게 온 결과 버림
//  [6] 이어 붙인 자리: 학교 관리 메뉴·홈에서 부르는 줄(try로 감쌈)
//  [7] 같은 창에서 계정이 바뀜: 앞 사람의 과제 상세·양식·기록을 지움 · 읽는 사이 바뀌면 앞 결과 버림
//  [8] 이용 보고서 '연습 과제' 절·엑셀: 표 없음이면 절 없음·읽는 중·못 읽음·기간 겹침 경계·합계 숫자·HTML 글자로·계정 바뀜 (2026-12-07 2단계)
//  [9] 과제 틀·이 과제 다시 내기: 채우는 칸·직접 적은 것은 그대로·달 바뀜·학과 담당은 맡은 학과만 (2026-12-07 2단계)
//  [10] 점수 기준(049): 경계·잘못된 값·종류와 같이·저장(칸 없는 DB엔 안 보냄·칸 없음 오류 안내)·홈 카드 기관 미리 고르기·StartFlow.preCo(목록 늦음·실패·창 다시 엶·학생이 바꿈) (2026-12-08 2단계)
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2] || 'index.html'), L = APP.split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();

const SRC = [fnSrc('function escapeHtml(s)'), fnSrc('function friendlyErr(e){'), L.find(l => l.startsWith('function errText(')) /* 2026-12-09 오류는 우리말로(errText) */, fnSrc('async function sbAll(make, max)'), obj('TaskCalc'), obj('SchoolTasks'), obj('HomeTasks'),
  'this.TaskCalc = TaskCalc; this.SchoolTasks = SchoolTasks; this.HomeTasks = HomeTasks;'].join('\n');

const D = 86400000;
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayOff = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const TODAY = ymd(new Date());
const at = (n, h = 12) => { const d = dayOff(n); d.setHours(h); return d.toISOString(); };

/** 가짜 supabase: from(표).…(사슬)… 를 await하면 handler({ table, ops })의 값을 돌려줌. 모든 요청을 calls에 남김 */
function fakeSb(handler) {
  const calls = [];
  const mkq = table => { const q = { table, ops: [] }; calls.push(q);
    const p = new Proxy({}, { get(_, k) { if (k === 'then') { const r = Promise.resolve().then(() => handler(q)); return r.then.bind(r); } return (...a) => { q.ops.push([k, ...a]); return p; }; } });
    return p; };
  return { from: mkq, calls };
}
const op = (q, k) => (q.ops.find(o => o[0] === k) || []).slice(1);

function mk(o = {}) {
  const out = { renders: 0, toasts: [], csv: null, picks: [], clip: null };
  const School = { d: { at: 1, students: o.students || [] }, sel: null, view: 'tasks', hideTest: true,
    can: w => (o.role || 'staff') === 'staff' ? w !== 'admin' : w === 'view', inScope: () => o.role === 'dept' ? new Set(['경영학과']) : null,
    depts: () => [['경영대학', '경영학과'], ['사회과학대학', '경제학과'], ['사회과학대학', '심리학과']],
    ph: () => '<ph>', kpi: (l, v, s) => `<kpi>${l}=${v}|${s || ''}</kpi>`, render() { out.renders++; out.html = ctx.SchoolTasks.view(); } };
  const slot = { hidden: true, innerHTML: '', querySelectorAll: () => slot._btns || [] };
  let made = false;
  const home = { insertAdjacentHTML() { made = true; } };
  const ctx = vm.createContext({ friendlyErr: e => String((e && e.message) || e), Promise, console, Set, Date, Math, JSON, Object, Array, String, Number, isFinite, Proxy, setTimeout,
    state: { currentUser: o.user === null ? null : Object.assign({ id: 'me', role: o.role || 'staff', name: '담당', dept: '' }, o.user || {}), adminView: 'sch-tasks' },
    School, sb: fakeSb(o.sb || (() => ({ data: [], error: null }))),
    document: { getElementById: id => id === 'hz-tasks' ? (made ? slot : null) : id === 'd3-home' ? (o.noHome ? null : home) : null },
    window: { scrollTo() {} }, navigator: { clipboard: { writeText: async t => { if (o.clipFail) throw new Error('no'); out.clip = t; } } },
    showToast: (m, k) => out.toasts.push([m, k || '']), formatDateShort: s => String(s).slice(5, 10), downloadCsv: (n, rows) => { out.csv = { n, rows }; },
    CompanyData: { list: async () => o.companies || [{ id: 'kepco', name: '한국전력공사' }, { id: 'nhis', name: '국민건강보험공단' }] },
    StartFlow: { pickFromHome: k => out.picks.push(k) } });
  vm.runInContext(SRC, ctx);
  ctx.SchoolTasks.forUid = (ctx.state.currentUser && ctx.state.currentUser.id) || '';   // 지금 사용자가 이미 보던 화면처럼 (사용자 바뀜은 [7]에서)
  return Object.assign(ctx, { out, School, slot });
}
const task = (x = {}) => Object.assign({ id: 1, title: '공기업 대비', memo: null, kind: 'any', company_id: null, company_name: null, need: 3, starts_on: ymd(dayOff(-3)), due_on: ymd(dayOff(4)), depts: null, active: true, created_by: 'me' }, x);
const stu = (id, name, dept) => ({ id, name, dept, role: 'student' });
const tick = () => new Promise(r => setTimeout(r, 0));

(async () => {
  console.log('[1] 세기');
  { const { TaskCalc: T } = mk();
    const d = T.day('2026-03-10');
    ok(d.getFullYear() === 2026 && d.getMonth() === 2 && d.getDate() === 10 && d.getHours() === 0, "day('2026-03-10') = 기기 시간 그날 0시 (UTC로 읽지 않음)");
    ok(T.day('2026-3-10') === null && T.day('') === null && T.day(null) === null && T.span({ starts_on: 'x', due_on: '2026-03-12' }) === null, '날짜 모양이 틀리면 null (멈추지 않음)');
    ok(T.ymd(new Date(2026, 0, 5, 23, 59)) === '2026-01-05', '오늘 날짜는 기기 날짜로 (밤 11시 59분도 그날)');
    const t = { starts_on: '2026-03-10', due_on: '2026-03-12', kind: 'any', need: 9 };
    const r = (y, m, dd, h, mi, s) => ({ created_at: new Date(y, m, dd, h, mi, s).toISOString(), purpose: 'major' });
    const H = T.hits(t, [r(2026, 2, 9, 23, 59, 59), r(2026, 2, 10, 0, 0, 0), r(2026, 2, 12, 23, 59, 59), r(2026, 2, 13, 0, 0, 0)]);
    ok(H.length === 2 && new Date(H[0].created_at).getDate() === 10 && new Date(H[1].created_at).getDate() === 12, '시작일 0시는 셈 · 마감일 23:59:59도 셈 · 그 전날 끝·다음 날 0시는 안 셈');
    const R = [{ created_at: at(-1), purpose: 'review' }, { created_at: at(-1), purpose: null }, { created_at: at(-1), purpose: 'major' }, { created_at: at(-1), purpose: 'job', company_id: 'kepco' }, { created_at: at(-1), purpose: null, company_id: 'nhis' }];
    const k = x => T.hits(Object.assign(task(), x), R).length;
    ok(k({ kind: 'any' }) === 4, '아무 면접: 복습만 빼고 모두 (purpose 없는 예전 기록도 셈) — 4');
    ok(k({ kind: 'major' }) === 1, '전공·경험: purpose major만 — 1');
    ok(k({ kind: 'job' }) === 2, '기관·직무: purpose job 또는 기관을 고른 기록 — 2');
    ok(k({ kind: 'job', company_id: 'kepco' }) === 1, '기관을 정한 과제: 그 기관 기록만 — 1');
    ok(T.hits(task(), [{ created_at: at(-1), purpose: 'major' }, { created_at: at(-5), purpose: 'major' }, { created_at: at(6), purpose: 'major' }]).length === 1, '기간 밖(시작 전·마감 뒤)은 안 셈');
    ok(T.forMe({ depts: null }, '') && T.forMe({ depts: ['경영학과'] }, '경영학과') && !T.forMe({ depts: ['경영학과'] }, '경제학과') && !T.forMe({ depts: ['경영학과'] }, ''), "대상: 모든 학생 / 그 학과만 / 학과 미입력 학생은 '모든 학생' 과제만");
    ok(T.stateOf(task()) === 'on' && T.stateOf(task({ starts_on: ymd(dayOff(1)) })) === 'soon' && T.stateOf(task({ due_on: ymd(dayOff(-1)) })) === 'end' && T.stateOf(task({ active: false })) === 'end', '상태: 진행 중·시작 전·마감 지남·닫음');
    ok(T.stateOf(task({ due_on: TODAY })) === 'on' && T.left(task({ due_on: TODAY })) === 0, '마감일 당일은 아직 진행 중 (0일 남음)');
    ok(T.dateK('2026-12-18') === '12월 18일(금)' && T.what(task({ kind: 'job', company_name: '한국전력공사' })) === '한국전력공사 맞춤 면접', '날짜·종류 글');
    const { SchoolTasks: S } = mk({ students: [stu('a', '가', '경영학과'), stu('b', '나', '경영학과'), stu('c', '다', '경제학과'), stu('d', '라', '')] });
    const by = { a: [1, 2, 3, 4].map(i => ({ created_at: at(-i + 1), purpose: 'major', score: 60 + i })), b: [{ created_at: at(-1), purpose: 'major', score: 70 }], c: [{ created_at: at(-1), purpose: 'review', score: 90 }] };
    const P = S.prog(task({ need: 3 }), null, by);
    ok(P.n === 4 && P.done.length === 1 && P.doing.length === 1 && P.zero.length === 2 && P.pct === 25, `모든 학생 과제: 대상 4 · 다 함 1 · 하는 중 1 · 0회 2(복습만 한 학생 포함) (${P.n}/${P.done.length}/${P.doing.length}/${P.zero.length})`);
    ok(P.rows.find(x => x.p.id === 'a').n === 3 && P.rows.find(x => x.p.id === 'a').all === 4, '4번 했어도 need(3)에서 멈춤 (전체 횟수는 따로 둠)');
    const g = P.depts.find(x => x.d === '경영학과');
    ok(g.n === 2 && g.done === 1 && g.avg === 64 && P.depts.some(x => x.d === '(학과 미입력)'), `학과별: 경영학과 대상 2 · 다 함 1 · 평균 (61+62+63+64+70)/5=64 (need를 넘은 연습 점수도 평균에 넣음) (${g.avg}) · 학과 없는 학생은 (학과 미입력)`);
    const P2 = S.prog(task({ depts: ['경영학과'] }), null, by);
    ok(P2.n === 2 && P2.rows.every(x => x.p.dept === '경영학과'), '학과를 정한 과제: 그 학과 학생만 대상');
    ok(S.prog(task(), [], {}).n === 0 && S.prog(task(), null, {}).pct === 0, '학생·기록 없음 → 0 (나누기 0 없음)');
  }

  console.log('[2] 새 과제 확인');
  { const { SchoolTasks: S } = mk(), f = x => Object.assign({ title: '과제', need: 3, s: '2026-12-08', e: '2026-12-18', depts: null }, x);
    ok(S.check(f({}), true) === '', '맞게 적으면 통과');
    ok(/이름/.test(S.check(f({ title: '   ' }), true)), '이름이 비면 알림');
    ok(/1~10/.test(S.check(f({ need: 0 }), true)) && /1~10/.test(S.check(f({ need: 11 }), true)) && /1~10/.test(S.check(f({ need: '2.5' }), true)) && /1~10/.test(S.check(f({ need: '' }), true)), '횟수 0·11·2.5·빈칸 → 알림');
    ok(/마감일이 시작일보다/.test(S.check(f({ s: '2026-12-18', e: '2026-12-08' }), true)) && /골라/.test(S.check(f({ s: '' }), true)) && /1년/.test(S.check(f({ s: '2026-01-01', e: '2027-02-01' }), true)), '마감일이 앞·날짜 빈칸·1년 넘음 → 알림');
    ok(/학과/.test(S.check(f({ depts: [] }), true)) && /학과/.test(S.check(f({ depts: null }), false)) && S.check(f({ depts: ['경영학과'] }), false) === '', "학과를 하나도 안 고름 → 알림 · 학과 담당은 '모든 학생'으로 못 냄");
  }

  console.log('[3] 서버 실패');
  { const c = mk({ sb: q => q.table === 'practice_tasks' ? { data: null, error: { code: '42P01', message: 'relation "public.practice_tasks" does not exist' } } : { data: [], error: null } });
    c.out.html = c.SchoolTasks.view(); await tick(); await tick();
    ok(c.SchoolTasks.missing && /아직 준비되지 않았어요/.test(c.out.html) && !c.sb.calls.some(q => q.table === 'interview_records'), '표 없음(047 전, 42P01): "아직 준비되지 않았어요" · 학생 기록은 읽지 않음');
    const c2 = mk({ sb: () => ({ data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.practice_tasks' in the schema cache" } }) });
    c2.SchoolTasks.view(); await tick(); await tick(); ok(c2.SchoolTasks.missing, '표 없음(PGRST205)도 같음');
    const c3 = mk({ sb: () => ({ data: null, error: { code: '', message: 'TypeError: Failed to fetch (practice_tasks)' } }) });
    c3.SchoolTasks.view(); await tick(); await tick();
    ok(!c3.SchoolTasks.missing && /불러오지 못했어요/.test(c3.out.html) && /data-sptretry/.test(c3.out.html), "인터넷 끊김: 오류 글에 표 이름이 있어도 '표 없음'으로 보지 않음 · 알림과 '다시 불러오기'");
    const n0 = c3.sb.calls.length; c3.SchoolTasks.view(); c3.SchoolTasks.view(); await tick();
    ok(c3.sb.calls.length === n0, '오류 뒤에는 저절로 계속 다시 읽지 않음');
    c3.SchoolTasks.reset(); c3.SchoolTasks.view(); await tick();
    ok(c3.sb.calls.length === n0 + 1, "'다시 불러오기'(reset)를 누르면 한 번 다시 읽음");
  }
  { // 1,000행 넘는 학생 기록: sbAll로 끝까지
    const N = 2350, recs = Array.from({ length: N }, (_, i) => ({ id: 'r' + i, user_id: 'a', created_at: at(-1), purpose: 'major', score: 70 }));
    const c = mk({ students: [stu('a', '가', '경영학과')], sb: q => { if (q.table === 'practice_tasks') return { data: [task({ need: 10 })], error: null };
      const [f, t] = op(q, 'range'); return { data: recs.slice(f, t + 1), error: null }; } });
    c.SchoolTasks.view(); await tick(); await tick(); await tick(); await tick(); await tick();
    const rq = c.sb.calls.filter(q => q.table === 'interview_records');
    ok(rq.length === 3 && c.SchoolTasks.recs.a.length === N, `학생 기록 ${N}행을 1,000행씩 3번 나눠 끝까지 받음 (${rq.length}번 · ${c.SchoolTasks.recs.a && c.SchoolTasks.recs.a.length}행)`);
    const g = op(rq[0], 'gte')[1], lt = op(rq[0], 'lt')[1];
    ok(op(rq[0], 'gte')[0] === 'created_at' && new Date(g).getTime() === dayOff(-3).getTime() && new Date(lt).getTime() === dayOff(5).getTime(), '과제 기간만 읽음 [시작일 0시, 마감일 다음 날 0시)');
    ok(/1명 · 100%/.test(c.out.html), '다 읽은 뒤 목록에 진행이 보임');
  }
  { // 학생 기록 일부만 받음 · 못 받음
    let k = 0; const c = mk({ students: [stu('a', '가', '경영학과')], sb: q => { if (q.table === 'practice_tasks') return { data: [task()], error: null };
      k++; return k === 1 ? { data: Array.from({ length: 1000 }, () => ({ user_id: 'a', created_at: at(-1), purpose: 'major' })), error: null } : { data: null, error: { message: 'timeout' } }; } });
    c.SchoolTasks.view(); await tick(); await tick(); await tick(); await tick();
    ok(c.SchoolTasks.recPartial && /일부만 받아/.test(c.out.html), '중간에 끊기면 받은 만큼 세고 "일부만 받아 숫자가 적을 수 있어요"');
    const c2 = mk({ students: [stu('a', '가', '경영학과')], sb: q => q.table === 'practice_tasks' ? { data: [task()], error: null } : { data: null, error: { code: '42501', message: 'permission denied' } } });
    c2.SchoolTasks.view(); await tick(); await tick(); await tick();
    ok(c2.SchoolTasks.recErr && /진행을 세지 못했어요/.test(c2.out.html) && /data-sptrecretry/.test(c2.out.html) && !/NaN|undefined/.test(c2.out.html), "학생 기록을 못 읽으면 과제 목록은 보이고 진행 자리는 '–' · 알림과 다시 불러오기");
    const n0 = c2.sb.calls.length; c2.out.html = c2.SchoolTasks.view(); await tick();
    ok(c2.sb.calls.length === n0, '기록 오류 뒤 저절로 계속 다시 읽지 않음');
  }
  { // 저장: 권한 없음 · 두 번 누름 · 인터넷 끊김 · 고칠 수 없음 · 성공
    let calls = 0, mode = '42501'; const c = mk({ role: 'dept', sb: q => { if (q.table !== 'practice_tasks') return { data: [], error: null };
      if (!q.ops.some(o => o[0] === 'insert' || o[0] === 'update')) return { data: [], error: null };
      calls++; return mode === 'ok' ? { data: Object.assign(task({ id: 77 }), q.ops.find(o => o[0] === 'insert' || o[0] === 'update')[1]), error: null }
        : mode === 'net' ? { data: null, error: { message: 'Failed to fetch' } } : mode === '116' ? { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } }
        : { data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "practice_tasks"' } }; } });
    const S = c.SchoolTasks; S.list = []; S.dAt = 1; S.recs = {}; S.recKey = 'none'; S.newForm(null);
    ok(Array.isArray(S.form.depts) && S.form.depts.length === 0, "학과 담당의 새 과제는 '모든 학생'이 아니라 학과를 고르게 시작");
    Object.assign(S.form, { title: '<b>과제</b>', depts: ['경제학과'] });
    const p1 = S.save(), p2 = S.save(); await p1; await p2;
    ok(calls === 1, '저장 중에 두 번 눌러도 한 번만 보냄');
    ok(/맡은 학과에만/.test(S.form.msg) && S.form.title === '<b>과제</b>' && S.list.length === 0, '권한 없음(42501): "맡은 학과에만 낼 수 있어요" · 적은 내용 그대로 · 목록에 안 넣음');
    ok(/&lt;b&gt;과제/.test(c.out.html) && !/<b>과제<\/b>/.test(c.out.html), '창에 다시 보일 때 과제 이름의 HTML은 글자로만');
    mode = 'net'; await S.save(); ok(/저장하지 못했어요/.test(S.form.msg) && /적은 내용은 그대로/.test(S.form.msg), '인터넷 끊김: 저장 못 했다고 알리고 적은 내용 그대로');
    mode = '116'; S.form.id = 5; await S.save(); ok(/고칠 수 없어요/.test(S.form.msg), '고칠 권한이 없는 과제(0행, PGRST116) → 고칠 수 없다고 알림'); S.form.id = null;
    mode = 'ok'; S.form.kind = 'job'; S.form.co = '없는 기관'; S.coList = [{ id: 'kepco', name: '한국전력공사' }]; const before = calls; await S.save();
    ok(calls === before && /목록에 있는 이름/.test(S.form.msg), '목록에 없는 기관 이름이면 보내지 않고 알림');
    S.form.co = '한국전력공사'; await S.save();
    const ins = c.sb.calls.filter(q => q.ops.some(o => o[0] === 'insert')).pop(), row = ins.ops.find(o => o[0] === 'insert')[1];
    ok(row.company_id === 'kepco' && row.company_name === '한국전력공사' && row.kind === 'job' && row.depts.join() === '경제학과' && !('created_by' in row) && !('id' in row), '보낸 줄: 기관 id·이름·학과 · 낸 사람은 DB가 채움(created_by 안 보냄)');
    ok(S.form === null && String(S.sel) === '77' && S.list.length === 1 && c.out.toasts.some(t => /과제를 냈어요/.test(t[0])), '성공: 창 닫고 그 과제 상세로 · 목록에 들어감 · 알림');
  }
  { // 과제 닫기 실패·성공
    let fail = true; const c = mk({ sb: q => q.ops.some(o => o[0] === 'update') ? (fail ? { data: null, error: { message: 'Failed to fetch' } } : { data: task({ active: false }), error: null }) : { data: [], error: null } });
    const t = task(); c.SchoolTasks.list = [t]; c.SchoolTasks.dAt = 1; c.SchoolTasks.recs = {}; c.SchoolTasks.recKey = 'x';
    await c.SchoolTasks.setActive(t); ok(t.active === true && c.out.toasts.some(x => /바꾸지 못했어요/.test(x[0])), '닫기 실패: 그대로 두고 알림 (화면만 바뀌지 않음)');
    fail = false; await c.SchoolTasks.setActive(t); ok(t.active === false && c.out.toasts.some(x => /닫았어요/.test(x[0])), '닫기 성공: 닫힘');
  }

  console.log('[4] 화면');
  { const c = mk({ students: [stu('a', '<img src=x onerror=alert(1)>', '경영학과'), stu('b', '나', '경영학과')] }), S = c.SchoolTasks;
    S.dAt = 1; S.list = []; S.recs = {}; S.recKey = 'none';
    ok(/아직 낸 과제가 없어요/.test(S.view()), "과제가 없으면 '새 과제 만들기' 안내");
    const t = task({ id: 9, title: '<script>x</script>', memo: '"메모" <i>', depts: ['경영학과'] }); S.list = [t]; S.recKey = '';
    S.recBusy = true; ok(/세는 중/.test(S.view()), '학생 기록을 읽는 동안 "세는 중…"'); S.recBusy = false;
    S.recs = { a: [{ created_at: at(-1), purpose: 'major', score: 80 }] }; S.recKey = (() => { const sp = c.TaskCalc.span(t); return sp.s + '~' + sp.e; })();
    const h = S.view();
    ok(!/<script>x<\/script>/.test(h) && /&lt;script&gt;/.test(h), '목록: 과제 이름의 HTML은 글자로만');
    ok(/0명 · 0%/.test(h) && /하는 중 1명 · 아직 0회 1명/.test(h), '목록: 다 한 학생 0명 · 하는 중 1 · 0회 1');
    S.sel = 9; S.stab = 'doing'; const dh = S.view();
    ok(/대상 학생=2명/.test(dh) && /하는 중=1명/.test(dh) && !/<img src=x/.test(dh) && /&lt;img src=x/.test(dh) && /&lt;i&gt;/.test(dh), '상세: 숫자 카드 · 학생 이름·메모의 HTML은 글자로만');
    ok(/data-sptedit/.test(dh) && /data-sptact/.test(dh), '교직원은 고치기·닫기 버튼이 보임');
    S.stab = 'zero'; await S.copyNames(t); ok(c.out.clip === '나', "'이름 복사': 지금 고른 목록(0회)의 이름만");
    S.csv(t); ok(c.out.csv && c.out.csv.rows.some(r => r[0] === '<img src=x onerror=alert(1)>' && r[2] === 1 && r[3] === '하는 중'), '엑셀: 학생별 줄 (한 횟수·상태)');
    const c2 = mk({ role: 'dept' }); c2.SchoolTasks.dAt = 1; c2.SchoolTasks.list = [task({ id: 3, created_by: 'other', depts: ['경영학과'] })]; c2.SchoolTasks.recs = {}; c2.SchoolTasks.recKey = 'x'; c2.SchoolTasks.sel = 3;
    const d2 = c2.SchoolTasks.view(); ok(!/data-sptedit/.test(d2) && !/data-sptact/.test(d2) && /data-sptcsv/.test(d2), '학과 담당: 남이 낸 과제는 고치기·닫기 버튼 없음 (보기·엑셀은 됨)');
    const c3 = mk({ students: [] }); c3.SchoolTasks.dAt = 1; c3.SchoolTasks.list = [task({ id: 4 })]; c3.SchoolTasks.recs = {}; { const sp = c3.TaskCalc.span(task()); c3.SchoolTasks.recKey = sp.s + '~' + sp.e; } c3.SchoolTasks.sel = 4;
    ok(/대상 학생이 없어요/.test(c3.SchoolTasks.view()), '대상 학생이 없으면 그렇다고 (나누기 0 없음)');
    c3.SchoolTasks.sel = 999; ok(/연습 과제/.test(c3.SchoolTasks.view()) && c3.SchoolTasks.sel === null, '없어진 과제를 보던 중이면 목록으로');
    const c4 = mk(); c4.SchoolTasks.dAt = 1; c4.SchoolTasks.list = []; c4.SchoolTasks.recs = {}; c4.SchoolTasks.recKey = 'none'; c4.SchoolTasks.newForm(null);
    const fh = c4.SchoolTasks.view(); ok(/새 연습 과제/.test(fh) && /data-sptall checked/.test(fh) && /과제 내기/.test(fh), "교직원 새 과제: '모든 학생'이 먼저 골라져 있음");
    c4.School.d.at = 2; c4.SchoolTasks.view(); ok(c4.SchoolTasks.list === null, '학교 관리 자료를 새로 읽으면 과제도 다시 읽음');
  }

  console.log('[5] 학생 홈 카드');
  { const tasks = [task({ id: 1, title: '<b>A</b>', need: 3 }), task({ id: 2, title: '경제만', depts: ['경제학과'] }), task({ id: 3, title: '기관', kind: 'job', company_id: 'kepco', company_name: '한국전력공사', need: 1 })];
    const recs = [{ user_id: 'me', created_at: at(-1), purpose: 'major', score: 72 }, { user_id: 'me', created_at: at(-2), purpose: 'review', score: 50 }, { user_id: 'someone', created_at: at(-1), purpose: 'major', score: 99 }];
    const c = mk({ role: 'student', user: { dept: '경영학과' }, sb: q => q.table === 'practice_tasks' ? { data: tasks, error: null } : { data: recs, error: null } });
    await c.HomeTasks.load();
    const h = c.slot.innerHTML, pq = c.sb.calls.find(q => q.table === 'practice_tasks');
    ok(!c.slot.hidden && (h.match(/hzt-card/g) || []).length === 2 && !/경제만/.test(h), '내 학과(경영학과) 과제와 모든 학생 과제만 카드로 — 다른 학과 과제는 빼고 2장');
    ok(/1 \/ 3회/.test(h) && /aria-label="3번 중 1번 함"/.test(h) && /마지막 연습 .* · 72점/.test(h) && !/99점/.test(h), '복습·남의 기록은 빼고 1/3회 · 마지막 연습 점수 (DB가 남의 기록을 돌려줘도 기기에서 한 번 더 거름)');
    ok(!/<b>A<\/b>/.test(h) && /&lt;b&gt;A/.test(h), '과제 이름의 HTML은 글자로만');
    ok(/한국전력공사/.test(h) && /data-hzt="job"/.test(h) && /data-hzt="major"/.test(h), "기관 과제는 '기관·직무 맞춤'으로 열고 기관 이름을 알려 줌");
    ok(op(pq, 'eq').join() === 'active,true' && op(pq, 'lte')[1] === TODAY && op(pq, 'gte')[1] === TODAY, '켜진 과제 중 오늘이 기간 안인 것만 읽음 (기기 날짜)');
    const rq = c.sb.calls.find(q => q.table === 'interview_records'); ok(op(rq, 'eq').join() === 'user_id,me', '진행은 내 기록만 읽음');
    for (const [name, o] of [['표 없음(047 전)', { sb: () => ({ data: null, error: { code: '42P01', message: 'relation does not exist' } }) }], ['인터넷 끊김', { sb: () => { throw new Error('Failed to fetch'); } }], ['과제 없음', { sb: () => ({ data: [], error: null }) }]]) {
      const x = mk(Object.assign({ role: 'student', user: { dept: '경영학과' } }, o)); await x.HomeTasks.load();
      ok(x.slot.hidden && x.slot.innerHTML === '' && !x.sb.calls.some(q => q.table === 'interview_records'), `${name}: 카드 없이 예전 홈 그대로 (기록도 안 읽음)`);
    }
    const x = mk({ role: 'student', user: { dept: '경영학과' }, sb: q => q.table === 'practice_tasks' ? { data: tasks, error: null } : { data: null, error: { message: 'timeout' } } }); await x.HomeTasks.load();
    ok(!x.slot.hidden && /0 \/ 3회/.test(x.slot.innerHTML) && /불러오지 못해/.test(x.slot.innerHTML), '내 기록을 못 읽으면 카드는 보이고 "0회로 보일 수 있어요"');
    for (const role of ['staff', 'dept', 'admin']) { const y = mk({ role, user: { isAdmin: role === 'admin' } }); await y.HomeTasks.load(); ok(y.sb.calls.length === 0 && y.slot.hidden, `${role}: 학생 카드 읽지 않음`); }
    const z = mk({ user: null }); await z.HomeTasks.load(); ok(z.sb.calls.length === 0, '로그인 안 함: 읽지 않음');
    let slow; const w = mk({ role: 'student', user: { dept: '경영학과' }, sb: q => q.table === 'practice_tasks' ? new Promise(r => { slow = () => r({ data: tasks, error: null }); }) : { data: [], error: null } });
    const p = w.HomeTasks.load(); w.state.currentUser = { id: 'staff1', role: 'staff' }; await w.HomeTasks.load(); slow(); await p;
    ok(w.slot.hidden && !w.sb.calls.some(q => q.table === 'interview_records'), '늦게 온 앞 결과(다른 계정으로 바뀐 뒤)는 버림');
    const e = mk({ role: 'student', user: { dept: '경영학과' }, sb: q => q.table === 'practice_tasks' ? { data: [task({ id: 7, title: '닫힘', active: false }), task({ id: 8, title: '아직', starts_on: ymd(dayOff(2)) }), task({ id: 9, title: '지남', due_on: ymd(dayOff(-1)) })], error: null } : { data: [], error: null } });
    await e.HomeTasks.load(); ok(e.slot.hidden && !e.sb.calls.some(q => q.table === 'interview_records'), 'DB가 닫힘·시작 전·마감 지난 과제를 돌려줘도 기기에서 한 번 더 걸러 카드 없음');
    const v = mk({ role: 'student', user: { dept: '경영학과' }, noHome: true, sb: q => q.table === 'practice_tasks' ? { data: tasks, error: null } : { data: [], error: null } });
    let threw = false; try { await v.HomeTasks.load(); } catch (_) { threw = true; } ok(!threw, '홈 자리가 없어도 멈추지 않음');
    const u = mk({ role: 'student', user: { dept: '경영학과' }, sb: q => q.table === 'practice_tasks' ? { data: [task({ need: 1 })], error: null } : { data: [{ user_id: 'me', created_at: at(-1), purpose: null }], error: null } }); await u.HomeTasks.load();
    ok(/다 했어요/.test(u.slot.innerHTML) && !/data-hzt/.test(u.slot.innerHTML), '다 한 과제: "다 했어요" · 시작 버튼 없음');
  }

  console.log('[6] 이어 붙인 자리');
  { const has = s => APP.includes(s);
    ok(has("G.today.views.splice(2, 0, ['sch-tasks','연습 과제']);") && has("['tasks','연습 과제'],['report','보고서']") && has("tasks:'vTasks'") && has('vTasks(){ return SchoolTasks.view(); }'), '학교 관리: 관리자 메뉴·위 글자 메뉴·그리기 자리에 연습 과제');
    ok(has("if(this.view === 'tasks'){ try{ SchoolTasks.bind(main); }catch(e){"), '학교 관리: 누르기 연결은 try로 감쌈');
    ok(/  try\{ HomeSimple\.renderMode\(\); \}catch\(e\)\{ console\.warn\('\[홈 처음\/다시 방문\]', e\); \}\n(  try\{ RecordComments\.homeLoad\(\); \}catch\(e\)\{[^\n]*\n)?  try\{ HomeTasks\.load\(\); \}catch\(e\)\{/.test(APP), '홈: 기존 줄 바로 뒤에 한 줄, try로 감쌈 (실패해도 홈은 그대로) — 12-08 한마디 알림 줄이 사이에 들어올 수 있음');
    ok(has("'sch-tasks':'연습 과제"), '관리자 찾기 낱말');
    ok(!/StartFlow\s*=\s*\{[\s\S]{0,200}TaskCalc/.test(APP) && (APP.match(/StartFlow\.pickFromHome\(b\.dataset\.hzt, b\.dataset\.hztco \? \{/g) || []).length === 1, 'StartFlow는 과제를 모르고, 홈 카드는 pickFromHome(종류, 기관)만 부름 (2026-12-08 2단계: 기관 미리 고르기)');
  }

  console.log('[7] 같은 창에서 계정이 바뀜 (2026-12-07 실제 계정 크롬 확인에서 찾음)');
  { const c = mk({ students: [stu('a', '가', '경영학과')] }), S = c.SchoolTasks, t = task({ id: 9 });
    S.dAt = 1; S.list = [t]; S.recs = { a: [] }; S.recKey = 'x'; S.sel = 9; S.stab = 'done'; S.tab = 'end'; S.fdept = '경영학과'; S.form = { title: '쓰던 것' };
    S.view(); ok(String(S.sel) === '9' && S.form && S.list.length === 1, '같은 사람이면 보던 과제·쓰던 양식 그대로');
    c.state.currentUser = { id: 'other', role: 'dept', name: '다른 사람', dept: '' };
    const n0 = c.sb.calls.length; const h = S.view();
    ok(S.sel === null && S.form === null && S.recs === null && S.recKey === '' && S.tab === 'on' && S.fdept === '' && S.stab === 'zero', '다른 사람이 들어오면 앞 사람이 열어 둔 과제·양식·받아 둔 기록·탭을 지움');
    ok(!/쓰던 것/.test(h) && c.sb.calls.length === n0 + 1 && c.sb.calls[n0].table === 'practice_tasks', '과제 목록을 새 사람 권한으로 다시 읽음');
  }
  { // 읽는 사이 계정이 바뀜: 앞 사람 결과(과제 목록·학생 기록)는 버림
    let slowT, slowR; const old = [task({ id: 1, title: '앞 사람이 본 과제' })];
    const c = mk({ students: [stu('a', '가', '경영학과')], sb: q => q.table === 'practice_tasks' ? (slowT ? { data: [task({ id: 2, title: '새 사람 과제' })], error: null } : new Promise(r => { slowT = () => r({ data: old, error: null }); })) : { data: [], error: null } });
    const S = c.SchoolTasks; S.dAt = 1; S.view(); await tick();
    c.state.currentUser = { id: 'other', role: 'staff', name: '다른 사람', dept: '' }; S.view();   // 새 사람 화면이 먼저 열리고(앞 읽기가 안 끝나 새로 못 읽음) 그 뒤 앞 결과가 옴
    slowT(); await tick(); await tick(); await tick();
    ok(!(S.list || []).some(x => x.title === '앞 사람이 본 과제'), `과제 목록을 읽는 사이 계정이 바뀌면 앞 사람 결과는 버림 (${(S.list || []).map(x => x.title).join(',') || '없음'})`);
    const c2 = mk({ students: [stu('a', '가', '경영학과')], sb: q => q.table === 'interview_records' ? new Promise(r => { slowR = () => r({ data: [{ user_id: 'a', created_at: at(-1), purpose: 'major' }], error: null }); }) : { data: [task()], error: null } });
    const S2 = c2.SchoolTasks; S2.dAt = 1; S2.list = [task()]; S2.loadRecs(); await tick();
    c2.state.currentUser = { id: 'other', role: 'dept', name: '다른 사람', dept: '' }; S2.view(); await tick(); await tick();
    slowR(); await tick(); await tick();
    const rq = c2.sb.calls.filter(q => q.table === 'interview_records').length;
    ok(S2.recs === null && rq === 2, `학생 기록을 읽는 사이 계정이 바뀌면 앞 사람 권한으로 읽은 기록은 버리고 새 사람 권한으로 다시 읽음 (기록 읽기 ${rq}번)`);
  }

  console.log('[8] 이용 보고서의 연습 과제 절 (2026-12-07 DEV-04 2단계)');
  { const P = { s: dayOff(-10), e: dayOff(0) };   // 보고서 기간 [10일 전 0시, 오늘 0시)
    const c0 = mk(); c0.SchoolTasks.dAt = 1; c0.SchoolTasks.missing = true;
    ok(c0.SchoolTasks.rpSec(P) === '' && c0.SchoolTasks.csvRows(P).length === 0, '표가 없으면(047 전) 보고서·엑셀에 절을 넣지 않음 (예전 보고서 그대로)');
    let slow; const c1 = mk({ sb: q => q.table === 'practice_tasks' ? new Promise(r => { slow = () => r({ data: [], error: null }); }) : { data: [], error: null } }), S1 = c1.SchoolTasks;
    S1.dAt = 1; c1.state.adminView = 'sch-report'; c1.School.view = 'report';
    const h1 = S1.rpSec(P); ok(/불러오는 중/.test(h1) && c1.sb.calls.filter(q => q.table === 'practice_tasks').length === 1, '처음 열면 과제를 읽기 시작하고 "불러오는 중…"');
    S1.rpSec(P); ok(c1.sb.calls.filter(q => q.table === 'practice_tasks').length === 1, '읽는 중에 다시 그려도 두 번 읽지 않음');
    await tick(); const r0 = c1.out.renders; slow(); await tick(); await tick(); await tick();
    ok(c1.out.renders > r0, '다 읽으면 보고서를 다시 그림 (보고서 화면일 때)');
    ok(/이 기간에 진행한 연습 과제가 없어요/.test(S1.rpSec(P)) && c1.SchoolTasks.csvRows(P).some(r => /진행한 연습 과제가 없어요/.test(r[0] || '')), '과제가 없으면 "없어요" (엑셀도)');
    c1.state.adminView = 'sch-overview'; c1.School.view = 'overview'; const r1 = c1.out.renders; S1.repaint(); ok(c1.out.renders === r1, '다른 화면을 보고 있으면 다시 그리지 않음');
    const c2 = mk({ sb: () => ({ data: null, error: { message: '<b>시간 초과</b>' } }) }); c2.SchoolTasks.dAt = 1; await c2.SchoolTasks.load();   // 2026-12-09 영어 원문은 errText가 우리말로 바꾸므로 우리말 오류로 글자 처리를 봄
    const h2 = c2.SchoolTasks.rpSec(P); ok(/불러오지 못했어요/.test(h2) && !/<b>시간 초과/.test(h2) && /&lt;b&gt;시간 초과/.test(h2), '과제를 못 읽으면 알림 (오류 글은 글자로만)');
    ok(c2.SchoolTasks.csvRows(P).some(r => /불러오지 못했어요/.test(r[1] || '')), '엑셀에도 못 읽었다고 적음');

    const T = [task({ id: 1, title: '<i>안</i>', starts_on: ymd(dayOff(-5)), due_on: ymd(dayOff(-2)), need: 1 }),
      task({ id: 2, title: '경계', starts_on: ymd(dayOff(-15)), due_on: ymd(dayOff(-10)), need: 2, depts: ['경제학과'] }),
      task({ id: 3, title: '앞에 끝남', starts_on: ymd(dayOff(-20)), due_on: ymd(dayOff(-11)) }),
      task({ id: 4, title: '뒤에 시작', starts_on: ymd(dayOff(0)), due_on: ymd(dayOff(3)) })];
    const c = mk({ students: [stu('a', '가', '경영학과'), stu('b', '나', '경영학과'), stu('c', '다', '경제학과')] }), S = c.SchoolTasks;
    S.dAt = 1; S.list = T.slice();
    ok(S.rpTasks(P).map(t => t.id).join() === '2,1', `보고서 기간과 하루라도 겹치는 과제만 (마감일 끝 = 기간 첫날 0시면 뺌, 기간 끝 0시에 시작하면 뺌) — ${S.rpTasks(P).map(t => t.id).join()}`);
    S.recBusy = true; const hb = S.rpSec(P);
    ok(/진행을 세는 중/.test(hb) && /<td class="r">…<\/td>/.test(hb) && c.sb.calls.filter(q => q.table === 'interview_records').length === 0, '기록을 읽는 중이면 "세는 중" (두 번 읽지 않음)');
    ok(c.SchoolTasks.csvRows(P).some(r => /아직 다 세지 못했어요/.test(r[1] || '')), '세는 중에 엑셀을 받으면 "아직 다 세지 못했어요"');
    S.recBusy = false; S.recs = { a: [{ created_at: at(-3), purpose: 'major', score: 80 }], c: [{ created_at: at(-30), purpose: 'major' }] };
    { const L = S.list.map(t => c.TaskCalc.span(t)); S.recKey = Math.min(...L.map(x => x.s)) + '~' + Math.max(...L.map(x => x.e)); }
    const h = S.rpSec(P);
    ok(!/<i>안<\/i>/.test(h) && /&lt;i&gt;안/.test(h), '과제 이름의 HTML은 글자로만');
    ok(/낸 과제<\/span><b>2개/.test(h) && /과제를 받은 학생<\/span><b>3명/.test(h), `숫자 카드: 과제 2개 · 받은 학생 3명 (겹친 학생은 한 번만)`);
    ok(/평균 완료율<\/span><b>17%/.test(h), '평균 완료율 = 과제마다 다 한 비율의 평균 (33%·0% → 17%)');
    ok(/아직 0회<\/span><b>2명/.test(h), '아직 0회 = 시작한 과제를 받고 어느 과제도 안 한 학생 (나·다 → 2명)');
    ok(/1명<\/td><td class="r"><b>33%/.test(h) && /0명<\/td><td class="r"><b>0%/.test(h), '과제별 줄: 다 한 학생·완료율');
    ok(c.sb.calls.filter(q => q.table === 'interview_records').length === 0, '이미 받은 기록이면 다시 읽지 않음');
    const rows = S.csvRows(P), head = rows.findIndex(r => r[0] === '과제' && r[11] === '완료율(%)');
    ok(head > 0 && rows[head + 1][0] === '경계' && rows[head + 2][0] === '<i>안</i>' && rows[head + 2][7] === 3 && rows[head + 2][8] === 1 && rows[head + 2][11] === 33, '엑셀: 과제별 줄 (대상·다 함·완료율, 시작일 순)');
    ok(rows.some(r => r[0] === '평균 완료율(%)' && r[1] === 17) && rows.some(r => r[0] === '아직 0회 학생' && r[1] === 2), '엑셀: 합계 줄');
    const ce = mk({ students: [stu('a', '가', '경영학과')] }); ce.SchoolTasks.dAt = 1; ce.SchoolTasks.list = [T[0]]; ce.SchoolTasks.recErr = 'net';
    const he = ce.SchoolTasks.rpSec(P); ok(/진행을 세지 못했어요/.test(he) && /<td class="r">–<\/td>/.test(he) && ce.sb.calls.length === 0, '기록을 못 읽었으면 알림·"–" (보고서를 그릴 때마다 다시 읽지 않음)');
    ok(ce.SchoolTasks.csvRows(P).some(r => /불러오지 못했어요 \(net\)/.test(r[1] || '')), '엑셀에도 못 읽었다고 적음');
    const cp = mk({ students: [stu('a', '가', '경영학과')] }); cp.SchoolTasks.dAt = 1; cp.SchoolTasks.list = [T[0]]; cp.SchoolTasks.err = '일부 과제만 불러왔어요'; cp.SchoolTasks.recs = {}; cp.SchoolTasks.recKey = 'x';
    ok(/일부 과제만 불러왔어요\. 숫자가 실제보다 적을 수 있어요/.test(cp.SchoolTasks.rpSec(P)), '과제를 일부만 받았으면 알림');
    const cu = mk({ students: [stu('a', '가', '경영학과')] }); cu.SchoolTasks.dAt = 1; cu.SchoolTasks.list = [T[0]]; cu.SchoolTasks.recs = {}; cu.SchoolTasks.recKey = 'x';
    cu.state.currentUser = { id: 'other', role: 'staff', name: '다른 사람', dept: '' }; const hu = cu.SchoolTasks.rpSec(P);
    ok(/불러오는 중/.test(hu) && cu.SchoolTasks.recs === null, '계정이 바뀐 뒤 보고서를 열면 앞 사람 과제·기록을 쓰지 않고 다시 읽음');
    const has = s => APP.includes(s);
    ok(has("${(()=>{ try{ return SchoolTasks.rpSec(P); }catch(e){ console.warn('[연습 과제]', e); return ''; } })()}") && has("try{ SchoolTasks.csvRows(P).forEach(r=>rows.push(r)); }catch(e){ console.warn('[연습 과제]', e); }"), '보고서·엑셀에 붙인 줄은 try로 감쌈 (실패해도 보고서는 그대로)');
  }

  console.log('[9] 과제 틀 · 이 과제 다시 내기 (2026-12-07 DEV-04 2단계)');
  { const c = mk(), S = c.SchoolTasks; S.dAt = 1; S.list = []; S.recs = {}; S.recKey = 'none';
    S.useTpl('m2'); ok(S.form === null, '양식이 없을 때 틀을 눌러도 멈추지 않음');
    S.newForm(null); const fh = S.view(); ok((fh.match(/data-spttpl=/g) || []).length === S.TPL.length, '새 과제 양식에 과제 틀 버튼');
    const s0 = S.form.s; S.useTpl('m2');
    ok(S.form.title === '전공·경험 면접 2회 (2주)' && S.form.kind === 'major' && S.form.need === 2 && S.form.s === s0 && S.form.e === (() => { const x = c.TaskCalc.day(s0); x.setDate(x.getDate() + 13); return ymd(x); })(),`틀: 이름·종류·횟수·마감일(시작일 + 13일)을 채움 — ${S.form.s}~${S.form.e}`);
    S.form.s = '2026-03-30'; S.useTpl('w3'); ok(S.form.title === '이번 주 아무 면접 3회' && S.form.e === '2026-04-05' && S.form.kind === 'any', '다른 틀을 누르면 틀 이름은 바꾸고, 시작일을 그대로 두고 마감일만 (달이 바뀌어도)');
    S.form.title = '우리 과 과제'; S.form.co = '한국전력공사'; S.form.depts = ['경영학과']; S.form.memo = '화이팅'; S.useTpl('j1');
    ok(S.form.title === '우리 과 과제' && S.form.kind === 'job' && S.form.depts.join() === '경영학과' && S.form.memo === '화이팅', '직접 적은 이름·대상 학과·한마디는 지우지 않음');
    S.useTpl('r8'); ok(S.form.co === '' && S.form.need === 8, '기관 맞춤이 아닌 틀로 바꾸면 기관 칸을 비움');
    S.form.s = ''; S.useTpl('w3'); ok(S.form.s === TODAY, '시작일이 비어 있으면 오늘부터');
    const before = JSON.stringify(S.form); S.useTpl('없는틀'); ok(JSON.stringify(S.form) === before, '없는 틀이면 그대로');
    ok(c.School.can('manage') && !S.check(Object.assign({}, S.form, { depts: null }), true), '틀로 채운 양식은 그대로 저장 확인을 통과');
    const t = task({ id: 5, title: '지난 과제', kind: 'job', company_id: 'kepco', company_name: '한국전력공사', need: 2, starts_on: ymd(dayOff(-10)), due_on: ymd(dayOff(-4)), memo: '한마디', depts: ['경영학과', '경제학과'], active: false });
    S.list = [t]; S.newForm(t, true);
    ok(S.form.id === null && S.form.title === '지난 과제' && S.form.kind === 'job' && S.form.co === '한국전력공사' && S.form.need === 2 && S.form.memo === '한마디', '다시 내기: 같은 내용 · 새 과제(id 없음)');
    ok(S.form.s === TODAY && S.form.e === ymd(dayOff(6)) && S.form.depts.join() === '경영학과,경제학과', '다시 내기: 오늘부터 같은 길이(7일) · 대상 학과 그대로');
    const fa = S.view(); ok(/새 연습 과제/.test(fa) && /data-spttpl=/.test(fa) && /과제 내기/.test(fa), '다시 내기 양식은 새 과제로 보임 (고치기 아님)');
    S.newForm(t); ok(S.form.id === 5 && S.form.s === t.starts_on && !/data-spttpl=/.test(S.view()), '고치기는 예전 그대로 (날짜 그대로 · 틀 버튼 없음)');
    S.form = null; S.sel = 5; ok(/data-sptagain/.test(S.view()), '상세에 "이 과제 다시 내기" 버튼');
    const d = mk({ role: 'dept' }), Sd = d.SchoolTasks; d.School.depts = () => [['경영대학', '경영학과']]; Sd.dAt = 1; Sd.list = [];
    Sd.newForm(t, true); ok(Sd.form.depts.join() === '경영학과', '학과 담당이 다시 내면 맡은 학과만 남김');
    Sd.newForm(task({ depts: null }), true); ok(Array.isArray(Sd.form.depts) && Sd.form.depts.length === 0 && /학과를 하나 이상/.test(Sd.check(Sd.form, false)), "학과 담당이 '모든 학생' 과제를 다시 내면 학과를 다시 고르게 함");
    Sd.sel = 5; Sd.form = null; Sd.list = [task({ id: 5, created_by: 'other' })]; Sd.recs = {}; Sd.recKey = 'x'; const dd = Sd.view();
    ok(/data-sptagain/.test(dd) && !/data-sptedit/.test(dd), '남이 낸 과제도 다시 내기는 됨 (고치기는 안 됨)');
  }
  console.log('[10] 점수 기준 · 기관 미리 고르기 (2026-12-08 DEV-04 2단계, 049)');
  { const { TaskCalc: T } = mk();
    ok(T.ms({}) === 0 && T.ms({ min_score: null }) === 0 && T.ms({ min_score: '' }) === 0 && T.ms(null) === 0, '점수 기준 없음(049 전 과제·빈칸) → 0 (횟수만)');
    ok(T.ms({ min_score: 70 }) === 70 && T.ms({ min_score: '70' }) === 70, '70 · "70" → 70');
    ok(T.ms({ min_score: 0 }) === 0 && T.ms({ min_score: 101 }) === 0 && T.ms({ min_score: 70.5 }) === 0 && T.ms({ min_score: 'abc' }) === 0, '0·101·70.5·글자는 기준 없음으로 (멈추지 않음)');
    const t = task({ kind: 'any', min_score: 70 }), R = [{ created_at: at(-1), purpose: 'major', score: 69 }, { created_at: at(-1), purpose: 'major', score: 70 }, { created_at: at(-1), purpose: 'major', score: '85' }, { created_at: at(-1), purpose: 'major', score: null }, { created_at: at(-1), purpose: 'major' }, { created_at: at(-1), purpose: 'review', score: 99 }];
    ok(T.hits(t, R).length === 2, '70점 기준: 70·85만 셈 · 69·점수 없음·복습(99점)은 안 셈');
    ok(T.hits(task({ kind: 'any' }), R).length === 5, '기준 없는 과제는 예전처럼 점수와 상관없이 셈');
    ok(T.hits(task({ kind: 'major', min_score: 80 }), R).length === 1 && T.hits(task({ kind: 'job', min_score: 70 }), [{ created_at: at(-1), purpose: 'job', company_id: 'kepco', score: 90 }, { created_at: at(-1), purpose: 'job', score: 60 }]).length === 1, '종류 조건과 점수 기준을 같이 봄');
    ok(T.whatMs(task({ kind: 'major', min_score: 70 })) === T.what(task({ kind: 'major' })) + ' (70점 이상)' && T.whatMs(task({ kind: 'major' })) === T.what(task({ kind: 'major' })), "화면 이름: '… (70점 이상)' · 기준 없으면 예전 그대로");
  }
  { const c = mk(), S = c.SchoolTasks; S.dAt = 1; S.list = []; S.recs = {}; S.recKey = 'none'; S.newForm(null);
    ok(S.form.ms === '' && /id="spt-ms"/.test(S.view()), '새 과제 양식에 점수 기준 칸 (빈칸으로 시작)');
    Object.assign(S.form, { title: '과제', depts: null });
    for (const [v, bad] of [['', false], ['70', false], ['1', false], ['100', false], ['0', true], ['101', true], ['70.5', true], ['abc', true], [' 80 ', false]]) { S.form.ms = v; const m = S.check(S.form, true); ok(bad ? /1~100점/.test(m) : !m, `점수 기준 "${v}" → ${bad ? '고쳐 달라고 함' : '통과'}`); }
    S.newForm(task({ min_score: 75 })); ok(S.form.ms === '75', '고치기: 있던 점수 기준을 칸에 채움');
    S.newForm(task({ min_score: 75 }), true); ok(S.form.ms === '75' && S.form.id === null, '다시 내기: 점수 기준도 그대로');
  }
  { let mode = 'ok'; const c = mk({ sb: q => { if (!q.ops.some(o => o[0] === 'insert' || o[0] === 'update')) return { data: [], error: null };
      const row = q.ops.find(o => o[0] === 'insert' || o[0] === 'update')[1];
      if (mode === 'nocol' && 'min_score' in row) return { data: null, error: { code: 'PGRST204', message: "Could not find the 'min_score' column of 'practice_tasks' in the schema cache" } };
      return { data: Object.assign(task({ id: 88 }), row), error: null }; } }), S = c.SchoolTasks;
    const sent = () => { const q = c.sb.calls.filter(x => x.ops.some(o => o[0] === 'insert' || o[0] === 'update')).pop(); return q && q.ops.find(o => o[0] === 'insert' || o[0] === 'update')[1]; };
    S.dAt = 1; S.recs = {}; S.recKey = 'none';
    S.list = [task({ id: 1 })]; S.newForm(null); Object.assign(S.form, { title: '횟수만', depts: null }); await S.save();
    ok(sent() && !('min_score' in sent()), '049 전처럼 칸이 없는 DB + 빈칸 → min_score를 보내지 않음 (저장이 막히지 않음)');
    S.list = [task({ id: 1, min_score: null })]; S.newForm(task({ id: 1, min_score: 70 })); Object.assign(S.form, { ms: '' }); await S.save();
    ok(sent() && 'min_score' in sent() && sent().min_score === null, '칸이 있는 DB에서 기준을 지우면 null로 보냄 (고치기로 기준 없애기)');
    S.newForm(null); Object.assign(S.form, { title: '70점', depts: null, ms: '70' }); await S.save();
    ok(sent().min_score === 70 && typeof sent().min_score === 'number', '적은 기준은 숫자로 보냄');
    mode = 'nocol'; S.list = [task({ id: 1 })]; S.newForm(null); Object.assign(S.form, { title: '기준 있음', depts: null, ms: '70' }); await S.save();
    ok(S.form && /점수 기준은 아직 준비되지 않았어요/.test(S.form.msg) && S.form.ms === '70', '049 전 DB에 기준을 적어 보내면: "아직 준비되지 않았어요 · 칸을 비우고" · 적은 것 그대로');
    S.form.ms = ''; await S.save(); ok(S.form === null, '칸을 비우고 다시 저장하면 저장됨');
  }
  { const x = mk({ role: 'student', user: { dept: '경영학과' } }), H = x.HomeTasks, today = TODAY;
    const c1 = H.card(task({ kind: 'job', company_id: 'kepco', company_name: '한국"전력"<b>', need: 2 }), today);
    ok(/data-hztco="kepco"/.test(c1) && /data-hztcn="한국&quot;전력&quot;&lt;b&gt;"/.test(c1), '기관을 정한 과제 카드: 버튼에 기관 id·이름 (이름은 글자로만)');
    ok(/골라진 채로 면접 준비가 열려요/.test(c1), '안내 글: 골라진 채로 열림');
    const c2 = H.card(task({ kind: 'job', company_id: null, company_name: '한국전력공사' }), today), c3 = H.card(task({ kind: 'major', company_id: 'kepco' }), today);
    ok(!/data-hztco/.test(c2) && /골라 주세요/.test(c2) && !/data-hztco/.test(c3), '기관 id가 없거나 전공 과제면 예전 그대로 (직접 고르기)');
    ok(/\(70점 이상\)/.test(H.card(task({ min_score: 70 }), today)), '학생 카드에도 점수 기준이 보임');
    const btn = { dataset: { hzt: 'job', hztco: 'kepco', hztcn: '한국전력공사' } }, btn2 = { dataset: { hzt: 'major' } };
    x.slot._btns = [btn, btn2]; x.StartFlow.pickFromHome = (k, co) => x.out.picks.push([k, co]); H.list = [task()]; H.recs = []; H.paint();
    btn.onclick(); btn2.onclick();
    ok(x.out.picks[0][0] === 'job' && x.out.picks[0][1].id === 'kepco' && x.out.picks[0][1].name === '한국전력공사' && x.out.picks[1][0] === 'major' && x.out.picks[1][1] === null, '누르면 pickFromHome(종류, 기관) · 기관 없으면 null');
    x.StartFlow.pickFromHome = () => { throw new Error('boom'); }; let threw = false; const cw = console.warn; console.warn = () => {}; try { btn.onclick(); } catch (_) { threw = true; } finally { console.warn = cw; } ok(!threw, '준비 창 열기가 실패해도 홈은 멈추지 않음');
  }
  { // StartFlow.preCo — 실제 메서드만 꺼내 시험 (StartFlow 다른 곳은 안 건드림)
    const s0 = L.findIndex(l => l.startsWith('  preCo(co){')); let s1 = s0; while (s1 < L.length && !/\}catch\(_\)\{\} \},/.test(L[s1])) s1++;
    ok(s0 > 0 && s1 - s0 < 8, 'preCo를 찾음');
    const mkSF = (o = {}) => { const ctx = vm.createContext({ Promise, String, console, FIELDS: [{ id: 'pubcorp' }, { id: 'medical' }],
        CompanyData: { _list: o.list || null, fieldFor: c => c === '공기업' ? 'pubcorp' : c === '의료기관' ? 'medical' : 'nope', list: o.load || (async () => {}) } });
      vm.runInContext(`const SF = { s: null, n: 0, render(){ this.n++; },\n${L.slice(s0, s1 + 1).join('\n')}\n}; this.SF = SF;`, ctx);
      ctx.SF.s = o.s === undefined ? { kind: 'job', job: { field: 'gov', company: '', companyId: '', cat: 'x' } } : o.s; return ctx; };
    const flush = () => new Promise(r => setTimeout(r, 5));
    let c = mkSF({ list: [{ id: 'kepco', name: '한국전력공사', category: '공기업' }] }); c.SF.preCo({ id: 'kepco', name: '옛 이름' });
    ok(c.SF.s.job.companyId === 'kepco' && c.SF.s.job.company === '한국전력공사' && c.SF.s.job.field === 'pubcorp' && c.SF.s.job.cat === '' && c.SF.n >= 1, '목록에 있으면: 기관·이름(목록 이름)·분야를 맞춤 (목록에서 고른 것과 같이)');
    c = mkSF(); c.SF.preCo(null); c.SF.preCo({}); ok(c.SF.s.job.companyId === '' && c.SF.n === 0, '기관 없음·id 없음 → 그대로');
    c = mkSF({ s: { kind: 'major', job: { companyId: '' } } }); c.SF.preCo({ id: 'kepco' }); ok(c.SF.s.job.companyId === '' && c.SF.n === 0, '전공 면접으로 열렸으면 → 그대로');
    c = mkSF(); c.SF.s.job.companyId = 'nhis'; c.SF.preCo({ id: 'kepco' }); ok(c.SF.s.job.companyId === 'nhis', '이미 기관을 골랐으면 덮지 않음');
    c = mkSF({ s: null }); let threw = false; try { c.SF.preCo({ id: 'kepco' }); } catch (_) { threw = true; } ok(!threw, '준비 창이 안 열렸어도(s 없음) 멈추지 않음');
    let fill; c = mkSF({ load: () => new Promise(r => { fill = () => { c.CompanyData._list = [{ id: 'kepco', name: '한국전력공사', category: '의료기관' }]; r(); }; }) });
    c.SF.preCo({ id: 'kepco', name: '한전' }); ok(c.SF.s.job.companyId === 'kepco' && c.SF.s.job.company === '한전', '목록이 아직 없으면: 받은 이름으로 먼저 골라 둠');
    fill(); await flush(); ok(c.SF.s.job.company === '한국전력공사' && c.SF.s.job.field === 'medical', '목록이 오면 이름·분야를 맞춤');
    c = mkSF({ load: () => Promise.reject(new Error('net')) }); c.SF.preCo({ id: 'kepco', name: '한전' }); await flush(); ok(c.SF.s.job.companyId === 'kepco' && c.SF.s.job.field === 'gov', '목록을 못 받아도 멈추지 않고 골라 둔 기관 그대로');
    c = mkSF({ load: () => new Promise(r => { fill = () => { c.CompanyData._list = [{ id: 'kepco', name: '한국전력공사', category: '공기업' }]; r(); }; }) });
    c.SF.preCo({ id: 'kepco', name: '한전' }); const old = c.SF.s; c.SF.s = { kind: 'job', job: { field: 'gov', company: '', companyId: '' } }; fill(); await flush();
    ok(c.SF.s.job.companyId === '' && old.job.field === 'gov', '그사이 준비 창을 닫고 다시 열었으면 늦은 목록은 버림');
    c = mkSF({ load: () => new Promise(r => { fill = () => { c.CompanyData._list = [{ id: 'kepco', name: '한국전력공사', category: '공기업' }]; r(); }; }) });
    c.SF.preCo({ id: 'kepco', name: '한전' }); c.SF.s.job.companyId = 'nhis'; c.SF.s.job.company = '건보'; fill(); await flush();
    ok(c.SF.s.job.company === '건보' && c.SF.s.job.field === 'gov', '그사이 학생이 다른 기관을 고르면 늦은 목록이 덮지 않음');
    c = mkSF({ list: [{ id: 'kepco', name: '한국전력공사', category: '기타' }] }); c.SF.preCo({ id: 'kepco' }); ok(c.SF.s.job.field === 'gov' && c.SF.s.job.companyId === 'kepco', '분야를 모르는 기관이면 분야는 그대로');
    ok(/pickFromHome\(kind, co\)\{[^\n]*this\.open\(null, kind\); this\.preCo\(co\);[^\n]*catch\(_\)\{ this\.open\(null, kind\); this\.preCo\(co\); \}/.test(APP), 'pickFromHome: 창을 연 뒤 preCo (새로고침 확인을 못 해도 같은 순서)');
  }
  done();
})().catch(e => { console.error(e); process.exitCode = 1; });
