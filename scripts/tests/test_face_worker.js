// 실행: node scripts/tests/test_face_worker.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-07 새 기기 첫 장치 점검 때 화면이 약 7초 멈추던 것(그래픽 카드 첫 분석: 얼굴 5.8초·손 3.3초) → 표정·시선 분석을 일꾼(Web Worker)에서 함
//   실제 FaceCoach·FaceWorkerBody 코드를 꺼내 가짜 일꾼·가짜 MediaPipe로 시험:
//   일꾼을 쓰는지 · 못 쓰면 예전 방식 · 늦은 답·오류·일꾼 죽음 · 손 분석 3번에 1번 · 미리 돌리기 · 일꾼 안쪽(GPU 실패 → CPU, 쓰는 값만 돌려줌)
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();
const FC = obj('FaceCoach'), WB = fnSrc('function FaceWorkerBody(){');
const CONSTS = L.filter(l => /^const (FACE_TASKS_VER|FACE_MODEL_URL|HAND_MODEL_URL) = /.test(l)).join('\n');
const tick = () => new Promise(r => setImmediate(r));
const face = (cx = 0.5, cy = 0.45) => [{ x: cx - 0.1, y: cy - 0.12 }, { x: cx + 0.1, y: cy + 0.12 }, { x: cx, y: cy }];

/** 가짜 일꾼: mode = 'ok' | 'initErr' | 'silent'. 받은 부탁은 w.sent, 답은 w.reply(msg) 또는 자동 */
function mk(o = {}) {
  const workers = [], warns = [];
  class FakeWorker {
    constructor(url) { if (o.ctorThrows) throw new Error('보안 오류'); this.url = url; this.sent = []; this.tr = []; this.dead = false; workers.push(this); }
    postMessage(m, tr) { if (this.dead) throw new Error('끝난 일꾼'); this.sent.push(m); this.tr.push(tr || []);
      const auto = o.auto || {}; const mode = o.mode || 'ok';
      if (m.t === 'init') { if (mode === 'silent') return; setImmediate(() => { this.onmessage({ data: mode === 'initErr' ? { id: m.id, err: 'import 실패' } : { id: m.id, ok: true } }); if (mode === 'ok' && m.hand && !o.noHandMsg) setImmediate(() => this.onmessage({ data: { t: 'hand', ok: !o.handFail } })); }); }
      else if (m.t === 'warm') setImmediate(() => this.onmessage({ data: { id: m.id, ok: true } }));
      else if (m.t === 'det' && auto.det) { const a = auto.det(m); if (a) setImmediate(() => this.onmessage({ data: Object.assign({ id: m.id }, a) })); } }
    terminate() { this.dead = true; }
    reply(d) { this.onmessage({ data: d }); }
  }
  const vid = id => ({ readyState: o.camReady === false ? 0 : 4, videoWidth: o.camReady === false ? 0 : 640, id }), cams = { 'cam-video': vid('cam-video'), 'setup-cam-video': vid('setup-cam-video') }, cam = cams['cam-video'];
  const env = { console: { warn: (...a) => warns.push(a.join(' ')) }, Promise, Map, Math, JSON, String, Object, Array, Number, Error, Blob: class { constructor(p) { this.p = p; } },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {},
    performance: { now: (() => { let t = 1000; return () => (t += 3); })() }, navigator: { connection: o.conn || null },
    document: { visibilityState: 'visible', getElementById: id => cams[id] || null, createElement: () => ({}) },
    escapeHtml: s => s };
  if (!o.noWorker) env.Worker = FakeWorker;
  if (!o.noOffscreen) env.OffscreenCanvas = function () {};
  env.createImageBitmap = async v => { if (o.bitmapThrows) throw new Error('그림 못 만듦'); return { from: v.id, closed: false, close() { this.closed = true; } }; };
  const ctx = vm.createContext(env);
  vm.runInContext(CONSTS + '\n' + WB + '\n' + FC + '\nthis.F = FaceCoach; this.WB = FaceWorkerBody;', ctx);
  return { F: ctx.F, workers, warns, cam, ctx };
}

