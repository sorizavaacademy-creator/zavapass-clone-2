// 실행: node scripts/tests/test_auth_watch.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-07 로그인이 저절로 끊긴 것을 알려 주기 (js/02 AuthWatch)
//   예전: 계정 삭제·다른 창 로그아웃·로그인 갱신 실패로 끊겨도 화면은 로그인한 채로 남고 저장이 조용히 401로 실패
//   지금: supabase-js의 SIGNED_OUT을 받아 1.5초 뒤 확인 → '로그인이 끊겼어요' 띠 + '다시 로그인' 버튼. 직접 로그아웃·면접 중에는 띄우지 않음
const vm = require('vm'), path = require('path');
const { readApp, finders, checker, mkClock } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { obj } = finders(L);
const { ok, done } = checker();
const SRC = obj('AuthWatch');

/** 가짜 화면·supabase. opt.session: getSession이 돌려줄 세션, opt.busy: 면접 중인지 */
function make(opt = {}) {
  const clock = mkClock(0), els = {}, toasts = [], warns = [], log = [];
  const mkEl = () => { const e = { hidden: false, className: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, btn: { onclick: null } };
    e.querySelector = () => e.btn; return e; };
  const document = { getElementById: id => els[id] || null, createElement: () => mkEl(), body: { appendChild: e => { els[e.id] = e; } } };
  let cb = null; const env = { busy: !!opt.busy, session: opt.session || null };
  const sb = { auth: opt.noAuthEvents ? {} : { onAuthStateChange: f => { cb = f; return { data: { subscription: { unsubscribe() {} } } }; },
    getSession: async () => ({ data: { session: env.session }, error: null }) } };
  const state = { currentUser: { id: 'u1' } };
  const ctx = vm.createContext({ sb, state, document, console: { warn: (...a) => warns.push(a.join(' ')), log() {} },
    setTimeout: clock.setTimeout, setInterval: clock.setInterval, clearInterval: clock.clearInterval,
    Activity: { hb: 7 }, stopLiveRefresh: () => log.push('stopLive'), interviewInProgress: () => env.busy,
    handleLogout: async (o) => { log.push('logout' + (o && o.quiet ? ':quiet' : '') + (o && o.gone ? ':gone' : '')); state.currentUser = null; }, showScreen: s => log.push('screen:' + s), showToast: (m, k) => toasts.push([k, m]) });
  vm.runInContext(SRC + '\nthis.A = AuthWatch; AuthWatch.init();', ctx);
  return { A: ctx.A, ctx, clock, els, toasts, warns, log, state, env, fire: (ev, ses) => cb && cb(ev, ses) };
}
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setTimeout(r, 0)); };
const wait = async (t, ms) => { t.clock.tick(ms, 100); await flush(); };
const banner = t => t.els['auth-banner'];
const shown = t => !!(banner(t) && !banner(t).hidden);

