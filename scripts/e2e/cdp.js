// 2026-12-08 크롬 확인 도구 (세션 임시 폴더에 있던 것을 레포로 옮김 — 시험 계정 없이 확인할 때 씀, 사용법은 scripts/e2e/README.md)
// 사용: cdp.js <port> <file.js|-e expr> [waitMs] [nav-url] [-- 인자...]
// 열린 크롬 탭에서 JS를 실행하고, 그동안 생긴 예외·console.error·실패 요청·경고를 함께 출력. '--' 뒤 인자는 스크립트 안에서 ARGS 배열로 씀
const fs = require('fs');
const all = process.argv.slice(2), dd = all.indexOf('--'), ARGS = dd >= 0 ? all.slice(dd + 1) : [], argv = dd >= 0 ? all.slice(0, dd) : all;
const [PORT, A, B, W, NAV] = argv;
const expr = A === '-e' ? B : fs.readFileSync(A, 'utf8');
const waitMs = +(A === '-e' ? W : B) || 1500, nav = A === '-e' ? NAV : W && isNaN(+W) ? W : NAV;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.some(t => t.type === 'page')) break; } catch (_) {} await sleep(500); }
  const pages = (targets || []).filter(t => t.type === 'page' && !/^devtools/.test(t.url)), page = pages.find(t => /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(t.url)) || pages[0];   // 앱 탭을 먼저
  if (!page) throw new Error('열린 탭이 없어요 (포트 ' + PORT + ')');
  const ws = new WebSocket(page.webSocketDebuggerUrl); let id = 0; const wait = new Map(); const out = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') out.push('[예외] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 4).join(' / '));
    if (m.method === 'Runtime.consoleAPICalled' && /error|warning/.test(m.params.type)) out.push('[' + m.params.type + '] ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 260));
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) out.push('[요청 ' + m.params.response.status + '] ' + m.params.response.url.replace(/apikey=[^&]+/, 'apikey=…').slice(0, 160));
    if (m.method === 'Network.loadingFailed' && !m.params.canceled) out.push('[요청 실패] ' + m.params.errorText);
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
  if (nav) { await send('Page.navigate', { url: nav }); await sleep(9000); }
  const r = await send('Runtime.evaluate', { expression: `(async()=>{ const ARGS = ${JSON.stringify(ARGS)}; ${expr} })()`, returnByValue: true, awaitPromise: true, userGesture: true });
  const res = r.result.exceptionDetails ? 'ERR ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text).split('\n').slice(0, 3).join(' / ') : r.result.result.value;
  await sleep(waitMs);
  console.log(typeof res === 'string' ? res : JSON.stringify(res, null, 1));
  if (out.length) { console.log('--- 그동안 생긴 일 ' + out.length + '건'); [...new Set(out)].forEach(x => console.log(x)); }
  ws.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
