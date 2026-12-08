// 실행: node scripts/tests/test_cam_pref.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-08 PC 확인 때 면접 준비에서 '카메라 사용'을 끄고 면접해도 새로고침·다음 접속 때 다시 켜져 있던 것
//   → 학생이 직접 끈 것만 이 기기에 계정별로 기억(StartFlow.camKey·camOff·camSave), 카메라를 끈 채 장치 점검에 들어오면 준비 창을 열기 전에 꺼 둠(카메라가 잠깐 켜지지 않게),
//     표정·시선 분석 미리 준비(FaceCoach.warm)는 이 면접에서 고른 카메라(s.cam)로 판단
//   실제 StartFlow 코드를 꺼내 시험: 기억·계정별·기기에 못 쓸 때·같은 창 앞 면접 값·장치 점검 순서·분석 미리 준비·카메라 못 찾음은 기억 안 함
const vm = require('vm');
const APP = require('./lib/app').readApp(process.argv[2]); const L = APP.split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
const i0 = at(l => l.startsWith('const StartFlow = {')); const SF = L.slice(i0, at(l => l === '};', i0) + 1).join('\n');
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('  FAIL', m); } };
function make(o = {}) {
  const store = Object.assign({}, o.store || {}); const log = []; const timers = [];
  const el = id => (els[id] = els[id] || { id, checked: true, classList: { add() {}, remove() {}, contains: () => false }, dataset: {} });
  const els = {}; el('switch-cam'); if (o.noSwitch) delete els['switch-cam'];
  const state = Object.assign({ currentUser: { id: 'u1' }, historyRecords: [{}], dashField: 'pubcorp', flEmbed: false, camPref: undefined }, o.state || {});
  const ls = o.lsThrow ? { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); }, removeItem() { throw new Error('막힘'); } }
    : { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const ctx = vm.createContext({ console, Math, JSON, String, Object, Array, Date, Promise, Number, Boolean, RegExp, state, localStorage: ls,
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout() {},
    document: { getElementById: id => (o.noSwitch && id === 'switch-cam') ? null : el(id), querySelector: () => null, querySelectorAll: () => [] },
    FIELDS: [{ id: 'pubcorp', name: '공공기관·공기업' }], showToast() {}, isAccessExpired: () => false, PrepSync: { loaded: true, pull: () => Promise.resolve() },
    escapeHtml: s => String(s), Activity: { log() {} },
    onSetupCamToggle: on => { log.push('toggle:' + on); state.camPref = !!on; },
    openSetup: fid => { log.push('openSetup:' + fid + ':switch=' + (els['switch-cam'] ? els['switch-cam'].checked : 'none') + ':embed=' + state.flEmbed); },
    FaceCoach: { _warmed: false, failed: false, warm() { log.push('warm'); } } });
  vm.runInContext(SF + '\nthis.StartFlow = StartFlow;', ctx);
  const sf = ctx.StartFlow; sf.render = () => {}; sf.prepare = () => ({ fid: 'pubcorp' }); sf.devMount = () => log.push('devMount');
  return { sf, state, store, log, timers, els };
}
console.log('[1] 기억하기: 처음은 켜짐 · 끄면 이 계정 칸에 기억 · 다시 켜면 지움');
{ const t = make(); ok(t.sf.camOff() === false, '처음부터 꺼짐으로 읽음');
  t.sf.camSave(false); ok(t.store['zp_cam_off:u1'] === '1', '끈 것을 기억하지 않음'); ok(t.sf.camOff() === true, '기억한 것을 읽지 못함');
  t.sf.camSave(true); ok(!('zp_cam_off:u1' in t.store) && t.sf.camOff() === false, '다시 켜도 지워지지 않음'); }
console.log('[2] 계정별: 학교 컴퓨터를 여럿이 써도 다른 학생 것은 따르지 않음 · 로그인 안 했으면 쓰지 않음');
{ const t = make({ store: { 'zp_cam_off:u1': '1' } }); t.state.currentUser = { id: 'u2' }; ok(t.sf.camOff() === false, '다른 학생이 끈 것을 따름');
  t.state.currentUser = null; ok(t.sf.camOff() === false, '로그인 없이 꺼짐'); t.sf.camSave(false); ok(Object.keys(t.store).length === 1, '로그인 없이 기기에 씀'); }
