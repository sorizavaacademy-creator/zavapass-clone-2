// 실행: node scripts/tests/test_sr_phrases.js index.html
// 2026-12-08 크롬이 통째로 꺼지던 것 (크롬 158 network_speech_recognition_engine_impl.cc:532 Check failed: upstream_loader_)
//   크롬 코드에서 확인: 듣는 도중 rec.phrases(용어 힌트)를 바꾸면 UpdateRecognitionContext → 서버로 듣는 엔진이 연결만 끊고 상태는 '연결됨'으로 남김
//   → 그 사이 들어온 소리 조각을 끊긴 연결로 보내다 브라우저 본체가 꺼짐 (화면이 바쁠 때 가끔). 서버로 듣는 인식은 힌트를 받지도 않음('phrases-not-supported')
//   앱은 ① 힌트를 넣고 시작 → 곧바로 phrases-not-supported → ② 듣는 도중 rec.phrases = [] 로 비웠음
//   고친 뒤: 기기 안에서 듣는 인식(processLocally)이 아니면 힌트를 넣지 않음, 오류가 나도 듣는 도중엔 건드리지 않고 끝난 뒤(onend) 비우고 0.3초 뒤 다시 시작
const vm = require('vm');
const { readApp, finders, checker, mkClock } = require('./lib/app');
const SRC = readApp(process.argv[2]);
const L = SRC.split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();

// ── 가짜 인식기: 듣는 중(live)인지와 phrases를 바꾼 때를 기록
function mkSR(log, opt = {}) {
  return class FakeSR {
    constructor() { this.live = false; this._ph = []; this.sets = []; this.started = 0; if (opt.local) this.processLocally = true; log.rec = this; }
    get phrases() { return this._ph; }
    set phrases(v) { this.sets.push({ live: this.live, n: v.length }); this._ph = v; }
    start() { if (this.live) { const e = new Error('already started'); e.name = 'InvalidStateError'; throw e; } this.live = true; this.started++; }
    stop() { this.live = false; }
    abort() { this.live = false; }
    end() { this.live = false; if (this.onend) this.onend(); }   // 시험이 부름: 브라우저가 듣기를 끝냄
  };
}
class Phrase { constructor(p, b) { this.phrase = p; this.boost = b; } }

const applyCtx = (extra = {}) => {
  const ctx = vm.createContext(Object.assign({ SpeechRecognitionPhrase: Phrase, STT_PHRASES: ['속기사', '국회'], STT_FIELD_PHRASES: { court: ['공판기일'] }, state: { selectedField: { id: 'court' } }, DocGuard: { sttTerms: () => ['한국전력공사'] } }, extra));
  vm.runInContext(fnSrc('function applySttPhrases(rec){') + '\nthis.apply = applySttPhrases;', ctx);
  return ctx;
};

