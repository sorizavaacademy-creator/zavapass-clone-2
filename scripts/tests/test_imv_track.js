// 실행: node scripts/tests/test_imv_track.js index.html
// 면접관 얼굴 자리 기록(imv-track.json)과 그것을 만드는 도구(scripts/gen_imv_track.js)
// 2026-12-03 처음 만든 기록은 영상 길이(d)가 모두 빈칸이라 앱(ImvLoop.alRow)이 줄을 전부 버려 맞추기가 안 됐음 (화면은 예전처럼 동작)
//   → 레포에 든 기록이 앱 검사를 통과하는지, 모든 면접관 구성·자리를 덮는지, 값이 화면 안에 있는지 봄
//   → 도구: 길이가 없는 줄·얼굴을 많이 놓친 줄·크기가 다른 줄은 빼고, 쓸 줄이 하나도 없으면 파일을 만들지 않는지 봄
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), { spawnSync } = require('child_process');
const { readApp, finders, checker } = require('./lib/app');
const ROOT = path.join(__dirname, '..', '..');
const APP = readApp(process.argv[2] || path.join(ROOT, 'index.html'));
const L = APP.split('\n');
const P0 = finders(L).at(l => l.startsWith('const ImvLoop = {'));
const F2 = finders(L.slice(P0));
const SRC = ['  AL:', '  trackOk(j){', '  alBase(u){', '  alRow(k, seat){', '  alSeat(k){', '  alAt(r, arr, t){', '  alFace(k, seat, t){', '  alMouth(k, t){'].map(h => F2.fnSrc(h).trim().replace(/,\s*$/, '')).join(',\n');
const { ok, done } = checker();
const media = JSON.parse(fs.readFileSync(path.join(ROOT, 'imv-media.json'), 'utf8'));

function loop(C, trk) { const ctx = vm.createContext({ Array, Math, String, isFinite }); vm.runInContext('this.L = {\n' + SRC + '\n};', ctx); return Object.assign(ctx.L, { C, _trk: trk }); }

console.log('[1] 레포에 든 기록 (imv-track.json)');
const TF = path.join(ROOT, 'imv-track.json');
let T = null; try { T = JSON.parse(fs.readFileSync(TF, 'utf8')); } catch (_) {}
ok(!!T, '파일이 있고 읽힘');
if (T) {
  const Lp = loop(null, T);
  ok(Lp.trackOk(T), '앱의 기록 검사(trackOk) 통과');
  ok(T.w === 1280 && T.h === 720, '영상 크기 1280×720');
  const bad = Object.entries(T.f).filter(([, r]) => !(r.d > 3 && r.st > 0 && r.x.length === r.y.length && Math.abs(r.x.length * r.st - r.d) < 0.3)).map(([k]) => k);
  ok(!bad.length, '모든 줄에 영상 길이·간격이 있고 길이와 칸 수가 맞음' + (bad.length ? ' — ' + bad.join(', ') : ''));
  const out = Object.entries(T.f).filter(([, r]) => r.x.some(v => !(v > 0 && v < T.w)) || r.y.some(v => !(v > 0 && v < T.h))).map(([k]) => k);
  ok(!out.length, '얼굴 자리가 모두 화면 안' + (out.length ? ' — ' + out.join(', ') : ''));
  const noM = Object.entries(T.f).filter(([k, r]) => !/-idle-/.test(k) && !(Array.isArray(r.m) && r.m.length === r.x.length)).map(([k]) => k);
  ok(!noM.length, '말하는·대본 영상에는 입 벌림 기록이 있음 (말 끝에 입이 다물어지길 기다림)' + (noM.length ? ' — ' + noM.join(', ') : ''));
  // 구성마다: 말하는 자리·그 자리 듣는 영상·대본 영상(전체 화면 대본 빼고)을 앱이 찾을 수 있는지
  const miss = [], far = [];
  for (const [k, C] of Object.entries(media.loops || {})) {
    if (C.face) continue;   // 전체 화면 대본 구성은 맞추기를 하지 않음 (alCan)
    const Lc = loop(C, T);
    for (const s of Object.keys(C.talk || {})) {
      if (!Lc.alRow('t' + s)) miss.push(k + '/t' + s); if (!Lc.alRow('idle', s)) miss.push(k + '/idle@' + s);
      // 말하는 영상과 듣는 영상의 얼굴 차이가 앱의 한도(AL.max × 화면 높이) 안이어야 옮김 — 넘으면 앱이 맞추기를 건너뜀
      const a = Lc.alFace('t' + s, s, 5), b = Lc.alFace('idle', s, 5);
      if (a && b && Math.hypot(a.x - b.x, a.y - b.y) > Lc.AL.max * T.h) far.push(k + '/t' + s);
    }
    (C.sync || []).forEach((x, i) => { if (!x.full && x.seat != null && !Lc.alRow('s' + i)) miss.push(k + '/s' + i); });
  }
  ok(!miss.length, '모든 면접관 구성·자리의 기록을 앱이 찾음' + (miss.length ? ' — 없음: ' + miss.join(', ') : ''));
  ok(!far.length, '말하는·듣는 얼굴 차이가 앱 한도 안' + (far.length ? ' — ' + far.join(', ') : ''));
  const L2 = loop(media.loops['2a'], T);
  ok(L2.alMouth('t0', 5) != null && L2.alMouth('t0', 5) >= 0, '입 벌림 값을 시각으로 읽음');
  ok(L2.alFace('t0', '0', 13.3 + 13.333) != null, '영상 길이를 넘는 시각은 처음으로 돌아가 읽음 (반복 재생)');
}