(async () => {
  console.log('[1] 로그인이 저절로 끊김');
  { const t = make(); t.fire('SIGNED_OUT', null);
    await wait(t, 1000); ok(!shown(t), '1.5초 전에는 띄우지 않음 (직접 로그아웃이면 그사이 정리됨)');
    await wait(t, 600); ok(shown(t) && t.A.lost, '1.5초 뒤 세션이 없고 아직 로그인 화면 상태 → "로그인이 끊겼어요" 띠');
    ok(t.ctx.Activity.hb === null && t.log.includes('stopLive'), '401만 쌓이는 접속 표시·관리자 새로고침 반복을 멈춤');
    ok(t.state.currentUser && !t.log.includes('logout'), '화면을 저절로 바꾸지 않음 (보던 결과·글이 그대로)');
    t.fire('SIGNED_OUT', null); await wait(t, 2000); ok(Object.keys(t.els).length === 1, '두 번 와도 띠는 하나'); }

  console.log('[2] 직접 로그아웃·다시 로그인됨 — 띄우지 않음');
  { const t = make(); t.fire('SIGNED_OUT', null); t.state.currentUser = null;   // handleLogout이 signOut 뒤 바로 비움
    await wait(t, 2000); ok(!banner(t) && !t.A.lost, '로그아웃 버튼(handleLogout)·기간 만료·이용 중지 → 띠 없음'); }
  { const t = make({ session: { user: { id: 'u1' } } }); t.fire('SIGNED_OUT', null);
    await wait(t, 2000); ok(!banner(t) && !t.A.lost, '그사이 세션이 다시 생김(다른 창에서 로그인) → 띠 없음'); }
  { const t = make(); t.fire('TOKEN_REFRESHED', {}); t.fire('INITIAL_SESSION', null); await wait(t, 2000);
    ok(!banner(t), '다른 알림(TOKEN_REFRESHED·INITIAL_SESSION)에는 반응하지 않음'); }

  console.log('[3] 면접 중');
  { const t = make({ busy: true }); t.fire('SIGNED_OUT', null); await wait(t, 2000);
    ok(t.A.lost && !shown(t), '면접 중 → 띠를 숨겨 두고 면접은 그대로 (기록은 PendingSave가 기기에 보관)');
    t.env.busy = false; await wait(t, 2100); ok(shown(t), '면접이 끝나면(결과 화면) 2초 안에 띠'); }

  console.log('[4] 다시 로그인');
  { const t = make(); t.fire('SIGNED_OUT', null); await wait(t, 2000);
    await banner(t).btn.onclick(); await flush();
    ok(t.log.includes('logout:quiet:gone') && !shown(t) && !t.A.lost && t.A._iv === null, '"다시 로그인" → 원래 로그아웃 절차(handleLogout, 조용히·서버에 쓰지 않음)로 로그인 화면, 띠 닫고 반복 멈춤');
    ok(t.toasts.some(([, m]) => /다시 로그인해 주세요/.test(m)), '"다시 로그인해 주세요" 알림 (확인 창 없음)'); }
  { const t = make(); t.ctx.handleLogout = async () => { throw new Error('x'); }; t.fire('SIGNED_OUT', null); await wait(t, 2000);
    await banner(t).btn.onclick(); await flush();
    ok(t.state.currentUser === null && t.log.includes('screen:screen-login'), '로그아웃 절차가 실패해도 로그인 화면으로'); }
  { const t = make(); t.fire('SIGNED_OUT', null); await wait(t, 2000);
    t.fire('SIGNED_IN', { user: { id: 'u1' } }); ok(!shown(t) && !t.A.lost, '다른 창에서 같은 계정으로 다시 로그인 → 띠 닫음'); }
  { const t = make(); t.fire('SIGNED_OUT', null); await wait(t, 2000);
    t.fire('SIGNED_IN', { user: { id: 'u2' } }); ok(shown(t), '다른 계정으로 로그인된 것 → 띠 그대로 (이 화면은 앞 계정)'); }
  { const t = make(); t.fire('SIGNED_OUT', null); await wait(t, 2000);
    t.state.currentUser = null; await wait(t, 2100); ok(!shown(t) && !t.A.lost && t.A._iv === null, '띠가 있을 때 로그아웃 버튼을 눌러도 띠 정리'); }

  console.log('[5] 고장 나도 앱은 그대로');
  { const t = make({ noAuthEvents: true }); ok(t.A._sub === null && t.warns.length === 1, 'onAuthStateChange가 없으면 콘솔에 남기고 앱은 계속 (던지지 않음)'); }
  { const t = make(); t.ctx.document.body.appendChild = () => { throw new Error('dom'); };
    let threw = false; const onRej = () => { threw = true; }; process.on('unhandledRejection', onRej);
    t.fire('SIGNED_OUT', null); try { await wait(t, 6000); } catch (_) { threw = true; } process.off('unhandledRejection', onRej);
    ok(t.A.lost && !threw && t.warns.some(w => /띠를 그리지 못함/.test(w)), '띠를 못 그려도 오류가 밖으로 새지 않고 콘솔에만 남김'); }

  console.log('[6] 코드 모양');
  { const at = L.findIndex(l => l.startsWith('const AuthWatch = {'));
    const initAt = L.findIndex(l => l.trim() === 'AuthWatch.init();');
    ok(at > 0 && initAt > at, 'AuthWatch.init()은 객체 뒤에서 한 번 (읽히는 즉시는 sb만 씀)');
    const cbSrc = SRC.slice(SRC.indexOf('onAuthStateChange('), SRC.indexOf('this._sub ='));
    ok(!/await/.test(cbSrc), '알림을 받는 자리 안에서 sb를 기다리지 않음 (supabase-js가 멈출 수 있음 → setTimeout으로 미룸)'); }

  // 2026-12-07 '다시 로그인'·기간 만료 때 '로그아웃했어요'와 안내가 두 개 겹치던 것 → handleLogout({ quiet:true })
  console.log('[8] 로그아웃 알림은 하나만 (handleLogout opt.quiet)');
  { const { fnSrc } = finders(L); const HL = fnSrc('async function handleLogout(opt){');
    async function logout(arg) { const toasts = [], calls = [];
      const c = vm.createContext({ state: { currentUser: { id: 'u1' } }, toasts, calls, accessWatchTimer: null, clearInterval() {},
        PrepSync: { _t: 9, flush: async () => { calls.push('prep'); } }, clearTimeout() {}, userScopeReset() {}, MicStream: { close() {} }, RealReport: { reset() {} }, Notice: { reset() {} }, DocQ: {}, AnswerAudio: { clear() {} }, SelfCam: { reset() {} },
        Activity: { hb: 5, cur: { screen: 'home' }, log: async () => { calls.push('log'); }, offline: async () => { calls.push('offline'); } }, stopLiveRefresh() {}, SessionGuard: { stop() {} }, Map,
        sb: { auth: { signOut: async () => { calls.push('signOut'); return {}; } } }, showScreen: s => calls.push(s), showToast: (m) => toasts.push(m) });
      vm.runInContext(HL + '\nthis.go = handleLogout;', c); await c.go(arg); return { toasts, calls, user: c.state.currentUser, A: c.Activity }; }
    const a = await logout(); ok(a.toasts.join() === '로그아웃했어요' && a.calls.includes('screen-login') && a.user === null, '로그아웃 버튼(인자 없음) → 예전처럼 "로그아웃했어요" 하나');
    const b = await logout({ quiet: true }); ok(b.toasts.length === 0 && b.calls.includes('signOut') && b.calls.includes('screen-login') && b.user === null, 'quiet → 로그아웃 절차는 같고 알림만 띄우지 않음');
    ok(['prep', 'log', 'offline'].every(k => a.calls.includes(k) && b.calls.includes(k)), '끊기지 않은 로그아웃(버튼·quiet)은 예전처럼 준비 저장·로그아웃 기록·접속 꺼짐을 서버에 씀');
    // 2026-12-07 '다시 로그인'(이미 끊김)은 서버에 쓰지 않음 — 401이 3건씩 서버 기록에 남던 것
    const g = await logout({ quiet: true, gone: true });
    ok(!g.calls.some(k => ['prep', 'log', 'offline'].includes(k)) && g.calls.includes('signOut') && g.calls.includes('screen-login') && g.user === null && g.toasts.length === 0, 'gone → 준비 저장·로그아웃 기록·접속 꺼짐을 보내지 않고, 로그아웃·로그인 화면은 그대로');
    ok(g.A.hb === null && g.A.cur === null, 'gone → 이 기기의 30초 접속 반복은 멈춤');
    ok(/handleLogout\(\{ quiet:true, gone:true \}\)/.test(SRC) && L.filter(l => /gone:true/.test(l)).length === 1, '"다시 로그인"만 gone으로 부름 (다른 곳은 그대로)');
    const ui = L.filter(l => /handleLogout\(/.test(l) && /onclick=|k === 'out'/.test(l));
    ok(ui.length >= 5 && ui.every(l => /handleLogout\(\)/.test(l)), `화면의 로그아웃 버튼(${ui.length}곳)은 그대로 인자 없음 → 알림 그대로`);
    const exp = L.filter(l => /await handleLogout\(.*\);/.test(l) && (/ACCESS_EXPIRED_MSG/.test(l) || /기간 만료 안내/.test(l)));
    ok(exp.length === 2 && exp.every(l => /handleLogout\(\{ quiet:true \}\)/.test(l)), `기간 만료로 로그아웃하는 두 곳은 조용히 → 기간 만료 안내 하나만 (${exp.length}곳)`); }

  // 실제로 앱이 쓰는 supabase-js 2.118.0이 로그인 갱신 실패에 SIGNED_OUT을 보내는지 (가짜 서버로)
  console.log('[7] 실제 supabase-js 2.118.0 — 갱신 실패 → SIGNED_OUT');
  { let lib = null; try { const f = path.resolve(path.dirname(process.argv[2] || 'index.html'), 'supabase-js-2.118.0.js');   // 'var supabase = (…)' 꼴이라 전역으로 읽음
      lib = vm.runInThisContext(require('fs').readFileSync(f, 'utf8') + '\n;supabase', { filename: f }); } catch (e) { ok(false, 'supabase-js 파일 읽기: ' + e.message); }
    ok(!!(lib && lib.createClient), 'supabase-js 2.118.0 읽음');
    if (lib && lib.createClient) {
      const keep = [console.error, console.warn, console.log]; console.error = console.warn = () => {};   // 라이브러리가 찍는 갱신 실패 글은 숨김 (아래에서 되돌림)
      const mem = {}; const storage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } };
      const fetch = async (url) => { const u = String(url);
        const body = /grant_type=refresh_token/.test(u) ? { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' } : {};
        return new Response(JSON.stringify(body), { status: /grant_type=refresh_token/.test(u) ? 400 : 200, headers: { 'content-type': 'application/json' } }); };
      const now = Math.floor(Date.now() / 1000);
      const sess = { access_token: 'x.e30.y', refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: now - 10, user: { id: 'u1', aud: 'authenticated' } };
      storage.setItem('sb-test-auth-token', JSON.stringify(sess));
      const c = lib.createClient('https://test.supabase.co', 'anon', { auth: { storage, storageKey: 'sb-test-auth-token', autoRefreshToken: false, persistSession: true, detectSessionInUrl: false }, global: { fetch } });
      const evs = []; c.auth.onAuthStateChange(ev => evs.push(ev));
      const r = await c.auth.getSession(); await flush();
      ok(evs.includes('SIGNED_OUT') && !(r.data && r.data.session), `로그인 시간이 지났고 갱신이 거절됨(계정 삭제·다른 곳 로그아웃) → SIGNED_OUT (${evs.join(',')})`);
      const evs2 = []; storage.setItem('sb-test-auth-token', JSON.stringify(Object.assign({}, sess, { expires_at: now + 3600 })));
      const c2 = lib.createClient('https://test.supabase.co', 'anon', { auth: { storage, storageKey: 'sb-test-auth-token', autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch } });
      c2.auth.onAuthStateChange(ev => evs2.push(ev)); await c2.auth.getSession(); await c2.auth.signOut({ scope: 'local' }); await flush();
      [console.error, console.warn] = keep;
      ok(evs2.includes('SIGNED_OUT'), '직접 로그아웃(signOut)도 SIGNED_OUT을 보냄 → 그래서 1.5초 기다려 currentUser를 확인함');
    } }

  done();
})();