(async () => {
  console.log('[1] applySttPhrases: 서버로 듣는 인식에는 힌트를 넣지 않음');
  { const ctx = applyCtx();
    const r1 = { phrases: [] }; ctx.apply(r1);
    ok(r1.phrases.length === 0, 'processLocally 칸이 없는 브라우저 → 넣지 않음');
    const r2 = { phrases: [], processLocally: false }; ctx.apply(r2);
    ok(r2.phrases.length === 0, 'processLocally=false(크롬·엣지 기본) → 넣지 않음 (예전: 넣고 곧바로 phrases-not-supported)');
    const r3 = { phrases: [], processLocally: true }; ctx.apply(r3);
    ok(r3.phrases.length === 4 && r3.phrases[0].phrase === '속기사', '기기 안에서 듣는 인식 → 예전처럼 공통·분야·서류 낱말 힌트 (' + r3.phrases.length + '개)');
    let threw = false; try { ctx.apply(null); ctx.apply(undefined); } catch (_) { threw = true; }
    ok(!threw, '인식기가 없어도 멈추지 않음');
    const ctx2 = applyCtx({ SpeechRecognitionPhrase: undefined }); const r4 = { phrases: [], processLocally: true };
    threw = false; try { ctx2.apply(r4); } catch (_) { threw = true; }
    ok(!threw && r4.phrases.length === 0, 'SpeechRecognitionPhrase가 없는 브라우저 → 그대로');
    const ctx3 = applyCtx({ DocGuard: { sttTerms() { throw new Error('x'); } } }); const r5 = { phrases: [], processLocally: true };
    threw = false; try { ctx3.apply(r5); } catch (_) { threw = true; }
    ok(!threw, '서류 낱말 읽기가 터져도 멈추지 않음'); }

  // ── 면접 듣기 (js/11 StenoListener)
  function mkListener(opt = {}) {
    const c = mkClock(100000); const log = {};
    const ctx = vm.createContext({
      Date: c.Date, setTimeout: c.setTimeout, clearTimeout: c.clearTimeout, setInterval: c.setInterval, clearInterval: c.clearInterval,
      console: { warn() {}, log() {} }, Promise, Blob: class {},
      window: { SpeechRecognition: mkSR(log, opt) }, navigator: { userAgent: 'Chrome' },
      ServerStt: { ok: () => false }, MobileAudio: { isMobile: false, session() {} }, SR_TRACK_OK: false,
      MicStream: { get: async () => { throw new Error('시험: 마이크 측정 없음'); }, release() {} },
      Feedback: { auto() {} }, fixSpeech: t => t, sttBestAlt: r => r[0].transcript,
      joinSpeech: (a, b) => [a, b].filter(x => x && String(x).trim()).join(' ').trim(),
      micErrorMessage: e => ({ text: '마이크 오류: ' + e.error }), volSummary: () => null,
      requestAnimationFrame() {}, cancelAnimationFrame() {},
      SpeechRecognitionPhrase: Phrase, STT_PHRASES: ['속기사'], STT_FIELD_PHRASES: {}, state: {}, DocGuard: { sttTerms: () => [] },
    });
    vm.runInContext(fnSrc('function applySttPhrases(rec){') + '\n' + obj('StenoListener') + '\nthis.L = StenoListener;', ctx);
    const errors = [], ends = [];
    return { c, L: ctx.L, log, errors, ends,
      start: () => ctx.L.start({ onEnd: r => ends.push(r), onError: m => errors.push(m) }, { manualEnd: true, maxMs: 300000, lang: 'ko-KR' }) };
  }

  console.log('[2] 면접 듣기: 시작할 때 힌트를 넣지 않음 (크롬·엣지 기본)');
  { const t = mkListener(); await t.start(); const rec = t.log.rec;
    ok(rec.started === 1 && rec.live, '듣기 시작함');
    ok(rec.sets.length === 0, '힌트를 넣지 않음 → phrases-not-supported도, 듣는 도중 바꾸기도 생기지 않음'); }

  console.log('[3] 면접 듣기: 그래도 phrases-not-supported가 오면 듣는 도중엔 건드리지 않고 끝난 뒤 비움');
  { const t = mkListener({ local: true }); await t.start(); const rec = t.log.rec;
    ok(rec.sets.length === 1 && rec.sets[0].live === false && rec.sets[0].n > 0, '기기 안 인식은 시작 전에 힌트를 넣음 (듣기 전)');
    rec.onerror({ error: 'phrases-not-supported' });
    ok(rec.sets.length === 1, '오류를 받은 순간(듣는 중)에는 phrases를 바꾸지 않음 (예전: 바로 [] → 크롬 꺼짐 가능)');
    ok(t.errors.length === 0 && t.L.active, '오류 창 없이 계속 들음');
    rec.end();
    ok(rec.sets.length === 2 && rec.sets[1].live === false && rec.sets[1].n === 0, '듣기가 끝난 뒤(onend)에 비움');
    t.c.tick(299); ok(rec.started === 1, '0.3초 전에는 다시 시작하지 않음 (비운 것이 크롬에 먼저 닿게)');
    t.c.tick(1); ok(rec.started === 2 && rec.live, '0.3초 뒤 힌트 없이 다시 시작');
    rec.end(); t.c.tick(400);
    ok(rec.sets.length === 2 && rec.started === 3, '다음 끊김 때는 다시 비우지 않음 (한 번만)');
    ok(rec.sets.every(s => !s.live), '듣는 도중 phrases를 바꾼 적 없음'); }

  console.log('[4] 면접 듣기: 오류 뒤 "답변 완료"로 끝내면 비우거나 다시 시작하지 않음');
  { const t = mkListener({ local: true }); await t.start(); const rec = t.log.rec;
    rec.onerror({ error: 'phrases-not-supported' });
    t.L.stop('manual'); t.c.tick(1000);
    ok(rec.sets.every(s => !s.live), '듣는 도중 바꾸지 않음');
    ok(rec.started === 1 && !t.L.active, '끝낸 뒤 다시 시작하지 않음'); }

  console.log('[5] 면접 듣기: 다른 인식기(앞 답변)의 오류는 무시');
  { const t = mkListener({ local: true }); await t.start(); const old = t.log.rec;
    t.L.stop('manual'); await t.start(); const now = t.log.rec;
    old.onerror({ error: 'phrases-not-supported' });
    ok(old._phrOff !== true, '앞 인식기에는 표시도 하지 않음');
    ok(now.sets.every(s => !s.live), '지금 인식기 phrases도 그대로'); }

  // ── 연습 화면 받아쓰기 (js/08 initSpeechRecognition)
  function mkInit(opt = {}) {
    const c = mkClock(200000); const log = {}; const alerts = [];
    const state = { recognitionShouldRun: true, selectedField: { id: '' } };
    const ctx = vm.createContext({
      Date: c.Date, setTimeout: c.setTimeout, clearTimeout: c.clearTimeout, console: { warn() {}, log() {} },
      window: { SpeechRecognition: mkSR(log, opt) }, navigator: { onLine: true }, state,
      document: { getElementById: () => null }, showSttAlert: m => alerts.push(m), hideSttAlert() {}, updateListeningUI() {}, markSpeech() {}, updateCharCount() {},
      Feedback: { auto() {} }, micErrorMessage: e => ({ text: '오류 ' + e.error }), fixSpeech: t => t, sttBestAlt: r => r[0].transcript, joinSpeech: (a, b) => [a, b].filter(Boolean).join(' '),
      SR_TRACK_OK: false, MicStream: { track: () => null },
      SpeechRecognitionPhrase: Phrase, STT_PHRASES: ['속기사'], STT_FIELD_PHRASES: {}, DocGuard: { sttTerms: () => [] },
    });
    vm.runInContext(fnSrc('function applySttPhrases(rec){') + '\n' + fnSrc('function srStart(rec){') + '\n' + fnSrc('function initSpeechRecognition(){') + '\ninitSpeechRecognition();', ctx);
    return { c, log, state, alerts };
  }

  console.log('[6] 연습 화면 받아쓰기: 힌트를 넣지 않음 · 오류가 와도 듣는 도중엔 건드리지 않음');
  { const t = mkInit(); const rec = t.log.rec;
    ok(rec && rec.sets.length === 0, '크롬·엣지 기본 → 힌트를 넣지 않음');
    const u = mkInit({ local: true }); const r = u.log.rec;
    ok(r.sets.length === 1 && r.sets[0].n > 0, '기기 안 인식 → 예전처럼 힌트');
    r.start(); u.state.sttLastStart = u.c.now(); u.c.tick(5000);
    r.onerror({ error: 'phrases-not-supported' });
    ok(r.sets.length === 1, '오류를 받은 순간(듣는 중)에는 바꾸지 않음');
    ok(u.alerts.length === 0, '안내 띠를 띄우지 않음');
    r.end();
    ok(r.sets.length === 2 && !r.sets[1].live && r.sets[1].n === 0, '끝난 뒤에 비움');
    u.c.tick(299); ok(r.started === 1, '0.3초 전에는 다시 시작하지 않음 (예전 기본은 바로)');
    u.c.tick(1); ok(r.started === 2, '0.3초 뒤 다시 시작');
    r.end(); u.c.tick(1);
    ok(r.started === 3 && r.sets.length === 2, '보통 끊김은 예전처럼 바로 다시 시작');
    u.state.recognitionShouldRun = false; r.onerror({ error: 'phrases-not-supported' }); r.end(); u.c.tick(1000);
    ok(r.started === 3, '멈춘 뒤에는 다시 시작하지 않음'); }

  console.log('[7] 앱 전체: 오류 처리 안에서 phrases를 바꾸는 줄이 다시 생기지 않게');
  { const bad = L.filter(l => /phrases-not-supported/.test(l) && /\.phrases\s*=/.test(l));
    ok(bad.length === 0, "'phrases-not-supported'를 받는 줄에서 phrases를 바꾸지 않음" + (bad.length ? ' — ' + bad.map(s => s.trim().slice(0, 80)).join(' / ') : ''));
    const sets = L.filter(l => /\.phrases\s*=/.test(l) && !/^\s*\/\//.test(l));
    ok(sets.length === 3, 'phrases를 바꾸는 곳은 3곳뿐 (힌트 넣기 1 + 끝난 뒤 비우기 2) — ' + sets.length + '곳');
    ok(sets.filter(l => /_phrOff/.test(l)).length === 2, '비우기 2곳은 모두 끝난 뒤(_phrOff) 표시를 보고 함'); }

  done();
})();
