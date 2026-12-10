// ZAVAPASS 앱 코드 12/17 — 새 버전 알림 · 권한 미리 확인 · 면접관 목소리(IvVoice)
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- 안정화: 네트워크 끊김·새로고침·탭 닫힘 처리 ---------------- */
/* ---------------- 새 버전 알림 (2026-10-12) ----------------
 * 사이트를 고쳐 올려도 이미 열어 둔 창·홈 화면 앱은 예전 화면 그대로라서,
 * 5분마다(+ 화면으로 돌아올 때) 서버 파일의 수정 시각(Last-Modified)만 가볍게 확인 → 바뀌면 위쪽에 알림.
 * 면접 중·결과 저장 전·자기소개 코치 중에는 띄우지 않고, 끝난 뒤 다음 화면에서 띄움. */
const AppUpdate = {
  base:null, latest:null, dismissed:null, timer:null, checking:false,
  /* 2026-11-10 클라우드플레어는 ETag·Last-Modified를 주지 않아 예전 방식(HEAD)으로는 새 버전을 알 수 없었음
     → 같은 곳에 둔 작은 version.json({ v, note })을 읽어 이 화면의 APP_VERSION보다 새로우면 '새 버전' 띠를 띄움 (배포할 때 version.json도 함께 올림) */
  async head(){
    try{
      const r = await fetch('version.json?t=' + Date.now(), { cache:'no-store' });
      if(!r.ok) return null;
      const j = await r.json(); if(!j || !j.v) return null;
      this.note = String(j.note || ''); return String(j.v);
    }catch(_){ return null; }
  },
  async init(){
    this.base = typeof APP_VERSION !== 'undefined' ? APP_VERSION : null; if(!this.base) return;
    setTimeout(()=>this.check(), 20000);   // 열고 20초 뒤 한 번, 그다음 3분마다·창으로 돌아올 때마다
    this.timer = setInterval(()=>this.check(), 3*60*1000);
    document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible') this.check(); });
  },
  async check(){
    if(!this.base || this.checking || document.visibilityState !== 'visible') return;
    this.checking = true; this.lastCheckAt = Date.now();
    try{ const v = await this.head(); if(v && v > this.base){ this.latest = v; this.paintBar(); this.maybeShow(); } }finally{ this.checking = false; }   // 날짜-글자 버전이라 글자 비교로 새것을 앎
  },
  paintBar(){
    const bar = document.getElementById('update-bar'); if(!bar) return; const t = bar.querySelector('.ub-txt'); if(!t) return;
    t.innerHTML = `<b>새 버전이 나왔어요</b><span>${this.note ? escapeHtml(this.note) + ' · ' : ''}새로고침하면 바로 적용돼요. 저장된 기록은 그대로예요.</span>`;
  },
  /* 2026-10-22v: 면접 준비 창을 열기 전에 새 버전이 있는지 한 번 더 확인 → 있으면 '새로고침하고 시작' 안내 (한 버전에 한 번만 물음)
     창을 오래 열어 둔 사람이 예전 화면으로 면접하다 이미 고친 문제를 다시 겪지 않게 */
  gateStart(cont){   // 기다리지 않음: 이미 알고 있는 새 버전만 물어보고, 확인은 뒤에서 한 번 더 해 둠
    try{
      if(this.base && Date.now() - (this.lastCheckAt || 0) > 60000) this.check();
      if(this.latest && this.latest !== this.base && this.askedFor !== this.latest){ this.askedFor = this.latest; this.askReload(cont); return; }
    }catch(_){}
    cont();
  },
  askReload(cont){
    let m = document.getElementById('modal-update-gate');
    if(!m){
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modal-update-gate'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true');
      m.innerHTML = '<div class="modal-box" style="max-width:420px;"><div class="modal-head"><h2>새 버전이 나왔어요</h2><p>면접을 시작하기 전에 새로고침하면 고친 내용이 바로 적용돼요. 저장된 기록은 그대로예요.</p></div>'
        + '<div class="modal-foot"><button type="button" class="btn btn-outline" id="ug-keep">그대로 시작</button><button type="button" class="btn btn-solid" id="ug-reload">새로고침</button></div></div>';
      document.body.appendChild(m);
    }
    m.querySelector('#ug-reload').onclick = ()=>{ m.classList.remove('active'); this.reload(); };
    m.querySelector('#ug-keep').onclick = ()=>{ m.classList.remove('active'); cont(); };
    m.classList.add('active');
  },
  busy(){
    const act = document.querySelector('.screen.active'); const id = act ? act.id : '';
    if(id === 'screen-interview') return true;
    try{ if(StenoLoop.running || StenoListener.active) return true; }catch(_){}
    if(id === 'screen-result' && (state.saveInFlight || (!state.saveDone && !state.demoResult && state.lastSaveArgs))) return true;
    const coach = document.getElementById('modal-coach'); if(coach && coach.classList.contains('active')) return true;
    const setup = document.getElementById('modal-setup'); if(setup && setup.classList.contains('active')) return true;
    return false;
  },
  maybeShow(){
    if(!this.latest || this.latest === this.dismissed) return;
    const bar = document.getElementById('update-bar'); if(!bar) return;
    if(this.busy()){ this.hide(); return; }
    if(!bar.hidden) return;
    bar.hidden = false; requestAnimationFrame(()=>bar.classList.add('on'));
  },
  hide(){ const bar = document.getElementById('update-bar'); if(!bar || bar.hidden) return; bar.classList.remove('on'); bar.hidden = true; },
  later(){ this.dismissed = this.latest; this.hide(); },
  async reload(){
    if(this.busy() && !(await zConfirm({ title:'지금 새로고침할까요?', desc:'진행 중인 화면이 처음으로 돌아가요.', ok:'새로고침', cancel:'나중에' }))) return;
    try{ const q = new URLSearchParams(location.search); q.set('v', String(Date.now())); location.replace(location.pathname + '?' + q.toString() + location.hash); }
    catch(_){ location.reload(); }
  }
};

/* ---------------- 첫 면접 전 마이크·카메라 미리 허용 (2026-10-22v) ----------------
 * 자동 오류 기록의 대부분이 면접 시작 순간의 권한 차단(특히 아이폰 사파리·묻는 창 닫음)
 * → 아직 면접 기록이 없는 사람에게 홈에서 '10초 확인'을 먼저 권함. 한 번 허용되면 다시 보이지 않음 */
const PermReady = {
  key(){ return 'stenotalk_perm_ok_' + ((state.currentUser && state.currentUser.id) || ''); },
  done(){ try{ return localStorage.getItem(this.key()) === '1'; }catch(_){ return false; } },
  mark(){ try{ localStorage.setItem(this.key(), '1'); }catch(_){} },
  async paint(skip, recCount){
    const el = document.getElementById('perm-ready-chip'); if(!el) return;
    if(skip || recCount > 0 || this.done() || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)){ el.style.display = 'none'; return; }
    const [mic, cam] = await Promise.all([MicGuard.permOf('microphone'), MicGuard.permOf('camera')]);
    if(mic === 'granted' && (cam === 'granted' || cam === 'unknown')){ this.mark(); el.style.display = 'none'; return; }
    el.className = 'access-banner perm-ready' + (mic === 'denied' || cam === 'denied' ? ' warn' : '');
    el.innerHTML = (mic === 'denied' || cam === 'denied' ? '<b>마이크·카메라가 막혀 있어요</b> · 면접 전에 풀어 두세요 ' : '<b>첫 면접 전에</b> 마이크·카메라를 미리 허용해 두세요 ')
      + '<button type="button" class="pr-btn" onclick="PermReady.run()">10초 확인</button>';
    el.style.display = '';
  },
  async run(){
    const el = document.getElementById('perm-ready-chip');
    const say = t=>{ if(el){ el.className = 'access-banner perm-ready'; el.innerHTML = t; } };
    say('권한을 물어보면 <b>허용</b>을 눌러 주세요…');
    const stop = st=>{ try{ st.getTracks().forEach(t=>t.stop()); }catch(_){} };
    try{
      const st = await navigator.mediaDevices.getUserMedia({ audio:true, video:true }); stop(st);
      this.mark(); say('✓ 마이크·카메라 준비됐어요'); setTimeout(()=>{ if(el) el.style.display = 'none'; }, 2500);
    }catch(err){
      const name = err && err.name;
      if(name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError'){
        // 카메라가 없거나 다른 앱이 쓰는 중 → 마이크만 확인 (면접은 카메라 없이도 됨)
        try{ const st2 = await navigator.mediaDevices.getUserMedia({ audio:true }); stop(st2); this.mark(); say('✓ 마이크 준비됐어요 · 카메라는 없어도 면접할 수 있어요'); setTimeout(()=>{ if(el) el.style.display = 'none'; }, 3500); return; }
        catch(e2){ err = e2; }
      }
      say('<b>마이크·카메라가 막혀 있어요</b> · <button type="button" class="pr-btn" onclick="PermReady.run()">다시 확인</button>');
      try{
        const [mic, cam] = await Promise.all([MicGuard.permOf('microphone'), MicGuard.permOf('camera')]);
        let kind;
        if(cam === 'denied' && mic !== 'denied') kind = 'cam';
        else if(mic === 'denied' && cam !== 'denied') kind = 'mic';
        else { MicGuard.micFailed = true; kind = 'cam'; }   // 둘 다 막혔거나 알 수 없음 → 카메라·마이크 함께 안내
        MicGuard.open('dash', kind, err);
      }catch(_){}
    }
  },
};

/* ---------------- 마이크 권한 미리 확인 (2026-10-12) ----------------
 * 자동 오류 기록의 대부분이 "마이크 권한 차단" → 면접·코치를 시작할 때 미리 확인하고,
 * 막혀 있으면 지금 쓰는 기기·브라우저에 맞춰 그림과 함께 푸는 방법을 보여 줌. */
