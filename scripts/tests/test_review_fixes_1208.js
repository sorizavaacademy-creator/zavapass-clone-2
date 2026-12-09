// 실행: node scripts/tests/test_review_fixes_1208.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-08 코드 점검에서 찾아 고친 8가지 (사용자 "1~8번 모두 진행해")
//  [1] 면접 후기 결과 값: DB에 제한이 없어 학생이 함수를 직접 부르면 아무 글이나 들어감 → 꾸밈 이름에는 정해진 값만 (rrRes)
//  [2] 친구와 함께 연습(영상): 친구 쪽에서 오는 질문 번호를 숫자로만 (StudyHost.showQ)
//  [3] 학교 관리 '메모 남기기'·'공지 올리기': 저장하는 동안 버튼을 막음 (두 번 누르면 두 개)
//  [4] 같은 창에서 다른 학생이 들어오면 서류 함께 보기 동의·서류 불러옴 표시를 비움 (userScopeReset → DocBox)
//  [5] 학생 지난 기록 열기: 0.5초 넘으면 "여는 중" 알림 · 마지막에 누른 것만 · 그사이 다른 화면이면 열지 않음 (ResultView.openRecord)
//  [6] 교직원·관리자 기록 창: 마지막에 연 기록만 그림 · 목록·실력 변화로 바꿨으면 그리지 않음 · 한마디도 (openRecordDetailOld·RecordComments)
//  [7] 학교 관리: 처음 읽는 중에 메뉴를 눌러도 전체 읽기를 다시 시작하지 않음 · 늦게 끝난 앞 읽기·다른 계정 읽기는 쓰지 않음 (School.show·load)
//  [8] 면접관 사진·영상: 기본 이름이 없다고 이 기기에서 확인했으면 하루 동안 다시 찾지 않음 (Persona.loadMedia — 면접마다 400 오류 5건, 목록 권한과 상관없이 예전보다 나빠지지 않게)
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2] || 'index.html'); const L = APP.split('\n');
const { at, fnSrc } = finders(L);
const { ok, done } = checker();
const tick = () => new Promise(r => setImmediate(r));
const ticks = async (n = 6) => { for (let i = 0; i < n; i++) await tick(); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const line = p => L[at(p)];
/** 나중에 풀어 주는 약속: 서버가 늦게 답하는 것 흉내 */
const deferred = () => { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p, res, rej }; };
/** sb.from(…) 흉내: 부를 때마다 calls에 쌓이고, 직접 풀어 줄 때까지 기다림 */
function slowSb() {
  const calls = [];
  const from = table => { const d = deferred(); const q = Object.assign(d.p, { table, ops: [] });
    for (const k of ['select', 'eq', 'order', 'limit', 'in', 'is', 'gte', 'lt', 'range', 'maybeSingle', 'single', 'insert']) q[k] = (...a) => { q.ops.push([k, ...a]); return q; };
    calls.push(Object.assign(d, { table, q })); return q; };
  return { from, calls };
}

