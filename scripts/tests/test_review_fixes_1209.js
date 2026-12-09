// 실행: node scripts/tests/test_review_fixes_1209.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-09 남겨 둔 작은 문제 3가지 (사용자 "1~3번 모두 진행해줘")
//  [1] 관리자 › AI 사용 기록·지시문 감지 기록: 필터를 빨리 바꾸면 늦게 온 앞 결과가 지금 목록을 덮던 것 → 마지막에 부른 것만 씀 (AiLogAdmin.load·loadGuard)
//  [2] 관리자 › 음성 용어 '선택한 것 한꺼번에 넣기': 저장에 실패하면 버튼이 '넣는 중…'으로 멈추고 고른 것도 풀리던 것 → 되돌림 (SttAdmin.acceptSel)
//  [3] 서류(자기소개서·이력서)를 읽는 사이 다른 계정으로 바뀌면 앞 사람 서류가 새 계정에 저장되던 것 → 넣지 않음 (DocBox.upload 등 4곳)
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
  done();
})().catch(e => { console.error(e); process.exit(1); });
