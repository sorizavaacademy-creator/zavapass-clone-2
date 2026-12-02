// 실행: node scripts/tests/syntax_check.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// index.html 안의 인라인 <script>를 실행하지 않고 문법만 검사 (vm.Script로 컴파일만)
const fs = require('fs'), vm = require('vm');
const file = process.argv[2];
const html = fs.readFileSync(file, 'utf8');
const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
let m, n = 0, bad = 0;
while ((m = re.exec(html))) {
  const attrs = m[1] || '';
  if (/\bsrc=/.test(attrs) || /type=["'](application\/json|text\/template|importmap)/i.test(attrs)) continue;
  n++;
  const line = html.slice(0, m.index).split('\n').length;
  try { new vm.Script(m[2], { filename: `script@line${line}` }); }
  catch (e) { bad++; console.log(`SYNTAX ERROR in script starting at line ${line}: ${e.message}`); console.log(String(e.stack).split('\n').slice(0, 3).join('\n')); }
}
console.log(`checked ${n} inline scripts, ${bad} with syntax errors`);
