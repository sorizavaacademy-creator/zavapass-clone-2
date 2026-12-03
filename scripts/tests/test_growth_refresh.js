// 실행: node scripts/tests/test_growth_refresh.js index.html
// 2026-12-03 면접 결과 화면에서 '나의 기록'을 누르면 방금 끝낸 면접이 빠진 채(4회인데 '3회') 보이던 것:
//   다른 화면에서 들어오면 기록을 다시 불러오고(renderDashboard), 홈 안에서 바꿀 때는 그대로. 불러오기가 실패해도 화면은 멈추지 않음
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2]);
const F = finders(APP.split('\n'));
const { ok, done } = checker();
const SRC = F.fnSrc('function openGrowthScreen(){');

function run(o = {}) {
  const log = [], warns = [];
  const ctx = vm.createContext({ state: { currentUser: o.user === undefined ? { id: 'u1', isAdmin: false } : o.user }, Promise, Error, console: { warn: (...a) => warns.push(a.map(String).join(' ')) },
    document: { querySelector: () => ({ id: o.screen || 'screen-result' }) }, window: { scrollTo() {} },
    showToast: m => log.push('toast:' + m), showScreen: s => log.push('show:' + s), Activity: { setPresence() {} }, setDashView: v => log.push('view:' + v),
    renderGrowthPage: () => log.push('growth'),
    renderDashboard: () => { log.push('dash'); if (o.dash === 'throw') throw new Error('boom'); if (o.dash === 'reject') return Promise.reject(new Error('Failed to fetch')); return Promise.resolve(); } });
  vm.runInContext(SRC, ctx);
  let threw = false; try { ctx.openGrowthScreen(); } catch (_) { threw = true; }
  return { log, warns, threw };
}
const flush = () => new Promise(r => setImmediate(r));

(async () => {
  console.log('[1] 면접 결과 화면 → 나의 기록');
  { const r = run(); ok(r.log.join(' ') === 'show:screen-dashboard view:growth growth dash', '바로 지금 목록으로 그린 뒤 기록을 다시 불러옴: ' + r.log.join(' ')); }
  console.log('[2] 홈 안에서 나의 기록');
  { const r = run({ screen: 'screen-dashboard' }); ok(!r.log.includes('dash') && r.log.includes('growth'), '홈에서 바꿀 때는 다시 불러오지 않음 (홈이 이미 최신): ' + r.log.join(' ')); }
  console.log('[3] 안 좋은 상황');
  { const r = run({ dash: 'reject' }); await flush(); ok(!r.threw && r.log.includes('growth') && r.warns.some(w => w.includes('다시 불러오기 실패')), '인터넷 끊김(불러오기 실패) → 지금 화면 그대로 · 콘솔에 남김'); }
  { const r = run({ dash: 'throw' }); ok(!r.threw && r.log.includes('growth') && r.warns.length === 1, '불러오기 중 오류를 던짐 → 화면은 멈추지 않음'); }
  { const r = run({ user: null }); ok(r.log.join(' ') === 'toast:먼저 로그인해 주세요.', '로그인 전 → 안내만, 불러오지 않음'); }
  { const r = run({ user: { id: 'a', isAdmin: true } }); ok(!r.log.includes('dash'), '관리자 → 안내만, 불러오지 않음'); }
  done();
})();
