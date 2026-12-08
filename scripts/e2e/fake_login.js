// 2026-12-08 서버를 막은 브라우저에서 가짜 사용자로 홈 열기 (DB에 아무것도 보내지 않음 — launch.sh로 띄운 브라우저에서만 씀)
// 인자: ARGS[0] = student(기본) | staff | dept   — 서버가 막혀 있지 않으면 아무것도 안 하고 멈춤
const sleep = ms => new Promise(r => setTimeout(r, ms));
let blocked = 'unknown'; try { await fetch(window.ZAVAPASS_ENV.VITE_SUPABASE_URL + '/rest/v1/', { method: 'HEAD' }); blocked = false; } catch (_) { blocked = true; }
if (!blocked) return { stop: '서버가 막혀 있지 않아 멈춤' };
const role = ARGS[0] === 'staff' || ARGS[0] === 'dept' ? ARGS[0] : 'student', id = '00000000-0000-4000-8000-00000000f1f' + (role === 'student' ? '1' : role === 'staff' ? '2' : '3');
if (!window.__gum) { window.__gum = []; const md = navigator.mediaDevices, o = md.getUserMedia.bind(md); md.getUserMedia = c => { window.__gum.push({ t: Math.round(performance.now()), video: !!(c && c.video), audio: !!(c && c.audio) }); return o(c); }; }
userScopeReset(id);
state.currentUser = { id, email: 'fake-' + role + '@test.invalid', name: role === 'student' ? '가짜학생' : role === 'staff' ? '가짜교직원' : '가짜학과담당', note: '경영학과', isAdmin: false, isStaff: role !== 'student', allowed: ['gov','pubcorp','medical','corp','startup','welfare'], status: '준비 중', role, scopeDepts: role === 'dept' ? ['경영학과'] : [], college: '경영대학', dept: '경영학과' };
state.username = state.currentUser.name;
try { await renderDashboard(); } catch (e) { console.warn('renderDashboard', e.message); }
showScreen('screen-dashboard'); await sleep(1500);
return { blocked, role, screen: (document.querySelector('.screen.active') || {}).id };
