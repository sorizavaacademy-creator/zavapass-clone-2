// 실행: node scripts/tests/test_imv_align.js index.html
// 면접관 말하는 영상 ↔ 듣는 영상 얼굴 자리 맞추기 (ImvLoop.alSettle·alSlide·alIn·alStop, imv-track.json)
// 2026-12-03 질문이 끝날 때 입 모양이 '깨져' 보임: 말하는 영상 얼굴이 듣는 영상보다 6~15화소 위 → 바꾸는 순간 머리가 툭 튐
//   → 말 끝: 입이 다물어질 때까지(최대 0.32초) 기다려 멈추고, 듣는 영상 얼굴 자리로 0.2초 옮긴 뒤 바꿈 · 말 시작: 앞 얼굴 자리에서 나타나 제자리로
// 여기서는 기록 파일이 없거나 깨졌을 때, 다시 말할 때, 일시정지·화면 닫힘, 화면이 가려져 장면 알림이 멈출 때 면접이 멈추지 않는지 봄
const vm = require('vm');
const { readApp, finders, checker, mkClock } = require('./lib/app');
const APP = readApp(process.argv[2]);
const L = APP.split('\n');
const { at } = finders(L);
const P0 = at(l => l.startsWith('const ImvLoop = {'));
const F2 = finders(L.slice(P0));
const HEADS = ['  pick(){', '  off(){', '  SEAM:', '  isTalk(k){', '  talkStart(v){', '  talkWrap(v){', '  talkLoop(v){', '  talkCalm(v){', '  watchSeam(v){', '  AL:', '  trackLoad(){', '  trackOk(j){', '  alCan(){', '  alBase(u){',
  '  alRow(k, seat){', '  alSeat(k){', '  alAt(r, arr, t){', '  alFace(k, seat, t){', '  alMouth(k, t){', '  alShift(a, ta, b, tb, seat){', '  alClear(v){', '  alIn(prev, want){', '  alSettle(k){', '  alSlide(st){', '  alStop(resume){',
  '  alLive(st){', '  alCanLeave(k, want){', '  alLeave(st, want){', '  alLeft(st){'];
const SRC = HEADS.map(h => F2.fnSrc(h).trim().replace(/,\s*$/, '')).join(',\n');
const { ok, done } = checker();

// 기록: 듣는 영상 얼굴 (640, 300) 고정 · 말하는 영상 얼굴 (640, 290) (10화소 위) · 입: 0~1초 벌림 0.2, 1~2초 다묾 0.02 (0.1초 간격, 13.3초)
const N = 134, TRACK = { v: 1, w: 1280, h: 720, f: {
  'y2a-idle-720#0': { d: 14.9, st: 0.2, x: Array(75).fill(640), y: Array(75).fill(300) },
  'y2a-talk0-720#0': { d: 13.333, st: 0.1, x: Array(N).fill(640), y: Array(N).fill(290), m: Array.from({ length: N }, (_, i) => Math.floor(i / 10) % 2 ? 0.02 : 0.2) },
  'x2a-open-720#0': { d: 7.58, st: 0.1, x: Array(76).fill(650), y: Array(76).fill(295), m: Array(76).fill(0.02) },
  'y2a-idle-720#1': { d: 14.9, st: 0.2, x: Array(75).fill(1000), y: Array(75).fill(300) },
  'y2a-talk1-720#1': { d: 13.333, st: 0.1, x: Array(N).fill(1000), y: Array(N).fill(292), m: Array(N).fill(0.02) } } };

function vid(name, o = {}) {
  const cls = new Set(o.mask ? ['lv-mask'] : []);
  const v = { name, isConnected: true, duration: o.dur || 13.333, seeking: false, ended: false, readyState: 4, dataset: {}, paused: true, currentTime: o.t || 0, plays: 0, style: { visibility: o.hidden ? 'hidden' : '' }, anims: [], transform: 'none',
    classList: { toggle(c, on) { if (on === undefined) on = !cls.has(c); on ? cls.add(c) : cls.delete(c); return on; }, add(...c) { c.forEach(x => cls.add(x)); }, remove(...c) { c.forEach(x => cls.delete(x)); }, contains: c => cls.has(c) },
    has: c => cls.has(c), requestVideoFrameCallback() {},
    play() { this.paused = false; this.plays++; return Promise.resolve(); }, pause() { this.paused = true; },
    animate(kf, opt) { if (o.noAnimate) throw new Error('no WAAPI'); const a = { kf, opt, cancelled: false, onfinish: null, cancel() { this.cancelled = true; if (v.transform === kf[kf.length - 1].transform) v.transform = 'none'; } };
      if (opt.fill === 'forwards') v.transform = kf[kf.length - 1].transform; v.anims.push(a); return a; } };
  return v;
}

