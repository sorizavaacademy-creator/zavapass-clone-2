// 실행 (개발용 · 영상을 바꿨을 때만):
//   1) 레포 맨 위 폴더를 로컬 서버로 띄움 (예: npx serve -l 5500 .)
//   2) 크롬을 --remote-debugging-port=9340 으로 열고 http://127.0.0.1:5500/ 을 띄움 (창을 최소화하거나 닫지 않기 — 숨기면 크롬이 멈춰 잼이 안 끝남)
//   3) node scripts/imv_track_measure.js 9340 잰값.json   (10~20분 · 영상 하나 끝날 때마다 저장, 다시 돌리면 이미 잰 영상은 건너뜀)
//   4) node scripts/gen_imv_track.js 잰값.json   → imv-track.json
// imv-media.json 의 모든 면접관 영상(듣는·말하는·대본 영상)에서 그 자리 얼굴 위치·크기·입 벌림을 잼 (MediaPipe 얼굴 찾기, CPU)
// 자리별로 잘라 2배로 키워 찾음 (3명 구성은 전체 화면에서는 얼굴이 작아 못 찾음). 모든 영상을 장면마다(30장/초) 잼
// 2026-12-03 처음에는 말하는 영상 0.1초·듣는 영상 0.2초 간격이었는데, 머리가 빨리 움직이는 순간 기록이 실제와 최대 9화소(720p) 어긋남
//   (질문이 하필 그 순간에 끝나면 큰 화면에서 머리가 17화소쯤 튐) → 장면마다 잼. 간격(step)도 함께 저장해 시각이 밀리지 않게
// 2026-12-03 처음 판은 모든 영상을 한 번에 재다가 크롬이 멈추면 끝나지 않았음 → 영상 하나씩 따로 재고 그때마다 저장,
//   장면 이동이 3초 안에 안 끝나면 그 장면만 빈칸(gen_imv_track.js 가 앞뒤 값으로 채움), 진행 상황을 찍음
// 2026-12-03 영상 길이(dur)가 빈칸으로 저장되던 것: 영상을 비운 뒤에 길이를 읽어 NaN → null. 비우기 전에 읽음
//   (길이가 빈 기록은 앱이 쓰지 않고 예전처럼 바로 바꿈 — 화면이 깨지지는 않지만 맞추기가 안 됨)
const fs = require('fs');
const [PORT, OUT] = process.argv.slice(2);
const STEP = 1 / 30;   // 장면 간격 (영상이 30장/초)
if (!PORT || !OUT) { console.error('사용: node scripts/imv_track_measure.js <크롬 포트> <잰값.json>'); process.exit(1); }
(async () => {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = t.find(x => x.type === 'page' && !/^devtools/.test(x.url));
  const ws = new WebSocket(page.webSocketDebuggerUrl); let id = 0; const w = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.consoleAPICalled') console.log('  page:', m.params.args.map(a => a.value).join(' ')); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } };
  await new Promise(r => ws.onopen = r); await new Promise(r => { const i = ++id; w.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.enable' })); });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; w.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
  await ev(`(async()=>{ if(window.__fm) return 1; const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
    const fs = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
    const lm = await vision.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 3 });
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), cc = document.createElement('canvas'), gc = cc.getContext('2d');
    const seek = (v, tt)=>new Promise(r=>{ let done = false; const f = ()=>{ if(done) return; done = true; r(true); }; v.onseeked = f; setTimeout(()=>{ if(!done){ done = true; r(false); } }, 3000); v.currentTime = tt; });
    window.__fm = { measure: async (file, xr, step)=>{ const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = '/' + file + '?fm=' + Date.now(); await new Promise((r, j)=>{ v.onloadeddata = r; v.onerror = ()=>j('load ' + file); });
      c.width = v.videoWidth; c.height = v.videoHeight; const res = []; let to = 0;
      for(let i = 0; i * step < v.duration - 0.02; i++){ const tt = +(i * step).toFixed(4); const T0 = performance.now(); const okk = await seek(v, tt); const T1 = performance.now(); if(i % 25 === 0) console.log(file, tt, 'seek', Math.round(T1 - T0)); if(!okk){ to++; res.push([tt, null]); continue; } g.drawImage(v, 0, 0);
        const sx0 = Math.round(xr[0] * c.width), sw0 = Math.round((xr[1] - xr[0]) * c.width); cc.width = sw0 * 2; cc.height = c.height * 2; gc.drawImage(c, sx0, 0, sw0, c.height, 0, 0, sw0 * 2, c.height * 2);
        const r = lm.detect(cc); const X = p=>(sx0 + p.x * sw0) / c.width;
        const fs2 = (r.faceLandmarks || []).map(L0=>{ const L = L0.map(p=>({ x: X(p), y: p.y })); const e1 = L[33], e2 = L[263], cx = (e1.x + e2.x) / 2, cy = (e1.y + e2.y) / 2, iod = Math.hypot((e2.x - e1.x) * c.width, (e2.y - e1.y) * c.height);
          const mo = Math.hypot((L[14].x - L[13].x) * c.width, (L[14].y - L[13].y) * c.height) / iod; return { cx, cy, iod, mo }; }).sort((a, b)=>b.iod - a.iod);
        const f = fs2[0]; res.push(f ? [tt, +f.cx.toFixed(4), +f.cy.toFixed(4), +f.iod.toFixed(1), +f.mo.toFixed(3)] : [tt, null]); }
      const dur = isFinite(v.duration) ? +v.duration.toFixed(3) : null;   // 비우기 전에 읽음
      v.removeAttribute('src'); try{ v.load(); }catch(_){}
      return JSON.stringify({ dur, step, w: c.width, h: c.height, s: res, timeouts: to }); } }; return 1; })()`);
  const M = JSON.parse(await ev(`fetch('/imv-media.json').then(r=>r.text())`));
  const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  const jobs = [];
  for (const [k, C] of Object.entries(M.loops)) { const cut = C.cut || [], b = [0, ...cut, 1], X = b.slice(0, -1).map((x, i) => [x, b[i + 1]]); const seats = Object.keys(C.talk || {}); const posOf = s => X[seats.indexOf(String(s))] || [0, 1];
    for (const s of seats) { jobs.push([k + '/talk' + s, C.talk[s][0], posOf(s), STEP]); jobs.push([k + '/idle@' + s, C.idle[0], posOf(s), STEP]); }
    (C.sync || []).forEach((sy, i) => { if (!sy.full) jobs.push([k + '/sync' + i, sy.video[0], posOf(sy.seat), STEP, sy.seat]); }); }
  for (const [key, file, xr, step, seat] of jobs) {
    if (out[key] && out[key].dur > 0 && Math.abs((out[key].step || 0) - STEP) < 1e-6) continue; const t0 = Date.now();
    const r = JSON.parse(await ev(`window.__fm.measure(${JSON.stringify(file)}, ${JSON.stringify(xr)}, ${step})`)); if (seat != null) r.seat = seat;
    out[key] = r; fs.writeFileSync(OUT, JSON.stringify(out));
    console.log(key, file, 'n', r.s.length, 'miss', r.s.filter(x => x[1] == null).length, 'timeouts', r.timeouts, 'dur', r.dur, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  console.log('done', Object.keys(out).length); process.exit(0);
})().catch(e => { console.log('ERROR', e.message); process.exit(1); });
