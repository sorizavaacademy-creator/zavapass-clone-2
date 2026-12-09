// 실행: node scripts/tests/test_school_help.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-08 학교 관리 › 현황 '다음 상담에 참고'에 더한 사유 셋 (js/04 끝 SchoolHelp, 사용자 "2번 진행해")
//  [1] 점수 떨어짐: 점수 5개 미만이면 안 셈 · 경계 10점 · 점수 없는 기록 빼기
//  [2] 과제 0회: 진행 중·시작 3일 넘음 또는 마감 3일 안 · 대상 학과 · 한 번이라도 했으면 빠짐 · 끝난/닫은/시작 전 과제 빼기 · 과제·기록을 못 읽었으면 사유·칩 없음
//  [3] 한마디 안 읽음: 읽는 모양 · 학교 관리에 없는 학생 빼기 · 052 전(칸 없음)·표 없음이면 사유·칩 없음 · 그 밖의 오류는 알림 · 읽는 사이 계정이 바뀌면 버림 · 한 번만 읽음
//  [4] 현황 목록: 이미 있는 학생엔 사유를 덧붙이고 새 학생은 더함 · 사유 많은 학생이 위로 · HTML 글자로 · 부제·'세는 중'·못 읽음 알림
//  [5] 학생 목록: '도움 필요'에도 들어감 · 칩은 과제·읽음을 읽은 뒤에만 · 칩으로 거르기 · 찾기 칸에 쓰는 중이면 다시 그리지 않음
//  [6] 다 읽으면 화면을 다시 그림 (과제 → 기록 → 끝, 되풀이 없음) · 이어 붙인 자리(try로 감쌈)
//  [7] 학생 상세 '받은 연습 과제'(진행 중·시작 전·30일 안 끝난 것, 진행 n/need, 표 없음·못 읽음·다른 학생) · 상담 참고 줄 '최근 기록' 버튼 (2026-12-08)
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2] || 'index.html'), L = APP.split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();

const SRC = [fnSrc('function escapeHtml(s)'), fnSrc('function friendlyErr(e){'), L.find(l => l.startsWith('function errText(')) /* 2026-12-09 오류는 우리말로(errText) */, fnSrc('async function sbAll(make, max)'), obj('School'), obj('TaskCalc'), obj('SchoolTasks'), obj('SchoolHelp'),
  'this.School = School; this.TaskCalc = TaskCalc; this.SchoolTasks = SchoolTasks; this.SchoolHelp = SchoolHelp;'].join('\n');

const D = 86400000;
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayOff = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const at = (n, h = 12) => { const d = dayOff(n); d.setHours(h); return d.toISOString(); };
const tick = () => new Promise(r => setTimeout(r, 0));
const ticks = async (n = 6) => { for (let i = 0; i < n; i++) await tick(); };

function fakeSb(handler) {
  const calls = [];
  const mkq = table => { const q = { table, ops: [] }; calls.push(q);
    const p = new Proxy({}, { get(_, k) { if (k === 'then') { const r = Promise.resolve().then(() => handler(q)); return r.then.bind(r); } return (...a) => { q.ops.push([k, ...a]); return p; }; } });
    return p; };
  return { from: mkq, calls };
}
const op = (q, k) => (q.ops.find(o => o[0] === k) || []).slice(1);

/** 학생: 기록은 새것 먼저 (School.load와 같음) */
function stu(id, name, dept, o = {}) {
  const recs = (o.scores || []).map((s, i) => ({ id: id + '-' + i, user_id: id, score: s, created_at: at(-1 - i) }));
  const sc = recs.filter(r => r.score != null);
  return Object.assign({ id, name, dept, college: '사회과학대학', role: 'student', created_at: at(o.joined != null ? o.joined : -30), recs, n: recs.length, lastAt: recs[0] ? recs[0].created_at : null,
    recent3: sc.length ? Math.round(sc.slice(0, 3).reduce((a, r) => a + r.score, 0) / Math.min(3, sc.length)) : null, lastScore: sc[0] ? sc[0].score : null, trend: [] }, o.x || {});
}
const task = (x = {}) => Object.assign({ id: 1, title: '공기업 대비', kind: 'any', company_id: null, need: 2, starts_on: ymd(dayOff(-4)), due_on: ymd(dayOff(6)), depts: null, active: true, created_by: 'me' }, x);

