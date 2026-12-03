// 실행: node scripts/tests/test_listen_finish.js index.html
// '답변 완료'를 누를 때 답변이 사라지지 않는지 (StenoListener.finish · AnsConfirm · StenoLoop)
// 2026-12-02 클론2 크롬 면접: 말을 시작했는데 글자가 뜨기 전에 '답변 완료'를 누르면(또는 '답변 시작하기'를 두 번 누르면)
//   늦게 오는 인식 결과를 버리고 '답변 없이 다음 질문'으로 넘어가 면접이 끊긴 것처럼 보였음
const vm = require('vm');
const { readApp, finders, checker, mkClock } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();

// ── 가짜 음성 인식기: start/stop을 기록하고, 시험이 onresult·onend·onerror를 직접 부름
function mkListener(opts = {}) {
  const c = mkClock(100000); let rec = null;
  class FakeSR { constructor() { rec = this; this.started = 0; this.stopped = 0; } start() { this.started++; } stop() { this.stopped++; if (opts.stopThrows) throw new Error('InvalidStateError'); } }
  const res = (text, isFinal) => { const r = [{ transcript: text }]; r.isFinal = isFinal; return r; };
  const ctx = vm.createContext({
    Date: c.Date, setTimeout: c.setTimeout, clearTimeout: c.clearTimeout, setInterval: c.setInterval, clearInterval: c.clearInterval,
    console: { warn() {}, log() {} }, Promise, Blob: class {},
    window: { SpeechRecognition: FakeSR }, navigator: { userAgent: 'Chrome' },
    ServerStt: { ok: () => false }, MobileAudio: { isMobile: false, session() {} }, SR_TRACK_OK: false,
    MicStream: { get: async () => { throw new Error('시험: 마이크 측정 없음'); }, release() {} },   // 음량 측정 없이 → 0.25초마다 _checkEnd
    Feedback: { auto() {} }, fixSpeech: t => t, sttBestAlt: r => r[0].transcript, applySttPhrases() {},
    joinSpeech: (a, b) => [a, b].filter(x => x && String(x).trim()).join(' ').trim(),
    micErrorMessage: e => ({ text: '마이크 오류: ' + e.error }), volSummary: () => null,
    requestAnimationFrame() {}, cancelAnimationFrame() {},
  });
  vm.runInContext(obj('StenoListener') + '\nthis.L = StenoListener;', ctx);
  const ends = [], states = [], errors = [];
  return { c, ctx, L: ctx.L, ends, states, errors, rec: () => rec, res,
    async start(o) {
      await ctx.L.start({ onEnd: r => ends.push(r), onState: n => states.push(n), onError: m => errors.push(m) },
        Object.assign({ silenceMs: 1800, maxMs: 300000, manualEnd: true, noSpeechHard: false, record: false, lang: 'ko-KR' }, o || {}));
    },
    /** 인식 결과 한 번 (말하는 중 글자 / 확정 글자) */
    say(text, isFinal) { rec.onresult({ resultIndex: 0, results: [res(text, isFinal)] }); },
  };
}

