// 실행: node scripts/tests/test_record_comments.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-08 DEV-04 2단계: 교직원 한마디 (js/05 끝 RecordComments, 표 record_comments = supabase/clone/050)
//  [1] 교직원 기록 창: 표 없음(050 전)이면 안 보임 · 못 읽음 · 내 기록/주인 모름이면 쓰는 칸 없음 · 창이 닫힌 뒤 늦은 결과 버림 · HTML은 글자로만
//  [2] 남기기: 빈 글 · 권한 없음(42501) · 인터넷 끊김 · 표 없음 → 적은 것 그대로 · 두 번 누름 · 500자 · 보낸 줄
//  [3] 지우기: 확인 창 없음 · 실패 · 0행(남의 것) · 성공
//  [4] 학생: 내 한마디만 · 없음/실패면 아무것도 · 두 번 불려도 하나 · 본 것 기억(계정별·깨진 값·300개)
//  [5] 학생 홈 알림: 학생만 · 표 없음/실패면 없음 · 안 본 것만 · 늦은 결과 버림 · 보러 가기
//  [6] 이어 붙인 자리: js/03·05·09 한 줄씩 try로
//  [8] 2026-12-08 한마디 고치기(051): 051 전엔 버튼 없음 · 내 것만 · 취소 · 빈 글·안 바뀜은 안 보냄 · 권한 없음·0행·끊김·던짐 → 고친 글 그대로 · 두 번 누름 · 글만 보냄 · 창 닫힘 · 학생은 "고침"만
//  [10] 2026-12-08 한마디 읽음(052): 교직원 기록 창 '읽음/아직 안 읽음' · 학생이 읽으면 서버 표시(안 읽은 것만, 실패해도 멈추지 않음) · 다른 기기에서 읽었으면 알림 없음 · 못 적은 것 다시 적기 · 학교 관리 학생 상세 목록
//  [11] 2026-12-08 이용 보고서 '교직원 피드백' 절: 기간 숫자(남긴 한마디·받은 학생·읽음·받은 뒤 다시 연습·점수) · 학교 관리에 보이는 학생만 · 표 없음이면 절 없음 · 못 읽음·일부만 · 늦은 결과 버림 · 엑셀 줄
//  [12] 2026-12-08 한마디 틀(자주 쓰는 문장): 교직원 쓰는 칸에만 · 커서 자리에 띄어 넣기 · 안 눌렀으면 끝에 · 같은 문장 두 번 안 넣음 · 500자 넘으면 알림 · 서버에 안 보냄 · 펼친 채 다시 그림 · HTML 글자로
//  [13] 2026-12-08 한마디 뒤 다시 연습했는지: 질문 한마디만 · 한마디 뒤 기록에서 같은 질문(띄어쓰기 무시·꼬리질문 빼기) · 첫 기록 점수와 처음 점수 · 몇 번 · 아직 안 함 · 모르면 안 보임 · 다른 학생 것 빼기 · 못 읽으면 null(예전 그대로) · 1,000행 넘음 · 창이 닫히면 안 붙임 · 다시 그려도 보임 · HTML 글자로
//  [14] 2026-12-08 한마디 틀 내 문장: 더하기(빈 글·같은 문장·120자·12개) · 지우기(확인 창 없음) · 계정별·이 기기에만 · 깨진 값 · 저장 실패 알림 · HTML 글자로 · 서버에 안 보냄
//  [9] 2026-12-08 한마디에서 이 질문 다시 연습: 질문에 남긴 것만(꼬리질문 빼고) · 그 질문 하나로 복습 면접 · 질문 글 못 읽으면 버튼만 없음 · 교직원 화면엔 없음
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2] || 'index.html'), L = APP.split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();
const SRC = [fnSrc('function escapeHtml(s)'), fnSrc('function friendlyErr(e){'), L.find(l => l.startsWith('function errText(')) /* 2026-12-09 오류는 우리말로(errText) */, fnSrc('async function sbAll(make, max)'), fnSrc('async function sbAllIn(make, col, ids, max)'), obj('RecordComments'),'this.RecordComments = RecordComments;'].join('\n');

/** 아주 작은 가짜 화면 요소: innerHTML을 넣으면 그 안의 버튼·칸을 찾을 수 있게 만듦 */
function el(tag = 'div') {
  const e = { tag, children: [], className: '', attrs: {}, hidden: false, isConnected: true, parent: null, _html: '', _ctl: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { c.parent = this; c.isConnected = this.isConnected; this.children.push(c); return c; },
    insertAdjacentHTML(_, h) { const m = h.match(/id="([^"]+)"/); const c = el('section'); c.id = m && m[1]; c.hidden = /\shidden[\s>]/.test(h); this.children.unshift(c); c.parent = this; },
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); this.isConnected = false; },
    find(p) { for (const c of this.children) { if (p(c)) return c; const r = c.find(p); if (r) return r; } return null; },
    querySelector(sel) { if (sel === '.rc-student') return this.find(c => /\brc-student\b/.test(c.className)); return this._ctl[sel] || null; },
    querySelectorAll(sel) { return sel === '[data-rcdel]' ? (this._ctl.dels || []) : sel === '[data-rcedit]' ? (this._ctl.edits || []) : sel === '[data-rcretry]' ? (this._ctl.retries || []) : sel === '[data-rcrec]' ? (this._ctl.recs || []) : []; },
    get innerHTML() { return this._html; },
    set innerHTML(h) { this._html = h; const ctl = {};
      if (/data-rcadd/.test(h)) ctl['[data-rcadd]'] = { disabled: false, textContent: '' };
      const ta = h.match(/<textarea data-rcbody[^>]*>([\s\S]*?)<\/textarea>/); if (ta) ctl['[data-rcbody]'] = { value: ta[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&') };
      if (/data-rcq/.test(h)) { const sel = h.match(/<option value="([^"]*)" selected>/); ctl['[data-rcq]'] = { value: sel ? sel[1] : '' }; }
      const g = h.match(/data-rcgo="([^"]*)"/); if (g) ctl['[data-rcgo]'] = { dataset: { rcgo: g[1] } };
      ctl.dels = [...h.matchAll(/data-rcdel="([^"]*)"/g)].map(m => ({ dataset: { rcdel: m[1] } }));
      // 2026-12-08 한마디 고치기: 고치기 버튼들 · 고치는 칸 · 저장 · 취소
      ctl.recs = [...h.matchAll(/data-rcrec="([^"]*)"/g)].map(m => ({ dataset: { rcrec: m[1] } }));   // 2026-12-08 학교 관리 학생 상세
      ctl.retries = [...h.matchAll(/data-rcretry="([^"]*)"/g)].map(m => ({ dataset: { rcretry: m[1] } }));   // 2026-12-08 이 질문 다시 연습하기
      ctl.edits = [...h.matchAll(/data-rcedit="([^"]*)"/g)].map(m => ({ dataset: { rcedit: m[1] } }));
      const et = h.match(/<textarea data-rcebody="([^"]*)"[^>]*>([\s\S]*?)<\/textarea>/); if (et) ctl['[data-rcebody]'] = { value: et[2].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'), dataset: { rcebody: et[1] }, focus() { this.focused = true; } };
      const sv = h.match(/data-rcsave="([^"]*)"/); if (sv) ctl['[data-rcsave]'] = { dataset: { rcsave: sv[1] }, disabled: false, textContent: '' };
      if (/data-rccancel/.test(h)) ctl['[data-rccancel]'] = {};
      this._ctl = ctl; } };
  return e;
}
/** 가짜 supabase: 표·사슬을 남기고 handler(q)의 값을 돌려줌 */
function fakeSb(handler) {
  const calls = [];
  const mkq = table => { const q = { table, ops: [] }; calls.push(q);
    const p = new Proxy({}, { get(_, k) { if (k === 'then') { const r = Promise.resolve().then(() => handler(q)); return r.then.bind(r); } return (...a) => { q.ops.push([k, ...a]); return p; }; } });
    return p; };
  const rpc = (name, args) => { const q = { table: 'rpc:' + name, ops: [['rpc', args]] }; calls.push(q); return Promise.resolve().then(() => handler(q)); };   // 2026-12-08 읽음 표시 함수
  return { from: mkq, rpc, calls };
}
const has = (q, k) => q.ops.some(o => o[0] === k);
const arg = (q, k) => (q.ops.find(o => o[0] === k) || [])[1];
const MISSING = { code: 'PGRST205', message: "Could not find the table 'public.record_comments' in the schema cache" };

function mk(o = {}) {
  const out = { toasts: [], opened: [], logs: [], flows: [], screens: [], modal: { classList: { removed: [], remove(c) { this.removed.push(c); } } } }, store = new Map(Object.entries(o.ls || {}));
  const home = el('main'); home.id = 'd3-home';
  const ctx = vm.createContext({ Promise, console, Set, Date, Math, JSON, Object, Array, String, Number, Proxy, setTimeout,
    state: { currentUser: o.user === null ? null : Object.assign({ id: 'staff1', name: '김담당', role: 'staff', isStaff: true, isAdmin: false }, o.user || {}) },
    sb: fakeSb(o.sb || (() => ({ data: [], error: null }))),
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => { if (o.lsFail) throw new Error('quota'); store.set(k, String(v)); } },
    document: { createElement: t => el(t), getElementById: id => id === 'd3-home' ? (o.noHome ? null : home) : id === 'modal-record' ? out.modal : home.find(c => c.id === id) },
    showToast: m => out.toasts.push(m), formatDateShort: s => String(s).slice(5, 10), openRecordDetail: (id, f) => out.opened.push([id, f]),
    Activity: { log: (k, d) => out.logs.push([k, d]) }, School: { openRecord: (r, sid) => out.opened.push(['school', r, sid]) },
    getBankLookup: () => o.bankThrow ? (() => { throw new Error('bank'); })() : new Map([['자기소개를 해 보세요.', '모범 답안']]), showScreen: s => out.screens.push(s), renderDashboard: () => Promise.reject(new Error('dash')),
    openReviewFlow: () => out.flows.push({ list: JSON.parse(JSON.stringify(ctx.state.reviewOverride)), label: ctx.state.reviewLabel }) });
  vm.runInContext(SRC, ctx);
  return Object.assign(ctx, { out, store, home });
}
const cm = (x = {}) => Object.assign({ id: 1, record_id: 'r1', student_id: 'stu1', author_id: 'staff1', author_name: '김담당', answer_index: null, body: '좋았어요', created_at: '2026-12-08T03:00:00Z' }, x);
const tick = () => new Promise(r => setTimeout(r, 0));

