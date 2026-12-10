// ZAVAPASS 앱 코드 11/17 — AI 면접 횟수 · AI 대화 면접(StenoDialog·ServerStt·StenoListener·StenoLoop) · 면접관 애니메이션 · 끝음 점검 · 1분 자기소개
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- 1인당 AI 면접 횟수 (step7_ai_usage_limit.sql) ----------------
 * 서버(Edge Function → ai_usage_try)가 실제로 세고 막습니다. 화면은 남은 횟수를 보여 주고,
 * 한도에 닿은 면접은 그 면접 동안 AI 호출을 더 하지 않습니다(라이브는 AI 없이 계속). */
const AiQuota = {
  status: null, limitedInterview: null, noticed: false,
  async refresh(){
    if(!state.currentUser) return null;
    try{
      const { data, error } = await sb.rpc('ai_usage_status');
      if(error) throw error;
      this.status = data || null;
    }catch(e){ console.warn('[AI 횟수 조회 실패 — step7_ai_usage_limit.sql 실행 여부 확인]', e.message||e); this.status = null; }
    return this.status;
  },
  /** 이번 면접에서 AI를 써도 되는지 (한도에 이미 닿았으면 false) */
  canUse(){ return this.limitedInterview !== String(state.startTime); },
  hit(st){
    if(st && st.reason === 'session'){ this.limitedInterview = String(state.startTime); try{ SessionGuard.check('ai'); }catch(_){} return; }   // 다른 기기에서 로그인됨 → 횟수 안내 대신 기기 확인
    this.limitedInterview = String(state.startTime);
    if(st) this.status = Object.assign({}, this.status||{}, st);
    if(!this.noticed){ this.noticed = true; showToast(this.message(st), 'warn'); }
    try{ const lt=document.getElementById('live-phase-text'); }catch(e){}
  },
  resetForInterview(){ this.noticed = false; },
  message(st){
    const d = st && st.reason === 'daily';
    // 2026-10-22l: 한도 숫자(하루 n회·총 n회)는 면접자에게 보여 주지 않음
    return d ? '오늘은 AI 꼬리질문을 모두 사용해서, 이번 면접은 기본 꼬리질문과 기본 채점으로 진행돼요. 내일 다시 AI 꼬리질문으로 연습할 수 있어요.'
             : 'AI 꼬리질문을 모두 사용해서, 이번 면접은 기본 꼬리질문과 기본 채점으로 진행돼요. 더 필요하면 관리자에게 문의해 주세요.';
  },
  chipText(){
    const st = this.status; if(!st || st.admin) return '';
    return '';   // 2026-10-22l 남은 횟수는 면접자에게 보여 주지 않음
  },
};
/* 2026-11-24h 구간 로그: 면접 차례마다 질문 소리 → 답변 대기 → 첫 받아쓴 글자 → 답변 끝 → 받는 말 → 꼬리질문(AI) → 목소리 → 다음 질문 소리 → 말하는 영상 시각을 재서
   활동 기록(iv_trace)에 한 줄씩 남김. 면접 시작을 0으로 한 밀리초. 영상 빠진 프레임·화면 멈춤(긴 작업) 합계도 같이. 주소 뒤에 ?trace=1 이면 화면 왼쪽 아래에 숫자를 바로 보여 줌(리허설용). 답변 내용은 남기지 않음 */
const IvTrace = {
  on:false, t0:0, n:0, turn:null, pend:null, lt:0, hooked:false, box:null, rows:[], timer:0,
  now(){ return Math.round(performance.now() - this.t0); },
  hook(){ if(this.hooked) return; this.hooked = true; const self = this;
    try{ const f0 = window.fetch; window.fetch = function(u){ const url = String((u && u.url) || u || ''), m = url.match(/\/functions\/v1\/([\w-]+)/); if(!m || !self.on) return f0.apply(this, arguments);
      const fn = m[1], a = self.now(); self.net(fn, 'req', a); const p = f0.apply(this, arguments); p.then(r=>{ self.net(fn, 'res', self.now(), r && r.status); }, ()=>{ self.net(fn, 'res', self.now(), 0); }); return p; }; }catch(_){}
    try{ const P = Object.getPrototypeOf(sb.functions), inv = P.invoke; P.invoke = function(name){ if(!self.on) return inv.apply(this, arguments); self.net(name, 'req', self.now()); const p = inv.apply(this, arguments);   // supabase 함수 호출(꼬리질문 등)은 따로 잼
      p.then(r=>{ self.net(name, 'res', self.now(), r && r.error ? 0 : 200); }, ()=>{ self.net(name, 'res', self.now(), 0); }); return p; }; }catch(_){}
    try{ const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ const el = this;
      if(self.on && el.tagName === 'AUDIO' && !el.__ivt){ el.__ivt = 1; el.addEventListener('playing', ()=>self.audio('play', el)); el.addEventListener('ended', ()=>self.audio('end', el)); el.addEventListener('emptied', ()=>{ el.__ivp = 0; }); }
      return pl.apply(this, arguments); }; }catch(_){}
    try{ new PerformanceObserver(l=>{ if(self.on) l.getEntries().forEach(e=>{ self.lt += Math.round(e.duration); }); }).observe({ type: 'longtask', buffered: false }); }catch(_){} },
  frames(){ let d = 0, t = 0; try{ Object.values((typeof ImvLoop !== 'undefined' && ImvLoop.vids) || {}).forEach(v=>{ const q = v.getVideoPlaybackQuality && v.getVideoPlaybackQuality(); if(q){ d += q.droppedVideoFrames; t += q.totalVideoFrames; } }); }catch(_){} return [d, t]; },
  start(){ this.hook(); this.on = true; this.t0 = performance.now(); this.n = 0; this.turn = null; this.pend = null; this.lt = 0; this.rows = [];
    try{ this.show = /[?&]trace=1\b/.test(location.search); }catch(_){ this.show = false; } if(this.show) this.panel(); },
  open(kind){ const t = this.now(); if(this.turn){ this.turn.next = t; if(this.pend) this.flush(this.pend, null); this.pend = this.turn; }
    this.n++; this.turn = { n: this.n, kind, shown: t, fr: this.frames(), lt: this.lt }; },
  set(k, t){ const c = this.turn; if(c && c[k] == null) c[k] = t == null ? this.now() : t; },
  ev(type, d){ if(!this.on) return;
    if(type === 'question' || type === 'followup') this.open(type === 'followup' ? 'fu' : 'q');
    else if(type === 'listening' || type === 'listen-typed') this.set('listen');
    else if(type === 'interim') this.set('stt');
    else if(type === 'answer') this.set('ans');
    else if(type === 'closing'){ this.open('end'); } },
  net(fn, what, t, st){ const c = this.turn; if(!c) return;
    if(fn === 'followup-question'){ if(c.ans == null || t < c.ans) return; if(what === 'req') this.set('fuReq', t); else if(c.fuReq != null) this.set('fuRes', t); }
    else if(fn === 'speak-text' || fn === 'typecast-tts'){ if(c.a0 != null) return; if(what === 'req') this.set('ttsReq', t); else if(c.ttsReq != null) this.set('ttsRes', t); } },   // 목소리: 이 차례 질문(꼬리질문) 소리를 그 자리에서 만들 때만 (미리 만든 질문은 없음)
  audio(what, el){ if(!this.on) return; const t = this.now(), c = this.turn; if(!c) return;
    if(what === 'play'){ if(el.__ivp) return; el.__ivp = 1;
      if(c.ans != null){ this.set('ack', t); return; }
      if(c.a0 == null){ c.a0 = t; c._el = el; if(this.pend) this.flush(this.pend, t); } }
    else if(what === 'end'){ el.__ivp = 0; if(c._el === el && c.a1 == null) c.a1 = t; } },
  vid(want){ const c = this.turn; if(this.on && c && want && want !== 'idle' && c.vid == null) c.vid = this.now(); },
  d(a, b){ return a != null && b != null && b >= a ? b - a : null; },
  flush(c, nextAudio){ if(!c || c._done) return; c._done = 1; if(this.pend === c) this.pend = null;
    const f1 = this.frames(), dd = f1[0] - c.fr[0], dt = f1[1] - c.fr[1];
    const ms = { audio: this.d(c.shown, c.a0), qlen: this.d(c.a0, c.a1), listen: this.d(c.a1, c.listen), stt: this.d(c.listen, c.stt), answer: this.d(c.listen, c.ans),
      ack: this.d(c.ans, c.ack), fu: this.d(c.fuReq, c.fuRes), tts: this.d(c.ttsReq, c.ttsRes), next: this.d(c.ans, nextAudio), video: this.d(c.a0, c.vid) };
    const row = { n: c.n, kind: c.kind, ms, drop: dt > 0 ? Math.round(dd / dt * 1000) / 10 : null, longtask: this.lt - c.lt, t: { shown: c.shown, a0: c.a0, a1: c.a1, listen: c.listen, stt: c.stt, ans: c.ans, ack: c.ack, fuReq: c.fuReq, fuRes: c.fuRes, ttsReq: c.ttsReq, ttsRes: c.ttsRes, next: nextAudio, vid: c.vid } };
    this.rows.push(row); try{ Activity.log('iv_trace', row); }catch(_){} this.render(); },
  end(){ if(!this.on) return; const c = this.turn; if(this.pend) this.flush(this.pend, null); if(c && c.kind !== 'end') this.flush(c, null); this.turn = null; this.on = false; if(this.timer){ clearInterval(this.timer); this.timer = 0; } this.render(); },
  panel(){ if(!this.box){ const b = document.createElement('div'); b.id = 'iv-trace'; b.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:99999;background:rgba(15,18,24,.86);color:#e8edf5;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;padding:8px 10px;border-radius:8px;max-width:calc(100vw - 20px);pointer-events:none;white-space:pre;overflow:hidden'; document.body.appendChild(b); this.box = b; }
    if(!this.timer) this.timer = setInterval(()=>this.render(), 2000); this.render(); },
  render(){ if(!this.show || !this.box) return; const s = v=>v == null ? ' -  ' : (v / 1000).toFixed(1) + 's';
    const f = this.frames(), live = f[1] ? (f[0] / f[1] * 100).toFixed(1) + '%' : '-';
    const lines = this.rows.slice(-5).map(r=>`${r.kind === 'fu' ? '꼬리' : r.kind === 'end' ? '끝' : '질문'}${r.n} 소리${s(r.ms.audio)} 대기${s(r.ms.listen)} 첫글자${s(r.ms.stt)} | 받는말${s(r.ms.ack)} AI${s(r.ms.fu)} 목소리${s(r.ms.tts)} 다음${s(r.ms.next)} | 끊김${r.drop == null ? '-' : r.drop + '%'}`);
    this.box.textContent = `구간 로그 ${this.on ? '' : '(끝)'}  영상 빠진 프레임 누적 ${live}\n` + (lines.join('\n') || '첫 질문을 기다리는 중'); },
};
/* 2026-11-02q 면접실: 면접 준비 창에서 고른 면접관 명단과 회사 카드. 본 질문은 진행 면접관, 꼬리질문은 다른 면접관이 차례로 이어서 함 */
/* 2026-11-23d 대본 시연 계정(내부 시연용): 이 계정으로 면접을 보면 면접관 2명(왼쪽 여성 진행 · 오른쪽 남성)이 정해진 대본만 말함.
   대사마다 입 모양을 맞춘 영상·소리(imv-media.json 의 loops['2s'].sync)를 그대로 틀고, AI 질문·꼬리질문·받는 말은 만들지 않음. 답변 받아쓰기·채점은 그대로 */
const ScriptDemo = {
  uid: '7e570000-0000-4000-8000-000000000040',   // 클론 DB 시연 계정 (지운 계정, 지금은 쓰지 않음)
  people: ['hr', 'lead'],   // 0 왼쪽 여성(진행·시작·끝 인사) · 1 오른쪽 남성
  open: '안녕하십니까? 면접을 시작하겠습니다.',
  close: '이상으로 면접을 마치겠습니다. 결과는 별도로 안내드리겠습니다. 수고하셨습니다.',
  on(){ return false; },   // 2026-11-24i 대본 시연 계정(이서윤)과 대본 영상을 지움 → 이 모드는 더 쓰지 않음
  questions(){ return [
    { q: '자기소개와 지원 동기를 말씀해 주십시오.', spoken: '첫 번째 질문입니다. 자기소개와 지원 동기를 말씀해 주십시오.', script: true, seatK: 0 },
    { q: '가장 큰 성과를 낸 경험을 말씀하십시오. 팀이 아닌 본인이 한 일만 이야기해 주세요.', spoken: '두 번째 질문입니다. 가장 큰 성과를 낸 경험을 말씀하십시오. 팀이 아닌 본인이 한 일만 이야기해 주세요.', script: true, seatK: 1,
      fu: '솔직히 흔한 이야기입니다. 판단이 틀려 실패한 경험과 무엇을 바꿨는지 말씀하십시오.', fuK: 1 } ]; },
};
const IvPanel = {
  fu:0, cur:-1, qn:0, ask:0, spoken:{}, curQ:null, _fuKey:null, _fuPick:null, defNotice:null,
  people(){ const fc = state.flowCtx; const ids = ScriptDemo.on() ? ScriptDemo.people : fc && Array.isArray(fc.interviewers) ? fc.interviewers : []; return ids.map(id=>StartFlow.PEOPLE.find(x=>x.id === id)).filter(Boolean); },
  setup(){
    const ppl = this.people(), r = document.getElementById('iv-roster'); this.fu = 0; this.cur = -1; this.qn = 0; this.ask = 0; this.spoken = {}; this.curQ = null; this._fuKey = null; this._plan = null;
    if(r){ r.hidden = !ppl.length; r.innerHTML = ppl.map((x,i)=>`<span class="iv-rp" role="listitem" data-k="${i}"><i style="background:${x.c}"></i>${escapeHtml(x.n)}${i === 0 ? ' · 진행' : ''}<em>대기</em></span>`).join(''); }
    const p = CompanyData.active(), box = document.getElementById('iv-co');
    if(box){ box.hidden = !p; box.open = false;
      if(p){ const t = p.talent; document.getElementById('iv-co-sum').textContent = `${t.name} · 인재상 ${(t.keywords||[]).length && t.verify_status !== '미확인' ? t.keywords.slice(0,3).map(k=>CompanyCard.flat(k)).join(' · ') : '정보 없음'}`; document.getElementById('iv-co-card').innerHTML = CompanyCard.html(p, false); } }
  },
  speak(k, why){
    const ppl = this.people(); if(!ppl.length) return; k = Math.max(0, Math.min(k, ppl.length - 1));
    this._why = why || '';
    try{ Imv.speaker(k); }catch(_){}
    document.querySelectorAll('#iv-roster .iv-rp').forEach((el,i)=>{ el.classList.toggle('on', i === k); const em = el.querySelector('em'); if(em) em.textContent = i === k ? ('말하는 중' + (why ? ' · ' + why : '')) : '대기'; });
    const x = ppl[k], nm = document.querySelector('#live-interviewer .lv3-li-name'); if(nm) nm.textContent = `AI 면접관 · ${x.n}`;
    if(k !== this.cur){ const tile = document.getElementById('live-interviewer'); if(tile && this.cur >= 0){ tile.classList.remove('spk-in'); void tile.offsetWidth; tile.classList.add('spk-in'); } }
    this.cur = k;
  },
  /* 2026-11-10k 지금 차례인 면접관 표시를 면접 단계에 맞춤: 질문할 때 '말하는 중 · …', 학생 답을 들을 때 '답변 듣는 중', 꼬리질문을 만들 때 '생각 중' */
  phase(cls){ const em = document.querySelector('#iv-roster .iv-rp.on em'); if(!em) return;
    em.textContent = cls === 'listening' ? '답변 듣는 중' : cls === 'thinking' ? '생각 중' : cls === 'speaking' ? ('말하는 중' + (this._why ? ' · ' + this._why : '')) : em.textContent; },
  /* 2026-11-04d 질문 내용에 맞는 면접관이 말함: 질문 유형(자기소개·경험·상황·가치관 …)과 낱말(청렴·수치·인재상 …)로 고른 면접관 중 가장 어울리는 사람을 고름.
     첫 질문(자기소개)·마지막 질문은 진행 면접관. 한 사람만 계속 말하지 않게, 많이 말한 사람·방금 말한 사람은 점수를 조금 뺌 */
  FIT:{ intro:{ hr:3, senior:2, exec:1 }, closing:{ hr:3, exec:2 }, motive:{ value:3, hr:2, exec:2 }, personality:{ hr:3, senior:2, press:1 },
    situation:{ press:3, logic:2, ethics:1 }, experience:{ lead:3, data:2, senior:1, quiet:1 }, plan:{ exec:3, senior:1, value:1 },
    knowledge:{ lead:2, logic:2 }, value:{ ethics:2, exec:2, value:1, logic:1 }, method:{ logic:2, lead:2, data:1 }, general:{ logic:1, hr:1, quiet:1 } },
  KW:[ [/(청렴|공정|부정|비리|원칙|규정|윤리|공공성|민원|이해\s*충돌)/, 'ethics', 3, '청렴·원칙'], [/(수치|숫자|성과|결과|데이터|매출|지표|퍼센트|%|몇\s*(명|건|개|번|시간))/, 'data', 3, '성과·수치'],
    [/(인재상|핵심\s*가치|기업\s*문화|비전|우리 (회사|기관))/, 'value', 3, '인재상'], [/(갈등|반대|실패|약점|단점|비판|스트레스|불만|거절|압박)/, 'press', 2, '약점·갈등'],
    [/(왜|이유|근거|판단)/, 'logic', 1, '판단 근거'], [/(팀|협업|동료|적응|조직|선배)/, 'senior', 1, '협업·적응'], [/(직무|업무|실무|프로젝트|전공|과목|현장)/, 'lead', 2, '직무 경험'] ],
  TYPE_KO:{ intro:'자기소개', closing:'마무리', motive:'지원 동기', personality:'인성', situation:'상황 대처', experience:'경험', plan:'입사 후 포부', knowledge:'직무 지식', value:'가치관', method:'일하는 방법', general:'' },
  FU_BONUS:{ press:2, logic:2, data:1.5, lead:1, quiet:0.5 },   // 꼬리질문을 잘 하는 면접관
  qtype(q){ let t = 'general'; try{ t = Rubric.detectType((q && q.q) || ''); }catch(_){}
    if(t === 'situation' && /(했던|했는지|익혔|겪었|맡았|해 봤|했나요|있나요)/.test(String((q && q.q) || ''))) t = 'experience';   // "맡았을 때 어떻게 익혔는지"는 지난 경험 질문
    return t; },
  fit(pid, q){ const t = this.qtype(q), s = String((q && q.q) || ''); let v = (this.FIT[t] || {})[pid] || 0, why = this.TYPE_KO[t] || '';
    this.KW.forEach(([re, id, w, lab])=>{ if(id === pid && re.test(s)){ v += w; why = lab; } });
    if(q && q.co && pid === 'value'){ v += 3; why = '인재상'; }
    return { v, why }; },
  pick(q, exclude, fu){ const ppl = this.people(); let best = -1, bs = -1e9, bw = '';
    ppl.forEach((p, k)=>{ if(k === exclude) return; const f = this.fit(p.id, q);
      const sc = (fu ? f.v * 0.5 + (this.FU_BONUS[p.id] || 0) : f.v) - (this.spoken[k] || 0) * 0.7 - (k === this.cur ? 1.5 : 0) - k * 0.01;   // 성격 맞춤이 먼저, 고르게 나누기는 그다음
      if(sc > bs){ bs = sc; best = k; bw = fu ? (p.id === 'press' ? '파고들기' : p.id === 'logic' ? '판단 근거' : p.id === 'data' ? '성과·수치' : (f.why || '꼬리질문')) : f.why; } });
    return { k: best < 0 ? 0 : best, why: bw }; },
  askerFor(q){ const n = this.people().length; const last = q && typeof UNIV_QA !== 'undefined' && UNIV_QA.last && q.q === UNIV_QA.last.q;
    if(n < 2) return { k:0, why:'' }; if(q && q.seatK != null && q.seatK < n) return { k:q.seatK, why:'' };   // 2026-11-23d 대본 시연: 정해진 사람
    if(this.qn === 0 || last) return { k:0, why: this.qn === 0 ? '진행 · 첫 질문' : '진행 · 마무리' };
    return this.pick(q, -1, false); },
  /** 꼬리질문을 할 면접관: 방금 질문한 면접관이 아닌 사람 중 이 질문·꼬리질문에 어울리는 사람 (같은 차례에선 늘 같은 답) */
  nextFu(){ const n = this.people().length; if(n < 2) return { k:0, why:'' }; if(this.curQ && this.curQ.fuK != null && this.curQ.fuK < n) return { k:this.curQ.fuK, why:'꼬리질문' }; const key = this.qn + ':' + this.fu;
    if(this._fuKey !== key){ this._fuKey = key; this._fuPick = this.pick(this.curQ, this.ask, true); } return this._fuPick; },
  /** 2026-11-12z7 다음 질문을 할 면접관을 미리 정해 둠 (그 목소리로 질문을 미리 만들 수 있게). 다음 질문이 오면 이 결정을 그대로 씀 */
  planNext(q){ if(!q) return null; this._plan = Object.assign({ key: q.q }, this.askerFor(q)); return this._plan; },
  onQuestion(q){
    const pl = this._plan; this._plan = null;
    this.curQ = q || null; const a = (pl && q && pl.key === q.q) ? pl : this.askerFor(q); this.ask = a.k; this.qn++; this.spoken[a.k] = (this.spoken[a.k] || 0) + 1; this.speak(a.k, a.why);
    const n = document.getElementById('iv-question-notice'); if(!n) return;
    if(this.defNotice == null) this.defNotice = n.textContent;
    const h = document.getElementById('iv-co-hint');
    if(q && q.co){ const real = state.timedMode === 'real';
      n.textContent = real ? `${q.co.name} 기업 맞춤 질문이에요. 인재상을 바탕으로 만든 연습용 질문이에요(실제 기출 아님).` : `${q.co.name} 기업 맞춤 질문 · 이 질문은 '${CompanyCard.flat(q.co.lk)}'을(를) 확인해요. 평가포인트: ${q.co.ev} (연습용 질문, 실제 기출 아님)`;
      if(h){ h.hidden = false; h.innerHTML = real ? `<b>${escapeHtml(q.co.name)} 기업 맞춤 질문</b> · 인재상을 바탕으로 만든 연습용 질문이에요(실제 기출 아님).`
        : `<b>힌트</b> · 이 질문은 <b>${escapeHtml(CompanyCard.flat(q.co.lk))}</b>을(를) 확인해요. ${escapeHtml(q.co.ev)} <span style="color:#8a8a90">(연습용 질문 · 실제 기출 아님)</span>`; } }
    else { n.textContent = this.defNotice; if(h){ h.hidden = true; h.textContent = ''; } }
  },
  onFollowup(){ const f = this.nextFu(); this.spoken[f.k] = (this.spoken[f.k] || 0) + 1; this.fu++; this.speak(f.k, f.why); },
};
/* 2026-11-03a ⑧ 면접관 개성: 면접 준비 창에서 고른 면접관이 꼬리질문을 할 때 그 유형의 말투와 관점으로 바꿈 (AI 면접관을 붙이면 같은 정보를 프롬프트로 넘김)
   꼬리질문을 할 면접관은 IvPanel.nextFu()와 같은 사람(방금 질문한 면접관이 아닌 사람 중 질문·성격에 맞는 사람) */
const PersonaTalk = {
  one(arr){ return arr[Math.floor(Math.random() * arr.length)]; },
  next(){ try{ const ppl = IvPanel.people(); if(!ppl.length) return null; return ppl[IvPanel.nextFu().k] || null; }catch(_){ return null; } },   // 꼬리질문을 할 면접관 (IvPanel.nextFu와 같은 차례)
  core(t){ return String(t || '').replace(/^\s*(네[,.]?\s*|좋습니다[,.]?\s*|괜찮습니다[,.]?\s*|잘 들었습니다[,.]?\s*|알겠습니다[,.]?\s*)+/, '').trim(); },
  /* 2026-12-02 면접관 성격 문장을 질문 종류에 맞춰 고름 (o = { root: 본 질문, used: 이번 면접에서 한 꼬리질문 })
   *   예전: 질문 종류를 보지 않아 가정 질문("~하겠습니까?")에도 "맡은 부분은 무엇이었나요?" 같은 겪은 일 질문이 나가고(기본 면접관 2명 구성 꼬리질문의 24%),
   *         같은 고정 문장이 한 면접에 여러 번 나갔음(39%). 규칙이 답에서 빠진 것을 보고 고른 꼬리질문·자소서 꼬리질문도 덮어썼음
   *   지금: 겪은 일을 묻는 문장은 경험·인성·지원 동기 질문이고 답에도 겪은 일이 있을 때만 · 가정·판단 질문은 '~하시겠습니까' 문장
   *         지식·포부 등 나머지 질문과 자소서 꼬리질문은 규칙 꼬리질문에 말머리만 · 이번 면접에서 이미 한 문장이면 규칙 꼬리질문 그대로 */
  tune(fu, answer, o){
    if(!fu || !fu.followup) return fu;
    const p = this.next(); if(!p) return fu;
    o = o || {};
    const t = String(answer || ''), base = this.core(fu.followup) || fu.followup, r = Math.random();
    const hasNum = /\d/.test(t), hasAct = /(제가|저는|직접)/.test(t), hasWhy = /(때문|이유|왜냐)/.test(t);
    const cp = (typeof CompanyData !== 'undefined') ? CompanyData.active() : null;
    const kws = cp && cp.talent && cp.talent.verify_status !== '미확인' ? (cp.talent.keywords || []).map(k=>CompanyCard.flat(k)).filter(Boolean) : [];
    let qt = 'general'; try{ qt = Rubric.detectType(o.root || ''); }catch(_){}
    const exp = fu.rule !== 'doc' && /^(experience|personality|intro|motive)$/.test(qt) && /(했습니다|였습니다|었습니다|았습니다|했었|했던|있었|맡았|겪었)/.test(t);   // 겪은 일을 물어도 됨
    const hypo = fu.rule !== 'doc' && /^(situation|method|value)$/.test(qt);   // 가정·판단 질문
    const pre = arr=>this.one(arr) + base;
    let q = base;
    switch(p.id){
      case 'lead': q = exp && !hasAct ? '그 일에서 본인이 직접 맡은 부분은 정확히 무엇이었나요? 실무 순서대로 말씀해 주세요.' : pre(['실무 관점에서 여쭤볼게요. ', '현업에서 보면 궁금한 점이 있는데요. ']); break;
      case 'exec': q = r >= 0.5 ? base : exp ? this.one(['그 경험이 앞으로 10년 동안의 목표와 어떻게 이어지나요?', '그 일을 하며 가장 중요하게 여기게 된 가치는 무엇인가요?']) : hypo ? '그런 판단을 할 때 가장 중요하게 여기는 가치는 무엇인가요?' : base; break;
      case 'senior': q = pre(['좋아요, 편하게 이어서 말씀해 주세요. ', '잘 들었어요. 하나만 더 여쭤볼게요. ']); break;
      case 'press': q = exp ? ((!hasNum && !hasAct) ? '그 정도는 다른 지원자도 하는 노력 아닌가요? 본인만의 차이를 구체적으로 말씀해 주세요.' : pre(['솔직히 그 답만으로는 잘 와닿지 않는데요. ', '그건 결과론 아닌가요? ']))
        : hypo && !hasAct ? '그 답은 누구나 할 수 있는 말 같은데요. 본인이라면 구체적으로 무엇부터 하시겠습니까?' : pre(['솔직히 그 답만으로는 잘 와닿지 않는데요. ']); break;
      case 'data': q = exp ? (!hasNum ? '그 결과를 숫자로 말씀해 주실 수 있나요? 전과 후가 어떻게 달라졌나요?' : '그 숫자는 어떻게 확인하셨나요? 비교한 기준도 함께 말씀해 주세요.')
        : hypo ? '그 방법이 효과가 있는지는 어떤 숫자로 확인하시겠습니까?' : base; break;
      case 'value': q = r >= 0.7 ? base : exp ? (kws.length ? `그 경험에서 '${this.one(kws)}'에 해당하는 행동은 무엇이었다고 생각하나요?` : '그 경험이 지원하는 곳의 인재상과 어떻게 맞닿아 있다고 생각하나요?')
        : hypo ? (kws.length ? `그렇게 하는 것이 인재상 가운데 '${this.one(kws)}' 부분과 어떻게 이어진다고 생각하나요?` : '그 판단이 지원하는 곳의 인재상과 어떻게 맞닿아 있다고 생각하나요?') : base; break;
      case 'logic': q = hasWhy && (exp || hypo) ? '방금 말씀하신 이유가 맞다면, 다른 상황에서도 같은 선택을 하시겠습니까?'
        : exp ? '그렇게 판단한 이유는 무엇이었나요? 다른 방법과 비교해서 말씀해 주세요.' : hypo ? '그렇게 하시려는 이유는 무엇인가요? 다른 방법과 비교해서 말씀해 주세요.' : base; break;
      case 'quiet': q = base; break;   // 맞장구 없이 질문만
      case 'ethics': q = r < 0.6 && exp ? '그 과정에서 반드시 지켜야 했던 원칙이나 규정은 무엇이었고, 어떻게 지키셨나요?'
        : r < 0.6 && hypo ? '그 상황에서 반드시 지켜야 할 원칙이나 규정은 무엇이라고 보시나요?' : pre(['원칙과 공정성 관점에서 여쭤볼게요. ']); break;
      default: q = fu.followup;
    }
    if(q !== base && o.used){ if(o.used.has(q)) q = base; else o.used.add(q); }   // 이미 한 문장이면 규칙 꼬리질문(이미 겹치지 않게 고른 것)으로
    return Object.assign({}, fu, { followup: q, persona: p.id });
  },
};
const STEP1 = {
  useDbQuestions: !(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS),      // false면 DB를 건너뛰고 HTML 안의 문제은행만 사용 (2026-11-13f 대학는 예전 문항 표(pick_questions)를 쓰지 않아 바로 HTML 문제은행으로)
  useLlmFollowup: true,      // false면 Edge Function을 부르지 않고 템플릿 꼬리질문만 사용
  followupTimeoutMs: 20000,
  maxFollowupsPerQuestion: 3,
};

