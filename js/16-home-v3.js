// ZAVAPASS 앱 코드 16/17 — 처음 들어올 때 · 홈 화면에 추가 · 페이지 안내 · 홈·메뉴 시안
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- 초기 진입: 이미 로그인된 세션이 있으면 자동으로 대시보드로 ---------------- */
/* ---------------- 2026-10-08 홈 화면에 추가 (휴대폰 홈 화면 아이콘) ----------------
   · 주소는 그대로. 휴대폰 홈 화면에 아이콘을 만들어 다음부터 바로 들어오게 함.
   · 갤럭시 크롬: 설치 버튼 한 번(beforeinstallprompt). 아이폰: 사파리 공유 → 홈 화면에 추가(웹 앱으로 열기 끄기).
   · 아이폰 웹 앱 모드는 음성 인식이 막혀 있어서 사파리로 열리는 방식(스위치 끄기)으로 안내.
   · 로그인 직후 대시보드에서 한 번 안내, "다음에"를 누르면 7일 동안 안 띄움. 비밀번호는 저장하지 않음. */
const HomeApp = {
  KEY:'stenotalk_home', deferred:null, mode:'', auto:false, shownThisLoad:false,
  ua(){ return navigator.userAgent || ''; },
  isIOS(){ const u=this.ua(); return /iPhone|iPad|iPod/i.test(u) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1); },
  isAndroid(){ return /Android/i.test(this.ua()); },
  isMobile(){ return this.isIOS() || this.isAndroid(); },
  isStandalone(){ try{ return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }catch(_){ return false; } },
  get(){ try{ return JSON.parse(localStorage.getItem(this.KEY) || '{}') || {}; }catch(_){ return {}; } },
  set(o){ try{ localStorage.setItem(this.KEY, JSON.stringify(Object.assign(this.get(), o))); }catch(_){} },
  pickMode(){
    const u = this.ua(); let inApp = ''; try{ inApp = browserInfo().inApp; }catch(_){}
    if(inApp) return { mode:'inapp', inApp };
    if(this.isIOS()) return { mode: this.isStandalone() ? 'ios-redo' : (/CriOS|FxiOS|EdgiOS|Whale|NAVER|KAKAO|DaumApps/i.test(u) ? 'ios-other' : 'ios') };
    if(this.isAndroid()){
      const other = /SamsungBrowser/i.test(u) ? '삼성 인터넷' : /Whale\//i.test(u) ? '웨일' : /OPR\//i.test(u) ? '오페라' : /Firefox\//i.test(u) ? '파이어폭스' : /EdgA\//i.test(u) ? '' : (!/Chrome\//i.test(u) ? '이 브라우저' : '');
      if(other === '삼성 인터넷') return { mode:'samsung', samsung:true };   // 삼성 인터넷: 앱 설치 대신 바로가기로 추가 (Play 프로텍트 경고 없음)
      if(other) return { mode:'android-other', bname: other };
      return { mode: this.deferred ? 'android-prompt' : 'android-manual' };
    }
    return { mode:'android-manual' };
  },
  open(manual){
    const m = this.pickMode(); this.mode = m.mode; this.auto = !manual;
    const sh = document.getElementById('home-sheet'); if(!sh) return;
    sh.querySelectorAll('.hs-pane').forEach(p=>{ p.style.display = p.dataset.hs === m.mode ? '' : 'none'; });
    if(m.bname) sh.querySelectorAll('.hs-bname').forEach(e=>e.textContent = m.bname);
    if(m.inApp) sh.querySelectorAll('.hs-iname').forEach(e=>e.textContent = m.inApp);
    const redo = m.mode === 'ios-redo';
    document.getElementById('hs-title').textContent = redo ? '사파리로 다시 추가해 주세요' : '홈 화면에 ZAVAPASS 추가하기';
    const sub = sh.querySelector('.hs-top p'); if(sub) sub.textContent = redo ? '아이폰은 사파리로 열려야 마이크·음성 인식이 잘 돼요. 한 번만 다시 추가하면 돼요.' : '다음부터는 아이콘만 누르면 바로 들어와요. 로그인도 유지돼요.';
    const go = document.getElementById('hs-go'), later = document.getElementById('hs-later');
    const alt = document.getElementById('hs-alt'); if(alt) alt.style.display = m.samsung ? '' : 'none';
    const txt = { 'samsung':'알겠어요', 'ios-redo':'알겠어요', 'android-prompt':'추가하기', 'android-manual':'알겠어요', 'android-other':'크롬으로 열기', 'ios':'알겠어요', 'ios-other':'알겠어요', 'inapp':'알겠어요' };
    go.textContent = txt[m.mode] || '알겠어요';
    later.style.display = (m.mode === 'android-prompt' || this.auto) ? '' : 'none';
    // 아이폰: 홈 화면 아이콘이 저장할 주소에 표시를 붙여 둠 → 아이콘으로 들어오면 "추가함"으로 기억하고 안내를 다시 안 띄움
    if(m.mode === 'ios'){ try{ const q = new URLSearchParams(location.search); if(q.get('from') !== 'home'){ q.set('from','home'); history.replaceState(history.state, '', location.pathname + '?' + q.toString() + location.hash); } }catch(_){} }
    sh.classList.add('on'); document.body.classList.add('hs-open'); this.shownThisLoad = true;
  },
  close(){ const sh = document.getElementById('home-sheet'); if(sh) sh.classList.remove('on'); document.body.classList.remove('hs-open'); },
  later(){ this.close(); if(this.auto) this.set({ later: Date.now() }); },
  chromeUrl(){ const q = new URLSearchParams(location.search); q.delete('from'); const qs = q.toString(); return 'intent://' + location.host + location.pathname + (qs ? '?' + qs : '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.origin + location.pathname) + ';end'; },
  openChrome(){ try{ location.href = this.chromeUrl(); }catch(_){ } },
  async install(){
    if(this.mode === 'android-other'){ this.close(); this.openChrome(); return; }
    if(this.mode === 'android-prompt' && this.deferred){
      const ev = this.deferred; this.deferred = null;
      try{ ev.prompt(); const r = await ev.userChoice; this.close();
        if(r && r.outcome === 'accepted'){ this.set({ installed: Date.now() }); showToast('홈 화면에 ZAVAPASS 아이콘이 생겼어요. 다음부터 아이콘을 눌러 들어오세요.', 'ok'); }
        else this.set({ later: Date.now() });
      }catch(_){ this.mode = 'android-manual'; this.open(true); }
      return;
    }
    this.close(); this.set({ guided: Date.now(), later: Date.now() });
  },
  async copyLink(btn){
    const url = location.origin + location.pathname;
    let ok = false; try{ await navigator.clipboard.writeText(url); ok = true; }catch(_){}
    if(!ok){ try{ const t=document.createElement('textarea'); t.value=url; document.body.appendChild(t); t.select(); ok=document.execCommand('copy'); t.remove(); }catch(_){} }
    if(btn){ btn.textContent = ok ? '복사했어요 · ' + url.replace(/^https?:\/\//,'') : url; }
  },
  maybeOffer(){
    try{
      if(typeof IconNotice !== 'undefined' && IconNotice.maybe()) return;   // 2026-10-27c 아이콘 바뀜 안내가 먼저
      if(!this.isMobile() || this.isStandalone() || this.shownThisLoad) return;
      const st = this.get(); const DAY = 86400000;
      if(st.installed) return;
      if(st.later && Date.now() - st.later < 7*DAY && !this.fromPc) return;   // PC QR로 막 들어온 경우는 바로 안내
      setTimeout(()=>{
        const sc = document.querySelector('.screen.active');
        if(!state.currentUser || !sc || sc.id !== 'screen-dashboard') return;
        if(document.querySelector('.modal-overlay.active') || (typeof Tour !== 'undefined' && Tour.on)) return;
        this.open(false);
      }, 1200);
    }catch(_){}
  },
  pcKey(){ return 'stenotalk_pcqr_' + ((state.currentUser && state.currentUser.id) || 'anon'); },
  pcCard(count, isAdmin){
    const el = document.getElementById('pc-qr-card'); if(!el) return;
    try{ const dev = !/\.github\.io$/i.test(location.hostname); /* 새 주소 QR이 기본, GitHub 주소일 때만 예전 QR */ const g = el.querySelector('.pcq-q-gh'), d = el.querySelector('.pcq-q-dev'); if(g) g.style.display = dev ? 'none' : ''; if(d) d.style.display = dev ? '' : 'none'; }catch(_){}
    let hidden = null; try{ hidden = sessionStorage.getItem(this.pcKey()+'_s'); }catch(_){}
    el.style.display = (!this.isMobile() && !hidden) ? '' : 'none';
    try{ this.mobileCard(); }catch(_){}
  },
  hidePcCard(){ try{ sessionStorage.setItem(this.pcKey()+'_s', '1'); }catch(_){} const el = document.getElementById('pc-qr-card'); if(el) el.style.display = 'none'; showToast('이번만 닫았어요. 다음에 로그인하면 다시 보이고, 마이페이지에서도 언제든 QR을 볼 수 있어요.', 'info'); },
  showPcCardAgain(){ try{ sessionStorage.removeItem(this.pcKey()+'_s'); }catch(_){} try{ closeMyPage(); }catch(_){} const el = document.getElementById('pc-qr-card'); if(el){ el.style.display = ''; setTimeout(()=>el.scrollIntoView({block:'center', behavior:'smooth'}), 150); } },
  mobileCard(){
    const el = document.getElementById('m-app-card'); if(!el) return;
    const show = this.isMobile() && !this.isStandalone() && state.currentUser && !state.currentUser.isAdmin;
    el.style.display = show ? '' : 'none';
    if(show){ const d = document.getElementById('m-app-desc'); if(d) d.textContent = this.isIOS() ? '사파리 아래 "공유" 버튼 → "홈 화면에 추가"를 누르면 앱처럼 아이콘으로 열려요. 로그인도 유지돼요.' : '브라우저 메뉴(⋮) → "홈 화면에 추가"를 누르면 앱처럼 아이콘으로 열려요. 로그인도 유지돼요.'; }
  },
  hideBar(){ const b = document.getElementById('home-bar'); if(b) b.classList.remove('on'); try{ sessionStorage.setItem('stenotalk_home_bar','1'); }catch(_){} },
  init(){
    const b = document.body;
    if(this.isMobile()) b.classList.add('hs-mobile');
    if(this.isStandalone()){ b.classList.add('hs-standalone'); this.set({ installed: this.get().installed || Date.now() }); }
    // 아이콘(사파리 바로가기)으로 들어온 경우: 기억하고 주소 표시는 지움
    try{ const q = new URLSearchParams(location.search); if(q.get('from') === 'pc'){ this.fromPc = true; q.delete('from'); const qs = q.toString(); history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } }catch(_){}
    try{ const q = new URLSearchParams(location.search); if(q.get('from') === 'home'){ this.set({ installed: this.get().installed || Date.now() }); q.delete('from'); const qs = q.toString(); history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } }catch(_){}
    // 아이폰 웹 앱 모드: 음성 인식이 막혀 있을 수 있어 다시 추가하는 방법 안내
    if(this.isIOS() && this.isStandalone()){ let hid = null; try{ hid = sessionStorage.getItem('stenotalk_home_bar'); }catch(_){} if(!hid){ const bar = document.getElementById('home-bar'); if(bar) bar.classList.add('on'); } }
    const d = document.getElementById('mp-home-d'), btn = document.getElementById('mp-home-btn');
    if(!this.isMobile() && d){ d.textContent = '휴대폰 카메라로 QR을 비추면 바로 들어와요. 로그인 후 홈 화면에 아이콘을 만들 수 있어요.'; if(btn){ btn.textContent = 'QR 보기'; btn.setAttribute('onclick','HomeApp.showPcCardAgain()'); } const t = document.querySelector('#mp-home .t'); if(t) t.textContent = '휴대폰으로 들어오기'; }
    if(this.isStandalone() && d){ d.textContent = '지금 홈 화면 아이콘으로 쓰고 있어요.'; if(btn) btn.style.display = 'none'; }
    window.addEventListener('beforeinstallprompt', (e)=>{ e.preventDefault(); this.deferred = e; const sh = document.getElementById('home-sheet'); if(sh && sh.classList.contains('on') && (this.mode === 'android-manual' || this.mode === 'samsung')) this.open(!this.auto); });
    window.addEventListener('appinstalled', ()=>{ this.set({ installed: Date.now() }); this.close(); });
    if('serviceWorker' in navigator && location.protocol === 'https:'){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
  }
};
/* 2026-10-27c 앱 아이콘이 바뀜 → 예전 아이콘을 홈 화면에 둔 사람(이 휴대폰에서 추가했던 사람)에게 한 번만 알려 줌
 *  · 아이폰·삼성 인터넷은 홈 화면 아이콘이 저절로 안 바뀌어서 지우고 다시 추가해야 함
 *  · 안드로이드 크롬으로 설치한 앱은 보통 며칠 안에 저절로 바뀜
 *  · 새 아이콘이 나온 뒤 처음 추가한 사람·컴퓨터에게는 안 띄움
 *  · 2026-10-27d: 삼성 인터넷 바로가기 등은 '추가했다'는 기록이 안 남는 경우가 많아서
 *    기록이 없어도 새 아이콘 전에 가입한 사람이면 띄움(문구는 "추가해 두셨다면"). 관리자도 휴대폰이면 띄움 */
const IconNotice = {
  KEY:'stenotalk_icon27c_seen', NEW_AT: Date.parse('2026-10-27T14:48:00+09:00'),
  seen(){ try{ return !!localStorage.getItem(this.KEY); }catch(_){ return true; } },
  should(){
    if(!HomeApp.isMobile() || !state.currentUser || this.seen()) return false;
    const c = Date.parse(state.currentUser.createdAt || ''); if(c && c >= this.NEW_AT) return false;   // 새 아이콘이 나온 뒤에 가입
    const st = HomeApp.get(); const t = Number(st.installed || st.guided || 0);
    if(t && t >= this.NEW_AT) return false;   // 이 휴대폰은 새 아이콘으로 추가함
    this.sure = !!t;   // 예전에 추가한 기록이 있음 → "바뀌었어요" / 없음 → "추가해 두셨다면"
    return true;
  },
  kind(){
    if(HomeApp.isIOS()) return HomeApp.isStandalone() ? 'ios-app' : 'ios';
    if(/SamsungBrowser/i.test(HomeApp.ua())) return 'samsung';
    return HomeApp.isStandalone() ? 'android-app' : 'android';
  },
  maybe(){
    try{
      if(!this.should()) return false;
      setTimeout(()=>{
        const sc = document.querySelector('.screen.active');
        if(!state.currentUser || !sc || !(sc.id === 'screen-dashboard' || (state.currentUser.isAdmin && sc.id === 'screen-admin'))) return;
        if(document.querySelector('.modal-overlay.active') || (typeof Tour !== 'undefined' && Tour.on) || document.body.classList.contains('hs-open')) return;
        this.show();
      }, 1200);
      return true;
    }catch(_){ return false; }
  },
  show(){
    const k = this.kind(); this.k = k;
    const nw = t=>'<span class="nw">' + t + '</span>';
    const path = arr=>'<span class="icn-path">' + arr.map((t, i)=>'<span class="icn-seg">' + (i ? '<em aria-hidden="true">›</em>' : '') + '<i>' + t + '</i></span>').join('') + '</span>';   // 화살표는 다음 단계와 붙여서 줄 끝에 혼자 안 남게
    const why = (b, t)=>'<p class="icn-why"><b>' + b + '</b><span>' + t + '</span></p>';
    const del = '<li>' + nw('홈 화면의 예전 아이콘을') + ' ' + nw('꾹 눌러 <b>삭제</b>해요.') + '<small>지워도 연습 기록은 그대로예요.</small></li>';
    const webapp = '<small>' + nw('"웹 앱으로 열기"') + ' ' + nw('스위치가 보이면 꺼 주세요.') + '</small>';
    const redo = this.sure ? why('예전 아이콘은 저절로 바뀌지 않아요', '한 번만 다시 추가해 주세요.') : why('홈 화면에 예전 아이콘이 있다면', nw('저절로 바뀌지 않아서') + ' ' + nw('한 번만 다시 추가해 주세요.'));
    let html = '', go = '새 아이콘 추가하기';
    if(k === 'ios' || k === 'ios-app'){
      html = redo + '<ol class="icn-steps">' + del +
        (k === 'ios-app'
          ? '<li>' + nw('<b>사파리</b>를 열고') + ' ' + nw('ZAVAPASS 주소로 들어가요.') + '<small>' + nw('아래 "주소 복사하기"를 눌러') + ' ' + nw('주소창에 붙여 넣으면 돼요.') + '</small></li><li>사파리 아래에서 이렇게 눌러요.' + path(['공유', '홈 화면에 추가']) + webapp + '</li>'
          : '<li>지금 이 사파리 화면 아래에서 이렇게 눌러요.' + path(['공유', '홈 화면에 추가']) + webapp + '</li>') + '</ol>';
      if(k === 'ios-app') go = '주소 복사하기';
    } else if(k === 'samsung'){
      html = redo + '<ol class="icn-steps">' + del + '<li>삼성 인터넷 아래에서 이렇게 눌러요.' + path(['메뉴 ≡', '현재 페이지 추가', '홈 화면']) + '</li></ol>';
    } else {
      html = (this.sure ? why('크롬으로 설치한 아이콘은', '보통 며칠 안에 저절로 바뀌어요.') : why('홈 화면에 설치한 아이콘이 있다면', '보통 며칠 안에 저절로 바뀌어요.')) +
        '<ul class="icn-steps nonum"><li>' + nw('"앱이 업데이트됐다"는 창이 뜨면') + ' ' + nw('<b>업데이트</b>(또는 <b>확인</b>)를 눌러 주세요.') + '</li></ul>' +
        '<p class="icn-note">' + nw('며칠이 지나도 그대로이면') + ' ' + nw('예전 아이콘을 지우고') + ' ' + (k === 'android-app' ? nw('크롬에서 다시 추가해 주세요.') : nw('"새 아이콘 추가하기"로') + ' ' + nw('다시 추가해 주세요.')) + '</p>';
      if(k === 'android-app') go = '';
    }
    if(!this.sure && go) html += '<p class="icn-note">' + nw('아직 추가한 적이 없다면') + ' ' + nw('"새 아이콘 추가하기"를 눌러') + ' ' + nw('지금 추가해 보세요.') + '</p>';
    document.getElementById('icn-body').innerHTML = html;
    const g = document.getElementById('icn-go'); g.textContent = go; g.style.display = go ? '' : 'none';
    document.getElementById('modal-icon-new').classList.add('active');
  },
  mark(){ try{ localStorage.setItem(this.KEY, String(Date.now())); }catch(_){} },
  done(){ this.mark(); document.getElementById('modal-icon-new').classList.remove('active'); try{ setTimeout(()=>RealReport.maybeNudge(), 600); }catch(_){} },
  go(btn){
    this.mark();
    if(this.k === 'ios-app'){ HomeApp.copyLink(btn); btn.onclick = ()=>this.done(); setTimeout(()=>{ btn.textContent = '복사했어요 · 닫기'; }, 50); return; }
    document.getElementById('modal-icon-new').classList.remove('active');
    try{ HomeApp.open(true); }catch(_){}
  }
};
/* 2026-11-02h 대학 데모: ZAVAPASS 앱(홈 화면에 추가)·QR 안내를 모두 끔 (홈 카드·로그인 링크·마이페이지·자동 안내 창·아이콘 변경 알림).
   나중에 다시 만들 때 false로 바꾸면 원래대로 */
const DEMO_HIDE_APP_PROMO = true;
if(DEMO_HIDE_APP_PROMO){ try{ document.body.classList.add('no-app-promo'); HomeApp.maybeOffer = ()=>{}; HomeApp.open = ()=>{}; IconNotice.should = ()=>false; }catch(_){} }
/* 2026-11-02j 대학 데모: '면접에서 받은 질문을 남겨 주세요' 안내 창 끔 (속기사 실제 면접 후기용). 다시 켜려면 false */
const DEMO_HIDE_REPORT_NUDGE = true;
if(DEMO_HIDE_REPORT_NUDGE){ try{ RealReport.maybeNudge = ()=>{}; RealReport.maybeNudgeClosed = ()=>{}; }catch(_){} }
/* 2026-11-10j 화면 제목 옆 ⓘ '페이지 안내' — 이 화면에서 무엇을 할 수 있는지 짧게 알려 줌.
   제목 밑에 설명 글이 이미 있는 화면(면접 기록·학교 화면 등)에는 붙이지 않음. 아이콘 글자는 CSS로만 그려 제목 textContent에 섞이지 않음.
   제목이 다시 쓰이면(textContent 교체) 지켜보다가 ⓘ를 다시 붙임 */
const PageInfo = {
  /* t: 말풍선 제목 · lead: 한 줄 설명 · items: [이름, 내용] 줄마다 한 가지 */
  RULES: [
    { sel:'#hz-ret-h', t:'홈', lead:'다시 방문하면 지금 준비 단계에 맞는 다음 행동을 먼저 보여 줘요.', items:[
      ['준비 단계', '고른 단계에 따라 아래 문구·버튼이 바뀌어요 (이 기기에 기억)'],
      ['고칠 한 가지', '가장 최근 면접에서 점수가 가장 낮았던 질문과 저장된 피드백'],
      ['다른 연습', '위 메뉴 \'연습하기\'에 토론·발표 · 오늘의 질문 · 추천 세트 · 연습 도구'],
      ['지난 기록', '위 메뉴 \'나의 기록\'에서 지난 면접 결과를 다시 봐요'] ] },
    { sel:'#hz-h', t:'홈', lead:'오늘 할 연습을 고르는 첫 화면이에요.', items:[
      ['면접 시작', '\'전공·경험 면접 시작하기\' · 지원할 기관이 정해졌으면 \'지원할 기관이 정해졌어요\''],
      ['다른 방식', '\'다른 방식으로 연습할래요\'에 토론·발표 · 오늘의 질문 · 추천 세트 · 연습 도구'],
      ['내 자료', '\'내 자료 확인\'에 경험·서류·질문 모음'],
      ['지난 기록', '\'연습 기록 보기\' 또는 위 메뉴 \'나의 기록\'에서 지난 면접 결과를 다시 봐요'] ] },
    { sel:'#d3-growth .gw-title', t:'나의 기록', lead:'면접 점수가 어떻게 변했는지 보는 곳이에요.', items:[
      ['기간', '30일 · 90일 · 전체 중에서 골라요'],
      ['점수 흐름', '점을 누르면 그날 결과가 새 결과 화면으로 열려요'],
      ['약한 곳', '문항 종류별 점수 · 보완이 필요한 질문'] ] },
    { sel:'#dbt-ptitle', t:'토론 연습', lead:'공공기관 토론·토의·발표 면접을 연습해요.', items:[
      ['진행 순서', '주제 고르기 → 준비 → 말하기 → AI 반론 → 다시 답하기 → 피드백'],
      ['토의', '반론 대신 다른 지원자 의견이 나와요'],
      ['발표', '반론 대신 면접관 질문에 답해요'] ] },
    { sel:'#rh3-title', after:true, live:{ t:'라이브 면접', lead:'AI 면접관과 실제처럼 보는 면접이에요.', items:[
        ['답하기', '질문을 듣고 말로 답하면 \'내 답변\'에 글자로 나와요'],
        ['다 말하면', '\'답변 완료\'를 눌러요'],
        ['꼬리질문', '답에 따라 이어서 물어볼 수 있어요'],
        ['끝나면', '바로 결과 리포트가 나와요'] ] },
      t:'면접 리허설', lead:'채점 없이 미리 해 보는 연습이에요.', items:[
        ['확인할 것', '카메라 · 마이크 · 내 모습과 목소리'] ] },
    { sel:'#rv-sum .rv-kick', t:'결과 요약', lead:'면접 결과를 가장 먼저 고칠 점 한 가지부터 보여 줘요.', items:[
      ['질문별', '\'모든 질문 분석\'에서 질문을 골라 피드백 · 내 답변 · 바꿔 말하기'],
      ['평가 근거', '\'A~E 점수·비중·근거\'에 기준별 점수와 이유'],
      ['다시 연습', '\'같은 질문 다시 연습\' · 다시 답하면 전후 비교'],
      ['저장', '\'내 메뉴\'의 리포트 인쇄 · PDF 저장'] ] },
    { sel:'#result-title', t:'결과 리포트', lead:'방금 본 면접의 자세한 결과예요.', items:[
      ['문항별', '펼치면 A~E 점수 · 근거 · 고칠 점'],
      ['다시 연습', '\'이 질문 다시 답하기\''],
      ['저장', '\'내 메뉴\'의 리포트 인쇄 · PDF 저장'] ] },
  ],
  CSS: `.pg-i{display:inline-grid;place-items:center;box-sizing:border-box;width:18px;height:18px;margin:0 0 0 7px;padding:0;vertical-align:middle;position:relative;top:-.12em;border:1.5px solid currentColor;border-radius:50%;background:none;color:inherit;opacity:.45;cursor:pointer;font:italic 700 11px/1 Georgia,'Times New Roman',serif;transition:opacity .15s,color .15s}
    .pg-i::before{content:"i"}
    .pg-i:hover,.pg-i:focus-visible,.pg-i.on{opacity:1;color:#bd411b;outline:none}
    .rh3-bar-title .pg-i{flex:none;top:0;margin:0 2px 0 0;align-self:center}
    #pg-pop{position:fixed;z-index:99990;box-sizing:border-box;width:min(340px,calc(100vw - 24px));background:#fff;color:#2b2521;border:1px solid #ded5ce;border-radius:12px;box-shadow:0 14px 34px rgba(43,37,33,.18);padding:14px 18px 16px;font:14px/1.6 Pretendard,system-ui,-apple-system,'Noto Sans KR',sans-serif;text-align:left;word-break:keep-all;overflow-wrap:break-word;opacity:0;transform:translateY(4px);transition:opacity .14s,transform .14s;pointer-events:none}
    #pg-pop.show{opacity:1;transform:none;pointer-events:auto}
    #pg-veil{position:fixed;inset:0;z-index:99980;background:rgba(250,249,247,.78);opacity:0;pointer-events:none;transition:opacity .14s}
    #pg-veil.show{opacity:1}
    .pg-i.on{position:relative;z-index:99985;background:#fff;opacity:1}
    #pg-pop::before{content:"";position:absolute;top:-6px;left:var(--ax,24px);width:10px;height:10px;margin-left:-5px;background:#fff;border-left:1px solid #ded5ce;border-top:1px solid #ded5ce;transform:rotate(45deg)}
    #pg-pop.up::before{top:auto;bottom:-6px;transform:rotate(225deg)}
    #pg-pop .ph{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#6a5b51;margin-bottom:6px}
    #pg-pop .ph i{width:15px;height:15px;box-sizing:border-box;border:1.3px solid #6a5b51;border-radius:50%;display:inline-grid;place-items:center;font:italic 700 10px/1 Georgia,serif}
    #pg-pop .pt{display:block;font-size:16px;font-weight:800;margin:0 0 4px;color:#2b2521}
    #pg-pop .pl{margin:0 0 12px;color:#6a5b51}
    #pg-pop dl{display:grid;grid-template-columns:5.4em 1fr;column-gap:12px;row-gap:9px;margin:0;padding-top:12px;border-top:1px solid #ded5ce}
    #pg-pop dt{font-weight:700;color:#2b2521;word-break:keep-all}
    #pg-pop dd{margin:0;color:#6a5b51}
    #pg-pop .pg-c{white-space:normal}
    @media print{.pg-i,#pg-pop{display:none !important}}`,
  live(){ const s = document.getElementById('screen-interview'); return !!(s && s.classList.contains('lv3')); },
  info(r){ return r.live && this.live() ? r.live : r; },
  init(){
    if(this.ok) return; this.ok = true;
    document.head.insertAdjacentHTML('beforeend', '<style id="pg-css">' + this.CSS + '</style>');
    const pop = this.pop = document.createElement('div'); pop.id = 'pg-pop'; pop.setAttribute('role', 'tooltip'); pop.setAttribute('aria-hidden', 'true');
    document.body.appendChild(pop);
    const veil = this.veil = document.createElement('div'); veil.id = 'pg-veil'; veil.setAttribute('aria-hidden', 'true'); document.body.insertBefore(veil, pop);   // 2026-11-12 뒤 화면을 옅게 가려 말풍선이 한 겹 위에 뜬 것처럼
    this.hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
    pop.addEventListener('mouseenter', ()=>clearTimeout(this.ht)); pop.addEventListener('mouseleave', ()=>this.soon());
    document.addEventListener('click', e=>{ if(this.cur && !pop.contains(e.target) && !e.target.closest('.pg-i')) this.hide(); }, true);
    document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && this.cur) this.hide(); });
    addEventListener('scroll', ()=>{ if(this.cur) this.place(); }, { passive:true, capture:true });
    addEventListener('resize', ()=>{ if(this.cur) this.place(); });
    new MutationObserver(()=>{ if(!this.q) this.q = requestAnimationFrame(()=>{ this.q = 0; this.scan(); }); }).observe(document.body, { childList:true, subtree:true });
    this.scan();
  },
  scan(){
    this.RULES.forEach(r=>{
      const el = document.querySelector(r.sel); if(!el) return;
      const has = r.after ? (el.nextElementSibling && el.nextElementSibling.classList.contains('pg-i')) : el.querySelector(':scope > .pg-i');
      if(has) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pg-i';
      b.setAttribute('aria-label', '페이지 안내'); b._r = r;
      if(this.hover){ b.addEventListener('mouseenter', ()=>this.show(b, false)); b.addEventListener('mouseleave', ()=>this.soon()); }
      b.addEventListener('focus', ()=>{ if(!this.pinned) this.show(b, false); });
      b.addEventListener('blur', ()=>{ if(!this.pinned) this.hide(); });
      b.addEventListener('click', e=>{ e.preventDefault(); e.stopPropagation(); if(this.pinned && this.cur === b) this.hide(); else this.show(b, true); });
      if(r.after) el.after(b); else el.appendChild(b);
    });
  },
  show(b, pin){
    clearTimeout(this.ht); if(this.cur && this.cur !== b) this.cur.classList.remove('on');
    this.cur = b; this.pinned = !!pin; b.classList.add('on');
    const o = this.info(b._r), esc = s=>escapeHtml(String(s));
    this.pop.innerHTML = `<div class="ph"><i>i</i>페이지 안내</div><b class="pt">${esc(o.t)}</b><p class="pl">${esc(o.lead)}</p>`
      + `<dl>${o.items.map(([k, v])=>`<dt>${esc(k)}</dt><dd>${this.chunks(v)}</dd>`).join('')}</dl>`;
    this.pop.classList.add('show'); this.pop.setAttribute('aria-hidden', 'false'); if(this.veil) this.veil.classList.add('show'); this.place();
  },
  /* ' · ', ' / ', ' → ' 로 나뉜 낱말 묶음이 줄 중간에서 끊기거나 줄 첫머리가 '·'로 시작하지 않게, 구분 기호는 앞 묶음 끝에 붙여 한 덩어리로 둠 */
  chunks(v){
    const parts = String(v).split(/( · | \/ | → )/); if(parts.length < 2) return escapeHtml(String(v));
    const out = []; for(let i = 0; i < parts.length; i += 2) out.push(escapeHtml(parts[i]) + (parts[i + 1] ? escapeHtml(parts[i + 1].trimEnd()) : ''));
    return out.map(c=>`<span class="pg-c">${c}</span>`).join(' ');
  },
  /* 말풍선 왼쪽 끝을 ⓘ 바로 아래에 맞추고, 꼬리(화살표)가 ⓘ 가운데를 가리키게 함 */
  place(){
    const b = this.cur, p = this.pop; if(!b || !b.isConnected) return this.hide();
    const r = b.getBoundingClientRect(), m = 12; if(r.bottom < 0 || r.top > innerHeight || (!r.width && !r.height)) return this.hide();
    p.style.left = '0px'; p.style.top = '0px';
    const w = p.offsetWidth, h = p.offsetHeight, cx = r.left + r.width / 2;
    /* 2026-11-12 아래·위 × ⓘ에서 오른쪽으로·왼쪽으로 펼치는 네 자리 중, 화면 안에 들어가고 주변 글자·버튼을 가장 적게 덮는 자리로 */
    const scr = b.closest('.screen, .modal-overlay, #modal-flow') || document.body;
    const boxes = [...scr.querySelectorAll('p, h1, h2, h3, li, button, a, label, select, input, textarea, .hz-step, .rv-panel, .fl-panel')].filter(e=>e !== b && !e.contains(b) && e.offsetParent && !p.contains(e)).map(e=>e.getBoundingClientRect()).filter(q=>q.width && q.height && q.bottom > 0 && q.top < innerHeight);
    const cover = (x0, y0)=>boxes.reduce((t, q)=>{ const ix = Math.min(x0 + w, q.right) - Math.max(x0, q.left), iy = Math.min(y0 + h, q.bottom) - Math.max(y0, q.top); return t + (ix > 0 && iy > 0 ? ix * iy : 0); }, 0);
    const clampX = v=>Math.max(m, Math.min(v, innerWidth - w - m));
    const cands = [[clampX(cx - 24), r.bottom + 10, false], [clampX(cx - w + 24), r.bottom + 10, false], [clampX(cx - 24), r.top - 10 - h, true], [clampX(cx - w + 24), r.top - 10 - h, true]]
      .filter(c=>c[1] >= m && c[1] + h <= innerHeight - m);
    const pick = (cands.length ? cands : [[clampX(cx - 24), Math.max(m, Math.min(r.bottom + 10, innerHeight - h - m)), false]])
      .map((c, i)=>({ c, s: cover(c[0], c[1]) + (c[2] ? 1500 : 0) + i })).sort((a1, a2)=>a1.s - a2.s)[0].c;
    const x = pick[0], y = pick[1], up = pick[2];
    p.classList.toggle('up', up);
    p.style.setProperty('--ax', Math.max(16, Math.min(cx - x, w - 16)) + 'px');
    p.style.left = x + 'px'; p.style.top = y + 'px';
  },
  soon(){ if(!this.pinned){ clearTimeout(this.ht); this.ht = setTimeout(()=>this.hide(), 160); } },
  hide(){ if(this.veil) this.veil.classList.remove('show'); if(this.pop){ this.pop.classList.remove('show'); this.pop.setAttribute('aria-hidden', 'true'); } if(this.cur) this.cur.classList.remove('on'); this.cur = null; this.pinned = false; }
};
try{ PageInfo.init(); }catch(e){ console.warn('PageInfo', e); }
/* 2026-11-11 홈 간결하게 (시안 1번 '홈')
   · 첫 화면: 큰 문구 + '전공·경험 면접 시작하기' + '지원할 기관이 정해졌어요' + 오른쪽 3단계 안내
   · 예전 홈 칸(오늘의 질문·이번 주 목표·토론·추천 세트·연습 도구)은 '다른 방식으로 연습할래요'를 누르면 펼쳐짐. 점수 그래프는 '내 연습 기록 보기'(나의 성장)
   · HOME_HEADER: 'full' = 지금 위 메뉴 그대로 · 'min' = 시안처럼 '연습 기록 · 내 정보'만 */
const HOME_HEADER = 'full';
const HOME_MORE = 'modal';   // '다른 방식으로 연습할래요': 'modal' = 가운데 창 · 'side' = 오른쪽 옆 패널
const HomeSimple = {
  KEY: 'zp_home_more', open: false,
  CSS: `
#d3-home .hz-hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:clamp(28px,5vw,80px);align-items:center;padding:clamp(36px,7vh,84px) 0 clamp(28px,5vh,56px);border-bottom:1px solid var(--c-line,#e6e4e0)}
#d3-home .hz-eye{margin:0 0 14px;font-size:15px;font-weight:600;color:var(--c-ink-3,#66666c)} #d3-home .hz-eye:empty{display:none}
#d3-home .hz-h{margin:0;font-size:clamp(34px,4.4vw,56px);line-height:1.22;font-weight:800;letter-spacing:-.035em;color:var(--c-ink,#1c1c1e)}
#d3-home .hz-lead{margin:clamp(16px,2.6vh,26px) 0 0;font-size:clamp(15.5px,1.25vw,18px);line-height:1.75;color:var(--c-ink-2,#45454a)}
#d3-home .hz-acts{display:flex;flex-direction:column;align-items:flex-start;gap:18px;margin-top:clamp(24px,4vh,40px)}
#d3-home .hz-go{min-height:60px;padding:0 34px;border:0;border-radius:12px;background:var(--c-accent,#e8532a);color:#fff;font:inherit;font-size:17.5px;font-weight:700;cursor:pointer;box-shadow:0 6px 18px rgba(232,83,42,.22);transition:background .15s,transform .15s}
#d3-home .hz-go:hover{background:#d6461f} #d3-home .hz-go:active{transform:translateY(1px)}
#d3-home .hz-link{border:0;background:none;padding:2px 0;font:inherit;font-size:16px;font-weight:600;color:var(--c-ink,#1c1c1e);cursor:pointer;text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:1.5px}
#d3-home .hz-link:hover{color:var(--c-accent-ink,#c2401b)}
#d3-home .hz-ban .d3-banners{margin-top:22px}
#d3-home .hz-steps{list-style:none;margin:0;padding:0;align-self:center}
#d3-home .hz-steps li{display:grid;grid-template-columns:48px 1fr;align-items:baseline;padding:clamp(18px,3vh,28px) 0;border-bottom:1px solid var(--c-line,#e6e4e0)}
#d3-home .hz-steps li:last-child{border-bottom:0}
#d3-home .hz-steps i{font-style:normal;font-size:15px;font-weight:700;color:var(--c-accent-ink,#c2401b)}
#d3-home .hz-steps b{display:block;font-size:clamp(18px,1.5vw,21px);font-weight:800;letter-spacing:-.02em;color:var(--c-ink,#1c1c1e)}
#d3-home .hz-steps span{display:block;margin-top:8px;font-size:15.5px;color:var(--c-ink-2,#45454a)}
#d3-home .hz-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 0 4px}
#d3-home .hz-more-btn,#d3-home .hz-rec{border:0;background:none;padding:10px 4px;font:inherit;font-size:16px;font-weight:600;color:var(--c-ink,#1c1c1e);cursor:pointer;border-radius:8px}
#d3-home .hz-more-btn{display:inline-flex;align-items:center;gap:8px}
#d3-home .hz-more-btn i{width:20px;height:20px;border-radius:50%;background:var(--c-surface,#f6f5f3);display:inline-grid;place-items:center;font-style:normal}
#d3-home .hz-more-btn i::before{content:"+";font-size:15px;font-weight:700;line-height:1}
#d3-home .hz-more-btn:hover,#d3-home .hz-rec:hover{color:var(--c-accent-ink,#c2401b)}
#d3-home .hz-rec::after{content:" ›";}
#d3-home .hz-more{padding:0}
html.hz-open{overflow:hidden}
#d3-home .hz-pop{position:fixed;inset:0;z-index:2900;display:flex;align-items:center;justify-content:center;padding:24px}
#d3-home .hz-pop[hidden]{display:none}
#d3-home .hz-pop-bg{position:absolute;inset:0;background:rgba(20,22,28,.42);animation:hzFade .2s ease}
#d3-home .hz-panel{position:relative;width:min(940px,100%);max-height:calc(100dvh - 48px);display:flex;flex-direction:column;background:#fff;border-radius:18px;box-shadow:0 24px 70px rgba(0,0,0,.25);overflow:hidden;animation:hzUp .24s cubic-bezier(.2,.7,.2,1)}
#d3-home .hz-pop-hd{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:22px 26px 16px;border-bottom:1px solid var(--c-line,#e6e4e0)}
#d3-home .hz-pop-hd h2{margin:0;font-size:21px;font-weight:800;letter-spacing:-.02em}
#d3-home .hz-pop-hd p{margin:6px 0 0;font-size:14.5px;color:var(--c-ink-3,#66666c)}
#d3-home .hz-pop-x{flex:none;width:38px;height:38px;border:1px solid var(--c-line,#e6e4e0);border-radius:10px;background:#fff;color:var(--c-ink,#1c1c1e);display:grid;place-items:center;cursor:pointer}
#d3-home .hz-pop-x:hover{background:var(--c-surface,#f6f5f3)}
#d3-home .hz-panel .hz-more{flex:1 1 auto;overflow:auto;padding:18px 26px 24px;overscroll-behavior:contain}
#d3-home .hz-panel .d3-greet{padding:18px !important}
#d3-home .hz-panel .hm-tiles{grid-template-columns:repeat(4,minmax(0,1fr)) !important;margin-top:16px}
@keyframes hzFade{from{opacity:0}} @keyframes hzUp{from{opacity:0;transform:translateY(14px)}}
/* 오른쪽 옆 패널 (HOME_MORE = 'side') */
body.hz-side #d3-home .hz-pop{justify-content:flex-end;padding:0}
body.hz-side #d3-home .hz-panel{width:min(560px,94vw);height:100dvh;max-height:none;border-radius:18px 0 0 18px;animation:hzSide .28s cubic-bezier(.2,.7,.2,1)}
body.hz-side #d3-home .hz-panel .hm-tiles{grid-template-columns:repeat(2,minmax(0,1fr)) !important}
body.hz-side #d3-home .hz-panel .g4-top{flex-direction:column;align-items:stretch}
@keyframes hzSide{from{transform:translateX(40px);opacity:0}}
@media(max-width:640px){ #d3-home .hz-pop{align-items:flex-end;padding:0} #d3-home .hz-panel,body.hz-side #d3-home .hz-panel{width:100%;height:auto;max-height:90dvh;border-radius:18px 18px 0 0;animation:hzUp .24s ease} #d3-home .hz-panel .hm-tiles{grid-template-columns:repeat(2,minmax(0,1fr)) !important} #d3-home .hz-pop-hd{padding:18px 18px 12px} #d3-home .hz-panel .hz-more{padding:14px 16px 20px} }
#d3-home .hz-more .d3-hero{display:block;flex:none;margin-top:6px}
#d3-home .hz-more #d3-stats,#d3-home .hz-more .g4-top-txt > #d3-greet-meta,#d3-home .hz-more #hero-greeting,#d3-home .hz-more #hero-sub,#d3-home .hz-more .hm-first{display:none !important}
#d3-home .hz-more .d3-greet .dq-bar{margin-top:0}
#d3-home .hz-more .hm-modes{grid-template-columns:repeat(3,minmax(0,1fr)) !important;flex:none !important;grid-auto-rows:auto !important}
@media(max-width:760px){#d3-home .hz-more .hm-modes{grid-template-columns:1fr !important}}
#d3-home .hz-more .hm-modes .hm-debate{min-height:0}
#d3-home .hz-more .d3-greet > .g4-reco{flex:none !important}
@media(min-width:641px) and (min-height:640px){ #screen-dashboard #d3-home.d3-page{display:block;min-height:0} }
#screen-dashboard #d3-home.d3-page[hidden]{display:none !important}
/* 2026-11-11 화면 비율: 홈 첫 화면이 창 높이를 채우고, 하단 줄은 창 맨 아래에 */
#screen-dashboard.active:has(#d3-home:not([hidden])){display:flex;flex-direction:column}
#screen-dashboard.active:has(#d3-home:not([hidden])) > *{flex:none}
#screen-dashboard.active:has(#d3-home:not([hidden])) > #d3-home{flex:1 0 auto;display:flex !important;flex-direction:column;width:100%;box-sizing:border-box;padding-bottom:12px !important}
#screen-dashboard.active:has(#d3-home:not([hidden])) > .zp-foot{margin-top:0}
#d3-home .hz-hero{flex:1 0 auto;align-content:center}
@media(min-width:1800px){ #screen-dashboard .d3-hdr-inner, #screen-dashboard #d3-home.d3-page, #screen-dashboard > .zp-foot{max-width:1400px} }
/* 2026-11-13h 넓은 화면(1800px 이상): 학생 홈 본문도 위 메뉴 줄과 같은 폭(1160px) — 로고와 큰 제목의 왼쪽 줄이 어긋나던 것 */
@media(min-width:1800px){ body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard #d3-home.d3-page, body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard > .zp-foot{max-width:1160px} }
#d3-home .hz-h .pg-i{white-space:nowrap}
@media(min-width:1280px) and (min-height:800px){
  #d3-home .hz-h{font-size:clamp(50px,3.6vw,64px)}
  #d3-home .hz-lead{font-size:19px}
  #d3-home .hz-go{min-height:64px;padding:0 38px;font-size:18.5px}
  #d3-home .hz-link{font-size:17px}
  #d3-home .hz-steps b{font-size:23px} #d3-home .hz-steps span{font-size:16.5px}
  #d3-home .hz-steps li{padding:clamp(24px,3.6vh,36px) 0}
}
@media(max-width:860px){ #d3-home .hz-hero{grid-template-columns:1fr;gap:18px;padding-top:28px} #d3-home .hz-steps li{padding:16px 0} }
@media(max-width:640px){ #d3-home .hz-h{font-size:31px} #d3-home .hz-go{width:100%} #d3-home .hz-acts{align-items:stretch} #d3-home .hz-link{align-self:center} #d3-home .hz-foot{flex-direction:column;align-items:stretch} #d3-home .hz-more-btn,#d3-home .hz-rec{text-align:left} }
/* 위 메뉴 줄 '시안처럼' (HOME_HEADER = 'min') */
.hz-mn{display:none}
body.hdr-min #screen-dashboard .d3-nav{display:none !important}
body.hdr-min #screen-dashboard .d3-hdr-inner{grid-template-columns:1fr auto;height:72px;padding-top:0}
body.hdr-min #screen-dashboard .hz-mn{display:inline-flex;border:0;background:none;padding:8px 10px;font:inherit;font-size:16px;font-weight:600;color:var(--c-ink,#1c1c1e);cursor:pointer;border-radius:8px}
body.hdr-min #screen-dashboard .hz-mn:hover{color:var(--c-accent-ink,#c2401b)}
body.hdr-min #screen-dashboard .d3-user{gap:clamp(10px,2vw,28px)}
body.hdr-min #screen-dashboard .d3-user-btn .d3-avatar,body.hdr-min #screen-dashboard .d3-user-btn .d3-user-name,body.hdr-min #screen-dashboard .d3-user-btn .d3-caret{display:none !important}
body.hdr-min #screen-dashboard .d3-user-btn{background:none;border:0;padding:8px 10px;font-size:16px;font-weight:600}
body.hdr-min #screen-dashboard .d3-user-btn::before{content:"내 정보";color:var(--c-ink,#1c1c1e)}
@media(max-width:640px){ body.hdr-min #screen-dashboard .d3-hdr-inner{height:60px} body.hdr-min #screen-dashboard .d3-org{display:none} body.hdr-min #screen-dashboard .d3-user{gap:2px} body.hdr-min #screen-dashboard .hz-mn,body.hdr-min #screen-dashboard .d3-user-btn{font-size:15px;padding:8px 6px} }

/* ── 2026-11-12 홈 시안 04·05 · 규칙 파일 색 (design_tokens.light) ── */
#d3-home{--c-ink:#2b2521;--c-ink-2:#6a5b51;--c-ink-3:#6a5b51;--c-line:#ded5ce;--c-line-strong:#ded5ce;--c-surface:#f3ede7;--c-accent:#bd411b;--c-accent-ink:#bd411b;--c-accent-soft:#f3ede7;color:#2b2521}
#screen-dashboard.active:has(#d3-home:not([hidden])){background:#faf9f7}
#screen-dashboard.active:has(#d3-home:not([hidden])) .d3-hdr{background:#faf9f7;border-bottom-color:#ded5ce}
#screen-dashboard.active:has(#d3-home:not([hidden])) > .zp-foot{border-top-color:#ded5ce}
#d3-home .hz-go{box-shadow:none} #d3-home .hz-go:hover{background:#a63816}
#d3-home .hz-sec{min-height:48px;padding:0 20px;border:1px solid #ded5ce;border-radius:10px;background:#fff;color:#2b2521;font:inherit;font-size:16px;font-weight:600;cursor:pointer}
#d3-home .hz-sec:hover{background:#f3ede7}
#d3-home .hz-acts .hz-sec{min-height:52px}
#d3-home .hz-steps i{color:#6a5b51}
#d3-home .hz-foot{display:grid;grid-template-columns:1fr auto 1fr;align-items:center}
#d3-home .hz-foot > :last-child{justify-self:end}
#d3-home .hz-more-btn i{width:auto;height:auto;background:none;font-size:11px;margin-right:8px}
#d3-home .hz-more-btn i::before{content:none}
#d3-home .hz-hero[hidden],#d3-home .hz-foot[hidden],#d3-home .hz-ret[hidden],#d3-home .hz-fix[hidden]{display:none !important}
/* 2026-11-12z5 v3 시안: '다른 방식으로 연습할래요' 아래로 펼쳐지는 버튼 3개 */
#d3-home .hz-fold{grid-column:1/-1;grid-row:2;display:flex;flex-wrap:wrap;gap:10px;padding:4px 0 6px} #d3-home .hz-fold[hidden]{display:none !important} #d3-home .hz-fold .hz-sec{flex:none}
#d3-home .hz-foot .hz-more-btn{justify-self:start}   /* 글자 길이만큼만 눌리게 */
#d3-home .hz-more-btn i{display:inline-block;width:12px;text-align:center;line-height:1;transition:transform .15s} #d3-home .hz-more-btn[aria-expanded="true"] i{transform:rotate(90deg)}   /* ▶ 하나를 돌려서 ▼ — 크기가 같아 글자가 움직이지 않음 */
@media(max-width:640px){ #d3-home .hz-fold{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px} #d3-home .hz-fold .hz-sec{padding:0 6px;white-space:nowrap} }   /* 휴대폰: 3개를 한 줄에 같은 폭 */
@media(max-width:380px){ #d3-home .hz-fold{gap:8px} #d3-home .hz-fold .hz-sec{font-size:14px;padding:0 4px} }
#d3-home .hz-ret{padding:clamp(28px,5vh,56px) 0 8px}
#d3-home .hz-ret-h{margin:0;font-size:clamp(24px,2vw,30px);font-weight:800;letter-spacing:-.02em}
#d3-home .hz-ret-sub{margin:10px 0 0;font-size:15.5px;color:#6a5b51}
#d3-home .hz-ret-lbl{display:block;margin:28px 0 10px;font-size:15px;font-weight:700}
#d3-home .hz-stage{width:100%;height:50px;padding:0 16px;border:1px solid #ded5ce;border-radius:10px;background:#fff;color:#2b2521;font:inherit;font-size:16px}
#d3-home .hz-ret-main{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:clamp(24px,4vw,56px);align-items:center;padding:clamp(36px,7vh,80px) 0 clamp(28px,5vh,56px);border-bottom:1px solid #ded5ce}
#d3-home .hz-ret-big{margin:0;font-size:clamp(32px,3.4vw,48px);line-height:1.25;font-weight:800;letter-spacing:-.03em}
#d3-home .hz-ret-acts{display:flex;flex-wrap:wrap;gap:12px;margin-top:clamp(20px,3.4vh,32px)}
#d3-home .hz-ret-acts .hz-go{min-height:52px;padding:0 24px;font-size:16.5px}
#d3-home .hz-fix{padding:24px;border-radius:14px;background:#f3ede7}
#d3-home .hz-fix h3{margin:0;font-size:17px;font-weight:800}
#d3-home .hz-fix-t{margin:10px 0 0;font-size:16px;line-height:1.6;color:#2b2521}
#d3-home .hz-fix-q{margin:10px 0 16px;font-size:13.5px;line-height:1.55;color:#6a5b51}
#d3-home .hz-fix-q b{margin-right:6px;color:#2b2521} #d3-home .hz-fix-q span{white-space:nowrap;margin-left:4px}
#d3-home .hz-ret-foot{display:flex;justify-content:space-between;gap:12px;padding:18px 0 4px}
/* 2026-11-13i 홈 아래 줄 B안: 좌·중·우로 흩어져 있던 버튼을 같은 모양으로 맞춰 왼쪽부터 한 줄로 (휴대폰은 기존 배치 그대로) */
@media(min-width:641px){
  #d3-home .hz-foot{display:flex !important;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:10px}
  #d3-home .hz-foot .hz-more-btn{min-height:48px;padding:0 18px 0 14px;border:1px solid #ded5ce;background:#fff;border-radius:10px;font-size:16px}
  #d3-home .hz-foot .hz-more-btn:hover{background:#f3ede7}
  #d3-home .hz-foot .hz-more-btn i{background:#f3ede7}
  #d3-home .hz-foot .hz-fold{order:9;flex:1 1 100%}
  #d3-home .hz-ret-foot{justify-content:flex-start !important;gap:10px !important}
}
@media(max-width:640px){ #d3-home .hz-ret-foot{display:grid !important;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px !important} #d3-home .hz-ret-foot > *{min-width:0;width:100%;padding-left:6px !important;padding-right:6px !important;white-space:nowrap;justify-content:center} }   /* 휴대폰: 나의 기록·기관·직무 준비·면접 D-day를 같은 폭 한 줄로 (2+1로 나뉘던 것) */
@media(max-width:380px){ #d3-home .hz-ret-foot{gap:8px !important} #d3-home .hz-ret-foot > *{font-size:14px} }
@media(max-width:860px){ #d3-home .hz-ret-main{grid-template-columns:1fr} }
@media(max-width:640px){ #d3-home .hz-foot{grid-template-columns:1fr 1fr;gap:12px} #d3-home .hz-foot .hz-more-btn{grid-column:1/-1} #d3-home .hz-foot > :last-child{justify-self:stretch} #d3-home .hz-acts .hz-sec{align-self:flex-start} #d3-home .hz-ret-big{font-size:30px} #d3-home .hz-ret-acts{flex-direction:column;align-items:flex-start} #d3-home .hz-ret-foot{flex-wrap:wrap;justify-content:flex-start} }
/* 위 메뉴 '▶ 내 메뉴' (학생) */
body:not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn .d3-user-meta{display:none !important}
body:not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn .d3-avatar,body:not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn .d3-user-name,body:not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn .d3-caret{display:none !important}
body:not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn{background:none;border:0;padding:8px 6px;font-size:15.5px;font-weight:600;color:#2b2521;position:relative}
body:not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn::before{content:"▶  내 메뉴";white-space:pre;font-size:15.5px}
body:not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn .rr-av-dot{position:absolute;top:4px;right:-2px}
/* 질문 미리보기 화면도 '▶ 내 메뉴' */
body:not(:has(#screen-admin.active)) #screen-practice .d3-user-btn .d3-user-meta{display:none !important}
body:not(:has(#screen-admin.active)) #screen-practice .d3-user-btn .d3-avatar,body:not(:has(#screen-admin.active)) #screen-practice .d3-user-btn .d3-user-name,body:not(:has(#screen-admin.active)) #screen-practice .d3-user-btn .d3-caret{display:none !important}
body:not(:has(#screen-admin.active)) #screen-practice .d3-user-btn{background:none;border:0;padding:8px 6px;font-size:15.5px;font-weight:600;color:#2b2521;position:relative}
body:not(:has(#screen-admin.active)) #screen-practice .d3-user-btn::before{content:"▶  내 메뉴";white-space:pre;font-size:15.5px}
body:not(:has(#screen-admin.active)) #screen-practice .d3-user-btn .rr-av-dot{position:absolute;top:4px;right:-2px}
.gw-all{margin-top:12px;min-height:40px;padding:0 16px;border:1px solid #ded5ce;border-radius:10px;background:#fff;font:inherit;font-size:14.5px;font-weight:600;color:#2b2521;cursor:pointer}
.gw-all:hover{background:#f3ede7}
/* 2026-11-12 나의 기록 화면도 홈과 같은 규칙 파일 색 — 내용·기능 그대로 */
#d3-growth{--c-bg:#faf9f7;--c-surface:#f3ede7;--c-line:#ded5ce;--c-line-strong:#ded5ce;--c-ink:#2b2521;--c-ink-2:#6a5b51;--c-ink-3:#6a5b51;--c-accent:#bd411b;--c-accent-btn:#bd411b;--c-accent-btn-hover:#a63816;--c-accent-ink:#bd411b;--c-accent-soft:#f3ede7;color:#2b2521}
#screen-dashboard.active:has(#d3-growth:not([hidden])){background:#faf9f7}
#screen-dashboard.active:has(#d3-growth:not([hidden])) .d3-hdr{background:#faf9f7;border-bottom-color:#ded5ce}
#screen-dashboard.active:has(#d3-growth:not([hidden])) > .zp-foot{border-top-color:#ded5ce}
#d3-growth .gw-sub{margin:6px 0 0;font-size:15px;color:#6a5b51}
#d3-growth .gw-kpi{background:#fff;border-color:#ded5ce}
#d3-growth .gw-card, #d3-growth .d3-card, #d3-growth .d3-panel{background:#fff;border:1px solid #ded5ce}
#d3-growth .gw-range button{border-color:#ded5ce;background:#fff;color:#2b2521}
#d3-growth .gw-range button.on{background:#2b2521;border-color:#2b2521;color:#fff}
/* 2026-11-13e 결과 화면 위 메뉴 줄도 다른 화면과 같게 (작은 로고 · 가운데 메뉴 · 주황 밑줄 · 오른쪽 ▶ 내 메뉴) */
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr{background:#faf9f7 !important;border-bottom:1px solid #ded5ce !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-hdr-inner{display:flex !important;align-items:center;gap:20px;height:72px !important;max-width:1160px !important;margin:0 auto;padding:0 clamp(16px,4vw,32px) !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-brand{flex:none;display:flex;align-items:baseline;gap:8px;transform:none !important;color:#2b2521}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-dot{display:none !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-logo{font-size:17px !important;font-weight:800;letter-spacing:normal;gap:0}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-org{display:inline-flex !important;align-items:baseline;gap:4px !important;font-size:13px !important;font-weight:400 !important;letter-spacing:normal !important;color:#6a5b51 !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-org .d3-x{color:#6a5b51 !important;font-weight:400}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-brand, body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-brand *, body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav a, body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-my-btn{line-height:normal !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav{flex:1;display:flex !important;justify-content:center;gap:24px !important;margin:0 !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav a{height:auto !important;padding:6px 0 !important;font-size:14.5px !important;font-weight:400 !important;color:#2b2521 !important;background:none !important;border-radius:0 !important;border-bottom:2px solid transparent}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav a:hover{color:#bd411b !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav a[aria-current="page"]{color:#bd411b !important;font-weight:600 !important;border-bottom-color:#bd411b}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav a[aria-current="page"]::after{display:none !important}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-actions{flex:none;display:flex;align-items:center;gap:0}
body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-my-btn{padding:8px 4px !important;font-size:14px !important;font-weight:400 !important;color:#2b2521 !important;min-height:0 !important;height:auto !important}
@media (max-width:760px){
  body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-hdr-inner{height:auto !important;min-height:56px;flex-wrap:wrap;gap:4px 12px;padding:10px 16px 0 !important}
  body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-brand{order:1;flex:1} body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-actions{order:2}
  body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav{order:3;flex:1 1 100%;justify-content:flex-start;gap:18px !important;overflow-x:auto;padding-bottom:2px}
  body:not(.is-admin-ui):not(:has(#screen-admin.active)) #screen-result .r3-hdr .d3-nav a{font-size:14px !important;padding:10px 0 !important;white-space:nowrap}
  #screen-result .rv-ec button, #screen-result .rs-next-ec button{display:inline-block;padding:10px 0;min-height:44px}   /* '경험 정리 도우미로 소재 찾기' 누르기 쉽게 */
}
/* 2026-11-13b 홈·나의 성장 위 메뉴 줄도 다른 화면과 같게 (시안: 작은 로고 · 가운데 메뉴 · 주황 밑줄 · 오른쪽 ▶ 내 메뉴). 알림 종은 내 메뉴 왼쪽에 그대로 */
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-hdr{background:#faf9f7 !important;border-bottom:1px solid #ded5ce !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-hdr-inner{display:flex !important;align-items:center;gap:20px;height:72px !important;max-width:1160px !important;margin:0 auto;padding:0 clamp(16px,4vw,32px) !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-brand{flex:none;display:flex;align-items:baseline;gap:8px;transform:none !important;color:#2b2521}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-dot{display:none !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn .rr-av-dot{left:auto !important;right:-5px !important;top:2px !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-brand, body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-brand *, body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav a, body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn, body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn::before{line-height:normal !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-logo{font-size:17px !important;font-weight:800;letter-spacing:normal;gap:0}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-org{display:inline-flex !important;align-items:baseline;gap:4px !important;font-size:13px !important;font-weight:400 !important;letter-spacing:normal !important;color:#6a5b51 !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-org .d3-x{color:#6a5b51 !important;font-weight:400}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav{flex:1;display:flex !important;justify-content:center;gap:24px !important;margin:0 !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav a{height:auto !important;padding:6px 0 !important;font-size:14.5px !important;font-weight:400 !important;color:#2b2521 !important;background:none !important;border-radius:0 !important;border-bottom:2px solid transparent}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav a:hover{color:#bd411b !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav a[aria-current="page"]{color:#bd411b !important;font-weight:600 !important;border-bottom-color:#bd411b}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav a[aria-current="page"]::after{display:none !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-user{flex:none;position:relative;gap:0 !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .nt-bell-wrap{position:absolute !important;right:100%;top:50%;margin-top:-22px;margin-right:6px}   /* 2026-11-13k: transform을 쓰면 휴대폰 알림 창(position:fixed)이 종 크기로 찌그러져서 margin으로 가운데 맞춤 */
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn{padding:8px 4px !important;font-size:14px !important;font-weight:400 !important;min-height:0 !important;height:auto !important}
body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-user-btn::before{font-size:14px !important;content:"▶ 내 메뉴" !important}
@media (max-width:760px){
  body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-hdr-inner{height:auto !important;min-height:56px;flex-wrap:wrap;gap:4px 12px;padding:10px 16px 0 !important}
  body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-brand{order:1;flex:1} body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-user{order:2}
  body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav{order:3;flex:1 1 100%;justify-content:flex-start;gap:18px !important;overflow-x:auto;padding-bottom:2px}
  body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-nav a{font-size:14px !important;padding:10px 0 !important;white-space:nowrap}
  body:not(.is-admin-ui):not(.hdr-min):not(:has(#screen-admin.active)) #screen-dashboard .d3-org{display:inline-flex !important}
}
`,
  init(){
    const st = document.createElement('style'); st.id = 'hz-css'; st.textContent = this.CSS; document.head.appendChild(st);
    const ban = document.querySelector('#d3-home .d3-banners'), slot = document.getElementById('hz-ban'); if(ban && slot) slot.appendChild(ban);   // 이용 기간·권한 안내는 첫 화면에 계속 보이게
    const user = document.querySelector('#screen-dashboard .d3-user');
    if(user && !user.querySelector('.hz-mn')) user.insertAdjacentHTML('afterbegin', '<button type="button" class="hz-mn" onclick="navGo(\'reports\')">연습 기록</button>');
    this.header(HOME_HEADER); this.more(HOME_MORE); this.toggle(false, true);
    document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && this.open) this.toggle(false); });
    const mo = document.getElementById('hz-more');   // 창 안에서 무언가를 시작하면(연습 도구·토론·오늘의 질문 등) 이 창은 닫고 그 창이 열리게
    if(mo) mo.addEventListener('click', e=>{ const b = e.target.closest('button, a'); if(b && this.open) setTimeout(()=>this.toggle(false, true), 0); });
    this.sync(); const g = document.getElementById('hero-greeting'); if(g && window.MutationObserver) new MutationObserver(()=>this.sync()).observe(g, { childList: true, characterData: true, subtree: true });
  },
  header(kind){ document.body.classList.toggle('hdr-min', kind === 'min'); },
  /* ── 2026-11-12 처음 방문 / 다시 방문 (시안 04·05): 면접 기록이 하나라도 있으면 다시 방문 홈 ── */
  STAGES: {
    before:    { big: '내 경험으로<br>한 번 더 연습해요.', acts: [['전공·경험 면접', "StartFlow.pickFromHome('major')", 1], ['지난 결과 보기', 'HomeSimple.lastResult()']] },
    decided:   { big: '지원 기관에 맞춰<br>연습해요.', acts: [['기관·직무 맞춤 면접', "StartFlow.pickFromHome('job')", 1], ['지난 결과 보기', 'HomeSimple.lastResult()']] },
    scheduled: { big: '면접 날까지<br>차근차근 준비해요.', acts: [['면접 D-day', "HomeTabs.open('dday')", 1], ['기관·직무 맞춤 면접', "StartFlow.pickFromHome('job')"]] },
  },
  stageKey(){ return 'zp_stage_' + ((typeof state !== 'undefined' && state.currentUser && state.currentUser.id) || 'anon'); },
  stage(){ let v = ''; try{ v = localStorage.getItem(this.stageKey()) || ''; }catch(_){} return this.STAGES[v] ? v : 'before'; },
  setStage(v){ try{ localStorage.setItem(this.stageKey(), v); }catch(_){} this.paintStage(); },
  paintStage(){
    const v = this.stage(), S = this.STAGES[v], sel = document.getElementById('hz-stage'); if(sel) sel.value = v;
    const big = document.getElementById('hz-ret-big'), acts = document.getElementById('hz-ret-acts'); if(!big || !acts) return;
    big.innerHTML = S.big;
    const hasLast = !!((state.historyRecords || [])[0]);
    acts.innerHTML = S.acts.filter(a=>hasLast || !/lastResult/.test(a[1])).map(a=>`<button type="button" class="${a[2] ? 'hz-go' : 'hz-sec'}" onclick="${a[1]}">${a[0]}</button>`).join('');
  },
  lastResult(){ const r = (state.historyRecords || [])[0]; if(!r){ showToast('아직 저장된 면접 결과가 없어요.'); return; } try{ state.recordBackFn = null; }catch(_){} openRecordDetail(r.id, false); },
  renderMode(){
    const isAdmin = !!(state.currentUser && state.currentUser.isAdmin);
    const ret = !isAdmin && (state.historyRecords || []).length > 0;
    const h1 = document.getElementById('hz-hero'), f1 = document.getElementById('hz-foot1'), r = document.getElementById('hz-ret'); if(!h1 || !r) return;
    h1.hidden = ret; if(f1) f1.hidden = ret; r.hidden = !ret;
    document.getElementById('d3-home').classList.toggle('hz-is-ret', ret);
    if(ret){ this.paintStage(); this.loadFix(); }
  },
  /** 가장 최근 면접에서 점수가 가장 낮은 답변 하나 + 저장된 피드백의 '고칠 점' 한 줄 (실제 저장 기록만 씀) */
  async loadFix(){
    const box = document.getElementById('hz-fix'), rec = (state.historyRecords || [])[0]; if(!box) return;
    if(!rec || !rec.id || typeof sb === 'undefined'){ box.hidden = true; return; }
    if(this._fixFor === rec.id && this._fix !== undefined){ this.paintFix(); return; }
    this._fixFor = rec.id; this._fix = undefined;
    try{
      const { data, error } = await sb.from('interview_answers').select('question_text, answer_text, score, feedback, kind, question_index').eq('record_id', rec.id).order('question_index');
      if(error) throw error;
      const rows = (data || []).filter(a=>a.score != null && a.question_text && String(a.answer_text || '').replace(/\s/g, '').length >= 5);
      rows.sort((a, b)=>a.score - b.score);
      const a = rows[0] || null; let fix = '';
      if(a && a.feedback){ String(a.feedback).split(/\n\n+/).map(x=>x.trim()).some(b=>{ if(b.startsWith('고칠 점')){ fix = b.slice(5).replace(/^(\([^)]*\))?\s*[:：]?\s*/, '').split('\n')[0].replace(/^\d+[.)]\s*/, '').trim(); return true; } return false; }); }
      this._fix = a ? { q: a.question_text, answer: a.answer_text || '', score: a.score, feedback: a.feedback || '', fix } : null;
    }catch(e){ console.warn('[지난 연습 고칠 한 가지]', e); this._fix = null; }
    if(this._fixFor === rec.id) this.paintFix();
  },
  paintFix(){
    const box = document.getElementById('hz-fix'), f = this._fix; if(!box) return;
    if(!f){ box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = `<h3>지난 연습에서 고칠 한 가지</h3>
      <p class="hz-fix-t">${f.fix ? escapeHtml(f.fix) : '이 질문이 지난 면접에서 점수가 가장 낮았어요.'}</p>
      <p class="hz-fix-q"><b>질문</b>${escapeHtml(f.q)} <span>${f.score}점</span></p>
      <button type="button" class="hz-sec" onclick="HomeSimple.retry()">같은 질문 다시 연습</button>`;
  },
  retry(){ const f = this._fix; if(!f) return; let ref = null; try{ ref = getBankLookup().get(String(f.q).trim()) || null; }catch(_){}
    PracticeKit.openRetry({ q: f.q, ref, answer: f.answer, score: f.score, feedback: f.feedback, prevLabel: '지난 답변 보기', title: '지난 연습 다시 답하기', src: 'home' }); },
  more(kind){ document.body.classList.toggle('hz-side', kind === 'side'); },
  sync(){ const e = document.getElementById('hz-eye'); if(!e) return; const n = (typeof state !== 'undefined' && state.currentUser && state.currentUser.name) || ''; e.textContent = n ? `${n}님, 반가워요` : ''; },
  fold(force){ const f = document.getElementById('hz-fold'), b = document.getElementById('hz-more-btn'); if(!f || !b) return;
    const on = typeof force === 'boolean' ? force : f.hidden; f.hidden = !on; b.setAttribute('aria-expanded', on ? 'true' : 'false');
    },
  toggle(force, quiet, title){
    this.open = typeof force === 'boolean' ? force : !this.open;
    if(this.open){ const h = document.getElementById('hz-pop-h'), pp = document.getElementById('hz-pop-p');
      if(h) h.textContent = title || '다른 방식으로 연습';
      if(pp) pp.textContent = title ? '면접 종류를 고르거나, 짧은 연습 · 토론·발표 면접 · 연습 도구를 골라요.' : '짧게 연습하거나 토론·발표 면접, 연습 도구를 골라요.'; }
    const m = document.getElementById('hz-pop'), b = document.getElementById('hz-more-btn'); if(!m || !b) return;
    m.hidden = !this.open;
    document.documentElement.classList.toggle('hz-open', this.open);
    if(this.open){ const x = m.querySelector('.hz-pop-x'); setTimeout(()=>{ try{ x && x.focus({ preventScroll: true }); }catch(_){} }, 30); }
    else if(!quiet){ try{ b.focus({ preventScroll: true }); }catch(_){} }
  },
};
try{ HomeSimple.init(); }catch(e){ console.warn('HomeSimple', e); }