(async () => {
  console.log('[1] 일꾼을 씀');
  { const { F, workers } = mk();
    const lm = await F.load();
    ok(lm && lm.wk === true && F.lm === lm, 'load() → 일꾼으로 분석 준비 (F.lm.wk)');
    ok(workers.length === 1 && workers[0].url === 'blob:x', '일꾼은 하나만, 앱 안 글로 만듦 (파일·배포 설정 추가 없음)');
    const init = workers[0].sent[0];
    ok(init.t === 'init' && /tasks-vision@[\d.]+$/.test(init.base), '엔진 주소는 예전과 같은 판(FACE_TASKS_VER)');
    ok(init.face.numFaces === 2 && init.face.outputFaceBlendshapes && init.face.outputFacialTransformationMatrixes && init.face.runningMode === 'VIDEO', '얼굴 분석 설정은 예전 그대로 (2명·표정·고개)');
    ok(init.hand && init.hand.numHands === 2, '손 분석도 일꾼에서');
    await tick(); await tick(); ok(F.wkHand === true, '손 분석이 준비되면 알림을 받음');
    ok(await F.load() === lm && workers.length === 1, '다시 불러도 일꾼을 또 만들지 않음'); }
  { const { F, workers } = mk({ conn: { effectiveType: '3g' } });
    await F.load(); ok(workers[0].sent[0].hand === null && F.handOff, '느린 망(3g)이면 손 분석은 받지 않음 (예전과 같음)'); }
  { const { F } = mk({ handFail: true }); await F.load(); await tick(); await tick();
    ok(!F.wkHand && F.handOff, '손 분석을 못 만들면 손만 끔 (얼굴은 그대로)'); }

  console.log('[2] 일꾼을 못 쓰면 예전 방식으로');
  for (const [name, o] of [['Worker 없음(오래된 브라우저)', { noWorker: true }], ['OffscreenCanvas 없음', { noOffscreen: true }], ['일꾼 만들기가 막힘', { ctorThrows: true }], ['일꾼이 엔진을 못 받음', { mode: 'initErr' }]]) {
    const { F, workers } = mk(o);
    const w = await F.wkLoad();
    ok(w === null && F.wk === null && !(F.lm && F.lm.wk), name + ' → null (예전 방식)');
    if (workers[0]) ok(workers[0].dead, name + ' → 만든 일꾼은 내림'); }
  { const { F, warns } = mk({ mode: 'initErr' });
    const lm = await F.load();
    ok(!(lm && lm.wk) && warns.some(x => /일꾼을 못 써 예전 방식으로/.test(x)), 'load()가 일꾼 실패를 알리고 예전 방식으로 넘어감');
    ok(F.wkBad === true, '한 번 실패하면 같은 화면에서 일꾼을 다시 만들지 않음'); }
  { const { F, workers } = mk({ mode: 'silent' });
    const p = F.wkLoad(); await tick(); workers[0].onerror({ message: '스크립트 오류', preventDefault() {} });
    ok(await p === null && workers[0].dead, '일꾼이 답 없이 오류를 내도 기다리지 않고 예전 방식으로'); }

  console.log('[3] 면접 중 한 장씩 분석');
  { const { F, workers } = mk({ auto: { det: m => ({ r: { faceLandmarks: [face()], faceBlendshapes: [{ categories: [{ categoryName: 'mouthSmileLeft', score: 0.4 }, { categoryName: 'mouthSmileRight', score: 0.4 }] }], facialTransformationMatrixes: [{ data: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] }] }, h: m.hand ? { landmarks: [[{x:0},{x:0},{x:0},{x:0},{ x: 0.5, y: 0.45 }]] } : null, hms: 10 }) } });
    await F.load(); await tick(); await tick();
    const acc = F.newAcc(); F.acc = acc;
    for (let i = 0; i < 6; i++) { F.tick(); ok(i > 0 || F.busy === true, '분석 중에는 다음 장을 보내지 않음(busy)'); F.tick(); await tick(); await tick(); await tick(); }
    const dets = workers[0].sent.filter(m => m.t === 'det');
    ok(dets.length === 6 && acc.n === 6 && acc.face === 6 && acc.front === 6, '6장 보내 6장 셈 (busy 동안 부른 tick은 건너뜀)');
    ok(dets.every((m, i) => i === 0 || m.ts > dets[i - 1].ts), '시각(ts)은 늘 커짐');
    ok(workers[0].tr.filter((t, i) => workers[0].sent[i].t === 'det').every(t => t.length === 1 && t[0].from === 'cam-video'), '카메라 화면을 그림으로 떠서 넘김(복사 없이)');
    ok(dets.filter(m => m.hand).length === 2 && acc.handN === 2 && acc.hand === 2, '손 분석은 3번에 1번, 얼굴이 보일 때만');
    ok(Math.abs(acc.smile - 2.4) < 1e-9, '표정 점수도 예전처럼 셈');
    ok(F.endSeg(acc) && F.endSeg(acc).frames === 6, '답변 끝 요약은 예전 그대로'); }

  console.log('[4] 늦은 답·오류·느림');
  { const { F, workers } = mk({ auto: { det: () => null } });
    await F.load(); const acc = F.newAcc(); F.acc = acc; F.tick(); await tick(); await tick();
    const m = workers[0].sent.find(x => x.t === 'det'); F.acc = null;   // 답변이 끝남
    workers[0].reply({ id: m.id, r: { faceLandmarks: [face()] } }); await tick(); await tick();
    ok(acc.n === 0 && F.busy === false, '답변 구간이 끝난 뒤 온 답은 버림 (요약이 바뀌지 않음)'); }
  { const { F } = mk({ auto: { det: () => ({ err: 'GL 오류' }) } });
    await F.load(); const acc = F.newAcc(); F.acc = acc; let threw = false;
    try { F.tick(); await tick(); await tick(); await tick(); } catch (_) { threw = true; }
    ok(!threw && acc.n === 0 && F.busy === false, '일꾼 안에서 오류 → 그 장만 건너뛰고 다음 장은 다시 보냄'); }
  { const { F, workers } = mk({ bitmapThrows: true });
    await F.load(); const acc = F.newAcc(); F.acc = acc; F.tick(); await tick(); await tick(); await tick();
    ok(F.busy === false && !workers[0].sent.some(x => x.t === 'det'), '카메라 그림을 못 뜨면 건너뜀 (멈추지 않음)'); }
  { const { F } = mk({});
    await F.load(); const p = F.wkCall({ t: 'det' }, 30); const r = await p;
    ok(r && r.err === '시간 초과', '답이 오지 않으면 시간 초과로 끝냄 (busy가 영영 남지 않게)'); }
  { const { F } = mk({ auto: { det: () => ({ r: { faceLandmarks: [face()] }, h: { landmarks: [] }, hms: 300 }) } });
    await F.load(); await tick(); await tick(); const acc = F.newAcc(); F.acc = acc;
    for (let i = 0; i < 12; i++) { F.tick(); await tick(); await tick(); await tick(); }
    ok(F.handOff === true, '손 분석이 계속 느리면(0.22초 넘게 4번) 손만 끔 — 예전과 같음'); }

  console.log('[5] 일꾼이 면접 중 죽음');
  { const { F, workers } = mk({ auto: { det: () => null } });
    await F.load(); F._warmed = true; const acc = F.newAcc(); F.acc = acc; F.tick(); await tick(); await tick();
    workers[0].onerror({ message: '메모리 부족', preventDefault() {} }); await tick(); await tick();
    ok(F.busy === false && F.lm === null && F.wk === null && workers[0].dead, '기다리던 장은 실패로 끝나고 분석을 비움');
    let threw = false; try { F.tick(); } catch (_) { threw = true; }
    ok(!threw, '그 뒤 tick은 조용히 아무 일도 안 함 (면접은 그대로)');
    ok(F.wkBad === true && F._warmed === false, '다음 면접은 예전 방식으로, 미리 돌리기도 다시'); }

  console.log('[6] 미리 돌리기(장치 점검)');
  { const { F, workers } = mk();
    ok(await F.warm() === true && F._warmed, '일꾼으로 미리 돌림');
    const w = workers[0].sent.find(m => m.t === 'warm'), i = workers[0].sent.indexOf(w);
    ok(w && w.img && w.img.from === 'setup-cam-video' && workers[0].tr[i][0] === w.img, '카메라 미리보기가 있으면 그 그림으로');
    await F.warm(); ok(workers[0].sent.filter(m => m.t === 'warm').length === 1, '두 번 불러도 한 번만'); }
  { const { F, workers } = mk({ camReady: false });
    await F.warm(); const w = workers[0].sent.find(m => m.t === 'warm');
    ok(w && w.img === null, '카메라가 아직이면 그림 없이 (일꾼이 빈 그림으로)'); }

  console.log('[7] 일꾼 안쪽 (FaceWorkerBody)');
  async function body(o = {}) {
    const out = [], made = [];
    const Task = name => ({ createFromOptions: async (fs, opt) => { made.push(name + ':' + opt.baseOptions.delegate); if (opt.baseOptions.delegate === 'GPU' && o.gpuFails) throw new Error('GPU 없음');
      return { detectForVideo: (img, ts) => { if (o.detThrows) throw new Error('분석 오류'); return name === 'face' ? { faceLandmarks: o.noFace ? [] : [[{ x: 0.4, y: 0.3, z: 0.1, visibility: 1 }]], faceBlendshapes: [{ categories: [{ categoryName: 'a', score: 0.5, index: 3, displayName: '' }] }], facialTransformationMatrixes: [{ rows: 4, columns: 4, data: new Float32Array(16).fill(0.5) }] } : { landmarks: [[{ x: 0.1, y: 0.2, z: 0 }]], worldLandmarks: [[{}]] }; } }; } });
    const V = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceLandmarker: Task('face'), HandLandmarker: Task('hand') };
    const self = { postMessage: d => out.push(d) };
    const env = { self, performance: { now: () => 0 }, Object, Array, String, Float32Array, OffscreenCanvas: function () { this.getContext = () => ({ fillRect() {} }); }, __imp: async () => V };
    vm.runInContext('(' + WB.replace('await import(', 'await __imp(') + ')()', vm.createContext(env));
    const send = async m => { await self.onmessage({ data: m }); for (let i = 0; i < 5; i++) await tick(); };
    return { out, made, send };
  }
  { const b = await body({ gpuFails: true });
    await b.send({ t: 'init', id: 1, base: 'x', face: { baseOptions: { modelAssetPath: 'f' } }, hand: { baseOptions: { modelAssetPath: 'h' } } });
    ok(b.out[0].id === 1 && b.out[0].ok && b.made.join() === 'face:GPU,face:CPU,hand:GPU,hand:CPU', '그래픽 카드가 안 되면 CPU로 (얼굴·손 모두)');
    ok(b.out.some(d => d.t === 'hand' && d.ok), '손 분석이 다 되면 따로 알림');
    const img = { closed: 0, close() { this.closed++; } };
    await b.send({ t: 'det', id: 2, img, ts: 5, hand: true }); const d = b.out.find(x => x.id === 2);
    ok(d && d.r.faceLandmarks[0][0].x === 0.4 && !('z' in d.r.faceLandmarks[0][0]), '얼굴 점은 x·y만 돌려줌 (주고받는 양을 줄임)');
    ok(d.r.faceBlendshapes[0].categories[0].categoryName === 'a' && !('index' in d.r.faceBlendshapes[0].categories[0]), '표정 점수는 이름·점수만');
    ok(Array.isArray(d.r.facialTransformationMatrixes[0].data) && d.r.facialTransformationMatrixes[0].data.length === 16, '고개 행렬은 16칸 배열로 (예전 angles()가 그대로 읽음)');
    ok(d.h && d.h.landmarks[0][0].y === 0.2 && img.closed === 1, '손 점도 돌려주고, 받은 그림은 닫음(메모리)'); }
  { const b = await body({ noFace: true });
    await b.send({ t: 'init', id: 1, base: 'x', face: { baseOptions: {} }, hand: { baseOptions: {} } });
    await b.send({ t: 'det', id: 2, img: { close() {} }, ts: 5, hand: true });
    ok(b.out.find(x => x.id === 2).h === null, '얼굴이 안 보이면 손은 돌리지 않음 (예전과 같음)'); }
  { const b = await body({ detThrows: true });
    await b.send({ t: 'init', id: 1, base: 'x', face: { baseOptions: {} }, hand: null });
    const img = { closed: 0, close() { this.closed++; } };
    await b.send({ t: 'det', id: 3, img, ts: 5 }); const d = b.out.find(x => x.id === 3);
    ok(d && /분석 오류/.test(d.err) && img.closed === 1, '분석 오류 → { err }로 알리고 그림은 닫음 (일꾼은 살아 있음)');
    await b.send({ t: 'warm', id: 4, img: null, ts: 6 });
    ok(b.out.find(x => x.id === 4).ok === true, '미리 돌리기 중 오류는 삼키고 끝났다고 알림 (장치 점검은 그대로)'); }
  { const b = await body({});
    await b.send({ t: 'det', id: 9, img: { close() {} }, ts: 1 });
    ok(b.out.find(x => x.id === 9).err, '준비 전에 온 부탁은 오류로 답함 (멈추지 않음)'); }

  console.log('[8] 예전 방식은 그대로');
  { const { F } = mk({ noWorker: true }); let got = 0;
    F.lm = { detectForVideo: () => { got++; return { faceLandmarks: [face()] }; } }; const acc = F.newAcc(); F.acc = acc; F.tick();
    ok(got === 1 && acc.n === 1 && acc.face === 1 && F.busy === false, '일꾼이 아니면 예전처럼 바로 분석'); }

  done();
})();
