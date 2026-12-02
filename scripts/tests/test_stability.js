// 실행: node scripts/tests/test_stability.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로 써도 됨)
// DEV-02 서비스 안정화: 서버가 없거나(함수 미배포·키 없음) 실패할 때 화면 코드가 멈추거나 답을 버리지 않는지 실제 코드로 시험
const fs = require('fs'), vm = require('vm');
const L = fs.readFileSync(process.argv[2], 'utf8').split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
const obj = name => { const s = at(l => l.startsWith(`const ${name} = {`)); return L.slice(s, at(l => l === '};', s) + 1).join('\n'); };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };

(async () => {
  // ---- ① 서버 음성 인식(ServerStt): 실패하면 이 면접 동안 끄기 ----
  console.log('[1] 서버 음성 인식이 실패할 때');
  const mk = (invoke) => {
    const ctx = vm.createContext({ console, Promise, setTimeout, clearTimeout, Date, Error, String, Object, Array, JSON, FormData: class { append() {} },
      window: { MediaRecorder: function () {} }, navigator: { mediaDevices: { getUserMedia() {} } }, state: {}, sb: { functions: { invoke } } });
    vm.runInContext(obj('ServerStt') + '\nthis.S = ServerStt;', ctx); return ctx.S;
  };
  const fetchErr = () => Promise.resolve({ data: null, error: { message: 'Failed to send a request to the Edge Function', context: {} } });   // 함수 없음(404 사전 요청) → 네트워크 오류
  const httpErr = (code, status) => () => Promise.resolve({ data: null, error: { message: 'non-2xx', context: { json: async () => ({ error: code, message: code }) } } });
  const cases = [
    ['함수가 배포되지 않음 (네트워크 오류)', fetchErr, true, true],
    ['키 없음 (502 stt_failed)', httpErr('stt_failed'), true, true],
    ['엔진 없음 (501 engine_not_configured)', httpErr('engine_not_configured'), true, true],
    ['오늘 한도 초과 (429 limit)', httpErr('limit'), true, false],
    ['승인 전 (403 not_approved)', httpErr('not_approved'), true, false],
    ['말하는 도중 늦음 (timeout)', () => new Promise(() => {}), false, false],
    ['답변 끝 변환이 늦음 (timeout)', () => new Promise(() => {}), true, true],
  ];
  for (const [name, inv, final, wantOff] of cases) {
    const S = mk(inv); let threw = false;
    try { await S.transcribe({ size: 5000 }, { final, timeoutMs: 30 }); } catch (_) { threw = true; }
    ok(threw && S.off === wantOff && S.ok() === !wantOff, `${name} → ${wantOff ? '끔' : '그대로 둠'} (off=${S.off})`);
  }
  { let calls = 0; const S = mk(() => { calls++; return fetchErr(); }); try { await S.transcribe({ size: 5000 }, {}); } catch (_) {}
    let err = null; try { await S.transcribe({ size: 5000 }, {}); } catch (e) { err = e; }
    ok(err && err.code === 'off' && calls === 1, `꺼진 뒤에는 서버를 다시 부르지 않고 바로 실패 (code=off, 서버 부름 ${calls}번)`); }

  // ---- ② 답변 끝 변환 실패 → 건너뛰지 않고 받아 적은 글자와 함께 '오류'로 끝냄 ----
  console.log('[2] 답변 끝 변환이 실패할 때 (StenoListener.stop)');
  const run = async (invoke) => {
    const ctx = vm.createContext({ console, Promise, setTimeout, clearTimeout, Date, Error, String, Object, Array, JSON, Math, FormData: class { append() {} },
      window: { MediaRecorder: function () {}, SpeechRecognition: function () {} }, navigator: { mediaDevices: { getUserMedia() {} }, userAgent: 'SamsungBrowser/25' }, state: {},
      sb: { functions: { invoke } }, cancelAnimationFrame() {}, MicStream: { release() {} }, MobileAudio: { session() {}, isMobile: true }, Feedback: { auto() {} },
      joinSpeech: (a, b) => [a, b].filter(Boolean).join(' '), volSummary: () => null, fixSpeech: t => t });
    vm.runInContext(obj('ServerStt') + '\n' + obj('StenoListener') + '\nthis.S = ServerStt; this.L = StenoListener;', ctx);
    const { S, L: Ls } = ctx;
    ok(Ls.native() === false, '삼성 인터넷: 처음에는 서버 음성 인식으로 들음');
    const got = await new Promise(res => {
      Object.assign(Ls, { active: true, _srv: true, firstSpeechAt: Date.now() - 5000, transcript: '저는 학생회에서', interim: '예산을 맡았습니다', opt: { lang: 'ko-KR' },
        _mr: { state: 'inactive', stop() {} }, _recPromise: Promise.resolve({ blob: { size: 9000 }, ms: 5000 }),
        cb: { onError: m => { res.err = m; }, onEnd: r => res({ r, err: res.err, failKind: Ls.failKind }) } });
      Ls.stop('manual');
    });
    return { got, S, Ls };
  };
  { const { got, S, Ls } = await run(() => Promise.resolve({ data: null, error: { message: 'x', context: { json: async () => ({ error: 'stt_failed', message: 'OPENAI_API_KEY가 설정되지 않았어요' }) } } }));
    ok(got.r.reason === 'error', `이유가 '오류'(직접 입력으로) — 예전: 'manual'(건너뛰기) · 지금 '${got.r.reason}'`);
    ok(got.r.text === '저는 학생회에서 예산을 맡았습니다', `받아 적은 글자를 그대로 넘김: "${got.r.text}"`);
    ok(got.failKind === 'srv', "실패 종류 'srv' 표시 (다음 질문은 다시 말로)");
    ok(S.off === true && Ls.native() === true, '서버 음성 인식이 꺼져 다음 질문부터 삼성 인터넷 기본 음성 인식으로');
    ok(/직접 입력/.test(got.err || ''), '안내: ' + got.err); }
  { const { got } = await run(() => Promise.resolve({ data: { text: '저는 학생회에서 예산을 맡아 매주 정리했습니다' }, error: null }));
    ok(got.r.reason === 'manual' && /매주 정리/.test(got.r.text), '변환이 성공하면 예전처럼 서버가 받아 적은 글자로 끝남'); }

  // ---- ③ 면접 흐름(StenoLoop): 'srv' 실패는 이번 답변만 직접 입력 ----
  console.log('[3] 면접 흐름에서');
  const loopSrc = L.slice(at(l => l.startsWith('const StenoLoop = {'))).join('\n');
  ok(/srv \? !StenoListener\.supported\(\)/.test(loopSrc), "'srv' 실패는 기본 음성 인식이 있으면 직접 입력 모드로 고정하지 않음");
  const typedUI = L.slice(at(l => l.startsWith('function setDialogTypedUI'))).slice(0, 12).join('\n');
  ok(/why==='srv'/.test(typedUI), "직접 입력 창에 'srv' 안내 문구가 있음");

  const src = L.join('\n');
  const fnSrc = (head) => { const s = at(l => l.includes(head)); let d = 0, e = s; for (; e < L.length; e++) { for (const ch of L[e]) { if (ch === '{') d++; else if (ch === '}') d--; } if (d <= 0 && e > s) break; if (d === 0 && /\}\s*,?\s*$/.test(L[e])) break; } return L.slice(s, e + 1).join('\n'); };

  // ---- ④ 면접관 목소리: 서버에 키가 없으면 다시 시도하지 않고 바로 브라우저 음성으로 ----
  console.log('[4] 면접관 목소리 서버에 키가 없을 때');
  { const fatalSrc = fnSrc('  fatal(e){'); const ctx = vm.createContext({});
    vm.runInContext('this.F = {' + fatalSrc.trim().replace(/,\s*$/, '') + '}', ctx);
    ok(ctx.F.fatal({ code: 'no_key', message: 'x' }), "code 'no_key' → 다시 시도하지 않음");
    ok(ctx.F.fatal(new Error('TYPECAST_API_KEY Secret이 설정되어 있지 않습니다.')), '키 없음 문구 → 다시 시도하지 않음');
    ok(!ctx.F.fatal(new Error('타입캐스트 오류: 502')), '일시 오류(502)는 그대로 다시 시도');
    ok(/IvVoice\.fatal\(e\) \|\| \/HTTP 40\[0134\]/.test(src), '_fetchRaw가 fatal에서 멈춤');
    ok(/err\.code = code; throw err;/.test(src), '서버가 준 code를 오류에 남김'); }

  // ---- ⑤ 친구 피드백 점수: 1~5 정수만 화면에 ----
  console.log('[5] 친구 피드백 점수 칸');
  { const ctx = vm.createContext({}); vm.runInContext('this.S = {' + fnSrc('  sc(v){').trim().replace(/,\s*$/, '') + '}', ctx);
    ok(ctx.S.sc(4) === 4 && ctx.S.sc('5') === 5, '1~5 숫자는 그대로');
    ok(ctx.S.sc('<img src=x onerror=alert(1)>') === '–' && ctx.S.sc(9) === '–' && ctx.S.sc(2.5) === '–' && ctx.S.sc(null) === '–', '태그·범위 밖·소수·빈 값은 –');
    ok(!/\$\{r\.(content|delivery|attitude) \|\|/.test(src), '점수 칸을 날것 그대로 넣는 곳이 없음'); }

  // ---- ⑥ AI 꼬리질문 차단 장치 ----
  console.log('[6] AI 꼬리질문이 계속 실패할 때');
  { const ctx = vm.createContext({ state: { startTime: 1 }, console: { warn() {} }, String });
    const D = ['  _aiFail: null,', fnSrc('  _aiState(){'), fnSrc('  aiDown(){'), fnSrc('  _aiFailed(msg){')].map(x => x.trim().replace(/,\s*$/, '')).join(',\n');
    vm.runInContext('this.D = {' + D + '}', ctx); const d = ctx.D;
    d._aiFailed('OPENAI_API_KEY Secret이 설정되어 있지 않습니다.'); ok(d.aiDown(), '키 없음 한 번 → 이번 면접은 규칙 꼬리질문');
    ctx.state.startTime = 2; ok(!d.aiDown(), '다음 면접은 다시 AI로 시도');
    d._aiFailed('응답 시간 초과 (20초)'); ok(!d.aiDown(), '시간 초과 1번은 그대로');
    d._aiFailed('응답 시간 초과 (20초)'); ok(d.aiDown(), '시간 초과 2번 연속 → 끔');
    ctx.state.startTime = 3; d._aiFailed('AI 횟수 한도'); d._aiFailed('서류 확인에서 걸러짐: quote'); ok(!d.aiDown(), '한도·서류 걸러짐은 세지 않음'); }

  // ---- ⑦ 그 밖의 고침이 코드에 있는지 ----
  console.log('[7] 그 밖의 고침');
  ok(/if\(this\.rec !== rec\) return;/.test(src) && /setTimeout\(\(\)=>\{ if\(!this\.active \|\| this\.rec !== rec\) return;/.test(src), '멈춘 인식기의 늦은 결과·다시 시작을 막음');
  ok(/if\(typeof Imv !== 'undefined' && !Imv\.active\)\{ this\._closeMic\(\); return false; \}/.test(src), '면접이 끝났으면 녹화를 시작하지 않고 마이크를 닫음');
  ok(/URL\.revokeObjectURL\(this\.url\)/.test(fnSrc('  reset(){ try{ if(this.mr')), '지난 녹화 주소를 풂');
  ok(/SoundGate\.ask\(\(\)=>\{ if\(a\.src !== src\)/.test(src), '휴대폰 소리 버튼이 원래 소리를 다시 틂');
  ok(/'aborted','network'\]/.test(src), '점검 때 network 오류로 면접 내내 직접 입력이 되지 않음');
  ok(/aiGradingDown \|\| !AiQuota\.canUse\(\)\) return \[\];/.test(src), "채점이 다시 해도 안 될 때 '분석 다시 시도'를 띄우지 않음");
  ok(/user\.status === '이용 중지'\) kept\+\+/.test(src), '일괄 설정이 이용 중지를 풀지 않음');
  ok(!/from\('profiles'\)\.select\('\*'\)(\.order\('created_at', \{ascending:false\}\))?;/.test(src), '관리자 면접자 목록을 1,000명 넘게 받음');

  console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
  process.exit(fails ? 1 : 0);
})();
