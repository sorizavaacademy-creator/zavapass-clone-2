// 실행: node scripts/tests/test_school_growth.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-03 DEV-03 학교 관리 › 역량 성장 (SchoolGrowth)
//  [1] 계산: 기간 안 첫 연습 → 마지막 연습, 한 번만 연습한 학생, 역량마다 잰 연습끼리, 학과·분야 거르기, 학과 미입력
//  [2] 답변 태그 → 기록별 역량 점수 (꼬리질문 빼기, 표정·시선, 답변 없는 기록)
//  [3] 서버 실패: 끊김·권한 없음·중간에 끊김·표정·시선만 실패, 1,000행 넘음, 같은 기록 두 번 읽지 않음, 오류 뒤 다시 불러오기
//  [4] 화면·보고서·엑셀: 비어 있을 때·불러오는 중·이름에 HTML이 섞여도 멈추지 않고 글자로만 보임
const vm = require('vm');
const { readApp, finders, checker, fail } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { at, obj, fnSrc } = finders(L);
const { ok, done } = checker();

const line = p => L[at(p)];
const src = [
  fnSrc('function escapeHtml(s)'), fnSrc('function friendlyErr(e){'), line(l => l.startsWith('function errText(')), /* 2026-12-09 오류는 우리말로(errText) */ fnSrc('function axesFromFeedback(fb)'), fnSrc('function nvScore(o)'),
  fnSrc('async function sbAll(make, max)'), fnSrc('async function sbAllIn(make, col, ids, max)'),
  line(l => l.startsWith('const GW_AXES = ')), line(l => l.startsWith('const GW_SHORT = ')),
  obj('School'), obj('SchoolGrowth'),
  'this.School = School; this.SchoolGrowth = SchoolGrowth; this.sbAllIn = sbAllIn;',
].join('\n');

const D = 86400000, NOW = Date.now();
const iso = daysAgo => new Date(NOW - daysAgo * D).toISOString();
const mk = () => {
  const ctx = vm.createContext({ Promise, console, Set, Date, Math, JSON, Object, Array, String, Number, isFinite, setTimeout, clearTimeout,
    localStorage: { getItem: () => null, setItem() {} }, state: { currentUser: { id: 'me', role: 'staff', name: '담당' }, adminView: 'sch-growth' },
    FIELDS: [{ id: 'eng', name: '공학 기술' }, { id: 'biz', name: '경영' }], UNIV_DEPTS: { '공과대학': ['컴퓨터공학과'], '경영대학': ['경영학과'] },
    formatDateShort: s => String(s).slice(5, 10), showToast() {}, document: { getElementById: () => null }, window: { scrollTo() {} }, sb: null,
    SchoolTasks: { rpSec: () => '', csvRows: () => [] },   // 2026-12-07 보고서의 '연습 과제' 절은 test_practice_tasks.js [8]에서 봄 — 여기서는 빈 절로
    RecordComments: { rpSec: () => '', csvRows: () => [] } });   // 2026-12-08 '교직원 피드백' 절은 test_record_comments.js [11]에서 봄 — 여기서는 빈 절로
  vm.runInContext(src, ctx);
  return ctx;
};
// 학생 하나: recs는 load()처럼 최신이 먼저
const stu = (id, name, dept, college, recs) => ({ id, name, dept, college, role: 'student', created_at: iso(200), recs: recs.map(([rid, days, score, field]) => ({ id: rid, user_id: id, score, field_id: field || 'eng', field_name: '공학 기술', created_at: iso(days) })).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)) });
const tag = o => `좋아요.\n[리포트 B · ${Object.entries(o).filter(([k]) => k !== '전달력').map(([k, v]) => `${k} ${v}`).join(' · ')}]` + (o['전달력'] != null ? `\n[전달력 ${o['전달력']}점]` : '');

