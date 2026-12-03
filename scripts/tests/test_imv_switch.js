// 실행: node scripts/tests/test_imv_switch.js index.html
// 면접관 영상 바꾸기(ImvLoop.pick): 인사 영상 → 질문 말하는 영상으로 넘어갈 때 두 얼굴이 겹쳐 보이지 않는지
// 2026-12-02 크롬에서 0.3초마다 화면을 찍어 봄: 인사 영상(s0)과 말하는 영상(t0)이 함께 반투명해지거나(.12초 겹침),
//   인사 영상을 아래에 남겨 둔 채 말하는 영상을 덮으면(얼굴 둘레가 흐리게 비치는 영상이라) 자세가 다른 두 얼굴이 비쳐 눈·입술이 두 겹 → '입술이 깨짐'
//   → 앞 영상은 바로 끄고(겹침 0초), 새 영상은 같은 자세의 듣는 영상(idle) 위에만 얹음
// 더 찍어 보니 진짜 원인은 말하는 영상 파일의 반복 이음새: 일부 파일(13.33초짜리)은 처음 약 0.55초·끝 약 0.25초에 앞뒤 장면을 겹쳐 놓아 얼굴이 두 겹
//   → 말하는 영상은 0.6초부터, 끝나기 0.5초 전에 다시 0.6초로 (ImvLoop.SEAM·talkStart·talkWrap·watchSeam)
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2]);
const L = APP.split('\n');
const { at } = finders(L);
// 앞쪽 다른 화면에도 pick(){ 이 있어 ImvLoop 안의 것만 꺼냄
const P0 = at(l => l.startsWith('const ImvLoop = {'));
const F2 = finders(L.slice(P0));
const fnSrc = () => F2.fnSrc('  pick(){');
// 얼굴 자리 맞추기(al*)도 함께 — 여기서는 기록 파일이 없는 경우(_trk 없음 = 예전처럼 바로 바꿈). 맞추기 자체는 test_imv_align.js
const SEAM = ['  SEAM:', '  isTalk(k){', '  talkStart(v){', '  talkWrap(v){', '  talkLoop(v){', '  talkCalm(v){', '  watchSeam(v){', '  AL:', '  alCan(){', '  alClear(v){', '  alStop(resume){', '  alSettle(k){', '  alIn(prev, want){'].map(h => F2.fnSrc(h).trim().replace(/,\s*$/, '')).join(',\n');
const { ok, done } = checker();

function vid(name, o = {}) {
  const cls = new Set(o.mask ? ['lv-mask'] : []);
  return { name, isConnected: true, duration: o.dur === undefined ? 13.333333 : o.dur, seeking: false, frameCbs: [], requestVideoFrameCallback(f) { this.frameCbs.push(f); }, readyState: o.ready === false ? 0 : 4, dataset: o.bad ? { bad: '1' } : {}, paused: true, currentTime: o.t || 0, plays: 0, pauses: 0,
    classList: { toggle(c, on) { if (on === undefined) on = !cls.has(c); on ? cls.add(c) : cls.delete(c); return on; }, add(...c) { c.forEach(x => cls.add(x)); }, remove(...c) { c.forEach(x => cls.delete(x)); }, contains: c => cls.has(c) },
    has: c => cls.has(c),
    play() { if (o.playThrows) throw new Error('NotAllowedError'); this.paused = false; this.plays++; return Promise.resolve(); },
    pause() { this.paused = true; this.pauses++; } };
}

function mk(o = {}) {
  const timers = [];
  const ctx = vm.createContext({ console: { warn() {} }, Date, performance: { now: () => 0 }, setTimeout: (f, ms) => timers.push({ f, ms }),
    state: { dialogPaused: false }, ImvLip: { on: true, el: { paused: false, currentTime: 1 } }, Persona: {}, IvTrace: { vid() {} } });
  vm.runInContext('this.L = {\n' + fnSrc().trim().replace(/,\s*$/, '') + ',\n' + SEAM + '\n};', ctx);
  const Lp = ctx.L;
  const vids = { idle: vid('idle', o.idle), t0: vid('t0', Object.assign({ mask: true }, o.t0)), s0: vid('s0', { mask: true }) };
  Object.assign(Lp, { imv: { active: true, phaseCls: 'speaking', col: [0], cur: 0 }, vids, cur: 's0', _c: 0, talkAt: 0, lite: false,
    host: vid('host'), box: vid('box'), guard() {}, note() {}, fxSwitch() {}, oneLayer() {}, follow() {}, off() {},
    _sync: o.sync === false ? null : { key: 's0', own: true } });
  vids.idle.classList.add('base'); vids.s0.classList.add('on'); vids.s0.paused = false;
  return { Lp, vids, timers, ctx };
}

