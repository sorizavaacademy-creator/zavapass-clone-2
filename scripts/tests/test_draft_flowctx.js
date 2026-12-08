// 실행: node scripts/tests/test_draft_flowctx.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-07 PC 확인 때 면접 도중 새로고침·브라우저가 꺼진 뒤 '이어서 연습'하면 면접 준비에서 고른 것(state.flowCtx: 면접관·면접 종류·기관)이 없어져
//   ① 면접관 목소리가 자막으로만 나오고(IvVoice.active가 거짓) ② 저장된 기록의 면접 종류(purpose)·기관(company_id)이 비어 연습 과제 횟수에 안 들어가던 것
//   → InterviewDraft가 flowCtx를 같이 보관하고 applyState가 되살림(기관 맞춤이면 기관 자료도 다시), '지금까지 결과 보기'는 기관 자료를 최대 5초 기다림
//   실제 코드를 꺼내 시험: 보관·되살리기·예전 보관본·기관 자료 실패·앞 면접이 남긴 것·결과 보기 기다림
const vm = require('vm');
const L = require('./lib/app').readApp(process.argv[2]).split('\n');
const at = (p, f = 0) => { for (let i = f; i < L.length; i++) if (p(L[i])) return i; throw new Error('not found: ' + p); };
const i0 = at(l => l.startsWith('const InterviewDraft = {')); const D = L.slice(i0, at(l => l === '};', i0) + 1).join('\n');
const i1 = at(l => l.startsWith('async function draftShowResult(){')); const R = L.slice(i1, at(l => l === '}', i1) + 1).join('\n');
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('  FAIL', m); } };
const JOB = { purpose: 'job', mode: 'practice', interviewers: ['hr', 'lead'], interviewerCount: 2, pressure: 'normal', diff: '중', major: { dept: '경영학과', grade: '4' },
  experiences: [{ type: '활동', text: '팀 프로젝트', source: '직접 입력' }], job: { field: 'pubcorp', company: '한국전력공사', companyId: 'G3-09', role: '사무', post: null }, qbank: { talentId: 'G3-09' } };