/** 2026-12-02 최근에 낸 대학 기본 질문 (이 기기·계정별 최근 30개, 새것이 앞). 자소서 질문(DocQ.recent)·AI 관련 질문(AiTopic.recent)과 같은 방식 */
const UnivRecent = {
  _k(){ return 'zp_univq_recent_' + ((state.currentUser && state.currentUser.id) || 'guest'); },
  list(){ try{ const a = JSON.parse(localStorage.getItem(this._k()) || '[]'); return Array.isArray(a) ? a : []; }catch(_){ return []; } },
  add(qs){ try{ const old = this.list().filter(q=>!qs.includes(q)); localStorage.setItem(this._k(), JSON.stringify(qs.concat(old).slice(0, 30))); }catch(_){} },
  /** 2026-12-02 다른 기기에서 본 면접도 반영: 기억이 이 기기에만 있어서, 다른 컴퓨터·휴대폰으로 보면 같은 질문이 다시 나왔음
   *  로그인했으면 본인의 최근 면접 기록 6번(interview_records → interview_answers의 질문 문장)을 가져와 합침.
   *  저장된 기록이 시간순으로 정확하므로 DB 기록을 앞에, 아직 저장 안 된 이 기기 기록을 뒤에. 1.5초 안에 못 받으면 이 기기 기록만 씀. 같은 학생은 1분 동안 다시 묻지 않음 */
  _syncAt: 0, _syncUser: null,
  async sync(){
    try{
      const uid = state.currentUser && state.currentUser.id;
      if(!uid || typeof sb === 'undefined' || !sb) return;
      if(this._syncUser === uid && Date.now() - this._syncAt < 60000) return;
      const job = (async ()=>{
        const r = await sb.from('interview_records').select('id,created_at').eq('user_id', uid).order('created_at', { ascending:false }).limit(6);
        if(r.error || !r.data || !r.data.length) return r.error ? null : [];
        const ids = r.data.map(x=>x.id), ord = new Map(ids.map((id, i)=>[id, i]));
        const a = await sb.from('interview_answers').select('record_id,question_text,question_index').in('record_id', ids);
        if(a.error || !a.data) return null;
        return a.data.filter(x=>x.question_text).sort((x, y)=>(ord.get(x.record_id) - ord.get(y.record_id)) || ((x.question_index || 0) - (y.question_index || 0))).map(x=>x.question_text);
      })();
      const qs = await Promise.race([job, new Promise(res=>setTimeout(()=>res(null), 1500))]);
      if(!qs) return;
      this._syncUser = uid; this._syncAt = Date.now();
      const db = [...new Set(qs)], merged = db.concat(this.list().filter(q=>!db.includes(q))).slice(0, 30);
      localStorage.setItem(this._k(), JSON.stringify(merged));
    }catch(_){}
  },
};
const StenoDialog = {
  lastSource: '',   // 'db' | 'local' — 마지막으로 질문을 어디서 가져왔는지

  /* ① 질문 뽑기 */
  async pickQuestions(fieldId, count, diff){
    count = count || 5;
    if(STEP1.useDbQuestions){
      try{
        const { data, error } = await sb.rpc('pick_questions', { p_field: fieldId, p_count: count, p_diff: diff || null });
        if(error) throw new Error(error.message);
        if(data && data.length){
          this.lastSource = 'db';
          return data.map(r=>({ id:r.id, q:r.q, spoken:r.q_spoken||null, hint:r.hint, ref:r.ref, diff:r.diff, bank:r.bank, category:r.category, audio_url: r.audio_url||null }));
        }
        throw new Error('DB에 이 분야의 문항이 없습니다 (seed SQL을 실행했는지 확인)');
      }catch(e){
        console.warn('[질문 뽑기: DB 실패 → HTML 문제은행으로 대체]', e.message);
        this.lastError = e.message;
      }
    }
    this.lastSource = 'local';
    const field = FIELDS.find(f=>f.id===fieldId) || REVIEW_FIELD;
    if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS) await UnivRecent.sync();   // 2026-12-02 다른 기기에서 본 면접 기록도 합침
    const pool0 = buildQuestionPool(field, diff || '중');
    // 2026-12-02 최근에 낸 대학 기본 질문은 뒤로 (같은 학생이 면접을 여러 번 볼 때 같은 질문이 되풀이되던 것 줄이기)
    //   안 낸 질문 먼저(그 안에서는 원래 순서 = 난이도 우선·무작위), 다 썼으면 가장 오래전에 낸 것부터
    const seen = pool0.length && pool0[0].univ ? UnivRecent.list() : [];
    const pool = pool0.map((x, i)=>({ x, i, s: seen.indexOf(x.q) })).sort((a, b)=>{
      if((a.s < 0) !== (b.s < 0)) return a.s < 0 ? -1 : 1;
      return a.s < 0 ? a.i - b.i : b.s - a.s;
    }).map(o=>o.x);
    if(pool.length && pool[0].univ && count >= 3){   // 2026-11-02r 대학 기본 질문: 자기소개 → (직무·공통) → 마지막 할 말
      const roles = pool.filter(x=>x.role).slice(0, Math.min(2, count - 2));   // 2026-11-03a 직군 질문 1~2개를 먼저
      // 2026-12-02 전공 질문: 전공·경험 면접은 2개, 기관·직무 면접은 다른 질문 자리를 1개 이상 남길 수 있을 때만 1개
      const isMajor = !!(state.flowCtx && state.flowCtx.purpose === 'major'), room = count - 2 - roles.length;
      const nMj = Math.max(0, isMajor ? Math.min(2, room) : (room >= 2 ? 1 : 0));
      //   기관·직무 면접의 전공 질문은 1개(일에 쓰는 질문)뿐이라, 최근 면접(최근 질문 6개 안)에 냈으면 이번에는 쉼 — 매번 같은 질문이 되풀이되지 않게
      const majors = pool.filter(x=>x.mj && (isMajor || !seen.slice(0, 6).includes(x.q))).slice(0, nMj);
      const lead = roles.concat(majors);
      //   나머지 칸에는 전공·직군 질문을 넣지 않음 (최근 질문을 피하다 보면 남은 전공 질문이 앞으로 와 7문항 면접에 전공 질문이 4개까지,
      //   직군 질문을 4개로 늘린 뒤에는 직군 질문이 3개까지 들어갔음 → 정한 개수만)
      const mid = lead.concat(pool.filter(x=>!lead.includes(x) && !x.mj && !x.role)).slice(0, count - 2);
      UnivRecent.add(mid.map(x=>x.q));
      return [{ q:UNIV_QA.first.q, ref:'', diff:'하' }].concat(mid, [{ q:UNIV_QA.last.q, ref:'', diff:'하' }]);
    }
    return pool.slice(0, count);
  },

  /* ①-2 국회 실전 세트: 순서가 정해진 7문항 (자기소개 → 지원동기 → 국회 지식 2 → 속기 실무 → 경험 → 마지막 할 말) */
  async pickRealSet(fieldId){
    try{
      const { data, error } = await sb.rpc('pick_real_set', { p_field: fieldId });
      if(error) throw new Error(error.message);
      if(!data || data.length < 5) throw new Error('실전 세트 문항 부족 ('+(data?data.length:0)+'개)');
      this.lastSource = 'db';
      return data.map(r=>({ id:r.id, q:r.q, spoken:r.q_spoken||null, hint:r.hint, ref:r.ref, diff:r.diff, bank:r.bank, category:r.category, audio_url: r.audio_url||null, slot:r.slot, slotName:r.slot_name }));
    }catch(e){ console.warn('[실전 세트: 불러오기 실패 → 일반 뽑기]', e.message); this.lastError = e.message; return null; }
  },

  /** 2026-10-26a 이번 면접에서 이미 한 AI 꼬리질문(최대 8개) — 같은 상황·문형, '괜찮습니다'로 시작하는 말을 반복하지 않게 서버에 함께 보냄 */
  recentFollowups(){ const k = String(state.startTime || ''); if(this._rfKey !== k){ this._rfKey = k; this._rf = []; } return this._rf.slice(-8); },
  rememberFollowup(t){ this.recentFollowups(); if(t) this._rf.push(String(t).slice(0, 200)); },

  /* ② 답변 → ③ 꼬리질문 */
  /** 2026-11-12z8 AI 꼬리질문을 쓸 수 있는지 (꺼져 있으면 규칙 꼬리질문이라 미리 만들 필요가 없음) */
  aiOn(){ try{ return !!(STEP1.useLlmFollowup && AiSwitch.on('ai_followup') && AiQuota.canUse()) && !this.aiDown(); }catch(_){ return false; } },
  /** 2026-12-02 AI 꼬리질문 차단 장치 (이번 면접 동안만): 다시 해도 안 되는 실패(서버에 키 없음·함수 없음)는 바로, 그 밖의 실패(시간 초과 등)는 2번 연속이면 규칙 꼬리질문으로만 진행
      (예전: 실패해도 꼬리질문마다 다시 불러 매번 최대 20초를 기다리고 시간 메우기 말이 나갔음) */
  _aiFail: null,
  _aiState(){ const k = String(state.startTime || ''); if(!this._aiFail || this._aiFail.k !== k) this._aiFail = { k, n: 0, down: '' }; return this._aiFail; },
  aiDown(){ return !!this._aiState().down; },
  _aiFailed(msg){ const st = this._aiState(), m = String(msg || '');
    if(/AI 횟수 한도|서류 확인에서 걸러짐|응답 형식 오류/.test(m)) return;   // 한도는 AiQuota가, 걸러진 답은 다음 질문에서 다시 해 볼 만함
    st.n++; if(/API_KEY|Secret이 설정|not found|Failed to send|HTTP 404|not_approved/i.test(m) || st.n >= 2){ st.down = m.slice(0, 120); console.warn('[꼬리질문: 이번 면접은 규칙 꼬리질문으로만]', st.down); } },
  async followup({ fieldId, question, answer, reference, history, pressure, rootQuestion, followupsDone, qid, lang, force, qbType, qbQid, ib, noRemember }){
    history = history || [];
    const tpl = m=>this.safeTemplate(m, answer, lang, force, followupsDone, rootQuestion || question);   // 2026-11-05 템플릿 꼬리질문도 안전장치·영어 지킴 (2026-12-02 영어는 본 질문 종류에 맞춰)
    if(STEP1.useLlmFollowup && AiSwitch.on('ai_followup') && AiQuota.canUse() && !this.aiDown()){
      try{
        const root = rootQuestion || question;
        let qtype = null; try{ qtype = (typeof Rubric !== 'undefined' && Rubric.detectType) ? Rubric.edgeType(Rubric.detectType(root)) : null; }catch(e){}
        if(ib && (qbType === 'experience' || qbType === 'knowledge')) qtype = qbType;   // 2026-11-26a 커리어 인바디 리포트 질문은 질문 문장이 아니라 근거로 유형을 정함
        const invoke = sb.functions.invoke('followup-question', {
          body: { field_id: fieldId, question, answer, reference: refForAi(reference), history, pressure: pressure || 'normal',
                  root_question: root, qtype: qtype || undefined, followups_done: (typeof followupsDone === 'number') ? followupsDone : undefined,
                  resume_summary: state.resumeText ? state.resumeText.slice(0, 2000) : null,
                  cv_summary: state.cvText ? state.cvText.slice(0, 1500) : null,
                  doc_focus: (typeof DocQ !== 'undefined') ? DocQ.srcOf(root) : null,
                  recent_followups: this.recentFollowups(),
                  interview_id: state.demoResult ? null : String(state.startTime || ''), lang: lang === 'en' ? 'en' : undefined, force: force ? true : undefined, qb_type: qbType || undefined, qb_qid: qbQid || undefined, ib_basis: (ib && ib.basis) ? String(ib.basis).slice(0, 80) : undefined, ib_why: (ib && ib.why) ? String(ib.why).slice(0, 100) : undefined, ...aiCtx(), ...(()=>{ try{ const nx = PersonaTalk.next(); return nx ? { persona: nx.id } : {}; }catch(_){ return {}; } })() },   // 2026-11-04c 꼬리질문을 할 면접관의 말투로
        });
        const timeout = new Promise((_, rej)=>setTimeout(()=>rej(new Error('응답 시간 초과 ('+(STEP1.followupTimeoutMs/1000)+'초)')), STEP1.followupTimeoutMs));
        const { data, error } = await Promise.race([invoke, timeout]);
        if(error){
          let detail = error.message || String(error); let limitBody = null;
          try{ if(error.context && typeof error.context.json==='function'){ const b = await error.context.json(); if(b && b.error) detail = b.error; if(b && b.error==='limit') limitBody = b.limit || {}; } }catch(_){}
          if(limitBody){ AiQuota.hit(limitBody); throw new Error('AI 횟수 한도'); }
          throw new Error(detail);
        }
        if(!data || !data.followup) throw new Error('응답 형식 오류: '+JSON.stringify(data).slice(0,150));
        // 서류 안전장치: 서류에 없는 인용·숫자·경력, 개인정보, 잘못 들린 말 인용이 있으면 버리고 규칙 꼬리질문으로 (2026-10-14k)
        { const chk = DocGuard.checkFollowup(data.followup, answer, question);
          if(!chk.ok){ DocGuard.log('doc_guard', { reason: chk.reason, detail: String(chk.detail || '').slice(0, 60), text: String(data.followup).slice(0, 140) }); throw new Error('서류 확인에서 걸러짐: ' + chk.reason); } }
        if(data.limit && typeof data.limit.daily_left === 'number') AiQuota.status = Object.assign({}, AiQuota.status||{}, data.limit);
        try{ SpeechTag.set(data.followup, 'ai_followup'); }catch(_){}
        this._aiState().n = 0;
        if(!noRemember) this.rememberFollowup(data.followup);   // 미리 만들 때는 실제로 물을 때 기억함 (2026-11-12z8)
        return { followup: data.followup, evaluation: data.evaluation || '', intent: data.intent || 'probe', model: data.model || '', source:'llm' };
      }catch(e){
        console.warn('[꼬리질문: LLM 실패 → 템플릿으로 대체]', e.message); this._aiFailed(e && e.message);
        const m = tpl(PersonaTalk.tune(this.mockFollowup(answer, pressure, { question, rootQuestion, reference, followupsDone, fieldId, qid }), answer, { root: rootQuestion || question, used: this._used }));
        try{ if(m) SpeechTag.set(m.followup, 'rule_followup'); }catch(_){}
        return m ? Object.assign(m, { source:'mock', error: e.message }) : null;
      }
    }
    const m = tpl(PersonaTalk.tune(this.mockFollowup(answer, pressure, { question, rootQuestion, reference, followupsDone, fieldId, qid }), answer, { root: rootQuestion || question, used: this._used }));
    try{ if(m) SpeechTag.set(m.followup, 'rule_followup'); }catch(_){}
    return m ? Object.assign(m, { source:'mock' }) : null;
  },
  /** 2026-11-05 AI가 꺼졌거나 실패해 템플릿 꼬리질문을 쓸 때: 지원자가 꺼낸 개인 이야기를 인용하지 않고(안전장치 4번), 영어 질문이면 영어로, 꼭 물어야 하면 기본 질문으로 */
  safeTemplate(m, answer, lang, force, done, root){
    const n = (done || 0) % 3;
    // 2026-12-02 영어 꼬리질문: 예전엔 답과 질문 종류를 보지 않고 고정 문장 3개를 차례로 (엉뚱한 답에도 캐묻고, "how would you…" 가정 질문에 "what you personally did"처럼 겪은 일을 물었음)
    //   → 규칙 판정에서 꼬리질문이 없으면(엉뚱한 답·모름 …) 묻지 않고, 질문 종류에 맞는 묶음에서 고름
    if(lang === 'en'){
      if(!m && !force) return null;
      const q = String(root || '');
      const EXP = /\b(tell (me|us) about|a time (when|you)|experience|proud|have you ever|did you|what you did|in it\?)/i, HYPO = /\b(would you|imagine|suppose|if you|how do you (usually )?(handle|deal)|what will you|how will you)\b/i;
      const MOTIVE = /\bwhy (did|do) you (choose|want|apply|decide)|\bwhy (this|our) (field|job|company)|\bstrength|\bweakness/i;
      const OPEN = (typeof Rubric !== 'undefined' && Rubric._EN_OPEN) || /\b(hobb\w*|weekend|any topic|introduce yourself)\b/i;
      const set = OPEN.test(q) ? ['Could you tell me a little more about that?', 'Could you give me one example?', 'How does that connect to the job you are applying for?']
        : MOTIVE.test(q) ? ['Could you tell me about a specific moment that shows this?', 'Why is that important to you?', 'How would that help you in this job?']
        : EXP.test(q) ? ['Could you tell me what you personally did in that situation?', 'What was the result, and what did you learn from it?', 'How would you use that experience in this job?']
        : HYPO.test(q) ? ['What would you do first, and why?', 'What would you do if that did not work well?', 'How would you check that it worked?']
        : ['Could you tell me about a specific moment that shows this?', 'Why is that important to you?', 'How would that help you in this job?'];
      return { followup: set[n], evaluation: '', intent: 'probe' };
    }
    const SAFE = ['그 경험에서 본인이 직접 한 일을 순서대로 말씀해 주세요.', '그때 결과가 어떻게 나왔는지 말씀해 주세요.', '그 경험으로 배운 점을 입사 후 어떻게 쓰실지 말씀해 주세요.'];
    if(!m) return force ? { followup: SAFE[n], evaluation: '', intent: 'probe' } : null;
    if(/((우리|저희|제)\s?(가족|부모님|집안)|아버지|아버님|어머니|어머님|엄마|아빠|할머니|할아버지|(제|저희|우리)\s?(형|동생|언니|오빠|누나)|종교|교회|성당|절에\s?다니|신앙|하나님|부처님|(제가|저는)\s?(아팠|아파서|아플)|건강이\s?(안\s?좋|나빠)|건강\s?문제|투병|수술을\s?받|입원했|우울증|공황|정신과|결혼|남자\s?친구|여자\s?친구|연애|임신|출산|군대|입대|전역|군\s?복무)/.test(String(answer || ''))) m.followup = SAFE[n];
    return m;
  },

  /* AI가 꺼져 있을 때 쓰는 규칙 꼬리질문 (2026-10-12)
     ① 답변 상태를 먼저 봄: 모름·무응답·장난·동떨어진 답이면 꼬리질문 없이 다음 질문(null)
     ② 질문 유형별로 답변에 "빠진 것"을 차례로 골라(경험: 본인 역할→결과→배운 점 / 상황: 첫 대응→판단 기준→보고→사후 …)
     ③ 녹음된 꼬리질문 중 그 내용을 묻는 문장을 고름. 가정 질문에는 "~하셨습니까" 같은 과거 경험 질문을 쓰지 않음 */
  mockFollowup(answer, tone, opt){
    opt = opt || {};
    const root = opt.rootQuestion || opt.question || '';
    const isFuAnswer = (opt.followupsDone || 0) > 0 || (!!opt.question && !!opt.rootQuestion && opt.question !== opt.rootQuestion);
    let rb = null;
    try{ rb = Rubric.evaluate({ q: isFuAnswer ? opt.question : root, ref: isFuAnswer ? null : opt.reference, followup: isFuAnswer, root, rootRef: opt.reference, fieldId: opt.fieldId, qid: isFuAnswer ? undefined : opt.qid }, answer, null); }catch(e){ console.warn('[규칙 꼬리질문] 평가 실패', e); }
    if(rb && !/^(ok|short)$/.test(rb.gate)) return null;
    this._used = this._used || new Set();
    // 자기소개서·이력서 질문이면: 같은 서류 문장에서 미리 만들어 둔 꼬리질문을 먼저 (서류에 없는 내용을 묻지 않도록)
    { const df = (typeof DocQ !== 'undefined') ? DocQ.nextFollow(root, this._used) : null;
      if(df){ this._used.add(df); return { followup: df, evaluation:'서류 내용 확인', intent:'probe', model:'', rule:'doc' }; } }
    if(this._root !== root){ this._root = root; this._usedTags = new Set(); }
    const c = rb ? rb.ctx : {};
    const t = rb ? (isFuAnswer ? rb.rootType : rb.type) : 'general';
    const pastOK = /^(experience|personality|intro|motive|plan)$/.test(t);
    const want = [];
    if((c.chars||0) > 450) want.push('summary');
    if(/^(intro|motive)$/.test(t)){
      if(!c.numbers || !c.exp) want.push('example');
      if(rb && rb.flags && rb.flags.includes('certOnly')) want.unshift('cert');
      want.push('unique', 'motive', 'motive2', 'apply', 'reason');
    }else if(/^(experience|personality)$/.test(t)){
      if(!c.exp && !c.when) want.push('example');
      if(!c.myAction) want.push('role');
      if(!c.result) want.push('result');
      if(!c.learn) want.push('learning');
      if(rb && rb.flags && rb.flags.includes('certOnly')) want.unshift('cert');
      want.push('other', 'regret', 'hardship', 'apply', 'coop', 'error', 'joy', 'unique', 'retro');
    }else if(/^(situation|method)$/.test(t)){
      if(!c.firstStep) want.push('first');
      if(!c.principle && !c.reason) want.push('principle', 'reason');
      if(!c.report) want.push('report', 'pressure');
      if(!c.after) want.push('after');
      if(rb && rb.flags && rb.flags.includes('delegate')) want.unshift('own');
      if(c.principle || c.reason) want.push('persist');
      want.push('risk', 'reason', 'counter', 'pressure', 'example');
    }else if(t === 'knowledge'){
      if(c.refCov != null && c.refCov < 0.5) want.push('known');
      want.push('jobwhy', 'summary', 'example');
    }else if(t === 'plan'){
      want.push('example', 'time', 'unique', 'reason');
    }else{
      if(!c.reason) want.push('reason');
      if(!c.exp) want.push('motive', 'example');
      if(rb && rb.flags && rb.flags.includes('idealistic')) want.unshift('concrete');
      if(c.principle) want.push('persist');
      want.push('counter', 'risk', 'jobwhy', 'summary');
    }
    if(rb && rb.gate === 'short') want.unshift('example');
    const lines = (VoiceBank.loaded ? VoiceBank.lines : []).filter(l=>l.kind==='followup' && VoiceBank.urlFor(l.text));
    const isPast = txt=>/(셨습니까|셨나요|였나요|었습니까|었나요|셨는지|었는지|였는지|했던|났던|그 경험|그 일을|그때|그 과정|맡았던|걸렸|다시 그 상황|또 겪는다면)/.test(txt) && !/(겠습니까|셨을지)/.test(txt);   // 2026-10-21l 평서문(~하셨는지 말씀해 주세요)도 과거 경험으로
    const tagOf = txt=>{ const d = LF_DEMAND.find(x=>x.re.test(txt)); return d ? d.id : null; };
    const toneRank = l=>{ const tn = tone || 'normal'; if(l.tone === tn) return 0; if(tn === 'hard') return l.tone === 'normal' ? 1 : 2; return l.tone === 'hard' ? 9 : 1; };
    const MEMO = { persist:'원칙 일관성 확인', other:'다른 경험 확인', regret:'자기 성찰 확인', own:'담당자 역할 확인', cert:'실제 실무 경험 확인', concrete:'추상적 답 구체화', motive2:'지원 동기 진정성 확인', example:'구체 사례 보강 필요', role:'본인 역할이 흐림', result:'결과(숫자) 보강 필요', learning:'배운 점 확인', first:'첫 대응 확인', principle:'판단 기준 확인', reason:'근거 보강 필요', report:'보고 절차 확인', pressure:'원칙과 지시 사이 판단 확인', after:'사후 조치 확인', known:'아는 범위 확인', summary:'핵심 정리 필요', jobwhy:'직무 연결 확인', risk:'위험 인식 확인', counter:'다른 관점 확인', time:'기간·시간 관리 확인' };
    // 2026-10-21h: '구체 사례'·'한 문장 정리'는 녹음 문장이 너무 일반적이라("조금 더 구체적인 사례를…"),
    //   답변과 질문(모범답안)에 함께 나온 낱말이 있으면 그 낱말을 넣어 묻기. 질문 쪽에도 있는 낱말만 써서 잘못 들린 말은 인용하지 않음
    const kw = this._safeKw(answer, [root, opt.question, opt.reference].join(' '));
    const J = (w, p)=>DocQ._j(w, p);
    const kwLine = tag=>{
      if(!kw) return null;
      const k = "'" + kw + "'";
      if(tag === 'example') return pastOK ? `말씀하신 ${J(k, '과/와')} 관련해 실제로 겪으셨던 구체적인 사례를 하나만 들려주세요.` : `말씀하신 ${J(k, '과/와')} 관련해, 실제 업무에서는 어떤 순서로 하실지 자세히 말씀해 주세요.`;
      if(tag === 'summary') return `말씀하신 내용 가운데 ${J(k, '이/가')} 왜 중요한지 한 문장으로 정리해 주세요.`;
      return null;
    };
    for(const tag of [...new Set(want)]){
      if(this._usedTags.has(tag)) continue;
      { const kl = kwLine(tag); if(kl && !this._used.has(kl)){ this._used.add(kl); this._usedTags.add(tag); return { followup: kl, evaluation: MEMO[tag] || '', intent:'probe', model:'', rule: tag }; } }
      const pool = lines.filter(l=>tagOf(l.text) === tag && !this._used.has(l.text) && (pastOK || !isPast(l.text)) && toneRank(l) < 9).sort((a,b)=>toneRank(a)-toneRank(b));
      if(!pool.length){
        // 2026-12-02 녹음 문장이 없는 태그는 기본 문장(RULE_LINES)으로 — 빠진 요소에 맞춰 묻기 (가정 질문에는 과거형 제외)
        const fb = (RULE_LINES[tag] || []).filter(t=>!this._used.has(t) && (pastOK || !isPast(t)));
        if(fb.length){ const pick = fb[Math.floor(Math.random()*fb.length)]; this._used.add(pick); this._usedTags.add(tag); return { followup: pick, evaluation: MEMO[tag] || '', intent:'probe', model:'', rule: tag }; }
        continue;
      }
      const best = pool.filter(l=>toneRank(l) === toneRank(pool[0]));
      const pick = best[Math.floor(Math.random()*best.length)];
      this._used.add(pick.text); this._usedTags.add(tag);
      return { followup: pick.text, evaluation: MEMO[tag] || '', intent:'probe', model:'', audio_url: VoiceBank.urlFor(pick.text), rule: tag };
    }
    // 맞는 문장이 없으면: 유형에 어울리는 녹음 문장 아무거나 (가정 질문엔 과거 경험 질문 제외)
    const rest = lines.filter(l=>!this._used.has(l.text) && (pastOK || !isPast(l.text)) && toneRank(l) < 9);
    if(rest.length){ const pick = rest[Math.floor(Math.random()*rest.length)]; this._used.add(pick.text); return { followup: pick.text, evaluation:'', intent:'probe', model:'', audio_url: VoiceBank.urlFor(pick.text) }; }
    const kq = kw ? `말씀하신 ${J("'" + kw + "'", '과/와')} 관련해, 실제 업무 장면을 하나 들어 조금 더 자세히 설명해 주세요.` : null;
    const tq = FOLLOWUP_TEMPLATES.filter(x=>!this._used.has(x)), tp = tq.length ? tq : FOLLOWUP_TEMPLATES;   // 2026-12-02 이번 면접에서 안 한 문장부터
    const q = (kq && !this._used.has(kq)) ? kq : tp[Math.floor(Math.random()*tp.length)];
    this._used.add(q);
    return { followup: q, evaluation: '', intent: 'probe', model: '' };
  },
  /** 답변 낱말 중 질문·모범답안에도 나오는 핵심 낱말 하나 (음성 인식 오류·말버릇을 인용하지 않도록) */
  _safeKw(answer, ctx){
    const c = String(ctx || '').replace(/\s/g, '');
    if(!c) return null;
    const seen = new Set();
    const list = String(answer || '').replace(/[.,!?~()·'"\-“”‘’\[\]]/g, ' ').split(/\s+/).map(koKeyword)
      .filter(w=>w && w.length >= 2 && !seen.has(w) && seen.add(w) && !/적$/.test(w) && !LF_WEAK.has(w) && c.includes(w));
    list.sort((a, b)=>b.length - a.length);
    return list[0] || null;
  },

  /* ④ 목소리로 읽기 */
  speak(text, onDone){ speakQuestion(text, onDone); },
  stopSpeaking(){ stopSpeaking(); },
};

/* ============================================================
 * STEP 2 · 음성 인식 + 말 끝남 감지 모듈 (StenoListener)
 * ------------------------------------------------------------
 * 화면 요소와 엮이지 않은 독립 부품입니다. 콜백만 넘기면 어디서든 쓸 수 있어요.
 *   StenoListener.start({ onInterim, onFinal, onEnd, onLevel, onState, onError }, options)
 *   StenoListener.stop(reason)
 * 말 끝남(VAD)은 두 신호를 함께 봅니다.
 *   1) 실제 마이크 음량(AnalyserNode): 말한 뒤 조용한 상태가 silenceMs 이상 이어지면 종료
 *   2) 음성 인식 결과 도착 시각: 마지막 글자가 들어온 뒤 silenceMs+여유 동안 새 결과가 없으면 종료 (음량 측정이 안 되는 환경 대비)
 * 안전장치: 아무 말도 없으면 noSpeechMs 뒤 종료(reason 'no-speech'), maxMs를 넘기면 강제 종료(reason 'max')
 * ============================================================ */
/* 2026-11-17 서버 음성 인식: 브라우저 기본 음성 인식이 없는 브라우저(Firefox 등)에서 답변을 녹음해 서버(stt 함수)에서 글자로 받음.
 *   크롬·엣지처럼 기본 음성 인식이 있는 브라우저는 예전 그대로. 서버 엔진은 지금 임시(OpenAI), 자체 엔진(HAIV)으로 바꿀 수 있게 서버에서 나눠 둠 */
const ServerStt = {
  off:false, last:null, log:[],
  ok(){ return !this.off && !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },
  /** 2026-12-02 서버 음성 인식이 안 되면 이 면접 동안 끔 (한도·승인 같은 사용자 사정은 제외)
   *  예전: '엔진 없음'(engine_not_configured)일 때만 꺼서, 키가 없거나(502 stt_failed) 함수가 없을 때(404·네트워크 오류)는
   *  삼성 인터넷·웨일·오페라·파이어폭스에서 질문마다 서버를 다시 불렀다가 실패 → 말한 답이 '답변 없음'으로 건너뛰어졌음.
   *  끄면 삼성 인터넷·웨일·오페라는 브라우저 기본 음성 인식으로, 파이어폭스는 직접 입력으로 넘어감 */
  _down(e, final){
    if(['limit','not_approved','too_large','no_file','bad_form'].includes(e && e.code)) return;
    if(!final && e && e.code === 'timeout') return;   // 말하는 도중 한 번 늦은 것은 끄지 않음 (답변 끝 변환이 늦으면 끔)
    this.off = true; this.offWhy = (e && (e.code || e.message)) || 'stt';
  },
  async transcribe(blob, o){ o = o || {};
    if(this.off){ const e = new Error('서버 음성 인식을 쓸 수 없어요'); e.code = 'off'; throw e; }
    const fd = new FormData(); fd.append('file', blob, 'answer'); fd.append('lang', /^en/i.test(o.lang || '') ? 'en' : 'ko'); fd.append('final', o.final === false ? '0' : '1');
    try{ if(state.startTime) fd.append('interview_id', String(state.startTime)); }catch(_){}
    const t0 = Date.now();
    let res;
    try{ res = await Promise.race([sb.functions.invoke('stt', { body: fd }), new Promise((_, rej)=>setTimeout(()=>{ const e = new Error('서버 음성 인식이 늦어요'); e.code = 'timeout'; rej(e); }, o.timeoutMs || 30000))]); }
    catch(e){ this._down(e, o.final !== false); throw e; }
    const { data, error } = res || {};
    if(error){ let j = null; try{ j = await error.context.json(); }catch(_){} const e = new Error((j && (j.message || j.error)) || error.message || 'stt'); e.code = j && j.error; this._down(e, o.final !== false); throw e; }
    if(!data || data.error){ const e = new Error((data && (data.message || data.error)) || 'stt'); e.code = data && data.error; this._down(e, o.final !== false); throw e; }
    this.last = { ms: Date.now() - t0, engineMs: data.ms, bytes: blob.size, final: o.final !== false, at: Date.now() }; this.log.push(this.last); if(this.log.length > 40) this.log.shift();
    return String(data.text || '').trim();
  }
};
const StenoListener = {
  active:false, rec:null, stream:null, ctx:null, raf:null, timers:{}, cb:{}, opt:{},
  transcript:'', interim:'', spokeAt:0, firstSpeechAt:0, startedAt:0, level:0, lastVoiceAt:0, silenceSince:0,

  defaults: { silenceMs:1800, noSpeechMs:8000, maxMs:90000, minSpeechMs:800, levelThreshold:0.045, lang:'ko-KR' },

  /** 브라우저 기본 음성 인식으로 들을지. 기본 인식이 없거나(Firefox), 있어도 글자로 잘 안 바뀌는 브라우저(삼성 인터넷·웨일·오페라)는 서버 음성 인식으로 */
  native(){ if(!(window.SpeechRecognition || window.webkitSpeechRecognition)) return false;
    try{ if(ServerStt.ok() && /SamsungBrowser|Whale\/|OPR\//.test(navigator.userAgent || '')) return false; }catch(_){}
    return true; },
  supported(){ return this.native() || ServerStt.ok(); },   // 2026-11-17 기본 음성 인식이 없어도 서버 음성 인식으로 들을 수 있으면 지원

  async start(cb, opt){
    if(this.active) this.stop('restart');
    this.cb = cb || {}; this.opt = Object.assign({}, this.defaults, opt || {});
    this.transcript=''; this.interim=''; this.spokeAt=0; this.firstSpeechAt=0; this.level=0; this.lastVoiceAt=0; this.silenceSince=0;
    this._pauseHint = false; this._waitHint = false; this._voiceAt = 0; this._srRestarted = false; this._nosrFired = false; this.failKind = ''; this._peak = 0; this._spk = 0; this._quietHint = false; this._loudMs = 0; this._finishing = '';
    this.startedAt = Date.now(); this.active = true; this._vs = null;   // 2026-11-12 음량: 말하는 동안 0.25초마다 평균 소리 크기
    if(!this.supported()){ this._fail('이 브라우저는 음성 인식을 지원하지 않아요. 크롬 또는 엣지를 사용해 주세요.'); return false; }
    this._srv = !this.native(); this._srvBusy = false; this._srvN = 0; this._srvAt = 0; this._srvHeard = false; this._recChunks = null;   // 서버 음성 인식으로 듣는 중인지

    // 1) 실제 음량 측정 (실패해도 음성 인식만으로 진행) — 공용 마이크 스트림을 같이 씀 (2026-10-14)
    //    트랙 시작을 지원하지 않는 휴대폰은 음성 인식이 마이크를 따로 열어야 하므로 측정·녹음 없이 진행 (이중 캡처 → 인식 안 됨 방지)
    try{
      if(MobileAudio.isMobile && !SR_TRACK_OK && !this._srv){ try{ stopRehearsalMeter(); }catch(_){} try{ MicStream.close(); }catch(_){} throw new Error('mobile-no-track'); }
      const gen = (this._gen = (this._gen||0) + 1);
      this.stream = await MicStream.get('live');
      if(!this.active || gen !== this._gen){ if(gen === this._gen) MicStream.release('live'); if(gen === this._gen) this.stream = null; return false; }
      const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC();
      const src = this.ctx.createMediaStreamSource(this.stream); const an = this.ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
      const buf = new Uint8Array(an.fftSize);
      if(this.opt.record || this._srv) this._startRecording(this.stream);   // 서버 음성 인식은 녹음한 소리를 보내야 하므로 항상 녹음
      const loop = ()=>{
        if(!this.active) return;
        an.getByteTimeDomainData(buf); let sum=0; for(let i=0;i<buf.length;i++){ const v=(buf[i]-128)/128; sum+=v*v; }
        this.level = Math.sqrt(sum/buf.length);
        if(this.cb.onLevel) this.cb.onLevel(Math.min(1, this.level*4));
        const now = Date.now();
        if(this.level > this.opt.levelThreshold){ this.lastVoiceAt = now; if(!this.firstSpeechAt) this.firstSpeechAt = now; if(!this._voiceAt) this._voiceAt = now; this._state('speaking');
          const vs = this._vs || (this._vs = { b:[], sum:0, n:0, t:now }); vs.sum += this.level; vs.n++; if(now - vs.t >= 250){ vs.b.push(vs.sum / vs.n); vs.sum = 0; vs.n = 0; vs.t = now; } }
        if(this.level > this.opt.levelThreshold * 2 && !this.spokeAt) this._loudMs = (this._loudMs||0) + 16;   // 글자 없이 또렷한 소리만 쌓이는 시간 (nosr 감시용)
        // 글자는 들어오는데(말하는 중) 음량이 계속 작으면 → 마이크에 가까이 말하라고 한 번 안내
        if(this.spokeAt && now - this.spokeAt < 1500){ this._peak = Math.max(this._peak||0, this.level); this._spk = (this._spk||0) + 16; if(this._spk > 4000 && !this._quietHint){ this._quietHint = true; if(this._peak < 0.03) this._state('quiet'); } }
        this._checkEnd(now);
        this.raf = requestAnimationFrame(loop);
      };
      loop();
    }catch(e){
      console.warn('[StenoListener] 음량 측정 불가 → 음성 인식 결과 시각으로만 감지', e);
      if(this.cb.onLevel) this.cb.onLevel(0);
      this.timers.poll = setInterval(()=>{ if(this.active) this._checkEnd(Date.now()); }, 250);
    }

    // 2) 음성 인식
    if(this._srv){   // 2026-11-17 서버 음성 인식: 말하는 도중 몇 초마다 지금까지의 소리를 보내 글자를 보여 주고, 답변이 끝나면 전체를 한 번 더 받아 적음 (stop)
      if(!this.stream || !this._mr){ this.failKind = 'srv-mic'; this._fail('마이크 소리를 녹음하지 못했어요. 답변을 직접 입력해 주세요.'); return false; }
      this._srvAt = Date.now(); this.timers.srv = setInterval(()=>this._srvInterim(), 1000);
      this._state('listening'); this._state('server');
      return true;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR(); rec.lang = this.opt.lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
    const ko = /^ko/i.test(this.opt.lang || 'ko'), fx = t=>ko ? fixSpeech(t) : t;   // 2026-11-05 영어 답변에는 한국어 바로잡기·용어 힌트를 쓰지 않음
    if(ko) applySttPhrases(rec);
    rec.onresult = (e)=>{
      if(this.rec !== rec) return;   // 2026-12-02 멈춘 인식기의 늦은 결과가 다음 답변에 섞이지 않게
      let interim='';
      for(let i=e.resultIndex;i<e.results.length;i++){
        const t = fx((e.results[i].isFinal && ko ? sttBestAlt(e.results[i]) : (e.results[i][0].transcript||'')).trim()); if(!t) continue;
        if(e.results[i].isFinal) this.transcript = fx(joinSpeech(this.transcript, t)); else interim = joinSpeech(interim, t);
      }
      this.interim = interim;
      const now = Date.now(); this.spokeAt = now; if(!this.firstSpeechAt) this.firstSpeechAt = now; this.lastVoiceAt = Math.max(this.lastVoiceAt, now); this.timers.netErr = 0;
      this._state('speaking');
      if(this.cb.onInterim) this.cb.onInterim(joinSpeech(this.transcript, this.interim));
    };
    rec.onerror = (e)=>{
      if(this.rec !== rec) return;
      if(e.error==='no-speech' || e.error==='aborted') return;
      if(this._finishing) return;   // 2026-12-02 '답변 완료' 뒤 마지막 결과를 기다리는 중 → 곧 끝(onend)에서 마무리
      if(e.error==='phrases-not-supported'){ rec._phrOff = true; return; }   // 용어 힌트를 못 쓰는 브라우저 → 힌트 없이 다시 시작 (2026-12-08 듣는 도중 비우면 크롬이 꺼질 수 있어 끝난 뒤 onend에서 비움)
      if(this._srTrack && e.error !== 'network'){ console.warn('[StenoListener] 트랙으로 음성 인식 실패 → 기본 마이크로 다시 시도', e.error); this._srTrack = null; return; }   // onend가 기본 마이크로 다시 시작
      if(e.error==='network'){ const t = Date.now(); if(t - (this.timers.netAt||0) > 120000) this.timers.netErr = 0; this.timers.netAt = t; this.timers.netErr = (this.timers.netErr||0)+1; if(this.timers.netErr<5) return; }   // 2026-10-22b 2분 안에 5번일 때만 멈춤
      this.failKind = e.error || 'error';
      this._fail(micErrorMessage(e).text);
    };
    rec.onend = ()=>{ if(this.active && this.rec === rec){
      if(this._finishing) return this.stop(this._finishing);   // 2026-12-02 '답변 완료' 뒤 마지막 결과까지 받았음 → 다시 시작하지 않고 끝냄
      // 2026-12-02 브라우저가 시작하자마자 계속 끝내면(앱 안 브라우저 등) 0.3초마다 끝없이 다시 시작했음 → 1초 안에 끝나는 일이 8번 잇따르면 직접 입력으로
      { const quick = Date.now() - (this._recAt || 0) < 1000 && !this.spokeAt; this._quickEnds = quick ? (this._quickEnds || 0) + 1 : 0;
        if(this._quickEnds >= 8){ this._quickEnds = 0; this.failKind = 'restart'; this._fail('음성 인식이 자꾸 끊겨요. 이번 답변은 직접 입력해 주세요.'); return; } }
      // 2026-11-17 인식이 끊겨 다시 시작할 때(인터넷이 잠깐 끊김 등) 아직 확정되지 않은 글자가 사라지던 것 고침: 끊기기 전까지 받아 적은 글자를 답변에 남김
      if(this.interim){ this.transcript = fx(joinSpeech(this.transcript, this.interim)); this.interim = ''; try{ if(this.cb.onInterim) this.cb.onInterim(this.transcript); }catch(_){} }
      if(rec._phrOff){ rec._phrOff = false; try{ rec.phrases = []; }catch(_){} }   // 2026-12-08 용어 힌트는 듣기가 끝난 뒤에만 비움 (아래 다시 시작까지 0.3초 이상 → 비운 것이 크롬에 먼저 닿음)
      const d = this.timers.netErr ? Math.min(6000, 800 * this.timers.netErr) : 300; setTimeout(()=>{ if(!this.active || this.rec !== rec) return;   // 2026-12-02 그사이 새로 듣기 시작했으면 예전 인식기를 다시 켜지 않음 (마이크가 남아 열려 있던 것)
      if(this._srTrack && this._srTrack.readyState !== 'live') this._srTrack = null;   // 트랙이 끝났으면(권한 만료·장치 분리) 기본 마이크로
      try{ this._recAt = Date.now(); this._srTrack ? rec.start(this._srTrack) : rec.start(); }
      catch(e){ if(this._srTrack){ this._srTrack = null; try{ rec.start(); return; }catch(_){} } this.timers.restartFail = (this.timers.restartFail||0) + 1; if(this.timers.restartFail >= 2){ this.failKind = 'restart'; this._fail('음성 인식을 다시 시작하지 못했어요. 답변을 직접 입력해 주세요.'); } } }, d); } };
    this.rec = rec; this._quickEnds = 0;
    // 크롬 138+: 공용 스트림의 트랙으로 시작 → 권한을 다시 묻지 않고, 준비창에서 고른 마이크 그대로 들음
    this._srTrack = (SR_TRACK_OK && this.stream && this.stream.getAudioTracks().find(t=>t.readyState === 'live')) || null;
    try{ this._recAt = Date.now(); this._srTrack ? rec.start(this._srTrack) : rec.start(); }
    catch(e){ if(this._srTrack){ this._srTrack = null; try{ rec.start(); }catch(e2){ console.warn('[음성 인식] start 실패', e2); this._fail('음성 인식을 시작하지 못했어요. 잠시 뒤 마이크 버튼을 다시 누르거나 답변을 직접 입력해 주세요.'); return false; } } else { console.warn('[음성 인식] start 실패', e); this._fail('음성 인식을 시작하지 못했어요. 잠시 뒤 마이크 버튼을 다시 누르거나 답변을 직접 입력해 주세요.'); return false; } }
    this._state('listening');
    return true;
  },

  /** 서버 음성 인식: 말하는 도중 6초마다(최대 12번) 지금까지 녹음한 소리를 보내 글자를 받아 보여 줌 */
  async _srvInterim(){
    if(!this.active || !this._srv || this._srvBusy) return; const now = Date.now();
    if(!this.firstSpeechAt || now - this._srvAt < 6000 || this._srvN >= 12) return;
    if(this._srvHeard && now - this.lastVoiceAt > 6000) return;   // 말이 멈춘 뒤에는 다시 보내지 않음
    const ch = this._recChunks; if(!ch || !ch.length) return;
    const blob = new Blob(ch.slice(), { type: this._recType || 'audio/webm' }); if(blob.size < 4000) return;   // 아직 녹음된 소리가 거의 없음
    this._srvBusy = true; this._srvAt = now; this._srvN++;
    try{
      const t = await ServerStt.transcribe(blob, { final:false, lang: this.opt.lang, timeoutMs: 20000 });
      if(this.active && this._srv && t){ this.interim = /^ko/i.test(this.opt.lang || 'ko') ? fixSpeech(t) : t; this._srvHeard = true; this.spokeAt = Date.now(); this._state('speaking'); if(this.cb.onInterim) this.cb.onInterim(this.interim); }
    }catch(e){ console.warn('[서버 음성 인식 · 말하는 도중]', e && e.message); }
    finally{ this._srvBusy = false; }
  },
  _checkEnd(now){
    const o = this.opt;
    if(this._finishing) return;   // '답변 완료' 뒤 마지막 결과를 기다리는 중
    // 목소리(음량)는 들리는데 8초 넘게 글자가 안 오면: 음성 인식을 한 번 다시 시작, 그래도 없으면 직접 입력으로 (2026-10-14)
    if(!this._srv && this._voiceAt && !this.spokeAt && (this._loudMs||0) > 5000 && now - this._voiceAt > 8000 && now - this.lastVoiceAt < 2500){
      if(!this._srRestarted){ this._srRestarted = true; this._voiceAt = now; this._loudMs = 0; console.warn('[StenoListener] 목소리는 들리는데 결과 없음 → 다시 시작'); try{ if(this.rec) this.rec.stop(); }catch(_){} }
      else if(!this._nosrFired){ this._nosrFired = true; this.failKind = 'nosr'; try{ Feedback.auto('음성 인식(라이브)', 'nosr: 음량은 들어오는데 결과 없음 (track=' + (this._srTrack?'y':'n') + ')'); }catch(_){} if(this.cb.onError) this.cb.onError('마이크 소리는 들어오는데 글자로 바뀌지 않아요. 이번 답변은 직접 입력해 주세요.'); return this.stop('error'); }
    }
    if(!this.firstSpeechAt){
      // 버튼으로 끝내는 방식(manualEnd): 생각할 시간을 주고 자동으로 넘기지 않음 (실전 모드만 noSpeechHard로 10초 규칙 유지)
      if(o.manualEnd && !o.noSpeechHard){ if(!this._waitHint && now - this.startedAt > 15000){ this._waitHint = true; this._state('waiting'); } if(now - this.startedAt > o.maxMs) return this.stop('max'); return; }
      if(now - this.startedAt > o.noSpeechMs) return this.stop('no-speech');
      return;
    }
    if(now - this.startedAt > o.maxMs) return this.stop('max');
    if(o.manualEnd){
      // 말이 멈춰도 끝내지 않음 → 면접자가 "답변 완료"를 눌러야 다음으로
      const quiet = now - Math.max(this.lastVoiceAt, this.spokeAt);
      const haveText = !!(this.transcript || this.interim || (this._srv && this.firstSpeechAt));
      if(quiet > 2500 && haveText && !this._pauseHint){ this._pauseHint = true; this._state('pause'); }
      else if(quiet < 600 && this._pauseHint){ this._pauseHint = false; this._state('resume'); }
      return;
    }
    // 조용해진 시간 = 음량과 인식 결과 중 더 최근 활동 기준
    const lastActivity = Math.max(this.lastVoiceAt, this.spokeAt);
    const quiet = now - lastActivity;
    const haveText = !!(this.transcript || this.interim || (this._srv && this.firstSpeechAt));
    if(quiet > 350 && haveText) this._state('silence', Math.max(0, (o.silenceMs - quiet)/1000));
    // 음성 인식 결과는 말한 뒤 1초쯤 늦게 도착하므로 글자가 아직 없으면 조금 더 기다림
    const needed = haveText ? o.silenceMs : o.silenceMs + 1200;
    if(quiet >= needed && (now - this.firstSpeechAt) >= o.minSpeechMs){
      return this.stop(haveText ? 'silence' : 'no-speech');
    }
  },
  /** 2026-12-02 '답변 완료'로 끝낼 때: 방금 한 말이 아직 글자로 오지 않았으면 인식기를 멈춰(stop) 마지막 결과를 받은 뒤 끝냄 (최대 2.5초)
   *  예전: 바로 끊으면서 늦게 오는 결과를 버림 → 말했는데 글자가 뜨기 전에 누르면 '답변 없이 다음 질문'으로 넘어갔음 (클론2 크롬 면접에서 실제로 끊김) */
  finish(reason){
    if(!this.active) return; reason = reason || 'manual';
    if(this._finishing) return;
    const rec = this.rec, now = Date.now(), last = Math.max(this.lastVoiceAt || 0, this.spokeAt || 0);
    const noText = !joinSpeech(this.transcript, this.interim).trim();
    const pending = !!(this.interim && this.interim.trim()) || now - last < 1200 || (noText && !!this.firstSpeechAt && now - (this.lastVoiceAt || 0) < 6000);
    if(this._srv || !rec || !pending) return this.stop(reason);
    this._finishing = reason; this._state('finishing');
    try{ rec.stop(); }catch(_){ return this.stop(reason); }
    this.timers.finish = setTimeout(()=>{ if(this.active && this._finishing) this.stop(reason); }, this.opt.finishWaitMs || 2500);
  },
  _state(name, extra){ if(this.cb.onState) this.cb.onState(name, extra); },
  /* 내 답변 다시 듣기 (2026-10-07): 같은 마이크 스트림을 브라우저 메모리에만 녹음. 서버로 보내거나 저장하지 않음 */
  _startRecording(stream){
    this._mr = null; this._recPromise = null;
    try{
      if(!window.MediaRecorder || !stream) return;
      const types = ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'];
      const type = types.find(t=>{ try{ return MediaRecorder.isTypeSupported(t); }catch(_){ return false; } });
      const mr = type ? new MediaRecorder(stream, { mimeType:type, audioBitsPerSecond:48000 }) : new MediaRecorder(stream);
      const chunks = []; const t0 = Date.now();
      this._recChunks = chunks; this._recType = mr.mimeType || type || '';   // 서버 음성 인식이 말하는 도중에도 쓸 수 있게
      mr.ondataavailable = e=>{ if(e.data && e.data.size) chunks.push(e.data); };
      this._recPromise = new Promise(res=>{
        mr.onstop = ()=>{ const blob = chunks.length ? new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' }) : null; res(blob ? { blob, ms: Date.now()-t0 } : null); };
        mr.onerror = ()=>res(null);
      });
      mr.start(1000); this._mr = mr;
    }catch(e){ console.warn('[StenoListener] 답변 녹음 불가', e); this._mr = null; this._recPromise = null; }
  },
  _fail(msg){ Feedback.auto('음성 인식(라이브)', msg); if(this.cb.onError) this.cb.onError(msg); this.stop('error'); },

  stop(reason){
    if(!this.active) return;
    this.active = false;
    if(this.rec){ try{ this.rec.onend=null; this.rec.stop(); }catch(_){} this.rec=null; }
    if(this.raf) cancelAnimationFrame(this.raf); this.raf=null;
    if(this.timers.poll) clearInterval(this.timers.poll); if(this.timers.srv) clearInterval(this.timers.srv); if(this.timers.finish) clearTimeout(this.timers.finish); this.timers={}; this._finishing = '';
    const srv = !!this._srv; this._srv = false;
    let audio = null;
    if(this._mr){ try{ if(this._mr.state !== 'inactive') this._mr.stop(); audio = this._recPromise; }catch(_){ audio = null; } this._mr = null; this._recPromise = null; }
    if(this.stream){ try{ MicStream.release('live'); }catch(_){} this.stream=null; }
    if(this.ctx){ try{ this.ctx.close(); }catch(_){} this.ctx=null; }
    MobileAudio.session('playback');
    const text = joinSpeech(this.transcript, this.interim);
    const durMs = this.firstSpeechAt ? Date.now()-this.firstSpeechAt : 0;
    const timing = { listenStart:this.startedAt, firstSpeech:this.firstSpeechAt||null, lastSpeech:Math.max(this.spokeAt, this.lastVoiceAt)||null, endAt:Date.now() };
    try{ const v = volSummary(this._vs, this.opt.levelThreshold); if(v) timing.vol = v; }catch(_){}
    const parts = audio && (this.opt.record || !srv) ? [audio] : [];
    // 2026-11-17 서버 음성 인식: 답변이 끝나면 녹음 전체를 서버로 보내 받아 적은 뒤 알림 (잠깐 멈춤·오류로 끝난 경우는 지금까지 받은 글자 그대로)
    // 2026-12-02 면접을 잠깐 멈출 때('restart' + 일시 정지)도 지금까지 녹음을 글자로 바꿔 둠 (예전: 6초마다 받은 중간 글자만 남아 마지막 몇 초가 사라졌음)
    const pausing = reason === 'restart' && typeof StenoLoop !== 'undefined' && StenoLoop.paused && !StenoLoop.aborted;
    if(srv && audio && this.firstSpeechAt && (pausing || !['restart','error','aborted'].includes(reason || ''))){
      const cb = this.cb, lang = this.opt.lang, ko = /^ko/i.test(lang || 'ko'), why = reason || 'manual';
      const done = t=>{ const tx = t != null ? t : text; try{ if(cb.onFinal) cb.onFinal(tx); }catch(_){} if(cb.onEnd) cb.onEnd({ reason: why, text: tx, durMs, timing, audioParts: parts }); };
      try{ if(cb.onState) cb.onState('transcribing'); }catch(_){}
      Promise.resolve(audio).then(a=>(a && a.blob && a.blob.size > 800) ? ServerStt.transcribe(a.blob, { final:true, lang }) : null)
        .then(t=>done(t != null ? (ko ? fixSpeech(t) : t) : null), e=>{ console.warn('[서버 음성 인식 · 답변 끝]', e && e.message);
          if(pausing){ done(null); return; }   // 잠깐 멈춤: 실패해도 지금까지 받은 글자로 이어서 들음
          // 2026-12-02 변환에 실패하면 '답변 없이 답변 완료'(건너뛰기)로 끝내지 않고 직접 입력으로: 지금까지 받아 적은 글자를 입력창에 채움
          //   (예전: done(null) → 이유 'manual' + 빈 글자 → 이 질문을 건너뜀)
          StenoListener.failKind = 'srv';
          try{ if(cb.onError) cb.onError(e && e.code === 'limit' ? '오늘 쓸 수 있는 음성 인식 횟수를 다 썼어요. 답변을 직접 입력해 주세요.' : '답변을 글자로 바꾸지 못했어요. 받아 적힌 내용을 확인하고 직접 입력해 주세요.'); }catch(_){}
          try{ if(cb.onFinal) cb.onFinal(text); }catch(_){} if(cb.onEnd) cb.onEnd({ reason: 'error', text, durMs, timing, audioParts: parts }); });
      return;
    }
    if(this.cb.onFinal) this.cb.onFinal(text);
    if(this.cb.onEnd) this.cb.onEnd({ reason: reason||'manual', text, durMs, timing, audioParts: parts, heardMs: this._loudMs || 0 });   // heardMs: 글자 없이 또렷한 소리만 들린 시간
  },
};

/* ============================================================
 * STEP 3 · 목소리 라우터 (StenoVoice)
 *   provider 'browser' : 기존 speakQuestion (브라우저 기본 음성)
 *   provider 'openai'  : Edge Function 'speak-text' → mp3 재생. 실패하면 최대 4번 재시도. 그래도 안 되면 브라우저 음성으로 바꾸지 않고 화면 글로 진행 (리허설·일반·라이브 모두 동일)
 * ============================================================ */
/** speak-text Edge Function을 직접 호출해 mp3 Blob을 받음 (로그인 토큰 첨부, 오류면 서버 메시지를 그대로 throw) */
/* 면접관 목소리 설정 (관리자 "목소리 비교" 화면에서 저장 → 면접·녹음에 공통 적용). 브라우저에 저장, 기본값은 onyx/0.9 */
const TTS_INSTRUCTION_PRESETS = {
  natural:{ label:'자연스럽게 (추천)', text:'한국어 채용 면접의 면접관입니다. 실제 사람이 말하듯 자연스러운 억양과 리듬으로, 문장을 끊지 않고 매끄럽게 읽습니다. 외래어와 전문 용어는 한국에서 일상적으로 쓰는 발음 그대로 읽고, 글자를 하나씩 끊어 읽지 않습니다. 차분하고 정중한 어조를 유지합니다.' },
  calm:   { label:'차분하고 정중하게', text:'한국어 채용 면접의 면접관입니다. 차분하고 또렷하며 정중한 어조로, 서두르지 않고 읽습니다.' },
  clear:  { label:'또박또박 명료하게', text:'한국어 채용 면접의 면접관입니다. 모든 음절을 또박또박 정확하게 발음하고, 받침과 조사를 흘리지 않으며, 문장 끝을 흐리지 않고 분명하게 맺습니다. 차분하고 정중한 어조를 유지합니다.' },
  slow:   { label:'천천히 또렷하게', text:'한국어 채용 면접의 면접관입니다. 평소보다 조금 천천히, 단어 사이를 살짝 띄우며 또렷하게 읽습니다. 전문 용어는 한 글자씩 정확하게 발음합니다. 정중하고 차분합니다.' },
  strict: { label:'격식 있고 단호하게', text:'한국어 채용 면접의 면접관입니다. 격식 있고 단호한 어조로, 감정을 드러내지 않고 또렷하게 읽습니다. 서두르지 않습니다.' },
};
/* 2026-11-03n 목소리는 모두 타입캐스트로 읽음 (OpenAI는 질문·꼬리질문 '글'만 만듦). 저장된 설정이 OpenAI여도 이 기본 타입캐스트 목소리로 */
const TC_DEFAULT = { voice_id:'tc_686dc45bbd6351e06ee64daf', name:'엘리스', desc:'여성 · 중년', tempo:1, pitch:0, emotion:'normal' };
const TC_EMOS = ['smart','normal','happy','sad','angry','tonedown','toneup','whisper'];   // 타입캐스트가 받는 감정
const TTS_DEFAULTS = { voice:'onyx', speed:1.0, model:'gpt-4o-mini-tts', preset:'natural', custom:'', provider:'typecast', tc:Object.assign({}, TC_DEFAULT) };   // 2026-10-21b provider: openai | typecast (tc: 타입캐스트 목소리)
/** 2026-10-21b 지금 설정이 타입캐스트를 쓰는지 (목소리가 골라져 있어야 함) */
function ttsUsesTypecast(st){ return !!(st && st.provider === 'typecast' && st.tc && st.tc.voice_id); }
function ttsEngineOf(st){ const t = ttsUsesTypecast(st) ? st.tc : TC_DEFAULT; return { provider:'typecast', tc:{ voice_id:t.voice_id, tempo:t.tempo || 1, pitch:t.pitch || 0, emotion: TC_EMOS.includes(t.emotion) ? t.emotion : 'normal' } }; }
function ttsEngineLabel(st){ return ttsUsesTypecast(st) ? `타입캐스트 ${st.tc.name || st.tc.voice_id} · ${st.tc.tempo || 1}배` : `OpenAI ${st.voice} · ${st.model} · ${st.speed}배`; }
function loadTtsSettings(){ let r; try{ const v = JSON.parse(localStorage.getItem('stenotalk_tts')||'null'); r = Object.assign({}, TTS_DEFAULTS, v||{}); }catch(_){ r = Object.assign({}, TTS_DEFAULTS); }
  if(!ttsUsesTypecast(r)){ r.provider = 'typecast'; r.tc = Object.assign({}, TC_DEFAULT); }   // 2026-11-03n 예전 OpenAI 설정은 기본 타입캐스트 목소리로
  return r; }
function saveTtsSettings(v){ try{ localStorage.setItem('stenotalk_tts', JSON.stringify(v)); }catch(_){} }
function ttsInstructionText(st){ return (st.preset==='custom' ? (st.custom||'') : (TTS_INSTRUCTION_PRESETS[st.preset]||TTS_INSTRUCTION_PRESETS.calm).text); }
/* 2026-10-21i 즉석으로 읽는 문장이 무엇인지(AI 꼬리질문·기본 꼬리질문·질문) 서버 사용 기록에 함께 남기기 위한 꼬리표 */
const SpeechTag = {
  m: new Map(),
  _k(t){ return String(t || '').replace(/[\s.,!?~'"‘’“”·]/g, ''); },
  set(text, purpose){
    if(!text) return;
    [text, (()=>{ try{ return sanitizeForSpeech(text); }catch(_){ return ''; } })(), (()=>{ try{ return DocGuard.forSpeech(text); }catch(_){ return ''; } })()]
      .forEach(t=>{ const k = this._k(t); if(k) this.m.set(k, purpose); });
    while(this.m.size > 300) this.m.delete(this.m.keys().next().value);
  },
  of(text){
    const k = this._k(text); if(!k) return 'other';
    if(this.m.has(k)) return this.m.get(k);
    // 2026-10-23d: 자기소개서·이력서로 만든 질문은 '서류 질문'으로 따로 셈 (예전에는 '기타'로 묶였음)
    try{ const cq = state.customQuestions || []; if(cq.some(q=>q && [q.q, q.spoken].some(x=>x && (this._k(x) === k || this._k(sanitizeForSpeech(x)) === k)))) return 'doc_question'; }catch(_){}
    if(/^(자기소개서|이력서)(에|를|에서|의)/.test(String(text||'').trim())) return 'doc_question';
    try{ const qs = state.interviewQuestions || []; if(qs.some(q=>q && [q.q, q.spoken].some(x=>x && (this._k(x) === k || this._k(sanitizeForSpeech(x)) === k)))) return 'question'; }catch(_){}
    return 'other';
  },
};
/* 2026-11-05e 짧은 말(24자 이하: "네, 잘 들었습니다." 같은 받는 말)은 한 번 받은 음성을 이 기기에 보관해 다시 씀 → 두 번째부터는 바로 재생, 음성 사용량도 들지 않음 */
const VoiceCache = {
  mem: new Map(), NAME: 'zp-voice-v2', MAX: 24,
  /* 2026-11-17 목소리 설정은 engine.tc 안에 있음 — 예전에는 밖에서 찾아서 목소리가 달라도 같은 녹음을 꺼내 썼음(짧은 말이 다른 면접관 목소리로 나올 수 있었음). 열쇠에 목소리·말투·속도·높낮이를 넣고 보관함 이름을 바꿔 예전 것은 버림 */
  key(text, voice, speed, model, engine){ const t = engine ? (engine.tc || engine) : null; return 'https://zp-voice.local/' + encodeURIComponent(JSON.stringify([String(text||'').trim(), voice||'', speed||'', model||'', engine ? [engine.provider||'', t.voice_id||t.voiceId||'', t.emotion||'', t.tempo||'', t.pitch||0] : ''])); },
  ok(text){ const t = String(text||'').trim(); return t.length > 0 && t.length <= this.MAX; },
  async get(k){
    if(!this._old){ this._old = true; try{ if('caches' in window) caches.delete('zp-voice-v1').catch(()=>{}); }catch(_){} }
    if(this.mem.has(k)) return this.mem.get(k);
    try{ if(!('caches' in window)) return null; const c = await caches.open(this.NAME); const r = await c.match(k); if(!r) return null; const b = await r.blob(); if(!b || b.size < 100) return null; this.mem.set(k, b); return b; }catch(_){ return null; }
  },
  async put(k, blob){
    this.mem.set(k, blob);
    try{ if('caches' in window){ const c = await caches.open(this.NAME); await c.put(k, new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/mpeg' } })); } }catch(_){}
  },
};
/** 2026-12-02 서버에서 아무 답도 못 받은 실패(목소리 함수가 없음·CORS 막힘·인터넷 끊김) — HTTP 상태가 없음 */
function ttsNoReply(e){ return !!e && !e.status && /Failed to fetch|NetworkError|Load failed|network/i.test(String(e.message || '')); }
// 2026-12-09 면접관 목소리 받기에 시간 제한이 없어, 와이파이는 붙어 있는데 응답이 안 오면 "면접관이 질문하고 있어요"에서 멈춰 있던 것 → ms가 지나면 끊고 ttsNoReply가 알아보는 오류로 (그러면 예전처럼 브라우저 목소리로 넘어감)
function ttsFetch(url, init, ms){ if(typeof AbortController === 'undefined') return fetch(url, init); const ac = new AbortController(), t = setTimeout(()=>{ try{ ac.abort(); }catch(_){} }, ms); return fetch(url, Object.assign({}, init || {}, { signal: ac.signal })).catch(e=>{ if(ac.signal.aborted) throw new Error('network timeout · ' + Math.round(ms / 1000) + '초 동안 응답 없음'); throw e; }).finally(()=>clearTimeout(t)); }
async function fetchSpeechBlob(text, voice, speed, model, instructions, engine, meta){
  if(!VoiceCache.ok(text) || (instructions && !(engine && engine.provider === 'typecast')) || (meta && meta.retry)) return fetchSpeechBlobNet(text, voice, speed, model, instructions, engine, meta);
  const k = VoiceCache.key(text, voice, speed, model, engine);
  const hit = await VoiceCache.get(k);
  if(hit){ fetchSpeechBlob.cached = true; return hit; }
  fetchSpeechBlob.cached = false;
  const blob = await fetchSpeechBlobNet(text, voice, speed, model, instructions, engine, meta);
  if(fetchSpeechBlob.last !== 'openai-fallback') VoiceCache.put(k, blob);   // 대신 읽은 목소리는 보관하지 않음
  return blob;
}
async function fetchSpeechBlobNet(text, voice, speed, model, instructions, engine, meta){
  const { data: sess } = await sb.auth.getSession();
  const token = (sess && sess.session && sess.session.access_token) || SUPABASE_ANON_KEY;
  const tag = engine && engine.provider === 'typecast' ? { purpose: (meta && meta.purpose) || SpeechTag.of(text), retry: !!(meta && meta.retry) } : {};
  if(tag.retry && meta && meta.end_note) tag.end_note = String(meta.end_note).slice(0, 80);   // 2026-10-26a 다시 읽은 이유
  const res = await ttsFetch(SUPABASE_URL + '/functions/v1/speak-text', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + token, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ text, voice, speed, model: model || undefined, instructions: instructions || undefined }, engine || {}, tag)),
  }, 10000);   // 2026-12-09 10초 넘게 응답이 없으면 끊음 (ttsFetch)
  // 2026-10-21b 타입캐스트가 안 돼 OpenAI로 대신 읽었는지 (서버가 알려 줌)
  try{ const pv = res.headers.get('X-Voice-Provider'); fetchSpeechBlob.last = pv || 'openai';
    if(pv === 'openai-fallback'){ const note = decodeURIComponent(res.headers.get('X-Voice-Note') || ''); fetchSpeechBlob.lastNote = note; console.warn('[타입캐스트 실패 → OpenAI로 대신 읽음]', note); } else fetchSpeechBlob.lastNote = ''; }catch(_){}
  if(!res.ok){
    let msg = 'HTTP ' + res.status, code = '';
    try{ const b = await res.json(); if(b && b.error) msg = b.error; if(b && b.code) code = String(b.code); }catch(_){ try{ msg = (await res.text()).slice(0,200) || msg; }catch(__){} }
    const err = new Error(msg); err.status = res.status; err.code = code; throw err;   // 2026-12-02 서버가 알려 준 이유(no_key 등)를 남겨 다시 시도·서버 끄기를 정함
  }
  const blob = await res.blob();
  if(!blob || blob.size < 100) throw new Error('음성 데이터가 비어 있어요');
  return blob.type && blob.type.startsWith('audio') ? blob : new Blob([blob], {type:'audio/mpeg'});
}

/* ---------------- 일러스트 면접관 애니메이션 (Persona) ----------------
   말할 때: 재생 중인 음성의 크기에 맞춰 입을 벌림(오디오 분석). 분석이 안 되는 경우(브라우저 음성 등)는 시간 기준으로 입을 움직임.
   들을 때: 고개 끄덕임 / 생각할 때: 시선 위로 (CSS 애니메이션) */
/* 라이브 면접관 사진 (data URI). 비어 있으면 실루엣이 표시됩니다. */
const PERSONA_PHOTO = '';
const Persona = {
  ctx:null, analyser:null, buf:null, raf:null, state:'', audioEl:null, analyzable:false, _lastRms:0, _silentSince:0, _open:0,
  mouth(open){
    open = Math.max(0, Math.min(1, open));
    this._open = this._open*0.5 + open*0.5;               // 부드럽게
    try{ if(typeof Imv !== 'undefined' && Imv.active) Imv.level(this._open); }catch(_){}
    const bars = this._bars || (this._bars = [...document.querySelectorAll('#pz-wave i')]);
    bars.forEach((b, i)=>{ const k = 0.55 + 0.45*Math.abs(Math.sin(performance.now()/90 + i*1.3)); b.style.height = Math.round(4 + this._open*22*k)+'px'; });
  },
  /** 면접관 사진·영상 불러오기.
      사진: PERSONA_PHOTO(data URI) → 없으면 Storage `question-audio/persona/photo.jpg`(또는 .png) → 없으면 실루엣.
      영상(선택): Storage `persona/talk.mp4`(말할 때), `persona/idle.mp4`(들을 때). 관리자가 Supabase Storage에 파일만 올리면 자동 적용. */
  _mediaLoaded:false,
  loadPhoto(){ this.loadMedia(); },
  async loadMedia(){
    const img = document.getElementById('pz-photo'), box = document.getElementById('pz'); if(!img || !box) return;
    if(this._mediaLoaded) return; this._mediaLoaded = true;
    const base = (typeof SUPABASE_URL === 'string' ? SUPABASE_URL : '') + '/storage/v1/object/public/question-audio/persona/';
    // 1) persona 폴더 목록을 읽어 이름이 조금 달라도(photo.jpg.png, Photo.JPG, 면접관.png …) 찾아냄
    let photoUrl = '', talkUrl = '', idleUrl = '';
    // 2026-12-08 빈 폴더인데 면접마다 기본 이름(사진 3·영상 2)을 찾다 400 오류가 서버 기록에 쌓이던 것 — 기본 이름이 없다고 이 기기에서 확인했으면 하루 동안은 다시 찾지 않음.
    //   (목록이 비어도 '목록 볼 권한이 없어 빈 것'과 구분할 수 없어, 목록만 믿고 기본 이름을 빼면 파일이 있는 곳에서 사진이 안 보일 수 있음 — 그래서 기기 기억으로)
    const MK = 'zp_pz_miss', DAY = 86400000; let miss = {}; try{ miss = JSON.parse(localStorage.getItem(MK) || '{}') || {}; }catch(_){ miss = {}; }
    const recent = k=>!!(miss[k] && Date.now() - miss[k] < DAY), keep = ()=>{ try{ localStorage.setItem(MK, JSON.stringify(miss)); }catch(_){} };
    const markMiss = k=>{ miss[k] = Date.now(); keep(); }, clearMiss = k=>{ if(miss[k]){ delete miss[k]; keep(); } };
    try{
      const { data } = await sb.storage.from('question-audio').list('persona', { limit: 100 });
      const files = (data||[]).filter(f=>f && f.name && !f.name.startsWith('.'));
      const isImg = n=>/\.(jpe?g|png|webp)$/i.test(n), isVid = n=>/\.(mp4|webm|mov)$/i.test(n);
      const pick = (pred)=>{ const f = files.find(pred); return f ? base + encodeURIComponent(f.name) + '?v=' + encodeURIComponent(f.updated_at||'') : ''; };
      photoUrl = pick(f=>isImg(f.name) && /^photo/i.test(f.name)) || pick(f=>isImg(f.name));
      talkUrl  = pick(f=>isVid(f.name) && /^talk/i.test(f.name));
      idleUrl  = pick(f=>isVid(f.name) && /^idle/i.test(f.name));
      if(files.length && !photoUrl) console.warn('[면접관 사진] persona 폴더에 이미지 파일이 없어요:', files.map(f=>f.name));
    }catch(e){ console.warn('[면접관 사진] 폴더 목록을 읽지 못해 기본 이름으로 시도:', e && e.message); }
    // 2) 사진: 상수 → 목록에서 찾은 파일 → 기본 이름 순
    const cands = []; if(typeof PERSONA_PHOTO === 'string' && PERSONA_PHOTO) cands.push(PERSONA_PHOTO); if(photoUrl) cands.push(photoUrl); const triedDef = !recent('photo'); if(triedDef) cands.push(base+'photo.jpg', base+'photo.png', base+'photo.jpeg');
    let i = 0; const tryNext = ()=>{ if(i >= cands.length){ box.classList.remove('has-photo'); img.style.display='none'; if(triedDef) markMiss('photo'); console.warn('[면접관 사진] 불러올 사진이 없어 실루엣을 표시합니다'); return; } img.src = cands[i++]; };
    img.onload = ()=>{ box.classList.add('has-photo'); img.style.display=''; clearMiss('photo'); };
    img.onerror = tryNext; tryNext();
    // 3) 영상(선택)
    [['idle', idleUrl], ['talk', talkUrl]].forEach(([k, found])=>{
      const v = document.getElementById('pz-vid-'+k); if(!v) return;
      const url = found || (recent(k) ? '' : base + k + '.mp4');   // 2026-12-08 기본 이름이 없다고 하루 안에 확인했으면 부르지 않음
      if(!url){ box.classList.remove('has-'+k); v.style.display = 'none'; return; }
      v.onloadeddata = ()=>{ box.classList.add('has-'+k); v.style.display=''; if(k==='idle'){ v.play().catch(()=>{}); } clearMiss(k); };
      v.onerror = ()=>{ box.classList.remove('has-'+k); v.style.display='none'; if(!found) markMiss(k); };
      v.src = url; v.load();
    });
  },
  _setTalking(on){
    const box = document.getElementById('pz'); if(!box) return;
    box.classList.toggle('talking', !!on);
    const t = document.getElementById('pz-vid-talk'), idle = document.getElementById('pz-vid-idle');
    if(t && box.classList.contains('has-talk')){ if(on){ try{ t.currentTime = 0; }catch(_){} t.play().catch(()=>{}); } else { t.pause(); } }
    if(idle && box.classList.contains('has-idle')){ idle.play().catch(()=>{}); }
  },
  setState(cls){
    this.state = cls || '';
    this._setTalking(this.state === 'speaking');
    if(this.state === 'speaking'){ this._silentSince = 0; this._start(); }
    else { this._stop(); this.mouth(0); }
  },
  /** 재생할 Audio 요소 연결. analyzable=true(같은 출처 blob)일 때만 오디오 분석 경로로 연결 */
  attachAudio(a, analyzable){
    this.audioEl = a; this.analyzable = false;
    if(!analyzable) return;
    try{
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
      if(!this.ctx){ this.ctx = new AC(); this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 512; this.analyser.connect(this.ctx.destination); this.buf = new Uint8Array(this.analyser.fftSize); }
      if(this.ctx.state !== 'running'){ this.ctx.resume().catch(()=>{}); }
      if(this.ctx.state !== 'running') return;          // 오디오가 막히면 그냥 일반 재생(입은 시간 기준)
      const src = this.ctx.createMediaElementSource(a); src.connect(this.analyser);
      this.analyzable = true;
      a.addEventListener('ended', ()=>{ if(this.audioEl===a){ this.audioEl=null; this.analyzable=false; } });
    }catch(e){ this.analyzable = false; }
  },
  _start(){
    if(this.raf) return;
    const tick = ()=>{
      let open = 0;
      const el = this.audioEl;
      if(this.analyzable && this.analyser && el && !el.paused && !el.ended){
        this.analyser.getByteTimeDomainData(this.buf); let sum=0; for(let i=0;i<this.buf.length;i++){ const v=(this.buf[i]-128)/128; sum+=v*v; }
        const rms = Math.sqrt(sum/this.buf.length);
        if(rms < 0.004){ if(!this._silentSince) this._silentSince = performance.now(); }
        else this._silentSince = 0;
        // 2026-11-17 면접관 영상: 말소리가 쉬는 동안(0.17초 넘게 조용함)은 입을 다문 영상으로. 소리 분석이 막힌 경우(한 번도 소리를 못 읽음)는 0.7초 뒤부터 쉬지 않는 것으로 봄
        { const nowq = performance.now(); if(this._qa !== el){ this._qa = el; this._heard = false; this._qSince = 0; this._q0 = nowq; }
          this._qAt = nowq;
          if(rms > 0.012){ this._heard = true; this._qSince = 0; } else if(!this._qSince) this._qSince = nowq;
          const tail = isFinite(el.duration) && el.duration - el.currentTime < 1.0;   // 2026-11-23a 문장 끝 1초 안: 0.12초만 조용해도 말이 끝난 것으로 보고 바로 입을 닫음 (소리 끝의 빈 구간 동안 입이 계속 움직이던 것)
          this._setQuiet(this._heard ? !!(this._qSince && nowq - this._qSince > (tail ? 120 : 700)) : (nowq - this._q0 < 700)); }   // 2026-11-23a 문장 중간 쉼 0.4초 → 0.7초 (한 질문 안에서 영상이 자주 바뀌던 것)
        // 1초 넘게 완전 무음이면(분석이 막힌 경우) 시간 기준으로 전환
        if(this._silentSince && performance.now() - this._silentSince > 1000){ open = this._timed(); }
        else open = Math.min(1, rms*7);
      }else{
        open = this._timed(); this._qa = null; this._setQuiet(false);
      }
      this.mouth(open);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  quiet: false,
  _setQuiet(q){ if(q === this.quiet) return; this.quiet = q; try{ if(typeof ImvLoop !== 'undefined' && ImvLoop.vids) ImvLoop.pick(); }catch(_){} },
  _timed(){ const t = performance.now()/1000; return 0.15 + 0.85*Math.abs(Math.sin(t*9.3)) * (0.55 + 0.45*Math.abs(Math.sin(t*2.1))); },
  _stop(){ if(this.raf) cancelAnimationFrame(this.raf); this.raf = null; },
};
/* 자동재생이 막혔을 때: 화면 아래에 "면접관 목소리 듣기" 버튼을 띄우고, 누르면 이어서 재생 */
const SoundGate = {
  _wait: null,
  _after: [],
  ask(after){
    if(after) this._after.push(after);
    if(this._wait) return this._wait;
    let el = document.getElementById('sound-gate');
    if(!el){
      el = document.createElement('button'); el.type = 'button'; el.id = 'sound-gate'; el.className = 'sound-gate';
      el.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg><span>눌러서 면접관 목소리 듣기</span>';
      document.body.appendChild(el);
    }
    el.hidden = false;
    this._wait = new Promise(res=>{ el.onclick = ()=>{ MobileAudio.unlock(); const fs = this._after.splice(0); fs.forEach(f=>{ try{ f(); }catch(_){} }); el.hidden = true; this._wait = null; res(); }; });
    return this._wait;
  },
};
/** 2026-12-02 면접관 목소리 감시: 재생이 멈춰 'ended'·'error'가 끝내 오지 않으면 면접이 그 자리에서 멈췄음 (브라우저 음성 경로에만 감시가 있었음)
    → 재생 중인데 10초 동안 소리가 나아가지 않거나, 소리 길이 + 4초가 지나도 안 끝나면 끝난 것으로 보고 넘어감. 일시정지(소리 버튼 대기·면접 일시정지) 동안은 세지 않음 */
function audioWatch(a, alive){
  let playMs = 0, last = -1, still = 0, prev = Date.now();
  const id = a._aw = (a._aw || 0) + 1;   // 휴대폰은 같은 재생기를 다음 문장에도 씀 → 새 감시가 시작되면 앞 감시는 그만둠
  const iv = setInterval(()=>{
    const now = Date.now(), dt = now - prev; prev = now;
    if(a._aw !== id || a.ended || !alive()){ clearInterval(iv); return; }
    if(a.paused) return;
    playMs += dt; const ct = a.currentTime || 0;
    if(ct > last + 0.01){ last = ct; still = 0; } else still += dt;
    const dur = isFinite(a.duration) && a.duration > 0 ? a.duration * 1000 : 0;
    if(still >= 10000 || (dur && playMs > dur + 4000)){
      clearInterval(iv); console.warn('[면접관 목소리] 끝 신호가 오지 않아 넘어감', { still, playMs, dur });
      const f = a.onended; a.onended = null; a.onerror = null; try{ a.pause(); }catch(_){} if(typeof f === 'function') try{ f.call(a); }catch(_){}
    }
  }, 1000);
}
async function playWithGate(a){
  try{ await a.play(); }
  catch(e){ if(e && e.name === 'NotAllowedError'){
    // 2026-12-02 휴대폰은 면접관 소리와 깨우기용 무음이 같은 재생기(MobileAudio.el)라, 버튼이 unlock()으로 무음을 틀면 질문 대신 무음이 재생되고 넘어갔음
    //   → 버튼을 누른 그 순간에 원래 소리를 되돌려 바로 재생 (누른 동작 안에서 재생해야 휴대폰이 막지 않음)
    const src = a.src, t = a.currentTime || 0; let replay = null;
    await SoundGate.ask(()=>{ if(a.src !== src){ try{ a.src = src; if(t) a.currentTime = t; }catch(_){} } replay = a.play(); });
    await (replay || a.play()); } else throw e; }
}
/* ---------------- 2026-10-21f 끝음 점검 (EndCheck) ----------------
   타입캐스트가 가끔 문장 끝을 사람처럼 안 읽음: ① 끝에서 목소리가 확 가라앉으며 갈라짐 ② '무엇·어떻게' 질문인데 끝을 크게 올림.
   받은 소리의 마지막 0.5초 목소리 높이(F0)를 평소 높이와 비교해 점수(0 = 정상)를 매김. 이 기기 안에서만 계산(서버로 보내지 않음). */
const EndCheck = {
  WH: /무엇|어떻게|어떤|왜|언제|어디|누구|얼마|몇|어느|무슨|뭐/,
  stats: { checked:0, redone:0 },
  LONG: 70,
  last: null,
  /** 끝음이 어색할 때 다시 만들 수 있는 횟수: 2026-10-26a 모든 문장 1번까지 (크레딧 절약) */
  maxTries(text){ return 1; },
  /** 2026-10-26a 다시 읽은 이유 (사용 기록 note로 남겨 주간 점검에서 기준이 너무 민감한지 봄) */
  why(bs){ const m = this.last || {}; const r4 = typeof m.r4 === 'number' ? m.r4.toFixed(2) : '-'; return `끝음 점수 ${bs} · 끝 갈라짐 ${m.lowN != null ? m.lowN : '-'} · 끝/평소 높이 ${r4}`; },
  async measure(blob){
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if(!AC || !blob) return null;
    const buf = await blob.arrayBuffer();
    const ctx = new AC(1, 22050, 22050);
    const ab = await new Promise((res, rej)=>{ try{ const p = ctx.decodeAudioData(buf, res, rej); if(p && p.then) p.then(res, rej); }catch(e){ rej(e); } });
    const d = ab.getChannelData(0), sr = ab.sampleRate, n = d.length;
    const hop = Math.round(sr * 0.02), fl = Math.round(sr * 0.04), minL = Math.round(sr / 350), maxL = Math.round(sr / 55);
    const energy = s=>{ let e = 0; for(let j = 0; j < fl; j++) e += d[s + j] * d[s + j]; return e; };
    const f0 = (s, e0)=>{ let best = 0, bl = 0; for(let L = minL; L <= maxL; L++){ let c = 0; for(let j = 0; j + L < fl; j++) c += d[s + j] * d[s + j + L]; if(c > best){ best = c; bl = L; } } return best / e0 > 0.4 ? sr / bl : 0; };
    const E = []; for(let s = 0; s + fl <= n; s += hop) E.push(energy(s));
    if(!E.length) return null;
    let mx = 0; E.forEach(v=>{ if(v > mx) mx = v; });
    let last = E.length - 1; while(last > 0 && E[last] < mx * 0.003) last--;
    const all = []; for(let i = 0; i < last; i += 4){ if(E[i] > mx * 0.02){ const f = f0(i * hop, E[i]); if(f) all.push(f); } }
    all.sort((a, b)=>a - b); const med = all[Math.floor(all.length / 2)] || 0;
    const tv = []; for(let i = Math.max(0, last - 30); i <= last; i++){ if(E[i] > mx * 0.01){ const f = f0(i * hop, E[i]); if(f) tv.push(f); } }
    const l4 = tv.slice(-4); if(!med || l4.length < 3) return null;
    const srt = l4.slice().sort((a, b)=>a - b); const m4 = (srt[1] + srt[Math.min(2, srt.length - 1)]) / 2;
    return { med, r4: m4 / med, lowN: l4.filter(v=>v < 75).length };
  },
  /** 0 = 정상, 클수록 이상. 분석이 안 되면 0 (그대로 씀) */
  async score(blob, text){
    let m = null; try{ m = await this.measure(blob); }catch(_){ return 0; }
    this.last = m;
    if(!m) return 0;
    let b = 0; if(m.lowN >= 2) b += 2; if(m.r4 < 0.62) b += 1; if(m.r4 > 1.25 && this.WH.test(text || '')) b += 1;
    return b;
  },
};
const StenoVoice = {
  provider: 'browser', openaiVoice: 'onyx', speed: 0.9, ttsModel: 'gpt-4o-mini-tts', instructions: '', audio: null, _seq: 0,
  /** 관리자 목소리 비교 화면에서 저장한 설정을 적용 */
  applySettings(st){ st = st || loadTtsSettings(); this.openaiVoice = st.voice; this.speed = st.speed; this.ttsModel = st.model; this.instructions = ttsInstructionText(st); this.engine = ttsEngineOf(st); },
  async speak(text, onDone, opts){
    const my = ++this._seq;
    this.stop();
    if(!text){ if(onDone) onDone(); return; }
    // 1) 녹음된 파일이 있으면 무료로 그걸 재생 (질문·인사말·일반형 꼬리질문). 실패하면 아래 경로로
    const storedUrl = (opts && opts.url) || VoiceBank.urlFor(text);
    if(storedUrl){
      try{
        let src = storedUrl, objUrl = null;
        if(state.interviewMode === 'dialog'){
          // 라이브 면접: 같은 출처 blob으로 받아야 면접관 입 모양을 음성에 맞출 수 있음 (실패하면 그냥 재생)
          try{ const r = await ttsFetch(storedUrl, null, 8000); if(r.ok){ objUrl = URL.createObjectURL(await r.blob()); src = objUrl; } }catch(_){}   // 2026-12-09 8초 넘게 응답이 없으면 그냥 재생으로
          if(my !== this._seq){ if(objUrl) URL.revokeObjectURL(objUrl); return; }
        }
        MobileAudio.beforeSpeak();
        const a = MobileAudio.element(src); this.audio = a; a._zvUrl = objUrl;   // 2026-12-09 끊기면 stop()이 놓도록 (dropUrl)
        if(state.interviewMode === 'dialog') Persona.attachAudio(a, !!objUrl && !MobileAudio.isMobile);
        try{ if(state.interviewMode === 'dialog') ImvLip.begin(sanitizeForSpeech(text), a); }catch(_){}   // 2026-11-17 면접관 입 그림
        await new Promise((res, rej)=>{
          a.onended = ()=>{ if(this.audio===a) this.audio=null; if(objUrl) URL.revokeObjectURL(objUrl); res(); };
          a.onerror = ()=>rej(new Error('저장된 음성 재생 실패'));
          audioWatch(a, ()=>this.audio === a);
          playWithGate(a).catch(rej);
        });
        if(my !== this._seq) return;
        if(onDone) onDone();
        return;
      }catch(e){
        if(my !== this._seq) return;
        console.warn('[저장된 음성 재생 실패 → 실시간 음성]', e.message);
      }
    }
    // 2026-11-03c 면접관별 목소리: 타입캐스트 서버가 없으면(클론) 면접관마다 다른 브라우저 목소리로, 있으면 그 면접관에게 정한 타입캐스트 목소리로
    let ivPid = null, ivKind = 'question';
    if(typeof IvVoice !== 'undefined' && IvVoice.active()){
      ivPid = IvVoice.speakerId(); ivKind = (opts && opts.kind) || IvVoice.kindOf(ivPid);
      if(IvVoice.serverOff){ IvVoice.speakBrowser(sanitizeForSpeech(text), onDone, ivPid, ivKind); return; }
      const eng = IvVoice.engineFor(ivPid, ivKind);   // 관리자가 이 면접관에게 고른 타입캐스트 목소리
      this.engine = eng;   // 2026-11-03n 안 골랐으면 그 면접관의 기본 타입캐스트 목소리 (OpenAI 목소리는 쓰지 않음)
    }
    if(this.provider === 'openai' || ivPid !== null){   // 면접관이 말할 때는 늘 서버 목소리로
      try{
        // supabase-js의 invoke는 audio/mpeg 응답을 글자로 읽어 버려(깨진 오디오) 직접 fetch로 mp3 Blob을 받습니다
        // 2026-10-14: 실패하면 1.5초·3.5초·7초 뒤 자동으로 다시 시도 (OpenAI 분당 한도 429 등). 라이브 면접에서는 브라우저 음성으로 바꾸지 않음
        // 2026-11-12z7 라이브 면접: 미리 만들어 둔 목소리가 있으면 바로 쓰고, 없으면 끝소리 검사·다시 만들기 없이 한 번만 만들어 바로 재생 (문장마다 2~3초 기다리던 것 줄임)
        const tt = sanitizeForSpeech(text); let blob = null;
        const pre = this._takePre(tt, this.engine);
        if(pre){ try{ blob = await pre; }catch(_){ blob = null; } if(my !== this._seq) return; }
        if(!blob) blob = state.interviewMode === 'dialog' ? await this._fetchRaw(tt, my) : await this.fetchWithRetry(tt, my);
        if(my !== this._seq) return;   // 그 사이 다른 발화가 시작됨
        const url = URL.createObjectURL(blob);
        MobileAudio.beforeSpeak();
        const a = MobileAudio.element(url); this.audio = a; a._zvUrl = url;   // 2026-12-09 끊기면 stop()이 놓도록 (dropUrl)
        if(state.interviewMode === 'dialog') Persona.attachAudio(a, !MobileAudio.isMobile);
        try{ if(state.interviewMode === 'dialog') ImvLip.begin(tt, a); }catch(_){}   // 2026-11-17 면접관 입 그림
        a.onended = ()=>{ URL.revokeObjectURL(url); if(this.audio===a) this.audio=null; if(onDone) onDone(); };
        a.onerror = ()=>{ URL.revokeObjectURL(url); this.silentDone(text, onDone, '재생 실패'); };
        audioWatch(a, ()=>this.audio === a);
        await playWithGate(a);
        return;
      }catch(e){
        if(my !== this._seq) return;
        if(ivPid !== null){   // 2026-11-03c 면접관에게 정한 예비 목소리 (글자만이 아니면 브라우저로)
          if(IvVoice.fatal(e) || /HTTP 404|not found|Failed to fetch/i.test(String(e && e.message || ''))) IvVoice.serverOff = true;
          const m = (IvVoice.map || {})[ivPid]; if(!m || m.fallback !== 'text'){ IvVoice.speakBrowser(sanitizeForSpeech(text), onDone, ivPid, ivKind); return; }
        }
        this.silentDone(text, onDone, e.message); return;
        console.warn('[OpenAI 음성 실패 → 브라우저 음성으로 대체]', e.message);
        if(!this._warned){ this._warned = true; showToast('면접관 목소리를 불러오지 못해 기본 음성으로 읽어요. 면접은 그대로 진행돼요.' + ((state.currentUser && state.currentUser.isAdmin) ? ' ('+String(e.message||e).slice(0,80)+')' : ''), 'info'); }
      }
    }
    speakQuestion(text, onDone);
  },
  /** speak-text 호출을 최대 4번(바로·1.5초·3.5초·7초 뒤) 시도. 권한·요청 형식 오류(400·401·403)는 바로 포기
   *  2026-12-02 서버에 아예 닿지 못하면(ttsNoReply) 1.5초 뒤 한 번만 더 — 1분 안에 미리 만들기도 같은 이유로 실패했으면 바로 포기
   *  (클론2에 목소리 함수가 없어 첫 질문 전에 12초 동안 아무 소리 없이 기다렸음) */
  /** 2026-10-21f 타입캐스트로 즉석에서 만든 소리(꼬리질문 등)는 끝음을 바로 검사해, 끝이 갈라지거나 이상하게 올라가면 한 번 더 만들어 더 나은 쪽을 씀
      (최대 2번 더 — 70자 이상 긴 문장은 1번 더(2026-10-22p), 합쳐 6초 안에서. 그 사이 다른 말이 시작되면 그만둠) */
  async fetchWithRetry(text, my){
    let blob = await this._fetchRaw(text, my);
    if(!(this.engine && this.engine.provider === 'typecast' && fetchSpeechBlob.last === 'typecast')) return blob;
    try{
      // 2026-10-22p: 긴 문장(70자 이상, 서류 질문·긴 꼬리질문)은 다시 읽기를 1번까지만 (95자 문장을 3번 읽어 285크레딧이 들던 문제)
      const maxTries = EndCheck.maxTries(text);
      const t0 = Date.now(); let best = blob, bs = await EndCheck.score(blob, text), tries = 0;
      while(bs > 0 && tries < maxTries && Date.now() - t0 < 6000 && my === this._seq){
        tries++;
        let b2; try{ b2 = await fetchSpeechBlob(text, this.openaiVoice, this.speed, this.ttsModel, this.instructions, this.engine, { retry:true, end_note: EndCheck.why(bs) }); }catch(_){ break; }
        if(fetchSpeechBlob.last !== 'typecast') break;
        const s2 = await EndCheck.score(b2, text);
        if(s2 < bs){ best = b2; bs = s2; }
      }
      if(tries) console.info('[끝음 점검] 다시 만듦 ' + tries + '번 · 남은 점수 ' + bs + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + '초');
      EndCheck.stats.checked++; if(tries) EndCheck.stats.redone++;
      return best;
    }catch(e){ console.warn('[끝음 점검 건너뜀]', e && e.message); return blob; }
  },
  async _fetchRaw(text, my){
    const waits = [0, 1500, 3500, 7000]; let last = null;
    for(let i=0;i<waits.length;i++){
      if(waits[i]){ await new Promise(r=>setTimeout(r, waits[i])); if(my !== this._seq) throw new Error('취소됨'); }
      try{ return await fetchSpeechBlob(text, this.openaiVoice, this.speed, this.ttsModel, this.instructions, this.engine); }
      catch(e){ last = e; const m = String(e && e.message || ''); if(IvVoice.fatal(e) || /HTTP 40[0134]\b|not found|invalid|unauthorized|권한|한도|안전장치/i.test(m)) break; console.warn('[면접관 목소리 '+(i+1)+'회 실패]', m);
        if(ttsNoReply(e)){ const recent = Date.now() - (this._netFailAt || 0) < 60000; this._netFailAt = Date.now(); if(recent || i >= 1) break; } }
    }
    throw last || new Error('음성 생성 실패');
  },
  /** 2026-11-12z7 라이브 면접: 다음에 말할 문장(인사말·다음 질문)을 그 면접관 목소리로 미리 만들어 둠.
      끝소리 검사·한 번 다시 만들기는 여기서 해서 학생이 기다리지 않음. 녹음본이 있는 문장은 미리 만들지 않음 */
  _pre: new Map(),
  _pk(t, eng){ return [String(t || '').trim(), this.openaiVoice, this.speed, this.ttsModel, this.instructions, JSON.stringify(eng || {})].join('|'); },
  _takePre(t, eng){ const k = this._pk(t, eng), p = this._pre.get(k); if(p){ this._pre.delete(k); PreVoice.hit++; } return p || null; },
  clearPre(){ this._pre.clear(); },
  prefetch(text, pid, kind, quick){
    try{
      if(state.interviewMode !== 'dialog' || !text) return;
      if(VoiceBank.urlFor(text)) return;
      const t = sanitizeForSpeech(text); let eng = null;
      if(typeof IvVoice !== 'undefined' && IvVoice.active()){
        if(IvVoice.serverOff || !pid) return;
        const p = IvVoice.P(pid); eng = IvVoice.engineFor(pid, kind || (p && p.p === 'hard' ? 'press' : 'question'));
      } else if(this.provider === 'openai') eng = this.engine; else return;
      const k = this._pk(t, eng); if(this._pre.has(k)) return;
      if(this._pre.size >= 6) this._pre.delete(this._pre.keys().next().value);
      const pr = quick ? fetchSpeechBlob(t, this.openaiVoice, this.speed, this.ttsModel, this.instructions, eng) : this._preMake(t, eng); pr.catch(e=>{ if(IvVoice.fatal(e)) IvVoice.serverOff = true; else if(ttsNoReply(e)) this._netFailAt = Date.now(); });   // 2026-12-02 서버에 닿지 못함 → 실제로 말할 때 오래 다시 시도하지 않게 this._pre.set(k, pr); PreVoice.made++;
    }catch(e){ console.warn('[목소리 미리 만들기 건너뜀]', e && e.message); }
  },
  /** 2026-11-12z8 받는 말("네, 잘 들었습니다.")처럼 짧은 말을 면접관별 목소리로 이 기기에 미리 저장 (이미 있으면 다시 만들지 않음) */
  async warm(lines, pids){
    try{
      if(state.interviewMode !== 'dialog' || !(typeof IvVoice !== 'undefined' && IvVoice.active()) || IvVoice.serverOff) return;
      for(const pid of pids){ if(!pid) continue; const p = IvVoice.P(pid), eng = IvVoice.engineFor(pid, p && p.p === 'hard' ? 'press' : 'question');
        for(const ln of lines){ if(!StenoLoop.running) return; const t = sanitizeForSpeech(ln); if(!VoiceCache.ok(t)) continue;
          try{ await fetchSpeechBlob(t, this.openaiVoice, this.speed, this.ttsModel, this.instructions, eng); }catch(_){} } }
    }catch(_){}
  },
  async _preMake(t, eng){
    let blob = await fetchSpeechBlob(t, this.openaiVoice, this.speed, this.ttsModel, this.instructions, eng);
    if(!(eng && eng.provider === 'typecast' && fetchSpeechBlob.last === 'typecast')) return blob;
    try{
      const bs = await EndCheck.score(blob, t); EndCheck.stats.checked++;
      if(bs > 0 && EndCheck.maxTries(t) > 0){
        const b2 = await fetchSpeechBlob(t, this.openaiVoice, this.speed, this.ttsModel, this.instructions, eng, { retry:true, end_note: EndCheck.why(bs) });
        EndCheck.stats.redone++;
        if(fetchSpeechBlob.last === 'typecast'){ const s2 = await EndCheck.score(b2, t); if(s2 < bs) blob = b2; }
      }
    }catch(_){}
    return blob;
  },
  /** 라이브 면접에서 목소리를 끝내 못 받았을 때: 브라우저 음성 대신, 화면의 질문을 읽을 시간을 준 뒤 다음 단계로 (면접 흐름은 그대로) */
  silentDone(text, onDone, why){
    console.warn('[면접관 목소리 없이 진행]', why);
    // 2026-12-02 영상 면접장에서는 자막을 바로 켬 (예전: 700ms 안에 끝날 때만 켜져서, 서버를 기다리다 실패하면 소리도 자막도 없었음)
    if(typeof Imv !== 'undefined' && Imv.active){ try{ Imv.voiceFail(); }catch(_){} }
    else showToast('면접관 목소리를 잠깐 불러오지 못했어요. 화면의 질문을 읽고 답해 주세요.');
    try{ Feedback.auto('면접관 목소리', (state.interviewMode||'') + ' 모드에서 목소리 생성 실패 → 글로만 진행: ' + String(why||'').slice(0,120)); }catch(_){}
    try{ if(typeof Persona.setState==='function') Persona.setState('idle'); }catch(_){}
    const ms = Math.min(9000, Math.max(2500, String(text||'').length * 90));
    setTimeout(()=>{ if(onDone) onDone(); }, ms);
  },
  stop(){ if(this.audio){ try{ const a = this.audio;   // 2026-11-18f 말이 끝나기 전에 끊긴 횟수를 세어 둠 (면접장 영상 상태 기록에 함께 남김 — '질문이 덜 읽혔는데 넘어감' 점검용)
      if(state.interviewMode === 'dialog' && !a.paused && !a.ended && a.currentTime > 0.3 && isFinite(a.duration) && a.duration - a.currentTime > 0.5){ this.cuts = (this.cuts || 0) + 1; this.lastCut = [+a.currentTime.toFixed(1), +a.duration.toFixed(1)]; }
      a.pause(); this.dropUrl(a); }catch(_){} this.audio=null; } stopSpeaking(); },
  /** 2026-12-09 말하는 도중 끊기면(면접 마치기 → 취소·다음 문장) 끝남 알림이 오지 않아 받아 둔 문장 소리 파일(수십~수백 KB)을 놓지 않고 쌓던 것 → 끊을 때 놓음 */
  dropUrl(a){ try{ const u = a && a._zvUrl; if(u){ a._zvUrl = null; URL.revokeObjectURL(u); } }catch(_){} },
};
/* 2026-11-12z7 미리 만든 목소리를 몇 번 썼는지 (점검용) */
const PreVoice = { made:0, hit:0 };
// StenoDialog.speak도 라우터를 거치도록 연결
StenoDialog.speak = (text, onDone)=>StenoVoice.speak(text, onDone);
StenoDialog.stopSpeaking = ()=>StenoVoice.stop();

/* 분야별 시작·마무리 인사 (면접관 페르소나와 톤 맞춤) */
const FIELD_GREETINGS = {
  court:       { open:'안녕하십니까. 법원 속기 직렬 면접을 시작하겠습니다. 편하게 앉으시고, 질문에 차분히 답변해 주시면 됩니다.', close:'수고하셨습니다. 이것으로 면접을 마치겠습니다. 결과는 추후 안내드리겠습니다.' },
  council:     { open:'안녕하세요. 의회사무처 속기직 면접입니다. 긴장하지 마시고 실무 경험 위주로 말씀해 주세요.', close:'네, 수고 많으셨습니다. 면접을 마치겠습니다.' },
  assembly:    { open:'안녕하십니까. 국회사무처 속기 직렬 면접을 시작하겠습니다. 답변은 간결하고 정확하게 부탁드립니다.', close:'감사합니다. 면접은 여기까지입니다. 수고하셨습니다.' },
  prosecution: { open:'면접 시작하겠습니다. 질문에는 핵심만 간단히 답변해 주십시오.', close:'됐습니다. 면접 마치겠습니다. 수고하셨습니다.' },
  sunflower:   { open:'안녕하세요. 해바라기센터 속기사 면접입니다. 편안한 마음으로 솔직하게 말씀해 주시면 됩니다.', close:'네, 고맙습니다. 오늘 면접은 여기까지 하겠습니다. 수고하셨어요.' },
  education:   { open:'안녕하세요. 문자통역 속기사 면접을 시작할게요. 학생을 대하듯 편안하게 답변해 주세요.', close:'네, 수고 많으셨어요. 면접을 마치겠습니다.' },
  corporate:   { open:'안녕하세요, 인사팀입니다. 회의록·녹취 담당 포지션 면접을 시작하겠습니다.', close:'네, 오늘 면접은 여기까지입니다. 수고하셨습니다.' },
  freelance:   { open:'안녕하세요. 녹취록 작업을 맡기기 전에 몇 가지 여쭤보겠습니다.', close:'알겠습니다. 검토 후 연락드리겠습니다. 감사합니다.' },
};
const DEFAULT_GREETING = { open:'안녕하세요. 오늘 면접을 진행할 면접관입니다. 편안한 마음으로 답변해 주세요. 그럼 시작하겠습니다.', close:'수고하셨습니다. 면접을 마치겠습니다.' };

/* ============================================================
 * STEP 3 · 대화 루프 (StenoLoop)
 *   인사 → [질문 → (듣기 → 꼬리질문 → 듣기)×N] → 마무리
 *   부품: StenoDialog.pickQuestions / StenoListener / StenoDialog.followup / StenoVoice
 *   콜백(onEvent)으로 화면을 갱신하므로 실제 면접 화면(Step 5)에서도 그대로 재사용됩니다.
 * ============================================================ */
/** 실전 모드 제한 시간: 자기소개 60초, 꼬리질문 60초, 그 외 답변 90초 */
/* ============================================================
 * 1분 자기소개 코치 (2026-10-08)
 *   ① 서류(자기소개서·이력서) + 내가 해 본 자기소개 → intro-coach Edge Function → 1분 대본·핵심 포인트·팁
 *   ② 대본을 고쳐서 user_resumes.intro_script에 저장
 *   ③ 따라 말하기: 60초 타이머 + 음성 인식으로 걸린 시간·말 빠르기·대본 일치·핵심 포인트를 확인
 *   녹음·음성은 서버로 보내지 않음(브라우저 음성 인식 글자만 사용)
 * ============================================================ */
const Coach = { uid:null, docs:{resume:'',cv:''}, script:'', points:[], tips:[], feedback:'', savedAt:null, dirty:false, busy:false, practicing:false, draftRec:false, draftDurMs:0, iv:null, t0:0 };
const COACH_SEC_PER_CHAR = 0.2;   // 공백 뺀 1글자 ≈ 0.2초 (1분 ≈ 300자, 면접에서 또박또박 말하는 속도)
function coachCharCount(t){ return String(t||'').replace(/\s/g,'').length; }
function coachEstSec(t){ return Math.round(coachCharCount(t) * COACH_SEC_PER_CHAR); }
function coachFieldInfo(){
  /* 2026-11-16 대본의 '지원 목표'는 ① 서류에 적힌 지원 분야·직무 ② 내 정보의 관심 기관·희망 직무 순서로만 정함(둘 다 없으면 정하지 않음).
     예전에는 아무것도 고르지 않은 학생에게 분야 목록의 첫 칸(공무원)을 넣어 보내서, 서류에 없는 '공직자' 대본이 나왔음 */
  const txt = [Coach.docs.resume, Coach.docs.cv].filter(Boolean).join('\n');
  const m = txt.match(/지원\s*(?:분야|직무|부문|포지션)\s*[:：]?\s*([^\n|]{2,40})/);   // '영업관리 (식품·유통)'처럼 가운뎃점이 들어간 이름도 끝까지
  const doc = m ? m[1].replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  let org = '', job = '';
  try{ const pr = (typeof PrepSync !== 'undefined' && PrepSync.profile) || {}, pl = (typeof PracticeKit !== 'undefined' && PracticeKit.plan) || {}; org = String(pl.company_name || pr.org || '').slice(0, 40); job = String(pl.job || pr.job || '').slice(0, 40); }catch(_){}
  // 최근에 연습한 분야는 쓰지 않음(그 분야 이름도 서류에 없는 말이 됨). 서류·내 목표가 없으면 [지원 직무] 빈칸으로 남김
  return { id: '', name: '', org, job, doc, label: doc || [org, job].filter(Boolean).join(' ') };
}
async function openCoach(){
  { const h = document.getElementById('coach-hdr'); if(h) h.innerHTML = zpHdr('hub'); }
  if(!state.currentUser){ showToast('먼저 로그인해 주세요.'); return; }
  if(isAccessExpired(state.currentUser)){ showToast('이용 기간이 종료되어 사용할 수 없어요. 연장은 관리자에게 문의해 주세요.'); return; }
  if(isPendingUser()){ showToast('담당자 승인 후 사용할 수 있어요.'); return; }
  try{ closeUserMenu(); }catch(e){}
  if(Coach.uid !== state.currentUser.id){ Object.assign(Coach, { uid: state.currentUser.id, script:'', points:[], tips:[], feedback:'', savedAt:null, dirty:false, draftDurMs:0 }); const d = document.getElementById('coach-draft'); if(d) d.value = ''; }
  document.getElementById('modal-coach').classList.add('active');
  try{ MicGuard.precheck('coach'); }catch(_){}
  coachResetPractice(); coachDraftInput();
  const aiOn = AiSwitch.anyOn();
  const mk = document.getElementById('coach-make'); mk.disabled = false; mk.classList.remove('is-off'); void aiOn; mk.textContent = Coach.script ? '대본 다시 만들기' : '1분 대본 만들기';
  coachRenderScript();
  const data = await coachLoadDocs();
  if(data.intro_script && !Coach.script){ Coach.script = data.intro_script; Coach.savedAt = data.intro_script_at || null; Coach.dirty = false; mk.textContent = '대본 다시 만들기'; coachRenderScript(); }
}
/** 2026-10-26i: 코치 창의 서류 표시 — 없으면 바로 올리기 버튼 (마이페이지로 보내지 않음) */
async function coachLoadDocs(){
  const docsEl = document.getElementById('coach-docs'); docsEl.innerHTML = '<li>서류를 확인하는 중…</li>';
  let data = {};
  try{
    let r = await sb.from('user_resumes').select('file_name, resume_text, cv_file_name, cv_text, intro_script, intro_script_at').eq('user_id', state.currentUser.id).maybeSingle();
    if(r.error && /intro_|cv_/i.test(r.error.message||'')) r = await sb.from('user_resumes').select('file_name, resume_text').eq('user_id', state.currentUser.id).maybeSingle();
    if(r.error) throw r.error; data = r.data || {};
  }catch(e){ console.warn('[자기소개 코치] 서류 조회 실패', e); }
  Coach.docs = {
    resume: String(state.resumeText || data.resume_text || '').slice(0, 2000), resumeName: data.file_name || '',
    cv: String(state.cvText || data.cv_text || '').slice(0, 1500), cvName: data.cv_file_name || state.cvFileName || '',
  };
  docsEl.innerHTML = [
    Coach.docs.resume ? `<li class="ok"><b>✓</b> 자기소개서 · ${escapeHtml(Coach.docs.resumeName || '저장됨')}</li>` : '<li class="no"><b>–</b> 자기소개서 없음 <label class="coach-up" for="coach-up-resume">파일 올리기</label><input type="file" id="coach-up-resume" accept="${DocText.ACCEPT}" hidden onchange="coachUpload(event,\'resume\')"></li>',
    Coach.docs.cv ? `<li class="ok"><b>✓</b> 이력서 · ${escapeHtml(Coach.docs.cvName || '저장됨')}</li>` : '<li class="no"><b>–</b> 이력서 없음 <label class="coach-up" for="coach-up-cv">파일 올리기</label><input type="file" id="coach-up-cv" accept="${DocText.ACCEPT}" hidden onchange="coachUpload(event,\'cv\')"></li>',
    (!Coach.docs.resume && !Coach.docs.cv) ? '<li class="coach-docs-n">서류가 없으면 아래에 자기소개를 직접 해 주셔도 돼요.</li>' : '',
  ].join('');
  return data;
}
async function coachUpload(ev, kind){
  const lbl = ev.target.parentNode && ev.target.parentNode.querySelector('.coach-up'); if(lbl) lbl.textContent = '읽는 중…';
  try{ if(kind === 'cv') await handleMyPageCvUpload(ev); else await handleMyPageResumeUpload(ev); }catch(e){ console.warn('[코치 서류 올리기]', e); }
  const st = document.getElementById(kind === 'cv' ? 'mp-cv-status' : 'mp-resume-status');
  if(st && st.textContent) showToast(st.textContent.slice(0, 90), /warn/.test(st.className) ? 'warn' : 'ok');
  await coachLoadDocs();
}
function closeCoach(){
  if(Coach.practicing || Coach.draftRec){ try{ StenoListener.stop('manual'); }catch(e){} }
  coachStopTimer();
  document.getElementById('modal-coach').classList.remove('active');
}
function coachRenderScript(){
  const has = !!Coach.script;
  document.getElementById('coach-script-sec').hidden = !has;
  document.getElementById('coach-practice-no').textContent = has ? '3' : '2';
  if(!has) return;
  const ta = document.getElementById('coach-script'); if(ta.value !== Coach.script) ta.value = Coach.script;
  document.getElementById('coach-saved').textContent = Coach.savedAt ? `· ${formatDateShort(Coach.savedAt)} 저장됨` : (Coach.dirty ? '· 아직 저장 안 됨' : '');
  const fb = document.getElementById('coach-feedback'), wn = (Coach.warn || []).length ? `확인해 주세요 · 서류에서 찾지 못한 말: ${Coach.warn.join(', ')}` : '';
  fb.hidden = !Coach.feedback && !wn; fb.textContent = [wn, Coach.feedback ? '내가 한 자기소개 평가 · ' + Coach.feedback : ''].filter(Boolean).join('\n'); fb.style.whiteSpace = 'pre-line';
  document.getElementById('coach-points').innerHTML = (Coach.points||[]).map(p=>`<span>${escapeHtml(p)}</span>`).join('');
  document.getElementById('coach-tips').innerHTML = (Coach.tips||[]).map(t=>`<li>${escapeHtml(t)}</li>`).join('');
  coachUpdateLen();
}
function coachUpdateLen(){
  const t = document.getElementById('coach-script').value; const n = coachCharCount(t), sec = coachEstSec(t);
  const el = document.getElementById('coach-len');
  el.textContent = `공백 제외 ${n}자 · 읽으면 약 ${sec}초` + (sec > 62 ? ' · 조금 줄여 보세요' : (sec < 48 && n > 0) ? ' · 조금 더 채워 보세요' : ' · 1분에 알맞아요');
  el.className = 'coach-len ' + (sec >= 48 && sec <= 62 ? 'ok' : 'warn');
  document.getElementById('coach-ph').hidden = !/\[[^\]]{1,24}\]/.test(t);
}
function coachScriptInput(){ Coach.script = document.getElementById('coach-script').value; Coach.dirty = true; Coach.savedAt = null; coachUpdateLen(); document.getElementById('coach-saved').textContent = '· 아직 저장 안 됨';
  if((Coach.warn || []).length){ const n = Coach.warn.length; Coach.warn = Coach.warn.filter(w=>Coach.script.includes(w)); if(Coach.warn.length !== n){ const fb = document.getElementById('coach-feedback'), wn = Coach.warn.length ? `확인해 주세요 · 서류에서 찾지 못한 말: ${Coach.warn.join(', ')}` : ''; fb.textContent = [wn, Coach.feedback ? '내가 한 자기소개 평가 · ' + Coach.feedback : ''].filter(Boolean).join('\n'); fb.hidden = !fb.textContent; } } }   // 2026-11-16 고쳐서 없어진 말은 '확인해 주세요'에서 뺌
function coachDraftInput(){
  const t = (document.getElementById('coach-draft')||{}).value || '';
  const m = document.getElementById('coach-draft-meta'); if(!m) return;
  m.textContent = t.trim() ? `공백 제외 ${coachCharCount(t)}자` + (Coach.draftDurMs ? ` · 말한 시간 ${Math.round(Coach.draftDurMs/1000)}초` : '') : '';
}
async function coachRecordDraft(){
  const btn = document.getElementById('coach-draft-mic'), ta = document.getElementById('coach-draft');
  if(Coach.draftRec){ StenoListener.stop('manual'); return; }
  if(Coach.practicing) return;
  if(!StenoListener.supported()){ showToast('이 브라우저는 음성 인식을 지원하지 않아요. 크롬 또는 엣지를 사용하거나 직접 적어 주세요.'); return; }
  const base = ta.value.trim();
  Coach.draftRec = true; btn.classList.add('rec'); btn.querySelector('span').textContent = '듣는 중 · 누르면 끝';
  await StenoListener.start({
    onInterim: t=>{ ta.value = (base ? base + ' ' : '') + t; coachDraftInput(); },
    onError: m=>showToast(m, 'warn'),
    onEnd: r=>{
      Coach.draftRec = false; btn.classList.remove('rec'); btn.querySelector('span').textContent = '말해서 넣기';
      const text = (r.text||'').trim();
      ta.value = (base ? base + ' ' : '') + text;
      const tm = r.timing || {}; if(text) Coach.draftDurMs = (tm.firstSpeech && tm.lastSpeech) ? Math.max(0, tm.lastSpeech - tm.firstSpeech) : (r.durMs||0);
      coachDraftInput();
      if(!text && r.reason !== 'error') showToast('말소리가 들리지 않았어요. 다시 눌러 말해 보세요.');
    },
  }, { silenceMs: 5000, noSpeechMs: 12000, maxMs: 120000 });
}
/* ---------- 1분 자기소개 · AI 꺼짐 기본 대본 (2026-10-12) ----------
   자기소개서·이력서·직접 해 본 자기소개에서 자격·경력·숫자를 규칙으로 뽑아
   "한 줄 강점 → 근거 경험 → 직무 연결 → 각오" 순서의 1분(260~320자) 대본을 만듦. 없는 사실은 [ ]로 비워 둠.
   블라인드 면접 기준: 이름·학교·나이·연락처는 넣지 않음. */
const LocalIntro = {
  /** 2026-11-16 대학: AI가 꺼져 있을 때 — 서류·내 말에 있는 문장만 골라 1분 대본 틀을 만듦 (속기사 문장·없는 직업 이름을 넣지 않음) */
  makeGeneral({ resume, cv, draft, target }){
    const src = [draft, resume, cv].filter(Boolean).join('\n');
    const sents = src.replace(/\r/g, '').split(/\n+|(?<=[.!?])\s+/).map(x=>x.replace(/\s+/g, ' ').replace(/^\d+\.\s*/, '').trim())
      .filter(x=>x.length >= 18 && x.length <= 120 && /(습니다|니다)\.?$/.test(x) && !/(생년|연락처|이메일|주소|@|010-|고등학교|안녕하십니까|저는\s*[가-힣]{2,4}입니다)/.test(x));
    const score = x=>(/\d/.test(x) ? 2 : 0) + (/(인턴|실습|아르바이트|팀장|프로젝트|학회|동아리|봉사|근무|공모전|수상|개선|제안|정리|운영|기획|줄었|늘었|높였)/.test(x) ? 2 : 0) - (/(지원합니다|지원했습니다|되겠습니다|성장하겠습니다)$/.test(x) ? 3 : 0);
    const len = a=>a.join('').replace(/\s/g, '').length;
    const pick = []; sents.map((x, i)=>({ x, i, v: score(x) })).filter(o=>o.v >= 2).sort((a, b)=>b.v - a.v || a.i - b.i)
      .forEach(o=>{ if(pick.length < 3 && len(pick.map(p=>p.x).concat(o.x)) <= 210) pick.push(o); });
    pick.sort((a, b)=>a.i - b.i);
    const tg = String(target || '').trim();
    const S = [`안녕하십니까, [나를 보여 줄 강점 한 단어]을 갖춘 ${tg ? tg + ' ' : ''}지원자입니다.`];
    if(pick.length) S.push(...pick.map(o=>o.x.replace(/^(그리고|또한|이후)\s+/, '')));
    else S.push('[기간] 동안 [활동·기관]에서 [맡은 일]을 하며 [숫자로 된 성과]를 냈습니다.');
    S.push(`이 경험을 살려 ${tg ? tg + ' 업무에서' : '[지원 직무]에서'} [입사 후 이루고 싶은 목표]를 이루겠습니다.`);
    const script = S.join(' ').replace(/\s+/g, ' ').trim();
    const points = ['강점 한 단어', pick[0] ? pick[0].x.replace(/[.]$/, '').slice(0, 20) : '근거 경험', tg ? tg.slice(0, 20) : '지원 직무'];
    const tips = ['첫 문장은 외워 두고, 숨을 한 번 고른 뒤 천천히 시작하세요.', '기간·횟수·성과 같은 숫자는 또박또박 힘주어 말하세요.', '[ ] 부분은 내 실제 경험과 숫자로 바꿔 넣은 뒤 저장하세요.'];
    return { script, points, tips, feedback: '', local: true };
  },
  VALUE: {
    assembly: ['국회 회의록의 정확성', '발언의 뜻을 그대로 살리는 회의록으로 국회의 공식 기록을 지키겠습니다'],
    court: ['재판 기록의 정확성', '진술을 있는 그대로 담은 정확한 조서로 공정한 재판을 뒷받침하겠습니다'],
    council: ['의회 회의록의 신뢰', '주민이 믿고 읽을 수 있는 정확하고 중립적인 회의록을 만들겠습니다'],
    prosecution: ['수사 기록의 정확성과 보안', '진술을 있는 그대로 기록하고 보안을 철저히 지키겠습니다'],
    sunflower: ['피해자 진술 기록의 세심함', '피해자의 말을 세심하고 정확하게 기록해 2차 피해를 막겠습니다'],
    education: ['정확한 문자통역', '학생이 수업을 놓치지 않도록 정확한 문자통역으로 학습권을 지키겠습니다'],
    corporate: ['정확한 회의록', '의사결정의 근거가 되는 정확한 회의록과 철저한 기밀 유지로 신뢰를 얻겠습니다'],
    freelance: ['납기와 품질', '약속한 납기와 품질을 지키는 믿을 수 있는 속기사가 되겠습니다'],
  },
  norm(t){
    return String(t||'').replace(/\s+/g,' ')
      .replace(/(이|력|서|학|경|자|격)\s\1/g,'$1')
      .replace(/컴퓨터\s*활용\s*능력/g,'컴퓨터활용능력').replace(/워드\s*프로세서/g,'워드프로세서').replace(/한글\s*속기/g,'한글속기')
      .replace(/(\d)\s+(년|개월|급|건|명|타|자|회|시간|%|점|주|번)/g,'$1$2').replace(/(\d)\s*\.\s*(\d)/g,'$1.$2')
      .replace(/(\S+) \1(?=\s|$)/g,'$1').replace(/속 기록/g,'속기록').replace(/한 글속기/g,'한글속기').replace(/프로 젝트/g,'프로젝트').replace(/\s+([,.])/g,'$1')
      .replace(/(^|\s)\d?\.?\s?(성장과정|지원동기|직무 이해|입사 후 포부|성격의 장단점|특기 및 보유역량|경력 및 대외활동|자격 및 어학)(\s및)?(\s직무 이해)?(?=\s)/g,' ').replace(/\s+/g,' ').trim();
  },
  facts(src){
    const t = this.norm(src);
    const certs = [...new Set((t.match(/(한글속기|속기|컴퓨터활용능력|워드프로세서|정보처리기사|한국사능력검정|컴활|ITQ)\s?\d급/g)||[]).map(x=>x.replace(/\s?(\d급)/,' $1')))];
    const speed = (t.match(/(분당|1분에|1분당)\s?(\d{2,4})\s?(타|자)/)||[])[0] || '';
    const edu = (t.match(/[가-힣A-Za-z ]{0,14}(속기|속기사)[가-힣 ]{0,8}(과정|교육)\s?(수료|이수)/)||[])[0] || '';
    // 경력·활동: "기관 + 역할 — 맡은 일" 덩어리
    const chunks = t.split(/\s(?=기간\s)|(?<=[.!?다])\s+|\s{2,}|•|▪|■|\n/).map(x=>x.replace(/^(기간|구분)\s*/,'').replace(/^[\d.~\s()년개월]+(구분\s*)?/,'').trim()).filter(x=>x.length >= 8 && x.length <= 140);
    const scored = chunks.map(x=>{
      let s = 0;
      if(/(의회|국회|법원|검찰|센터|사무국|사무처|회사|협회|방송|공단|위원회|학원|기관)/.test(x)) s += 2;
      if(/(인턴|근무|보조|팀장|담당|아르바이트|봉사|실습|강사|지원|운영|참여|맡)/.test(x)) s += 2;
      if(/(회의록|속기록|녹취|조서|자막|문자통역|속기|기록)/.test(x)) s += 2;
      if(/\d/.test(x)) s += 1;
      if(/(대학교|고등학교|학과|졸업|연락처|이메일|주소|생년|병역|@|010-)/.test(x)) s -= 9;
      return { x, s };
    }).filter(o=>o.s >= 4).sort((a,b)=>b.s-a.s);
    const award = (t.match(/[가-힣 ]{0,16}(경진대회|대회|공모전)\s?(최우수상|우수상|대상|금상|은상|동상|장려상)/)||[])[0] || '';
    const exps = [];
    const gram = x=>{ const n = LF.ns(x), g = new Set(); for(let i=0;i<n.length-1;i++) g.add(n.slice(i,i+2)); return g; };
    const same = (a,b)=>{ const A = gram(a), B = gram(b); let h = 0; A.forEach(x=>{ if(B.has(x)) h++; }); return h / Math.max(1, Math.min(A.size, B.size)) >= 0.5; };
    scored.forEach(o=>{ if(exps.length < 2 && !exps.some(e=>same(e, o.x))) exps.push(o.x); });
    const traitM = t.match(/(꼼꼼|정확|침착|집중력|책임감|끈기|차분|경청)/);
    const TRAIT = { '꼼꼼':'꼼꼼함', '정확':'정확성', '침착':'침착함', '집중력':'집중력', '책임감':'책임감', '끈기':'끈기', '차분':'차분함', '경청':'경청하는 태도' };
    return { certs, speed, edu: edu.trim(), exps, award: award.replace(/^\s*(구분|기간)\s*/,'').trim(), trait: traitM ? TRAIT[traitM[1]] : '' };
  },
  expSentence(x){
    let s = x.replace(/\s+/g,' ').replace(/[.]+$/,'').trim();
    if(/(니다|었다|했다|였다)$/.test(s)) return s.replace(/했다$/,'했습니다').replace(/었다$/,'었습니다').replace(/였다$/,'였습니다') + '.';
    const m = s.split(/\s[—–-]\s|\s:\s/);
    if(m.length >= 2){
      const role = m[0].trim(), duty = m.slice(1).join(' ').replace(/\s및\s/g,'와 ').trim();
      return `${role}${LF.josa(role,'으로','로')} 일하며 ${duty}${LF.josa(duty,'을','를')} 맡았습니다.`;
    }
    return `${s}${LF.josa(s,'을','를')} 경험했습니다.`;
  },
  make({ resume, cv, draft, fieldId, fieldName }){
    const all = [resume, cv, draft ? LF.tidy(draft) : ''].filter(Boolean).join(' \n ');
    const f = this.facts(all);
    const dTidy = draft ? LF.tidy(draft) : '';
    const dSents = dTidy ? Rubric._sentences(dTidy).filter(s=>/니다$/.test(s.replace(/[.!?]+$/,'')) && s.length >= 12 && s.length <= 90 && !/(안녕하십니까|안녕하세요|감사합니다$)/.test(s) && !/(저는|제 이름은)\s*[가-힣]{2,4}입니다/.test(s)) : [];
    const dFacts = dSents.filter(s=>/\d|회의록|속기록|녹취|조서|자격|급|근무|인턴|담당|맡|작성|수료|취득/.test(s)).map(s=>s.replace(/^(그리고|그래서|또|또한|그다음에)\s+/,'').replace(/땄습니다/,'취득했습니다'));
    const [valueN, valueEnd] = this.VALUE[fieldId] || ['정확한 기록', '믿고 맡길 수 있는 정확한 기록을 만들겠습니다'];
    const certTxt = f.certs.filter(c=>/속기/.test(c))[0] || f.certs[0] || '';
    const hasExp = f.exps.length || dFacts.length;
    const lead = certTxt && hasExp ? `${certTxt}${LF.josa(certTxt,'과','와')} 현장 기록 경험으로 ${valueN}${LF.josa(valueN,'을','를')} 지킬 준비가 된`
      : certTxt ? `${certTxt}${LF.josa(certTxt,'을','를')} 갖추고 ${valueN}${LF.josa(valueN,'을','를')} 지킬 준비가 된`
      : f.trait ? `${f.trait}${LF.josa(f.trait,'으로','로')} ${valueN}${LF.josa(valueN,'을','를')} 지킬 준비가 된`
      : hasExp ? `현장에서 기록 업무를 익히며 ${valueN}${LF.josa(valueN,'을','를')} 지킬 준비가 된` : `[나를 보여 줄 강점 한 단어]으로 ${valueN}${LF.josa(valueN,'을','를')} 지킬 준비가 된`;
    const S = [`안녕하십니까, ${lead} ${fieldName || '속기사'} 지원자입니다.`];
    const gram = x=>{ const n = LF.ns(x), g = new Set(); for(let i=0;i<n.length-1;i++) g.add(n.slice(i,i+2)); return g; };
    const same = (x,y)=>{ const A = gram(x), B = gram(y); let h = 0; A.forEach(z=>{ if(B.has(z)) h++; }); return h / Math.max(1, Math.min(A.size, B.size)) >= 0.45; };
    const cand = dFacts.map(x=>LF.finalize(x)).concat(f.exps.map(x=>this.expSentence(x)));
    if(f.award) cand.push(`${f.award}${LF.josa(f.award,'을','를')} 받으며 실력을 인정받았습니다.`);
    const len = arr=>arr.join('').replace(/\s/g,'').length;
    const tail = 95;   // 직무 연결 + 각오 두 문장 분량
    const ev = [];
    cand.forEach(x=>{ if(ev.length < 3 && !ev.some(e=>same(e, x)) && len(S.concat(ev, [x])) + tail <= 320) ev.push(x); });
    if(!ev.length) ev.push('[기간] 동안 [기관·활동]에서 [맡은 일]을 하며 [숫자로 된 성과]를 냈습니다.');
    S.push(...ev);
    if(f.speed && len(S) + tail < 300) S.push(`현재 ${f.speed}의 속도를 유지하며 정확성을 함께 점검하고 있습니다.`);
    else if(f.edu && len(S) + tail < 250) S.push(`${f.edu.replace(/\s?(수료|이수)$/,'')}을 마치며 기본기를 다졌습니다.`);
    if(len(S) + tail < 230) S.push('매일 [연습 시간]씩 실전 회의 음성으로 연습하며 [속도·정확도]를 끌어올렸습니다.');
    S.push(`이 경험을 바탕으로 ${valueEnd}.`);
    S.push('입사 후에는 기관의 용어와 절차를 빠르게 익혀, 어떤 회의든 믿고 맡길 수 있는 속기사가 되겠습니다.');
    let script = S.join(' ').replace(/\s+/g,' ').replace(/\.\./g,'.');
    const n = ()=>script.replace(/\s/g,'').length;
    if(n() > 330 && S.length > 5){ S.splice(3, 1); script = S.join(' '); }
    if(n() > 330){ S.splice(S.length-1, 1); script = S.join(' '); }
    const src0 = f.exps[0] || dFacts[0] || '';
    let expPt = '근거 경험';
    if(src0){
      const org = (src0.match(/[가-힣○]*(국회|구의회|시의회|도의회|의회|법원|검찰청|센터|학원|회사|사무국|방송)/)||[])[0] || '';
      const duty = (src0.match(/(녹취록|회의록|속기록|조서|자막|문자통역|회의 자료)\s?(초안\s)?(작성|정리)?|인턴|팀장/)||[])[0] || '';
      const num = (src0.match(/\d+(년|개월|건|회|명)/)||[])[0] || '';
      expPt = [org, duty, num].filter(Boolean).join(' ').slice(0, 20) || src0.replace(/\s[—–-]\s.*/,'').slice(0, 20);
    }
    const points = [certTxt || f.trait || '강점 한 단어', expPt, valueN].map(x=>x.trim()).filter(Boolean);
    const tips = ['첫 문장은 외워 두고, 숨을 한 번 고른 뒤 천천히 시작하세요.', '기간·횟수·자격 같은 숫자는 또박또박 힘주어 말하세요.'];
    if(/\[[^\]]+\]/.test(script)) tips.push('[ ] 부분은 내 실제 경험과 숫자로 바꿔 넣은 뒤 저장하세요.');
    let feedback = '';
    if(dTidy && dTidy.replace(/\s/g,'').length >= 20){
      const rb = Rubric.evaluate({ q:'1분 자기소개를 해 주세요.', fieldId }, draft, null);
      const sec = Math.round(coachCharCount(draft) * COACH_SEC_PER_CHAR);
      const miss = rb.checklist.filter(c=>!c.ok).map(c=>c.label);
      const good = rb.checklist.filter(c=>c.ok).map(c=>c.label);
      feedback = (good.length ? `${good.slice(0,2).join(', ')}${LF.josa(good.slice(0,2).pop(),'은','는')} 잘 들어갔어요. ` : '') + (miss.length ? `${miss.slice(0,2).join(', ')}${LF.josa(miss.slice(0,2).pop(),'이','가')} 빠져 있어 대본에서 보강했어요. ` : '') + (sec < 40 ? `직접 한 자기소개는 약 ${sec}초로 짧은 편이에요.` : sec > 65 ? `직접 한 자기소개는 약 ${sec}초로 1분을 넘어요.` : `길이는 약 ${sec}초로 알맞아요.`) + (rb.axes.attitude.notes[0] ? ' ' + rb.axes.attitude.notes[0] : '');
    }
    return { script, points: points.slice(0,3), tips, feedback, local:true };
  },
};

async function coachMake(){
  if(Coach.busy) return;
  if(Coach.draftRec){ StenoListener.stop('manual'); }
  const draft = document.getElementById('coach-draft').value.trim();
  if(!Coach.docs.resume && !Coach.docs.cv && coachCharCount(draft) < 20){ showToast('서류가 없으면 자기소개를 20자 이상 말하거나 적어 주세요.'); return; }
  if(Coach.dirty && Coach.script && !(await zConfirm({ title:'고친 대본이 아직 저장되지 않았어요', desc:'새 대본으로 바꾸면 지금 고친 내용은 사라져요.', ok:'새 대본으로 바꾸기', cancel:'그대로 두기' }))) return;
  if(!AiSwitch.anyOn()){
    // AI가 꺼져 있으면: 서류·내 말에서 자격·경력·숫자를 뽑아 기본 대본을 만듦 (비용 0)
    try{
      const f = coachFieldInfo();
      const r = DEMO_UNIV_FIELDS ? LocalIntro.makeGeneral({ resume: Coach.docs.resume, cv: Coach.docs.cv, draft, target: f.label }) : LocalIntro.make({ resume: Coach.docs.resume, cv: Coach.docs.cv, draft, fieldId: f.id, fieldName: f.name });
      Object.assign(Coach, { script: r.script, points: r.points, tips: r.tips, feedback: r.feedback, warn: [], savedAt: null, dirty: true });
      coachRenderScript();
      showToast('서류와 내 말에서 뽑은 기본 대본이에요. [ ] 부분과 말투를 내 경험에 맞게 고친 뒤 저장해 보세요.');
      Activity.log('intro_coach', { field: f.name, chars: coachCharCount(r.script), draft: !!draft, local: true });
      setTimeout(()=>{ const sc = document.getElementById('coach-script-sec'); if(sc && sc.scrollIntoView) sc.scrollIntoView({ behavior:'smooth', block:'start' }); }, 80);
    }catch(e){ console.warn('[자기소개 코치] 기본 대본 실패', e); showToast('대본을 만들지 못했어요. ' + friendlyErr(e), 'warn'); }
    document.getElementById('coach-make').textContent = '대본 다시 만들기';
    return;
  }
  const btn = document.getElementById('coach-make');
  Coach.busy = true; btn.disabled = true; btn.textContent = '서류 확인하며 대본 만드는 중… (10~30초)';
  try{
    const f = coachFieldInfo();
    const invoke = sb.functions.invoke('intro-coach', { body: { field_id: f.id || null, field_name: f.name || null, doc_target: f.doc || null, target_org: f.org || null, target_job: f.job || null, resume_summary: Coach.docs.resume || null, cv_summary: Coach.docs.cv || null, draft: draft || null } });
    const timeout = new Promise((_, rej)=>setTimeout(()=>rej(new Error('응답 시간 초과 (70초)')), 70000));   // 2026-11-16 서류와 맞는지 확인하고 한 번 더 고쳐 쓰는 시간까지
    const { data, error } = await Promise.race([invoke, timeout]);
    if(error){
      let detail = error.message || String(error), lim = null;
      try{ if(error.context && typeof error.context.json === 'function'){ const b = await error.context.json(); if(b && b.error) detail = b.error; if(b && b.error === 'limit') lim = b.limit || {}; } }catch(_){}
      if(lim && lim.reason === 'session'){ try{ SessionGuard.check('ai'); }catch(_){} throw new Error('다른 기기에서 로그인되어 이 기기에서는 쓸 수 없어요'); }
      if(lim) throw new Error(`오늘 대본 만들기(${lim.limit||10}회)를 모두 사용했어요. 내일 다시 쓸 수 있어요`);
      throw new Error(detail);
    }
    if(!data || !data.script) throw new Error('대본을 받지 못했어요');
    Object.assign(Coach, { script: data.script, points: data.points || [], tips: data.tips || [], feedback: data.feedback || '', warn: (data.unverified || []).slice(0, 6), savedAt: null, dirty: true });
    coachRenderScript();
    if(Coach.warn.length) showToast('서류에서 찾지 못한 말이 대본에 있어요: ' + Coach.warn.join(', ') + ' — 내 경험에 맞게 고쳐 주세요.', 'warn');
    const left = (data.limit && typeof data.limit.left === 'number' && !data.limit.admin) ? ` 오늘 ${data.limit.left}회 남았어요.` : '';
    showToast('1분 대본이 나왔어요. [ ] 부분과 말투를 고친 뒤 저장해 보세요.' + left);
    Activity.log('intro_coach', { field: f.name, chars: coachCharCount(data.script), draft: !!draft });
    setTimeout(()=>{ const s = document.getElementById('coach-script-sec'); if(s && s.scrollIntoView) s.scrollIntoView({ behavior:'smooth', block:'start' }); }, 80);
  }catch(e){
    console.warn('[자기소개 코치] 대본 생성 실패', e);
    showToast('대본을 만들지 못했어요. ' + friendlyErr(e), 'warn');
  }finally{
    Coach.busy = false; btn.disabled = false; btn.textContent = Coach.script ? '대본 다시 만들기' : '1분 대본 만들기';
  }
}
async function coachSave(){
  const t = document.getElementById('coach-script').value.trim();
  if(!t){ showToast('저장할 대본이 없어요.'); return; }
  const btn = document.getElementById('coach-save'); btn.disabled = true; btn.textContent = '저장 중…';
  try{
    const now = new Date().toISOString();
    const { error } = await sb.from('user_resumes').upsert({ user_id: state.currentUser.id, intro_script: t.slice(0, 1200), intro_script_at: now }, { onConflict: 'user_id' });
    if(error) throw error;
    Coach.script = t; Coach.savedAt = now; Coach.dirty = false; coachRenderScript();
    showToast('대본을 저장했어요.');
  }catch(e){ console.warn('[자기소개 코치] 저장 실패', e); showToast('저장하지 못했어요. ' + friendlyErr(e), 'warn'); }
  finally{ btn.disabled = false; btn.textContent = '대본 저장'; }
}
function coachStopTimer(){ if(Coach.iv){ clearInterval(Coach.iv); Coach.iv = null; } }
function coachResetPractice(){
  coachStopTimer(); Coach.practicing = false;
  const tm = document.getElementById('coach-timer'); if(tm){ tm.textContent = '01:00'; tm.classList.remove('warn'); }
  const bar = document.getElementById('coach-bar'); if(bar){ bar.style.width = '0'; bar.classList.remove('over'); }
  const btn = document.getElementById('coach-practice-btn'); if(btn) btn.textContent = '연습 시작';
  const res = document.getElementById('coach-result'); if(res){ res.hidden = true; res.innerHTML = ''; }
  const live = document.getElementById('coach-live'); if(live) live.textContent = Coach.script ? '대본을 보며(또는 외워서) 면접관 앞이라고 생각하고 말해 보세요. 다 말한 뒤 "다 말했어요 · 결과 보기"를 누르면 결과가 나와요.' : '시작을 누르고 면접관 앞이라고 생각하며 말해 보세요. 다 말한 뒤 "다 말했어요 · 결과 보기"를 누르면 결과가 나와요.';
}
function coachTick(){
  const el = Math.max(0, (Date.now() - Coach.t0) / 1000);
  const left = Math.round(60 - el);
  const tm = document.getElementById('coach-timer'), bar = document.getElementById('coach-bar');
  const a = Math.abs(left);
  tm.textContent = (left < 0 ? '+' : '') + String(Math.floor(a/60)).padStart(2,'0') + ':' + String(a%60).padStart(2,'0');
  tm.classList.toggle('warn', left <= 10);
  bar.style.width = Math.min(100, el / 72 * 100) + '%'; bar.classList.toggle('over', el > 60);
}
function coachPracticeToggle(){ if(Coach.practicing){ StenoListener.stop('manual'); return; } coachPracticeStart(); }
async function coachPracticeStart(){
  if(!StenoListener.supported()){ showToast('이 브라우저는 음성 인식을 지원하지 않아요. 크롬 또는 엣지를 사용해 주세요.'); return; }
  if(Coach.draftRec){ StenoListener.stop('manual'); }
  coachResetPractice(); clearOldToasts(0);
  Coach.practicing = true; Coach.t0 = Date.now();
  document.getElementById('coach-practice-btn').textContent = '다 말했어요 · 결과 보기';
  const live = document.getElementById('coach-live'); live.textContent = '듣고 있어요. 말씀하세요. 잠깐 멈춰도 끝나지 않아요.';
  Coach.iv = setInterval(coachTick, 250); coachTick();
  await StenoListener.start({
    onInterim: t=>{ live.textContent = t; },
    onError: m=>showToast(m, 'warn'),
    onEnd: r=>coachPracticeEnd(r),
  }, { silenceMs: 4000, noSpeechMs: 12000, maxMs: 120000, manualEnd: true });   // 2026-10-12: 면접과 같이, 말이 멈춰도 끝나지 않고 버튼을 눌러야 결과 (안전장치 2분)
}
/** 대본과 실제로 말한 내용이 얼마나 겹치는지 (두 글자 묶음 기준, 0~100) */
function coachCoverage(script, spoken){
  const norm = s=>String(s||'').replace(/\[[^\]]*\]/g, '').replace(/[^0-9A-Za-z가-힣]/g, '');
  const a = norm(script), b = norm(spoken); if(a.length < 4 || !b) return 0;
  const grams = s=>{ const m = new Set(); for(let i=0;i<s.length-1;i++) m.add(s.slice(i,i+2)); return m; };
  const ga = grams(a), gb = grams(b); let hit = 0; ga.forEach(g=>{ if(gb.has(g)) hit++; });
  return Math.round(hit / ga.size * 100);
}
/** 핵심 포인트를 말했는지: 포인트의 두 글자 이상 낱말(조사 뺀 앞 2~3글자) 중 하나라도 말에 있으면 말한 것으로 */
function coachPointHit(point, spoken){
  const sp = String(spoken||'').replace(/\s/g, '');
  const words = String(point||'').split(/[\s·,\/]+/).map(w=>w.replace(/[^0-9A-Za-z가-힣]/g, '')).filter(w=>w.length >= 2);
  return words.some(w=>sp.includes(w.slice(0, Math.min(3, w.length))));
}
function coachPracticeEnd(r){
  Coach.practicing = false; coachStopTimer();
  document.getElementById('coach-practice-btn').textContent = '다시 연습';
  const live = document.getElementById('coach-live'), res = document.getElementById('coach-result');
  const text = String(r && r.text || '').trim();
  if(!text){ live.textContent = (r && r.reason === 'error') ? '음성 인식을 시작하지 못했어요. 주소창의 마이크 권한을 확인한 뒤 다시 시작해 주세요.' : '말소리가 들리지 않았어요. 마이크를 확인하고 다시 시작해 주세요.'; return; }
  live.textContent = text;
  const tm = r.timing || {};
  const durMs = (tm.firstSpeech && tm.lastSpeech) ? Math.max(0, tm.lastSpeech - tm.firstSpeech) : (r.durMs || 0);
  const sec = Math.max(1, Math.round(durMs / 1000));
  const n = coachCharCount(text), cps = n / sec;
  const fillers = text.split(/\s+/).filter(w=>FILLER_WORDS.includes(w.replace(/[.,!?~…]/g, ''))).length;
  const cards = [];
  const tOk = sec >= 50 && sec <= 62;
  cards.push(`<div class="cr ${tOk ? 'ok' : 'warn'}"><small>걸린 시간</small><b>${sec}초</b><p>${sec < 50 ? '조금 짧아요. 경험 하나를 숫자와 함께 더 말해 보세요.' : sec > 62 ? '1분을 넘었어요. 실전 모드(60초)에서는 끊길 수 있어요.' : '1분에 잘 맞췄어요.'}</p></div>`);
  const sOk = cps >= 3.8 && cps <= 5.8;
  cards.push(`<div class="cr ${sOk ? 'ok' : 'warn'}"><small>말 빠르기</small><b>초당 ${cps.toFixed(1)}자</b><p>${cps > 5.8 ? '조금 빨라요. 문장 끝에서 한 박자 쉬어 보세요.' : cps < 3.8 ? '조금 느리거나 멈춤이 길어요.' : '듣기 편한 속도예요.'}${fillers ? ` 군말 ${fillers}번.` : ''}</p></div>`);
  if(Coach.script){
    const cov = coachCoverage(document.getElementById('coach-script').value, text);
    cards.push(`<div class="cr ${cov >= 70 ? 'ok' : 'warn'}"><small>대본 따라 말하기</small><b>${cov}%</b><p>${cov >= 85 ? '대본을 거의 그대로 말했어요. 이제 외워서 자연스럽게 해 보세요.' : cov >= 70 ? '흐름을 잘 따라왔어요.' : '대본과 많이 달라요. 핵심 문장부터 외워 보세요.'}</p></div>`);
  }else{
    cards.push(`<div class="cr"><small>대본</small><b>없음</b><p>위에서 1분 대본을 만들면 대본과 얼마나 같은지도 볼 수 있어요.</p></div>`);
  }
  let wide = '';
  if(Coach.points && Coach.points.length){
    const hits = Coach.points.map(p=>({ p, hit: coachPointHit(p, text) }));
    const miss = hits.filter(h=>!h.hit).map(h=>h.p);
    wide += `<div class="cr-wide">핵심 포인트 <b>${hits.length - miss.length} / ${hits.length}</b>개를 말했어요.${miss.length ? ' 빠진 것: ' + miss.map(escapeHtml).join(', ') : ''}</div>`;
  }
  wide += `<div class="cr-wide"><button type="button" class="btn btn-outline" onclick="coachUseSpoken()">방금 한 말로 대본 다시 다듬기</button></div>`;
  Coach.lastSpoken = text; Coach.lastSpokenMs = durMs;
  res.innerHTML = cards.join('') + wide; res.hidden = false;
  Activity.log('intro_coach_practice', { sec, cps: Math.round(cps*10)/10, cov: Coach.script ? coachCoverage(Coach.script, text) : null });
}
function coachUseSpoken(){
  if(!Coach.lastSpoken) return;
  const d = document.getElementById('coach-draft'); d.value = Coach.lastSpoken; Coach.draftDurMs = Coach.lastSpokenMs || 0; coachDraftInput();
  d.scrollIntoView({ behavior:'smooth', block:'center' });
  showToast('방금 한 말을 "내가 해 본 자기소개"에 넣었어요. "대본 다시 만들기"를 누르면 이 말을 살려 다듬어 줘요.');
}

/* ============================================================
 * 국회 실전 세트 · 면접관 종합 의견 (2026-10-08)
 *   결과 화면에서 규칙으로 먼저 만들고(바로 보임), AI가 켜져 있으면 set-review Edge Function으로 다시 씀.
 *   기록 저장 때 interview_records.set_review에 함께 저장, AI 의견이 오면 save_set_review로 덮어씀.
 * ============================================================ */
/** 기록 상세(수강생·관리자 공통) 맨 위의 실전 세트 종합 의견 요약 */
function setReviewMiniHtml(row){
  const rv = row.set_review || {};
  const li = arr=>(arr||[]).map(x=>`<li>${escapeHtml(x)}</li>`).join('');
  const slots = (rv.slots||[]).map(s=>`<span class="srm-slot${s.score!=null && s.score<60?' low':''}">${escapeHtml(s.name)} <b>${s.score==null?'–':s.score}</b></span>`).join('');
  return `<div class="srm"><div class="srm-head"><b>${escapeHtml(realSetName(String(row.set_kind||'').replace(/_real$/,'')))}</b>${row.set_overtime?'<span class="srm-over">15분 초과</span>':''}<span class="srm-src">${rv.source==='ai'?'AI 면접관 의견':rv.headline?'채점 결과로 쓴 의견':''}</span></div>`
    + (rv.headline ? `<p class="srm-line">${escapeHtml(rv.headline)}</p>` : '<p class="srm-line">종합 의견이 저장되지 않은 기록이에요.</p>')
    + (slots ? `<div class="srm-slots">${slots}</div>` : '')
    + ((rv.strengths||[]).length || (rv.improvements||[]).length ? `<div class="srm-grid"><div><i>잘한 점</i><ul>${li(rv.strengths)}</ul></div><div><i>보완할 점</i><ul>${li(rv.improvements)}</ul></div></div>` : '')
    + ((rv.next||[]).length ? `<div class="srm-next"><i>다음 연습</i><ol>${li(rv.next)}</ol></div>` : '') + `</div>`;
}
const SET_SLOT_ORDER = ['자기소개','지원동기','국회 지식','지방의회 지식','법원·재판 지식','검찰·수사 지식','피해자 지원 제도','장애 학생 지원','기업 회의·보안','녹취·계약','속기 실무 상황','경험','자기소개서 질문','마지막 할 말'];
const SET_SLOT_TIP = {
  '자기소개': '1분 자기소개 코치로 대본을 만들고 60초 안에 말하는 연습을 해 보세요.',
  '지원동기': '왜 하필 이 기관(분야)인지, 다른 곳과 다른 점을 첫 문장으로 말해 보세요.',
  '국회 지식': '질문 준비 화면의 국회 이해 문항으로 용어 정의를 30초씩 말해 보세요.',
  '속기 실무 상황': '첫 행동 → 확인 절차 → 보고 순서로 답하는 연습을 해 보세요.',
  '경험': '상황 → 내가 한 행동 → 결과(숫자) → 배운 점 순서로 다시 말해 보세요.',
  '자기소개서 질문': '자기소개서에 쓴 경험을 기간·역할·결과 숫자로 정리해 두세요.',
  '마지막 할 말': '감사 인사 + 강점 하나 + 각오로 30초 안에 끝내 보세요.',
};
['assembly','council','court','prosecution','sunflower','education','corporate','freelance'].forEach(fid=>{ const c = realSetCfg(fid); if(c && !SET_SLOT_TIP[c.know]) SET_SLOT_TIP[c.know] = `질문 준비 화면의 '${c.cat}' 문항으로 핵심 개념을 30초씩 말해 보세요.`; });
const SetReview = {
  _seq: 0,
  reset(){ this._seq++; const p = document.getElementById('set-review-panel'); if(p) p.hidden = true; },
  aiWanted(){ return !state.demoResult && typeof AiSwitch !== 'undefined' && AiSwitch.anyOn() && (typeof AiQuota === 'undefined' || AiQuota.canUse()); },
  /** 칸별 점수: 본 질문과 그 꼬리질문 점수를 평균 */
  slots(){
    const qs = state.interviewQuestions || [], sc = state.answerScores || [], tx = state.answerTexts || [];
    const map = new Map();
    qs.forEach((q, i)=>{
      const name = q.slotName || (q.custom ? '자기소개서 질문' : '기타'); const answered = String(tx[i]||'').replace(/\s/g,'').length >= 5;
      if(!map.has(name)) map.set(name, { name, scores:[], answered:false, q: q.followup ? '' : q.q });
      const m = map.get(name); if(answered && sc[i] != null) m.scores.push(sc[i]); if(answered) m.answered = true; if(!m.q && !q.followup) m.q = q.q;
    });
    // 국회 지식은 두 문항이라 하나로 합쳐 보여 줌 (위 Map이 이름으로 합침)
    const list = [...map.values()].map(m=>({ name:m.name, score: m.scores.length ? Math.round(m.scores.reduce((a,b)=>a+b,0)/m.scores.length) : null, answered:m.answered }));
    list.sort((a,b)=>{ const ia = SET_SLOT_ORDER.indexOf(a.name), ib = SET_SLOT_ORDER.indexOf(b.name); return (ia<0?99:ia) - (ib<0?99:ib); });
    return list;
  },
  local(){
    const slots = this.slots(); const avg = state.lastAverageScore || 0;
    const scored = slots.filter(s=>s.score != null);
    const byHigh = scored.slice().sort((a,b)=>b.score - a.score), byLow = scored.slice().sort((a,b)=>a.score - b.score);
    const missing = slots.filter(s=>!s.answered).map(s=>s.name);
    const headline = avg >= 85 ? '전체 흐름이 안정적이에요. 실전에서도 이 페이스를 지키면 돼요.'
      : avg >= 75 ? '전체 흐름은 좋아요. 아래 보완점 두 가지만 다듬어 보세요.'
      : avg >= 60 ? '기본기는 갖췄어요. 약한 칸을 집중해서 연습하면 금방 올라가요.'
      : '아직 연습이 더 필요해요. 한 칸씩 차근차근 다져 보세요.';
    const strengths = byHigh.filter(s=>s.score >= 70).slice(0,2).map(s=>`${s.name}: 답변 구성이 안정적이었어요 (${s.score}점).`);
    if(!strengths.length && byHigh[0]) strengths.push(`${byHigh[0].name}: 이번 면접에서 가장 나은 답변이었어요. 이 방식을 다른 질문에도 써 보세요.`);
    if(strengths.length < 2 && !state.setOvertime && slots.length >= 6) strengths.push('15분 안에 7문항을 모두 마쳤어요. 시간 배분이 좋았어요.');
    const improvements = byLow.filter(s=>!strengths.some(t=>t.startsWith(s.name+':'))).slice(0,2).map(s=>`${s.name} (${s.score}점): ${SET_SLOT_TIP[s.name] || '핵심 → 근거 → 마무리 순서로 다시 정리해 보세요.'}`);
    if(missing.length) improvements.unshift(`${missing.join(', ')}에 답변이 없었어요. 모르는 질문도 아는 데까지 말하고 마무리하는 연습을 하세요.`);
    const next = [];
    if(state.setOvertime) next.push('15분을 넘겼어요. 한 답변을 1분 안팎으로 줄여 다시 실전 세트를 해 보세요.');
    byLow.slice(0,2).forEach(s=>{ const t = SET_SLOT_TIP[s.name]; if(t && !next.includes(t)) next.push(t); });
    next.push('같은 실전 세트를 한 번 더 보고 "내 실력 변화"에서 칸별 점수를 비교해 보세요.');
    return { headline, strengths: strengths.slice(0,2), improvements: improvements.slice(0,2), next: next.slice(0,3), slots, source:'rule', overall: avg, overtime: !!state.setOvertime };
  },
  render(rv, status){
    const p = document.getElementById('set-review-panel'); if(!p || !rv) return;
    p.hidden = false;
    { const tg = document.getElementById('sr-tag'); if(tg) tg.textContent = curRealSetName(); }
    document.getElementById('sr-headline').textContent = rv.headline || '';
    const src = document.getElementById('sr-src');
    src.className = 'sr-src' + (status === 'loading' ? ' loading' : '');
    src.textContent = status === 'loading' ? 'AI 면접관이 종합 의견을 쓰는 중…' : rv.source === 'ai' ? 'AI 면접관 의견' : (status === 'failed' ? '채점 결과로 쓴 의견 (AI 의견을 받지 못했어요)' : '채점 결과로 쓴 의견');
    document.getElementById('sr-slots').innerHTML = (rv.slots || []).map(s=>s.score == null
      ? `<div class="sr-slot none"><small>${escapeHtml(s.name)}</small><b>답변 없음</b><i><em style="width:0"></em></i></div>`
      : `<div class="sr-slot${s.score < 60 ? ' low' : ''}"><small title="${escapeHtml(s.name)}">${escapeHtml(s.name)}</small><b>${s.score}</b><i><em style="width:${Math.max(4, Math.min(100, s.score))}%"></em></i></div>`).join('');
    const li = arr=>(arr||[]).map(x=>`<li>${escapeHtml(x)}</li>`).join('');
    document.getElementById('sr-strengths').innerHTML = li(rv.strengths) || '<li>이번에는 눈에 띄는 강점을 찾지 못했어요.</li>';
    document.getElementById('sr-improvements').innerHTML = li(rv.improvements) || '<li>큰 보완점은 없었어요.</li>';
    document.getElementById('sr-next').innerHTML = li(rv.next);
  },
  async fetchAi(durationLabel){
    const seq = this._seq; const base = state.setReview || this.local();
    try{
      const qs = state.interviewQuestions || [];
      const items = qs.map((q,i)=>({ slot_name: q.slotName || (q.custom ? '자기소개서 질문' : ''), q: q.q, answer: String((state.answerTexts||[])[i]||'').slice(0,600), score: (state.answerScores||[])[i] || 0, followup: !!q.followup }));
      const invoke = sb.functions.invoke('set-review', { body: { ...aiCtx(), field_id: state.selectedField ? state.selectedField.id : (DEMO_UNIV_FIELDS ? 'major' : 'assembly'), field_name: state.selectedField ? state.selectedField.name : (DEMO_UNIV_FIELDS ? '면접' : '국회 속기사'), interview_id: String(state.startTime||''), overall_score: state.lastAverageScore||0, duration_label: durationLabel||'', overtime: !!state.setOvertime, items } });
      const timeout = new Promise((_, rej)=>setTimeout(()=>rej(new Error('응답 시간 초과')), 40000));
      const { data, error } = await Promise.race([invoke, timeout]);
      if(error) throw new Error(error.message || String(error));
      if(!data || (!data.headline && !(data.strengths||[]).length)) throw new Error('빈 응답');
      if(seq !== this._seq) return;   // 그 사이 다른 결과 화면으로 바뀜
      const rv = Object.assign({}, base, { headline: data.headline || base.headline, strengths: (data.strengths||[]).length ? data.strengths : base.strengths, improvements: (data.improvements||[]).length ? data.improvements : base.improvements, next: (data.next||[]).length ? data.next : base.next, source:'ai', model: data.model || '' });
      state.setReview = rv; this.render(rv, '');
      if(state.savedRecordId){ const r = await sb.rpc('save_set_review', { p_record_id: state.savedRecordId, p_review: rv }); if(r && r.error) console.warn('[종합 의견 저장 실패]', r.error.message); }
    }catch(e){
      console.warn('[실전 세트 종합 의견: AI 실패 → 점수 기준 의견 유지]', e.message || e);
      if(seq === this._seq) this.render(base, 'failed');
    }
  },
};

function realLimitMs(qText, isFollowup){ if(isFollowup) return 60000; return /자기\s*소개(?!서)/.test(qText||'') ? 60000 : 90000; }
const REAL_SET_MS = 15 * 60 * 1000;   // 실전 세트 전체 시간 (모든 분야 15분)
/* 2026-10-19d: 실전 세트를 8개 분야로 넓힘. 칸 이름(기관 지식)은 DB pick_real_set이 분야별로 돌려줌 */
function realSetCfg(fid){
  return ({
    assembly:{ org:'국회', know:'국회 지식', cat:'국회 이해' },
    council:{ org:'지방의회', know:'지방의회 지식', cat:'지방의회 이해' },
    court:{ org:'법원', know:'법원·재판 지식', cat:'법원·재판 이해' },
    prosecution:{ org:'검찰', know:'검찰·수사 지식', cat:'검찰·수사 이해' },
    sunflower:{ org:'해바라기센터', know:'피해자 지원 제도', cat:'피해자 지원 제도 이해' },
    education:{ org:'교육 속기', know:'장애 학생 지원', cat:'장애 학생 지원 이해' },
    corporate:{ org:'기업 속기', know:'기업 회의·보안', cat:'기업 회의·보안 이해' },
    freelance:{ org:'프리랜서', know:'녹취·계약', cat:'녹취·계약 이해' },
  })[fid] || null;
}
function canRealSet(fid){ return !!realSetCfg(fid); }
/* 2026-10-19e: 모범답안의 ○○·○개월·000은 지원자 경험이 들어갈 빈칸 → AI 채점·꼬리질문에 그렇게 알려 줌 */
function refForAi(ref){
  const r = (ref || '').toString().trim(); if(!r) return null;
  return /(○|000)/.test(r) ? '(참고: ○○·○개월·○급·000은 지원자 본인의 경험·이름이 들어갈 빈칸입니다. 같은 경험이 아니어도 되며, 빈칸 자체를 묻거나 감점하지 마세요.)\n' + r : r;
}
function realSetName(fid){ const c = realSetCfg(fid); return c ? c.org + ' 실전 세트' : '실전 세트'; }
function curRealSetName(){ return realSetName(state.selectedField ? state.selectedField.id : ''); }
const StenoLoop = {
  running:false, aborted:false, transcript:[], stats:{}, opt:{},
  async run(opt, onEvent){
    this.opt = Object.assign({ fieldId:'court', count:2, maxFollowups:1, diff:'중', pressure:'normal', silenceMs:1800, maxAnswerMs:90000 }, opt||{});
    this.running = true; this.aborted = false; this.transcript = []; this.stats = { questions:0, followups:0, answers:0, llm:0, mock:0, startedAt:Date.now() };
    this.runId = (this.runId||0) + 1;
    StenoDialog._used = new Set();
    const emit = (type, data)=>{ if(onEvent) onEvent(type, data||{}); };
    this._emit = emit;
    this.paused = false; this._onResume = null; this._resumeListen = null; this._pendingSay = null; this._pendingListen = null; this._lastPartial = null;
    this.typedMode = false; this._netFails = 0; this.typedWait = false; this._typedWhy = ''; this._startListen = null; this._pauseStop = false;   // 직접 입력 폴백 상태
    // 2026-10-16l: 시작 전 점검에서 음성 인식이 막힌 걸 이미 확인했으면("직접 입력하게 돼요" 안내) 처음부터 직접 입력으로 — 오류를 기다리는 몇 초 사이에 '답변 완료'를 눌러 답변이 사라지는 일 방지
    try{
      const r = (typeof micCheck !== 'undefined' && micCheck) ? micCheck.srResult : null;
      const soft = ['timeout','ended','no-speech','aborted','network'];   // 2026-12-02 network: 점검 때 한 번 끊긴 것으로 면접 내내 직접 입력이 되던 것 고침 (면접 중 듣기는 2분에 5번 끊겨야 멈춤)
      const mobileCapture = r && r.error === 'audio-capture' && typeof MobileAudio !== 'undefined' && MobileAudio.isMobile && typeof SR_TRACK_OK !== 'undefined' && !SR_TRACK_OK;
      if(r && !r.ok && r.error && !soft.includes(r.error) && !mobileCapture) this.typedMode = true;
    }catch(_){}
    if(this.micEnabled === undefined) this.micEnabled = true;
    // stop()이 호출되면 즉시 끝나는 약속 — 꼬리질문 생성(최대 20초)을 기다리는 중에도 바로 종료되도록
    const abortPromise = new Promise(res=>{ this._abortResolve = res; });
    // "면접 종료" 확인창이 떠 있는 동안(paused) 여기서 멈췄다가, 취소하면 이어서 진행
    const waitIfPaused = ()=>new Promise(res=>{ if(!this.paused || this.aborted) return res(); this._onResume = res; });
    // 면접관 발화: 확인창 때문에 중간에 끊겼다면(취소 후) 같은 문장을 처음부터 다시 읽음
    const say = async (text, role, url)=>{
      if(this.aborted) return;
      this._log(role||'interviewer', text);
      while(!this.aborted){
        await waitIfPaused();
        if(this.aborted) return;
        emit('speaking', {text});
        const interrupted = await new Promise(res=>{ this._pendingSay = ()=>res(true); StenoVoice.speak(text, ()=>res(this.paused), url ? {url} : undefined); });
        this._pendingSay = null;
        if(!interrupted || this.aborted) return;
      }
    };
    // 직접 입력(타이핑) 대기: 마이크·음성 인식이 안 될 때. 화면이 submitAnswer(text)를 호출하면 끝남
    const waitTyped = (why, partial)=>{ this.typedWait = true; this._typedWhy = why; emit('listen-typed', {why, partial: partial||''}); };
    const typedOnce = (why)=>new Promise(res=>{ if(this.aborted) return res({text:'', reason:'aborted'}); this._pendingListen = res; waitTyped(why, ''); });
    // 답변 듣기: 확인창이 뜨면 잠시 멈추고, 취소하면 다시 듣기 / 종료하면 지금까지 인식된 답변으로 즉시 마무리
    const listen = ()=>new Promise(async res=>{
      await waitIfPaused();
      if(this.aborted) return res({text:'', reason:'aborted'});
      this._pendingListen = res; this._lastPartial = null; this._usedMs = 0;   // 2026-12-09 이 답에서 이미 들은 시간 (멈췄다 이어 들을 때 실전형 남은 시간)
      // 음성 인식을 쓸 수 없는 브라우저이거나, 앞서 마이크 오류로 직접 입력으로 전환된 경우
      if(this.typedMode || !StenoListener.supported()){ this.typedMode = true; waitTyped('unsupported', ''); return; }
      const startOnce = ()=>StenoListener.start({
        onInterim: t=>emit('interim',{text:t}),
        onLevel: lv=>emit('level',{level:lv}),
        onState: (n,x)=>emit('listen-state',{name:n, extra:x}),
        onError: m=>emit('error',{message:m}),
        onEnd: r=>{
          if(r.reason==='restart' && !this.aborted){ this._lastPartial = r; try{ const tm = r.timing; if(tm && tm.listenStart) this._usedMs = (this._usedMs || 0) + Math.max(0, (tm.endAt || Date.now()) - tm.listenStart); }catch(_){} this._resumeListen = ()=>{ this._resumeListen=null; if(!this.micEnabled){ const pt=(this._lastPartial&&this._lastPartial.text)||''; this._lastPartial=null; waitTyped('mic-off', pt); return; } emit('listening', { resume:true }); startOnce(); };   /* 2026-12-09 같은 답을 이어 들음 → 답변 녹화도 이어서 (SelfCam.begin) */
            { const wasPause = this._pauseStop; this._pauseStop = false; if(wasPause && !this.paused && !this._langSwitch){ this._resumeListen(); return; } }   // 2026-12-02 서버가 글자로 바꾸는 사이 이미 '취소'(이어서)를 눌렀으면 바로 이어 듣기
            if(this._langSwitch && !this.paused){ this._langSwitch = false; this._resumeListen(); }   // 2026-11-05e 답하는 말 바꾸기 → 지금까지 들은 말은 두고 새 말로 이어서 들음
            return; }
          // 면접자가 마이크를 끔 → 이 답변은 직접 입력으로 (다시 켜면 setMic(true)가 이어서 듣기 시작)
          if(r.reason==='mic-off' && !this.aborted){ this._lastPartial = null; waitTyped('mic-off', r.text||''); return; }
          // 마이크 권한 거부·장치 없음·네트워크 오류 등 → 이번 면접은 직접 입력으로 계속 (인식된 부분은 입력창에 미리 채움)
          //   2026-12-02 서버 음성 인식 실패('srv')는 이번 답변만 직접 입력 — 다음 질문부터는 브라우저 기본 음성 인식으로 들을 수 있으면 다시 들음 (ServerStt가 꺼짐)
          // 2026-12-09 인터넷이 몇 초 끊겨 음성 인식이 'network'로 멈추면 예전엔 남은 면접 전체가 '글로 답하기'로 바뀌어 인터넷이 돌아와도 끝까지 그대로였음 → 이번 답만 글로 받고 다음 질문은 다시 들음. 연달아 두 질문에서 그러면(서버 인식을 못 쓰는 브라우저) 예전처럼 남은 면접은 글로
          if(r.reason==='error' && !this.aborted){ const nosr = StenoListener.failKind === 'nosr', srv = StenoListener.failKind === 'srv', net = StenoListener.failKind === 'network'; this._nosrCount = (this._nosrCount||0) + (nosr ? 1 : 0); this._netFails = net ? (this._netFails||0) + 1 : 0; if(net ? this._netFails >= 2 : srv ? !StenoListener.supported() : (!nosr || this._nosrCount >= 2)) this.typedMode = true; this._lastPartial = null; waitTyped(nosr ? 'nosr' : srv ? 'srv' : 'error', r.text||''); return; }
          // 확인창 전에 인식됐던 부분 답변이 있으면 앞에 이어 붙임 (취소 후 다시 들은 내용과 합쳐 하나의 답변으로)
          this._netFails = 0;   // 2026-12-09 말로 받았으면 'network' 연속 횟수를 처음부터
          const p = this._lastPartial; this._lastPartial = null;
          // 2026-12-09 답하던 중 멈췄다(탭 바꿈·일시정지·끊김) 이어 하면 멈춘 시간까지 '말한 시간'에 들어가 "말하기가 많이 느려요"·"2분을 넘었어요"가 나오던 것 → 앞 조각 끝과 다시 듣기 시작 사이만큼 시작 시각을 뒤로
          if(p && p.text){ r.text = (p.text + ' ' + (r.text||'')).trim(); if(p.timing && p.timing.firstSpeech && r.timing){ const gap = (p.timing.endAt && r.timing.listenStart) ? Math.max(0, r.timing.listenStart - p.timing.endAt) : 0; r.timing.firstSpeech = p.timing.firstSpeech + gap; } }
          if(p && p.audioParts && p.audioParts.length) r.audioParts = p.audioParts.concat(r.audioParts||[]);
          this._resumeListen=null; this._pendingListen=null; this._startListen=null; res(r);
        },
      // 2026-12-09 실전형: 답하던 중 탭을 바꿔(자동 멈춤) 이어 들으면 답변 제한 시간이 처음부터 다시 주어져 생각할 시간을 얻는 길이 되던 것 → 이미 들은 시간을 뺀 남은 시간만 (최소 5초)
      }, { silenceMs:this.opt.silenceMs, maxMs:(this.opt.realMode && this._curLimit ? Math.max(5000, this._curLimit - (this._usedMs || 0)) : (this._curLimit || this.opt.maxAnswerMs)), noSpeechMs:(this.opt.realMode ? 10000 : undefined), manualEnd: !!this.opt.manualEnd, noSpeechHard: !!this.opt.realMode, record: !!this.opt.recordAnswers, lang: this._curLang || 'ko-KR' });
      this._startListen = startOnce;
      if(!this.micEnabled){ waitTyped('mic-off', ''); return; }   // 마이크를 꺼 둔 상태면 바로 직접 입력
      if(this.opt.manualStart){   // 2026-11-12 면접장 화면: 질문이 끝나면 기다렸다가 '답변 시작하기'를 눌러야 듣기 시작 (시안 P0)
        const gate = new Promise(r=>{ this._startGate = r; });   // 먼저 대기 상태를 만든 뒤 알림 (화면이 바로 버튼을 켤 수 있게)
        emit('await-start');
        await Promise.race([gate, abortPromise]);
        this._startGate = null;
        await waitIfPaused();
        if(this.aborted) return res({text:'', reason:'aborted'});
        if(!this.micEnabled){ waitTyped('mic-off', ''); return; }
      }
      emit('listening');
      startOnce();
    });
    const greet = this.opt.script ? { open: ScriptDemo.open, close: ScriptDemo.close } : VoiceBank.greeting(this.opt.fieldId);   // 녹음된 인사말이 있으면 그 문장·음성 (2026-11-23d 대본 시연은 대본 인사)
    try{
      emit('start', this.opt);
      let questions = null;
      this.setEndsAt = null; this.setTimeUp = false;
      if(this.opt.questions) questions = this.opt.questions.slice();
      else if(this.opt.realSet){
        questions = await StenoDialog.pickRealSet(this.opt.fieldId);
        if(questions && this.opt.docQuestion){
          // 자기소개서 맞춤 질문이 있으면 6번(경험) 자리를 그 질문으로
          const dq = Object.assign({}, this.opt.docQuestion, { slot:6, slotName:'자기소개서 질문', custom:true });
          const k = questions.findIndex(x=>x.slot===6);
          if(k >= 0) questions[k] = dq; else { const c = questions.findIndex(x=>x.slot===7); questions.splice(c >= 0 ? c : questions.length, 0, dq); }
        }
        if(!questions){ emit('set-fallback'); questions = await StenoDialog.pickQuestions(this.opt.fieldId, this.opt.count, this.opt.diff); }
      }
      else questions = await StenoDialog.pickQuestions(this.opt.fieldId, this.opt.count, this.opt.diff);
      if(!questions || !questions.length) throw new Error('질문을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시작해 주세요.');   // 2026-10-22v
      if(this.opt.extraQuestions && this.opt.extraQuestions.length){
        this.opt.extraQuestions.forEach((cq, idx)=>{ const at = Math.min(idx+1, questions.length); questions.splice(at, 0, cq); });
        questions = questions.slice(0, Math.max(this.opt.count, 1) + this.opt.extraQuestions.length);
        if(this.opt.replaceN){ let k = this.opt.replaceN;   // 2026-11-17 인바디 리포트 질문은 가운데 일반 질문과 바꿈 (첫 질문·마지막 질문은 그대로)
          for(let i = questions.length - 2; i >= 1 && k > 0; i--){ const x = questions[i]; if(!x.ib && !x.custom && !x.past && !x.co && !x.qb && !x.role && !x.mj){ questions.splice(i, 1); k--; } } }
      }
      // 2026-11-18e AI 관련 면접 질문: 3문항 이상이면 1개, 9문항 이상이면 2개를 가운데 일반 질문 자리에 넣음 (2문항·이어하기·복습·실전 세트 제외)
      if(!this.opt.script) try{ await Promise.race([AiTopic.load(), new Promise(r=>setTimeout(r, 2500))]); questions = AiTopic.mix(questions, this.opt); }catch(e){ console.warn('[AI 관련 질문]', e); }
      emit('questions', {list:questions, source:StenoDialog.lastSource});
      // 2026-11-12z7 인사말과 첫 질문 목소리를 미리 만들기 시작 (인사말이 나오는 동안 첫 질문이 준비됨). 둘 다 진행 면접관(첫째)이 말함
      try{ const p0 = IvPanel.people()[0], pid0 = p0 ? p0.id : null; const q0 = questions[(this.opt.resume && this.opt.resume.startIndex) || 0];
        const ph = IvPanel.people()[Imv.hostIdx()] || p0;
        if(!this.opt.resume && !greet.openUrl) StenoVoice.prefetch(greet.open, ph ? ph.id : pid0);
        if(q0 && !q0.audio_url) StenoVoice.prefetch(spokenOf(q0), pid0);
        // 2026-11-12z8 꼬리질문 전에 하는 받는 말을 면접관별로 미리 (첫 꼬리질문 때 목소리를 만드느라 기다리지 않게). 인사말·첫 질문을 먼저 만든 뒤 천천히
        if(StenoDialog.aiOn()) setTimeout(()=>{ try{ StenoVoice.warm(this.fillerLines('ko'), IvPanel.people().map(x=>x.id)); }catch(_){} }, 4000); }catch(_){}
      // 꼬리질문 배치 계획: followupTotal(면접 전체 최대)이 있으면 그 수만큼(최대-1 ~ 최대 사이 랜덤) 서로 다른 질문을 무작위로 골라 1개씩 붙임.
      // 없으면 예전 방식(질문마다 maxFollowups개). 어느 질문에 붙는지는 매번 달라져서 면접자가 패턴을 외울 수 없음.
      // 2026-11-05 면접 DB 4단계: 질문은행 면접은 꼬리질문을 면접 전체 1~3개만, 답변이 약한 질문에 (한 질문 최대 2개, 마무리 질문 제외)
      const dyn = this.opt.fuDynamic || null; let fuUsed = 0;
      // 2026-11-10 마무리 질문("마지막으로 하고 싶은 말"·"궁금한 점"·"덧붙이고 싶은 내용")은 어느 분야든 꼬리질문을 붙이지 않음 (예전에는 질문은행 면접만 알아봄)
      const CLOSING = /(마지막으로|하고\s*싶은\s*(말|말씀)|궁금한\s*점|덧붙이고\s*싶은|면접을\s*마치며)/;
      const isClosing = i=>{ const x = questions[i]; return !!x && (x.qtype === '마무리' || x.slot === 7 || CLOSING.test(String(x.q || x.spoken || ''))); };
      const eligible = i=>!!questions[i] && !isClosing(i);
      const shortFuAt = this.opt.fuShort ? questions.findIndex((_, i)=>!isClosing(i)) : -1;   // 2026-11-17 2문항(짧게): 꼬리질문은 첫 질문에 1개만
      this.stats.followupUsed = 0;
      const fuPlan = dyn ? null : (()=>{
        const total = Number.isFinite(this.opt.followupTotal) ? Math.max(0, this.opt.followupTotal|0) : null;
        if(total === null) return null;
        const n = Math.min(questions.length, total === 0 ? 0 : (total <= 1 ? total : total - Math.round(Math.random())));
        const idx = questions.map((_,i)=>i).filter(i=>!isClosing(i)); for(let i=idx.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [idx[i],idx[j]] = [idx[j],idx[i]]; }
        return new Set(idx.slice(0, n));
      })();
      this.stats.followupPlan = fuPlan ? fuPlan.size : null;
      // 실전 세트: 전체 시간은 면접관 인사부터 잼 (일시정지 시간 제외)
      const setOver = ()=> this.setEndsAt !== null && this.setLeftMs() <= 0;
      const rs = this.opt.resume || null;
      if(this.opt.setDurationMs && !this.aborted){ this.setEndsAt = Date.now() + (rs && rs.setLeftMs != null ? Math.max(60000, rs.setLeftMs) : this.opt.setDurationMs); this._setPauseBase = state.pausedMs || 0; }
      if(rs) await say('다시 이어서 진행하겠습니다. 다음 질문 드리겠습니다.');
      else { try{ const hk = Imv.hostIdx(); if(hk > 0) IvPanel.speak(hk, '시작 인사'); }catch(_){}   // 3명 사진에서는 왼쪽 자리 면접관이 시작 멘트
        await say(greet.open, 'interviewer', greet.openUrl); }
      for(let qi=(rs ? Math.min(rs.startIndex||0, questions.length) : 0); qi<questions.length && !this.aborted; qi++){
        if(setOver() && !this.setTimeUp && questions[qi].slot !== 7){
          // 15분 초과 → 남은 질문을 건너뛰고 "마지막 할 말"로
          this.setTimeUp = true; this.stats.setTimeUp = true;
          const ci = questions.findIndex((x,k)=>k>=qi && x.slot===7);
          emit('set-timeup', {});
          if(ci < 0){ questions.splice(qi); break; }
          questions.splice(qi, ci - qi);
          await say('정해진 면접 시간이 다 되어 마지막 질문을 드리겠습니다.');
          if(this.aborted) break;
        }
        const q = questions[qi]; this.stats.questions++;
        this._langOverride = null; this._langSwitch = false;   // 2026-11-05e '한국어로 답할게요'는 그 질문에만
        emit('question', {index:qi+1, total:questions.length, q});
        // 2026-11-12z7 이 질문을 말하고 학생이 답하는 동안 다음 질문을 그 질문을 할 면접관 목소리로 미리 만들어 둠 → '답변 완료' 뒤 바로 다음 질문
        try{ const nq = questions[qi + 1]; if(nq && !nq.audio_url && !this.aborted){ const pl = IvPanel.planNext(nq), pp = IvPanel.people()[pl ? pl.k : 0]; StenoVoice.prefetch(spokenOf(nq), pp ? pp.id : null); }
          else if(!nq && !this.aborted && !greet.closeUrl) StenoVoice.prefetch(greet.close, ((IvPanel.people()[Imv.hostIdx()] || {}).id) || IvVoice.speakerId()); }catch(_){}   // 마지막 질문이면 마무리 인사를 미리
        await say(spokenOf(q), 'interviewer', q.audio_url || null);
        let history = [], lastAsk = q.q;
        // 영어 질문은 꼬리질문도 영어로 (꼬리질문 문장이 한국어면 한국어로). 2026-11-05e 학생이 '한국어로 답할게요'를 누르면 그 질문은 한국어로 받아 적고 꼬리질문도 한국어로
        const langNow = ()=> this._langOverride || (q.lang === 'en' && !/[가-힣]/.test(lastAsk) ? 'en' : 'ko');
        const fuCap = this.opt.script ? (q.fu ? 1 : 0) : isClosing(qi) ? 0 : (this.opt.fuShort && !dyn) ? (qi === shortFuAt ? 1 : 0) : (this.opt.fuIbOnly && !dyn) ? ((questions[qi] && questions[qi].ib) ? 1 : 0) : dyn ? (eligible(qi) ? dyn.perQ : 0) : (fuPlan ? (fuPlan.has(qi) ? 1 : 0) : this.opt.maxFollowups);
        for(let f=0; f<=fuCap && !this.aborted; f++){
          this._curLimit = this.opt.realMode ? realLimitMs(f===0 ? q.q : lastAsk, f>0) : this.opt.maxAnswerMs;
          this._curLang = langNow() === 'en' ? 'en-US' : 'ko-KR';   // 2026-11-05 영어로 물으면 영어로 받아 적음
          // 이 답에 꼬리질문을 할지 (null = 하지 않음). 아래 실제 판단과 '미리 만들기'가 같은 규칙을 씀
          const decide = ans=>{
            if(f === fuCap) return null;          // 이 질문의 꼬리질문 한도 → 다음 질문
            if(setOver()) return null;            // 실전 세트 시간 초과 → 꼬리질문 없이 마지막 질문으로
            let force = false;
            if(dyn){
              if(fuUsed >= dyn.total) return null;
              let left = 0; for(let k = qi + 1; k < questions.length; k++) if(eligible(k)) left++;
              force = f === 0 && fuUsed < dyn.min && left === 0;   // 끝까지 한 번도 안 했으면 마지막 기회에 1개
              const weak = this.weakness(q, ans, f > 0, langNow());
              const need = f > 0 ? 0.75 : ((dyn.total - fuUsed) > left ? 0.35 : 0.55);   // 남은 질문보다 남은 꼬리질문이 많으면 문턱을 낮춤
              if(!force && weak < need) return null;
            }
            return { force };
          };
          const fuArgs = (ans, force)=>({ fieldId:this.opt.fieldId, question:lastAsk, answer:ans, reference:q.ref, history:history.slice(), pressure:this.opt.pressure, rootQuestion:q.q, followupsDone:f, qid:(q.id != null ? q.id : q.dbId), lang: langNow(), force, qbType: q.qtype || null, qbQid: (q.qb && q.qb.qid) || null, ib: q.ib || null, noRemember:true });
          // 2026-11-12z8 꼬리질문 미리 만들기: 학생이 말을 멈추고 0.9초 조용하면 그때까지의 답으로 AI 꼬리질문을 미리 만듦.
          //   '답변 완료' 때 답이 같으면 그대로 쓰고, 다시 말을 이어 가면 버리고 다시 멈출 때 새로 만듦. 꼬리질문이 먼저 나오고 학생이 아직 조용하면 그 목소리도 미리 만듦
          const spec = { text:null, p:null, force:false, n:0 };
          const specTick = (fuCap > f && !this.opt.script && StenoDialog.aiOn()) ? setInterval(()=>{
            try{
              if(this.aborted || this.paused || !StenoListener.active) return;
              const L = StenoListener; if(L.interim && L.interim.trim()) return;   // 아직 받아 적는 중
              const t = joinSpeech(L.transcript || '', '').trim(); if(!t || t === spec.text) return;
              if(Date.now() - Math.max(L.lastVoiceAt || 0, L.spokeAt || 0) < 900) return;
              if(spec.n >= 3) return;   // 한 답변에 미리 만들기는 3번까지 (말을 자주 멈추는 경우 비용 제한)
              const dec = decide(t); if(!dec) return;
              spec.n++; spec.text = t; spec.force = dec.force; this.stats.fuSpec = (this.stats.fuSpec || 0) + 1;
              const my = spec.p = StenoDialog.followup(fuArgs(t, dec.force));
              my.then(fu=>{ try{
                if(spec.p !== my || !fu || this.aborted || !StenoListener.active) return;
                if(joinSpeech(StenoListener.transcript || '', StenoListener.interim || '').trim() !== spec.text) return;
                if(dyn && fu.intent === 'next' && !spec.force) return;   // 꼬리질문을 하지 않을 답이면 목소리는 만들지 않음
                const nf = IvPanel.nextFu(), pp = IvPanel.people()[nf ? nf.k : 0]; StenoVoice.prefetch(fu.followup, pp ? pp.id : null, 'followup');
              }catch(_){} }, ()=>{});
            }catch(_){}
          }, 300) : null;
          const r = await listen();
          if(specTick) clearInterval(specTick);
          if(this.aborted){
            // 답변 도중 종료 → 지금까지 인식된 말이 있으면 답변으로 남겨 결과에 반영
            const partial = (r && r.text || '').trim();
            if(partial){ this._log('candidate', partial); this.stats.answers++; emit('answer', {text:partial, reason:'aborted', durMs:r.durMs, timing:r.timing, audioParts:r.audioParts||[]}); }
            break;
          }
          const answer = (r.text||'').trim();
          if(!answer && this.opt.realMode && (r.reason==='no-speech' || r.reason==='max')){
            // 실전 모드: 10초 동안 말이 없으면 다시 묻지 않고 다음 질문으로
            this._log('candidate','(답변 없음 · 10초 침묵)'); emit('skipped', {realTimeout:true});
            await say('답변이 없으시면 다음 질문으로 넘어가겠습니다.');
            break;
          }
          if(!answer){
            if(r.reason==='no-speech'){
              await say('답변이 들리지 않았습니다. 다시 한 번 말씀해 주시겠어요?');
              let r2 = await listen();
              if(this.aborted) break;
              // 두 번 연속 들리지 않으면 마이크 문제일 수 있으니 직접 입력 기회를 줌 (비워 두고 제출하면 이 질문은 건너뜀)
              if(!(r2.text||'').trim() && r2.reason==='no-speech'){ r2 = await typedOnce('no-speech'); if(this.aborted) break; }
              if(!(r2.text||'').trim()){ this._log('candidate','(답변 없음)'); emit('skipped'); break; }
              r.text = r2.text; r.reason = r2.reason; r.durMs = r2.durMs; r.timing = r2.timing; r.audioParts = r2.audioParts || [];
            }
            else if(r.reason==='typed'){ this._log('candidate','(답변 없음)'); emit('skipped'); break; }   // 직접 입력에서 빈 채로 제출 = 건너뛰기
            else if(r.reason==='manual' && (r.heardMs||0) >= 400){
              // 2026-12-02 목소리가 0.4초 넘게 또렷이 들렸는데 글자가 하나도 안 왔으면(인식 실패) 건너뛰지 않고 이번 답변만 직접 입력 (비워 두고 제출하면 건너뜀)
              const r2 = await typedOnce('heard'); if(this.aborted) break;
              if(!(r2.text||'').trim()){ this._log('candidate','(답변 없음)'); emit('skipped'); break; }
              r.text = r2.text; r.reason = r2.reason; r.durMs = r2.durMs; r.timing = r2.timing || r.timing;
            }
            else if(r.reason==='manual'){ this._log('candidate','(답변 없음)'); emit('skipped'); break; }  // 말하지 않고 "답변 완료" = 건너뛰기
            else break;
          }
          const ans = (r.text||'').trim(); this._log('candidate', ans); this.stats.answers++;
          emit('answer', {text:ans, reason:r.reason, durMs:r.durMs, timing:r.timing, audioParts:r.audioParts||[], limitMs: this.opt.realMode ? this._curLimit : null});
          history.push({role:'candidate', text:ans});
          if(this.opt.realMode && r.reason==='max' && !this.aborted) await say('네, 시간 관계상 여기까지 듣겠습니다.');
          const dec = decide(ans); if(!dec) break;
          const force = dec.force;
          emit('thinking');
          const fuLang = langNow();
          // 2026-11-05e AI가 꼬리질문을 만드는 동안(4~5초) 면접관이 먼저 "네, 잘 들었습니다." 하고 받아 줌 — 기다리는 침묵이 줄어듦 (대화 기록에는 남기지 않음)
          const filler = this.opt.script ? Promise.resolve() : this.filler(fuLang);   // 2026-11-23d 대본 시연은 받는 말 없이 바로 대본 꼬리질문
          // 미리 만든 꼬리질문이 같은 답으로 만든 것이면 그대로 씀 (2026-11-12z8)
          const reuse = spec.p && spec.text === ans && spec.force === force;
          if(reuse) this.stats.fuSpecHit = (this.stats.fuSpecHit || 0) + 1;
          const fu = await Promise.race([
            this.opt.script ? Promise.resolve({ followup: q.fu, source: 'script' }) : reuse ? spec.p : StenoDialog.followup(Object.assign(fuArgs(ans, force), { history:history.slice(0,-1), lang: fuLang })),
            abortPromise,   // 생성 중 "면접 종료"를 누르면 기다리지 않고 바로 빠져나감
          ]);
          if(fu && fu.source === 'llm') StenoDialog.rememberFollowup(fu.followup);
          // 2026-11-12z8 꼬리질문 글이 오면 받는 말이 끝나기를 기다리지 않고 바로 목소리를 만들기 시작 (끝소리 검사 없이 빨리)
          if(fu && !this.aborted && !(dyn && fu.intent === 'next' && !force)){ try{ const nf = IvPanel.nextFu(), pp = IvPanel.people()[nf ? nf.k : 0]; StenoVoice.prefetch(fu.followup, pp ? pp.id : null, 'followup', true); }catch(_){} }
          await Promise.race([filler, abortPromise]);
          if(this.aborted || !fu) break;
          if(dyn){
            if(fu.intent === 'next' && !force) break;          // AI가 충분하다고 보면 묻지 않고 다음 질문으로
            fuUsed++; this.stats.followupUsed = fuUsed;
          }
          this.stats.followups++; if(fu.source==='llm') this.stats.llm++; else this.stats.mock++;
          emit('followup', fu);
          history.push({role:'interviewer', text:fu.followup});
          lastAsk = fu.followup;
          this._fuSpeaking = true;
          try{ await say(fu.followup, (fu.source==='llm' || fu.source==='script') ? 'interviewer' : 'interviewer-mock', fu.audio_url || null); }finally{ this._fuSpeaking = false; }
          if(fu.intent === 'next') break;                    // AI가 "다음 질문으로" 판단
        }
      }
      if(!this.aborted){ emit('closing'); try{ if(IvPanel.people().length > 1) IvPanel.speak(Imv.hostIdx(), '마무리 인사'); }catch(_){}   // 2026-11-23i 마무리 인사 알림   // 2026-11-17 끝 멘트는 시작 멘트와 같은 면접관이 말함
        await say(greet.close, 'interviewer', greet.closeUrl); }
    }catch(e){ console.error('[StenoLoop]', e); emit('error',{message:e.message||String(e)}); }
    this.running = false; this.stats.endedAt = Date.now();
    emit(this.aborted ? 'aborted' : 'done', {transcript:this.transcript, stats:this.stats});
    return this.transcript;
  },
  _log(role, text){ this.transcript.push({role, text, at:Date.now()}); },
  /** 2026-11-05e 꼬리질문을 기다리는 동안 하는 짧은 받는 말. AI 꼬리질문을 쓸 때만, 면접관 목소리로 (기록에는 안 남김) */
  fillerLines(lang){ const hard = this.opt.pressure === 'hard'; return lang === 'en' ? ['I see.', 'Okay, thank you.', 'Thank you.'] : hard ? ['네.', '알겠습니다.'] : ['네, 잘 들었습니다.', '네, 알겠습니다.', '네, 말씀 감사합니다.']; },
  filler(lang){
    try{
      if(this.aborted || this.paused) return Promise.resolve();
      if(!(STEP1.useLlmFollowup && AiSwitch.on('ai_followup') && AiQuota.canUse())) return Promise.resolve();
      const L = this.fillerLines(lang);
      let t = L[Math.floor(Math.random() * L.length)];
      if(t === this._lastFiller) t = L[(L.indexOf(t) + 1) % L.length];
      this._lastFiller = t;
      return new Promise(res=>{ const done = ()=>{ clearTimeout(to); res(); }; const to = setTimeout(res, 6000); StenoVoice.speak(t, done); });
    }catch(_){ return Promise.resolve(); }
  },
  /** 2026-11-05e 영어 질문에 '한국어로 답할게요' — 'ko'면 이 질문은 한국어로 받아 적음, null이면 원래대로. 듣는 중이면 들은 말은 두고 새 말로 이어서 들음 */
  setAnswerLang(l){
    this._langOverride = l === 'ko' ? 'ko' : null;
    if(!this.running) return;
    const next = this._langOverride === 'ko' ? 'ko-KR' : 'en-US';
    if(this._curLang === next) return;
    this._curLang = next;
    if(StenoListener.active && !this.paused){ this._langSwitch = true; StenoListener.stop('restart'); }
  },
  /** 2026-11-05 답변이 얼마나 부족한지 0~1 (꼬리질문을 붙일 곳을 고를 때). 한국어 답변은 6축 채점, 영어 답변은 길이로 */
  weakness(q, ans, isFu, lang){
    const t = String(ans || '').trim();
    if(lang === 'en'){ const w = t.split(/\s+/).filter(Boolean).length; return w < 12 ? 0.85 : w < 30 ? 0.5 : 0.3; }
    if(t.replace(/\s/g, '').length < 40) return 0.9;
    try{ const rb = Rubric.evaluate({ q: q.q, ref: q.ref || null, followup: !!isFu, fieldId: this.opt.fieldId }, t, null); if(rb && !rb.empty) return Math.max(0, Math.min(1, (78 - rb.total) / 35)); }catch(_){}
    return t.length < 120 ? 0.6 : 0.3;
  },
  /** 실전 세트 남은 시간(ms). 일시정지한 시간은 빼고 계산. 세트가 아니면 null */
  setLeftMs(){
    if(this.setEndsAt === null || this.setEndsAt === undefined) return null;
    let paused = (state.pausedMs || 0) - (this._setPauseBase || 0);
    if(state.dialogPaused && state.pauseStartedAt) paused += Date.now() - state.pauseStartedAt;
    return this.setEndsAt + paused - Date.now();
  },
  /** 2026-11-12 '답변 시작하기' (opt.manualStart일 때 'await-start' 뒤 화면에서 호출) */
  beginAnswer(){ const g = this._startGate; if(!this.running || !g || this.paused) return false; this._startGate = null; g(); return true; },
  awaitingStart(){ return !!(this.running && this._startGate); },
  /** 직접 입력 답변 제출: 'listen-typed' 이벤트 뒤 화면에서 호출. 빈 문자열이면 해당 질문 건너뛰기 */
  submitAnswer(text){
    if(!this.running || !this.typedWait) return false;
    this.typedWait = false; this._startListen = null;
    const l = this._pendingListen; this._pendingListen = null;
    if(l) l({ text:(text||'').trim(), reason:'typed', durMs:0, timing:null });
    return true;
  },
  /** 면접자 마이크 켜기/끄기. 끄면 듣던 답변을 멈추고 직접 입력으로, 켜면(직접 입력 대기 중이면) 입력해 둔 글 뒤에 이어서 듣기 */
  setMic(on, typedSoFar){
    this.micEnabled = !!on;
    if(!this.running) return;
    if(!on){ if(StenoListener.active) StenoListener.stop('mic-off'); return; }
    if(this.typedWait && this._typedWhy==='mic-off' && this._startListen && !this.typedMode){
      this.typedWait = false;
      const t = (typedSoFar||'').trim(); this._lastPartial = t ? { text:t, reason:'typed', durMs:0, timing:null } : null;
      this._emit && this._emit('listening');
      this._startListen();
    }
  },
  /** 일시 정지: "면접 종료" 확인창이 뜰 때. 말하기·듣기를 멈추고 루프는 그 자리에서 대기 */
  pause(){
    if(!this.running || this.paused) return;
    this.paused = true;
    StenoVoice.stop();                                   // 읽던 문장은 취소하면 처음부터 다시 읽음
    const s = this._pendingSay; this._pendingSay = null; if(s) s();   // 브라우저가 취소 이벤트를 안 주더라도 확실히 멈춤
    if(StenoListener.active){ this._pauseStop = true; StenoListener.stop('restart'); } // 듣던 답변은 부분 저장 후 취소하면 이어서 들음
  },
  /** 확인창에서 "취소": 멈췄던 지점부터 이어서 진행 */
  resume(){
    if(!this.running || !this.paused) return;
    this.paused = false;
    const r = this._onResume; this._onResume = null; if(r) r();          // 말하기·듣기 시작 대기 중이던 곳 재개
    const l = this._resumeListen; this._resumeListen = null; if(l) l();  // 듣던 중이었다면 다시 듣기
  },
  /** 면접 종료: 어떤 단계에서 멈춰 있어도(말하는 중·듣는 중·확인창·꼬리질문 생성 중) 즉시 루프를 끝내고 'aborted' 이벤트를 냅니다 */
  stop(){
    if(!this.running) return;
    this.aborted = true; this.paused = false; this.typedWait = false;
    // 확인창 때문에 waitIfPaused()에서 멈춰 있던 say()/listen()을 깨움 (aborted라서 곧바로 빠져나감)
    const r = this._onResume; this._onResume = null; if(r) r();
    this._resumeListen = null; this._startListen = null;
    StenoVoice.stop();
    if(StenoListener.active) StenoListener.stop('restart');   // 활성 상태면 onEnd → listen() 약속이 바로 끝남
    // 이미 멈춰 있던(확인창) 약속들도 직접 끝내 줌 — 예전에는 여기서 멈춰 종료 버튼이 먹지 않았음
    const s = this._pendingSay; this._pendingSay = null; if(s) s();
    const l = this._pendingListen; this._pendingListen = null;
    if(l){ const p = this._lastPartial; this._lastPartial = null; l(p ? Object.assign({}, p, {reason:'aborted'}) : {text:'', reason:'aborted'}); }
    if(this._abortResolve){ this._abortResolve(null); this._abortResolve = null; }
  },
};

