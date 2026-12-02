// 실행: node scripts/tests/test_voice_retry.js index.html
// 면접관 목소리(speak-text)를 받지 못할 때 얼마나 기다리는지 (StenoVoice._fetchRaw · prefetch)
// 2026-12-02 클론2에는 목소리 함수가 없어(404 → 브라우저에는 'Failed to fetch') 첫 질문 전에 1.5·3.5·7초 = 12초 동안
//   아무 소리 없이 다시 시도한 뒤에야 브라우저 목소리로 읽었음 → 면접이 부드럽게 넘어가지 않고 멈춘 것처럼 보였음
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { fnSrc } = finders(L);
const { ok, done } = checker();

const noReply = () => Object.assign(new TypeError('Failed to fetch'));                 // 함수 없음·CORS·인터넷 끊김: HTTP 상태 없음
const http = (status, msg) => Object.assign(new Error(msg || 'HTTP ' + status), { status });

/** fails: 차례로 던질 오류 목록 (다 쓰면 성공) · netFailAgo: 미리 만들기가 몇 ms 전에 같은 이유로 실패했는지 */
async function run(fails, netFailAgo) {
  let now = 1000000, calls = 0, waited = 0;
  const ctx = vm.createContext({
    Date: { now: () => now }, console: { warn() {} }, Promise,
    setTimeout: (f, ms) => { waited += ms; now += ms; f(); },   // 기다린 시간만 더하고 바로 진행
    IvVoice: { fatal: e => !!e && e.code === 'no_key' },
    fetchSpeechBlob: async () => { calls++; const e = fails[calls - 1]; if (e) throw e; return { size: 5000 }; },
  });
  vm.runInContext(fnSrc('function ttsNoReply(e){') + '\nthis.V = { _seq: 1, openaiVoice: "", speed: 1, ttsModel: "", instructions: "", engine: null,\n' + fnSrc('  async _fetchRaw(text, my){').trim().replace(/,\s*$/, '') + '\n};', ctx);
  if (netFailAgo != null) ctx.V._netFailAt = now - netFailAgo;
  let blob = null, err = null; try { blob = await ctx.V._fetchRaw('질문', 1); } catch (e) { err = e; }
  return { calls, waited, blob, err };
}

(async () => {
  console.log('[1] 서버에 닿지 못함 (함수 없음·인터넷 끊김)');
  { const r = await run([noReply(), noReply(), noReply(), noReply()]);
    ok(r.err && r.calls === 2 && r.waited === 1500, `1.5초 뒤 한 번만 더 해 보고 포기 → 브라우저 목소리로 (시도 ${r.calls}번 · ${r.waited}ms, 예전 4번 · 12초)`); }
  { const r = await run([noReply(), noReply()], 10000);
    ok(r.err && r.calls === 1 && r.waited === 0, `10초 전 미리 만들기도 같은 이유로 실패 → 기다리지 않고 바로 포기 (시도 ${r.calls}번)`); }
  { const r = await run([noReply(), noReply(), noReply()], 120000);
    ok(r.err && r.calls === 2, '2분 전 실패는 지난 일로 봄 → 한 번 더 해 봄'); }
  { const r = await run([noReply()]);
    ok(r.blob && r.calls === 2, '잠깐 끊겼다가 두 번째에 되면 서버 목소리 그대로'); }

  console.log('[2] 서버는 답하는데 실패 (예전 규칙 그대로)');
  { const r = await run([http(503), http(503), http(503), http(503)]);
    ok(r.err && r.calls === 4 && r.waited === 12000, '503(잠깐 바쁨)은 예전처럼 4번까지 (1.5·3.5·7초)'); }
  { const r = await run([http(429, '한도'), http(429)]);
    ok(r.err && r.calls === 1, '한도 초과는 바로 포기'); }
  { const r = await run([http(401, 'HTTP 401')]);
    ok(r.err && r.calls === 1, '권한 없음(401)은 바로 포기'); }
  { const r = await run([http(500), http(500)], 5000);
    ok(r.blob && r.calls === 3, '서버 오류(500)는 최근 네트워크 실패가 있어도 다시 시도 (닿지 못한 것과 구분)'); }
  { const r = await run([]);
    ok(r.blob && r.calls === 1 && r.waited === 0, '정상이면 한 번에'); }

  console.log('[3] 미리 만들기가 실패를 기록함');
  { const pre = fnSrc('  prefetch(text, pid, kind, quick){');
    ok(/pr\.catch\(e=>\{[^}]*ttsNoReply\(e\)\) this\._netFailAt = Date\.now\(\)/.test(pre), '미리 만들기가 서버에 닿지 못하면 시각을 남겨 실제로 말할 때 오래 기다리지 않음');
    const ctx = vm.createContext({}); vm.runInContext(fnSrc('function ttsNoReply(e){') + '\nthis.f = ttsNoReply;', ctx);
    ok(ctx.f(new TypeError('Failed to fetch')) && ctx.f(new TypeError('NetworkError when attempting to fetch resource.')) && ctx.f(new TypeError('Load failed')), '크롬·파이어폭스·사파리의 연결 실패 문구를 모두 알아봄');
    ok(!ctx.f(http(503)) && !ctx.f(null) && !ctx.f(new Error('음성 데이터가 비어 있어요')), 'HTTP 답이 있거나 다른 오류는 아님'); }

  done();
})();