function make(o = {}) {
  const store = {}; const calls = { pack: [], finish: [] };
  const state = Object.assign({ currentUser: { id: 'u1' }, interviewMode: 'dialog', demoResult: false, startTime: Date.now() - 60000, pausedMs: 0, selectedField: { id: 'pubcorp', name: '공공기관·공기업' },
    dialogRealSet: false, difficulty: '중', questionCount: 3, dialogPressure: 'normal', dialogFollowups: true, timedMode: 'free', flowCtx: null }, o.state || {});
  const CompanyData = { cur: o.cur || null, pack(id) { calls.pack.push(id); if (o.packThrow) throw new Error('터짐'); return o.pack ? o.pack(id) : Promise.resolve({ talent: { id, name: '한국전력공사' } }); } };
  const ctx = vm.createContext({ console, Math, JSON, String, Object, Array, Date, Promise, setTimeout: (f, ms) => setTimeout(f, ms === 5000 ? 60 : ms), state, CompanyData,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    ScriptDemo: { on: () => false }, FIELDS: [{ id: 'pubcorp', name: '공공기관·공기업' }, { id: 'major', name: '전공' }], REVIEW_FIELD: { id: 'review' },
    draftClose() {}, showToast() {}, Activity: { log() {} }, StenoLoop: {}, friendlyErr: e => String(e && e.message || e),
    finishDialogInterview: async (asks) => { calls.finish.push({ cur: CompanyData.cur, fc: state.flowCtx, n: asks.length }); } });
  vm.runInContext(D + '\n' + R + '\nthis.InterviewDraft = InterviewDraft; this.draftShowResult = draftShowResult;', ctx);
  return { d: ctx.InterviewDraft, run: ctx.draftShowResult, state, CompanyData, store, calls };
}
const part = { asks: [{ q: '질문1', answer: '답 1' }], questions: ['질문1', '질문2', '질문3'], doneQ: 1 };
const tick = ms => new Promise(r => setTimeout(r, ms || 0));
(async () => {
  console.log('[1] 보관할 때 flowCtx를 같이 (복사본)');
  { const t = make({ state: { flowCtx: JSON.parse(JSON.stringify(JOB)) } }); t.d.save(part); const s = JSON.parse(t.store['stenotalk_iv_draft_u1']);
    ok(s.flowCtx && s.flowCtx.purpose === 'job' && s.flowCtx.job.companyId === 'G3-09', 'flowCtx가 보관되지 않음'); ok(JSON.stringify(s.flowCtx.interviewers) === '["hr","lead"]', '면접관이 빠짐');
    t.state.flowCtx.interviewers.push('x'); t.d.save(part); ok(JSON.parse(t.store['stenotalk_iv_draft_u1']).flowCtx.interviewers.length === 3, '다시 보관하면 바뀐 것이 들어가야 함'); }
  console.log('[2] flowCtx가 없을 때 → null로 보관 · 라이브 면접이 아니면 보관하지 않음(예전 그대로)');
  { const t = make(); t.d.save(part); const s = JSON.parse(t.store['stenotalk_iv_draft_u1']); ok('flowCtx' in s && s.flowCtx === null, 'null로 보관되지 않음');
    const t2 = make({ state: { interviewMode: 'speech', flowCtx: JOB } }); t2.d.save(part); ok(!t2.store['stenotalk_iv_draft_u1'], '라이브 면접이 아닌데 보관함'); }
  console.log('[3] 새로고침 뒤 되살리기: 면접관·면접 종류·기관 + 기관 자료 다시 받기');
  { const t = make({ state: { flowCtx: JSON.parse(JSON.stringify(JOB)) } }); t.d.save(part);
    const t2 = make(); Object.assign(t2.store, t.store); const dr = t2.d.load(); ok(!!dr, '불러오지 못함');
    ok(t2.d.applyState(dr) === true, 'applyState가 참이 아님'); ok(t2.state.flowCtx && t2.state.flowCtx.purpose === 'job', 'purpose가 되살아나지 않음');
    ok(JSON.stringify(t2.state.flowCtx.interviewers) === '["hr","lead"]', '면접관이 되살아나지 않음'); ok(t2.calls.pack.join() === 'G3-09', '기관 자료를 다시 받지 않음');
    ok(t2.CompanyData.cur === null, '받기 전에 cur가 남아 있음'); const p = await t2.state.companyPackP; ok(p && t2.CompanyData.cur && t2.CompanyData.cur.talent.id === 'G3-09', '기관 자료가 cur에 들어가지 않음'); }
  console.log('[4] 전공·경험 면접이면 기관 자료를 받지 않음');
  { const t = make(); const fc = Object.assign({}, JOB, { purpose: 'major', job: null }); t.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u1', savedAt: Date.now(), fieldId: 'major', asks: part.asks, flowCtx: fc });
    ok(t.d.applyState(t.d.load()), 'applyState 실패'); ok(t.state.flowCtx.purpose === 'major', 'purpose가 다름'); ok(t.calls.pack.length === 0, '기관 자료를 받음'); ok(t.state.companyPackP === null, 'companyPackP가 남음'); }
  console.log('[5] 예전에 보관한 것(flowCtx 칸 없음) → 예전 그대로 (state.flowCtx를 건드리지 않음)');
  { const keep = { purpose: 'major' }; const t = make({ state: { flowCtx: keep }, cur: { talent: { id: 'X' } } }); t.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u1', savedAt: Date.now(), fieldId: 'pubcorp', asks: part.asks });
    ok(t.d.applyState(t.d.load()), 'applyState 실패'); ok(t.state.flowCtx === keep, 'flowCtx를 바꿈'); ok(t.CompanyData.cur && t.CompanyData.cur.talent.id === 'X', '기관 자료를 지움'); ok(t.calls.pack.length === 0, '기관 자료를 받음'); }
  console.log('[6] 같은 창에서 앞 면접이 남긴 것 → 보관본대로 (null이면 비움)');
  { const t = make({ state: { flowCtx: JSON.parse(JSON.stringify(JOB)) }, cur: { talent: { id: 'G3-09' } } }); t.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u1', savedAt: Date.now(), fieldId: 'pubcorp', asks: part.asks, flowCtx: null });
    ok(t.d.applyState(t.d.load()), 'applyState 실패'); ok(t.state.flowCtx === null, '앞 면접의 flowCtx가 남음'); ok(t.CompanyData.cur === null, '앞 면접의 기관 자료가 남음'); }
  console.log('[7] 기관 자료 받기가 실패·터짐 → 그래도 이어서 진행');
  { const t = make({ pack: () => Promise.resolve(null) }); t.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u1', savedAt: Date.now(), fieldId: 'pubcorp', asks: part.asks, flowCtx: JOB });
    ok(t.d.applyState(t.d.load()), '실패 때 applyState가 거짓'); await t.state.companyPackP; ok(t.CompanyData.cur === null, '없는 자료가 들어감'); ok(t.state.flowCtx.purpose === 'job', 'purpose는 남아야 함');
    const t2 = make({ packThrow: true }); t2.store['stenotalk_iv_draft_u1'] = t.store['stenotalk_iv_draft_u1']; let th = null; try { ok(t2.d.applyState(t2.d.load()), '터질 때 applyState가 거짓'); } catch (e) { th = e; } ok(!th, '터진 것을 밖으로 던짐'); }
  console.log('[8] 지금까지 결과 보기: 기관 자료를 기다린 뒤 저장 단계로 · 끝내 안 오면 5초 뒤 그대로');
  { const t = make({ pack: id => new Promise(r => setTimeout(() => r({ talent: { id } }), 30)) }); t.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u1', savedAt: Date.now(), startTime: Date.now() - 1000, fieldId: 'pubcorp', asks: part.asks, flowCtx: JOB });
    await t.run(); ok(t.calls.finish.length === 1, '결과 만들기를 부르지 않음'); ok(t.calls.finish[0] && t.calls.finish[0].cur && t.calls.finish[0].cur.talent.id === 'G3-09', '기관 자료를 기다리지 않고 저장 단계로 감');
    ok(t.calls.finish[0].fc && t.calls.finish[0].fc.purpose === 'job', '결과 만들 때 purpose가 없음');
    const t2 = make({ pack: () => new Promise(() => {}) }); t2.store['stenotalk_iv_draft_u1'] = t.store['stenotalk_iv_draft_u1']; const a = Date.now(); await t2.run();
    ok(t2.calls.finish.length === 1, '기관 자료가 안 오면 멈춤'); ok(Date.now() - a < 2000, '너무 오래 기다림'); ok(t2.calls.finish[0].cur === null, '없는 자료가 들어감');
    const t3 = make(); t3.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u1', savedAt: Date.now(), startTime: Date.now() - 1000, fieldId: 'pubcorp', asks: part.asks }); await t3.run(); ok(t3.calls.finish.length === 1, '예전 보관본에서 결과 보기가 안 됨'); }
  console.log('[9] 다른 사람 보관본·3일 지난 것은 예전처럼 버림');
  { const t = make(); t.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u2', savedAt: Date.now(), fieldId: 'pubcorp', asks: part.asks, flowCtx: JOB }); ok(t.d.load() === null, '다른 사람 것을 불러옴');
    t.store['stenotalk_iv_draft_u1'] = JSON.stringify({ v: 1, uid: 'u1', savedAt: Date.now() - 4 * 86400000, fieldId: 'pubcorp', asks: part.asks, flowCtx: JOB }); ok(t.d.load() === null, '3일 지난 것을 불러옴'); }
  await tick(100);
  console.log(fails ? `실패 ${fails}건` : `OK · 확인 ${n}건`);
  process.exitCode = fails ? 1 : 0;
})();
