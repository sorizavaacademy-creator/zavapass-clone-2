// ZAVAPASS 앱 코드 01/17 — 공용 도구(escapeHtml 등) · 인증 오류 문구 · 임시 비밀번호 바꾸기 · 승인 대기
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- utils ---------------- */
/* 글자를 HTML에 안전하게 넣기 (2026-12-02 파일 나누기: 여러 파일이 읽는 즉시 쓰므로 맨 앞 공용 도구로 옮김) */
function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
/* 숫자 카운트업 (대시보드 통계 타일) */
function countUpEl(el, value, suffixHtml){
  if(!el) return;
  const target = Number(value);
  if(!isFinite(target) || target<=0 || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)){ el.innerHTML = `${value}${suffixHtml||''}`; return; }
  const dur = 650, t0 = performance.now();
  const step = (now)=>{ const p = Math.min(1,(now-t0)/dur); const e = 1-Math.pow(1-p,3); el.innerHTML = `${Math.round(target*e)}${suffixHtml||''}`; if(p<1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function togglePw(id, btn){
  const el = document.getElementById(id); if(!el) return;
  const show = el.type === 'password';
  el.type = show ? 'text' : 'password';
  if(btn){ btn.classList.toggle('on', show); btn.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 표시'); }
}
/** 오류를 사용자에게 보여 줄 말로 바꿈 (관리자에게만 원문을 짧게 덧붙임) */
function friendlyErr(e){
  const raw = String((e && (e.message || e.error_description || e.msg)) || e || '');
  let t;
  if((typeof navigator!=='undefined' && navigator.onLine === false) || /Failed to fetch|NetworkError|Load failed|network|ERR_/i.test(raw)) t = '인터넷 연결이 불안정해요. 연결을 확인한 뒤 다시 시도해 주세요.';
  else if(/JWT|expired|401|not authenticated|invalid claim|refresh token|Auth session missing/i.test(raw)) t = '로그인이 만료됐어요. 다시 로그인한 뒤 시도해 주세요.';   // 2026-12-09 로그인이 끊긴 채 누르면 오는 'Auth session missing!'이 '잠시 후 다시'로 나오던 것
  else if(/schema cache|does not exist|PGRST20[245]|42P01|42703|42883/i.test(raw + ' ' + ((e && e.code) || ''))) t = '아직 준비되지 않은 기능이에요. 담당자에게 알려 주세요.';   // 2026-12-09 표·칸·DB 함수가 아직 없으면(SQL 실행 전) 원인 모를 '잠시 후 다시'로 나와 계속 다시 누르던 것
  else if(/Edge Function/i.test(raw)) t = '서버 기능이 지금 응답하지 않아요. 잠시 후 다시 시도해 주세요.';   // 2026-12-09 서버 함수가 없거나 실패한 것(영어 원문만 오던 곳)
  else if(/timeout|timed out|AbortError|시간 초과/i.test(raw)) t = '응답이 늦어지고 있어요. 잠시 후 다시 시도해 주세요.';
  else if(/quota|429|rate limit|too many/i.test(raw)) t = '요청이 몰려 잠시 쉬어야 해요. 1분 뒤 다시 시도해 주세요.';
  else if(/permission|policy|403|row-level|not allowed/i.test(raw)) t = '권한이 없어 처리하지 못했어요. 담당자에게 문의해 주세요.';
  else t = '잠시 후 다시 시도해 주세요.';
  const admin = !!(typeof state!=='undefined' && state.currentUser && state.currentUser.isAdmin);
  return admin && raw ? t + ' (' + raw.slice(0, 80) + ')' : t;
}
/** 2026-12-09 앱이 직접 만든 우리말 오류(예: 'AI 사용 횟수를 다 썼어요')는 그대로, 영어 원문은 friendlyErr로 — 학생·교직원 화면에 영어 오류가 그대로 보이던 것 */
/** 2026-12-09 글자 수로 자르기: .slice()는 이모지를 반쪽으로 잘라 DB가 그 글 전체를 거절함(json 형식 오류) → 글자 단위로 */
function cutChars(s, n){ const t = String(s == null ? '' : s); if(t.length <= n) return t; return Array.from(t).slice(0, n).join(''); }
function errText(e){ const m = String((e && (e.message || e.error_description || e.msg)) || e || ''); return /[가-힣]/.test(m) ? m : friendlyErr(e); }
/** 창(모달)이 열리거나 닫히면, 그 전에 떠 있던 안내(0.8초 넘은 것)는 정리 — 새 창의 버튼·내용을 가리지 않게 */
function clearOldToasts(ms){ try{ const now = Date.now(); document.querySelectorAll('#toast-container .toast').forEach(t=>{ if(now - (+t.dataset.t||0) > (ms||800) && !t.classList.contains('out')){ t.classList.add('out'); setTimeout(()=>t.remove(), 260); } }); }catch(_){} }
try{ new MutationObserver(muts=>{ if(muts.some(m=>m.target.classList && m.target.classList.contains('modal-overlay') && (m.oldValue||'').includes('active') !== m.target.classList.contains('active'))) clearOldToasts(); })
  .observe(document.documentElement, { subtree:true, attributes:true, attributeFilter:['class'], attributeOldValue:true }); }catch(_){}
/** 처음 한 번만 보여 주는 안내 (같은 기기에서 두 번째부터는 화면 안 글로 충분) */
function tipOnce(key, msg){ try{ const k = 'steno.tip.' + key; if(localStorage.getItem(k)) return; localStorage.setItem(k, '1'); }catch(_){} showToast(msg, 'info'); }
/** 받침에 맞는 조사 붙이기: josa('내용','을/를') → '내용을', josa('구체성','이/가') → '구체성이' */
function josa(word, pair){
  const w = String(word||''); const [a, b] = String(pair||'을/를').split('/'); const ch = w.replace(/["'“”‘’」』)\]\s]+$/, '').slice(-1); const code = ch.charCodeAt(0);
  let jong = null;
  if(code >= 0xAC00 && code <= 0xD7A3) jong = (code - 0xAC00) % 28;
  else if(/[0-9]/.test(ch)) jong = '0136781'.includes(ch) ? 1 : 0;
  if(jong === null) return w + a + '(' + b + ')';
  if(a === '으로') return w + ((jong === 0 || jong === 8) ? '로' : '으로');
  return w + (jong ? a : b);
}
/** 저장된 소요 시간('MM:SS')을 읽기 쉬운 말로: '14:20' → '14분 20초', '00:45' → '45초' */
function durText(v){ const m = /^(\d+):(\d{2})$/.exec(String(v||'').trim()); if(!m) return String(v||''); const mm = +m[1], ss = +m[2]; return mm ? (ss ? `${mm}분 ${ss}초` : `${mm}분`) : `${ss}초`; }
/* 2026-11-12t 안내 상황 공통 확인 창 (브라우저 기본 확인창 대신, 디자인 토큰 색) → Promise<boolean> */
/* 2026-11-12v 시안 공통 틀: 전체 화면 위 메뉴 (팝업을 전체 화면으로 바꾼 곳에서 씀) */
/* 2026-11-12z11 [이전으로]는 들어온 화면으로: 화면 A에서 화면 B를 열 때 'B에서 이전으로를 누르면 A를 다시 연다'를 기억해 둠.
   B의 [이전으로]를 누르면 B를 닫고 A를 엶. 위 메뉴(홈·연습하기·나의 기록·내 자료)로 옮기면 모두 지움.
   to: 열리는 화면 종류 ('pk' 연습 도구 화면 · 'coach' 자기소개 코치 · 'debate' 토론 · 'flow' 면접 준비·내 자료 · 'sheet' 도구 창 · 'pop' 다른 방식 창) */
const PageNav = {
  st: [],
  push(to, back, key){ this.st.push({ to, back, key: key || '' }); if(this.st.length > 8) this.st.shift(); },
  drop(key){ if(key) this.st = this.st.filter(x=>x.key !== key); },   // 그 화면이 다른 길로 다시 열리면 그 화면으로 돌아가는 기억은 지움
  back(from){ const top = this.st[this.st.length - 1]; if(top && top.to === from){ this.st.pop(); setTimeout(()=>{ try{ top.back(); }catch(e){ console.warn('[이전으로]', e); } }, 0); return true; } this.st = []; return false; },
  clear(){ this.st = []; },
};
const BackTo = { set(t){ PageNav.push(t, ()=>openMyPage(), 'mypage'); }, clear(){ PageNav.clear(); } };   // 내 정보에서 연 화면 (예전 이름 그대로)
function zpCloseAll(){ PageNav.clear(); try{ ZpMy.close(); }catch(_){} try{ closeMyPage(); }catch(_){} try{ closeFeedback(); }catch(_){} try{ HomeTabs.close(); HomeSimple.toggle(false, true); }catch(_){} try{ PracticeKit.close(); }catch(_){}   /* 2026-11-12z12 내 정보·도움 요청 화면도 위 메뉴를 누르면 닫고 이동 */ try{ closeCoach(); }catch(_){} try{ closeDebateScreen(); }catch(_){} try{ StartFlow.close(); }catch(_){} }
function zpNav(where){ zpCloseAll(); navGo(where); }
/* 2026-11-13a 전체 화면 위 메뉴에도 '▶ 내 메뉴' (시안: 모든 화면 같은 머리줄) — 마이페이지·공지사항·의견 보내기·자료 안내·로그아웃 */
const ZpMy = {
  toggle(e, btn){ if(e) e.stopPropagation(); const m = btn && btn.nextElementSibling; if(!m) return; const open = m.hidden; this.close(); m.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if(open){ const rr = document.getElementById('rr-menu-item'), it = m.querySelector('.zp-my-rr'); if(it) it.hidden = !(rr && rr.style.display !== 'none'); } },   // 2026-11-13g 홈의 내 메뉴와 같은 항목 (면접 질문 남기기는 홈에서 보일 때만)
  close(){ document.querySelectorAll('.zp-my-menu').forEach(m=>{ m.hidden = true; const b = m.previousElementSibling; if(b) b.setAttribute('aria-expanded', 'false'); }); },
  go(k){ this.close(); zpCloseAll(); setTimeout(()=>{ try{ if(k === 'my') openMyPage(); else if(k === 'notice') Notice.openAll(); else if(k === 'hist') openAllHistory(); else if(k === 'rr') RealReport.openDrawer(); else if(k === 'fb') openFeedback(); else if(k === 'privacy') PrivacyPage.open(); else if(k === 'out') handleLogout(); }catch(e){ console.warn('[내 메뉴]', e); } }, 0); },
};
document.addEventListener('click', e=>{ try{ if(!e.target.closest('.zp-my')) ZpMy.close(); }catch(_){} });
/* 2026-11-13a 휴대폰 '뒤로' 버튼(밀어서 뒤로 포함): 사이트를 나가지 않고 앞에 보이는 화면의 [이전으로]·✕를 누른 것처럼.
   면접 중이면 '면접을 끝낼까요?'를 묻고, 홈에서는 '한 번 더 누르면 나가요' 안내 후 한 번 더 누르면 나감 */
const ZpBack = {
  armed: false,
  arm(){ if(this.armed || !(state.currentUser && state.currentUser.id)) return; try{ history.pushState({ zpb: 1 }, '', location.href); this.armed = true; }catch(_){} },
  vis(el){ if(!el || el.offsetParent === null) return false; const d = el.closest('details'); if(d && !d.open && !el.closest('summary')) return false; const r = el.getBoundingClientRect(); if(r.width < 2 || r.height < 2) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; },
  pick(root, test){ return [...root.querySelectorAll('button, a[onclick], [role=button]')].find(b=>this.vis(b) && test(b)); },
  run(){
    try{ if(typeof Tour !== 'undefined' && Tour.on){ endTour(); return true; } }catch(_){}
    // 열린 작은 메뉴부터 닫기
    const menus = [['#d3-user-menu', m=>m.style.display !== 'none', ()=>closeUserMenu()], ['#fl-my-menu', m=>!m.hidden, ()=>StartFlow.myMenu(false)], ['#r3-my-menu', m=>m.style.display !== 'none', ()=>toggleResultMenu()], ['#nt-panel', m=>!m.hidden, ()=>Notice.closePanel()]];
    for(const [sel, isOpen, close] of menus){ const m = document.querySelector(sel); if(m && this.vis(m) && isOpen(m)){ try{ close(); }catch(_){} return true; } }
    if(document.getElementById('sv-ov') && !document.querySelector('.zc-ov, .modal-overlay.active')){ try{ StudyHost.end(); }catch(_){} return true; }   // 2026-12-09 친구와 함께 영상에서 뒤로: '끝내기' 단추라 못 찾아 "한 번 더 누르면 나가요"만 뜨고 카메라는 켜진 채 → 통화를 끝냄
    if([...document.querySelectorAll('.zp-my-menu')].some(m=>!m.hidden)){ ZpMy.close(); return true; }
    // 화면 가운데에 보이는 층(맨 앞 창)을 찾아 그 안의 [이전으로] → [취소] → [닫기·✕] 순서로
    let el = document.elementFromPoint(innerWidth / 2, innerHeight / 2), root = null;
    while(el && el !== document.body){ const cs = getComputedStyle(el); if(cs.position === 'fixed' || el.classList.contains('screen')){ root = el; break; } el = el.parentElement; }
    root = root || document.querySelector('.screen.active') || document.body;
    const txt = b=>(b.textContent || '').trim().replace(/\s+/g, ' ');
    const ivOn = !!document.querySelector('#screen-interview.active') || document.body.classList.contains('imv-on');
    const popup = root.classList.contains('modal-overlay') && root.classList.contains('active');
    if(ivOn && !popup){ try{ openConfirmEnd(); }catch(_){} return true; }   // 면접 중: '면접을 여기서 마칠까요?' (계속하기를 누르면 이어서)
    const btn = this.pick(root, b=>txt(b) === '이전으로' || b.getAttribute('aria-label') === '이전으로')
      || this.pick(root, b=>/^←/.test(txt(b)) && !b.closest('header, nav, [class*="tnav"]'))   /* 2026-11-13c 관리자 위 메뉴의 '← 학교 관리'를 [이전으로]보다 먼저 누르던 것 */
      || this.pick(root, b=>b.dataset.zc === 'no' || txt(b) === '취소' || txt(b) === '닫기' || (ivOn && /계속하기$/.test(txt(b))))
      || this.pick(root, b=>/^(✕|×|x)$/i.test(txt(b)) || /^닫기/.test(b.getAttribute('aria-label') || '') || b.classList.contains('modal-close'));
    if(btn){ btn.click(); return true; }
    if(root.id === 'screen-admin') return false;   // 관리자 첫 화면(현황)에서는 학생 홈으로 보내지 않고 '한 번 더 누르면 나가요'
    if(root.classList.contains('screen') && root.id !== 'screen-dashboard' && root.id !== 'screen-login'){ try{ goDashboard(); }catch(_){} return true; }
    try{ const g = document.getElementById('d3-growth'), d = document.getElementById('d3-debate'); if((g && !g.hidden) || (d && !d.hidden)){ goDashboard(); setDashView('home'); return true; } }catch(_){}
    return false;
  },
  init(){
    ['pointerdown', 'keydown'].forEach(t=>document.addEventListener(t, ()=>this.arm(), true));
    window.addEventListener('popstate', ()=>{ if(!this.armed) return; this.armed = false; let did = false; try{ did = this.run(); }catch(e){ console.warn('[뒤로]', e); }
      if(did) this.arm(); else { try{ showToast('한 번 더 누르면 사이트에서 나가요.'); }catch(_){} } });
  },
};
try{ ZpBack.init(); }catch(e){ console.warn('ZpBack', e); }
/* 2026-11-13k 홈에만 있던 종(알림)을 다른 전체 화면 위 메뉴에도 — 누르면 공지·알림 화면, 새 소식 수는 홈 종과 같게 */
function zpBell(click){ const w = document.getElementById('nt-bell-wrap'), bd = document.getElementById('nt-badge'); const on = !!(w && w.style.display !== 'none'); const n = bd && !bd.hidden ? bd.textContent : '';
  return `<button type="button" class="zp-bell" onclick="${click}" aria-label="${n ? '알림 · 새 소식 ' + n + '개' : '알림'}"${on ? '' : ' hidden'}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg><i class="zp-bell-n"${n ? '' : ' hidden'}>${n}</i></button>`; }
function zpBellSync(){ const w = document.getElementById('nt-bell-wrap'), bd = document.getElementById('nt-badge'); const on = !!(w && w.style.display !== 'none'); const n = bd && !bd.hidden ? bd.textContent : '';
  document.querySelectorAll('.zp-bell').forEach(b=>{ b.hidden = !on; b.setAttribute('aria-label', n ? '알림 · 새 소식 ' + n + '개' : '알림'); const i = b.querySelector('.zp-bell-n'); if(i){ i.textContent = n; i.hidden = !n; } }); }
function zpHdr(cur){ const a = (w, t)=>`<a href="javascript:void(0)"${w === cur ? ' aria-current="page"' : ''} onclick="zpNav('${w}')">${t}</a>`;
  return `<header class="zp-hdr"><div class="zp-hdr-in"><a class="zp-brand" href="javascript:void(0)" onclick="zpNav('home')"><b>ZAVAPASS</b></a><nav class="zp-nav" aria-label="주 메뉴">${a('home','홈')}${a('hub','연습하기')}${a('growth','나의 기록')}${a('materials','내 자료')}</nav>${zpBell("ZpMy.go('notice')")}<div class="zp-my"><button type="button" class="zp-my-btn" aria-expanded="false" aria-haspopup="menu" onclick="ZpMy.toggle(event, this)">▶ 내 메뉴</button><div class="zp-my-menu" role="menu" hidden><button type="button" role="menuitem" onclick="ZpMy.go('my')">마이페이지</button><button type="button" role="menuitem" class="zp-my-rr" onclick="ZpMy.go('rr')" hidden>면접 질문 남기기</button><button type="button" role="menuitem" onclick="ZpMy.go('hist')">리포트 전체</button><button type="button" role="menuitem" onclick="ZpMy.go('notice')">공지사항</button><button type="button" role="menuitem" onclick="ZpMy.go('fb')">의견 · 문제 보내기</button><button type="button" role="menuitem" onclick="ZpMy.go('privacy')">자료·녹화 안내</button><hr><button type="button" role="menuitem" onclick="ZpMy.go('out')">로그아웃</button></div></div></div></header>`; }
function zConfirm(o){
  o = o || {};
  return new Promise(res=>{
    let ov = document.getElementById('modal-zc');
    if(!ov){ ov = document.createElement('div'); ov.className = 'modal-overlay zc-ov'; ov.id = 'modal-zc'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'zc-t'); document.body.appendChild(ov); }
    ov.innerHTML = `<div class="modal-box zc-box"><div class="modal-head"><h2 id="zc-t">${escapeHtml(o.title || '계속할까요?')}</h2>${o.desc ? `<p>${escapeHtml(o.desc)}</p>` : ''}</div><div class="modal-foot">${o.alt ? `<button type="button" class="btn btn-outline" data-zc="alt">${escapeHtml(o.alt)}</button>` : ''}<button type="button" class="btn btn-outline" data-zc="no">${escapeHtml(o.cancel || '취소')}</button><button type="button" class="btn btn-solid${o.danger ? ' zc-danger' : ''}" data-zc="yes">${escapeHtml(o.ok || '확인')}</button></div></div>`;
    // 2026-12-09 창이 밖에서 닫히면(다른 기기 접속·로그아웃) Esc 듣기가 남아 다음 Esc 한 번을 먹던 것 → 다시 열 때 앞 것을 끝내고, 닫혀 있으면 Esc를 넘김
    try{ if(ov._zcDone) ov._zcDone(false); }catch(_){}
    let fin = false;
    const done = v=>{ if(fin) return; fin = true; if(ov._zcDone === done){ ov._zcDone = null; ov.classList.remove('active'); } document.removeEventListener('keydown', key, true); res(v); };
    const key = e=>{ if(!ov.classList.contains('active')){ done(false); return; } if(e.key === 'Escape'){ e.stopPropagation(); done(false); } };
    ov._zcDone = done;
    ov.onclick = e=>{ if(e.target === ov) done(false); };
    ov.querySelector('[data-zc="yes"]').onclick = ()=>done(true);
    ov.querySelector('[data-zc="no"]').onclick = ()=>done(false);
    const alt = ov.querySelector('[data-zc="alt"]'); if(alt) alt.onclick = ()=>done('alt');
    document.addEventListener('keydown', key, true);
    ov.classList.add('active'); setTimeout(()=>{ try{ ov.querySelector('[data-zc="no"]').focus(); }catch(_){} }, 30);
  });
}
/* 열리지 않은 분야를 눌렀을 때: 도움 요청(의견 보내기) 또는 이용 가능한 연습으로 */
async function zAccess(){
  const v = await zConfirm({ title:'이 기능의 이용 권한을 확인해 주세요', desc:'아직 열리지 않은 분야예요. 학교 담당자에게 문의하거나 이용 가능한 연습으로 돌아갈 수 있어요.', ok:'이용 가능한 연습으로', cancel:'닫기', alt:'도움 요청' });
  if(v === 'alt'){ try{ openFeedback(); }catch(_){} return; }
  if(v === true){ const sc = document.querySelector('.screen.active'); if(!(sc && sc.id === 'screen-dashboard')){ try{ goDashboard(); }catch(_){} } }
}
function showToast(msg, kind){
  if(/실패|오류/.test(msg) && !/보내기 실패|저장 실패|삭제 실패/.test(msg) && typeof Feedback !== 'undefined' && !(state.currentUser && state.currentUser.isAdmin)) Feedback.auto('기능 실패', msg);
  const c=document.getElementById('toast-container');
  if(!c) return;
  // 같은 문구가 이미 떠 있으면 다시 띄우지 않고, 한 번에 최대 3개까지만 보여 줌
  for(const old of c.querySelectorAll('.toast')){ const m0 = old.querySelector('.toast-msg'); if(m0 && m0.textContent === msg && !old.classList.contains('out')) return; }
  { const live = [...c.querySelectorAll('.toast:not(.out)')]; while(live.length >= 2){ const o = live.shift(); o.classList.add('out'); setTimeout(()=>o.remove(), 260); } }
  const t=document.createElement('div');
  const k = kind || (/실패|오류|못했|않아요|없어요|차단|만료|종료되어|맞지 않아요|불가/.test(msg) ? 'warn' : /완료|저장되었|성공|부여|열렸|되었어요|했어요/.test(msg) ? 'ok' : 'info');
  t.className='toast '+k;
  const ic = k==='ok' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>'
          : k==='warn' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v5M12 16h.01"/><path d="M10.3 3.9L2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  t.innerHTML = '<span class="toast-ic">'+ic+'</span><span class="toast-msg"></span>';
  t.querySelector('.toast-msg').textContent = msg;
  t.dataset.t = String(Date.now());
  t.setAttribute('role', k==='warn' ? 'alert' : 'status');
  const close = ()=>{ if(t.classList.contains('out')) return; t.classList.add('out'); setTimeout(()=>t.remove(), 260); };
  t.addEventListener('click', close);   // 눌러서 바로 닫기
  c.appendChild(t);
  // 긴 안내는 끝까지 읽을 수 있게 글자 수에 맞춰 더 오래 보여 줌 (3.5~9초)
  setTimeout(close, Math.max(3500, Math.min(9000, 2200 + String(msg).length * 55)));
}
/* 창(모달·더보기)이 열려 있는 동안 뒤 화면 스크롤 잠금 — 휴대폰에서 창 안을 밀면 뒤 화면이 움직이던 문제 (2026-10-12)
   body를 position:fixed로 고정하고 닫힐 때 원래 스크롤 위치로 되돌림 (아이폰 사파리는 overflow:hidden만으로는 안 막힘) */
const ScrollLock = {
  locked:false, y:0,
  anyOpen(){ return !!document.querySelector('.modal-overlay.active') || !!(document.getElementById('more-sheet') && !document.getElementById('more-sheet').hidden); },
  sync(){
    const want = this.anyOpen();
    if(want && !this.locked){
      this.y = window.scrollY || window.pageYOffset || 0;
      document.body.style.top = (-this.y) + 'px';
      document.body.classList.add('scroll-locked'); this.locked = true;
    }else if(!want && this.locked){
      document.body.classList.remove('scroll-locked'); document.body.style.top = '';
      this.locked = false;
      // 창이 닫히면서 화면이 바뀌었으면(showScreen이 맨 위로 올림) 그대로 두고, 같은 화면이면 원래 위치로
      if(!this._jumped) window.scrollTo(0, this.y);
      this._jumped = false;
    }
  },
  init(){
    const mo = new MutationObserver(()=>this.sync());
    const watch = ()=>{ document.querySelectorAll('.modal-overlay, #more-sheet').forEach(el=>{ if(!el._slWatched){ el._slWatched = true; mo.observe(el, { attributes:true, attributeFilter:['class','hidden'] }); } }); };
    watch();
    new MutationObserver(watch).observe(document.body, { childList:true });
  },
};
function showScreen(id){
  try{ if(typeof IvVoice !== 'undefined') IvVoice.closeDrawer(); }catch(_){}   // 2026-11-03m 목소리 설정 창은 body에 붙어 있어서 화면을 바꾸면 닫음
  // 승인 대기 계정은 로그인 화면과 승인 대기 화면만 (2026-10-15)
  // 2026-10-16a: 이용 기간이 끝난 계정도 같은 화면(기간 종료 모드: 실제 면접 질문 남기기·결과 알려 주기만)
  if(id !== 'screen-login' && typeof isPendingUser === 'function' && (isPendingUser() || isClosedExpired())){ id = 'screen-pending'; try{ renderPendingScreen(); }catch(_){} }
  if(typeof ScrollLock !== 'undefined' && ScrollLock.locked){ ScrollLock._jumped = true; ScrollLock.y = 0; }
  // 화면이 바뀌면 이전 화면에서 띄운 안내(1초 넘게 지난 것)는 정리 — 새 화면 내용을 가리지 않게
  try{ const now = Date.now(); document.querySelectorAll('#toast-container .toast').forEach(t=>{ if(now - (+t.dataset.t||0) > 1000 && !t.classList.contains('out')){ t.classList.add('out'); setTimeout(()=>t.remove(), 260); } }); }catch(_){}
  try{ if(id !== 'screen-result' && typeof AnswerAudio !== 'undefined') AnswerAudio.stop(); }catch(_){}
  try{ if(id !== 'screen-dashboard' && typeof Tour !== 'undefined' && Tour.on){ Tour.on = false; const t = document.getElementById('tour'); if(t) t.hidden = true; document.body.classList.remove('tour-on'); } }catch(_){}
  if(id !== 'screen-practice'){ try{ PracticeTrack.end(id === 'screen-dashboard' ? 'home' : 'other'); }catch(_){} }   // 2026-10-21a 질문 준비 방문 마무리
  try{ PracticeGuard.set(id === 'screen-practice'); }catch(_){}   // 2026-10-21p 질문 준비 화면 보호
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0,0);
  paintAdminId();
  try{ document.body.classList.toggle('is-admin-ui', !!(state.currentUser && state.currentUser.isAdmin)); }catch(_){}   // 2026-10-20o 관리자: 면접 연습·리포트·내 성장 메뉴 숨김
  try{ AdminFb.refresh(); }catch(_){}
  try{ setTimeout(()=>AppUpdate.maybeShow(), 300); }catch(_){}
  // 2026-11-12 관리자 계정도 학생 화면(홈 등)에서는 '의견·문제 보내기'·'사용 안내'를 보이게 (관리자 화면에서는 숨김 그대로)
  const fab = document.getElementById('fb-fab'); if(fab) fab.style.display = (state.currentUser && id !== 'screen-login' && id !== 'screen-admin') ? '' : 'none';
  const hfab = document.getElementById('help-fab'); if(hfab) hfab.style.display = (state.currentUser && id === 'screen-dashboard') ? '' : 'none';
  document.body.classList.toggle('fab-compact', id === 'screen-interview');
  try{ if(typeof MicStream !== 'undefined'){ if(id === 'screen-login') MicStream.close(); else MicStream.setHold(id === 'screen-interview'); } }catch(_){}
  try{ if(id !== 'screen-interview') closeMoreSheet(); }catch(_){}
  try{ if(typeof ScreenKeep !== 'undefined'){ if(id === 'screen-interview') ScreenKeep.on(); else ScreenKeep.off(); } }catch(_){}
  if(id === 'screen-result' && state.currentUser){ const av = document.getElementById('r3-avatar'); if(av){ av.textContent = (state.currentUser.name||'?').slice(0,1); av.title = state.currentUser.name || ''; } }
  document.body.classList.toggle('v3-ui', id === 'screen-login' || id === 'screen-pending' || id === 'screen-dashboard' || id === 'screen-admin' || id === 'screen-practice' || id === 'screen-result' || (id === 'screen-interview' && (state.interviewMode === 'rehearsal' || state.interviewMode === 'dialog')));
}
/** 2026-10-20d: 관리자 화면 — 면접자 아이디(로그인 이메일)를 붙여 둠 (DB admin_user_emails, 관리자만 결과 받음) */
async function attachAdminEmails(list){
  try{ const { data, error } = await sbAll(()=>sb.rpc('admin_user_emails').order('id'));   /* 2026-12-02 1,000명 넘어도 끝까지 */ if(error) throw error; const m = {}; (data||[]).forEach(r=>{ m[r.id] = r.email; }); (list||[]).forEach(u=>{ if(m[u.id]) u.email = m[u.id]; }); }
  catch(e){ console.warn('[면접자 아이디 불러오기 실패]', e.message||e); }
}
/** 2026-10-20c: 관리자 계정이면 모든 머리줄의 이름 아래에 아이디(로그인 이메일)를 표시 */


/* 2026-10-22c 관리자 홈 '면접자 현황'의 '지금 접속'을 30초마다 다시 셈 (예전엔 홈을 열 때 한 번만 세서, 그 뒤에 들어온 사람이 안 보였음)
   - 면접자 수는 예전 결정대로 직원·관리자를 빼고 셈. 직원이 접속해 있으면 '직원 n명 별도'로 따로 보여 줌 */
const AdminHomeLive = {
  t:null, sIds:null, staffIds:null,
  cell(n, label){
    const v = n==null ? '<span class="as-k muted">–</span>' : `<span class="as-k">${n}</span><span class="as-u">명</span>`;
    return `<p>${n?'<i class="as-dot"></i>':''}${label}</p><div>${v}</div>`;
  },
  start(sIds, staffIds){ this.sIds = sIds; this.staffIds = staffIds; clearInterval(this.t); this.t = setInterval(()=>this.tick(), 30000); },
  stop(){ clearInterval(this.t); this.t = null; },
  async tick(){
    const el = document.getElementById('as-online'); const sc = document.querySelector('.screen.active');
    if(!el || !sc || sc.id !== 'screen-dashboard' || !(state.currentUser && state.currentUser.isAdmin)){ this.stop(); return; }
    if(document.visibilityState !== 'visible') return;
    try{
      const r = await sbAll(()=>sb.from('user_presence').select('user_id,screen,updated_at').order('user_id')); if(r.error || !r.data) return;
      const now = Date.now(); const on = x=>x.screen!=='offline' && now - new Date(x.updated_at).getTime() < 90000;
      const n = r.data.filter(x=>this.sIds.has(x.user_id) && on(x)).length, sn = r.data.filter(x=>this.staffIds.has(x.user_id) && on(x)).length;
      el.className = n ? 'live' : ''; el.innerHTML = this.cell(n, '면접자 접속');
      const es = document.getElementById('as-online-staff'); if(es){ es.className = sn ? 'live staff' : 'staff'; es.innerHTML = this.cell(sn, '직원·관리자 접속'); }
    }catch(_){}
  },
};
/* 관리자 머리줄 '의견·문제' 버튼 (2026-10-20n): 새 글 수를 숫자로 보여 주고 누르면 바로 의견·문제 화면
   (예전에는 이름 메뉴나 현황 → 의견·문제로 들어가야 해서 놓치기 쉬웠음) */
const AdminFb = {
  n:null, t:0,
  async refresh(force){
    if(!state.currentUser || !state.currentUser.isAdmin){ this.paint(); return; }
    this.paint();
    if(!force && this.n !== null && Date.now() - this.t < 20000) return;
    this.t = Date.now();
    try{ const r = await sb.from('feedback').select('id,status,auto,message').eq('status', '새 글').limit(500); if(!r.error) this.n = (r.data||[]).filter(fbAlert).length; }catch(_){}
    this.paint();
  },
  set(n){ this.n = n; this.t = Date.now(); this.paint(); },
  go(){
    try{ ['closeUserMenu','closeAdminUserMenu','closePracticeUserMenu','closeRh3UserMenu'].forEach(f=>{ if(typeof window[f] === 'function') window[f](); }); }catch(_){}
    if(typeof School !== 'undefined' && School.isOn()){ School.open('talk'); return; }   // 2026-11-03d 대학: 학교 관리 화면의 의견·공지로
    const sc = document.querySelector('.screen.active');
    if(sc && sc.id === 'screen-admin') showAdminView('feedback'); else openAdminScreen('feedback');
  },
  paint(){
    const isAdm = !!(state.currentUser && state.currentUser.isAdmin);
    const n = this.n || 0;
    document.querySelectorAll('.d3-user').forEach(box=>{
      let b = box.querySelector('.adm-fb-btn');
      if(!isAdm){ if(b) b.remove(); return; }
      if(!b){
        b = document.createElement('button'); b.type = 'button'; b.className = 'adm-fb-btn';
        b.onclick = (e)=>{ e.stopPropagation(); AdminFb.go(); };
        b.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg><span class="adm-fb-lbl">받은 의견</span><span class="adm-fb-badge" hidden></span>';
        box.insertBefore(b, box.firstChild);
      }
      const bd = b.querySelector('.adm-fb-badge'); bd.textContent = n > 99 ? '99+' : String(n); bd.hidden = !n;
      b.classList.toggle('has-new', !!n);
      b.title = n ? `학생이 보낸 새 의견·문제 ${n}건 · 눌러서 보기` : '학생이 보낸 의견·문제 보기';
      b.setAttribute('aria-label', b.title);
    });
  },
};
function paintAdminId(){
  try{
    const u = state.currentUser, show = !!(u && u.isAdmin && u.email);
    document.querySelectorAll('.d3-user-btn').forEach(btn=>{
      const nm = btn.querySelector('.d3-user-name'); if(!nm) return;
      let meta = btn.querySelector('.d3-user-meta'), idEl = btn.querySelector('.d3-user-id');
      if(show){
        if(!meta){ meta = document.createElement('span'); meta.className = 'd3-user-meta'; nm.parentNode.insertBefore(meta, nm); meta.appendChild(nm); }
        if(!idEl){ idEl = document.createElement('span'); idEl.className = 'd3-user-id'; meta.appendChild(idEl); }
        idEl.textContent = u.email; btn.title = u.email; btn.classList.add('has-id');
      }else if(idEl){ idEl.remove(); btn.classList.remove('has-id'); btn.removeAttribute('title'); }
    });
  }catch(_){}
}
function svg(name){
  return `<svg class="ic-duo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
}

/* ---------------- 인증 오류 문구 한국어화 ---------------- */
/** Supabase Auth 영문 오류를 수강생이 이해할 수 있는 안내로 바꿈. 모르는 오류는 원문을 덧붙여 원인 파악이 가능하게 둠 */
function authErrorMessage(err, ctx){
  const m = String((err && err.message) || err || '').trim();
  const t = m.toLowerCase();
  if(/already (been )?registered|already exists|user_already_exists|email_exists/.test(t)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if(/invalid login credentials|invalid_credentials|invalid grant/.test(t)) return '이메일 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.';
  if(/email not confirmed|email_not_confirmed/.test(t)) return '이메일 확인이 아직 안 됐어요. 가입할 때 받은 메일의 확인 링크를 누른 뒤 다시 로그인해 주세요. (메일이 없으면 스팸함도 봐 주세요)';   // 2026-12-02 '관리자에게 문의'로만 나와 원인을 알 수 없었음
  if(/known to be weak|easy to guess|pwned|leaked/.test(t)) return '흔히 쓰이거나 유출된 적이 있는 비밀번호라 쓸 수 없어요. 다른 비밀번호로 정해 주세요.';   // 2026-10-22v 유출 비밀번호 차단
  if(/password should|weak_password|password is too/.test(t)) return '비밀번호는 영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요.';
  if(/unable to validate email|invalid email|email address .*invalid|validation_failed/.test(t)) return '이메일 형식이 올바르지 않아요. 예: name@example.com';
  if(/rate limit|too many requests|over_.*_rate_limit|429/.test(t)) return '요청이 너무 많아 잠시 막혔어요. 1분 뒤에 다시 시도해 주세요.';
  if(/signups not allowed|signup_disabled/.test(t)) return '지금은 회원가입이 닫혀 있어요. 관리자에게 문의해 주세요.';
  if(/user not found|user_not_found/.test(t)) return '등록되지 않은 이메일이에요. 회원가입을 먼저 해 주세요.';
  if(/failed to fetch|network|load failed|fetch/.test(t)) return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  if(!m) return (ctx==='signup' ? '회원가입' : '로그인')+'에 실패했어요. 잠시 후 다시 시도해 주세요.';
  return (ctx==='signup' ? '회원가입' : '로그인')+'에 실패했어요. ('+m+')';
}
const ACCESS_EXPIRED_MSG = '이용 기간이 끝나 로그인할 수 없어요. 면접 준비가 다시 필요하면 관리자에게 문의해 주세요.';
/** 로그인·세션 복원 시 이용 기간이 지난 수강생은 바로 로그아웃 (관리자는 예외) */
async function rejectIfExpired(profile, authUser){
  if(profile.is_admin || !accessInfo(profile.access_until).expired) return false;
  // 2026-10-16a: 분야를 받았던 사람은 '기간 종료' 화면으로 (연습은 막고, 실제 면접 질문 남기기·결과 알려 주기만)
  if(authUser){   // 2026-10-23e: 분야가 비어 있는 기간 종료 계정도 로그아웃하지 않고 '기간 종료' 화면으로
    userScopeReset(authUser.id);
    state.currentUser = { id: authUser.id, email: authUser.email, name: profile.name, note: profile.note, pledgeAt: profile.report_pledge_at || null, isAdmin:false, allowed: profile.allowed_fields || [],
      status: profile.status || '', phone: profile.phone || '', accessUntil: profile.access_until || null, aiOverride: null };
    state.username = profile.name;
    showScreen('screen-pending');
    try{ Activity.log('expired_enter'); }catch(_){}
    try{ startAccessWatch(); }catch(_){}   // 2026-10-23a: 새 분야가 승인되면 1분 안에 자동으로 홈으로
    return true;
  }
  try{ await sb.auth.signOut(); }catch(e){}
  state.currentUser = null;
  showScreen('screen-login');
  showToast(ACCESS_EXPIRED_MSG);
  return true;
}
/* ---------- 임시 비밀번호 → 새 비밀번호 한 번 정하기 (2026-10-07 · step9) ----------
   관리자가 만든 임시 비밀번호로 로그인하면(profiles.must_change_password) 닫을 수 없는 창을 띄움.
   저장: auth.updateUser → rpc password_changed() (표시 해제). 그 뒤 변경은 다시 관리자만.
   비밀번호는 화면 메모리에서 비교용으로만 잠깐 쓰고 어디에도 저장하지 않음. */
let _npTempPw = '';
function maybeForceNewPassword(profile, typedPw, weak){
  if(!profile || !(profile.must_change_password || weak)) return false;
  _npTempPw = typedPw || '';
  const m = document.getElementById('modal-newpw'); if(!m) return false;
  // 2026-10-22v: 로그인한 비밀번호가 유출 목록에 있으면(Supabase 유출 비밀번호 차단) 같은 창으로 새 비밀번호를 정하게 함
  { const T = weak && !profile.must_change_password;
    const set = (sel, txt)=>{ const el = m.querySelector(sel); if(!el) return; if(el.dataset.orig == null) el.dataset.orig = el.textContent; el.textContent = T ? txt : el.dataset.orig; };
    set('.np-badge', '지금 비밀번호는 유출된 적이 있는 비밀번호예요');
    set('#np-title', '안전한 새 비밀번호로 바꿔 주세요');
    set('.modal-head p', '다른 사이트에서 유출된 비밀번호 목록에 같은 비밀번호가 있어요. 내 계정을 지키려면 새 비밀번호로 바꿔 주세요. 그 뒤에 다시 바꿀 때는 관리자에게 말씀해 주세요.');
    set('#np-rules [data-rule="diff"]', '지금 비밀번호와 다름'); }
  ['np-pw','np-pw2'].forEach(id=>{ const el=document.getElementById(id); if(el){ el.value=''; el.type='password'; } });
  { const e=document.getElementById('np-eye'); if(e){ e.classList.remove('on'); e.setAttribute('aria-label','비밀번호 표시'); } }
  validateNewPw();
  m.classList.add('active');
  setTimeout(()=>{ const el=document.getElementById('np-pw'); if(el) el.focus(); }, 60);
  return true;
}
function newPwRules(v){
  return { len: v.length>=8, alpha: /[A-Za-z]/.test(v), digit: /[0-9]/.test(v), diff: !!v && (!_npTempPw || v!==_npTempPw) };
}
function validateNewPw(){
  const v = (document.getElementById('np-pw')||{}).value || '';
  const v2 = (document.getElementById('np-pw2')||{}).value || '';
  const r = newPwRules(v);
  document.querySelectorAll('#np-rules [data-rule]').forEach(el=>{ el.classList.toggle('ok', !!v && r[el.dataset.rule]); el.classList.toggle('bad', !!v && !r[el.dataset.rule]); });
  const allOk = r.len && r.alpha && r.digit && r.diff;
  const err = document.getElementById('np-err');
  if(err) err.textContent = (v2 && v !== v2) ? '두 비밀번호가 서로 달라요.' : '';
  const btn = document.getElementById('np-save'); if(btn) btn.disabled = !(allOk && v2 && v===v2);
  return allOk && v2 && v===v2;
}
function toggleNewPwVisible(){
  const show = document.getElementById('np-pw').type === 'password';
  ['np-pw','np-pw2'].forEach(id=>{ document.getElementById(id).type = show ? 'text' : 'password'; });
  { const e = document.getElementById('np-eye'); e.classList.toggle('on', show); e.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 표시'); }
}
async function submitNewPw(){
  if(!validateNewPw()) return;
  const v = document.getElementById('np-pw').value;
  const btn = document.getElementById('np-save'), err = document.getElementById('np-err');
  btn.disabled = true; btn.textContent = '저장 중…'; err.textContent = '';
  try{
    const { error } = await sb.auth.updateUser({ password: v });
    if(error){
      const t = String(error.message||'').toLowerCase();
      if(/same_password|should be different|different from the old/.test(t)) throw new Error('임시 비밀번호와 다른 비밀번호를 정해 주세요.');
      if(/known to be weak|easy to guess|pwned|leaked/.test(t)) throw new Error('흔히 쓰이거나 유출된 적이 있는 비밀번호예요. 다른 비밀번호로 정해 주세요.');
      if(/weak_password|password should|too short|password is too/.test(t)) throw new Error('너무 쉬운 비밀번호예요. 영문·숫자를 섞어 8자 이상으로 정해 주세요.');
      if(/reauthenticat/.test(t)) throw new Error('보안 확인이 필요해요. 로그아웃 후 임시 비밀번호로 다시 로그인해 주세요.');
      if(/failed to fetch|network/.test(t)) throw new Error('인터넷 연결을 확인한 뒤 다시 시도해 주세요.');
      throw new Error('비밀번호를 바꾸지 못했어요. ('+error.message+')');
    }
    const { error: rpcErr } = await sb.rpc('password_changed');
    if(rpcErr) console.warn('password_changed rpc', rpcErr);
    _npTempPw = '';
    ['np-pw','np-pw2'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
    document.getElementById('modal-newpw').classList.remove('active');
    try{ Activity.log('password_changed'); }catch(_){}
    showToast('새 비밀번호로 바뀌었어요. 다음 로그인부터 이 비밀번호를 쓰세요.');
    maybeOpenDemoFromUrl(); maybeStartTour();
  }catch(e){
    err.textContent = e.message || String(e);
  }finally{
    btn.textContent = '새 비밀번호로 저장'; validateNewPw();
  }
}
async function newPwLogout(){
  _npTempPw = '';
  document.getElementById('modal-newpw').classList.remove('active');
  await handleLogout();
}
/** 로그인 중에 기간이 지나면(자정 경과 등) 1분 안에 자동 로그아웃 */
let accessWatchTimer = null;
/* ---------------- 승인 대기 (2026-10-15) ----------------
 * 관리자가 연습 분야(allowed_fields)를 하나도 열어 주지 않은 수강생은 로그인 후 "승인 대기" 화면만 봄.
 * 홈·면접·자기소개 코치·내 성장·사용 안내는 막고, 할 수 있는 것은 승인 확인 / 서류 미리 올리기 / 의견 보내기 / 로그아웃.
 * AI 기능 서버(followup-question·grade-answer·set-review·intro-coach·speak-text)도 같은 기준으로 요청을 거절함. */
/* 2026-11-09c 대학: '승인 대기' 화면을 쓰지 않음 — 분야가 모두 잠긴 학생도 홈으로 가고, 분야를 누르면 취업진로지원센터 문의 안내 */
function isPendingUser(u){ if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS) return false; u = u || state.currentUser; return !!(u && !u.isAdmin && !(u.role === 'staff' || u.role === 'dept') && !((u.allowed || []).filter(Boolean).length)); }
// 2026-10-23e: 분야가 비어 있어도(관리자가 분야를 뺀 경우) 기간이 지났으면 같은 '기간 종료' 화면(새 분야 승인 요청 포함)으로
function isClosedExpired(u){ u = u || state.currentUser; return !!(u && !u.isAdmin && isAccessExpired(u)); }
function renderPendingScreen(){
  const u = state.currentUser || {};
  const closed = isClosedExpired(u);
  const w = document.getElementById('pd-wait'), c = document.getElementById('pd-closed');
  if(w) w.hidden = closed; if(c) c.hidden = !closed;
  { const sc = document.getElementById('screen-pending'); if(sc) sc.classList.toggle('pd-locked', closed); const ln = document.getElementById('lb-name'); if(ln) ln.textContent = u.name || '회원'; }
  const n = document.getElementById('pd-name'); if(n) n.textContent = u.name || '회원';
  const cn = document.getElementById('pd-c-name'); if(cn) cn.textContent = u.name || '회원';
  if(closed){ try{ RealReport.renderClosed(); }catch(_){} try{ Rejoin.load().then(()=>Rejoin.render()); }catch(_){} }
  else { try{ Approval.load().then(()=>Approval.render()); }catch(_){} }
  if(!KAKAO_CHANNEL_URL){ const k = document.getElementById('pd-kakao'); if(k) k.textContent = '담당자에게 따로 알리기'; }
}
/** 카카오톡 채널로 승인 요청 (주소가 없으면 의견 보내기 창) */
function pendingKakao(){
  try{ Activity.log('pending_kakao'); }catch(_){}
  /* 2026-10-26h: 보낼 내용을 먼저 복사해 두고 채널을 엶 → 채팅창에 붙여 넣기만 하면 됨 (버튼 하나로) */
  const text = pendingRequestText(); let ok = false;
  try{ if(navigator.clipboard && window.isSecureContext){ navigator.clipboard.writeText(text).catch(()=>{}); ok = true; } }catch(_){}
  if(!ok){ try{ const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); }catch(_){} }
  openKakaoChannel();
  if(ok) showToast('보낼 내용을 복사해 뒀어요. 카카오톡 채팅창에 붙여 넣어 주세요.');
}
function pendingRequestText(){
  const u = state.currentUser || {};
  const note = String(u.note || '').trim();
  const fsel = document.getElementById('pd-ap-field'), fv = fsel && fsel.value ? rrFieldName(fsel.value) : '';
  return ['[ZAVAPASS 면접 연습 승인 요청]', `이름: ${u.name || ''}`, `가입 이메일: ${u.email || ''}`,
          `서류 합격 분야: ${fv || (note && !/서류 결과 확인 중/.test(note) ? note : '(여기에 적어 주세요)')}`].join('\n');
}
async function copyPendingRequest(){
  const text = pendingRequestText(), hint = document.getElementById('pd-copy-hint');
  let ok = false;
  try{ if(navigator.clipboard && window.isSecureContext){ await navigator.clipboard.writeText(text); ok = true; } }catch(_){}
  if(!ok){ try{ const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); }catch(_){} }
  if(hint){ hint.className = 'pd-copy-hint' + (ok ? ' ok' : ''); hint.textContent = ok ? '복사했어요. 카카오톡 채팅창에 붙여 넣어 주세요.' : '복사가 안 되는 환경이에요. 이름·이메일·합격 기관을 직접 적어 보내 주세요.'; }
  showToast(ok ? '보낼 내용을 복사했어요' : '복사하지 못했어요. 직접 적어 보내 주세요', ok ? undefined : 'warn');
}
let _pendingChecking = false;
async function checkPendingApproval(manual){
  if(!state.currentUser || _pendingChecking) return false;
  _pendingChecking = true;
  const btn = document.getElementById('pd-check'), note = document.getElementById('pd-note');
  if(manual && btn){ btn.disabled = true; btn.textContent = '확인하는 중…'; }
  try{
    const { data: p, error } = await sb.from('profiles').select('allowed_fields, access_until, status, is_admin, note').eq('id', state.currentUser.id).single();
    if(error || !p) throw error || new Error('no profile');
    Object.assign(state.currentUser, { allowed: p.allowed_fields || [], accessUntil: p.access_until || null, status: p.status || state.currentUser.status, isAdmin: !!p.is_admin });
    if(isAccessExpired(state.currentUser)){ if(isClosedExpired()){ showScreen('screen-pending'); return false; } await handleLogout({ quiet:true }); showToast(ACCESS_EXPIRED_MSG); return false; }   // 2026-12-07 알림 하나만
    if(!isPendingUser()){
      showToast('연습이 열렸어요. 이제 면접 연습을 시작할 수 있어요.');
      try{ Activity.log('approved_enter'); }catch(_){}
      await renderDashboard(); showScreen('screen-dashboard');
      try{ Activity.setPresence('dashboard'); }catch(_){}
      setTimeout(()=>{ try{ maybeStartTour(); }catch(_){} }, 400);
      return true;
    }
    if(manual && note){ note.className = 'pd-note'; note.textContent = '아직 확인 중이에요. 담당자가 분야를 열어 주면 이 화면이 자동으로 바뀌어요.'; }
    return false;
  }catch(e){
    if(manual) showToast('지금은 확인하지 못했어요. 잠시 후 다시 눌러 주세요.', 'warn');
    return false;
  }finally{
    _pendingChecking = false;
    if(btn){ btn.disabled = false; btn.textContent = '승인됐는지 확인하기'; }
  }
}
function startAccessWatch(){
  if(accessWatchTimer) clearInterval(accessWatchTimer);
  accessWatchTimer = setInterval(async ()=>{
    if(state.currentUser && (isPendingUser() || isClosedExpired()) && document.getElementById('screen-pending').classList.contains('active')){ checkPendingApproval(false); return; }   // 승인되면 자동으로 홈으로 (2026-10-23a: 기간 끝난 사람의 새 분야 승인도)
    if(!state.currentUser || !isAccessExpired(state.currentUser)) return;
    if(typeof interviewInProgress === 'function' && interviewInProgress()) return;   // 진행 중인 면접은 끝까지
    clearInterval(accessWatchTimer); accessWatchTimer = null;
    if(isClosedExpired()){ document.querySelectorAll('.modal-overlay.active').forEach(m=>m.classList.remove('active')); showScreen('screen-pending'); showToast('이용 기간이 끝나 면접 연습이 닫혔어요.'); return; }
    await handleLogout({ quiet:true });   // 2026-12-07 '로그아웃했어요'와 기간 만료 안내가 겹치던 것 → 하나만
    showToast(ACCESS_EXPIRED_MSG);
  }, 60000);
}