console.log('[3] 기기에 쓸 수 없을 때(사생활 보호 모드 등) → 오류 없이 예전처럼 켜짐');
{ const t = make({ lsThrow: true }); let threw = false; try { ok(t.sf.camOff() === false, '꺼짐으로 읽음'); t.sf.camSave(false); t.sf.open(null, 'job'); } catch (_) { threw = true; }
  ok(!threw, '오류가 남'); ok(t.sf.s && t.sf.s.cam === true, '면접 준비가 켜짐으로 열리지 않음'); }
console.log('[4] 면접 준비 열 때: 기억한 값으로 시작 · 같은 창에서 앞 면접 값이 있으면 그것(예전 그대로)');
{ const t = make({ store: { 'zp_cam_off:u1': '1' } }); t.sf.open(null, 'job'); ok(t.sf.s.cam === false, '새로고침 뒤 꺼짐을 기억하지 못함(예전 문제)');
  const t2 = make(); t2.sf.open(null, 'job'); ok(t2.sf.s.cam === true, '기억한 것이 없는데 꺼짐');
  const t3 = make({ store: { 'zp_cam_off:u1': '1' } }); t3.sf.s = { cam: true }; t3.sf.open(null, 'job'); ok(t3.sf.s.cam === true, '같은 창 앞 면접 값을 따르지 않음');
  const t4 = make(); t4.sf.s = { cam: false }; t4.sf.open(null, 'job'); ok(t4.sf.s.cam === false, '같은 창에서 카메라를 못 찾아 끈 값이 사라짐'); }
console.log('[5] 장치 점검: 카메라를 끈 채면 준비 창을 열기 전에 꺼 둠 · 분석 미리 준비 안 함');
{ const t = make({ store: { 'zp_cam_off:u1': '1' } }); t.sf.open(null, 'job'); t.sf.s.step = 3; t.sf.devOpen();
  const iT = t.log.indexOf('toggle:false'), iO = t.log.findIndex(x => /^openSetup:/.test(x));
  ok(iT >= 0 && iO > iT, '준비 창보다 먼저 끄지 않음: ' + t.log.join(',')); ok(t.log[iO] === 'openSetup:pubcorp:switch=false:embed=true', '준비 창이 열릴 때 카메라 스위치가 켜져 있거나 장치 칸을 빌려 오지 않음(flEmbed): ' + t.log[iO]);
  ok(t.state.camPref === false, 'camPref가 꺼짐이 아님'); ok(!t.timers.some(x => x.ms === 1500), '카메라를 껐는데 분석 미리 준비를 걸어 둠'); }
console.log('[6] 장치 점검: 카메라를 켠 채면 예전 그대로 (스위치 그대로 · 1.5초 뒤 분석 미리 준비) · 그사이 끄면 안 함');
{ const t = make(); t.state.camPref = false; t.sf.open(null, 'job'); t.sf.s.step = 3; t.sf.devOpen();
  ok(!t.log.includes('toggle:false'), '켠 채인데 카메라를 끔'); ok(t.log.includes('openSetup:pubcorp:switch=true:embed=true'), '준비 창이 열리지 않음');
  const w = t.timers.find(x => x.ms === 1500); ok(!!w, '앞 면접에서 끈 값(camPref)이 남아 있으면 이번에 켜도 분석 미리 준비를 안 함(예전 문제)');
  if (w) { w.f(); ok(t.log.includes('warm'), '1.5초 뒤 분석 미리 준비를 안 함'); }
  const t2 = make(); t2.sf.open(null, 'job'); t2.sf.s.step = 3; t2.sf.devOpen(); t2.sf.s.cam = false; const w2 = t2.timers.find(x => x.ms === 1500); if (w2) w2.f(); ok(!t2.log.includes('warm'), '1.5초 안에 끄면 분석 미리 준비를 하지 않아야 함');
  const t3 = make({ noSwitch: true, store: { 'zp_cam_off:u1': '1' } }); t3.sf.open(null, 'job'); t3.sf.s.step = 3; let threw = false; try { t3.sf.devOpen(); } catch (_) { threw = true; } ok(!threw && t3.log.some(x => /^openSetup:/.test(x)), '스위치가 없을 때 멈춤'); }