console.log('[1] 인사 영상(s0) 끝 → 질문 말하는 영상(t0)');
{ const { Lp, vids, timers } = mk();
  Lp._sync = null; Lp.pick();
  ok(Lp.cur === 't0', '말하는 영상으로 바뀜');
  ok(vids.t0.has('on') && !vids.t0.paused && vids.t0.currentTime === 0.6, '새 영상은 0.6초부터 재생 (파일 앞쪽 이음새 건너뜀)');
  ok(!vids.s0.has('on') && !vids.s0.has('was'), '인사 영상은 바로 꺼짐 — 아래에 남지 않음 (두 얼굴이 비치지 않게)');
  ok(vids.idle.has('base'), '같은 자세의 듣는 영상은 맨 아래 그대로');
  timers.forEach(t => t.f());
  ok(vids.s0.paused && !vids.s0.has('was'), '잠시 뒤 인사 영상은 멈춤 (계속 돌며 힘을 쓰지 않음)');
  ok(vids.s0.currentTime === 0, '인사 영상(대본 영상)은 자리를 옮기지 않음 (말하는 영상만)'); }

console.log('[2] 말이 끝남 → 듣는 영상');
{ const { Lp, vids, ctx, timers } = mk({ sync: false });
  Lp.cur = 't0'; vids.s0.classList.remove('on'); vids.t0.classList.add('on'); vids.t0.paused = false;
  ctx.ImvLip.on = false; Lp.pick();
  ok(Lp.cur === 'idle' && !vids.t0.has('on') && !vids.t0.has('was'), '말하는 영상은 바로 꺼지고 듣는 영상만');
  vids.t0.currentTime = 7.3; timers.forEach(t => t.f()); ok(vids.t0.paused, '말하는 영상은 멈춤');
  ok(vids.t0.currentTime === 0.6, '멈춘 말하는 영상은 다음에 틀 자리(0.6초)로 미리 옮겨 둠 — 다음 질문 때 지난 장면이 잠깐 보이지 않게'); }
{ const { Lp, vids, ctx, timers } = mk({ sync: false });   // 2026-12-03 꺼진 지 0.45초 안에 같은 사람이 다시 말함 → 옮기지 않음
  Lp.cur = 't0'; vids.s0.classList.remove('on'); vids.t0.classList.add('on'); vids.t0.paused = false; vids.t0.currentTime = 7.3;
  ctx.ImvLip.on = false; Lp.pick(); ctx.ImvLip.on = true; Lp.pick(); timers.forEach(t => t.f());
  ok(Lp.cur === 't0' && !vids.t0.paused, '곧바로 다시 말하면 멈추지 않음 (0.45초 뒤 처리는 지금 말하는 영상을 건드리지 않음)'); }
{ const { Lp, vids, ctx, timers } = mk({ sync: false, t0: { dur: 2 } });
  Lp.cur = 't0'; vids.s0.classList.remove('on'); vids.t0.classList.add('on'); vids.t0.paused = false; vids.t0.currentTime = 1.5;
  ctx.ImvLip.on = false; Lp.pick(); timers.forEach(t => t.f()); ok(vids.t0.currentTime === 0, '아주 짧은 말하는 영상은 처음(0초)으로'); }

console.log('[3] 안 좋은 상황');
{ const { Lp, vids } = mk({ t0: { ready: false } });
  Lp._sync = null; Lp.pick();
  ok(Lp.cur === 'idle' && !vids.s0.has('on'), '말하는 영상이 아직 준비 안 됨 → 인사 영상을 붙잡지 않고 듣는 영상으로 (멈춘 얼굴이 겹치지 않게)'); }
{ const { Lp } = mk({ t0: { bad: true } });
  Lp._sync = null; Lp.pick();
  ok(Lp.cur === 'idle', '말하는 영상 파일이 깨짐 → 듣는 영상으로'); }
{ const { Lp, vids } = mk({ t0: { playThrows: true } });
  Lp._sync = null; let threw = false; try { Lp.pick(); } catch (_) { threw = true; }
  ok(!threw && Lp.cur === 't0' && !vids.s0.has('on'), '재생이 막혀도(자동 재생 거절) 오류 없이 넘어감'); }
{ const { Lp, vids } = mk();
  Lp._sync = null; Lp.pick(); Lp.pick(); Lp.pick();
  ok(Lp.cur === 't0' && vids.t0.plays === 1, '0.16초마다 다시 불려도 처음부터 다시 틀지 않음'); }
{ const { Lp, vids, ctx } = mk({ sync: false });
  Lp.cur = 't0'; vids.t0.classList.add('on'); ctx.state.dialogPaused = true; Lp.pick();
  ok(Lp.cur === 'idle', '일시정지 → 듣는 영상'); }