console.log('[2] 기록 만드는 도구 (gen_imv_track.js) — 잘못된 잰 값');
const GEN = path.join(ROOT, 'scripts', 'gen_imv_track.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imvtrk-'));
const row = (o = {}) => { const n = o.n || 40, st = 0.1; return { dur: o.dur === undefined ? n * st : o.dur, w: o.w || 1280, h: 720, s: Array.from({ length: n }, (_, i) => (o.missAt || []).includes(i) ? [+(i * st).toFixed(1), null] : [+(i * st).toFixed(1), 0.3, 0.4, 88, 0.05]) }; };
function gen(M) {
  const IN = path.join(tmp, 'm' + Math.random().toString(36).slice(2) + '.json'), OUT = IN.replace(/\.json$/, '-out.json');
  fs.writeFileSync(IN, JSON.stringify(M));
  const r = spawnSync(process.execPath, [GEN, IN, path.join(ROOT, 'imv-media.json'), OUT], { encoding: 'utf8', env: process.env });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), file: fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null };
}
{ const r = gen({ '2a/talk0': row(), '2a/idle@0': row({ dur: null }) });
  ok(r.code === 0 && r.file && r.file.f['y2a-talk0-720#0'] && !r.file.f['y2a-idle-720#0'], '영상 길이가 빈 줄만 빼고 나머지는 만듦');
  ok(/2a\/idle@0: 영상 길이\(dur\)가 없음/.test(r.out), '뺀 줄을 알려 줌'); }
{ const r = gen({ '2a/talk0': row({ dur: null }), '2a/idle@0': row({ dur: NaN }) });
  ok(r.code === 1 && !r.file, '쓸 줄이 하나도 없음 → 파일을 만들지 않고 실패로 끝남 (빈 기록으로 덮지 않음)'); }
{ const r = gen({ '2a/talk0': row({ missAt: Array.from({ length: 15 }, (_, i) => i * 2) }), '2a/idle@0': row() });
  ok(r.file && !r.file.f['y2a-talk0-720#0'] && /얼굴을 못 찾은 장면이 많음/.test(r.out), '얼굴을 30% 넘게 놓친 영상은 뺌'); }
{ const r = gen({ '2a/talk0': row({ missAt: [3, 4] }), '2a/idle@0': row() });
  const x = r.file && r.file.f['y2a-talk0-720#0'];
  ok(x && x.x.every(v => typeof v === 'number') && x.x[3] === 384, '몇 장면만 놓치면 앞뒤 값으로 채움'); }
{ const r = gen({ '2a/talk0': row(), '2a/idle@0': row({ w: 1920 }) });
  ok(r.file && !r.file.f['y2a-idle-720#0'] && /영상 크기가 다름/.test(r.out), '영상 크기가 다른 줄은 뺌'); }
{ const n = 400, st = 1 / 30, M = { dur: 13.333, step: st, w: 1280, h: 720, s: Array.from({ length: n }, (_, i) => [+(i * st).toFixed(4), 0.3, 0.4, 88, 0.05]) };   // 2026-12-03 장면마다(30장/초) 잰 값
  const r = gen({ '2a/talk0': M }), x = r.file && r.file.f['y2a-talk0-720#0'];
  ok(x && Math.abs(x.st - 1 / 30) < 1e-5 && Math.abs(x.x.length * x.st - 13.333) < 0.05, '장면 간격 1/30초를 줄이지 않고 그대로 씀 (0.03초로 줄이면 시각이 10% 밀림): ' + (x && x.st)); }
{ const M = row(); M.s = M.s.map(s => [s[0] / 3, ...s.slice(1)]); delete M.step; M.dur = 1.33;   // 간격(step)이 없는 예전 잰 값
  const r = gen({ '2a/talk0': M }), x = r.file && r.file.f['y2a-talk0-720#0'];
  ok(x && Math.abs(x.st - 0.0333) < 1e-4, '간격이 없는 예전 잰 값은 시각 차이로 구함 (소수 넷째 자리)'); }
{ const r = gen({ 'zz/talk0': row(), '2a/talk0': row() });
  ok(r.file && Object.keys(r.file.f).length === 1 && /zz\/talk0: imv-media.json 에 구성 없음/.test(r.out), '없는 구성 이름은 빼고 알려 줌'); }
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
done();
