#!/usr/bin/env node
// 2026-11-17 색약용 화면 CSS 만들기 (2026-12-02 gen_cvd.py를 Node로 옮김 — 파일을 나눈 뒤에도 쓰려고)
//   앱의 모든 <style>(나눠 둔 css/ 파일 포함, 색약용 파일 자신은 빼고)에서 초록 계열 색을 쓰는 규칙을 찾아,
//   같은 규칙을 'html.cvd' 아래에 파랑 계열로 다시 적는다.
//   (빨강·초록을 구분하기 어려운 사람도 '좋음=파랑 / 나쁨=빨강'은 구분할 수 있음. 빨강·주황은 그대로 두고 기호를 덧붙임)
//   CSS를 고친 뒤에는 다시 돌린다:  node scripts/gen_cvd.js         (Node가 없으면 ELECTRON_RUN_AS_NODE=1로 Cursor 실행 파일)
//   바꾸지 않고 지금 것과 같은지만 볼 때:  node scripts/gen_cvd.js --check
const fs = require('fs'), path = require('path');
const { readApp } = require('./tests/lib/app');
const ROOT = path.join(__dirname, '..');
const INDEX = path.join(ROOT, 'index.html');
const START = '/* cvd:auto-start */', END = '/* cvd:auto-end */';

// ── Python colorsys와 똑같이 ──
function rgbToHls(r, g, b) {
  const maxc = Math.max(r, g, b), minc = Math.min(r, g, b), sumc = maxc + minc, rangec = maxc - minc, l = sumc / 2;
  if (minc === maxc) return [0, l, 0];
  const s = l <= 0.5 ? rangec / sumc : rangec / (2 - sumc);
  const rc = (maxc - r) / rangec, gc = (maxc - g) / rangec, bc = (maxc - b) / rangec;
  let h = r === maxc ? bc - gc : g === maxc ? 2 + rc - bc : 4 + gc - rc;
  h = (((h / 6) % 1) + 1) % 1;
  return [h, l, s];
}
function hlsToRgb(h, l, s) {
  if (s === 0) return [l, l, l];
  const m2 = l <= 0.5 ? l * (1 + s) : l + s - l * s, m1 = 2 * l - m2;
  const v = hue => { hue = ((hue % 1) + 1) % 1; if (hue < 1 / 6) return m1 + (m2 - m1) * hue * 6; if (hue < 0.5) return m2; if (hue < 2 / 3) return m1 + (m2 - m1) * (2 / 3 - hue) * 6; return m1; };
  return [v(h + 1 / 3), v(h), v(h - 1 / 3)];
}
/** Python round(): .5는 짝수 쪽으로 */
function pyRound(x) { const f = Math.floor(x), d = x - f; if (d > 0.5) return f + 1; if (d < 0.5) return f; return f % 2 === 0 ? f : f + 1; }

const isGreen = (r, g, b) => { const [h, , sat] = rgbToHls(r, g, b); const deg = h * 360; return sat >= 0.22 && deg >= 80 && deg <= 178; };
const toBlue = (r, g, b) => { const [, l, sat] = rgbToHls(r, g, b); return hlsToRgb(212 / 360, l, Math.min(1, sat * 1.05 + 0.04)); };
const hex2 = n => n.toString(16).padStart(2, '0');
function fixHex(m, h) {
  const full = (h.length === 6 || h.length === 8) ? h : [...h.slice(0, 3)].map(c => c + c).join('') + (h.length === 4 ? h[3] + h[3] : '');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255);
  if (!isGreen(r, g, b)) return m;
  const [r2, g2, b2] = toBlue(r, g, b);
  return '#' + hex2(pyRound(r2 * 255)) + hex2(pyRound(g2 * 255)) + hex2(pyRound(b2 * 255)) + (full.length === 8 ? full.slice(6, 8) : '');
}
function fixRgb(m, fn, a, b_, c, tail) {
  const [r, g, b] = [a, b_, c].map(x => parseInt(x, 10) / 255);
  if (!isGreen(r, g, b)) return m;
  const [r2, g2, b2] = toBlue(r, g, b);
  return `${fn}(${pyRound(r2 * 255)},${pyRound(g2 * 255)},${pyRound(b2 * 255)}${tail}`;
}
const HEX = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const RGB = /(rgba?)\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*([,)])/g;
const remap = v => v.replace(HEX, fixHex).replace(RGB, fixRgb);