(async () => {
  console.log('[1] 계산');
  { const { SchoolGrowth: G } = mk();
    const S = [
      stu('a', '가', '컴퓨터공학과', '공과대학', [['a1', 20, 50], ['a2', 10, 60], ['a3', 2, 70]]),
      stu('b', '나', '경영학과', '경영대학', [['b1', 15, 80], ['b2', 5, 75]]),
      stu('c', '다', '컴퓨터공학과', '공과대학', [['c1', 5, 66]]),                      // 한 번만
      stu('d', '라', '', '', [['d1', 40, 90], ['d2', 9, 55], ['d3', 8, null], ['d4', 1, 58]]), // 기간 밖 1개 · 점수 없음 1개 · 학과 미입력
      stu('e', '마', '경영학과', '경영대학', []) ];
    G.ax = { a1: { '내용': 50, '구조': 40 }, a2: { '내용': 60, '전달력': 70 }, a3: { '내용': 80, '구조': 70, '전달력': 75 }, b1: { '내용': 70 }, b2: { '내용': 65 }, d2: {}, d4: {} };
    const R = G.calc(S, { s: new Date(NOW - 30 * D), e: new Date(NOW + 1000) });
    ok(R.act === 4 && R.n === 3 && R.one.length === 1 && R.one[0].id === 'c', `연습한 학생 4 · 비교 3 · 한 번만 1 (${R.act}/${R.n}/${R.one.length})`);
    const a = R.L.find(x => x.p.id === 'a'), d = R.L.find(x => x.p.id === 'd');
    ok(a.first === 50 && a.last === 70 && a.d === 20, 'a: 첫 50 → 마지막 70 (최신이 먼저 온 목록이어도 날짜순으로)');
    ok(d.first === 55 && d.last === 58 && d.n === 2, 'd: 기간 밖(40일 전)·점수 없는 연습은 빼고 55 → 58');
    ok(a.axd['구조'][0] === 40 && a.axd['구조'][1] === 70, 'a 구조: 잰 연습끼리 (가운데 연습엔 없음) 40 → 70');
    ok(a.axd['전달력'][0] === 70 && a.axd['전달력'][1] === 75, 'a 전달력: 첫 연습엔 없어 둘째 연습부터 70 → 75');
    ok(!('표정·시선' in a.axd), '한 번도 안 잰 역량은 비교에서 빠짐');
    const inh = R.axes.find(x => x.k === '내용');
    ok(inh.n === 2 && inh.f === 60 && inh.l === 73 && inh.d === 13, `내용 평균: (50+70)/2=60 → (80+65)/2=73 (${inh.f} → ${inh.l})`);
    ok(R.f === 62 && R.l === 68, `종합: (50+80+55)/3=62 → (70+75+58)/3=68 (${R.f} → ${R.l})`);
    ok(R.up === 2 && R.ups[0].p.id === 'a', '오른 학생 2명 · 가장 많이 오른 학생이 먼저');
    ok(R.flats.length === 0, '세 번 이상 연습한 학생 중 제자리 없음 (a는 +20)');
    ok(R.depts.some(g => g.d === '(학과 미입력)' && g.n === 1), '학과 미입력 학생은 (학과 미입력) 줄로');
    ok(R.wait === 0, '역량 점수를 모두 읽었으면 기다릴 기록 0');
    ok(R.low0 === 2 && R.lift === 1, `처음 60점 미만 2명 중 70점 이상 된 학생 1명 (${R.low0}/${R.lift})`);
    const R2 = G.calc(S, { s: new Date(NOW - 30 * D), e: new Date(NOW + 1000), dept: '경영학과' });
    ok(R2.n === 1 && R2.L[0].p.id === 'b', '학과 거르기');
    ok(G.calc(S, { s: new Date(NOW - 30 * D), e: new Date(NOW + 1000), dept: '(학과 미입력)' }).L.map(x => x.p.id).join() === 'd', '(학과 미입력) 줄을 눌러 거르면 학과 없는 학생만');
    ok(G.calc(S, { s: new Date(NOW - 30 * D), e: new Date(NOW + 1000), field: 'biz' }).act === 0, '분야 거르기 (해당 없음 → 0)');
    G.ax = {};
    ok(G.calc(S, { s: new Date(NOW - 30 * D), e: new Date(NOW + 1000) }).wait === 7, '역량 점수를 아직 안 읽었으면 기다릴 기록 수를 셈 (a3 + b2 + d2 = 7)');
    const F = [stu('f', '바', '경영학과', '경영대학', [['f1', 9, 70], ['f2', 6, 71], ['f3', 3, 60]])];
    ok(G.calc(F, { s: new Date(NOW - 30 * D), e: new Date(NOW + 1000) }).flats.length === 1, '세 번 이상 연습하고 2점 넘게 오르지 않음(내림 포함) → 제자리 목록');
    ok(G.calc([], { s: new Date(0), e: new Date(NOW) }).n === 0, '학생 없음 → 0 (멈추지 않음)');
  }

  console.log('[2] 답변 태그 → 기록별 역량 점수');
  { const { SchoolGrowth: G } = mk();
    const ans = [
      { record_id: 'r1', kind: 'main', feedback: tag({ '내용': 70, '구조': 60, '전달력': 80 }) },
      { record_id: 'r1', kind: 'main', feedback: tag({ '내용': 80, '구조': 70 }) },
      { record_id: 'r1', kind: 'followup', feedback: tag({ '내용': 10, '구조': 10 }) },
      { record_id: 'r2', kind: null, feedback: '태그 없는 피드백' } ];
    const nv = [{ id: 'r1', nonverbal: { frames: 100, frontPct: 90, downPct: 5, awayPct: 5, facePct: 95 } }, { id: 'r2', nonverbal: null }];
    const o = G.recAx(ans, nv, ['r1', 'r2', 'r3']);
    ok(o.r1['내용'] === 75 && o.r1['구조'] === 65, `본 질문만 평균 (꼬리질문 10점은 빠짐): 내용 ${o.r1['내용']} · 구조 ${o.r1['구조']}`);
    ok(o.r1['전달력'] === 80, '전달력 태그');
    ok(typeof o.r1['표정·시선'] === 'number' && o.r1['표정·시선'] > 80, `표정·시선 = nvScore (${o.r1['표정·시선']})`);
    ok(o.r2 && Object.keys(o.r2).length === 0 && o.r3 && Object.keys(o.r3).length === 0, '태그 없는 기록·답변 없는 기록도 {}로 남김 (다시 읽지 않게)');
  }

  console.log('[3] 서버 실패');
  const fakeSb = (opt) => {   // 질의 흉내: from(t).select().order()...in(col, ids).range(a, b)
    const calls = [];
    return { calls, from(t) { const q = { t, ids: [], select() { return q; }, order() { return q; }, in(c, ids) { q.ids = ids; return q; },
      range(a, b) { calls.push([t, q.ids.length, a]); return opt(t, q.ids, a, b, calls); } }; return q; } };
  };
  const answersFor = ids => ids.flatMap(id => Array.from({ length: 12 }, (_, i) => ({ record_id: id, kind: 'main', feedback: tag({ '내용': 60 + (i % 3), '구조': 50 }) })));
  const okRows = (t, ids, a, b) => Promise.resolve({ data: (t === 'interview_answers' ? answersFor(ids) : ids.map(id => ({ id, nonverbal: null }))).slice(a, b + 1), error: null });
  { const c = mk(); const G = c.SchoolGrowth; c.sb = fakeSb(okRows);
    const ids = Array.from({ length: 250 }, (_, i) => 'r' + i);
    const r = await G.loadNow(ids);
    ok(r === true && Object.keys(G.ax).length === 250 && !G.err && !G.partial, '기록 250개 (100개씩 3번) · 답변 3,000행 (1,000행 넘음) → 모두 읽음');
    ok(G.ax.r249 && G.ax.r249['내용'] === 61, `마지막 묶음의 마지막 기록까지 점수 계산 (${G.ax.r249 && G.ax.r249['내용']})`);
    ok(c.sb.calls.filter(x => x[0] === 'interview_answers').length === 5, '답변은 묶음마다 1,000행씩 나눠 받음 (1,200 → 2번 · 1,200 → 2번 · 600 → 1번)'); }
  { const c = mk(); const G = c.SchoolGrowth; c.sb = { from() { throw new Error('Failed to fetch'); } };
    const r = await G.loadNow(['x1']);
    ok(r === false && /인터넷 연결이 불안정/.test(G.err) && !('x1' in G.ax), '서버·인터넷 없음 → 우리말 오류를 남기고 기록은 읽은 것으로 치지 않음');
    ok(G.kick(['x1'], () => {}) === false, '오류가 남아 있으면 저절로 다시 읽지 않음 (화면이 계속 다시 그리며 돌지 않게)'); }
  { const c = mk(); const G = c.SchoolGrowth; c.sb = fakeSb(() => fail.rls());
    await G.loadNow(['x1']);
    ok(/권한이 없어/.test(G.err) && !('x1' in G.ax), '권한 없음 → 오류 표시(우리말) (빈 점수로 숨기지 않음)'); }
  { const c = mk(); const G = c.SchoolGrowth; let n = 0;
    c.sb = fakeSb((t, ids, a, b) => t === 'interview_answers' && ++n === 2 ? fail.network() : okRows(t, ids, a, b));
    const ids = Array.from({ length: 150 }, (_, i) => 'p' + i);
    await G.loadNow(ids);
    ok(!G.err && G.partial === true && G.ax.p0 && G.ax.p0['내용'] != null, '중간에 끊김 → 받은 만큼 쓰고 "일부 못 읽음" 표시'); }
  { const c = mk(); const G = c.SchoolGrowth;
    c.sb = fakeSb((t, ids, a, b) => t === 'interview_records' ? fail.rls() : okRows(t, ids, a, b));
    await G.loadNow(['q1']);
    ok(!G.err && G.partial === true && G.ax.q1['내용'] != null, '표정·시선 기록만 못 읽음 → 다른 역량은 그대로, "일부 못 읽음" 표시'); }
  { const c = mk(); const G = c.SchoolGrowth; let fetches = 0, then = 0;
    G.fetchAx = ids => { fetches++; return new Promise(r => setTimeout(() => r([{ data: answersFor(ids), error: null }, { data: [], error: null }]), 20)); };
    const a = G.kick(['k1', 'k2'], () => then++), b = G.kick(['k1', 'k2'], () => then++), c2 = G.kick(['k2', 'k3'], () => then++);
    await G._p; await new Promise(r => setTimeout(r, 0));
    ok(a === true && b === false && c2 === true && fetches === 2, `같은 기록을 두 번 읽지 않음 (읽는 중인 건 건너뜀, 새 기록만 더 읽음: 읽기 ${fetches}번)`);
    ok(G.ax.k1 && G.ax.k3 && G._fly.size === 0 && then === 2, '다 읽은 뒤 다시 그리기 · 읽는 중 표시 비움');
    ok(G.kick(['k1', 'k3'], () => then++) === false, '이미 읽은 기록 → 다시 읽지 않음'); }
  { const c = mk(); const G = c.SchoolGrowth; let n = 0;
    G.fetchAx = () => { n++; return Promise.reject(new Error('timeout')); };
    G.kick(['z1'], () => {}); await G._p; await new Promise(r => setTimeout(r, 0));
    ok(/응답이 늦어지고/.test(G.err) && G._fly.size === 0, '읽다가 오류 → 오류 표시 · 읽는 중 표시는 비움');
    G.err = ''; G.fetchAx = ids => { n++; return Promise.resolve([{ data: answersFor(ids), error: null }, { data: [], error: null }]); };
    G.kick(['z1'], () => {}); await G._p;
    ok(G.ax.z1 && n === 2, '"다시 불러오기"(오류 지움) → 다시 읽어 채움'); }

  console.log('[4] 화면·보고서·엑셀');
  { const c = mk(); const { School: S, SchoolGrowth: G } = c;
    G.fetchAx = () => new Promise(() => {});   // 답이 오지 않음
    const bad = '<img src=x onerror=alert(1)>';
    S.d = { students: [stu('s1', bad, '컴퓨터공학과', '공과대학', [['s1a', 20, 50], ['s1b', 3, 72]]), stu('s2', '나', '경영학과', '경영대학', [['s2a', 9, 60], ['s2b', 8, 61], ['s2c', 2, 59]])], recs: [], dbs: [] };
    S.d.recs = [].concat(...S.d.students.map(p => p.recs)); S.d.sMap = Object.fromEntries(S.d.students.map(p => [p.id, p])); S.d.pMap = S.d.sMap;
    G.per = 'd30'; S.view = 'growth';
    let h = ''; try { h = G.view(); } catch (e) { h = 'THROW ' + e.message; }
    ok(!/THROW/.test(h) && /불러오는 중/.test(h), '역량 점수가 아직 안 옴 → 멈추지 않고 "불러오는 중" + 종합 점수는 바로');
    ok(/50 → 72점|61 → 66점/.test(h) || /→ 66점/.test(h), '종합 점수 카드가 보임');
    ok(!h.includes(bad) && h.includes('&lt;img'), '학생 이름에 HTML이 섞여도 글자로만 보임');
    G.ax = { s1a: { '내용': 50 }, s1b: { '내용': 70 }, s2a: { '내용': 60 }, s2b: {}, s2c: { '내용': 58 } };
    h = G.view();
    ok(/sgw-db/.test(h) && /많이 자란 학생/.test(h) && /제자리인 학생/.test(h), '다 읽은 뒤: 역량 그림 · 많이 자란 · 제자리 목록');
    ok(/data-stu="s1"/.test(h) && /data-stu="s2"/.test(h), '학생 이름 목록에서 학생 상세로 갈 수 있음');
    G.err = '권한 없음'; G.ax = {};
    h = G.view();
    ok(/불러오지 못했어요/.test(h) && /data-sgwretry/.test(h) && !/불러오는 중/.test(h), '오류 → 알림 + 다시 불러오기 버튼 (계속 "불러오는 중"에 머물지 않음)');
    G.err = ''; G.ax = { s1a: { '내용': 50 }, s1b: { '내용': 70 }, s2a: { '내용': 60 }, s2b: {}, s2c: { '내용': 58 } };
    let rp = ''; try { S.rp = 'd30'; rp = S.rpBuild(); } catch (e) { rp = 'THROW ' + e.message; }
    ok(!/THROW/.test(rp) && /id="rp-growth"/.test(rp) && /역량별 처음 → 최근/.test(rp), `보고서에 '역량별 성장' 절 ${/THROW/.test(rp) ? rp : ''}`);
    ok(!rp.includes(bad), '보고서에도 이름 HTML이 그대로 들어가지 않음');
    const rows = G.csvRows(S.rpPeriod('d30'));
    ok(rows.some(r => r[0] === '역량' && r[1] === '처음') && rows.some(r => r[0] === bad), '엑셀: 역량 표 · 학생별 줄 (엑셀 칸은 글자 그대로)');
    G.ax = {}; G._fly = new Set(); G.err = 'x';
    ok(G.csvRows(S.rpPeriod('d30')).some(r => /다 불러오지 못했어요/.test(r[1] || '')), '엑셀: 역량 점수를 못 읽었으면 그렇다고 적음 (빈 칸으로 속이지 않음)');
    S.d.students = [];
    G.err = '';
    h = G.view(); rp = S.rpBuild();
    ok(/연습한 학생이 없어요/.test(h) && /비교할 수 없어요/.test(rp), '학생·연습이 없으면 안내 글 (멈추지 않음)'); }

  done();
})();