console.log('[3-1] 말하는 영상 파일의 반복 이음새 건너뛰기');
{ const { Lp, vids } = mk(); Lp._sync = null; Lp.pick(); const v = vids.t0;
  ok(v.frameCbs.length === 1, '장면마다 이음새를 확인하도록 걸어 둠');
  v.currentTime = 5; v.frameCbs.shift()(); ok(v.currentTime === 5 && v.frameCbs.length === 1, '가운데 부분은 그대로 재생');
  v.currentTime = 12.9; v.frameCbs.shift()(); ok(v.currentTime === 0.6, '끝나기 0.5초 전(12.9초) → 0.6초로 돌림 (끝 이음새 13.1초~ 를 지나지 않음)');
  v.currentTime = 0.08; Lp.pick(); ok(v.currentTime === 0.6, '브라우저 반복으로 이미 처음에 돌아왔으면(0.16초 간격 확인) → 0.6초로');
  v.currentTime = 7; v.seeking = true; v.currentTime = 13.1; Lp.pick(); ok(v.currentTime === 13.1, '옮기는 중(seeking)에는 다시 옮기지 않음'); v.seeking = false;
  Lp.pick(); Lp.pick(); ok(v.frameCbs.length === 1, '여러 번 불려도 확인은 하나만 걸림'); }
{ const { Lp, vids } = mk({ t0: { dur: NaN } }); Lp._sync = null; Lp.pick();
  ok(vids.t0.currentTime === 0, '길이를 아직 모름 → 처음부터 (멈추지 않음)');
  vids.t0.currentTime = 0.02; Lp.pick(); ok(vids.t0.currentTime === 0.02, '길이를 모르면 돌리지 않음'); }
{ const { Lp, vids } = mk({ t0: { dur: 2 } }); Lp._sync = null; Lp.pick();
  ok(vids.t0.currentTime === 0, '아주 짧은 영상(3초 미만)은 건너뛰지 않음'); }
{ const { Lp, vids } = mk(); vids.t0.requestVideoFrameCallback = undefined; Lp._sync = null;
  let threw = false; try { Lp.pick(); } catch (_) { threw = true; }
  ok(!threw && vids.t0.currentTime === 0.6, '장면 알림이 없는 브라우저 → 0.16초 간격 확인만으로');
  vids.t0.currentTime = 13; Lp.pick(); ok(vids.t0.currentTime === 0.6, '0.16초 간격 확인으로도 끝 이음새 전에 돌림'); }
{ const { Lp, vids } = mk(); Lp._sync = null; Lp.pick(); const v = vids.t0; v.isConnected = false;
  v.frameCbs.shift()(); ok(v.frameCbs.length === 0 && !v._seamW, '면접 화면을 닫아 영상이 빠지면 확인도 멈춤'); }
{ const { Lp, vids, ctx } = mk({ sync: false }); ctx.ImvLip.on = false; Lp.cur = 'idle'; vids.s0.classList.remove('on'); Lp.pick();
  vids.idle.currentTime = 0.01; Lp.pick(); ok(Lp.cur === 'idle' && vids.idle.currentTime === 0.01 && vids.idle.frameCbs.length === 0, '듣는 영상·인사 영상은 건드리지 않음 (말하는 영상만)'); }
{ const { Lp, vids } = mk(); Lp.pick();
  ok(Lp.cur === 's0' && vids.s0.currentTime === 0 && vids.s0.frameCbs.length === 0, '인사 영상(대본 영상)은 소리에 맞춰 처음부터 — 건너뛰지 않음'); }

console.log('[4] 화면 꾸밈');
{ const rule = (APP.match(/#imv \.imv-lv video\.lv-mask, #imv \.imv-lv\.quick video\.lv-mask\{transition-duration:([^}]*)\}/) || [])[1] || '';
  ok(/^0s,/.test(rule), '얼굴 자리 영상은 겹쳐 바꾸지 않음 (투명도 바뀌는 시간 0초): ' + rule.slice(0, 30));
  ok(!/classList\.add\('was'\)/.test(fnSrc()), '앞 영상을 아래에 남기는 처리(was)를 다시 넣지 않음'); }

done();