function mk(o = {}) {
  const out = { renders: 0, warns: [] };
  const students = o.students || [];
  const sMap = {}; students.forEach(p => { sMap[p.id] = p; });
  const active = { id: o.typing ? 'schl-q' : '' };
  const ctx = vm.createContext({ Promise, Set, Map, Date, Math, JSON, Object, Array, String, Number, isFinite, Proxy, setTimeout, clearTimeout,
    console: { log() {}, warn: (...a) => out.warns.push(a.join(' ')), error() {} },
    state: { currentUser: { id: o.uid || 'me', role: o.role || 'staff', name: '담당' }, adminView: o.adminView || 'sch-overview' },
    sb: fakeSb(o.sb || (() => ({ data: [], error: null }))),
    document: { activeElement: active, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null }, FIELDS: [], UNIV_DEPTS: { '사회과학대학': ['경제학과', '심리학과'], '경영대학': ['경영학과'] },
    formatDateShort: s => String(s).slice(5, 10), showToast() {},
    RecordComments: { missing: e => { const c = e && e.code, m = String((e && e.message) || ''); return c === '42P01' || c === 'PGRST205' || /record_comments/.test(m) && /does not exist|Could not find the table/i.test(m); } } });
  vm.runInContext(SRC, ctx);
  const S = ctx.School;
  S.d = { at: 1, students, sMap, recs: [].concat(...students.map(p => p.recs)), errs: [] };
  S.view = o.view || 'overview'; S.sel = null;
  S.render = () => { out.renders++; };
  ctx.SchoolTasks.forUid = 'me';
  return Object.assign(ctx, { out, S, H: ctx.SchoolHelp, T: ctx.SchoolTasks, active });
}
/** 과제·기록·한마디를 다 읽힌 상태로 */
async function ready(c) { c.H.kick(); await ticks(); c.H.kick(); await ticks(); }
/** 표마다 돌려줄 것 */
const route = m => q => (m[q.table] ? m[q.table](q) : { data: [], error: null });

