// 실행: node scripts/tests/test_debate_local.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-08 토론 연습이 AI 없이도 끝까지 가게 (js/13 Debate.ask · DebateLocal)
//  클론2에는 debate-coach가 없어 첫 답에서 "AI가 답하지 못했어요"로 막히던 것 — AI가 꺼져 있어도 "AI 연습이 꺼져 있어요"로 막혔음
//  [1] 기본 점검 모양: 토의 첫 의견 3명 · 반론(토론/발표) · 이어진 의견(토의) · 피드백 칸이 방식별 기준과 같음 · 1~5 · 총점 20~95
//  [2] 기본 점검 점수: 짜임이 있는 답이 더 높음 · 두 번째 발언이 없으면 대응 1 · 빈 글·이상한 값에도 멈추지 않음
//  [3] ask: AI 꺼짐 → 서버를 부르지 않고 기본 점검 · AI 됨 → 서버 결과 · 서버 없음(404)·늦음·횟수 다 씀 → 기본 점검(다음엔 기다리지 않음) · 새 주제면 다시 AI
//  [4] submit: AI가 없어도 반론 → 피드백까지 감 · 기본 점검 반론은 '예상 반론'으로 · 피드백 화면 안내 글
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2] || 'index.html'), L = APP.split('\n');
const { obj, fnSrc } = finders(L);
const { ok, done } = checker();
const SRC = [fnSrc('function escapeHtml(s)'), obj('Debate'), obj('DebateLocal'), 'this.Debate = Debate; this.DebateLocal = DebateLocal;'].join('\n');

function mk(o = {}) {
  const out = { toasts: [], invokes: [], html: '', inserts: [] };
  const ta = { value: o.text || '', focus() {} }, btn = { disabled: false, textContent: '' };
  const ctx = vm.createContext({ errText: e => String((e && e.message) || e), Promise, console: o.quiet === false ? console : { log() {}, warn() {}, error() {} }, Set, Date, Math, JSON, Object, Array, String, Number, setTimeout, clearInterval, setInterval: () => 1,
    PracticeKit: { aiOn: o.aiOn || (async () => !!o.ai), stopMic() {}, _mic: null },
    DebateVoice: { stop() {} }, showToast: m => out.toasts.push(m),
    sb: { functions: { invoke: (n, a) => { out.invokes.push([n, a.body.action]); return (o.invoke || (() => Promise.resolve({ data: null, error: { message: 'Edge Function returned a non-2xx status code', context: { json: async () => ({}) } } })))(a.body); } },
      from: () => ({ insert: r => { out.inserts.push(r); return Promise.resolve({ error: null }); }, select: () => ({ order: () => ({ limit: async () => ({ data: [] }) }) }) }) },
    document: { getElementById: id => id === 'pk-ans' ? ta : id === 'dbt-next' ? btn : null, querySelector: () => null, querySelectorAll: () => [] } });
  vm.runInContext(SRC, ctx);
  const D = ctx.Debate; D.body = h => { out.html = h; return {}; }; D.foot = () => {}; D.title = () => {}; D.stepNames = () => {}; D.step = () => {}; D.renderHist = () => {}; D.loadLast = () => {};
  D.speakCalls = []; D.speak = r => D.speakCalls.push(r);
  D.s = { kind: o.kind || 'debate', seed: 0.5, real: false, topic: { id: 'HLR-9001', tid: 't', org: '공통', q: '공공 도서관 야간 운영' }, rounds: o.rounds || [], memo: '' };
  return Object.assign(ctx, { out, ta, btn, D });
}
const GOOD = '저는 이 주제에 찬성합니다. 이유는 두 가지입니다. 첫째, 일하는 시민도 이용할 수 있기 때문입니다. 둘째, 지역 공부 공간이 부족합니다. 예를 들어 실제로 한 구립 도서관은 밤 운영 뒤 이용자가 30% 늘었습니다.';
const GOOD2 = '말씀하신 비용 부담은 맞습니다. 다만 요일을 나눠 시범 운영하면 부담을 줄일 수 있습니다. 따라서 먼저 주 2회로 시작하고 이용 통계를 보고 늘리겠습니다. 이렇게 하면 예산도 아낄 수 있습니다.';
const tick = () => new Promise(r => setTimeout(r, 0));