(async () => {
  console.log('[1] 말한 직후 글자가 아직 안 왔는데 "답변 완료" → 마지막 결과까지 받고 끝냄');
  { const t = mkListener(); await t.start();
    t.c.tick(3000); t.L.firstSpeechAt = t.c.now() - 2000; t.L.lastVoiceAt = t.c.now() - 200;   // 음량으로는 2초 동안 말이 들림, 글자는 아직
    t.L.finish('manual');
    ok(t.ends.length === 0, '누르자마자 끝내지 않음 (늦게 오는 결과를 기다림)');
    ok(t.rec().stopped === 1, '인식기에 stop()을 보내 남은 소리를 마저 글자로 바꾸게 함');
    ok(t.states.includes('finishing'), "화면에 '받아 적는 중' 상태를 알림");
    t.say('안녕하십니까 저는 공무원이 되고 싶습니다', true);
    t.rec().onend();
    ok(t.ends.length === 1 && t.ends[0].reason === 'manual', "인식기가 끝나면 이유 'manual'로 한 번 끝냄");
    ok(t.ends[0] && /공무원이 되고 싶습니다/.test(t.ends[0].text), '늦게 온 글자가 답변에 들어감 (예전: 빈 답변 → 질문 건너뜀)');
    ok(t.rec().started === 1, '기다리는 동안 인식기를 다시 시작하지 않음');
    t.say('늦은 결과', true); try { t.rec().onend(); } catch (_) {}
    ok(t.ends.length === 1, '끝난 뒤 더 오는 결과·끝 알림은 무시 (두 번 끝나지 않음)'); }

  console.log('[2] 끝 결과가 끝내 안 옴 (인터넷 끊김·인식기 멈춤)');
  { const t = mkListener(); await t.start();
    t.c.tick(3000); t.L.firstSpeechAt = t.c.now() - 2000; t.L.lastVoiceAt = t.c.now() - 100; t.L._loudMs = 1800;
    t.L.finish('manual'); t.c.tick(2000);
    ok(t.ends.length === 0, '2초까지는 기다림');
    t.c.tick(700);
    ok(t.ends.length === 1 && t.ends[0].reason === 'manual', '2.5초가 지나면 지금까지 받은 것으로 끝냄 (멈춰 있지 않음)');
    ok(t.ends[0] && t.ends[0].heardMs === 1800, '소리만 들리고 글자가 없었던 시간(heardMs)을 함께 알림 → 건너뛰지 않고 직접 입력으로'); }

  console.log('[3] 기다릴 것이 없으면 바로 끝냄');
  { const t = mkListener(); await t.start();
    t.say('저는 꼼꼼하게 일합니다', true); t.c.tick(3000);
    t.L.finish('manual');
    ok(t.ends.length === 1 && /꼼꼼하게/.test(t.ends[0].text), '글자가 확정되고 3초 조용함 → 바로 끝냄');
    ok(t.ends[0] && t.ends[0].heardMs === 0, '글자가 왔으면 heardMs 0'); }
  { const t = mkListener(); await t.start(); t.c.tick(5000);
    t.L.finish('manual');
    ok(t.ends.length === 1 && t.ends[0].text === '', '아무 소리도 없었음 → 기다리지 않음'); }

  console.log('[4] 기다리는 중에 생기는 일');
  { const t = mkListener(); await t.start(); t.c.tick(2000); t.say('저는', false);
    t.L.finish('manual'); t.L.finish('manual'); t.c.tick(300);
    ok(t.rec().stopped === 1 && t.ends.length === 0, '두 번 눌러도 stop()은 한 번');
    t.rec().onerror({ error: 'network' });
    ok(t.errors.length === 0 && t.ends.length === 0, '기다리는 중 인식 오류(network) → 오류 창·직접 입력으로 바꾸지 않음');
    t.rec().onend();
    ok(t.ends.length === 1 && t.ends[0].reason === 'manual' && t.ends[0].text === '저는', "말하던 글자('저는')를 남기고 끝냄"); }
  { const t = mkListener({ stopThrows: true }); await t.start(); t.c.tick(2000); t.say('네', false);
    t.L.finish('manual');
    ok(t.ends.length === 1, '인식기 stop()이 실패하면 기다리지 않고 바로 끝냄'); }
  { const t = mkListener(); await t.start(); t.c.tick(2000); t.say('잠깐만요', false);
    t.L.finish('manual'); t.L.stop('restart');
    ok(t.ends.length === 1 && t.ends[0].reason === 'restart', '기다리는 중 일시 정지(restart) → 그 이유로 한 번만 끝남');
    t.c.tick(5000);
    ok(t.ends.length === 1, '남은 2.5초 타이머가 나중에 또 끝내지 않음'); }
  { const t = mkListener(); await t.start(); t.c.tick(2000); t.say('네', false);
    t.L.finish('manual'); t.L.stop('manual');
    await t.start(); t.c.tick(1000);
    ok(!t.L._finishing && t.L.active, '다음 답변을 들을 때는 기다림 표시가 풀려 있음');
    t.c.tick(5000);
    ok(t.ends.length === 1, '앞 답변의 타이머가 다음 답변을 끝내지 않음'); }

  console.log("[5] '답변 완료' 확인 (AnsConfirm)");
  { const c = mkClock(500000), box = { hidden: true, dataset: {} }, tx = { textContent: '' };
    const SL = { transcript: '', interim: '', startedAt: 0, firstSpeechAt: 0, lastVoiceAt: 0, spokeAt: 0, active: true, finished: 0, finish() { this.finished++; } };
    const ctx = vm.createContext({ Date: c.Date, StenoListener: SL, Activity: { log() {} }, document: { getElementById: id => id === 'ans-confirm' ? box : id === 'ac-text' ? tx : null },
      joinSpeech: (a, b) => [a, b].filter(Boolean).join(' ').trim() });
    vm.runInContext(obj('AnsConfirm') + '\nthis.A = AnsConfirm;', ctx); const A = ctx.A;
    SL.startedAt = c.now() - 500;
    ok(A.need() === true && box.hidden, "듣기 시작 0.5초 만에 글자 없이 또 누름('답변 시작하기' 두 번) → 무시, 창도 안 띄움");
    SL.startedAt = c.now() - 6000;
    ok(A.need() === false && box.hidden, '6초 동안 아무 말 없이 누름 → 묻지 않고 바로 넘김 (누른 것 자체가 넘기겠다는 뜻)');
    SL.startedAt = c.now() - 4000; SL.firstSpeechAt = c.now() - 3000; SL.lastVoiceAt = c.now() - 400; SL._loudMs = 48;
    ok(A.need() === false && box.hidden, '버튼 소리·잡음만 있었음 → 묻지 않고 바로 넘김');
    SL.startedAt = c.now() - 3500; SL._loudMs = 900;
    ok(A.need() === false && box.hidden, '목소리가 0.9초 들렸는데 글자가 아직 없음 → 묻지 않고 진행 (finish가 결과를 기다림)');
    SL.startedAt = c.now() - 8000; SL.transcript = '저는 꼼꼼한 성격으로 학생회 예산을 맡아 매주 정리했습니다'; SL.lastVoiceAt = c.now() - 3000; SL.spokeAt = c.now() - 3000;
    ok(A.need() === false, '끝맺은 충분한 답 → 바로 진행 (예전과 같음)');
    // 2026-12-03 말하는 도중·끝맺지 않음·아주 짧은 답도 묻지 않고 바로 넘어감 (사용자 요청)
    SL.transcript = '저는 팀 프로젝트에서 설문 분석을 맡아'; SL.interim = '일정을'; SL.lastVoiceAt = c.now() - 100; SL.spokeAt = c.now() - 100;
    ok(A.need() === false && box.hidden, "말하는 도중에 누름 → '이어서 말할까요?' 없이 바로 진행 (finish가 마지막 말을 받아 적음)");
    SL.interim = ''; SL.lastVoiceAt = c.now() - 3000; SL.spokeAt = c.now() - 3000; SL.startedAt = c.now() - 9000;
    ok(A.need() === false && box.hidden, '문장을 끝맺지 않음 → 묻지 않음');
    SL.transcript = '네 그렇습니다'; SL.startedAt = c.now() - 10000;
    ok(A.need() === false && box.hidden, '아주 짧은 답 → 묻지 않음');
    A.done();
    ok(SL.finished === 1, "확인 창의 '답변 마치기'도 finish()로 끝냄 (결과를 기다림)"); }

  console.log('[6] 화면·면접 흐름 연결');
  { const stopFn = fnSrc('function dialogStopListening(){');
    ok(/StenoListener\.finish\('manual'\)/.test(stopFn) && !/StenoListener\.stop\('manual'\)/.test(stopFn), "'답변 완료' 버튼은 stop이 아니라 finish로");
    const loopSrc = L.join('\n');
    ok(/r\.reason==='manual' && \(r\.heardMs\|\|0\) >= 400\)\{[\s\S]{0,400}typedOnce\('heard'\)/.test(loopSrc), '소리만 0.4초 넘게 들리고 글자가 없으면 건너뛰지 않고 이번 답변만 직접 입력');
    ok(/why==='heard' \?/.test(fnSrc('function setDialogTypedUI(on, why, partial){')), "직접 입력 안내 문구에 'heard' 경우가 있음");
    ok(/d\.name==='finishing'/.test(loopSrc), "'받아 적는 중' 상태를 화면에 보여 줌"); }

  done();
})();
