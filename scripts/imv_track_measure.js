// 실행 (개발용 · 영상을 바꿨을 때만):
//   1) 레포 맨 위 폴더를 로컬 서버로 띄움 (예: npx serve -l 5500 .)
//   2) 크롬을 --remote-debugging-port=9340 으로 열고 http://127.0.0.1:5500/ 을 띄움
//   3) node scripts/imv_track_measure.js 9340 잰값.json   (10~20분)
//   4) node scripts/gen_imv_track.js 잰값.json   → imv-track.json
// imv-media.json 의 모든 면접관 영상(듣는·말하는·대본 영상)에서 그 자리 얼굴 위치·크기·입 벌림을 잼 (MediaPipe 얼굴 찾기, CPU)
// 자리별로 잘라 2배로 키워 찾음 (3명 구성은 전체 화면에서는 얼굴이 작아 못 찾음). 말하는·대본 영상 0.1초, 듣는 영상 0.2초 간격
const fs = require('fs');
const [PORT, OUT] = process.argv.slice(2);
(async () => {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = t.find(x => x.type === 'page' && !/^devtools/.test(x.url));
  const ws = new WebSocket(page.webSocketDebuggerUrl); let id = 0; const w = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.consoleAPICalled') console.log('page:', m.params.args.map(a => a.value).join(' ')); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(r => { const i = ++id; w.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable');
  const expr = `(async()=>{
    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
    const fs = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
    const lm = await vision.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 3 });
    const M = await (await fetch('/imv-media.json')).json(); const out = {};
    const seatsX = (C)=>{ const cut = C.cut || []; const b = [0, ...cut, 1]; return b.slice(0, -1).map((x, i)=>[x, b[i+1]]); };
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), cc = document.createElement('canvas'), gc = cc.getContext('2d');
    const measure = async (file, xr, step)=>{ const v = document.createElement('video'); v.muted = true; v.src = '/' + file; await new Promise((r, j)=>{ v.onloadeddata = r; v.onerror = ()=>j('load ' + file); });
      c.width = v.videoWidth; c.height = v.videoHeight; const res = [];
      for(let tt = 0; tt < v.duration - 0.02; tt += step){ v.currentTime = tt; await new Promise(r=>v.onseeked = r); g.drawImage(v, 0, 0);
        const sx0 = Math.round(xr[0] * c.width), sw0 = Math.round((xr[1] - xr[0]) * c.width); cc.width = sw0 * 2; cc.height = c.height * 2; gc.drawImage(c, sx0, 0, sw0, c.height, 0, 0, sw0 * 2, c.height * 2); const r = lm.detect(cc); const X = p=>(sx0 + p.x * sw0) / c.width; const fs2 = (r.faceLandmarks || []).map(L0=>{ const L = L0.map(p=>({ x: X(p), y: p.y })); const e1 = L[33], e2 = L[263], cx = (e1.x + e2.x) / 2, cy = (e1.y + e2.y) / 2, iod = Math.hypot((e2.x - e1.x) * c.width, (e2.y - e1.y) * c.height);
          const mo = Math.hypot((L[14].x - L[13].x) * c.width, (L[14].y - L[13].y) * c.height) / iod; const nose = L[1]; return { cx, cy, iod, mo, ny: nose.y }; }).sort((a, b)=>b.iod - a.iod);
        const f = fs2[0]; res.push(f ? [+tt.toFixed(3), +f.cx.toFixed(4), +f.cy.toFixed(4), +f.iod.toFixed(1), +f.mo.toFixed(3)] : [+tt.toFixed(3), null]); }
      return { dur: +v.duration.toFixed(3), w: v.videoWidth, h: v.videoHeight, s: res }; };
    for(const [k, C] of Object.entries(M.loops)){ const X = seatsX(C); const seats = Object.keys(C.talk || {});
      const posOf = s=>{ const i = seats.indexOf(String(s)); return X[i] || [0, 1]; };
      for(const s of seats){ const xr = posOf(s); console.log('measure', k, 'talk', s);
        out[k + '/talk' + s] = await measure(C.talk[s][0], xr, 0.1);
        out[k + '/idle@' + s] = out[k + '/idle@' + s] || await measure(C.idle[0], xr, 0.2); }
      (C.sync || []).forEach((sy, i)=>{ out[k + '/sync' + i] = { file: sy.video[0], seat: sy.seat }; });
      for(const i of Object.keys(C.sync || [])){ const sy = C.sync[i]; console.log('measure', k, 'sync', i); const r = await measure(sy.video[0], posOf(sy.seat), 0.1); out[k + '/sync' + i] = Object.assign(r, { seat: sy.seat }); } }
    return JSON.stringify(out); })()`;
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (!r.result.result || typeof r.result.result.value !== 'string') { console.log(JSON.stringify(r.result).slice(0, 800)); process.exit(1); }
  fs.writeFileSync(OUT, r.result.result.value); console.log('saved', OUT); process.exit(0);
})();