console.log('[7] 학생이 직접 바꾼 것만 기억 (카메라를 못 찾음·권한 없음은 기억 안 함) · 같은 창 첫 장치 점검이 아니면 예전 그대로');
{ const camOn = APP.match(/if\(cam\) cam\.onchange = \(\)=>\{[^\n]*/); ok(camOn && /this\.camSave\(s\.cam\)/.test(camOn[0]), "'카메라 사용' 바꿀 때 기억하지 않음");
  ok((APP.match(/camSave\(/g) || []).length === 2, 'camSave를 부르는 곳이 직접 바꿀 때 말고도 있음');
  const nf = APP.match(/if\(cam === 'none'\)\{[\s\S]{0,700}?\n    \}/); ok(nf && !/camSave/.test(nf[0]), '카메라를 못 찾은 것을 기억함');
  ok(!/camSave|camOff/.test(APP.split('\n').filter(l => /mb-close|perm/.test(l)).join('\n')), '권한 안내 쪽에서 기억함');
  const nx = APP.slice(APP.indexOf('this.camSave(s.cam)')).split('\n')[1] || ''; ok(/if\(s\.cam && [^\n]*this\.s\.cam\) FaceCoach\.warm\(\)/.test(nx), '꺼 둔 카메라를 장치 점검에서 다시 켜면 분석 미리 준비를 하지 않음'); }
console.log('[8] 면접 시작: 카메라를 끈 채면 카메라를 아예 켜지 않음(불이 잠깐 켜지던 것) · 켠 채·켜기 버튼은 예전 그대로');
(async () => {
  const i1 = at(l => l.startsWith('async function startCamera(){')); const SC = L.slice(i1, at(l => l === '}', i1) + 1).join('\n');
  const run = async camOn => { const calls = []; const el = () => ({ style: {}, textContent: '', play: () => Promise.resolve(), srcObject: null });
    const trk = { readyState: 'live', stop() {}, addEventListener() {}, onended: null }; const stream = { getVideoTracks: () => [trk], getTracks: () => [trk] };
    const ctx = vm.createContext({ console, Promise, state: { camOn, cameraStream: null }, document: { getElementById: el }, navigator: { mediaDevices: { getUserMedia() {} } },
      DevicePref: { video: async c => { calls.push(c); return stream; } }, setTimeout, clearTimeout, setCamPill() {}, showToast() {}, ErrorReporter: { report() {} } });
    vm.runInContext(SC + '\nthis.startCamera = startCamera;', ctx); try { await ctx.startCamera(); } catch (_) {} return { calls: calls.length, st: ctx.state }; };
  const off = await run(false); ok(off.calls === 0, '카메라를 끈 채인데 면접 시작 때 카메라를 켬'); ok(!off.st.cameraStream, '끈 채인데 카메라 화면이 남음');
  const on = await run(true); ok(on.calls === 1 && !!on.st.cameraStream, '켠 채면 예전처럼 카메라를 켜야 함');
  const und = await run(undefined); ok(und.calls === 1, '값이 없을 때(예전 화면들)도 예전처럼 켜야 함');
  ok(/state\.camOn=!state\.camOn;[\s\S]{0,400}if\(state\.camOn\)\{ startCamera\(\); \}/.test(APP), '면접 중 카메라 켜기 버튼이 camOn을 먼저 켜지 않음');
  console.log(fails ? `\n${fails}건 실패 (모두 ${n}건)` : `\n모두 통과 (${n}건)`); process.exit(fails ? 1 : 0);
})();
