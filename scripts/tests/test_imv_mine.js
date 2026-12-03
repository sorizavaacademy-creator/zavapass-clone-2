// 실행: node scripts/tests/test_imv_mine.js index.html
// 2026-12-03 면접 중 '내 말' 칸(Imv.mine): 답변 글자가 들어올 때마다 칸 높이·스크롤을 바로 재고 면접 화면 전체에 --mineH 를 다시 써서
//   영상까지 모두 다시 계산하던 것(답변 시작 때 버벅임) → 한 장면에 한 번만 재고, 높이가 바뀔 때만 씀
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2]);
const F = finders(APP.split('\n'));
const { ok, done } = checker();
const SRC = ['  mine(t){', '  mineFit(){'].map(h => F.fnSrc(h).trim().replace(/,\s*$/, '')).join(',\n');

function mk(o = {}) {
  const cnt = { measure: 0, scroll: 0, set: 0 }; let rafQ = [];
  const cls = new Set();
  const p = { textContent: '', classList: { toggle(c, on) { on ? cls.add(c) : cls.delete(c); } }, _top: 0,
    get scrollHeight() { cnt.measure++; return 300; }, set scrollTop(v) { cnt.scroll++; this._top = v; }, get scrollTop() { return this._top; } };
  const b = { hidden: true, get offsetHeight() { cnt.measure++; return o.h ? o.h() : 48; } };
  const st = { style: { vals: {}, setProperty(k, v) { cnt.set++; this.vals[k] = v; } } };
  const el = { querySelector: s => ({ '#imv-mine': b, '#imv-mine-t': p, '#imv-stage': o.noStage ? null : st })[s] || null };
  const ctx = vm.createContext({ StenoLoop: { typedWait: false }, String, Math,
    requestAnimationFrame: o.noRaf ? undefined : (o.rafThrow ? () => { throw new Error('no raf'); } : f => { rafQ.push(f); return rafQ.length; }) });
  vm.runInContext('this.I = {\n' + SRC + ',\n el: null, mineOn: true, mineText: "", phaseCls: "listening" };', ctx);
  const I = ctx.I; I.el = el;
  const raf = () => { const q = rafQ; rafQ = []; q.forEach(f => f()); };
  return { I, b, p, st, cnt, raf, pending: () => rafQ.length };
}

console.log('[1] 답변 글자가 계속 들어옴');
{ const m = mk(); const { I, b, p, st, cnt, raf } = m;
  for (let i = 1; i <= 8; i++) I.mine('저는 팀 프로젝트에서 '.repeat(i));
  ok(cnt.measure === 0 && cnt.set === 0 && m.pending() === 1, '한 장면 안에 8번 바뀌어도 그 자리에서 재지 않음 · 다음 장면에 한 번만 (예약 ' + m.pending() + ')');
  ok(p.textContent.startsWith('저는') && !b.hidden, '글자와 칸 보이기는 바로 바뀜');
  raf(); ok(cnt.measure === 2 && cnt.set === 1 && st.style.vals['--mineH'] === '60px' && p.scrollTop === 300, '다음 장면에 한 번 재고 씀: --mineH ' + st.style.vals['--mineH'] + ' · 맨 아래로 스크롤');
  I.mine('저는 팀 프로젝트에서 설문'); raf(); ok(cnt.set === 1, '높이가 그대로면 면접 화면에 다시 쓰지 않음 (영상까지 다시 계산하지 않게)'); }
{ let h = 48; const m = mk({ h: () => h }); const { I, st, raf } = m; I.mine('가'); raf(); h = 96; I.mine('가나다라'); raf();
  ok(st.style.vals['--mineH'] === '108px', '줄이 늘어 높이가 바뀌면 씀 (자막이 그만큼 위로): ' + st.style.vals['--mineH']); }
console.log('[2] 칸이 숨겨짐');
{ const m = mk(); const { I, st, cnt, raf } = m; I.mine('말'); raf(); I.phaseCls = 'speaking'; I.mine(''); raf();
  ok(st.style.vals['--mineH'] === '0px' && cnt.scroll === 1, '숨기면 0px · 숨긴 칸은 스크롤하지 않음'); }
console.log('[3] 안 좋은 상황');
{ const m = mk({ noRaf: true }); const { I, st, cnt } = m; I.mine('말'); ok(cnt.set === 1 && st.style.vals['--mineH'] === '60px', '장면 예약 기능이 없음 → 예전처럼 바로'); }
{ const m = mk({ rafThrow: true }); const { I, st } = m; let threw = false; try { I.mine('말'); } catch (_) { threw = true; } ok(!threw && st.style.vals['--mineH'] === '60px', '장면 예약이 오류 → 바로 하고 멈추지 않음'); }
{ const m = mk(); const { I, raf } = m; I.mine('말'); I.el = null; let threw = false; try { raf(); } catch (_) { threw = true; } ok(!threw && !I._mineRaf, '예약 뒤 면접이 끝나 화면이 없어짐 → 오류 없이 넘어가고 다음 예약 가능'); }
{ const m = mk({ noStage: true }); const { I, raf } = m; let threw = false; try { I.mine('말'); raf(); } catch (_) { threw = true; } ok(!threw, '면접 화면 틀이 없음 → 오류 없음'); }
done();