function prefix(sel) {
  const out = [];
  for (const part of sel.split(',')) {
    let t = part.trim(); if (!t) continue;
    if (t.startsWith(':root')) t = 'html.cvd' + t.slice(5);
    else if (/^html\b/.test(t)) t = 'html.cvd' + t.slice(4);
    else t = 'html.cvd ' + t;
    out.push(t);
  }
  return out.join(',');
}
const noComment = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
/** 규칙을 훑어 초록 색이 든 선언만 모아 다시 적는다. @media 같은 묶음은 그대로 감싼다. */
function walk(css) {
  const out = []; let i = 0; const n = css.length;
  while (i < n) {
    const j = css.indexOf('{', i); if (j < 0) break;
    const head = noComment(css.slice(i, j).trim()).trim();
    let depth = 1, k = j + 1;
    while (k < n && depth) { const ch = css[k]; if (ch === '{') depth++; else if (ch === '}') depth--; k++; }
    const body = css.slice(j + 1, k - 1);
    if (head.startsWith('@')) {
      if (/^@(media|supports|container|layer)\b/.test(head)) { const inner = walk(body); if (inner) out.push(`${head}{${inner}}`); }
    } else if (!body.includes('{')) {
      const decls = [];
      for (const d of noComment(body).split(';')) {
        if (!d.includes(':')) continue;
        const p = d.indexOf(':'), name = d.slice(0, p), val = d.slice(p + 1), nv = remap(val);
        if (nv !== val) decls.push(`${name.trim()}:${nv.trim()}`);
      }
      if (decls.length && head) out.push(`${prefix(head)}{${decls.join(';')}}`);
    }
    i = k;
  }
  return out.join('');
}

// 앱 전체(나눠 둔 파일을 제자리에 풀어 넣은 글)에서 색약용 블록을 뺀 모든 <style>
const app = readApp(INDEX).replace(/\r\n/g, '\n');
const blocks = [...app.matchAll(/<style(?![^>]*id="cvd-css")[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]);
const gen = blocks.map(walk).filter(Boolean).join('\n');

// 쓸 곳: <link id="cvd-css" href="css/…"> 파일, 없으면 index.html 안
const html = fs.readFileSync(INDEX, 'utf8');
const href = ((html.match(/<link\b[^>]*\bid="cvd-css"[^>]*>/) || [''])[0].match(/href="([^"?]+)/) || [])[1];
const target = href ? path.join(ROOT, href) : INDEX;
const s = fs.readFileSync(target, 'utf8');
const a = s.indexOf(START), b = s.indexOf(END);
if (a < 0 || b < 0) { console.error(`${path.relative(ROOT, target)}에 cvd 자리 표시가 없어요`); process.exit(1); }
const s2 = s.slice(0, a + START.length) + '\n' + gen + '\n' + s.slice(b);
if (process.argv.includes('--check')) {
  const same = s2 === s;
  console.log(same ? `같음 · 규칙 ${(gen.match(/\{/g) || []).length}개 (${path.relative(ROOT, target)})` : `다름 → node scripts/gen_cvd.js 로 다시 만드세요 (${path.relative(ROOT, target)})`);
  process.exitCode = same ? 0 : 1;
} else {
  fs.writeFileSync(target, s2);
  console.log('규칙', (gen.match(/\{/g) || []).length, '개 ·', Buffer.byteLength(gen), '바이트 →', path.relative(ROOT, target));
}