(async () => {
  console.log('[1] 면접 후기 결과 값은 정해진 것만 꾸밈 이름에 (학생 → 관리자 화면 HTML 실행 막기)');
  { const c = vm.createContext({});
    vm.runInContext(line(l => l.startsWith('const RR_RESULT = {')) + '\n' + line(l => l.startsWith('const rrRes = ')) + '\nthis.RR_RESULT = RR_RESULT; this.rrRes = rrRes;', c);
    const chipSrc = line(l => l.includes('resChip(r){')).trim().replace(/,\s*\/\/.*$/, '').replace(/,$/, '');
    vm.runInContext(`this.RA = { ${chipSrc} };`, c);
    const bad = 'x"><img src=x onerror=alert(1)>';
    ok(c.rrRes('pass') === 'pass' && c.rrRes('waiting') === 'waiting', '정해진 값은 그대로');
    ok(c.rrRes(bad) === '' && c.rrRes(null) === '' && c.rrRes('__proto__') === '' && c.rrRes('constructor') === '', '이상한 값·객체 속 이름은 빈 값');
    ok(!/<img/.test(c.RA.resChip(bad)) && c.RA.resChip(bad) === '<i class="ra-res "></i>', '관리자 목록 꼬리표에 HTML이 들어가지 않음');
    ok(c.RA.resChip('fail') === '<i class="ra-res fail">불합격</i>', '정상 값은 예전 모양');
    ok(!APP.includes('ra-res ${r.result}') && !APP.includes('c:r.result }') && /ra-res \$\{rrRes\(r\.result\)\}/.test(APP), '학생 서랍·전화 목록 꾸밈 이름도 rrRes');
    ok(!/RR_RESULT\[r\.result\]/.test(APP), '엑셀·전화 목록 글도 rrRes로 찾음 (객체 속 이름이 글로 새지 않음)');
  }

  console.log('[2] 친구와 함께 연습(영상): 친구 쪽 질문 번호는 숫자로만');
  { const src = fnSrc('showQ(i, n, text){'); const q = { innerHTML: 'before' };
    const c = vm.createContext({ document: { getElementById: id => id === 'sv-q' ? q : null }, escapeHtml: esc, Math, Number, isFinite });
    vm.runInContext(`this.H = { ${src} };`, c);
    c.H.showQ('<img src=x onerror=alert(1)>', 3, 'q'); ok(q.innerHTML === 'before', '번호가 글이면 무시(그리지 않음)');
    c.H.showQ(1, '<img src=x onerror=alert(1)>', '<b>질문</b>'); ok(!/<img|<b>/.test(q.innerHTML) && /질문 2 \/ \?/.test(q.innerHTML) && /&lt;b&gt;/.test(q.innerHTML), '전체 개수가 글이면 "?" · 질문 글은 글자로');
    c.H.showQ(2, 10, '지원 동기'); ok(/질문 3 \/ 10/.test(q.innerHTML) && /지원 동기/.test(q.innerHTML), '정상 번호는 예전 그대로');
    c.H.showQ('4', '9', 'x'); ok(/질문 5 \/ 9/.test(q.innerHTML), '글자 숫자도 숫자로 셈 (예전엔 "41"처럼 붙음)');
    c.H.showQ(-1); ok(/질문 끝/.test(q.innerHTML), '끝 신호는 예전 그대로');
  }

  console.log('[3] 메모 남기기·공지 올리기: 저장하는 동안 버튼을 막음 · 실패하면 다시 누를 수 있음');
  { const mk = () => { const els = { 'schl-note': { value: '상담 메모' }, 'schl-nt-t': { value: '공지' }, 'schl-nt-b': { value: '본문' }, 'schl-nt-e': { value: '' } };
      const btn = { note: { disabled: false }, nt: { disabled: false } }, toasts = [], sb = slowSb();
      const c = vm.createContext({ console, Date, Promise, state: { currentUser: { id: 'staff1' } }, sb, showToast: (m, k) => toasts.push([m, k]), friendlyErr: e => (e && e.message) || '', Activity: { log() {} },
        document: { querySelector: s => /data-noteadd/.test(s) ? btn.note : /data-ntadd/.test(s) ? btn.nt : null } });
      vm.runInContext(`this.S = { G(id){ return this._els[id]; }, loadNotes(){ this._ln = (this._ln || 0) + 1; }, loadTalk(){ this._lt = (this._lt || 0) + 1; },\n${fnSrc('async addNote(p){')}\n${fnSrc('async addNotice(){')} };`, c);
      c.S._els = els; return { S: c.S, els, btn, toasts, sb }; };
    { const t = mk(); const p1 = t.S.addNote({ id: 's1' }); const p2 = t.S.addNote({ id: 's1' }); await tick();
      ok(t.sb.calls.length === 1, `메모를 두 번 눌러도 한 번만 보냄 (${t.sb.calls.length})`); ok(t.btn.note.disabled === true, '저장하는 동안 버튼이 막힘');
      t.sb.calls[0].res({ data: null, error: null }); await p1; await p2;
      ok(t.btn.note.disabled === false && t.els['schl-note'].value === '' && t.S._ln === 1, '저장 뒤 버튼 풀림·칸 비움·목록 다시 읽기'); }
    { const t = mk(); const p = t.S.addNote({ id: 's1' }); await tick(); t.sb.calls[0].res({ data: null, error: { code: '42501', message: 'rls' } }); await p;
      ok(t.btn.note.disabled === false && t.els['schl-note'].value === '상담 메모' && t.toasts.some(x => /남기지 못했어요/.test(x[0])), '권한 없음: 버튼 풀림·쓴 글 그대로·알림'); }
    { const t = mk(); const p = t.S.addNote({ id: 's1' }); await tick(); t.sb.calls[0].rej(new TypeError('Failed to fetch')); let threw = false; try { await p; } catch (_) { threw = true; }
      ok(!threw && t.btn.note.disabled === false && t.toasts.some(x => /남기지 못했어요/.test(x[0])), '인터넷 끊김(던짐): 멈추지 않고 버튼 풀림·알림'); }
    { const t = mk(); t.els['schl-note'].value = '  '; await t.S.addNote({ id: 's1' }); ok(t.sb.calls.length === 0 && t.btn.note.disabled === false, '빈 메모는 보내지 않고 버튼도 그대로'); }
    { const t = mk(); const p1 = t.S.addNotice(), p2 = t.S.addNotice(); await tick();
      ok(t.sb.calls.length === 1 && t.btn.nt.disabled === true, '공지를 두 번 눌러도 한 번만 · 그동안 버튼 막힘');
      t.sb.calls[0].res({ data: null, error: null }); await p1; await p2; ok(t.btn.nt.disabled === false && t.els['schl-nt-t'].value === '' && t.S._lt === 1, '올린 뒤 버튼 풀림·칸 비움'); }
    { const t = mk(); const p = t.S.addNotice(); await tick(); t.sb.calls[0].rej(new TypeError('Failed to fetch')); await p;
      ok(t.btn.nt.disabled === false && t.els['schl-nt-t'].value === '공지' && t.toasts.some(x => /올리지 못했어요/.test(x[0])), '공지 인터넷 끊김: 버튼 풀림·쓴 글 그대로'); }
  }

  console.log('[4] 같은 창에서 다른 학생이 들어오면 서류 함께 보기 동의·불러옴 표시를 비움');
  { const DocBox = { _loaded: true, share: true, busy: 'resume', msg: 'x' };
    const c = vm.createContext({ DocBox, PrepSync: {}, StartFlow: {}, Inbody: {}, clearTimeout() {}, document: { getElementById: () => ({ classList: { remove() {} } }) } });
    vm.runInContext(fnSrc('function userScopeReset(nextUid){') + '\nthis.reset = userScopeReset;', c);
    c.reset('A'); DocBox._loaded = true; DocBox.share = true;
    c.reset('A'); ok(DocBox._loaded === true && DocBox.share === true, '같은 학생이 다시 들어오면 그대로');
    c.reset('B'); ok(DocBox._loaded === false && DocBox.share === null && DocBox.busy === '' && DocBox.msg === null, '다른 학생이면 동의·불러옴 표시를 비움');
    // 읽는 사이 다른 학생으로 바뀌면 앞 학생 동의를 넣지 않음
    const sb = slowSb(), st = { currentUser: { id: 'A' } }, box = { checked: false };
    const c2 = vm.createContext({ console, state: st, sb, document: { getElementById: id => id === 'fl-doc-share' ? box : null } });
    vm.runInContext(`this.D = { share:null, ${fnSrc('async loadShare(){')} };`, c2);
    const p = c2.D.loadShare(); await tick(); st.currentUser = { id: 'B' }; sb.calls[0].res({ data: { share_staff: true }, error: null }); await p;
    ok(c2.D.share === null && box.checked === false, '읽는 사이 다른 학생으로 바뀌면 앞 학생 동의를 넣지 않음');
    const p2 = c2.D.loadShare(); await tick(); sb.calls[1].res({ data: { share_staff: true }, error: null }); await p2; ok(c2.D.share === true && box.checked === true, '같은 학생이면 예전 그대로');
  }

  console.log('[5] 학생 지난 기록 열기: "여는 중" 알림 · 마지막에 누른 것만 · 다른 화면으로 가면 열지 않음');
  { const mk = () => { const sb = slowSb(), toasts = [], timers = [], shown = [], st = { currentUser: { id: 'u1' } }; let active = 'screen-dashboard';
      const c = vm.createContext({ console, Promise, state: st, sb, showToast: m => toasts.push(m), showScreen: id => shown.push(id),
        setTimeout: (f, ms) => { const t = { f, ms, dead: false }; timers.push(t); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].dead = true; },
        AeReport: { load: () => Promise.resolve() }, document: { querySelector: s => s === '.screen.active' ? { id: active } : null, getElementById: () => null } });
      // 그리는 부분 앞까지만 씀: 기록을 다 받았으면 'PAINT'를 돌려줌
      const src = fnSrc('  async openRecord(id, fromList){').split('\n'); const cut = src.findIndex(x => x.includes('const KEY = Object.fromEntries'));
      vm.runInContext(`this.RV = { ${src.slice(0, cut).join('\n')}\n return 'PAINT'; } };`, c);
      return { RV: c.RV, sb, toasts, timers, shown, st, go: id => { active = id; } }; };
    const recOf = id => ({ data: { id, user_id: 'u1' }, error: null }), ansOf = () => ({ data: [{ question_index: 0 }], error: null });
    { const t = mk(); const pA = t.RV.openRecord('A'); await tick(); const pB = t.RV.openRecord('B'); await tick();
      t.sb.calls[2].res(recOf('B')); t.sb.calls[3].res(ansOf()); const rB = await pB;
      t.sb.calls[0].res(recOf('A')); t.sb.calls[1].res(ansOf()); const rA = await pA;
      ok(rB === 'PAINT' && rA === true, `늦게 온 먼저 누른 기록은 그리지 않음(예전 창도 안 엶) (A=${rA}, B=${rB})`); }
    { const t = mk(); const pA = t.RV.openRecord('A'); await tick(); t.go('screen-interview'); t.sb.calls[0].res(recOf('A')); t.sb.calls[1].res(ansOf());
      ok(await pA === true, '기다리는 사이 다른 화면으로 가면 결과 화면으로 끌고 오지 않음'); }
    { const t = mk(); const pA = t.RV.openRecord('A'); await tick(); t.st.currentUser = { id: 'u2' }; t.sb.calls[0].res(recOf('A')); t.sb.calls[1].res(ansOf());
      ok(await pA === true, '기다리는 사이 다른 계정이면 열지 않음'); }
    { const t = mk(); const pA = t.RV.openRecord('A'); await tick(); const tm = t.timers.find(x => x.ms === 500);
      ok(tm && !tm.dead, '0.5초 알림을 걸어 둠'); tm.f(); ok(t.toasts.some(m => /여는 중/.test(m)), '0.5초 넘으면 "여는 중" 알림');
      t.sb.calls[0].res(recOf('A')); t.sb.calls[1].res(ansOf()); await pA; ok(tm.dead, '받으면 알림 시계를 끔'); }
    { const t = mk(); const pA = t.RV.openRecord('A'); await tick(); t.sb.calls[0].res(recOf('A')); t.sb.calls[1].res(ansOf()); await pA;
      ok(!t.toasts.length && t.timers.find(x => x.ms === 500).dead, '빨리 오면 알림 없음'); }
    { const t = mk(); const pA = t.RV.openRecord('A'); await tick(); t.sb.calls[0].rej(new TypeError('Failed to fetch')); t.sb.calls[1].res(ansOf()); let threw = false; try { await pA; } catch (_) { threw = true; }
      ok(threw && t.timers.find(x => x.ms === 500).dead, '인터넷 끊김: 알림 시계를 끄고 예전처럼 던짐(부른 곳이 예전 창으로)'); }
    { const t = mk(); const pA = t.RV.openRecord('A'); await tick(); t.sb.calls[0].res({ data: null, error: null }); t.sb.calls[1].res({ data: [], error: null });
      ok(await pA === false, '기록이 없으면 예전처럼 false (예전 창)'); }
  }

  console.log('[6] 교직원·관리자 기록 창: 마지막에 연 기록만 · 목록으로 바꿨으면 그리지 않음 · 한마디도');
  { const mk = () => { const sb = slowSb(), els = {}, mounts = [];
      const el = id => (els[id] = els[id] || { id, textContent: '', innerHTML: '', style: {}, dataset: {}, classList: { _on: false, add() { this._on = true; }, remove() { this._on = false; }, contains() { return this._on; } } });
      const st = { currentUser: { id: 'staff1', isAdmin: true }, historyRecords: [], recordViewOther: true };
      const c = vm.createContext({ friendlyErr: e => String((e && e.message) || e), console, Promise, String, state: st, sb, escapeHtml: esc, durText: x => x, setReviewMiniHtml: () => '', nonverbalMiniHtml: () => '',
        RecordPdf: { nameOf: () => 'n', ctx: null }, RecordComments: { mountStaff: (b, rid) => mounts.push(rid), mountStudent: (b, rid) => mounts.push(rid) },
        document: { getElementById: el } });
      vm.runInContext(fnSrc('async function openRecordDetailOld(recordId, fromList){') + '\nthis.open = openRecordDetailOld;', c);
      return { open: c.open, sb, el, els, mounts, st }; };
    { const t = mk(); const pA = t.open('A'); await tick(); t.st.recordViewOther = true; const pB = t.open('B'); await tick();
      t.sb.calls[0].res({ data: [{ question_index: 0, answer_text: 'A의 답' }], error: null }); t.sb.calls[1].res({ data: null, error: null }); await pA;
      ok(/불러오는 중/.test(t.els['record-modal-body'].innerHTML) && !t.mounts.length, '늦게 온 A의 답을 B 창에 그리지 않음·한마디 칸도 안 붙임');
      t.sb.calls[2].res({ data: null, error: { message: 'B 오류' } }); t.sb.calls[3].res({ data: null, error: null }); await pB;
      ok(/B 오류/.test(t.els['record-modal-body'].innerHTML), 'B는 예전처럼 그림'); }
    { const t = mk(); const pA = t.open('A'); await tick(); delete t.els['record-modal-body'].dataset.rid; t.els['record-modal-body'].innerHTML = '목록';   // openAllHistory 흉내
      t.sb.calls[0].res({ data: [], error: null }); t.sb.calls[1].res({ data: null, error: null }); await pA; ok(t.els['record-modal-body'].innerHTML === '목록', '목록으로 돌아갔으면 늦게 온 기록이 목록을 덮지 않음'); }
    { const t = mk(); const pA = t.open('A'); await tick(); t.els['modal-record'].classList.remove(); t.sb.calls[0].res({ data: [], error: null }); t.sb.calls[1].res({ data: null, error: null }); await pA;
      ok(/불러오는 중/.test(t.els['record-modal-body'].innerHTML), '창을 닫았으면 그리지 않음'); }
    { const t = mk(); const pA = t.open('A'); await tick(); t.sb.calls[0].res({ data: [], error: null }); t.sb.calls[1].res({ data: null, error: null }); await pA;
      ok(/저장된 답변이 없어요/.test(t.els['record-modal-body'].innerHTML) && t.els['record-modal-body'].dataset.rid === 'A', '혼자 열면 예전 그대로(기록 번호를 본문에 적음)'); }
    ok(/delete document\.getElementById\('record-modal-body'\)\.dataset\.rid;/.test(APP) && APP.includes("const body = document.getElementById('record-modal-body'); delete body.dataset.rid;"), '목록·실력 변화를 그릴 때 기록 번호를 지움');
    // 한마디(학생): 기록 창 본문이 다른 기록이면 붙이지 않음
    { const host = { id: 'record-modal-body', isConnected: true, dataset: { rid: 'A' }, querySelector: () => null, appended: 0, appendChild() { this.appended++; } };
      const lst = deferred();
      const c = vm.createContext({ console, String, state: { currentUser: { id: 'u1' } }, document: { createElement: () => ({ setAttribute() {}, querySelectorAll: () => [], set innerHTML(v) {} }) } });
      vm.runInContext(`this.RC = { list(){ return this._l; }, retryQs(){ return {}; }, item(){ return ''; }, markSeen(){}, homeHide(){}, seenServer(){}, retry(){},\n${fnSrc('async mountStudent(host, rid){')} };`, c);
      c.RC._l = lst.p; const p = c.RC.mountStudent(host, 'A'); host.dataset.rid = 'B'; lst.res({ data: [{ id: 1, student_id: 'u1' }], error: null }); await p;
      ok(host.appended === 0, '학생 한마디: 그사이 다른 기록을 열었으면 붙이지 않음');
      const lst2 = deferred(); c.RC._l = lst2.p; const p2 = c.RC.mountStudent(host, 'B'); lst2.res({ data: [{ id: 1, student_id: 'u1' }], error: null }); await p2; ok(host.appended === 1, '같은 기록이면 예전처럼 붙임');
      const other = Object.assign({}, host, { id: 'zv-host', dataset: {}, appended: 0 }); const lst3 = deferred(); c.RC._l = lst3.p; const p3 = c.RC.mountStudent(other, 'A'); lst3.res({ data: [{ id: 1, student_id: 'u1' }], error: null }); await p3;
      ok(other.appended === 1, '다른 자리(새 결과 화면 등)는 예전 그대로'); }
    ok(APP.includes("if(!box.isConnected || (host.id === 'record-modal-body' && host.dataset.rid !== String(rid))) return;"), '교직원 한마디 칸도 같은 확인');
  }

  console.log('[7] 학교 관리: 처음 읽는 중에 메뉴를 눌러도 다시 읽지 않음 · 늦게 끝난 앞 읽기·다른 계정 읽기는 쓰지 않음');
  { const st = { currentUser: { id: 'staff1' } }; let loads = [];
    const warns = []; const c = vm.createContext({ console: { warn: (...a) => warns.push(a.join(' ')) }, Promise, state: st });
    vm.runInContext(`this.S = { STALE: 15 * 60000, d:null, view:'', closeStudent(){}, paintNav(){}, render(){ this.rendered = (this.rendered || 0) + 1; }, load(){ const d = this._mk(); return d.p; },\n${line(l => l.includes('  show(sub){ if(this.d && !this._ldP'))}
};`, c);
    c.S._mk = () => { const d = deferred(); loads.push(d); return d; };
    c.S.show('overview'); c.S.show('students'); c.S.show('records'); await tick();
    ok(loads.length === 1 && c.S.view === 'records', `읽는 중에 메뉴를 세 번 눌러도 한 번만 읽음 · 마지막 고른 화면 (${loads.length})`);
    st.currentUser = { id: 'staff2' }; c.S.show('overview'); await tick(); ok(loads.length === 2, '그사이 다른 계정이면 새로 읽음');
    loads[0].res(); loads[1].res(); await ticks();
    c.S.show('overview'); await tick(); ok(loads.length === 3, '다 읽고도 자료가 없으면(실패) 다음에 다시 읽음');
    loads[2].rej(new Error('x')); await ticks(); c.S.show('overview'); await tick(); ok(loads.length === 4 && warns.some(w => /학교 관리 불러오기/.test(w)), '읽다 오류가 나도 막히지 않고(콘솔 경고만) 다음에 다시 읽음');
    c.S.d = {}; c.S.show('students'); await tick(); ok(loads.length === 4 && c.S.rendered === 1, '자료가 있으면 예전처럼 그리기만');
    ok(/async load\(\)\{\n    const seq = this\._ldSeq = \(this\._ldSeq \|\| 0\) \+ 1, uid = \(state\.currentUser \|\| \{\}\)\.id;/.test(APP) && APP.includes("if(seq !== this._ldSeq || (state.currentUser || {}).id !== uid) return;"), 'load: 마지막 읽기·같은 계정일 때만 자료를 씀');
  }

  console.log('[8] 면접관 사진·영상: 기본 이름이 없다고 이 기기에서 확인했으면 하루 동안 다시 찾지 않음 (목록 권한과 상관없이 예전보다 나빠지지 않음)');
  { const mk = (list, o = {}) => { const store = o.store || {}; const img = { style: {} }, box = { cls: new Set(), classList: { add(k) { box.cls.add(k); }, remove(k) { box.cls.delete(k); } } }, srcs = [];
      const vid = k => { const v = { style: {}, load() {}, play: () => Promise.resolve() }; Object.defineProperty(v, 'src', { set(x) { srcs.push(k + ':' + x); v._src = x; } }); return v; };
      const vids = { idle: vid('idle'), talk: vid('talk') };
      Object.defineProperty(img, 'src', { set(v) { srcs.push('img:' + v); img._src = v; }, get() { return img._src || ''; } });
      const ls = o.lsThrow ? { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); } } : { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
      const c = vm.createContext({ console: { warn() {} }, SUPABASE_URL: 'https://x.supabase.co', encodeURIComponent, JSON, Date: o.Date || Date, localStorage: ls, sb: { storage: { from: () => ({ list }) } },
        document: { getElementById: id => id === 'pz-photo' ? img : id === 'pz' ? box : id === 'pz-vid-idle' ? vids.idle : id === 'pz-vid-talk' ? vids.talk : null } });
      vm.runInContext(`this.P = { _mediaLoaded:false, ${fnSrc('async loadMedia(){')} };`, c);
      /** 서버에 파일이 없음: 사진은 실패를 차례로, 영상도 실패 */
      const failAll = () => { for (let n = 0; n < 10 && img.onerror && /photo\./.test(img._src || ''); n++) { const before = img._src; img.onerror(); if (img._src === before) break; } for (const k of ['idle', 'talk']) if (vids[k]._src && vids[k].onerror) vids[k].onerror(); };
      return { P: c.P, img, box, srcs, store, failAll, vids }; };
    const empty = async () => ({ data: [], error: null });
    // 첫 면접: 예전처럼 기본 이름을 찾아봄(목록이 비어도 권한이 없어 빈 것일 수 있음) → 없으면 기기에 기억
    const t1 = mk(empty); await t1.P.loadMedia(); t1.failAll();
    ok(t1.srcs.filter(x => /^img:.*photo\.(jpg|png|jpeg)$/.test(x)).length === 3 && t1.srcs.some(x => /^idle:.*idle\.mp4$/.test(x)) && t1.srcs.some(x => /^talk:.*talk\.mp4$/.test(x)), '첫 면접: 예전처럼 기본 이름(사진 3·영상 2)을 찾아봄');
    ok(t1.img.style.display === 'none' && !t1.box.cls.has('has-photo'), '없으면 실루엣 (예전 그대로)');
    const miss = JSON.parse(t1.store.zp_pz_miss || '{}'); ok(miss.photo && miss.idle && miss.talk, '없다는 것을 이 기기에 기억 (사진·영상 따로)');
    // 같은 기기 다음 면접: 하나도 부르지 않음
    const t2 = mk(empty, { store: t1.store }); await t2.P.loadMedia(); ok(t2.srcs.length === 0, `하루 안 다음 면접: 없는 파일을 다시 부르지 않음 (${t2.srcs.join(',')})`);
    ok(t2.img.style.display === 'none', '그때도 실루엣');
    // 하루가 지나면 다시 찾아봄 (그사이 관리자가 올렸을 수 있음)
    const later = { now: () => Date.now() + 86400000 + 1000 }; const D2 = function () {}; D2.now = later.now;
    const t3 = mk(empty, { store: Object.assign({}, t1.store), Date: D2 }); await t3.P.loadMedia(); ok(t3.srcs.filter(x => /^img:/.test(x)).length === 1 && t3.srcs.some(x => /idle\.mp4$/.test(x)), '하루가 지나면 다시 기본 이름을 찾아봄');
    // 목록에 파일이 있으면 기억과 상관없이 그 파일을 씀 (예전 그대로)
    const t4 = mk(async () => ({ data: [{ name: 'photo.png', updated_at: 't1' }, { name: 'talk.mp4', updated_at: 't2' }], error: null }), { store: Object.assign({}, t1.store) }); await t4.P.loadMedia();
    ok(/^img:.*photo\.png\?v=t1$/.test(t4.srcs[0]) && t4.srcs.some(x => /^talk:.*talk\.mp4\?v=t2$/.test(x)) && !t4.srcs.some(x => /^idle:/.test(x)), '목록에 있는 파일은 기억과 상관없이 씀 · 없다고 기억한 듣는 영상은 안 부름');
    t4.img.onload(); t4.vids.talk.onloadeddata(); const m4 = JSON.parse(t4.store.zp_pz_miss || '{}'); ok(!m4.photo && !m4.talk && m4.idle, '불러오면 그 기억을 지움');
    // 목록 권한이 없어 빈 목록이지만 기본 이름 파일은 있는 곳(운영일 수 있음): 예전처럼 보임
    const t5 = mk(empty); await t5.P.loadMedia(); t5.img.onload(); t5.vids.idle.onloadeddata();
    ok(t5.box.cls.has('has-photo') && t5.box.cls.has('has-idle') && !JSON.parse(t5.store.zp_pz_miss || '{}').photo, '목록 권한이 없어도 기본 이름 파일이 있으면 예전처럼 보임');
    // 목록 부르기가 실패·던짐: 예전처럼 기본 이름
    const t6 = mk(async () => { throw new TypeError('Failed to fetch'); }); await t6.P.loadMedia(); ok(t6.srcs.some(x => /photo\.jpg$/.test(x)), '목록 부르기가 던져도 기본 이름으로');
    // 기기에 저장할 수 없음(사생활 보호 모드): 오류 없이 예전처럼
    const t7 = mk(empty, { lsThrow: true }); let threw = false; try { await t7.P.loadMedia(); t7.failAll(); } catch (_) { threw = true; }
    ok(!threw && t7.srcs.filter(x => /^img:/.test(x)).length === 3 && t7.img.style.display === 'none', '기기에 저장할 수 없으면 오류 없이 예전처럼(매번 찾아봄)');
    // 기기 값이 깨짐
    const t8 = mk(empty, { store: { zp_pz_miss: '{깨짐' } }); let threw8 = false; try { await t8.P.loadMedia(); } catch (_) { threw8 = true; } ok(!threw8 && t8.srcs.some(x => /photo\.jpg$/.test(x)), '기기 값이 깨져도 오류 없이 예전처럼');
  }
  done();
})().catch(e => { console.error(e); process.exitCode = 1; });
