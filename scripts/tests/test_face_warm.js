// 실행: node scripts/tests/test_face_warm.js index.html
// 표정·시선 분석 미리 돌리기(FaceCoach.warm)와 장치 점검에서 부르는 곳
// 2026-12-02 크롬 시험: 처음 쓰는 기기에서 첫 분석 한 번에 그래픽 준비로 화면이 1.86초(얼굴)·2.3초(손) 멈춤 → 면접 첫 답변 때 면접관 영상·목소리가 끊김
//   → 장치 점검 화면에서 미리 한 번 돌려 둠. 여기서는 실패해도 면접이 멈추지 않는지 봄
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { fnSrc } = finders(L);
const { ok, done } = checker();

function mk(o = {}) {
  let now = 1000; const calls = [];
  const det = name => ({ detectForVideo: (src, ts) => { calls.push({ name, src: src.tag || src.id || 'canvas', ts }); if (o.throwOn === name) throw new Error('GL 오류'); return {}; } });
  const video = { id: 'setup-cam-video', readyState: o.camReady ? 4 : 0, videoWidth: o.camReady ? 640 : 0 };
  const ctx = vm.createContext({ console: { warn() {} }, Promise, setTimeout: (f) => f(), performance: { now: () => (now += 5) },
    document: { getElementById: id => id === 'setup-cam-video' ? video : null, createElement: () => ({ tag: 'canvas' }) } });
  vm.runInContext('this.F = { lm:null, hm:null, failed:false, handOff:false, handLoading:null, lastTs:0, _warmed:false,\n' + fnSrc('  async warm(src){').trim().replace(/,\s*$/, '') + '\n};', ctx);
  const F = ctx.F;
  F.load = async () => { if (o.loadFails) { F.failed = true; return null; } F.lm = det('face'); if (!o.noHand) F.hm = det('hand'); return F.lm; };
  if (o.handOff) F.handOff = true;
  F.lastTs = o.lastTs || 0;
  return { F, calls };
}

(async () => {
  console.log('[1] 보통일 때');
  { const { F, calls } = mk({ camReady: true });
    const r = await F.warm();
    ok(r === true && F._warmed, '미리 돌리기 끝 → _warmed');
    ok(calls.map(c => c.name).join(',') === 'face,hand', '얼굴·손 분석을 한 번씩 미리 돌림');
    ok(calls.every(c => c.src === 'setup-cam-video'), '카메라 미리보기가 준비돼 있으면 그 화면으로');
    await F.warm();
    ok(calls.length === 2, '두 번 불러도 한 번만 (장치 점검을 다시 열어도)'); }
  { const { F, calls } = mk({ camReady: false });
    await F.warm();
    ok(calls.length === 2 && calls.every(c => c.src === 'canvas'), '카메라가 아직 안 켜졌으면 빈 그림으로 (그래픽 준비는 똑같이 됨)'); }
  { const { F, calls } = mk({ camReady: true, lastTs: 50000 });
    await F.warm();
    ok(calls[0].ts > 50000 && calls[1].ts > calls[0].ts && F.lastTs === calls[1].ts, '시각(ts)이 앞 분석보다 늘 커짐 (MediaPipe는 시각이 줄면 오류)'); }

  console.log('[2] 실패할 때 — 면접은 그대로');
  { const { F, calls } = mk({ loadFails: true });
    let threw = false; try { await F.warm(); } catch (_) { threw = true; }
    ok(!threw && calls.length === 0 && !F._warmed, '분석 엔진을 못 받음(망·차단) → 조용히 건너뜀'); }
  { const { F, calls } = mk({ camReady: true, throwOn: 'face' });
    let threw = false; try { await F.warm(); } catch (_) { threw = true; }
    ok(!threw && calls.length === 2, '얼굴 분석이 오류 → 손은 그대로 미리 돌림, 밖으로 오류를 내지 않음'); }
  { const { F, calls } = mk({ camReady: true, throwOn: 'hand' });
    let threw = false; try { await F.warm(); } catch (_) { threw = true; }
    ok(!threw && F._warmed, '손 분석이 오류 → 조용히 끝'); }
  { const { F, calls } = mk({ camReady: true, noHand: true });
    await F.warm(); ok(calls.length === 1 && calls[0].name === 'face', '손 분석이 없으면(느린 망) 얼굴만'); }
  { const { F, calls } = mk({ camReady: true, handOff: true });
    await F.warm(); ok(calls.length === 1, '손 분석을 꺼 둔 경우 손은 돌리지 않음'); }
  { const { F } = mk({}); F.failed = true;
    ok(await F.warm() === false, '이미 실패로 표시된 기기는 다시 받지 않음'); }

  console.log('[3] 장치 점검에서 부름');
  { const dev = fnSrc('  devOpen(){ const s = this.s;');
    ok(/\bs\.cam !== false[^\n]*this\.s\.cam !== false\) FaceCoach\.warm\(\)/.test(dev), '카메라를 쓰는 경우에만 미리 돌림 (카메라 끔 → 받지도 않음)');   // 2026-12-08 이 면접에서 고른 카메라(s.cam)로 판단 (자세한 것은 test_cam_pref.js)
    ok(/setTimeout\([^\n]*this\.s\.step === 3[^\n]*FaceCoach\.warm\(\)[^\n]*, 1500\)/.test(dev), '화면이 먼저 그려진 뒤(1.5초) · 그사이 다른 단계로 갔으면 하지 않음');
    ok(/try\{[^\n]*FaceCoach\.warm/.test(dev), '여기서 오류가 나도 장치 점검 화면은 그대로 열림'); }

  done();
})();
