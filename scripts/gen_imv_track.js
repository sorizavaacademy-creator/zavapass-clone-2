// 실행: node scripts/gen_imv_track.js <잰 값.json> [imv-media.json] [imv-track.json]
// 면접관 영상마다 '그 자리 얼굴 위치·입 벌림' 기록(imv-track.json)을 만듦 — js/17-imv.js ImvLoop.alSettle·alIn 이 씀
//   잰 값: scripts/imv_track_measure.js 결과 { "<구성>/talk<자리>"|"<구성>/idle@<자리>"|"<구성>/sync<번호>": { dur, w, h, seat?, s: [[시각, cx, cy, 눈사이, 입벌림] | [시각, null]] } }
//   cx·cy = 두 눈 가운데(영상 크기 대비 0~1), 입벌림 = 입술 사이 / 두 눈 사이
// 만든 파일: { v:1, w, h, f: { "<파일이름>#<자리>": { d: 길이(초), st: 간격(초), x:[화소], y:[화소], m:[입벌림] } } }
// 영상을 바꾸면 다시 재고 다시 만듦. 기록이 없는 영상은 앱이 예전처럼 바로 바꿈
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const [IN, MEDIA = path.join(ROOT, 'imv-media.json'), OUT = path.join(ROOT, 'imv-track.json')] = process.argv.slice(2);
if (!IN) { console.error('잰 값 파일을 주세요'); process.exit(1); }
const M = JSON.parse(fs.readFileSync(IN, 'utf8')), media = JSON.parse(fs.readFileSync(MEDIA, 'utf8'));
const base = u => String(Array.isArray(u) ? u[0] : u || '').split('?')[0].split('/').pop().replace(/\.(mp4|webm)$/i, '');

/** 빈 칸(얼굴을 못 찾은 장면)을 앞뒤 값으로 채움 */
function fill(a) {
  const idx = a.map((v, i) => v == null ? -1 : i).filter(i => i >= 0); if (!idx.length) return null;
  return a.map((v, i) => { if (v != null) return v; let p = -1, n = -1; for (const j of idx) { if (j < i) p = j; else { n = j; break; } }
    if (p < 0) return a[n]; if (n < 0) return a[p]; return a[p] + (a[n] - a[p]) * (i - p) / (n - p); });
}
/** 3칸 가운데값 — 얼굴 찾기가 한 장면만 튀는 것 없앰 */
const med3 = a => a.map((v, i) => { const w = [a[Math.max(0, i - 1)], v, a[Math.min(a.length - 1, i + 1)]].sort((x, y) => x - y); return w[1]; });
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

const out = { v: 1, w: 0, h: 0, made: new Date().toISOString().slice(0, 10), f: {} };
const warn = [];
for (const [k, o] of Object.entries(M)) {
  const m = /^([^/]+)\/(talk|idle@|sync)(\d+)$/.exec(k); if (!m || !o || !Array.isArray(o.s)) continue;
  const C = media.loops && media.loops[m[1]]; if (!C) { warn.push(k + ': imv-media.json 에 구성 없음'); continue; }
  let file = '', seat = m[3];
  if (m[2] === 'talk') file = base(C.talk && C.talk[seat]);
  else if (m[2] === 'idle@') file = base(C.idle);
  else { const x = (C.sync || [])[+seat]; if (!x || x.full) continue; file = base(x.video); seat = String(x.seat); }
  if (!file) continue;
  // 2026-12-03 영상 길이가 빈 잰 값(예전 측정 도구)이 그대로 들어가 앱이 모든 줄을 버렸음 → 여기서 미리 빼고 알림
  if (!(typeof o.dur === 'number' && o.dur > 0)) { warn.push(`${k}: 영상 길이(dur)가 없음 → 뺌 (측정 도구로 다시 재기)`); continue; }
  const n = o.s.length, miss = o.s.filter(r => r[1] == null).length;
  if (n < 2 || miss / n > 0.3) { warn.push(`${k}: 얼굴을 못 찾은 장면이 많음 (${miss}/${n}) → 뺌`); continue; }
  out.w = out.w || o.w; out.h = out.h || o.h;
  if (o.w !== out.w || o.h !== out.h) { warn.push(`${k}: 영상 크기가 다름 ${o.w}x${o.h} → 뺌`); continue; }
  // 2026-12-03 간격을 소수 둘째 자리로 줄이면 1/30초가 0.03초가 돼 시각이 10% 밀림 → 잰 값의 간격(step)을 그대로 씀
  const st = typeof o.step === 'number' && o.step > 0 ? +o.step.toFixed(6) : n > 1 ? +(o.s[1][0] - o.s[0][0]).toFixed(4) : 0.1;
  const x = med3(fill(o.s.map(r => r[1] == null ? null : r[1] * o.w))).map(r1);
  const y = med3(fill(o.s.map(r => r[1] == null ? null : r[2] * o.h))).map(r1);
  const row = { d: o.dur, st, x, y };
  if (m[2] !== 'idle@') row.m = fill(o.s.map(r => r[1] == null ? null : r[4])).map(r2);   // 듣는 영상은 입을 다물고 있어 필요 없음
  out.f[file + '#' + seat] = row;
}
// 2026-12-03 쓸 줄이 하나도 없으면 파일을 만들지 않음 (빈 기록으로 예전 파일을 덮지 않게)
if (!Object.keys(out.f).length) { warn.forEach(w => console.log('  경고', w)); console.error('만들 기록이 없음 — imv-track.json 을 쓰지 않음'); process.exit(1); }
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`${path.basename(OUT)}: ${Object.keys(out.f).length}개 · ${(fs.statSync(OUT).size / 1024).toFixed(1)}KB`);
warn.forEach(w => console.log('  경고', w));