(async () => {
  console.log('[1] 교직원 기록 창');
  { const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : { data: null, error: MISSING } }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', [0, 1]); ok(host.children.length === 0, '표 없음(050 전, PGRST205): 아무것도 안 보임 (예전 기록 창 그대로)');
    const c2 = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : { data: null, error: { code: '42P01', message: 'relation "public.record_comments" does not exist' } } }), h2 = el();
    await c2.RecordComments.mountStaff(h2, 'r1', []); ok(h2.children.length === 0, '표 없음(42P01)도 같음');
  }
  { const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : { data: null, error: { message: 'Failed to fetch' } } }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', []); ok(host.children.length === 1 && /불러오지 못했어요/.test(host.children[0].innerHTML) && !/data-rcadd/.test(host.children[0].innerHTML), '못 읽음(인터넷 끊김): 다시 열어 달라는 글 · 쓰는 칸 없음 (빈 목록인 척 안 함)');
  }
  { const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'staff1' }, error: null } : { data: [], error: null } }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', []); ok(host.children.length === 0, '내 기록이면 쓰는 칸 없음');
    const c2 = mk({ sb: q => q.table === 'interview_records' ? { data: null, error: { message: 'x' } } : { data: [], error: null } }), h2 = el();
    await c2.RecordComments.mountStaff(h2, 'r1', []); ok(h2.children.length === 0, '기록 주인을 못 읽으면 쓰는 칸 없음 (누구에게 남길지 모름)');
    const c3 = mk({ sb: q => q.table === 'interview_records' ? { data: null, error: null } : { data: [], error: null } }), h3 = el();
    await c3.RecordComments.mountStaff(h3, 'r1', []); ok(h3.children.length === 0, '기록이 없으면(지워짐) 쓰는 칸 없음');
  }
  { let release; const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : new Promise(r => { release = () => r({ data: [cm()], error: null }); }) }), host = el();
    const p = c.RecordComments.mountStaff(host, 'r1', []); await tick(); await tick(); const box = host.children[0]; box.remove(); release(); await p;
    ok(box.innerHTML === '', '그사이 기록 창을 닫았으면 늦은 결과로 그리지 않음');
  }
  { const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : { data: [cm({ id: 1, body: '<img src=x onerror=alert(1)>' }), cm({ id: 2, author_id: 'other', author_name: '<b>박</b>', answer_index: 2 })], error: null } }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', [0, 1, 2]); const h = host.children[0].innerHTML;
    ok(/&lt;img src=x/.test(h) && !/<img src=x/.test(h) && /&lt;b&gt;박/.test(h), '한마디·쓴 사람 이름의 HTML은 글자로만');
    ok((h.match(/data-rcdel=/g) || []).length === 1 && /data-rcdel="1"/.test(h), '지우기 버튼은 내가 쓴 것에만');
    ok(/Q3 답변에/.test(h) && /면접 전체에/.test(h) && (h.match(/<option value="\d+"/g) || []).length === 3, '어디에 남겼는지 보임 · 질문 고르기 칸');
    const lq = c.sb.calls.find(q => q.table === 'record_comments'); ok(arg(lq, 'eq') === 'record_id' && arg(lq, 'limit') === 200, '이 기록 것만 · 200개까지 읽음');
  }

  console.log('[2] 남기기');
  { let mode = 'ok', ins = 0; const c = mk({ sb: q => { if (q.table === 'interview_records') return { data: { user_id: 'stu1' }, error: null };
      if (!has(q, 'insert')) return { data: [], error: null }; ins++;
      return mode === 'ok' ? { data: Object.assign({ id: 50 + ins, created_at: '2026-12-08T04:00:00Z' }, arg(q, 'insert')), error: null }
        : mode === 'rls' ? { data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "record_comments"' } }
        : mode === 'missing' ? { data: null, error: MISSING } : { data: null, error: { message: 'Failed to fetch' } }; } }), host = el(), R = c.RecordComments;
    await R.mountStaff(host, 'r1', [0, 1]); const box = host.children[0];
    box._ctl['[data-rcbody]'].value = '   '; box._ctl['[data-rcadd]'].onclick ? null : null; await R.add(box, 'r1', 'stu1', [], [0, 1]);
    ok(ins === 0 && /적어 주세요/.test(box.innerHTML), '빈 글이면 보내지 않고 알림');
    for (const [m, re, what] of [['rls', /맡은 학과 학생에게만/, '권한 없음(42501)'], ['net', /남기지 못했어요[\s\S]*그대로/, '인터넷 끊김'], ['missing', /아직 준비되지 않았어요/, '표 없음']]) {
      mode = m; box._ctl['[data-rcbody]'].value = '결론을 <먼저>'; box._ctl['[data-rcq]'].value = '1'; await R.add(box, 'r1', 'stu1', [], [0, 1]);
      ok(re.test(box.innerHTML) && box._ctl['[data-rcbody]'].value === '결론을 <먼저>' && box._ctl['[data-rcq]'].value === '1', `${what}: 알리고 적은 글·고른 질문 그대로`);
    }
    mode = 'ok'; const L = []; const before = ins; box._ctl['[data-rcbody]'].value = '  ' + 'ㄱ'.repeat(600) + '  '; box._ctl['[data-rcq]'].value = '1';
    const p1 = R.add(box, 'r1', 'stu1', L, [0, 1]), p2 = R.add(box, 'r1', 'stu1', L, [0, 1]); await p1; await p2;
    ok(ins === before + 1, '남기는 중에 두 번 눌러도 한 번만 보냄');
    const row = arg(c.sb.calls.filter(q => has(q, 'insert')).pop(), 'insert');
    ok(row.record_id === 'r1' && row.student_id === 'stu1' && row.author_id === 'staff1' && row.author_name === '김담당' && row.answer_index === 1 && row.body.length === 500 && !/^\s/.test(row.body), '보낸 줄: 기록·학생·쓴 사람·질문 번호(숫자) · 앞뒤 빈칸 빼고 500자');
    ok(L.length === 1 && /data-rcdel="51"|data-rcdel="5\d"/.test(box.innerHTML) && c.out.toasts.some(t => /남겼어요/.test(t)) && c.out.logs.length === 1, '성공: 목록에 들어감 · 지우기 버튼 · 알림 · 활동 기록');
    box._ctl['[data-rcbody]'].value = '전체'; box._ctl['[data-rcq]'].value = ''; await R.add(box, 'r1', 'stu1', L, [0, 1]);
    ok(arg(c.sb.calls.filter(q => has(q, 'insert')).pop(), 'insert').answer_index === null, "'면접 전체'면 질문 번호 null");
  }
  { const c = mk({ sb: () => { throw new Error('sb 없음'); } }), box = el(); box.innerHTML = '<textarea data-rcbody>글</textarea><select data-rcq></select><button data-rcadd>';
    let threw = false; try { await c.RecordComments.add(box, 'r1', 'stu1', [], []); } catch (_) { threw = true; } ok(!threw && /남기지 못했어요/.test(box.innerHTML), 'supabase가 던져도 멈추지 않고 알림');
  }

  console.log('[3] 지우기');
  { let mode = 'ok'; const c = mk({ sb: q => !has(q, 'delete') ? { data: [], error: null } : mode === 'ok' ? { data: [{ id: 7 }], error: null } : mode === 'zero' ? { data: [], error: null } : { data: null, error: { message: 'Failed to fetch' } } }), R = c.RecordComments, box = el();
    const L = [cm({ id: 7 }), cm({ id: 8 })];
    mode = 'net'; await R.del(box, 'r1', 'stu1', L, [], '7'); ok(L.length === 2 && /지우지 못했어요/.test(box.innerHTML), '실패: 목록 그대로 · 알림');
    mode = 'zero'; await R.del(box, 'r1', 'stu1', L, [], '7'); ok(L.length === 2 && /내가 쓴 한마디만/.test(box.innerHTML), '0행(남이 쓴 것·이미 지워짐): 그대로 · 알림 (지운 척 안 함)');
    mode = 'ok'; await R.del(box, 'r1', 'stu1', L, [], '7'); ok(L.length === 1 && L[0].id === 8 && c.out.toasts.some(t => /지웠어요/.test(t)), '성공: 목록에서 빠짐 · 알림');
    const dq = c.sb.calls.filter(q => has(q, 'delete')).pop(); ok(arg(dq, 'eq') === 'id' && has(dq, 'select'), '지운 행을 돌려받아 확인 (select)');
    ok(!/confirm\(/.test(obj('RecordComments')), '지우기 전에 확인 창을 띄우지 않음 (사용자 동작 뒤 확인 창 금지)');
  }

  console.log('[4] 학생');
  { const c = mk({ user: { id: 'stu1', role: 'student', isStaff: false, name: '학생' }, sb: () => ({ data: [cm({ id: 3 }), cm({ id: 4, student_id: 'stu2' }), cm({ id: 5, body: '<script>' })], error: null }) }), host = el();
    c.home.insertAdjacentHTML('afterbegin', '<section class="rc-home" id="hz-rc" aria-label="x"></section>');
    await c.RecordComments.mountStudent(host, 'r1'); const b = host.children[0];
    ok(host.children.length === 1 && /2개/.test(b.innerHTML) && !/data-rcdel/.test(b.innerHTML) && !/<script>/.test(b.innerHTML), '내 한마디만(다른 학생 것 빼고) · 지우기 없음 · HTML은 글자로');
    ok(JSON.parse(c.store.get('zp_rc_seen:stu1')).sort().join() === '3,5', '본 한마디 번호를 계정별로 기억');
    ok(c.home.find(x => x.id === 'hz-rc').hidden === true, '읽으면 홈 알림을 내림');
    await c.RecordComments.mountStudent(host, 'r1'); ok(host.children.length === 1, '다시 그려도 하나만');
    let rel = []; const c2 = mk({ user: { id: 'stu1', role: 'student' }, sb: () => new Promise(r => rel.push(() => r({ data: [cm()], error: null }))) }), h2 = el();
    const p1 = c2.RecordComments.mountStudent(h2, 'r1'), p2 = c2.RecordComments.mountStudent(h2, 'r1'); await tick(); rel.forEach(f => f()); await p1; await p2;
    ok(h2.children.length === 1, '거의 같이 두 번 불려도(화면 다시 그림) 하나만');
  }
  { for (const [what, sb] of [['한마디 없음', () => ({ data: [], error: null })], ['표 없음', () => ({ data: null, error: MISSING })], ['못 읽음', () => ({ data: null, error: { message: 'x' } })]]) {
      const c = mk({ user: { id: 'stu1', role: 'student' }, sb }), host = el(); await c.RecordComments.mountStudent(host, 'r1'); ok(host.children.length === 0, `${what}: 아무것도 안 보임`); }
    const c = mk({ user: null }), host = el(); await c.RecordComments.mountStudent(host, 'r1'); ok(host.children.length === 0 && c.sb.calls.length === 0, '로그인 안 함: 읽지 않음');
  }
  { const c = mk({ user: { id: 'stu1', role: 'student' }, ls: { 'zp_rc_seen:stu1': '{깨짐' } }); ok(c.RecordComments.seen().size === 0, '기억한 값이 깨져도 멈추지 않음 (빈 것으로)');
    c.RecordComments.markSeen(Array.from({ length: 400 }, (_, i) => i + 1)); const v = JSON.parse(c.store.get('zp_rc_seen:stu1')); ok(v.length === 300 && v[0] === 400, '본 것은 최근 300개만 기억');
    const c2 = mk({ user: { id: 'stu1', role: 'student' }, lsFail: true }); let threw = false; try { c2.RecordComments.markSeen([1]); } catch (_) { threw = true; } ok(!threw, '기기 저장이 막혀도 멈추지 않음');
  }

  console.log('[5] 학생 홈 알림');
  { for (const u of [{ role: 'staff' }, { role: 'dept' }, { role: 'admin', isAdmin: true }]) { const c = mk({ user: u }); await c.RecordComments.homeLoad(); ok(c.sb.calls.length === 0, `${u.role}: 읽지 않음`); }
    const z = mk({ user: null }); await z.RecordComments.homeLoad(); ok(z.sb.calls.length === 0, '로그인 안 함: 읽지 않음');
    for (const [what, sb] of [['표 없음', () => ({ data: null, error: MISSING })], ['못 읽음', () => ({ data: null, error: { message: 'x' } })], ['던짐', () => { throw new Error('x'); }]]) {
      const c = mk({ user: { id: 'stu1', role: 'student' }, sb }); await c.RecordComments.homeLoad(); ok(!c.home.find(x => x.id === 'hz-rc'), `${what}: 알림 없이 예전 홈`); }
  }
  { const c = mk({ user: { id: 'stu1', role: 'student' }, ls: { 'zp_rc_seen:stu1': '[9]' }, sb: () => ({ data: [cm({ id: 10, record_id: 'rA', author_name: '<i>이</i>' }), cm({ id: 9, record_id: 'rB' }), cm({ id: 8, student_id: 'stu2' })], error: null }) });
    await c.RecordComments.homeLoad(); const n = c.home.find(x => x.id === 'hz-rc');
    ok(n && !n.hidden && /&lt;i&gt;이/.test(n.innerHTML) && !/새 한마디 \d+개/.test(n.innerHTML), '안 본 한마디 1개: 알림 · 쓴 사람 이름은 글자로 (본 것·다른 학생 것은 안 셈)');
    const q = c.sb.calls[0]; ok(arg(q, 'eq') === 'student_id' && arg(q, 'limit') === 20, '내 것만 최근 20개 읽음');
    n._ctl['[data-rcgo]'].onclick(); ok(c.out.opened[0][0] === 'rA' && c.out.opened[0][1] === false, "'보러 가기' → 그 기록 열기");
    c.RecordComments.markSeen([10]); await c.RecordComments.homeLoad(); ok(n.hidden, '다 봤으면 알림 내림');
    const c2 = mk({ user: { id: 'stu1', role: 'student' }, sb: () => ({ data: [cm({ id: 1 }), cm({ id: 2 }), cm({ id: 3 })], error: null }) }); await c2.RecordComments.homeLoad();
    ok(/새 한마디 3개/.test(c2.home.find(x => x.id === 'hz-rc').innerHTML), '여러 개면 개수');
    const c3 = mk({ user: { id: 'stu1', role: 'student' }, noHome: true, sb: () => ({ data: [cm()], error: null }) }); let threw = false; try { await c3.RecordComments.homeLoad(); } catch (_) { threw = true; } ok(!threw, '홈 자리가 없어도 멈추지 않음');
  }
  { let rel; const c = mk({ user: { id: 'stu1', role: 'student' }, sb: () => new Promise(r => { rel = () => r({ data: [cm()], error: null }); }) });
    const p = c.RecordComments.homeLoad(); await tick(); c.state.currentUser = { id: 'stu9', role: 'student' }; rel(); await p;
    ok(!c.home.find(x => x.id === 'hz-rc'), '읽는 사이 계정이 바뀌면 앞 사람 알림을 띄우지 않음');
    let r1, r2; const d = mk({ user: { id: 'stu1', role: 'student' }, sb: q => new Promise(r => { if (!r1) r1 = () => r({ data: [cm({ id: 1 })], error: null }); else r2 = () => r({ data: [], error: null }); }) });
    const a = d.RecordComments.homeLoad(); await tick(); const b = d.RecordComments.homeLoad(); await tick(); r2(); await b; r1(); await a;
    ok(!d.home.find(x => x.id === 'hz-rc'), '홈을 다시 그렸으면 늦게 온 앞 결과는 버림');
  }

  console.log('[6] 이어 붙인 자리');
  { const h = s => APP.includes(s);
    ok(h("  try{ RecordComments.homeLoad(); }catch(e){ console.warn('[한마디]', e); }"), '홈(js/03): try로 한 줄');
    ok(h("  try{ if(other) RecordComments.mountStaff(body, recordId, data.map((a, i)=>a.question_index ?? i)); else RecordComments.mountStudent(body, recordId); }catch(_){}"), '기록 창(js/05): 다른 사람 기록이면 교직원 칸, 내 기록이면 학생 칸 · try로');
    ok(h("try{ if(state.histView && state.histView.id && typeof RecordComments !== 'undefined') RecordComments.mountStudent(box, state.histView.id); }catch(_){}"), '지난 결과 화면(js/09): 저장된 기록일 때만 · try로');
    ok(APP.indexOf('const RecordComments = {') > APP.indexOf('async function openRecordDetailOld('), 'js/05 끝에 둠 (읽히는 즉시 부르지 않음)');
  }

  console.log('[7] 홈에서 한마디 알림이 맨 위 (2026-12-08 사용자 요청 — 늦게 그려진 과제 카드가 알림 위로 올라가던 것)');
  { // 순서를 기억하는 작은 홈: afterbegin(홈 맨 앞) · afterend(그 요소 바로 뒤)
    const mkHome = () => { const home = { kids: [] };
      const node = id => ({ id, hidden: false, innerHTML: '', parentNode: home, _ctl: {}, querySelector: () => null,
        insertAdjacentHTML(where, h) { if (where !== 'afterend') throw new Error('where ' + where); const n = node((h.match(/id="([^"]+)"/) || [])[1]); home.kids.splice(home.kids.indexOf(this) + 1, 0, n); } });
      home.insertAdjacentHTML = (where, h) => { if (where !== 'afterbegin') throw new Error('where ' + where); home.kids.unshift(node((h.match(/id="([^"]+)"/) || [])[1])); };
      home.kids.push(node('hz-hero'));   // 원래 있던 홈 첫 칸
      return home; };
    const run = async first => { const home = mkHome();
      const ctx = vm.createContext({ Promise, console, Set, JSON, Object, Array, String, Number, Proxy, setTimeout,
        state: { currentUser: { id: 'stu1', role: 'student' } }, localStorage: { getItem: () => null, setItem() {} },
        sb: fakeSb(() => ({ data: [cm()], error: null })), formatDateShort: s => s, openRecordDetail() {},
        document: { getElementById: id => id === 'd3-home' ? home : home.kids.find(k => k.id === id) || null } });
      vm.runInContext([fnSrc('function escapeHtml(s)'), obj('RecordComments'), obj('HomeTasks'), 'this.RecordComments = RecordComments; this.HomeTasks = HomeTasks;'].join('\n'), ctx);
      if (first === 'rc') { await ctx.RecordComments.homeLoad(); ctx.HomeTasks.slot(); } else { ctx.HomeTasks.slot(); await ctx.RecordComments.homeLoad(); }
      return home.kids.map(k => k.id).join(','); };
    ok(await run('rc') === 'hz-rc,hz-tasks,hz-hero', '알림이 먼저 그려져도: 알림 → 과제 카드 → 원래 홈');
    ok(await run('tasks') === 'hz-rc,hz-tasks,hz-hero', '과제 카드가 먼저 그려져도: 알림 → 과제 카드 → 원래 홈');
    const home = mkHome(), ctx = vm.createContext({ document: { getElementById: id => id === 'd3-home' ? home : home.kids.find(k => k.id === id) || null }, escapeHtml: s => s, String });
    vm.runInContext(obj('HomeTasks') + '\nthis.HomeTasks = HomeTasks;', ctx); ctx.HomeTasks.slot(); ok(home.kids.map(k => k.id).join() === 'hz-tasks,hz-hero', '알림이 없으면 과제 카드는 예전처럼 맨 위');
  }

  console.log('[8] 한마디 고치기 (2026-12-08 사용자 요청, 051)');
  { // 051 전: 고친 때(edited_at) 칸이 없음 → 고치기 버튼 없음 (지우기는 그대로)
    const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : { data: [cm({ id: 1 })], error: null } }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', []); const h = host.children[0].innerHTML;
    ok(!/data-rcedit/.test(h) && /data-rcdel="1"/.test(h) && !/고침/.test(h), '051 전(칸 없음): 고치기 버튼 없음 · 지우기는 그대로');
    ok(arg(c.sb.calls.find(q => q.table === 'record_comments'), 'select') === '*', "목록은 '*'로 읽음 (051 전에 칸 이름을 적으면 오류)");
  }
  { let mode = 'ok', ups = 0, hold = null;
    const rows = () => [cm({ id: 1, body: '좋았어요', edited_at: null }), cm({ id: 2, author_id: 'other', author_name: '박담당', body: '남의 글', edited_at: '2026-12-08T05:00:00Z' })];
    const c = mk({ sb: q => { if (q.table === 'interview_records') return { data: { user_id: 'stu1' }, error: null };
      if (!has(q, 'update')) return { data: rows(), error: null }; ups++;
      if (mode === 'throw') throw new Error('sb 없음');
      const res = mode === 'ok' ? { data: [cm(Object.assign({ id: 1, edited_at: '2026-12-08T06:00:00Z' }, arg(q, 'update')))], error: null }
        : mode === 'rls' ? { data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "record_comments"' } }
        : mode === 'zero' ? { data: [], error: null } : { data: null, error: { message: 'Failed to fetch' } };
      return hold ? new Promise(r => { hold = () => r(res); }) : res; } }), host = el(), R = c.RecordComments;
    await R.mountStaff(host, 'r1', [0]); const box = host.children[0];
    ok((box.innerHTML.match(/data-rcedit=/g) || []).length === 1 && /data-rcedit="1"/.test(box.innerHTML), '051 뒤: 고치기 버튼은 내가 쓴 것에만');
    ok(/남의 글/.test(box.innerHTML) && /· 고침/.test(box.innerHTML), '고친 글에는 "고침" 표시');
    box._ctl['[data-rcbody]'].value = '새로 쓰던 글'; box._ctl['[data-rcq]'].value = '0';
    box._ctl.edits[0].onclick(); let et = box._ctl['[data-rcebody]'];
    ok(et && et.value === '좋았어요' && et.dataset.rcebody === '1' && et.focused && !/data-rcdel="1"/.test(box.innerHTML), '고치기: 그 자리에 글 칸(원래 글) · 칸에 바로 들어감 · 고치는 동안 지우기 숨김');
    ok(box._ctl['[data-rcbody]'].value === '새로 쓰던 글' && box._ctl['[data-rcq]'].value === '0', '고치기를 눌러도 새로 쓰던 한마디·고른 질문 그대로');
    box._ctl['[data-rccancel]'].onclick(); ok(!box._ctl['[data-rcebody]'] && /좋았어요/.test(box.innerHTML) && ups === 0 && box._ctl['[data-rcbody]'].value === '새로 쓰던 글', '취소: 원래 글로 · 보내지 않음 · 쓰던 한마디 그대로');
    box._ctl.edits[0].onclick(); box._ctl['[data-rcebody]'].value = '   '; await box._ctl['[data-rcsave]'].onclick();
    ok(ups === 0 && /적어 주세요/.test(box.innerHTML) && box._ctl['[data-rcebody]'], '빈 글: 보내지 않고 알림 · 고치는 칸 그대로');
    box._ctl['[data-rcebody]'].value = ' 좋았어요 '; await box._ctl['[data-rcsave]'].onclick();
    ok(ups === 0 && !box._ctl['[data-rcebody]'], '바뀐 게 없으면 보내지 않고 닫음');
    for (const [m, re, what] of [['rls', /내가 쓴 한마디만/, '권한 없음(42501)'], ['zero', /내가 쓴 한마디만/, '0행(남의 것·볼 수 없는 학생·지워짐)'], ['net', /고치지 못했어요[\s\S]*그대로/, '인터넷 끊김'], ['throw', /고치지 못했어요/, 'supabase가 던짐']]) {
      mode = m; box._ctl.edits[0] ? box._ctl.edits[0].onclick() : null; box._ctl['[data-rcebody]'].value = '고친 <글>';
      let threw = false; try { await box._ctl['[data-rcsave]'].onclick(); } catch (_) { threw = true; }
      ok(!threw && re.test(box.innerHTML) && box._ctl['[data-rcebody]'] && box._ctl['[data-rcebody]'].value === '고친 <글>' && !box.innerHTML.includes('<p>고친 &lt;글&gt;</p>') && box.innerHTML.includes('<p>남의 글</p>'), `${what}: 알리고 고친 글 그대로 · 목록은 고치지 않음`);
    }
    mode = 'ok'; hold = true; const before = ups; box._ctl['[data-rcebody]'].value = '  ' + 'ㄴ'.repeat(600) + '  ';
    const p1 = box._ctl['[data-rcsave]'].onclick(), p2 = R.save(box, 'r1', 'stu1', [], [0], '1'); await tick(); await tick();
    ok(box._ctl['[data-rcsave]'].disabled && /저장하는 중/.test(box._ctl['[data-rcsave]'].textContent), '저장하는 중: 버튼 잠김');
    await R.add(box, 'r1', 'stu1', [], [0]); ok(ups === before + 1, '저장하는 중에 두 번 눌러도(남기기도) 한 번만 보냄');
    hold(); hold = null; await p1; await p2;
    const uq = c.sb.calls.filter(q => has(q, 'update')).pop(), sent = arg(uq, 'update');
    ok(Object.keys(sent).join() === 'body' && sent.body.length === 500 && !/^\s/.test(sent.body) && arg(uq, 'eq') === 'id' && has(uq, 'select'), '보낸 것: 글 하나만(쓴 사람·기록·고친 때 안 보냄) · 앞뒤 빈칸 빼고 500자 · 고친 행을 돌려받아 확인');
    ok(!box._ctl['[data-rcebody]'] && /data-rcedit="1"/.test(box.innerHTML) && /ㄴㄴㄴ/.test(box.innerHTML) && /· 고침/.test(box.innerHTML.split('data-rcedit="1"')[0].split('<li').pop()), '성공: 칸 닫힘 · 고친 글 · "고침" 표시');
    ok(c.out.toasts.some(t => /고쳤어요/.test(t)) && c.out.logs.some(l => l[0] === 'record_comment_edit') && box._ctl['[data-rcbody]'].value === '새로 쓰던 글', '알림 · 활동 기록 · 새로 쓰던 한마디 그대로');
    ok(!/confirm\(/.test(obj('RecordComments')), '고치기·저장 뒤 확인 창 없음');
  }
  { // 저장하는 사이 기록 창을 닫음 → 늦은 결과로 그리지 않음
    let rel; const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : !has(q, 'update') ? { data: [cm({ id: 1, edited_at: null })], error: null } : new Promise(r => { rel = () => r({ data: [cm({ id: 1, body: 'x', edited_at: 'y' })], error: null }); }) }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', []); const box = host.children[0]; box._ctl.edits[0].onclick(); box._ctl['[data-rcebody]'].value = '고침'; const before = box.innerHTML;
    const p = box._ctl['[data-rcsave]'].onclick(); await tick(); box.remove(); rel(); await p; ok(box.innerHTML === before && !c.out.toasts.length, '저장하는 사이 창을 닫으면 그리지 않음');
  }
  { // 고치던 글은 다른 일(지우기·남기기)로 다시 그려도 그대로
    const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : has(q, 'delete') ? { data: [{ id: 3 }], error: null } : { data: [cm({ id: 1, edited_at: null }), cm({ id: 3, edited_at: null })], error: null } }), host = el(), R = c.RecordComments;
    await R.mountStaff(host, 'r1', []); const box = host.children[0]; box._ctl.edits[0].onclick(); box._ctl['[data-rcebody]'].value = '고치던 글';
    const L = [cm({ id: 1, edited_at: null }), cm({ id: 3, edited_at: null })]; await R.del(box, 'r1', 'stu1', L, [], '3');
    ok(box._ctl['[data-rcebody]'] && box._ctl['[data-rcebody]'].value === '고치던 글' && L.length === 1, '다른 한마디를 지워도 고치던 글 그대로');
  }
  { // 학생: '고침' 표시만, 고치기 버튼 없음
    const c = mk({ user: { id: 'stu1', role: 'student' }, sb: () => ({ data: [cm({ id: 3, edited_at: '2026-12-08T06:00:00Z' }), cm({ id: 4, edited_at: null })], error: null }) }), host = el();
    await c.RecordComments.mountStudent(host, 'r1'); const h = host.children[0].innerHTML;
    ok((h.match(/· 고침/g) || []).length === 1 && !/data-rcedit|data-rcdel|data-rcebody/.test(h), '학생: 고친 것만 "고침" · 고치기·지우기 없음');
    const c2 = mk({ user: { id: 'stu1', role: 'student' } }); ok(!/data-rcedit/.test(c2.RecordComments.item(cm({ edited_at: null }), false, { body: 'x' })), '내 것이 아니면 고치는 칸을 그리지 않음');
  }

  console.log('[9] 한마디에서 이 질문 다시 연습하기 (2026-12-08 사용자 요청)');
  const ST = { user: { id: 'stu1', role: 'student', isStaff: false, name: '학생' } };
  const ANS = [{ question_index: 0, question_text: '자기소개를 해 보세요.', kind: 'question' }, { question_index: 1, question_text: '그때 어떻게 했나요?', kind: 'followup' }, { question_index: 2, question_text: ' 갈등을 해결한 경험은? ', kind: 'question' }, { question_index: 3, question_text: '', kind: 'question' }];
  const stuSb = (cs, ans) => q => q.table === 'record_comments' ? { data: cs, error: null } : typeof ans === 'function' ? ans(q) : { data: ans, error: null };
  { const cs = [cm({ id: 1, answer_index: 0 }), cm({ id: 2, answer_index: 1 }), cm({ id: 3, answer_index: 2 }), cm({ id: 4, answer_index: null }), cm({ id: 5, answer_index: 3 }), cm({ id: 6, answer_index: 9 })];
    const c = mk(Object.assign({ sb: stuSb(cs, ANS) }, ST)), host = el(); await c.RecordComments.mountStudent(host, 'r1'); const box = host.children[0], h = box.innerHTML;
    ok(box._ctl.retries.map(b => b.dataset.rcretry).join() === '0,2', "질문에 남긴 한마디에만 '이 질문 다시 연습하기' (꼬리질문·면접 전체·질문 글 없음·없는 번호는 빼고)");
    ok((h.match(/이 질문 다시 연습하기/g) || []).length === 2 && h.split('<li').length - 1 === 6, '한마디 6개는 모두 보임 (버튼만 2개)');
    const aq = c.sb.calls.find(q => q.table === 'interview_answers'); ok(aq && arg(aq, 'eq') === 'record_id' && /question_index/.test(arg(aq, 'select')) && /kind/.test(arg(aq, 'select')), '그 기록의 질문 글만 읽음 (번호·꼬리질문 여부)');
    box._ctl.retries[0].onclick(); const f = c.out.flows[0];
    ok(f && f.list.length === 1 && f.list[0].q === '자기소개를 해 보세요.' && f.list[0].ref === '모범 답안' && f.list[0].review === true && /한마디/.test(f.label), '누르면 그 질문 하나로 복습 면접 (문제은행 질문이면 모범 답안도)');
    ok(c.out.screens.join() === 'screen-dashboard' && c.out.modal.classList.removed.includes('active') && c.out.logs.some(l => l[0] === 'record_comment_retry' && l[1].q === 0), '기록 창을 닫고 홈으로 · 활동 기록');
    box._ctl.retries[1].onclick(); const g = c.out.flows[1]; ok(g && g.list[0].q === '갈등을 해결한 경험은?' && g.list[0].ref === null, '문제은행에 없는 질문(서류 맞춤 등)은 모범 답안 없이 · 앞뒤 빈칸 뺌');
    ok(!/confirm\(/.test(obj('RecordComments')), '누른 뒤 확인 창 없음');
  }
  { // 질문 글을 못 읽으면 버튼 없이 예전 그대로 (한마디는 보임)
    for (const [what, ans] of [['못 읽음', () => ({ data: null, error: { message: 'Failed to fetch' } })], ['던짐', () => { throw new Error('x'); }]]) {
      const c = mk(Object.assign({ sb: stuSb([cm({ id: 1, answer_index: 0 })], ans) }, ST)), host = el(); let threw = false;
      try { await c.RecordComments.mountStudent(host, 'r1'); } catch (_) { threw = true; }
      ok(!threw && host.children.length === 1 && !/data-rcretry/.test(host.children[0].innerHTML) && /좋았어요/.test(host.children[0].innerHTML), `질문 글 ${what}: 한마디는 보이고 버튼만 없음`);
    }
    const c = mk(Object.assign({ sb: stuSb([cm({ id: 1, answer_index: null })], ANS) }, ST)), host = el(); await c.RecordComments.mountStudent(host, 'r1');
    ok(!c.sb.calls.some(q => q.table === 'interview_answers'), '면접 전체 한마디만 있으면 질문 글을 읽지 않음');
    const b = mk(Object.assign({ sb: stuSb([cm({ id: 1, answer_index: 0 })], ANS), bankThrow: true }, ST)), hb = el(); await b.RecordComments.mountStudent(hb, 'r1'); hb.children[0]._ctl.retries[0].onclick();
    ok(b.out.flows.length === 1 && b.out.flows[0].list[0].ref === null, '모범 답안 찾기가 실패해도 연습은 시작');
    const z = mk(ST); z.RecordComments.retry('', 'r1', 0); ok(!z.out.flows.length, '질문 글이 비면 시작하지 않음');
  }
  { // 질문 글을 읽는 사이 기록 창을 닫으면 그리지 않음
    let rel; const c = mk(Object.assign({ sb: stuSb([cm({ id: 1, answer_index: 0 })], () => new Promise(r => { rel = () => r({ data: ANS, error: null }); })) }, ST)), host = el();
    const p = c.RecordComments.mountStudent(host, 'r1'); await tick(); await tick(); host.isConnected = false; rel(); await p; ok(host.children.length === 0, '읽는 사이 창을 닫으면 그리지 않음');
  }
  { // 교직원 화면에는 다시 연습 버튼 없음
    const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : q.table === 'interview_answers' ? { data: ANS, error: null } : { data: [cm({ id: 1, answer_index: 0, edited_at: null })], error: null } }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', [0]); ok(!/data-rcretry/.test(host.children[0].innerHTML) && !c.sb.calls.some(q => q.table === 'interview_answers' && (q.ops.find(o => o[0] === 'select') || [])[1] === 'question_index,question_text,kind'), '교직원 기록 창: 다시 연습 버튼 없음 · 학생용 질문 글 읽기는 안 함 (12-08부터 다시 연습했는지는 읽음 — [13])');
  }

  console.log('[10] 한마디 읽음 (2026-12-08 사용자 요청, 052)');
  const quiet = async fn => { const w = console.warn, got = []; console.warn = (...a) => got.push(a.join(' ')); try { await fn(); } finally { console.warn = w; } return got; };
  const rpcs = c => c.sb.calls.filter(q => q.table === 'rpc:record_comments_seen').map(q => q.ops[0][1].p_ids);
  { // 교직원 기록 창
    const c = mk({ sb: q => q.table === 'interview_records' ? { data: { user_id: 'stu1' }, error: null } : { data: [cm({ id: 1, seen_at: null, edited_at: null }), cm({ id: 2, author_id: 'other', seen_at: '2026-12-08T07:00:00Z' }), cm({ id: 3 })], error: null } }), host = el();
    await c.RecordComments.mountStaff(host, 'r1', []); const lis = host.children[0].innerHTML.split('<li').slice(1);
    ok(/아직 안 읽음/.test(lis[0]) && /학생이 읽음 · 12-08/.test(lis[1]) && !/읽음/.test(lis[2]), "교직원: '아직 안 읽음' · '학생이 읽음 · 날짜' (남이 쓴 것도) · 052 전(칸 없음)이면 표시 없음");
    host.children[0]._ctl.edits[0].onclick(); ok(/아직 안 읽음/.test(host.children[0].innerHTML.split('<li')[1]), '고치는 동안에도 읽음 표시');
    ok(!rpcs(c).length, '교직원이 기록 창을 열어도 읽음으로 적지 않음');
  }
  { // 학생이 읽음 → 서버 표시
    const c = mk(Object.assign({ sb: q => q.table === 'rpc:record_comments_seen' ? { data: 2, error: null } : { data: [cm({ id: 1, seen_at: null }), cm({ id: 2, seen_at: '2026-12-07T01:00:00Z' }), cm({ id: 3, seen_at: null }), cm({ id: 4, student_id: 'stu2', seen_at: null })], error: null } }, ST)), host = el();
    await c.RecordComments.mountStudent(host, 'r1'); await tick(); const h = host.children[0].innerHTML;
    ok(JSON.stringify(rpcs(c)) === '[[1,3]]', '학생이 읽으면 아직 안 읽은 내 한마디만 서버에 표시 (이미 읽은 것·남의 것 빼고)');
    ok(!/rc-seen|아직 안 읽음/.test(h), '학생 화면에는 읽음 표시 없음');
    const c0 = mk(Object.assign({ sb: () => ({ data: [cm({ id: 1 })], error: null }) }, ST)), h0 = el(); await c0.RecordComments.mountStudent(h0, 'r1'); await tick();
    ok(!rpcs(c0).length, '052 전(칸 없음)이면 보내지 않음 (기기 기억만, 예전 그대로)');
    for (const [what, res] of [['함수 없음(052 전 · PGRST202)', () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.record_comments_seen' } })], ['인터넷 끊김', () => ({ data: null, error: { message: 'Failed to fetch' } })], ['던짐', () => { throw new Error('x'); }]]) {
      const cx = mk(Object.assign({ sb: q => q.table === 'rpc:record_comments_seen' ? res() : { data: [cm({ id: 7, seen_at: null })], error: null } }, ST)), hx = el(); let threw = false;
      const w = await quiet(async () => { try { await cx.RecordComments.mountStudent(hx, 'r1'); await tick(); await tick(); } catch (_) { threw = true; } });
      ok(!threw && hx.children.length === 1 && JSON.parse(cx.store.get('zp_rc_seen:stu1')).includes(7) && w.some(x => /읽음 저장 실패/.test(x)), `읽음 저장 ${what}: 멈추지 않음 · 한마디 보임 · 기기에는 기억 · 경고`);
    }
  }
  { // seenServer
    const c = mk(Object.assign({ sb: q => ({ data: 3, error: null }) }, ST)), R = c.RecordComments;
    ok(await R.seenServer([]) === 0 && await R.seenServer(null) === 0 && await R.seenServer(['x', 0, -1]) === 0 && !rpcs(c).length, '보낼 번호가 없으면 부르지 않음');
    ok(await R.seenServer(Array.from({ length: 350 }, (_, i) => String(i + 1))) === 3 && rpcs(c)[0].length === 300 && rpcs(c)[0][0] === 1, '번호는 숫자로 · 한 번에 300개까지 · 표시한 개수를 돌려줌');
    const e = mk(Object.assign({ sb: () => ({ data: null, error: { message: 'x' } }) }, ST)); let v; await quiet(async () => { v = await e.RecordComments.seenServer([1]); }); ok(v === -1, '실패하면 -1');
  }
  { // 학생 홈: 다른 기기에서 읽었으면 알림 없음 · 이 기기에서 읽었는데 서버에 없으면 다시 적음
    const c = mk(Object.assign({ ls: { 'zp_rc_seen:stu1': '[5]' }, sb: q => q.table === 'rpc:record_comments_seen' ? { data: 1, error: null } : { data: [cm({ id: 6, seen_at: '2026-12-08T01:00:00Z' }), cm({ id: 5, seen_at: null })], error: null } }, ST));
    await c.RecordComments.homeLoad(); await tick();
    ok(!c.home.find(x => x.id === 'hz-rc'), '다른 기기에서 읽은 한마디(서버 읽은 때)는 알림 없음');
    ok(JSON.stringify(rpcs(c)) === '[[5]]', '이 기기에서 읽었는데 서버에 못 적은 것은 홈에서 다시 적음');
    ok(arg(c.sb.calls.find(q => q.table === 'record_comments'), 'select') === '*', "홈 알림은 '*'로 읽음 (052 전에 칸 이름을 적으면 오류)");
    const d = mk(Object.assign({ sb: () => ({ data: [cm({ id: 8, seen_at: null })], error: null }) }, ST)); await d.RecordComments.homeLoad();
    ok(d.home.find(x => x.id === 'hz-rc') && !d.home.find(x => x.id === 'hz-rc').hidden && !rpcs(d).length, '안 읽은 한마디는 예전처럼 알림 · 홈에서는 읽음으로 적지 않음 (보러 가야 읽음)');
    const z = mk(Object.assign({ ls: { 'zp_rc_seen:stu1': '[9]' }, sb: () => ({ data: [cm({ id: 9 })], error: null }) }, ST)); await z.RecordComments.homeLoad(); await tick();
    ok(!rpcs(z).length && !z.home.find(x => x.id === 'hz-rc'), '052 전: 기기 기억으로만 (예전 그대로)');
  }
  { // 학교 관리 › 학생 상세
    const mkBox = c => { const sec = el('section'); sec.id = 'schl-rc-sec'; const b = el(); b.id = 'schl-rc'; sec.appendChild(b); c.home.appendChild(sec); return { sec, b }; };
    const L = [cm({ id: 1, record_id: 'rA', body: '<b>결론</b>을 먼저', answer_index: 1, seen_at: null }), cm({ id: 2, record_id: 'rB', author_name: '박교수', seen_at: '2026-12-08T01:00:00Z' }), cm({ id: 3, student_id: 'stu2', seen_at: null })];
    const c = mk({ sb: () => ({ data: L, error: null }) }); const { b } = mkBox(c); await c.RecordComments.stuLoad('stu1', () => true);
    ok(/아직 안 읽은 한마디 <b>1개<\/b>/.test(b.innerHTML) && (b.innerHTML.match(/<li>/g) || []).length === 2 && /&lt;b&gt;결론/.test(b.innerHTML) && /Q2 답변에/.test(b.innerHTML) && /박교수/.test(b.innerHTML), "학생 상세: 이 학생 한마디만 · '안 읽은 한마디 n개' · 누가·어디에 · HTML은 글자로");
    const q = c.sb.calls[0]; ok(arg(q, 'eq') === 'student_id' && arg(q, 'select') === '*' && arg(q, 'limit') === 50, '이 학생 것만 최근 50개');
    ok(b._ctl.recs.map(x => x.dataset.rcrec).join() === 'rA,rB', '한마디마다 그 기록으로 가는 버튼'); b._ctl.recs[1].onclick(); ok(JSON.stringify(c.out.opened[0]) === '["school","rB","stu1"]', '누르면 학교 관리의 기록 창 (돌아오면 학생 상세)');
    const all = mk({ sb: () => ({ data: [cm({ seen_at: '2026-12-08T01:00:00Z' })], error: null }) }), ba = mkBox(all).b; await all.RecordComments.stuLoad('stu1', () => true); ok(/모두 읽었어요/.test(ba.innerHTML), '다 읽었으면 "모두 읽었어요"');
    const old = mk({ sb: () => ({ data: [cm()], error: null }) }), bo = mkBox(old).b; await old.RecordComments.stuLoad('stu1', () => true); ok(!/읽/.test(bo.innerHTML.replace(/<b>[^<]*<\/b>/g, '')) && /<li>/.test(bo.innerHTML), '052 전: 읽음 표시 없이 목록만');
    const none = mk({ sb: () => ({ data: [], error: null }) }), bn = mkBox(none).b; await none.RecordComments.stuLoad('stu1', () => true); ok(/아직 남긴 한마디가 없어요/.test(bn.innerHTML), '없으면 안내');
    const miss = mk({ sb: () => ({ data: null, error: MISSING }) }), m = mkBox(miss); await miss.RecordComments.stuLoad('stu1', () => true); ok(!m.sec.isConnected, '표 없음(050 전): 칸을 숨김');
    for (const [what, sb] of [['못 읽음', () => ({ data: null, error: { message: 'x' } })], ['던짐', () => { throw new Error('x'); }]]) { const x = mk({ sb }), bx = mkBox(x).b; let threw = false; try { await x.RecordComments.stuLoad('stu1', () => true); } catch (_) { threw = true; } ok(!threw && /불러오지 못했어요/.test(bx.innerHTML), `${what}: 다시 열어 달라는 글`); }
    const sw = mk({ sb: () => ({ data: L, error: null }) }), bs = mkBox(sw).b; await sw.RecordComments.stuLoad('stu1', () => false); ok(/불러오는 중|^$/.test(bs.innerHTML), '그사이 다른 학생을 열었으면 그리지 않음');
    const many = mk({ sb: () => ({ data: Array.from({ length: 15 }, (_, i) => cm({ id: i + 1, seen_at: null })), error: null }) }), bm = mkBox(many).b; await many.RecordComments.stuLoad('stu1', () => true);
    ok((bm.innerHTML.match(/<li>/g) || []).length === 12 && /그 밖 3개/.test(bm.innerHTML) && /안 읽은 한마디 <b>15개/.test(bm.innerHTML), '12개까지 보이고 나머지는 개수 (안 읽은 수는 전부)');
    const nb = mk({}); let threw = false; try { await nb.RecordComments.stuLoad('stu1', () => true); } catch (_) { threw = true; } ok(!threw && !nb.sb.calls.length, '칸이 없으면 읽지 않음');
    const h = s => APP.includes(s);
    ok(h("try{ RecordComments.stuLoad(p.id, ()=>this.sel === p.id); }catch(_){}") && h('<section id="schl-rc-sec"><h3>학생에게 남긴 한마디'), '학교 관리 학생 상세(js/04): 칸 한 줄 · try로 한 줄');
  }

  console.log('[11] 이용 보고서 교직원 피드백 절 (2026-12-08 사용자 요청 3번)');
  { const P = { s: new Date('2026-12-01T00:00:00+09:00'), e: new Date('2027-01-01T00:00:00+09:00'), ps: new Date('2026-11-01T00:00:00+09:00'), pe: new Date('2026-12-01T00:00:00+09:00'), plabel: '11월' };
    const sMap = { stu1: { id: 'stu1', dept: '심리학과', college: '사회과학대학' }, stu2: { id: 'stu2', dept: '경제학과', college: '사회과학대학' } };
    const recs = [{ id: 'r4', user_id: 'stu1', created_at: '2026-12-06T01:00:00Z', score: 80 }, { id: 'r2', user_id: 'stu1', created_at: '2026-12-04T01:00:00Z', score: 70 }, { id: 'r3', user_id: 'stu2', created_at: '2026-12-02T01:00:00Z', score: 50 }, { id: 'r1', user_id: 'stu1', created_at: '2026-12-01T03:00:00Z', score: 60 }];
    const C = (id, sid, rid, at, au, seen, x) => Object.assign({ id, student_id: sid, record_id: rid, created_at: at, author_id: au, author_name: 'n', answer_index: null, body: 'b', edited_at: null, seen_at: seen }, x || {});
    const ROWS = [C(1, 'stu1', 'r1', '2026-12-02T01:00:00Z', 'a1', '2026-12-02T05:00:00Z'), C(2, 'stu1', 'r2', '2026-12-05T01:00:00Z', 'a2', null), C(3, 'stu2', 'r3', '2026-12-03T01:00:00Z', 'a1', null), C(4, 'stuX', 'rX', '2026-12-04T01:00:00Z', 'a1', null), C(5, 'stu2', 'r3', '2026-11-15T01:00:00Z', 'a1', null)];
    const mkR = (handler, o = {}) => { const out = { renders: 0, warns: [] };
      const School = { d: o.noD ? null : { sMap, recs, at: 1 }, sel: null, view: 'report', render() { out.renders++; }, rpDelta: (a, b, u) => a === b ? '[같음]' : `[${a - b > 0 ? '+' : ''}${a - b}${u}]` };
      const ctx = vm.createContext({ Promise, console: { warn: (...a) => out.warns.push(a.join(' ')), log() {} }, Set, Date, Math, JSON, Object, Array, String, Number, Proxy, setTimeout, School,
        state: { adminView: 'sch-report', currentUser: { id: 'staff1', role: 'staff' } }, sb: fakeSb(handler), formatDateShort: x => x });
      vm.runInContext([fnSrc('function escapeHtml(s)'), fnSrc('function friendlyErr(e){'), L.find(l => l.startsWith('function errText(')), fnSrc('async function sbAll(make, max)'), obj('RecordComments'), 'this.RecordComments = RecordComments;'].join('\n'), ctx);
      return Object.assign(ctx, { out }); };
    const r = mkR(() => ({ data: ROWS, error: null })), R = r.RecordComments;
    const h0 = R.rpSec(P); ok(/교직원 피드백/.test(h0) && /불러오는 중/.test(h0), '처음엔 "불러오는 중" 절');
    await tick(); await tick();
    const q = r.sb.calls[0]; ok(q.table === 'record_comments' && q.ops.some(o => o[0] === 'gte' && o[2] === P.ps.toISOString()) && q.ops.some(o => o[0] === 'lt' && o[2] === P.e.toISOString()) && has(q, 'range'), '비교 기간 시작 ~ 보고서 기간 끝을 한 번에 · 1,000개씩 나눠 받음(sbAll)');
    ok(r.out.renders === 1, '다 읽으면 보고서를 한 번 다시 그림');
    const h = R.rpSec(P), txt = h.replace(/<[^>]+>/g, '');
    ok(/교직원 2명이 학생 2명에게 한마디 3개/.test(txt), '요약: 남긴 교직원·받은 학생·한마디 수 (학교 관리에 없는 학생·비교 기간 것은 빼고)');
    ok(/읽은 한마디는 33%\(1개\)/.test(txt) && /학생이 읽음33%/.test(txt), '학생이 읽은 비율');
    ok(/1명\(50%\)이 그 뒤 다시 연습/.test(txt) && /받은 뒤 다시 연습1명/.test(txt), '받은 뒤 다시 연습한 학생 (처음 받은 한마디 뒤 기록이 있는 학생)');
    ok(/평균 60점, 그 뒤 첫 연습은 평균 70점/.test(txt) && /1명 중 1명 점수 오름/.test(txt), '한마디 받은 연습 점수 → 그 뒤 첫 점수');
    ok(/남긴 한마디3개\[\+2개\]/.test(txt) && /한마디를 받은 학생2명\[\+1명\]/.test(txt), '비교 기간 대비 (보고서와 같은 rpDelta)');
    const rowsTxt = (h.match(/<tbody>([\s\S]*?)<\/tbody>/) || [])[1].split('</tr>').map(x => x.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')).filter(x => x.length > 1);
    ok(rowsTxt.length === 2 && /심리학과\|1명\|2개\|50%\|1명/.test(rowsTxt[0]) && /경제학과\|1명\|1개\|0%\|0명/.test(rowsTxt[1]), '학과별: 받은 학생·한마디·읽음·다시 연습');
    R.rpSec(P); R.rpSec(P); ok(r.sb.calls.length === 1 && r.out.renders === 1, '다시 그려도 다시 읽지 않음');
    const csv = R.csvRows(P), find = k => (csv.find(x => x[0] === k) || []);
    ok(csv[1][0] === '교직원 피드백 (한마디)' && find('남긴 한마디').join() === '남긴 한마디,3,1' && find('학생이 읽음(%)')[1] === 33 && find('받은 뒤 다시 연습한 학생')[1] === 1 && csv.some(x => x[1] === '심리학과' && x[2] === 1 && x[3] === 2), '엑셀 줄: 항목·학과별');
    r.School.d.at = 2; R.rpSec(P); await tick(); await tick(); ok(r.sb.calls.length === 2, '학교 관리 자료를 새로 읽으면(테스트 계정 빼기 등) 다시 읽음');
  }
  { const P = { s: new Date('2026-12-01'), e: new Date('2027-01-01'), ps: new Date('2026-11-01'), pe: new Date('2026-12-01'), plabel: '11월' };
    const mkR = (handler, o = {}) => { const out = { renders: 0, warns: [] };
      const School = { d: o.noD ? null : { sMap: { stu1: { dept: '심리학과' } }, recs: [], at: 1 }, sel: null, view: 'report', render() { out.renders++; }, rpDelta: () => '' };
      const ctx = vm.createContext({ Promise, console: { warn: (...a) => out.warns.push(a.join(' ')), log() {} }, Set, Date, Math, JSON, Object, Array, String, Number, Proxy, setTimeout, School,
        state: { adminView: o.view || 'sch-report', currentUser: { id: 'staff1' } }, sb: fakeSb(handler), formatDateShort: x => x });
      vm.runInContext([fnSrc('function escapeHtml(s)'), fnSrc('function friendlyErr(e){'), L.find(l => l.startsWith('function errText(')), fnSrc('async function sbAll(make, max)'), obj('RecordComments'), 'this.RecordComments = RecordComments;'].join('\n'), ctx);
      return Object.assign(ctx, { out }); };
    const load = async x => { x.RecordComments.rpSec(P); await tick(); await tick(); return x.RecordComments.rpSec(P); };
    const m = mkR(() => ({ data: null, error: MISSING })); ok(await load(m) === '' && JSON.stringify(m.RecordComments.csvRows(P)) === '[]', '표 없음(050 전): 절·엑셀 줄 없음 (보고서 예전 그대로)');
    const e = mkR(() => ({ data: null, error: { message: 'Failed to fetch' } })), he = await load(e);
    ok(/불러오지 못했어요 \([^)]*인터넷 연결/.test(he) && !/Failed to fetch/.test(he) && e.out.renders === 1, '못 읽음: 알림(우리말, 2026-12-09 errText) · 다시 그리기 되풀이 없음');
    e.RecordComments.rpSec(P); e.RecordComments.rpSec(P); ok(e.sb.calls.length === 1, '못 읽은 뒤 바로는 다시 부르지 않음');
    e.RecordComments._rp.at = Date.now() - 31000; ok(/다시 불러오는 중/.test(e.RecordComments.rpSec(P)) && e.sb.calls.length === 2, '30초 지나 보고서를 다시 열면 다시 읽음');
    const th = mkR(() => { throw new Error('x'); }); let threw = false; try { await load(th); } catch (_) { threw = true; } ok(!threw && /불러오지 못했어요/.test(th.RecordComments.rpSec(P)), '던져도 멈추지 않음');
    let n = 0; const pa = mkR(q => { n++; return n === 1 ? { data: Array.from({ length: 1000 }, (_, i) => ({ id: i + 1, student_id: 'stu1', record_id: 'r', created_at: '2026-12-02T00:00:00Z', author_id: 'a', seen_at: null })), error: null } : { data: null, error: { message: 'x' } }; });
    const hp = await load(pa); ok(/일부만 받아/.test(hp) && /한마디 1000개/.test(hp.replace(/<[^>]+>/g, '')), '1,000개 넘게 받다 끊기면: 받은 만큼 세고 "일부만" 알림');
    const z = mkR(() => ({ data: [{ id: 1, student_id: 'stu1', record_id: 'r', created_at: '2026-11-10T00:00:00Z', author_id: 'a', seen_at: null }], error: null })); ok(/남긴 한마디가 없어요\. \(11월에는 1개\)/.test(await load(z)), '이 기간에 없으면 안내 (비교 기간 개수)');
    const old = mkR(() => ({ data: [{ id: 1, student_id: 'stu1', record_id: 'r', created_at: '2026-12-10T00:00:00Z', author_id: 'a' }], error: null })), ho = await load(old);
    ok(/학생이 읽음<\/span><b>–/.test(ho) && /읽음 기록 전/.test(ho) && !/읽은 한마디는/.test(ho), '052 전(읽은 때 칸 없음): 읽음은 "–"');
    let rel; const st = mkR(() => new Promise(res => { rel = () => res({ data: [], error: null }); })); st.RecordComments.rpSec(P); await tick();
    st.School.d.at = 9; st.RecordComments.rpSec(P); await tick(); rel(); await tick(); await tick(); ok(st.RecordComments._rp.key.includes('|9|'), '읽는 사이 자료가 바뀌면 앞 결과는 버림');
    const nd = mkR(() => ({ data: [], error: null }), { noD: true }); ok(nd.RecordComments.rpSec(P) === '' && JSON.stringify(nd.RecordComments.csvRows(P)) === '[]' && !nd.sb.calls.length, '학교 관리 자료가 없으면 아무것도 안 함');
    const cv = mkR(() => ({ data: [], error: null })), c0 = cv.RecordComments.csvRows(P); ok(/아직 다 불러오지 못했어요/.test(JSON.stringify(c0)) && cv.sb.calls.length === 1, '엑셀을 먼저 누르면: 아직이라고 적고 읽기 시작');
    const away = mkR(() => ({ data: [], error: null }), { view: 'sch-tasks' }); await load(away); ok(away.out.renders === 0, '다른 화면으로 옮겼으면 다시 그리지 않음');
    const h = s => APP.includes(s);
    ok(h("      ${(()=>{ try{ return RecordComments.rpSec(P); }catch(e){ console.warn('[교직원 피드백]', e); return ''; } })()}") && h("    try{ RecordComments.csvRows(P).forEach(r=>rows.push(r)); }catch(e){ console.warn('[교직원 피드백]', e); }") && APP.indexOf('RecordComments.rpSec(P)') > APP.indexOf('SchoolTasks.rpSec(P)'), '보고서(js/04): 연습 과제 절 다음에 try로 한 줄 · 엑셀도 한 줄');
  }
  console.log('[12] 한마디 틀 (2026-12-08 사용자 요청 3번)');
  { const c = mk(), R = c.RecordComments, host = el();
    R.paintStaff(host, 'r1', 'stu1', [cm()], ['0', '1']);
    const h = host.innerHTML, n = (h.match(/data-rctpl="/g) || []).length;
    ok(n === R.TPL.length && n >= 6, `교직원 쓰는 칸에 문장 버튼 ${n}개`);
    ok(h.indexOf('class="rc-tpl"') > -1 && h.indexOf('class="rc-tpl"') < h.indexOf('<textarea data-rcbody'), '글 칸 바로 위에, 접힌 채로');
    ok(!/<details class="rc-tpl" open>/.test(h), '처음엔 접혀 있음');
    ok(/잘한 점/.test(h) && /고칠 점/.test(h), '잘한 점·고칠 점으로 나눔');
    ok(R.TPL.every(t => t[2].length <= 60 && ['good', 'fix'].includes(t[0])), '문장은 짧게 (60자 안)');
    host._tpl = true; R.paintStaff(host, 'r1', 'stu1', [cm()], ['0', '1']);
    ok(/<details class="rc-tpl" open>/.test(host.innerHTML), '펼쳐 둔 채 다시 그려도(남기기·지우기 뒤) 펼친 채로');
    const stu = el(); c.state.currentUser = { id: 'stu1', role: 'student' }; c.sb.calls.length = 0;
    const sc = mk({ user: { id: 'stu1', role: 'student' }, sb: () => ({ data: [cm()], error: null }) }), sh = el(); sh.isConnected = true;
    await sc.RecordComments.mountStudent(sh, 'r1'); await tick(); await tick();
    ok(!/data-rctpl/.test(sh.innerHTML + sh.children.map(x => x.innerHTML || '').join('')), '학생 화면엔 없음');
  }
  { const c = mk(), R = c.RecordComments;
    const ta = { value: '', selectionStart: 0, selectionEnd: 0, dataset: {}, focus() { this.f = true; }, setSelectionRange(a, b) { this.sel = [a, b]; } };
    const box = { querySelector: s => s === '[data-rcbody]' ? ta : null };
    ok(R.tplIns(box, 3) === true && ta.value === R.TPL[3][2] && ta.f && ta.sel[0] === ta.value.length, '빈 칸: 문장만 · 커서는 문장 끝');
    ta.value = '좋았어요.'; ta.selectionStart = ta.selectionEnd = 0;
    R.tplIns(box, 4); ok(ta.value === '좋았어요. ' + R.TPL[4][2], '글 칸을 한 번도 안 눌렀으면 끝에 띄어 넣음 (커서 0이어도)');
    ta.dataset.rcused = '1'; ta.value = '앞말뒷말'; ta.selectionStart = ta.selectionEnd = 2;
    R.tplIns(box, 0); ok(ta.value === '앞말 ' + R.TPL[0][2] + ' 뒷말' && ta.sel[0] === ('앞말 ' + R.TPL[0][2] + ' ').length, '눌렀던 칸: 커서 자리에, 앞뒤 띄어 넣기');
    ta.value = '앞말 가운데 뒷말'; ta.selectionStart = 3; ta.selectionEnd = 6;
    R.tplIns(box, 1); ok(ta.value === '앞말 ' + R.TPL[1][2] + ' 뒷말', '골라 둔 글은 문장으로 바꿈 (띄어쓰기 겹치지 않음)');
    const before = ta.value; ok(R.tplIns(box, 1) === false && ta.value === before, '이미 들어 있는 문장은 또 넣지 않음');
    ta.value = 'ㄱ'.repeat(490); ta.selectionStart = ta.selectionEnd = 490; const t0 = c.out.toasts.length;
    ok(R.tplIns(box, 2) === false && ta.value.length === 490 && c.out.toasts.length === t0 + 1 && /500자/.test(c.out.toasts[t0]), '500자를 넘으면 넣지 않고 알림');
    ok(R.tplIns(box, 99) === false && R.tplIns(null, 0) === false && R.tplIns({ querySelector: () => null }, 0) === false, '없는 문장·칸이면 아무것도 안 함 (멈추지 않음)');
    const bare = { value: '' }; ok(R.tplIns({ querySelector: () => bare }, 5) === true && bare.value === R.TPL[5][2], 'focus·선택 자리를 못 쓰는 칸이어도 넣음');
    ok(c.sb.calls.length === 0, '문장을 넣기만 해서는 서버에 아무것도 안 보냄 (한마디 남기기를 눌러야)');
  }
  { const c = mk(), R = c.RecordComments; R.TPL = [['good', '<i>', '<b>굵게</b> & "따옴표"']];
    const h = R.tplHtml(false); ok(!/<b>굵게/.test(h) && /&lt;b&gt;굵게/.test(h) && !/title="<i>"/.test(h), '문장·제목에 HTML이 섞여도 글자로');
  }
  { ok(APP.includes("(()=>{ try{ return this.tplHtml(box._tpl); }catch(_){ return ''; } })()"), '쓰는 칸: try로 감쌈 (틀이 깨져도 한마디는 쓸 수 있음)');
  }
  console.log('[13] 한마디 뒤 다시 연습했는지 (2026-12-08 사용자 요청)');
  { const T = '2026-12-01T03:00:00Z', later = d => `2026-12-0${d}T03:00:00Z`;
    const ORIG = [{ id: 'a0', record_id: 'r1', question_index: 0, question_text: '자기소개 해 주세요.', score: 70, kind: 'question' }, { id: 'a1', record_id: 'r1', question_index: 1, question_text: '최근 관심 있는 사회 이슈는?', score: 59, kind: 'question' }, { id: 'a1f', record_id: 'r1', question_index: 2, question_text: '꼬리 질문', score: 50, kind: 'followup' }];
    const RECS = [{ id: 'rB', created_at: later(3), purpose: 'review' }, { id: 'rC', created_at: later(5), purpose: null }, { id: 'rD', created_at: later(6), purpose: null }];
    const LA = [{ id: 'b1', record_id: 'rB', question_text: '  최근 관심 있는\n사회 이슈는? ', score: 72, kind: 'question' }, { id: 'c1', record_id: 'rC', question_text: '최근 관심 있는 사회 이슈는?', score: 80, kind: 'question' }, { id: 'd1', record_id: 'rD', question_text: '최근 관심 있는 사회 이슈는?', score: 90, kind: 'followup' }, { id: 'd2', record_id: 'rD', question_text: '꼬리 질문', score: 99, kind: 'question' }];
    const route = (o = {}) => q => { const sel = arg(q, 'select');
      if (q.table === 'interview_answers' && /question_index/.test(sel)) return o.origErr ? { data: null, error: { message: 'x' } } : { data: (o.orig || ORIG).filter(a => (arg(q, 'in') === 'record_id' ? (q.ops.find(x => x[0] === 'in') || [])[2] : []).includes(a.record_id)), error: null };
      if (q.table === 'interview_records') return o.recErr ? { data: null, error: { message: 'y' } } : { data: o.recs || RECS, error: null };
      if (q.table === 'interview_answers') { if (o.laErr) return { data: null, error: { message: 'z' } }; const ids = (q.ops.find(x => x[0] === 'in') || [])[2] || []; const [fr, to] = (q.ops.find(x => x[0] === 'range') || []).slice(1); const rows = (o.la || LA).filter(a => ids.includes(a.record_id)); return { data: rows.slice(fr || 0, (to == null ? rows.length : to + 1)), error: null }; }
      return { data: [], error: null }; };
    const C = [cm({ id: 11, record_id: 'r1', student_id: 'stu1', answer_index: 1, created_at: T }), cm({ id: 12, record_id: 'r1', student_id: 'stu1', answer_index: 0, created_at: T }), cm({ id: 13, record_id: 'r1', student_id: 'stu1', answer_index: null, created_at: T }),
      cm({ id: 14, record_id: 'r1', student_id: 'stu1', answer_index: 2, created_at: T }), cm({ id: 15, record_id: 'r1', student_id: 'stu2', answer_index: 1, created_at: T }), cm({ id: 16, record_id: 'r1', student_id: 'stu1', answer_index: 1, created_at: later(4) })];
    const c = mk({ sb: route() }), R = c.RecordComments;
    const m = await R.afterFor('stu1', C);
    ok(m[11] && m[11].at === later(3) && m[11].score === 72 && m[11].prev === 59 && m[11].n === 2 && m[11].review === true, 'Q2 한마디: 첫 다시 연습 12.03 복습 72점 · 처음 59점 · 모두 2번 (띄어쓰기·줄바꿈 무시, 꼬리질문으로 나온 같은 글은 안 셈)');
    ok(m[12] && m[12].none === true, 'Q1 한마디: 그 뒤 같은 질문 없음 → 아직 안 함');
    ok(!(13 in m), '면접 전체에 남긴 한마디는 셈하지 않음');
    ok(!(14 in m), '꼬리질문에 남긴 한마디(질문 글을 모름)는 아무것도 안 보임');
    ok(!(15 in m), '다른 학생 한마디는 빼기');
    ok(m[16] && m[16].at === later(5) && m[16].score === 80 && m[16].n === 1, '한마디보다 앞선 기록은 안 셈 (12-04 한마디 → 12-05 기록만)');
    const recQ = c.sb.calls.find(q => q.table === 'interview_records');
    ok(recQ && arg(recQ, 'eq') === 'user_id' && (recQ.ops.find(o => o[0] === 'eq') || [])[2] === 'stu1' && (recQ.ops.find(o => o[0] === 'gt') || [])[2] === T, '그 학생 기록 중 가장 이른 한마디 뒤 것만 읽음');
    ok(!c.sb.calls.some(q => ['insert', 'update', 'delete', 'upsert'].some(k => has(q, k))), '읽기만 함');
    ok(Object.keys(await R.afterFor('stu1', [])).length === 0 && Object.keys(await R.afterFor('', C)).length === 0 && Object.keys(await R.afterFor('stu1', [C[2]])).length === 0, '질문 한마디가 없으면 서버에 묻지 않고 빈 결과');
    for (const [nm, o] of [['처음 답 못 읽음', { origErr: true }], ['기록 못 읽음', { recErr: true }], ['뒤 기록 답 못 읽음', { laErr: true }]]) { const x = mk({ sb: route(o) }); ok(await x.RecordComments.afterFor('stu1', C) === null, `${nm} → null (아무것도 안 보임)`); }
    { const x = mk({ sb: () => { throw new Error('boom'); } }); ok(await x.RecordComments.afterFor('stu1', C) === null, '서버 부르기가 던져도 null'); }
    { const many = Array.from({ length: 150 }, (_, i) => ({ id: 'm' + i, created_at: later(2), purpose: null })), la = [];
      many.forEach((r, i) => { for (let k = 0; k < 8; k++) la.push({ id: r.id + '-' + k, record_id: r.id, question_text: k === 7 && i === 149 ? '최근 관심 있는 사회 이슈는?' : '다른 질문 ' + k, score: 66, kind: 'question' }); });
      const x = mk({ sb: route({ recs: many, la }) }); const mm = await x.RecordComments.afterFor('stu1', [C[0]]);
      ok(mm[11] && mm[11].score === 66 && mm[11].n === 1, '뒤 기록 150개·답 1,200개 (100개씩 나눠 1,000행 넘게) — 마지막 것도 찾음');
    }
    // 글
    ok(R.afterHtml({ at: later(3), score: 72, prev: 59, n: 2 }) === '<p class="rc-after on">학생이 이 질문을 다시 연습했어요 · 12-03 · 59점 → 72점 (▲ 13) · 모두 2번</p>', '다시 연습: 날짜 · 처음 → 다시 (차이) · 몇 번');
    ok(/72점 → 60점 \(▼ 12\)/.test(R.afterHtml({ at: later(3), score: 60, prev: 72, n: 1 })) && /(같음)/.test(R.afterHtml({ at: later(3), score: 60, prev: 60, n: 1 })) && !/모두/.test(R.afterHtml({ at: later(3), score: 60, prev: 60, n: 1 })), '내려가면 ▼ · 같으면 같음 · 1번이면 횟수 안 붙임');
    ok(/연습했어요 · 12-03 · 72점<\/p>$/.test(R.afterHtml({ at: later(3), score: 72, prev: null, n: 1 })) && /연습했어요 · 12-03<\/p>$/.test(R.afterHtml({ at: later(3), score: null, prev: 59, n: 1 })), '점수가 없으면 있는 것만');
    ok(R.afterHtml({ none: true }) === '<p class="rc-after">아직 이 질문을 다시 연습하지 않았어요.</p>' && R.afterHtml(null) === '' && R.afterHtml(undefined) === '', '아직 안 함 · 없으면 빈 글');
    ok(!/<b>/.test(R.afterHtml({ at: '<b>x</b>', score: 1, prev: 1, n: 1 })), '날짜 칸에 HTML이 와도 글자로');
    ok(R.afterShort({ at: later(3), score: 72, prev: 59, n: 1 }) === ' · 다시 연습함 59→72점' && R.afterShort({ none: true }) === ' · 아직 다시 연습 안 함' && R.afterShort(undefined) === '', '학생 상세 목록용 짧은 글');
    // 교직원 기록 창에 붙이기
    const lis = [11, 12, 13].map(id => ({ dataset: { rcid: String(id) }, html: '', querySelector() { return this.html ? {} : null; }, insertAdjacentHTML(_, h) { this.html += h; } }));
    const box = { isConnected: true, querySelectorAll: sel => sel === 'li.rc-item[data-rcid]' ? lis : [] };
    const y = mk({ sb: route() }); await y.RecordComments.afterMount(box, 'stu1', C);
    ok(/59점 → 72점/.test(lis[0].html) && /아직 이 질문을/.test(lis[1].html) && lis[2].html === '' && box._after && box._after[11], '다 읽으면 그린 줄에 덧붙임 (면접 전체 한마디엔 없음) · 다음 그리기용으로 기억');
    await y.RecordComments.afterMount(box, 'stu1', C); ok((lis[0].html.match(/rc-after/g) || []).length === 1, '두 번 불려도 한 줄');
    const gone = { isConnected: false, querySelectorAll: () => lis.map(l => Object.assign(l, { html: '' })) }; lis.forEach(l => { l.html = ''; });
    const z = mk({ sb: route() }); await z.RecordComments.afterMount(gone, 'stu1', C); ok(lis.every(l => l.html === '') && !gone._after, '읽는 사이 창을 닫으면 붙이지 않음');
    const w = mk({ sb: route({ recErr: true }) }), wb = { isConnected: true, querySelectorAll: () => lis }; await w.RecordComments.afterMount(wb, 'stu1', C); ok(lis.every(l => l.html === '') && !wb._after, '못 읽으면 아무것도 안 붙임 (예전 그대로)');
    // 다시 그려도
    const host = el(); host._after = { 11: { at: later(3), score: 72, prev: 59, n: 1 } };
    R.paintStaff(host, 'r1', 'stu1', [C[0], C[2]], ['0', '1']);
    ok(/data-rcid="11"/.test(host.innerHTML) && /59점 → 72점/.test(host.innerHTML) && (host.innerHTML.match(/rc-after/g) || []).length === 1, '남기기·지우기 뒤 다시 그려도 보임 (기억한 것으로)');
    const stu = R.item(C[0], false, null, '최근 관심 있는 사회 이슈는?', false, null); ok(!/data-rcid/.test(stu) && !/rc-after/.test(stu), '학생 화면엔 없음');
    // 이어 붙인 자리
    ok(APP.includes("try{ this.afterMount(box, sid, r.data || []); }catch(_){}") && APP.includes("try{ const m = await this.afterFor(sid, L.slice(0, 12));"), '기록 창·학생 상세에서 try로 부름 (기다리지 않거나 목록을 먼저 그림)');
  }
  console.log('[14] 한마디 틀 내 문장 (2026-12-08 사용자 요청 3번)');
  { const c = mk(), R = c.RecordComments, key = 'zp_rc_mytpl:staff1';
    ok(R.myGet().length === 0 && /rc-tpl-none/.test(R.myHtml()) && /data-rctpladd/.test(R.myHtml()), '처음엔 비어 있음 · 안내 글 · 더하기 버튼');
    ok(R.myAdd('  결론부터   다시\n말해 보세요. ') === true && R.myGet()[0] === '결론부터 다시 말해 보세요.' && JSON.parse(c.store.get(key))[0] === '결론부터 다시 말해 보세요.', '지금 쓴 글을 저장 (띄어쓰기 정리) · 계정별 칸');
    const t0 = c.out.toasts.length;
    ok(R.myAdd('') === false && /먼저 글 칸/.test(c.out.toasts[t0]), '빈 글: 저장 안 하고 알림');
    ok(R.myAdd('결론부터 다시 말해 보세요.') === false && /이미 있는/.test(c.out.toasts[t0 + 1]), '같은 문장: 두 번 안 넣음');
    ok(R.myAdd(R.TPL[0][2]) === false && R.myGet().length === 1, '정해 둔 문장과 같으면 안 넣음');
    ok(R.myAdd('가'.repeat(121)) === false && /120자/.test(c.out.toasts[c.out.toasts.length - 1]) && R.myAdd('가'.repeat(120)) === true, '120자까지');
    for (let i = 0; i < 10; i++) R.myAdd('문장 ' + i);
    ok(R.myGet().length === 12 && R.myAdd('하나 더') === false && /12개까지/.test(c.out.toasts[c.out.toasts.length - 1]), '12개까지 · 넘으면 알림');
    ok(R.myDel(0) === true && R.myGet().length === 11 && R.myGet()[0] === '가'.repeat(120) && /지웠어요/.test(c.out.toasts[c.out.toasts.length - 1]), '지우기: 확인 창 없이 바로');
    ok(R.myDel(99) === false && R.myDel(-1) === false && R.myGet().length === 11, '없는 번호는 아무것도 안 함');
    const h = R.myHtml(); ok((h.match(/data-rctplm="/g) || []).length === 11 && (h.match(/data-rctplx="/g) || []).length === 11 && /이 기기에만/.test(h), '내 문장마다 넣기·지우기 버튼 · "이 기기에만"');
  }
  { const c = mk({ ls: { 'zp_rc_mytpl:staff1': '{깨짐' } }); ok(c.RecordComments.myGet().length === 0, '저장된 값이 깨져 있으면 빈 목록 (멈추지 않음)'); }
  { const c = mk({ ls: { 'zp_rc_mytpl:staff1': JSON.stringify({ a: 1 }) } }); ok(c.RecordComments.myGet().length === 0, '배열이 아니면 빈 목록'); }
  { const c = mk({ ls: { 'zp_rc_mytpl:staff1': JSON.stringify([1, null, ' ', '좋아요', 'x'.repeat(300)].concat(Array.from({ length: 20 }, (_, i) => 'n' + i))) } });
    const L = c.RecordComments.myGet(); ok(L[0] === '좋아요' && L[1].length === 120 && L.length === 12, '이상한 값은 빼고 · 120자로 자르고 · 12개까지'); }
  { const c = mk({ ls: { 'zp_rc_mytpl:other': JSON.stringify(['남의 문장']) } }); ok(c.RecordComments.myGet().length === 0, '다른 계정의 내 문장은 안 보임'); }
  { const c = mk({ lsFail: true }); ok(c.RecordComments.myAdd('좋아요') === false && /저장하지 못했어요/.test(c.out.toasts[0]), '기기에 저장 못 하면 알림 · 저장 안 됨'); }
  { const c = mk({ user: null }); ok(c.RecordComments.myAdd('좋아요') === false && c.store.size === 0, '로그인이 없으면 저장 안 함'); }
  { const c = mk(), R = c.RecordComments; R.myAdd('<b>굵게</b> "따옴표"'); const h = R.myHtml(); ok(!/<b>굵게/.test(h) && /&lt;b&gt;굵게/.test(h), '내 문장에 HTML이 섞여도 글자로');
    const ta = { value: '앞말', dataset: {}, focus() {}, setSelectionRange() {} }; ok(R.tplIns({ querySelector: () => ta }, -1, R.myGet()[0]) === true && ta.value === '앞말 <b>굵게</b> "따옴표"', '내 문장 누르면 글 칸에 넣음 (정해 둔 문장과 같은 방법)');
    ok(R.tplIns({ querySelector: () => ta }, -1, undefined) === false, '없는 내 문장 번호면 아무것도 안 함');
    const host = el(); R.paintStaff(host, 'r1', 'stu1', [], ['0']); ok(/rc-tpl-mine/.test(host.innerHTML) && /data-rctplm="0"/.test(host.innerHTML) && host.innerHTML.indexOf('rc-tpl-mine') < host.innerHTML.indexOf('</details>'), '교직원 쓰는 칸의 자주 쓰는 문장 안에 "내 문장" 줄');
    ok(c.sb.calls.length === 0, '내 문장은 서버에 보내지 않음 (기기에만)');
  }
  ok(APP.includes("try{ return this.myHtml(); }catch(_){ return ''; }") && APP.includes("if(this.myAdd(t ? t.value : '')) re();") && APP.includes("if(this.myDel(+b.dataset.rctplx)) re();"), '쓰는 칸: try로 감쌈 · 더하기·지우기 뒤 다시 그림(쓰던 글 그대로)');
  done();
})().catch(e => { console.error(e); process.exitCode = 1; });
