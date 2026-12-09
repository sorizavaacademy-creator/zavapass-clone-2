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
  // 2026-12-03 꾸밈(예전 CSS 글)은 css/09-home-imv.css ①로 옮김 — 규칙은 그대로
  live(){ const s = document.getElementById('screen-interview'); return !!(s && s.classList.contains('lv3')); },
  info(r){ return r.live && this.live() ? r.live : r; },
  init(){
    if(this.ok) return; this.ok = true;
    // 2026-12-03 꾸밈은 css/09-home-imv.css ① (예전엔 여기서 <style id="pg-css">로 넣었음)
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
  // 2026-12-03 꾸밈(예전 CSS 글)은 css/09-home-imv.css ②로 옮김 — 규칙은 그대로
  init(){
    // 2026-12-03 꾸밈은 css/09-home-imv.css ② (예전엔 여기서 <style id="hz-css">로 넣었음)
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
/* 2026-12-07 DEV-04 학생 홈 › 학교에서 낸 연습 과제 카드. 과제는 practice_tasks(supabase/clone/047, 내 학과·모든 학생 과제만 DB가 보여 줌),
   진행은 내 면접 기록으로 셈(계산은 js/04 TaskCalc). 과제가 없거나·표가 없거나·서버가 안 되면 카드 자리를 숨겨 홈은 예전 그대로. 면접 시작은 막지 않음 */
const HomeTasks = {
  list:[], recs:[], recErr:false, seq:0,
  E(s){ return escapeHtml(s == null ? '' : String(s)); },
  isStudent(){ const u = state.currentUser; return !!u && !u.isAdmin && (u.role || 'student') === 'student'; },
  slot(){ let el = document.getElementById('hz-tasks'); if(el) return el; const home = document.getElementById('d3-home'); if(!home) return null;
    const rc = document.getElementById('hz-rc'), at = rc && rc.parentNode === home ? rc : null;   // 2026-12-08 선생님 한마디 알림(js/05 RecordComments)이 먼저 있으면 그 아래로 — 늦게 그려진 과제 카드가 알림 위로 올라가던 것 (사용자 요청: 한마디 알림 맨 위)
    (at || home).insertAdjacentHTML(at ? 'afterend' : 'afterbegin', '<section class="hzt" id="hz-tasks" hidden aria-label="학교에서 낸 연습 과제"></section>'); return document.getElementById('hz-tasks'); },
  hide(){ const el = document.getElementById('hz-tasks'); if(el){ el.hidden = true; el.innerHTML = ''; } },
  async load(){
    const my = ++this.seq;
    if(!this.isStudent()){ this.list = []; this.hide(); return; }
    const u = state.currentUser, today = TaskCalc.ymd();
    let t; try{ t = await sb.from('practice_tasks').select('*').eq('active', true).lte('starts_on', today).gte('due_on', today).order('due_on').limit(20); }catch(e){ t = { error: e }; }   // 2026-12-08 '*': 점수 기준 칸(min_score, 049)이 있으면 같이 받고 없으면 예전 칸만 (칸 이름을 적으면 049 전에는 읽기가 막힘)
    if(my !== this.seq) return;   // 그사이 다시 불렀으면(다른 계정·홈 다시 그림) 늦은 결과는 버림
    if(!t || t.error){ this.list = []; this.hide(); return; }   // 표 없음(047 전)·서버 안 됨·로그인 끊김: 카드 없이 예전 홈
    const L = (t.data || []).filter(x=>TaskCalc.span(x) && TaskCalc.stateOf(x, today) === 'on' && TaskCalc.forMe(x, u.dept));   // DB가 거른 것을 기기에서도 한 번 더 (닫힘·기간 밖·다른 학과 과제는 카드로 안 보임)
    if(!L.length){ this.list = []; this.hide(); return; }
    const s = Math.min(...L.map(x=>TaskCalc.span(x).s));
    let r; try{ r = await sb.from('interview_records').select('id,user_id,created_at,score,purpose,company_id').eq('user_id', u.id).gte('created_at', new Date(s).toISOString()).order('created_at', { ascending:false }).limit(1000); }catch(e){ r = { error: e }; }
    if(my !== this.seq) return;
    this.list = L; this.recErr = !r || !!r.error; this.recs = ((!this.recErr && r.data) || []).filter(x=>x && x.user_id === u.id);   // 내 기록만 셈
    this.paint();
  },
  card(t, today){
    const E = s=>this.E(s), h = TaskCalc.hits(t, this.recs), n = Math.min(h.length, t.need), ok = n >= t.need, lf = TaskCalc.left(t, today), last = h[h.length - 1];
    return `<article class="hzt-card${ok ? ' done' : ''}"><div class="hzt-top"><span>학교에서 낸 연습 과제</span><span class="hzt-left">${ok ? `${E(TaskCalc.dateK(t.due_on))} 마감` : lf === 0 ? '오늘 마감' : `${lf}일 남음`}</span></div>`
      + `<h3>${E(t.title)}</h3><p>${E(TaskCalc.whatMs(t))} ${t.need}번 · ${E(TaskCalc.dateK(t.due_on))}까지</p>`
      + `<div class="hzt-dots" role="img" aria-label="${t.need}번 중 ${n}번 함">${Array.from({ length: t.need }, (_, i)=>`<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>`
      + (t.memo ? `<p class="hzt-memo">“${E(t.memo)}”</p>` : '')
      + `<div class="hzt-ft">${ok ? '<b class="hzt-ok">✓ 다 했어요</b><small>마감일이 지나면 카드가 사라져요</small>'
        : `<div><b>${n} / ${t.need}회</b>${last ? `<small>마지막 연습 ${E(formatDateShort(last.created_at))}${last.score != null ? ` · ${E(last.score)}점` : ''}</small>` : ''}</div><button type="button" class="hzt-go" data-hzt="${t.kind === 'job' ? 'job' : 'major'}"${t.kind === 'job' && t.company_id ? ` data-hztco="${E(t.company_id)}" data-hztcn="${E(t.company_name || '')}"` : ''}>${n ? '이어서 연습하기' : '연습 시작하기'}</button>`}</div>`
      + (!ok && t.kind === 'job' && t.company_name ? `<small class="hzt-hint">${t.company_id ? `‘${E(t.company_name)}’이(가) 골라진 채로 면접 준비가 열려요.` : `면접 준비에서 ‘${E(t.company_name)}’을(를) 골라 주세요.`}</small>` : '') + '</article>';
  },
  paint(){
    if(!this.list.length){ this.hide(); return; }
    const el = this.slot(); if(!el) return; const today = TaskCalc.ymd();
    el.innerHTML = `<div class="hzt-in">${this.list.map(t=>this.card(t, today)).join('')}</div>` + (this.recErr ? '<p class="hzt-warn">연습 횟수를 불러오지 못해 0회로 보일 수 있어요. 잠시 뒤 홈을 다시 열어 주세요.</p>' : '');
    el.hidden = false;
    el.querySelectorAll('[data-hzt]').forEach(b=>b.onclick = ()=>{ try{ StartFlow.pickFromHome(b.dataset.hzt, b.dataset.hztco ? { id: b.dataset.hztco, name: b.dataset.hztcn || '' } : null); }catch(e){ console.warn('[학교 과제]', e); } });   // 2026-12-08 기관을 정한 과제는 그 기관을 골라 둔 채로
  },
};
/* 2026-12-09 밤새 켜 둔 학생 홈에서 날짜가 바뀌어도 다시 그리지 않아 어제 마감된 과제가 '오늘 마감'으로, 오늘의 질문이 어제 것으로 남던 것:
   화면으로 돌아왔을 때(창 전환·탭 전환) 날짜가 바뀌었고 홈을 보고 있으면(열린 창·면접 없음) 홈을 다시 그림 */
const HomeDay = {
  last: '',
  mark(){ try{ this.last = PracticeKit.today(); }catch(_){} },
  check(){ try{
    if(!this.last || !state.currentUser || state.currentUser.isAdmin) return;
    const t = PracticeKit.today(); if(t === this.last) return;
    const scr = document.querySelector('.screen.active'), home = document.getElementById('d3-home');
    if(!scr || scr.id !== 'screen-dashboard' || !home || home.hidden || document.querySelector('.modal-overlay.active') || interviewInProgress()) return;
    this.last = t; renderDashboard();
  }catch(e){ console.warn('[날짜 바뀜 홈 다시 그리기]', e && e.message); } },
};
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible') HomeDay.check(); });
window.addEventListener('focus', ()=>HomeDay.check());
