// ZAVAPASS 앱 코드 02/17 — 로그인 · 시작 전 점검 · 개인정보 안내 · 한 계정 한 기기 · 승인 증빙·요청 · 면접 후기 · 베타 평가 · 사용 후기
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- login ---------------- */
/* 2026-12-01 로그인은 이메일만 씀 (학번 로그인 없앰). LoginId는 다른 곳에서 부르는 이름을 그대로 두려고 남김 */
const LoginHelp = {
  open(){ const p = document.getElementById('lh-page'); if(!p) return; p.hidden = false; p.scrollTop = 0; const b = p.querySelector('.lh-prev'); if(b) setTimeout(()=>b.focus(), 30); },
  close(){ const p = document.getElementById('lh-page'); if(p) p.hidden = true; const i = document.getElementById('login-id'); if(i) i.focus(); }
};
document.addEventListener('keydown', e=>{ if(e.key === 'Escape'){ const p = document.getElementById('lh-page'); if(p && !p.hidden) LoginHelp.close(); } });
const LoginId = {
  emailMode: true,
  /** 입력값 → 로그인 계정(이메일). 이메일 형식이 아니면 null */
  toEmail(v){ v = String(v||'').trim().toLowerCase(); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? v : null; },
  /** 로그인 계정 → 화면에 보일 아이디 (이메일 그대로) */
  label(email){ return String(email||''); },
  set(){},
  toggle(){}
};
/* 로그인 이메일 기억하기 (이 브라우저에만 저장, 비밀번호는 저장하지 않음) */
const REMEMBER_KEY = 'stenotalk_remember_email';
function loadRememberedEmail(){
  try{
    const v = localStorage.getItem(REMEMBER_KEY);
    const box = document.getElementById('login-remember'), input = document.getElementById('login-id');
    if(v && v.includes('@') && input && !input.value){ input.value = v; if(box) box.checked = true; const pw=document.getElementById('login-pw'); if(pw) setTimeout(()=>{ try{ pw.focus(); }catch(e){} }, 50); }
    else if(box && localStorage.getItem(REMEMBER_KEY+'_off')==='1'){ box.checked = false; }
  }catch(e){}
}
function saveRememberedEmail(email){
  try{
    const box = document.getElementById('login-remember');
    if(box && box.checked){ localStorage.setItem(REMEMBER_KEY, email); localStorage.removeItem(REMEMBER_KEY+'_off'); }
    else { localStorage.removeItem(REMEMBER_KEY); localStorage.setItem(REMEMBER_KEY+'_off','1'); }
  }catch(e){}
}
if(document.querySelector('#screen-login.screen.active')) document.body.classList.add('v3-ui');
try{ renderLoginBrowserBanner(); }catch(e){}
/* ---------------- 시작 전 점검 (브라우저·마이크·소리) · 2026-10-06 ---------------- */
/* 2026-10-28b UA → 기기·브라우저 이름. 아이폰·아이패드의 크롬(CriOS)·파이어폭스(FxiOS)·엣지(EdgiOS) UA에도 'Safari/' 글자가 들어 있어
   예전에는 사파리로 잘못 적혔음 → 앱 표시(CriOS 등)를 먼저 봄. iosOther = 아이폰·아이패드인데 사파리가 아님(음성 인식이 안 됨) */
