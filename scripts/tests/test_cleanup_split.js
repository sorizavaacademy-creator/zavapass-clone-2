// 실행: node scripts/tests/test_cleanup_split.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-03 정리 (docs/cleanup-2026-12-03.md)
//   ① 00-core.js의 예시 답변 데이터(UNIV_EX)를 js/00b-univ-examples.js로 옮김
//   ② js 안의 꾸밈 글(PageInfo.CSS · HomeSimple.CSS · IMV_CSS)을 css/09-home-imv.css로 옮김
// 옮긴 뒤에도 읽는 차례·연결 검사(__ZV_HALT)·꾸밈 차례가 예전과 같은지, 다시 js 안에 넣거나 앞 파일이 읽히는 즉시 쓰지 않는지 봄
const fs = require('fs'), path = require('path'), vm = require('vm');
const acorn = require('./lib/vendor/acorn.js');
const { readApp, checker } = require('./lib/app');
const { ok, done } = checker();
const IDX = path.resolve(process.argv[2]), DIR = path.dirname(IDX);
const html = fs.readFileSync(IDX, 'utf8');   // 차례(어느 줄에 무엇을 부르는지)를 보려고 index.html 원문을 읽음
const APP = readApp(process.argv[2]);
const rd = f => fs.readFileSync(path.join(DIR, f), 'utf8');

console.log('[1] 예시 답변 데이터 (js/00b-univ-examples.js)');
{ const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="(js\/[^"?]+)/g)].map(m => m[1]);
  ok(srcs[0] === 'js/00-core.js' && srcs[1] === 'js/00b-univ-examples.js' && srcs[2] === 'js/01-utils-auth.js', '00-core 바로 뒤, 01 앞에서 읽음');
  const B = rd('js/00b-univ-examples.js'), BL = B.split('\n');
  ok(BL[2] === rd('js/01-utils-auth.js').split('\n')[2], '셋째 줄이 다른 파일과 같은 연결 검사 멈춤 줄 (__ZV_HALT)');
  ok(B.split('\n').filter(l => /^(const|let|var|function|class)\s/.test(l)).length === 1 && /^const UNIV_EX = \{/m.test(B), '데이터 하나(UNIV_EX)만 만듦 — 다른 전역 이름 없음');
  // 연결 검사가 막았을 때: 이 파일도 멈추고 데이터를 만들지 않음
  { const ctx = vm.createContext({ window: { __ZV_HALT: '운영 DB' } }); let threw = false;
    try{ vm.runInContext(B + '\nthis.X = typeof UNIV_EX;', ctx); }catch(e){ threw = /시작 멈춤/.test(e.message); }
    ok(threw && ctx.X === undefined, '연결 검사가 막으면 이 파일도 첫 줄에서 멈춤'); }
  { const ctx = vm.createContext({ window: {} }); vm.runInContext(B + '\nthis.X = UNIV_EX;', ctx);
    const n = Object.keys(ctx.X).length, bad = Object.entries(ctx.X).filter(([, e]) => !e || !Array.isArray(e.a) || !e.a.length).length;
    ok(n >= 280 && bad === 0, `막지 않으면 예시 답변 ${n}개를 만들고 모두 단락(a)이 있음`); }
  // 00-core가 읽히는 즉시 UNIV_EX를 쓰면 (00b가 아직 안 읽혀) 오류 → 함수 안에서만 써야 함
  const core = acorn.parse(rd('js/00-core.js'), { ecmaVersion: 'latest' });
  const uses = []; const walk = (n, inFn) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => walk(x, inFn));
    if (/Function/.test(n.type)) inFn = true; if (n.type === 'Identifier' && n.name === 'UNIV_EX' && !inFn) uses.push(n.start);
    for (const k in n) if (k !== 'type' && n[k] && typeof n[k] === 'object') walk(n[k], inFn); };
  walk(core.body, false);
  ok(uses.length === 0, `00-core.js가 읽히는 즉시 UNIV_EX를 쓰지 않음 (${uses.length}곳)`);
  ok(!/^const UNIV_EX = \{|^Object\.assign\(UNIV_EX, \{/m.test(rd('js/00-core.js')), '00-core.js에 예시 답변 데이터가 다시 들어가지 않음'); }

console.log('[2] 꾸밈 (css/09-home-imv.css)');
{ const head = html.slice(0, html.indexOf('</head>'));
  const links = [...head.matchAll(/<link rel="stylesheet"[^>]*href="(css\/[^"?]+)"/g)].map(m => m[1]);
  ok(links[links.length - 1] === 'css/09-home-imv.css' && links[links.length - 2] === 'css/05-26c.css', '<head> 끝, css/05 바로 뒤에서 읽음 (예전 js가 <style>을 넣던 자리)');
  const C = rd('css/09-home-imv.css');
  const a = C.indexOf('/* ① 페이지 안내'), b = C.indexOf('/* ② 홈 화면'), c = C.indexOf('/* ③ 몰입형 면접 화면(Imv)');
  ok(a > 0 && a < b && b < c, '예전과 같은 차례: ① 페이지 안내 → ② 홈 → ③ 몰입형 면접');
  ok(!C.includes('`') && !C.includes('${'), 'js 글 흔적(` · ${)이 없음');
  ok(C.split('{').length === C.split('}').length, `중괄호 짝이 맞음 ({ ${C.split('{').length - 1}개)`);
  ok(C.includes('@property --sx{') && C.includes('#imv .imv-lv video.base{') && C.includes('#d3-home .hz-hero{') && C.includes('.pg-i{display:inline-grid'), '세 꾸밈의 대표 규칙이 다 있음');
  const js = [...html.matchAll(/<script\b[^>]*\bsrc="(js\/[^"?]+)/g)].map(m => rd(m[1])).join('\n');
  const code = js.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');   // 주석은 빼고 봄 (옮겼다는 주석에 예전 이름이 적혀 있음)
  ok(!/<style id="(pg|hz|imv)-css">|st\.id = 'hz-css'/.test(code), 'js가 같은 꾸밈을 <style>로 다시 넣지 않음 (두 번 들어가면 차례가 바뀜)');
  ok(!/\bIMV_CSS\b/.test(code) &&!/\bthis\.CSS\b/.test(rd('js/16-home-v3.js')), '옮긴 글(IMV_CSS · HomeSimple.CSS · PageInfo.CSS)을 부르는 코드가 없음 (없는 이름을 부르면 화면이 멈춤)');
  // 인쇄 창에 같은 글을 넣는 두 꾸밈은 js에 남아 있어야 함
  ok(/const RP_CSS = `/.test(APP) && /\$\{RP_CSS\}/.test(APP) && /OrgSheet\.CSS/.test(APP), '보고서(RP_CSS)·기관 요약(OrgSheet.CSS)은 인쇄 창에서도 쓰므로 js에 그대로');
  // readApp이 이 파일을 다른 꾸밈처럼 풀어 넣는지 (시험들이 꾸밈을 찾을 수 있게)
  ok(APP.includes('<style id="css-09">') && APP.includes('/* ③ 몰입형 면접 화면(Imv)'), '시험용 readApp에서도 꾸밈이 보임');
  // 색약용 CSS가 새 파일까지 보고 만들어졌는지 (예전엔 js 안 글이라 빠졌던 몰입형 면접의 초록색)
  ok(/html\.cvd #imv\s*\{\s*--ok:/.test(rd('css/07-cvd.css')), '색약용 CSS에 몰입형 면접의 초록색(--ok)도 파랑으로 들어감'); }

done();
