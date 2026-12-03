// 실행: node scripts/tests/test_imv_idlepause.js index.html
// 2026-12-03 큰 화면·1명 면접(말하는 영상이 화면 전체를 덮음)은 말 시작 0.65초 뒤 아래에 깔린 듣는 영상을 멈춰 둠(ImvLoop.oneLayer).
//   그 순간이 듣는 영상의 고개 끄덕임과 겹치면 고개 숙인 채 멈춰서, 말이 끝나 돌아올 때 얼굴이 60화소 툭 튐(맞추기 한도를 넘어 바로 바꿈)
//   → 얼굴이 제자리 근처이고 다음 0.6초도 조용할 때까지 0.1초마다 다시 보고 멈춤(최대 2초, ImvLoop.idleCalm)
// 여기서는 기록이 없거나 깨짐, 계속 움직임, 그사이 다른 영상으로 바뀜, 가림막 영상일 때 면접이 멈추지 않는지 봄
const vm = require('vm');
const { readApp, finders, checker, mkClock } = require('./lib/app');
const APP = readApp(process.argv[2]);
const L = APP.split('\n');
const { at } = finders(L);
const P0 = at(l => l.startsWith('const ImvLoop = {'));
const F2 = finders(L.slice(P0));
const SRC = ['  oneLayer(want){', '  idleCalm(seat, t){', '  alBase(u){', '  alRow(k, seat){', '  alSeat(k){', '  alAt(r, arr, t){', '  alFace(k, seat, t){']
  .map(h => F2.fnSrc(h).trim().replace(/,\s*$/, '')).join(',\n');
const { ok, done } = checker();

// 듣는 영상(1명, 자리 1): 얼굴 (640, 350) · 10.0~11.6초에 고개를 40화소 숙였다 듦 (0.02초 간격, 14.9초)
const ST = 0.02, NI = 746, nodY = t => (t >= 10 && t <= 11.6 ? 350 + 40 * Math.sin(Math.PI * (t - 10) / 1.6) : 350);
const TRACK = { v: 1, w: 1280, h: 720, f: {
  'y1m-idle-720#1': { d: 14.9, st: ST, x: Array(NI).fill(640), y: Array.from({ length: NI }, (_, i) => nodY(i * ST)) },
  'y1m-talk1-720#1': { d: 13.3, st: 0.1, x: Array(134).fill(640), y: Array(134).fill(345) } } };

function vid(o = {}) {
  const cls = new Set(o.mask ? ['lv-mask'] : []);
  return { paused: false, readyState: 4, currentTime: o.t || 0, style: { visibility: '' }, pauses: 0,
    classList: { contains: c => cls.has(c), add: c => cls.add(c) },
    play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; this.pauses++; } };
}
function mk(o = {}) {
  const clk = mkClock(0);
  const ctx = vm.createContext({ Math, Array, isFinite, String, setTimeout: clk.setTimeout, clearTimeout: clk.clearTimeout, console: { warn() {} } });
  vm.runInContext('this.L = {\n' + SRC + '\n};', ctx);
  const Lp = ctx.L, iv = vid({ t: o.it || 0 }), t1 = vid({ mask: o.mask });
  Object.assign(Lp, { C: { idle: ['y1m-idle-720.mp4'], talk: { 1: ['y1m-talk1-720.mp4'] } }, _trk: o.track === undefined ? TRACK : o.track, vids: { idle: iv, t1 }, cur: 't1' });
  // 듣는 영상은 멈출 때까지 흘러감
  const run = ms => { for (let i = 0; i < ms; i += 50) { clk.tick(50, 50); if (!iv.paused) iv.currentTime = +(iv.currentTime + 0.05).toFixed(3); } };
  return { Lp, iv, t1, run };
}

console.log('[1] 조용한 때 말 시작');
{ const m = mk({ it: 3 }); m.Lp.oneLayer('t1'); m.run(600); ok(!m.iv.paused, '0.65초 전에는 멈추지 않음');
  m.run(100); ok(m.iv.paused && m.iv.style.visibility === 'hidden' && m.iv.pauses === 1, '얼굴이 제자리면 예전처럼 0.65초 뒤 바로 멈추고 숨김 (' + m.iv.currentTime + '초)'); }