function uaLabel(ua){
  ua = String(ua || '');
  const ipad = /iPad/.test(ua), iphone = /iPhone|iPod/.test(ua), ios = ipad || iphone;
  const android = /Android/.test(ua), aTab = android && !/Mobile/.test(ua);
  const device = ipad ? '아이패드' : iphone ? '아이폰' : aTab ? '안드로이드 태블릿' : android ? '안드로이드 휴대폰' : /Windows/.test(ua) ? 'Windows PC' : /Macintosh/.test(ua) ? 'Mac' : '';
  const inApp = /KAKAOTALK/i.test(ua) ? '카카오톡' : /NAVER\(inapp|NAVER\//i.test(ua) ? '네이버' : /Instagram/i.test(ua) ? '인스타그램' : /FBAN|FBAV/i.test(ua) ? '페이스북' : /Line\//i.test(ua) ? '라인' : /DaumApps|Daum\//i.test(ua) ? '다음' : '';
  const browser = inApp ? inApp + ' 앱 안' : /CriOS\//.test(ua) ? 'Chrome' : /FxiOS\//.test(ua) ? 'Firefox' : /EdgiOS\/|EdgA\/|Edg\//.test(ua) ? 'Edge'
    : /Whale\//.test(ua) ? '웨일' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '기타';
  return { device, browser, ios, iosOther: ios && browser !== 'Safari', inApp, label: device ? device + ' · ' + browser : browser };
}
function browserInfo(){
  const ua = navigator.userAgent || '';
  const inApp = /KAKAOTALK/i.test(ua) ? '카카오톡' : /NAVER\(inapp|NAVER\/|inapp; search/i.test(ua) ? '네이버' : /Instagram/i.test(ua) ? '인스타그램' : /FBAN|FBAV/i.test(ua) ? '페이스북' : /Line\//i.test(ua) ? '라인' : /DaumApps|Daum\//i.test(ua) ? '다음' : '';
  const mobile = /Mobi|Android|iPhone|iPad/i.test(ua);
  const name = /Edg\//.test(ua) ? '엣지' : /Whale\//.test(ua) ? '웨일' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /OPR\//.test(ua) ? '오페라' : /Chrome\//.test(ua) ? '크롬' : /Firefox\//.test(ua) ? '파이어폭스' : /Safari\//.test(ua) ? '사파리' : '알 수 없는 브라우저';
  const speech = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  let level = 'ok', text = '';
  const ul = uaLabel(ua); const iosApple = ul.ios || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if(!inApp && ul.ios && ul.iosOther){ return { name: ul.browser === 'Chrome' ? '크롬' : ul.browser, inApp, mobile, speech:false, level:'bad', text:`${ul.device}의 ${ul.browser === 'Chrome' ? '크롬' : ul.browser}에서는 음성 인식이 되지 않아요. 사파리로 열어 주세요. (주소: ${location.host}${location.pathname})` }; }
  if(inApp){ level = 'bad'; text = `${inApp} 앱 안에서 열린 창이에요. 마이크와 음성 인식이 막혀 있어요. 오른쪽 위 ⋮(또는 공유 버튼) → "다른 브라우저로 열기"를 눌러 크롬이나 사파리로 열어 주세요.`; }
  else if(!speech && typeof ServerStt !== 'undefined' && ServerStt.ok()){ level = 'warn'; text = `${josa(name,'이에요/예요')}. 말한 답변을 서버에서 글자로 바꿔요. 글자가 몇 초 늦게 나올 수 있어요. 크롬이나 엣지에서는 바로바로 나와요.`; }   // 2026-11-17 서버 음성 인식
  else if(!speech){ level = 'bad'; text = `${josa(name,'은/는')} 실시간 음성 인식을 지원하지 않아요. 크롬 또는 엣지로 열어 주세요.`; }
  else if((name==='웨일' || name==='오페라' || name==='삼성 인터넷') && typeof ServerStt !== 'undefined' && ServerStt.ok()){ level = 'warn'; text = `${josa(name,'이에요/예요')}. 말한 답변을 서버에서 글자로 바꿔요. 글자가 몇 초 늦게 나올 수 있어요. 크롬${mobile ? '' : '이나 엣지'}에서는 바로바로 나와요.`; }   // 2026-11-17 서버 음성 인식
  else if(name==='웨일' || name==='오페라' || (name==='삼성 인터넷')){ level = 'warn'; text = `${name}에서는 말이 글자로 바뀌지 않는 경우가 많아요. 크롬${mobile ? '' : ' 또는 엣지'}로 열어 주세요.`; }
  else if(name==='크롬' || name==='엣지'){ level = 'ok'; text = `${name}${mobile ? ' (휴대폰)' : ''} — 권장 브라우저예요.` + (mobile ? ' 가능하면 PC에서 하시면 더 편해요.' : ''); }
  else if(name==='사파리' && mobile){ level = 'warn'; text = '아이폰 사파리예요. 되기는 하지만 음성 인식이 가끔 끊길 수 있어요. 가능하면 PC 크롬·엣지를 권장해요.'; }
  else { level = 'warn'; text = `${josa(name,'이에요/예요')} 대체로 동작하지만 크롬이나 엣지에서 가장 안정적이에요.`; }
  return { name, inApp, mobile, speech, level, text };
}
function renderLoginBrowserBanner(){
  const el = document.getElementById('lg-browser'); if(!el) return;
  const b = browserInfo();
  if(b.level === 'ok'){ el.style.display = 'none'; return; }
  el.style.display = ''; el.className = 'lg-browser ' + b.level;
  el.innerHTML = `<b>${b.level==='bad' ? '이 브라우저에서는 면접 연습이 안 돼요' : '브라우저를 확인해 주세요'}</b><span>${escapeHtml(b.text)}</span>`;
}
let pcMic = { stream:null, ctx:null, raf:null };
function openPrecheck(){
  document.getElementById('modal-precheck').classList.add('active');
  const b = browserInfo();
  const pill = document.getElementById('pc-browser-pill'); pill.textContent = b.level==='ok' ? '좋아요' : b.level==='warn' ? '주의' : '안 돼요'; pill.className = 'pc-pill ' + b.level;
  document.getElementById('pc-browser-body').innerHTML = `<p class="pc-note">${escapeHtml(b.text)}</p>`;
  precheckSummary();
}
/* ---------- 2026-10-28d 개인정보 처리방침 · 화면 아래 운영 정보 ---------- */
/* 2026-11-12z 시안 44: 자료와 녹화가 어떻게 쓰이는지 요약 (처리방침 문구에서만 가져옴) · 전문은 기존 창 */
const PrivacyPage = {
  open(){
    if(!state.currentUser){ openPolicy(); return; }
    PracticeKit.pgOpen('none');
    const sec = (t, d)=>`<section class="pv-sec"><h3>${t}</h3><p>${d}</p></section>`;
    PracticeKit.modal(PracticeKit.head('자료와 녹화는 어떻게 쓰이나요?', '개인정보 처리방침에서 면접 연습과 관련된 내용만 짧게 모았어요.') + `<div class="pk-b">
      ${sec('면접 답변·서류', '말한 답변은 글로 바뀌어 점수·피드백과 함께 결과·성장 기록에 쓰여요. 올린 자기소개서·이력서는 맞춤 질문과 자기소개 대본을 만드는 데 써요. 회원 탈퇴(계정 삭제 요청) 때까지 보관해요.')}
      ${sec('영상·음성 녹화', '면접 중 카메라 영상은 이용하는 기기 안에서만 녹화·분석하고 운영사 서버로 보내지 않아요. 운영사는 표정·시선 점수(숫자)만 받아요. 말한 답변은 브라우저 음성 인식(구글·마이크로소프트·애플 서버)으로 글자가 되고, 운영사는 바뀐 글만 받아요.')}
      ${sec('학교 담당자의 열람 범위', "학교 담당자는 연습 현황을 확인할 수 있어요. 자기소개서·이력서는 '학교 교직원과 서류 함께 보기'를 켰을 때만 취업지원센터 교직원·학과 담당이 보고, 끄면 바로 볼 수 없게 돼요.")}
      ${sec('동의와 문의', '언제든 내 정보의 열람·정정·삭제·처리 정지를 요구할 수 있어요. 운영사는 개인정보를 다른 곳에 제공하지 않아요(법령에 근거가 있는 경우 제외).')}
      <p class="hx-fine">자세한 내용과 담당자 연락처는 처리방침 전문에 있어요.</p></div>
      <footer class="pk-f"><button type="button" class="btn btn-solid" onclick="PracticeKit.close(); openPrecheck()">장치 점검으로</button><button type="button" class="btn btn-outline" onclick="PracticeKit.close(); openFeedback()">도움 요청</button><button type="button" class="btn btn-outline" onclick="openPolicy()">처리방침 전문 보기</button></footer>`, 'wide');
  }
};
function openPolicy(){
  const m = document.getElementById('modal-policy'); if(!m) return;
  m.classList.add('active');
  try{ const b = document.getElementById('pp-body'); if(b) b.scrollTop = 0; }catch(_){}
}
function closePolicy(){
  const m = document.getElementById('modal-policy'); if(m) m.classList.remove('active');
  try{ if(/^#(privacy|policy)$/i.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search); }catch(_){}
}
const ZpFoot = {
  SCREENS: ['screen-pending','screen-dashboard','screen-practice','screen-result','screen-admin'],
  html(){
    // 2026-11-02d 대학 데모: 협회 개인정보 처리방침 링크·협회 주소·대표·사업자번호·연락처·저작권 줄을 모두 빼고 로그인 화면 하단과 같은 한 줄만 둠
    return '<div class="zp-foot-top"><span class="zp-foot-org">ZAVAPASS AI 모의면접</span></div>';
  },
  mount(){
    this.SCREENS.forEach(id => {
      const sc = document.getElementById(id); if(!sc || sc.querySelector(':scope > .zp-foot')) return;
      const f = document.createElement('footer'); f.className = 'zp-foot'; f.setAttribute('aria-label', '운영 정보'); f.innerHTML = this.html();
      sc.appendChild(f);
    });
  }
};
(function(){
  const go = () => { try{ ZpFoot.mount(); }catch(_){} };   // 2026-11-02d 대학 데모: 주소 끝 #privacy로 협회 처리방침이 열리던 것도 끔
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  document.addEventListener('keydown', e => { if(e.key === 'Escape'){ const m = document.getElementById('modal-policy'); if(m && m.classList.contains('active')) closePolicy(); } });
})();
function closePrecheck(){ document.getElementById('modal-precheck').classList.remove('active'); precheckStopMic(); try{ window.speechSynthesis && window.speechSynthesis.cancel(); }catch(_){} }
function precheckStopMic(){ if(pcMic.raf) cancelAnimationFrame(pcMic.raf); if(pcMic.stream){ pcMic.stream.getTracks().forEach(t=>t.stop()); } if(pcMic.ctx){ try{ pcMic.ctx.close(); }catch(_){} } pcMic = { stream:null, ctx:null, raf:null }; const f = document.getElementById('pc-mic-level'); if(f) f.style.width='4%'; }
async function precheckMic(){
  precheckStopMic();
  const pill = document.getElementById('pc-mic-pill'), note = document.getElementById('pc-mic-note'), fill = document.getElementById('pc-mic-level'), btn = document.getElementById('pc-mic-btn');
  const set = (cls, t, p) => { pill.className = 'pc-pill ' + cls; pill.textContent = p; note.textContent = t; precheckSummary(); };
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ set('bad', '이 브라우저는 마이크를 지원하지 않아요. 크롬 또는 엣지를 사용해 주세요.', '안 돼요'); return; }
  set('', '마이크 확인 중… 권한을 물어보면 "허용"을 눌러 주세요.', '확인 중'); btn.disabled = true;
  try{
    const stream = await DevicePref.audio({ echoCancellation:true, noiseSuppression:true });
    if(!document.getElementById('modal-precheck').classList.contains('active')){ try{ stream.getTracks().forEach(t=>t.stop()); }catch(_){} btn.disabled = false; return; }   // 2026-12-09 권한을 묻는 사이 점검 창을 닫으면 마이크가 켜진 채 남던 것
    pcMic.stream = stream;
    const track = stream.getAudioTracks()[0]; const devName = (track && track.label) ? track.label : '기본 마이크';
    const AC = window.AudioContext || window.webkitAudioContext; pcMic.ctx = new AC();
    const src = pcMic.ctx.createMediaStreamSource(stream); const an = pcMic.ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
    const buf = new Uint8Array(an.fftSize); let heard = false; const t0 = Date.now();
    set('warn', `사용 중인 마이크: ${devName} · "안녕하세요" 하고 말해 보세요`, '말해 보세요');
    const loop = ()=>{ an.getByteTimeDomainData(buf); let sum=0; for(let i=0;i<buf.length;i++){ const v=(buf[i]-128)/128; sum+=v*v; } const pct = Math.min(100, Math.round(Math.sqrt(sum/buf.length)*420)); fill.style.width = Math.max(4,pct)+'%';
      if(pct > 12 && !heard){ heard = true; set('ok', `마이크 정상 · ${devName}에서 소리가 잘 들어와요.`, '좋아요'); btn.disabled = false; btn.textContent = '다시 테스트'; }
      else if(!heard && Date.now()-t0 > 8000){ set('warn', `소리가 감지되지 않아요. ${devName}가 맞는지, 음소거가 아닌지 확인해 주세요.`, '소리 없음'); btn.disabled = false; btn.textContent = '다시 테스트'; precheckStopMic(); return; }
      pcMic.raf = requestAnimationFrame(loop); };
    loop();
  }catch(err){
    btn.disabled = false;
    const m = (typeof micErrorMessage === 'function') ? micErrorMessage(err) : { text: '마이크를 열지 못했어요.' };
    set('bad', m.text, '안 돼요');
  }
}
function precheckSound(){
  const note = document.getElementById('pc-sound-note');
  if(!('speechSynthesis' in window)){ note.textContent = '이 브라우저는 음성 안내를 지원하지 않아요. 크롬 또는 엣지를 사용해 주세요.'; precheckSoundOk(false); return; }
  try{ window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance('안녕하세요, 지금부터 모의면접을 시작하겠습니다.'); u.lang = 'ko-KR'; const vs = (typeof getKoreanVoices==='function') ? getKoreanVoices() : []; if(vs.length) u.voice = vs[0]; window.speechSynthesis.speak(u); note.textContent = '재생 중… 들렸으면 아래 "네, 들려요"를 눌러 주세요.'; }catch(e){ note.textContent = '소리를 재생하지 못했어요. 볼륨과 스피커 연결을 확인해 주세요.'; }
}
function precheckSoundOk(ok){ const pill = document.getElementById('pc-sound-pill'); pill.className = 'pc-pill ' + (ok ? 'ok' : 'bad'); pill.textContent = ok ? '좋아요' : '안 들려요'; if(!ok) document.getElementById('pc-sound-note').textContent = '컴퓨터 볼륨, 스피커·이어폰 연결, 브라우저 탭의 음소거(탭 위 스피커 아이콘)를 확인한 뒤 다시 들어보세요.'; precheckSummary(); }
function precheckSummary(){
  const ok = ['pc-browser-pill','pc-mic-pill','pc-sound-pill'].every(id=>{ const e=document.getElementById(id); return e && e.classList.contains('ok'); });
  const bad = ['pc-browser-pill','pc-mic-pill','pc-sound-pill'].some(id=>{ const e=document.getElementById(id); return e && e.classList.contains('bad'); });
  const el = document.getElementById('pc-sum'); if(!el) return;
  el.textContent = ok ? '모두 정상이에요. 로그인해서 바로 시작하세요!' : bad ? '빨간 항목을 먼저 해결해야 면접 연습이 돼요. 어려우면 관리자에게 화면을 보여 주세요.' : '위 1~3번이 모두 초록이면 바로 시작할 수 있어요.';
}
function showLoginAlert(title, desc){ const box=document.getElementById('login-alert'); if(!box){ showToast(title); return; } box.style.display=''; document.getElementById('login-alert-t').textContent = title||''; document.getElementById('login-alert-d').textContent = desc||''; }
function hideLoginAlert(){ const box=document.getElementById('login-alert'); if(box) box.style.display='none'; }
async function handleLogin(){
  const loginRaw = document.getElementById('login-id').value.trim();
  const pw = document.getElementById('login-pw').value;
  if(!loginRaw || !pw){
    showLoginAlert(!loginRaw ? '이메일을 입력해 주세요.' : '비밀번호를 입력해 주세요.', !loginRaw ? '계정 이메일 주소를 적어 주세요. 예: name@example.com' : '비밀번호를 적은 뒤 로그인을 눌러 주세요.');
    (document.getElementById(!loginRaw ? 'login-id' : 'login-pw')||{focus(){}}).focus();
    return;
  }
  const email = LoginId.toEmail(loginRaw);
  if(!email){
    showLoginAlert('이메일 주소를 정확히 입력해 주세요.', '예: name@example.com');
    document.getElementById('login-id').focus();
    return;
  }
  hideLoginAlert();
  const btn=document.getElementById('btn-login');
  btn.textContent='로그인 중…'; btn.disabled=true;

  // 2026-12-09 로그인 정보를 기기에 저장하다 실패하면(공용 PC 저장 공간이 가득 참 등) supabase-js가 오류를 결과로 주지 않고 던져
  //   버튼이 '로그인 중…'에서 멈추던 것 → 받아서 안내. 저장 공간이 찼으면 지워도 되는 작은 기록만 정리하고 한 번 더 해 봄 (LoginStore, 이 파일 끝)
  let data, error;
  try{ ({ data, error } = await sb.auth.signInWithPassword({ email, password: pw })); }
  catch(e){
    let again = null;
    if(LoginStore.isQuota(e) && LoginStore.tidy() > 0){ try{ ({ data, error } = await sb.auth.signInWithPassword({ email, password: pw })); }catch(e2){ again = e2; } } else again = e;
    if(again){ console.warn('[로그인 중 오류]', again);
      btn.textContent='로그인'; btn.disabled=false;
      if(LoginStore.isQuota(again)) showLoginAlert('이 브라우저의 저장 공간이 가득 차 로그인하지 못했어요.', '다른 브라우저(크롬·엣지)로 로그인하거나 담당자에게 알려 주세요.');
      else showLoginAlert('로그인하지 못했어요.', friendlyErr(again));
      return; }
  }
  if(error){
    btn.textContent='로그인'; btn.disabled=false;
    { const m = authErrorMessage(error, 'login'); showLoginAlert(m, /확인|문의/.test(m) ? '' : '입력한 내용을 확인한 뒤 다시 시도해 주세요.'); }
    const pwEl = document.getElementById('login-pw'); if(pwEl){ pwEl.value=''; pwEl.focus(); }
    return;
  }
  let { data: profile, error: profErr } = await sb
    .from('profiles').select('*').eq('id', data.user.id).single();
  if((!profile || (profErr && profErr.code === 'PGRST116')) && await ensureSignupProfile(data.user)) ({ data: profile, error: profErr } = await sb.from('profiles').select('*').eq('id', data.user.id).single());
  btn.textContent='로그인'; btn.disabled=false;
  if(profErr || !profile){
    console.error('profile fetch error', profErr, 'user id:', data.user.id);
    try{ await sb.auth.signOut(); }catch(e){}
    if(!profErr || (profErr.code==='PGRST116')) showToast('등록 정보가 없는 계정이에요. 이용이 해지되었거나 가입이 완료되지 않은 계정이니 관리자에게 문의해 주세요.');
    else showToast('프로필 조회 실패 (id: '+data.user.id.slice(0,8)+'…): '+profErr.code+' '+profErr.message);
    return;
  }
  if(await rejectIfExpired(profile, data.user)){ saveRememberedEmail(loginRaw); return; }
  if(await School.rejectSuspended(profile)) return;
  saveRememberedEmail(loginRaw);
  userScopeReset(data.user.id);
  state.currentUser = {
    id: data.user.id,
    email: data.user.email,
    name: profile.name,
    note: profile.note,
    pledgeAt: profile.report_pledge_at || null,
    createdAt: profile.created_at || null,
    isAdmin: profile.is_admin,
    isStaff: !profile.is_admin && !!profile.is_staff,
    allowed: profile.allowed_fields || [],
    status: profile.status || '준비 중',
    phone: profile.phone || '',
    contactEmail: profile.contact_email || '',   // 2026-11-09c 비밀번호 찾기용 이메일
    accessUntil: profile.access_until || null,
    aiOverride: profile.ai_override || null,
    role: profile.role || (profile.is_admin ? 'admin' : profile.is_staff ? 'staff' : 'student'), scopeDepts: profile.scope_depts || [], college: profile.college || '', dept: profile.dept || '',   // 2026-11-03d 학교 관리 화면
  };
  AiSwitch.load(); VoiceBank.load();
  state.username = state.currentUser.name;
  document.getElementById('nav-username').textContent = state.currentUser.name; { const av = document.getElementById('d3-avatar'); if(av) av.textContent = (state.currentUser.name||'?').slice(0,1); }
  document.getElementById('hero-greeting').innerHTML = `${escapeHtml(state.currentUser.name)}님, 오늘의 맞춤 면접을 준비했어요.`;
  await renderDashboard();
  showScreen('screen-dashboard');
  showToast('로그인했어요');
  Activity.log('login');
  { const pp = await SessionGuard.readPresence(); Activity.setPresence('dashboard');   // 2026-10-26c: 다른 기기가 면접 중인지 먼저 읽어 둠
    SessionGuard.claim({ presence: pp }); }   // 한 계정 한 기기: 이 기기를 지금 쓰는 기기로 등록 (이전 기기는 로그아웃 · 면접 중이면 먼저 물어봄)
  QuestionBank.load(); try{ RubricPoints.load(); }catch(_){}
  if(maybeForceNewPassword(profile, pw, !!(data && data.weakPassword))) { startAccessWatch(); return; }
  if(School.afterLogin()){ startAccessWatch(); return; }   // 2026-11-03d 관리자·교직원·학과 담당은 학교 관리 화면으로
  maybeOpenDemoFromUrl();
  startAccessWatch();
  maybeStartTour();
  setTimeout(()=>{ try{ InterviewDraft.offer(); }catch(_){} }, 900);
}
/* ---------------- 한 계정은 한 기기에서만 (2026-10-12) ----------------
   - 로그인하면 이 기기(로그인 세션)를 "지금 쓰는 기기"로 등록하고, 다른 기기의 로그인은 끊음 (나중에 로그인한 기기 우선)
   - 20초마다·화면에 돌아올 때·면접 시작 전에 확인 → 다른 기기에서 로그인했으면 안내 후 이 기기만 로그아웃
   - 면접 중이었다면 지금까지 답한 내용으로 결과를 저장한 뒤 종료
   - 서버도 확인: 지금 쓰는 기기가 아니면 AI 채점·꼬리질문·대본 만들기를 거절 (session_is_current)
   - 관리자 계정은 여러 기기에서 쓸 수 있게 예외 */
const SessionGuard = {
  timer:null, kicked:false, busy:false,
  device(){
    const ua = navigator.userAgent || '';
    const os = /iPhone/.test(ua) ? '아이폰' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? '아이패드'
      : /Android/.test(ua) ? (/Mobile/.test(ua) ? '안드로이드 휴대폰' : '안드로이드 태블릿') : /Windows/.test(ua) ? 'Windows PC' : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux PC' : '기기';
    const br = /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Edg\//.test(ua) ? '엣지' : /Whale/.test(ua) ? '웨일' : /KAKAOTALK/i.test(ua) ? '카카오톡' : /NAVER/.test(ua) ? '네이버' : /CriOS|Chrome\//.test(ua) ? '크롬' : /Firefox|FxiOS/.test(ua) ? '파이어폭스' : /Safari/.test(ua) ? '사파리' : '브라우저';
    return `${os} · ${br}`;
  },
  OFF: true,   // 2026-11-24h 한 계정 한 기기 규칙 끔: 같은 계정으로 여러 기기에서 동시에 로그인·사용 (다른 기기를 로그아웃시키지 않음)
  active(){ return !this.OFF && !!(state.currentUser && !state.currentUser.isAdmin); },
  /** 2026-10-26c 이 계정이 지금 다른 곳에서 면접 화면에 있는지 (presence 90초 안) */
  async readPresence(){
    try{ if(!state.currentUser) return null; const { data } = await sb.from('user_presence').select('screen,updated_at').eq('user_id', state.currentUser.id).maybeSingle(); return data || null; }catch(_){ return null; }
  },
  busyFrom(pp){ return !!(pp && pp.screen === 'interview' && pp.updated_at && Date.now() - new Date(pp.updated_at).getTime() < 90000); },
  async claim(opt){
    if(!this.active()) return;
    opt = opt || {};
    if(!opt.force && this.busyFrom(opt.presence)){
      const r = await this.peek();
      if(r && r.ok === false && r.reason === 'replaced'){ this.askTakeover(r); return; }
    }
    this.kicked = false;
    try{
      const { data, error } = await sb.rpc('session_claim', { p_device: this.device() });
      if(error) throw error;
      if(data && data.replaced) showToast(`${data.prev_device || '다른 기기'}에서 쓰던 접속을 종료했어요. 한 계정은 한 기기에서만 쓸 수 있어요.`, 'info');
      try{ await sb.auth.signOut({ scope:'others' }); }catch(_){}   // 다른 기기의 로그인 갱신도 끊음 (늦어도 1시간 안에 완전히 만료)
      try{ Activity.log('session_claim', { device: this.device(), replaced: !!(data && data.replaced) }); }catch(_){}
    }catch(e){ console.warn('[한 기기 확인] 등록 실패 — 기능은 그대로 진행', e && e.message || e); }
    this.start();
  },
  /** 화면에 아무것도 바꾸지 않고 상태만 확인 */
  async peek(){
    try{ const { data, error } = await sb.rpc('session_check', { p_device: this.device() }); if(error) throw error; return data; }
    catch(e){ return null; }   // 함수가 없거나 네트워크 오류 → 막지 않음
  },
  async check(why){
    if(!this.active() || this.kicked || this.busy) return true;
    this.busy = true;
    try{
      const r = await this.peek();
      if(r && r.ok === false && r.reason === 'replaced'){ await this.kick(r); return false; }
    }finally{ this.busy = false; }
    return true;
  },
  start(){ this.stop(); if(!this.active()) return; this.timer = setInterval(()=>{ if(document.visibilityState === 'visible') this.check('timer'); }, 20000); },
  stop(){ if(this.timer){ clearInterval(this.timer); this.timer = null; } },
  async kick(info){
    if(this.kicked) return; this.kicked = true; this.stop();
    let saved = false;
    try{ saved = await endInterviewForKick(); }catch(e){ console.warn('[한 기기] 면접 정리 실패', e); }
    try{ Activity.log('session_kicked', { by: info && info.device, saved }); }catch(_){}
    this.showKicked(info, { saved });
  },
  showKicked(info, opt){
    opt = opt || {};
    const dev = (info && info.device) ? `"${info.device}"` : '다른 기기';
    const d = document.getElementById('kicked-desc');
    if(d) d.textContent = `이 계정으로 ${dev}에서 새로 로그인해서, 이 기기의 접속을 종료했어요. 한 계정은 한 기기에서만 쓸 수 있어요.` + (opt.saved ? ' 진행 중이던 면접은 지금까지 답한 내용으로 저장했어요.' : '');
    this._restore = !!opt.restore;
    document.querySelectorAll('.modal-overlay.active').forEach(m=>{ if(m.id !== 'modal-kicked') m.classList.remove('active'); });
    document.getElementById('modal-kicked').classList.add('active');
  },
  askTakeover(r){
    const d = document.getElementById('to-desc');
    if(d) d.textContent = `이 계정으로 ${r && r.device ? '"' + r.device + '"' : '다른 기기'}에서 지금 면접이 진행 중이에요.`;
    document.getElementById('modal-takeover').classList.add('active');
    try{ Activity.log('takeover_ask', { other: r && r.device }); }catch(_){}
  },
  takeOver(){ document.getElementById('modal-takeover').classList.remove('active'); try{ Activity.log('takeover_yes'); }catch(_){} this.claim({ force:true }); },
  async keepOther(){
    document.getElementById('modal-takeover').classList.remove('active');
    try{ Activity.log('takeover_no'); }catch(_){}
    try{ await sb.auth.signOut({ scope:'local' }); }catch(_){}
    state.currentUser = null; showScreen('screen-login'); showToast('다른 기기에서 면접을 이어서 하세요. 이 기기는 로그아웃했어요.', 'info');
  },
  async finish(){
    document.getElementById('modal-kicked').classList.remove('active');
    if(this._restore || !state.currentUser){ try{ await sb.auth.signOut({ scope:'local' }); }catch(_){} state.currentUser = null; showScreen('screen-login'); }
    else { await handleLogout(); }
    this.kicked = false;
  },
};
/** 다른 기기 로그인으로 끊길 때: 진행 중인 면접은 지금까지 답한 내용으로 결과 저장 (최대 약 10초 기다림) */
async function endInterviewForKick(){
  const scr = document.querySelector('.screen.active');
  if(!scr || scr.id !== 'screen-interview') return false;
  const wait = ms => new Promise(r=>setTimeout(r, ms));
  try{ StenoVoice.stop(); }catch(_){} try{ window.speechSynthesis && speechSynthesis.cancel(); }catch(_){}
  document.querySelectorAll('.modal-overlay.active').forEach(m=>m.classList.remove('active'));
  try{ clearInterval(pauseTimerIv); }catch(_){}
  if(state.interviewMode === 'dialog' && StenoLoop.running){
    if(state.dialogPaused){ state.dialogPaused = false; state.pausedMs = (state.pausedMs||0) + (Date.now() - (state.pauseStartedAt||Date.now())); }
    const rid = StenoLoop.runId;
    StenoLoop.stop();
    for(let i=0;i<20 && state.dialogFinishedRun !== rid;i++) await wait(200);
    if(state.dialogFinishedRun !== rid){
      StenoLoop.running = false; StenoLoop.aborted = true;
      try{ if(StenoListener.active) StenoListener.stop('manual'); }catch(_){}
      state.dialogFinishedRun = rid;
      try{ await finishDialogInterview(state.dialogAsks || [], StenoLoop.transcript); }catch(_){}
    }
    for(let i=0;i<30 && !state.saveDone;i++) await wait(200);
    return !!state.saveDone;
  }
  // 리허설·준비 단계: 저장할 것이 없으므로 마이크·카메라만 정리
  try{ if(StenoListener.active) StenoListener.stop('manual'); }catch(_){}
  try{ stopRehearsalMeter(); }catch(_){} try{ stopRecognition(); }catch(_){} try{ stopCamera(); }catch(_){}
  return false;
}
/* 2026-11-26a 같은 기기에서 계정을 바꿔 로그인하면 앞 학생의 면접 준비 자료(학과·학년·저장한 경험·인바디 리포트)가 화면 기억에 남아
   다음 학생 계정에 저장되던 문제. 로그아웃할 때, 그리고 다른 계정으로 로그인할 때 이 기억을 모두 비움 */
function userScopeReset(nextUid){
  if(nextUid && userScopeReset._uid === nextUid) return;   // 같은 학생이 다시 들어오면 그대로
  userScopeReset._uid = nextUid || null;
  try{ clearTimeout(PrepSync._t); PrepSync._t = 0; PrepSync._p = null; PrepSync.loaded = false; PrepSync.profile = {}; PrepSync.ok = false; PrepSync._dirty = false; PrepSync.base = null; PrepSync.mem = {}; PrepSync._srvPrep = null; }catch(_){}   // 2026-12-09 ok·_dirty도 계정마다
  try{ StartFlow.s = null; StartFlow.exps = []; StartFlow.oldRec = state.savedRecordId || null; }catch(_){}   // 2026-12-10 oldRec: 공용 PC에서 앞 사람이 방금 저장한 면접을 다음 사람의 '첫 면접 아님'으로 세지 않게
  try{ Inbody.d = null; Inbody.peers = null; Inbody.loaded = false; Inbody._p = null; }catch(_){}
  try{ DocBox._loaded = false; DocBox.share = null; DocBox.busy = ''; DocBox.msg = null; }catch(_){}   // 2026-12-08 같은 창에서 다른 학생이 들어오면 앞 학생의 '교직원과 서류 함께 보기' 동의가 보이고, 저장된 서류도 다시 읽지 않아 '아직 없어요'로 보이던 것 (공용 PC)
  try{ if(typeof Imv !== 'undefined' && Imv.rec){ const u = Imv.rec.url; Imv.rec = null; if(u) URL.revokeObjectURL(u); } const b = document.getElementById('imv-review'); if(b) b.remove(); }catch(_){}   // 2026-12-09 앞 사람의 몰입형 녹화를 다음 사람에게 남기지 않음 (메모리도 비움)
  try{ const ms = document.getElementById('modal-setup'); if(state.flEmbed || (ms && ms.classList.contains('active'))){ clearTimeout(StartFlow._devT); closeSetup(); } }catch(_){}   // 2026-12-09 장치 점검 중 다른 기기 로그인·기간 만료로 로그아웃되면 카메라 불·마이크 막대가 켜진 채 남던 것
  try{ document.getElementById('modal-flow').classList.remove('active'); }catch(_){}
  try{ if(typeof School !== 'undefined'){ School.closeStudent(); School.d = null; School.sel = null; } }catch(_){}
  // 2026-12-09 공용 PC: 앞 교직원이 고른 학과·찾기 조건이 남아, 다른 학과를 맡은 사람이 들어오면 목록은 '학과 전체'로 보이는데 0건·학생 0명으로 나오던 것 → 조건도 비움 (역량 성장의 앞 학교 점수도)
  try{ if(typeof School !== 'undefined'){ School.f = { q:'', college:'', dept:'', chip:'' }; School.rf = { days:30, field:'', dept:'', q:'', shown:200 }; School.view = 'overview'; } }catch(_){}
  try{ if(typeof AnswerNote !== 'undefined'){ AnswerNote.data = null; AnswerNote.check = null; AnswerNote.edit = null; } }catch(_){}   // 2026-12-09 공용 PC: 앞 학생 답변 노트가 메모리에 남아 다음 학생의 기관 한 장 요약('내 답 핵심'·인쇄)·10분 마무리에 앞 학생 답이 보이던 것
  try{ state.resumeDraft = null; state.dialogRunFor = 0; }catch(_){}   // 2026-12-09 T 공용 PC: 앞 학생이 고른 이어하기가 남아 다음 학생의 새 면접이 앞 학생 질문·답으로 시작되고 지금 학생 기록으로 저장되던 것
  try{ if(typeof SchoolGrowth !== 'undefined'){ SchoolGrowth.f = { college:'', dept:'', field:'' }; SchoolGrowth.more = {}; SchoolGrowth.ax = {}; SchoolGrowth.last = null; SchoolGrowth.err = ''; SchoolGrowth.partial = false; } }catch(_){}   // 2026-12-09 공용 PC: 교직원이 학생 상세를 연 채 로그아웃하면 Esc 듣기가 남아 다음 사람이 Esc를 누를 때 앞 학교 자료를 다시 그리고, 학교 명단·점수가 메모리에 남던 것
  // 2026-12-09 메뉴를 거치지 않은 로그아웃('다시 로그인'·기간 만료·다른 계정)은 연습 도구·토론·친구와 함께 영상 창을 닫지 않아, 로그인 화면 위에 앞 사람 화면이 남고
  //   토론 준비 시간이 끝나면 로그인 화면에서 마이크가 켜지고, 영상 통화는 카메라·마이크가 켜진 채 남던 것 → 닫음 (closeDebateScreen은 DB를 읽어 끊긴 뒤 401이 나므로 직접 닫음)
  try{ PracticeKit.close(); }catch(_){}
  try{ HomeTabs.close(); HomeSimple.toggle(false, true); }catch(_){}
  try{ Debate.stopTimer(); Debate.s = null; const db = document.getElementById('d3-debate'); if(db){ db.hidden = true; const b = db.querySelector('#dbt-b'); if(b) b.innerHTML = ''; } document.documentElement.classList.remove('dbm-open'); }catch(_){}
  try{ StudyHost._oTk = (StudyHost._oTk || 0) + 1; if(StudyHost.call) StudyHost.call.close(); StudyHost.call = null; const ov = document.getElementById('sv-ov'); if(ov){ ov.querySelectorAll('video').forEach(v=>{ try{ const s = v.srcObject; if(s && s.getTracks) s.getTracks().forEach(t=>t.stop()); v.srcObject = null; }catch(_){} }); ov.remove(); } document.documentElement.classList.remove('sv-open'); }catch(_){}
  // 2026-12-09 여덟째 훑어보기 · 공용 PC: 앞 학생의 홈 D-day·내 질문 모음·목표 기관이 다음 학생 홈에 그려지고 '오늘의 질문'도 앞 학생 기관에서 뽑히던 것(그대로 D-day 고치기를 누르면 앞 학생 값이 새 계정에 저장) → 비움
  try{ PracticeKit.bm = null; PracticeKit.plan = undefined; PracticeKit._pack = null; PracticeKit.rwCache = new Map(); if(typeof DailyQ !== 'undefined'){ DailyQ.q = null; DailyQ.rows = []; DailyQ.org = ''; DailyQ.tid = ''; } }catch(_){}
  // 2026-12-09 기간 끝난 화면 '새 분야 승인 요청': 앞 학생이 고른 합격 캡처·메모·분야가 남아 다음 학생이 보내면 앞 학생 캡처가 새 계정으로 올라가던 것 · 보내지 않은 '의견 보내기' 글·최근 오류도 다음 사람 이름으로 → 비움
  try{ Rejoin.file = null; Rejoin.showForm = false; Rejoin._up = null; Rejoin.last = null; Approval.file = null; Approval.showForm = false; Approval.last = null;
    ['pd-rj-field', 'pd-rj-memo', 'pd-rj-date', 'pd-rj-file', 'pd-ap-field', 'pd-ap-memo', 'fb-text'].forEach(id=>{ const e = document.getElementById(id); if(e) e.value = ''; });
    const pv = document.getElementById('pd-rj-prev'); if(pv){ try{ if(pv._u) URL.revokeObjectURL(pv._u); }catch(_){} pv._u = null; pv.hidden = true; pv.innerHTML = ''; }
    const n1 = document.getElementById('pd-rj-file-name'), n2 = document.getElementById('pd-rj-fn'); if(n1) n1.textContent = '파일 고르기'; if(n2) n2.textContent = '아직 고르지 않았어요'; }catch(_){}
  try{ Feedback.lastError = null; }catch(_){}
  // 2026-12-09 기간 만료로 저절로 로그아웃·'다시 로그인'처럼 메뉴를 거치지 않은 로그아웃: 마이페이지·지난 기록·자기소개 코치 같은 창이 로그인 화면 위에 열린 채 남아 앞 사람 정보가 보이고, 코치는 듣기·타이머가 계속 돌던 것 → 로그아웃 때 닫음 (다른 기기 접속 안내·가입·약관 창은 그대로)
  if(!nextUid){ try{ closeCoach(); }catch(_){} try{ const zc = document.getElementById('modal-zc'); if(zc && zc._zcDone) zc._zcDone(false); }catch(_){}
    try{ document.querySelectorAll('.modal-overlay.active').forEach(m=>{ if(!/^modal-(kicked|signup|policy|privacy)$/.test(m.id)) m.classList.remove('active'); }); }catch(_){} }
}
async function handleLogout(opt){   // 2026-12-07 opt.quiet: 뒤에서 따로 안내를 띄우는 곳(로그인 끊김·기간 만료)은 '로그아웃했어요'를 띄우지 않음 — 알림이 두 개 겹치던 것
  // 2026-12-07 opt.gone: 로그인이 이미 끊긴 뒤('다시 로그인')에는 서버에 쓰지 않음 — 준비 저장·로그아웃 기록·접속 꺼짐이 401로 3건씩 서버 기록에 남던 것. 준비 내용은 이 기기에 남아 다음 로그인 때 합쳐짐(PrepSync.pull)
  const gone = !!(opt && opt.gone);
  try{ if(PrepSync._t){ clearTimeout(PrepSync._t); PrepSync._t = 0; if(state.currentUser && !gone) await PrepSync.flush(); } }catch(_){}   // 저장 대기분은 지금 학생 계정에 먼저 저장
  userScopeReset(null);
  try{ MicStream.close(); }catch(_){}
  try{ RealReport.reset(); }catch(_){}
  try{ Notice.reset(); }catch(_){}
  state.resumeText = ''; state.cvText = ''; state.cvFileName = ''; state.resumeFull = ''; state.cvFull = ''; try{ DocQ.followMap = new Map(); }catch(_){}
  try{ AnswerAudio.clear(); }catch(_){}
  try{ SelfCam.reset(); }catch(_){}
  if(accessWatchTimer){ clearInterval(accessWatchTimer); accessWatchTimer = null; }
  if(!gone){ await Activity.log('logout'); await Activity.offline(); }
  else { try{ if(Activity.hb){ clearInterval(Activity.hb); Activity.hb = null; } Activity.cur = null; }catch(_){} }   // 끊긴 뒤: 이 기기의 30초 반복만 멈춤 (서버의 접속 표시는 90초가 지나 저절로 꺼짐으로 보임)
  stopLiveRefresh();
  try{ SessionGuard.stop(); }catch(_){}
  try{ await sb.auth.signOut({ scope:'local' }); }catch(_){ try{ await sb.auth.signOut(); }catch(__){} }   // 이 기기만 로그아웃
  state.currentUser = null;
  showScreen('screen-login');
  if(!(opt && opt.quiet)) showToast('로그아웃했어요');
}
/** 2026-12-02 이메일 확인을 켠 프로젝트: 가입 순간에는 로그인 세션이 없어 profiles를 저장할 수 없었음(→ 계정만 남고 '등록 정보가 없는 계정'으로 못 들어옴)
    가입할 때 정보를 계정(user_metadata.zv_signup)에 같이 남겨 두고, 이메일 확인 뒤 처음 로그인할 때 그 정보로 profiles를 만듦. 관리용 열은 DB(042)가 기본값으로 되돌림 */
async function ensureSignupProfile(user){
  try{
    const m = user && user.user_metadata && user.user_metadata.zv_signup; if(!m || typeof m !== 'object') return false;
    const pick = ['name','phone','contact_email','college','dept','note','privacy_agreed_at','report_pledge_at'], row = { id: user.id, is_admin: false, allowed_fields: DEMO_AUTO_APPROVE ? FIELDS.map(f=>f.id) : [] };
    pick.forEach(k=>{ if(m[k] != null && m[k] !== '') row[k] = String(m[k]).slice(0, 300); });
    if(!row.name) return false;
    let { error } = await sb.from('profiles').insert(row);
    if(error && /contact_email|college|dept|report_pledge_at|privacy_agreed_at|phone/i.test(error.message || '')){ ['contact_email','college','dept','report_pledge_at'].forEach(k=>delete row[k]); ({ error } = await sb.from('profiles').insert(row)); }
    if(error && error.code !== '23505'){ console.warn('[가입 정보로 프로필 만들기 실패]', error.message); return false; }
    try{ Activity.log('signup_profile_late', {}); }catch(_){}
    return true;
  }catch(e){ console.warn('[가입 정보로 프로필 만들기]', e && e.message); return false; }
}
async function tryRestoreSession(){
  const { data } = await sb.auth.getSession();
  if(!data || !data.session) return;
  const userId = data.session.user.id;
  let { data: profile, error } = await sb.from('profiles').select('*').eq('id', userId).single();
  if((!profile || (error && error.code === 'PGRST116')) && await ensureSignupProfile(data.session.user)) ({ data: profile, error } = await sb.from('profiles').select('*').eq('id', userId).single());   // 이메일 확인 링크로 처음 들어온 경우
  if(error || !profile) return;
  if(await rejectIfExpired(profile, data.session.user)) return;
  if(await School.rejectSuspended(profile)) return;
  // 한 계정 한 기기: 그사이 다른 기기에서 로그인했다면 이 기기는 들어오지 않고 안내
  if(!profile.is_admin && !SessionGuard.OFF){ const cur = await SessionGuard.peek(); if(cur && cur.ok === false && cur.reason === 'replaced'){ SessionGuard.showKicked(cur, { restore:true }); return; } }
  userScopeReset(userId);
  state.currentUser = {
    id: userId,
    email: data.session.user.email,
    name: profile.name,
    note: profile.note,
    pledgeAt: profile.report_pledge_at || null,
    createdAt: profile.created_at || null,
    isAdmin: profile.is_admin,
    isStaff: !profile.is_admin && !!profile.is_staff,
    allowed: profile.allowed_fields || [],
    status: profile.status || '준비 중',
    phone: profile.phone || '',
    contactEmail: profile.contact_email || '',   // 2026-11-09c 비밀번호 찾기용 이메일
    accessUntil: profile.access_until || null,
    aiOverride: profile.ai_override || null,
    role: profile.role || (profile.is_admin ? 'admin' : profile.is_staff ? 'staff' : 'student'), scopeDepts: profile.scope_depts || [], college: profile.college || '', dept: profile.dept || '',   // 2026-11-03d 학교 관리 화면
  };
  AiSwitch.load(); VoiceBank.load();
  state.username = state.currentUser.name;
  document.getElementById('nav-username').textContent = state.currentUser.name; { const av = document.getElementById('d3-avatar'); if(av) av.textContent = (state.currentUser.name||'?').slice(0,1); }
  document.getElementById('hero-greeting').innerHTML = `${escapeHtml(state.currentUser.name)}님, 오늘의 맞춤 면접을 준비했어요.`;
  await renderDashboard();
  showScreen('screen-dashboard');
  Activity.log('login', {restored:true}); Activity.setPresence('dashboard');
  SessionGuard.start();
  startAccessWatch();
  QuestionBank.load(); try{ RubricPoints.load(); }catch(_){}
  if(maybeForceNewPassword(profile)) return;
  // 2026-11-03f 새로고침(Ctrl+F5)은 메인 화면으로. 관리 화면은 로그인할 때만 자동으로 열고, 그 뒤에는 이름 메뉴의 '관리 화면'으로
  maybeOpenDemoFromUrl();
  maybeStartTour();
  setTimeout(()=>{ try{ InterviewDraft.offer(); }catch(_){} }, 900);
}

/* ================= 2026-10-15 회의 반영 (2026-10-16a) =================
 * 1) 실제 면접 질문 남기기 (RealReport) — 면접자가 직접 · 관리자가 전화로 받은 후기 입력
 *    남긴 질문은 서버(submit_interview_report)가 바로 그 분야 '실전 기출 · 합격자 제보' 문항으로 넣음 (같은 질문은 건너뜀)
 *    홈에 "합격하면 꼭 남겨 주세요" 카드 상시 노출 + 면접 날짜가 지났거나 결과를 기다리는 사람에게 다시 요청(2일에 한 번)
 * 2) 비대면 승인 (Approval) — 승인 대기 화면에서 서류 합격 캡처를 올려 요청 → 관리자 '승인 요청' 화면에서 보고 승인·반려·캡처 지우기
 * 3) 베타 한 줄 평가 (BetaRate) — 결과 화면 아래 "도움이 됐나요?" 한 번 누르기 (feedback 표, kind '베타 평가') */
const RR_RESULT = { planned:'면접 예정', waiting:'결과 기다리는 중', pass:'합격', fail:'불합격', unknown:'밝히지 않음' };
// 2026-12-08 결과 값은 DB에 제한이 없어 학생이 함수를 직접 부르면 아무 글이나 들어감 — 꾸밈 이름(class)에 그대로 넣으면 관리자 화면에서 HTML이 실행될 수 있어, 정해진 값만 쓰고 나머지는 빈 값
const rrRes = r=>Object.prototype.hasOwnProperty.call(RR_RESULT, r) ? r : '';
const RR_FIELD_IDS = DEMO_UNIV_FIELDS ? UNIV_FIELDS.map(f=>f.id) : ['assembly','council','court','prosecution','sunflower','education','corporate','freelance'];   // 2026-11-13k 대학 모드는 대학 분야(예전엔 '분야' 칸에 assembly 같은 영어가 보였음)
function rrFieldName(id){ const f = FIELDS.find(x=>x.id===id); return f ? f.name : (id || ''); }
/** 2026-10-23g: '국회 면접은 어떠셨어요?'처럼 쓰는 짧은 기관 이름 */
function rrOrgShort(id){ return ({ assembly:'국회', council:'의회', court:'법원', prosecution:'검찰', sunflower:'해바라기센터', education:'교육기관', corporate:'기업', freelance:'프리랜서' })[id] || ''; }
function rrToday(){ const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function rrDate(v){ if(!v) return null; const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; }
function rrMD(v){ const d = rrDate(v); return d ? `${d.getMonth()+1}월 ${d.getDate()}일` : ''; }
function rrErrMsg(e){
  const m = String((e && (e.message || e.error_description)) || e || '');
  if(/로그인|승인|하루에|분야를|질문을|고칠 수|결과 값/.test(m)) return m.replace(/^.*?(로그인|담당자|하루에|분야를|질문을|고칠 수|결과 값)/, '$1');
  if(/failed to fetch|network/i.test(m)) return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  if(/submit_interview_report|interview_reports|does not exist|schema cache/i.test(m)) return '서버 준비가 아직 안 됐어요. 담당자에게 알려 주세요.';
  return '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
}
/** 붙여넣은 글 → 질문 목록. 한 줄에 질문 하나, 줄 앞에 ㄴ └ ↳ → -> 가 있으면 바로 위 질문의 꼬리질문 */
function rrParseLines(text){
  const out = [];
  String(text||'').split(/\r?\n/).forEach(line=>{
    let t = line.trim(); if(!t) return;
    const isF = /^(ㄴ|└|↳|→|->|=>)/.test(t) && out.length;
    t = t.replace(/^(ㄴ|└|↳|→|->|=>|[-–•*·+]|\d{1,2}\s*[.)]|[Qq]\d*\s*[.:)])\s*/, '').trim();
    if(t.length < 2) return;
    if(isF) out[out.length-1].follow.push(t); else out.push({ q:t, follow:[] });
  });
  return out;
}

const RealReport = {
  mine:[], loaded:false, mode:'self', editId:null, editRow:null, result:'waiting', nudged:false,
  isUser(){ const u = state.currentUser; return !!(u && !u.isAdmin && ((u.allowed||[]).filter(Boolean).length || (typeof isClosedExpired === 'function' && isClosedExpired(u)))); },   // 2026-10-23g: 기간이 끝난 사람도 면접 질문을 남길 수 있게
  async load(){
    if(!this.isUser()){ this.mine = []; return this.mine; }
    try{
      const { data, error } = await sb.from('interview_reports').select('*').eq('user_id', state.currentUser.id).order('created_at', { ascending:false }).limit(50);   // 본인 후기만 (담당자가 전화로 받아 이 사람에게 연결한 후기 포함)
      if(error) throw error;
      this.mine = (data || []).filter(r=>!r.hidden || r.created_by === state.currentUser.id); this.loaded = true; this.err = false;
    }catch(e){ console.warn('[면접 후기 불러오기]', (e && e.message) || e); this.mine = []; this.err = true; }   // 2026-12-09 err: 못 읽었으면 '남긴 질문이 없어요' 대신 안내
    return this.mine;
  },
  latest(){ return this.mine[0] || null; },
  qCount(r){ return Array.isArray(r && r.questions) ? r.questions.length : 0; },
  /** 지금 상태: none · planned · after(면접일 지남) · waiting · ask(결과 물어볼 때) · pass · fail · unknown */
  phase(){
    const r = this.latest(); if(!r) return 'none';
    const d = rrDate(r.interview_date), today = rrToday();   // 2026-10-16c: 면접 날짜는 관리자가 넣은 이용 기간으로 알 수 있어 '날짜 알려 주기'는 뺌
    if(r.result === 'planned') return (d && d < today) ? 'after' : 'planned';
    if(r.result === 'waiting'){
      const base = d || rrDate(r.created_at); const days = base ? Math.round((today - base)/86400000) : 0;
      return days >= 3 ? 'ask' : 'waiting';
    }
    return r.result;
  },
  fieldCount(fid){ return (EXAM_QA[fid] || []).filter(it=>it.cat === '합격자 제보').length; },
  cardHtml(where){
    const r = this.latest(), ph = this.phase();
    const fid = (r && r.field_id) || (where === 'closed' && this.closedFid) || state.dashField || ((state.currentUser||{}).allowed||[])[0] || RR_FIELD_IDS[0];
    const n = this.fieldCount(fid), fname = rrFieldName(fid);
    const added = this.mine.reduce((s,x)=>s+(x.added_count||0), 0);
    const btn = (label, js, primary)=>`<button type="button" class="rr-btn${primary?' primary':''}" onclick="${js}">${label}</button>`;
    let kicker = '결과와 상관없이 남겨 주세요', title = '', desc = '', acts = '';
    const pledgeLine = (state.currentUser && state.currentUser.pledgeAt && (ph === 'none' || ph === 'after' || ph === 'planned'))
      ? (where === 'closed'
        ? `<p class="rr-pledge">가입할 때 <span class="nw"><b>면접&nbsp;후기</b>를</span> 남기기로 했어요. 면접을 봤다면 후기를 남겨 주세요. 후배들에게 큰 도움이 돼요.</p>`
        : `<p class="rr-pledge">가입할 때 <span class="nw"><b>면접&nbsp;후기</b>를</span> 남기기로 약속했어요. 면접을 본 뒤 꼭 남겨&nbsp;주세요.</p>`) : '';
    if(ph === 'none'){
      title = '면접에서 받은 질문을 남겨 주세요';
      desc = `실제 면접 질문은 다음 지원자에게 가장 좋은 연습 문제예요. 남기면 담당자가 확인한 뒤 같은 분야 연습 문항으로 넣어요.${n ? ` 지금까지 합격자들이 남긴 ${escapeHtml(fname)} 질문은 <b>${n}개</b>예요.` : ''}`;
      acts = btn('면접 질문 남기기', "RealReport.open('self')", true);
    }else if(ph === 'planned'){
      title = `${rrMD(r.interview_date) || '면접'} 면접을 응원해요`;
      desc = '면접이 끝나면 기억날 때 받은 질문을 남겨 주세요. 면접일이 지나면 여기서 다시 알려 드릴게요.';
      acts = btn('질문 남기기', "RealReport.open('self')", true);
    }else if(ph === 'after'){
      title = where === 'closed' ? '면접에서 받은 질문을 남겨 주세요' : '면접 어떠셨어요?';
      desc = '잊기 전에 받은 질문을 남겨 주세요. 한두 개만 적어도 다음 지원자에게 큰 도움이 돼요.';
      acts = btn('지금 남기기', "RealReport.open('self')", true);
    }else if(ph === 'waiting' || ph === 'ask'){
      title = ph === 'ask' ? '결과 나왔나요?' : '남겨 주셔서 고마워요';
      kicker = '결과를 알려 주세요';
      desc = `${added ? `남겨 주신 질문 중 <b>${added}개</b>가 연습 문항이 됐어요. ` : ''}결과가 나오면 알려 주세요.`;
      acts = btn('합격했어요', `RealReport.setResult(${r.id},'pass')`, ph === 'ask') + btn('불합격이에요', `RealReport.setResult(${r.id},'fail')`) + btn('질문 더 남기기', "RealReport.open('self')");
    }else if(ph === 'pass'){
      kicker = '합격을 축하해요';
      title = '다음 지원자에게 힘이 돼 주셔서 고마워요';
      desc = `${added ? `남겨 주신 질문 <b>${added}개</b>로 다음 지원자들이 연습하고 있어요. ` : ''}더 생각나는 질문이나 분위기가 있으면 언제든 더 남겨 주세요.`;
      acts = btn('질문 더 남기기', "RealReport.open('self')", true);
    }else{
      title = '남겨 주셔서 고마워요';
      desc = `${added ? `남겨 주신 질문 <b>${added}개</b>가 연습 문항이 됐어요. ` : ''}다른 기관 면접을 보면 그 질문도 남겨 주세요.`;
      acts = btn('질문 더 남기기', "RealReport.open('self')", true);
    }
    return `<div class="rr-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg></div>
      <div class="rr-main"><p class="rr-kicker">${kicker}</p><h3 class="rr-title">${title}</h3><p class="rr-desc">${desc}</p>${pledgeLine}<div class="rr-acts">${acts}</div></div>`;
  },
  async refreshHome(){
    const card = document.getElementById('rr-card'); if(!card) return;
    if(!this.isUser()){ card.style.display = 'none'; this.paintMenu(); return; }
    try{ Notice.check(); }catch(_){}   // 2026-10-20f 공지·답장 창이 먼저, '합격하면 남겨 주세요'는 그다음
    await this.load();
    card.innerHTML = ''; card.style.display = 'none';   // 2026-10-16d: 홈에는 두지 않고 내 메뉴 → 사이드바로
    this.paintMenu(); if(document.getElementById('rr-drawer').classList.contains('on')) this.renderDrawer();
    if(!this.nudged){ this.nudged = true; setTimeout(async ()=>{ let ur = false; try{ ur = await UsageReview.maybe(); }catch(_){} if(!ur){ try{ this.maybeNudge(); }catch(_){} } }, 1600); }   // 2026-10-29a 기간 마지막 3일엔 사용 후기 창이 먼저, 아니면 '면접 질문 남기기'
  },
  async renderClosed(){
    const box = document.getElementById('rr-closed'); if(!box) return;
    await this.load();
    const fid = await this.closedField(); this.closedFid = fid;
    box.innerHTML = this.cardHtml('closed');
    const org = rrOrgShort(fid);
    { const t = document.getElementById('pd-c-title'); if(t) t.textContent = (this.mine && this.mine.length) ? `${org ? org+' 면접 ' : ''}후기를 남겨 주셔서 고마워요` : `${org ? org+' ' : ''}면접은 어떠셨어요?`; }
    // 2026-10-23g: 기간이 끝난 뒤 로그인하면 '면접 질문 남기기' 창을 먼저 띄움 (아직 안 남겼을 때 · 로그인마다 한 번 · '오늘 하루 보지 않기' 존중)
    if(!this.closedNudged){
      this.closedNudged = true;
      const ph = this.phase();
      const kind = (ph === 'none' || ph === 'planned' || ph === 'after') ? 'closed' : (ph === 'ask' ? 'ask' : null);
      if(kind) setTimeout(()=>{ try{ this.maybeNudgeClosed(kind); }catch(_){} }, 700);
    }
  },
  /** 기간이 끝난 사람이 준비했던 기관: 가장 최근에 열린 분야 → 승인된 요청 → 남긴 후기 순 */
  async closedField(){
    const u = state.currentUser || {}; const al = (u.allowed || []).filter(Boolean);
    if(al.length) return al[al.length - 1];
    try{ const { data } = await sb.from('approval_requests').select('field_id').eq('user_id', u.id).eq('status', 'approved').order('created_at', { ascending:false }).limit(1); if(data && data[0] && data[0].field_id) return data[0].field_id; }catch(_){}
    const r = this.latest(); return (r && r.field_id) || '';
  },
  maybeNudgeClosed(kind, tries){
    tries = tries || 0;
    const act = document.querySelector('.screen.active'); if(!act || act.id !== 'screen-pending' || !isClosedExpired()) return;
    try{ if(localStorage.getItem(this.nudgeKey()) === formatYmd(new Date())) return; }catch(_){}
    if(!this.nudgeDue(kind)) return;   // 2026-10-26c 일주일에 한 번 · 이미 질문을 남기고 새 분야 요청도 보낸 사람은 안 띄움
    const busy = document.querySelector('.modal-overlay.active') || (typeof Notice !== 'undefined' && Notice.pending);
    if(busy){ if(tries < 60) clearTimeout(this._nt), this._nt = setTimeout(()=>this.maybeNudgeClosed(kind, tries+1), 3000); return; }
    this.showNudge(kind);
  },
  /* ---- 팝업으로 요청 (2026-10-16c: 로그인할 때마다 한 번) ----
   *  · 아직 아무것도 안 남김 → 홈 카드와 같은 "합격하면 꼭 남겨 주세요" 팝업
   *    (면접일 = 관리자가 넣은 이용 기간 마지막 날. 그날이면 "오늘 면접 보셨나요?")
   *  · 결과 기다린 지 3일 넘음 → "결과 나왔나요?" · 합격/불합격을 알려 준 뒤에는 안 뜸
   *  · 투어·홈 화면 추가 안내·다른 창이 떠 있으면 닫힐 때까지 기다렸다가 띄움 */
  nudgeKey(){ return 'stenotalk_rr_hide_' + ((state.currentUser||{}).id || ''); },
  nudgeSeenKey(){ return 'stenotalk_rr_seen_' + ((state.currentUser||{}).id || ''); },
  /** 2026-10-26c 안내 창 빈도: 마지막으로 띄운 지 7일이 지났을 때만 (면접 당일은 그날 처음이면). 기간 종료자가 질문도 남기고 새 분야 요청도 보냈으면 띄우지 않음 */
  nudgeDue(kind){
    if(kind === 'closed' && this.mine && this.mine.length && typeof Rejoin !== 'undefined' && Rejoin.isMine && Rejoin.isMine(Rejoin.last)) return false;
    let last = 0; try{ last = +localStorage.getItem(this.nudgeSeenKey()) || 0; }catch(_){}
    if(!last) return true;
    if(kind === 'today') return formatYmd(new Date(last)) !== formatYmd(new Date());
    return Date.now() - last >= 7 * 86400000;
  },   // 2026-10-16f: 예전(16b) 'stenotalk_rr_popup_' 값이 남아 팝업이 안 뜨던 문제 → 새 이름
  nudgeKind(){
    const ph = this.phase();
    if(ph === 'none' || ph === 'planned'){ const a = accessInfo((state.currentUser||{}).accessUntil); return (a.until && a.daysLeft === 0) ? 'today' : 'none'; }
    if(ph === 'after' || ph === 'ask') return ph;
    return null;
  },
  maybeNudge(tries){
    tries = tries || 0;
    if(!this.isUser()) return;
    const act = document.querySelector('.screen.active'); if(!act || act.id !== 'screen-dashboard') return;
    if(typeof UsageReview !== 'undefined' && (UsageReview.shownThisLoad || UsageReview.pending)) return;   // 2026-10-29a 사용 후기 창이 떴거나 뜰 차례면 이번엔 쉼
    const kind = this.nudgeKind(); if(!kind) return;
    try{ if(localStorage.getItem(this.nudgeKey()) === formatYmd(new Date())) return; }catch(_){}   // '오늘 하루 보지 않기'를 누른 날만 안 뜸
    if(!this.nudgeDue(kind)) return;   // 2026-10-26c 일주일에 한 번 (면접 당일 'today'는 그날 한 번)
    const busy = document.querySelector('.modal-overlay.active') || (typeof Tour !== 'undefined' && Tour.on) || document.body.classList.contains('hs-open') || document.body.classList.contains('rr-drawer-open') || document.body.classList.contains('nt-panel-open') || (typeof Notice !== 'undefined' && Notice.pending)
      || document.querySelector('.pk-ov.on') || /\b(dbm|hm|sv)-open\b/.test(document.documentElement.className);   // 2026-12-09 연습 도구·토론·도구 모음·친구와 함께 영상 위에서는 띄우지 않음 — 그 뒤에 숨어 열리고 화면 스크롤만 막다가 닫으면 갑자기 나타나던 것
    if(busy){ if(tries < 60) clearTimeout(this._nt), this._nt = setTimeout(()=>this.maybeNudge(tries+1), 3000); return; }
    this.showNudge(kind);
  },
  showNudge(kind){
    this.shownThisLoad = true;   // 2026-10-29a 같은 로그인에 사용 후기 창이 또 뜨지 않게
    const r = this.latest();
    const t = document.getElementById('rrn-title'), d = document.getElementById('rrn-desc'), b = document.getElementById('rrn-body'), go = document.getElementById('rrn-go'), k = document.getElementById('rrn-kicker');
    if(!t) return;
    b.innerHTML = ''; go.style.display = ''; go.textContent = '면접 질문 남기기';
    { const bx = document.querySelector('#modal-rr-nudge .rr-nudge-box'); if(bx) bx.classList.remove('rrs-mode'); }
    go.onclick = ()=>{ this.closeNudge(); this.open('self', this.closedFid ? { field: this.closedFid } : undefined); };
    k.textContent = '결과와 상관없이 남겨 주세요';
    if(kind === 'ask'){
      k.textContent = '결과를 알려 주세요';
      t.textContent = '면접 결과 나왔나요?';
      d.textContent = `${rrMD(r.interview_date) ? rrMD(r.interview_date)+' ' : ''}${rrFieldName(r.field_id)} 면접 결과를 알려 주시면 다음 지원자 안내에 도움이 돼요.`;
      b.innerHTML = `<div class="rr-nudge-chips"><button type="button" class="rr-btn primary" onclick="RealReport.closeNudge(); RealReport.setResult(${r.id},'pass')">합격했어요</button><button type="button" class="rr-btn" onclick="RealReport.closeNudge(); RealReport.setResult(${r.id},'fail')">불합격이에요</button><button type="button" class="rr-btn" onclick="RealReport.closeNudge()">아직 몰라요</button></div>`;
      go.style.display = 'none';
    }else if(kind === 'closed'){   // 2026-10-23g 기간이 끝난 뒤 로그인 → 2026-10-23h 카드 두 장을 옆으로 넘기는 창
      const org = rrOrgShort(this.closedFid), n = this.closedFid ? this.fieldCount(this.closedFid) : 0;
      t.textContent = `${org ? org+' ' : ''}면접은 어떠셨어요?`; k.textContent = ''; d.textContent = '';
      const sent = (typeof Rejoin !== 'undefined') && Rejoin.isMine(Rejoin.last);
      const ic1 = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg>';
      const ic2 = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h5"/><path d="M14.5 16.5l1.8 1.8 3.2-3.6"/></svg>';
      b.innerHTML = `<div class="rrs" aria-roledescription="슬라이드">
        <div class="rrs-track" id="rrs-track" tabindex="0" aria-label="옆으로 넘겨 보세요">
          <section class="rrs-card" aria-label="1 / 2"><div class="rrs-in">
            <span class="rrn-ic" aria-hidden="true">${ic1}</span>
            <p class="rrn-kicker">면접 질문을 남겨 주세요</p>
            <h3 class="rrs-t">${escapeHtml(org ? org+' ' : '')}면접은 어떠셨어요?</h3>
            <p class="rrs-d">기억나는 질문을 한두 개만 적어도 돼요. 남긴 질문은 바로 같은 분야 연습 문항으로 들어가 다음 지원자에게 큰 도움이 돼요. 이름은 보이지 않아요.</p>
            ${n ? `<p class="rrn-count">지금까지 합격자들이 남긴 ${escapeHtml(org || rrFieldName(this.closedFid))} 질문 <b>${n}개</b></p>` : ''}
            <button type="button" class="rr-btn primary rrs-go" onclick="RealReport.slideGo('report')">면접 질문 남기기</button>
          </div></section>
          <section class="rrs-card" aria-label="2 / 2"><div class="rrs-in">
            <span class="rrn-ic" aria-hidden="true">${ic2}</span>
            <p class="rrn-kicker">${sent ? '새 분야 승인 요청' : '다른 기관 면접을 준비하시나요?'}</p>
            <h3 class="rrs-t">${sent ? '승인 요청을 보냈어요' : '새 기관 연습을 열어 드려요'}</h3>
            <p class="rrs-d">${sent ? '담당자가 확인하면 이 화면이 저절로 바뀌고 새 분야로 연습이 열려요.' : '합격한 분야를 고르고 합격 확인 화면(문자·명단 캡처)을 올려 주세요. 담당자가 확인한 뒤 새 분야로 연습이 다시 열려요.'}</p>
            <button type="button" class="rr-btn primary rrs-go" onclick="RealReport.slideGo('rejoin')">${sent ? '보낸 요청 확인하기' : '새 기관 승인 요청하기'}</button>
          </div></section>
        </div>
        <div class="rrs-nav">
          <button type="button" class="rrs-arr" id="rrs-prev" aria-label="이전 카드" onclick="RealReport.slideTo(0)"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l-6 6 6 6"/></svg></button>
          <span class="rrs-dots"><button type="button" class="on" aria-label="1번 카드" onclick="RealReport.slideTo(0)"></button><button type="button" aria-label="2번 카드" onclick="RealReport.slideTo(1)"></button></span>
          <button type="button" class="rrs-arr" id="rrs-next" aria-label="다음 카드" onclick="RealReport.slideTo(1)"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4l6 6-6 6"/></svg></button>
        </div>
      </div>`;
      go.style.display = 'none';
      document.querySelector('#modal-rr-nudge .rr-nudge-box').classList.add('rrs-mode');
      this.slideInit();
    }else if(kind === 'after' || kind === 'today'){
      t.textContent = kind === 'today' ? '오늘 면접 보셨나요?' : '면접 어떠셨어요?';
      d.textContent = '잊기 전에 받은 질문을 남겨 주세요. 한두 개만 적어도 다음 지원자에게 큰 도움이 돼요. 남기면 담당자가 확인한 뒤 같은 분야 연습 문항으로 넣어요.';
    }else{
      const fid = state.dashField || ((state.currentUser||{}).allowed||[])[0] || RR_FIELD_IDS[0];
      const n = this.fieldCount(fid);
      t.textContent = '면접에서 받은 질문을 남겨 주세요';
      d.textContent = '실제 면접 질문은 다음 지원자에게 가장 좋은 연습 문제예요. 남기면 담당자가 확인한 뒤 같은 분야 연습 문항으로 넣어요.';
      if(n) b.innerHTML = `<p class="rrn-count">지금까지 합격자들이 남긴 ${escapeHtml(rrFieldName(fid))} 질문 <b>${n}개</b></p>`;
    }
    document.getElementById('modal-rr-nudge').classList.add('active');
    try{ localStorage.setItem(this.nudgeSeenKey(), String(Date.now())); }catch(_){}
    try{ Activity.log('real_report_nudge', { kind }); }catch(_){}
  },
  closeNudge(){ const m = document.getElementById('modal-rr-nudge'); if(m) m.classList.remove('active'); },
  /* ---- 2026-10-23h 기간 종료 창의 카드 두 장 (휴대폰은 손가락으로 밀기, PC는 점·화살표) ---- */
  slideIdx(){ const tr = document.getElementById('rrs-track'); if(!tr) return 0; return Math.round(tr.scrollLeft / Math.max(1, tr.querySelector('.rrs-card').offsetWidth)); },
  slidePaint(){
    const i = this.slideIdx();
    document.querySelectorAll('#modal-rr-nudge .rrs-dots button').forEach((d,j)=>{ d.classList.toggle('on', j===i); d.setAttribute('aria-current', j===i ? 'true' : 'false'); });
    const pv = document.getElementById('rrs-prev'), nx = document.getElementById('rrs-next'); if(pv) pv.disabled = i===0; if(nx) nx.disabled = i===1;
  },
  slideTo(i){ const tr = document.getElementById('rrs-track'); if(!tr) return; const c = tr.querySelectorAll('.rrs-card')[i]; if(c) tr.scrollTo({ left: c.offsetLeft - tr.firstElementChild.offsetLeft, behavior:'smooth' }); },
  slideInit(){
    const tr = document.getElementById('rrs-track'); if(!tr) return;
    tr.scrollLeft = 0; this.slidePaint();
    tr.onscroll = ()=>{ cancelAnimationFrame(this._sr); this._sr = requestAnimationFrame(()=>this.slidePaint()); };
    tr.onkeydown = e=>{ if(e.key === 'ArrowRight'){ e.preventDefault(); this.slideTo(1); } else if(e.key === 'ArrowLeft'){ e.preventDefault(); this.slideTo(0); } };
    // 처음 뜰 때 한 번 살짝 밀렸다 돌아와서 '옆에 카드가 더 있다'는 걸 알려 줌 (움직임 줄이기 설정이면 생략)
    let reduce = false; try{ reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){}
    const wrap = tr.parentElement; if(!reduce && wrap) setTimeout(()=>{ wrap.classList.add('rrs-peek'); setTimeout(()=>wrap.classList.remove('rrs-peek'), 2100); }, 650);
  },
  slideGo(which){
    this.closeNudge();
    if(which === 'report'){ this.open('self', this.closedFid ? { field: this.closedFid } : undefined); return; }
    const sec = document.getElementById('pd-rejoin'); if(!sec) return;
    sec.scrollIntoView({ behavior:'smooth', block:'start' });
    sec.classList.add('pd-flash'); setTimeout(()=>sec.classList.remove('pd-flash'), 1600);
    try{ Activity.log('closed_slide_rejoin'); }catch(_){}
    setTimeout(()=>{ const f = document.getElementById('pd-rj-field'); if(f && !document.getElementById('pd-rj-form').hidden) try{ f.focus({ preventScroll:true }); }catch(_){} }, 600);
  },
  hideToday(){ try{ localStorage.setItem(this.nudgeKey(), formatYmd(new Date())); }catch(_){} this.closeNudge(); try{ Activity.log('real_report_hide_today'); }catch(_){} showToast('일주일 동안 다시 띄우지 않을게요. 내 메뉴의 "면접 질문 남기기"에서 언제든 남길 수 있어요.'); },
  /* ---- 2026-10-16d: 홈 카드 대신 오른쪽 사이드바 (내 메뉴 → 면접 질문 남기기) ---- */
  /** 로그아웃하면 이전 계정의 후기·팝업 상태를 비움 (같은 창에서 다른 계정으로 로그인해도 팝업이 다시 뜨게) */
  reset(){ this.mine = []; this.loaded = false; this.nudged = false; this.closedNudged = false; this.closedFid = ''; clearTimeout(this._nt); try{ this.closeDrawer(); this.closeNudge(); this.close(); }catch(_){} this.paintMenu(); },
  needsAttention(){ const ph = this.phase(); return ph === 'none' || ph === 'after' || ph === 'ask'; },
  paintMenu(){
    const show = this.isUser(), adm = !!(state.currentUser && state.currentUser.isAdmin);
    const item = document.getElementById('rr-menu-item');
    if(item){ item.style.display = (show || adm) ? '' : 'none'; item.firstChild.textContent = adm ? '면접 후기 모아보기' : '면접 질문 남기기'; }   // 관리자: 관리자 전용 '면접 후기' 화면으로
    const att = show && this.needsAttention();
    const d1 = document.getElementById('rr-menu-dot'); if(d1) d1.hidden = !att;
    const d2 = document.getElementById('rr-av-dot'); if(d2) d2.hidden = !att;
  },
  async openDrawer(){
    if(state.currentUser && state.currentUser.isAdmin){ openAdminScreen('reports'); return; }
    const dr = document.getElementById('rr-drawer'); if(!dr) return;
    dr.classList.add('on'); dr.setAttribute('aria-hidden', 'false'); document.body.classList.add('rr-drawer-open');
    this.renderDrawer();
    await this.load(); this.renderDrawer(); this.paintMenu();
    setTimeout(()=>{ try{ document.getElementById('rr-dr-x').focus(); }catch(_){} }, 50);
    try{ Activity.log('real_report_drawer'); }catch(_){}
  },
  closeDrawer(){ const dr = document.getElementById('rr-drawer'); if(!dr) return; dr.classList.remove('on'); dr.setAttribute('aria-hidden', 'true'); document.body.classList.remove('rr-drawer-open'); },
  renderDrawer(){
    const c = document.getElementById('rr-dr-card'), l = document.getElementById('rr-dr-list'); if(!c || !l) return;
    c.innerHTML = this.cardHtml('drawer');
    const rows = this.mine.filter(r=>this.qCount(r));
    l.innerHTML = rows.length ? rows.map(r=>{
      const meta = [rrFieldName(r.field_id), r.org, r.interview_date ? String(r.interview_date).slice(0,10).replace(/-/g,'.') : ''].filter(Boolean).map(escapeHtml).join(' · ');
      return `<article class="rr-dr-item"><div class="rr-dr-meta"><span>${meta}</span><span class="ra-res ${rrRes(r.result)}">${RR_RESULT[rrRes(r.result)]||''}</span></div>
        <ol>${(r.questions||[]).map(q=>`<li>${escapeHtml(q.q||'')}${(q.follow||[]).length ? `<ul>${q.follow.map(f=>`<li>${escapeHtml(f)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ol>
        ${r.added_count ? `<p class="rr-dr-added">연습 문항이 된 질문 ${r.added_count}개</p>` : ''}</article>`;
    }).join('') : this.err ? '<p class="rr-dr-empty">남긴 질문을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 열어 주세요.</p>' : '<p class="rr-dr-empty">아직 남긴 질문이 없어요. 면접을 보고 나면 기억나는 질문을 남겨 주세요.</p>';   // 2026-12-09 못 읽은 것과 없는 것을 나눔
  },
  async setResult(id, result){
    try{
      const { error } = await sb.rpc('set_report_result', { p_id: id, p_result: result });
      if(error) throw error;
      try{ Activity.log('real_report_result', { result }); }catch(_){}
      showToast(result === 'pass' ? '합격을 축하해요! 생각나는 질문이 있으면 더 남겨 주세요.' : '알려 주셔서 고마워요.', 'ok');
      await this.load(); this.rerender();
    }catch(e){ showToast(rrErrMsg(e), 'warn'); }
  },
  rerender(){
    this.paintMenu(); const dr = document.getElementById('rr-drawer'); if(dr && dr.classList.contains('on')) this.renderDrawer();
    const cl = document.getElementById('rr-closed'); if(cl && cl.offsetParent) cl.innerHTML = this.cardHtml('closed');
  },
  /* ---- 남기기 창 ---- */
  open(mode, opt){
    opt = opt || {};
    this.mode = mode; this.editId = null; this.editRow = null;
    const isPhone = mode === 'phone', isPlan = mode === 'plan';
    let r = null;
    if(isPhone) r = opt.report || null;
    else { const l = this.latest(); if(l && (isPlan ? l.result === 'planned' : true) && !(isPlan && this.qCount(l))) r = l; }
    if(r){ this.editId = r.id; this.editRow = r; }
    const $ = id=>document.getElementById(id);
    $('rr-title').textContent = isPhone ? (r ? '면접 후기 고치기' : '전화로 받은 면접 후기 입력') : isPlan ? '면접 날짜 알려 주기' : (r && this.qCount(r) ? '면접 질문 더 남기기' : '실제 면접 질문 남기기');
    $('rr-desc').textContent = isPhone ? '전화로 들은 질문을 한 줄에 하나씩 적어 주세요. 저장하면 그 분야 연습 문항(합격자 제보)에 바로 들어가요.'
      : isPlan ? '면접 날짜를 알려 주시면 면접이 끝난 뒤 질문을 남겨 달라고 다시 알려 드려요.'
      : '기억나는 만큼만 적어도 돼요. 남긴 질문은 바로 같은 분야 연습 문항(합격자 제보)으로 들어가 다음 지원자들이 연습해요. 이름은 보이지 않아요.';
    // 분야
    const allowed = ((state.currentUser||{}).allowed || []).filter(Boolean);
    const ids = isPhone || (state.currentUser||{}).isAdmin ? RR_FIELD_IDS : RR_FIELD_IDS.slice().sort((a,b)=>(allowed.includes(b)?1:0)-(allowed.includes(a)?1:0));
    const defField = (r && r.field_id) || opt.field || (isClosedExpired() && this.closedFid) || (allowed.includes(state.dashField) ? state.dashField : allowed[0]) || RR_FIELD_IDS[0];   // 2026-10-23g
    $('rr-field').innerHTML = ids.map(id=>`<option value="${id}"${id===defField?' selected':''}>${escapeHtml(rrFieldName(id))}</option>`).join('');
    $('rr-org').value = (r && r.org) || '';
    $('rr-date').value = (r && r.interview_date) ? String(r.interview_date).slice(0,10) : (!isPhone && (state.currentUser||{}).accessUntil ? String(state.currentUser.accessUntil).slice(0,10) : '');
    $('rr-format').value = (r && r.format_note) || '';
    $('rr-tips').value = (r && r.tips) || '';
    this.result = r ? (r.result === 'planned' && !isPlan ? 'waiting' : r.result) : (isPhone ? 'pass' : 'waiting');
    this.paintResult();
    // 사람 (관리자 전화 입력)
    $('rr-person-row').hidden = !isPhone;
    if(isPhone){
      const users = (state.adminUsers||[]).filter(u=>!u.is_admin).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko'));
      const sel = r ? (r.user_id || '') : (opt.userId || '');
      $('rr-user').innerHTML = `<option value="">가입하지 않은 사람 (이름만 적기)</option>` + users.map(u=>`<option value="${u.id}"${u.id===sel?' selected':''}>${escapeHtml(u.name||'')}${u.phone?' · '+escapeHtml(u.phone):''}</option>`).join('');
      $('rr-pname').value = (r && r.person_name) || '';
      this.pickUser();
    }
    $('rr-result-wrap').hidden = isPlan;
    $('rr-q-wrap').hidden = isPlan;
    $('rr-date-hint').textContent = isPlan ? '필수' : '선택';
    // 질문 줄
    $('rr-qs').innerHTML = '';
    const qs = r && Array.isArray(r.questions) ? r.questions : [];
    qs.forEach(q=>this.addRow(q.q, (q.follow||[]).join('\n')));
    if(!isPlan) for(let i = qs.length; i < (isPhone ? 1 : 3); i++) this.addRow();
    $('rr-paste').hidden = !isPhone; $('rr-paste-text').value = '';
    $('rr-err').textContent = '';
    $('rr-send').textContent = isPlan ? '날짜 저장' : (isPhone ? '저장' : '남기기');
    $('rr-send').disabled = false;
    $('modal-rr').classList.add('active');
    setTimeout(()=>{ try{ (isPlan ? $('rr-date') : (isPhone ? $('rr-paste-text') : $('rr-qs').querySelector('textarea'))).focus(); }catch(_){} }, 60);
    try{ if(!isPhone) Activity.log('real_report_open', { mode }); }catch(_){}
  },
  openPhone(opt){ if(!state.currentUser || !state.currentUser.isAdmin) return; this.open('phone', opt); },
  pickUser(){
    const sel = document.getElementById('rr-user'), nm = document.getElementById('rr-pname');
    if(!sel || !nm) return;
    nm.hidden = !!sel.value;
    if(sel.value){ const u = (state.adminUsers||[]).find(x=>x.id===sel.value); if(u && u.allowed_fields && u.allowed_fields[0] && !this.editId){ const f = document.getElementById('rr-field'); if(f && !u.allowed_fields.includes(f.value)) f.value = u.allowed_fields[0]; } }
  },
  close(){ document.getElementById('modal-rr').classList.remove('active'); },
  pickResult(v){ this.result = v; this.paintResult(); },
  paintResult(){ document.querySelectorAll('#rr-result .chip').forEach(c=>c.classList.toggle('sel', c.dataset.val === this.result)); },
  addRow(q, follow){
    const ol = document.getElementById('rr-qs'); if(!ol) return;
    if(ol.children.length >= 30){ showToast('질문은 30개까지 남길 수 있어요'); return; }
    const li = document.createElement('li'); li.className = 'rr-q';
    li.innerHTML = `<div class="rr-q-line"><textarea class="rr-in rr-qt" rows="2" maxlength="300" placeholder="예: 우리 기관에 지원한 이유는 무엇인가요?"></textarea><button type="button" class="rr-x" onclick="RealReport.removeRow(this)" aria-label="이 질문 지우기" title="이 질문 지우기">×</button></div>
      <textarea class="rr-in rr-ft" rows="2" maxlength="900" placeholder="이어서 받은 꼬리질문 (한 줄에 하나)"${follow ? '' : ' hidden'}></textarea>
      <button type="button" class="rr-link rr-fbtn" onclick="RealReport.showFollow(this)"${follow ? ' hidden' : ''}>+ 꼬리질문도 있었어요</button>`;
    li.querySelector('.rr-qt').value = q || '';
    li.querySelector('.rr-ft').value = follow || '';
    ol.appendChild(li);
    return li;
  },
  removeRow(btn){ const li = btn.closest('li'); if(!li) return; const ol = li.parentNode; li.remove(); if(ol && !ol.children.length) this.addRow(); },
  showFollow(btn){ const li = btn.closest('li'); if(!li) return; const ft = li.querySelector('.rr-ft'); ft.hidden = false; btn.hidden = true; ft.focus(); },
  togglePaste(){ const p = document.getElementById('rr-paste'); p.hidden = !p.hidden; if(!p.hidden) document.getElementById('rr-paste-text').focus(); },
  applyPaste(){
    const ta = document.getElementById('rr-paste-text'); const list = rrParseLines(ta.value);
    if(!list.length){ showToast('붙여 넣은 질문이 없어요'); return; }
    const ol = document.getElementById('rr-qs');
    [...ol.children].forEach(li=>{ if(!li.querySelector('.rr-qt').value.trim() && !li.querySelector('.rr-ft').value.trim()) li.remove(); });
    list.forEach(it=>this.addRow(it.q, it.follow.join('\n')));
    ta.value = ''; if(this.mode !== 'phone') document.getElementById('rr-paste').hidden = true;
    showToast(`질문 ${list.length}개를 넣었어요. 아래에서 확인해 주세요.`, 'ok');
  },
  collect(){
    const out = [];
    document.querySelectorAll('#rr-qs .rr-q').forEach(li=>{
      const q = li.querySelector('.rr-qt').value.replace(/\s+/g,' ').trim();
      const follow = li.querySelector('.rr-ft').value.split(/\r?\n/).map(s=>s.replace(/^(ㄴ|└|↳|→|->|[-•*·])\s*/,'').replace(/\s+/g,' ').trim()).filter(s=>s.length >= 3).slice(0,5);
      if(q) out.push({ q, follow });
    });
    return out;
  },
  async submit(){
    const $ = id=>document.getElementById(id); const err = $('rr-err'); err.textContent = '';
    const isPlan = this.mode === 'plan', isPhone = this.mode === 'phone';
    // 붙여넣기 칸에 남은 글이 있으면 먼저 목록에 넣기
    if(!isPlan && $('rr-paste-text').value.trim()) this.applyPaste();
    const qs = isPlan ? [] : this.collect();
    const date = $('rr-date').value;
    if(isPlan && !date){ err.textContent = '면접 날짜를 골라 주세요.'; $('rr-date').focus(); return; }
    if(!isPlan){
      const bad = qs.find(x=>x.q.length < 5 || !/[가-힣]/.test(x.q));
      if(!qs.length){ err.textContent = '받은 질문을 하나 이상 적어 주세요.'; const t = $('rr-qs').querySelector('.rr-qt'); if(t) t.focus(); return; }
      if(bad){ err.textContent = `"${bad.q.slice(0,20)}" — 질문을 조금 더 자세히 적어 주세요 (5자 이상).`; return; }
    }
    if(isPhone && !$('rr-user').value && !$('rr-pname').value.trim()){ err.textContent = '누구의 후기인지 골라 주세요 (가입하지 않았으면 이름).'; $('rr-pname').focus(); return; }
    const p = { field_id: $('rr-field').value, org: $('rr-org').value.trim(), interview_date: date || null,
      result: isPlan ? 'planned' : this.result, format_note: $('rr-format').value.trim(), tips: $('rr-tips').value.trim(), questions: qs };
    if(this.editId) p.id = this.editId;
    if(isPhone){ p.source = 'phone'; p.person_name = $('rr-pname').value.trim(); if(!this.editRow || this.editRow.source === 'phone') p.user_id = $('rr-user').value || null; }
    const btn = $('rr-send'); btn.disabled = true; const old = btn.textContent; btn.textContent = '저장하는 중…';
    try{
      const { data, error } = await sb.rpc('submit_interview_report', { p });
      if(error) throw error;
      const added = (data && data.added) || 0, dup = (data && data.duplicate) || 0;
      try{ Activity.log('real_report', { mode:this.mode, field:p.field_id, n:qs.length, added, dup, result:p.result }); }catch(_){}
      this.close();
      showToast(isPlan ? `${rrMD(date)} 면접을 기억해 둘게요. 면접이 끝나면 질문을 남겨 주세요.`
        : (added || dup) ? `${isPhone ? '저장했어요.' : '남겨 주셔서 고마워요!'} 새 질문 ${added}개가 연습 문항에 들어갔어요${dup ? ` (이미 있던 질문 ${dup}개는 건너뜀)` : ''}.`
        : `${isPhone ? '저장했어요.' : '남겨 주셔서 고마워요!'} 담당자가 확인한 뒤 연습 문항에 넣을게요.`, 'ok');   // 2026-11-13g 대학: 후기 질문은 '후기 질문 정리'에서 확인 후 넣음 ('새 질문 0개' 대신)
      if(added){ try{ QuestionBank.load(true); }catch(_){} }
      if(isPhone){ try{ ReportAdmin.load(true); }catch(_){} }
      else { await this.load(); this.rerender(); }
    }catch(e){ err.textContent = rrErrMsg(e); }
    finally{ btn.disabled = false; btn.textContent = old; }
  },
};

/* ---------------- 승인 대기: 서류 합격 증빙 올리기 ---------------- */
const Approval = {
  file:null, last:null, showForm:false,
  async load(){
    if(!state.currentUser) return null;
    try{ const { data, error } = await sb.from('approval_requests').select('*').eq('user_id', state.currentUser.id).order('created_at', { ascending:false }).limit(1); if(error) throw error; this.last = (data && data[0]) || null; this.err = false; }
    catch(e){ console.warn('[승인 요청 불러오기]', (e && e.message) || e); this.last = null; this.err = true; }   // 2026-12-09 err: 못 읽었으면 '보낸 요청 없음'으로 보고 다시 보내게 하지 않음
    return this.last;
  },
  render(){
    const $ = id=>document.getElementById(id);
    const sel = $('pd-ap-field'); if(!sel) return;
    if(!sel.options.length) sel.innerHTML = `<option value="">분야를 골라 주세요</option>` + RR_FIELD_IDS.map(id=>`<option value="${id}">${escapeHtml(rrFieldName(id))}</option>`).join('');
    const r = this.last, sent = $('pd-ap-sent'), form = $('pd-apply-form');
    const pending = r && r.status === 'submitted' && !this.showForm;
    const rejected = !pending && r && r.status === 'rejected' && r.admin_note;
    /* 2026-10-26h: 상태마다 화면이 하는 일 하나 — 제목·설명·순서 표시를 상태에 맞게 */
    const st = pending ? 'sent' : rejected ? 'rejected' : 'new';
    const nm = `<b id="pd-name">${escapeHtml((state.currentUser && state.currentUser.name) || '회원')}</b>`;
    const T = {
      new:      ['가입 완료 · 승인 전', '합격한 분야를 알려 주세요', `${nm}님, ZAVAPASS는 <b>서류 합격자 전용</b>이에요. 서류에 합격한 분야를 보내 주시면 담당자가 확인하고 연습을 열어 드려요.`],
      sent:     ['담당자 확인 중', '담당자가 확인하고 있어요', `${nm}님, 승인 요청을 잘 받았어요. 확인되면 <b>이 화면이 저절로 바뀌고</b> 바로 연습할 수 있어요.`],
      rejected: ['다시 보내 주세요', '승인 요청을 다시 보내 주세요', `${nm}님, 담당자가 남긴 사유를 확인하고 아래에서 다시 보내 주세요.`],
    }[st];
    const w = $('pd-wait'); if(w) w.dataset.st = st;
    if($('pd-chip-t')) $('pd-chip-t').textContent = T[0]; if($('pd-title')) $('pd-title').textContent = T[1]; if($('pd-lead')) $('pd-lead').innerHTML = T[2];
    const f1 = $('pd-f1'), f2 = $('pd-f2');
    if(f1){ f1.className = pending ? 'done' : 'on'; } if(f2){ f2.className = pending ? 'on' : ''; }
    if($('pd-after')) $('pd-after').hidden = !pending;
    const note = $('pd-note'); if(note){ note.className = 'pd-note'; note.textContent = pending ? '승인 전에는 면접 연습과 자기소개 코치를 쓸 수 없어요.' : '카카오톡으로 보냈다면 기다리시면 돼요. 승인되면 이 화면이 저절로 바뀌어요.'; }
    if(note && this.err && !r) note.textContent = '보낸 요청을 불러오지 못했어요(인터넷 연결을 확인해 주세요). 이미 보냈다면 다시 보내지 않아도 돼요 — 승인되면 이 화면이 저절로 바뀌어요.';   // 2026-12-09 못 읽었을 때 새로 보내라는 화면만 보이던 것
    if(pending){
      sent.hidden = false; form.hidden = true;
      const at = new Date(r.created_at);
      sent.innerHTML = `<div class="pd-sent-card"><p class="pd-sent-t"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10.5l3.2 3L15 6.5"/></svg>보낸 요청</p>
        <p class="pd-sent-d"><b>${escapeHtml(rrFieldName(r.field_id))}</b>${r.org && r.org !== rrFieldName(r.field_id) ? ' · '+escapeHtml(r.org) : ''}<br><small>${at.getMonth()+1}월 ${at.getDate()}일 ${String(at.getHours()).padStart(2,'0')}:${String(at.getMinutes()).padStart(2,'0')}에 보냄${r.proof_path ? ' · 캡처 1개' : ''}</small></p></div>
        <div class="pd-sent-links"><button type="button" class="rr-link" onclick="Approval.again()">잘못 보냈어요 · 다시 보내기</button><button type="button" class="rr-link" onclick="pendingKakao()">급하면 카카오톡으로 알리기</button></div>`;
    }else{
      sent.hidden = !(r && r.status === 'rejected' && r.admin_note);
      if(!sent.hidden) sent.innerHTML = pdRejectHtml(r, true);   // 2026-10-23f 반려 사유를 눈에 띄는 상자로 · 26g 카톡으로 캡처 보내기
      form.hidden = false;
      if(r && !sel.value){ sel.value = r.field_id || ''; }
    }
  },
  again(){ this.showForm = true; this.render(); try{ document.getElementById('pd-ap-field').focus(); }catch(_){} },
  pick(input){
    const f = input.files && input.files[0]; const name = document.getElementById('pd-ap-file-name'), prev = document.getElementById('pd-ap-prev');
    this.file = null; prev.hidden = true; prev.innerHTML = '';
    if(!f){ name.textContent = '파일 고르기'; return; }
    const okType = /^image\//.test(f.type) || f.type === 'application/pdf' || /\.(heic|heif|pdf|jpe?g|png|webp)$/i.test(f.name);
    if(!okType){ showToast('사진(캡처)이나 PDF만 올릴 수 있어요', 'warn'); input.value = ''; name.textContent = '파일 고르기'; return; }
    if(f.size > 20*1024*1024){ showToast('파일이 너무 커요 (20MB 넘음). 캡처로 다시 찍어 주세요', 'warn'); input.value = ''; name.textContent = '파일 고르기'; return; }
    this.file = f; name.textContent = f.name.length > 28 ? f.name.slice(0,25)+'…' : f.name;
    if(/^image\/(jpeg|png|webp|gif)$/.test(f.type)){ const u = URL.createObjectURL(f); try{ if(prev._u) URL.revokeObjectURL(prev._u); }catch(_){} prev._u = u; prev.innerHTML = `<img src="${u}" alt="올릴 캡처 미리보기">`; prev.hidden = false; }   /* 2026-12-09 고를 때마다 앞 미리보기를 메모리에 남기던 것 → 놓음 */
  },
  /** 큰 사진은 줄여서 올림 (긴 변 2000px, JPEG) — HEIC·PDF는 그대로 */
  async shrink(f){
    if(!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size <= 2.5*1024*1024) return f;
    try{
      const bmp = await createImageBitmap(f); const k = Math.min(1, 2000/Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise(res=>c.toBlob(res, 'image/jpeg', 0.85));
      return blob && blob.size < f.size ? new File([blob], f.name.replace(/\.\w+$/, '')+'.jpg', { type:'image/jpeg' }) : f;
    }catch(_){ return f; }
  },
  async submit(){
    const $ = id=>document.getElementById(id);
    const field = $('pd-ap-field').value, memo = $('pd-ap-memo').value.trim();
    const org = field ? rrFieldName(field) : '';   // 2026-10-19: 기관·직렬 칸 삭제 — 고른 분야 이름을 그대로 저장 (DB에서 org는 필수 칸)
    if(!field){ showToast('서류에 합격한 분야를 골라 주세요', 'warn'); $('pd-ap-field').focus(); return; }
    const btn = $('pd-ap-send'); btn.disabled = true; btn.textContent = '보내는 중…';
    try{
      // 2026-10-19: 합격 확인 캡처 없이 분야·기관만으로 요청 (캡처 칸 삭제)
      const { error } = await sb.from('approval_requests').insert({ user_id: state.currentUser.id, field_id: field, org, memo: memo || null, proof_path: null });
      if(error) throw error;
      try{ Activity.log('approval_request', { field }); }catch(_){}
      this.showForm = false;
      await this.load(); this.render();
      showToast('승인 요청을 보냈어요. 확인되면 화면이 저절로 바뀌어요.', 'ok');
    }catch(e){
      const m = String((e && e.message) || e);
      showToast(m === 'too_big' ? '파일이 6MB를 넘어요. 화면 캡처로 다시 올려 주세요.' : /하루에/.test(m) ? m.replace(/^.*?하루에/, '하루에') : /mime|type/i.test(m) ? '사진(JPG·PNG)이나 PDF로 올려 주세요.' : /fetch|network/i.test(m) ? '인터넷 연결을 확인한 뒤 다시 시도해 주세요.' : '보내지 못했어요. 카카오톡으로 보내 주세요.', 'warn');
      console.warn('[승인 요청]', m);
    }finally{ btn.disabled = false; btn.textContent = '승인 요청 보내기'; }
  },
};

/* ---------------- 기간 종료자: 새 기관 승인 요청 (2026-10-23a) ----------------
 * 한 번 권한을 받았다가 기간이 끝난 사람이 다른 기관에 서류 합격했을 때.
 * approval_requests 표를 그대로 쓰고(interview_date 칸 추가), 캡처는 approval-proof 저장소(비공개, 본인 폴더)에 올림.
 * 담당자가 권한 창에서 새 분야 체크·이용 기간을 정하면 1분 안에 자동으로 홈으로 들어감. */
/** 2026-10-23f: 반려된 승인 요청 — 담당자가 적은 반려 사유를 눈에 띄게 (첫 승인·새 분야 요청 공통) */
function pdRejectHtml(r, first){
  const at = r && (r.reviewed_at || r.updated_at || r.created_at) ? new Date(r.reviewed_at || r.updated_at || r.created_at) : null;
  return `<div class="pd-reject" role="alert">
    <p class="pd-reject-t"><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 6v4.6M10 13.6v.1"/></svg>승인 요청이 반려됐어요</p>
    <p class="pd-reject-l">반려 사유${at && !isNaN(at) ? ` <small>${at.getMonth()+1}월 ${at.getDate()}일</small>` : ''}</p>
    <p class="pd-reject-n">${escapeHtml(r.admin_note)}</p>
    <p class="pd-reject-h">위 내용을 고쳐서 아래에서 다시 보내 주세요.${first ? ' 캡처·서류를 보내야 하면 카카오톡으로 보내 주세요.' : ''}</p>${first ? `
    <button type="button" class="pd-kakao pd-reject-kk" onclick="pendingKakao()"><svg class="kk-ic" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M10 3C5.6 3 2 5.8 2 9.2c0 2.2 1.5 4.1 3.7 5.2l-.8 2.9c-.1.3.2.5.4.3l3.4-2.3c.4 0 .9.1 1.3.1 4.4 0 8-2.8 8-6.2S14.4 3 10 3z"/></svg>카카오톡으로 캡처 보내기</button>` : ''}
  </div>`;
}
const Rejoin = {
  file:null, last:null, showForm:false,
  async load(){
    if(!state.currentUser) return null;
    try{ const { data, error } = await sb.from('approval_requests').select('*').eq('user_id', state.currentUser.id).order('created_at', { ascending:false }).limit(1); if(error) throw error; this.last = (data && data[0]) || null; }
    catch(e){ console.warn('[새 분야 요청 불러오기]', (e && e.message) || e); this.last = null; }
    return this.last;
  },
  /** 기간이 끝난 뒤에 보낸 요청만 '재신청'으로 봄 (예전 첫 승인 요청은 제외) */
  isMine(r){
    if(!r || r.status !== 'submitted') return false;
    const u = state.currentUser || {}; const a = accessInfo(u.accessUntil);
    if(a.until && new Date(r.created_at) < a.until) return false;
    return true;
  },
  render(){
    const $ = id=>document.getElementById(id);
    const sel = $('pd-rj-field'); if(!sel) return;
    const mine = (state.currentUser && state.currentUser.allowed) || [];
    if(!sel.options.length){
      sel.innerHTML = `<option value="">분야를 골라 주세요</option>` + RR_FIELD_IDS.map(id=>`<option value="${id}">${escapeHtml(rrFieldName(id))}</option>`).join('');
    }
    const r = this.last, sent = $('pd-rj-sent'), form = $('pd-rj-form'), chip = $('pd-rj-chip');
    const pending = this.isMine(r) && !this.showForm;
    if(chip) chip.textContent = pending ? '새 분야 승인 요청' : (r && r.status === 'rejected' && r.admin_note && this.isMineRejected(r)) ? '승인 요청 반려' : '다른 기관 면접을 준비하시나요?';
    if(pending){
      sent.hidden = false; form.hidden = true;
      const at = new Date(r.created_at);
      const dt = r.interview_date ? ' · 면접일 ' + String(r.interview_date).slice(5,7).replace(/^0/,'') + '월 ' + String(r.interview_date).slice(8,10).replace(/^0/,'') + '일' : '';
      sent.innerHTML = `<p class="pd-sent-t"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10.5l3.2 3L15 6.5"/></svg>승인 요청을 보냈어요</p>
        <p class="pd-sent-d">${escapeHtml(rrFieldName(r.field_id))}${dt}<br><small>${at.getMonth()+1}월 ${at.getDate()}일 ${String(at.getHours()).padStart(2,'0')}:${String(at.getMinutes()).padStart(2,'0')}에 보냄${r.proof_path ? ' · 캡처 1장' : ''}</small></p>
        <p class="pd-sent-n">담당자가 확인하면 이 화면이 저절로 바뀌고 새 분야로 연습이 열려요. 급하면 아래 카카오톡으로 알려 주세요.</p>
        <button type="button" class="rr-link" onclick="Rejoin.again()">잘못 보냈어요 · 다시 보내기</button>
        <div class="pd-acts pd-acts2" style="margin-top:10px;"><button type="button" class="d3-btn d3-btn-primary" id="pd-rj-check" onclick="Rejoin.check()">승인됐는지 확인하기</button></div>`;
    }else{
      const rejected = r && r.status === 'rejected' && r.admin_note && this.isMineRejected(r);
      sent.hidden = !rejected;
      if(rejected) sent.innerHTML = pdRejectHtml(r);   // 2026-10-23f
      form.hidden = false;
    }
  },
  isMineRejected(r){ const u = state.currentUser || {}; const a = accessInfo(u.accessUntil); return !(a.until && new Date(r.created_at) < a.until); },
  again(){ this.showForm = true; this.render(); },
  pick(input){
    const f = input.files && input.files[0]; const name = document.getElementById('pd-rj-file-name'), fn = document.getElementById('pd-rj-fn'), prev = document.getElementById('pd-rj-prev');
    this.file = null; prev.hidden = true; prev.innerHTML = '';
    if(!f){ name.textContent = '파일 고르기'; fn.textContent = '아직 고르지 않았어요'; return; }
    const okType = /^image\//.test(f.type) || f.type === 'application/pdf' || /\.(heic|heif|pdf|jpe?g|png|webp)$/i.test(f.name);
    if(!okType){ showToast('사진(캡처)이나 PDF만 올릴 수 있어요', 'warn'); input.value = ''; name.textContent = '파일 고르기'; fn.textContent = '아직 고르지 않았어요'; return; }
    if(f.size > 20*1024*1024){ showToast('파일이 너무 커요 (20MB 넘음). 캡처로 다시 찍어 주세요', 'warn'); input.value = ''; name.textContent = '파일 고르기'; fn.textContent = '아직 고르지 않았어요'; return; }
    this.file = f; name.textContent = '다른 파일 고르기'; fn.textContent = f.name.length > 28 ? f.name.slice(0,25)+'…' : f.name;
    if(/^image\/(jpeg|png|webp|gif)$/.test(f.type)){ const u = URL.createObjectURL(f); try{ if(prev._u) URL.revokeObjectURL(prev._u); }catch(_){} prev._u = u; prev.innerHTML = `<img src="${u}" alt="올릴 캡처 미리보기">`; prev.hidden = false; }   /* 2026-12-09 고를 때마다 앞 미리보기를 메모리에 남기던 것 → 놓음 */
  },
  async submit(){
    const $ = id=>document.getElementById(id);
    const field = $('pd-rj-field').value, memo = $('pd-rj-memo').value.trim(), date = $('pd-rj-date').value || null;
    if(!field){ showToast('새로 합격한 분야를 골라 주세요', 'warn'); $('pd-rj-field').focus(); return; }
    if(!this.file){ showToast('합격 확인 캡처를 올려 주세요 (문자·명단 화면)', 'warn'); return; }
    const btn = $('pd-rj-send'); btn.disabled = true; btn.textContent = '보내는 중…';
    try{
      const f = await Approval.shrink(this.file);
      if(f.size > 6*1024*1024) throw new Error('too_big');
      const ext = (f.name.match(/\.(\w+)$/) || [,'jpg'])[1].toLowerCase();
      // 2026-12-09 요청 저장이 실패한 뒤 다시 누르면 같은 캡처를 새 이름으로 또 올려, 학생이 지울 수 없고 관리자 화면에도 안 보이는 캡처(개인정보)가 쌓이던 것 → 같은 파일이면 앞서 올린 것을 씀
      const same = !!(this._up && this._up.file === this.file && this._up.uid === state.currentUser.id);
      const path = same ? this._up.path : `${state.currentUser.id}/${Date.now()}.${ext}`;
      if(!same){ const up = await sb.storage.from('approval-proof').upload(path, f, { contentType: f.type || undefined, upsert:false });
        if(up.error) throw up.error; this._up = { file: this.file, path, uid: state.currentUser.id }; }
      const { error } = await sb.from('approval_requests').insert({ user_id: state.currentUser.id, field_id: field, org: rrFieldName(field), memo: memo || null, proof_path: path, interview_date: date });
      if(error) throw error;
      this._up = null;
      try{ Activity.log('approval_request', { field, rejoin:true }); }catch(_){}
      this.showForm = false; this.file = null;
      await this.load(); this.render();
      showToast('승인 요청을 보냈어요. 담당자가 확인하면 새 분야로 연습이 열려요.', 'ok');
    }catch(e){
      const m = String((e && e.message) || e);
      showToast(m === 'too_big' ? '파일이 6MB를 넘어요. 화면 캡처로 다시 올려 주세요.' : /하루에/.test(m) ? m.replace(/^.*?하루에/, '하루에') : /mime|type/i.test(m) ? '사진(JPG·PNG)이나 PDF로 올려 주세요.' : /fetch|network/i.test(m) ? '인터넷 연결을 확인한 뒤 다시 보내 주세요.' : '보내지 못했어요. 잠시 후 다시 시도해 주세요. ('+m.slice(0,60)+')', 'warn');
      console.warn('[새 분야 요청]', m);
    }finally{ btn.disabled = false; btn.textContent = '새 분야 승인 요청 보내기'; }
  },
  async check(){
    const btn = document.getElementById('pd-rj-check'); if(btn){ btn.disabled = true; btn.textContent = '확인하는 중…'; }
    try{ const ok = await checkPendingApproval(false); if(!ok) showToast('아직 확인 중이에요. 담당자가 분야를 열어 주면 이 화면이 저절로 바뀌어요.', 'info'); }
    finally{ if(btn){ btn.disabled = false; btn.textContent = '승인됐는지 확인하기'; } }
  },
};

/* ---------------- 관리자: 승인 요청 ---------------- */
const ApprovalAdmin = {
  rows:null, filter:'submitted', urls:{}, approvingId:null,
  async load(force){
    const list = document.getElementById('ap-list'); if(!list) return;
    if(!this.rows || force){
      list.innerHTML = '<div class="qa-empty">불러오는 중…</div>';
      try{ const { data, error } = await sb.from('approval_requests').select('*').order('created_at', { ascending:false }).limit(300); if(error) throw error; this.rows = data || []; }
      catch(e){ list.innerHTML = `<div class="qa-empty">승인 요청을 불러오지 못했어요. (${escapeHtml(String(e.message||e))})</div>`; return; }
      const need = this.rows.filter(r=>r.proof_path && !r.proof_deleted_at && !this.urls[r.proof_path]).map(r=>r.proof_path);
      if(need.length){ try{ const { data } = await sb.storage.from('approval-proof').createSignedUrls(need, 3600); (data||[]).forEach(x=>{ if(x.signedUrl) this.urls[x.path] = x.signedUrl; }); }catch(_){} }
    }
    this.render();
  },
  setFilter(v){ this.filter = v; this.render(); },
  render(){
    const list = document.getElementById('ap-list'), chips = document.getElementById('ap-chips'); if(!list) return;
    const rows = this.rows || []; const users = {}; (state.adminUsers||[]).forEach(u=>{ users[u.id] = u; });
    const cnt = k=>rows.filter(r=>k==='all' || r.status===k).length;
    if(chips) chips.innerHTML = [['submitted','확인 대기'],['approved','승인'],['rejected','반려'],['all','전체']].map(([k,l])=>`<button type="button" class="uf-chip${this.filter===k?' on':''}" onclick="ApprovalAdmin.setFilter('${k}')">${l} <b>${cnt(k)}</b></button>`).join('');
    const shown = rows.filter(r=>this.filter==='all' || r.status===this.filter);
    if(!shown.length){ list.innerHTML = `<div class="qa-empty">${this.filter==='submitted' ? '확인할 승인 요청이 없어요.' : '해당하는 요청이 없어요.'}</div>`; return; }
    list.innerHTML = shown.map(r=>{
      const u = users[r.user_id] || {}; const url = r.proof_path ? this.urls[r.proof_path] : null;
      const isPdf = /\.pdf$/i.test(r.proof_path||''), isHeic = /\.(heic|heif)$/i.test(r.proof_path||'');   // 2026-12-09 아이폰 사진(HEIC)은 크롬·엣지가 그리지 못해 깨진 그림으로 보이던 것 → 파일 열기 링크로
      const thumb = r.proof_deleted_at ? '<div class="ap-thumb none">캡처 지움</div>'
        : !r.proof_path ? '<div class="ap-thumb none">캡처 없이<br>요청</div>'
        : !url ? '<div class="ap-thumb none">캡처를 열 수 없음</div>'
        : isPdf ? `<a class="ap-thumb pdf" href="${url}" target="_blank" rel="noopener">PDF 열기</a>`
        : isHeic ? `<a class="ap-thumb pdf" href="${url}" target="_blank" rel="noopener">HEIC 사진 열기<br>(내려받기)</a>`
        : `<a class="ap-thumb" href="${url}" target="_blank" rel="noopener" title="크게 보기"><img src="${url}" alt="${escapeHtml(u.name||'')} 합격 증빙" loading="lazy"></a>`;
      const st = r.status === 'submitted' ? '<span class="tag tag-warn">확인 대기</span>' : r.status === 'approved' ? '<span class="tag tag-ok">승인</span>' : '<span class="tag tag-danger">반려</span>';
      const at = new Date(r.created_at); const when = `${at.getMonth()+1}/${at.getDate()} ${String(at.getHours()).padStart(2,'0')}:${String(at.getMinutes()).padStart(2,'0')}`;
      const open = (u.allowed_fields||[]).length ? fieldBadgesHtml(u.allowed_fields) : '<span class="up-none">아직 열린 분야 없음</span>';
      // 2026-10-23a: 이미 분야를 받았던 사람의 요청 = 재신청 (이전 분야·기간 표시)
      const prevF = (u.allowed_fields||[]).filter(Boolean); const acc = accessInfo(u.access_until);
      const rejoin = prevF.length && r.status !== 'approved' ? `<span class="tag">재신청</span> ${reportPledgeTag(u)}` : '';
      const prevTxt = prevF.length ? `<dt>이전 분야</dt><dd>${escapeHtml(prevF.map(rrFieldName).join(', '))}${acc.until ? ` · ${acc.expired ? '기간 끝남 ' : '기간 '}${escapeHtml(acc.label)}${acc.expired ? '' : '까지'}` : ''}</dd>` : '';
      const dateTxt = r.interview_date ? `<dt>면접일</dt><dd>${escapeHtml(String(r.interview_date).slice(0,10))}</dd>` : '';
      return `<div class="ap-card">${thumb}
        <div class="ap-main">
          <div class="ap-name">${u.id ? `<a href="javascript:void(0)" class="admin-name-link" onclick="openAdminUserDetail('${u.id}')">${escapeHtml(u.name||'(이름 없음)')}</a>` : '<b>(삭제된 계정)</b>'} ${st} ${rejoin} <small>${when}</small></div>
          ${u.phone ? `<div class="admin-sub admin-phone">${escapeHtml(u.phone)}</div>` : ''}
          <dl class="ap-dl"><dt>요청 분야</dt><dd>${escapeHtml(rrFieldName(r.field_id))}</dd>${dateTxt}${prevTxt}${r.org && r.org !== rrFieldName(r.field_id) ? `<dt>기관·직렬</dt><dd>${escapeHtml(r.org)}</dd>` : ''}${r.memo ? `<dt>남긴 말</dt><dd>${escapeHtml(r.memo)}</dd>` : ''}${r.admin_note ? `<dt>반려 사유</dt><dd>${escapeHtml(r.admin_note)}</dd>` : ''}<dt>지금 열린 분야</dt><dd>${open}</dd></dl>
        </div>
        <div class="ap-acts">
          ${r.status !== 'approved' && u.id ? `<button class="btn-manage primary" onclick="ApprovalAdmin.approve(${r.id})">승인 · 분야 열기</button>` : ''}
          ${r.status === 'submitted' ? `<button class="btn-manage" onclick="ApprovalAdmin.reject(${r.id})">반려</button>` : ''}
          ${''/* 2026-10-23b: 합격 확인 캡처는 보관 — '캡처 지우기' 버튼 없앰 */}
        </div></div>`;
    }).join('');
  },
  approve(id){
    const r = (this.rows||[]).find(x=>x.id===id); if(!r) return;
    this.approvingId = id;
    openPermissionModal(r.user_id);
    // 2026-10-23i: 요청한 분야만 체크된 채로 엶. 이전 분야가 다르면 체크를 풀어 둠 → 그대로 저장하면 이전 분야 기록은 면접자 화면에서 숨겨짐 (같은 분야면 그대로 이어짐)
    document.querySelectorAll('#perm-checklist input[type="checkbox"]').forEach(x=>{ x.checked = (x.value === r.field_id); });
    const cb = document.getElementById('perm-checklist-'+r.field_id); if(cb) cb.checked = true;
    // 2026-10-23a: 재신청이면 면접일을 이용 기간 기본값으로
    const u = (state.adminUsers||[]).find(x=>x.id===r.user_id) || {}; const prevF = (u.allowed_fields||[]).filter(Boolean);
    const otherF = prevF.filter(f=>f !== r.field_id);
    if(r.interview_date){ const un = document.getElementById('perm-until'); if(un) un.value = String(r.interview_date).slice(0,10); }
    const d = document.getElementById('perm-modal-desc'); if(d) d.textContent = prevF.length
      ? `재신청: ${rrFieldName(r.field_id)}${r.interview_date ? ' · 면접일 ' + String(r.interview_date).slice(0,10) : ''}. ${otherF.length ? `새 분야만 체크해 두었어요. 이전 분야(${otherF.map(rrFieldName).join(', ')})는 체크를 풀어 두어서, 그대로 저장하면 그 분야의 예전 연습 기록은 면접자 화면에서 보이지 않아요(지워지지 않고 관리자는 볼 수 있어요). 계속 열어 두려면 다시 체크해 주세요.` : '같은 분야라 예전 연습 기록이 그대로 이어져요.'} 이용 기간을 정하고 저장하면 승인돼요.`
      : `승인 요청: ${rrFieldName(r.field_id)} · ${r.org||''}. 요청한 분야를 체크해 두었어요. 이용 기간(보통 면접일)을 정하고 저장하면 승인돼요.`;
  },
  /** 권한 저장 뒤: 그 사람의 '확인 대기' 요청을 승인으로 */
  async markApproved(userId, allowed){
    if(!allowed || !allowed.length) return;
    const ids = (this.rows||[]).filter(r=>r.user_id===userId && r.status==='submitted').map(r=>r.id);
    try{
      let q = sb.from('approval_requests').update({ status:'approved', reviewed_at: new Date().toISOString(), reviewed_by: state.currentUser.id }).eq('user_id', userId).eq('status', 'submitted');
      const { error } = await q; if(error) throw error;
      (this.rows||[]).forEach(r=>{ if(ids.includes(r.id)) r.status = 'approved'; });
    }catch(e){ console.warn('[승인 요청 상태 바꾸기]', (e && e.message) || e); showToast('권한은 저장했지만 승인 요청을 승인으로 바꾸지 못했어요. 승인 요청 목록에서 다시 확인해 주세요. ' + friendlyErr(e), 'warn'); }   // 2026-12-09 실패해도 '권한이 저장되었습니다'만 떠 요청이 계속 '확인 대기'로 남던 것
    this.approvingId = null;
    if(state.adminView === 'approvals') this.render();
  },
  async reject(id){
    const r = (this.rows||[]).find(x=>x.id===id); if(!r) return;
    const why = prompt('반려 사유를 적어 주세요. 면접자의 승인 대기 화면에 그대로 보여요.', '합격 여부를 확인할 수 있는 화면이 잘 보이지 않아요. 합격자 명단이나 합격 문자가 보이게 다시 올려 주세요.');
    if(why == null) return;
    const { error } = await sb.from('approval_requests').update({ status:'rejected', admin_note: why.trim().slice(0,300) || '다시 올려 주세요.', reviewed_at: new Date().toISOString(), reviewed_by: state.currentUser.id }).eq('id', id);
    if(error){ showToast('반려하지 못했어요: '+error.message, 'warn'); return; }
    showToast('반려했어요. 면접자 화면에 사유가 보여요.'); this.load(true);
  },
  async delProof(id){
    const r = (this.rows||[]).find(x=>x.id===id); if(!r || !r.proof_path) return;
    if(!(await zConfirm({ title:'이 캡처를 지울까요?', desc:'지운 뒤에는 다시 볼 수 없어요.', ok:'지우기', danger:true }))) return;
    const rm = await sb.storage.from('approval-proof').remove([r.proof_path]);
    if(rm.error){ showToast('캡처를 지우지 못했어요: '+rm.error.message, 'warn'); return; }
    const { error } = await sb.from('approval_requests').update({ proof_deleted_at: new Date().toISOString() }).eq('id', id);   // 2026-12-07 결과를 보지 않아 표시가 실패해도 '지웠어요'만 나왔음(목록에 깨진 캡처가 남음)
    delete this.urls[r.proof_path];
    if(error) showToast('캡처는 지웠지만 지운 표시를 남기지 못했어요: '+error.message, 'warn');
    else showToast('캡처를 지웠어요.');
    this.load(true);
  },
};

/* ---------------- 관리자: 면접 후기 · 실제 질문 ---------------- */
const ReportAdmin = {
  /* 2026-10-16i: 사용자 선택 "C안 첫 화면 + B안 상세"
   *  · 첫 화면(한눈에 보기): 기간 · 많이 나온 질문 TOP 5 · 분야 카드(합격/대기/불합격 막대·자주 나온 질문·유형) · 최근 들어온 후기
   *  · 상세(분야 카드·TOP 질문·최근 후기를 누르면): 왼쪽 거르기(분야·질문 유형·결과·기간) / 가운데 목록(질문별·사람별) / 오른쪽 고른 것의 상세와 바로 할 일 */
  rows:null, view:'overview', period:'', field:'all', qtype:'all', res:{ pass:true, waiting:true, fail:true, unknown:true }, q:'', showHidden:false,
  mode:'questions', selKey:null, selId:null, callField:RR_FIELD_IDS[0],
  QTYPES: [
    ['intro', '자기소개 · 지원 동기', /자기\s*소개|지원\s*(한\s*)?동기|지원한\s*이유|왜\s*지원|되려는\s*이유|되고\s*싶|입사|우리\s*기관|선택한\s*이유|포부/],
    ['situ', '상황 대처', /어떻게\s*(하|대처|기록|처리)|만약|한다면|라면|요청하면|요구하면|상황|대처|갈등|민원|실수(를|하)|빼\s*달라|지워\s*달라|동시\s*발언/],
    ['job', '직무 · 기관 지식', /국회|의회|법원|검찰|해바라기|조례|교섭단체|국정감사|본회의|위원회|회의록|속기(사)?(의|가)?\s*(업무|역할|하는\s*일)|업무|제도|법(률|안)?|공무원|의무|AI|인공지능/],
    ['exp', '경험 · 역량', /경험|해\s*본|했던|강점|약점|장점|단점|성격|자격(증)?|역량|능력|타자|속도|스트레스|협업|팀/],
    ['etc', '마무리 · 기타', /./],
  ],
  RES: [['pass','합격'], ['waiting','결과 대기'], ['fail','불합격'], ['unknown','밝히지 않음']],
  norm(t){ return String(t||'').replace(/[\s.,?!·…~"'()\[\]]/g,''); },
  qtypeOf(t){ t = String(t||''); if(/마지막|하고\s*싶은\s*말|궁금한\s*(점|것)|질문\s*있/.test(t)) return 'etc'; for(const [k,,re] of this.QTYPES){ if(k !== 'etc' && re.test(t)) return k; } return 'etc'; },
  typeName(k){ return (this.QTYPES.find(x=>x[0]===k)||[])[1] || ''; },
  who(r){ const u = (state.adminUsers||[]).find(x=>x.id===r.user_id); return u ? (u.name||'') : (r.person_name || '(이름 없음)'); },
  isNew(r){ return (Date.now() - new Date(r.created_at).getTime()) < 2*86400000; },
  when(iso){ const d = new Date(iso), t = new Date(); const day = Math.round((new Date(t.getFullYear(),t.getMonth(),t.getDate()) - new Date(d.getFullYear(),d.getMonth(),d.getDate()))/86400000); return day === 0 ? `오늘 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}` : day === 1 ? '어제' : `${d.getMonth()+1}/${d.getDate()}`; },
  resChip(r){ r = rrRes(r); return `<i class="ra-res ${r}">${RR_RESULT[r]||''}</i>`; },   // 2026-12-08 정해진 값만 (rrRes)
  async load(force){
    const box = document.getElementById('ra-body');
    if(!this.rows || force){
      if(box) box.innerHTML = '<div class="qa-empty">불러오는 중…</div>';
      try{ const { data, error } = await sb.from('interview_reports').select('*').order('created_at', { ascending:false }).limit(1000); if(error) throw error; this.rows = data || []; }
      catch(e){ const m = String((e && e.message) || e); if(box) box.innerHTML = `<div class="qa-empty">면접 후기를 불러오지 못했어요. ${/schema cache|does not exist|Could not find/i.test(m) ? '서버에 후기 표가 아직 준비되지 않았어요. 개발 담당자에게 알려 주세요.' : /failed to fetch|network/i.test(m) ? '인터넷 연결을 확인한 뒤 다시 눌러 주세요.' : '잠시 후 오른쪽 위 새로고침을 눌러 주세요.'}</div>`; console.warn('[면접 후기]', m); return; }   // 2026-11-13c 영어 오류 문구 대신 쉬운 말
    }
    this.render(); this.renderCall();
  },
  /* ---------- 거르기 ---------- */
  periodRows(){ const days = this.period ? +this.period : 0, now = Date.now(); return (this.rows||[]).filter(r=>(this.showHidden || !r.hidden) && (!days || (now - new Date(r.created_at).getTime()) <= days*86400000)); },
  /** 상세 화면 조건(분야 제외) */
  base(){
    const q = this.q.trim().toLowerCase();
    return this.periodRows().filter(r=>{
      if(!this.res[r.result] && r.result !== 'planned') return false;
      if(q){ const hay = [this.who(r), r.org, rrFieldName(r.field_id), r.tips, r.format_note, ...(r.questions||[]).flatMap(x=>[x.q, ...(x.follow||[])])].join(' ').toLowerCase(); if(!hay.includes(q)) return false; }
      return true;
    });
  },
  current(){ const b = this.base(); return this.field === 'all' ? b : b.filter(r=>r.field_id === this.field); },
  groups(rows){
    const m = new Map();
    rows.forEach(r=>{ (r.questions||[]).forEach(q=>{ const n = this.norm(q.q); if(!n) return; const k = r.field_id + '|' + n; let g = m.get(k);
      if(!g){ g = { key:k, q:q.q, field:r.field_id, type:this.qtypeOf(q.q), who:new Map(), follow:new Set(), orgs:new Set(), last:r.created_at, pass:0 }; m.set(k, g); }
      const w = r.user_id || r.person_name || ('r'+r.id); if(!g.who.has(w)){ g.who.set(w, r); if(r.result === 'pass') g.pass++; }
      (q.follow||[]).forEach(x=>g.follow.add(x)); if(r.org) g.orgs.add(r.org); if(r.created_at > g.last) g.last = r.created_at; }); });
    return [...m.values()].sort((a,b)=>b.who.size-a.who.size || String(b.last).localeCompare(String(a.last)));
  },
  /* ---------- 이동 ---------- */
  go(view, opt){ opt = opt || {}; this.view = view; if('field' in opt) this.field = opt.field; if('mode' in opt) this.mode = opt.mode; if('key' in opt) this.selKey = opt.key; if('id' in opt) this.selId = opt.id; if(opt.resetType) this.qtype = 'all'; this.render(); window.scrollTo({ top:0 }); },
  openField(f){ this.go('detail', { field:f, mode:'questions', key:null, id:null, resetType:true }); },
  openTop(key){ const f = key.split('|')[0]; this.qtype = 'all'; this.go('detail', { field:f, mode:'questions', key }); },
  openReport(id){ const r = (this.rows||[]).find(x=>x.id===id); this.qtype = 'all'; this.go('detail', { field: r ? r.field_id : 'all', mode:'people', id }); },
  set(k, v){ this[k] = v; if(k === 'field' || k === 'qtype'){ this.selKey = null; this.selId = null; } this.render(); },
  toggleRes(k){ this.res[k] = !this.res[k]; this.selKey = null; this.selId = null; this.render(); },
  pickQ(key){ this.selKey = key; this.render(); this.scrollDetail(); },
  pickR(id){ this.selId = id; this.render(); this.scrollDetail(); },
  scrollDetail(){ if(window.innerWidth < 1000){ const d = document.getElementById('ra-detail'); if(d) setTimeout(()=>d.scrollIntoView({ behavior:'smooth', block:'start' }), 30); } },
  render(){
    const body = document.getElementById('ra-body'); if(!body) return;
    document.querySelectorAll('#ra-period .ra-pbtn').forEach(b=>b.classList.toggle('on', b.dataset.v === this.period));
    const back = document.getElementById('ra-back'); if(back) back.hidden = this.view !== 'detail';
    const title = document.getElementById('ra-title'); if(title) title.textContent = this.view === 'detail' ? `면접 후기 · ${this.field === 'all' ? '전체 분야' : rrFieldName(this.field)}` : '면접 후기 한눈에 보기';
    const sub = document.getElementById('ra-sub'); if(sub) sub.textContent = this.view === 'detail' ? '왼쪽에서 고르고, 가운데 목록을 누르면 오른쪽에 자세히 나와요.' : '분야 카드나 질문을 누르면 자세히 볼 수 있어요.';
    if(!(this.rows||[]).length && this.view === 'detail'){ body.innerHTML = `<div class="ra-empty"><b>아직 들어온 면접 후기가 없어요</b><p>면접자가 홈 팝업이나 내 메뉴 → 면접 질문 남기기로 남기면 여기에 분야별로 모여요.<br>전화로 들은 후기는 오른쪽 위 <b>전화 후기 입력</b>으로 넣을 수 있어요.</p></div>`; return; }
    body.innerHTML = this.view === 'detail' ? this.detailHtml() : this.overviewHtml();
  },
  /* ---------- C안: 한눈에 보기 ---------- */
  overviewHtml(){
    const rows = this.periodRows(), none = !(this.rows||[]).length;
    const notice = none ? `<div class="ra-ov-note"><b>아직 들어온 면접 후기가 없어요.</b> 면접자가 홈 팝업이나 내 메뉴 → 면접 질문 남기기로 남기거나, 전화로 들은 후기를 <b>전화 후기 입력</b>으로 넣으면 아래 칸이 채워져요.</div>`
      : (!rows.length ? `<div class="ra-ov-note"><b>이 기간에 들어온 후기가 없어요.</b> 기간을 '전체 기간'으로 바꿔 보세요.</div>` : '');
    const gs = this.groups(rows); this._top = gs.slice(0,5);
    const max = Math.max(1, ...this._top.map(g=>g.who.size));
    const top = `<section class="ra-top5"><div class="ra-top5-h"><h3>가장 많이 나온 질문 TOP 5</h3><span>받았다고 남긴 사람 수 기준 · ${this.period ? `최근 ${this.period}일` : '전체 기간'}</span></div>
      ${this._top.map((g,i)=>`<button type="button" class="ra-top5-row" onclick="ReportAdmin.openTop(ReportAdmin._top[${i}].key)"><b class="rk${i<3?' hi':''}">${i+1}</b><span class="tq"><span>${escapeHtml(g.q)}</span><small>${escapeHtml(rrFieldName(g.field))} · ${escapeHtml(this.typeName(g.type))}</small></span><span class="bar" aria-hidden="true"><i style="width:${Math.round(g.who.size/max*100)}%"></i></span><span class="tn">${g.who.size}명</span></button>`).join('') || '<p class="ra-none">아직 질문이 없어요</p>'}</section>`;
    let fids = RR_FIELD_IDS.filter(id=>rows.some(r=>r.field_id===id));
    if(!fids.length) fids = RR_FIELD_IDS.slice(0, 3);
    const cards = fids.map(id=>{
      const fr = rows.filter(r=>r.field_id===id), fg = gs.filter(g=>g.field===id);
      const c = k=>fr.filter(r=>r.result===k).length, n = fr.length || 1;
      const tc = {}; fg.forEach(g=>{ tc[g.type] = (tc[g.type]||0) + 1; });
      const types = Object.entries(tc).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>`<span class="ra-tychip">${escapeHtml(this.typeName(k).split(' · ')[0])} ${v}</span>`).join('');
      return `<article class="ra-fcard"><div class="ra-fcard-h"><h3>${escapeHtml(rrFieldName(id))}</h3><span>후기 <b>${fr.length}</b>건 · 질문 <b>${fg.length}</b>개</span></div>
        <div class="ra-rbar" aria-label="결과 비율"><i class="p" style="width:${c('pass')/n*100}%"></i><i class="w" style="width:${(c('waiting')+c('planned'))/n*100}%"></i><i class="f" style="width:${c('fail')/n*100}%"></i></div>
        <div class="ra-rleg"><span><i class="p"></i>합격 ${c('pass')}</span><span><i class="w"></i>결과 대기 ${c('waiting')+c('planned')}</span><span><i class="f"></i>불합격 ${c('fail')}</span></div>
        <div class="ra-ftop"><span class="lbl">자주 나온 질문</span>${fg.slice(0,3).map(g=>`<p><i>${g.who.size}명</i>${escapeHtml(g.q)}</p>`).join('') || '<p class="ra-none">아직 질문이 없어요</p>'}</div>
        ${types ? `<div class="ra-tychips">${types}</div>` : ''}
        <button type="button" class="ra-fgo" onclick="ReportAdmin.openField('${id}')">${escapeHtml(rrFieldName(id))} 질문 전체 보기 →</button></article>`;
    }).join('');
    const recent = rows.slice(0,6).map(r=>{ const qs = r.questions||[];
      return `<button type="button" class="ra-rrow" onclick="ReportAdmin.openReport(${r.id})"><span class="w">${this.when(r.created_at)}</span><b>${escapeHtml(this.who(r))}${r.source==='phone'?' <i class="ra-src phone">전화</i>':''}${this.isNew(r)?' <i class="ra-new">새 후기</i>':''}</b><span class="q">${escapeHtml(rrFieldName(r.field_id))}${qs.length ? ` · “${escapeHtml(String(qs[0].q||'').slice(0,40))}”${qs.length>1?` 외 ${qs.length-1}개`:''}` : ' · 질문 없음'}</span>${this.resChip(r.result)}</button>`; }).join('') || '<p class="ra-none ra-recent-none">아직 들어온 후기가 없어요. 들어오면 여기에 최근 순서로 쌓여요.</p>';
    return notice + top + `<div class="ra-fcards">${cards}</div>` + `<section class="ra-recent"><div class="ra-recent-h"><h3>최근 들어온 후기</h3><button type="button" class="ra-link" onclick="ReportAdmin.go('detail',{ field:'all', mode:'people', id:null, key:null, resetType:true })">사람별로 모두 보기 →</button></div>${recent}</section>`;
  },
  /* ---------- B안: 상세 (거르기 / 목록 / 상세) ---------- */
  detailHtml(){
    const base = this.base(), rows = this.current();
    const fcnt = {}; base.forEach(r=>{ fcnt[r.field_id] = (fcnt[r.field_id]||0) + 1; });
    const fids = RR_FIELD_IDS.filter(id=>(this.rows||[]).some(r=>r.field_id===id) || id === this.field);
    const fbtn = (id, label, n)=>`<button type="button" class="ra-side-btn${this.field===id?' on':''}" aria-pressed="${this.field===id}" onclick="ReportAdmin.set('field','${id}')"><span>${label}</span><b>${n}</b></button>`;
    const gsAll = this.groups(rows); const tcnt = {}; gsAll.forEach(g=>{ tcnt[g.type] = (tcnt[g.type]||0) + 1; });
    const tbtn = (k, label, n)=>`<button type="button" class="ra-side-btn t${this.qtype===k?' on':''}" aria-pressed="${this.qtype===k}" onclick="ReportAdmin.set('qtype','${k}')"><span>${label}</span><b>${n}</b></button>`;
    const rcnt = {}; this.periodRows().filter(r=>this.field==='all' || r.field_id===this.field).forEach(r=>{ rcnt[r.result] = (rcnt[r.result]||0) + 1; });
    const side = `<aside class="ra-side" aria-label="거르기">
      <div class="ra-side-sec"><h4>분야</h4>${fbtn('all', '전체 분야', base.length)}${fids.map(id=>fbtn(id, escapeHtml(rrFieldName(id)), fcnt[id]||0)).join('')}</div>
      ${this.mode === 'questions' ? `<div class="ra-side-sec"><h4>질문 유형</h4>${tbtn('all', '모든 유형', gsAll.length)}${this.QTYPES.filter(([k])=>tcnt[k]).map(([k,l])=>tbtn(k, l, tcnt[k])).join('')}</div>` : ''}
      <div class="ra-side-sec"><h4>결과</h4>${this.RES.map(([k,l])=>`<label class="ra-ck"><input type="checkbox" ${this.res[k]?'checked':''} onchange="ReportAdmin.toggleRes('${k}')"> ${l}<b>${rcnt[k]||0}</b></label>`).join('')}</div>
      <div class="ra-side-sec"><h4>그 밖에</h4><label class="ra-ck"><input type="checkbox" ${this.showHidden?'checked':''} onchange="ReportAdmin.set('showHidden', this.checked)"> 연습에서 뺀 후기도 보기</label></div>
    </aside>`;
    // 가운데 목록
    let listInner = '', detail = '';
    if(this.mode === 'questions'){
      const gs = gsAll.filter(g=>this.qtype==='all' || g.type===this.qtype); this._gs = gs;
      if(!this.selKey || !gs.some(g=>g.key===this.selKey)) this.selKey = gs[0] ? gs[0].key : null;
      listInner = gs.length ? gs.map((g,i)=>`<button type="button" class="ra-li${g.key===this.selKey?' on':''}" aria-pressed="${g.key===this.selKey}" onclick="ReportAdmin.pickQ(ReportAdmin._gs[${i}].key)"><span class="t">${escapeHtml(g.q)}</span><span class="m">${g.who.size>1?`<i class="ra-hot">많이 나옴 · ${g.who.size}명</i>`:`<i class="ra-cnt">${g.who.size}명</i>`}${g.pass?`<span>합격자 ${g.pass}명</span>`:''}${this.field==='all'?`<span>${escapeHtml(rrFieldName(g.field))}</span>`:''}<span>${formatDateShort(g.last)}</span></span></button>`).join('')
        : `<div class="ra-empty sm"><b>조건에 맞는 질문이 없어요</b><p>왼쪽에서 조건을 바꿔 보세요.</p></div>`;
      const g = gs.find(x=>x.key===this.selKey); detail = g ? this.qDetailHtml(g) : '<div class="ra-empty sm"><b>질문을 고르면 여기에 자세히 나와요</b></div>';
    } else {
      this._rs = rows;
      if(!this.selId || !rows.some(r=>r.id===this.selId)) this.selId = rows[0] ? rows[0].id : null;
      listInner = rows.length ? rows.map(r=>{ const qs = r.questions||[]; return `<button type="button" class="ra-li p${r.id===this.selId?' on':''}" aria-pressed="${r.id===this.selId}" onclick="ReportAdmin.pickR(${r.id})"><span class="av" aria-hidden="true">${escapeHtml((this.who(r)||'?').slice(0,1))}</span><span class="pm"><span class="t">${escapeHtml(this.who(r))}${this.isNew(r)?' <i class="ra-new">새 후기</i>':''}${r.source==='phone'?' <i class="ra-src phone">전화</i>':''}</span><span class="m"><span>${escapeHtml([rrFieldName(r.field_id), r.org].filter(Boolean).join(' · '))}</span></span><span class="pv">${qs.length ? `“${escapeHtml(String(qs[0].q||'').slice(0,40))}”${qs.length>1?` 외 ${qs.length-1}개`:''}` : '질문 없음'}</span></span>${this.resChip(r.result)}</button>`; }).join('')
        : `<div class="ra-empty sm"><b>조건에 맞는 후기가 없어요</b><p>왼쪽에서 조건을 바꿔 보세요.</p></div>`;
      const r = rows.find(x=>x.id===this.selId); detail = r ? this.rDetailHtml(r) : '<div class="ra-empty sm"><b>후기를 고르면 여기에 자세히 나와요</b></div>';
    }
    const cnt = this.mode === 'questions' ? `질문 ${(this._gs||[]).length}개` : `후기 ${rows.length}건`;
    const label = [this.field==='all' ? '전체 분야' : rrFieldName(this.field), this.mode==='questions' && this.qtype!=='all' ? this.typeName(this.qtype) : ''].filter(Boolean).join(' · ');
    const list = `<section class="ra-mid" aria-label="목록"><div class="ra-mid-h"><span><b>${escapeHtml(label)}</b> <small>${cnt}</small></span>
      <span class="ra-seg" role="group" aria-label="보기 방식"><button type="button" class="${this.mode==='questions'?'on':''}" aria-pressed="${this.mode==='questions'}" onclick="ReportAdmin.set('mode','questions')">질문별</button><button type="button" class="${this.mode==='people'?'on':''}" aria-pressed="${this.mode==='people'}" onclick="ReportAdmin.set('mode','people')">사람별</button></span></div>
      <div class="ra-mid-list">${listInner}</div></section>`;
    return `<div class="ra-split">${side}${list}<section class="ra-det" id="ra-detail" aria-label="자세히">${detail}</section></div>`;
  },
  qDetailHtml(g){
    const people = [...g.who.values()].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
    this._sel = g;
    return `<span class="ra-det-chip">${escapeHtml(this.typeName(g.type))} · ${escapeHtml(rrFieldName(g.field))}</span>
      <h3 class="ra-det-q">${escapeHtml(g.q)}</h3>
      <div class="ra-det-stats"><div><span>받은 사람</span><b>${g.who.size}명</b></div><div class="ok"><span>그중 합격</span><b>${g.pass}명</b></div><div><span>최근 나온 날</span><b class="sm">${(()=>{ const d = new Date(g.last); return `${d.getMonth()+1}월 ${d.getDate()}일`; })()}</b></div></div>
      ${g.orgs.size ? `<div class="ra-det-sec"><h4>나온 기관</h4><div class="ra-tychips">${[...g.orgs].map(o=>`<span class="ra-tychip">${escapeHtml(o)}</span>`).join('')}</div></div>` : ''}
      <div class="ra-det-sec"><h4>이어진 꼬리질문</h4>${g.follow.size ? `<ul class="ra-det-fu">${[...g.follow].map(f=>`<li>${escapeHtml(f)}</li>`).join('')}</ul>` : '<p class="ra-none">남긴 꼬리질문이 없어요</p>'}</div>
      <div class="ra-det-sec"><h4>이 질문을 받은 사람</h4>${people.map(r=>`<button type="button" class="ra-det-person" onclick="ReportAdmin.go('detail',{ mode:'people', id:${r.id} })"><span class="av" aria-hidden="true">${escapeHtml((this.who(r)||'?').slice(0,1))}</span><span class="pi"><b>${escapeHtml(this.who(r))}</b><small>${escapeHtml([r.org, r.interview_date ? '면접 ' + String(r.interview_date).slice(5,10).replace('-','/') : '', r.source==='phone' ? '전화' : ''].filter(Boolean).join(' · '))}</small></span>${this.resChip(r.result)}</button>`).join('')}</div>
      <div class="ra-det-acts"><button type="button" class="ra-abtn dark" onclick="ReportAdmin.copySel(this)">질문 복사</button><button type="button" class="ra-abtn" onclick="hardQOpenQm(ReportAdmin._sel.field, ReportAdmin._sel.q)">모범답안 쓰기</button><button type="button" class="ra-abtn soft" onclick="ReportAdmin.removeQ()">연습에서 빼기</button></div>`;
  },
  rDetailHtml(r){
    const qs = r.questions||[];
    const meta = [rrFieldName(r.field_id), r.org, r.interview_date ? '면접 ' + String(r.interview_date).slice(0,10).replace(/-/g,'.') : '', r.source==='phone' ? '전화 후기' : '면접자가 직접', formatDateFull(r.created_at) + ' 등록'].filter(Boolean).map(escapeHtml).join(' · ');
    return `<div class="ra-det-who"><span class="av big" aria-hidden="true">${escapeHtml((this.who(r)||'?').slice(0,1))}</span><div><h3>${escapeHtml(this.who(r))}${this.isNew(r)?' <i class="ra-new">새 후기</i>':''}${this.resChip(r.result)}</h3><p>${meta}</p></div></div>
      <div class="ra-det-sec"><h4>받은 질문 ${qs.length}개</h4>${qs.length ? `<ol class="ra-det-qs">${qs.map(q=>`<li>${escapeHtml(q.q||'')}${(q.follow||[]).length ? `<ul>${q.follow.map(f=>`<li>${escapeHtml(f)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ol>` : '<p class="ra-none">질문 없음</p>'}</div>
      ${r.format_note ? `<div class="ra-det-sec"><h4>면접 형식</h4><p class="ra-det-p">${escapeHtml(r.format_note)}</p></div>` : ''}
      ${r.tips ? `<div class="ra-det-sec"><h4>분위기 · 다음 지원자에게</h4><p class="ra-det-p">${escapeHtml(r.tips)}</p></div>` : ''}
      ${r.added_count ? `<p class="ra-det-added">이 후기에서 연습 문항이 된 질문 ${r.added_count}개${r.hidden ? ' (지금은 연습에서 빠져 있어요)' : ''}</p>` : ''}
      <div class="ra-det-acts two"><button type="button" class="ra-abtn dark" onclick="ReportAdmin.edit(${r.id})">고치기</button>${qs.length ? `<button type="button" class="ra-abtn soft" onclick="ReportAdmin.toggleHidden(${r.id})">${r.hidden?'연습에 다시 넣기':'질문 연습에서 빼기'}</button>` : ''}</div>`;
  },
  async copySel(btn){ const g = this._sel; if(!g) return; try{ await navigator.clipboard.writeText(g.q); btn.textContent = '복사했어요'; setTimeout(()=>{ btn.textContent = '질문 복사'; }, 1400); }catch(_){ showToast('복사하지 못했어요', 'warn'); } },
  /** 고른 질문(합격자 제보로 들어간 문항)만 연습에서 빼기 */
  async removeQ(){
    const g = this._sel; if(!g) return;
    if(!confirm(`"${g.q.slice(0,40)}" 질문을 ${rrFieldName(g.field)} 연습 문항에서 뺄까요?\n(후기는 그대로 두고, 합격자 제보로 들어간 문항만 숨겨요)`)) return;
    try{
      const { data, error } = await sb.from('questions').select('id,q,is_active').eq('field_id', g.field).eq('category', '합격자 제보');
      if(error) throw error;
      const ids = (data||[]).filter(x=>this.norm(x.q) === this.norm(g.q) && x.is_active !== false).map(x=>x.id);
      if(!ids.length){ showToast('연습 문항에 들어간 같은 질문이 없어요 (이미 있던 질문이라 건너뛰었거나 이미 빠져 있어요).'); return; }
      const u = await sb.from('questions').update({ is_active:false }).in('id', ids);
      if(u.error) throw u.error;
      showToast(`연습 문항에서 뺐어요 (${ids.length}개). 문항 관리에서 다시 켤 수 있어요.`, 'ok');
      try{ QuestionBank.load(true); }catch(_){}
    }catch(e){ showToast('빼지 못했어요: ' + ((e && e.message) || e), 'warn'); }
  },
  /** 지금 보고 있는 후기를 CSV(엑셀)로 */
  exportCsv(){
    const rows = this.view === 'detail' ? this.current() : this.periodRows(); if(!rows.length){ showToast('내려받을 후기가 없어요'); return; }
    const esc = csvCell;   // 2026-12-09 엑셀 수식으로 읽히는 글을 막는 공용 칸 만들기 (js/14) — 예전 것은 맨 앞 = + - @를 그대로 둠
    const lines = [['이름','분야','기관','면접일','결과','받은 방법','질문','꼬리질문','면접 형식','분위기·팁','등록일'].join(',')];
    rows.forEach(r=>{ const qs = r.questions||[];
      lines.push([this.who(r), rrFieldName(r.field_id), r.org||'', r.interview_date||'', RR_RESULT[rrRes(r.result)]||'', r.source==='phone'?'전화':'직접',
        qs.map((q,i)=>`${i+1}. ${q.q}`).join('\n'), qs.map((q,i)=>(q.follow||[]).length ? `${i+1}. ${(q.follow||[]).join(' / ')}` : '').filter(Boolean).join('\n'),
        r.format_note||'', r.tips||'', formatDateFull(r.created_at)].map(esc).join(',')); });
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type:'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `stenotalk_interview_reports_${this.view==='detail' && this.field!=='all' ? this.field : 'all'}_${formatYmd(new Date())}.csv`;   // 한글 파일 이름은 일부 브라우저에서 'download'로 바뀌어 영문으로
    document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 500);
    try{ Activity.log('report_export', { n: rows.length }); }catch(_){}
  },
  /* ---------- 연락할 사람 (별도 탭) ---------- */
  setCallField(v){ this.callField = v; this.renderCall(); },
  renderCall(){
    const box = document.getElementById('ra-call'); if(!box) return;
    const f = this.callField; const rows = this.rows || [];
    const users = (state.adminUsers||[]).filter(u=>isStudentAcct(u) && (u.allowed_fields||[]).includes(f));
    const stOf = u=>{ const mine = rows.filter(r=>r.user_id===u.id); const r = mine[0]; if(!r) return { k:0, t:'후기 없음', c:'none' }; return { k:1, t:(RR_RESULT[rrRes(r.result)]||'') + (mine.some(x=>(x.questions||[]).length) ? ' · 질문 있음' : ''), c:rrRes(r.result) }; };
    const list = users.map(u=>({ u, s:stOf(u) })).sort((a,b)=>a.s.k-b.s.k || String(a.u.name||'').localeCompare(String(b.u.name||''),'ko'));
    const none = list.filter(x=>x.s.k===0);
    box.innerHTML = `<div class="ra-call-bar"><select class="voice-select" aria-label="분야" onchange="ReportAdmin.setCallField(this.value)">${RR_FIELD_IDS.map(id=>`<option value="${id}"${id===f?' selected':''}>${escapeHtml(rrFieldName(id))}</option>`).join('')}</select>
        <span class="ra-call-cnt">면접자 <b>${users.length}</b>명 · 후기 없음 <b>${none.length}</b>명</span>
        <button class="btn-manage" onclick="ReportAdmin.copyPhones()"${none.length?'':' disabled'}>후기 없는 사람 연락처 복사</button></div>
      ${list.length ? `<div class="ra-call-list">${list.map(({u,s})=>`<div class="ra-call-row"><span class="nm">${escapeHtml(u.name||'')}</span><span class="ph">${escapeHtml(u.phone||'번호 없음')}</span><span class="ra-res ${s.c}">${escapeHtml(s.t)}</span><button class="btn-manage" onclick="RealReport.openPhone({ userId:'${u.id}', field:'${f}' })">후기 입력</button></div>`).join('')}</div>` : '<div class="qa-empty">이 분야가 열린 면접자가 없어요.</div>'}`;
  },
  async copyPhones(){
    const rows = this.rows || []; const f = this.callField;
    const list = (state.adminUsers||[]).filter(u=>isStudentAcct(u) && (u.allowed_fields||[]).includes(f) && !rows.some(r=>r.user_id===u.id));
    const text = list.map(u=>`${u.name||''}\t${u.phone||''}`).join('\n');
    try{ await navigator.clipboard.writeText(text); showToast(`${list.length}명의 이름·연락처를 복사했어요`, 'ok'); }catch(_){ showToast('복사하지 못했어요', 'warn'); }
  },
  edit(id){ const r = (this.rows||[]).find(x=>x.id===id); if(r) RealReport.openPhone({ report:r }); },
  async toggleHidden(id){
    const r = (this.rows||[]).find(x=>x.id===id); if(!r) return;
    const hide = !r.hidden;
    if(hide && !confirm('이 후기에서 들어간 질문을 연습 문항에서 뺄까요? (지우지 않고 숨기기만 해요)')) return;
    const a = await sb.from('interview_reports').update({ hidden: hide, updated_at: new Date().toISOString() }).eq('id', id);
    if(a.error){ showToast('바꾸지 못했어요: '+a.error.message, 'warn'); return; }
    const b = await sb.from('questions').update({ is_active: !hide }).eq('source_report_id', id);
    if(b.error) showToast('후기는 숨겼지만 문항은 못 바꿨어요: '+b.error.message, 'warn');
    else showToast(hide ? '이 후기의 질문을 연습에서 뺐어요' : '이 후기의 질문을 다시 연습에 넣었어요');
    try{ QuestionBank.load(true); }catch(_){}
    this.load(true);
  },
};

/* ---------------- 베타 한 줄 평가 (결과 화면) ---------------- */
const BetaRate = {
  done:new Set(), pick:null,
  key(){ return String(state.lastResultKey || 0); },
  render(){
    const box = document.getElementById('beta-rate'); if(!box) return;
    const u = state.currentUser;
    if(!u || u.isAdmin || state.demoResult){ box.hidden = true; return; }
    const k = this.key();
    if(this.done.has(k)){ box.hidden = true; return; }
    this.pick = null; box.hidden = false;
    box.innerHTML = `<div class="br-q"><b>이번 연습, 실제 면접 준비에 도움이 됐나요?</b><small>베타 기간 의견은 바로 고치는 데 써요</small></div>
      <div class="br-chips">${[['good','많이 됐어요'],['mid','조금 됐어요'],['bad','별로예요']].map(([v,l])=>`<button type="button" class="br-chip" data-v="${v}" onclick="BetaRate.choose('${v}')">${l}</button>`).join('')}</div>
      <div class="br-more" id="br-more" hidden><input type="text" id="br-text" maxlength="300" placeholder="어떤 점이 그랬나요? (선택) 예: 꼬리질문이 실제랑 비슷했어요"><button type="button" class="rr-btn primary" onclick="BetaRate.send()">보내기</button></div>`;
  },
  choose(v){ this.pick = v; document.querySelectorAll('#beta-rate .br-chip').forEach(b=>b.classList.toggle('on', b.dataset.v===v)); const m = document.getElementById('br-more'); if(m){ m.hidden = false; const t = document.getElementById('br-text'); if(t) t.focus(); } },
  async send(){
    if(!this.pick || !state.currentUser) return;
    const label = { good:'많이 됐어요', mid:'조금 됐어요', bad:'별로예요' }[this.pick];
    const text = ((document.getElementById('br-text')||{}).value || '').trim();
    const k = this.key(); this.done.add(k);
    const box = document.getElementById('beta-rate'); if(box) box.innerHTML = '<div class="br-q"><b>고마워요! 의견은 담당자가 확인해요.</b></div>';
    try{
      const { error } = await sb.from('feedback').insert({ user_id: state.currentUser.id, kind:'베타 평가', message: `[도움 정도: ${label}] ${text || '(한 줄 의견 없음)'}`, screen:'result',
        detail: Object.assign(Feedback.context(), { rating:this.pick, record_id: state.savedRecordId || null, field: state.selectedField ? state.selectedField.id : null }) });
      if(error) throw error;
    }catch(e){ console.warn('[베타 평가]', (e && e.message) || e); }
    setTimeout(()=>{ if(box) box.hidden = true; }, 2500);
  },
};

/* ---------------- 2026-10-29a 사용 후기 (이용 기간이 끝나 가는 면접자) ----------------
 *  · 누구: 관리자·직원이 아닌 면접자 중, 분야가 열려 있고 이용 기간이 아직 남았으며 마지막 3일 안(오늘이 마지막 날 포함)
 *  · 언제: 홈 화면에서 다른 창이 없을 때. 하루에 한 번. 후기를 남기면 다시 안 뜸 (서버 feedback kind '사용 후기'로 확인)
 *  · 같은 로그인에서 '면접 질문 남기기' 창이 이미 떴으면 이번에는 안 띄움 (창 두 개 연달아 안 뜨게)
 *  · 바깥을 눌러도 닫히지 않음 (쓰던 글 보호) */
const UsageReview = {
  KIND:'사용 후기', sending:false, shownThisLoad:false, pending:false, checkedFor:null, wrote:false,
  key(){ return 'stenotalk_ur_' + ((state.currentUser||{}).id || ''); },
  local(){ try{ return JSON.parse(localStorage.getItem(this.key()) || '{}') || {}; }catch(_){ return {}; } },
  setLocal(p){ try{ localStorage.setItem(this.key(), JSON.stringify(Object.assign(this.local(), p))); }catch(_){} },
  eligible(){
    const u = state.currentUser;
    if(!u || u.isAdmin || u.isStaff) return null;
    if(!(u.allowed || []).filter(Boolean).length) return null;
    const a = accessInfo(u.accessUntil);
    if(!a.until || a.expired || a.daysLeft == null || a.daysLeft < 0 || a.daysLeft > 3) return null;
    return a;
  },
  async already(){
    const u = state.currentUser; if(!u) return true;
    if(this.checkedFor === u.id) return this.wrote;
    if(this.local().sent) { this.checkedFor = u.id; this.wrote = true; return true; }
    try{
      const { data, error } = await sb.from('feedback').select('id').eq('user_id', u.id).eq('kind', this.KIND).limit(1);
      if(error) throw error;
      this.wrote = !!(data && data.length);
    }catch(_){ this.wrote = false; }
    this.checkedFor = u.id;
    if(this.wrote) this.setLocal({ sent: true });
    return this.wrote;
  },
  /** 띄웠거나 띄울 차례를 기다리면 true ('면접 질문 남기기' 창은 이번 로그인에서 쉼). 대상이 아니면 false */
  async maybe(tries){
    tries = tries || 0;
    const no = ()=>{ this.pending = false; return false; };
    if(this.shownThisLoad) return true;
    const a = this.eligible(); if(!a) return no();
    const act = document.querySelector('.screen.active'); if(!act || act.id !== 'screen-dashboard') return no();
    if(this.local().day === formatYmd(new Date())) return no();   // 하루에 한 번
    if(typeof RealReport !== 'undefined' && RealReport.shownThisLoad) return no();   // 이번 로그인에 다른 안내 창이 이미 떴음
    this.pending = true;
    if(await this.already()) return no();
    const busy = document.querySelector('.modal-overlay.active') || (typeof Tour !== 'undefined' && Tour.on) || document.body.classList.contains('hs-open') || document.body.classList.contains('rr-drawer-open') || document.body.classList.contains('nt-panel-open') || (typeof Notice !== 'undefined' && Notice.pending)
      || document.querySelector('.pk-ov.on') || /\b(dbm|hm|sv)-open\b/.test(document.documentElement.className);   // 2026-12-09 연습 도구·토론·도구 모음·친구와 함께 영상 위에서는 띄우지 않음 — 그 뒤에 숨어 열리고 화면 스크롤만 막다가 닫으면 갑자기 나타나던 것
    if(busy){ if(tries < 60){ clearTimeout(this._t); this._t = setTimeout(()=>this.maybe(tries+1), 3000); return true; } return no(); }
    this.pending = false;
    this.open(a); return true;
  },
  texts(){ return { good: ((document.getElementById('ur-good')||{}).value || '').trim(), bad: ((document.getElementById('ur-bad')||{}).value || '').trim() }; },
  /** 둘 중 하나라도 적으면 '후기 보내기'가 켜짐 */
  sync(){
    const t = this.texts(); const b = document.getElementById('ur-send'); if(b) b.disabled = (!t.good && !t.bad) || this.sending;
    const e = document.getElementById('ur-err'); if(e && (t.good || t.bad)) e.hidden = true;
  },
  open(a){
    a = a || this.eligible() || {};
    this.shownThisLoad = true; this.sending = false;
    this.setLocal({ day: formatYmd(new Date()) });
    const k = document.getElementById('ur-kicker');
    if(k) k.textContent = a.daysLeft === 0 ? '오늘이 이용 기간 마지막 날이에요' : (a.daysLeft != null ? `이용 기간이 ${a.daysLeft}일 남았어요` : '사용 후기를 남겨 주세요');
    ['ur-good','ur-bad'].forEach(id=>{ const t = document.getElementById(id); if(t) t.value = ''; });
    document.getElementById('ur-form').hidden = false; document.getElementById('ur-done').hidden = true;
    document.getElementById('ur-foot').hidden = false; document.getElementById('ur-foot-done').hidden = true;
    const e = document.getElementById('ur-err'); if(e) e.hidden = true;
    this.sync();
    document.getElementById('modal-usage-review').classList.add('active');
    try{ const b = document.getElementById('ur-body'); if(b) b.scrollTop = 0; }catch(_){}
    try{ Activity.log('usage_review_shown', { days_left: a.daysLeft }); }catch(_){}
  },
  async later(){
    const { good, bad } = this.texts();
    if((good || bad) && !(await zConfirm({ title:'쓰던 후기가 지워져요', desc:'지금 닫으면 적던 내용은 남지 않아요. 나중에 다시 쓸 수 있어요.', ok:'나중에 쓰기', cancel:'계속 쓰기' }))) return;
    this.close();
    try{ Activity.log('usage_review_later', {}); }catch(_){}
    showToast('내일 다시 여쭤볼게요.', 'info');
  },
  close(){ const m = document.getElementById('modal-usage-review'); if(m) m.classList.remove('active'); },
  async send(){
    if(this.sending) return;
    const err = document.getElementById('ur-err');
    const u = state.currentUser; if(!u) return;
    let { good, bad } = this.texts(); good = good.slice(0, 500); bad = bad.slice(0, 500);
    if(!good && !bad){ if(err){ err.textContent = '좋았던 점이나 바라는 점 중 하나는 적어 주세요.'; err.hidden = false; } return; }
    const a = accessInfo(u.accessUntil);
    const msg = [good ? `좋았던 점: ${good}` : '', bad ? `바라는 점: ${bad}` : ''].filter(Boolean).join('\n');
    this.sending = true; this.sync();
    const b = document.getElementById('ur-send'); if(b) b.textContent = '보내는 중…';
    try{
      let ctx = {}; try{ ctx = Feedback.context(); }catch(_){}
      const { error } = await sb.from('feedback').insert({ user_id: u.id, kind: this.KIND, message: msg, screen: 'home',
        detail: Object.assign(ctx, { good, bad, days_left: a.daysLeft, access_until: a.label || null, fields: (u.allowed || []).filter(Boolean) }) });
      if(error) throw error;
      this.wrote = true; this.checkedFor = u.id; this.setLocal({ sent: true });
      try{ Activity.log('usage_review_sent', { good: !!good, bad: !!bad }); }catch(_){}
      document.getElementById('ur-form').hidden = true; document.getElementById('ur-done').hidden = false;
      document.getElementById('ur-foot').hidden = true; document.getElementById('ur-foot-done').hidden = false;
    }catch(e){
      console.warn('[사용 후기]', (e && e.message) || e);
      if(err){ err.textContent = '보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'; err.hidden = false; }
    }finally{
      this.sending = false; if(b) b.textContent = '후기 보내기'; this.sync();
    }
  },
};


/* 2026-12-07 로그인이 저절로 끊긴 것을 알려 주기
   예전: 계정 삭제·다른 창 로그아웃·로그인 갱신 실패로 끊겨도 화면은 로그인한 채로 남아, 저장·접속 표시가 조용히 401로 실패했음(12-03 서버 기록)
   지금: supabase-js가 끊김을 알리면(SIGNED_OUT) 1.5초 뒤 확인 — 직접 로그아웃(handleLogout 등)은 그사이 currentUser를 비우므로 알리지 않음
   면접 중에는 띠를 띄우지 않고(면접은 그대로, 기록은 PendingSave가 기기에 보관) 면접이 끝나면 띄움. 로그인·세션 복원 코드는 건드리지 않음 */
const AuthWatch = {
  lost:false, other:false, _sub:null, _iv:null, WAIT:1500,
  init(){ if(this._sub) return;
    try{ const r = sb.auth.onAuthStateChange((ev, ses)=>{   // 이 안에서 sb를 기다리면 멈출 수 있어(supabase 안내) 뒤로 미룸
      if(ev === 'SIGNED_OUT') setTimeout(()=>this.onSignedOut(), this.WAIT);
      else if(ev === 'SIGNED_IN' && this.lost && !this.other && ses && ses.user && state.currentUser && ses.user.id === state.currentUser.id) this.reset();   // 다른 창에서 같은 계정으로 다시 로그인
      else if(ses && ses.user && state.currentUser && ses.user.id !== state.currentUser.id) setTimeout(()=>this.onOther(), this.WAIT);   // 2026-12-09 같은 브라우저 다른 창에서 다른 계정으로 로그인: 이 창은 앞 사람 화면인데 요청은 새 계정으로 가던 것
    }); this._sub = (r && r.data && r.data.subscription) || true; }catch(e){ console.warn('[로그인 끊김 알림] 켜지 못함', e && e.message); } },
  async onSignedOut(){
    if(!state.currentUser || this.lost) return;
    try{ const { data } = await sb.auth.getSession(); if(data && data.session){ if(data.session.user && state.currentUser && data.session.user.id !== state.currentUser.id) this.onOther(); return; } }catch(_){}   // 그사이 다시 로그인됨 (다른 계정이면 onOther)
    if(!state.currentUser || this.lost) return;
    this.lost = true;
    try{ if(Activity.hb){ clearInterval(Activity.hb); Activity.hb = null; } }catch(_){}   // 401만 쌓이는 반복 멈춤
    try{ stopLiveRefresh(); }catch(_){}   // (활동 기록은 남기지 않음 — 로그인이 없어 어차피 401)
    this.tick(); if(!this._iv) this._iv = setInterval(()=>this.tick(), 2000);
  },
  /** 2026-12-09 이 창 계정과 다른 계정으로 로그인됐는지 다시 확인한 뒤 띠를 띄움 — '다시 로그인'(로그아웃)은 새 계정까지 모든 창에서 로그아웃시키므로, 이때 버튼은 새로고침 */
  async onOther(){
    if(!state.currentUser || this.other) return;
    try{ const { data } = await sb.auth.getSession(), s = data && data.session; if(!s || !s.user || !state.currentUser || s.user.id === state.currentUser.id) return; }catch(_){ return; }
    this.other = true; this.lost = true;
    try{ if(Activity.hb){ clearInterval(Activity.hb); Activity.hb = null; } }catch(_){}   // 앞 사람 이름으로 새 계정 접속 표시를 쓰지 않게
    try{ stopLiveRefresh(); }catch(_){}
    this.tick(); if(!this._iv) this._iv = setInterval(()=>this.tick(), 2000);
  },
  /** 면접 중이면 숨겨 두고, 로그아웃(직접·기간 만료 등)으로 currentUser가 비면 정리 */
  tick(){
    if(!this.lost || !state.currentUser){ this.reset(); return; }
    let busy = false; try{ busy = interviewInProgress(); }catch(_){}
    try{ const b = this.el(); if(b){ b.hidden = busy; this.words(b); } }catch(e){ console.warn('[로그인 끊김 알림] 띠를 그리지 못함', e && e.message); }
  },
  el(){ let b = document.getElementById('auth-banner'); if(b) return b;
    b = document.createElement('div'); b.id = 'auth-banner'; b.className = 'net-banner'; b.setAttribute('role', 'alert'); b.hidden = true;
    b.innerHTML = '<div class="nb-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>'
      + '<div class="nb-tx"><b>로그인이 끊겼어요</b><p>다른 창에서 로그아웃했거나 로그인 시간이 지났어요. 이대로는 기록이 저장되지 않아요. 다시 로그인하면 이 기기에 보관한 면접 기록도 함께 올라가요.</p></div>'
      + '<button type="button" class="btn" id="ab-go">다시 로그인</button>';
    document.body.appendChild(b); b.querySelector('#ab-go').onclick = ()=>this.other ? location.reload() : this.relogin(); return b; },
  /** 2026-12-09 다른 계정으로 로그인된 경우의 글·버튼 (끊긴 경우는 예전 글 그대로) */
  words(b){ const k = this.other ? 'other' : 'lost'; if(b.dataset.k === k) return; b.dataset.k = k; const t = b.querySelector('.nb-tx'), g = b.querySelector('#ab-go'); if(!t || !g) return;
    if(this.other){ t.innerHTML = '<b>다른 계정으로 로그인됐어요</b><p>이 브라우저의 다른 창에서 다른 계정으로 로그인해서, 이 창은 더 이상 이 계정으로 저장할 수 없어요. 새로고침하면 지금 로그인된 계정으로 열려요. 이 창에서 끝낸 면접 기록은 이 기기에 보관했다가 원래 계정으로 다시 로그인하면 올라가요.</p>'; g.textContent = '새로고침'; }
    else { t.innerHTML = '<b>로그인이 끊겼어요</b><p>다른 창에서 로그아웃했거나 로그인 시간이 지났어요. 이대로는 기록이 저장되지 않아요. 다시 로그인하면 이 기기에 보관한 면접 기록도 함께 올라가요.</p>'; g.textContent = '다시 로그인'; } },
  async relogin(){
    this.reset();
    try{ await handleLogout({ quiet:true, gone:true }); }catch(_){ state.currentUser = null; try{ showScreen('screen-login'); }catch(__){} }
    showToast('다시 로그인해 주세요.', 'info');
  },
  reset(){ this.lost = false; this.other = false; if(this._iv){ clearInterval(this._iv); this._iv = null; } const b = document.getElementById('auth-banner'); if(b) b.hidden = true; },
};
AuthWatch.init();
/* 2026-12-09 공용 PC에서 브라우저 저장 공간이 가득 차 로그인 정보를 저장하지 못할 때 (handleLogin에서 씀)
   지우는 것은 다시 만들어지는 작은 기록뿐: 이미 쓴 질문 표시·최근 질문·공지 읽음·후기 알림 봄·면접관 사진 없음 기억.
   못 올린 면접 기록(stenotalk_pending_rec_)·이어하기 답변(stenotalk_iv_draft_)·연습 메모(stenotalk_pnotes_·zp_prep_)·내 문장은 지우지 않음 */
const LoginStore = {
  SAFE: /^(zp_ibq_used:|zp_univq_recent_|stenotalk_notice_seen_|stenotalk_rr_seen_|zp_pz_miss$)/,
  isQuota(e){ return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014 || /quota/i.test(String(e.message || ''))); },
  /** 지운 개수 */
  tidy(){ let n = 0; try{ const ks = []; for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && this.SAFE.test(k)) ks.push(k); } ks.forEach(k=>{ try{ localStorage.removeItem(k); n++; }catch(_){} }); }catch(_){} return n; },
};
