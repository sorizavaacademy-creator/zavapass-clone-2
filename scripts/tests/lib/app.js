// 시험 공용 도구 (2026-12-02)
// - readApp: index.html과 나눠 둔 js/·css/ 파일을 화면이 읽는 순서대로 한 글로 합쳐 줌
//   → 시험은 파일이 하나든 여러 개든 똑같이 '앱 전체 코드'를 줄 단위로 찾아 씀
// - 줄 찾기(at·obj·fnSrc), 통과/실패 세기(checker), 가짜 시계(mkClock), 서버 실패 흉내(fail)
const fs = require('fs'), path = require('path');

/** index.html + <script src="js/…">, <link href="css/…"> 를 그 자리에 풀어 넣은 글 */
function readApp(file) {
  const dir = path.dirname(path.resolve(file));
  const local = src => { const p = path.join(dir, src.split('?')[0]); return /^(js|css)\//.test(src) && fs.existsSync(p) ? p : null; };
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/<script\b([^>]*?)\s+src="([^"]+)"([^>]*)><\/script>/g, (m, a, src, b) => {
    const p = local(src); if (!p) return m;
    const body = fs.readFileSync(p, 'utf8');
    return `<script${a}${b}>\n${body}${body.endsWith('\n') ? '' : '\n'}</script>`;
  });
  html = html.replace(/<link\b([^>]*?)\s+href="([^"]+)"([^>]*)>/g, (m, a, href, b) => {
    if (!/rel="stylesheet"/.test(a + b)) return m;
    const p = local(href); if (!p) return m;
    const id = ((a + b).match(/\bid="([^"]+)"/) || [])[1];
    const body = fs.readFileSync(p, 'utf8');
    return `<style${id ? ` id="${id}"` : ''}>\n${body}${body.endsWith('\n') ? '' : '\n'}</style>`;
  });
  return html;
}

/** 줄 배열에서 코드 조각 찾기 */
function finders(L) {
  const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
  /** `const Name = {` 로 시작해 `};` 로 끝나는 객체 하나 */
  const obj = name => { const s = at(l => l.startsWith(`const ${name} = {`)); return L.slice(s, at(l => l === '};', s) + 1).join('\n'); };
  /** head가 들어 있는 줄부터 중괄호가 닫힐 때까지 (함수·메서드 하나) */
  const fnSrc = head => { const s = at(l => l.includes(head)); let d = 0, e = s; for (; e < L.length; e++) { for (const ch of L[e]) { if (ch === '{') d++; else if (ch === '}') d--; } if (d <= 0 && e > s) break; if (d === 0 && /\}\s*,?\s*$/.test(L[e])) break; } return L.slice(s, e + 1).join('\n'); };
  return { at, obj, fnSrc };
}

/** 통과/실패 세기: ok(조건, 설명) … done() → '모두 통과' 또는 '실패 N건' + 종료 코드 */
function checker() {
  let fails = 0;
  const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
  const done = () => { console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과'); process.exitCode = fails ? 1 : 0; return fails; };
  return { ok, done, get fails() { return fails; } };
}

/** 가짜 시계: tick(ms)로 시간을 흘려 setInterval·setTimeout을 차례로 부름 (실제로 기다리지 않음) */
function mkClock(start = 0) {
  let now = start; const ts = [];
  const add = (f, ms, rep) => { ts.push({ f, ms, rep, next: now + (ms || 0) }); return ts.length; };
  const clear = id => { if (ts[id - 1]) ts[id - 1].dead = true; };
  return {
    Date: { now: () => now }, now: () => now,
    setInterval: (f, ms) => add(f, ms, true), clearInterval: clear,
    setTimeout: (f, ms) => add(f, ms, false), clearTimeout: clear,
    tick(ms, step = 100) { const end = now + ms; while (now < end) { now = Math.min(end, now + step); for (const t of ts) { if (!t.dead && now >= t.next) { if (t.rep) t.next += t.ms; else t.dead = true; t.f(); } } } },
  };
}

/** 서버 실패 흉내 — supabase-js가 실제로 돌려주는 모양 그대로
 *  예) sb.functions.invoke = fail.network;  sb.from('x').insert = fail.rls; */
const fail = {
  /** 함수가 배포되지 않음·인터넷 끊김 (fetch 자체가 실패) */
  network: () => Promise.resolve({ data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function', context: {} } }),
  /** 함수가 오류 코드로 답함 (예: 'no_key', 'limit', 'not_approved') */
  http: (code, status = 500) => () => Promise.resolve({ data: null, error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status, json: async () => ({ error: code, message: code }) } } }),
  /** 답이 오지 않음 (시간 초과를 시험할 때) */
  hang: () => new Promise(() => {}),
  /** DB 보안 정책에 막힘 */
  rls: () => Promise.resolve({ data: null, error: { code: '42501', message: 'new row violates row-level security policy' } }),
  /** 같은 것을 두 번 저장 (고유 키 겹침) */
  dup: () => Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }),
  /** 행이 없음 (.single()에서) */
  none: () => Promise.resolve({ data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } }),
  /** n개 행 — 1,000개에서 잘리는지 시험할 때 (range로 나눠 받으면 그 구간만 돌려줌) */
  rows: (n, mk = i => ({ id: i + 1 })) => { const all = Array.from({ length: n }, (_, i) => mk(i)); return (from = 0, to = 999) => Promise.resolve({ data: all.slice(from, Math.min(to, from + 999) + 1), error: null, count: n }); },
};

module.exports = { readApp, finders, checker, mkClock, fail };