(async () => {
  console.log('[1] 점수 떨어짐');
  { const c = mk(), H = c.H;
    ok(H.drop(stu('a', 'A', '경제학과', { scores: [50, 50, 50, 90] })) === null, '점수 4개면 안 셈 (5개부터)');
    const d = H.drop(stu('a', 'A', '경제학과', { scores: [60, 60, 60, 70, 70] }));
    ok(d && d.a === 60 && d.b === 70, '최근 3회 60 · 그 전 2회 70 → 10점 떨어짐 (경계 포함)');
    ok(H.drop(stu('a', 'A', '경제학과', { scores: [61, 61, 61, 70, 70, 70] })) === null, '9점 떨어짐은 안 셈');
    ok(H.drop(stu('a', 'A', '경제학과', { scores: [90, 90, 90, 50, 50, 50] })) === null, '오른 학생은 안 셈');
    const n = H.drop(stu('a', 'A', '경제학과', { scores: [55, null, 55, 55, null, 80, 80, 80] }));
    ok(n && n.a === 55 && n.b === 80, '점수 없는 기록(null)은 빼고 셈');
    ok(H.drop(stu('a', 'A', '경제학과', { scores: [] })) === null && H.drop({ id: 'x' }) === null, '기록이 없거나 recs가 없어도 멈추지 않음');
  }

  console.log('[2] 과제 0회');
  { const tasks = [task({ id: 1 }), task({ id: 2, starts_on: ymd(dayOff(-1)), due_on: ymd(dayOff(10)) }), task({ id: 3, starts_on: ymd(dayOff(0)), due_on: ymd(dayOff(2)) }),
      task({ id: 4, depts: ['경영학과'] }), task({ id: 5, active: false }), task({ id: 6, starts_on: ymd(dayOff(-9)), due_on: ymd(dayOff(-1)) }), task({ id: 7, starts_on: ymd(dayOff(1)), due_on: ymd(dayOff(9)) })];
    const a = stu('a', '가', '경제학과'), b = stu('b', '나', '경제학과');
    const c = mk({ students: [a, b], sb: route({ practice_tasks: () => ({ data: tasks, error: null }),
      interview_records: () => ({ data: [{ id: 'r1', user_id: 'b', created_at: at(-2), purpose: 'major' }], error: null }) }) });
    ok(c.H.tasks(a).length === 0 && !c.H.taskOn(), '과제를 아직 안 읽었으면 사유 없음');
    await ready(c);
    ok(c.H.taskOn(), '과제·기록을 다 읽으면 켜짐');
    const ids = c.H.tasks(a).map(t => t.id);
    ok(ids.includes(1), '시작한 지 4일 · 0회 → 셈');
    ok(!ids.includes(2), '시작한 지 1일 · 마감 10일 남음 → 아직 안 셈');
    ok(ids.includes(3), '오늘 시작했어도 마감 2일 안 → 셈');
    ok(!ids.includes(4), '대상 학과가 아니면 안 셈');
    ok(!ids.includes(5) && !ids.includes(6) && !ids.includes(7), '닫은·끝난·시작 전 과제는 안 셈');
    ok(ids[0] === 3, '마감 가까운 과제가 먼저');
    ok(c.H.tasks(b).filter(t => t.id === 1).length === 0, '한 번이라도 한 학생은 그 과제에서 빠짐');
    const ex = c.H.extra(a).find(x => x[1] === 'task');
    ok(ex && ex[0] === '과제 2개 0회 · 마감 2일 남음', `사유 글: "${ex && ex[0]}"`);
  }
  { const a = stu('a', '가', '경제학과');
    const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.practice_tasks'" } }) }) });
    await ready(c);
    ok(c.T.missing && !c.H.taskOn() && !c.H.chips([['low', 'x']]).some(x => x[0] === 'task'), '과제 표가 없으면(047 전) 사유·칩 없음');
    ok(!/세는 중/.test(c.H.note()), '표가 없으면 "세는 중"이 남지 않음');
  }
  { const a = stu('a', '가', '경제학과');
    const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: [task()], error: null }), interview_records: () => ({ data: null, error: { message: 'Failed to fetch' } }) }) });
    await ready(c);
    ok(!c.H.taskOn() && c.H.tasks(a).length === 0, '기록을 못 읽으면 과제 사유 없음 (0회로 잘못 세지 않음)');
    ok(/과제 진행을\(를\) 불러오지 못해/.test(c.H.note()), '못 읽었다고 알림');
    const n = c.sb.calls.filter(q => q.table === 'interview_records').length; c.H.kick(); await ticks();
    ok(c.sb.calls.filter(q => q.table === 'interview_records').length === n, '못 읽은 뒤 그리기마다 다시 부르지 않음 (새로 불러오기로)');
  }

  console.log('[3] 한마디 안 읽음');
  { const a = stu('a', '가', '경제학과'), b = stu('b', '나', '심리학과');
    const rc = [{ id: 1, student_id: 'a', created_at: at(-9), seen_at: null }, { id: 2, student_id: 'a', created_at: at(-4), seen_at: null }, { id: 3, student_id: 'zz', created_at: at(-5), seen_at: null }, { id: 4, student_id: 'b', created_at: at(-5), seen_at: at(-1) }];
    const c = mk({ students: [a, b], sb: route({ record_comments: () => ({ data: rc, error: null }) }) });
    ok(!c.H.unOn() && !c.H.chips([]).some(x => x[0] === 'unread'), '읽기 전엔 칩 없음');
    await ready(c);
    const q = c.sb.calls.find(x => x.table === 'record_comments');
    ok(q && op(q, 'select')[0] === 'id,student_id,created_at,seen_at', '글(body)은 읽지 않음 — 칸 넷만');
    ok(q && op(q, 'is')[0] === 'seen_at' && op(q, 'is')[1] === null, '안 읽은 것만 (seen_at is null)');
    const g = new Date(op(q, 'gte')[1]).getTime(), l = new Date(op(q, 'lt')[1]).getTime();
    ok(Math.abs(Date.now() - g - 60 * D) < 5000 && Math.abs(Date.now() - l - 3 * D) < 5000, '최근 60일 중 남긴 지 3일 넘은 것');
    ok(c.H.un.a && c.H.un.a.n === 2 && !c.H.un.zz && !c.H.un.b, '학교 관리에 없는 학생·읽은 것은 빼고 학생별로 셈');
    const ex = c.H.extra(a).find(x => x[1] === 'unread');
    // 2026-12-09 9일 전 낮 12시에 남긴 것 → 오전에 돌리면 아직 8일 남짓이라 8일째 (시각에 따라 8 또는 9, 예전 기대값은 오후에만 맞았음)
    ok(ex && /^한마디 2개 안 읽음 · (8|9)일째$/.test(ex[0]), `사유 글: "${ex && ex[0]}"`);
    ok(c.H.chips([['low', 'x']]).some(x => x[0] === 'unread'), '읽은 뒤엔 칩 생김');
    const n = c.sb.calls.length; c.H.kick(); await ticks();
    ok(c.sb.calls.filter(x => x.table === 'record_comments').length === 1 && c.sb.calls.length === n, '한 번 읽으면 다시 그려도 또 읽지 않음');
    c.S.d.at = 2; c.H.kick(); await ticks();
    ok(c.sb.calls.filter(x => x.table === 'record_comments').length === 2, '학교 관리 자료를 새로 읽으면 다시 읽음');
  }
  for (const [nm, err] of [['052 전 (seen_at 칸 없음)', { code: '42703', message: 'column record_comments.seen_at does not exist' }], ['표 없음 (050 전)', { code: 'PGRST205', message: "Could not find the table 'public.record_comments'" }]]) {
    const c = mk({ students: [stu('a', '가', '경제학과')], sb: route({ record_comments: () => ({ data: null, error: err }) }) });
    await ready(c);
    ok(c.H.unOff && !c.H.unOn() && !c.H.unErr && !/한마디 읽음/.test(c.H.note()) && !c.H.chips([]).some(x => x[0] === 'unread'), `${nm}: 사유·칩·알림 없음 (예전 그대로)`);
    ok(c.sb.calls.filter(x => x.table === 'record_comments').length === 1, `${nm}: 다시 부르지 않음`);
  }
  { const c = mk({ students: [stu('a', '가', '경제학과')], sb: route({ record_comments: () => ({ data: null, error: { code: '42501', message: 'permission denied for table record_comments' } }) }) });
    await ready(c);
    ok(c.H.unErr && /한마디 읽음을\(를\) 불러오지 못해/.test(c.H.note()) && !c.H.unOn(), '권한 없음 등 다른 오류: 알리고 사유는 빼기');
  }
  { const c = mk({ students: [stu('a', '가', '경제학과')], sb: route({ record_comments: () => { throw new Error('boom'); } }) });
    await ready(c);
    ok(c.H.unErr && !c.H.unBusy, '서버 부르기가 아예 실패해도 멈추지 않음');
  }
  { let rel; const c = mk({ students: [stu('a', '가', '경제학과')], sb: route({ record_comments: () => new Promise(r => { rel = () => r({ data: [{ id: 1, student_id: 'a', created_at: at(-5), seen_at: null }], error: null }); }) }) });
    c.H.kick(); await ticks(); c.state.currentUser = { id: 'other', role: 'staff' }; rel(); await ticks();
    ok(!c.H.un || !c.H.un.a, '읽는 사이 다른 계정으로 바뀌면 앞 결과는 버림');
  }
  { const big = Array.from({ length: 1500 }, (_, i) => ({ id: i + 1, student_id: 'a', created_at: at(-5), seen_at: null }));
    const c = mk({ students: [stu('a', '가', '경제학과')], sb: route({ record_comments: q => { const [f, t] = op(q, 'range'); return { data: big.slice(f, t + 1), error: null }; } }) });
    await ready(c);
    ok(c.H.un.a && c.H.un.a.n === 1500, '1,000개 넘어도 끝까지 (sbAll)');
  }

  console.log('[4] 현황 목록');
  { const a = stu('a', '<b>가</b>', '경제학과', { scores: [40, 40, 40, 70, 70] });   // 점수 낮음 + 떨어짐
    const b = stu('b', '나', '경제학과', { scores: [70, 70, 70, 90, 90] });           // 떨어짐만 (새 학생)
    const z = stu('z', '다', '경제학과', { joined: -20 });                              // 가입 후 연습 없음 (예전 사유)
    const c = mk({ students: [z, a, b], sb: route({ record_comments: () => ({ data: [{ id: 1, student_id: 'b', created_at: at(-5), seen_at: null }], error: null }) }) });
    let html = c.S.vOverview();
    ok(/세는 중/.test(html), '처음엔 "과제·한마디 사유를 세는 중…"');
    await ready(c); html = c.S.vOverview();
    ok(!/세는 중/.test(html), '다 읽으면 "세는 중"이 사라짐');
    const li = html.match(/<ul class="schl-help">([\s\S]*?)<\/ul>/)[1].split('<li>').slice(1);
    ok(li.length === 3, `세 학생 모두 보임 (${li.length})`);
    ok(/data-stu="a"/.test(li[0]) && /최근 평균 40점/.test(li[0]) && /schl-tag drop">점수 떨어짐 70→40점/.test(li[0]), '이미 있던 학생엔 사유를 덧붙임 (가: 점수 낮음 + 떨어짐) · 사유 둘이라 위로');
    ok(/data-stu="b"/.test(li[1]) && /점수 떨어짐 90→70점/.test(li[1]) && /한마디 1개 안 읽음/.test(li[1]), '새로 든 학생 (나: 떨어짐·안 읽음) · 사유 수가 같으면 예전 순서');
    ok(/data-stu="z"/.test(li[2]) && /가입 후 연습 없음/.test(li[2]), '예전 사유만 있는 학생은 그대로');
    ok(!html.includes('<b><b>가</b>') && html.includes('&lt;b&gt;가&lt;/b&gt;'), '이름에 HTML이 섞여도 글자로');
    ok(/schl-count">3</.test(html), '숫자도 3');
    ok(/10점 이상 낮음/.test(html) && /한마디 3일 넘게 안 읽음/.test(html), '부제에 새 기준이 보임 (읽은 것만)');
    ok(/<span class="schl-tags">/.test(html), '사유들을 한 칸에 나란히');
  }
  { const c = mk({ students: [stu('a', '가', '경제학과', { scores: [90, 90] })] });
    await ready(c);
    ok(/지금은 따로 챙길 학생이 없어요/.test(c.S.vOverview()), '챙길 학생이 없으면 예전 빈 글');
  }
  { const c = mk({ students: Array.from({ length: 12 }, (_, i) => stu('s' + i, '학생' + i, '경제학과', { scores: [50, 50, 50, 80, 80] })) });
    await ready(c);
    ok(/2명 더 보기/.test(c.S.vOverview()), '10명 넘으면 "n명 더 보기" (예전 그대로)');
  }

  console.log('[5] 학생 목록');
  { const a = stu('a', '가', '경제학과', { scores: [70, 70, 70, 90, 90] }), b = stu('b', '나', '경제학과', { scores: [80, 80] });
    const c = mk({ students: [a, b], view: 'students', adminView: 'sch-students', sb: route({ practice_tasks: () => ({ data: [task()], error: null }), interview_records: () => ({ data: [], error: null }),
      record_comments: () => ({ data: [{ id: 1, student_id: 'b', created_at: at(-5), seen_at: null }], error: null }) }) });
    ok(c.S.needHelp(a) === true, "점수 떨어진 학생도 '도움 필요'에 (예전 기준엔 없음)");
    let h = c.S.vStudents();
    ok(/data-chip="drop"/.test(h) && !/data-chip="task"/.test(h) && !/data-chip="unread"/.test(h), '처음엔 점수 떨어짐 칩만');
    await ready(c); h = c.S.vStudents();
    const chips = [...h.matchAll(/data-chip="(\w*)"/g)].map(m => m[1]);
    ok(chips.join(',') === ',help,none,idle,low,drop,task,unread,docs,ib', `칩 순서: ${chips.join(',')}`);
    c.S.f.chip = 'drop'; ok(c.S.filtered().map(p => p.id).join() === 'a', '점수 떨어짐 칩 → 가');
    c.S.f.chip = 'task'; ok(c.S.filtered().map(p => p.id).join() === 'a,b', '과제 0회 칩 → 둘 다');
    c.S.f.chip = 'unread'; ok(c.S.filtered().map(p => p.id).join() === 'b', '한마디 안 읽음 칩 → 나');
    c.S.f.chip = 'help'; ok(c.S.filtered().length === 2, "'도움 필요' 칩에 새 사유도 들어감");
    c.S.f.chip = 'low'; ok(c.S.filtered().length === 0, '예전 칩은 그대로 (점수 낮음 없음)');
    c.S.f.chip = 'docs'; ok(c.S.filtered().length === 0, '서류 칩도 그대로');
  }

  console.log('[6] 다 읽으면 다시 그림');
  { const c = mk({ students: [stu('a', '가', '경제학과')], sb: route({ practice_tasks: () => ({ data: [task()], error: null }), interview_records: () => ({ data: [], error: null }), record_comments: () => ({ data: [], error: null }) }) });
    c.S.render = () => { c.out.renders++; c.S.vOverview(); };   // 실제처럼 그릴 때마다 vOverview → kick
    c.S.render(); await ticks(12);
    const t = q => c.sb.calls.filter(x => x.table === q).length;
    ok(t('practice_tasks') === 1 && t('interview_records') === 1 && t('record_comments') === 1, '과제·기록·한마디를 한 번씩만 읽음');
    ok(c.out.renders >= 3 && c.out.renders <= 5, `읽기가 끝날 때마다 다시 그림, 되풀이 없음 (${c.out.renders}번)`);
    const r0 = c.out.renders; await ticks(6); ok(c.out.renders === r0, '다 읽은 뒤엔 더 그리지 않음');
  }
  { const c = mk({ view: 'students', adminView: 'sch-students', typing: true });
    c.H.repaint(); ok(c.out.renders === 0, '학생 찾기 칸에 쓰는 중이면 다시 그리지 않음 (글자가 날아가지 않게)');
    c.active.id = ''; c.H.repaint(); ok(c.out.renders === 1, '쓰는 중이 아니면 다시 그림');
    c.S.sel = 'a'; c.H.repaint(); ok(c.out.renders === 1, '학생 상세를 보는 중이면 다시 그리지 않음');
    c.S.sel = null; c.state.adminView = 'sch-tasks'; c.S.view = 'tasks'; c.H.repaint(); ok(c.out.renders === 1, '다른 칸(연습 과제)은 SchoolHelp가 그리지 않음 (두 번 그림 없음)');
  }
  { const src = APP;
    ok(/try\{ SchoolHelp\.kick\(\); SchoolHelp\.more\(students, help\); \}catch\(e\)/.test(src), '현황: try로 감쌈');
    ok(/try\{ SchoolHelp\.kick\(\); SchoolHelp\.chips\(chips\); \}catch\(e\)/.test(src), '학생 목록: try로 감쌈');
    ok(/try\{ return SchoolHelp\.extra\(p\)\.length > 0; \}catch\(_\)\{ return false; \}/.test(src), 'needHelp: try로 감쌈');
    ok(/try\{ SchoolHelp\.repaint\(\); \}catch\(_\)\{\}/.test(src), 'SchoolTasks.repaint에서 try로 부름');
  }
  console.log('[7] 학생 상세 받은 연습 과제 · 상담 참고 줄의 최근 기록 (2026-12-08 사용자 요청 2번)');
  const box = () => { const b = { isConnected: true, innerHTML: '', querySelectorAll: () => [] }; return b; };
  const withBox = (c, b, sec) => { c.document.getElementById = id => id === 'schl-tk' ? b : id === 'schl-tk-sec' ? sec : null; };
  { const a = stu('a', '가', '심리학과'); a.recs = [{ id: 'r1', user_id: 'a', score: 80, created_at: at(-2) }];
    const tasks = [task({ id: 1, title: '진행 <b>과제</b>', need: 2 }), task({ id: 2, title: '다 한 과제', need: 1, due_on: ymd(dayOff(1)) }), task({ id: 3, title: '다른 학과', depts: ['경제학과'] }), task({ id: 4, title: '시작 전', starts_on: ymd(dayOff(2)), due_on: ymd(dayOff(9)) }),
      task({ id: 5, title: '최근 끝남', starts_on: ymd(dayOff(-20)), due_on: ymd(dayOff(-10)) }), task({ id: 6, title: '오래전 끝남', starts_on: ymd(dayOff(-60)), due_on: ymd(dayOff(-40)) }), task({ id: 7, title: '닫은 과제', active: false })];
    const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: tasks, error: null }), interview_records: () => ({ data: [{ id: 'r1', user_id: 'a', created_at: at(-2), score: 80, purpose: 'major' }], error: null }) }) });
    const b = box(), sec = { removed: false, remove() { this.removed = true; } }; withBox(c, b, sec); c.S.sel = 'a';
    ok(c.H.stuSec().includes('id="schl-tk"') && /받은 연습 과제/.test(c.H.stuSec()), '학생 상세 칸 틀');
    await c.H.paintStu(a);
    const ids = c.H.stuTasks(a).map(t => t.id);
    ok(ids.join() === '2,1,4,5', `진행 중(마감 가까운 순) → 시작 전 → 30일 안에 끝난 것 · 다른 학과·오래된·닫은 과제 빼기 (${ids.join()})`);
    ok(/1\/2회/.test(b.innerHTML) && /다 함 \(1\/1회\)/.test(b.innerHTML), '진행 n/need회 · 다 했으면 "다 함" (연습 과제 칸과 같은 셈)');
    ok(!/<b>과제<\/b>/.test(b.innerHTML) && /&lt;b&gt;과제/.test(b.innerHTML), '과제 이름에 HTML이 섞여도 글자로');
    ok((b.innerHTML.match(/data-tkgo="/g) || []).length === 4, '과제마다 상세로 가는 버튼');
    ok(c.sb.calls.filter(q => q.table === 'practice_tasks').length === 1 && c.sb.calls.filter(q => q.table === 'interview_records').length === 1, '과제·기록을 연습 과제 칸과 같이 한 번씩만 읽음');
    await c.H.paintStu(a); ok(c.sb.calls.length === 2, '다시 열어도 또 읽지 않음');
  }
  { const a = stu('a', '가', '심리학과'); const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.practice_tasks'" } }) }) });
    const b = box(), sec = { removed: false, remove() { this.removed = true; } }; withBox(c, b, sec); c.S.sel = 'a'; await c.H.paintStu(a);
    ok(sec.removed, '과제 표가 없으면(047 전) 칸을 숨김'); }
  { const a = stu('a', '가', '심리학과'); const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: null, error: { message: 'Failed to fetch' } }) }) });
    const b = box(); withBox(c, b, null); c.S.sel = 'a'; await c.H.paintStu(a); ok(/불러오지 못했어요/.test(b.innerHTML), '과제를 못 읽으면 알림'); }
  { const a = stu('a', '가', '심리학과'); const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: [task()], error: null }), interview_records: () => ({ data: null, error: { message: 'x' } }) }) });
    const b = box(); withBox(c, b, null); c.S.sel = 'a'; await c.H.paintStu(a); ok(/진행을 세지 못했어요/.test(b.innerHTML) && /–/.test(b.innerHTML) && !/0\/3회/.test(b.innerHTML), '기록을 못 읽으면 진행 대신 "–" (0회로 잘못 보이지 않음)'); }
  { const a = stu('a', '가', '심리학과'); const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: [task({ depts: ['경제학과'] })], error: null }) }) });
    const b = box(); withBox(c, b, null); c.S.sel = 'a'; await c.H.paintStu(a); ok(/받은 과제가 없어요/.test(b.innerHTML), '받은 과제가 없으면 안내'); }
  { let rel; const a = stu('a', '가', '심리학과'); const c = mk({ students: [a], sb: route({ practice_tasks: () => new Promise(r => { rel = () => r({ data: [task()], error: null }); }) }) });
    const b = box(); withBox(c, b, null); c.S.sel = 'a'; const p = c.H.paintStu(a); await ticks(); c.S.sel = 'zz'; rel(); await p; await ticks();
    ok(/불러오는 중/.test(b.innerHTML) || b.innerHTML === '', '읽는 사이 다른 학생을 열면 그리지 않음'); }
  { const many = Array.from({ length: 11 }, (_, i) => task({ id: i + 1, title: 't' + i })); const a = stu('a', '가', '심리학과');
    const c = mk({ students: [a], sb: route({ practice_tasks: () => ({ data: many, error: null }) }) }); const b = box(); withBox(c, b, null); c.S.sel = 'a'; await c.H.paintStu(a);
    ok((b.innerHTML.match(/data-tkgo="/g) || []).length === 8 && /그 밖 3개/.test(b.innerHTML), '8개까지 · 나머지는 개수'); }
  // 최근 기록 버튼
  { const c = mk(), a = stu('a', '<i>가</i>', '심리학과', { scores: [70] }), z = stu('z', '나', '심리학과');
    ok(/data-hrec="a-0"/.test(c.H.recBtn(a)) && /최근 기록/.test(c.H.recBtn(a)) && !/<i>가/.test(c.H.recBtn(a)), '연습한 학생: 가장 최근 기록 버튼 (이름은 글자로)');
    ok(c.H.recBtn(z) === '' && c.H.recBtn(null) === '', '연습이 없으면 버튼 없음');
    const d = mk({ students: [stu('b', '다', '심리학과', { scores: [40, 40, 40, 80, 80] }), stu('y', '라', '심리학과', { joined: -20 })] }); await ready(d);
    const html = d.S.vOverview(); ok(/data-hrec="b-0"/.test(html) && !/data-hrec="y-/.test(html), '현황 줄: 연습한 학생에게만 최근 기록 버튼');
  }
  ok(APP.includes("on('[data-hrec]', 'click', e=>{ e.stopPropagation(); this.openRecord(e.currentTarget.dataset.hrec, null); });") && APP.includes("try{ SchoolHelp.paintStu(p); }catch(_){}") && APP.includes("try{ return SchoolHelp.stuSec(); }catch(_){ return ''; }"), '이어 붙인 자리: 기록 창 열기(닫으면 현황 그대로) · 학생 상세 칸·그리기 try로');
  done();
})();
