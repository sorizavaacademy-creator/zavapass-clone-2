// 실행: node scripts/tests/check_load_order.js index.html
// 2026-12-02 앱 코드를 js/00~17로 나눈 뒤 생기는 함정 점검:
//   한 파일일 때는 function 선언(과 var)이 파일 전체로 끌어올려져서, 파일 앞쪽에서 뒤쪽 함수를 '읽히는 즉시' 불러도 됐음.
//   나눈 뒤에는 앞 파일이 실행되는 순간 뒤 파일은 아직 읽히지 않았으므로 그 함수가 없음 → ReferenceError (try로 감싸 있으면 조용히 안 됨)
//   그래서 각 파일에서 '읽히는 즉시 실행되는 코드'를 따라가며(부르는 함수·객체 메서드 안까지) 뒤 파일의 function·var를 쓰는지 찾음.
//   (화면 클릭·DOMContentLoaded·load 같은 나중 일은 모든 파일이 읽힌 뒤라 괜찮음 → 보지 않음)
// 문제가 나오면: 그 함수를 앞 파일(예: js/01-utils-auth.js 공용 도구)로 옮기거나, 부르는 줄을 그 함수가 있는 파일 뒤쪽으로 옮김
const fs = require('fs'), path = require('path');
const acorn = require('./lib/vendor/acorn.js');
const file = process.argv[2];
const dir = path.dirname(path.resolve(file));
const html = fs.readFileSync(file, 'utf8');
const files = [...html.matchAll(/<script\b[^>]*\bsrc="(js\/[^"?]+)[^"]*"[^>]*><\/script>/g)].map(m => m[1]);
if (!files.length) { console.log('나눈 js 파일이 없어요 (index.html 한 파일) → 볼 것 없음\n모두 통과'); process.exit(0); }

const units = files.map((f, k) => {
  const code = fs.readFileSync(path.join(dir, f), 'utf8');
  return { f, k, ast: acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true }) };
});
const decl = new Map();   // 이름 → { kind, k(파일 번호), node }
for (const u of units) for (const n of u.ast.body) {
  if (n.type === 'FunctionDeclaration') decl.set(n.id.name, { kind: 'function', k: u.k, node: n });
  else if (n.type === 'ClassDeclaration') decl.set(n.id.name, { kind: 'class', k: u.k, node: n });
  else if (n.type === 'VariableDeclaration') for (const d of n.declarations) if (d.id.type === 'Identifier') decl.set(d.id.name, { kind: n.kind, k: u.k, node: d });
}
const isFn = n => n && (n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression' || n.type === 'FunctionDeclaration');
const LATER = /^(addEventListener|onAuthStateChange|subscribe)$/;   // 콜백이 나중에 불림
const problems = new Map();

for (const u of units) for (const top of u.ast.body) {
  if (top.type === 'FunctionDeclaration' || top.type === 'EmptyStatement') continue;
  const execK = u.k, line = top.loc.start.line;
  const seenFn = new Set(), seenM = new Set();
  const flag = (name, chain) => {
    const d = decl.get(name); if (!d || d.k <= execK) return;
    if (d.kind !== 'function' && d.kind !== 'var') return;   // const·let·class는 한 파일일 때도 먼저 쓰면 오류였음 → 나눠도 같음
    const key = `${u.f}:${line}:${name}`;
    if (!problems.has(key)) problems.set(key, `${u.f} ${line}줄이 읽히는 즉시 ${files[d.k]}의 ${d.kind} ${name}을(를) 씀: ${chain.concat(name).join(' → ')}`);
  };
  const walk = (node, chain, thisObj) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const x of node) walk(x, chain, thisObj); return; }
    switch (node.type) {
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': return;   // 만들기만 함
      case 'ClassDeclaration': case 'ClassExpression': walk(node.superClass, chain, thisObj); return;
      case 'Identifier': ref(node.name, chain); return;
      case 'MemberExpression':
        walk(node.object, chain, thisObj);
        if (node.computed) walk(node.property, chain, thisObj);
        else if (node.object.type === 'Identifier') member(node.object.name, node.property.name, chain);
        else if (node.object.type === 'ThisExpression' && thisObj) member(thisObj, node.property.name, chain);
        return;
      case 'Property': if (node.computed) walk(node.key, chain, thisObj); if (!isFn(node.value)) walk(node.value, chain, thisObj); return;
      case 'MethodDefinition': case 'PropertyDefinition': return;
      case 'CallExpression': case 'NewExpression': {
        const c = node.callee;
        if (isFn(c)) body(c, chain.concat('(즉시 실행)'), thisObj); else walk(c, chain, thisObj);
        const later = c.type === 'MemberExpression' && !c.computed && LATER.test(c.property.name);
        for (const a of node.arguments) { if (isFn(a)) { if (!later) body(a, chain.concat('(콜백)'), thisObj); } else walk(a, chain, thisObj); }
        return;
      }
      case 'AssignmentExpression':   // X.p = … 는 X.p를 부르는 것이 아님
        if (node.left.type === 'MemberExpression') { walk(node.left.object, chain, thisObj); if (node.left.computed) walk(node.left.property, chain, thisObj); }
        else walk(node.left, chain, thisObj);
        if (!isFn(node.right)) walk(node.right, chain, thisObj);
        return;
      case 'VariableDeclarator': if (!isFn(node.init)) walk(node.init, chain, thisObj); return;
      case 'BreakStatement': case 'ContinueStatement': return;
    }
    for (const k in node) { if (k === 'loc' || k === 'type' || k === 'start' || k === 'end') continue; const v = node[k]; if (v && typeof v === 'object') walk(v, chain, thisObj); }
  };
  const body = (fn, chain, thisObj) => { walk(fn.params, chain, thisObj); walk(fn.body, chain, thisObj); };
  const ref = (name, chain) => {
    const d = decl.get(name); if (!d) return;
    flag(name, chain);
    if (seenFn.has(name)) return; seenFn.add(name);
    if (d.kind === 'function') body(d.node, chain.concat(name), null);   // 쓰면 불린다고 보고 몸통까지 따라감
    else if (d.node.init && isFn(d.node.init)) body(d.node.init, chain.concat(name), null);
  };
  const member = (obj, prop, chain) => {
    const d = decl.get(obj); if (!d || !d.node.init || d.node.init.type !== 'ObjectExpression') return;
    const key = obj + '.' + prop; if (seenM.has(key)) return; seenM.add(key);
    const p = d.node.init.properties.find(p => p.type === 'Property' && !p.computed && (p.key.name || p.key.value) === prop);
    if (p && isFn(p.value)) body(p.value, chain.concat(key), obj);
  };
  walk(top, [], null);
}

console.log(`js 파일 ${files.length}개 · 최상위 이름 ${decl.size}개`);
for (const p of problems.values()) console.log('  FAIL', p);
console.log(problems.size ? `\n실패 ${problems.size}건` : '\n모두 통과 (읽히는 즉시 뒤 파일의 함수를 쓰는 곳 없음)');
process.exitCode = problems.size ? 1 : 0;
