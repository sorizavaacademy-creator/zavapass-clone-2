// 2026-12-08 클론2 시험 계정으로 실제 로그인 (E2E_ONLINE=1 launch.sh로 띄운 브라우저에서만)
// 사용: cdp.js <포트> scripts/e2e/login.js 6000 -- <이메일> <비밀번호>   — 비밀번호는 backups/(레포에 안 올라감)에만 둠
// 시험 계정(@test.invalid)이 아니면 멈춤 — 실제 학생·관리자 계정으로 이 도구를 쓰지 않게
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vis = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
if (!/@test\.invalid$/.test(ARGS[0] || '')) return { stop: '시험 계정(@test.invalid)만 씀' };
if (!/dofmvcvulvxzeclvvfoi/.test((window.ZAVAPASS_ENV || {}).VITE_SUPABASE_URL || '')) return { stop: '클론2가 아니라 멈춤' };
try { if (state.currentUser) { await handleLogout({ quiet: true }); await sleep(1500); } } catch (_) {}
document.getElementById('login-id').value = ARGS[0]; document.getElementById('login-pw').value = ARGS[1];
await handleLogin(); await sleep(5000);
const skip = [...document.querySelectorAll('button')].filter(vis).find(b => /^건너뛰기$/.test(b.innerText.trim())); if (skip) { skip.click(); await sleep(800); }
const u = state.currentUser || {};
return { screen: (document.querySelector('.screen.active') || {}).id, user: { name: u.name, role: u.role, dept: u.dept, scope: u.scopeDepts }, modals: [...document.querySelectorAll('.modal.active')].filter(vis).map(m => m.id) };