function mk(o = {}) {
  const clk = mkClock(1000); let rafQ = [];
  const ctx = vm.createContext({ console: { warn() {} }, Date: clk.Date, Promise, Math, JSON, isFinite, String, Array, Object, Error,
    performance: { now: () => clk.now() }, setTimeout: clk.setTimeout, clearTimeout: clk.clearTimeout,
    requestAnimationFrame: f => { if (o.noRaf) return 0; rafQ.push(f); return rafQ.length; }, cancelAnimationFrame: () => {},
    getComputedStyle: v => ({ transform: v.transform }),
    fetch: () => o.fetchFail ? Promise.reject(new Error('Failed to fetch')) : Promise.resolve({ ok: !o.http404, json: async () => { if (o.badJson) throw new SyntaxError('Unexpected token'); return o.track === undefined ? TRACK : o.track; } }),
    state: { dialogPaused: false }, ImvLip: { on: true, el: { paused: false, currentTime: 1 } }, Persona: {}, IvTrace: { vid() {} } });
  vm.runInContext('this.L = {\n  TRACK_URL: "imv-track.json",\n' + SRC + '\n};', ctx);
  const Lp = ctx.L;
  const na = !!o.noAnimate, vids = { idle: vid('idle', { dur: 14.9, hidden: o.idleHidden, noAnimate: na }), t0: vid('t0', { mask: !o.noMask, noAnimate: na }), s0: vid('s0', { mask: !o.noMask, dur: 7.58, noAnimate: na }) };
  if (o.two) vids.t1 = vid('t1', { mask: !o.noMask, noAnimate: na });   // 2026-12-03 두 자리 (앞사람 → 다른 자리 사람)
  Object.assign(Lp, { imv: { active: true, phaseCls: 'speaking', col: o.two ? [0, 1] : [0], cur: 0 }, vids, cur: '', _c: 0, talkAt: 0, lite: !!o.lite,
    C: Object.assign({ idle: ['y2a-idle-720.mp4'], talk: o.two ? { 0: ['y2a-talk0-720.mp4'], 1: ['y2a-talk1-720.mp4'] } : { 0: ['y2a-talk0-720.mp4'] }, sync: [{ seat: 0, video: ['x2a-open-720.mp4'] }], cut: [0.47] }, o.face ? { face: { 0: [0.3, 0.4, 0.2] } } : {}),
    host: vid('host'), box: Object.assign(vid('box'), { clientWidth: 2560, clientHeight: 1440 }), guard() {}, note() {}, fxSwitch() {}, fxStop() {}, oneLayer() {}, follow() {}, _sync: null });
  vids.idle.classList.add('base'); vids.idle.paused = false;
  const raf = (n = 1) => { for (let i = 0; i < n; i++) { const q = rafQ; rafQ = []; q.forEach(f => f()); } };
  return { Lp, vids, ctx, clk, raf };
}
const flush = () => new Promise(r => setImmediate(r));
async function ready(o) { const m = mk(o); await m.Lp.trackLoad(); await flush(); return m; }
// 말하는 중(t0 재생) → 목소리 끝남
async function talking(o = {}) { const m = await ready(o); const { Lp, vids, ctx } = m; Lp.pick(); if (!o.lite) ok(Lp.cur === 't0', '(준비) 말하는 영상'); m.clk.tick(400); vids.t0.currentTime = o.tt != null ? o.tt : 0.65; ctx.ImvLip.on = false; ctx.L.imv.phaseCls = 'ready'; return m; }