const MicGuard = {
  st:null, watching:false, shownAt:0,
  async state(){
    try{
      if(!navigator.permissions || !navigator.permissions.query) return 'unknown';
      const st = await navigator.permissions.query({ name:'microphone' });
      if(!this.watching){ this.watching = true; this.st = st; this._last = st.state; try{ st.onchange = ()=>this.onChange(st.state); }catch(_){} }
      return st.state;
    }catch(_){ return 'unknown'; }
  },
  onChange(v){
    const m = document.getElementById('modal-micblock');
    if(this.kind !== 'mic') return;
    if(v === 'granted' && m && m.classList.contains('active')){ this.setState('ok', '✓ 마이크가 허용됐어요. 이제 시작할 수 있어요.'); setTimeout(()=>this.close(), 1200); }
    // 면접 도중 권한이 '허용'에서 빠지면(이번만 허용 만료 등) 바로 알려 줌
    if(v !== 'granted' && this._last === 'granted'){ try{ if(interviewInProgress()) showToast('마이크 권한이 풀렸어요. 다시 물어보면 "사이트 방문 시 허용"을 눌러 주세요. ("이번만 허용"은 화면이 바뀌면 풀릴 수 있어요)', 'warn'); Feedback.auto('마이크', '면접 중 권한 상태 변경: granted → ' + v); }catch(_){} }
    this._last = v;
  },
  /** 면접·코치 시작 전에 호출. 막혀 있으면 안내창을 띄우고 true */
  async precheck(where){
    const v = await this.state();
    if(v === 'denied'){ this.open(where); return true; }
    return false;
  },
  platform(){
    const ua = navigator.userAgent || '';
    let inApp = ''; try{ inApp = browserInfo().inApp; }catch(_){}
    if(inApp) return 'inapp';
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if(ios) return /CriOS|EdgiOS|FxiOS|Whale/.test(ua) ? 'ios-other' : 'ios-safari';
    if(/Android/.test(ua)) return /SamsungBrowser/.test(ua) ? 'samsung' : 'android';
    if(/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome\/|Edg\/|Whale\//.test(ua)) return 'mac-safari';
    return 'pc';
  },
  /* (2026-10-20e) 왜 막혔는지 구분: site = 브라우저에서 이 사이트를 차단 / system = 윈도우·맥 설정에서 꺼짐 / dismissed = 묻는 창을 그냥 닫음 */
  isEdge(){ return /Edg\//.test(navigator.userAgent || ''); },
  isMac(){ return /Macintosh/.test(navigator.userAgent || '') && !(navigator.maxTouchPoints > 1); },
  /** 기기 설정 이름: 윈도우 / 맥 / 휴대폰 */
  osWord(){ const pf = this.platform(); return pf === 'pc' ? (this.isMac() ? '맥' : '윈도우') : pf === 'mac-safari' ? '맥' : '휴대폰'; },
  /** 안드로이드에서 쓰는 브라우저 이름 (휴대폰 설정 → 애플리케이션 목록에 보이는 이름) */
  appName(){ const ua = navigator.userAgent || ''; const pf = this.platform();
    if(pf === 'samsung') return '삼성 인터넷'; if(pf === 'ios-safari') return 'Safari';
    if(/Whale\//.test(ua)) return '웨일'; if(/EdgA\/|EdgiOS\//.test(ua)) return 'Edge'; if(/Firefox\/|FxiOS\//.test(ua)) return 'Firefox';
    return 'Chrome'; },
  async permOf(name){ try{ if(!navigator.permissions || !navigator.permissions.query) return 'unknown'; return (await navigator.permissions.query({ name })).state; }catch(_){ return 'unknown'; } },
  causeOf(err, perm){
    const msg = String((err && err.message) || '').toLowerCase();
    if(/system/.test(msg)) return 'system';
    if(/dismiss/.test(msg)) return 'dismissed';
    if(perm === 'denied') return 'site';
    if(err && err.name === 'NotAllowedError' && perm === 'granted') return 'system';
    return 'site';
  },
  devName(k){ return k === 'both' ? '카메라와 마이크' : k === 'cam' ? '카메라' : '마이크'; },
  causeName(c){ return c === 'system' ? (this.osWord() === '휴대폰' ? '휴대폰 설정에서 브라우저 권한이 꺼져 있음' : this.osWord() === '맥' ? '맥 설정에서 꺼져 있음' : '윈도우(기기) 설정에서 꺼져 있음') : c === 'dismissed' ? '권한을 묻는 창을 그냥 닫음' : c === 'inapp' ? '카카오톡 등 앱 안의 창이라 막힘' : '브라우저에서 이 사이트를 차단함'; },
  guideHtml(pf, k, cause){
    k = k || 'mic'; cause = cause || 'site';
    const host = location.host || 'dev.sorizavaacademy.com';
    const D = this.devName(k);
    const I = {
      tune:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',
      lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
      reload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>',
      menu:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
      dots:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>'
    };
    const MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
    const CAM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10l5-3v10l-5-3"/></svg>';
    const devs = k === 'both' ? [['카메라', CAM_SVG], ['마이크', MIC_SVG]] : k === 'cam' ? [['카메라', CAM_SVG]] : [['마이크', MIC_SVG]];
    const bar = (hit, right, arrow)=>`<div class="mb-bar"><span class="mb-hit">${hit}</span><span class="mb-url">${escapeHtml(host)}/zavapass</span><span class="mb-dim">${right||I.reload}</span></div><div class="mb-arrow">↑ ${arrow}</div>`;
    const pop1 = (label, ctl, svg)=>`<div class="mb-pop"><span>${svg ? `<i class="mb-ic">${svg}</i>` : ''}${label}</span>${ctl==='sel' ? '<span class="mb-sel">허용</span>' : '<span class="mb-tg" aria-hidden="true"></span>'}</div>`;
    const pop = (pre, ctl)=>devs.map(([n, svg])=>pop1(pre + n, ctl, svg)).join('');
    const steps = arr => '<ol class="mb-steps">' + arr.map((t,i)=>`<li><i>${i+1}</i><span>${t}</span></li>`).join('') + '</ol>';
    const out = (pic, st, alt)=>`<div class="mb-pic">${pic}</div>${steps(st)}${alt ? `<p class="mb-alt">${alt}</p>` : ''}`;
    const camNote = k === 'cam' ? ' 카메라 없이도 면접은 할 수 있어요.' : '';

    // 1) 묻는 창을 그냥 닫은 경우: 다시 물어보게 하면 끝
    if(cause === 'dismissed' && pf !== 'inapp'){
      return out(`<div class="mb-ask"><b>${escapeHtml(host)}</b>에서 다음 권한을 요청합니다</div>` + pop('', 'sel'),
        ['아래 <b>다시 물어보기</b>를 눌러요.', '주소창 아래에 뜨는 창에서 <b>허용</b>을 눌러요.', '"이번만 허용"보다 <b>사이트 방문 시 허용</b>(항상 허용)이 좋아요. 다음에 다시 묻지 않아요.'],
        '창이 뜨지 않으면 주소창 맨 왼쪽 아이콘을 눌러 ' + D + '를 <b>허용</b>으로 바꾼 뒤 새로고침(<span class="kbd">F5</span>)해 주세요.');
    }
    // 2) 브라우저는 허용인데 컴퓨터 설정에서 꺼진 경우
    if(cause === 'system' && pf === 'pc'){
      if(this.isMac()){
        return out('<div class="mb-win"><div class="mb-win-h">시스템 설정 › 개인정보 보호 및 보안 › ' + devs[0][0] + '</div>' + pop1('Google Chrome / Microsoft Edge', 'tg') + '</div>',
          ['화면 왼쪽 위 <b>애플 메뉴 → 시스템 설정</b>을 열어요.', '<b>개인정보 보호 및 보안</b> → <b>' + devs.map(d=>d[0]).join('</b>, <b>') + '</b>를 눌러요.', '지금 쓰는 브라우저(<b>Chrome</b>·<b>Edge</b> 등)를 <b>켜요</b>.', '브라우저를 <b>완전히 종료</b>(<span class="kbd">⌘</span>+<span class="kbd">Q</span>)했다가 다시 열어요.'],
          '회사 컴퓨터는 관리자가 막아 두었을 수 있어요. 그럴 땐 휴대폰이나 다른 컴퓨터로 열어 주세요.' + camNote);
      }
      const d0 = devs[0][0];
      return out('<div class="mb-win"><div class="mb-win-h">설정 › 개인 정보 및 보안 › ' + d0 + '</div>' + pop1(d0 + ' 액세스', 'tg') + pop1('데스크톱 앱이 ' + d0 + '에 액세스하도록 허용', 'tg') + '</div>',
        ['키보드에서 <span class="kbd">윈도우 키</span> + <span class="kbd">I</span>를 눌러 <b>설정</b>을 열어요.',
         '<b>개인 정보 및 보안</b> → <b>' + devs.map(d=>d[0]).join('</b>, <b>') + '</b>' + (k === 'both' ? '를 차례로 눌러요.' : '를 눌러요.'),
         '<b>' + d0 + ' 액세스</b>와 <b>데스크톱 앱이 ' + d0 + '에 액세스하도록 허용</b>을 모두 <b>켬</b>으로 바꿔요.' + (k === 'both' ? ' 마이크도 똑같이 켜요.' : ''),
         '브라우저 창을 <b>모두 닫았다가</b> 다시 열어요.'],
        '회사·학교 컴퓨터는 관리자가 막아 두었을 수 있어요. 그럴 땐 휴대폰이나 다른 컴퓨터로 열어 주세요.' + camNote);
    }
    // 2-1) 휴대폰: 브라우저 앱 자체의 카메라·마이크 권한이 꺼진 경우
    // 아이폰 크롬·웨일 등은 사이트별 설정이 없어서 늘 아이폰 설정에서 켜야 함
    if((cause === 'system' && /^(android|samsung|ios-safari|ios-other)$/.test(pf)) || (pf === 'ios-other' && cause !== 'dismissed')){
      const app = this.appName(); const ios = /^ios/.test(pf);
      return out('<div class="mb-win"><div class="mb-win-h">설정 › ' + (ios ? '앱' : '애플리케이션') + ' › ' + app + (ios ? '' : ' › 권한') + '</div>' + pop('', ios ? 'tg' : 'sel') + '</div>',
        ios
          ? ['아이폰 <b>설정</b> 앱을 열어요.', '<b>앱</b> → <b>' + app + '</b> 항목을 눌러요. (예전 iOS는 설정 첫 화면 아래쪽에 바로 있어요)', '<b>' + D + '</b>를 <b>켜요</b>(허용).', '이 화면으로 돌아와 <b>새로고침</b>해요.']
          : ['휴대폰 <b>설정</b> 앱을 열어요.', '<b>애플리케이션</b> → <b>' + app + '</b> → <b>권한</b>을 눌러요.', '<b>' + D + '</b>를 <b>앱 사용 중에만 허용</b>으로 바꿔요.', '이 화면으로 돌아와 <b>새로고침</b>해요.'],
        (ios ? '아이폰은 <b>Safari</b>로 여는 게 가장 안정적이에요.' : '그래도 안 되면 <b>크롬</b>으로 열어 보세요.') + camNote);
    }
    // 3) 브라우저에서 이 사이트를 차단한 경우 (기본)
    const edge = this.isEdge();
    const G = {
      pc: { pic: bar(edge ? I.lock : I.tune, I.reload, '주소창 맨 왼쪽 아이콘을 눌러요') + pop('', 'tg'),
        steps: edge
          ? ['주소창 맨 왼쪽의 <b>자물쇠</b>(또는 조절 아이콘)를 눌러요.', '<b>이 사이트에 대한 사용 권한</b>에서 <b>' + D + '</b>를 <b>허용</b>으로 바꿔요.', '<b>새로고침</b>(<span class="kbd">F5</span>)을 누르면 끝이에요.']
          : ['주소창 맨 왼쪽의 <b>조절 아이콘</b>(또는 <b>자물쇠</b>)을 눌러요.', '<b>' + D + '</b>를 <b>켜기(허용)</b>로 바꿔요.', '<b>새로고침</b>(<span class="kbd">F5</span>)을 누르면 끝이에요.'],
        alt: (edge
          ? '목록에 안 보이면 엣지 오른쪽 위 <b>⋯ → 설정 → 쿠키 및 사이트 권한 → ' + devs.map(d=>d[0]).join(' / ') + '</b>에서 <b>차단</b> 목록에 있는 <b>' + escapeHtml(location.hostname || host) + '</b>를 지우고 새로고침해 주세요.'
          : '목록에 안 보이면 크롬 오른쪽 위 <b>⋮ → 설정 → 개인 정보 보호 및 보안 → 사이트 설정 → ' + devs.map(d=>d[0]).join(' / ') + '</b>에서 <b>차단</b> 목록에 있는 이 사이트를 지우고 새로고침해 주세요.')
          + ' 그래도 안 되면 윈도우 <b>설정 → 개인 정보 및 보안 → ' + devs.map(d=>d[0]).join(' / ') + '</b>가 켜져 있는지 확인해 주세요.' },
      'mac-safari': { pic: pop('', 'sel'),
        steps: ['화면 맨 위 메뉴에서 <b>Safari → 설정</b>을 열어요.', '<b>웹 사이트</b> 탭 → 왼쪽 <b>' + devs.map(d=>d[0]).join('</b>, <b>') + '</b>를 눌러요.', `<b>${escapeHtml(host)}</b>를 <b>허용</b>으로 바꾸고 새로고침해요.`],
        alt: '크롬으로 여는 걸 더 추천해요. 음성 인식이 더 안정적이에요.' },
      android: { pic: bar(I.tune, I.dots, '주소창 왼쪽 아이콘을 눌러요') + pop('권한 → ', 'tg'),
        steps: ['주소창 왼쪽의 <b>조절 아이콘</b>(또는 자물쇠)을 눌러요.', '<b>권한</b> → <b>' + D + '</b>를 <b>허용</b>으로 바꿔요.', '화면을 아래로 당기거나 <b>새로고침</b>해요.'],
        alt: '목록에 없으면 휴대폰 <b>설정 → 애플리케이션 → Chrome → 권한 → ' + D + '</b>를 "앱 사용 중에만 허용"으로 바꿔 주세요.' },
      samsung: { pic: bar(I.lock, I.menu, '주소창 왼쪽 자물쇠를 눌러요') + pop('', 'sel'),
        steps: ['주소창 왼쪽의 <b>자물쇠</b>를 눌러요.', '<b>권한</b>(또는 사이트 권한) → <b>' + D + '</b>를 <b>허용</b>으로 바꿔요.', '<b>새로고침</b>해요.'],
        alt: '자물쇠가 없으면 아래쪽 <b>≡ 메뉴 → 설정 → 사이트 및 다운로드 → 사이트 권한 → ' + D + '</b>에서 바꿔요. 휴대폰 <b>설정 → 애플리케이션 → 삼성 인터넷 → 권한 → ' + D + '</b>도 확인해 주세요.' },
      'ios-safari': { pic: bar('가가', I.reload, '주소창의 "가가"(aA) 버튼을 눌러요') + pop('웹 사이트 설정 → ', 'sel'),
        steps: ['주소창의 <b>"가가"</b>(aA) 버튼을 눌러요. (안 보이면 주소창을 한 번 눌러요)', '<b>웹 사이트 설정</b> → <b>' + D + '</b>를 <b>허용</b>으로 바꿔요.', '<b>새로고침</b>해요.'],
        alt: '그래도 안 되면 아이폰 <b>설정 → 앱 → Safari → ' + D + '</b>를 "허용"으로 바꿔 주세요. 홈 화면 아이콘으로 열었다면 Safari에서 직접 열어 보세요.' },
      'ios-other': { pic: pop('설정 → 앱 → 이 브라우저 → ', 'tg'),
        steps: ['아이폰 <b>설정</b> 앱을 열어요.', '<b>앱</b> → 지금 쓰는 브라우저(예: <b>Chrome</b>)를 찾아요.', '<b>' + D + '</b>를 켜고, 이 화면으로 돌아와 새로고침해요.'],
        alt: '아이폰은 <b>Safari</b>로 여는 게 가장 안정적이에요.' },
      inapp: { pic: bar(I.dots, I.dots, '오른쪽 위 ⋮ 또는 공유 버튼') ,
        steps: ['카카오톡·네이버 같은 앱 안의 창에서는 ' + D + '가 막혀 있어요.', '오른쪽 위 <b>⋮</b>(또는 공유 버튼) → <b>"다른 브라우저로 열기"</b>를 눌러요.', '<b>크롬</b>(아이폰은 <b>Safari</b>)에서 다시 로그인해요.'],
        alt: '' }
    };
    const g = G[pf] || G.pc;
    return out(g.pic, g.steps, (g.alt || '') + (g.alt && camNote ? camNote : ''));
  },
  /** 안내창 열기. kind: 'mic' | 'cam' (이미 다른 쪽 안내가 떠 있거나 둘 다 막혀 있으면 한 번에 안내) · err: getUserMedia 오류(원인 구분용) */
  async open(where, kind, err){
    const m = document.getElementById('modal-micblock'); if(!m) return;
    kind = kind === 'cam' ? 'cam' : 'mic';
    if(!err) err = kind === 'cam' ? this.lastCamErr : this.lastMicErr;
    if(kind === 'cam') this.camFailed = true; else this.micFailed = true;
    const active = m.classList.contains('active');
    const [camSt, micSt] = await Promise.all([this.permOf('camera'), this.permOf('microphone')]);
    const camWanted = (()=>{ const c = document.getElementById('switch-cam'); return !c || c.checked; })();
    let k = kind;
    if(active && this.kind && this.kind !== kind) k = 'both';
    else if(kind === 'cam' && (micSt === 'denied' || this.micFailed)) k = 'both';
    else if(kind === 'mic' && where === 'setup' && camWanted && (camSt === 'denied' || this.camFailed)) k = 'both';
    let cause = this.causeOf(err, kind === 'cam' ? camSt : micSt);
    if(active && k === 'both' && this.cause && this.cause !== cause && this.cause !== 'site') cause = this.cause;
    if(this.platform() === 'inapp') cause = 'inapp';
    else if(this.platform() === 'ios-other' && cause !== 'dismissed') cause = 'system';
    this.kind = k; this.cause = cause; this.where = where; this.perm = { cam: camSt, mic: micSt };
    this.render();
    this.setState('', '');
    m.classList.add('active'); this.shownAt = Date.now();
    // 자동 기록은 1.5초 뒤 한 번만 (카메라·마이크가 잇달아 막히면 하나로 묶어서)
    clearTimeout(this._repT);
    const errInfo = err ? { errName: err.name || '', errMsg: String(err.message || '').slice(0,120) } : {};
    this._repT = setTimeout(()=>{
      try{ const pf = this.platform(); Feedback.auto('권한 차단', this.devName(this.kind) + ' 막힘 · ' + this.causeName(this.cause) + ' (' + (this.isEdge() ? 'Edge·' : '') + pf + ')',
        Object.assign({ where: this.where || '', block: this.kind, cause: this.cause, camPerm: this.perm.cam, micPerm: this.perm.mic }, errInfo)); }catch(_){}
    }, 1500);
  },
  render(){
    const m = document.getElementById('modal-micblock'); if(!m) return;
    const k = this.kind || 'mic', cause = this.cause || 'site', where = this.where || '';
    const pf = this.platform(); const D = this.devName(k);
    document.getElementById('mb-guide').innerHTML = this.guideHtml(pf, k, cause);
    const ICON = k === 'mic'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10l5-3v10l-5-3zM4 4l16 16"/></svg>';
    { const h = m.querySelector('.modal-head h2'); if(h) h.innerHTML = `<span class="mb-ic" aria-hidden="true">${ICON}</span>${D}가 막혀 있어요`; }
    const sub = document.getElementById('mb-sub');
    const need = k === 'cam' ? '' : (where === 'coach' ? '자기소개 연습을 하려면 마이크가 꼭 필요해요. ' : '면접 답변을 들으려면 마이크가 꼭 필요해요. ');
    if(sub) sub.textContent = pf === 'inapp' ? `지금 열린 창에서는 ${D}를 쓸 수 없어요. 아래처럼 다른 브라우저로 열어 주세요.`
      : cause === 'dismissed' ? `${need}${D} 사용을 묻는 창이 그냥 닫혔어요. 아래 "다시 물어보기"를 누르고 "허용"을 눌러 주세요.`
      : cause === 'system' && pf === 'pc' ? `${need}브라우저는 괜찮은데 ${this.osWord()} 설정에서 ${D}가 꺼져 있어요. 아래 순서대로 켜 주세요.`
      : (cause === 'system' && /^(android|samsung|ios-safari|ios-other)$/.test(pf)) || pf === 'ios-other' ? `${need}휴대폰 설정에서 ${this.appName()}의 ${D} 권한이 꺼져 있어요. 아래 순서대로 켜 주세요.`
      : k === 'cam' ? "지금 이 사이트의 카메라가 '차단'으로 되어 있어요. 카메라 없이도 면접은 되지만, 표정·시선 분석과 내 모습 다시 보기를 쓰려면 아래 순서대로 한 번만 바꿔 주세요."
      : `${need}지금 이 사이트의 ${D}가 '차단'으로 되어 있어요. 아래 순서대로 ${k === 'both' ? '한 번에' : '한 번만'} 바꿔 주세요.`;
    const rb = document.getElementById('mb-recheck'); if(rb){ rb.style.display = pf === 'inapp' ? 'none' : ''; rb.textContent = this.recheckLabel(); }
    const cb = document.getElementById('mb-close'); if(cb) cb.textContent = k === 'cam' && document.getElementById('switch-cam') && document.getElementById('modal-setup') && document.getElementById('modal-setup').classList.contains('active') ? '카메라 없이 진행' : '닫기';
    { const more = document.getElementById('mb-more'); if(more) more.style.display = k === 'cam' ? 'none' : ''; }
  },
  recheckLabel(){ return this.cause === 'dismissed' ? '다시 물어보기' : '바꿨어요 · 다시 확인'; },
  /** 닫기: 카메라만 막힌 상태에서 면접 준비 창이면 카메라를 끄고 계속 진행 */
  dismiss(){
    const cb = document.getElementById('mb-close');
    if(cb && cb.textContent === '카메라 없이 진행'){
      try{ const chk = document.getElementById('switch-cam'); if(chk){ chk.checked = false; onSetupCamToggle(false); } }catch(_){}
      try{ showToast('카메라를 끄고 진행해요. 면접 준비 창에서 언제든 다시 켤 수 있어요.', 'ok'); }catch(_){}
    }
    this.close();
  },
  close(){ const m = document.getElementById('modal-micblock'); if(m) m.classList.remove('active'); },
  setState(cls, t){ const el = document.getElementById('mb-state'); if(!el) return; el.className = 'mb-state' + (cls ? ' ' + cls : ''); el.textContent = t; },
  /** 한 장치씩 실제로 열어 보고 결과를 알려 줌. 원인이 바뀌면(예: 사이트는 풀렸는데 윈도우에서 막힘) 안내를 그에 맞게 바꿈 */
  async tryDev(dev){
    try{ const st = await navigator.mediaDevices.getUserMedia(dev === 'cam' ? { video:true } : { audio:true }); st.getTracks().forEach(t=>t.stop()); return { ok:true }; }
    catch(e){ return { ok:false, err:e, perm: await this.permOf(dev === 'cam' ? 'camera' : 'microphone') }; }
  },
  async recheck(){
    const btn = document.getElementById('mb-recheck'); if(btn){ btn.disabled = true; btn.textContent = '확인 중…'; }
    try{
      const k = this.kind || 'mic';
      const want = k === 'both' ? ['mic', 'cam'] : [k];
      const res = {};
      for(const d of want) res[d] = await this.tryDev(d);
      const failed = want.filter(d=>!res[d].ok);
      const afterOk = ()=>{
        try{ const setupOn = document.getElementById('modal-setup') && document.getElementById('modal-setup').classList.contains('active');
          if(setupOn && want.includes('cam')){ const chk = document.getElementById('switch-cam'); if(chk && chk.checked) startCamPreview(); }
          if(setupOn && want.includes('mic') && typeof startMicLevelAnim === 'function') startMicLevelAnim();
        }catch(_){}
      };
      if(!failed.length){
        this.camFailed = this.camFailed && !want.includes('cam'); this.micFailed = this.micFailed && !want.includes('mic');
        this.setState('ok', `✓ ${this.devName(k)}가 허용됐어요. ${k === 'cam' ? '미리보기를 다시 열게요.' : '이제 시작할 수 있어요.'}`);
        setTimeout(()=>{ this.close(); afterOk(); }, 1200);
        return;
      }
      // 일부만 풀렸으면 남은 쪽만 안내
      const nk = failed.length === 2 ? 'both' : failed[0];
      const f0 = res[failed[0]];
      const nc = this.causeOf(f0.err, f0.perm);
      if(failed.length < want.length){ if(want.includes('mic') && res.mic.ok){ this.micFailed = false; afterOk(); } }
      const changed = nk !== this.kind || nc !== this.cause;
      this.kind = nk; this.cause = nc;
      if(changed) this.render();
      const partial = failed.length < want.length ? (res.mic && res.mic.ok ? '마이크는 됐어요. ' : '카메라는 됐어요. ') : '';
      this.setState('bad', partial + (nc === 'system' ? `이번엔 ${this.osWord()} 설정에서 ${this.devName(nk)}가 막혀 있어요. 위 순서대로 켜 주세요.`
        : nc === 'dismissed' ? '묻는 창이 다시 닫혔어요. "다시 물어보기"를 누르고 "허용"을 눌러 주세요.'
        : '아직 막혀 있어요. 위 순서대로 바꾼 뒤 새로고침(F5)하고 다시 눌러 주세요.') + (nk === 'cam' ? ' 카메라 없이 진행해도 돼요.' : ''));
    }finally{ if(btn){ btn.disabled = false; btn.textContent = this.recheckLabel(); } }
  }
};
function interviewInProgress(){
  const scr = document.querySelector('.screen.active');
  return !!(scr && scr.id === 'screen-interview' && (StenoLoop.running || state.interviewMode === 'live' || state.interviewMode === 'rehearsal'));
}
/* 2026-11-12t 면접 중 연결 끊김: 화면 위 안내 띠 (연습형은 자동으로 잠시 멈춤, 실전형은 시간이 그대로 흐름) */
const NetBanner = {
  paused:false,
  el(){ let b = document.getElementById('net-banner'); if(b) return b;
    b = document.createElement('div'); b.id = 'net-banner'; b.className = 'net-banner'; b.setAttribute('role', 'alert'); b.hidden = true;
    b.innerHTML = '<div class="nb-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16.1a5 5 0 0 1 7 0M12 19.5h.01"/><path d="M3 3l18 18"/></svg></div><div class="nb-tx"><b id="nb-t">연결이 잠시 끊겼어요</b><p id="nb-d"></p></div><button type="button" class="btn btn-solid btn-sm" id="nb-go">연결 확인 후 이어가기</button>';
    document.body.appendChild(b); b.querySelector('#nb-go').onclick = ()=>this.check(); return b; },
  real(){ return state.timedMode === 'real'; },
  show(){ const b = this.el(), real = this.real();
    if(!real && state.interviewMode === 'dialog' && StenoLoop.running && !state.dialogPaused){
      try{ dialogPause(); document.getElementById('modal-pause').classList.remove('active'); this.paused = true; }catch(_){}
    }
    document.getElementById('nb-t').textContent = '연결이 잠시 끊겼어요';
    document.getElementById('nb-d').textContent = real
      ? '지금까지 한 답변은 그대로 있어요. 실전형이라 시간은 계속 흘러요. 와이파이·데이터를 확인해 주세요.'
      : (this.paused ? '지금까지 한 답변은 그대로 있어요. 연습을 잠시 멈춰 두었어요. 와이파이·데이터를 확인한 뒤 이어가세요.' : '지금까지 한 답변은 그대로 있어요. 와이파이·데이터를 확인해 주세요.');
    b.classList.remove('back'); b.hidden = false; },
  back(){ const b = document.getElementById('net-banner'); if(!b || b.hidden) return;
    document.getElementById('nb-t').textContent = '연결이 다시 잡혔어요';
    document.getElementById('nb-d').textContent = this.paused ? '준비되면 아래 버튼을 눌러 이어가세요.' : '면접을 그대로 이어가세요.';
    b.classList.add('back'); if(!this.paused) setTimeout(()=>{ if(navigator.onLine) this.hide(); }, 2500); },
  check(){ if(!navigator.onLine){ document.getElementById('nb-d').textContent = '아직 연결되지 않았어요. 와이파이·데이터를 켠 뒤 다시 눌러 주세요.'; return; }
    const was = this.paused; this.hide(); if(was){ try{ dialogResume(); }catch(_){} } },
  hide(){ this.paused = false; const b = document.getElementById('net-banner'); if(b){ b.hidden = true; b.classList.remove('back'); } }
};
window.addEventListener('offline', ()=>{
  if(interviewInProgress()){ NetBanner.show(); return; }
  showToast('인터넷 연결이 끊겼어요. 음성 인식과 기록 저장이 멈출 수 있어요. 연결이 돌아오면 자동으로 이어집니다.');
});
window.addEventListener('online', ()=>{ const b = document.getElementById('net-banner'); if(b && !b.hidden) NetBanner.back(); else showToast('인터넷 연결이 다시 잡혔어요.'); setTimeout(()=>{ try{ PendingSave.flush(); }catch(_){} }, 1500); });
// 면접 도중 새로고침·탭 닫기 → 브라우저 기본 확인창 ("변경사항이 저장되지 않을 수 있습니다")
window.addEventListener('beforeunload', (e)=>{
  if(!interviewInProgress()) return;
  e.preventDefault(); e.returnValue = '';
});
try{ if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ()=>ScrollLock.init()); else ScrollLock.init(); }catch(_){}
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible'){ const iv = document.getElementById('screen-interview'); if(!(iv && iv.classList.contains('active'))) try{ SessionGuard.check('visible'); }catch(_){} } });
/* 휴대폰 면접 안정화 (2026-10-12)
   - 면접 화면에서는 화면이 저절로 꺼지지 않게 (꺼지면 마이크·소리가 끊김)
   - 면접 중 다른 앱·탭으로 나가면 자동 일시정지 → 돌아오면 "이어서 진행"으로 자연스럽게 재개 */
const ScreenKeep = {
  lock: null,
  async on(){
    try{
      if(!('wakeLock' in navigator) || this.lock || document.visibilityState !== 'visible') return;
      this.lock = await navigator.wakeLock.request('screen');
      this.lock.addEventListener('release', ()=>{ this.lock = null; });
    }catch(_){ this.lock = null; }
  },
  off(){ try{ if(this.lock) this.lock.release(); }catch(_){} this.lock = null; },
};
document.addEventListener('visibilitychange', ()=>{
  const iv = document.getElementById('screen-interview');
  const onIv = !!(iv && iv.classList.contains('active'));
  if(document.visibilityState === 'hidden'){
    if(onIv && state.interviewMode === 'dialog' && StenoLoop.running && !state.dialogPaused){
      try{ dialogPause(); state.autoPaused = true; const pr = document.getElementById('pause-reason'); if(pr) pr.hidden = false; }catch(_){}
    }
  }else if(onIv){
    try{ SessionGuard.check('visible'); }catch(_){}
    ScreenKeep.on();
    try{ if(Persona.ctx && Persona.ctx.state === 'suspended') Persona.ctx.resume(); }catch(_){}
    if(state.autoPaused){ state.autoPaused = false; }
  }
});
// 2026-12-09 면접 중 키보드 미디어 키·블루투스 이어폰 버튼을 누르면 크롬이 면접관 소리·영상을 멈춰, 감시가 멈춘 소리를 기다리며 면접이 더 나아가지 않던 것 → 면접 중에는 미디어 키의 멈춤을 받지 않음 (면접 밖에서는 예전처럼 소리를 멈춤 · 카메라 화면은 건드리지 않음)
try{ if(navigator.mediaSession && navigator.mediaSession.setActionHandler){ ['pause', 'stop'].forEach(k=>{ try{ navigator.mediaSession.setActionHandler(k, ()=>{ try{ if(interviewInProgress()) return; }catch(_){} document.querySelectorAll('audio, video').forEach(m=>{ try{ if(!m.srcObject && !m.paused) m.pause(); }catch(_){} }); }); }catch(_){} }); } }catch(_){}
// 2026-12-09 PC가 잠들 때 탭 가림 신호가 오지 않으면 잠든 시간까지 면접 시간에 들어가 '612:30'처럼 나오던 것 → 면접 중 5초마다 시계를 보고, 1분 넘게 건너뛰었으면(잠들었다 깸) 그 시간을 멈춘 시간으로 셈 (멈춰 있을 때는 멈춤이 따로 셈)
const SleepGap = { at: Date.now(), tick(now){ const gap = now - this.at; this.at = now; try{ if(gap > 60000 && state.interviewMode === 'dialog' && !state.dialogPaused && interviewInProgress()){ state.pausedMs = (state.pausedMs || 0) + (gap - 5000); return gap; } }catch(_){} return 0; } };
setInterval(()=>SleepGap.tick(Date.now()), 5000);
// 탭이 실제로 닫히거나 이동하면 마이크·카메라를 확실히 해제
window.addEventListener('pagehide', ()=>{
  try{ Activity.offline(); }catch(_){}
  try{ if(StenoListener.active) StenoListener.stop('manual'); }catch(_){}
  try{ stopRehearsalMeter(); }catch(_){}
  try{ stopRecognition(); }catch(_){}
  try{ stopCamera(); }catch(_){}
  try{ MicStream.close(); }catch(_){}
  try{ window.speechSynthesis && window.speechSynthesis.cancel(); }catch(_){}
});

/* ---------------- 관리자: 면접관 목소리 비교·설정 ---------------- */
function ttsFillUI(){
  const st = loadTtsSettings();
  const sel = document.getElementById('tts-preset'); if(!sel) return;
  sel.innerHTML = Object.entries(TTS_INSTRUCTION_PRESETS).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join('') + '<option value="custom">직접 입력</option>';
  document.getElementById('tts-voice').value = st.voice; document.getElementById('tts-model').value = st.model;
  document.getElementById('tts-speed').value = st.speed; document.getElementById('tts-speed-val').textContent = st.speed;
  sel.value = st.preset; document.getElementById('tts-custom').value = st.custom || '';
  const fx = loadSpeechFixes(); document.getElementById('tts-fixes').value = Object.keys(fx).map(k=>k+'='+fx[k]).join('\n');
  state.ttsEngineUI = { provider: 'typecast', tc: st.tc || null }; ttsPaintEngine();
  ttsPresetChanged(); ttsModelChanged(); ttsShowSaved(); try{ TcCompare.cost(); }catch(_){}
}
function ttsSaveFixes(){ const o = parseSpeechFixes(document.getElementById('tts-fixes').value); saveSpeechFixes(o); showToast('발음 교정 '+Object.keys(o).length+'개를 저장했어요. 이미 녹음된 질문에 적용하려면 "전체 다시 녹음"이 필요해요.'); }
function ttsReadUI(){
  return { voice: document.getElementById('tts-voice').value, model: document.getElementById('tts-model').value,
    speed: parseFloat(document.getElementById('tts-speed').value), preset: document.getElementById('tts-preset').value, custom: document.getElementById('tts-custom').value.trim(),
    provider: 'typecast', tc: (state.ttsEngineUI && state.ttsEngineUI.tc) || null };
}
/* 2026-10-21b 면접관 목소리 엔진 (OpenAI / 타입캐스트) — 채점·꼬리질문 문장은 늘 OpenAI, 읽어 주는 목소리만 고름 */
function ttsSetEngine(v){ VoiceSet.setEngine(v); }
function ttsPaintEngine(){ VoiceSet.paint(); }
function ttsPresetChanged(){ const custom = document.getElementById('tts-preset').value==='custom'; document.getElementById('tts-custom').style.display = custom ? '' : 'none'; }
function ttsModelChanged(){ const m = document.getElementById('tts-model').value; document.getElementById('tts-instr-row').style.opacity = m==='gpt-4o-mini-tts' ? '1' : '.45'; document.getElementById('tts-instr-row').title = m==='gpt-4o-mini-tts' ? '' : '이 모델은 말투 지시를 받지 않아요'; }
function ttsShowSaved(){
  const st = loadTtsSettings(); const el = document.getElementById('tts-saved'); if(!el) return;
  const instr = st.model==='gpt-4o-mini-tts' ? (st.preset==='custom' ? '직접 입력' : (TTS_INSTRUCTION_PRESETS[st.preset]||{}).label) : '(지시 없음)';
  el.innerHTML = (ttsUsesTypecast(st) ? `현재 저장된 면접관 목소리: <b>타입캐스트 ${escapeHtml(st.tc.name || st.tc.voice_id)}</b> · ${st.tc.tempo || 1}배 · ${escapeHtml(TC_EMO[st.tc.emotion] || st.tc.emotion || '')}<br>대신 읽기용 OpenAI: ` : '현재 저장된 설정: ')
    + `<b>${escapeHtml(st.voice)}</b> · 모델 <b>${escapeHtml(st.model)}</b> · 속도 <b>${st.speed}</b> · 말투 <b>${escapeHtml(instr||'')}</b>`;
  pipeRenderStatus();
}
async function ttsPreview(useSaved){
  const st = useSaved ? loadTtsSettings() : ttsReadUI();
  const text = document.getElementById('tts-text').value.trim(); if(!text){ showToast('들어볼 문장을 적어 주세요'); return; }
  const status = document.getElementById('tts-status'); status.textContent = '음성 만드는 중…';
  StenoVoice.stop();
  try{
    const t0 = Date.now();
    if(st.provider === 'typecast' && !ttsUsesTypecast(st)){ status.textContent = ''; showToast('타입캐스트 목소리를 먼저 골라 주세요 (아래 "타입캐스트와 나란히 듣기")'); return; }
    const blob = await fetchSpeechBlob(sanitizeForSpeech(text), st.voice, st.speed, st.model, ttsInstructionText(st), ttsEngineOf(st), { purpose:'admin_test' });
    const url = URL.createObjectURL(blob); const a = new Audio(url); StenoVoice.audio = a;
    a.onended = ()=>{ URL.revokeObjectURL(url); if(StenoVoice.audio===a) StenoVoice.audio=null; };
    await a.play();
    const fb = fetchSpeechBlob.last === 'openai-fallback';
    status.textContent = `재생 중 · ${fb ? 'OpenAI로 대신 읽음 (타입캐스트: ' + (fetchSpeechBlob.lastNote || '실패') + ')' : ttsEngineLabel(st)} (${((Date.now()-t0)/1000).toFixed(1)}초 만에 생성)`;
  }catch(e){ status.textContent = ''; showToast('음성 실패: ' + e.message); }
}
function ttsSave(){
  const st = ttsReadUI();
  if(st.preset==='custom' && !st.custom){ showToast('직접 입력을 골랐다면 지시 문장을 적어 주세요'); return; }
  if(st.provider === 'typecast' && !ttsUsesTypecast(st)){ showToast('2단계에서 타입캐스트 목소리를 먼저 골라 주세요'); return; }
  { const prev = loadTtsSettings(); const was = ttsUsesTypecast(prev) ? 'tc:' + prev.tc.voice_id + ':' + prev.tc.tempo + ':' + prev.tc.emotion : 'oa:' + prev.voice + ':' + prev.model + ':' + prev.speed;
    const now = ttsUsesTypecast(st) ? 'tc:' + st.tc.voice_id + ':' + st.tc.tempo + ':' + st.tc.emotion : 'oa:' + st.voice + ':' + st.model + ':' + st.speed;
    if(was !== now && !confirm(`면접관 목소리를 "${ttsEngineLabel(st)}"(으)로 저장해요.\n\n· 저장하는 순간부터 면접자의 꼬리질문은 이 목소리로 읽어요.\n· 미리 녹음해 둔 질문은 ③ 질문 녹음에서 "전체 다시 녹음"을 해야 바뀌어요. 그 전까지는 질문과 꼬리질문 목소리가 서로 달라요.\n\n저장할까요?`)) return;
    state.ttsNeedRerecord = was !== now; }
  saveTtsSettings(st); StenoVoice.applySettings(st); ttsShowSaved(); try{ VoiceSet.afterSave(); }catch(_){}
  // 모든 사용자에게 같은 목소리로 (꼬리질문 등 즉석 음성) — app_settings.tts_voice
  sb.from('app_settings').upsert({ key:'tts_voice', value: st, updated_at: new Date().toISOString() })
    .then(({ error })=>{ showToast(error ? '이 브라우저에는 저장했지만 공용 저장은 실패했어요: ' + error.message : '저장했어요. 모든 면접자의 면접 화면과 질문 녹음에 이 목소리 설정이 쓰여요.'); });
}

/* ---------------- 2026-10-21c 관리자: 면접관 목소리 고르기 ----------------
   한 흐름으로: 지금 쓰는 목소리 → 1 어떤 목소리(타입캐스트/OpenAI) → 2 목소리 고르기 → 3 들어 보고 저장.
   타입캐스트 목록·미리 듣기는 typecast-tts 함수(관리자 전용), 실제 면접과 같은 소리는 speak-text 함수로 들음.
   한 번 만든 소리는 이 화면에 기억해 두고 다시 누르면 그대로 재생 → 같은 문장·설정은 크레딧이 더 들지 않음. */
async function tcFetch(body){
  // 2026-12-09 서버가 대답하지 않으면 미리 듣기가 "만드는 중…"에 멈춰 있던 것: 시간 제한 있는 zvFetch로
  const { data: sess } = await sb.auth.getSession();
  const token = (sess && sess.session && sess.session.access_token) || SUPABASE_ANON_KEY;
  const res = await zvFetch(SUPABASE_URL + '/functions/v1/typecast-tts', {
    method:'POST', headers:{ 'Authorization':'Bearer ' + token, 'apikey':SUPABASE_ANON_KEY, 'Content-Type':'application/json' }, body: JSON.stringify(body),
  });
  if(!res.ok){
    let msg = 'HTTP ' + res.status, code = '';
    try{ const b = await res.json(); if(b && b.error) msg = b.error; code = (b && b.code) || ''; }catch(_){}
    const err = new Error(msg); err.code = code; err.status = res.status; throw err;
  }
  return res;
}
const TC_AGE = { child:'어린이', teenager:'10대', young_adult:'청년', middle_age:'중년', elder:'노년' };
const TC_EMO = { smart:'문맥 따라 자동', normal:'보통', toneup:'톤 높게', tonedown:'톤 낮게', happy:'밝게', sad:'슬프게', angry:'화난', whisper:'속삭임', tender:'부드럽게', calm:'차분하게' };
const VS_EXAMPLES = [
  '지원하신 직무에서 가장 중요하다고 생각하는 역량은 무엇이고, 그 역량을 보여 준 경험을 하나 말씀해 주세요.',
  '방금 말씀하신 경험에서, 가장 어려웠던 순간은 언제였고 그때 어떻게 판단하셨나요?',
  '안녕하세요. 지금부터 모의 면접을 시작하겠습니다. 편하게 답변해 주세요.',
];
const VS_SAMPLE_LINE = '안녕하세요, 면접을 시작하겠습니다.';

/* 2026-11-03h AI 함수(followup-question·grade-answer·set-review)에 보내는 대학 면접 맥락. 없는 값은 보내지 않음 (예전 함수도 그대로 동작) */
function aiCtx(){
  const fc = state.flowCtx || {}, out = {};
  try{ if(typeof IvVoice !== 'undefined' && IvVoice.active()){ const pid = IvVoice.speakerId(); if(pid) out.persona = pid; } }catch(_){}
  try{ const cp = (typeof CompanyData !== 'undefined') ? CompanyData.active() : null; const id = cp && cp.talent && cp.talent.id; if(id && !/^(GOV|WEL)-/.test(id)) out.company_id = id; }catch(_){}
  if(fc.purpose) out.purpose = fc.purpose;
  // 2026-11-27a 커리어 인바디 리포트를 올렸으면 리포트의 전공을 화면에 입력한 학과보다 먼저 보냄. 희망 직무는 화면에서 고른 직무가 없을 때만 채움
  //   (학교 시연: 리포트는 AI 전공·시스템SW 엔지니어인데 화면 학과 '경영학과'가 꼬리질문·채점에 들어가 "경영학 수업에서 배운…" 피드백이 나옴)
  let rp = null; try{ const h = (typeof Inbody !== 'undefined') ? Inbody.hal() : null; rp = h && h.profile; }catch(_){}
  const rMajor = String((rp && rp.major) || '').trim(), rJob = String((rp && rp.target_job) || '').trim();
  if(fc.job && fc.job.role) out.job_role = String(fc.job.role).slice(0, 40); else if(rJob) out.job_role = rJob.slice(0, 40);
  if(rMajor) out.major_dept = rMajor.slice(0, 40); else if(fc.major && fc.major.dept) out.major_dept = String(fc.major.dept).slice(0, 40);
  if(Array.isArray(fc.interviewers) && fc.interviewers.length) out.persona_ids = fc.interviewers.slice(0, 10);
  return out;
}
/* ---------------- 2026-11-03c 면접관 10명 목소리 (IvVoice) ----------------
 * 관리자가 면접관(인사팀장·현업 팀장·…·공공·청렴형)마다 타입캐스트 목소리·속도·높낮이·상황별 감정·예비 목소리를 정함 (interviewer_voices 표).
 * 저장하면 새로 시작하는 면접부터 적용 (학생 화면은 면접 시작 때 설정을 한 번 읽어 고정). 바꿀 때마다 interviewer_voice_log에 기록.
 * 타입캐스트 API(typecast-tts·speak-text 함수)가 아직 클론에 없어서:
 *   - 목소리 목록은 '예시 목록'으로 보여 주고, API가 붙으면 실제 목록으로 바뀜
 *   - 미리 듣기와 실제 면접은 면접관마다 다른 브라우저 목소리(성별·높낮이·속도·감정 반영)로 읽음 → 클론에서도 면접관이 서로 다른 목소리로 말함
 * 클론에 타입캐스트 함수를 배포하면 DEMO_TTS_SERVER = true */
const DEMO_TTS_SERVER = true;   // 2026-11-03i 클론에 speak-text·typecast-tts 배포됨 → 면접 중 서버 목소리 켬 (끄면 면접관마다 다른 브라우저 목소리)
const IV_VOICE_SAMPLE = [
  { voice_id:'sample-m-mid-1', name:'예시 · 중년 남성 1', gender:'male', age:'middle_age', tone:'낮고 차분', emotions:['normal','calm','tonedown','toneup'] },
  { voice_id:'sample-m-mid-2', name:'예시 · 중년 남성 2', gender:'male', age:'middle_age', tone:'또렷하고 단호', emotions:['normal','toneup','tonedown','angry'] },
  { voice_id:'sample-m-mid-3', name:'예시 · 중년 남성 3', gender:'male', age:'middle_age', tone:'부드럽고 정중', emotions:['normal','calm','tender'] },
  { voice_id:'sample-m-eld-1', name:'예시 · 장년 남성', gender:'male', age:'elder', tone:'무게감 있음', emotions:['normal','tonedown','calm'] },
  { voice_id:'sample-m-yng-1', name:'예시 · 청년 남성 1', gender:'male', age:'young_adult', tone:'밝고 친근', emotions:['normal','happy','toneup'] },
  { voice_id:'sample-m-yng-2', name:'예시 · 청년 남성 2', gender:'male', age:'young_adult', tone:'담백하고 빠름', emotions:['normal','calm','tonedown'] },
  { voice_id:'sample-f-mid-1', name:'예시 · 중년 여성 1', gender:'female', age:'middle_age', tone:'차분하고 신뢰감', emotions:['normal','calm','tender','tonedown'] },
  { voice_id:'sample-f-mid-2', name:'예시 · 중년 여성 2', gender:'female', age:'middle_age', tone:'똑 부러짐', emotions:['normal','toneup','tonedown'] },
  { voice_id:'sample-f-mid-3', name:'예시 · 중년 여성 3', gender:'female', age:'middle_age', tone:'원칙적이고 단정', emotions:['normal','calm','tonedown'] },
  { voice_id:'sample-f-eld-1', name:'예시 · 장년 여성', gender:'female', age:'elder', tone:'온화하고 여유', emotions:['normal','calm','tender'] },
  { voice_id:'sample-f-yng-1', name:'예시 · 청년 여성 1', gender:'female', age:'young_adult', tone:'밝고 상냥', emotions:['normal','happy','tender','toneup'] },
  { voice_id:'sample-f-yng-2', name:'예시 · 청년 여성 2', gender:'female', age:'young_adult', tone:'또랑또랑', emotions:['normal','toneup','calm'] },
];
/* 면접관별로 어울리는 목소리 (추천 순서·빈 칸 채우기·아무것도 정하지 않았을 때의 기본 소리) */
const IV_WANT = {
  hr:{ g:'female', age:['middle_age'], emo:'calm', fu:'calm', tempo:1, pitch:0 },
  lead:{ g:'male', age:['middle_age'], emo:'normal', fu:'normal', tempo:1.05, pitch:0 },
  exec:{ g:'male', age:['elder','middle_age'], emo:'tonedown', fu:'tonedown', tempo:0.95, pitch:-2 },
  senior:{ g:'female', age:['young_adult'], emo:'happy', fu:'tender', tempo:1.05, pitch:1 },
  press:{ g:'male', age:['middle_age'], emo:'toneup', fu:'toneup', tempo:1.1, pitch:0 },
  data:{ g:'female', age:['young_adult','middle_age'], emo:'normal', fu:'normal', tempo:1.05, pitch:0 },
  value:{ g:'female', age:['middle_age'], emo:'normal', fu:'normal', tempo:1, pitch:0 },
  logic:{ g:'male', age:['young_adult','middle_age'], emo:'calm', fu:'calm', tempo:0.95, pitch:-1 },
  quiet:{ g:'male', age:['middle_age','elder'], emo:'tonedown', fu:'tonedown', tempo:0.9, pitch:-1 },
  ethics:{ g:'female', age:['middle_age','elder'], emo:'calm', fu:'calm', tempo:0.95, pitch:0 },
  /* 2026-11-17 면접장 사진 속 얼굴 3명 (목소리는 얼굴에 고정 · 속도와 말투는 면접관마다) */
  faceleft:{ g:'female', age:['middle_age'], emo:'normal', fu:'normal', tempo:1, pitch:-2 },
  facemid:{ g:'male', age:['elder','middle_age'], emo:'normal', fu:'normal', tempo:1, pitch:0 },
  faceright:{ g:'male', age:['young_adult'], emo:'normal', fu:'normal', tempo:1, pitch:0 },
};
/* 2026-11-03n 면접관별 기본 타입캐스트 목소리 (실제 목록에서 성별·나이대·말투에 맞춰 서로 겹치지 않게 고름). 관리자가 고르면 그 목소리로 */
const IV_TC_DEFAULT = {
  hr:{ voice_id:'tc_686dc45bbd6351e06ee64daf', name:'엘리스', gender:'female', age:'middle_age' },
  lead:{ voice_id:'tc_6a0e85a97f7750959b970d5d', name:'대진', gender:'male', age:'middle_age' },
  exec:{ voice_id:'tc_6a5882fe54564e2a06a218bb', name:'제우스', gender:'male', age:'elder' },
  senior:{ voice_id:'tc_6aa23da1f9559d89ed550d7e', name:'크리스타', gender:'female', age:'young_adult' },
  press:{ voice_id:'tc_62ce5451b130717df10ea36e', name:'안토니오', gender:'male', age:'middle_age' },
  data:{ voice_id:'tc_691d49ccc47926d741f15913', name:'효은', gender:'female', age:'young_adult' },
  value:{ voice_id:'tc_6a98d6350402016f616a7a7c', name:'아마라', gender:'female', age:'middle_age' },
  logic:{ voice_id:'tc_68d49c2db4c8a308c4030245', name:'하오란', gender:'male', age:'young_adult' },
  quiet:{ voice_id:'tc_69a8e49d2e36ab42260be475', name:'캘럼', gender:'male', age:'middle_age' },
  ethics:{ voice_id:'tc_68f04250d96385a3aa5e8865', name:'도나텔라', gender:'female', age:'middle_age' },
  faceleft:{ voice_id:'tc_673eca75a1aae856ff42b80e', name:'유리', gender:'female', age:'middle_age' },
  facemid:{ voice_id:'tc_6a5882fe54564e2a06a218bb', name:'제우스', gender:'male', age:'elder' },
  faceright:{ voice_id:'tc_68d49c2db4c8a308c4030245', name:'하오란', gender:'male', age:'young_adult' },
};
const IV_LINES = {
  faceleft:'안녕하세요. 오늘 면접을 진행할 면접관입니다. 편안한 마음으로 답변해 주세요. 그럼 시작하겠습니다.', facemid:'지원하신 직무에서 가장 자신 있는 점을 한 가지만 말씀해 주세요.', faceright:'방금 말씀하신 경험에서 본인이 맡은 역할을 조금 더 설명해 주시겠어요?',
  hr:'안녕하세요. 긴장 푸시고, 1분 동안 자기소개 부탁드립니다.', lead:'방금 말씀하신 프로젝트에서 본인이 직접 맡은 일을 구체적으로 말씀해 주세요.',
  exec:'10년 뒤 어떤 사람이 되어 있고 싶은지, 짧게 말씀해 주시죠.', senior:'편하게 하셔도 돼요. 우리 회사에 지원한 이유가 궁금해요.',
  press:'방금 답변은 근거가 약한데요. 숫자로 다시 말씀해 보시겠어요?', data:'그 성과를 숫자로 말씀해 주시겠어요? 전과 후를 비교해서요.',
  value:'우리 회사 인재상 가운데 본인과 가장 맞는 것은 무엇인가요?', logic:'왜 그렇게 판단하셨나요? 다른 방법은 없었을까요?',
  quiet:'네. 다음 질문입니다. 본인의 단점을 말씀해 주세요.', ethics:'원칙과 고객의 요구가 부딪히면 어떻게 하시겠습니까?' };
const IV_FU_LINE = '그 과정에서 가장 어려웠던 점은 무엇이었나요?';
const IV_EMO_KIND = [['question','기본 질문'],['followup','꼬리질문'],['press','압박할 때']];
/* 2026-11-03h AI 면접관·목소리 연결 점검 (관리자). 클론 Supabase에 함수가 배포됐는지(OPTIONS), 키가 들어갔는지(가벼운 호출)를 봄.
   '실제로 불러 보기'는 OpenAI·타입캐스트를 한 번씩 진짜로 불러서 크레딧이 조금 듦 */
const AiCheck = {
  FN: [['followup-question','AI 꼬리질문','OpenAI'],['grade-answer','AI 채점','OpenAI'],['set-review','종합 의견','OpenAI'],['intro-coach','자기소개 코치','OpenAI'],
       ['speak-text','면접관 목소리 (면접 중)','OpenAI·타입캐스트'],['typecast-tts','타입캐스트 목소리 목록·미리 듣기','타입캐스트'],['generate-audio','질문 미리 녹음','OpenAI·타입캐스트'],
       ['openai-costs','OpenAI 비용 보기','OpenAI 관리 키'],['admin-set-password','임시 비밀번호','—']],
  res:{}, at:null, busy:false,
  async token(){ const { data } = await sb.auth.getSession(); return (data && data.session && data.session.access_token) || SUPABASE_ANON_KEY; },
  async call(slug, body){ // 2026-12-09 시간 제한(zvFetch) — 대답 없는 함수에 "확인 중…"이 멈춰 있던 것
    const r = await zvFetch(SUPABASE_URL + '/functions/v1/' + slug, { method:'POST', headers:{ 'Authorization':'Bearer ' + await this.token(), 'apikey':SUPABASE_ANON_KEY, 'Content-Type':'application/json' }, body: JSON.stringify(body) });
    let t = ''; try{ t = (r.headers.get('content-type') || '').includes('json') ? JSON.stringify(await r.json()) : (r.headers.get('content-type') || ''); }catch(_){} return { status: r.status, text: t.slice(0, 160) }; },
  async deployed(slug){ try{ const r = await zvFetch(SUPABASE_URL + '/functions/v1/' + slug, { method:'OPTIONS' }); return r.status !== 404; }catch(_){ return false; } },
  async run(live){
    if(this.busy) return; this.busy = true; this.res = {}; IvVoice.render();
    for(const [slug] of this.FN){ this.res[slug] = { dep: await this.deployed(slug) }; IvVoice.render(); }
    if(live){
      const t = async (slug, body)=>{ if(!this.res[slug].dep) return; try{ const r = await this.call(slug, body); this.res[slug].call = r; }catch(e){ this.res[slug].call = { status: 0, text: String(e.message || e) }; } IvVoice.render(); };
      await t('typecast-tts', { action:'voices' });
      await t('followup-question', { field_id:'corp', question:'1분 동안 자기소개를 해 주세요.', answer:'마케팅 학회에서 설문 응답을 80명에서 326명으로 늘린 경험이 있습니다.', history:[], pressure:'normal', persona:'hr' });
      await t('speak-text', { text:'안녕하세요, 면접을 시작하겠습니다.', voice:'onyx', speed:1 });
    }
    this.at = new Date(); this.busy = false; try{ Activity.log('ai_check', { live: !!live }); }catch(_){} IvVoice.render();
  },
  verdict(r){ if(!r) return ['', '점검 전'];
    if(!r.dep) return ['off', '배포 안 됨'];
    if(!r.call) return ['ok', '배포됨'];
    const t = r.call.text || '';
    if(r.call.status >= 200 && r.call.status < 300) return ['ok', '정상 동작'];
    if(/no_key|API_KEY|api key|키가/i.test(t)) return ['warn', '배포됨 · API 키 없음'];
    if(r.call.status === 401 || r.call.status === 403) return ['warn', '배포됨 · 권한 확인 필요 (' + r.call.status + ')'];
    if(/limit/.test(t)) return ['warn', '배포됨 · 사용 한도에 걸림'];
    return ['bad', '오류 ' + r.call.status]; },
  html(){
    const any = Object.keys(this.res).length;
    return `<p class="ivv-sub">연결된 Supabase에 서버 함수가 있는지 확인해요. <b>점검</b>은 크레딧이 들지 않고, <b>실제로 불러 보기</b>는 OpenAI·타입캐스트를 한 번씩 진짜로 불러 크레딧이 조금 들어요. 지금 앱의 서버 목소리 스위치는 <b>${DEMO_TTS_SERVER ? '켜짐' : '꺼짐'}</b>이에요 (index.html의 DEMO_TTS_SERVER · 꺼져 있으면 면접관마다 다른 브라우저 목소리로 읽어요).</p>
      <div class="ivv-acts2"><button type="button" class="btn-manage" data-aicheck="dep" ${this.busy ? 'disabled' : ''}>${this.busy ? '확인 중…' : '점검 (배포 여부)'}</button><button type="button" class="btn-manage" data-aicheck="live" ${this.busy ? 'disabled' : ''}>실제로 불러 보기 (크레딧 조금)</button>${this.at ? `<small class="ivv-sub">마지막 점검 ${this.at.toLocaleTimeString('ko-KR')}</small>` : ''}</div>
      <table class="ivv-ck"><thead><tr><th>서버 함수</th><th>하는 일</th><th>필요한 키</th><th>상태</th></tr></thead><tbody>${this.FN.map(([slug, what, key])=>{ const [cls, txt] = this.verdict(this.res[slug]); const r = this.res[slug];
        return `<tr><td><code>${slug}</code></td><td>${what}</td><td>${key}</td><td><span class="ivv-st ${cls}">${any ? txt : '점검 전'}</span>${r && r.call && r.call.status >= 300 ? `<small>${escapeHtml(r.call.text)}</small>` : ''}</td></tr>`; }).join('')}</tbody></table>
      <p class="ivv-sub">설정 순서는 저장소의 <code>docs/ai-voice-setup.md</code>에 있어요: ① 클론 DB에 012 적용 → ② 클론에 키 넣기(OPENAI_API_KEY · TYPECAST_API_KEY) → ③ 함수 배포 → ④ 여기서 점검 → ⑤ DEMO_TTS_SERVER 켜기 · 'AI 켜기 · 횟수'에서 AI 켜기.</p>`;
  },
};
const IvVoice = {
  rows:{}, draft:{}, catalog:null, api:null, apiWhy:'', sel:null, log:[], lex:[], budget:{ monthly:0, warn:80 }, map:null, lexMap:null,
  f:{ g:'', age:'', q:'' }, _seq:0, _cache:new Map(), _audio:null, _pk:null, serverOff: !DEMO_TTS_SERVER,
  find:false, drawer:false, shown:30,
  /** 2026-12-02 다시 해도 안 되는 실패 (서버에 목소리 키 없음 등): 4번 다시 시도하며 문장마다 12초씩 조용히 기다리던 것을 바로 멈추고 이 면접은 브라우저 음성으로 */
  fatal(e){ return !!e && (e.code === 'no_key' || /API_KEY|Secret이 설정되어 있지 않/i.test(String(e.message || ''))); },
  people(){ return StartFlow.PEOPLE; },
  /* 2026-11-17 면접장 사진 속 얼굴 3명: 목소리와 높낮이는 얼굴에 고정 (자리 0 왼쪽 여성 · 1 가운데 남성 · 2 오른쪽 남성) */
  FACE_IDS: ['faceleft', 'facemid', 'faceright'],
  FACES: [ { id:'faceleft', n:'왼쪽 얼굴', a:'왼', m:'여성 · 중년', q:'1명·2명·3명 사진의 여성 면접관', c:'#8A6F5C', face:true },
    { id:'facemid', n:'가운데 얼굴', a:'중', m:'남성 · 나이 있는 쪽', q:'1명·2명·3명 사진의 가운데 남성 면접관', c:'#3F4E63', face:true },
    { id:'faceright', n:'오른쪽 얼굴', a:'오', m:'남성 · 젊은 쪽', q:'2명·3명 사진의 오른쪽 남성 면접관', c:'#5B6B7A', face:true } ],
  all(){ return this.FACES.concat(this.people()); },
  isFace(pid){ return this.FACE_IDS.includes(pid); },
  faceEff(seat){ const id = this.FACE_IDS[seat]; return id ? this.eff(id, (this.map || {})[id]) : null; },
  P(pid){ return this.all().find(p=>p.id === pid); },
  cur(pid){ return this.draft[pid] || this.rows[pid] || null; },
  sig(r){ return r && r.voice_id ? [r.provider || 'typecast', r.voice_id, (+r.tempo || 1).toFixed(2), r.pitch || 0, JSON.stringify(r.emotions || {})].join('|') : ''; },
  changed(pid){ const d = this.draft[pid]; if(!d) return false; const o = this.rows[pid] || {}; return this.sig(d) !== this.sig(o) || d.fallback !== (o.fallback || 'browser') || !!d.enabled !== (o.enabled !== false); },
  soundChanged(pid){ const d = this.draft[pid]; return !!d && this.sig(d) !== this.sig(this.rows[pid]); },
  voiceOf(id){ return (this.catalog || []).find(v=>v.voice_id === id) || null; },
  blank(pid){ const w = IV_WANT[pid] || {}; return { persona_id: pid, provider:'typecast', voice_id:'', voice_name:'', voice_meta:{}, tempo: w.tempo || 1, pitch: w.pitch || 0,
    emotions:{ question: w.emo || 'normal', followup: w.fu || 'normal', press: 'toneup' }, fallback:'browser', enabled:true }; },
  /** 실제로 읽을 설정: 고른 타입캐스트 목소리. 안 골랐거나 껐으면 이 면접관의 기본 타입캐스트 목소리 (2026-11-03n) */
  eff(pid, c){ if(c && c.voice_id && c.enabled !== false && !/^sample-/.test(c.voice_id)) return c;
    const D = IV_TC_DEFAULT[pid] || IV_TC_DEFAULT.hr, w = IV_WANT[pid] || {};
    return { persona_id: pid, provider:'typecast', voice_id: D.voice_id, voice_name: D.name, voice_meta:{ gender: D.gender, age: D.age }, tempo: w.tempo || 1, pitch: w.pitch || 0,
      emotions:{ question: w.emo || 'normal', followup: w.fu || 'normal', press:'toneup' }, fallback: (c && c.fallback) || 'browser', enabled:true, isDefault:true }; },
  tcEmo(e){ return TC_EMOS.includes(e) ? e : 'normal'; },   // '차분하게'처럼 타입캐스트에 없는 감정은 보통으로
  edit(pid){ if(!this.draft[pid]) this.draft[pid] = JSON.parse(JSON.stringify(this.rows[pid] || this.blank(pid))); return this.draft[pid]; },

  /* ── 면접 화면(학생) ── */
  async loadMap(){
    try{ const r = await sb.from('interviewer_voices').select('persona_id,provider,voice_id,voice_name,voice_meta,tempo,pitch,emotions,fallback,enabled,version'); if(!r.error){ const m = {}; (r.data || []).forEach(x=>{ m[x.persona_id] = x; }); this.map = m; } }catch(_){}
    try{ const r = await sb.from('app_settings').select('value').eq('key', 'tts_lexicon').maybeSingle(); this.lexMap = r && r.data && Array.isArray(r.data.value) ? r.data.value : []; }catch(_){}
    return this.map;
  },
  active(){ return !!(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS && state.flowCtx && Array.isArray(state.flowCtx.interviewers) && state.flowCtx.interviewers.length); },
  speakerId(){ try{ const ppl = IvPanel.people(); const p = ppl[Math.max(0, IvPanel.cur)]; return p ? p.id : null; }catch(_){ return null; } },
  kindOf(pid){
    if(state.interviewMode === 'dialog' && typeof StenoLoop !== 'undefined' && StenoLoop.running){ if(StenoLoop._fuSpeaking) return 'followup'; const p = this.P(pid); return p && p.p === 'hard' ? 'press' : 'question'; }   // 2026-11-12z8 라이브 면접 중에는 지난 면접 목록이 아니라 지금 말하는 것으로
    const it = state.interviewQuestions && state.interviewQuestions[state.currentQ - 1]; if(it && it.followup) return 'followup'; const p = this.P(pid); return p && p.p === 'hard' ? 'press' : 'question'; },
  /** 2026-11-12 면접장 사진 자리와 성별이 다른 면접관은 그 면접에서만 자리에 맞는 목소리로 (Imv.seats에서 정함) */
  seatVoice: null,
  seatOv(pid){ try{ return (typeof Imv !== 'undefined' && Imv.active && this.seatVoice && this.seatVoice[pid]) || null; }catch(_){ return null; } },
  engineFor(pid, kind){ const s = this.eff(pid, (this.map || {})[pid]), e = s.emotions || {}, ov = this.seatOv(pid);   // 늘 타입캐스트 (안 골랐으면 기본 목소리)
    return { provider:'typecast', tc:{ voice_id: ov ? ov.voice_id : s.voice_id, tempo:+s.tempo || 1, pitch: ov && ov.pitch != null ? ov.pitch : (s.pitch || 0), emotion: this.tcEmo(e[kind] || e.question || 'normal') } }; },
  lexApply(text, list){ let t = String(text || ''); (list || this.lexMap || this.lex || []).forEach(x=>{ if(x && x.t && x.s) t = t.split(x.t).join(x.s); }); return t; },
  browserVoice(gender){
    const vs = typeof getKoreanVoices === 'function' ? getKoreanVoices() : []; if(!vs.length) return null;
    const male = /injoon|hyunsu|minsu|jinho|bongjin|gookmin|\bmale|남성/i, female = /heami|sunhi|yuna|jimin|seoyeon|female|여성/i;
    if(gender === 'male'){ const v = vs.find(x=>male.test(x.name)); if(v) return v; }
    if(gender === 'female'){ const v = vs.find(x=>female.test(x.name) && !male.test(x.name)); if(v) return v; }
    return vs[0];
  },
  /** 브라우저 목소리로 이 면접관답게 읽기 (타입캐스트가 없을 때·예비 목소리) */
  speakBrowser(text, onDone, pid, kind, setting){
    let m = setting || (pid && ((this.map || {})[pid] || this.rows[pid])) || (pid ? this.blank(pid) : null) || {};
    if(!setting && m.enabled === false && pid) m = this.blank(pid);
    const w = IV_WANT[pid] || {}, meta = m.voice_meta || {}, ov = this.seatOv(pid), gender = ov ? ov.gender : (meta.gender || w.g || '');
    let emo = (m.emotions || {})[kind] || (m.emotions || {}).question || 'normal'; if(emo === 'smart') emo = (IV_WANT[pid] || {}).emo || 'normal';
    const emoPitch = { toneup:0.12, tonedown:-0.12, happy:0.08, tender:0.04, calm:-0.05, sad:-0.1, angry:0.06 }[emo] || 0;
    const emoRate = { toneup:0.04, tonedown:-0.04, calm:-0.03, angry:0.05 }[emo] || 0;
    const opt = { rate: Math.max(0.6, Math.min(1.6, 0.95 * (+m.tempo || 1) + emoRate)), pitch: Math.max(0.3, Math.min(1.8, 1 + (m.pitch || 0) * 0.07 + emoPitch + (gender === 'male' ? -0.12 : 0.04))), voice: this.browserVoice(gender) };
    speakQuestion(this.lexApply(text), onDone, opt);
  },

  /* ── 관리자 화면 ── */
  async load(){
    const root = document.getElementById('ivv-root'); if(!root) return;
    if(!this.rows || !Object.keys(this.rows).length) root.innerHTML = '<p class="ivv-load">면접관 목소리 설정을 불러오는 중…</p>';
    const [rows, log, lex, bud] = await Promise.all([
      sb.from('interviewer_voices').select('*'),
      sb.from('interviewer_voice_log').select('*').order('created_at', { ascending:false }).limit(20),
      sb.from('app_settings').select('value').eq('key', 'tts_lexicon').maybeSingle(),
      sb.from('app_settings').select('value').eq('key', 'tts_budget').maybeSingle(),
    ].map(p=>p.then(r=>r, e=>({ error:e }))));
    this.rows = {}; ((rows && rows.data) || []).forEach(r=>{ this.rows[r.persona_id] = r; });
    this.log = (log && log.data) || [];
    this.lex = lex && lex.data && Array.isArray(lex.data.value) ? lex.data.value : (this.lex || []);
    if(bud && bud.data && bud.data.value) this.budget = Object.assign({ monthly:0, warn:80 }, bud.data.value);
    if(rows && rows.error) this.loadErr = rows.error.message || String(rows.error); else this.loadErr = '';
    if(this.api === null) await this.checkApi();
    this.render();
  },
  async checkApi(){
    // 2026-11-03i 서버 함수가 배포됐으니 늘 실제로 물어봄 (DEMO_TTS_SERVER는 '면접 중' 목소리만 정함)
    try{
      const res = await Promise.race([tcFetch({ action:'voices' }), new Promise((_, rej)=>setTimeout(()=>rej(new Error('응답 없음 (8초)')), 8000))]);
      const d = await res.json();
      this.catalog = (d.voices || []).filter(v=>v.voice_id).map(v=>({ voice_id:v.voice_id, name:v.name || v.voice_id, gender:String(v.gender || '').toLowerCase(), age:v.age || '', emotions:(v.emotions && v.emotions.length) ? v.emotions : ['normal'], preview_url:v.preview_url || '', uses:v.use_cases || [], tone:(v.use_cases || []).map(u=>this.USE_KO[u]).filter(Boolean).slice(0, 2).join('·') }));
      this.api = this.catalog.length > 0; this.apiWhy = this.api ? '' : '목소리 목록이 비어 있어요';
      if(!this.api) this.catalog = IV_VOICE_SAMPLE;
    }catch(e){ this.api = false; this.apiWhy = e.code === 'no_key' ? '타입캐스트 API 키가 클론 서버에 없어요 (Supabase › Edge Functions › Secrets의 TYPECAST_API_KEY)' : e.status === 404 ? '타입캐스트 서버 함수가 클론에 배포되지 않았어요' : e.status === 403 || e.status === 401 ? '관리자 로그인이 필요해요' : ('연결 실패: ' + (e.message || e)); this.catalog = IV_VOICE_SAMPLE; }
  },
  effVid(pid){ return this.eff(pid, this.cur(pid)).voice_id; },
  dups(){ const out = []; [this.FACES, this.people()].forEach(g=>{ const by = {}; g.forEach(p=>{ const v = this.effVid(p.id); (by[v] = by[v] || []).push(p.id); }); Object.values(by).forEach(a=>{ if(a.length > 1) out.push(a); }); }); return out; },   // 얼굴끼리 · 면접관끼리만 따짐
  dupOf(pid){ const g = this.dups().find(a=>a.includes(pid)); return g ? g.filter(x=>x !== pid) : []; },
  /* 2026-11-03m 쓰기 편하게: 10명 표 → '바꾸기'로 오른쪽 설정 창 · 추천 5개 먼저 · 재생 중 표시 · 한국어 설명 · 바꾸기 전과 비교 */
  USE_KO:{ 'Conversational':'대화체', 'Announcer':'아나운서', 'News Reporter':'뉴스', 'E-learning/Explainer':'강의·설명', 'Documentary':'다큐', 'Audiobook/Storytelling':'낭독', 'Radio/Podcast':'라디오', 'Voicemail/Voice Assistant':'안내 음성', 'Ads/Promotion':'광고', 'TikTok/Reels/Shorts':'숏폼', 'Game':'게임', 'Anime':'애니', 'Rapper':'랩' },
  rec(pid){
    const w = IV_WANT[pid] || {}, used = new Set((this.isFace(pid) ? this.FACES : this.people()).filter(p=>p.id !== pid).map(p=>this.effVid(p.id)));
    const good = /Conversational|Announcer|News Reporter|E-learning|Documentary|Voicemail/, bad = /Anime|Game|Rapper/;
    let h = 7; for(const ch of String(pid)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;   // 면접관마다 추천 순서가 조금씩 다르게
    return (this.catalog || []).filter(v=>v.gender === 'male' || v.gender === 'female').map((v, i)=>{ const u = (v.uses || []).join(' ');
      const sc = (v.gender === w.g ? 4 : 0) + ((w.age || []).includes(v.age) ? 3 : 0) + (good.test(u) ? 2 : 0) + (bad.test(u) ? -3 : 0) + (v.age === 'child' || v.age === 'teenager' ? -6 : 0) + (used.has(v.voice_id) ? -5 : 0) + (((h ^ Math.imul(i + 1, 2654435761)) >>> 0) % 997) / 10000;
      return { v, sc }; }).sort((x, y)=>y.sc - x.sc);
  },
  meta(v){ return v ? [v.gender === 'male' ? '남성' : v.gender === 'female' ? '여성' : '', (typeof TC_AGE !== 'undefined' && TC_AGE[v.age]) || '', v.tone || ''].filter(Boolean).join(' · ') : ''; },
  emoName(e){ return (typeof TC_EMO !== 'undefined' && TC_EMO[e]) || e; },
  defName(pid){ return '기본 · ' + (IV_TC_DEFAULT[pid] || IV_TC_DEFAULT.hr).name; },
  vOf(c){ return c && c.voice_id ? (this.voiceOf(c.voice_id) || { name: c.voice_name || c.voice_id, gender:(c.voice_meta || {}).gender, age:(c.voice_meta || {}).age }) : null; },
  /** 재생 버튼 안쪽: 누르면 '■ 멈춤'으로 바뀜 */
  pl(label){ return `<i class="pi" aria-hidden="true"></i><span class="l1">${label}</span><span class="l2">멈춤</span>`; },
  row(p){
    const c = this.cur(p.id), off = !!(c && c.enabled === false), v = off ? null : this.vOf(c), ch = this.changed(p.id), dup = this.dupOf(p.id).length, on = this.sel === p.id;
    const line = v ? v.name : (off ? '꺼 둠 · ' : '') + this.defName(p.id);
    const tag = ch ? '<span class="ivv-tag ch">저장 전</span>' : dup ? '<span class="ivv-tag dup">겹침</span>' : v ? '<span class="ivv-tag ok">정함</span>' : '<span class="ivv-tag def">기본</span>';
    const av = `<span class="ivv-av" style="background:${p.c}">${escapeHtml(StartFlow.ini(p))}</span>`;
    return `<li class="ivv-p${on && this.drawer ? ' on' : ''}" data-pid="${p.id}">
      <span class="ivv-c-who">${av}<span><b>${escapeHtml(p.n)}</b><small>${escapeHtml(p.m)}</small></span></span>
      <span class="ivv-c-v"><b class="${v ? '' : 'def'}">${escapeHtml(line)}</b>${tag}</span>
      <button type="button" class="ivv-pbtn" data-play="${p.id}" data-pk="p:${p.id}">${this.pl('듣기')}</button>
      <button type="button" class="ivv-go" data-pick="${p.id}">바꾸기</button></li>`;
  },
  editor(pid){
    const p = this.P(pid), d = this.edit(pid), set = !!d.voice_id, off = d.enabled === false, live = set && !off, cv = this.vOf(d), cur = set ? this.voiceOf(d.voice_id) : null, f = this.f;
    const all = this.rec(pid), recs = all.slice(0, 5).map(x=>x.v);
    const used = {}; (this.isFace(pid) ? this.FACES : this.people()).forEach(x=>{ if(x.id !== pid){ const v = this.effVid(x.id); (used[v] = used[v] || []).push(x.n); } });
    const usedTag = v=>used[v.voice_id] ? `<em>${escapeHtml(used[v.voice_id].join('·'))} 사용 중</em>` : '';
    const pick = v=>{ const on = v.voice_id === d.voice_id; return `<button type="button" class="ivv-pick${on ? ' on' : ''}" data-voice="${escapeHtml(v.voice_id)}"${on ? ' aria-pressed="true"' : ''}>${on ? '✓ 선택됨' : '고르기'}</button>`; };
    let list = [];
    if(this.find){ list = all.map(x=>x.v).filter(v=>(!f.g || v.gender === f.g) && (!f.age || v.age === f.age) && (!f.q || (v.name + ' ' + (v.tone || '')).toLowerCase().includes(f.q.toLowerCase()))); }
    const shown = this.shown || 30, more = list.length - shown;
    const emos = ['smart'].concat(cur && cur.emotions && cur.emotions.length ? cur.emotions : ['normal']);
    const order = typeof TC_AGE !== 'undefined' ? Object.keys(TC_AGE) : [];
    const ages = [...new Set((this.catalog || []).map(v=>v.age).filter(Boolean))].sort((x, y)=>order.indexOf(x) - order.indexOf(y));
    const dup = this.dupOf(pid), ch = this.changed(pid);
    const nowMeta = live ? [this.meta(cv), `속도 ${(+d.tempo || 1).toFixed(2)}배`, `높낮이 ${d.pitch > 0 ? '+' : ''}${d.pitch || 0}`].filter(Boolean).join(' · ') : '';
    return `<section class="ivv-panel" aria-label="${escapeHtml(p.n)} 목소리 정하기">
      <header class="ivv-ph"><span class="ivv-av lg" style="background:${p.c}">${escapeHtml(StartFlow.ini(p))}</span>
        <div class="ivv-ph-t"><h3>${escapeHtml(p.n)}</h3><p>${escapeHtml(p.m)} · ${escapeHtml(p.q)}</p></div></header>
      <p class="ivv-sub ivv-facenote">${p.face ? '이 얼굴이 말할 때 쓰는 목소리예요. <b>목소리와 높낮이</b>만 여기서 정하고, 속도와 말투는 그 자리에 앉은 면접관의 설정을 따라요.' : '면접장 사진에서는 앉은 얼굴의 목소리로 읽어요(위 \'얼굴 3명 목소리\'). 이 면접관의 <b>속도와 말투</b>는 그대로 적용되고, 여기서 고른 목소리는 사진이 없는 화면에서 써요.'}</p>
      <div class="ivv-now${live ? ' set' : ''}">
        <div class="ivv-now-t"><span class="lbl">지금 목소리${ch ? ' <em>저장 전</em>' : ''}</span>
          <b>${live ? escapeHtml(cv.name) : escapeHtml(this.defName(pid))}</b>
          <small>${live ? escapeHtml(nowMeta) : escapeHtml([this.meta(this.vOf(this.eff(pid, null))), off ? '고른 목소리를 꺼 두어서 이 면접관의 기본 타입캐스트 목소리로 읽어요.' : '따로 고르지 않아 이 면접관의 기본 타입캐스트 목소리로 읽어요.'].filter(Boolean).join(' · '))}</small></div>
        <div class="ivv-now-b"><button type="button" class="ivv-pbtn" data-play="${pid}" data-pk="p:${pid}">${this.pl('들어 보기')}</button>${set ? '<button type="button" class="ivv-link" data-clear="1">기본 목소리로 되돌리기</button>' : ''}</div>
      </div>
      ${dup.length ? `<p class="ivv-warn">${escapeHtml(DocQ._j(dup.map(x=>this.P(x).n).join('·'), '과/와'))} 같은 목소리예요. 다대일 면접에서 누가 말하는지 헷갈릴 수 있어요. 다른 목소리를 고르거나 ③에서 높낮이·속도를 다르게 해 주세요.</p>` : ''}
      <div class="ivv-step">
        <h4><i>1</i>목소리 고르기 <small>▶로 샘플을 듣고, 마음에 들면 '고르기'</small></h4>
        <p class="ivv-lead">이 면접관에게 어울리는 목소리 ${recs.length}개</p>
        <div class="ivv-recs">${recs.map(v=>`<div class="ivv-rc${v.voice_id === d.voice_id ? ' on' : ''}">
          <div class="ivv-rc-t"><b>${escapeHtml(v.name)}</b><small>${escapeHtml(this.meta(v))}</small>${usedTag(v)}</div>
          <div class="ivv-rc-b"><button type="button" class="ivv-pbtn" data-sample="${escapeHtml(v.voice_id)}" data-pk="s:${escapeHtml(v.voice_id)}">${this.pl('샘플')}</button>${pick(v)}</div></div>`).join('') || '<p class="ivv-empty">목소리 목록이 없어요</p>'}</div>
        <button type="button" class="ivv-find-btn" data-find="1" aria-expanded="${this.find}">${this.find ? '다른 목소리 목록 접기 ▲' : `마음에 드는 게 없으면 다른 목소리 찾기 <small>(${all.length.toLocaleString()}개) ▼</small>`}</button>
        ${this.find ? `<div class="ivv-find">
          <div class="ivv-filter">
            <div class="ivv-seg" role="group" aria-label="성별">${[['', '전체'], ['male', '남성'], ['female', '여성']].map(([k, l])=>`<button type="button" data-fg="${k}" class="${f.g === k ? 'on' : ''}" aria-pressed="${f.g === k}">${l}</button>`).join('')}</div>
            <select data-f="age" aria-label="나이"><option value="">나이 전체</option>${ages.map(a=>`<option value="${escapeHtml(a)}"${f.age === a ? ' selected' : ''}>${escapeHtml((typeof TC_AGE !== 'undefined' && TC_AGE[a]) || a)}</option>`).join('')}</select>
            <input data-f="q" type="search" placeholder="이름·느낌 검색 (예: 아나운서)" value="${escapeHtml(f.q)}" aria-label="목소리 검색">
          </div>
          <p class="ivv-cnt">${list.length.toLocaleString()}개 · 어울리는 순</p>
          <ul class="ivv-list" aria-label="목소리 목록">${list.slice(0, shown).map(v=>`<li class="${v.voice_id === d.voice_id ? 'on' : ''}">
            <button type="button" class="ivv-li" data-sample="${escapeHtml(v.voice_id)}" data-pk="s:${escapeHtml(v.voice_id)}" aria-label="${escapeHtml(v.name)} 샘플 듣기"><i class="pi" aria-hidden="true"></i><span class="ivv-li-t"><b>${escapeHtml(v.name)}</b><small>${escapeHtml(this.meta(v))}</small></span>${usedTag(v)}</button>
            ${pick(v)}</li>`).join('') || '<li class="ivv-empty">조건에 맞는 목소리가 없어요</li>'}</ul>
          ${more > 0 ? `<button type="button" class="ivv-more-btn" data-more="1">${Math.min(30, more)}개 더 보기 <small>(남은 ${more.toLocaleString()}개)</small></button>` : ''}
        </div>` : ''}
        ${this.api ? '' : '<p class="ivv-note">예시 목록이에요. 타입캐스트가 연결되면 실제 목소리 목록(샘플 포함)으로 바뀌어요.</p>'}
      </div>
      <div class="ivv-step">
        <h4><i>2</i>들어 보기 <small>면접에서 이렇게 들려요</small></h4>
        <textarea id="ivv-line" rows="2" maxlength="160" aria-label="들어 볼 문장">${escapeHtml(IV_LINES[pid] || '')}</textarea>
        <div class="ivv-play">
          <button type="button" class="ivv-pbtn" data-try="question" data-pk="t:question">${this.pl('질문 말투')}</button>
          <button type="button" class="ivv-pbtn" data-try="followup" data-pk="t:followup">${this.pl('꼬리질문 말투')}</button>
          ${ch ? `<button type="button" class="ivv-pbtn hl" data-ba="1" data-pk="ba">${this.pl('바꾸기 전 → 후 비교')}</button>` : ''}
          <button type="button" class="ivv-pbtn" data-cmp="1" data-pk="cmp">${this.pl(dup.length ? '겹치는 면접관과 번갈아' : '다른 면접관과 번갈아')}</button></div>
        <p class="ivv-src" id="ivv-src">${this.api ? '타입캐스트로 만든 소리예요 (면접 때와 같은 소리). 같은 문장·설정은 다시 들어도 크레딧이 들지 않아요.' : '타입캐스트 연결 전이라 브라우저 임시 목소리로 들려요.'}${ch ? ' · 비교는 바꾸기 전 → 바꾼 뒤 순서로 들려요.' : ''}</p>
      </div>
      <details class="ivv-step ivv-adv"${this.advOpen ? ' open' : ''}>
        <summary><i>3</i>세부 조절 <small>선택 · 속도·높낮이·상황별 감정</small></summary>
        ${set ? `<div class="ivv-tune">
          <div class="ivv-row"><label for="ivv-tempo">속도 <b id="ivv-tempo-v">${(+d.tempo || 1).toFixed(2)}배</b></label><input id="ivv-tempo" type="range" min="0.8" max="1.3" step="0.05" value="${+d.tempo || 1}" data-t="tempo"></div>
          <div class="ivv-row"><label for="ivv-pitch">높낮이 <b id="ivv-pitch-v">${d.pitch > 0 ? '+' : ''}${d.pitch || 0}</b></label><input id="ivv-pitch" type="range" min="-6" max="6" step="1" value="${d.pitch || 0}" data-t="pitch"></div>
          <div class="ivv-row"><span class="lbl">상황별 감정</span><div class="ivv-emos">${IV_EMO_KIND.map(([k, l])=>`<label>${l}<select data-emo="${k}">${emos.map(e=>`<option value="${e}"${(d.emotions || {})[k] === e ? ' selected' : ''}>${escapeHtml(this.emoName(e))}</option>`).join('')}</select></label>`).join('')}</div></div>
          <div class="ivv-row"><label for="ivv-fb">타입캐스트가 안 될 때</label><select id="ivv-fb" data-t="fallback"><option value="browser"${d.fallback !== 'text' ? ' selected' : ''}>브라우저 목소리로 잠깐 읽기</option><option value="text"${d.fallback === 'text' ? ' selected' : ''}>소리 없이 글자로만</option></select></div>
          <label class="ivv-use"><input type="checkbox" data-t="enabled"${!off ? ' checked' : ''}> 고른 목소리 사용 (끄면 이 면접관의 기본 타입캐스트 목소리로 읽어요)</label>
        </div>` : '<p class="ivv-sub">①에서 목소리를 고르면 속도·높낮이·감정을 조절할 수 있어요. 기본 목소리는 면접관 성격에 맞춘 속도·높낮이로 읽어요.</p>'}
      </details>
    </section>`;
  },
  bar(ch){
    return ch.length ? `<div class="ivv-bar on" role="region" aria-label="저장">
      <div class="ivv-bar-t"><b>${escapeHtml(ch.map(p=>p.n).join(', '))}</b> · 저장 전 ${ch.length}명<small>저장하면 새로 시작하는 면접부터 이 목소리로 읽어요. 진행 중인 면접은 그대로예요.</small></div>
      <input type="text" id="ivv-note" maxlength="80" placeholder="바꾼 이유 (선택)" aria-label="바꾼 이유">
      <button type="button" class="ivv-pbtn" data-reset="1">되돌리기</button>
      <button type="button" class="ivv-save" data-save="1">저장하고 적용</button></div>` : '';
  },
  render(){
    const root = document.getElementById('ivv-root'); if(!root) return;
    const ppl = this.all(), per = this.people(); if(!this.sel || !this.P(this.sel)) this.sel = ppl[0] && ppl[0].id;
    const keep = this._painted === this.sel, sc = sel=>{ const e = document.querySelector('#ivv-dr-host ' + sel) || root.querySelector(sel); return keep && e ? e.scrollTop : 0; };
    const lsTop = sc('.ivv-list'), drE = document.querySelector('#ivv-dr-host .ivv-dr-b'), drTop = keep && drE ? drE.scrollTop : 0;
    const ch = ppl.filter(p=>this.changed(p.id)), dups = this.dups();
    const set = per.filter(p=>{ const c = this.cur(p.id); return c && c.voice_id && c.enabled !== false; }).length;
    const head = `<div class="ivv-side-h"><b>면접관 10명</b><button type="button" class="ivv-pbtn sm" data-allplay="1" data-pk="all">${this.pl('차례로 듣기')}</button></div>`;
    const i = ppl.findIndex(p=>p.id === this.sel), P = ppl[i];
    root.innerHTML = `
      <div class="admin-view-head"><div><h2>면접관 목소리</h2>
        <p>면접장 사진에서는 <b>얼굴마다 정한 목소리</b>로 읽고, 면접관 10명은 <b>질문 방식·속도·말투</b>로 구분돼요. 저장하면 <b>새로 시작하는 면접부터</b> 적용돼요.</p></div>
        <div class="beta-head-btns">${typeof School !== 'undefined' && School.isOn() ? '<button type="button" class="btn-manage" onclick="School.open(\'overview\')">← 현황</button>' : ''}</div></div>
      <div class="ivv-stat">
        <span class="ivv-api ${this.api ? 'ok' : 'off'}"><i></i>${this.api ? `타입캐스트 연결됨 <small>목소리 ${this.catalog.filter(v=>v.gender === 'male' || v.gender === 'female').length}개</small>` : `타입캐스트 연결 전 <small>${escapeHtml(this.apiWhy)}</small>`}</span>
        <span>따로 고른 목소리 <b>${set}/10명</b>${set < 10 ? ` <small>나머지는 면접관별 기본 타입캐스트 목소리</small>` : ''}</span>
        ${dups.length ? `<span class="warn">목소리 겹침 <b>${dups.length}쌍</b></span>` : ''}
      </div>
      ${this.loadErr ? `<p class="ivv-warn">설정 표를 읽지 못했어요: ${escapeHtml(this.loadErr)} (supabase/clone/009_interviewer_voices.sql 적용 확인)</p>` : ''}
      <div class="ivv-tbl ivv-faces"><div class="ivv-side-h"><b>얼굴 3명 목소리</b><small>면접장 사진 속 얼굴. 어떤 면접관이 앉든 이 목소리로 말해요</small></div><div class="ivv-thead"><span>얼굴</span><span>지금 목소리</span><span></span><span></span></div><ul class="ivv-people">${this.FACES.map(p=>this.row(p)).join('')}</ul></div>
      <div class="ivv-tbl">${head}<div class="ivv-thead"><span>면접관</span><span>사진 없는 화면의 목소리 · 속도·말투</span><span></span><span></span></div><ul class="ivv-people">${per.map(p=>this.row(p)).join('')}</ul></div>
      ${this.drawer ? '' : this.bar(ch)}
      <div class="ivv-more">
        <details class="ivv-sec"><summary>발음 사전 <small>${this.lex.length}개 · 기관 이름·영문 약어를 읽는 법</small></summary>
          <p class="ivv-sub">면접관이 읽을 때 왼쪽 말을 오른쪽처럼 읽어요. 예) LH → 엘에이치, KOTRA → 코트라. 모든 면접관에 똑같이 적용돼요.</p>
          <div class="ivv-lex">${this.lex.map((x, k)=>`<div class="ivv-lx"><span>${escapeHtml(x.t)}</span><i>→</i><span>${escapeHtml(x.s)}</span><button type="button" class="fl-del" data-lexdel="${k}">지우기</button></div>`).join('')}
            <div class="ivv-lx add"><input id="ivv-lx-t" maxlength="30" placeholder="쓰인 말 (예: LH)"><i>→</i><input id="ivv-lx-s" maxlength="40" placeholder="읽는 법 (예: 엘에이치)"><button type="button" class="ivv-pbtn" data-lexadd="1">추가</button></div></div>
          <div class="ivv-lx-acts"><button type="button" class="ivv-pbtn" data-lexsave="1">발음 사전 저장</button><button type="button" class="ivv-pbtn" data-lextry="1" data-pk="lex">${this.pl('사전 적용해서 듣기')}</button></div></details>
        <details class="ivv-sec"><summary>연결 상태·남은 일 <small>관리자 확인용</small></summary>${this.checklist()}</details>
      </div>
`;
    const drHtml = this.drawer && P ? `<div class="ivv-drawer" role="dialog" aria-modal="true" aria-label="${escapeHtml(P.n)} 목소리 정하기">
        <button type="button" class="ivv-dr-bg" data-close="1" aria-label="닫기"></button>
        <div class="ivv-dr">
          <div class="ivv-dr-h"><button type="button" class="ivv-pbtn sm" data-nav="-1">← 이전</button><b>${i + 1} / ${ppl.length}</b><button type="button" class="ivv-pbtn sm" data-nav="1">다음 →</button><button type="button" class="ivv-x" data-close="1" aria-label="닫기">✕</button></div>
          <div class="ivv-dr-b">${this.editor(this.sel)}</div>
          ${this.bar(ch) || '<div class="ivv-dr-f"><span>바뀐 것이 없어요</span><button type="button" class="ivv-save" data-close="1">닫기</button></div>'}
        </div></div>` : '';
    const host = this.host(); host.innerHTML = drHtml; document.documentElement.classList.toggle('ivv-dr-open', !!drHtml);
    this._painted = this.sel;
    const nl = root.querySelector('.ivv-list'); if(nl && lsTop) nl.scrollTop = lsTop;
    const db = host.querySelector('.ivv-dr-b'); if(db && drTop) db.scrollTop = drTop;
    const nl2 = host.querySelector('.ivv-list'); if(nl2 && lsTop) nl2.scrollTop = lsTop;
    this.bind(root); if(drHtml) this.bind(host); this.mark(this._pk);
  },
  host(){ let h = document.getElementById('ivv-dr-host'); if(!h){ h = document.createElement('div'); h.id = 'ivv-dr-host'; document.body.appendChild(h); } return h; },
  closeDrawer(){ const h = document.getElementById('ivv-dr-host'); this.drawer = false; if(h && h.innerHTML){ h.innerHTML = ''; document.documentElement.classList.remove('ivv-dr-open'); } },
  checklist(){
    const L = [
      ['ok', '면접관별 설정 저장·기록·되돌리기', '이 화면과 interviewer_voices·interviewer_voice_log 표. 저장하면 새 면접부터 적용'],
      ['ok', '진행 중인 면접 보호', '면접을 시작할 때 설정을 한 번 읽어 고정 → 중간에 바꿔도 그 면접은 같은 목소리'],
      ['ok', '목소리 겹침 검사', '두 면접관이 같은 목소리면 경고 (다대일 면접에서 누가 말하는지 헷갈림)'],
      ['ok', '모든 목소리는 타입캐스트', '따로 안 고른 면접관도 면접관마다 정해 둔 기본 타입캐스트 목소리로 읽음. OpenAI는 질문·꼬리질문 글만 만듦. 타입캐스트가 안 되거나 한도에 걸리면 브라우저 목소리(또는 글자만)로 잠깐 대신함'],
      ['ok', 'API 키는 서버에만', '클론 Supabase에 typecast-tts·speak-text 함수 배포, 키는 시크릿에 저장. 운영 프로젝트에는 배포하지 않음'],
      ['ok', '목소리 목록', '타입캐스트 실제 목록(성별·나이·무료 샘플)을 받아 와서 면접관마다 어울리는 순으로 보여 줌'],
      ['ok', '발음 사전', 'LH·KOTRA 같은 말 읽는 법. 목소리를 만들기 전에 같은 사전으로 바꿈'],
      ['todo', '면접관별 녹음본 보관', '자주 나오는 질문을 "면접관 + 목소리 버전"별로 미리 녹음해 두면 면접 중 지연과 크레딧이 줄어듦'],
      ['todo', '한 달 사용량·한도', '면접관 10명 × 학생 수만큼 즉석 문장이 늘어남 → 한도를 넘으면 기본 목소리로 자동 전환'],
      ['todo', '사용권 확인', '학교 납품·상업 이용이 되는 요금제인지, 목소리별 이용 조건을 계약서로 확인'],
    ];
    return `<ul class="ivv-check">${L.map(([st, t, d])=>`<li class="${st}"><i>${st === 'ok' ? '✓' : '○'}</i><div><b>${t}</b><small>${d}</small></div><span>${st === 'ok' ? '됨' : '남은 일'}</span></li>`).join('')}</ul>`;
  },
  bind(root){
    const q = (sel, fn)=>root.querySelectorAll(sel).forEach(fn), line = ()=>(document.getElementById('ivv-line') || {}).value || IV_LINES[this.sel];
    const go = id=>{ this.sel = id; this.shown = 30; this.find = false; this.stop(); this.render(); };
    q('[data-pick]', b=>b.onclick = ()=>{ this.drawer = true; go(b.dataset.pick); const x = document.querySelector('#ivv-dr-host .ivv-x'); if(x) x.focus(); });
    q('[data-close]', b=>b.onclick = ()=>{ this.drawer = false; this.stop(); this.render(); });
    q('[data-nav]', b=>b.onclick = ()=>{ const ppl = this.all(), i = ppl.findIndex(p=>p.id === this.sel); go(ppl[(i + +b.dataset.nav + ppl.length) % ppl.length].id); });
    if(!this._esc){ this._esc = e=>{ if(e.key === 'Escape' && this.drawer && document.querySelector('#ivv-dr-host .ivv-drawer')){ this.drawer = false; this.stop(); this.render(); } }; document.addEventListener('keydown', this._esc); }
    q('[data-play]', b=>b.onclick = ()=>{ const pid = b.dataset.play; this.toggle('p:' + pid, done=>this.play(pid, IV_LINES[pid], 'question', done)); });
    q('[data-sample]', b=>b.onclick = ()=>{ const id = b.dataset.sample; this.toggle('s:' + id, done=>this.sample(id, done)); });
    q('[data-voice]', b=>b.onclick = ()=>{ const v = this.voiceOf(b.dataset.voice), d = this.edit(this.sel), w = IV_WANT[this.sel] || {}; if(!v) return;
      const fresh = !d.voice_id; d.voice_id = v.voice_id; d.voice_name = v.name; d.voice_meta = { gender:v.gender, age:v.age }; d.provider = 'typecast'; d.enabled = true;
      const ok = e=>(['smart'].concat(v.emotions || [])).includes(e), pickE = (cur, want)=>(!fresh && ok(cur)) ? cur : ok(want) ? want : ok(cur) ? cur : 'normal';   // 처음 고를 때는 이 면접관에 어울리는 감정으로
      d.emotions = { question: pickE(d.emotions.question, w.emo), followup: pickE(d.emotions.followup, w.fu), press: pickE(d.emotions.press, 'toneup') };
      this.render(); });
    q('[data-find]', b=>b.onclick = ()=>{ this.find = !this.find; this.shown = 30; this.render(); });
    q('[data-fg]', b=>b.onclick = ()=>{ this.f.g = b.dataset.fg; this.shown = 30; this.render(); });
    q('[data-more]', b=>b.onclick = ()=>{ this.shown = (this.shown || 30) + 30; this.render(); });
    q('[data-clear]', b=>b.onclick = ()=>{ const d = this.edit(this.sel); d.voice_id = ''; d.voice_name = ''; d.voice_meta = {}; this.render(); });
    const adv = root.querySelector('.ivv-adv'); if(adv) adv.ontoggle = ()=>{ this.advOpen = adv.open; };
    q('[data-f]', el=>{ const k = el.dataset.f; const fn = ()=>{ this.f[k] = el.value; this.shown = 30; const pos = el.selectionStart; this.render(); const n = root.querySelector(`[data-f="${k}"]`); if(n && k === 'q'){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(_){} } };
      if(k === 'q') el.oninput = ()=>{ clearTimeout(this._ft); this._ft = setTimeout(fn, 250); }; else el.onchange = fn; });
    q('[data-t]', el=>{ const k = el.dataset.t, d = ()=>this.edit(this.sel);
      if(el.type === 'range') el.oninput = ()=>{ const v = k === 'tempo' ? +(+el.value).toFixed(2) : +el.value; d()[k] = v; const lab = document.getElementById('ivv-' + k + '-v'); if(lab) lab.textContent = k === 'tempo' ? v.toFixed(2) + '배' : (v > 0 ? '+' : '') + v; };
      el.onchange = ()=>{ d()[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value; this.render(); }; });
    q('[data-emo]', el=>el.onchange = ()=>{ const d = this.edit(this.sel); d.emotions = Object.assign({}, d.emotions, { [el.dataset.emo]: el.value }); this.render(); });
    q('[data-try]', b=>b.onclick = ()=>{ const k = b.dataset.try; this.toggle('t:' + k, done=>this.play(this.sel, k === 'followup' ? IV_FU_LINE : line(), k, done)); });
    q('[data-ba]', b=>b.onclick = ()=>this.toggle('ba', done=>{ const pid = this.sel, t = line(); this.chain([[pid, t, this.rows[pid] ? Object.assign({}, this.rows[pid]) : this.blank(pid)], [pid, t, this.edit(pid)]], done); }));
    q('[data-cmp]', b=>b.onclick = ()=>this.toggle('cmp', done=>{ const other = this.dupOf(this.sel)[0] || this.people().find(p=>p.id !== this.sel).id; this.chain([[this.sel, IV_LINES[this.sel]], [other, IV_LINES[other]]], done); }));
    q('[data-allplay]', b=>b.onclick = ()=>this.toggle('all', done=>this.chain(this.people().map(p=>[p.id, `${p.n}입니다. ` + IV_LINES[p.id].split(/(?<=[.?])\s/)[0]]), done)));
    q('[data-reset]', b=>b.onclick = ()=>{ this.draft = {}; this.render(); });
    q('[data-save]', b=>b.onclick = ()=>this.save());
    q('[data-lexadd]', b=>b.onclick = ()=>{ const t = document.getElementById('ivv-lx-t').value.trim(), sv = document.getElementById('ivv-lx-s').value.trim(); if(!t || !sv) return showToast('쓰인 말과 읽는 법을 모두 적어 주세요'); this.lex = this.lex.filter(x=>x.t !== t).concat([{ t, s: sv }]); this.render(); const d = root.querySelector('.ivv-sec'); if(d) d.open = true; });
    q('[data-lexdel]', b=>b.onclick = ()=>{ this.lex.splice(+b.dataset.lexdel, 1); this.render(); const d = root.querySelector('.ivv-sec'); if(d) d.open = true; });
    q('[data-lexsave]', b=>b.onclick = ()=>this.saveSetting('tts_lexicon', this.lex, '발음 사전을 저장했어요'));
    q('[data-lextry]', b=>b.onclick = ()=>this.toggle('lex', done=>{ const ex = this.lex.length ? this.lex.map(x=>x.t).join(', ') + ' 지원 동기를 말씀해 주세요.' : 'LH와 KOTRA 가운데 어디에 지원하셨나요?'; this.play(this.sel || 'hr', ex, 'question', done); }));
  },
  async saveSetting(key, value, msg){
    const { error } = await sb.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict:'key' });
    if(error){ showToast('저장하지 못했어요. ' + friendlyErr(error), 'warn'); return; }
    showToast(msg, 'ok'); if(key === 'tts_lexicon') this.lexMap = value.slice(); this.render();
  },
  async save(){
    const ids = this.all().filter(p=>this.changed(p.id)).map(p=>p.id); if(!ids.length) return; this.stop();
    const sound = ids.filter(x=>this.soundChanged(x));
    const rows = ids.map(pid=>{ const d = this.draft[pid]; return { persona_id: pid, provider: d.provider || 'typecast', voice_id: d.voice_id || '', voice_name: d.voice_name || '', voice_meta: d.voice_meta || {}, tempo: +d.tempo || 1, pitch: d.pitch || 0, emotions: d.emotions || {}, fallback: d.fallback || 'browser', enabled: d.enabled !== false }; });
    const note = (document.getElementById('ivv-note') || {}).value || '';
    const btn = document.querySelector('#ivv-root [data-save]'); if(btn){ btn.disabled = true; btn.textContent = '저장하는 중…'; }
    const { data, error } = await sb.rpc('set_interviewer_voices', { p_rows: rows, p_note: note });
    if(error){ if(btn){ btn.disabled = false; btn.textContent = '저장하고 적용'; } showToast('저장하지 못했어요. ' + friendlyErr(error), 'warn'); return; }
    this.draft = {}; showToast(`면접관 ${data || ids.length}명의 목소리를 저장했어요. 새 면접부터 적용돼요.`, 'ok');
    try{ Activity.log('iv_voice_save', { personas: ids, sound }); }catch(_){}
    await this.load();
  },
  /* ── 재생 (누르면 ■ 멈춤 표시, 다시 누르면 멈춤) ── */
  mark(key){ this._pk = key || null; document.querySelectorAll('#ivv-root [data-pk], #ivv-dr-host [data-pk]').forEach(el=>{ const on = !!key && el.dataset.pk === key; el.classList.toggle('playing', on); if(el.hasAttribute('aria-pressed') || on) el.setAttribute('aria-pressed', String(on)); }); },
  toggle(key, fn){ if(this._pk === key){ this.stop(); return; } this.stop(); this.mark(key); const my = this._seq; fn(()=>{ if(my === this._seq) this.mark(null); }); },
  spk(pid){ document.querySelectorAll('#ivv-root .ivv-p.spk').forEach(c=>c.classList.remove('spk')); if(pid){ const c = document.querySelector(`#ivv-root .ivv-p[data-pid="${pid}"]`); if(c) c.classList.add('spk'); } },
  stop(){ this._seq++; if(this._audio){ try{ this._audio.pause(); }catch(_){} this._audio = null; } try{ window.speechSynthesis.cancel(); }catch(_){} this.spk(null); this.mark(null); },
  play(pid, text, kind, done){ const d = this.cur(pid) || this.blank(pid); this.say(pid, text, kind, d, done, true); },
  sample(id, done){ const v = this.voiceOf(id); if(!v){ if(done) done(); return; }
    if(v.preview_url){ const my = this._seq; let fired = false; const fin = ()=>{ if(fired) return; fired = true; if(my === this._seq && done) done(); }; const a = new Audio(v.preview_url); this._audio = a; a.onended = fin; a.onerror = fin; a.play().catch(fin); return; }
    this.say(this.sel, IV_LINES[this.sel] || VS_SAMPLE_LINE, 'question', Object.assign({}, this.edit(this.sel), { voice_id:v.voice_id, enabled:true, voice_meta:{ gender:v.gender, age:v.age } }), done, true); },
  blobFor(key, mk){ let pr = this._cache.get(key); if(!pr){ pr = mk(); this._cache.set(key, pr); pr.catch(()=>this._cache.delete(key)); } return pr; },   // 같은 문장은 한 번만 만들기 (만드는 중이어도 같이 기다림)
  /** 미리 듣기: 고른 타입캐스트 목소리(안 골랐으면 그 면접관의 기본 타입캐스트 목소리) → 안 되면 브라우저 목소리. 같은 문장·설정은 다시 만들지 않음 */
  async say(pid, text, kind, setting, onDone, keep){
    if(!keep) this.stop(); const my = this._seq; let fired = false; const fin = ()=>{ if(fired) return; fired = true; if(my === this._seq && onDone) onDone(); };   // 끝남·오류가 함께 와도 한 번만
    const src = document.getElementById('ivv-src'), t = this.lexApply(text, this.lex);
    const playBlob = async blob=>{ if(my !== this._seq) return; const a = new Audio(URL.createObjectURL(blob)); this._audio = a; a.onended = fin; a.onerror = fin; await a.play(); };
    const st = pid ? this.eff(pid, setting) : setting;
    if(this.api && st && st.voice_id && !/^sample-/.test(st.voice_id)){
      const e = st.emotions || {}, eng = { provider:'typecast', tc:{ voice_id:st.voice_id, tempo:+st.tempo || 1, pitch:st.pitch || 0, emotion: this.tcEmo(e[kind] || e.question || 'normal') } };
      const key = JSON.stringify(eng) + '|' + t;
      try{ await playBlob(await this.blobFor(key, ()=>fetchSpeechBlob(t, 'onyx', 1, 'gpt-4o-mini-tts', '', eng, { purpose:'admin_test' }))); return; }
      catch(err){ if(src) src.textContent = '타입캐스트로 만들지 못해 브라우저 목소리로 들려 드려요: ' + (err.message || err); }
    }
    if(my !== this._seq) return;
    this.speakBrowser(t, fin, pid, kind, st);
  },
  /** 여러 문장을 차례로: [면접관, 문장, (설정)] */
  chain(list, done){ const my = this._seq; const next = i=>{ if(my !== this._seq) return; if(i >= list.length){ this.spk(null); if(done) done(); return; }
    const [pid, t, st] = list[i]; this.spk(pid); this.say(pid, t, 'question', st || this.cur(pid) || this.blank(pid), ()=>setTimeout(()=>next(i + 1), 300), true); };
    next(0); },
};
