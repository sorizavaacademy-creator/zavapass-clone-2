// ZAVAPASS 앱 코드 17/17 — 몰입형 면접 화면 · 영상 면접관(Imv) · 면접 녹화
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* 2026-11-11 몰입형 면접 화면 (실전 모드) — 11/11 회의: "면접관 중심 화면, 참고 정보에 기대지 않게"
   · 기존 면접 화면(#screen-interview)은 뒤에서 그대로 돌아가고(꼬리질문·채점·저장·표정 분석 그대로), 그 위에 면접장 화면(#imv)을 덮음
   · 연습 모드(state.timedMode === 'free')는 기존 화면 그대로
   · 면접관 표현: IMV_INTERVIEWERS (질문별 립싱크 영상 questionVideos가 있으면 영상, 없으면 TTS + 그림 + 말하는 효과)
   · 녹화: 면접 전체를 MediaRecorder로 이 기기 안(Blob)에만 저장 · 질문마다 시작 시각 기록 → 결과 화면 맨 위 '면접 복기'
   · 서버 저장은 하지 않음 (ImvRec.upload — 개인정보 검토 뒤 구현) */

/* 면접관 데이터 — 나중에 립싱크 영상을 넣을 곳
   idleImage: 대기 그림 주소(비우면 자리표시용 그림), speakingAnimation: 'glow'(음성 크기에 반응하는 발광·미세한 움직임)
   questionVideos: { 질문ID: 영상 주소 } — 질문ID는 면접 DB 질문 번호(qb.qid). 'greeting'(첫인사)·'closing'(끝인사) 키도 쓸 수 있음
   같은 형식의 imv-media.json(맨 위 폴더) 이 있으면 시작할 때 읽어서 덮어씀 (코드 수정 없이 파일만 올리면 됨) */
const IMV_INTERVIEWERS = {
  hr:     { id:'hr',     name:'인사팀장',       gender:'female', role:'인사팀장',   idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  lead:   { id:'lead',   name:'현업 팀장',      gender:'male',   role:'현업 팀장',  idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  exec:   { id:'exec',   name:'임원',           gender:'male',   role:'임원',       idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  senior: { id:'senior', name:'입사 선배',      gender:'female', role:'입사 선배',  idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  press:  { id:'press',  name:'압박형 면접관',  gender:'male',   role:'면접관',     idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  data:   { id:'data',   name:'데이터형 면접관', gender:'female', role:'면접관',    idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  value:  { id:'value',  name:'인재상 검증형',  gender:'female', role:'면접관',     idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  logic:  { id:'logic',  name:'논리 검증형',    gender:'male',   role:'면접관',     idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  quiet:  { id:'quiet',  name:'무반응형 면접관', gender:'male',  role:'면접관',     idleImage:'', speakingAnimation:'glow', questionVideos:{} },
  ethics: { id:'ethics', name:'공공·청렴형',    gender:'female', role:'면접관',     idleImage:'', speakingAnimation:'glow', questionVideos:{} },
};
const IMV_MEDIA_URL = 'imv-media.json';   // 사진·영상 파일은 맨 위 폴더에 둠 (클라우드플레어는 하위 폴더 파일을 올리지 않음)
const IMV_THEME = 'bright';
/* 면접장 사진 (AI로 만든 예시 · 실제 인물 아님). 3명 사진 하나에서 1·2명용을 잘라 씀 — 바꾸려면 같은 이름 파일만 교체
   사진 속 자리(col): 0 왼쪽 여성 · 1 가운데 진행 · 2 오른쪽. x = 그 사람의 가로 위치(%) */
const IMV_PHOTOS = {
  '3':  { src: 'imv-panel3.jpg?v=18d',  x: { 0: 18, 1: 50, 2: 83 }, sw: 24 },
  '2a': { src: 'imv-panel2a.jpg?v=18d', x: { 0: 26, 1: 74 }, sw: 32 },
  '2b': { src: 'imv-panel2b.jpg?v=18d', x: { 1: 27, 2: 75 }, sw: 32 },
  '1f': { src: 'imv-panel1f.jpg?v=18d', x: { 0: 44 }, sw: 0 },   // 2026-11-18 덜 가깝게 다시 자름 (얼굴이 가운데보다 조금 왼쪽)
  '1m': { src: 'imv-panel1m.jpg?v=18d', x: { 1: 50 }, sw: 0 },
};
const IMV_PANEL3 = IMV_PHOTOS['3'].src;
function imvPreload(pids){   // 2026-11-18d 고른 면접관 구성의 사진·영상만 미리 받음 (영상을 풀HD로 올리면서 다섯 구성을 다 받으면 약 30MB라 느린 인터넷에서 부담)
  // 2026-11-18f pids = 새 준비 화면에서 지금 고른 면접관 (고르자마자 받기 시작해 면접장에 들어가기 전에 다 받게)
  let lay = ''; try{ let ids = ScriptDemo.on() ? ScriptDemo.people.slice() : Array.isArray(pids) && pids.length ? pids.slice() : IvPanel.people().map(x=>x.id); if(!ids.length) ids = ['hr', 'lead']; lay = Imv.layoutFor(ids.slice(0, 3).map(id=>Imv.P(id))).layout; }catch(_){}
  try{ AiTopic.load(); }catch(_){}   // 2026-11-18e AI 관련 질문 목록 미리 읽기
  imvPreload.seen = imvPreload.seen || {}; if(imvPreload.seen[lay || '*']) return; imvPreload.seen[lay || '*'] = true;
  (lay && IMV_PHOTOS[lay] ? [IMV_PHOTOS[lay]] : Object.values(IMV_PHOTOS)).forEach(L=>{ try{ const i = new Image(); i.src = L.src; }catch(_){} }); try{ ImvLoop.warm(lay); }catch(_){} }   // 준비 창에서 미리 받아 둠 (입장 때 회색 화면 방지)   // 'bright' = 밝은 실제 면접실 (기본) · 'dark' = 어두운 몰입형

/* 2026-11-17 립싱크 입 모양 순서표 (글자 → 입 모양)
   면접관이 할 말(질문·꼬리질문 글자)은 목소리를 만들기 전에 이미 정해져 있으므로, 한글 한 글자씩 모음·자음으로 나눠 입 모양을 정함.
   ㅏ·ㅑ 크게 벌림 / ㅓ·ㅔ·ㅐ 중간 / ㅗ·ㅛ·ㅜ·ㅠ 오므림 / ㅣ·ㅡ 옆으로 좁게 / 첫소리·받침 ㅁ·ㅂ·ㅍ 입술 붙임 / 쉼표·마침표는 닫음.
   시간: 타입캐스트(오디오)는 재생 위치·전체 길이에 맞춰 늘이고 줄이며, 브라우저 기본 목소리는 읽는 속도로 어림하고 단어 신호(boundary)가 오면 그 자리로 다시 맞춤.
   질문 순서·내용과 상관없이 어떤 문장이든 그대로 동작. 소리 분석이 되면 소리가 쉬는 구간에는 입을 닫음 */
const ImvLip = {
  items: null, units: 0, el: null, rate: 1, t0: 0, shift: 0, on: false, endAt: 0,
  SH: { A: { o: 1, w: 0.12, r: 0 }, E: { o: 0.66, w: 0.32, r: 0 }, EO: { o: 0.72, w: 0, r: 0.22 }, O: { o: 0.55, w: 0, r: 0.85 }, U: { o: 0.32, w: 0, r: 1 }, I: { o: 0.3, w: 0.75, r: 0 }, EU: { o: 0.22, w: 0.5, r: 0 } },
  VOW: ['A','E','A','E','EO','E','EO','E','O','OA','OE','OE','O','U','UE','UE','UI','U','EU','I','I'],
  build(text){
    const out = []; let u = 0; const T = String(text || '');
    const push = (it, d)=>{ it.s = u; it.d = d; it.i = it.i == null ? -1 : it.i; out.push(it); u += d; };
    for(let i = 0; i < T.length; i++){
      const ch = T[i], c = ch.charCodeAt(0);
      if(c >= 0xAC00 && c <= 0xD7A3){
        const k = c - 0xAC00, cho = Math.floor(k / 588), jung = Math.floor((k % 588) / 28), jong = k % 28;
        push({ i, v: this.VOW[jung], b0: [6, 7, 8, 17].includes(cho), b1: [16, 17, 18, 11, 14].includes(jong), ng: jong === 21, jong: jong > 0 }, jong ? 1.18 : 1);
      } else if(/[.?!。]/.test(ch)) push({ i, pause: true }, 2.2);
      else if(/[,·;:…]/.test(ch)) push({ i, pause: true }, 1.4);
      else if(/\s/.test(ch)){ if(out.length && !out[out.length - 1].pause) push({ i, pause: true, soft: true }, 0.3); }
      else if(/[0-9]/.test(ch)) push({ i, v: 'E' }, 1.4);
      else if(/[A-Za-z]/.test(ch)) push({ i, v: /[aeiouAEIOU]/.test(ch) ? 'A' : 'E' }, 0.75);
    }
    return { items: out, units: u };
  },
  /** 말하기 시작: el = 재생할 Audio(타입캐스트·저장된 음성), 없으면 브라우저 기본 목소리 */
  begin(text, el, rate){
    const b = this.build(text); this.items = b.items; this.units = Math.max(1, b.units); this.el = el || null; this.rate = rate || 1; this.shift = 0; this.on = true; this.t0 = performance.now() / 1000; this.endAt = 0;
    if(el){ const off = ()=>{ if(this.el === el) this.end(); }; el.addEventListener('ended', off, { once: true }); el.addEventListener('pause', ()=>{ if(this.el === el && el.ended) this.end(); }); }
  },
  /** 브라우저 기본 목소리가 실제로 읽기 시작한 순간 */
  started(){ if(this.on && !this.el){ this.t0 = performance.now() / 1000; this.shift = 0; } },
  /** 브라우저 단어 신호: 지금 읽는 글자 위치로 다시 맞춤 */
  boundary(ci){ if(!this.on || this.el || !this.items) return; const it = this.items.find(x=>x.i >= ci); if(!it) return; const now = performance.now() / 1000 - this.t0; this.shift = it.s * this.unitSec() - now; },
  end(){ this.on = false; this.items = null; this.el = null; },
  unitSec(){
    const el = this.el;
    if(el && isFinite(el.duration) && el.duration > 0.3) return Math.max(0.05, (el.duration - 0.12) / this.units);
    return 1 / (6.1 * (this.rate || 1));
  },
  /** 지금 입 모양 { o: 벌림 0~1, w: 옆으로 0~1, r: 오므림 0~1 } — 말하는 중이 아니면 null */
  sample(){
    this._it = null; if(!this.on || !this.items) return null;
    const el = this.el; let t;
    if(el){ if(el.paused && !el.currentTime) return { o: 0, w: 0, r: 0 }; t = el.currentTime - 0.04; }
    else t = performance.now() / 1000 - this.t0 + this.shift;
    const us = this.unitSec(), x = t / us;
    if(x < 0) return { o: 0, w: 0, r: 0 };
    if(x > this.units + 0.5){ if(!el) this.end(); return { o: 0, w: 0, r: 0 }; }
    let lo = 0, hi = this.items.length - 1, k = 0;
    while(lo <= hi){ const m = (lo + hi) >> 1; if(this.items[m].s <= x){ k = m; lo = m + 1; } else hi = m - 1; }
    const it = this.items[k]; this._it = it; if(!it || it.pause) return { o: 0, w: 0, r: 0 };
    const p = Math.max(0, Math.min(1, (x - it.s) / it.d)); this._p = p; const S = this.SH, ss = (a, b, v)=>{ const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
    let sh;
    if(it.v === 'OA' || it.v === 'OE' || it.v === 'UE' || it.v === 'UI'){ const a = S[it.v[0] === 'O' ? 'O' : 'U'], b = S[it.v === 'OA' ? 'A' : it.v === 'UI' ? 'I' : 'E'], m = ss(0.15, 0.55, p); sh = { o: a.o + (b.o - a.o) * m, w: a.w + (b.w - a.w) * m, r: a.r + (b.r - a.r) * m }; }
    else sh = S[it.v] || S.E;
    let o = sh.o * ss(0.02, 0.32, p) * (1 - 0.3 * ss(0.68, 1, p));
    if(it.b0) o *= ss(0.18, 0.4, p);                 // ㅁ·ㅂ·ㅍ로 시작: 입술을 붙였다 뗌
    if(it.b1) o *= 1 - ss(0.62, 0.88, p);            // 받침 ㅁ·ㅂ: 끝에서 입을 다묾
    else if(it.jong && !it.ng) o *= 1 - 0.35 * ss(0.7, 1, p);
    return { o, w: sh.w, r: sh.r };
  },
  /** 지금 보여 줄 입 그림 이름: X 닫힘 · A 아 · E 어/에 · O 오 · U 우 · I 이 */
  viseme(){
    const s = this.sample(); if(!s) return 'X';
    const it = this._it; if(!it || it.pause || s.o < 0.14) return 'X';
    const v = it.v, p = this._p || 0;
    if(v === 'OA') return p < 0.4 ? 'O' : 'A'; if(v === 'OE') return p < 0.4 ? 'O' : 'E'; if(v === 'UE') return p < 0.4 ? 'U' : 'E'; if(v === 'UI') return p < 0.4 ? 'U' : 'I';
    return v === 'A' ? 'A' : v === 'O' ? 'O' : v === 'U' ? 'U' : (v === 'I' || v === 'EU') ? 'I' : 'E';
  },
};
/* 2026-11-17 면접관 입 그림 (한 번 만들어 둔 입 모양 사진을 글자에 맞춰 바꿔 끼움 · 면접 중 추가 비용 없음)
   - imv-visemes.json: 사진 속 자리(예 '2a_1')마다 입 부분 상자 위치(사진 크기 대비 %)와 입 모양 6장(X 닫힘·A·E·O·U·I)
   - 그 파일이 없으면 아무것도 하지 않음(지금처럼 정지 사진). 말하는 면접관만, 말하는 동안만 보임 */
const ImvMouth = {
  man: null, loading: null, el: null, seat: '', cur: '', raf: 0, imv: null, quiet: 0, last: 0,
  base(){ return (typeof window !== 'undefined' && window.IMV_VIS_BASE) || ''; },
  load(){ if(!this.loading) this.loading = fetch(this.base() + 'imv-visemes.json', { cache: 'no-cache' }).then(r=>r.ok ? r.json() : null).catch(()=>null).then(m=>{ this.man = m && m.seats ? m : null; return this.man; }); return this.loading; },
  sync(imv, c){
    this.imv = imv; const host = imv.el && imv.el.querySelector('#imv-photo-img'); if(!host) return;
    if(!this.man){ this.load().then(m=>{ if(m && this.imv === imv) this.sync(imv, c); }); return; }
    const seat = imv.mode === 'photo' ? imv.layout + '_' + c : '', S = this.man.seats[seat];
    if(!this.el){ this.el = document.createElement('div'); this.el.className = 'imv-mp'; this.el.setAttribute('aria-hidden', 'true'); (this.man.visemes || ['X','A','E','O','U','I']).forEach(v=>{ const i = document.createElement('img'); i.alt = ''; i.dataset.v = v; i.decoding = 'async'; this.el.appendChild(i); }); }
    if(this.el.parentNode !== host) host.appendChild(this.el);
    if(!S){ this.el.hidden = true; this.seat = ''; return; }
    this.el.hidden = false;
    if(this.seat !== seat){ this.seat = seat; this.cur = ''; this.el.querySelectorAll('img').forEach(i=>{ i.src = this.base() + S.img[i.dataset.v]; i.classList.remove('on'); });
      Object.keys(this.man.seats).filter(k=>k.indexOf(imv.layout + '_') === 0).forEach(k=>Object.values(this.man.seats[k].img).forEach(f=>{ const im = new Image(); im.src = this.base() + f; })); }
    this.place(); this.start();
  },
  /** 사진이 화면에 놓인 자리(background-size:cover + background-position)를 따라 상자를 놓음 */
  place(){
    const imv = this.imv, S = this.man && this.man.seats[this.seat], host = this.el && this.el.parentNode; if(!imv || !S || !host) return;
    const A = imv.layout === '3' ? 1535 / 863 : 16 / 9, w = host.clientWidth || 1, h = host.clientHeight || 1, I = Math.max(w, h * A), Ih = I / A;
    const bp = String(host.style.backgroundPosition || '50% 42%').split(/\s+/), px = (parseFloat(bp[0]) || 50) / 100, py = (parseFloat(bp[1] || '42') || 42) / 100;
    const ox = (w - I) * px, oy = (h - Ih) * py, b = S.box;
    Object.assign(this.el.style, { left: (ox + b[0] / 100 * I).toFixed(1) + 'px', top: (oy + b[1] / 100 * Ih).toFixed(1) + 'px', width: (b[2] / 100 * I).toFixed(1) + 'px', height: (b[3] / 100 * Ih).toFixed(1) + 'px' });
  },
  start(){ if(this.raf) return; const loop = ts=>{ this.raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (ts - (this.last || ts)) / 1000); this.last = ts; this.tick(dt); }; this.raf = requestAnimationFrame(loop); },
  stop(){ if(this.raf) cancelAnimationFrame(this.raf); this.raf = 0; if(this.el) this.el.classList.remove('talk'); },
  tick(dt){
    const imv = this.imv; if(!imv || !imv.active || !this.el || this.el.hidden){ if(imv && !imv.active) this.stop(); return; }
    const talking = imv.phaseCls === 'speaking' && typeof ImvLip !== 'undefined' && ImvLip.on;
    this.el.classList.toggle('talk', talking);
    let v = talking ? ImvLip.viseme() : 'X';
    // 타입캐스트 소리를 분석할 수 있으면 소리가 끊긴 순간에는 입을 닫음
    try{ if(talking && ImvLip.el && Persona.analyzable && Persona.analyser){ const tb = this._tb || (this._tb = new Uint8Array(Persona.analyser.fftSize)); Persona.analyser.getByteTimeDomainData(tb); let q = 0; for(let i = 0; i < tb.length; i++){ const x = (tb[i] - 128) / 128; q += x * x; } const rms = Math.sqrt(q / tb.length); this.quiet = rms < 0.012 ? this.quiet + dt : 0; if(this.quiet > 0.09) v = 'X'; } }catch(_){}
    if(v !== this.cur){ this.cur = v; this.el.querySelectorAll('img').forEach(i=>i.classList.toggle('on', i.dataset.v === v)); }
  },
};
/* 2026-11-17 면접관 영상 (말할 때는 말하는 영상, 들을 때는 듣는 영상을 되풀이해 보여 줌)
   - imv-media.json 의 loops: { "2a": { "idle": "듣는 영상.mp4", "talk": { "0": "왼쪽이 말하는 영상.mp4", "1": "오른쪽이 말하는 영상.mp4" } } }
     · 바깥 키 = 사진 구성(IMV_PHOTOS 의 '3'·'2a'·'2b'·'1f'·'1m'), talk 의 키 = 사진 속 자리(col)
     · 영상은 그 구성의 사진과 같은 크기·구도(첫 장면 = 끝 장면 = 사진), 소리 없이, 맨 위 폴더에 둠
   - 영상이 없거나 못 불러오면 아무것도 하지 않음(지금처럼 사진). 영상이 준비된 뒤에만 사진 위에 겹쳐 보임
   - 말하는 영상은 목소리가 실제로 나오는 동안만 (목소리를 만드는 동안에는 듣는 영상) */
const ImvLoop = {
  imv: null, host: null, box: null, key: '', vids: null, cur: '', timer: 0, talkAt: 0, _sync: null,
  NOTE: '면접관 영상은 AI로 만든 예시예요. 입 모양은 실제 말소리와 꼭 맞지 않을 수 있어요.', note0: '',
  cfg(imv){ const m = imv.media && imv.media.loops; const C = m && imv.mode === 'photo' ? m[imv.layout] : null; return C && C.idle ? C : null; },
  /** 준비 창에서 미리 받아 둠 (입장하자마자 영상이 보이게) */
  warm(lay){ try{ Imv.loadMedia().then(m=>{ const L = m && m.loops; if(!L) return; const key = lay && L[lay] ? lay : '*'; this._warm = this._warm || {}; if(this._warm[key] || this._warm['*']) return; this._warm[key] = true;
      (key === '*' ? Object.values(L) : [L[key]]).forEach(C=>{
        // 2026-11-18f 처음 말할 때 쓰는 순서로 받음: 듣는 영상 → 시작 멘트 영상·소리 → 말하는 영상 → 끝 멘트
        const sy = Array.isArray(C.sync) ? C.sync : [];
        (sy.some(x=>x.own) ? [C.idle].concat(sy.map(x=>x.video), Object.values(C.talk || {})) : [C.idle].concat(sy.slice(0, 1).map(x=>x.video), Object.values(C.talk || {}), sy.slice(1).map(x=>x.video))).filter(Boolean).forEach(u=>{ try{ this.grab(this.one(u)); }catch(_){} });
        sy.map(x=>x.audio).filter(Boolean).forEach(u=>{ try{ fetch(u).catch(()=>{}); }catch(_){} }); }); }); }catch(_){} },   // 2026-11-18d 고른 구성만 (시작·끝 멘트 영상도 함께)
  /* 2026-11-18f 영상 파일을 통째로 받아 기기 안 주소(blob)로 재생함.
     예전에는 영상 주소를 그대로 재생해서 ① 인터넷이 느리면 인사말이 시작된 뒤에야 영상이 준비돼 말하는 도중에 화면이 바뀌고(입 모양 어긋남)
     ② 말하는 영상이 처음 나올 때마다 인터넷에서 나머지를 다시 받아 멈칫했음. 통째로 받아 두면 재생 중에는 인터넷을 쓰지 않음 */
  blob: {}, _bp: {}, waitedMs: 0,
  /** 여러 형식 가운데 이 기기에서 재생할 주소 하나 */
  one(u){ if(!Array.isArray(u)) return u; if(this._mp4 == null){ let ok = false; try{ ok = !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001F"'); }catch(_){} this._mp4 = ok; }
    return (this._mp4 ? u.find(x=>!/\.webm(\?|$)/.test(x)) : u.find(x=>/\.webm(\?|$)/.test(x))) || u[0]; },
  /** 한 번에 하나씩, 부른 순서대로 받음 (인터넷이 느릴 때 먼저 필요한 영상이 먼저 끝나게). 같은 주소는 한 번만 */
  grab(u){ if(!u) return Promise.resolve(''); if(this._bp[u]) return this._bp[u];
    // 2026-12-02 받기가 멈추면(응답 없음) 30초 뒤 포기: 예전엔 한 파일이 멈추면 줄 선 다음 영상들도 영영 못 받아 면접 내내 사진만 보였음
    const run = ()=>{ const ac = window.AbortController ? new AbortController() : null, to = ac ? setTimeout(()=>ac.abort(), 30000) : 0;
      return fetch(u, ac ? { signal: ac.signal } : undefined).then(r=>{ if(!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).finally(()=>clearTimeout(to))
      .then(b=>{ const t = /\.webm(\?|$)/.test(u) ? 'video/webm' : 'video/mp4'; this.blob[u] = URL.createObjectURL(/^video\//.test(b.type || '') ? b : new Blob([b], { type: t })); return this.blob[u]; })
      .catch(e=>{ console.warn('[면접관 영상 받기 실패]', u, e && e.message); delete this._bp[u]; return ''; }); };
    this._bp[u] = (this._tail || Promise.resolve()).then(run); this._tail = this._bp[u].catch(()=>{});
    return this._bp[u]; },
  /** 2026-11-20a 말하는 사람 자리만 보이게 하는 가림막 (imv-media.json 의 cut = 자리 사이 경계, 화면 너비 비율). 한 명 구성은 가림막 없음
      말하는 영상은 이 가림막을 씌워 듣는 영상 위에 겹침 → 바꿔 끼울 때 다른 면접관은 움직이지 않고 말하는 사람 자리만 바뀜 */
  maskFor(C, seat){ const cut = Array.isArray(C && C.cut) ? C.cut : []; const seats = Object.keys((C && C.talk) || {}); const i = seats.indexOf(String(seat)); if(!cut.length || i < 0) return '';
    const f = 0.015, lo = i > 0 ? cut[i - 1] : null, hi = i < cut.length ? cut[i] : null, p = x=>Math.max(0, Math.min(1, x)).toFixed(4), st = [];
    if(lo == null) st.push([0, 1]); else st.push([0, 0], [lo - f, 0], [lo + f, 1]);
    if(hi == null) st.push([1, 1]); else st.push([hi - f, 1], [hi + f, 0], [1, 0]);
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'><defs><linearGradient id='g' x1='0' x2='1' y1='0' y2='0'>" + st.map(([o, a])=>"<stop offset='" + p(o) + "' stop-color='#fff' stop-opacity='" + a + "'/>").join('') + "</linearGradient></defs><rect width='1600' height='900' fill='url(#g)'/></svg>";
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'; },
  okNow(k){ const v = this.vids && this.vids[k]; return !!v && !v.dataset.bad && (v.dataset.ok === '1' || v.readyState >= 3); },
  /** 처음 말을 시작하기 전에 필요한 영상이 준비될 때까지 잠깐 기다림 (최대 ms). 영상을 못 쓰는 기기·실패한 영상은 기다리지 않음 */
  async waitReady(keys, ms){ const t0 = Date.now();
    const done = k=>{ const v = this.vids && this.vids[k]; return !v || !!v.dataset.bad || v.dataset.ok === '1' || v.readyState >= 3; };
    while(Date.now() - t0 < ms){ if(!this.vids || !Imv.active || keys.every(done)) break; await new Promise(r=>setTimeout(r, 120)); }
    this.waitedMs = Date.now() - t0; return !!this.vids && keys.every(k=>this.okNow(k)); },
  /* 2026-11-24j 끊김 방지(방송사고 방지) — 면접관은 늘 움직임(사진·멈춤 화면 없음):
     · 말하는 사람만 보이게 하던 가림막(마스크) 없이 두 사람이 다 나오는 영상을 통째로 바꿔 틀고, 바꾼 뒤에는 아래 깔린 듣는 영상을 숨기고 멈춰 화면에 영상 1개만 그림 (큰 화면 부담 절반)
     · 그래도 이 기기에서 프레임을 놓치면(2초마다 재서 8% 넘게 두 번, 또는 25% 넘게 한 번) '가벼운 모드': 말하는 영상으로 바꾸지 않고 듣는 영상(숨쉬고 눈 깜빡임) 하나만 계속 틀어 끊김을 막음. 누가 말하는지는 이름표·자막으로 보임
     · 한 번 가벼운 모드가 된 기기는 3일 동안 처음부터 가벼운 모드. 주소에 ?lite=1 이면 처음부터 가벼운 모드, ?lite=0 이면 기억을 지우고 보통 모드 */
  lite: false, _li: false, _gAt: 0, _gPrev: null, _gHit: [],
  liteInit(){ if(this._li) return; this._li = true;   // 2026-11-24k 기기에 '가벼운 모드' 기억을 남기지 않음(전에 남긴 기억도 지움). 주소에 ?lite=1 일 때만 처음부터 가벼운 모드
    try{ localStorage.removeItem('zv_imv_lite'); }catch(_){}
    try{ this.lite = /[?&]lite=1\b/.test(location.search || ''); }catch(_){ this.lite = false; } },
  frameSum(){ let d = 0, t = 0; try{ Object.values(this.vids || {}).forEach(v=>{ const q = v.getVideoPlaybackQuality && v.getVideoPlaybackQuality(); if(q){ d += q.droppedVideoFrames; t += q.totalVideoFrames; } }); }catch(_){} return [d, t]; },
  guard(){ const now = performance.now(); if(this.lite || now - this._gAt < 2000) return; this._gAt = now;
    if(!this._gT0) this._gT0 = now; if(now - this._gT0 < 8000){ this._gPrev = this.frameSum(); return; }   // 2026-11-24k 시작 8초는 보지 않음 (영상을 처음 여는 순간의 잠깐 버벅임으로 바뀌지 않게)
    const cur = this.frameSum(), p = this._gPrev; this._gPrev = cur; if(!p || document.visibilityState !== 'visible') return;
    const d = cur[0] - p[0], t = cur[1] - p[1]; if(t < 20) return;
    const r = d / t; this._gHit.push(r > 0.12 && d >= 6 ? 1 : 0); if(this._gHit.length > 4) this._gHit.shift();
    if((r > 0.35 && d >= 15) || this._gHit.reduce((a, b)=>a + b, 0) >= 3) this.degrade(r); },   // 2초 구간 4번 중 3번 12% 넘게 끊기거나, 한 번에 35% 넘게 끊길 때만
  degrade(rate){ if(this.lite) return; this.lite = true;
    try{ Activity.log('imv_lite', { rate: Math.round(rate * 1000) / 10, px: [innerWidth, innerHeight, +(devicePixelRatio || 1).toFixed(2)], cpu: navigator.hardwareConcurrency || 0, layout: this.imv && this.imv.layout }); }catch(_){}
    try{ this.pick(); }catch(_){} },
  /** 2026-11-24j 화면에 영상 1개만: 말하는 영상이 다 나타난 뒤 아래 듣는 영상을 숨기고 멈춤. 듣는 영상으로 돌아올 때는 먼저 다시 보이고 재생 */
  /** 2026-11-24k 보통 화면(실제 픽셀 300만 이하, 1920×1080·배율 125%까지)이면 true → 말하는 사람 자리만 바꾸는 가림막을 씀. 4K처럼 큰 화면은 끊김 방지를 위해 가림막 없이 */
  smallScreen(){ try{ const d = window.devicePixelRatio || 1; return innerWidth * d * innerHeight * d <= 3.0e6; }catch(_){ return true; } },
  oneLayer(want){ const iv = this.vids && this.vids.idle; if(!iv) return; clearTimeout(this._olT);
    if(want && want !== 'idle'){ const v = this.vids[want]; if(v && v.classList.contains('lv-mask')){ if(iv.style.visibility) iv.style.visibility = ''; if(iv.paused){ try{ const p = iv.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} } return; }   // 가림막 영상은 말하는 사람 자리만 덮으므로 듣는 영상이 계속 보여야 함
      // 2026-12-03 말 시작 0.65초 뒤가 듣는 영상의 고개 끄덕임과 겹치면 고개 숙인 채로 멈춰서, 말이 끝나 돌아올 때 얼굴이 60화소 툭 튐(맞추기 한도를 넘어 바로 바꿈)
      //   → 얼굴이 제자리 근처이고 다음 0.6초도 조용한 때까지 0.1초마다 다시 봄(최대 2초). 그동안 듣는 영상은 말하는 영상 아래에 가려져 있음. 기록이 없으면 예전처럼 바로
      let n = 0; const hide = ()=>{ if(this.cur === want && v && !v.paused && v.readyState >= 2){ let calm = true; try{ calm = n >= 20 || this.idleCalm(this.alSeat(want), iv.currentTime) !== false; }catch(_){ calm = true; }
        if(!calm){ n++; this._olT = setTimeout(hide, 100); return; } iv.style.visibility = 'hidden'; try{ iv.pause(); }catch(_){} } };
      this._olT = setTimeout(hide, 650); }
    else { if(iv.style.visibility) iv.style.visibility = ''; if(iv.paused && want === 'idle'){ try{ const p = iv.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} } } },
  /** 2026-12-03 듣는 영상의 이 자리 얼굴이 시각 t에 제자리(기록 가운데값)에서 10화소(원본 1280×720 기준) 안이고 다음 0.6초도 그 안인가. 기록이 없으면 null */
  idleCalm(seat, t){ const r = this.alRow('idle', seat); if(!r || !Array.isArray(r.x) || !Array.isArray(r.y) || !(r.st > 0) || !isFinite(t)) return null;
    if(!r._rest){ const md = a=>{ const s = a.filter(x=>typeof x === 'number' && isFinite(x)).sort((p, q)=>p - q); return s.length ? s[s.length >> 1] : null; }; r._rest = { x: md(r.x), y: md(r.y) }; }
    const R = r._rest; if(R.x == null || R.y == null) return null;
    for(let s = 0; s <= 0.6 + 1e-9; s += Math.max(r.st, 0.02)){ const f = this.alFace('idle', seat, t + s); if(!f) return null; if(Math.hypot(f.x - R.x, f.y - R.y) > 10) return false; } return true; },
  sync(imv){
    this.imv = imv; const host = imv.el && imv.el.querySelector('#imv-photo-img'); if(!host) return;
    this.liteInit();
    let C = null; try{ C = this.cfg(imv); }catch(_){}
    // 2026-11-17k 기기의 '애니메이션 줄이기' 설정이어도 면접관 영상은 재생함 (윈도우에서 애니메이션 효과를 끈 PC·원격 접속 PC에서 영상이 통째로 꺼지던 것). 면접관 영상은 장식이 아니라 면접 내용임
    if(!C){ this.off(); return; }
    this.host = host; this.C = C; try{ this.trackLoad(); }catch(_){}
    if(!this.box){ this.box = document.createElement('div'); this.box.className = 'imv-lv'; this.box.setAttribute('aria-hidden', 'true'); }
    if(this.box.parentNode !== host) host.insertBefore(this.box, host.firstChild);
    const key = imv.layout + '|' + JSON.stringify(C);
    if(this.key !== key){
      try{ this.alStop(false); if(this._lv) this.alLeft(this._lv); }catch(_){} this.key = key; this.cur = ''; this.box.innerHTML = ''; this.vids = {};   // 2026-12-03 맞추던 영상은 버림
      const add = (k, url, once, seat, full)=>{ if(!url) return; const v = document.createElement('video');
        if(full){ v.classList.add('lv-full'); v.style.objectPosition = '50% 40%'; }   // 2026-11-23h 말하는 사람 전체 화면 영상 (가림막 없음 · 사람이 가운데)
        if(seat != null && this.smallScreen()){ const mk = this.maskFor(C, seat); if(mk){   // 2026-11-24k 보통 화면만 가림막
   // 2026-11-24j 가림막(마스크) 쓰지 않음 — 큰 화면에서 매 프레임 가림막을 다시 그려 끊김
 v.style.webkitMaskImage = mk; v.style.maskImage = mk; v.classList.add('lv-mask'); } }   // 2026-11-20a 말하는 사람 자리만
        v.muted = true; v.defaultMuted = true; v.loop = !once; v.playsInline = true; v.preload = 'auto'; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('disablepictureinpicture', ''); v.tabIndex = -1;
        v.addEventListener('error', ()=>{ v.dataset.bad = '1'; });
        v.addEventListener('loadeddata', ()=>{ v.dataset.ok = '1'; });   // 한 번 준비되면 계속 쓸 수 있음 (되풀이하며 처음으로 돌아가는 순간에 잠깐 '준비 안 됨'으로 보이는 것 무시)
        v.addEventListener('canplay', ()=>{ if(k !== 'idle' && this.cur !== k){ try{ v.pause(); }catch(_){} } }, { once: true });
        const go = ()=>{ try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} };   // 휴대폰은 재생을 걸어야 받기 시작함 (소리 없는 영상이라 허용됨)
        const direct = ()=>{   // 통째로 받지 못했을 때: 예전처럼 주소를 그대로 재생
          if(Array.isArray(url)){ url.forEach(u=>{ const so = document.createElement('source'); so.src = u; so.type = /\.webm(\?|$)/.test(u) ? 'video/webm' : 'video/mp4'; v.appendChild(so); }); const last = v.lastElementChild; if(last) last.addEventListener('error', ()=>{ v.dataset.bad = '1'; }); try{ v.load(); }catch(_){} }   // 앞에서부터 재생할 수 있는 형식을 씀
          else v.src = url; go(); };
        this.box.appendChild(v); this.vids[k] = v;
        // 2026-11-18f 통째로 받은 영상을 기기 안 주소로 재생 (다 받을 때까지는 사진이 보임)
        const u1 = this.one(url);
        if(this.blob[u1]){ v.src = this.blob[u1]; go(); }
        else this.grab(u1).then(b=>{ if(!this.vids || this.vids[k] !== v) return; if(b){ v.src = b; go(); } else direct(); });
      };
      const sy0 = Array.isArray(C.sync) ? C.sync : [], ownFirst = sy0.some(x=>x.own);   // 2026-11-23g 대본 영상이 있으면 그것부터 받음
      add('idle', C.idle); if(ownFirst) sy0.forEach((x, i)=>add('s' + i, x.video, true, x.full ? null : x.seat, !!x.full));
      Object.keys(C.talk || {}).forEach(c=>add('t' + c, C.talk[c], false, c));
      if(!ownFirst) sy0.forEach((x, i)=>add('s' + i, x.video, true, x.full ? null : x.seat, !!x.full));   // 정해진 말(첫인사·끝인사)에 입 모양을 맞춘 영상
    }
    this.box.style.setProperty('--op', host.style.backgroundPosition || '50% 42%');
    this.pick(); if(!this.timer) this.timer = setInterval(()=>this.pick(), 160);
  },
  /** 정해진 말에 맞춰 만든 영상이 있는지: 같은 문장 · 그 면접관이 그 자리에 앉아 있고 · 그 목소리로 설정돼 있을 때만 (하나라도 다르면 null → 평소처럼 목소리를 만들어 읽음)
      loose = 지금 말하는 차례인지는 보지 않음 (미리 만들기를 건너뛸지 볼 때) */
  syncFor(text, loose){ try{ const imv = Imv; if(!imv.active || imv.mode !== 'photo') return null; const C = this.cfg(imv); if(!C || !Array.isArray(C.sync)) return null;
      const norm = t=>String(t || '').replace(/[\s.,!?~'"‘’“”·]/g, ''), key = norm(text); if(!key) return null;
      const i = C.sync.findIndex(x=>norm(x.text) === key); if(i < 0) return null; const x = C.sync[i];
      const k = imv.col ? imv.col.indexOf(x.seat) : -1; if(k < 0 || !imv.people[k]) return null;
      if(!loose && imv.cur !== k) return null;
      if(x.voice){ const f = IvVoice.faceEff(x.seat); if(!f || f.voice_id !== x.voice) return null; }   // 그 얼굴의 목소리가 영상을 맞출 때 쓴 목소리와 같을 때만
      return Object.assign({ key: 's' + i }, x); }catch(_){ return null; } },
  /** 정해진 말 영상은 목소리 재생 위치를 따라감. 조금 벌어지면 재생 속도를 살짝 바꿔 맞추고, 많이 벌어졌을 때만 위치를 옮김
      (위치를 자주 옮기면 영상이 그때마다 멈칫해서 아예 못 움직일 수 있음 → 옮기는 중에는 기다리고, 한 번 옮기면 1.2초 동안 다시 옮기지 않음) */
  follow(v, force){ if(ImvLip.el === v){ if(v.paused && !v.ended){ try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} } return; }   // 2026-11-23e 소리를 품은 대본 영상은 스스로 재생 (따라갈 대상이 자기 자신)
    try{ const a = ImvLip.el; if(a && isFinite(a.currentTime)){ const now = Date.now(), d = v.currentTime - a.currentTime, ad = Math.abs(d);
        if(!force && !v.seeking){ const q = this.st || (this.st = { n: 0, sum: 0, max: 0, seek: 0 }); q.n++; q.sum += ad; if(ad > q.max) q.max = ad; }   // 2026-11-18f 점검용: 소리와 영상이 벌어진 정도
        if(v.seeking && now - (v._sk || 0) < 1500){ /* 옮기는 중 */ }
        else if(force || (ad > 0.45 && now - (v._sk || 0) > 1200)){ v._sk = now; if(!force && this.st) this.st.seek++; v.playbackRate = 1; v.currentTime = Math.max(0, Math.min(a.currentTime + 0.08, (v.duration || 1e9) - 0.05)); }
        else if(ad > 0.05) v.playbackRate = d > 0 ? 0.9 : 1.1;
        else if(ad <= 0.03) v.playbackRate = 1; } }catch(_){}
    if(v.paused && !v.ended){ try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} } },
  /* 2026-12-02 말하는 영상(t0·t1…) 파일 일부는 처음 약 0.55초와 끝 약 0.25초가 반복 이음새(앞뒤 장면을 겹쳐 놓은 부분)라 얼굴·입술이 두 겹으로 보임
     (13.33초짜리 파일 — 여성 면접관 전부, 젊은 남성 면접관 일부. 크롬에서 장면을 뽑아 확인). 인사 → 첫 질문으로 넘어갈 때 '입술이 깨짐'의 원인
     → 말하는 영상은 0.6초부터 틀고, 끝나기 0.5초 전에 다시 0.6초로 돌림(이음새를 지나지 않음). 이음새가 없는 파일도 앞뒤 조금만 덜 쓰는 것이라 차이 없음 */
  SEAM: [0.6, 0.5],
  isTalk(k){ return /^t\d+$/.test(k || ''); },
  talkStart(v){ const d = v && v.duration; if(!(d > 3)) return 0; let t = this.SEAM[0]; try{ const c = this.talkCalm(v); if(c != null && c >= t) t = c; }catch(_){} return t; },   // 짧거나 길이를 아직 모르는 영상은 처음부터 · 2026-12-03 0.6초 뒤 가장 차분한 곳(talkCalm)
  talkWrap(v){ const d = v && v.duration; if(!v || !(d > 3) || v.seeking) return false; const t = v.currentTime, lp = this.talkLoop(v);
    if(t >= lp.out || t < this.SEAM[0] - 0.05){ try{ v.currentTime = lp.adv && t >= lp.out ? lp.in + Math.min(0.2, t - lp.out) + lp.adv : lp.in; }catch(_){} return true; } return false; },   // 끝 이음새 직전 · 브라우저 반복으로 이미 처음에 돌아온 경우 둘 다
  /* 2026-12-03 질문이 12초보다 길면 말하는 도중 머리가 툭 튐: 끝 0.5초 전 → 0.6초로 돌리는 순간 두 장면의 얼굴 자리가 달랐음(영상 화소로 2~21, 평소 한 장면 사이 2~6)
     → 얼굴 자리 기록(imv-track.json)에서 얼굴 자리·움직임 방향·입 벌림이 가장 비슷한 두 장면을 골라 거기서 돌림 (크롬에서 장면을 뽑아 보니 평소 한 장면 넘어가는 정도)
     이음새 구간(처음 0.6초·끝 0.5초)은 그대로 피함. 기록이 없거나 영상 길이가 기록과 다르면 예전처럼 끝 0.5초 전 → 0.6초 */
  talkLoop(v){ const d = v.duration, S = this.SEAM; if(v._lp && v._lp.d === d && v._lp.trk === this._trk) return v._lp;
    const lp = { d, trk: this._trk, out: d - S[1], in: S[0], adv: 0 };
    try{ const k = Object.keys(this.vids || {}).find(x=>this.vids[x] === v), r = k && this._trk ? this.alRow(k) : null;
      if(r && Math.abs(r.d - d) < 0.3){ const st = r.st, n = r.x.length, X = r.x, Y = r.y, M = Array.isArray(r.m) ? r.m : null, ok = i=>i >= 0 && i + 1 < n && typeof X[i] === 'number' && typeof X[i + 1] === 'number';
        const sc = (j, i)=>Math.hypot(X[j] - X[i], Y[j] - Y[i]) + 2 * Math.hypot((X[j + 1] - X[j]) - (X[i + 1] - X[i]), (Y[j + 1] - Y[j]) - (Y[i + 1] - Y[i])) + (M ? 20 * Math.abs((M[j] || 0) - (M[i] || 0)) : 0);
        const i0 = Math.ceil(S[0] / st), i1 = Math.floor((S[0] + 2.4) / st), j1 = Math.floor((d - S[1]) / st), j0 = Math.ceil((d - S[1] - 3.5) / st); let best = null;
        for(let i = i0; i <= i1; i++) for(let j = j1; j >= j0; j--){ if(!ok(i) || !ok(j) || (j - i) * st < 6) continue; const s = sc(j, i); if(!best || s < best.s) best = { s, i, j }; }
        if(best){ lp.out = best.j * st; lp.in = best.i * st; lp.adv = st; } } }catch(_){}
    v._lp = lp; return lp; },
  /* 2026-12-03 질문을 시작할 때마다 면접관이 고개를 크게 끄덕이던 것: 말하는 영상을 늘 0.6초부터 틀었는데 그 자리가 영상마다 고개를 숙였다 드는 장면이라
     첫 1초 동안 얼굴이 크게 오르내렸음(얼굴 자리 기록 최대 28, 큰 화면에서 약 40화소). 얼굴 자리 기록에서 0.6~2.6초 사이에 시작해
     첫 1초 동안 얼굴이 시작 자리에서 가장 덜 벗어나고(움직인 길이도 적게), 입을 다물고 있고, 듣는 얼굴 자리와 가까운 곳을 골라 거기서 틂(영상마다 한 번만 계산). 기록이 없거나 영상 길이가 맞지 않으면 예전처럼 0.6초 */
  talkCalm(v){ const d = v && v.duration; if(!(d > 3)) return null; if(v._ts && v._ts.d === d && v._ts.trk === this._trk) return v._ts.t; let t = null;
    try{ const k = Object.keys(this.vids || {}).find(x=>this.vids[x] === v), r = k && this._trk ? this.alRow(k) : null, ir = r ? this.alRow('idle', this.alSeat(k)) : null;
      if(r && ir && Math.abs(r.d - d) < 0.3){ const st = r.st, S = this.SEAM, w = Math.max(1, Math.round(1 / st)), num = x=>typeof x === 'number' && isFinite(x);
        const med = a=>{ const s = a.filter(num).sort((p, q)=>p - q); return s.length ? s[s.length >> 1] : null; }, ix = med(ir.x), iy = med(ir.y);
        const lo = Math.ceil(S[0] / st - 1e-9), hi = Math.min(Math.floor(Math.min(2.6, d - S[1] - 7) / st + 1e-9), r.x.length - 1 - w); let best = null;
        if(ix != null && iy != null) for(let i = lo; i <= hi; i++){ let p = 0, far = 0, good = num(r.x[i]) && num(r.y[i]);
          for(let j = i + 1; good && j <= i + w; j++){ if(!num(r.x[j]) || !num(r.y[j])){ good = false; break; } p += Math.hypot(r.x[j] - r.x[j - 1], r.y[j] - r.y[j - 1]); far = Math.max(far, Math.hypot(r.x[j] - r.x[i], r.y[j] - r.y[i])); }
          if(!good) continue; const mo = Array.isArray(r.m) && num(r.m[i]) ? r.m[i] : 0, sc = far + 0.5 * p + 0.5 * Math.hypot(r.x[i] - ix, r.y[i] - iy) + 40 * mo;
          if(!best || sc < best.sc - 1e-9) best = { i, sc }; }
        if(best) t = +(best.i * st).toFixed(3); } }catch(_){ t = null; }
    v._ts = { d, trk: this._trk, t }; return t; },
  /** 장면이 그려질 때마다 이음새 확인 (0.16초 간격 확인보다 정확). 멈춘 영상은 불리지 않아 힘을 쓰지 않음 */
  watchSeam(v){ if(!v || v._seamW || typeof v.requestVideoFrameCallback !== 'function') return; v._seamW = true;
    const f = ()=>{ if(!this.vids || !v.isConnected){ v._seamW = false; return; } try{ this.talkWrap(v); }catch(_){} v.requestVideoFrameCallback(f); };
    try{ v.requestVideoFrameCallback(f); }catch(_){ v._seamW = false; } },
  /* 2026-12-03 말하는 영상과 듣는 영상의 얼굴 자리 맞추기 — 질문이 끝날 때 입 모양이 '깨져' 보이던 것
     말하는 영상은 듣는 영상보다 얼굴이 평균 6~15화소(720p) 위에 있고, 말하는 동안 머리가 움직임 → 바꾸는 순간 머리가 툭 튀거나(바로 바꿈) 두 겹(겹쳐 바꿈)
     imv-track.json = 영상마다 그 자리 얼굴 위치(0.1초 간격)·입 벌림 (scripts/imv_track_measure.js 로 재고 scripts/gen_imv_track.js 로 만듦). 없거나 깨졌으면 예전 그대로
     · 말 시작: 말하는 영상을 바로 앞 영상(듣는 영상·인사 영상)의 얼굴 자리에 맞춰 띄운 뒤 0.36초에 걸쳐 제자리로
     · 말 끝: 입이 다물어질 때까지(최대 0.32초) 기다려 그 장면에서 멈추고, 얼굴을 듣는 영상 얼굴 자리로 0.2초 옮긴 뒤 바꿈
     전체 화면 대본 영상(C.face)·가벼운 모드는 건드리지 않음 */
  TRACK_URL: 'imv-track.json',
  AL: { wait: 320, slide: 200, inMs: 360, closed: 0.06, max: 0.08 },
  trackLoad(){ if(this._trkP) return this._trkP;
    this._trkP = Promise.resolve().then(()=>fetch(this.TRACK_URL, { cache: 'no-cache' })).then(r=>r && r.ok ? r.json() : null).catch(()=>null)
      .then(j=>{ this._trk = this.trackOk(j) ? j : null; return this._trk; });
    return this._trkP; },
  trackOk(j){ return !!j && j.v === 1 && j.w > 0 && j.h > 0 && !!j.f && typeof j.f === 'object'; },
  alCan(){ return !!this._trk && !this.lite && !(this.C && this.C.face); },
  alBase(u){ return String(Array.isArray(u) ? u[0] : u || '').split('?')[0].split('/').pop().replace(/\.(mp4|webm)$/i, ''); },
  /** 영상 이름(k: idle·t0·s0…)과 자리 → 기록 한 줄 */
  alRow(k, seat){ const C = this.C, T = this._trk && this._trk.f; if(!C || !T) return null; let f = '', s = seat, m;
    if(k === 'idle') f = this.alBase(C.idle);
    else if((m = /^t(\d+)$/.exec(k || '')) && C.talk && C.talk[m[1]]){ f = this.alBase(C.talk[m[1]]); s = m[1]; }
    else if((m = /^s(\d+)$/.exec(k || '')) && Array.isArray(C.sync)){ const x = C.sync[+m[1]]; if(!x || x.full || x.seat == null) return null; f = this.alBase(x.video); s = x.seat; }
    if(!f || s == null) return null; const r = T[f + '#' + s];
    return r && r.st > 0 && r.d > 0 && Array.isArray(r.x) && r.x.length > 1 && Array.isArray(r.y) && r.y.length === r.x.length ? r : null; },
  /** 말하는 쪽 영상의 자리 (t1 → '1', s0 → 그 대본의 자리) */
  alSeat(k){ const C = this.C, m = /^([ts])(\d+)$/.exec(k || ''); if(!C || !m) return null; if(m[1] === 't') return m[2];
    const x = Array.isArray(C.sync) ? C.sync[+m[2]] : null; return x && !x.full && x.seat != null ? String(x.seat) : null; },
  alAt(r, arr, t){ if(!r || !Array.isArray(arr) || !arr.length || !isFinite(t)) return null; const u = (((t % r.d) + r.d) % r.d) / r.st, i = Math.min(arr.length - 1, Math.floor(u)), j = Math.min(arr.length - 1, i + 1);
    const a = arr[i], c = arr[j]; if(typeof a !== 'number') return typeof c === 'number' ? c : null; if(typeof c !== 'number') return a; return a + (c - a) * (u - i); },
  alFace(k, seat, t){ const r = this.alRow(k, seat); if(!r) return null; const x = this.alAt(r, r.x, t), y = this.alAt(r, r.y, t); return x == null || y == null ? null : { x, y }; },
  alMouth(k, t){ const r = this.alRow(k); return r && Array.isArray(r.m) ? this.alAt(r, r.m, t) : null; },
  /** a 영상(시각 ta)의 얼굴을 b 영상(시각 tb)의 얼굴 자리로 옮기는 거리 (화면 화소). 너무 멀면(기록이 맞지 않음) null */
  alShift(a, ta, b, tb, seat){ const A = this.alFace(a, seat, ta), B = this.alFace(b, seat, tb); if(!A || !B || !this.box) return null;
    const W = this.box.clientWidth, H = this.box.clientHeight, T = this._trk; if(!W || !H) return null; const k = Math.max(W / T.w, H / T.h);
    const x = (B.x - A.x) * k, y = (B.y - A.y) * k; if(!isFinite(x) || !isFinite(y) || Math.hypot(x, y) > this.AL.max * H) return null;
    return Math.hypot(x, y) < 1 ? { x: 0, y: 0 } : { x: +x.toFixed(1), y: +y.toFixed(1) }; },
  alClear(v){ if(v && v._al){ try{ v._al.cancel(); }catch(_){} v._al = null; } },
  /** 말 시작: 앞 영상의 얼굴 자리에서 나타나 제자리로 */
  alIn(prev, want){ const v = this.vids && this.vids[want], seat = this.alSeat(want); this.alClear(v); if(!v || seat == null) return false;
    const pv = prev && this.vids[prev], from = prev && prev !== 'idle' && pv && this.alSeat(prev) === seat ? prev : 'idle', fv = this.vids[from];
    if(!fv) return false; const d = this.alShift(want, v.currentTime, from, fv.currentTime, seat); if(!d || (!d.x && !d.y)) return false;
    // 2026-12-03 큰 화면(가림막 없는 영상)은 말하는 영상이 0.25초 동안 겹쳐 나타나는데, 그동안 벌써 제자리로 움직여서 얼굴 두 개(10~16px 차이)가 겹쳐 보였음:
    //   나타나는 동안은 앞 얼굴 자리에 그대로 두었다가 다 나타난 뒤 제자리로 옮김. 가림막 영상은 겹침 없이 바로 나타나므로(0초) 예전 그대로
    let hold = 0; try{ if(!v.classList.contains('lv-mask')) hold = Math.min(400, Math.max(0, (parseFloat(getComputedStyle(v).transitionDuration) || 0) * 1000)); }catch(_){ hold = 0; }
    const at = 'translate(' + d.x + 'px,' + d.y + 'px)', ez = 'cubic-bezier(.3,.6,.3,1)', all = hold + this.AL.inMs;
    // 2026-12-03 1명 면접 끝인사 때 얼굴이 18화소 어긋나 겹쳐 보임: 나타나는 0.25초 동안 듣는 영상은 계속 움직이는데(고개 끄덕임, 0.25초에 32화소)
    //   말하는 영상은 처음 자리에 멈춰 있었음 → 머무는 동안에도 한 장면(0.04초)마다 듣는 얼굴 자리를 따라감. 기록을 못 읽은 장면은 앞 장면 자리 그대로,
    //   듣는 얼굴이 거의 안 움직이면(0.5화소 미만) 예전 그대로
    let hk = null; if(hold){ let moved = false; hk = [{ transform: at, offset: 0 }];
      try{ const tr = p=>'translate(' + p.x + 'px,' + p.y + 'px)', rf = fv.paused ? 0 : (fv.playbackRate || 1), rv = v.playbackRate || 1, n = Math.max(1, Math.ceil(hold / 40)), t0 = v.currentTime, f0 = fv.currentTime; let p = d;
        for(let j = 1; j <= n; j++){ const s = hold * j / n / 1000, q = this.alShift(want, t0 + s * rv, from, f0 + s * rf, seat); if(q) p = q; if(Math.hypot(p.x - d.x, p.y - d.y) >= 0.5) moved = true; hk.push({ transform: tr(p), offset: hold * j / n / all }); } }catch(_){ moved = false; }
      if(!moved) hk = [{ transform: at, offset: 0 }, { transform: at, offset: hold / all }]; hk[hk.length - 1].easing = ez; hk.push({ transform: 'translate(0px,0px)', offset: 1 }); }
    try{ v._al = v.animate(hold ? hk : [{ transform: at }, { transform: 'translate(0px,0px)' }], hold ? { duration: all } : { duration: this.AL.inMs, easing: ez }); }catch(_){ v._al = null; return false; }
    return true; },
  /** 말 끝: 입이 다물어지면 멈추고 듣는 영상 얼굴 자리로 옮긴 뒤 바꿈. 바꿀 준비가 되면 pick()을 다시 부름 */
  alSettle(k){ const v = this.vids && this.vids[k], iv = this.vids && this.vids.idle, seat = this.alSeat(k);
    if(!v || !iv || seat == null || v.dataset.bad || !this.alRow(k) || !this.alRow('idle', seat)) return false;
    const st = this._st = { k, v, seat, at: performance.now(), stage: 'mouth' };
    if(iv.style.visibility) iv.style.visibility = '';   // 큰 화면에서 숨겨 둔 듣는 영상을 다시 깔아 둠 (옮기는 동안 가장자리에 비침)
    if(iv.paused){ try{ const p = iv.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} }
    const tick = ()=>{ st.raf = 0; if(!this.alLive(st) || st.stage !== 'mouth') return;
      const mo = this.alMouth(k, v.currentTime);
      if(performance.now() - st.at >= this.AL.wait || v.ended || v.paused || mo == null || mo <= this.AL.closed) return this.alSlide(st);
      st.raf = requestAnimationFrame(tick); };
    st.to = setTimeout(()=>{ if(this.alLive(st) && st.stage === 'mouth') this.alSlide(st); }, this.AL.wait + 80);   // 화면이 가려져 장면 알림이 멈춰도
    tick(); return true; },
  alSlide(st){ if(!this.alLive(st) || st.stage !== 'mouth') return; st.stage = 'slide'; if(st.raf){ cancelAnimationFrame(st.raf); st.raf = 0; } clearTimeout(st.to);
    const v = st.v, iv = this.vids && this.vids.idle, ms = this.AL.slide; try{ v.pause(); }catch(_){}   // 입 다문 장면에서 멈춤
    const fin = ()=>{ if(!this.alLive(st) || st.stage !== 'slide') return; st.stage = 'done'; if(st.leave){ this.alLeft(st); return; } try{ this.pick(); }catch(_){} };
    const d = iv ? this.alShift(st.k, v.currentTime, 'idle', (iv.currentTime || 0) + ms / 1000, st.seat) : null;
    let from = 'none'; try{ from = getComputedStyle(v).transform || 'none'; }catch(_){} this.alClear(v);
    if(!d || (!d.x && !d.y)){ st.to = setTimeout(fin, 0); return; }
    try{ st.anim = v.animate([{ transform: from === 'none' ? 'translate(0px,0px)' : from }, { transform: 'translate(' + d.x + 'px,' + d.y + 'px)' }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }); st.anim.onfinish = fin; }catch(_){ st.anim = null; }
    st.to = setTimeout(fin, st.anim ? ms + 250 : 0); },
  /** 맞추기 그만: resume = 같은 사람이 다시 말함(제자리로 돌아가며 이어서) · 아니면 바로 지움(곧 다른 영상으로 바뀜) */
  alStop(resume){ const st = this._st; if(!st) return; this._st = null; if(st.raf) cancelAnimationFrame(st.raf); clearTimeout(st.to);
    const v = st.v; let from = 'none'; if(resume && st.anim){ try{ from = getComputedStyle(v).transform || 'none'; }catch(_){} }
    if(st.anim){ try{ st.anim.cancel(); }catch(_){} st.anim = null; }
    if(resume){ if(from && from !== 'none'){ try{ v._al = v.animate([{ transform: from }, { transform: 'translate(0px,0px)' }], { duration: 200, easing: 'ease-out' }); }catch(_){} }
      if(v.paused && !v.ended){ try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} } } },
  // 2026-12-03 인사 끝 → 다른 자리 면접관의 첫 질문: 앞사람이 입을 다물고 제자리로 옮기던 것이 다음 사람 말 시작에 끊겨(alStop) 앞사람 머리가 툭 튐(약 15화소)
  //   → 두 영상이 서로 다른 자리만 덮을 때(가림막)는 다음 사람은 바로 말하고, 앞사람은 남은 맞추기(최대 0.5초)를 마친 뒤 내림(_lv)
  //   한 영상이 화면 전체를 덮는 큰 화면(가림막 없음)은 두 사람이 한 영상에 같이 나와 예전 그대로 바로 바꿈
  alLive(st){ return !!st && (this._st === st || this._lv === st); },
  alCanLeave(k, want){ const a = this.vids && this.vids[k], b = this.vids && this.vids[want], s = this.alSeat(k), t = this.alSeat(want);
    return !!a && !!b && a !== b && a.classList.contains('lv-mask') && b.classList.contains('lv-mask') && s != null && t != null && s !== t; },
  alLeave(st, want){ if(!st || this._st !== st || st.stage === 'done' || !this.alCanLeave(st.k, want)) return false;
    if(this._lv) this.alLeft(this._lv); this._st = null; st.leave = true; this._lv = st; return true; },
  /** 맞추기를 마친(또는 그만둔) 앞사람 영상을 내림. 그 영상이 지금 보여 줄 영상이면 그대로 둠 */
  alLeft(st){ if(!st) return; if(this._lv === st) this._lv = null; if(st.raf){ cancelAnimationFrame(st.raf); st.raf = 0; } clearTimeout(st.to); st.stage = 'done';
    const v = st.v; if(v && this.cur !== st.k){ v.classList.remove('on'); try{ v.pause(); }catch(_){} if(this.isTalk(st.k)){ try{ v.currentTime = this.talkStart(v); }catch(_){} } }
    if(st.anim){ try{ st.anim.cancel(); }catch(_){} st.anim = null; } },
  /** 지금 보여 줄 영상 고르기: 목소리가 나오는 중이면 그 자리의 말하는 영상(정해진 말이면 그 문장에 맞춘 영상), 아니면 듣는 영상. 준비 안 된 영상은 건너뜀 */
  pick(){
    const imv = this.imv; if(!imv || !this.vids) return; if(!imv.active){ this.off(); return; }
    this.guard();
    const ph = imv.phaseCls === 'speaking' || imv.phaseCls === 'thinking';   // '생각 중'에도 "네, 잘 들었습니다" 같은 짧은 말을 함
    let talking = false; try{ talking = ph && !state.dialogPaused && ImvLip.on && !(ImvLip.el && ImvLip.el.paused); }catch(_){}
    const c = imv.col ? imv.col[imv.cur < 0 ? 0 : imv.cur] : 0;
    if(this._c !== c){ this._c = c; this.talkAt = 0; }   // 말하는 사람이 바뀌면 앞사람의 '방금까지 말함' 여유를 넘겨받지 않음 (새 사람 입이 소리보다 먼저 움직이는 것 방지)
    const now = Date.now(); if(talking) this.talkAt = now; else if(this.talkAt && now - this.talkAt < 900 && imv.phaseCls === 'speaking') talking = true;   // 2026-11-24k 문장 사이 짧은 틈(0.9초 안)은 말하는 영상 그대로 (입이 툭툭 튀지 않게)
      // 목소리가 잠깐 끊겨도(0.35초 안) 말하는 영상 유지 — 2026-11-23a 말이 완전히 끝났으면(소리 끝남·없음) 여유 없이 바로 입을 닫음
    const ok = k=>{ const v = this.vids[k]; return !!v && !v.dataset.bad && (v.dataset.ok === '1' || v.readyState >= 2); };
    const sy = this._sync, sk = talking && sy && !sy.novid && ok(sy.key) ? sy.key : '';   // 2026-11-18f novid = 이 말을 시작할 때 맞춤 영상이 준비되지 않았음 → 도중에 바꾸지 않고 끝까지 일반 말하는 영상
    let hush = false; try{ const el = ImvLip.el, fresh = !!el && Persona._qa === el && performance.now() - (Persona._qAt || 0) < 300;   // 지금 나오는 소리를 방금(0.3초 안) 읽었을 때만 믿음
      hush = talking && !sk && !!el && (fresh ? Persona.quiet : el.currentTime < 0.2); }catch(_){}
    hush = false;   // 2026-11-24k 말하는 도중 잠깐 쉬어도 듣는 영상으로 바꾸지 않음 (입 튀김·화면 울렁임 줄임)   // 아직 못 읽었으면 첫 0.2초(소리 앞의 빈 구간)만 입을 다묾   // 말하는 중인데 말소리가 잠깐 쉼 (문장 사이·쉼표)
    let want = sk || (talking && !hush && ok('t' + c) ? 't' + c : ok('idle') ? 'idle' : '');
    if(this.lite && ok('idle')) want = 'idle';   // 2026-11-24j 가벼운 모드: 듣는 영상 하나만
    const resume = !!this._hush && !hush && want === this._tk;   // 쉬었다가 같은 사람이 이어서 말함
    if(this.box) this.box.classList.toggle('quick', hush || resume || !!(sk && sy.own)); this._hush = hush; if(want && want !== 'idle') this._tk = want; else if(!hush) this._tk = '';   // 2026-11-23e 대본 영상은 첫 소리부터 바로 보이게 빠르게 바꿈
    // 2026-12-03 말이 끝남: 입을 다물고 듣는 영상 얼굴 자리로 옮기는 동안은 바꾸지 않음 (alSettle). 같은 사람이 다시 말하면 이어서
    let paused = false; try{ paused = !!state.dialogPaused; }catch(_){}
    if(this._lv && (this._lv.k === want || paused)){ try{ this.alLeft(this._lv); }catch(_){ this._lv = null; } }   // 2026-12-03 내리던 앞사람이 다시 말함 · 일시정지 → 맞추기 그만
    if(this._st){ const st = this._st; if(want === st.k) this.alStop(true); else if(want === 'idle' && st.stage !== 'done' && !paused) return; else { let lv = false; try{ lv = !!want && want !== 'idle' && !paused && this.alLeave(st, want); }catch(_){} if(!lv) this.alStop(false); } }
    else if(want === 'idle' && this.cur && this.cur !== 'idle' && !paused && this.alCan()){ let go = false; try{ go = this.alSettle(this.cur); }catch(_){ this._st = null; } if(go) return; }
    else if(want && want !== 'idle' && this.cur && this.cur !== 'idle' && want !== this.cur && !paused && this.alCan()){ try{ if(this.alCanLeave(this.cur, want) && this.alSettle(this.cur) && !this.alLeave(this._st, want)) this.alStop(false); }catch(_){ this._st = null; } }   // 2026-12-03 쉬는 틈 없이 다른 자리 사람이 바로 말함
    if(want === this.cur){ const v = this.vids[want]; if(v && sk) this.follow(v); else if(v && this.isTalk(want)) this.talkWrap(v); if(v && !sk && v.paused){ try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} } return; }
    const prev = this.cur; this.cur = want; try{ IvTrace.vid(want); }catch(_){}
    const base = ok('idle');   // 2026-11-20a 듣는 영상은 늘 맨 아래에 깔아 둠 (말하는 영상이 나타나고 사라질 때 사진이 비치거나 화면 전체가 겹쳐 보이지 않게)
    Object.keys(this.vids).forEach(k=>{ const v = this.vids[k]; v.classList.toggle('base', k === 'idle' && base); v.classList.toggle('on', (k === want && k !== 'idle') || !!(this._lv && this._lv.k === k)); v.classList.toggle('was', false); });   // 2026-12-03 내리는 중인 앞사람 영상은 맞추기를 마칠 때까지 보임 (alLeft)
    // 2026-12-02 말하는 영상끼리 바꿀 때(인사 영상 → 질문 말하는 영상 등) 앞 영상을 아래에 남기지 않음: 새 영상은 얼굴 둘레가 흐리게 비치는(가림막) 영상이라
    //   아래에 자세가 다른 인사 영상이 남아 있으면 눈·입술이 두 겹으로 보임('입술이 깨짐'). 앞 영상은 바로 끄고(겹침 0초) 새 영상은 같은 자세의 듣는 영상 위에만 얹음
    this.host.classList.toggle('lv-on', !!want || base); this.note(!!want || base);
    try{ const ph = this.host.parentNode, fv = want && this.vids[want]; if(ph) ph.classList.toggle('fullon', !!(fv && fv.classList.contains('lv-full'))); }catch(_){}   // 2026-11-23h 말하는 사람 전체 화면일 때 이름표를 가운데로
    try{ this.fxSwitch(prev, want); }catch(e){ console.warn('[면접관 영상 전환]', e); }
    try{ this.oneLayer(want); }catch(_){}
    if(want){ const v = this.vids[want]; if(sk) this.follow(v, true); else { if(want !== 'idle' && !resume){ try{ v.currentTime = this.isTalk(want) ? this.talkStart(v) : 0; }catch(_){} } if(this.isTalk(want)) this.watchSeam(v); try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} } }
    if(prev && this.vids[prev]) this.alClear(this.vids[prev]);
    if(want && want !== 'idle' && this.alCan()){ try{ this.alIn(prev, want); }catch(_){} }   // 2026-12-03 앞 영상 얼굴 자리에서 나타나 제자리로
    // 2026-12-03 꺼진 말하는 영상은 다음에 틀 자리(0.6초)로 미리 옮겨 둠: 두 번째 질문부터 영상이 켜지는 순간 지난번에 멈춘 장면(다른 자세)이
    //   잠깐(장면 이동이 끝날 때까지) 보이고, 얼굴 자리 맞추기도 0.6초 장면 기준이라 어긋났음
    if(prev && this.vids[prev]) setTimeout(()=>{ const v = this.vids && this.vids[prev]; if(!v || (this._lv && this._lv.v === v)) return; v.classList.remove('was'); if(this.cur !== prev && prev !== 'idle'){ try{ v.pause(); }catch(_){} if(this.isTalk(prev)){ try{ v.currentTime = this.talkStart(v); }catch(_){} } } }, 450);
  },
  /* 2026-11-24c 대본 영상(한 사람이 가운데 나오는 영상)과 두 사람이 앉은 듣는 영상을 바꿀 때 카메라가 옮겨 가듯 이어지게 함.
     예전에는 0.16초 동안 두 화면을 겹쳐 바꿔서, 자리에 앉은 사람과 가운데 크게 나온 사람이 잠깐 겹쳐 보였음.
     이제는 말하는 영상을 그 사람의 자리·얼굴 크기에 맞춰 띄운 뒤 제자리(화면 가운데)로 옮기고, 끝나면 다시 자리로 돌아가며 사라짐.
     얼굴 위치는 imv-media.json 의 face(듣는 영상 자리별) · f0/f1(대본 영상 처음·끝) 값. 값이 없는 구성은 예전 그대로 */
  faceOf(k, at){ const C = this.C, m = /^s(\d+)$/.exec(k || ''); const x = m && C && C.face && Array.isArray(C.sync) ? C.sync[+m[1]] : null; if(!x || !x.f0 || !x.f1) return null;
    let p = at; if(p == null){ const v = this.vids && this.vids[k]; p = v && v.duration ? Math.max(0, Math.min(1, v.currentTime / v.duration)) : 0; }
    return [0, 1, 2].map(i=>x.f0[i] + (x.f1[i] - x.f0[i]) * p); },
  seatFace(k){ const C = this.C, m = /^s(\d+)$/.exec(k || ''); const x = m && C && C.face && Array.isArray(C.sync) ? C.sync[+m[1]] : null; return x ? C.face[String(x.seat)] || null : null; },
  /** 영상 안의 얼굴(영상 크기 비율) → 화면 위치(px). 화면을 꽉 채우도록 잘린 부분(object-fit: cover)과 영상 위치(object-position)를 반영 */
  disp(v, f){ if(!v || !f || !this.box) return null; const W = this.box.clientWidth, H = this.box.clientHeight; if(!W || !H) return null;
    const vw = v.videoWidth || 1600, vh = v.videoHeight || 900, k = Math.max(W / vw, H / vh), dw = vw * k, dh = vh * k;
    let op = ['50%', '50%']; try{ op = String(getComputedStyle(v).objectPosition || '50% 50%').trim().split(/\s+/); }catch(_){}
    const pos = (t, free)=>{ t = String(t || ''); if(/%$/.test(t)) return free * parseFloat(t) / 100; if(/px$/.test(t)) return parseFloat(t); return free / 2; };
    return { x: pos(op[0], W - dw) + f[0] * dw, y: pos(op[1] || '50%', H - dh) + f[1] * dh, h: f[2] * dh }; },
  fxStop(v, keepOpacity){ if(!v) return; if(v._raf){ cancelAnimationFrame(v._raf); v._raf = 0; } if(v._fxT){ clearTimeout(v._fxT); v._fxT = 0; }
    if(v._anim){ v._anim.forEach(a=>{ try{ a.cancel(); }catch(_){} }); v._anim = null; }
    v._T = null; v._nat = null; v._fx = ''; v._fxP = null;
    ['transform', 'transformOrigin', 'transition', 'willChange', 'webkitMaskImage', 'maskImage', 'webkitMaskComposite', 'maskComposite'].forEach(p=>{ v.style[p] = ''; });
    if(!keepOpacity) v.style.opacity = '';
    if(this._ivOwner === v) this.idleReset(); },
  /** 듣는 영상(두 사람 화면)을 원래 자리로 */
  idleReset(){ const iv = this.vids && this.vids.idle; this._ivOwner = null; if(!iv) return;
    if(iv._anim){ iv._anim.forEach(a=>{ try{ a.cancel(); }catch(_){} }); iv._anim = null; }
    ['transform', 'transformOrigin', 'transition', 'willChange'].forEach(p=>{ iv.style[p] = ''; }); },
  /** 지금 전환 중인 얼굴 자리 (중간에 다음 영상으로 이어 받을 때) */
  fxPos(v){ const P = v && v._fxP; if(!P) return v ? v._T : null;
    const u = Math.max(0, Math.min(1, (performance.now() - P.t0) / P.ms)), e = 0.5 - 0.5 * Math.cos(Math.PI * u);
    return { x: P.from.x + (P.to.x - P.from.x) * e, y: P.from.y + (P.to.y - P.from.y) * e, h: P.from.h * Math.pow(P.to.h / P.from.h, e) }; },
  /** 얼굴이 from → to 로 옮겨 가게 (nat = 이 영상을 그대로 보일 때의 얼굴 위치). mode: in = 나타나며 제자리로, out = 자리로 돌아가며 사라짐
      2026-11-24e iv·inat 가 있으면 두 사람 화면도 같은 얼굴 자리를 따라 함께 움직임 → 카메라가 돌아가듯 다른 면접관이 옆에서 자연스럽게 들어오고 나감
      2026-11-24g 움직임은 브라우저 애니메이션(그래픽 칩이 처리)으로 한 번에 맡기고, 가장자리 흐림은 시작할 때 한 번만 정해 둠 → 느린 노트북에서도 전환 순간에 끊기지 않게 */
  fxRun(v, from, to, nat, ms, mode, iv, inat){
    this.fxStop(v, true); v._fx = mode; v._nat = nat;
    const lock = !!(iv && inat && inat.h > 0);
    if(lock){ if(iv._anim){ iv._anim.forEach(a=>{ try{ a.cancel(); }catch(_){} }); iv._anim = null; } this._ivOwner = v; iv.style.transition = 'none'; iv.style.transformOrigin = '0 0'; iv.style.willChange = 'transform'; }
    v.style.transition = 'none'; v.style.transformOrigin = '0 0'; v.style.willChange = 'transform, opacity';
    const ease = u=>0.5 - 0.5 * Math.cos(Math.PI * u);   // 천천히 시작해 천천히 멈춤
    const tf = (n, x, y, sc)=>'translate(' + (x - sc * n.x).toFixed(1) + 'px,' + (y - sc * n.y).toFixed(1) + 'px) scale(' + sc.toFixed(4) + ')';
    const at = u=>{ const e = ease(u); return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, h: from.h * Math.pow(to.h / from.h, e) }; };
    const op = u=>mode === 'in' ? Math.min(1, u / 0.14) : (u < 0.84 ? 1 : Math.max(0, 1 - (u - 0.84) / 0.16));   // 얼굴 자리가 맞을 때만 겹쳐 바꿈
    const N = 24, kv = [], ki = [];
    for(let i = 0; i <= N; i++){ const u = i / N, p = at(u); kv.push({ offset: u, transform: tf(nat, p.x, p.y, p.h / nat.h), opacity: op(u) }); if(lock) ki.push({ offset: u, transform: tf(inat, p.x, p.y, p.h / inat.h) }); }
    [0.14, 0.84].forEach(u=>{ const p = at(u); kv.push({ offset: u, transform: tf(nat, p.x, p.y, p.h / nat.h), opacity: op(u) }); if(lock) ki.push({ offset: u, transform: tf(inat, p.x, p.y, p.h / inat.h) }); });
    kv.sort((a, b)=>a.offset - b.offset); ki.sort((a, b)=>a.offset - b.offset);
    // 가장자리 흐림: 작은 얼굴 상태일 때만 필요 → 시작할 때 한 번만 정함 (매 순간 다시 그리지 않음). 들어올 때는 거의 다 커진 뒤 없앰
    const F = 10, g = d=>'linear-gradient(' + d + ', transparent 0%, #000 ' + F + '%, #000 ' + (100 - F) + '%, transparent 100%)', mk = g('to right') + ', ' + g('to bottom');
    const small = Math.min(from.h, to.h) < nat.h * 0.8;
    if(small){ v.style.webkitMaskImage = mk; v.style.maskImage = mk; v.style.webkitMaskComposite = 'source-in'; v.style.maskComposite = 'intersect'; }
    const p0 = at(0); v._T = p0; v.style.transform = tf(nat, p0.x, p0.y, p0.h / nat.h); v.style.opacity = String(op(0));
    v._fxP = { t0: performance.now(), ms, from, to };
    const A = [v.animate(kv, { duration: ms, fill: 'forwards', easing: 'linear' })];
    if(lock) A.push(iv.animate(ki, { duration: ms, fill: 'forwards', easing: 'linear' }));
    v._anim = A; if(lock) iv._anim = [A[1]];
    if(small && mode === 'in'){ v._fxT = setTimeout(()=>{ if(v._fx === 'in'){ v.style.webkitMaskImage = ''; v.style.maskImage = ''; } }, ms * 0.8); }
    // 끝 상태(사라짐 0 · 자리)가 화면에 한 번 그려진 뒤에 원래대로 되돌림. 같은 순간에 되돌리면 덜 사라진 상태에서 위치만 먼저 돌아가 가운데에 흐린 얼굴이 잠깐 남음
    const end = ()=>{ if(v._fx !== mode) return; v._T = at(1); v._fx = mode + '-end'; const fin = ()=>{ if(v._fx === mode + '-end') this.fxStop(v, false); };
      requestAnimationFrame(()=>requestAnimationFrame(fin)); setTimeout(fin, 150); };
    A[0].onfinish = end;
    setTimeout(()=>{ if(v._fx === mode) end(); }, ms + 600);   // 화면이 가려져 애니메이션이 멈춰도 끝 상태로
  },
  fxSwitch(prev, want){
    const C = this.C; if(!C || !C.face || !this.box || prev === want) return;
    const pv = prev && this.vids[prev], nv = want && this.vids[want], iv = this.vids.idle;
    if(nv && this.faceOf(want, 0)){   // 말하는 영상이 나타남
      const nat = this.disp(nv, this.faceOf(want, 0)); let from = null;
      // 바로 앞 대본 영상(막 끝나 자리로 돌아가는 중이거나 지금 보이는 것)이 있으면 그 얼굴 자리에서 이어서 시작 (같은 사람이 연달아 말할 때 줄었다 커지지 않게)
      let ov = pv && pv !== nv && this.faceOf(prev, 0) ? pv : null;
      if(!ov) Object.keys(this.vids).forEach(k=>{ const v = this.vids[k]; if(!ov && v !== nv && v._fx === 'out' && this.faceOf(k, 0)) ov = v; });
      if(ov){ const ok2 = Object.keys(this.vids).find(k=>this.vids[k] === ov); from = this.fxPos(ov) || this.disp(ov, this.faceOf(ok2));
        if(ov._raf){ cancelAnimationFrame(ov._raf); ov._raf = 0; }
        if(ov._anim){ const iA = this._ivOwner === ov && iv ? (iv._anim || []) : []; ov._anim.concat(iA.filter(a=>ov._anim.indexOf(a) < 0)).forEach(a=>{ try{ a.pause(); a.commitStyles(); a.cancel(); }catch(_){} }); ov._anim = null; if(iA.length) iv._anim = null; }
        ov._fxP = null; ov._fx = 'hold'; ov.style.transition = 'none'; ov.style.opacity = '1';   // 새 영상이 다 나타날 때까지 앞 영상을 그 자리에 둠 (사이로 두 사람 화면이 비치지 않게)
        if(ov._fxT) clearTimeout(ov._fxT); ov._fxT = setTimeout(()=>{ if(ov._fx === 'hold') this.fxStop(ov, false); }, 260); }
      else from = this.disp(iv, this.seatFace(want));   // 듣는 영상의 그 사람 자리에서 시작
      const lockI = !ov && from ? from : null;   // 두 사람 화면에서 시작할 때만 두 사람 화면도 함께 움직임
      if(nat && from && nat.h > 0 && from.h > 0) this.fxRun(nv, from, nat, nat, 700, 'in', lockI ? iv : null, lockI); else this.fxStop(nv, false);
      return; }
    if(pv && this.faceOf(prev, 0) && (!want || want === 'idle')){   // 말하는 영상이 끝나 두 사람 화면으로
      const nat = pv._nat && pv._fx === 'in' ? pv._nat : this.disp(pv, this.faceOf(prev)), from = this.fxPos(pv) || nat, to = this.disp(iv, this.seatFace(prev));
      if(nat && from && to && nat.h > 0 && to.h > 0) this.fxRun(pv, from, to, nat, 850, 'out', iv, to); else this.fxStop(pv, false); }
  },
  /** 영상 재생 상태 (활동 기록에 한 번 남김 — 영상이 안 나오는 기기를 찾아 고치는 용도. 개인 정보 없음) */
  diag(){ const v = this.vids || {}, st = {}; Object.keys(v).forEach(k=>{ const e = v[k]; st[k] = [e.readyState, e.dataset.ok ? 1 : 0, e.dataset.bad ? 1 : 0, e.paused ? 1 : 0, e.error ? e.error.code : 0, (e.currentSrc || '').split('/').pop().split('?')[0]].join(','); });
    let rm = null; try{ rm = matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){}
    let cp = ''; try{ const t = document.createElement('video'); cp = [t.canPlayType('video/mp4; codecs="avc1.4d401f"'), t.canPlayType('video/webm; codecs="vp9"')].join('|'); }catch(_){}
    const imv = this.imv || (typeof Imv !== 'undefined' ? Imv : null); let cfg = false; try{ cfg = !!(imv && this.cfg(imv)); }catch(_){}
    // 2026-11-18f 점검용 값: 첫 말 전에 기다린 시간 · 통째로 받은 영상 수 · 맞춤 영상 어긋남 · 빠진 프레임 · 끊긴 목소리 · 기기 사양
    let fr = ''; try{ const e = v[this.cur || 'idle'] || v.idle, q = e && e.getVideoPlaybackQuality ? e.getVideoPlaybackQuality() : null; if(q) fr = q.droppedVideoFrames + '/' + q.totalVideoFrames; }catch(_){}
    const q2 = this.st, dr = q2 && q2.n ? [+(q2.sum / q2.n).toFixed(2), +q2.max.toFixed(2), q2.seek] : null;
    let net = ''; try{ const c = navigator.connection; if(c) net = (c.effectiveType || '') + ' ' + (c.downlink || ''); }catch(_){}
    let cut = 0, lastCut = null; try{ cut = StenoVoice.cuts || 0; lastCut = StenoVoice.lastCut || null; }catch(_){}
    return { ver: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '', lite: !!this.lite, layout: imv && imv.layout, mode: imv && imv.mode, media: !!(imv && imv.media && imv.media.loops), cfg, cur: this.cur || '', on: !!(this.host && this.host.classList.contains('lv-on')), vids: st, rm, cp, vis: document.visibilityState,
      w: this.waitedMs || 0, bl: Object.keys(this.blob || {}).length, dr, fr, cut, lastCut, cpu: navigator.hardwareConcurrency || 0, net, px: [innerWidth, innerHeight, +(devicePixelRatio || 1).toFixed(2)] }; },
  note(on){ const n = this.imv && this.imv.el && this.imv.el.querySelector('#imv-opt-note'); if(!n) return; if(!this.note0) this.note0 = n.textContent; const t = on ? this.NOTE : this.note0; if(n.dataset.k !== (on ? '1' : '0')){ n.dataset.k = on ? '1' : '0'; n.textContent = t; } },
  off(){
    if(this.timer){ clearInterval(this.timer); this.timer = 0; }
    try{ this.alStop(false); if(this._lv) this.alLeft(this._lv); if(this.vids) Object.values(this.vids).forEach(v=>this.alClear(v)); }catch(_){}
    if(this.vids) Object.values(this.vids).forEach(v=>{ try{ this.fxStop(v, false); }catch(_){} v.classList.remove('on', 'was', 'base'); try{ v.pause(); }catch(_){} });
    if(this.host) this.host.classList.remove('lv-on'); if(this.cur) this.note(false); this.cur = '';
  },
};
/* 면접 전체 녹화 (이 기기 안에서만) */
const ImvRec = {
  mr: null, chunks: [], t0: 0, marks: [], mime: '', micStream: null, url: '', blob: null, kind: '',
  pickMime(video){
    const c = video ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'] : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
    return c.find(m=>{ try{ return MediaRecorder.isTypeSupported(m); }catch(_){ return false; } }) || '';
  },
  async start(){
    this.reset();
    if(!window.MediaRecorder) return false;
    const tracks = [];
    try{ const cs = state.cameraStream; if(cs) cs.getVideoTracks().filter(t=>t.readyState === 'live').forEach(t=>tracks.push(t)); }catch(_){}
    try{ this.micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); this.micStream.getAudioTracks().forEach(t=>tracks.push(t)); }catch(_){ this.micStream = null; }
    // 2026-12-02 마이크 허락을 기다리는 사이 면접이 끝났으면 녹화를 시작하지 않고 마이크를 닫음 (예전: 끝난 뒤에도 마이크·녹화가 계속 돌았음)
    if(typeof Imv !== 'undefined' && !Imv.active){ this._closeMic(); return false; }
    if(!tracks.length) return false;
    const video = tracks.some(t=>t.kind === 'video'); this.kind = video ? 'video' : 'audio';
    this.mime = this.pickMime(video);
    try{ this.mr = new MediaRecorder(new MediaStream(tracks), Object.assign({}, this.mime ? { mimeType: this.mime } : {}, video ? { videoBitsPerSecond: 2500000 } : {}, { audioBitsPerSecond: 64000 })); }
    catch(_){ try{ this.mr = new MediaRecorder(new MediaStream(tracks)); }catch(e){ this.mr = null; return false; } }
    this.mr.ondataavailable = e=>{ if(e.data && e.data.size) this.chunks.push(e.data); };
    this.t0 = Date.now(); this.mr.start(1000);
    return true;
  },
  on(){ return !!(this.mr && this.mr.state === 'recording'); },
  mark(text, kind){ if(!this.t0) return; this.marks.push({ t: (Date.now() - this.t0) / 1000, q: String(text || ''), kind: kind || 'question' }); },
  stop(){
    return new Promise(res=>{
      const done = ()=>{ try{ if(this.micStream) this.micStream.getTracks().forEach(t=>t.stop()); }catch(_){} this.micStream = null;
        if(this.chunks.length){ this.blob = new Blob(this.chunks, { type: (this.mr && this.mr.mimeType) || this.mime || 'video/webm' }); this.url = URL.createObjectURL(this.blob); }
        res(this.url ? { url: this.url, blob: this.blob, marks: this.marks.slice(), kind: this.kind } : null); };
      if(!this.mr || this.mr.state === 'inactive') return done();
      this.mr.onstop = done; try{ this.mr.stop(); }catch(_){ done(); }
    });
  },
  _closeMic(){ try{ if(this.micStream) this.micStream.getTracks().forEach(t=>t.stop()); }catch(_){} this.micStream = null; },
  /** 2026-12-02 지난 녹화 주소를 풀어 메모리를 돌려줌 (예전: 면접마다 녹화본 수백 MB가 탭에 남았음) · 남은 마이크도 닫음 */
  reset(){ try{ if(this.mr && this.mr.state !== 'inactive') this.mr.stop(); }catch(_){} this._closeMic(); if(this.url){ try{ URL.revokeObjectURL(this.url); }catch(_){} }
    this.mr = null; this.chunks = []; this.marks = []; this.t0 = 0; this.blob = null; this.url = ''; },
  /** 서버 저장 — 개인정보 검토 뒤 결정. 지금은 아무 데도 보내지 않음 (구현할 때 여기만 채우면 됨) */
  async upload(blob, meta){ return null; },
};

const Imv = {
  armed: false, active: false, mode: 'scene', col: null, rvAt: null, el: null, people: [], cur: -1, phaseCls: '', capOn: false, pipOn: false, lastAnswerAt: 0, _sTok: 0,
  qText: '', qid: '', ansT0: 0, timer: null, media: null, rec: null, recStart: 0, total: 0, idx: 0,
  want(){ return !state.trialMode && (!(state.selectedField && state.selectedField.id === 'review') || !!state.flReview); },   // 2026-11-12 새 준비 화면에서 시작한 복습 면접도 면접장으로   // 2026-11-11 연습형도 면접장 화면 (실전형과 차이: 시간 제한 없음 · 자막·내 답변 기본 켬 · 일시정지)
  practice(){ return state.timedMode !== 'real'; },
  P(id){ const base = IMV_INTERVIEWERS[id] || { id, name: id, gender: 'male', role: '면접관', idleImage: '', speakingAnimation: 'glow', questionVideos: {} };
    const m = this.media && this.media[id] ? this.media[id] : {};
    let gender = base.gender; try{ const v = IvVoice.map && IvVoice.map[id]; const g = v && v.voice_meta && v.voice_meta.gender; if(g === 'male' || g === 'female') gender = g; }catch(_){}
    return Object.assign({}, base, m, { gender: m.gender || gender, questionVideos: Object.assign({}, base.questionVideos || {}, m.questionVideos || {}) }); },
  /** 2026-12-02 한 번 못 받으면 빈 설정({})을 계속 써서 그 뒤 면접 내내 영상이 꺼졌음 → 실패는 30초 동안만 기억하고 다시 받음 */
  async loadMedia(){ if(this.media) return this.media; if(this._mediaFailAt && Date.now() - this._mediaFailAt < 30000) return {};
    try{ const r = await fetch(IMV_MEDIA_URL, { cache: 'no-store' }); if(!r.ok) throw new Error('HTTP ' + r.status); this.media = await r.json(); this._mediaFailAt = 0; return this.media; }
    catch(e){ console.warn('[면접관 영상 설정 받기 실패]', e && e.message); this._mediaFailAt = Date.now(); return {}; } },

  /* ── 자리표시용 면접관 그림 (실제 인물 사진 아님) ── */
  svg(p, i){   // 역광 실루엣 (얼굴 표정 없이 차분하게 · 실제 인물 아님)
    const f = p.gender === 'female', id = 'g' + p.id + i;
    const suits = f ? ['#4C5770', '#5A4E5C', '#4C5E5C'] : ['#3C4A62', '#4A4743', '#3D5257'], suit = suits[i % 3];
    const skin = ['#C2A592', '#B89B88', '#C9AC98'][(p.id.length + i) % 3], hair = f ? '#2A211C' : '#242020';
    const tie = ['#5A2A2A', '#26385A', '#2F4A3C'][i % 3];
    const hairBack = f ? `<path d="M148 206c-6-54 22-82 54-82 33 0 60 25 54 82 4 34 0 62-12 84l-14-4c4-22 6-44 4-62h-60c-2 18 0 40 4 62l-14 4c-12-22-16-50-16-84z" fill="${hair}"/>` : '';
    const hairTop = f ? `<path d="M156 188c4-36 25-52 48-52 27 0 46 19 44 54-14-21-31-30-50-30-17 0-31 9-42 28z" fill="${hair}"/>`
                      : `<path d="M156 194c-4-44 21-63 46-63 29 0 48 19 44 63-6-17-19-32-44-32-25 0-38 13-46 32z" fill="${hair}"/>`;
    const front = f ? `<path d="M176 300c8 20 16 32 24 38 8-6 16-18 24-38l-4 64h-40z" fill="#BDB8B2" opacity=".7"/>`
                    : `<path d="M178 298l22 48 22-48z" fill="#B9BFC8" opacity=".75"/><path d="M196 304h8l4 40-8 12-8-12z" fill="${tie}"/>`;
    return `<svg viewBox="0 0 400 440" class="imv-svg" aria-hidden="true"><defs>
      <linearGradient id="${id}j" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="${suit}"/><stop offset=".75" stop-color="#232833"/><stop offset="1" stop-color="#161A22"/></linearGradient>
      <radialGradient id="${id}s" cx=".34" cy=".3" r=".85"><stop offset="0" stop-color="${skin}"/><stop offset=".7" stop-color="#7A6456"/><stop offset="1" stop-color="#4A3C34"/></radialGradient>
      <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#363D4B"/><stop offset="1" stop-color="#1A1E26"/></linearGradient>
      <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE2C4" stop-opacity=".55"/><stop offset=".45" stop-color="#FFE2C4" stop-opacity="0"/><stop offset=".55" stop-color="#C9D6F0" stop-opacity="0"/><stop offset="1" stop-color="#C9D6F0" stop-opacity=".35"/></linearGradient></defs>
      <rect x="96" y="132" width="208" height="308" rx="44" fill="url(#${id}c)"/>
      <path d="M96 170q0-38 44-38h120q44 0 44 38" fill="none" stroke="#FFFFFF" stroke-opacity=".06" stroke-width="2"/>
      <g class="imv-body">
        <path d="M30 440C34 384 52 342 112 322c26-9 50-18 70-24h36c20 6 44 15 70 24 60 20 78 62 82 118z" fill="url(#${id}j)"/>
        <path d="M30 440C34 384 52 342 112 322c26-9 50-18 70-24h36c20 6 44 15 70 24 60 20 78 62 82 118" fill="none" stroke="url(#${id}r)" stroke-width="2.4"/>
        ${front}
        <path d="M174 298l26 66M226 298l-26 66" stroke="#000" stroke-opacity=".3" stroke-width="3" fill="none"/>
      </g>
      <g class="imv-head">
        ${hairBack}
        <path d="M182 250h38l3 50h-44z" fill="#6E5A4E"/>
        <ellipse cx="202" cy="200" rx="45" ry="56" fill="url(#${id}s)"/>
        <ellipse cx="202" cy="200" rx="45" ry="56" fill="none" stroke="url(#${id}r)" stroke-width="2.4"/>
        ${hairTop}
      </g></svg>`;
  },

  /* ── 화면 (캡처 시안 구성 · 사이트 색) ──
     위: 면접 종류 · 지금 상태(누가 질문 중인지) · 녹화 · 진행 / 가운데: 면접장(3명이면 면접장 사진) / 아래: 면접 마치기 · 화면 옵션 · 답변 버튼 */
  POS: ['왼쪽', '가운데', '오른쪽'],
  build(){
    if(this.el) return this.el;
    const el = document.createElement('div'); el.id = 'imv'; el.className = IMV_THEME === 'dark' ? 'th-dark' : 'th-bright'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '실전 면접장');
    el.innerHTML = `
      <div class="imv-card">
        <div class="imv-hd">
          <div class="imv-hl"><span class="imv-kind" id="imv-kind"></span></div><div class="imv-hc"><span class="imv-status" id="imv-status"><i></i><b id="imv-status-t"></b></span></div>
          <div class="imv-hr"><span class="imv-rec" id="imv-rec" hidden><i></i>녹화 중</span><span class="imv-time" id="imv-time"></span><span class="imv-prog" id="imv-prog" aria-live="polite"></span></div>
        </div>
        <div class="imv-stage" id="imv-stage">
          <div class="imv-photo" id="imv-photo" hidden><div class="imv-photo-img" id="imv-photo-img"></div><div class="imv-shade" id="imv-shade"></div><div class="imv-spot" id="imv-spot"></div><div class="imv-say" id="imv-say" aria-hidden="true"><span class="imv-say-w"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><b id="imv-say-t">면접관</b></div></div>
          <div class="imv-scene" id="imv-scene" hidden>
            <div class="imv-room"><div class="imv-wall"></div><div class="imv-ceil"><i></i><i></i><i></i><i></i></div><div class="imv-panel"></div><div class="imv-window"><div class="imv-blind"></div></div>
              <svg class="imv-plant" viewBox="0 0 200 420" aria-hidden="true"><path d="M60 330h80l-10 90H70z" fill="#D9D3CA"/><path d="M60 330h80v14H60z" fill="#C9C1B6"/>
                <g fill="none" stroke-linecap="round"><path d="M100 330C96 260 70 200 40 150" stroke="#5E7A5A" stroke-width="5"/><path d="M100 330c4-80 30-150 64-196" stroke="#55724F" stroke-width="5"/><path d="M100 330c0-90-6-170-2-250" stroke="#4D6948" stroke-width="5"/></g>
                <g fill="#6F8F69"><ellipse cx="44" cy="150" rx="34" ry="13" transform="rotate(-38 44 150)"/><ellipse cx="160" cy="138" rx="36" ry="13" transform="rotate(34 160 138)"/><ellipse cx="98" cy="84" rx="13" ry="40"/><ellipse cx="70" cy="210" rx="30" ry="11" transform="rotate(-24 70 210)" fill="#7E9C77"/><ellipse cx="134" cy="206" rx="32" ry="11" transform="rotate(20 134 206)" fill="#7E9C77"/><ellipse cx="118" cy="128" rx="11" ry="34" transform="rotate(24 118 128)" fill="#5F7F59"/><ellipse cx="78" cy="122" rx="11" ry="32" transform="rotate(-26 78 122)" fill="#5F7F59"/></g></svg>
              <div class="imv-lamp"></div></div>
            <div class="imv-seats" id="imv-seats"></div>
            <div class="imv-table"><div class="imv-plates" id="imv-plates"></div></div>
          </div>
          <video class="imv-stagevid" id="imv-stagevid" playsinline preload="auto"></video>
          <div class="imv-tag" id="imv-tag"><span class="imv-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="imv-tag-t"></span></div>
          <div class="imv-basis" id="imv-basis" hidden><b>질문 근거</b><span id="imv-basis-t"></span></div>
          <div class="imv-cap" id="imv-cap" hidden></div>
          <div class="imv-mine" id="imv-mine" hidden aria-live="polite"><span class="imv-mine-l">내 답변</span><p id="imv-mine-t"></p></div>
          <div class="imv-lang" id="imv-lang" hidden><button type="button" onclick="Imv.lang()">영어 질문 · 한국어로 답할게요</button></div>
          <div class="imv-typed" id="imv-typed" hidden><textarea id="imv-typed-ta" rows="3" placeholder="여기에 답변을 적고 '답변 제출'을 눌러 주세요"></textarea></div>
          <div class="imv-ac" id="imv-ac" hidden role="alertdialog"><p id="imv-ac-t"></p><div><button type="button" class="k" onclick="AnsConfirm.keep()">이어서 말하기</button><button type="button" class="d" onclick="AnsConfirm.done()">답변 마치기</button></div></div>
          <div class="imv-pip" id="imv-pip" hidden><video id="imv-pip-v" muted playsinline autoplay></video><span>내 화면</span></div>
        </div>
        <div class="imv-foot">
          <button type="button" class="imv-end" onclick="Imv.endAsk()">면접 마치기</button>
          <div class="imv-fr">
            <button type="button" class="imv-done" id="imv-done" onclick="Imv.done()" disabled>질문을 듣는 중</button>
            <button type="button" class="imv-pause" id="imv-pause" hidden onclick="dialogPause()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>일시정지</button>
            <div class="imv-opt-wrap"><button type="button" class="imv-opt" id="imv-opt" aria-expanded="false" onclick="Imv.optToggle(event)">화면 옵션</button>
              <div class="imv-opt-menu" id="imv-opt-menu" hidden role="menu">
                <button type="button" role="menuitemcheckbox" id="imv-tg-cap" aria-pressed="false" onclick="Imv.toggleCap()"><span><b>질문 자막</b><small>면접관 질문을 글자로 보여 줘요</small></span><i class="sw"></i></button>
                <button type="button" role="menuitemcheckbox" id="imv-tg-mine" aria-pressed="false" onclick="Imv.toggleMine()"><span><b>내 답변 보기</b><small>말한 내용을 글자로 보여 줘요</small></span><i class="sw"></i></button>
                <button type="button" role="menuitemcheckbox" id="imv-tg-pip" aria-pressed="false" onclick="Imv.togglePip()"><span><b>내 화면 보기</b><small>숨겨도 녹화는 계속돼요</small></span><i class="sw"></i></button>
                <p class="imv-opt-note" id="imv-opt-note">면접관 사진은 AI로 만든 예시 이미지예요. 질문은 목소리로만 하고, 입 모양·영상은 아직 연결되지 않았어요.</p>
              </div></div>
          </div>
        </div>
      </div>
      <div class="imv-cd" id="imv-cd"><p>잠시 후 면접이 시작됩니다</p><b id="imv-cd-n"></b></div>`;
    document.body.appendChild(el); this.el = el;
    const ta = el.querySelector('#imv-typed-ta'); ta.addEventListener('input', ()=>{ const s = document.getElementById('steno-input'); if(s){ s.value = ta.value; try{ updateCharCount(); }catch(_){} } });
    // 기존 화면의 '답변 완료' 버튼 상태·답변 확인 창·영어 버튼을 그대로 따라감
    const stop = document.getElementById('btn-dialog-stop-listen');
    if(stop) new MutationObserver(()=>this.syncBtn()).observe(stop, { attributes: true, attributeFilter: ['disabled', 'class'] });
    const ac = document.getElementById('ans-confirm');
    if(ac) new MutationObserver(()=>{ const box = el.querySelector('#imv-ac'); box.hidden = ac.hidden; el.querySelector('#imv-ac-t').textContent = (document.getElementById('ac-text') || {}).textContent || ''; }).observe(ac, { attributes: true, attributeFilter: ['hidden'] });
    const lr = document.getElementById('iv-lang-row');
    if(lr) new MutationObserver(()=>{ el.querySelector('#imv-lang').hidden = lr.hidden; }).observe(lr, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('click', e=>{ const m = el.querySelector('#imv-opt-menu'); if(!m.hidden && !e.target.closest('.imv-opt-wrap')) this.optToggle(null, false); });
    return el;
  },
  syncBtn(){
    if(!this.el) return; const stop = document.getElementById('btn-dialog-stop-listen'), done = this.el.querySelector('#imv-done');
    const ready = StenoLoop.awaitingStart && StenoLoop.awaitingStart() && !StenoLoop.typedWait;
    const dis = !ready && !!(stop && stop.disabled) && !StenoLoop.typedWait;
    done.disabled = dis; done.classList.toggle('go', !!ready);
    done.textContent = ready ? '답변 시작하기' : StenoLoop.typedWait ? '답변 제출' : !dis ? '답변 완료' : this.phaseCls === 'thinking' ? '잠시만 기다려 주세요' : '질문을 듣는 중';
  },
  optToggle(e, force){ if(e) e.stopPropagation(); const m = this.el.querySelector('#imv-opt-menu'), b = this.el.querySelector('#imv-opt'); const open = force == null ? m.hidden : force; m.hidden = !open; b.setAttribute('aria-expanded', String(open)); },
  /** 면접관 자리: 3명이면 면접장 사진(왼쪽=여성, 가운데·오른쪽=남성), 그 밖에는 그림 */
  seats(){
    let ppl = []; try{ ppl = IvPanel.people(); }catch(_){}
    if(!ppl.length) ppl = [{ id: 'hr', n: '인사팀장' }, { id: 'lead', n: '현업 팀장' }];
    this.people = ppl.slice(0, 3).map(x=>this.P(x.id));
    const n = this.people.length, photo = n >= 1 && n <= 3, el = this.el;
    this.mode = photo ? 'photo' : 'scene';
    el.querySelector('#imv-photo').hidden = !photo; el.querySelector('#imv-scene').hidden = photo;
    try{ IvVoice.seatVoice = {}; }catch(_){}
    if(photo){
      const lo = this.layoutFor(this.people); this.layout = lo.layout; this.col = lo.col;
      try{ this.seatVoices(); }catch(e){ console.warn('[자리 목소리]', e); }
      const L = IMV_PHOTOS[this.layout], ph = el.querySelector('#imv-photo');
      el.querySelector('#imv-photo-img').style.backgroundImage = `url("${L.src}")`;
      ph.dataset.n = n; ph.dataset.lay = this.layout; ph.style.setProperty('--sw', L.sw + '%');
    } else {
      const s = el.querySelector('#imv-seats'), pl = el.querySelector('#imv-plates');
      s.dataset.n = this.people.length;
      s.innerHTML = this.people.map((p, i)=>`<div class="imv-seat" data-k="${i}"><div class="imv-halo"></div><div class="imv-fig">${p.idleImage ? `<img src="${escapeHtml(p.idleImage)}" alt="">` : this.svg(p, i)}</div><div class="imv-think"><i></i><i></i><i></i></div></div>`).join('');
      pl.innerHTML = this.people.map((p, i)=>`<div class="imv-plate" data-k="${i}"><b>${escapeHtml(p.role || p.name)}</b></div>`).join('');
      this.col = this.people.length === 1 ? [1] : [0, 2];
    }
    let kind = '모의면접'; try{ const fc = state.flowCtx || {}; kind = fc.review ? '복습 면접' : fc.purpose === 'major' ? '전공·경험' : fc.purpose === 'job' ? '기관·직무' : (state.selectedField ? state.selectedField.name + ' 면접' : '모의면접');
      const co = fc.job && fc.job.company; if(co && fc.purpose === 'job') kind += ` · ${co}`; }catch(_){}
    this.kindText = kind; el.querySelector('#imv-kind').textContent = kind + (this.isPractice ? ' · 연습형' : ' · 실전형');
    this.cur = -1; this.speaker(0);
  },
  /** 2026-11-12 사진 자리의 성별: 3명·2명(여성 포함)·1명(여성) 사진의 0번 자리만 여성 */
  seatGender(layout, c){ return c === 0 && ['3', '2a', '2s', '1f'].includes(layout) ? 'female' : 'male'; },
  /** 2026-11-17 목소리는 얼굴에 고정: 어떤 면접관이 앉든 그 얼굴의 목소리·높낮이로 말함 (속도와 말투는 면접관 설정) */
  seatVoices(){ const map = {};
    this.people.forEach((p, k)=>{ try{ const c = this.col[k], f = IvVoice.faceEff(c); if(!p || !f || !f.voice_id) return;
      map[p.id] = { voice_id: f.voice_id, gender: (f.voice_meta || {}).gender || this.seatGender(this.layout, c), name: f.voice_name || '', pitch: f.pitch || 0, seat: c }; }catch(_){} });
    IvVoice.seatVoice = map; },
  /** 사진 속 자리: 0 왼쪽(여성) · 1 가운데 · 2 오른쪽. 진행 면접관(첫 번째)은 가운데, 여성 면접관은 왼쪽 자리로 (면접 준비 창 미리보기도 같이 씀) */
  /** 가운데(나이 있는 얼굴)에 어울리는 정도: 임원 > 무반응형 > 그 밖 > 논리 검증형(젊은 쪽) */
  SENIOR: { exec: 3, quiet: 2, ethics: 2, lead: 1, press: 1, hr: 1, value: 1, data: 0, senior: 0, logic: 0 },
  layoutFor(people){
    const n = people.length, fem = people.findIndex(p=>p && p.gender === 'female'), col = new Array(n); let layout;
    const sen = i=>{ const p = people[i]; return p && this.SENIOR[p.id] != null ? this.SENIOR[p.id] : 1; };
    const top = idx=>idx.slice().sort((a, b)=>sen(b) - sen(a) || a - b)[0];   // 가장 연륜 있는 사람 (같으면 먼저 고른 사람)
    if(n >= 3){ const rest = [0, 1, 2]; if(fem >= 0){ col[fem] = 0; rest.splice(rest.indexOf(fem), 1); }
      const mid = top(rest); col[mid] = 1; rest.splice(rest.indexOf(mid), 1);
      if(fem >= 0) col[rest[0]] = 2;
      else { const young = rest.slice().sort((a, b)=>sen(a) - sen(b) || b - a)[0]; col[young] = 2; col[rest.find(x=>x !== young)] = 0; }
      layout = '3'; }
    else if(n === 2){ if(fem >= 0){ col[fem] = 0; col[1 - fem] = 1; layout = '2a'; } else { const mid = top([0, 1]); col[mid] = 1; col[1 - mid] = 2; layout = '2b'; } }
    else { col[0] = fem === 0 ? 0 : 1; layout = fem === 0 ? '1f' : '1m'; }
    if(layout === '2a' && ScriptDemo.on()) layout = '2s';   // 2026-11-23d 대본 시연 계정은 대본 영상 화면
    return { layout, col };
  },
  /** 시작·끝 멘트를 말할 사람: 3명 사진에서는 왼쪽(여성 얼굴) 자리 — 그 문장에 입 모양을 맞춘 영상이 있음. 그 밖에는 첫째(진행) 면접관 */
  hostIdx(){ try{ if(this.active && this.mode === 'photo' && (this.layout === '3' || this.layout === '2a' || this.layout === '2s') && this.col){ const k = this.col.indexOf(0); if(k >= 0) return k; } }catch(_){} return 0; },
  posFor(layout, c, n){ if(n === 1) return ''; const L = IMV_PHOTOS[layout]; if(n === 2) return (L && L.x[c] < 50) ? '왼쪽' : '오른쪽'; return this.POS[c] || ''; },
  posName(k){ const c = this.col ? this.col[k] : k, n = this.people.length; if(n === 1) return '';
    if(this.mode === 'photo' && n === 2){ const L = IMV_PHOTOS[this.layout]; return (L && L.x[c] < 50) ? '왼쪽' : '오른쪽'; }
    return this.POS[c] || ''; },
  who(k){ const p = this.people[k]; if(!p) return '면접관'; const pos = this.posName(k); return pos ? `${pos} 면접관` : `${p.role || p.name}`; },

  /* ── 입장 ── */
  enter(){   // '면접장 입장하기' (사용자 클릭 안에서 전체 화면 요청)
    try{ MobileAudio.unlock(); }catch(_){}
    this.armed = true;
    try{ const d = document.documentElement, rq = d.requestFullscreen || d.webkitRequestFullscreen; if(rq && !document.fullscreenElement){ const p = rq.call(d, { navigationUI: 'hide' }); if(p && p.catch) p.catch(()=>{}); } }catch(_){}
    SetupFlow.live();
  },
  begin(){
    if(!(this.armed || this.want())) return false;
    this.armed = false; this.active = true; try{ document.body.classList.add('imv-open'); }catch(_){} this.loadMedia().then(()=>{ try{ if(this.active) this.fitPhoto(); }catch(_){} });
    clearTimeout(this._lvT); this._lvT = setTimeout(()=>{ try{ if(this.active) Activity.log('imv_video', ImvLoop.diag()); }catch(_){} }, 8000);   // 2026-11-17k 영상 재생 상태 한 번 기록
    clearTimeout(this._lvT2); this._lvT2 = setTimeout(()=>{ try{ if(this.active) Activity.log('imv_video', Object.assign({ at: 45 }, ImvLoop.diag())); }catch(_){} }, 45000);   // 2026-11-18f 인사말·첫 질문이 지난 뒤 한 번 더 (어긋남·끊김 값이 쌓인 뒤)
    try{ ImvLoop.st = null; StenoVoice.cuts = 0; StenoVoice.lastCut = null; }catch(_){}
    const el = this.build(); this.seats();
    const pr = this.isPractice = this.practice();
    this.capOn = false; this.mineOn = false; this.mineText = ''; this.isFu = false; this.fuPrep = false; this.noteUntil = 0; this.closing = false; this.idx = 0;   // 2026-11-12 시안 규칙: 자막·내 답변·내 화면은 기본으로 숨기고 화면 옵션에서 켬 (연습형도 같음) this.capForced = false; this.pipOn = false; this.qText = ''; this.qid = ''; this.idx = 0; this.total = 0; this.rec = null; this.lastAnswerAt = 0; this.phaseCls = '';
    ['imv-tg-cap', 'imv-tg-pip', 'imv-tg-mine'].forEach(id=>el.querySelector('#' + id).setAttribute('aria-pressed', 'false'));
    if(state.imvPrefs && state.imvPrefs.cap){ this.capOn = true; el.querySelector('#imv-tg-cap').setAttribute('aria-pressed', 'true'); }   // 2026-11-12 준비 화면 2단계에서 '자막'을 켠 경우
    ['#imv-cap', '#imv-mine', '#imv-pip', '#imv-typed', '#imv-ac', '#imv-lang', '#imv-opt-menu'].forEach(s=>{ el.querySelector(s).hidden = true; });
    el.querySelector('#imv-pause').hidden = !pr; el.classList.toggle('pr', pr);
    el.querySelector('#imv-kind').textContent = (this.kindText || '모의면접') + (pr ? ' · 연습형' : ' · 실전형');
    el.setAttribute('aria-label', pr ? '면접장 (연습형)' : '면접장 (실전형)');
    el.querySelector('#imv-prog').textContent = ''; el.querySelector('#imv-time').textContent = ''; el.querySelector('#imv-rec').hidden = true;
    el.classList.remove('live', 'out'); el.classList.add('show', 'enter', IMV_THEME === 'dark' ? 'th-dark' : 'th-bright'); document.body.classList.add('imv-on');
    this.status(); this.syncBtn();
    ImvRec.reset();
    requestAnimationFrame(()=>{ try{ this.fitPhoto(); }catch(_){} });   // 화면이 보인 뒤 크기를 재서 사진 위치 맞춤
    return true;
  },
  countdown(){
    const el = this.el, n = el.querySelector('#imv-cd-n'), wait = ms=>new Promise(r=>setTimeout(r, ms));
    return (async ()=>{
      n.textContent = ''; n.classList.remove('pop');   // 2026-11-24l 지난 면접의 '1'이 남아 먼저 보이던 것
      await wait(700); n.textContent = '3'; el.classList.remove('enter'); el.classList.add('count');
      for(let k = 3; k >= 1; k--){ if(!this.active) return; n.textContent = k; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); await wait(1000); }
      el.classList.remove('count'); el.classList.add('live'); n.textContent = ''; try{ this.fitPhoto(); }catch(_){}
      if(state.imvPrefs && state.imvPrefs.pip && !this.pipOn){ try{ this.togglePip(); }catch(_){} }   // 2026-11-12 준비 화면 2단계에서 '내 얼굴 보기'를 켠 경우
      if(state.recPref !== false) ImvRec.start().then(ok=>{ if(this.active && ok){ el.querySelector('#imv-rec').hidden = false; } });   // 3단계에서 '내 모습 녹화하기'를 끄면 녹화하지 않음
      await wait(500);
    })();
  },

  /* ── 진행 (기존 면접 흐름의 이벤트를 받음) ── */
  ev(type, d){
    if(!this.active) return;
    const el = this.el;
    if(type === 'questions'){ this.total = d.list.length; this.prog(); }
    else if(type === 'await-start'){ this.fuPrep = false; this.phase('ready'); }
    else if(type === 'thinking'){ this.fuPrep = true; this.status(); }
    else if(type === 'closing'){ this.isFu = false; this.fuPrep = false; this.closing = true; this.status(); }   // 2026-11-23i
    else if(type === 'interim'){ setTimeout(()=>this.mine((document.getElementById('steno-input') || {}).value || (d && d.text) || ''), 0); }
    else if(type === 'question'){ this.idx = d.index; this.total = d.total; this.prog(); this.mine(''); if(this.fuPrep) this.noteUntil = Date.now() + 1800; this.isFu = false; this.fuPrep = false;
      this.qText = d.q.q; this.qid = String((d.q.qb && d.q.qb.qid) || d.q.id || d.q.dbId || ''); ImvRec.mark(d.q.q, 'question');
      { const bx = el.querySelector('#imv-basis'); if(bx){ const ib = d.q.ib; bx.hidden = !ib; if(ib) el.querySelector('#imv-basis-t').textContent = `인바디 리포트 · ${ib.basis}`; } }   /* 2026-11-17 리포트 근거 질문이면 어떤 항목에서 나온 질문인지 보여 줌 */ el.querySelector('#imv-typed').hidden = true; }
    else if(type === 'followup'){ this.mine(''); this.isFu = true; this.fuPrep = false; this.qText = d.followup; this.qid = ''; ImvRec.mark(d.followup, 'followup'); el.querySelector('#imv-typed').hidden = true; }
    else if(type === 'speaking'){ this.caption(d.text); this.stopTimer(); }
    else if(type === 'listening'){ this.startTimer(); el.querySelector('#imv-typed').hidden = true; }
    else if(type === 'listen-typed'){ const t = el.querySelector('#imv-typed'), ta = el.querySelector('#imv-typed-ta'); ta.value = (document.getElementById('steno-input') || {}).value || ''; t.hidden = false; setTimeout(()=>ta.focus(), 50); this.status(); this.syncBtn(); }
    else if(type === 'answer' || type === 'skipped'){ this.stopTimer(); this.lastAnswerAt = Date.now(); el.querySelector('#imv-typed').hidden = true; if(type === 'answer' && d && d.text) this.mine(d.text); }
    else if(type === 'done' || type === 'aborted'){ this.end(); }
  },
  prog(){ const p = this.el.querySelector('#imv-prog'); p.textContent = this.idx ? `${this.idx} / ${this.total || '–'}` : ''; },
  speaker(k){
    if(!this.el) return; k = Math.max(0, Math.min(k, this.people.length - 1)); this.cur = k;
    const el = this.el, c = this.col ? this.col[k] : k;
    el.querySelectorAll('.imv-seat').forEach((s, i)=>{ s.classList.toggle('on', i === k); s.classList.toggle('off', i !== k && this.people.length > 1); });
    el.querySelectorAll('.imv-plate').forEach((s, i)=>s.classList.toggle('on', i === k));
    const ph = el.querySelector('#imv-photo');
    if(ph && this.mode === 'photo'){ ph.dataset.c = c; this.fitPhoto(c); }
    const tag = el.querySelector('#imv-tag'); tag.dataset.c = this.mode === 'photo' ? c : (this.people.length === 1 ? 1 : c);
    const p = this.people[k];
    el.querySelector('#imv-tag-t').textContent = this.mode === 'photo' && this.people.length > 1 ? `${this.posName(k)} 면접관` : '면접관';
    { const st = el.querySelector('#imv-say-t'); if(st) st.textContent = (p && (p.role || p.name)) || '면접관'; }   /* 2026-11-17 말하는 면접관 아래 이름·소리 막대 */   // 2026-11-12 시안: 위치만 짧게
    this.status();
  },
  /** 2026-11-12 사진 맞추기: 세로로 긴 화면(휴대폰)에서는 사진을 옆으로 옮겨 질문하는 면접관 얼굴이 가운데 오게. 넓은 화면은 예전과 같음 */
  fitPhoto(c){
    if(!this.el || this.mode !== 'photo') return; if(c == null) c = this.col ? this.col[this.cur < 0 ? 0 : this.cur] : 1;
    const ph = this.el.querySelector('#imv-photo'), img = this.el.querySelector('#imv-photo-img'), st = this.el.querySelector('#imv-stage'); if(!ph || !img || !st) return;
    const L = IMV_PHOTOS[this.layout] || IMV_PHOTOS['3'], f = (L.x[c] != null ? L.x[c] : 50) / 100, A = this.layout === '3' ? 1535 / 863 : 16 / 9;
    const w = st.clientWidth || 1, h = st.clientHeight || 1, I = Math.max(w, h * A);   // cover: 사진의 화면상 가로 크기
    let p = 0.5; if(I - w > 1) p = Math.max(0, Math.min(1, (f * I - w / 2) / (I - w)));
    img.style.backgroundPosition = `${(p * 100).toFixed(2)}% 42%`;
    const sx = (f * I + (w - I) * p) / w * 100; ph.style.setProperty('--sx', sx.toFixed(2) + '%');
    try{ ImvMouth.sync(this, c); }catch(e){ console.warn('[면접관 입 그림]', e && e.message); }
    try{ ImvLoop.sync(this); }catch(e){ console.warn('[면접관 영상]', e && e.message); }
  },
  status(){
    if(!this.el) return; const t = this.el.querySelector('#imv-status-t'), st = this.el.querySelector('#imv-status');
    const who = this.who(this.cur), cls = this.phaseCls;
    st.dataset.p = cls || 'idle';
    if(state.dialogPaused){ t.textContent = '일시정지 중이에요'; return; }
    if(this.noteUntil > Date.now()){ t.textContent = '꼬리질문 없이 다음 질문으로 넘어가요'; clearTimeout(this._noteT); this._noteT = setTimeout(()=>this.status(), this.noteUntil - Date.now() + 30); return; }
    t.textContent = cls === 'speaking' ? (this.closing ? `${who}이 마무리 인사를 하고 있어요` : this.isFu ? `꼬리질문 · ${who}이 묻고 있어요` : !this.idx ? `${who}이 인사하고 있어요` : `${who}이 질문하고 있어요`)
      : cls === 'ready' ? (StenoLoop.typedWait ? '답변을 글로 입력해 주세요' : "준비되면 '답변 시작하기'를 눌러 주세요")
      : cls === 'listening' ? (StenoLoop.typedWait ? '답변을 글로 입력해 주세요' : '답변을 듣고 있어요')
      : cls === 'thinking' ? (this.fuPrep ? '꼬리질문을 준비하고 있어요' : '잠시만 기다려 주세요')
      : this.fuPrep ? '꼬리질문을 준비하고 있어요' : this.idx ? '잠시 후 다음 질문이 이어져요' : '면접관이 곧 인사를 건넬 거예요';
  },
  phase(cls){
    if(!this.el) return; this.phaseCls = cls || '';
    this.el.querySelectorAll('.imv-seat').forEach((s, i)=>{ const me = i === this.cur; s.classList.toggle('talk', me && cls === 'speaking'); s.classList.toggle('think', me && cls === 'thinking'); s.classList.toggle('listen', cls === 'listening'); });
    this.el.dataset.phase = this.phaseCls || 'idle';
    if(cls !== 'speaking') this.level(0);
    try{ ImvLoop.pick(); }catch(_){}
    this.status(); this.syncBtn(); this.mine(this.mineText);
  },
  /* 2026-11-24j 소리 크기 값(--lv)을 면접 화면 맨 위(#imv)에 쓰면 그 아래 모든 요소가 바뀐 것으로 처리돼 화면 전체를 1초에 여러 번 다시 그림(4K에서 면접관 영상 끊김의 큰 원인).
     소리 막대·상태 점처럼 실제로 쓰는 작은 요소에만 씀. 면접관 영상이 나오는 동안에는 영상 뒤에 가려진 사진 자리(seat)는 건드리지 않음 */
  level(v){ if(!this.el || !this.active) return; v = Math.max(0, Math.min(1, v || 0)).toFixed(3); if(this._lvV === v) return; this._lvV = v;
    const tg = (this._lvEls && this._lvEls.every(e=>e.isConnected && this.el.contains(e))) ? this._lvEls : (this._lvEls = [this.el.querySelector('#imv-say'), this.el.querySelector('#imv-status')].filter(Boolean)); tg.forEach(e=>e.style.setProperty('--lv', v));
    let vid = false; try{ vid = !!(ImvLoop.host && ImvLoop.host.classList.contains('lv-on')); }catch(_){}
    if(!vid){ const s = this.el.querySelector(`.imv-seat[data-k="${this.cur}"]`); if(s) s.style.setProperty('--lv', v); } },
  caption(t){ this.capText = t || ''; const c = this.el.querySelector('#imv-cap'); c.textContent = this.capText; c.hidden = !(this.capOn && this.capText); },
  voiceFail(){ if(this.capForced) return; this.capForced = true; this.capOn = true; this.el.querySelector('#imv-tg-cap').setAttribute('aria-pressed', 'true'); this.caption(this.capText); showToast('면접관 음성을 재생할 수 없어 질문을 자막으로 보여 드려요.', 'info'); },
  mine(t){ if(!this.el) return; this.mineText = String(t || '').trim(); const b = this.el.querySelector('#imv-mine'), p = this.el.querySelector('#imv-mine-t');
    p.textContent = this.mineText || '말하면 여기에 글자로 나와요'; p.classList.toggle('ph', !this.mineText);
    b.hidden = !(this.mineOn && (this.mineText || this.phaseCls === 'listening')) || !!StenoLoop.typedWait;
    this.mineFit(); },
  /* 2026-12-03 답변 중 글자가 들어올 때마다 화면이 잠깐 버벅이던 것: 글자가 바뀔 때마다 바로 칸 높이·스크롤을 재고(화면 배치를 그 자리에서 다시 계산)
     면접 화면 전체(#imv-stage)에 --mineH 를 다시 써서 영상까지 모두 다시 계산했음(CPU 기록에서 답변 시작 2.5초에 약 80ms).
     → 한 장면에 한 번만 재고, 높이가 실제로 바뀔 때만 씀. requestAnimationFrame 이 없으면 예전처럼 바로 */
  mineFit(){ if(this._mineRaf) return;
    const go = ()=>{ this._mineRaf = 0; if(!this.el) return; const b = this.el.querySelector('#imv-mine'), p = this.el.querySelector('#imv-mine-t'), st = this.el.querySelector('#imv-stage'); if(!b || !p) return;
      if(!b.hidden) p.scrollTop = p.scrollHeight;
      if(st){ const h = b.hidden ? '0px' : (b.offsetHeight + 12) + 'px'; if(st._mineH !== h){ st._mineH = h; st.style.setProperty('--mineH', h); } } };
    let id = 0; try{ if(typeof requestAnimationFrame === 'function') id = requestAnimationFrame(go); }catch(_){ id = 0; }
    if(id) this._mineRaf = id; else go(); },
  toggleMine(){ this.mineOn = !this.mineOn; this.el.querySelector('#imv-tg-mine').setAttribute('aria-pressed', String(this.mineOn)); this.mine(this.mineText); },
  toggleCap(){ this.capOn = !this.capOn; this.el.querySelector('#imv-tg-cap').setAttribute('aria-pressed', String(this.capOn)); this.caption(this.capText); },
  togglePip(){
    const st = state.cameraStream, has = !!(st && st.getVideoTracks().some(t=>t.readyState === 'live'));
    if(!has){ showToast('카메라가 꺼져 있어 내 화면을 볼 수 없어요. 녹화는 소리만 돼요.', 'info'); return; }
    this.pipOn = !this.pipOn; const box = this.el.querySelector('#imv-pip'), v = this.el.querySelector('#imv-pip-v');
    if(this.pipOn && v.srcObject !== st){ v.srcObject = st; try{ v.play(); }catch(_){} }
    box.hidden = !this.pipOn; this.el.querySelector('#imv-tg-pip').setAttribute('aria-pressed', String(this.pipOn));
    if(this.pipOn){ try{ this.optToggle(null, false); }catch(_){} }   // 2026-11-12 켜면 메뉴를 닫아 내 화면이 바로 보이게
  },
  startTimer(){ this.stopTimer(); this.ansT0 = Date.now(); const t = this.el.querySelector('#imv-time');
    const tick = ()=>{ const s = Math.floor((Date.now() - this.ansT0) / 1000); t.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    tick(); this.timer = setInterval(tick, 500); },
  stopTimer(){ if(this.timer){ clearInterval(this.timer); this.timer = null; } },
  done(){ if(StenoLoop.awaitingStart && StenoLoop.awaitingStart()){ try{ MobileAudio.unlock(); }catch(_){} StenoLoop.beginAnswer(); return; }
    if(StenoLoop.typedWait){ const ta = this.el.querySelector('#imv-typed-ta'), s = document.getElementById('steno-input'); if(s) s.value = ta.value; } try{ dialogStopListening(); }catch(_){} },
  lang(){ const b = document.getElementById('iv-lang-btn'); if(b) b.click(); },
  endAsk(){ try{ openConfirmEnd(); }catch(_){} },

  /* 면접관 말하기: 질문 영상이 있으면 영상, 없으면 기존 TTS. 답변 직후엔 1~2초 쉬고 말함 */
  videoFor(text){
    if(!this.active || !text) return '';
    const p = this.people[this.cur]; if(!p) return '';
    const v = p.questionVideos || {};
    if(text === this.qText && this.qid && v[this.qid]) return v[this.qid];
    if(!this.idx && v.greeting && /안녕하세요/.test(text)) return v.greeting;
    if(v.closing && /마치겠습니다|수고하셨습니다/.test(text)) return v.closing;
    return '';
  },
  playVideo(url, onDone){   // 질문 영상: 사진·그림 자리 위에 영상을 보여 줌 (면접관 한 명 영상이면 그 자리 쪽으로)
    const v = this.el && this.el.querySelector('#imv-stagevid'); if(!v) return false;
    const stage = this.el.querySelector('#imv-stage');
    const fin = ()=>{ v.onended = v.onerror = null; stage.classList.remove('vid'); if(onDone) onDone(); };
    v.src = url; v.muted = false; stage.classList.add('vid'); v.onended = fin; v.onerror = ()=>{ stage.classList.remove('vid'); fin(); };
    const p = v.play(); if(p && p.catch) p.catch(()=>{ stage.classList.remove('vid'); fin(); });
    return true;
  },
  stopVideo(){ if(!this.el) return; const v = this.el.querySelector('#imv-stagevid'); try{ v.pause(); }catch(_){} this.el.querySelector('#imv-stage').classList.remove('vid'); },

  /* ── 끝 ── */
  async end(){
    if(!this.active) return; this.active = false; try{ document.body.classList.remove('imv-open'); }catch(_){} this.stopTimer(); this.stopVideo(); try{ ImvLoop.off(); }catch(_){}
    const el = this.el; el.classList.add('out');
    try{ if(document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(()=>{}); }catch(_){}
    const rec = await ImvRec.stop(); this.rec = rec ? Object.assign(rec, { startTime: state.startTime }) : { startTime: state.startTime, url: '', marks: ImvRec.marks.slice() };
    try{ if(rec && rec.blob) ImvRec.upload(rec.blob, { marks: rec.marks, startTime: state.startTime }); }catch(_){}
    setTimeout(()=>{ el.classList.remove('show', 'live', 'out', 'count', 'enter'); document.body.classList.remove('imv-on'); const v = el.querySelector('#imv-pip-v'); if(v) v.srcObject = null; }, 450);
    setTimeout(()=>this.review(), 900);
  },

  /* ── 결과 화면 맨 위: 면접 복기 — 캡처 시안 5번: 왼쪽 녹화 영상 + 돌아볼 질문 / 오른쪽 답변 내용 · 전달 방식 ── */
  rvI: 0, rvTab: 'content',
  review(){
    const r = this.rec; if(!r || r.startTime !== state.startTime) return;
    const res = document.getElementById('screen-result'); if(!res || !res.classList.contains('active')) return;
    const qs = state.interviewQuestions || []; if(!qs.length) return;
    const used = new Set(), marks = r.marks || [];
    this.rvAt = qs.map(q=>{ const k = marks.findIndex((m, j)=>!used.has(j) && m.q === q.q); if(k >= 0){ used.add(k); return marks[k].t; } return null; });
    const fmt = t=>t == null ? '' : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    let box = document.getElementById('imv-review');
    if(!box){ box = document.createElement('section'); box.id = 'imv-review'; box.className = 'imv-rv'; const hero = res.querySelector('.result-hero'); if(hero) hero.after(box); else res.prepend(box); }
    let qn = 0; const opts = qs.map((q, i)=>{ if(!q.followup) qn++; return `<option value="${i}">${q.followup ? `꼬리질문 (질문 ${qn})` : `질문 ${qn}`} · ${escapeHtml(this.rvShort(q.q))}${this.rvAt[i] != null ? ` · ${fmt(this.rvAt[i])}` : ''}</option>`; }).join('');
    const tag = r.kind === 'audio' ? 'audio' : 'video';
    box.innerHTML = `<div class="imv-rv-h"><div><h2>내 답변, 함께 돌아볼까요?</h2><p>${r.url ? '녹화 영상은 이 기기 브라우저 안에서만 재생되고 서버에 올라가지 않아요.' : '카메라·마이크를 쓸 수 없어 녹화 영상은 없어요. 질문별 답변과 채점은 볼 수 있어요.'}</p></div>
        <div class="imv-rv-ha">${r.url ? `<a class="imv-rv-dl" href="${r.url}" download="모의면접_${new Date(state.startTime).toISOString().slice(0, 10)}.${/mp4/.test(r.blob && r.blob.type) ? 'mp4' : 'webm'}">영상 내려받기</a>` : ''}<button type="button" class="imv-rv-dl" onclick="document.getElementById('result-bars').scrollIntoView({behavior:'smooth'})">전체 리포트</button></div></div>
      <div class="imv-rv-grid">
        <div class="imv-rv-l">
          ${r.url ? `<div class="imv-rv-pl"><${tag} id="imv-rv-v" src="${r.url}" controls playsinline preload="metadata"></${tag}></div>` : `<div class="imv-rv-pl none"><b>녹화 영상이 없어요</b><small>다음 면접에서 카메라·마이크를 켜면 내 모습과 목소리를 다시 볼 수 있어요.</small></div>`}
          <label class="imv-rv-sel"><span>돌아볼 질문</span><select id="imv-rv-sel" onchange="Imv.rvGo(+this.value, true)">${opts}</select></label>
          <div id="imv-rv-delivery" class="imv-rv-delivery" hidden data-slot="전달 태도 피드백 (시선·표정·목소리 크기) — 다음 단계"></div>
        </div>
        <div class="imv-rv-r">
          <div class="imv-rv-tabs" role="tablist"><button type="button" role="tab" data-t="content" onclick="Imv.rvSetTab('content')">답변 내용</button><button type="button" role="tab" data-t="delivery" onclick="Imv.rvSetTab('delivery')">전달 방식</button></div>
          <div class="imv-rv-pane" id="imv-rv-pane"></div>
        </div>
      </div>`;
    this.rvGo(0, false); this.rvSetTab('content');
    if(!this._rvObs){ const rb = document.getElementById('result-bars'); if(rb){ this._rvObs = new MutationObserver(()=>{ clearTimeout(this._rvT); this._rvT = setTimeout(()=>this.rvPane(), 300); }); this._rvObs.observe(rb, { childList: true, subtree: true }); } }
  },
  rvShort(q){ q = String(q || ''); return q.length > 34 ? q.slice(0, 33) + '…' : q; },
  rvGo(i, seek){
    this.rvI = i; const sel = document.getElementById('imv-rv-sel'); if(sel && +sel.value !== i) sel.value = i;
    this.rvPane();
    const v = document.getElementById('imv-rv-v'), t = this.rvAt && this.rvAt[i];
    if(seek && v && t != null){ try{ v.currentTime = Math.max(0, t - 0.5); const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){} }
  },
  rvOpen(i){ this.rvGo(i, true); },
  rvSetTab(t){ this.rvTab = t; document.querySelectorAll('#imv-review .imv-rv-tabs button').forEach(b=>b.setAttribute('aria-selected', String(b.dataset.t === t))); this.rvPane(); },
  rvSections(i){   // 기존 채점 피드백에서 '잘한 점'·'고칠 점'·'바꿔 말하기' 꺼내기
    const a = (state.answerFeedback || [])[i], out = { good: [], fix: [], say: [] }; if(!a) return out;
    let txt = ''; try{ txt = buildFeedbackText(a); }catch(_){}
    String(txt).split(/\n\n+/).map(x=>x.trim()).forEach(b=>{
      const take = (k, arr)=>{ if(b.startsWith(k)){ let r = b.slice(k.length).replace(/^(\([^)]*\))?\s*[:：]?\s*/, '').trim(); if(r && !/(아직 없|내용이 아직|내용이 없)/.test(r)) arr.push(r); return true; } return false; };
      take('잘한 점', out.good) || take('고칠 점', out.fix) || take('바꿔 말하기', out.say);
    });
    if(!out.good.length && a.strengths) out.good = a.strengths.filter(Boolean).slice(0, 2);
    if(!out.fix.length && a.improvements) out.fix = a.improvements.filter(Boolean).slice(0, 2);
    return out;
  },
  rvPane(){
    const pane = document.getElementById('imv-rv-pane'); if(!pane) return;
    const i = this.rvI, q = (state.interviewQuestions || [])[i]; if(!q) return;
    const ans = (state.answerTexts || [])[i], grp = document.querySelector(`#result-bars .q-result-group[data-qi="${i}"]`);
    const gs = grp && grp.querySelector('.q-gs'), body = grp && grp.querySelector('.q-body');
    const head = `<h3 class="imv-rv-q">${escapeHtml(q.q)}</h3>${gs ? `<div class="imv-rv-gs">${gs.innerHTML}</div>` : ''}`;
    if(this.rvTab === 'delivery'){
      let d = ''; if(body){ const c = document.createElement('div'); body.querySelectorAll('.bar-row, .delivery-chips, .fc-note, .q-face, .time-limit').forEach(x=>c.appendChild(x.cloneNode(true))); d = c.innerHTML; }
      pane.innerHTML = head + (d ? `<div class="imv-rv-dv">${d}</div>` : '<p class="imv-rv-m">이 답변은 말하기 속도·답변 시간을 잴 수 없었어요 (글로 답했거나 답변이 없어요).</p>')
        + '<p class="imv-rv-soon">시선·표정·목소리 크기 같은 전달 태도 피드백은 다음 업데이트에서 이곳에 보여 드릴게요.</p>' + this.rvActs(i);
      return;
    }
    if(!(state.answerFeedback || [])[i] && !body){ pane.innerHTML = head + '<p class="imv-rv-m">채점 결과를 만드는 중이에요…</p>' + this.rvActs(i); return; }
    const s = this.rvSections(i), li = arr=>arr.map(x=>`<p>${escapeHtml(x)}</p>`).join('');
    pane.innerHTML = head
      + `<div class="imv-rv-b good"><h4>이 점은 좋았어요</h4>${s.good.length ? li(s.good) : '<p class="imv-rv-m">이번 답변에서는 아직 찾지 못했어요. 아래 고칠 점부터 연습해 보세요.</p>'}</div>`
      + `<div class="imv-rv-b fix"><h4>다음에는 이렇게 말해보세요</h4>${s.fix.length || s.say.length ? li(s.fix) + (s.say.length ? `<p class="say">${escapeHtml(s.say[0])}</p>` : '') : '<p class="imv-rv-m">크게 고칠 점은 없었어요.</p>'}</div>`
      + `<details class="imv-rv-ans"><summary>내 답변 보기</summary><p>${ans ? escapeHtml(ans) : '기록된 답변이 없어요.'}</p></details>`
      + this.rvActs(i);
  },
  rvActs(i){ return `<div class="imv-rv-act"><button type="button" class="pri" onclick="Imv.rvRetry(${i})">같은 질문 다시 연습</button><button type="button" onclick="Imv.rvFull(${i})">채점 근거 자세히</button></div>`; },
  rvRetry(i){ const b = [...document.querySelectorAll(`#result-bars .q-result-group[data-qi="${i}"] .pk-tools button`)].find(x=>/다시 답하기/.test(x.textContent)); if(b) b.click(); else showToast('이 질문은 다시 답하기를 할 수 없어요 (로그인이 필요해요).', 'info'); },
  rvFull(i){ const g = document.querySelector(`#result-bars .q-result-group[data-qi="${i}"]`); if(!g) return; g.classList.add('open'); const h = g.querySelector('.q-head'); if(h) h.setAttribute('aria-expanded', 'true'); g.scrollIntoView({ behavior: 'smooth', block: 'start' }); },

  init(){
    if(!document.getElementById('imv-css')) document.head.insertAdjacentHTML('beforeend', '<style id="imv-css">' + IMV_CSS + '</style>');
    // 면접관 말하기 감싸기 (영상 우선 · 질문 사이 쉼)
    const sp = StenoVoice.speak, st = StenoVoice.stop, pf = StenoVoice.prefetch;
    if(typeof pf === 'function') StenoVoice.prefetch = function(text){ try{ if(Imv.active && ImvLoop.syncFor(text, true)) return; }catch(_){} return pf.apply(this, arguments); };   // 저장해 둔 목소리 파일을 쓸 문장은 미리 만들지 않음
    StenoVoice.stop = function(){ Imv._sTok++; try{ Imv.stopVideo(); }catch(_){} try{ const se = ImvLoop._sync, v = se && se.own && ImvLoop.vids && ImvLoop.vids[se.key]; if(v){ v.pause(); v.muted = true; } }catch(_){}   // 2026-11-23f 대본 영상 소리도 함께 멈춤 (일시정지·면접 마치기)
      return st.apply(this, arguments); };
    StenoVoice.speak = async function(text, onDone, opts){
      if(!Imv.active) return sp.apply(this, arguments);
      const my = ++Imv._sTok;
      const gap = Imv.lastAnswerAt ? 700 - (Date.now() - Imv.lastAnswerAt) : 0;   // 실제 면접처럼 답변과 다음 말 사이에 잠깐 쉼 (2026-11-12z7 1.4초 → 0.7초)
      if(gap > 0) await new Promise(r=>setTimeout(r, gap));
      Imv.lastAnswerAt = 0;
      if(my !== Imv._sTok) return;
      const url = Imv.videoFor(text);
      if(url){ st.call(this); Imv._sTok = my; if(Imv.playVideo(url, onDone)) return; }
      // 2026-11-18f 이 면접에서 처음 말하기 전에, 듣는 영상과 지금 말할 영상이 준비될 때까지 기다림 (최대 7초). 인터넷이 느려도 말하는 도중에 화면이 바뀌지 않게
      if(ImvLoop.vids && ImvLoop._waitKey !== ImvLoop.key){ ImvLoop._waitKey = ImvLoop.key;
        try{ const s0 = ImvLoop.syncFor(text), c0 = Imv.col ? Imv.col[Imv.cur < 0 ? 0 : Imv.cur] : 0; await ImvLoop.waitReady(['idle', s0 ? s0.key : 't' + c0], 7000); }catch(_){}
        if(my !== Imv._sTok) return; }
      // 2026-11-17 정해진 말(첫인사·끝인사): 그 문장에 입 모양을 맞춘 영상이 있으면, 영상을 맞출 때 쓴 목소리 파일을 재생하고 영상이 그 소리를 따라감
      // 2026-11-23e 대본 영상(own): 소리와 그림이 한 파일에 들어 있는 영상을 소리까지 그대로 재생 (원본 영상처럼 입과 소리가 같은 재생기에서 맞음)
      { const se0 = ImvLoop.syncFor(text); if(se0 && se0.own && !ImvLoop.okNow(se0.key)){ try{ await ImvLoop.waitReady([se0.key], 15000); }catch(_){} if(my !== Imv._sTok) return; }   // 2026-11-23g 인터넷이 느려도 대본 영상이 준비될 때까지 잠깐 기다림
        const se = ImvLoop.syncFor(text), v = se && se.own && ImvLoop.okNow(se.key) && ImvLoop.vids && ImvLoop.vids[se.key];
        if(v){ StenoVoice._seq++; try{ st.call(StenoVoice); }catch(_){} if(my !== Imv._sTok) Imv._sTok = my;
          ImvLoop._sync = se; StenoVoice.audio = v;
          try{ v.pause(); v.playbackRate = 1; v.currentTime = 0; }catch(_){} v.muted = false; v.defaultMuted = false; v.volume = 1;
          try{ ImvLip.begin(sanitizeForSpeech(text), v); }catch(_){}
          return new Promise(res=>{ let done = false;
            const fin = ()=>{ if(done) return; done = true; v.removeEventListener('ended', fin); v.muted = true; if(StenoVoice.audio === v) StenoVoice.audio = null; if(ImvLoop._sync === se) ImvLoop._sync = null; res(); if(onDone) onDone(); };
            v.addEventListener('ended', fin);
            playWithGate(v).then(()=>{ try{ ImvLoop.pick(); }catch(_){} }).catch(()=>{ v.muted = true; fin(); }); }); } }
      { const se = ImvLoop.syncFor(text); if(se){ se.novid = !ImvLoop.okNow(se.key); ImvLoop._sync = se; const fin = function(){ if(ImvLoop._sync === se) ImvLoop._sync = null; if(onDone) return onDone.apply(this, arguments); }; return sp.call(this, text, fin, Object.assign({}, opts || {}, { url: se.audio })); } }
      // 목소리가 재생되지 않으면(TTS 실패·미지원 브라우저) 질문을 못 들으니 자막을 자동으로 켬
      const t0 = Date.now(), done = function(){ if(Imv.active && text && String(text).length > 8 && Date.now() - t0 < 700) Imv.voiceFail(); if(onDone) return onDone.apply(this, arguments); };
      return sp.call(this, text, done, opts);
    };
    // 결과 화면이 열리면 복기 칸
    const ss = window.showScreen;
    if(typeof ss === 'function') window.showScreen = function(id){ const r = ss.apply(this, arguments); if(id === 'screen-result' && Imv.rec && Imv.rec.startTime === state.startTime) setTimeout(()=>Imv.review(), 400); if(id !== 'screen-result'){ const b = document.getElementById('imv-review'); if(b && !(Imv.rec && Imv.rec.startTime === state.startTime)) b.remove(); } return r; };
    // 실전 모드에서는 화면 안내 토스트(tipOnce)를 띄우지 않음
    const to = window.tipOnce; if(typeof to === 'function') window.tipOnce = function(){ if(Imv.active) return; return to.apply(this, arguments); };
    window.addEventListener('resize', ()=>{ try{ if(Imv.active) Imv.fitPhoto(); }catch(_){} });
    document.addEventListener('keydown', e=>{ if(!Imv.active || !Imv.el || !Imv.el.classList.contains('live')) return; if(e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !Imv.el.querySelector('#imv-done').disabled) Imv.done(); });
  },
};
const IMV_CSS = `
body.imv-on{overflow:hidden}
body.imv-on #fb-fab, body.imv-on #help-fab, body.imv-on .help-fab, body.imv-on .fb-fab, body.imv-on .pg-i, body.imv-on #pg-pop{display:none !important}
#imv{position:fixed;inset:0;z-index:95;display:none;background:#1A1F28;color:#E9EDF4;font-family:Pretendard,'Noto Sans KR',system-ui,sans-serif;overflow:hidden;user-select:none;--acc:#E0582C}
#imv.show{display:block}
#imv .imv-room{position:absolute;inset:0;background:radial-gradient(120% 85% at 50% 16%,#4A5466 0%,#343C4B 48%,#1E232D 100%)}
#imv .imv-wall{position:absolute;inset:0 0 30% 0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 1px,transparent 1px 11.5cqw),linear-gradient(180deg,rgba(255,255,255,.06),rgba(0,0,0,0) 60%)}
#imv .imv-window{position:absolute;top:9cqh;right:6cqw;width:15cqw;height:34cqh;border-radius:6px;background:repeating-linear-gradient(180deg,rgba(226,236,250,.18) 0 2px,rgba(226,236,250,.06) 2px 14px);box-shadow:0 0 140px 30px rgba(190,208,236,.14);opacity:.9}
#imv .imv-lamp{position:absolute;top:-18cqh;left:50%;width:100cqw;height:100cqh;transform:translateX(-50%);background:radial-gradient(50% 50% at 50% 50%,rgba(255,238,214,.20),rgba(255,238,214,0) 72%)}
#imv .imv-seats{position:absolute;left:50%;bottom:19cqh;transform:translateX(-50%);display:flex;align-items:flex-end;justify-content:center;gap:clamp(30px,5cqw,120px);width:96cqw}
#imv .imv-seat{position:relative;width:clamp(280px,min(31cqw,60cqh),660px);aspect-ratio:400/440;transition:transform .8s cubic-bezier(.2,.7,.2,1),filter .8s ease,opacity .8s ease;transform-origin:50% 100%;--lv:0}
#imv .imv-seats[data-n="1"] .imv-seat{width:clamp(300px,min(34cqw,64cqh),700px)}
#imv .imv-seats[data-n="3"] .imv-seat{width:clamp(220px,min(25cqw,50cqh),520px)}
#imv .imv-seat.off{filter:brightness(.8) saturate(.8);transform:scale(.97)}
#imv .imv-seat.on{filter:brightness(1.15);transform:scale(1.04)}
#imv .imv-fig{position:absolute;inset:0;animation:imvBreath 5.4s ease-in-out infinite;transform-origin:50% 100%}
#imv .imv-seat[data-k="1"] .imv-fig{animation-delay:-2.3s}#imv .imv-seat[data-k="2"] .imv-fig{animation-delay:-3.9s}
#imv .imv-fig img,#imv .imv-svg{width:100%;height:100%;display:block;object-fit:contain;object-position:50% 100%}
#imv .imv-head{transform-box:fill-box;transform-origin:50% 95%;transition:transform .14s linear;transform:translateY(calc(var(--lv) * -2px)) rotate(calc(var(--lv) * 1deg))}
#imv .imv-seat.listen.on .imv-head{animation:imvNod 6s ease-in-out infinite}
#imv .imv-halo{position:absolute;left:0;right:0;top:4%;bottom:10%;border-radius:50%;background:radial-gradient(46% 42% at 50% 44%,rgba(255,206,160,.26),rgba(255,206,160,0) 72%);opacity:0;transition:opacity .6s ease;transform:scale(calc(.94 + var(--lv) * .1))}
#imv .imv-seat.on .imv-halo{opacity:.55}
#imv .imv-seat.talk .imv-halo{opacity:calc(.6 + var(--lv) * .4)}
#imv .imv-vid{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:18px;opacity:0;transition:opacity .3s}
#imv .imv-seat.vid .imv-vid{opacity:1}#imv .imv-seat.vid .imv-fig{opacity:0}
#imv .imv-think{position:absolute;left:50%;top:10%;transform:translateX(-50%);display:flex;gap:6px;padding:8px 12px;border-radius:999px;background:rgba(255,255,255,.08);opacity:0;transition:opacity .4s}
#imv .imv-think i{width:6px;height:6px;border-radius:50%;background:#DCE3EE;animation:imvDot 1.2s ease-in-out infinite}#imv .imv-think i:nth-child(2){animation-delay:.15s}#imv .imv-think i:nth-child(3){animation-delay:.3s}
#imv .imv-seat.think .imv-think{opacity:1}
#imv .imv-table{position:absolute;left:-6cqw;right:-6cqw;bottom:0;height:22cqh;background:linear-gradient(180deg,#5A4637 0%,#47372C 18%,#2C221C 100%);clip-path:polygon(9% 0,91% 0,100% 100%,0 100%);box-shadow:0 -1px 0 rgba(255,236,214,.14) inset}
#imv .imv-table::before{content:"";position:absolute;left:9%;right:9%;top:0;height:2px;background:linear-gradient(90deg,transparent,rgba(255,226,196,.35),transparent)}
#imv .imv-plates{position:absolute;left:50%;top:1.1cqh;transform:translateX(-50%);display:flex;justify-content:center;gap:clamp(30px,5cqw,120px);width:96cqw}
#imv .imv-plate{width:clamp(280px,min(31cqw,60cqh),660px);display:flex;justify-content:center}
#imv .imv-seats[data-n="3"] ~ .imv-table .imv-plate{width:clamp(220px,min(25cqw,50cqh),520px)}
#imv .imv-plate b{padding:5px 14px;border-radius:4px;background:linear-gradient(180deg,#E9ECF1,#C9CED6);color:#2A303B;font-size:clamp(11px,.85cqw,15px);font-weight:700;letter-spacing:.02em;box-shadow:0 6px 14px rgba(0,0,0,.45);opacity:.78;transition:opacity .6s}
#imv .imv-plate.on b{opacity:1}
#imv .imv-vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(140% 110% at 50% 40%,transparent 60%,rgba(0,0,0,.32) 100%)}
#imv .imv-seats,#imv .imv-table{transition:opacity 1.1s ease}
/* ── 밝은 실제 면접실 (IMV_THEME = 'bright') ── */
#imv.th-bright{background:#E7E3DD}
#imv.th-bright .imv-room{background:none}
#imv.th-bright .imv-wall{inset:0;background:linear-gradient(180deg,#F1EEEA 0%,#E9E5DF 55%,#DCD6CE 100%)}
#imv.th-bright .imv-ceil{position:absolute;left:0;right:0;top:0;height:5.5cqh;background:linear-gradient(180deg,#F7F6F3,#ECE9E4);box-shadow:0 1px 0 rgba(0,0,0,.06)}
#imv.th-bright .imv-ceil i{position:absolute;top:1.6cqh;width:9cqw;height:1.2cqh;border-radius:999px;background:#FFFDF8;box-shadow:0 0 30px 10px rgba(255,250,236,.9),0 40cqh 160px 40px rgba(255,246,226,.25)}
#imv.th-bright .imv-ceil i:nth-child(1){left:12%}#imv.th-bright .imv-ceil i:nth-child(2){left:35%}#imv.th-bright .imv-ceil i:nth-child(3){left:58%}#imv.th-bright .imv-ceil i:nth-child(4){left:81%}
#imv.th-bright .imv-panel{position:absolute;left:50%;transform:translateX(-50%);top:15cqh;bottom:20cqh;width:min(62cqw,1180px);border-radius:3px;background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(0,0,0,.08)),repeating-linear-gradient(90deg,#B9A185 0 1.7cqw,#A88E71 1.7cqw calc(1.7cqw + 2px));box-shadow:0 18px 40px rgba(60,44,30,.18),inset 0 0 0 1px rgba(0,0,0,.05)}
#imv.th-bright .imv-window{top:12cqh;right:2cqw;width:16cqw;height:50cqh;border-radius:2px;opacity:1;background:linear-gradient(90deg,transparent calc(50% - 3px),#CBD0D6 calc(50% - 3px) calc(50% + 3px),transparent calc(50% + 3px)),linear-gradient(180deg,#D7E6F3 0%,#E9F1F8 55%,#F4F7FA 100%);border:7px solid #D3D7DC;box-shadow:inset 0 0 40px rgba(255,255,255,.7),0 0 120px 30px rgba(236,244,252,.55)}
#imv.th-bright .imv-blind{position:absolute;left:0;right:0;top:0;height:34%;background:repeating-linear-gradient(180deg,#EEF0F2 0 9px,#DADDE1 9px 11px);box-shadow:0 2px 6px rgba(0,0,0,.08)}
#imv.th-bright .imv-plant{position:absolute;left:3cqw;bottom:19cqh;height:40cqh;width:auto;opacity:.95}
#imv.th-bright .imv-lamp{top:-30cqh;width:110cqw;height:110cqh;background:radial-gradient(50% 50% at 50% 50%,rgba(255,252,244,.55),rgba(255,252,244,0) 70%)}
#imv.th-bright .imv-vignette{background:radial-gradient(150% 120% at 50% 40%,transparent 62%,rgba(40,30,20,.14) 100%)}
#imv.th-bright .imv-seat.off{filter:brightness(.94) saturate(.85);transform:scale(.97)}
#imv.th-bright .imv-seat.on{filter:brightness(1.06) drop-shadow(0 18px 30px rgba(40,30,20,.25));transform:scale(1.045)}
#imv.th-bright .imv-halo{background:radial-gradient(46% 42% at 50% 44%,rgba(255,250,238,.55),rgba(255,250,238,0) 72%)}
#imv.th-bright .imv-table{background:linear-gradient(180deg,#B8916C 0%,#A47F5D 14%,#7E6048 60%,#5E4636 100%);box-shadow:0 -1px 0 rgba(255,255,255,.35) inset}
#imv.th-bright .imv-table::before{background:linear-gradient(90deg,transparent,rgba(255,244,228,.7),transparent)}
#imv.th-bright .imv-think{background:rgba(255,255,255,.75);box-shadow:0 4px 12px rgba(0,0,0,.1)}#imv.th-bright .imv-think i{background:#5A6170}
#imv.th-dark .imv-ceil,#imv.th-dark .imv-panel,#imv.th-dark .imv-blind,#imv.th-dark .imv-plant{display:none}
@keyframes imvBreath{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-.45%) scale(1.006)}}
@keyframes imvNod{0%,72%,100%{transform:rotate(0)}78%{transform:rotate(1.2deg) translateY(1px)}86%{transform:rotate(0)}}
@keyframes imvDot{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}
@keyframes imvRec{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes imvPop{0%{opacity:0;transform:scale(.85)}20%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:scale(1.04)}}
/* ── 2026-11-11 캡처 시안 구성 · 사이트 색 (흰 바탕 · #1c1c1e 글자 · #e8532a 버튼) ── */
#imv{--bg:#faf9f7;--ink:#2b2521;--ink2:#6a5b51;--ink3:#6a5b51;--line:#ded5ce;--surf:#f3ede7;--acc:#bd411b;--acc-ink:#bd411b;--acc-soft:#f3ede7;--err:#a12e28;--ok:#2E7D57;background:var(--bg) !important;color:var(--ink);padding:clamp(10px,1.6vw,24px);box-sizing:border-box}
#imv.show{display:flex}
#imv [hidden]{display:none !important}
#imv .imv-card{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:14px;overflow:hidden;box-shadow:none}
#imv .imv-hd{flex:none;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:16px;padding:0 clamp(18px,2vw,32px);height:clamp(52px,6.4vh,68px);border-bottom:1px solid var(--line)}
#imv .imv-hl{display:flex;align-items:center;gap:18px;min-width:0}
#imv .imv-hc{display:flex;justify-content:center;min-width:0}
#imv .imv-kind{font-size:clamp(14px,1vw,16px);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
#imv .imv-status{display:inline-flex;align-items:center;gap:9px;font-size:clamp(15px,1.1vw,18px);font-weight:600;color:var(--ink);white-space:nowrap;max-width:46vw;overflow:hidden;text-overflow:ellipsis}
#imv .imv-status i{width:9px;height:9px;border-radius:50%;background:#c9c6c0;flex:none;transition:background .3s}
#imv .imv-status[data-p="speaking"] i{background:var(--acc);box-shadow:0 0 0 calc(3px + var(--lv,0) * 6px) rgba(189,65,27,.18)}
#imv .imv-status[data-p="ready"] i{background:var(--acc)}
#imv .imv-status[data-p="listening"] i{background:var(--ok);animation:imvRec 1.6s ease-in-out infinite}
#imv .imv-status[data-p="thinking"] i{background:#d8a23a;animation:imvRec 1s ease-in-out infinite}
#imv .imv-hr{display:flex;align-items:center;justify-content:flex-end;gap:18px;min-width:0}
#imv .imv-rec{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:var(--ink3)}
#imv .imv-rec i{width:8px;height:8px;border-radius:50%;background:#E5483B;animation:imvRec 1.6s ease-in-out infinite}
#imv .imv-time{font-size:13px;color:var(--ink2);font-variant-numeric:tabular-nums;min-width:40px;text-align:right}
#imv .imv-prog{font-size:clamp(14px,1vw,16px);font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums;letter-spacing:.04em}
#imv .imv-stage{position:relative;flex:1;min-height:0;overflow:hidden;background:#d9d6cf;container-type:size}
/* 면접관 3명: 면접장 사진 */
#imv .imv-photo{position:absolute;inset:0;--c:1}
/* 2026-12-03 말하는 사람이 바뀌면 면접관 화면 전체가 툭 밀리던 것(작은 화면 23~46화소, 큰 화면 43~86화소): 화면을 조금 키워 보여 주는데 그 기준점(--sx)이 순간이동했음.
   그늘(말하는 사람 쪽만 밝게)도 함께 순간이동 → --sx 를 부드럽게 바뀌는 값으로 등록해 1.1초에 걸쳐 옮김(기준점·그늘·이름표가 함께, 카메라가 옮겨 가듯). 등록을 모르는 브라우저는 예전처럼 바로 바뀜 */
@property --sx{syntax:'<percentage>';inherits:true;initial-value:50%}
#imv .imv-photo{transition:--sx 1.1s cubic-bezier(.2,.7,.2,1)}
@media (prefers-reduced-motion:reduce){#imv .imv-photo{transition:none}}
#imv .imv-photo-img{position:absolute;inset:0;background-size:cover;background-position:50% 42%;transform-origin:50% 60%;transition:transform 1.1s cubic-bezier(.2,.7,.2,1),background-position .9s cubic-bezier(.2,.7,.2,1);animation:imvBreathP 9s ease-in-out infinite}
#imv .imv-photo:not([data-n="1"]) .imv-photo-img{transform:scale(1.035);transform-origin:var(--sx,50%) 55%}
#imv .imv-shade{position:absolute;inset:0;opacity:1;transition:opacity .9s ease,background-position .8s;pointer-events:none;background:radial-gradient(ellipse var(--sw,24%) 85% at var(--sx,50%) 60%,rgba(28,28,30,0) 55%,rgba(28,28,30,.34) 100%)}
#imv .imv-photo[data-n="1"] .imv-shade{display:none}
#imv[data-phase="listening"] .imv-shade,#imv[data-phase="idle"] .imv-shade{opacity:.35}
#imv .imv-spot{position:absolute;bottom:0;height:5px;width:22%;left:calc(var(--sx,50%) - 11%);border-radius:4px 4px 0 0;background:var(--acc);opacity:0;transition:left .8s cubic-bezier(.2,.7,.2,1),opacity .4s}
#imv[data-phase="speaking"] .imv-spot{opacity:calc(.55 + var(--lv,0) * .45)}
#imv .imv-mp{position:absolute;pointer-events:none;opacity:0;transition:opacity .14s ease,left .9s cubic-bezier(.2,.7,.2,1),top .9s cubic-bezier(.2,.7,.2,1);-webkit-mask-image:radial-gradient(ellipse 50% 50% at 50% 52%,#000 58%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at 50% 52%,#000 58%,transparent 100%)}
#imv .imv-mp.talk{opacity:1}
#imv .imv-mp img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;opacity:0;transition:opacity .07s linear}
#imv .imv-mp img.on{opacity:1}
@media (prefers-reduced-motion:reduce){#imv .imv-mp{display:none}}
/* 2026-11-17 누가 말하는지 또렷하게 (립싱크 대신): 말하는 면접관 쪽으로 조금 더 다가가고, 다른 면접관은 어둡게, 얼굴 아래 이름표에 목소리 막대 */
#imv[data-phase="speaking"] .imv-photo:not([data-n="1"]) .imv-photo-img{transform:scale(1.07)}
#imv .imv-shade{background:radial-gradient(ellipse var(--sw,24%) 88% at var(--sx,50%) 58%,rgba(20,18,17,0) 52%,rgba(20,18,17,.5) 100%)}
#imv .imv-say{position:absolute;left:var(--sx,50%);bottom:clamp(54px,11cqh,120px);transform:translate(-50%,10px);display:inline-flex;align-items:center;gap:10px;padding:8px 15px 8px 12px;border-radius:999px;background:rgba(18,15,13,.62);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.16);color:#fff;font-size:clamp(13px,1vw,16px);font-weight:700;white-space:nowrap;opacity:0;pointer-events:none;transition:left .8s cubic-bezier(.2,.7,.2,1),opacity .35s,transform .35s;box-shadow:0 10px 26px rgba(0,0,0,.28)}
#imv[data-phase="speaking"] .imv-photo:not([data-n="1"]) .imv-say{opacity:1;transform:translate(-50%,0)}
#imv .imv-photo.fullon .imv-say{left:50%} #imv .imv-photo.fullon .imv-spot{opacity:0} #imv .imv-photo[data-lay="2s"] .imv-shade{display:none}
#imv .imv-say b{font-weight:700;letter-spacing:-.01em}
#imv .imv-say-w{display:inline-flex;align-items:center;gap:3px;height:20px}
#imv .imv-say-w i{width:3px;height:6px;border-radius:2px;background:#ff8a5c;transform-origin:center;animation:imvSay .9s ease-in-out infinite;animation-play-state:paused}
#imv[data-phase="speaking"] .imv-say-w i{animation-play-state:running}
#imv .imv-say-w i:nth-child(1){height:calc(5px + var(--lv,0) * 8px);animation-delay:-.1s}#imv .imv-say-w i:nth-child(2){height:calc(6px + var(--lv,0) * 12px);animation-delay:-.45s}#imv .imv-say-w i:nth-child(3){height:calc(6px + var(--lv,0) * 15px);animation-delay:-.2s}#imv .imv-say-w i:nth-child(4){height:calc(7px + var(--lv,0) * 13px);animation-delay:-.65s}#imv .imv-say-w i:nth-child(5){height:calc(6px + var(--lv,0) * 15px);animation-delay:-.3s}#imv .imv-say-w i:nth-child(6){height:calc(6px + var(--lv,0) * 11px);animation-delay:-.55s}#imv .imv-say-w i:nth-child(7){height:calc(5px + var(--lv,0) * 8px);animation-delay:-.15s}
@keyframes imvSay{0%,100%{transform:scaleY(.55)}50%{transform:scaleY(1)}}
@media (prefers-reduced-motion:reduce){#imv .imv-say-w i{animation:none}#imv[data-phase="speaking"] .imv-photo:not([data-n="1"]) .imv-photo-img{transform:scale(1.035)}}
/* 2026-11-17 면접관 영상 (듣는 영상·말하는 영상): 사진과 같은 자리에 겹쳐 놓고 부드럽게 바꿈 */
#imv .imv-lv{position:absolute;inset:0;pointer-events:none}
#imv .imv-lv video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:var(--op,50% 42%);opacity:0;z-index:1;transition:opacity .25s ease,object-position .9s cubic-bezier(.2,.7,.2,1),-webkit-mask-position .9s cubic-bezier(.2,.7,.2,1),mask-position .9s cubic-bezier(.2,.7,.2,1);pointer-events:none}
#imv .imv-lv video.lv-mask{-webkit-mask-size:cover;mask-size:cover;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:var(--op,50% 42%);mask-position:var(--op,50% 42%)}   /* 2026-11-20a 말하는 사람 자리만 (영상과 똑같이 맞춰 자름) */
#imv .imv-lv video.base{opacity:1;z-index:0}   /* 듣는 영상: 늘 맨 아래 */
#imv .imv-lv video.was{opacity:1;z-index:1;transition:object-position .9s cubic-bezier(.2,.7,.2,1)}
#imv .imv-lv video.on{opacity:1;z-index:2}
#imv .imv-lv.quick video{transition:opacity .25s ease,object-position .9s cubic-bezier(.2,.7,.2,1)}   /* 말소리가 쉴 때 입 다물기·다시 열기는 빠르게 */
#imv .imv-lv video.base{transition:object-position .9s cubic-bezier(.2,.7,.2,1)}   /* 2026-12-03 면접관 사진 → 듣는 영상으로 바뀔 때 사진은 바로 사라지고 영상은 0.25초에 걸쳐 나타나 그 사이 회색 바탕이 비쳤음. 사진과 듣는 영상 첫 장면은 구도·밝기가 같아(크롬에서 비교) 바로 바꿈 */
#imv .imv-photo-img.lv-on{animation:none}
#imv .imv-photo-img.lv-on .imv-mp{display:none}
/* 2026-11-24i 끊김 방지: 면접 화면 안에서는 영상 위 흐림(backdrop-filter)·필터 효과를 쓰지 않음. 큰 화면(4K·175%)에서 영상 프레임마다 흐림을 다시 그려 끊김의 큰 원인이었음 (재현 시험 19% → 10%). 글씨 뒤 배경은 원래 어두운 반투명이라 그대로 읽힘 */
#screen-interview, #screen-interview *, #imv, #imv *, .zv-rec, .zv-tag { -webkit-backdrop-filter:none !important; backdrop-filter:none !important; }
#imv .imv-lv, #imv .imv-lv * { filter:none !important; }
/* 2026-11-24j 영상 뒤에 가려진 것은 그리지 않음: 면접 화면이 열려 있는 동안 아래 앱 화면을 숨기고, 면접관 영상이 나오는 동안 영상 뒤 사진·자리 표시를 숨김. 영상 한 장면이 바뀔 때마다 뒤에 깔린 것까지 다시 그리던 부담을 줄임 */
body.imv-open > :not(#imv):not(script):not(style):not(.modal-overlay):not(.toast):not(#iv-trace):not([role="dialog"]):not([role="alertdialog"]){visibility:hidden !important}
#imv .imv-photo-img.lv-on{background-image:none !important}
#imv .imv-photo-img.lv-on > :not(.imv-lv){visibility:hidden !important}
/* 2026-11-24j 영상을 감싼 카드의 둥근 모서리 자르기는 영상 한 장면마다 화면 전체를 한 번 더 복사해 그리게 함(큰 화면에서 끊김) → 면접 카드는 각진 모서리 */
#imv .imv-card{border-radius:0 !important}
/* 2026-11-24l 말하는 사람 자리만 바뀌는 영상은 아주 짧게 겹쳐 바꿈 — 길게 겹치면 입 벌린 장면과 다문 장면이 섞여 입술이 뭉개져 보임 */
#imv .imv-lv video.lv-mask, #imv .imv-lv.quick video.lv-mask{transition-duration:0s,.9s,.9s,.9s !important}   /* 2026-12-02 겹침 없이 바로 바꿈: .12초 겹침도 입 벌린 장면과 다문 장면이 섞여 입술이 두 겹으로 보였음 (듣는 영상과 말하는 영상은 같은 자세라 바로 바꿔도 튀지 않음) */
/* 그림 장면 (면접관 1~2명) */
#imv .imv-scene{position:absolute;inset:0}
#imv .imv-scene .imv-room{position:absolute;inset:0}
/* 질문 영상 (립싱크) */
#imv .imv-stagevid{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .3s;background:#000;pointer-events:none}
#imv .imv-stage.vid .imv-stagevid{opacity:1}
/* 누가 말하는지 (왼쪽 위 이름표) */
#imv .imv-tag{position:absolute;top:clamp(14px,2.4cqh,28px);left:clamp(14px,1.6cqw,30px);display:inline-flex;align-items:center;gap:9px;padding:9px 16px;border-radius:10px;background:rgba(255,255,255,.94);color:var(--ink);font-size:clamp(13px,1vw,16px);font-weight:600;box-shadow:0 6px 18px rgba(0,0,0,.12)}
#imv .imv-wave{display:inline-flex;align-items:center;gap:2px;height:14px}
#imv .imv-wave i{width:3px;height:4px;border-radius:2px;background:#c9c6c0;transition:height .1s}
#imv[data-phase="speaking"] .imv-wave i{background:var(--acc);height:calc(4px + var(--lv,0) * 10px)}
#imv[data-phase="speaking"] .imv-wave i:nth-child(2){height:calc(5px + var(--lv,0) * 9px)}#imv[data-phase="speaking"] .imv-wave i:nth-child(3){height:calc(4px + var(--lv,0) * 7px)}
#imv[data-phase="thinking"] .imv-wave i{background:#d8a23a;animation:imvDot 1.2s ease-in-out infinite}#imv[data-phase="thinking"] .imv-wave i:nth-child(2){animation-delay:.15s}#imv[data-phase="thinking"] .imv-wave i:nth-child(3){animation-delay:.3s}
#imv .imv-cap{position:absolute;left:50%;bottom:clamp(16px,3cqh,34px);transform:translateX(-50%);width:max-content;max-width:min(80cqw,1100px);padding:11px 22px;border-radius:12px;background:rgba(20,20,22,.78);color:#fff;font-size:clamp(16px,1.25vw,21px);font-weight:500;line-height:1.5;text-align:center}
#imv .imv-lang{position:absolute;left:50%;bottom:clamp(16px,3cqh,34px);transform:translateX(-50%)}
#imv .imv-basis{position:absolute;left:50%;top:clamp(12px,2.4cqh,22px);transform:translateX(-50%);z-index:4;display:flex;align-items:center;gap:8px;max-width:min(78cqw,760px);padding:7px 14px 7px 8px;border-radius:999px;background:rgba(255,255,255,.94);color:#2b2521;font-size:clamp(12.5px,1vw,15px);font-weight:600;line-height:1.35;box-shadow:0 6px 18px rgba(0,0,0,.16)}
#imv .imv-basis[hidden]{display:none} #imv .imv-basis b{flex:none;font-size:.86em;font-weight:800;color:#fff;background:#bf401a;border-radius:999px;padding:3px 10px} #imv .imv-basis span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#imv .imv-cap{transition:bottom .25s ease} #imv .imv-stage{--mineH:0px} #imv .imv-stage .imv-cap{bottom:calc(clamp(16px,3cqh,34px) + var(--mineH))}
#imv .imv-mine{position:absolute;left:50%;bottom:clamp(14px,2.6cqh,30px);transform:translateX(-50%);width:min(860px,80cqw);box-sizing:border-box;padding:12px 18px 14px;border-radius:14px;background:rgba(255,255,255,.95);border:1px solid var(--line);box-shadow:0 12px 30px rgba(0,0,0,.14);color:var(--ink)}
#imv .imv-mine-l{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:var(--acc-ink)}
#imv[data-phase="listening"] .imv-mine-l::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--acc);animation:imvBlink 1.2s ease-in-out infinite}
#imv .imv-mine p{margin:6px 0 0;max-height:4.8em;overflow:auto;font-size:clamp(15px,1.1vw,17.5px);line-height:1.6;user-select:text}
#imv .imv-mine p.ph{color:var(--ink3)}
@keyframes imvBlink{50%{opacity:.25}}
#imv .imv-mode{display:inline-flex;align-items:center;height:24px;padding:0 9px;margin-right:10px;border-radius:999px;font-size:12.5px;font-weight:700;background:var(--acc-soft);color:var(--acc-ink)}
#imv .imv-mode[data-m="r"]{background:#1c1c1e;color:#fff}
#imv .imv-pause{display:inline-flex;align-items:center;gap:7px;height:clamp(48px,6vh,58px);padding:0 18px;border-radius:12px;border:1px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-size:clamp(14px,1.05vw,17px);font-weight:600;cursor:pointer}
#imv .imv-pause:hover{background:var(--surf)}
#imv .imv-opt-note{margin:4px 6px 4px;padding:10px 10px 6px;border-top:1px solid var(--line);font-size:12.5px;line-height:1.55;color:var(--ink2)}
#imv .imv-pause[hidden]{display:none}
@media (max-width:640px){ #imv .imv-mine{width:calc(100% - 20px)} #imv .imv-pause{padding:0 12px} }
#imv .imv-cap:not([hidden]) ~ .imv-lang{bottom:calc(clamp(16px,3cqh,34px) + 64px)}
#imv .imv-lang button{border:0;background:#fff;color:var(--ink);font:inherit;font-size:13.5px;font-weight:600;padding:9px 16px;border-radius:999px;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.14)}
#imv .imv-typed{position:absolute;left:50%;bottom:clamp(14px,2.6cqh,30px);transform:translateX(-50%);width:min(760px,72cqw)}
#imv .imv-typed textarea{width:100%;box-sizing:border-box;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,.97);color:var(--ink);font:inherit;font-size:16px;line-height:1.6;padding:14px 16px;resize:none;outline:none;user-select:text;box-shadow:0 12px 30px rgba(0,0,0,.14)}
#imv .imv-ac{position:absolute;left:50%;bottom:clamp(14px,2.6cqh,30px);transform:translateX(-50%);padding:14px 18px;border-radius:14px;background:#fff;border:1px solid var(--line);text-align:center;box-shadow:0 18px 40px rgba(0,0,0,.18)}
#imv .imv-ac p{margin:0 0 10px;font-size:14.5px;color:var(--ink)}
#imv .imv-ac div{display:flex;gap:8px;justify-content:center}
#imv .imv-ac button{border-radius:10px;font:inherit;font-size:13.5px;font-weight:600;padding:9px 16px;cursor:pointer;border:1px solid var(--line);background:#fff;color:var(--ink)}
#imv .imv-ac button.k{background:var(--acc);color:#fff;border-color:var(--acc)}
#imv .imv-pip{position:absolute;right:clamp(14px,1.6cqw,28px);top:clamp(14px,2.6cqh,28px);bottom:auto;width:clamp(180px,15cqw,280px);aspect-ratio:16/10;border-radius:12px;overflow:hidden;border:2px solid #fff;box-shadow:0 14px 34px rgba(0,0,0,.22);background:#222}
#imv .imv-pip video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
#imv .imv-pip span{position:absolute;left:8px;bottom:6px;font-size:11.5px;font-weight:600;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6)}
@media (max-width:640px){#imv .imv-pip{width:clamp(108px,32vw,140px);border-radius:10px}#imv .imv-pip span{font-size:10.5px;left:6px;bottom:4px}}
/* 아래 줄 */
#imv .imv-foot{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 clamp(18px,2vw,32px);height:clamp(72px,9.6vh,100px);border-top:1px solid var(--line)}
#imv .imv-end{border:1px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-size:clamp(14px,1vw,16px);font-weight:600;height:clamp(44px,5.4vh,52px);padding:0 18px;border-radius:10px;cursor:pointer}
#imv .imv-end:hover{background:var(--surf);color:var(--err)}
#imv .imv-fr{display:flex;align-items:center;gap:12px}
#imv .imv-opt-wrap{position:relative}
#imv .imv-opt{height:clamp(48px,6vh,58px);padding:0 22px;border-radius:12px;border:1px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-size:clamp(14px,1.05vw,17px);font-weight:600;cursor:pointer}
#imv .imv-opt:hover,#imv .imv-opt[aria-expanded="true"]{border-color:#cfccc6;background:var(--surf)}
#imv .imv-opt-menu{position:absolute;right:0;bottom:calc(100% + 10px);width:300px;padding:6px;border-radius:14px;background:#fff;border:1px solid var(--line);box-shadow:0 18px 40px rgba(0,0,0,.14);display:grid;gap:2px;z-index:3}
#imv .imv-opt-menu button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:12px 12px;border:0;border-radius:10px;background:none;font:inherit;text-align:left;cursor:pointer;color:var(--ink)}
#imv .imv-opt-menu button:hover{background:var(--surf)}
#imv .imv-opt-menu b{display:block;font-size:14.5px}#imv .imv-opt-menu small{display:block;font-size:12.5px;color:var(--ink3);margin-top:2px}
#imv .imv-opt-menu .sw{flex:none;width:38px;height:22px;border-radius:999px;background:#d9d6d0;position:relative;transition:background .2s}
#imv .imv-opt-menu .sw::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:left .2s}
#imv .imv-opt-menu button[aria-pressed="true"] .sw{background:var(--acc)}#imv .imv-opt-menu button[aria-pressed="true"] .sw::after{left:19px}
#imv .imv-done{height:clamp(48px,6vh,58px);min-width:clamp(150px,11vw,200px);padding:0 26px;border-radius:12px;border:0;background:var(--acc);color:#fff;font:inherit;font-size:clamp(15px,1.1vw,18px);font-weight:700;cursor:pointer;transition:background .2s,opacity .2s}
#imv .imv-done:hover:not(:disabled){background:#a63816}
#imv .imv-done:disabled{background:var(--surf);color:var(--ink2);cursor:default}
/* 입장 · 카운트다운 */
#imv .imv-cd{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#1c1c1e;opacity:1;transition:opacity .7s ease,background .7s ease;pointer-events:none;z-index:5}
#imv .imv-cd p{margin:0;font-size:clamp(18px,1.4vw,24px);font-weight:600;color:rgba(255,255,255,0);transition:color .5s}
#imv .imv-cd b{font-size:clamp(64px,6vw,112px);font-weight:300;line-height:1;color:#fff;font-variant-numeric:tabular-nums;min-height:1em}
#imv .imv-cd b.pop{animation:imvPop 1s ease both}
#imv.count .imv-cd{background:rgba(28,28,30,.55)}#imv.count .imv-cd p{color:#fff}
#imv.live .imv-cd{opacity:0}
#imv.enter .imv-card{opacity:0;transform:scale(.985)}
#imv .imv-card{transition:opacity 1s ease,transform 1s ease}
#imv.out{opacity:0;transition:opacity .45s ease}
@keyframes imvBreathP{0%,100%{filter:brightness(1)}50%{filter:brightness(1.02)}}
@media (max-width:1100px),(max-height:700px){#imv .imv-kind{display:none}#imv .imv-opt-menu{width:270px}#imv .imv-window{width:15cqw}#imv .imv-plant{height:32cqh}#imv.th-bright .imv-panel{width:58cqw}}
/* ── 복기 (결과 화면) ── */
.imv-rv{margin:16px 0 18px;padding:clamp(20px,2.4vw,34px);border:1px solid #e6e4e0;border-radius:18px;background:#fff;color:#1c1c1e}
.imv-rv-h{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:22px}
.imv-rv h2{margin:0;font-size:clamp(22px,1.8vw,28px);font-weight:800;letter-spacing:-.02em}
.imv-rv-h p{margin:8px 0 0;font-size:14.5px;color:#66666c}
.imv-rv-ha{display:flex;gap:8px;flex:none}
.imv-rv-dl{border:1px solid #e6e4e0;background:#fff;border-radius:10px;padding:9px 14px;font:inherit;font-size:13.5px;font-weight:600;color:#1c1c1e;text-decoration:none;cursor:pointer}
.imv-rv-dl:hover{background:#f6f5f3}
.imv-rv-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:clamp(20px,2.4vw,40px);align-items:start}
.imv-rv-pl{border-radius:14px;overflow:hidden;background:#1c1c1e}
.imv-rv-pl video{display:block;width:100%;aspect-ratio:16/9;background:#1c1c1e}
.imv-rv-pl audio{display:block;width:100%;background:#f6f5f3}
.imv-rv-pl.none{aspect-ratio:16/9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:#f1efeb;color:#66666c;text-align:center;padding:20px}
.imv-rv-pl.none b{color:#1c1c1e;font-size:16px}
.imv-rv-sel{display:block;margin-top:18px}
.imv-rv-sel span{display:block;font-size:15px;font-weight:700;margin-bottom:8px}
.imv-rv-sel select{width:100%;height:52px;padding:0 14px;border:1px solid #d3d0ca;border-radius:12px;background:#fff;font:inherit;font-size:15.5px;font-weight:600;color:#1c1c1e;cursor:pointer}
.imv-rv-tabs{display:flex;gap:8px;margin-bottom:20px}
.imv-rv-tabs button{height:46px;padding:0 20px;border-radius:12px;border:1px solid #e6e4e0;background:#fff;font:inherit;font-size:15px;font-weight:600;color:#45454a;cursor:pointer}
.imv-rv-tabs button[aria-selected="true"]{background:#1c1c1e;border-color:#1c1c1e;color:#fff}
.imv-rv-q{margin:0 0 8px;font-size:clamp(16px,1.2vw,19px);font-weight:800;line-height:1.5}
.imv-rv-gs{display:flex;gap:8px;align-items:center;font-size:13.5px;margin-bottom:6px}
.imv-rv-b{padding:18px 0;border-top:1px solid #e6e4e0}
.imv-rv-b:first-of-type{margin-top:14px}
.imv-rv-b h4{margin:0 0 8px;font-size:16px;font-weight:800}
.imv-rv-b.good h4{color:#2E8B57}.imv-rv-b.fix h4{color:#c2401b}
.imv-rv-b p{margin:0 0 6px;font-size:15px;line-height:1.7;color:#2b2b30}
.imv-rv-b p.say{padding:10px 12px;border-radius:10px;background:#f6f5f3;color:#45454a;font-size:14.5px}
.imv-rv-ans{border-top:1px solid #e6e4e0;padding:14px 0 0}
.imv-rv-ans summary{cursor:pointer;font-size:14.5px;font-weight:600;color:#45454a}
.imv-rv-ans p{margin:10px 0 0;font-size:14.5px;line-height:1.7;color:#2b2b30}
.imv-rv-m{color:#8a8a90;font-size:14px}
.imv-rv-dv{margin-top:14px;font-size:14px}
.imv-rv-soon{margin-top:16px;padding:12px 14px;border-radius:10px;background:#f6f5f3;color:#66666c;font-size:13.5px}
.imv-rv-act{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}
.imv-rv-act button{height:48px;padding:0 20px;border-radius:12px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;border:1px solid #e6e4e0;background:#fff;color:#1c1c1e}
.imv-rv-act .pri{background:#e8532a;border-color:#e8532a;color:#fff}
@media (max-width:900px){.imv-rv-grid{grid-template-columns:1fr}.imv-rv-h{flex-direction:column}}
@media print{.imv-rv{display:none !important}}


/* 2026-11-12 휴대폰: 위 줄 두 줄로(종류·진행 / 단계 안내), 아래 버튼 두 줄로(답변 버튼 / 마치기·일시정지·화면 옵션) */
@media (max-width:640px){
  #imv .imv-hd{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;height:auto;row-gap:4px;padding:10px 14px}
  #imv .imv-hl{grid-column:1;grid-row:1} #imv .imv-hr{grid-column:2;grid-row:1;gap:10px}
  #imv .imv-hc{grid-column:1 / -1;grid-row:2;justify-content:flex-start}
  #imv .imv-kind{display:block !important;font-size:12.5px;color:var(--ink2)}
  #imv .imv-status{max-width:100%;font-size:14.5px}
  #imv .imv-prog{white-space:nowrap;font-size:13.5px} #imv .imv-time{min-width:0;font-size:12px}
  #imv .imv-rec{font-size:0;gap:0} #imv .imv-rec i{width:8px;height:8px}
  #imv .imv-foot{flex-wrap:wrap;height:auto;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom))}
  #imv .imv-fr{display:contents !important}
  #imv .imv-done{order:-1;flex:1 1 100%;min-width:0;height:50px}
  #imv .imv-end, #imv .imv-pause, #imv .imv-opt-wrap{flex:1 1 0;min-width:0}
  #imv .imv-end, #imv .imv-pause, #imv .imv-opt{height:44px;padding:0 8px;font-size:14px;white-space:nowrap;justify-content:center;width:100%}
  #imv .imv-opt-menu{width:min(300px,calc(100vw - 24px))}
}
`;
try{ Imv.init(); }catch(e){ console.warn('Imv', e); }

try{ HomeApp.init(); }catch(e){ console.warn('HomeApp', e); }

loadRememberedEmail();
tryRestoreSession();
try{ AppUpdate.init(); }catch(e){ console.warn('AppUpdate', e); }