(async () => {
  console.log('[1] 말이 끝남 — 입이 벌어져 있으면 다물 때까지 기다렸다가 듣는 영상 얼굴 자리로 옮긴 뒤 바꿈');
  { const m = await talking({ tt: 0.65 }); const { Lp, vids, clk, raf } = m;
    Lp.pick();
    ok(Lp.cur === 't0' && Lp._st && Lp._st.stage === 'mouth', '입 벌린 장면(0.65초) → 바로 바꾸지 않고 기다림');
    ok(!vids.t0.paused, '기다리는 동안 말하는 영상은 계속 (입을 다무는 중)');
    Lp.pick(); ok(Lp.cur === 't0', '0.16초마다 불려도 기다리는 중에는 안 바꿈');
    vids.t0.currentTime = 1.05; clk.tick(50); raf();
    ok(Lp._st && Lp._st.stage === 'slide' && vids.t0.paused, '입이 다물어짐(1.05초) → 그 장면에서 멈추고 옮기기 시작');
    const a = vids.t0.anims[vids.t0.anims.length - 1];
    ok(a && a.kf[1].transform === 'translate(0px,20px)', '듣는 영상 얼굴 자리로 옮김 (10화소 × 화면 배율 2 = 20화소 아래): ' + (a && a.kf[1].transform));
    ok(a && a.opt.duration === 200 && a.opt.fill === 'forwards', '0.2초에 걸쳐 · 끝난 자리 유지');
    a.onfinish();
    ok(Lp.cur === 't0' && vids.t0.has('on'), '2026-12-07 옮기기가 끝난 장면은 한 번 그림 (그 장면에서는 아직 안 바꿈 — 화면이 멈췄다 풀려도 끝 자리가 보이게)');
    a.onfinish(); raf(1); ok(Lp.cur === 't0', '끝 알림이 두 번 와도 한 번만 · 같은 장면 안에서는 안 바꿈');
    raf(1);
    ok(Lp.cur === 'idle' && !vids.t0.has('on') && !Lp._st, '다음 장면에서 듣는 영상으로 바꿈');
    ok(a.cancelled, '옮긴 자리 표시는 바꾸는 순간 지움 (다음에 말할 때 제자리)'); }
  { const m = await talking({ tt: 1.25 }); const { Lp, vids, ctx, raf } = m; Lp.pick(); const a = vids.t0.anims[vids.t0.anims.length - 1];
    a.onfinish(); ctx.ImvLip.on = true; ctx.L.imv.phaseCls = 'speaking'; Lp.pick(); raf(3);
    ok(Lp.cur === 't0' && !Lp._st && !vids.t0.paused, '2026-12-07 옮기기가 끝나고 바꾸기 전에 같은 사람이 다시 말하면 → 바꾸지 않고 이어서 (기다리던 장면 알림은 취소)'); }
  { const m = await talking({ tt: 1.25, noRaf: true }); const { Lp, vids, clk } = m; Lp.pick(); const a = vids.t0.anims[vids.t0.anims.length - 1];
    a.onfinish(); clk.tick(500);
    ok(Lp.cur === 'idle' && !Lp._st, '2026-12-07 화면이 가려져 장면 알림이 오지 않아도 0.45초 뒤에는 바꿈 (예전 안전장치 그대로)'); }
  { const m = await talking({ tt: 0.65 }); const { Lp, raf, clk } = m; Lp.pick();
    clk.tick(330); raf();
    ok(Lp._st && Lp._st.stage === 'slide', '입이 계속 벌어져 있어도 0.32초가 지나면 그대로 옮김 (오래 붙잡지 않음)'); }
  { const m = await talking({ tt: 1.25 }); const { Lp, vids } = m; Lp.pick();
    ok(Lp._st && Lp._st.stage === 'slide' && vids.t0.paused, '이미 입을 다문 장면이면 기다리지 않고 바로 옮김'); }

  console.log('[2] 같은 사람이 다시 말함 (문장 사이 쉼)');
  { const m = await talking({ tt: 0.65 }); const { Lp, vids, ctx, clk, raf } = m; Lp.pick();
    vids.t0.currentTime = 1.05; clk.tick(50); raf(); ok(Lp._st.stage === 'slide', '(준비) 옮기는 중');
    ctx.ImvLip.on = true; ctx.L.imv.phaseCls = 'speaking'; Lp.pick();
    ok(!Lp._st && Lp.cur === 't0' && !vids.t0.paused, '다시 말하면 그만두고 말하는 영상 이어서');
    const back = vids.t0.anims[vids.t0.anims.length - 1];
    ok(back && back.kf[1].transform === 'translate(0px,0px)' && back.opt.duration === 200, '옮기던 얼굴은 0.2초에 걸쳐 제자리로 (툭 튀지 않게)'); }

  console.log('[3] 안 좋은 상황 — 면접은 그대로 넘어감');
  for (const [why, o] of [['기록 파일 없음(404)', { http404: true }], ['인터넷 끊김', { fetchFail: true }], ['파일이 깨짐(JSON 아님)', { badJson: true }], ['형식이 다름(v 없음)', { track: { f: {} } }], ['빈 파일', { track: null }]]) {
    const m = await talking(o); const { Lp } = m; Lp.pick();
    ok(Lp.cur === 'idle' && !Lp._st, why + ' → 예전처럼 바로 바꿈'); }
  { const m = await talking({ track: { v: 1, w: 1280, h: 720, f: { 'y2a-idle-720#0': TRACK.f['y2a-idle-720#0'] } } }); m.Lp.pick();
    ok(m.Lp.cur === 'idle', '이 영상 기록만 없음 → 바로 바꿈'); }
  { const far = JSON.parse(JSON.stringify(TRACK)); far.f['y2a-talk0-720#0'].y = Array(N).fill(200);   // 100화소 차이 = 기록이 영상과 맞지 않음
    const m = await talking({ track: far, tt: 1.25 }); const { Lp, clk } = m; Lp.pick(); clk.tick(10);
    ok(Lp.cur === 'idle' && m.vids.t0.anims.length === 0, '얼굴 차이가 너무 큼(기록이 맞지 않음) → 옮기지 않고 바로 바꿈'); }
  { const m = await talking({ tt: 0.65 }); const { Lp, ctx } = m; Lp.pick(); ok(Lp._st, '(준비) 기다리는 중');
    ctx.state.dialogPaused = true; Lp.pick();
    ok(Lp.cur === 'idle' && !Lp._st, '일시정지 → 기다리지 않고 바로 듣는 영상'); }
  { const m = await talking({ tt: 0.65 }); const { Lp, vids } = m; Lp.pick(); vids.t0.anims = [];
    Lp.off(); ok(!Lp._st && Lp.cur === '', '면접 화면을 닫음 → 맞추기도 멈춤'); }
  { const m = await talking({ tt: 0.65, noRaf: true }); const { Lp, clk } = m; Lp.pick();
    clk.tick(450); ok(Lp._st && Lp._st.stage === 'slide', '화면이 가려져 장면 알림이 멈춤 → 시간으로 넘어감');
    clk.tick(500); ok(Lp.cur === 'idle', '옮기기 끝 알림이 없어도 0.45초 안에 바꿈'); }
  { const m = await talking({ tt: 1.25, noAnimate: true }); const { Lp, clk } = m; let threw = false;
    try { Lp.pick(); clk.tick(10); } catch (_) { threw = true; }
    ok(!threw && Lp.cur === 'idle', '움직임 기능이 없는 브라우저 → 오류 없이 바로 바꿈'); }
  { const m = await talking({ tt: 0.65, lite: true }); m.Lp.pick(); ok(m.Lp.cur === 'idle' && !m.Lp._st, '가벼운 모드 → 맞추지 않음'); }
  { const m = await talking({ tt: 0.65, face: true }); m.Lp.pick(); ok(m.Lp.cur === 'idle' && !m.Lp._st, '전체 화면 대본 영상 구성(face) → 그쪽 방식 그대로, 맞추지 않음'); }
  { const m = await talking({ tt: 1.25, idleHidden: true }); const { Lp, vids } = m; vids.idle.paused = true; Lp.pick();
    ok(vids.idle.style.visibility === '' && !vids.idle.paused, '큰 화면에서 숨겨 둔 듣는 영상 → 옮기는 동안 다시 깔아 둠 (가장자리가 비지 않게)'); }
  { const m = await talking({ tt: 0.65 }); const { Lp, vids, raf, clk } = m; Lp.pick(); vids.t0.dataset.bad = '1';
    vids.t0.currentTime = 1.05; clk.tick(50); raf(); clk.tick(500);
    ok(Lp.cur === 'idle', '기다리는 중 영상이 깨져도 결국 듣는 영상으로'); }

  console.log('[4] 말 시작 — 앞 얼굴 자리에서 나타나 제자리로');
  { const m = await ready(); const { Lp, vids } = m; Lp.cur = 'idle'; Lp.pick();
    const a = vids.t0.anims[0];
    ok(Lp.cur === 't0' && a && a.kf[0].transform === 'translate(0px,20px)' && a.kf[1].transform === 'translate(0px,0px)', '듣는 영상 얼굴 자리(20화소 아래)에서 시작해 제자리로: ' + (a && a.kf[0].transform));
    ok(a && a.opt.duration === 360 && !a.opt.fill, '0.36초 · 끝나면 제자리 그대로'); }
  { const m = await ready(); const { Lp, vids } = m; Lp.cur = 's0'; vids.s0.classList.add('on'); vids.s0.currentTime = 7.4; Lp.pick();
    const a = vids.t0.anims[0];
    ok(a && a.kf[0].transform === 'translate(20px,10px)', '인사 영상 → 질문: 인사 영상 얼굴 자리에서 시작 (듣는 영상이 아니라): ' + (a && a.kf[0].transform)); }
  { const m = await ready({ track: null }); const { Lp, vids } = m; Lp.cur = 'idle'; Lp.pick();
    ok(Lp.cur === 't0' && vids.t0.anims.length === 0, '기록 없음 → 예전처럼 바로 나타남'); }
  { const m = await ready({ noAnimate: true }); const { Lp } = m; Lp.cur = 'idle'; let threw = false; try { Lp.pick(); } catch (_) { threw = true; }
    ok(!threw && Lp.cur === 't0', '움직임 기능이 없는 브라우저 → 오류 없이 나타남'); }
  // 2026-12-03 큰 화면(가림막 없음): 0.25초 겹쳐 나타나는 동안은 앞 얼굴 자리에 두었다가 그 뒤에 제자리로 (겹치는 동안 얼굴 두 개가 보이던 것)
  const cs = td => v => ({ transform: v.transform, transitionDuration: typeof td === 'function' ? td(v) : td });
  { const m = await ready({ noMask: true }); const { Lp, vids } = m; m.ctx.getComputedStyle = cs(v => v.has('lv-mask') ? '0s, 0.9s' : '0.25s, 0.9s, 0.9s, 0.9s'); Lp.cur = 'idle'; Lp.pick();
    const a = vids.t0.anims[0], k = a && a.kf;
    ok(k && k.length === 3 && k[0].transform === 'translate(0px,20px)' && k[1].transform === 'translate(0px,20px)' && k[2].transform === 'translate(0px,0px)', '가림막 없는 영상: 나타나는 동안 앞 얼굴 자리 그대로 → 제자리: ' + (k && k.map(x => x.transform).join(' → ')));
    ok(a && a.opt.duration === 610 && Math.abs(k[1].offset - 250 / 610) < 1e-9 && !!k[1].easing && !a.opt.fill, '0.25초 머문 뒤 0.36초 옮김 (모두 0.61초) · 끝나면 제자리 그대로'); }
  { const m = await ready(); const { Lp, vids } = m; m.ctx.getComputedStyle = cs(v => v.has('lv-mask') ? '0s, 0.9s' : '0.25s'); Lp.cur = 'idle'; Lp.pick();
    const a = vids.t0.anims[0];
    ok(a && a.kf.length === 2 && a.opt.duration === 360, '가림막 영상(겹침 0초)은 예전 그대로 바로 옮기기 시작'); }
  for (const [td, want, why] of [['', 360, '전환 시간 없음'], ['abc', 360, '읽을 수 없는 값'], ['5s', 760, '너무 긺 → 0.4초까지만']]) {
    const m = await ready({ noMask: true }); const { Lp, vids } = m; m.ctx.getComputedStyle = cs(td); Lp.cur = 'idle'; Lp.pick();
    const a = vids.t0.anims[0]; ok(a && a.opt.duration === want, why + ' → ' + (a && a.opt.duration) + 'ms'); }
  { const m = await ready({ noMask: true }); const { Lp } = m; m.ctx.getComputedStyle = () => { throw new Error('boom'); }; Lp.cur = 'idle'; let threw = false; try { Lp.pick(); } catch (_) { threw = true; }
    ok(!threw && Lp.cur === 't0', '화면 값 읽기 실패 → 오류 없이 나타남'); }
  // 2026-12-03 1명 면접 끝인사: 나타나는 0.25초 동안 듣는 영상이 고개를 숙이는데 말하는 영상은 처음 자리에 멈춰 있어 18화소 어긋나 겹쳐 보이던 것
  const nodT = (ys) => { const t = JSON.parse(JSON.stringify(TRACK)); t.f['y2a-idle-720#0'] = { d: 14.9, st: 0.02, x: Array(745).fill(640), y: Array.from({ length: 745 }, (_, i) => ys(i * 0.02)) }; return t; };
  const tv = s => { const m = /translate\((-?[\d.]+)px,(-?[\d.]+)px\)/.exec(s); return m ? [+m[1], +m[2]] : null; };
  { const m = await ready({ noMask: true, track: nodT(t => 300 + 40 * t) }); const { Lp, vids } = m; m.ctx.getComputedStyle = cs(v => v.has('lv-mask') ? '0s' : '0.25s'); Lp.cur = 'idle'; Lp.pick();
    const k = vids.t0.anims[0] && vids.t0.anims[0].kf, ys = k ? k.map(x => tv(x.transform)[1]) : [];
    ok(k && k.length === 9 && ys[0] === 20 && Math.abs(ys[7] - 40) < 0.2 && ys.slice(0, 8).every((y, i) => !i || y > ys[i - 1]) && ys[8] === 0, '듣는 얼굴이 내려가면(0.25초에 10화소) 나타나는 동안 한 장면마다 따라 내려감: ' + ys.map(y => y.toFixed(1)).join(' → '));
    ok(k && Math.abs(k[7].offset - 250 / 610) < 1e-9 && !!k[7].easing && !k[3].easing && vids.t0.anims[0].opt.duration === 610, '따라간 뒤 0.36초 동안 제자리로 (모두 0.61초 그대로)'); }
  { const m = await ready({ noMask: true, track: nodT(t => 300 + 40 * t) }); const { Lp, vids } = m; m.ctx.getComputedStyle = cs(v => v.has('lv-mask') ? '0s' : '0.25s'); vids.idle.paused = true; Lp.cur = 'idle'; Lp.pick();
    const k = vids.t0.anims[0] && vids.t0.anims[0].kf; ok(k && k.length === 3 && k[1].transform === k[0].transform, '듣는 영상이 멈춰 있으면 따라가지 않음 (예전 그대로 3단계)'); }
  { const m = await ready({ noMask: true, track: nodT(t => t < 0.1 ? 300 + 40 * t : 900) }); const { Lp, vids } = m; m.ctx.getComputedStyle = cs(v => v.has('lv-mask') ? '0s' : '0.25s'); Lp.cur = 'idle'; let threw = false; try { Lp.pick(); } catch (_) { threw = true; }
    const k = vids.t0.anims[0] && vids.t0.anims[0].kf, ys = k ? k.map(x => tv(x.transform)[1]) : [];
    ok(!threw && k && ys.every(y => isFinite(y) && y < 30), '중간 기록이 크게 어긋남(맞지 않는 기록) → 그 장면은 앞 장면 자리 그대로: ' + ys.map(y => y.toFixed(1)).join(' → ')); }
  { const m = await ready({ track: nodT(t => 300 + 40 * t) }); const { Lp, vids } = m; m.ctx.getComputedStyle = cs(v => v.has('lv-mask') ? '0s' : '0.25s'); Lp.cur = 'idle'; Lp.pick();
    const a = vids.t0.anims[0]; ok(a && a.kf.length === 2 && a.opt.duration === 360, '가림막 영상(바로 나타남)은 예전 그대로'); }

  console.log('[5] 기록 파일 읽기');
  { const m = mk(); const p1 = m.Lp.trackLoad(), p2 = m.Lp.trackLoad(); ok(p1 === p2, '한 번만 받음 (면접관 영상이 바뀔 때마다 다시 받지 않음)'); }
  { ok(/try\{ this\.alStop\(false\); if\(this\._lv\) this\.alLeft\(this\._lv\); \}catch\(_\)\{\} this\.key = key; this\.cur = ''/.test(APP), '면접관 구성이 바뀌어 영상을 새로 만들면 맞추던 것은 버림'); }
  { ok(/this\.C = C; try\{ this\.trackLoad\(\); \}catch\(_\)\{\}/.test(APP), '면접관 영상을 준비할 때 기록 파일을 받기 시작함 (실패해도 영상은 그대로)'); }

  console.log('[6] 앞사람 말 끝 → 다른 자리 사람이 바로 말함 (인사 끝 → 첫 질문 등)');
  // 2026-12-03 앞사람이 입을 다물고 제자리로 옮기던 것이 다음 사람 말 시작에 끊겨 앞사람 머리가 툭 튀던 것
  const next = (m) => { m.ctx.ImvLip.on = true; m.ctx.L.imv.phaseCls = 'speaking'; m.ctx.L.imv.cur = 1; m.Lp.pick(); };
  { const m = await talking({ two: true, tt: 0.65 }); const { Lp, vids, clk, raf } = m; Lp.pick(); ok(Lp._st && Lp._st.stage === 'mouth', '(준비) 앞사람 입 다물기를 기다리는 중');
    next(m);
    ok(Lp.cur === 't1' && vids.t1.has('on') && !vids.t1.paused, '다음 사람은 기다리지 않고 바로 말하는 영상');
    ok(vids.t0.has('on') && !vids.t0.paused && Lp._lv && Lp._lv.k === 't0' && !Lp._st, '앞사람은 내리지 않고 입 다물기를 이어서');
    Lp.pick(); ok(vids.t0.has('on') && Lp.cur === 't1', '0.16초마다 불려도 앞사람은 그대로');
    vids.t0.currentTime = 1.05; clk.tick(50); raf();
    const a = vids.t0.anims[vids.t0.anims.length - 1];
    ok(Lp._lv && Lp._lv.stage === 'slide' && vids.t0.paused && a && a.kf[1].transform === 'translate(0px,20px)', '입이 다물어지면 멈추고 듣는 영상 얼굴 자리로 옮김: ' + (a && a.kf[1].transform));
    clk.tick(420); ok(vids.t0.has('on') && vids.t0.currentTime === 1.05, '옮기는 중에는 "꺼진 영상 미리 옮겨 두기"(0.45초)가 건드리지 않음');
    a.onfinish(); ok(vids.t0.has('on') && Lp._lv, '2026-12-07 옮기기가 끝난 장면은 한 번 그린 뒤'); raf(2);
    ok(!vids.t0.has('on') && vids.t0.paused && !Lp._lv && a.cancelled, '옮기기가 끝나면 앞사람 영상을 내림 (그 자리는 듣는 영상)');
    ok(vids.t0.currentTime === Lp.talkStart(vids.t0) && vids.t0.currentTime >= 0.6, '내린 영상은 다음에 틀 자리(talkStart, 0.6초 이후)로: ' + vids.t0.currentTime);
    ok(Lp.cur === 't1' && vids.t1.has('on') && !vids.t1.paused, '다음 사람 영상은 그대로'); }
  { const m = await ready({ two: true }); const { Lp, vids, ctx } = m; Lp.pick(); ok(Lp.cur === 't0', '(준비) 앞사람이 말하는 중'); vids.t0.currentTime = 0.65;
    m.clk.tick(400); ctx.L.imv.cur = 1; ctx.talkAt = 0; Lp.pick();
    ok(Lp.cur === 't1' && vids.t0.has('on') && Lp._lv && Lp._lv.k === 't0', '쉬는 틈 없이 바로 다음 사람 → 앞사람도 입을 다물고 옮긴 뒤 내림'); }
  { const m = await talking({ two: true, tt: 0.65, noMask: true }); const { Lp, vids } = m; Lp.pick(); next(m);
    ok(Lp.cur === 't1' && !vids.t0.has('on') && !Lp._lv && !Lp._st, '가림막 없는 큰 화면(한 영상이 화면 전체) → 예전처럼 바로 바꿈 (두 영상을 겹치지 않음)'); }
  { const m = await talking({ two: true, tt: 0.65 }); const { Lp, vids, ctx } = m; Lp.pick(); next(m); ok(Lp._lv, '(준비) 앞사람 내리는 중');
    ctx.L.imv.cur = 0; Lp.pick();
    ok(Lp.cur === 't0' && vids.t0.has('on') && !vids.t0.paused && Lp._lv && Lp._lv.k === 't1', '앞사람이 다시 말함 → 앞사람 내리기 그만, 그 사람 영상으로 (방금 말한 사람은 같은 방식으로 내림): ' + JSON.stringify([Lp.cur, vids.t0.has('on'), vids.t0.paused, vids.t1.has('on'), !!Lp._lv])); }
  { const m = await talking({ two: true, tt: 0.65 }); const { Lp, vids, ctx } = m; Lp.pick(); next(m);
    ctx.state.dialogPaused = true; Lp.pick();
    ok(!Lp._lv && !vids.t0.has('on'), '일시정지 → 앞사람은 바로 내림'); }
  { const m = await talking({ two: true, tt: 0.65 }); const { Lp, vids } = m; Lp.pick(); next(m); let threw = false;
    try { Lp.off(); } catch (_) { threw = true; } ok(!threw && !Lp._lv && !vids.t0.has('on'), '면접 화면을 닫음 → 앞사람 내리기도 멈춤'); }
  { const m = await talking({ two: true, tt: 0.65, noRaf: true }); const { Lp, vids, clk } = m; Lp.pick(); next(m);
    clk.tick(450); ok(Lp._lv && Lp._lv.stage === 'slide', '화면이 가려져 장면 알림이 멈춤 → 시간으로 넘어감');
    clk.tick(500); ok(!Lp._lv && !vids.t0.has('on') && Lp.cur === 't1', '옮기기 끝 알림이 없어도 0.45초 안에 앞사람을 내림'); }
  { const m = await talking({ two: true, tt: 1.25, noAnimate: true }); const { Lp, vids, clk } = m; let threw = false;
    try { Lp.pick(); next(m); clk.tick(10); } catch (_) { threw = true; }
    ok(!threw && Lp.cur === 't1' && !vids.t0.has('on'), '움직임 기능이 없는 브라우저 → 오류 없이 바꿈'); }
  { const m = await talking({ two: true, tt: 0.65, track: null }); const { Lp, vids } = m; Lp.pick(); next(m);
    ok(Lp.cur === 't1' && !vids.t0.has('on') && !Lp._lv, '기록 없음 → 예전처럼 바로 바꿈'); }

  console.log('[7] 말하는 영상 반복 — 얼굴이 가장 비슷한 두 장면에서 돌림 (질문이 길 때 말하는 도중 머리가 튀던 것)');
  // 2026-12-03 얼굴이 8초마다 같은 자리로 돌아오는 영상 (예전 돌림 자리 12.83초 → 0.6초는 얼굴이 다름)
  const loopTrack = (o = {}) => { const st = 1 / 30, n = Math.round(13.333 / st), P = 8.0; const tr = JSON.parse(JSON.stringify(TRACK));
    tr.f['y2a-talk0-720#0'] = { d: 13.333, st, x: Array.from({ length: n }, (_, i) => o.bad && i % 7 === 0 ? null : 640 + 12 * Math.sin(i * st * 2 * Math.PI / P)), y: Array.from({ length: n }, (_, i) => 290 + 8 * Math.cos(i * st * 2 * Math.PI / P)), m: Array.from({ length: n }, (_, i) => 0.1 + 0.08 * Math.sin(i * st * 2 * Math.PI / P)) }; return tr; };
  const faceAt = (tr, t) => { const r = tr.f['y2a-talk0-720#0'], i = Math.round(t / r.st); return [r.x[i], r.y[i]]; };
  { const tr = loopTrack(), m = await ready({ track: tr }); const { Lp, vids } = m; const lp = Lp.talkLoop(vids.t0);
    ok(lp.in >= 0.6 && lp.out <= 13.333 - 0.5 && lp.out - lp.in >= 6, '이음새 구간(처음 0.6초·끝 0.5초)은 피함: ' + lp.in.toFixed(2) + ' ← ' + lp.out.toFixed(2));
    const a = faceAt(tr, lp.out), b = faceAt(tr, lp.in), d0 = Math.hypot(...[0, 1].map(k => faceAt(tr, 13.333 - 0.5)[k] - faceAt(tr, 0.6)[k]));
    ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6 && d0 > 5, '얼굴 자리가 같은 두 장면을 고름 (차이 ' + Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(2) + ' · 예전 자리 ' + d0.toFixed(1) + ')');
    vids.t0.currentTime = lp.out + 0.02; ok(Lp.talkWrap(vids.t0) && Math.abs(vids.t0.currentTime - (lp.in + 0.02 + 1 / 30)) < 1e-6, '그 장면을 지나면 고른 자리 다음 장면으로 (지난 만큼 더해서 이어짐)');
    vids.t0.currentTime = lp.out + 1.5; Lp.talkWrap(vids.t0); ok(vids.t0.currentTime <= lp.in + 0.2 + 1 / 30 + 1e-6, '화면이 가려져 많이 지나쳐도 최대 0.2초만 더함');
    vids.t0.currentTime = 0.1; Lp.talkWrap(vids.t0); ok(vids.t0.currentTime === lp.in, '브라우저 반복으로 처음(이음새)에 돌아오면 고른 자리로');
    vids.t0.currentTime = 5; ok(!Lp.talkWrap(vids.t0) && vids.t0.currentTime === 5, '중간에는 건드리지 않음');
    ok(Lp.talkLoop(vids.t0) === lp, '한 번 고르면 다시 계산하지 않음'); }
  { const m = await ready({ track: loopTrack() }); const { Lp, vids } = m; vids.t0.duration = 20; const lp = Lp.talkLoop(vids.t0);
    ok(lp.out === 19.5 && lp.in === 0.6, '영상 길이가 기록과 다름(영상만 바뀜) → 예전처럼 끝 0.5초 전 → 0.6초'); }
  { const m = await ready({ track: null }); const { Lp, vids } = m; const lp = Lp.talkLoop(vids.t0); vids.t0.currentTime = 13.0; Lp.talkWrap(vids.t0);
    ok(lp.in === 0.6 && Math.abs(lp.out - 12.833) < 1e-3 && vids.t0.currentTime === 0.6, '기록 없음 → 예전 그대로 (0.6초로)'); }
  { const m = await ready({ track: loopTrack({ bad: true }) }); const { Lp, vids } = m; let threw = false, lp = null; try { lp = Lp.talkLoop(vids.t0); } catch (_) { threw = true; }
    ok(!threw && lp && lp.in >= 0.6 && lp.out <= 12.84, '기록 일부가 빈칸 → 오류 없이 빈칸이 아닌 장면에서 고름'); }
  { const m = await ready({ track: loopTrack() }); const { Lp, vids } = m; const lp0 = Lp.talkLoop(vids.t0); Lp._trk = null; const lp1 = Lp.talkLoop(vids.t0);
    ok(lp1 !== lp0 && lp1.in === 0.6, '기록이 바뀌면(없어짐) 다시 계산'); }

  console.log('[7b] 말하는 영상 시작 자리 — 0.6초 뒤 가장 차분한 곳 (질문 시작 때마다 고개를 크게 끄덕이던 것)');
  // 2026-12-03 0.6~1.0초에 고개를 30 숙였다 드는 영상: 첫 1초 동안 덜 움직이고 입을 다문 곳에서 시작
  const nodTrack = (o = {}) => { const st = 1 / 30, n = Math.round(13.333 / st); const tr = JSON.parse(JSON.stringify(TRACK));
    tr.f['y2a-talk0-720#0'] = { d: 13.333, st, x: Array.from({ length: n }, (_, i) => o.bad && i % 5 === 0 ? null : 640),
      y: Array.from({ length: n }, (_, i) => { const t = i * st; return 300 + (t > 0.55 && t < 1.6 ? 30 * Math.sin((t - 0.55) / 1.05 * Math.PI) : 0) + (t >= 2.4 ? 6 * Math.sin(t * 9) : 0); }),
      m: Array.from({ length: n }, (_, i) => o.open ? 0.3 : (i * st >= 1.9 && i * st < 2.0 ? 0.25 : 0.01)) }; return tr; };
  const yIn = (tr, t, s) => { const r = tr.f['y2a-talk0-720#0']; let m = 0; const i0 = Math.round(t / r.st); for (let i = i0; i <= i0 + Math.round(s / r.st); i++) m = Math.max(m, Math.abs(r.y[i] - r.y[i0])); return m; };
  { const tr = nodTrack(), m = await ready({ track: tr }); const { Lp, vids } = m; const t = Lp.talkStart(vids.t0);
    ok(t >= 1.6 && t <= 2.4 && !(t >= 1.9 && t < 2.0), '고개를 끄덕이는 0.6~1.6초·입을 벌린 1.9초·움직이는 2.4초 뒤를 피해 차분한 곳에서 시작: ' + t);
    ok(yIn(tr, t, 1) < yIn(tr, 0.6, 1) / 3 && yIn(tr, 0.6, 1) > 25, '첫 1초 동안 얼굴 오르내림 ' + yIn(tr, 0.6, 1).toFixed(1) + ' → ' + yIn(tr, t, 1).toFixed(1));
    ok(Lp.talkStart(vids.t0) === t && vids.t0._ts && vids.t0._ts.t === t, '한 번 고르면 다시 계산하지 않음');
    Lp.cur = 'idle'; Lp.pick(); ok(Lp.cur === 't0' && vids.t0.currentTime === t, '말 시작 → 고른 자리에서 틂');
    ok(vids.t0.anims.length === 0, '얼굴 자리 맞추기(alIn)도 고른 장면 기준 (이 장면은 듣는 얼굴 자리와 같아 옮길 필요 없음)');
    vids.t0.currentTime = 7; Lp.cur = 'idle'; Lp.alLeft({ k: 't0', v: vids.t0, stage: 'slide' }); ok(vids.t0.currentTime === t, '내린 뒤 다음 질문을 위해 옮겨 두는 자리도 같은 곳'); }
  { const m = await ready({ track: null }); const { Lp, vids } = m; ok(Lp.talkStart(vids.t0) === 0.6, '기록 없음 → 예전처럼 0.6초'); }
  { const m = await ready({ track: nodTrack() }); const { Lp, vids } = m; vids.t0.duration = 20; ok(Lp.talkStart(vids.t0) === 0.6, '영상 길이가 기록과 다름(영상만 바뀜) → 0.6초'); }
  { const m = await ready({ track: nodTrack() }); const { Lp, vids } = m; vids.t0.duration = 2.5; ok(Lp.talkStart(vids.t0) === 0, '아주 짧은 영상 → 예전처럼 처음부터'); vids.t0.duration = NaN; ok(Lp.talkStart(vids.t0) === 0, '길이를 아직 모름 → 처음부터'); }
  { const m = await ready({ track: nodTrack({ bad: true }) }); const { Lp, vids } = m; let threw = false, t = null; try { t = Lp.talkStart(vids.t0); } catch (_) { threw = true; }
    ok(!threw && t >= 0.6 && t <= 2.6, '기록 일부가 빈칸 → 오류 없이 빈칸이 아닌 곳에서 고름: ' + t); }
  { const m = await ready({ track: nodTrack() }); const { Lp, vids } = m; const t0 = Lp.talkStart(vids.t0); Lp._trk = null; ok(t0 > 0.6 && Lp.talkStart(vids.t0) === 0.6, '기록이 바뀌면(없어짐) 다시 계산 → 0.6초'); }
  { const m = await ready({ track: nodTrack() }); const { Lp, vids } = m; Lp.alRow = () => { throw new Error('boom'); }; let threw = false, t = null; try { t = Lp.talkStart(vids.t0); } catch (_) { threw = true; }
    ok(!threw && t === 0.6, '고르다 오류 → 0.6초로 그대로 진행'); }
  { const m = await ready({ track: loopTrack() }); const { Lp, vids } = m; const t = Lp.talkStart(vids.t0), lp = Lp.talkLoop(vids.t0);
    ok(t >= 0.6 && t <= 2.6 && lp.out > t + 6, '반복 자리(talkLoop)보다 앞에서 시작해 반복 전에 6초 넘게 말할 수 있음: ' + t + ' / 돌림 ' + lp.out.toFixed(2)); }

  console.log('[8] 화면 꾸밈 (IMV_CSS) — 툭 바뀌지 않게');
  // 2026-12-03 말하는 사람이 바뀌면 화면 전체가 23~86화소 밀렸음(확대 기준점 --sx 순간이동) · 사진 → 듣는 영상 때 회색 바탕이 비쳤음
  // 2026-12-03 IMV_CSS 글은 css/09-home-imv.css ③으로 옮김 → readApp이 그 파일을 <style>로 풀어 넣은 자리에서 ③부터 끝까지 읽음
  { const a = APP.indexOf('/* ③ 몰입형 면접 화면(Imv) — 예전 js/17-imv.js IMV_CSS */'), css = a < 0 ? '' : APP.slice(a, APP.indexOf('</style>', a));
    ok(css.includes("@property --sx{syntax:'<percentage>';inherits:true;initial-value:50%}"), '확대 기준점(--sx)을 부드럽게 바뀌는 값으로 등록');
    ok(css.includes('#imv .imv-photo{transition:--sx 1.1s'), '말하는 사람이 바뀌면 1.1초에 걸쳐 옮김 (기준점·그늘·이름표가 함께)');
    ok(css.includes('@media (prefers-reduced-motion:reduce){#imv .imv-photo{transition:none}}'), '움직임 줄이기 설정이면 옮기지 않음');
    ok(css.includes('#imv .imv-photo:not([data-n="1"]) .imv-photo-img{transform:scale(1.035);transform-origin:var(--sx,50%) 55%}'), '확대 기준점은 --sx 를 씀 (등록한 값과 이어져 있음)');
    const bs = '#imv .imv-lv video.base{transition:', bi = css.indexOf(bs), bv = bi < 0 ? '' : css.slice(bi + bs.length, css.indexOf('}', bi)), quick = css.indexOf('#imv .imv-lv.quick video{');
    ok(bi > 0 && !bv.includes('opacity') && bi > quick, '듣는 영상은 투명도 바뀜 없이 바로 나타남 (사진이 사라진 사이 회색 바탕이 비치지 않게) · 앞 규칙보다 뒤에 있어 이김'); }

  done();
})();
