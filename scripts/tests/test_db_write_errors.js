// 실행: node scripts/tests/test_db_write_errors.js index.html
// 2026-12-03 결과를 보지 않던 DB 쓰기 6곳 — supabase-js 는 실패해도 오류를 던지지 않고 { error } 로 돌려줌.
//   try{ await sb… }catch(_){} 로만 감싸면 저장·삭제가 실패해도 아무도 모름 ('모두 지웠어요'라고 나오는데 남아 있는 등)
//   → 결과(error)를 보고, 사용자에게 중요한 것은 알림 · 나머지는 콘솔에 남김. 화면은 멈추지 않음
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2]);
const L = APP.split('\n');
const F = finders(L);
const { ok, done } = checker();
const sliceOf = name => finders(L.slice(F.at(l => l.startsWith(`const ${name} = {`))));
const m = (name, heads) => { const S = sliceOf(name); return heads.map(h => S.fnSrc(h).trim().replace(/,\s*$/, '')).join(',\n'); };

/** 가짜 supabase: 표·동작마다 돌려줄 결과를 정함 ('throw' 면 인터넷 끊김처럼 던짐) */
function fakeSb(plan = {}) {
  const calls = [];
  return { calls, from(table) { const q = { table, op: 'select', args: [] };
    const chain = { then(res, rej) { calls.push(q.table + '.' + q.op); const p = plan[q.table + '.' + q.op];
      if (p === 'throw') return Promise.reject(new Error('Failed to fetch')).then(res, rej);
      return Promise.resolve(p || { data: q.op === 'delete' ? (q.ids || []).map(id => ({ id })) : [], error: null }).then(res, rej); } };
    ['select', 'eq', 'order', 'maybeSingle', 'limit', 'single'].forEach(k => chain[k] = () => chain);   // 2026-12-07 limit·single 더함 ([5]·[6])
    chain.in = (col, ids) => { if (col === 'id') q.ids = ids; return chain; };
    ['insert', 'upsert', 'update', 'delete'].forEach(k => chain[k] = (...a) => { q.op = k; q.args = a; return chain; });
    return chain; } };
}
function ctxOf(sb, extra = {}) {
  const toasts = [], warns = [];
  const ctx = vm.createContext(Object.assign({ sb, state: { currentUser: { id: 'u1', isAdmin: true }, historyRecords: [{ id: 1 }, { id: 2 }] }, Promise, Set, String, Error, JSON, Object, Array, Math,
    console: { warn: (...a) => warns.push(a.map(String).join(' ')), log() {} }, showToast: (msg, kind) => toasts.push([kind, msg]), confirm: () => true, friendlyErr: e => String(e && e.message || e),
    Activity: { log() {} }, renderDashboard() {}, localStorage: { setItem() {}, getItem() { return ''; } }, document: { getElementById: () => null } }, extra));
  return { ctx, toasts, warns };
}