console.log('[2] 고개를 숙이기 시작할 때 말 시작');
{ const m = mk({ it: 9.6 }); m.Lp.oneLayer('t1'); m.run(700);
  ok(!m.iv.paused && m.iv.style.visibility === '', '끄덕임 직전·도중(' + m.iv.currentTime + '초)에는 멈추지 않고 가려진 채 계속 흘러감');
  m.run(2000); const t = m.iv.currentTime, y = nodY(t);
  ok(m.iv.paused && m.iv.style.visibility === 'hidden' && Math.abs(y - 350) <= 10, '끄덕임이 끝난 뒤 제자리에서 멈춤: ' + t + '초 · 제자리에서 ' + Math.abs(y - 350).toFixed(1) + '화소'); }
{ const m = mk({ it: 10.8 }); m.Lp.oneLayer('t1'); m.run(3000); const t = m.iv.currentTime;
  ok(m.iv.paused && Math.abs(nodY(t) - 350) <= 10, '가장 깊이 숙였을 때 말 시작 → 고개를 든 뒤 멈춤 (' + t + '초)'); }

console.log('[3] 안 좋은 상황');
{ const always = JSON.parse(JSON.stringify(TRACK)); always.f['y1m-idle-720#1'].y = Array.from({ length: NI }, (_, i) => 350 + 40 * Math.abs(Math.sin(i * ST * 3)));
  const m = mk({ it: 1, track: always }); m.Lp.oneLayer('t1'); m.run(2500); ok(!m.iv.paused, '계속 움직이는 영상 → 2초까지는 기다림');
  m.run(300); ok(m.iv.paused && m.iv.style.visibility === 'hidden', '2초가 넘으면 그냥 멈춤 (영상 둘을 계속 돌리지 않게)'); }
{ const m = mk({ it: 10.5, track: null }); m.Lp.oneLayer('t1'); m.run(700); ok(m.iv.paused, '기록 없음 → 예전처럼 0.65초 뒤 바로 멈춤'); }
{ const bad = JSON.parse(JSON.stringify(TRACK)); bad.f['y1m-idle-720#1'].y = Array(NI).fill('x');
  const m = mk({ it: 10.5, track: bad }); let threw = false; try { m.Lp.oneLayer('t1'); m.run(700); } catch (_) { threw = true; } ok(!threw && m.iv.paused, '기록 값이 깨짐 → 오류 없이 바로 멈춤'); }
{ const m = mk({ it: 10.5 }); m.Lp.idleCalm = () => { throw new Error('boom'); }; let threw = false; try { m.Lp.oneLayer('t1'); m.run(700); } catch (_) { threw = true; } ok(!threw && m.iv.paused, '계산 중 오류 → 오류 없이 바로 멈춤'); }
{ const m = mk({ it: 10.2 }); m.Lp.oneLayer('t1'); m.run(900); m.Lp.cur = 'idle'; m.Lp.oneLayer('idle'); m.run(3000);
  ok(!m.iv.paused && m.iv.style.visibility === '', '기다리는 사이 듣는 영상으로 돌아옴 → 멈추지 않음 (기다리던 것 취소)'); }
{ const m = mk({ it: 10.2 }); m.Lp.oneLayer('t1'); m.run(900); m.t1.paused = true; m.run(3000); ok(!m.iv.paused, '기다리는 사이 말하는 영상이 멈춤 → 듣는 영상은 멈추지 않음'); }
{ const m = mk({ it: 10.5, mask: true }); m.iv.paused = true; m.iv.style.visibility = 'hidden'; m.Lp.oneLayer('t1'); m.run(3000);
  ok(!m.iv.paused && m.iv.style.visibility === '', '가림막 영상(자리만 덮음) → 예전처럼 듣는 영상을 계속 보여 줌'); }
{ const m = mk(); ok(m.Lp.idleCalm(null, 3) === null && m.Lp.idleCalm('1', NaN) === null, '자리·시각을 모름 → 모름(null)'); }
done();