(async () => {
  console.log('[1] 기본 점검 모양');
  { const { DebateLocal: X } = mk();
    const op = X.run('open', { kind: 'group', rounds: [] });
    ok(op.local === true && op.members.length === 3 && op.members.map(m => m.who).join() === '지원자 A,지원자 B,지원자 C' && op.members.every(m => m.text && m.view), '토의 첫 의견: 지원자 A·B·C 3명 (서버와 같은 모양)');
    op.members[0].text = '바꿈'; ok(X.OPEN[0].text !== '바꿈', '돌려준 것을 고쳐도 원본은 그대로 (다음 연습에 섞이지 않음)');
    for (const k of ['debate', 'pt']) { const r = X.run('rebut', { kind: k, rounds: [{ role: 'me', text: GOOD }] }); ok(r.local && typeof r.rebut === 'string' && X.REBUT[k].includes(r.rebut) && r.point === '', `${k} 반론: 한 문장 · 서버와 같은 모양`); }
    const g = X.run('rebut', { kind: 'group', rounds: [{ role: 'me', text: GOOD }] }); ok(g.local && g.remarks.length === 2 && g.remarks.every(m => /^지원자 [ABC]$/.test(m.who) && m.text), '토의 이어진 의견: 2명');
    const AX = { debate: 'claim,evidence,response,listening,attitude', pt: 'claim,evidence,response,attitude', group: 'claim,evidence,listening,coordination,attitude' };
    for (const k of ['debate', 'pt', 'group']) {
      const f = X.run('feedback', { kind: k, rounds: [{ role: 'me', text: GOOD }, { role: 'ai', text: '반론' }, { role: 'me', text: GOOD2 }] });
      ok(Object.keys(f.axes).join() === AX[k] && Object.values(f.axes).every(v => Number.isInteger(v) && v >= 1 && v <= 5), `${k} 피드백 칸이 서버 기준(AXES)과 같음 · 모두 1~5`);
      ok(Number.isInteger(f.score) && f.score >= 20 && f.score <= 95 && f.local === true && f.summary && f.better_start && f.improvements.length >= 1, `${k} 총점 20~95 · 요약·고칠 점·시작 예시 · local 표시`);
    }
    ok(X.run('rebut', { kind: '이상한값', rounds: [] }).rebut && X.kind(null) === 'debate', '모르는 방식은 토론으로 (멈추지 않음)');
  }

  console.log('[2] 기본 점검 점수');
  { const { DebateLocal: X } = mk();
    const hi = X.feedback('debate', [GOOD, GOOD2]), lo = X.feedback('debate', ['그냥 그렇다고 봄 좋음', '아니 그건 아님']);
    ok(hi.score > lo.score + 20, `짜임이 있는 답(${hi.score})이 짧은 답(${lo.score})보다 높음`);
    ok(hi.axes.evidence >= 4 && hi.axes.response >= 4 && hi.strengths.length >= 1, '이유·예시·받아 주는 말이 있으면 근거·대응이 높고 잘한 점이 나옴');
    ok(lo.axes.attitude <= 3 && lo.improvements.length === 2, '존댓말이 아니고 짧으면 태도가 낮고 고칠 점 2개');
    const one = X.feedback('pt', [GOOD]); ok(one.axes.response === 1, '두 번째 발언이 없으면 질문 대응 1');
    const grp = X.feedback('group', ['A님 말씀에 동의합니다. 저는 이용자 의견부터 들어야 한다고 생각합니다.', '정리하면 세 분 모두 작게 시작하는 데 동의하시니, 함께 시범 운영부터 하면 어떨까요?']);
    ok(grp.axes.listening >= 3 && grp.axes.coordination >= 3, '토의: 다른 사람 의견을 짚고 모으면 경청·조율이 오름');
    let threw = false; try { X.feedback('debate', []); X.feedback('group', ['']); X.run('feedback', { kind: 'pt', rounds: [null, { role: 'me', text: null }] }); } catch (_) { threw = true; } ok(!threw, '빈 발언·null이 섞여도 멈추지 않음');
  }

  console.log('[3] ask: AI가 있으면 AI, 없으면 기본 점검');
  { const c = mk({ ai: false }); const d = await c.D.ask('rebut');
    ok(c.out.invokes.length === 0 && d.local && d.rebut, 'AI 꺼짐: 서버를 부르지 않고 바로 기본 점검');
  }
  { const c = mk({ ai: true, invoke: () => Promise.resolve({ data: { rebut: 'AI 반론입니다', point: 'x' }, error: null }) }); const d = await c.D.ask('rebut');
    ok(c.out.invokes.length === 1 && d.rebut === 'AI 반론입니다' && !d.local, 'AI 됨: 서버 결과 그대로');
  }
  { const c = mk({ ai: true }); c.D.s.rounds = [{ role: 'me', text: GOOD }];
    const d1 = await c.D.ask('rebut'); ok(c.out.invokes.length === 1 && d1.local && c.D.s.noAi === true, '서버에 함수가 없음(non-2xx): 기본 점검으로 이어 감');
    const d2 = await c.D.ask('feedback'); ok(c.out.invokes.length === 1 && d2.local && d2.axes, '한 번 실패하면 그 주제 동안은 서버를 다시 기다리지 않음');
    ok(/Object\.assign\(this\.s, \{ topic: t, rounds: \[\], memo: '', noAi: false \}\)/.test(APP), '새 주제를 고르면(prep) 다시 AI부터 해 봄');
  }
  { const c = mk({ ai: true, invoke: () => Promise.resolve({ data: null, error: { message: 'x', context: { json: async () => ({ error: 'limit' }) } } }) }); const d = await c.D.ask('rebut');
    ok(d.local && c.out.toasts.some(t => /횟수를 다 써서 기본 점검/.test(t)), '오늘 AI 횟수를 다 씀: 알리고 기본 점검으로');
  }
  { const c = mk({ ai: true, invoke: () => Promise.reject(new Error('Failed to fetch')) }); const d = await c.D.ask('open'); c.D.s.kind = 'group';
    ok(d.local && d.members.length === 3, '인터넷 끊김(던짐): 기본 점검');
    const c2 = mk({ aiOn: async () => { throw new Error('switch'); } }); const d2 = await c2.D.ask('rebut'); ok(d2.local && c2.out.invokes.length === 0, 'AI 켜짐 확인이 실패해도 멈추지 않고 기본 점검');
    const c3 = mk({ ai: true, invoke: () => Promise.resolve({ data: { error: 'ai_failed', message: '못 만듦' }, error: null }) }); const d3 = await c3.D.ask('feedback'); c3.D.s.rounds = [];
    ok(d3.local, '서버가 오류 내용을 돌려줘도(data.error) 기본 점검');
  }

  console.log('[4] submit: AI 없이도 끝까지');
  { const c = mk({ ai: false, text: GOOD }); await c.D.submit(1);
    const r = c.D.s.rounds; ok(r.length === 2 && r[0].role === 'me' && r[1].role === 'ai' && r[1].local === true && r[1].text, 'AI 꺼짐: 내 발언 → 예상 반론이 들어감 (예전엔 "AI 연습이 꺼져 있어요"로 막힘)');
    ok(c.D.speakCalls.join() === '2' && !c.out.toasts.length, '두 번째 말하기로 넘어감 · 막는 알림 없음');
    c.ta.value = GOOD2; await c.D.submit(2);
    ok(/<b>\d+<\/b><span>\/100/.test(c.out.html) && /기본 점검은 AI 채점이 아니에요/.test(c.out.html) && !/AI 피드백은 연습용 참고예요/.test(c.out.html), '피드백 화면: 점수 · "기본 점검은 AI 채점이 아니에요" 안내');
    ok(/<dt>예상 반론<\/dt>/.test(c.out.html) && !/<dt>AI 반론<\/dt>/.test(c.out.html), "다시 보기에서 기본 점검 반론은 'AI 반론'이 아니라 '예상 반론'");
    await tick(); const ins = c.out.inserts[0]; ok(ins && ins.feedback.local === true && ins.score === ins.feedback.score && ins.rounds.length === 3, '기록 저장: 기본 점검이라는 표시도 같이 (나중에 지난 기록에서도 구분)');
  }
  { const c = mk({ ai: false, kind: 'group', text: GOOD, rounds: [{ role: 'ai', who: '지원자 A', text: '의견', local: true }] }); await c.D.submit(1);
    ok(c.D.s.rounds.filter(r => r.role === 'ai').length === 3 && c.D.s.rounds.slice(-2).every(r => r.local && /^지원자/.test(r.who)), '토의: 이어진 의견 2개가 들어감');
  }
  { const c = mk({ ai: true, text: GOOD, invoke: () => Promise.resolve({ data: { rebut: 'AI 반론', point: '' }, error: null }) }); await c.D.submit(1);
    ok(c.D.s.rounds[1].local === undefined && c.D.s.rounds[1].text === 'AI 반론', 'AI가 답하면 예전 그대로 (local 표시 없음)');
    c.ta.value = GOOD2; c.D.ask = async () => { throw new Error('뜻밖의 오류'); }; await c.D.submit(2);
    ok(c.D.s.rounds.length === 2 && c.btn.disabled === false && c.btn.textContent === '다시 보내기' && c.out.toasts.some(t => /뜻밖의 오류/.test(t)), '그래도 실패하면 예전처럼 내 발언을 빼고 다시 보내기');
  }
  { const c = mk({ ai: false, text: '짧음' }); await c.D.submit(1); ok(c.D.s.rounds.length === 0 && c.out.toasts.some(t => /15자 이상/.test(t)), '15자 안 되면 예전처럼 막음');
    ok(!/if\(!\(await PracticeKit\.aiOn\(\)\)\) return showToast\('지금은 AI 연습이 꺼져/.test(obj('Debate')) && !/throw new Error\('지금은 AI 연습이 꺼져 있어요/.test(obj('Debate')), 'AI가 꺼져 있다고 막던 두 곳(첫 답·토의 첫 의견)을 없앰');
    ok(/ais\[ais\.length - 1\]\.local \? '예상 반론' : 'AI 반론'/.test(APP), "말하기 화면에서도 기본 점검 반론은 '예상 반론'");
    ok(APP.indexOf('const DebateLocal = {') > APP.indexOf('const Debate = {'), 'DebateLocal은 js/13에 두고 누를 때만 부름 (읽히는 즉시 부르지 않음)');
  }
  done();
})().catch(e => { console.error(e); process.exitCode = 1; });