console.log('[1] 내 면접 기록 모두 지우기 (HistoryPage.delAll)');
const HP = m('HistoryPage', ['  async _wipe(ids){', '  async delAll(){']);
async function delAll(plan) {
  const sb = fakeSb(plan); const { ctx, toasts, warns } = ctxOf(sb, { sbAll: make => make() });
  vm.runInContext('this.H = {\n' + HP + ',\nrender(){}, f: "" };', ctx);
  const recs = { data: [{ id: 1 }, { id: 2 }], error: null };
  sb.from = (orig => t => { const c = orig.call(sb, t); if (t === 'interview_records') { const sel = c.select; c.select = () => { c.then = (res) => Promise.resolve(recs).then(res); c.select = sel; return c; }; } return c; })(sb.from);
  await ctx.H.delAll(); return { toasts, warns, calls: sb.calls };
}
(async () => {
  { const r = await delAll({});
    ok(r.toasts.length === 1 && r.toasts[0][0] === 'ok' && /2건을 모두 지웠어요/.test(r.toasts[0][1]), '모두 성공 → "모두 지웠어요": ' + JSON.stringify(r.toasts)); }
  { const r = await delAll({ 'answer_retries.delete': { data: null, error: { message: 'permission denied' } } });
    ok(r.toasts.length === 1 && r.toasts[0][0] === 'warn' && /다시 답한 기록 일부를 지우지 못했/.test(r.toasts[0][1]), '다시 답한 기록 지우기가 거절됨(권한 등) → "모두 지웠어요"라고 하지 않고 알림: ' + JSON.stringify(r.toasts));
    ok(r.warns.some(w => /다시 답하기 기록/.test(w)), '콘솔에도 남김'); }
  { const r = await delAll({ 'answer_retries.delete': 'throw' });
    ok(r.toasts.length === 1 && r.toasts[0][0] === 'warn', '인터넷이 끊겨 던짐 → 멈추지 않고 알림'); }
  { const r = await delAll({ 'answer_retries.delete': { data: null, error: { message: 'x' } } });
    ok(/면접 기록 2건을 지웠어요/.test((r.toasts[0] || [])[1]), '면접 기록 지우기는 그대로 진행 (다시 답한 기록 실패에 막히지 않음)'); }

  console.log('[2] 오늘의 질문 완료 (DailyQ.done)');
  const DQ = m('DailyQ', ['  async done(score){']);
  async function dq(plan) { const sb = fakeSb(plan); const { ctx, toasts, warns } = ctxOf(sb, { PracticeKit: { uid: () => 'u1', today: () => '2026-12-03' } }); let rendered = 0;
    vm.runInContext('this.D = {\n' + DQ + ',\nday(){ return "2026-12-03"; }, q: { q: "자기소개" } };', ctx); ctx.D.render = () => rendered++; await ctx.D.done(80); return { toasts, warns, rendered }; }
  { const r = await dq({}); ok(!r.toasts.length && r.rendered === 1, '저장 성공 → 알림 없이 화면만 새로 그림'); }
  { const r = await dq({ 'daily_q.upsert': { data: null, error: { message: 'duplicate key' } } });
    ok(r.toasts.length === 1 && r.toasts[0][0] === 'warn' && r.rendered === 1, '저장 거절 → 알림, 화면은 그대로 그림'); ok(r.warns.some(w => /오늘의 질문/.test(w)), '콘솔에도 남김'); }
  { const r = await dq({ 'daily_q.upsert': 'throw' }); ok(r.toasts.length === 1 && r.rendered === 1, '인터넷 끊김 → 멈추지 않고 알림'); }

  console.log('[3] 관리자: 목소리 사용 내역 읽음 표시 (TcLive.markSeen)');
  const TL = m('TcLive', ['  markSeen(){']);
  async function seen(plan) { const sb = fakeSb(plan); const { ctx, warns } = ctxOf(sb); vm.runInContext('this.T = {\n' + TL + ',\nKEY: "k", remoteKey(){ return "rk"; }, setBadge(){} };', ctx);
    let threw = false; try { ctx.T.markSeen(); } catch (_) { threw = true; } await new Promise(r => setTimeout(r, 5)); return { warns, threw, rs: ctx.T.remoteSeen }; }
  { const r = await seen({ 'app_settings.upsert': { data: null, error: { message: 'rls' } } }); ok(!r.threw && r.rs && r.warns.some(w => /읽음 표시 저장/.test(w)), '저장 거절 → 화면은 읽음으로 바뀌고 콘솔에 남김'); }
  { const r = await seen({ 'app_settings.upsert': 'throw' }); ok(!r.threw && r.warns.some(w => /읽음 표시 저장/.test(w)), '인터넷 끊김 → 멈추지 않고 콘솔에 남김'); }
  { const r = await seen({}); ok(!r.threw && !r.warns.length, '성공 → 남길 것 없음'); }

  console.log('[4] 연습 도구 (PracticeKit) — 결과를 보는지');
  const PK = sliceOf('PracticeKit'); const grade = PK.fnSrc('  async grade('), rwd = PK.fnSrc('  async rewriteData(o){'), rwo = PK.fnSrc('  async openRewrite(k){');
  ok(/const \{ error \} = await sb\.from\('answer_retries'\)\.insert/.test(grade) && /if\(rErr\)\{[^}]*showToast\(/.test(grade), '다시 답한 기록 저장: 결과를 보고 실패하면 알림 (채점 결과는 화면에 그대로)');
  ok([rwd, rwo].every(s => /const \{ error \} = await sb\.from\('answer_rewrites'\)\.upsert[^;]*;\s*if\(error\) console\.warn/.test(s)), '고친 답변 저장(2곳): 결과를 봄 — 못 남겨도 고친 답변은 보여 줌');
  ok(![grade, rwd, rwo].some(s => /try\{ await sb\.from\([^)]*\)\.(insert|upsert|update|delete)\([^;]*\); \}catch\(_\)\{\}/.test(s)), '결과를 버리는 쓰기(try{ await sb… }catch(_){})가 남아 있지 않음');
  // 2026-12-07 남아 있던 두 곳 — 결과를 버리던 update
  console.log('[5] 관리자: 승인 캡처 지우기 (ApprovalAdmin.delProof)');
  const DP = m('ApprovalAdmin', ['  async delProof(id){']);
  async function delProof(plan, rmErr) { const sb = fakeSb(plan); const removed = [];
    sb.storage = { from: () => ({ remove: async p => { removed.push(...p); return { data: null, error: rmErr || null }; } }) };
    const { ctx, toasts } = ctxOf(sb, { zConfirm: async () => true }); let loaded = 0;
    vm.runInContext('this.A = {\n' + DP + ',\nrows: [{ id: 7, proof_path: "u1/a.png" }], urls: { "u1/a.png": "blob:x" } };', ctx); ctx.A.load = () => loaded++;
    await ctx.A.delProof(7); return { toasts, loaded, removed, calls: sb.calls, urls: ctx.A.urls }; }
  { const r = await delProof({}); ok(r.toasts.length === 1 && r.toasts[0][1] === '캡처를 지웠어요.' && r.loaded === 1 && !r.urls['u1/a.png'], '성공 → 지웠다고 알림, 목록 새로'); }
  { const r = await delProof({ 'approval_requests.update': { data: null, error: { message: 'permission denied' } } });
    ok(r.toasts.length === 1 && r.toasts[0][0] === 'warn' && /지운 표시를 남기지 못했어요/.test(r.toasts[0][1]) && r.loaded === 1, '표시 저장 거절 → "지웠어요" 대신 경고 (예전엔 성공처럼 보임), 목록은 새로'); }
  { const r = await delProof({}, { message: 'not found' });
    ok(r.toasts[0][0] === 'warn' && !r.calls.includes('approval_requests.update') && r.loaded === 0, '파일 지우기 실패 → 표시하지 않고 멈춤 (예전 그대로)'); }

  console.log('[6] 관리자: 목소리 문장 녹음본으로 저장 (TcLive.saveLine)');
  const SL = m('TcLive', ['  async saveLine(btn, key){']);
  async function save(plan) { const sb = fakeSb(Object.assign({ 'voice_lines.select': { data: [{ id: 'v1' }], error: null } }, plan)); let gen = 0;
    const { ctx, toasts } = ctxOf(sb, { loadTtsSettings: () => ({}), ttsEngineLabel: () => 'x', recCostWord: () => 'x', recOpts: (t, o) => o,
      callGenerateAudio: async () => { gen++; return {}; }, VoiceBank: { load: async () => {} }, TcCredit: { load() {} } });
    vm.runInContext('this.T = {\n' + SL + ',\n_save: { k: "안녕하세요" }, render(){} };', ctx);
    const btn = { disabled: false, textContent: '' }; await ctx.T.saveLine(btn, 'k'); return { toasts, gen, btn, calls: sb.calls }; }
  { const r = await save({}); ok(r.gen === 1 && r.calls.includes('voice_lines.update') && /저장했어요/.test((r.toasts[0] || [])[1]), '있는 문장 켜기 성공 → 녹음하고 저장했다고 알림'); }
  { const r = await save({ 'voice_lines.update': { data: null, error: { message: 'permission denied' } } });
    ok(r.gen === 0 && /저장 실패: permission denied/.test((r.toasts[0] || [])[1]) && !r.btn.disabled, '켜기 거절 → 녹음(크레딧)하지 않고 실패 알림, 버튼 다시 누를 수 있음 (예전엔 녹음까지 진행)'); }
  { const r = await save({ 'voice_lines.update': 'throw' }); ok(r.gen === 0 && /저장 실패/.test((r.toasts[0] || [])[1]), '인터넷 끊김 → 멈추지 않고 실패 알림'); }
  console.log('[7] 앱 전체 — 결과를 버리는 DB 쓰기 줄이 없는지');   // 2026-12-07 새로 생기지 않게
  { const bad = L.map((l, i) => [i + 1, l]).filter(([, l]) => /(^|[;{]|else)\s*await sb\.from\([^)]*\)\.(insert|update|upsert|delete)\(/.test(l));
    ok(bad.length === 0, '`await sb.from(…).insert/update/upsert/delete(…)`의 결과를 받지 않는 줄 0개' + (bad.length ? ' — ' + bad.map(b => b[0] + ': ' + b[1].trim().slice(0, 80)).join(' | ') : '')); }
  done();
})();
