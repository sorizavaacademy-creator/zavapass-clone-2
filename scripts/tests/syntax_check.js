// 실행: node scripts/tests/syntax_check.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// index.html 안의 인라인 <script>와, index.html이 부르는 레포 안 js/ 파일을 실행하지 않고 문법만 검사 (vm.Script로 컴파일만)
// 2026-12-02 파일 나누기 뒤: 나눈 파일도 같은 전역에서 차례로 읽히므로, 최상위 const·let·class 이름이 파일끼리 겹치는지도 봄
const fs = require('fs'), vm = require('vm'), path = require('path');
const file = process.argv[2];
const dir = path.dirname(path.resolve(file));
const html = fs.readFileSync(file, 'utf8');
const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
let m, n = 0, bad = 0;
const units = [];   // [이름, 코드]
while ((m = re.exec(html))) {
  const attrs = m[1] || '';
  if (/type=["'](application\/json|text\/template|importmap)/i.test(attrs)) continue;
  const src = (attrs.match(/\bsrc="([^"]+)"/) || [])[1];
  if (src) {
    const rel = src.split('?')[0];
    if (!/^js\//.test(rel)) continue;   // 외부·라이브러리 파일은 검사하지 않음
    const p = path.join(dir, rel);
    if (!fs.existsSync(p)) { bad++; console.log(`MISSING FILE: ${rel} (index.html이 부르는데 없음)`); continue; }
    units.push([rel, fs.readFileSync(p, 'utf8')]);
  } else {
    units.push([`index.html script@line${html.slice(0, m.index).split('\n').length}`, m[2]]);
  }
}
const seen = new Map();   // 최상위 lexical 이름 → 처음 나온 곳
for (const [name, code] of units) {
  n++;
  try { new vm.Script(code, { filename: name }); }
  catch (e) { bad++; console.log(`SYNTAX ERROR in ${name}: ${e.message}`); console.log(String(e.stack).split('\n').slice(0, 3).join('\n')); continue; }
  // 줄 맨 앞(들여쓰기 없음)의 const·let·class만 최상위로 봄 — 앱 코드는 최상위를 들여쓰지 않음
  for (const d of code.matchAll(/^(?:const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    const k = d[1];
    if (seen.has(k) && seen.get(k) !== name) { bad++; console.log(`DUPLICATE TOP-LEVEL NAME '${k}' in ${name} (먼저 ${seen.get(k)}) → 화면에서 SyntaxError`); }
    else seen.set(k, name);
  }
}
console.log(`checked ${n} scripts, ${bad} with syntax errors`);
process.exitCode = bad ? 1 : 0;
