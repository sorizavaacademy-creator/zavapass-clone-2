// ZAVAPASS 앱 코드 14/17 — 기업·직무 맞춤 면접 · 관리자: 질문 음성·크레딧·AI 스위치·테스트 화면·CSV·수강생 상세·관리자 지정
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- 2026-11-05 면접 DB 3단계: 기업·직무 맞춤 면접 8문항 (질문은행) ----------------
   대기업·중견기업 / 공공기관·공기업 분야의 기업·직무 맞춤 면접은 서버 함수 pick-questions가 질문은행에서 8문항을 뽑고
   AI가 다듬은 문장만 받아 옴 (원문은 화면에 오지 않음). 면접 준비 창을 마칠 때 미리 뽑아 두고, 면접 시작 때 씀
   순서: 자기소개 → 지원동기 → 경험·역량 2 → 인성·가치관(영어를 고르면 영어) → 직무·전공지식 → 기업·산업(기업이 없으면 직무·전공지식) → 마무리 */
const QB_JOBS = ['기획/경영','생산/제조','엔지니어링','개발','연구개발','생산관리/품질관리','영업/제휴','금융/재무','서비스/고객지원','마케팅/시장조사','인사/총무','유통/무역','디자인','데이터','미디어/홍보','전문직','특수계층/공공','교육','법률/법무','의약','공채','기타'];
const QBank = {
  FIELDS: { corp:'대기업', pubcorp:'공기업', medical:'병원' },   // 2026-11-09 병원·의료 (대학 추가 데이터)
  _p: null,
  applies(fieldId){ return !!this.FIELDS[fieldId]; },
  /** 목표 직무 글로 직종을 짐작 (학생이 바꿀 수 있음) */
  guessJob(role){   // 2026-11-05j 회사 채용 직무 이름(영어·줄임말·여러 직무 함께)도 맞게 짐작
    const r = String(role || '').trim();
    // 이름에 '개발'·'데이터'가 들어가도 다른 직종인 것 (글 전체로 먼저 확인)
    const X = [[/사업개발|상품개발|부동산개발/, '기획/경영'], [/구매개발/, '유통/무역'], [/데이터센터/, '엔지니어링'], [/HRD/i, '인사/총무']];
    // 영어 줄임말은 단어 단위로만 봄 (Retail 안의 ai 같은 잘못 짚기 막기)
    const M = [[/간호|방사선|임상병리|물리치료|작업치료|언어재활|언어치료|청능|청각|치료사|의료기사|의무기록|보험심사|약사|보건교사/, '의약'], [/사회복지/, '서비스/고객지원'],   // 2026-11-09 병원·의료
      [/연구|R&D|R&I|Research/i, '연구개발'],
      [/데이터|\bData\b|분석|Analytics|통계|\bAI\b|인공지능|머신러닝/i, '데이터'],
      [/영업|세일즈|Sales|제휴|Trading|트레이딩|딜러|\bB2[BC]\b|컨설팅|Wholesale|리테일|Retail/i, '영업/제휴'],
      [/개발|Develop|Programm|프로그래|소프트웨어|\bS\/?W\b|\bIT\b|\bICT\b|전산|클라우드|Cloud|플랫폼|서버|Backend|Android|Engineer\b|정보보안|정보보호|사이버|정보통신|\bTech\b|테크|웹|앱/i, '개발'],
      [/품질|\bQA\b|생산관리|공정관리|안전|\bEHS\b|\bSHE\b|환경/i, '생산관리/품질관리'],
      [/생산|제조/, '생산/제조'],
      [/설비|전기|기계|전자|엔지니어|Engineering|시공|토목|건축|건설|플랜트|기술|설계|회로|공정|반도체|\bHW\b|로봇|통신|Infra|인프라|항공|선박|함정/i, '엔지니어링'],
      [/마케팅|마케터|Marketing|시장조사|브랜드|Brand|광고|상품기획/i, '마케팅/시장조사'],
      [/인사|총무|노무|\bHR\b|Staff|스태프|스탭/i, '인사/총무'],
      [/재무|재경|회계|금융|은행|행원|증권|보험|세무|자금|\bIB\b|\bPB\b|\bWM\b|\bPF\b|\bIR\b|S&T|운용|자산|투자|계리|리스크|퇴직연금|U\/W|Finance/i, '금융/재무'],
      [/디지털|Digital|\b[ADR]X\b/i, '개발'],
      [/디자인|Design/i, '디자인'],
      [/홍보|미디어|콘텐츠|\bPR\b|방송|편성|\bPD\b|Communication/i, '미디어/홍보'],
      [/고객|서비스|Service|상담|\bCS\b|승무|객실|안내|호텔/i, '서비스/고객지원'],
      [/유통|무역|물류|구매|\bMD\b|\bSCM\b|해운|커머스|편의점|백화점/i, '유통/무역'],
      [/법무|법률|변호사|Legal/i, '법률/법무'],
      [/간호|약사|의료|보건|임상|제약|바이오|신약|수의/, '의약'],
      [/교육|강사|교사/, '교육'],
      [/기획|경영|전략|Strategy|사무|행정|관리|사업|Business|\bBiz\b|Corporate/i, '기획/경영']];
    for(const [re, j] of X) if(re.test(r)) return j;
    // 여러 직무가 같이 적힌 공고("회로개발·S/W개발·해외영업")는 맨 앞 직무로 먼저 짐작, 못 찾으면 글 전체로
    const first = r.split(/\s*[,·]\s*|\s+[\/-]\s+/)[0];
    for(const t of [first, r]) for(const [re, j] of M) if(re.test(t)) return j;
    return '기획/경영';
  },
  /** 지금 시작하는 면접이 질문은행을 쓰는지 */
  on(){ const c = state.flowCtx; return !!(c && c.purpose === 'job' && c.qbank && c.job && state.selectedField && state.selectedField.id === c.job.field); },
  async pick(ctx){
    const call = sb.functions.invoke('pick-questions', { body: { talent_id: ctx.talentId || undefined, company_name: ctx.companyName || undefined, grp: ctx.grp, job: ctx.job, role: ctx.role || undefined, english: !!ctx.eng } });
    const { data, error } = await Promise.race([call, new Promise((_, rej)=>setTimeout(()=>rej(new Error('면접 질문 준비가 늦어요')), 50000))]);
    if(error){ let m = error.message || String(error); try{ const b = await error.context.json(); m = b.message || b.error || m; }catch(_){} throw new Error(m); }
    return data;
  },
  /** 면접 준비 창을 마칠 때 미리 뽑기 (장치 점검하는 동안 AI가 질문을 다듬음) */
  ctxKey(ctx){ const c = ctx || {}; return JSON.stringify([c.talentId || null, c.companyName || null, c.grp || null, c.job || null, c.role || null, !!c.eng]); },   // 2026-11-11 뽑기에 쓰는 값만 비교
  prefetch(ctx){ const key = this.ctxKey(ctx); if(this._p && this._p.key === key) return this._p.p; this._p = { key, p: this.pick(ctx).catch(e=>({ error: e.message || String(e) })) }; return this._p.p; },
  /** 면접 시작 때: 미리 뽑아 둔 것을 한 번만 쓰고, 없으면 새로 뽑음. 못 받으면 null (→ 예전 방식으로 진행) */
  async questions(ctx, fieldId){
    let e = this._p; this._p = null;
    if(!e || e.key !== this.ctxKey(ctx)) e = { p: this.pick(ctx).catch(err=>({ error: err.message || String(err) })) };
    const data = await e.p;
    const items = data && Array.isArray(data.items) ? data.items : [];
    if(!items.some(it=>it.text)){ console.warn('[면접 DB 질문 못 받음]', data && data.error); showToast('기업 면접 질문을 불러오지 못해 기본 질문으로 진행해요. ' + ((data && data.error) || ''), 'info'); return null; }
    await UnivRecent.sync();   // 2026-12-02 빈 칸을 채울 때 다른 기기에서 본 면접 기록도 피함
    const fb = this.fallback(fieldId), co = data.company;
    state.qbPick = { id: data.pick_id, ver: data.ver, company: co, grp: data.grp, job: data.job };
    const out = items.map(it=>it.text
      ? { q: it.text, spoken: it.text, ref: '', diff: '중', qtype: it.qtype, lang: it.lang === 'en' ? 'en' : 'ko', qb: { qid: it.qid, tier: it.tier, pick: data.pick_id, company: co ? co.name : '', grp: data.grp || '' } }
      : fb(it.qtype));
    this.withMajor(out);
    try{ UnivRecent.add(out.filter(x=>!x.qb && x.univ).map(x=>x.q)); }catch(_){}
    return out;
  },
  /** 2026-12-02 전공 반영: 직무·전공지식 칸이 2개인 면접(회사를 고르지 않음)에 학생 전공의 '전공을 일에 쓰는' 질문이 없으면 뒤 칸 하나를 그 질문으로.
   *  최근 면접 6개 질문 안에 낸 적이 있으면 바꾸지 않음 (같은 질문 반복 막기) */
  withMajor(out){
    try{
      const fc = state.flowCtx, mg = fc && fc.major && fc.major.dept ? univMajorGroup(fc.major.dept) : null;
      const w = mg && mg.qs.find(x=>x.w); if(!w || out.some(x=>x.mj || x.q === w.q)) return out;
      if(UnivRecent.list().slice(0, 6).includes(w.q)) return out;
      const idx = out.map((x, i)=>x.qtype === '직무·전공지식' ? i : -1).filter(i=>i >= 0);
      if(idx.length < 2) return out;
      const i = idx[idx.length - 1];
      out[i] = { q: w.q, ref: '', diff: w.d, qtype: '직무·전공지식', univ: true, mj: true };
    }catch(_){}
    return out;
  },
  /** 영어 칸을 AI가 다듬지 못했을 때 (예전엔 한국어 질문이 '영어' 칸으로 나갔음) */
  EN_FALLBACK: ['Why did you choose this field, and what would you like to do in this job?', 'Could you tell us about a class project that you are proud of, and what you did in it?',
    'What is one strength that would help you in this job? Please give an example.', 'How do you usually handle it when you have many tasks at the same time?'],
  /** AI가 다듬지 못한 칸은 대학 기본 질문으로 (질문은행 원문은 쓰지 않음)
   *  2026-12-02 칸 종류에 맞춰 고름: 예전엔 칸 종류를 보지 않고 목록 맨 앞부터 꺼내 '지원동기'·'경험·역량' 칸에도 직군 상황 질문이 들어가고,
   *  직군 질문이 4개까지 몰렸으며, 최근 면접에 낸 질문도 다시 냈음 · 직군 질문은 2개까지 · 최근에 낸 질문은 뒤로 (점검 scripts/tests/test_qbank_fallback.js) */
  fallback(fieldId){
    const used = new Set(); let pool = [], roles = 0;
    try{ pool = buildQuestionPool(FIELDS.find(f=>f.id === fieldId) || FIELDS[0], '중').filter(x=>x && x.q); }catch(_){}
    let seen = []; try{ seen = UnivRecent.list(); }catch(_){}
    pool = pool.map((x, i)=>({ x, i, s: seen.indexOf(x.q) })).sort((a, b)=>((a.s < 0) !== (b.s < 0)) ? (a.s < 0 ? -1 : 1) : (a.s < 0 ? a.i - b.i : b.s - a.s)).map(o=>o.x);
    const tOf = x=>{ try{ return Rubric.detectType(x.q); }catch(_){ return 'general'; } };
    const plain = x=>!x.role && !x.mj;
    const WANT = {
      '지원동기': [x=>plain(x) && /^(motive|plan)$/.test(tOf(x))],
      '기업·산업': [x=>plain(x) && /(기관|회사|기업|병원|산업|공공)/.test(x.q) && !/^(experience)$/.test(tOf(x)), x=>plain(x) && /^(motive|plan)$/.test(tOf(x))],
      '경험·역량': [x=>plain(x) && tOf(x) === 'experience'],
      '인성·가치관': [x=>plain(x) && /^(personality|value)$/.test(tOf(x))],
      '직무·전공지식': [x=>x.role && roles < 2, x=>x.mj, x=>plain(x) && /^(knowledge|method|situation)$/.test(tOf(x))],
    };
    const take = pred=>{ const x = pool.find(y=>!used.has(y.q) && pred(y)); if(x){ used.add(x.q); if(x.role) roles++; } return x; };
    return qtype=>{
      if(qtype === '자기소개') return { q: UNIV_QA.first.q, ref: '', diff: '하', qtype };
      if(qtype === '마무리') return { q: UNIV_QA.last.q, ref: '', diff: '하', qtype };
      if(qtype === '영어'){ const e = this.EN_FALLBACK.find(q=>!used.has(q)) || this.EN_FALLBACK[0]; used.add(e); return { q: e, spoken: e, ref: '', diff: '중', qtype, lang: 'en' }; }
      for(const p of (WANT[qtype] || [])){ const x = take(p); if(x) return Object.assign({}, x, { qtype }); }
      const x = take(y=>plain(y)) || take(y=>!y.role || roles < 2) || { q: '지원하신 직무와 관련해 가장 자신 있는 경험을 말씀해 주세요.', ref: '' };
      return Object.assign({}, x, { qtype });
    };
  },
  /** 면접 준비 창 '맞춤 준비' 칸: 직종 고르기 + 영어 질문 */
  prepHtml(j){
    if(!this.applies(j.field)) return `<div class="fl-f wide fl-qb off" id="fl-qb">
      <p class="fl-qb-off"><b>직종 고르기 · 영어 질문 1개 넣기</b>는 예상 질문(8문항)을 쓰는 <b>대기업·중견기업</b>, <b>공공기관·공기업</b>, <b>병원·의료</b> 분야에서 쓸 수 있어요. 지금 고른 분야는 지금까지처럼 분야별 기본 질문으로 진행해요.</p>
      <div class="fl-qb-go"><button type="button" class="btn btn-outline" data-qbfield="corp">대기업·중견기업으로 바꾸기</button><button type="button" class="btn btn-outline" data-qbfield="pubcorp">공공기관·공기업으로 바꾸기</button></div></div>`;
    const cur = j.jobcat || this.guessJob(j.role);
    return `<div class="fl-f wide fl-qb" id="fl-qb">
      <div class="fl-qb-row"><label for="fl-jobcat" class="fl-lbl">직종</label>
        <select id="fl-jobcat">${QB_JOBS.map(x=>`<option value="${escapeHtml(x)}" ${x === cur ? 'selected' : ''}>${escapeHtml(x)}</option>`).join('')}</select>
        <span class="fl-sub" id="fl-jobcat-hint">${j.jobPicked ? '직접 고른 직종으로 질문을 골라요' : '목표 직무에 맞춰 골라 두었어요. 바꿔도 돼요'}</span></div>
      <label class="fl-eng"><input type="checkbox" id="fl-eng" ${j.eng ? 'checked' : ''}><span><b>영어 질문 1개 넣기</b><small>실제 면접처럼 영어로 묻는 질문이 1개 나와요. 그 질문은 영어로 답하고, 음성 인식도 영어로 바뀌어요.</small></span></label>
      <p class="fl-qb-note"><b>질문 8개</b> · 자기소개 → 지원동기 → 경험·역량 2 → ${j.eng ? '영어' : '인성·가치관'} → 직무·전공지식 → ${j.companyId ? '기업·산업' : '직무·전공지식'} → 마무리. 예상 질문을 AI가 자연스럽게 다듬어서 물어요.</p>
    </div>`;
  },
  bindPrep(s){
    document.querySelectorAll('[data-qbfield]').forEach(b=>b.onclick = ()=>{ const f = document.querySelector(`.fl-field[data-field="${b.dataset.qbfield}"]`); if(f) f.click(); setTimeout(()=>{ const q = document.getElementById('fl-qb'); if(q) q.scrollIntoView({ block:'center', behavior:'smooth' }); }, 60); });
    const sel = document.getElementById('fl-jobcat'), eng = document.getElementById('fl-eng'), hint = document.getElementById('fl-jobcat-hint');
    if(sel) sel.onchange = ()=>{ s.job.jobcat = sel.value; s.job.jobPicked = true; if(hint) hint.textContent = '직접 고른 직종으로 질문을 골라요'; };
    if(eng) eng.onchange = ()=>{ s.job.eng = eng.checked; const n = document.querySelector('#fl-qb .fl-qb-note'); if(n) n.outerHTML = (this.prepHtml(s.job).match(/<p class="fl-qb-note">[\s\S]*?<\/p>/) || [''])[0]; };
    const role = document.getElementById('fl-role');
    if(role && sel) role.addEventListener('input', ()=>{ if(!s.job.jobPicked){ s.job.jobcat = this.guessJob(role.value); sel.value = s.job.jobcat; } });
  },
};
const VoiceSet = {
  voices:null, loading:false, err:'', g:'', age:'', q:'', shown:40, cache:new Map(), used:0, _seq:0, _sample:null,
  ui(){ return state.ttsEngineUI || (state.ttsEngineUI = { provider:'typecast', tc:null }); },
  st(html){ const el = document.getElementById('tts-status'); if(el) el.innerHTML = html; },
  sig(st){ return ttsUsesTypecast(st) ? ['tc', st.tc.voice_id, st.tc.tempo, st.tc.pitch, st.tc.emotion].join(':') : ['oa', st.voice, st.model, st.speed, st.preset, st.custom].join(':'); },
  descOf(v){ const g = /^f/i.test(v.gender) ? '여성' : /^m/i.test(v.gender) ? '남성' : ''; return [g, TC_AGE[v.age] || v.age || ''].filter(Boolean).join(' · '); },

  /* ---- 화면 그리기 ---- */
  paint(){
    const e = this.ui(); const tc = e.provider === 'typecast';
    document.querySelectorAll('#vs-engines .vs-eng').forEach(b=>{ const on = b.dataset.v === e.provider; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const ptc = document.getElementById('vs-panel-tc'), poa = document.getElementById('vs-panel-oa'), oa = document.getElementById('vs-oa'), adv = document.getElementById('vs-adv-oa');
    if(ptc) ptc.hidden = !tc; if(poa) poa.hidden = tc;
    if(oa){ const home = tc ? adv : poa; if(home && oa.parentNode !== home) home.appendChild(oa); }   // OpenAI 설정: 타입캐스트면 '고급 설정 → 대신 읽기용'으로
    const aw = document.getElementById('vs-adv-oa-wrap'); if(aw) aw.hidden = true;   // 2026-11-03n OpenAI 대신 읽기 없음
    const asum = document.getElementById('vs-adv-oa-sum'); if(asum) asum.hidden = true;
    if(tc && !this.voices && !this.loading && !this.err) this.load();
    this.renderList(); this.paintPick(); this.paintNow(); this.cost();
  },
  paintNow(){
    const st = loadTtsSettings(); const isTc = ttsUsesTypecast(st);
    const n = document.getElementById('vs-now-name'), m = document.getElementById('vs-now-meta'), b = document.getElementById('vs-now-badge');
    if(n) n.textContent = isTc ? (st.tc.name || st.tc.voice_id) : st.voice;
    if(b){ b.textContent = isTc ? '타입캐스트' : 'OpenAI'; b.className = 'vs-badge ' + (isTc ? 'tc' : 'oa'); }
    const instr = st.model === 'gpt-4o-mini-tts' ? (st.preset === 'custom' ? '직접 입력 말투' : ((TTS_INSTRUCTION_PRESETS[st.preset] || {}).label || '')) : '';
    if(m) m.textContent = isTc ? [st.tc.desc, '속도 ' + (st.tc.tempo || 1) + '배', TC_EMO[st.tc.emotion] || st.tc.emotion].filter(Boolean).join(' · ') : [st.model, '속도 ' + st.speed + '배', instr].filter(Boolean).join(' · ');
    // 저장 버튼: 바꾼 게 있을 때만
    const e = this.ui(), cur = ttsReadUI(); const needPick = e.provider === 'typecast' && !(e.tc && e.tc.voice_id);
    const dirty = !needPick && this.sig(cur) !== this.sig(st);
    const sv = document.getElementById('vs-save'), hint = document.getElementById('vs-save-hint');
    if(sv){ sv.disabled = !dirty; sv.textContent = dirty ? `${ttsUsesTypecast(cur) ? (cur.tc.name || '고른') : 'OpenAI ' + cur.voice} 목소리로 저장하기` : '이 목소리로 저장하기'; }
    if(hint){ hint.className = 'vs-save-hint' + (dirty ? ' warn' : ''); hint.textContent = needPick ? '2단계에서 목소리를 골라 주세요.' : dirty ? '아직 저장 전이에요. 저장해야 면접에 쓰여요.' : '지금 면접에 쓰는 목소리와 같아요.'; }
    const pb = document.getElementById('tts-play-btn');
    if(pb) pb.textContent = '▶ ' + (e.provider === 'typecast' ? (e.tc && e.tc.voice_id ? `${e.tc.name || ''} 목소리로 듣기` : '고른 목소리로 듣기') : 'OpenAI 목소리로 듣기');
  },

  /* ---- 1단계 ---- */
  setEngine(v){ this.ui().provider = 'typecast'; this.stop(); this.paint(); },   // 2026-11-03n 타입캐스트만

  /* ---- 2단계: 타입캐스트 목록 ---- */
  need(on){ const el = document.getElementById('tc-need'); if(el) el.hidden = !on; ['vs-toolbar','vs-list','vs-list-note'].forEach(id=>{ const x = document.getElementById(id); if(x) x.hidden = on; }); },
  async load(){
    this.loading = true; this.err = ''; this.need(false); this.renderList();
    try{ const res = await tcFetch({ action:'voices' }); const d = await res.json(); this.voices = (d.voices || []).filter(v=>v.voice_id); }
    catch(e){ this.voices = null; if(e.code === 'no_key') this.need(true); else this.err = e.message || String(e); }
    finally{ this.loading = false; this.renderList(); this.paintPick(); }
  },
  setG(g){ this.g = g; this.shown = 40; document.querySelectorAll('#tc-chips button').forEach(b=>b.classList.toggle('on', b.dataset.g === g)); this.renderList(); },
  setAge(a){ this.age = a; this.shown = 40; this.renderList(); },
  setQ(q){ this.q = String(q || '').trim().toLowerCase(); this.shown = 40; this.renderList(); },
  more(){ this.shown += 40; this.renderList(); },
  filtered(){ return (this.voices || []).filter(v=>(!this.g || String(v.gender).toLowerCase() === this.g) && (!this.age || v.age === this.age) && (!this.q || String(v.name).toLowerCase().includes(this.q) || String(v.voice_id).toLowerCase().includes(this.q))); },
  renderList(){
    const box = document.getElementById('vs-list'); if(!box) return; const cnt = document.getElementById('tc-count');
    if(this.loading){ box.innerHTML = '<div class="vs-empty">목소리 목록을 불러오는 중…</div>'; if(cnt) cnt.textContent = ''; return; }
    if(this.err){ box.innerHTML = `<div class="vs-empty err">목록을 못 불러왔어요: ${escapeHtml(this.err)} <button type="button" class="vs-btn line sm" onclick="VoiceSet.load()">다시 시도</button></div>`; return; }
    if(!this.voices){ box.innerHTML = ''; if(cnt) cnt.textContent = ''; return; }
    const ageSel = document.getElementById('vs-age');
    if(ageSel && !ageSel.dataset.filled){ const order = Object.keys(TC_AGE); const ages = [...new Set(this.voices.map(v=>v.age).filter(Boolean))].sort((a,b)=>order.indexOf(a) - order.indexOf(b));
      ageSel.innerHTML = '<option value="">나이 전체</option>' + ages.map(a=>`<option value="${escapeHtml(a)}">${escapeHtml(TC_AGE[a] || a)}</option>`).join(''); ageSel.dataset.filled = '1'; }
    const list = this.filtered(); const sel = (this.ui().tc || {}).voice_id;
    if(cnt) cnt.textContent = `${list.length}개` + (list.length !== this.voices.length ? ` / 전체 ${this.voices.length}개` : '');
    const rows = list.slice(0, this.shown).map(v=>{
      const on = v.voice_id === sel, id = escapeHtml(v.voice_id), nm = escapeHtml(v.name || v.voice_id);
      return `<div class="vs-v${on ? ' on' : ''}" role="button" tabindex="0" aria-pressed="${on}" onclick="VoiceSet.pick('${id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();VoiceSet.pick('${id}')}">
        <button type="button" class="vs-v-play" onclick="event.stopPropagation();VoiceSet.sample('${id}')" aria-label="${nm} 미리 듣기"><svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor"><path d="M6 4.5v11l9-5.5z"/></svg></button>
        <span class="vs-v-name"><b>${nm}</b><small>${escapeHtml(this.descOf(v))}</small></span>
        ${v.preview_url ? '<span class="vs-v-free">샘플 무료</span>' : '<span class="vs-v-free none"></span>'}
        <span class="vs-v-check">${on ? '✓ 선택됨' : '선택'}</span>
      </div>`; }).join('');
    box.innerHTML = rows || '<div class="vs-empty">조건에 맞는 목소리가 없어요.</div>';
    if(list.length > this.shown) box.insertAdjacentHTML('beforeend', `<button type="button" class="vs-more-btn" onclick="VoiceSet.more()">더 보기 · ${list.length - this.shown}개 남음</button>`);
  },
  pick(id){
    const v = (this.voices || []).find(x=>x.voice_id === id); if(!v) return;
    const e = this.ui(); const prev = e.tc || {};
    const emos = ['smart'].concat(v.emotions && v.emotions.length ? v.emotions : ['normal']);
    e.provider = 'typecast';
    e.tc = { voice_id:id, name:v.name, desc:this.descOf(v), tempo: prev.tempo || 1, pitch: prev.pitch || 0, emotion: emos.includes(prev.emotion) ? prev.emotion : (emos.includes('normal') ? 'normal' : emos[0]) };
    try{ localStorage.setItem('stenotalk_tc_pick', id); }catch(_){}
    this.renderList(); this.paintPick(); this.paintNow(); this.cost();
  },
  paintPick(){
    const t = this.ui().tc; const row = document.getElementById('vs-tune'); if(row) row.hidden = !(t && t.voice_id) || this.ui().provider !== 'typecast';
    if(!t || !t.voice_id) return;
    const v = (this.voices || []).find(x=>x.voice_id === t.voice_id);
    const emos = ['smart'].concat(((v && v.emotions && v.emotions.length) ? v.emotions : [t.emotion && t.emotion !== 'smart' ? t.emotion : 'normal']).filter(x=>x !== 'smart'));
    const emo = document.getElementById('tc-emo'); if(emo){ emo.innerHTML = emos.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(TC_EMO[x] || x)}</option>`).join(''); emo.value = emos.includes(t.emotion) ? t.emotion : 'normal'; }
    const tp = document.getElementById('tc-tempo'), ph = document.getElementById('tc-pitch');
    if(tp){ tp.value = t.tempo || 1; document.getElementById('tc-tempo-val').textContent = t.tempo || 1; }
    if(ph){ ph.value = t.pitch || 0; document.getElementById('tc-pitch-val').textContent = t.pitch || 0; }
    const pk = document.getElementById('vs-picked'); if(pk) pk.innerHTML = `<span>고른 목소리</span><b>${escapeHtml(t.name || t.voice_id)}</b><small>${escapeHtml(t.desc || '')}</small>`;
  },
  tune(){
    const t = this.ui().tc; if(!t) return;
    t.tempo = parseFloat(document.getElementById('tc-tempo').value) || 1; t.pitch = parseInt(document.getElementById('tc-pitch').value, 10) || 0; t.emotion = document.getElementById('tc-emo').value || 'normal';
    document.getElementById('tc-tempo-val').textContent = t.tempo; document.getElementById('tc-pitch-val').textContent = t.pitch;
    this.paintNow();
  },

  /* ---- 3단계: 듣기 ---- */
  text(){ return sanitizeForSpeech(((document.getElementById('tts-text') || {}).value || '').trim()); },
  example(i){ const el = document.getElementById('tts-text'); if(el){ el.value = VS_EXAMPLES[i] || ''; this.cost(); } },
  cost(){
    const el = document.getElementById('tc-cost'); if(!el) return;
    const n = this.text().length; const tc = this.ui().provider === 'typecast';
    el.innerHTML = (tc ? `이 문장 <b>${n}자</b> → 타입캐스트로 처음 들을 때 <b>${n}크레딧</b>, 같은 문장·설정으로 다시 들으면 0` : `OpenAI로 한 번 듣기에 1원 안팎`) + (this.used ? ` · 이 화면에서 쓴 타입캐스트 크레딧 <b>${this.used}</b>` : '');
  },
  stop(){ this._seq++; try{ StenoVoice.stop(); }catch(_){} if(this._sample){ try{ this._sample.pause(); }catch(_){} this._sample = null; } this.st(''); },
  async sample(id){
    const v = (this.voices || []).find(x=>x.voice_id === id); if(!v) return;
    this.stop(); const seq = this._seq;
    if(v.preview_url){
      const a = new Audio(v.preview_url); this._sample = a;
      a.onended = ()=>{ if(this._sample === a){ this._sample = null; this.st(''); } };
      a.play().then(()=>this.st(`<span class="vs-now-play">▶ ${escapeHtml(v.name)} 샘플 (무료, 타입캐스트가 준비한 문장)</span>`)).catch(e=>this.st('샘플을 재생하지 못했어요: ' + escapeHtml(e.message || '')));
      return;
    }
    // 샘플 파일이 없는 목소리: 짧은 인사말로 들려줌 (글자 수만큼 크레딧)
    const st = { provider:'typecast', tc:{ voice_id:id, name:v.name, tempo:1, pitch:0, emotion:'normal' }, voice:'onyx', model:'gpt-4o-mini-tts', speed:1, preset:'natural', custom:'' };
    this.st('목소리 만드는 중…');
    try{ const r = await this.blobFor(st, VS_SAMPLE_LINE); if(seq !== this._seq) return;
      this.st(`<span class="vs-now-play">▶ ${escapeHtml(v.name)} · "${escapeHtml(VS_SAMPLE_LINE)}"${r.cached ? ' (다시 듣기 · 무료)' : ''}</span>` + (r.fb ? this.fbNote(r) : '')); await this.playBlob(r.blob, seq); if(seq === this._seq) this.st(''); }
    catch(e){ if(seq === this._seq) this.st(`<span class="vs-err">${escapeHtml(e.message || '')}</span>`); }
  },
  fbNote(r){ return `<div class="vs-err">타입캐스트가 안 돼 OpenAI로 대신 읽었어요${r.note ? ' (' + escapeHtml(r.note) + ')' : ''}</div>`; },
  async blobFor(st, text){
    const key = this.sig(st) + '|' + text;
    if(this.cache.has(key)) return { blob:this.cache.get(key), cached:true };
    const blob = await fetchSpeechBlob(text, st.voice, st.speed, st.model, ttsInstructionText(st), ttsEngineOf(st), { purpose:'admin_test' });
    const pv = fetchSpeechBlob.last, note = fetchSpeechBlob.lastNote || '';
    const fb = ttsUsesTypecast(st) && pv === 'openai-fallback';
    if(!fb) this.cache.set(key, blob);            // 대신 읽은 소리는 기억하지 않음 (다음에 다시 타입캐스트로 시도)
    if(ttsUsesTypecast(st) && pv === 'typecast'){ this.used += text.length; this.cost(); }
    return { blob, cached:false, fb, note };
  },
  playBlob(blob, seq){
    return new Promise((resolve, reject)=>{
      if(seq !== this._seq) return resolve(false);
      const url = URL.createObjectURL(blob); const a = new Audio(url); StenoVoice.audio = a;
      let fin = false; const done = (ok)=>{ if(fin) return; fin = true; URL.revokeObjectURL(url); if(StenoVoice.audio === a) StenoVoice.audio = null; resolve(ok); };
      a.onended = ()=>done(true); a.onerror = ()=>done(false); a.onpause = ()=>{ if(!a.ended) done(false); };
      a.play().catch(e=>{ fin = true; URL.revokeObjectURL(url); reject(e); });
    });
  },
  /** which: 'new'(고른 목소리) | 'saved'(지금 쓰는 목소리) | 'compare'(지금 → 고른 목소리) */
  async play(which){
    const text = this.text(); if(!text){ showToast('들어볼 문장을 적어 주세요'); return; }
    const cur = ttsReadUI(), saved = loadTtsSettings();
    if(which !== 'saved' && cur.provider === 'typecast' && !ttsUsesTypecast(cur)){ showToast('2단계에서 타입캐스트 목소리를 먼저 골라 주세요'); return; }
    let list = which === 'saved' ? [['a', '지금 목소리', saved]] : which === 'new' ? [['b', '고른 목소리', cur]] : [['a', '지금 목소리', saved], ['b', '고른 목소리', cur]];
    if(which === 'compare' && this.sig(cur) === this.sig(saved)){ list = [['a', '지금 목소리', saved]]; showToast('고른 목소리가 지금 목소리와 같아요. 2단계에서 다른 목소리를 골라 보세요.'); }
    this.stop(); const seq = this._seq; this.st('목소리 만드는 중…');
    const made = await Promise.all(list.map(([, , st])=>this.blobFor(st, text).catch(e=>({ err:e }))));
    if(seq !== this._seq) return;
    const errs = made.map((r, i)=>r.err ? `${list[i][1]}: ${r.err.message}` : '').filter(Boolean);
    const errHtml = errs.length ? `<div class="vs-err">${errs.map(escapeHtml).join('<br>')}</div>` : '';
    const ok = list.map((x, i)=>[...x, made[i]]).filter(x=>!x[3].err);
    if(!ok.length){ this.st(errHtml); return; }
    try{
      for(let i = 0; i < ok.length; i++){
        const [t, nm, st, r] = ok[i];
        this.st(`<span class="vs-now-play"><i class="vs-tag ${t}">${t === 'a' ? '지금' : '새'}</i>${nm} · ${escapeHtml(ttsEngineLabel(st))}${r.cached ? ' <small>(다시 듣기 · 무료)</small>' : ''}</span>` + (r.fb ? this.fbNote(r) : '') + errHtml);
        const played = await this.playBlob(r.blob, seq);
        if(!played || seq !== this._seq) return;
        if(i < ok.length - 1) await new Promise(r2=>setTimeout(r2, 700));
      }
      if(seq === this._seq) this.st(errHtml);
    }catch(e){ this.st(`<span class="vs-err">재생하지 못했어요: ${escapeHtml(e.message || '')}</span>` + errHtml); }
  },
  afterSave(){ this.paintNow(); const a = document.getElementById('vs-after'); if(a) a.hidden = !state.ttsNeedRerecord; },
};
const TcCompare = VoiceSet;   // 예전 이름 호환
document.addEventListener('input', (e)=>{ if(e.target && e.target.id === 'tts-text') VoiceSet.cost(); });
document.addEventListener('change', (e)=>{ const p = e.target && e.target.closest && e.target.closest('#ps-pane-voice'); if(p) VoiceSet.paintNow(); });
document.addEventListener('input', (e)=>{ const p = e.target && e.target.closest && e.target.closest('#vs-oa'); if(p) VoiceSet.paintNow(); });

/* ---------------- 관리자: 질문 음성 녹음 (generate-audio 함수를 20개씩 반복 호출) ---------------- */
const Rec = { running:false, stopFlag:false, status:null };
async function callGenerateAudio(body){
  // 2026-12-09 서버가 대답하지 않으면 "녹음 중…"이 끝나지 않던 것: 시간 제한 있는 zvFetch로
  const { data: sess } = await sb.auth.getSession();
  const token = (sess && sess.session && sess.session.access_token) || SUPABASE_ANON_KEY;
  const res = await zvFetch(SUPABASE_URL + '/functions/v1/generate-audio', {
    method:'POST', headers:{ 'Authorization':'Bearer '+token, 'apikey':SUPABASE_ANON_KEY, 'Content-Type':'application/json' }, body: JSON.stringify(body),
  });
  let data = null; try{ data = await res.json(); }catch(_){}
  if(!res.ok) throw new Error((data && data.error) || ('HTTP '+res.status));
  return data;
}
function recLog(line){ const el=document.getElementById('rec-log'); if(!el) return; el.classList.add('show'); el.textContent += (el.textContent?'\n':'') + line; el.scrollTop = el.scrollHeight; }
function recRenderStats(st){
  const el = document.getElementById('rec-stats'); if(!el || !st) return;
  const qd = st.questions.total - st.questions.remaining, ld = st.lines.total - st.lines.remaining;
  el.innerHTML = `<span>질문 <b>${qd} / ${st.questions.total}</b> 녹음됨</span><span>문장(인사말·꼬리질문) <b>${ld} / ${st.lines.total}</b> 녹음됨</span><span>남은 항목 <b>${st.questions.remaining + st.lines.remaining}</b></span>`;
  const total = st.questions.total + st.lines.total, done = qd + ld;
  document.getElementById('rec-bar-fill').style.width = total ? Math.round(done/total*100)+'%' : '0%';
  const tts = loadTtsSettings();
  document.getElementById('rec-setting').textContent = `녹음 목소리: ${ttsEngineLabel(tts)}`;
  { const tcN = (st.questions.typecast || 0) + (st.lines.typecast || 0); const tcEl = document.getElementById('rec-engine-note');
    if(tcEl){ const usesTc = ttsUsesTypecast(tts); const chars = (st.questions.chars || 0) + (st.lines.chars || 0);
      tcEl.hidden = !(usesTc || tcN);
      tcEl.innerHTML = usesTc ? (tcN >= total ? `<b>모두 타입캐스트 목소리로 녹음돼 있어요.</b>` : `<b>타입캐스트 목소리로 녹음된 것 ${tcN} / ${total}개.</b> 나머지는 예전 OpenAI 목소리라, 면접에서 질문과 꼬리질문 목소리가 다르게 들려요. <b>전체 다시 녹음</b>을 눌러 주세요` + (chars ? ` (약 ${chars.toLocaleString()}크레딧).` : '.'))
        : `타입캐스트로 녹음된 것 ${tcN}개가 남아 있어요. 지금 면접관 목소리는 OpenAI라서, 맞추려면 <b>전체 다시 녹음</b>을 눌러 주세요.`; } }
  pipeRenderStatus();
}
async function recStatus(silent){
  const btn = document.getElementById('rec-status-btn'); btn.disabled = true;
  try{ Rec.status = await callGenerateAudio({ action:'status' }); recRenderStats(Rec.status); }
  catch(e){ if(!silent) showToast('상태 확인 실패: '+e.message); recLog('상태 확인 실패: '+e.message); }
  btn.disabled = false;
}
/** 2026-10-21b 녹음 요청에 넣을 목소리 설정 (타입캐스트면 provider·tc 포함) */
function recOpts(tts, extra){ return Object.assign({ voice: tts.voice, model: tts.model, speed: tts.speed, instructions: ttsInstructionText(tts), limit: 20, fixes: loadSpeechFixes() }, ttsEngineOf(tts) || {}, extra || {}); }
function recCostWord(tts, chars){ return ttsUsesTypecast(tts) ? `타입캐스트 크레딧 ${chars ? '약 ' + Math.round(chars).toLocaleString() + '크레딧' : '1글자에 1크레딧'} (회사 다른 프로그램과 함께 쓰는 한 달 20만 크레딧에서 빠져요)` : `OpenAI 크레딧 ${chars ? '약 1~2달러' : '조금'}`; }
async function recStart(force){
  if(Rec.running) return;
  const tts = loadTtsSettings();
  const allChars = Rec.status ? (Rec.status.questions.chars || 0) + (Rec.status.lines.chars || 0) : 0;
  if(force && !confirm(`이미 녹음된 것까지 전부 "${ttsEngineLabel(tts)}" 목소리로 다시 만들어요.\n${recCostWord(tts, allChars || 43000)}\n목소리 설정을 바꿨을 때만 사용하세요. 계속할까요?`)) return;
  if(!force && !confirm(`저장된 목소리(${ttsEngineLabel(tts)})로 아직 녹음되지 않은 항목을 만들어요. ${recCostWord(tts, 0)}이 조금 쓰여요. 시작할까요?`)) return;
  Rec.running = true; Rec.stopFlag = false;
  document.getElementById('rec-start-btn').style.display='none'; document.getElementById('rec-force-btn').style.display='none'; document.getElementById('rec-stop-btn').style.display='';
  document.getElementById('rec-log').textContent=''; recLog('녹음 시작 · ' + ttsEngineLabel(tts) + ' · ' + new Date().toLocaleTimeString());
  const opts = recOpts(tts);
  let totalDone = 0, totalFail = 0, forceLeft = !!force;
  try{
    for(const target of ['lines','questions']){
      let guard = 0;
      while(!Rec.stopFlag && guard++ < 200){
        const r = await callGenerateAudio(Object.assign({ action:'run', target, force: forceLeft }, opts));
        forceLeft = false;   // 전체 다시 녹음도 첫 호출 이후엔 "남은 것"으로 이어감 (같은 항목 반복 방지)
        totalDone += r.processed; totalFail += r.failed.length;
        recLog(`${target==='lines'?'문장':'질문'}: ${r.processed}개 완료, 남은 ${r.remaining}개` + (r.failed.length ? ` · 실패 ${r.failed.length}개 (${r.failed.map(f=>f.id+':'+f.error).join(' / ').slice(0,300)})` : ''));
        try{ Rec.status = await callGenerateAudio({ action:'status' }); recRenderStats(Rec.status); }catch(_){}
        if(r.remaining === 0 || (r.processed === 0 && r.failed.length)) break;   // 다 됐거나, 전부 실패(키·크레딧 문제)면 중단
      }
      if(Rec.stopFlag) break;
    }
    recLog(Rec.stopFlag ? '중지됨 · 나중에 "녹음 시작"을 누르면 남은 것부터 이어서 해요' : `완료 · 총 ${totalDone}개 녹음` + (totalFail ? `, 실패 ${totalFail}개 (다시 "녹음 시작"을 누르면 실패한 것만 재시도)` : ''));
    showToast(Rec.stopFlag ? '녹음을 중지했어요' : '녹음이 끝났어요');
    VoiceBank.load();
  }catch(e){ recLog('오류: '+e.message); showToast('녹음 오류: '+e.message); }
  Rec.running = false;
  document.getElementById('rec-start-btn').style.display=''; document.getElementById('rec-force-btn').style.display=''; document.getElementById('rec-stop-btn').style.display='none';
}
function recStop(){ Rec.stopFlag = true; recLog('중지 요청 · 진행 중인 묶음이 끝나면 멈춰요'); }
/** 특정 단어가 들어간 문항만 다시 녹음 (질문 + 문장 모두) */
async function recStartWord(){
  if(Rec.running) return;
  const word = document.getElementById('rec-word').value.trim();
  if(!word){ showToast('다시 녹음할 단어를 적어 주세요'); return; }
  const tts = loadTtsSettings();
  if(!confirm(`${josa('"'+word+'"','이/가')} 들어간 질문·문장만 지금 설정(${ttsEngineLabel(tts)})으로 다시 만들어요. 계속할까요?`)) return;
  Rec.running = true; Rec.stopFlag = false;
  document.getElementById('rec-start-btn').style.display='none'; document.getElementById('rec-force-btn').style.display='none'; document.getElementById('rec-stop-btn').style.display='';
  document.getElementById('rec-log').textContent=''; recLog(`"${word}" 포함 문항 다시 녹음 시작 · `+new Date().toLocaleTimeString());
  const since = new Date().toISOString();
  const opts = recOpts(tts, { contains: word, since });
  let done = 0, fail = 0;
  try{
    for(const target of ['lines','questions']){
      let guard = 0;
      while(!Rec.stopFlag && guard++ < 100){
        const r = await callGenerateAudio(Object.assign({ action:'run', target }, opts));
        done += r.processed; fail += r.failed.length;
        recLog(`${target==='lines'?'문장':'질문'}: ${r.processed}개 완료, 남은 ${r.remaining}개` + (r.failed.length ? ` · 실패 ${r.failed.length}개` : ''));
        if(r.remaining === 0 || (r.processed === 0)) break;
      }
      if(Rec.stopFlag) break;
    }
    recLog(`완료 · "${word}" 포함 ${done}개 다시 녹음` + (fail ? `, 실패 ${fail}개` : ''));
    showToast(done ? `${done}개를 다시 녹음했어요` : `${josa('"'+word+'"','이/가')} 들어간 문항이 없어요`);
    VoiceBank.load();
  }catch(e){ recLog('오류: '+e.message); showToast('녹음 오류: '+e.message); }
  Rec.running = false;
  document.getElementById('rec-start-btn').style.display=''; document.getElementById('rec-force-btn').style.display=''; document.getElementById('rec-stop-btn').style.display='none';
}

/* ---------------- 2026-10-21g 관리자: 타입캐스트 크레딧 (AI 설정 탭) ----------------
   위: 타입캐스트가 알려 주는 이번 달 요금제 크레딧(회사 전체). 아래: ZAVAPASS가 쓴 글자 수(tts_usage, 서버 함수가 남김) */
const TcCredit = {
  sub:null, usage:null, at:0, loading:false, err:'',
  fmt(n){ return Math.round(Number(n) || 0).toLocaleString('ko-KR'); },
  async load(force){
    if(this.loading) return; if(!force && this.at && Date.now() - this.at < 60000){ this.render(); return; }
    this.loading = true; const btn = document.getElementById('tcc-refresh'); if(btn){ btn.disabled = true; btn.textContent = '불러오는 중…'; }
    this.err = '';
    try{ const r = await tcFetch({ action:'subscription' }); this.sub = await r.json(); }
    catch(e){ this.sub = null; this.err = e.code === 'no_key' ? 'no_key' : (e.message || String(e)); }
    try{
      const since = new Date(Math.min(Date.now() - 30 * 86400000, monthStartKst())).toISOString();
      let q = await sbAll(()=>sb.from('tts_usage').select('created_at,kind,chars,user_id,text,purpose,retry,provider,note').gte('created_at', since).order('created_at', { ascending:false }), 20000);
      if(q.error) q = await sbAll(()=>sb.from('tts_usage').select('created_at,kind,chars').gte('created_at', since).order('created_at', { ascending:false }), 20000);   // step27 전
      this.usage = q.error ? null : (q.data || []);
    }catch(_){ this.usage = null; }
    this.at = Date.now(); this.loading = false;
    if(btn){ btn.disabled = false; btn.textContent = '새로고침'; }
    this.render(); try{ TcLive.render(); }catch(e){ console.warn('[즉석 문장 목록]', e); } try{ pipeRenderStatus(); }catch(_){}
  },
  sums(){
    // 2026-10-21j: OpenAI로 대신 읽은 줄(provider 'openai')은 타입캐스트 크레딧이 아니라서 뺌
    const u = (this.usage || []).filter(r=>(r.provider || 'typecast') === 'typecast'); const now = Date.now(); const today = new Date(); today.setHours(0,0,0,0); const ms = monthStartKst();
    const out = { today:0, d7:0, d30:0, live:0, record:0, preview:0, monthLive:0 };
    u.forEach(r=>{ const t = new Date(r.created_at).getTime(), c = Number(r.chars) || 0; if(r.kind === 'live' && t >= ms) out.monthLive += c; if(t < now - 30*86400000) return; out.d30 += c; if(out[r.kind] != null) out[r.kind] += c; if(t >= now - 7*86400000) out.d7 += c; if(t >= today.getTime()) out.today += c; });
    return out;
  },
  render(){
    const el = document.getElementById('tcc-body'); if(!el) return;
    const f = this.fmt.bind(this); let top = '';
    if(this.sub && this.sub.plan_credits){
      const plan = this.sub.plan_credits, used = Math.min(plan, this.sub.used_credits), left = Math.max(0, plan - used), pct = Math.round(used / plan * 100);
      const lvl = left / plan < 0.05 ? 'bad' : left / plan < 0.2 ? 'warn' : '';
      const PLAN = { free:'무료', lite:'라이트', plus:'플러스', custom:'맞춤' };
      top = `<div class="tcc-top ${lvl}">
          <div class="tcc-left"><span class="tcc-k">이번 달 남은 크레딧</span><b class="tcc-big">${f(left)}</b><span class="tcc-of">/ ${f(plan)} · ${escapeHtml(PLAN[this.sub.plan] || this.sub.plan || '')} 요금제</span></div>
          <div class="tcc-right"><span>회사 전체 사용 <b>${f(used)}</b> (${pct}%)</span><span>동시 처리 ${this.sub.concurrency_limit || '-'}건</span><span>꼬리질문으로 약 <b>${f(left / 40)}</b>개 더 (1개 40자 기준)</span></div>
        </div>
        <div class="tcc-bar ${lvl}"><i style="width:${pct}%"></i></div>
        ${lvl ? `<div class="tcc-warn">${lvl === 'bad' ? '크레딧이 거의 다 떨어졌어요. 떨어지면 면접관 목소리 대신 브라우저 목소리(또는 글자만)로 진행돼요.' : '크레딧이 20% 아래로 남았어요. 전체 다시 녹음은 다음 달로 미루는 게 좋아요.'}</div>` : ''}`;
    }else if(this.err === 'no_key'){
      top = '<div class="tcc-err">타입캐스트 키(TYPECAST_API_KEY)가 아직 연결되지 않았어요.</div>';
    }else if(this.err){
      top = `<div class="tcc-err">타입캐스트 요금제를 불러오지 못했어요: ${escapeHtml(this.err)}</div>`;
    }
    let mine = '';
    if(this.usage){
      const s = this.sums();
      mine = `<div class="tcc-sub">ZAVAPASS가 쓴 크레딧</div>
        <div class="tcc-tiles"><div><span>오늘</span><b>${f(s.today)}</b></div><div><span>최근 7일</span><b>${f(s.d7)}</b></div><div><span>최근 30일</span><b>${f(s.d30)}</b></div></div>
        <div class="tcc-break"><span><i class="k live"></i>면접 중 목소리 <b>${f(s.live)}</b></span><span><i class="k rec"></i>질문 녹음 <b>${f(s.record)}</b></span><span><i class="k pre"></i>관리자 미리 듣기 <b>${f(s.preview)}</b></span></div>
        <div class="pipe-hint" style="margin-top:6px;">최근 30일 기준 · 2026년 10월 21일부터 기록해요. 회사 전체 사용에서 이 숫자를 빼면 다른 프로그램이 쓴 양이에요.</div>`;
    }
    el.innerHTML = ((top + mine) || '<div class="pipe-hint">표시할 내용이 없어요.</div>') + (this.usage ? TcGuard.html() : '');
  },
};
/** 한국 시간 기준 이번 달 1일 0시 (밀리초) */
function monthStartKst(){ const k = new Date(Date.now() + 9 * 3600000); return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), 1) - 9 * 3600000; }
/* ---------------- 2026-10-21j 타입캐스트 크레딧 안전장치 ----------------
   이번 달 '면접 중 목소리'로 쓴 크레딧이 한도에 닿거나, 회사 전체 남은 크레딧이 정한 % 아래로 내려가면
   서버(speak-text)가 타입캐스트 대신 OpenAI 목소리로 읽음. 설정은 app_settings.tts_guard (서버는 1분마다 다시 읽음) */
/* ---------------- 2026-10-23m 사람별 타입캐스트 크레딧 할당 ----------------
   profiles.tts_cap: 그 사람의 매달 한도 (null = 기본 1인 한도를 따름, 0 = 한도 없음)
   profiles.tts_bonus + tts_bonus_month('YYYY-MM', 한국 시간): 그달만 더 주는 크레딧 (다음 달엔 자동으로 사라짐)
   실제 적용은 서버 speak-text v14 (같은 계산) */
const TcCap = {
  editId:null,
  monthKey(){ const k = new Date(Date.now() + 9 * 3600000); return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, '0')}`; },
  def(){ return Number((AiSwitch.guard || {}).user_cap) || 0; },
  /** { base, own(따로 정함), bonus(이번 달), cap(실제 한도 · 0이면 없음) } */
  eff(u){
    u = u || {}; const own = u.tts_cap != null && u.tts_cap !== '';
    const base = own ? Math.max(0, Number(u.tts_cap) || 0) : this.def();
    const bonus = u.tts_bonus_month === this.monthKey() ? Math.max(0, Number(u.tts_bonus) || 0) : 0;
    return { base, own, bonus, cap: base > 0 ? base + bonus : 0 };
  },
  used(uid){
    const ms = monthStartKst(); let n = 0;
    (TcCredit.usage || []).forEach(r=>{ if(r.kind === 'live' && r.user_id === uid && (r.provider || 'typecast') === 'typecast' && r.purpose !== 'admin_test' && new Date(r.created_at).getTime() >= ms) n += Number(r.chars) || 0; });
    return n;
  },
  tagHtml(u){
    const e = this.eff(u); const f = TcCredit.fmt.bind(TcCredit); const t = [];
    if(e.own) t.push(`<em class="tcu-tag own">${e.base ? '매달 ' + f(e.base) : '한도 없음'}</em>`);
    if(e.bonus) t.push(`<em class="tcu-tag bonus">이번 달 +${f(e.bonus)}</em>`);
    return t.join('');
  },
  open(uid){
    const u = (state.adminUsers || []).find(x=>x.id === uid); if(!u) return;
    this.editId = uid; const e = this.eff(u); const f = TcCredit.fmt.bind(TcCredit); const $ = id=>document.getElementById(id);
    $('tcap-title').textContent = `${u.name || '면접자'} · 목소리 크레딧`;
    $('tcap-now').innerHTML = `이번 달 사용 <b>${TcCredit.usage ? f(this.used(uid)) : '–'}</b>크레딧 · 지금 한도 <b>${e.cap ? f(e.cap) : '없음'}</b>${e.cap ? '크레딧' : ''}`;
    $('tcap-def').textContent = this.def() ? `기본 한도 따르기 (지금 ${f(this.def())}크레딧)` : '기본 한도 따르기 (지금 기본 한도는 꺼져 있어요)';
    $('tcap-mode-def').checked = !e.own; $('tcap-mode-own').checked = e.own;
    $('tcap-own').value = e.own ? e.base : (this.def() || 4000);
    $('tcap-bonus').value = e.bonus || '';
    this.sync(); $('modal-tcap').classList.add('active');
  },
  sync(){ const own = document.getElementById('tcap-mode-own').checked; const i = document.getElementById('tcap-own'); i.disabled = !own; },
  close(){ document.getElementById('modal-tcap').classList.remove('active'); this.editId = null; },
  async save(btn){
    const uid = this.editId; if(!uid) return; const $ = id=>document.getElementById(id);
    const own = $('tcap-mode-own').checked;
    const cap = own ? Math.min(200000, Math.max(0, Math.round(Number($('tcap-own').value) || 0))) : null;
    const bonus = Math.min(200000, Math.max(0, Math.round(Number($('tcap-bonus').value) || 0)));
    const patch = { tts_cap: cap, tts_bonus: bonus, tts_bonus_month: bonus ? this.monthKey() : null };
    if(btn){ btn.disabled = true; btn.textContent = '저장 중…'; }
    try{
      const { error } = await sb.from('profiles').update(patch).eq('id', uid);
      if(error) throw error;
      const u = (state.adminUsers || []).find(x=>x.id === uid); if(u) Object.assign(u, patch);
      showToast('목소리 크레딧 한도를 저장했어요 (1분 안에 적용)', 'ok');
      this.close(); try{ TcCredit.render(); }catch(_){} try{ if(state.editingUserId === uid && document.getElementById('modal-admin-user').classList.contains('active')) openAdminUserDetail(uid); }catch(_){}
    }catch(e){ showToast('저장하지 못했어요: ' + ((e && e.message) || e) + (/tts_cap|tts_bonus/i.test(String(e && e.message)) ? ' — step36 SQL이 필요해요' : ''), 'warn'); }
    finally{ if(btn){ btn.disabled = false; btn.textContent = '저장'; } }
  },
};
const TcGuard = {
  state(){
    const g = AiSwitch.guard || {}; const s = TcCredit.sums(); const sub = TcCredit.sub;
    const leftPct = sub && sub.plan_credits ? Math.max(0, (sub.plan_credits - sub.used_credits) / sub.plan_credits * 100) : null;
    const hitMonth = g.enabled && g.month_cap > 0 && s.monthLive >= g.month_cap;
    const hitLow = g.enabled && g.min_left_pct > 0 && leftPct != null && leftPct < g.min_left_pct;
    return { g, used: s.monthLive, leftPct, hitMonth, hitLow, hit: hitMonth || hitLow };
  },
  html(){
    const f = TcCredit.fmt.bind(TcCredit); const st = this.state(); const g = st.g;
    const pct = g.month_cap ? Math.min(100, Math.round(st.used / g.month_cap * 100)) : 0;
    const fb = (TcCredit.usage || []).filter(r=>r.provider === 'openai' && r.kind === 'live' && /^안전장치/.test(r.note || '') && new Date(r.created_at).getTime() >= monthStartKst()).length;
    const k = new Date(Date.now() + 9 * 3600000);
    return `<div class="tcg">
      <div class="tcg-head"><b>크레딧 안전장치</b><span class="tcg-state ${!g.enabled ? 'off' : st.hit ? 'hit' : ''}">${!g.enabled ? '꺼짐' : st.hit ? '작동 중 · 브라우저 목소리로 대신하는 중' : '켜짐 · 타입캐스트로 읽는 중'}</span></div>
      <div class="pipe-hint">아래 선을 넘으면 면접 중 목소리를 <b>타입캐스트를 멈추고 브라우저 목소리(또는 글자만)로 바꿔</b> 회사 다른 프로그램이 쓸 크레딧을 지켜요. 질문 녹음·관리자 시험 듣기는 막지 않아요.</div>
      ${g.month_cap ? `<div class="tcg-meter ${st.hitMonth ? 'hit' : ''}"><i style="width:${pct}%"></i></div>
      <div class="pipe-hint">${k.getUTCMonth() + 1}월 면접 중 목소리 <b>${f(st.used)}</b> / ${f(g.month_cap)}크레딧 (${pct}%)${st.leftPct != null ? ` · 회사 전체 남은 크레딧 ${Math.round(st.leftPct)}%` : ''}</div>` : ''}
      ${st.hit && g.enabled ? `<div class="tcg-hit">${st.hitMonth ? `이번 달 한도 ${f(g.month_cap)}크레딧에 닿았어요.` : `회사 전체 남은 크레딧이 ${g.min_left_pct}% 아래예요.`} 지금은 면접 중 목소리를 OpenAI로 읽고 있어요${fb ? ` (이번 달 ${f(fb)}문장)` : ''}. 한도를 올리거나 다음 달 1일이 되면 다시 타입캐스트로 읽어요.</div>` : ''}
      <div class="tcg-row">
        <label><span class="sw"><input type="checkbox" id="tg-on" ${g.enabled ? 'checked' : ''}><i></i></span> 안전장치 켜기</label>
        <label>이번 달 면접 중 목소리 최대 <span class="nw"><input type="number" id="tg-cap" class="pipe-input" min="0" max="1000000" step="1000" value="${g.month_cap}"> 크레딧</span></label>
        <label>회사 전체 남은 크레딧이 <span class="nw"><input type="number" id="tg-pct" class="pipe-input" min="0" max="50" step="1" value="${g.min_left_pct}" style="width:64px;"> % 아래면</span></label>
        <button class="btn btn-solid pipe-btn" onclick="TcGuard.save(this)" style="flex:0 0 auto;padding:7px 16px;">저장</button>
      </div>
      <div class="pipe-hint" style="margin-top:6px;">AI 꼬리질문 1개는 보통 50~70크레딧이에요. 30,000크레딧이면 꼬리질문 약 ${f(30000 / 60)}개 정도예요. 0으로 두면 그 조건은 쓰지 않아요. 저장하면 1분 안에 적용돼요.</div>
    </div>${this.userHtml()}`;
  },
  /* 2026-10-22j 1인당 한 달 한도: 한 사람이 이번 달 면접 중 목소리로 쓴 타입캐스트 크레딧이 한도에 닿으면 그 사람만 OpenAI 목소리로 (서버 speak-text v11).
     회사 전체 안전장치(켜기/끄기)와 따로 작동. 관리자·직원은 제외. 0이면 끔 */
  userRows(){
    const ms = monthStartKst(); const by = {};
    (TcCredit.usage || []).forEach(r=>{
      if(r.kind !== 'live' || !r.user_id || new Date(r.created_at).getTime() < ms) return;
      const o = by[r.user_id] || (by[r.user_id] = { used:0, lines:0, fb:0 });
      if(r.provider === 'openai'){ if(/^1인 한도/.test(r.note || '')) o.fb++; return; }
      if(r.purpose === 'admin_test') return;
      o.used += Number(r.chars) || 0; o.lines++;
    });
    const users = state.adminUsers || [];
    // 2026-10-23m: 따로 한도를 정했거나 이번 달 추가를 받은 사람은 아직 안 썼어도 목록에 보임
    users.forEach(u=>{ if(!u.is_admin && !isStaffAcct(u) && !by[u.id] && (u.tts_cap != null || (u.tts_bonus && u.tts_bonus_month === TcCap.monthKey()))) by[u.id] = { used:0, lines:0, fb:0 }; });
    return Object.entries(by).map(([id, o])=>{ const u = users.find(x=>x.id === id); const exempt = !!(u && (u.is_admin || isStaffAcct(u))); return Object.assign({ id, u, name: u ? (u.name || '') : '(알 수 없음)', exempt, capInfo: TcCap.eff(u) }, o); })
      .filter(x=>x.used > 0 || x.fb > 0 || (x.capInfo && (x.capInfo.own || x.capInfo.bonus))).sort((a,b)=>b.used - a.used);
  },
  userHtml(){
    const f = TcCredit.fmt.bind(TcCredit); const cap = Number((AiSwitch.guard || {}).user_cap) || 0;
    const rows = this.userRows(); const k = new Date(Date.now() + 9 * 3600000);
    const hitN = rows.filter(x=>!x.exempt && x.capInfo.cap && x.used >= x.capInfo.cap).length;
    // 2026-10-22k: 그 사람이 지금까지 한 번 읽을 때 쓴 평균 크레딧으로 '남은 크레딧으로 질문 몇 개 더'를 셈 (3번 미만이면 전체 평균을 씀)
    const allUsed = rows.reduce((t,x)=>t+x.used, 0), allLines = rows.reduce((t,x)=>t+x.lines, 0);
    const avgAll = allLines ? allUsed / allLines : 75;
    const list = rows.length ? rows.slice(0, 40).map(x=>{
      const cap = x.exempt ? 0 : x.capInfo.cap;   // 2026-10-23m 사람마다 한도가 다를 수 있음
      const pct = cap ? Math.min(100, Math.round(x.used / cap * 100)) : 0; const hit = cap && !x.exempt && x.used >= cap; const near = cap && !x.exempt && !hit && x.used >= cap * 0.8;
      const avg = x.lines >= 3 ? x.used / x.lines : avgAll; const left = cap ? Math.max(0, cap - x.used) : 0; const more = avg ? Math.floor(left / avg) : 0;
      const right = x.exempt ? `<span class="tcu-left">한도 없음</span> · 이번 달 <b>${f(x.used)}</b>크레딧`
        : !cap ? `<span class="tcu-left">한도 없음</span> · 이번 달 <b>${f(x.used)}</b>크레딧`
        : hit ? `<span class="tcu-left hit">한도 도달 · 브라우저 목소리로 대신하는 중</span> · <b>${f(x.used)}</b> / ${f(cap)}`
        : `<span class="tcu-left">질문 약 <b>${f(more)}</b>개 더</span> · 남은 ${f(left)} / ${f(cap)}크레딧`;
      return `<div class="tcu-row${hit ? ' hit' : near ? ' near' : ''}" title="이번 달 즉석 읽기 ${f(x.lines)}번 · 한 번에 평균 ${Math.round(x.lines ? x.used / x.lines : 0)}크레딧${x.fb ? ` · 한도 때문에 OpenAI로 ${f(x.fb)}번` : ''}"><span class="tcu-name">${escapeHtml(x.name)}${x.exempt ? ' <em>제외</em>' : TcCap.tagHtml(x.u)}</span>
        <span class="tcu-bar">${cap && !x.exempt ? `<i style="width:${pct}%"></i>` : ''}</span>
        <span class="tcu-num">${right}${x.fb ? ` · <span class="tcu-fb">OpenAI로 ${f(x.fb)}번</span>` : ''}${x.exempt || !x.u ? '' : ` <button type="button" class="tcu-edit" onclick="TcCap.open('${x.id}')">한도 조정</button>`}</span></div>`;
    }).join('') : '<div class="pipe-hint">이번 달에는 아직 면접 중 목소리를 쓴 사람이 없어요.</div>';
    return `<div class="tcg tcu">
      <div class="tcg-head"><b>1인당 한 달 한도</b><span class="tcg-state ${!cap ? 'off' : hitN ? 'hit' : ''}">${!cap ? '꺼짐' : hitN ? `${hitN}명 한도 도달 · 그 사람만 브라우저 목소리` : `켜짐 · 1인 ${f(cap)}크레딧`}</span></div>
      <div class="pipe-hint">한 사람이 이번 달 면접 중 목소리로 쓴 크레딧이 한도에 닿으면 <b>그 사람만</b> 브라우저 목소리(또는 글자만)로 읽어요. 면접은 끊기지 않고, 다른 사람은 계속 타입캐스트로 들어요. 관리자·직원은 세지 않아요. 매달 1일에 다시 시작해요.</div>
      <div class="tcg-row">
        <label>1인당 한 달 최대 <span class="nw"><input type="number" id="tg-ucap" class="pipe-input" min="0" max="100000" step="100" value="${cap}"> 크레딧</span></label>
        <button class="btn btn-solid pipe-btn" onclick="TcGuard.save(this)" style="flex:0 0 auto;padding:7px 16px;">저장</button>
      </div>
      <div class="pipe-hint" style="margin-top:6px;">AI 대화 면접 1번에 보통 200~300크레딧이에요.${cap ? ` ${f(cap)}이면 한 사람이 한 달에 약 ${f(Math.floor(cap/300))}~${f(Math.floor(cap/200))}번이에요.` : ''} 0으로 두면 끔. 저장하면 1분 안에 적용돼요.</div>
      <div class="tcu-head">${k.getUTCMonth() + 1}월 면접자별 사용량 <small>(많이 쓴 순 · '질문 약 n개 더'는 그 사람이 한 번 읽을 때 쓴 평균 크레딧으로 계산했어요)</small></div>
      <div class="tcu-pick"><span>사람별 한도 정하기</span><select id="tcu-pick" class="pipe-input" onchange="if(this.value){ TcCap.open(this.value); this.value=''; }"><option value="">면접자 고르기…</option>${(state.adminUsers || []).filter(u=>!u.is_admin && !isStaffAcct(u)).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko')).map(u=>`<option value="${u.id}">${escapeHtml(u.name || '(이름 없음)')}${u.phone ? ' · ' + escapeHtml(String(u.phone).slice(-4)) : ''}</option>`).join('')}</select>
        <small>사람마다 매달 한도를 따로 정하거나, 이번 달만 크레딧을 더 줄 수 있어요. 각 줄의 '한도 조정'으로도 바꿀 수 있어요.</small></div>
      <div class="tcu-list">${list}</div>
    </div>`;
  },
  async save(btn){
    const on = document.getElementById('tg-on'), cap = document.getElementById('tg-cap'), pct = document.getElementById('tg-pct'), ucap = document.getElementById('tg-ucap'); if(!on || !cap || !pct) return;
    const value = { enabled: !!on.checked, month_cap: Math.min(1000000, Math.max(0, Math.round(Number(cap.value) || 0))), min_left_pct: Math.min(50, Math.max(0, Math.round(Number(pct.value) || 0))),
      user_cap: ucap ? Math.min(100000, Math.max(0, Math.round(Number(ucap.value) || 0))) : (Number((AiSwitch.guard||{}).user_cap) || 0) };   // 2026-10-22j 1인당 한도도 함께 저장
    if(btn){ btn.disabled = true; btn.textContent = '저장 중…'; }
    try{
      const { error } = await sb.from('app_settings').upsert({ key:'tts_guard', value, updated_at: new Date().toISOString() });
      if(error) throw error;
      AiSwitch.guard = value; showToast('크레딧 설정을 저장했어요 (1분 안에 적용)' + (value.enabled ? '' : ' · 회사 전체 안전장치는 꺼져 있어요'));
      TcCredit.render();
    }catch(e){ showToast('저장 실패: ' + (e.message || e)); if(btn){ btn.disabled = false; btn.textContent = '저장'; } }
  },
};
/* ---------------- 2026-10-21i 면접 중 즉석으로 읽은 문장 (관리자 알림 배지 + 목록) ----------------
   speak-text가 tts_usage(kind='live')에 문장·종류·다시 읽음 여부를 남김. 같은 사람이 같은 문장을 1분 안에 다시 읽은 것(끝음 점검)은 한 줄로 묶어 크레딧을 합침.
   배지: 마지막으로 목록을 본 뒤 새로 생긴 문장 수
   2026-10-28c: '본 시각'을 이 브라우저(localStorage)뿐 아니라 서버(app_settings 'tts_live_seen:<관리자 id>')에도 남김
   → PC에서 보면 휴대폰에서도 숫자가 사라짐. 탭을 누르기만 해도(목록을 다시 불러오지 않아도) 바로 0 */
const TcLive = {
  KEY:'stenotalk_tts_live_seen', show:30, filter:'all', prevSeen:null, remoteSeen:'',
  remoteKey(){ return 'tts_live_seen:' + ((state.currentUser && state.currentUser.id) || ''); },
  async loadRemote(){ try{ const { data } = await sb.from('app_settings').select('value').eq('key', this.remoteKey()).maybeSingle(); const at = data && data.value && data.value.at; if(at) this.remoteSeen = at; }catch(_){} },
  /** 탭을 열었을 때: '새로' 표시는 이번 화면에서만 보여 주고, 숫자는 바로 0 */
  onOpen(){ this.prevSeen = this.seen(); try{ if(TcCredit.usage) this.render(true); }catch(_){} this.markSeen(); },
  PURPOSE:{ ai_followup:['AI 꼬리질문','ai'], rule_followup:['기본 꼬리질문','rule'], question:['질문 (녹음본 없음)','q'], doc_question:['서류 질문 (자기소개서·이력서)','q'], admin_test:['관리자 시험','other'], other:['기타 (녹음본과 문장이 달라진 질문 등)','other'] },
  seen(){ let l = ''; try{ l = localStorage.getItem(this.KEY) || ''; }catch(_){} const r = this.remoteSeen || ''; return (r && (!l || r > l)) ? r : l; },
  markSeen(){
    const at = new Date().toISOString();
    try{ localStorage.setItem(this.KEY, at); }catch(_){}
    this.remoteSeen = at; this.setBadge(0);
    try{ const tb = document.getElementById('tts-tab-badge'); if(tb){ tb.textContent = ''; tb.style.display = 'none'; } }catch(_){}
    try{ if(state.currentUser && state.currentUser.isAdmin) sb.from('app_settings').upsert({ key: this.remoteKey(), value: { at }, updated_at: at }).then(r=>{ if(r && r.error) console.warn('[목소리 사용 내역 읽음 표시 저장]', r.error); }, e=>console.warn('[목소리 사용 내역 읽음 표시 저장]', e)); }catch(_){}   // 2026-12-03 결과(error)를 봄
  },
  setBadge(n){ ['tts-nav-badge','tcl-new-badge'].forEach(id=>{ const b = document.getElementById(id); if(b){ b.textContent = n > 99 ? '99+' : String(n); b.style.display = n ? '' : 'none'; } }); },
  /** 관리자 화면을 열 때: 새로 즉석으로 읽은 문장 수만 가볍게 세어 '설정' 메뉴에 배지 */
  async refreshBadge(){
    try{
      await this.loadRemote();
      let q = sb.from('tts_usage').select('id', { count:'exact', head:true }).eq('kind','live').eq('retry', false).not('text','is',null);
      const s = this.seen(); if(s) q = q.gt('created_at', s);
      const { count, error } = await q; if(error) throw error;
      const onList = !!PIPE_VIEWS[state.adminView] && document.getElementById('tc-live-card') && document.getElementById('tc-live-card').offsetParent;
      this.setBadge(onList ? 0 : (count || 0));
    }catch(_){ this.setBadge(0); }
  },
  groups(){
    const rows = (TcCredit.usage || []).filter(r=>r.kind === 'live' && r.text).slice().sort((a,b)=>new Date(a.created_at) - new Date(b.created_at));
    const out = [];
    rows.forEach(r=>{
      const t = new Date(r.created_at).getTime();
      const prov = r.provider || 'typecast';
      const g = out.find(x=>x.user_id === r.user_id && x.text === r.text && x.provider === prov && t - x.last < 60000);
      if(g){ g.count++; g.chars += Number(r.chars) || 0; g.last = t; if(r.retry) g.retries++; }
      else out.push({ user_id:r.user_id, text:r.text, purpose:r.purpose || 'other', provider:prov, note:r.note || '', at:t, last:t, count:1, retries:r.retry ? 1 : 0, chars:Number(r.chars) || 0 });
    });
    return out.reverse();
  },
  setFilter(f){ this.filter = f; this.show = 30; this.render(true); },
  /** OpenAI로 대신 읽은 이유를 쉬운 말로 */
  why(note){
    const n = String(note || '');
    if(/^안전장치/.test(n)) return n.replace(/^안전장치:\s*/, '크레딧 안전장치 — ');
    if(/^1인 한도/.test(n)) return n.replace(/^1인 한도:\s*/, '1인당 한 달 한도 — ');   // 2026-10-22j
    if(/402/.test(n)) return '타입캐스트 크레딧 부족';
    if(/429/.test(n)) return '타입캐스트 동시 처리 한도 초과';
    if(/지연|abort/i.test(n)) return '타입캐스트 응답이 12초 넘게 걸림';
    if(/TYPECAST_API_KEY/.test(n)) return '타입캐스트 키 없음';
    if(/401|403/.test(n)) return '타입캐스트 키 확인 필요';
    if(/목소리가 정해지지/.test(n)) return '타입캐스트 목소리 설정 없음';
    return n ? '타입캐스트 오류 (' + n.slice(0, 60) + ')' : '이유 알 수 없음';
  },
  _save: {},
  /** 같은 문장을 녹음본(voice_lines kind='saved')으로 한 번 만들어 두면, 다음부터는 크레딧 없이 그 파일을 재생 */
  async saveLine(btn, key){
    const text = this._save[key]; if(!text) return;
    const tts = loadTtsSettings();
    if(!confirm(`이 문장을 녹음본으로 저장할까요?\n\n"${text}"\n\n지금 면접관 목소리(${ttsEngineLabel(tts)})로 한 번 녹음해요. ${recCostWord(tts, text.length)}이 한 번 들고, 다음부터는 크레딧 없이 녹음본으로 읽어요.`)) return;
    if(btn){ btn.disabled = true; btn.textContent = '녹음하는 중…'; }
    try{
      let id = null;
      const ex = await sb.from('voice_lines').select('id').eq('text', text).limit(1);
      if(!ex.error && ex.data && ex.data[0]) id = ex.data[0].id;
      if(!id){ const ins = await sb.from('voice_lines').insert({ kind:'saved', text, is_active:true, sort_order:0 }).select('id').single(); if(ins.error) throw ins.error; id = ins.data.id; }
      else { const up = await sb.from('voice_lines').update({ is_active:true }).eq('id', id); if(up.error) throw up.error; }   // 2026-12-07 켜기가 거절돼도 녹음(크레딧)을 진행하던 것 — 결과를 봄
      const r = await callGenerateAudio(recOpts(tts, { target:'lines', ids:[id], limit:1 }));
      if(r && r.failed && r.failed.length) throw new Error(r.failed[0].error || '녹음 실패');
      await VoiceBank.load();
      showToast('녹음본으로 저장했어요. 다음부터는 크레딧 없이 읽어요');
      try{ TcCredit.load(true); }catch(_){ this.render(true); }
    }catch(e){ showToast('저장 실패: ' + (e.message || e)); if(btn){ btn.disabled = false; btn.textContent = '녹음본으로 저장'; } }
  },
  more(){ this.show += 30; this.render(true); },
  render(keepSeen){
    const el = document.getElementById('tcl-body'); if(!el) return;
    if(!TcCredit.usage){ el.innerHTML = '<div class="pipe-hint">사용 기록을 불러오지 못했어요.</div>'; return; }
    if(!keepSeen || this.prevSeen == null) this.prevSeen = this.seen();
    const prev = this.prevSeen ? new Date(this.prevSeen).getTime() : 0;
    const all = this.groups(); const f = TcCredit.fmt.bind(TcCredit);
    const today = new Date(); today.setHours(0,0,0,0);
    const tday = all.filter(g=>g.at >= today.getTime());
    const sum = list=>list.reduce((a,g)=>a + (g.provider === 'openai' ? 0 : g.chars), 0);
    const newN = all.filter(g=>g.at > prev && g.retries < g.count).length;
    const byP = {}; all.forEach(g=>{ byP[g.purpose] = (byP[g.purpose] || 0) + 1; });
    const oaN = all.filter(g=>g.provider === 'openai').length;
    const list = this.filter === 'all' ? all : this.filter === 'openai' ? all.filter(g=>g.provider === 'openai') : all.filter(g=>g.purpose === this.filter);
    // 같은 문장이 몇 번 즉석으로 읽혔는지 (문장 기준, 끝음 다시 읽기는 한 번으로)
    const rep = new Map(); all.forEach(g=>{ const k = VoiceBank._key(g.text); const o = rep.get(k) || { n:0, chars:0 }; o.n++; if(g.provider !== 'openai') o.chars += g.chars; rep.set(k, o); });
    const saveShown = new Set(); this._save = {};
    const users = {}; (state.adminUsers || []).forEach(u=>{ users[u.id] = u; });
    const nameOf = id=>{ const u = users[id]; if(u) return (u.name || u.username || '이름 없음') + (u.is_admin ? ' (관리자)' : ''); if(state.currentUser && state.currentUser.id === id) return (state.currentUser.name || '나') + ' (관리자)'; return '알 수 없음'; };
    const when = t=>{ const d = new Date(t); const p = n=>String(n).padStart(2,'0'); return `<b>${d.getMonth()+1}월 ${d.getDate()}일 ${p(d.getHours())}:${p(d.getMinutes())}</b>`; };
    const chips = [['all','전체', all.length]].concat(Object.keys(this.PURPOSE).filter(k=>byP[k]).map(k=>[k, this.PURPOSE[k][0], byP[k]])).concat(oaN ? [['openai','OpenAI로 대신 읽음', oaN]] : []);
    let html = `<div class="tcl-sum"><span>오늘 <b>${f(tday.length)}</b>문장 · <b>${f(sum(tday))}</b>크레딧</span><span>최근 30일 <b>${f(all.length)}</b>문장 · <b>${f(sum(all))}</b>크레딧</span>${newN ? `<span class="tcl-chip new">새로 ${f(newN)}개</span>` : ''}</div>`;
    if(chips.length > 2) html += `<div class="tcl-filter">${chips.map(([k,l,n])=>`<button type="button" class="${this.filter===k?'on':''}" onclick="TcLive.setFilter('${k}')">${escapeHtml(l)} ${n}</button>`).join('')}</div>`;
    if(!list.length){
      html += `<div class="tcl-list"><div class="tcl-empty">${all.length ? '이 종류의 문장은 없어요.' : '아직 즉석으로 읽은 문장이 없어요. 2026년 10월 21일부터 기록해요.'}</div></div>`;
    }else{
      html += '<div class="tcl-list">' + list.slice(0, this.show).map(g=>{
        const [pl, pc] = this.PURPOSE[g.purpose] || this.PURPOSE.other; const isNew = g.at > prev; const oa = g.provider === 'openai';
        const k = VoiceBank._key(g.text), rp = rep.get(k) || { n:1, chars:g.chars };
        const saved = !!VoiceBank.urlFor(g.text);
        const canSave = !saved && g.purpose !== 'admin_test' && (rp.n >= 2 || g.purpose !== 'ai_followup') && !saveShown.has(k);
        let foot = '';
        if(saved) foot = '<span class="tcl-chip saved">녹음본 있음 · 다음부터 크레딧 없음</span>';
        else if(canSave){ saveShown.add(k); const sk = 's' + Object.keys(this._save).length; this._save[sk] = g.text; foot = `<button type="button" class="tcl-save" onclick="TcLive.saveLine(this, '${sk}')">녹음본으로 저장 (${f(g.text.length)}크레딧 한 번)</button>`; }
        if(rp.n >= 2) foot = `<span>같은 문장 <b>${f(rp.n)}번</b> 즉석으로 읽음 · 합계 <b>${f(rp.chars)}</b>크레딧</span>` + foot;
        return `<div class="tcl-row${isNew ? ' new' : ''}${oa ? ' oa' : ''}">
          <div class="tcl-when">${when(g.at)}<span>${escapeHtml(nameOf(g.user_id))}</span></div>
          <div class="tcl-text"><div class="tcl-meta"><span class="tcl-chip ${pc}">${escapeHtml(pl)}</span>${oa ? '<span class="tcl-chip oa">OpenAI로 대신 읽음</span>' : ''}${isNew ? '<span class="tcl-chip new">새로</span>' : ''}${g.count > 1 ? `<span>${oa ? '' : '끝음 점검으로 '}${g.count}번 읽음</span>` : ''}</div>${escapeHtml(g.text)}${oa ? `<span class="tcl-why">이유: ${escapeHtml(this.why(g.note))}</span>` : ''}${foot ? `<div class="tcl-rep">${foot}</div>` : ''}</div>
          <div class="tcl-cr">${oa ? '<b>0</b><small>크레딧 · OpenAI</small>' : `<b>${f(g.chars)}</b><small>크레딧${g.count > 1 ? ` (${f(Math.round(g.chars / g.count))}×${g.count})` : ''}</small>`}</div>
        </div>`; }).join('') + (list.length > this.show ? `<button type="button" class="tcl-more" onclick="TcLive.more()">${f(Math.min(30, list.length - this.show))}개 더 보기 (남은 ${f(list.length - this.show)}개)</button>` : '') + '</div>';
    }
    el.innerHTML = html;
    if(!keepSeen){ const card = document.getElementById('tc-live-card'); if(card && card.offsetParent) this.markSeen(); }
  },
};
/* ---------------- 관리자: AI 기능 스위치 ---------------- */
async function aiFillUI(){
  await AiSwitch.load();
  const f = document.getElementById('ai-followup-toggle'), g = document.getElementById('ai-grading-toggle');
  if(f) f.checked = !!AiSwitch.settings.ai_followup; if(g) g.checked = !!AiSwitch.settings.ai_grading;
  { const tp = document.getElementById('ai-topic-toggle'); if(tp) tp.checked = AiSwitch.settings.ai_topic !== false; }
  const st = document.getElementById('ai-status');
  if(st){
    const on = AiSwitch.settings.ai_followup || AiSwitch.settings.ai_grading;
    const onMap = { followup: !!AiSwitch.settings.ai_followup, grading: !!AiSwitch.settings.ai_grading };
    const basic = AI_COST.interview('basic', onMap);
    st.textContent = AiSwitch.loaded ? (on ? `● AI 켜짐 · 기본 면접 1회 약 ${AI_COST.won(basic.total)}` : '○ 모두 꺼짐 · 비용 0원') : '설정 표가 없어요 (step6_voice_bank.sql 실행 필요)';
    st.className = 'ps-ai-state ' + (AiSwitch.loaded ? (on ? 'on' : 'off') : 'err');
  }
  aiRenderCost();
  try{ TcCredit.load(); }catch(_){}
  const ld = document.getElementById('ai-limit-daily'), lt = document.getElementById('ai-limit-total');
  if(ld && document.activeElement !== ld) ld.value = AiSwitch.limits.daily; if(lt && document.activeElement !== lt) lt.value = AiSwitch.limits.total;
  const lc = document.getElementById('ai-limit-cost');
  if(lc){ const t = Number(AiSwitch.limits.total)||0; const b = AI_COST.interview('basic').total, m = AI_COST.interview('max').total; lc.textContent = t ? `1명이 총 ${t}회를 다 쓰면 약 ${(t*b).toLocaleString()}~${(t*m).toLocaleString()}원` : ''; }
  pipeRenderStatus();
}
/* AI 설정 탭: 기능별 비용 줄 + 면접 1회 비용표 (AI_COST 기준) */
function aiRenderCost(){
  const fu = document.getElementById('ai-cost-followup'), gr = document.getElementById('ai-cost-grading'), tb = document.getElementById('ai-cost-table');
  if(!fu || !gr || !tb) return;
  const b = AI_COST.presets.basic;
  fu.innerHTML = `<i>비용</i> 꼬리질문 1개당 약 <b>${AI_COST.won(AI_COST.perFollowup())}</b> <small>(답변 분석 ${AI_COST.followupText}원 + 질문 목소리 ${AI_COST.followupVoice}원)</small> <span class="nw">→ 기본 면접 최대 ${b.fu}개 ≈ <b>${AI_COST.won(b.fu*AI_COST.perFollowup())}</b></span>`;
  gr.innerHTML = `<i>비용</i> 답변 1개당 약 <b>${AI_COST.won(AI_COST.grade)}</b> <small>(점수·예시가 든 피드백)</small> <span class="nw">→ 기본 면접 답변 ${b.q+b.fu}개 ≈ <b>${AI_COST.won((b.q+b.fu)*AI_COST.grade)}</b></span>`;
  const onMap = { followup: !!AiSwitch.settings.ai_followup, grading: !!AiSwitch.settings.ai_grading };
  const row = (key) => { const p = AI_COST.presets[key], all = AI_COST.interview(key), now = AI_COST.interview(key, onMap);
    const cell = (v, isOn) => `<td class="${isOn?'':'dim'}">${AI_COST.won(v)}</td>`;
    return `<tr><th>${p.label}</th><td class="sub">꼬리질문 최대 ${all.followups}개 · 답변 ${all.answers}개</td>${cell(all.followup, onMap.followup)}${cell(all.grade, onMap.grading)}<td class="tot">${AI_COST.won(now.total)}</td></tr>`; };
  const lim = Number(AiSwitch.limits.total)||0, people = 10;
  const nowB = AI_COST.interview('basic', onMap).total, nowM = AI_COST.interview('max', onMap).total;
  tb.innerHTML = `<div class="ps-cost-head"><b>면접 1회 예상 비용</b><small>지금 켜진 기능 기준 · 1달러 1,400원 · 추정치라 실제와 조금 다를 수 있어요(정확한 금액은 OpenAI 사용량 페이지)</small></div>
    <table class="ps-cost-table"><thead><tr><th>면접 설정</th><th></th><th>꼬리질문</th><th>채점</th><th>합계</th></tr></thead><tbody>${row('basic')}${row('max')}</tbody></table>
    <div class="ps-cost-foot">${lim ? `베타 ${people}명이 한도 ${lim}회를 전부 쓰면 최대 <b>${AI_COST.won(people*lim*nowB)}</b>(기본 설정) ~ <b>${AI_COST.won(people*lim*nowM)}</b>(최대 설정). 보통은 한도를 다 쓰지 않으니 실제는 이보다 적어요.` : ''}</div>`;
}
/* AI·음성 설정 화면: 탭 전환 + 상단 상태 요약 (2026-10-01) */
function showPipePane(name){
  if(name !== 'test'){ if(StenoLoop.running) StenoLoop.stop(); else if(StenoListener.active) StenoListener.stop('manual'); }
  document.querySelectorAll('.ps-pane').forEach(el=>el.classList.toggle('active', el.id === 'ps-pane-'+name));
  document.querySelectorAll('.ps-tab').forEach(b=>b.classList.toggle('on', b.dataset.pane === name));
  state.pipePane = name;
}
function pipeRenderStatus(){
  const ai = document.getElementById('ps-st-ai'); if(!ai) return;
  const s = AiSwitch.settings || {}, lim = AiSwitch.limits || {};
  const dot = cls => `<i class="d ${cls}"></i>`;
  const tcs = (typeof TcCredit !== 'undefined' && TcCredit.sub && TcCredit.sub.plan_credits) ? TcCredit.sub : null;
  ai.innerHTML = `<span class="nw">${dot(s.ai_followup?'on':'off')}꼬리질문 ${s.ai_followup?'켜짐':'꺼짐'}</span> <span class="nw">${dot(s.ai_grading?'on':'off')}채점 ${s.ai_grading?'켜짐':'꺼짐'}</span><br><span class="nw">한도 하루 ${lim.daily}회 · 총 ${lim.total}회</span>`
    + (tcs ? `<br><span class="nw">타입캐스트 남은 ${Math.max(0, tcs.plan_credits - tcs.used_credits).toLocaleString('ko-KR')}</span>` : '');
  const tts = (typeof loadTtsSettings === 'function') ? loadTtsSettings() : null;
  const vo = document.getElementById('ps-st-voice'); if(vo) vo.innerHTML = tts ? `${dot('on')}${escapeHtml(ttsUsesTypecast(tts) ? '타입캐스트 ' + (tts.tc.name || '') : tts.voice)} · ${ttsUsesTypecast(tts) ? (tts.tc.tempo || 1) : tts.speed}배 저장됨` : `${dot('off')}저장된 설정 없음`;
  const rs = (typeof Rec !== 'undefined' && Rec.status) ? Rec.status : null;
  const re = document.getElementById('ps-st-rec');
  if(re){
    if(rs){ const total = rs.questions.total + rs.lines.total, left = rs.questions.remaining + rs.lines.remaining; re.innerHTML = left === 0 ? `${dot('on')}녹음 완료 · ${total}개` : `${dot('warn')}${total-left} / ${total}개 · 남은 ${left}개`; }
    else re.innerHTML = `${dot('off')}상태 확인 필요`;
  }
}
async function aiToggle(feature, el){
  try{ await AiSwitch.set(feature, el.checked); showToast(feature === 'ai_topic' ? ('AI 관련 면접 질문 넣기를 ' + (el.checked ? '켰어요' : '껐어요')) : ((feature==='ai_followup'?'AI 즉석 꼬리질문':'AI 채점')+(el.checked?'을 켰어요':'을 껐어요'))); }
  catch(e){ el.checked = !el.checked; showToast('저장 실패: '+e.message); }
  aiFillUI();
}

/* ---------------- Step 3 테스트 화면: 루프 버튼과 화면 갱신 ---------------- */
function loopUI(phaseCls, phaseText){ const p=document.getElementById('loop-phase'); p.className='loop-phase '+phaseCls; p.innerHTML='<span class="dot"></span>'+escapeHtml(phaseText); }
function loopAddRow(role, text, cls){
  const t=document.getElementById('loop-transcript');
  const live=t.querySelector('.t-row.live'); if(live) live.remove();
  const label = role==='candidate' ? '면접자' : (role==='interviewer-mock' ? '면접관 (템플릿 꼬리질문)' : '면접관');
  t.insertAdjacentHTML('beforeend', `<div class="t-row ${role==='candidate'?'':'ai'} ${role==='interviewer-mock'?'fallback':''} ${cls||''}"><b>${label}</b>${escapeHtml(text)}</div>`);
  t.scrollTop = t.scrollHeight;
}
async function loopStart(){
  pipeInit();
  if(StenoLoop.running) return;
  if(!StenoListener.supported()){ showToast('이 브라우저는 음성 인식을 지원하지 않아 답변을 직접 입력하게 돼요. 크롬 또는 엣지를 권장합니다.'); }
  StenoVoice.applySettings(); const lv=document.getElementById('loop-openai-voice'); if(lv){ lv.value = StenoVoice.openaiVoice; }
  document.getElementById('loop-start-btn').style.display='none'; document.getElementById('loop-stop-btn').style.display='';
  document.getElementById('loop-stage').style.display=''; document.getElementById('loop-transcript').innerHTML=''; document.getElementById('loop-summary').textContent='';
  document.getElementById('loop-progress').textContent='';
  const opt = {
    fieldId: document.getElementById('pipe-field').value, diff: document.getElementById('pipe-diff').value || null,
    pressure: document.getElementById('pipe-pressure').value,
    count: parseInt(document.getElementById('loop-count').value,10), maxFollowups: 1, followupTotal: parseInt(document.getElementById('loop-followups').value,10),
    silenceMs: Math.round(parseFloat(document.getElementById('pipe-silence').value||'1.8')*1000), maxAnswerMs: Math.round(parseFloat(document.getElementById('pipe-maxsec').value||'90')*1000),
  };
  let cur = {index:0,total:0};
  await StenoLoop.run(opt, (type, d)=>{
    if(type==='questions') document.getElementById('loop-progress').textContent = `질문 ${d.list.length}개 준비 (${d.source==='db'?'DB':'HTML 문제은행'}) · 압박 ${opt.pressure} · 목소리 ${StenoVoice.provider}`;
    else if(type==='question'){ cur=d; document.getElementById('loop-progress').textContent = `질문 ${d.index} / ${d.total}`; }
    else if(type==='speaking'){ loopUI('speaking','면접관이 말하는 중'); loopAddRow(d.role||'interviewer', d.text); }
    else if(type==='listening'){ loopUI('listening','면접자 답변을 듣는 중 · 말씀하세요'); }
    else if(type==='interim'){ const t=document.getElementById('loop-transcript'); let live=t.querySelector('.t-row.live'); if(!live){ t.insertAdjacentHTML('beforeend','<div class="t-row live"><b>면접자 (인식 중)</b><span></span></div>'); live=t.querySelector('.t-row.live'); } live.querySelector('span').textContent=d.text; t.scrollTop=t.scrollHeight; }
    else if(type==='listen-state'){ if(d.name==='silence') loopUI('listening', `말이 멈췄어요 · ${d.extra!=null?d.extra.toFixed(1):''}초 후 답변으로 처리`); else if(d.name==='speaking') loopUI('listening','면접자 말하는 중…'); }
    else if(type==='answer'){ loopAddRow('candidate', d.text); }
    else if(type==='thinking'){ loopUI('thinking','면접관이 답변을 듣고 생각하는 중…'); }
    else if(type==='listen-typed'){
      // 테스트 화면에서는 직접 입력 폴백을 간단한 입력창으로 처리
      loopUI('listening','마이크를 쓸 수 없어 직접 입력 대기 중');
      const t=document.getElementById('loop-transcript');
      t.insertAdjacentHTML('beforeend', `<div class="t-row live typed"><b>면접자 (직접 입력)</b><input type="text" class="pipe-input" style="width:70%;margin-right:6px;" value="${escapeHtml(d.partial||'')}" placeholder="답변을 입력하고 제출"> <button class="btn btn-sm" onclick="const r=this.parentElement; StenoLoop.submitAnswer(r.querySelector('input').value); r.remove();">제출</button></div>`);
      t.scrollTop=t.scrollHeight;
    }
    else if(type==='skipped'){ loopAddRow('candidate','(답변 없음 · 건너뜀)'); }
    else if(type==='error'){ showToast(d.message); }
    else if(type==='done' || type==='aborted'){
      loopUI('done', type==='done' ? '면접 종료' : '면접 중단됨');
      const st=d.stats; const secs=Math.round((st.endedAt-st.startedAt)/1000);
      document.getElementById('loop-summary').innerHTML = `총 ${Math.floor(secs/60)}분 ${secs%60}초 · 질문 ${st.questions}개 · 답변 ${st.answers}회 · 꼬리질문 ${st.followups}회 (AI ${st.llm} / 템플릿 ${st.mock})`
        + ` &nbsp; <a href="javascript:void(0)" onclick="loopCopy()" style="color:var(--blue-600);font-weight:600;">대화 기록 복사</a>`;
      document.getElementById('loop-start-btn').style.display=''; document.getElementById('loop-stop-btn').style.display='none';
    }
  });
}
function loopStop(){ StenoLoop.stop(); }
function loopCopy(){
  const txt = StenoLoop.transcript.map(t=>(t.role==='candidate'?'면접자: ':'면접관: ')+t.text).join('\n');
  if(navigator.clipboard){ navigator.clipboard.writeText(txt).then(()=>showToast('대화 기록을 복사했어요')).catch(()=>showToast('복사하지 못했어요. 화면을 한 번 누른 뒤 다시 해 주세요','warn')); }   // 2026-12-09 창이 뒤에 있거나 권한이 없으면 복사가 거절돼 아무 말 없이 끝나던 것 else { showToast('복사를 지원하지 않는 브라우저예요'); }
}
// 'speaking' 이벤트에 role을 실어주기 위한 작은 보정: say()가 role을 emit하도록 래핑
(function(){ const orig = StenoLoop.run.bind(StenoLoop); StenoLoop.run = function(opt, onEvent){ const wrapped = (type,d)=>{ if(type==='speaking'){ const last=this.transcript[this.transcript.length-1]; d.role = last ? last.role : 'interviewer'; } onEvent && onEvent(type,d); }; return orig(opt, wrapped); }; })();

/* ---------------- Step 1·2 테스트 화면 (관리자 → 대화 파이프라인 테스트) ---------------- */
function pipeSetListenUI(cls, text, timer){
  const box = document.getElementById('pipe-listen-box'); if(!box) return;
  box.className = 'listen-box' + (cls ? ' '+cls : '');
  document.getElementById('pipe-listen-state').textContent = text;
  document.getElementById('pipe-listen-timer').textContent = timer || '';
}
async function pipeToggleListening(){
  if(StenoListener.active){ StenoListener.stop('manual'); return; }
  if(!pipe.question){ showToast('먼저 "① 질문 뽑기"를 눌러주세요'); return; }
  if(pipe.followups >= STEP1.maxFollowupsPerQuestion){ showToast('이 질문은 꼬리질문 3회를 다 썼어요. 새 질문을 뽑아주세요.'); return; }
  StenoDialog.stopSpeaking();   // 면접관 목소리가 마이크로 들어가지 않도록
  const silenceMs = Math.round(parseFloat(document.getElementById('pipe-silence').value||'1.8')*1000);
  const maxMs = Math.round(parseFloat(document.getElementById('pipe-maxsec').value||'90')*1000);
  const ta = document.getElementById('pipe-answer'); ta.value=''; ta.readOnly = true;
  const btn = document.getElementById('pipe-mic-btn'); btn.textContent='■ 답변 끝내기'; btn.classList.add('on');
  document.getElementById('pipe-vad').textContent = '';
  const ok = await StenoListener.start({
    onLevel: lv=>{ document.getElementById('pipe-level').style.width = Math.max(4, Math.round(lv*100))+'%'; },
    onInterim: text=>{ ta.value = text; ta.scrollTop = ta.scrollHeight; },
    onState: (name, extra)=>{
      if(name==='listening') pipeSetListenUI('listening', '듣는 중 · 말씀하세요', '');
      else if(name==='speaking') pipeSetListenUI('speaking', '말하는 중…', '');
      else if(name==='silence') pipeSetListenUI('silence', '말이 멈췄어요 · 잠시 후 답변으로 처리', extra!=null ? extra.toFixed(1)+'초' : '');
    },
    onError: msg=>{ pipeSetListenUI('error', msg, ''); showToast(msg); },
    onEnd: ({reason, text, durMs})=>{
      ta.readOnly = false; btn.textContent='🎤 말로 답변하기'; btn.classList.remove('on');
      document.getElementById('pipe-level').style.width='4%';
      const why = {silence:'말이 끝난 것을 감지', manual:'직접 종료', max:'최대 답변 시간 도달', 'no-speech':'말소리가 감지되지 않음', error:'오류로 중단', restart:'다시 시작'}[reason] || reason;
      if(reason==='error') return;
      if(!text.trim()){ pipeSetListenUI('', `종료 (${why}) · 인식된 답변이 없어요`, ''); return; }
      ta.value = text;
      pipeSetListenUI('done', `답변 수신 완료 (${why}) · ${(durMs/1000).toFixed(1)}초 · ${text.replace(/\s/g,'').length}자`, '');
      document.getElementById('pipe-vad').textContent = `VAD: ${why} → 답변 텍스트로 확정`;
      if(document.getElementById('pipe-auto-followup').checked && reason!=='restart') pipeGenerateFollowup();
    },
  }, { silenceMs, maxMs });
  if(!ok){ ta.readOnly=false; btn.textContent='🎤 말로 답변하기'; btn.classList.remove('on'); }
}
const pipe = { field:'court', question:null, history:[], followups:0 };

function pipeInit(){
  showPipePane(state.pipePane || 'ai');
  ttsFillUI(); aiFillUI(); if(!Rec.status) recStatus(true);
  pipeRenderStatus();
  const vs = document.getElementById('loop-voice');
  if(vs && !vs._wired){ vs._wired=true; vs.addEventListener('change', ()=>{ document.getElementById('loop-openai-voice-wrap').style.display = 'none'; }); }
  const sel = document.getElementById('pipe-field');
  if(!sel || sel.options.length) return;
  sel.innerHTML = FIELDS.map(f=>`<option value="${f.id}"${f.id==='court'?' selected':''}>${f.name}</option>`).join('');
}
async function pipePickQuestion(){
  pipeInit();
  if(StenoListener.active) StenoListener.stop('restart');
  pipeSetListenUI('', '마이크 꺼짐 · 버튼을 누르고 말씀하세요', '');
  const fieldId = document.getElementById('pipe-field').value;
  const diff = document.getElementById('pipe-diff').value;
  const qEl = document.getElementById('pipe-question');
  qEl.textContent = '질문을 뽑는 중…';
  const list = await StenoDialog.pickQuestions(fieldId, 1, diff);
  const item = list[0];
  if(!item){ qEl.textContent = '이 분야에 질문이 없어요.'; return; }
  pipe.field = fieldId; pipe.question = item; pipe.history = []; pipe.followups = 0;
  qEl.textContent = item.q;
  const spoken = spokenOf(item);
  document.getElementById('pipe-hint').textContent = (spoken !== item.q ? '면접관이 말하는 문장: '+spoken+'  ' : '') + (item.hint ? '참고: '+item.hint : '');
  const src = document.getElementById('pipe-source');
  src.innerHTML = StenoDialog.lastSource === 'db'
    ? `<span style="color:var(--success);">● DB(questions 테이블)에서 가져옴</span> · ${item.bank||''} · ${item.category||''} · 난이도 ${item.diff||''}`
    : `<span style="color:var(--amber-600);">● HTML 안의 문제은행에서 가져옴</span> (DB 연결 안 됨: ${escapeHtml(StenoDialog.lastError||'설정 꺼짐')})`;
  document.getElementById('pipe-answer').value = '';
  pipeRenderHistory();
  document.getElementById('pipe-followup').innerHTML = '<span style="color:var(--slate-400);">아직 생성된 꼬리질문이 없어요.</span>';
  document.getElementById('pipe-meta').textContent = '';
  if(document.getElementById('pipe-speak').checked) StenoDialog.speak(spokenOf(item));
}
async function pipeGenerateFollowup(){
  if(!pipe.question){ showToast('먼저 "① 질문 뽑기"를 눌러주세요'); return; }
  const answer = document.getElementById('pipe-answer').value.trim();
  if(!answer){ showToast('② 답변을 입력해 주세요'); return; }
  if(pipe.followups >= STEP1.maxFollowupsPerQuestion){ showToast(`이 질문에는 꼬리질문을 ${STEP1.maxFollowupsPerQuestion}번까지만 이어가요. 새 질문을 뽑아주세요.`); return; }
  const btn = document.getElementById('pipe-gen-btn'); btn.disabled = true; btn.textContent = '생성 중…';
  const fEl = document.getElementById('pipe-followup'); fEl.className = 'pipe-followup'; fEl.textContent = 'AI 면접관이 답변을 듣고 생각하는 중…';
  const t0 = Date.now();
  // 마지막 면접관 발화(원 질문 또는 직전 꼬리질문)에 대한 답변으로 기록
  const lastAsk = pipe.history.length ? pipe.history[pipe.history.length-1].text : pipe.question.q;
  pipe.history.push({ role:'candidate', text: answer });
  const r = await StenoDialog.followup({
    fieldId: pipe.field, question: lastAsk, answer,
    reference: pipe.question.ref, history: pipe.history.slice(0,-1),
    pressure: document.getElementById('pipe-pressure').value, rootQuestion: pipe.question.q, followupsDone: pipe.followups,
  });
  if(!r){ pipe.history.pop(); fEl.textContent = '답변이 질문과 맞지 않거나 너무 짧아 꼬리질문 없이 다음 질문으로 넘어가요 (규칙 꼬리질문).'; fEl.className = 'pipe-followup fallback'; btn.disabled = false; btn.textContent = '③ 꼬리질문 생성'; return; }
  pipe.history.push({ role:'interviewer', text: r.followup });
  pipe.followups += 1;
  fEl.textContent = r.followup;
  fEl.className = 'pipe-followup' + (r.source==='mock' ? ' fallback' : '');
  document.getElementById('pipe-meta').innerHTML = r.source==='llm'
    ? `<span style="color:var(--success);">● OpenAI 생성</span> · 모델 ${escapeHtml(r.model)} · ${((Date.now()-t0)/1000).toFixed(1)}초 · 의도: ${r.intent}` + (r.evaluation ? `<br>채점자 메모: ${escapeHtml(r.evaluation)}` : '')
    : `<span style="color:var(--amber-600);">● 템플릿 꼬리질문으로 대체</span> (Edge Function 실패: ${escapeHtml(r.error||'설정 꺼짐')})`;
  pipeRenderHistory();
  document.getElementById('pipe-answer').value = '';
  btn.disabled = false; btn.textContent = '③ 꼬리질문 생성';
  if(document.getElementById('pipe-speak').checked) StenoDialog.speak(r.followup);
}
function pipeRenderHistory(){
  const el = document.getElementById('pipe-history');
  if(!pipe.question){ el.innerHTML = ''; return; }
  const rows = [{role:'interviewer', text: pipe.question.q}].concat(pipe.history);
  el.innerHTML = rows.map(h=>`<div class="h-row ${h.role==='interviewer'?'ai':''}"><b>${h.role==='interviewer'?'면접관':'면접자'}</b>${escapeHtml(h.text)}</div>`).join('');
}
function pipeReset(){ pipe.history = []; pipe.followups = 0; pipeRenderHistory(); document.getElementById('pipe-followup').innerHTML = '<span style="color:var(--slate-400);">아직 생성된 꼬리질문이 없어요.</span>'; document.getElementById('pipe-meta').textContent=''; }
function pipeStop(){ if(StenoLoop.running) StenoLoop.stop(); StenoDialog.stopSpeaking(); if(StenoListener.active) StenoListener.stop('manual'); }

/* ---------------- 관리자: CSV 내보내기 (엑셀에서 바로 열림) ---------------- */
function csvCell(v){
  let s = (v == null) ? '' : String(v);
  // 2026-12-09 글이 = + - @ (또는 탭·줄 바꿈)으로 시작하면 엑셀이 수식으로 읽음 — 학생 이름을 '=HYPERLINK(…)'로 가입하면 교직원이 연습기록 엑셀을 열 때 다른 학생 이메일을 밖으로 보내는 링크가 되고, '- 분위기 편함'처럼 쓴 팁은 #NAME?으로 보이던 것. 글자 값만 앞에 ' 를 붙여 글로 읽게 함 (숫자는 그대로)
  if(typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
}
function downloadCsv(filename, rows){
  const body = rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['﻿' + body], {type:'text/csv;charset=utf-8;'});   // BOM: 엑셀 한글 깨짐 방지
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}
function todayStamp(){
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
}
function exportUsersCsv(){
  const users = state.adminUsers || [];
  if(!users.length){ showToast('내보낼 수강생이 없어요.'); return; }
  const byUser = state.adminRecordsByUser || {};
  const rows = [['이름','휴대폰 번호','상태','이용 기간','관리자 메모','부여된 권한','연습 횟수','평균 점수','최고 점수','최근 연습일','가입일','관리자 여부']];
  users.forEach(u=>{
    const recs = byUser[u.id] || [];
    const avg = recs.length ? Math.round(recs.reduce((s,r)=>s+(r.score||0),0)/recs.length) : '';
    const best = recs.length ? Math.max(...recs.map(r=>r.score||0)) : '';
    const perms = (u.allowed_fields||[]).map(id=>{ const f=FIELDS.find(x=>x.id===id); return f?f.name:id; }).join(' / ');
    rows.push([u.name||'', u.phone||'', u.status||'준비 중', u.access_until ? String(u.access_until).slice(0,10) : '', u.note||'', perms, recs.length, avg, best,
      recs.length ? formatDateFull(recs[0].created_at) : '', formatDateFull(u.created_at), u.is_admin ? 'Y' : '']);
  });
  downloadCsv(`ZAVAPASS_수강생목록_${todayStamp()}.csv`, rows);
  showToast('수강생 목록 CSV를 내려받았어요');
}
function exportRecordsCsv(){
  const recs = state.adminRecords || [];
  if(!recs.length){ showToast('내보낼 면접 기록이 없어요.'); return; }
  const nameOf = {}; const phoneOf = {};
  (state.adminUsers||[]).forEach(u=>{ nameOf[u.id] = u.name || ''; phoneOf[u.id] = u.phone || ''; });
  const rows = [['일시','이름','휴대폰 번호','분야','점수','문항 수','소요 시간']];
  recs.forEach(r=>{
    rows.push([formatDateFull(r.created_at), nameOf[r.user_id] || '(삭제된 계정)', phoneOf[r.user_id] || '', r.field_name||'', r.score, r.question_count, r.duration_label ? durText(r.duration_label) : '']);   // 2026-12-09 "3:20"을 엑셀이 3시간 20분(시각)으로 읽던 것 → "3분 20초" (학교 관리 엑셀과 같게)
  });
  downloadCsv(`ZAVAPASS_면접기록_${todayStamp()}.csv`, rows);
  showToast('면접 기록 CSV를 내려받았어요');
}

/* ---------------- 관리자: 수강생 상세 (기록·점수 추이·메모·상태) ---------------- */
function copyText(t, msg){ try{ navigator.clipboard.writeText(t).then(()=>showToast(msg||'복사했어요'), ()=>showToast('복사하지 못했어요. 직접 선택해서 복사해 주세요')); }catch(e){ showToast('복사하지 못했어요. 직접 선택해서 복사해 주세요'); } }
/* 관리자: 면접자 임시 비밀번호 발급 (Edge Function admin-set-password · 2026-10-06).
   2026-10-07: 임시 비밀번호로 처음 로그인하면 본인이 한 번 새 비밀번호를 정함 (step9 · modal-newpw). 그 뒤 변경은 다시 관리자만 */
function renderAuPwState(u){
  const el = document.getElementById('au-pw-state'); if(!el) return;
  if(u && u.must_change_password){ el.className='au-pw-state wait'; el.textContent = '임시 비밀번호 사용 중 · 아직 새 비밀번호를 정하지 않았어요' + (u.temp_password_at ? ' (발급 '+formatDateFull(u.temp_password_at)+')' : ''); }
  else if(u && u.password_changed_at){ el.className='au-pw-state done'; el.textContent = '본인이 새 비밀번호를 정함 · '+formatDateFull(u.password_changed_at); }
  else { el.className='au-pw-state'; el.textContent=''; }
}
async function adminResetPassword(){
  const userId = state.editingUserId; const u = (state.adminUsers||[]).find(x=>x.id===userId); if(!u) return;
  if(!confirm(`${u.name||'이 면접자'} 님의 비밀번호를 새 임시 비밀번호로 바꿀까요?\n기존 비밀번호로는 더 이상 로그인할 수 없어요.`)) return;
  const btn = document.getElementById('au-pw-btn'), box = document.getElementById('au-pw-result');
  btn.disabled = true; btn.textContent = '만드는 중…';
  try{
    const { data: sess } = await sb.auth.getSession(); const token = sess && sess.session && sess.session.access_token;
    if(!token) throw new Error('로그인 정보가 없어요. 다시 로그인해 주세요.');
    // 2026-12-09 시간 제한(zvFetch) — 대답 없으면 버튼이 "만드는 중…"에 멈춰 있던 것
    const res = await zvFetch(SUPABASE_URL + '/functions/v1/admin-set-password', { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer '+token, 'apikey': SUPABASE_ANON_KEY }, body: JSON.stringify({ user_id: userId }) });
    let data = null; try{ data = await res.json(); }catch(_){}
    if(!res.ok || !data || !data.ok){
      const msg = (data && data.error) || ('오류 ' + res.status);
      throw new Error(res.status===404 ? 'admin-set-password 함수가 아직 배포되지 않았어요. (가이드 "비밀번호 임시 발급" 참고)' : msg);
    }
    box.style.display = '';
    box.innerHTML = `<div class="au-pw-code"><span id="au-pw-code">${escapeHtml(data.password)}</span><button type="button" class="btn-manage" onclick="copyText(document.getElementById('au-pw-code').textContent, '임시 비밀번호를 복사했어요')">복사</button></div>
      <p>이 창을 닫으면 다시 볼 수 없어요. ${escapeHtml(u.name||'면접자')} 님에게 전달해 주세요. 이 비밀번호로 처음 로그인하면 본인이 쓸 새 비밀번호를 한 번 정하게 돼요.</p>`;
    u.must_change_password = true; u.temp_password_at = new Date().toISOString(); renderAuPwState(u);
    btn.textContent = '다시 만들기';
    showToast('임시 비밀번호를 만들었어요');
  }catch(err){
    box.style.display = ''; box.innerHTML = `<p class="au-pw-err">${escapeHtml(err.message||String(err))}</p>`;
    btn.textContent = '임시 비밀번호 만들기';
  }finally{ btn.disabled = false; }
}
/* 2026-10-22l: 면접자 상세 → 이용 빈도. AI 면접 한도는 면접자 화면에서 뺐으니, 얼마나 자주 쓰는지는 관리자가 여기서 봄 */
const AuFreq = {
  key(d){ return new Date(new Date(d).getTime() + 9*3600000).toISOString().slice(0,10); },   // 한국 날짜
  async load(userId, u){
    const box = document.getElementById('au-freq'); if(!box) return;
    if(!u || u.is_admin){ box.innerHTML = ''; return; }
    box.innerHTML = '<div class="auf-head"><b>이용 빈도</b><small>불러오는 중…</small></div>';
    let ai = null;
    try{
      const since = new Date(Date.now() - 31*86400000).toISOString();
      const { data, error } = await sb.from('ai_usage').select('used_on,used_at').eq('user_id', userId).gte('used_at', since).limit(2000);
      if(error) throw error; ai = data || [];
    }catch(e){ console.warn('[이용 빈도 조회 실패]', e.message||e); }
    if(state.editingUserId !== userId) return;
    box.innerHTML = this.html(ai, (state.adminRecordsByUser||{})[userId] || [], u);
  },
  html(ai, recs, u){
    const DAY = 86400000, now = Date.now(), lim = Number((AiSwitch.limits||{}).daily) || 0;
    const days = []; for(let i=13;i>=0;i--) days.push(this.key(now - i*DAY));
    const in30 = new Set(); for(let i=0;i<30;i++) in30.add(this.key(now - i*DAY));
    const in7 = new Set(days.slice(-7));
    const aiBy = {}; (ai||[]).forEach(r=>{ const k = r.used_on ? String(r.used_on).slice(0,10) : this.key(r.used_at); aiBy[k] = (aiBy[k]||0) + 1; });
    const recBy = {}; recs.forEach(r=>{ if(!r.created_at) return; const k = this.key(r.created_at); recBy[k] = (recBy[k]||0) + 1; });
    const sum = (by, set)=>Object.entries(by).filter(([k])=>set.has(k)).reduce((t,[,n])=>t+n, 0);
    const daysUsed = (by, set)=>Object.entries(by).filter(([k,n])=>set.has(k) && n>0).length;
    const ai7 = sum(aiBy, in7), ai30 = sum(aiBy, in30), aiD7 = daysUsed(aiBy, in7), aiD30 = daysUsed(aiBy, in30);
    const full30 = lim ? Object.entries(aiBy).filter(([k,n])=>in30.has(k) && n >= lim).length : 0;
    const rec7 = sum(recBy, in7);
    const lastAi = (ai||[]).reduce((m,r)=>{ const t = new Date(r.used_at||r.used_on).getTime(); return t > m ? t : m; }, 0);
    const lastTxt = !lastAi ? '없음' : (this.key(lastAi) === this.key(now) ? '오늘' : `${Math.max(1, Math.round((new Date(this.key(now)) - new Date(this.key(lastAi))) / DAY))}일 전`);
    const avg = aiD30 ? (ai30 / aiD30) : 0;
    const today = this.key(now), wk = ['일','월','화','수','목','금','토'];
    const head = days.map(k=>{ const d = new Date(k + 'T00:00:00+09:00'); return `<span class="d${k===today?' today':''}" title="${k}${k===today?' (오늘)':''} ${wk[d.getDay()]}요일">${d.getDate()}</span>`; }).join('');
    const md = k=>{ const d = new Date(k + 'T00:00:00+09:00'); return (d.getMonth()+1) + '/' + d.getDate(); };
    const rowAi = ai ? days.map(k=>{ const n = aiBy[k]||0; return `<span class="auf-c${n ? ' on' : ''}${lim && n >= lim ? ' full' : ''}" title="${k} AI 면접 ${n}번${lim && n >= lim ? ' (하루 한도까지 씀)' : ''}">${n || '·'}</span>`; }).join('') : `<span style="grid-column:2 / -1;color:var(--slate-400);text-align:left;">AI 면접 기록을 불러오지 못했어요</span>`;
    const rowRec = days.map(k=>{ const n = recBy[k]||0; return `<span class="auf-c p${n ? ' on' : ''}" title="${k} 끝까지 마친 면접 ${n}번">${n || '·'}</span>`; }).join('');
    const f = n=>Number(n).toLocaleString();
    return `<div class="auf-head"><b>이용 빈도</b><small>관리자만 보여요 · 면접자 화면에는 남은 횟수가 나오지 않아요</small></div>
      <div class="auf-sum">
        <span>최근 7일 AI 면접 <b>${f(ai7)}</b>번 · <b>${aiD7}</b>일 사용</span>
        <span>최근 30일 <b>${f(ai30)}</b>번${aiD30 ? ` · 쓴 날 하루 평균 <b>${avg.toFixed(1).replace(/\.0$/,'')}</b>번` : ''}</span>
        ${lim ? `<span class="${full30 ? 'warn' : ''}">하루 한도(${lim}번)까지 쓴 날 <b>${full30}</b>일</span>` : ''}
        <span>마지막 AI 면접 <b>${lastTxt}</b></span>
        <span>최근 7일 끝까지 마친 면접 <b>${f(rec7)}</b>번</span>
      </div>
      <div class="auf-grid"><span></span>${head}<span class="lb">AI</span>${rowAi}<span class="lb">완료</span>${rowRec}</div>
      <div class="auf-note">최근 14일(${md(days[0])}~${md(today)}, 주황 날짜가 오늘) · AI = 그날 시작한 AI 면접 수(주황이 진할수록 하루 한도에 가까움) · 완료 = 끝까지 마쳐 기록이 남은 면접 수</div>`;
  },
};
function openAdminUserDetail(userId){
  const u = (state.adminUsers || []).find(x=>x.id===userId);
  if(!u) return;
  state.editingUserId = userId;
  const recs = (state.adminRecordsByUser && state.adminRecordsByUser[userId]) || [];
  const avg = recs.length ? Math.round(recs.reduce((s,r)=>s+(r.score||0),0)/recs.length) : null;
  const best = recs.length ? Math.max(...recs.map(r=>r.score||0)) : null;
  const allowedNames = (u.allowed_fields||[]).map(id=>{ const f=FIELDS.find(x=>x.id===id); return f?f.name:id; });

  document.getElementById('au-title').textContent = u.name || '수강생';
  { const pr = document.getElementById('au-pw-result'); if(pr){ pr.style.display='none'; pr.innerHTML=''; } const pb = document.getElementById('au-pw-btn'); if(pb){ pb.disabled=false; pb.textContent='임시 비밀번호 만들기'; } renderAuPwState(u); }
  document.getElementById('au-desc').textContent =
    `${u.email ? '아이디 '+u.email+' · ' : ''}가입 ${formatDateFull(u.created_at)} · 권한: ${allowedNames.length ? allowedNames.join(', ') : '없음'}`;

  // 상태 · 메모
  const statusSel = document.getElementById('au-status');
  // 2026-12-09 학교 관리에서 '이용 중지'한 사람은 목록에 그 값이 없어 '준비 중'으로 잡혀, 메모만 고쳐 저장해도 이용 중지가 기록 없이 풀리던 것 → 지금 값을 목록에 넣어 그대로 둠
  statusSel.innerHTML = USER_STATUSES.concat(u.status && !USER_STATUSES.includes(u.status) ? [u.status] : []).map(s=>`<option value="${s}"${(u.status||'준비 중')===s?' selected':''}>${s}</option>`).join('');
  document.getElementById('au-note').value = u.note || '';
  document.getElementById('au-phone').value = u.phone || '';
  document.getElementById('au-until').value = u.access_until ? String(u.access_until).slice(0,10) : '';
  document.getElementById('au-ai').value = u.ai_override || '';
  const ua = accessInfo(u.access_until);
  document.getElementById('au-until-hint').textContent = !ua.until ? '기한 없음 (이 날짜까지만 연습 가능하게 하려면 면접일을 넣어 주세요)' : (ua.expired ? `${ua.label}에 이용 기간이 끝났어요 — 날짜를 늘리면 다시 연습할 수 있어요` : `${ua.label}까지 · ${ua.daysLeft===0?'오늘까지':ua.daysLeft+'일 남음'}`);

  // 요약 숫자
  const usg = (state.adminAiUsage||{})[userId] || { used_today:0, used_total:0 };
  const totalCap = AiSwitch.limits.total + (u.ai_bonus||0);
  document.getElementById('au-stats').innerHTML = `
    <div class="admin-stat"><div class="num">${recs.length}</div><div class="lbl">연습 횟수</div></div>
    <div class="admin-stat"><div class="num">${avg!=null ? avg+'<i>점</i>' : '–'}</div><div class="lbl">평균 점수</div></div>
    <div class="admin-stat"><div class="num">${best!=null ? best+'<i>점</i>' : '–'}</div><div class="lbl">최고 점수</div></div>
    ${u.is_admin ? '' : `<div class="admin-stat ai"><div class="num">${usg.used_total}<i>/${totalCap}회</i></div><div class="lbl">AI 면접 사용 · 오늘 ${usg.used_today}/${AiSwitch.limits.daily}${u.ai_bonus ? ` · 추가 +${u.ai_bonus}` : ''}</div>
      <div class="au-ai-actions"><button class="btn-manage" onclick="adminAddAiBonus('${userId}', 10)">횟수 +10</button><button class="btn-manage" onclick="adminAddAiBonus('${userId}', 30)">+30</button><button class="btn-manage" onclick="adminResetAiUsage('${userId}')" title="이 사람의 AI 면접 사용 기록을 0으로 되돌려요">사용 기록 초기화</button></div></div>`}
    ${(u.is_admin || isStaffAcct(u)) ? '' : (()=>{ const e = TcCap.eff(u); const f = TcCredit.fmt.bind(TcCredit); const used = TcCredit.usage ? TcCap.used(userId) : null;   // 2026-10-23m 사람별 목소리 크레딧
      return `<div class="admin-stat ai tcap-stat"><div class="num">${used == null ? '–' : f(used)}<i>/${e.cap ? f(e.cap) : '한도 없음'}</i></div><div class="lbl">이번 달 목소리 크레딧 · ${e.own ? (e.base ? '매달 ' + f(e.base) + ' (따로 정함)' : '한도 없음 (따로 정함)') : '기본 한도'}${e.bonus ? ' · 이번 달 +' + f(e.bonus) : ''}</div>
      <div class="au-ai-actions"><button class="btn-manage" onclick="TcCap.open('${userId}')">한도 바꾸기</button></div></div>`; })()}
  `;

  try{ AuFreq.load(userId, u); }catch(_){}   // 2026-10-22l 이용 빈도 (관리자만 봄)
  { const nb = document.getElementById('au-notes'); if(nb){ nb.innerHTML = ''; if(!u.is_admin) PNotes.adminHtml(userId).then(h=>{ if(state.editingUserId === userId) nb.innerHTML = h; }); } }   // 2026-10-22t 체크한 질문·내 답변

  // 2026-10-12: 기기 정보 (한 계정 한 기기)
  { const box = document.getElementById('au-devices');
    if(box){
      const di = u.is_admin ? null : adminDeviceInfo(userId);
      if(!di || (!di.s && !di.d)){ box.innerHTML = u.is_admin ? '' : '<div class="au-dev-empty">아직 기기 기록이 없어요. 다음 로그인부터 쌓여요.</div>'; }
      else {
        const devs = di.d ? Object.entries(di.d.devices).sort((a,b)=>b[1].n-a[1].n) : [];
        box.innerHTML = `<div class="au-dev-head"><b>기기</b>${di.warn ? '<span class="up-dev-tag">기기 주의</span>' : ''}<small>최근 7일 기기 ${di.dev7}대 · 다른 기기로 넘어간 로그인 ${di.rep7}회${di.d && di.d.kicked7 ? ` · 접속 종료 안내 ${di.d.kicked7}회` : ''}</small></div>`
          + (di.s ? `<div class="au-dev-now">지금 쓰는 기기 <b>${escapeHtml(di.s.device||'정보 없음')}</b> · 마지막 확인 ${agoLabel(di.s.last_seen)} · 누적 기기 전환 ${di.s.takeovers||0}회</div>` : '')
          + (devs.length ? `<ul class="au-dev-list">${devs.map(([name,v])=>`<li><span>${escapeHtml(name)}</span><em>로그인 ${v.n}회 · 마지막 ${formatDateShort(v.last)}</em></li>`).join('')}</ul><p class="au-dev-note">최근 14일 기록이에요. 같은 사람이 PC와 휴대폰을 번갈아 쓰면 2대로 보일 수 있어요. 짧은 시간에 서로 다른 기기가 계속 바뀌면 계정 공유를 의심해 볼 수 있어요.</p>` : '');
      }
    }
  }
  // 점수 추이 (최근 8회, 오래된 순)
  const trend = recs.slice(0,8).slice().reverse();
  const trendEl = document.getElementById('au-trend');
  if(trend.length >= 2){
    const maxScore = Math.max(...trend.map(t=>t.score||0));
    trendEl.innerHTML = trend.map(t=>`
      <div class="trend-col">
        <div class="trend-score">${t.score}</div>
        <div class="trend-bar${(t.score||0)===maxScore?' top':''}" style="height:${8+((t.score||0)/100*92)}%"></div>
        <div class="trend-date">${formatDateShort(t.created_at)}</div>
      </div>`).join('');
    trendEl.style.display = '';
  }else{
    trendEl.innerHTML = '';
    trendEl.style.display = 'none';
  }

  // 기록 목록 (클릭 → 문항별 답변)
  const listEl = document.getElementById('au-records');
  listEl.innerHTML = recs.length
    ? recs.map(r=>`
        <div class="record-list-row" onclick="openRecordDetailFromAdmin('${r.id}')">
          <div>
            <div class="history-field">${escapeHtml(r.field_name || '')}</div>
            <div class="history-meta">${formatDateFull(r.created_at)} · ${r.question_count}문항${r.duration_label ? ' · '+escapeHtml(durText(r.duration_label)) : ''}</div>
          </div>
          <span class="score-pill ${r.score<75?'mid':''}">${r.score}점</span>
        </div>`).join('')
    : '<div class="qa-empty">아직 연습 기록이 없어요.</div>';

  const roleBtn = document.getElementById('au-admin-role-btn');
  const isSelf = !!(state.currentUser && u.id === state.currentUser.id);
  roleBtn.style.display = 'none';   // 2026-10-21q 위쪽 '계정 구분'으로 옮김
  paintAcctRole(u);
  roleBtn.textContent = u.is_admin ? '관리자 해제' : '관리자 지정';
  roleBtn.classList.toggle('danger-outline', !!u.is_admin);

  document.getElementById('modal-admin-user').classList.add('active');
}
function closeAdminUserModal(){ document.getElementById('modal-admin-user').classList.remove('active'); }

/* 관리자: AI 면접 횟수 추가 / 사용 기록 초기화 (step7_ai_usage_limit.sql) */
async function adminAddAiBonus(userId, n){
  const u = (state.adminUsers||[]).find(x=>x.id===userId); if(!u) return;
  // 2026-12-09 빨리 두 번 누르면 둘 다 저장 전 값에 더해 한 번만 늘던 것(+10 두 번 → +10, 알림은 두 번) → 저장 중에는 받지 않음
  if(adminAddAiBonus._busy) return showToast('앞서 누른 것을 저장하는 중이에요', 'info'); adminAddAiBonus._busy = true;
  try{
  const next = (u.ai_bonus||0) + n;
  const { error } = await sb.from('profiles').update({ ai_bonus: next }).eq('id', userId);
  if(error){ showToast('추가에 실패했어요: '+error.message+(/ai_bonus/i.test(error.message||'')?' — step7_ai_usage_limit.sql을 실행해 주세요.':'')); return; }
  u.ai_bonus = next; showToast(`${u.name||'수강생'}님 AI 면접 횟수를 ${n}회 추가했어요 (총 +${next})`, 'ok');
  await renderAdmin(); openAdminUserDetail(userId);
  }finally{ adminAddAiBonus._busy = false; }
}
async function adminResetAiUsage(userId){
  const u = (state.adminUsers||[]).find(x=>x.id===userId); if(!u) return;
  if(!confirm(`${u.name||'수강생'}님의 AI 면접 사용 기록을 0으로 되돌릴까요? (오늘·총 횟수가 모두 초기화돼요)`)) return;
  const { data, error } = await sb.rpc('ai_usage_reset', { p_user: userId });
  if(error){ showToast('초기화에 실패했어요: '+error.message); return; }
  showToast(`사용 기록 ${data||0}건을 초기화했어요`, 'ok');
  await renderAdmin(); openAdminUserDetail(userId);
}
async function saveAiLimits(){
  const d = document.getElementById('ai-limit-daily').value, t = document.getElementById('ai-limit-total').value;
  try{ await AiSwitch.setLimits(d, t); showToast(`AI 면접 한도를 하루 ${AiSwitch.limits.daily}회 · 총 ${AiSwitch.limits.total}회로 저장했어요`, 'ok'); }
  catch(e){ showToast('저장 실패: '+e.message); }
  aiFillUI();
}
async function saveAdminUserInfo(){
  const userId = state.editingUserId;
  if(!userId) return;
  const status = document.getElementById('au-status').value;
  const note = document.getElementById('au-note').value.trim();
  const phone = formatPhone(document.getElementById('au-phone').value);
  if(phone && !isValidPhone(phone)){ showToast('휴대폰 번호 형식을 확인해 주세요 (예: 010-1234-5678)'); return; }
  const access_until = document.getElementById('au-until').value || null;
  const ai_override = document.getElementById('au-ai').value || null;
  const btn = document.getElementById('au-save-btn');
  btn.disabled = true; btn.textContent = '저장 중…';
  let error = await updateProfileWithUntil(userId, { status, note, phone, access_until, ai_override });
  if(error && /phone/i.test(error.message||'')){
    console.warn('[profiles.phone 컬럼 없음] supabase/sql/2026-09-17_add_phone.sql을 실행해 주세요.');
    ({ error } = await sb.from('profiles').update({ status, note }).eq('id', userId));
    if(!error) showToast('휴대폰 번호는 저장되지 않았어요. 번호 추가 SQL을 먼저 실행해 주세요.');
  }
  // profiles.status 컬럼이 아직 없으면(SQL 미적용) 메모만 저장하고 안내
  if(error && /status/i.test(error.message||'')){
    console.warn('[profiles.status 컬럼 없음 → 메모만 저장] SQL 파일(supabase/sql/2026-09-17_backend_features.sql)을 실행해 주세요.');
    ({ error } = await sb.from('profiles').update({ note }).eq('id', userId));
    if(!error) showToast('메모는 저장됐지만 상태는 저장되지 않았어요. SQL 파일을 먼저 실행해 주세요.');
  }
  btn.disabled = false; btn.textContent = '저장';
  if(error){ showToast('저장에 실패했습니다: '+error.message); return; }
  showToast('저장되었습니다');
  const u = (state.adminUsers||[]).find(x=>x.id===userId);
  if(u){ u.status = status; u.note = note; u.phone = phone; u.access_until = access_until; u.ai_override = ai_override; }
  await renderAdmin();
  try{ if(state.editingUserId === userId && document.getElementById('modal-admin-user').classList.contains('active')) openAdminUserDetail(userId); }catch(_){}   // 2026-12-09 기간을 늘려도 창 안 '…에 이용 기간이 끝났어요'·설명 글이 예전 그대로이던 것 → 다시 그림 (계정 구분 바꾸기와 같게)
}

// 관리자 상세 모달에서 기록 클릭 → 문항별 답변 모달 (닫으면 다시 수강생 상세로)
function openRecordDetailFromAdmin(recordId){
  const r = (state.adminRecords||[]).find(x=>String(x.id)===String(recordId));
  if(r){
    // openRecordDetail이 참조하는 형태로 임시 등록
    state.historyRecords = [{
      id: r.id, fieldName: recKindName(r), score: r.score, durationLabel: r.duration_label||'',
      dateLabel: `${formatDateFull(r.created_at)} · ${r.question_count}문항`,
    }].concat((state.historyRecords||[]).filter(h=>String(h.id)!==String(recordId)));
  }
  closeAdminUserModal();
  state.recordBackFn = ()=>{ closeRecordModal(); openAdminUserDetail(state.editingUserId); };
  openRecordDetail(recordId, true);
}

function toggleUserSelect(userId, checked){
  if(checked) state.selectedUserIds.add(userId);
  else state.selectedUserIds.delete(userId);
  updateAdminSelectBar();
  const allCb = document.getElementById('admin-select-all');
  const total = (state.adminUsers||[]).length;
  if(allCb) allCb.checked = total>0 && state.selectedUserIds.size===total;
}
function toggleSelectAllUsers(checked){
  // 검색·필터로 보이는 사람만 (예: "권한 대기" 칩을 누르고 전체 선택 → 대기 중인 사람만)
  const visible = [...document.querySelectorAll('#admin-list .admin-row[data-uid]')].filter(r=>r.style.display !== 'none' && r.dataset.admin !== '1').map(r=>r.dataset.uid);
  if(checked) visible.forEach(id=>state.selectedUserIds.add(id));
  else state.selectedUserIds.clear();
  renderAdmin();
}
function updateAdminSelectBar(){
  const bar = document.getElementById('admin-select-bar');
  const countEl = document.getElementById('admin-select-count');
  const n = state.selectedUserIds.size;
  if(!bar || !countEl) return;
  countEl.textContent = `${n}명 선택됨`;
  bar.classList.toggle('show', n>0);
}
function openBulkPermissionModal(){
  const n = state.selectedUserIds.size;
  if(n===0){
    showToast('먼저 대상 면접자를 선택해 주세요');
    return;
  }
  state.bulkPermissionMode = true;
  state.editingUserId = null;
  document.getElementById('perm-modal-title').textContent = `선택한 ${n}명 한 번에 설정`;
  document.getElementById('perm-modal-desc').textContent = '체크한 분야는 모두에게 추가로 열리고(이미 열린 분야는 그대로), 이용 기간·준비 단계는 정한 경우에만 바뀌어요.';
  buildPermChecklist('perm-checklist', []);
  document.getElementById('perm-until').value = '';
  document.getElementById('perm-until-keep').checked = true;
  document.getElementById('perm-until-keep-row').style.display = '';
  const names = [...state.selectedUserIds].map(id=>((state.adminUsers||[]).find(u=>u.id===id)||{}).name).filter(Boolean);
  document.getElementById('perm-bulk-targets').innerHTML = `<b>대상 ${names.length}명</b> ${names.slice(0,12).map(nm=>`<span>${escapeHtml(nm)}</span>`).join('')}${names.length>12?` <em>외 ${names.length-12}명</em>`:''}`;
  document.getElementById('perm-bulk-preset').style.display = '';
  const ss = document.getElementById('perm-status');
  ss.innerHTML = '<option value="">바꾸지 않음</option>' + USER_STATUSES.map(s=>`<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
  ss.value = '';
  document.getElementById('perm-status-row').style.display = '';
  document.getElementById('modal-permission').classList.add('active');
}
/** 국회 베타 기본값: 국회 속기사 분야 + 이용 기간 2026-10-30 + 준비 단계 "면접 예정" */
function applyBetaPreset(){
  const cb = document.querySelector('#perm-checklist input[value="assembly"]'); if(cb) cb.checked = true;
  setUntilDate('perm-until', '2026-10-30');
  const ss = document.getElementById('perm-status'); if(ss && USER_STATUSES.includes('면접 예정')) ss.value = '면접 예정';
  showToast('국회 속기사 · 10/30까지 · 면접 예정으로 채웠어요. 확인하고 "권한 저장"을 누르세요.');
}

function buildPermChecklist(containerId, checkedIds){
  const container = document.getElementById(containerId);
  const byGroup = {};
  FIELDS.forEach(f=>{ (byGroup[f.group] = byGroup[f.group]||[]).push(f); });
  let html='';
  Object.keys(byGroup).forEach(group=>{
    html += `<div class="perm-group-label">${group}</div>`;
    byGroup[group].forEach(f=>{
      const inputId = containerId+'-'+f.id;
      const checked = checkedIds.includes(f.id) ? 'checked' : '';
      html += `<div class="perm-check-row">
        <input type="checkbox" id="${inputId}" value="${f.id}" ${checked}>
        <label for="${inputId}">${f.name}</label>
      </div>`;
    });
  });
  container.innerHTML = html;
}
function readPermChecklist(containerId){
  return [...document.querySelectorAll(`#${containerId} input[type=checkbox]:checked`)].map(el=>el.value);
}

/* ---------------- 관리자 지정 / 해제 ---------------- */

/* 2026-10-21q·s 계정 구분 바꾸기: 면접자 / 직원 / 관리자
   - 21s: 직원은 profiles.is_staff로 표시하고, 분야는 관리자가 골라서 엶(직원으로 바꾸면 [권한 관리] 창을 바로 띄움). 모든 분야가 열리는 건 관리자뿐
   - 직원 이용 기간은 '기한 없음'
   - 다른 구분으로 바꿔도 열어 둔 분야는 그대로 둠
   - 본인 계정은 바꿀 수 없음 */
function acctRoleOf(u){ return !u ? 'student' : u.is_admin ? 'admin' : isStaffAcct(u) ? 'staff' : 'student'; }
const ACCT_ROLE_NAME = { student:'면접자', staff:'직원', admin:'관리자' };
function paintAcctRole(u){
  const box = document.getElementById('au-role'); if(!box || !u) return;
  const cur = acctRoleOf(u); const isSelf = !!(state.currentUser && u.id === state.currentUser.id);
  box.querySelectorAll('.chip').forEach(c=>{ c.classList.toggle('sel', c.dataset.role === cur); c.disabled = isSelf; });
  const hint = document.getElementById('au-role-hint');
  if(hint) hint.textContent = isSelf ? '본인 계정의 구분은 다른 관리자만 바꿀 수 있어요.'
    : cur === 'admin' ? '관리자는 모든 분야를 연습할 수 있고, 모든 면접자 정보와 기록을 보고 고칠 수 있어요.'
    : cur === 'staff' ? '직원은 [권한 관리]에서 골라 준 분야만 연습할 수 있고, 현황·통계에서는 빠져요.'
    : '바꿀 구분을 누르면 확인 창이 떠요. 직원은 골라 준 분야만 열리고 통계에서 빠져요. 관리자는 모든 분야와 관리자 화면을 쓸 수 있어요.';
}
async function setAcctRole(userId, role){
  const u = (state.adminUsers||[]).find(x=>x.id===userId); if(!u) return;
  if(state.currentUser && userId === state.currentUser.id){ showToast('본인 계정의 구분은 여기서 바꿀 수 없어요 (다른 관리자에게 요청하세요)'); return; }
  const cur = acctRoleOf(u); if(cur === role) return;
  const nm = u.name || '이 계정';
  let patch = {}, msg = '';
  if(role === 'admin'){
    patch = { is_admin:true, is_staff:false };
    msg = `${nm}님을 관리자로 바꿀까요?\n\n관리자는 모든 분야를 연습할 수 있고, 모든 면접자의 이름·연락처·기록을 보고, 권한·기간·메모를 고치고, 다른 사람을 관리자로 지정할 수 있어요. 믿을 수 있는 담당자에게만 주세요.\n\n${nm}님은 다음에 로그인(또는 새로고침)하면 관리자 화면이 보여요.`;
  } else if(role === 'staff'){
    patch = { is_admin:false, is_staff:true, access_until: null };
    msg = `${nm}님을 직원으로 바꿀까요?\n\n· 연습할 분야는 바꾼 뒤 뜨는 [권한 관리] 창에서 골라 주세요.\n· 이용 기간은 '기한 없음'으로 바꿔요.\n· 현황·통계(면접자 수, 평균 점수 등)에서는 빠져요.${cur === 'admin' ? '\n· 관리자 권한은 없어져요.' : ''}`;
  } else {
    patch = { is_admin:false, is_staff:false };
    msg = `${nm}님을 면접자로 바꿀까요?${cur === 'admin' ? '\n\n· 관리자 화면을 더 이상 쓸 수 없어요.\n· 열어 둔 분야만 연습할 수 있어요. 필요하면 [권한 관리]에서 지원 분야를 열어 주세요.' : '\n\n· 열어 둔 분야는 그대로예요.\n· 다시 현황·통계에 포함돼요.'}`;
  }
  if(!confirm(msg)) return;
  let { error } = await sb.from('profiles').update(patch).eq('id', userId);
  if(error && 'access_until' in patch && /access_until/.test(error.message||'')){ const p2 = Object.assign({}, patch); delete p2.access_until; ({ error } = await sb.from('profiles').update(p2).eq('id', userId)); }
  if(error){ showToast('바꾸지 못했어요: ' + (/is_staff/.test(error.message||'') ? '직원 표시 칸이 아직 없어요 (SQL step31 필요)' : (error.message||error))); return; }
  Object.assign(u, patch);
  showToast(`${nm}님을 ${ACCT_ROLE_NAME[role]}(으)로 바꿨어요.` + (role === 'admin' ? ' 다음 로그인부터 관리자 화면이 보여요.' : role === 'staff' ? ' 열어 줄 분야를 골라 주세요.' : ''), 'ok');
  const open = document.getElementById('modal-admin-user'); const wasOpen = open && open.classList.contains('active') && state.editingUserId === userId;
  try{ await renderAdmin(); }catch(_){}
  if(role === 'staff'){ try{ closeAdminUserModal(); }catch(_){} try{ openPermissionModal(userId); }catch(_){} return; }
  if(wasOpen){ try{ openAdminUserDetail(userId); }catch(_){} }
}
async function toggleAdminRole(userId, makeAdmin){
  if(state.currentUser && userId === state.currentUser.id){
    showToast('본인의 관리자 권한은 여기서 바꿀 수 없어요 (다른 관리자에게 요청하세요)');
    return;
  }
  const user = (state.adminUsers||[]).find(u=>u.id===userId);
  const label = user ? user.name : '이 계정';
  const msg = makeAdmin
    ? `${label}님을 관리자로 지정할까요?\n관리자는 모든 수강생의 기록을 보고 권한·메모·상태를 수정하고, 다른 관리자를 지정할 수 있어요.`
    : `${label}님의 관리자 권한을 해제할까요?\n해제하면 일반 지원자로 돌아가고, 부여된 분야 권한만으로 연습할 수 있어요.`;
  if(!confirm(msg)) return;
  const { error } = await sb.from('profiles').update({ is_admin: makeAdmin }).eq('id', userId);
  if(error){
    showToast('변경에 실패했습니다: '+error.message);
    return;
  }
  if(user) user.is_admin = makeAdmin;
  await renderAdmin();
  showToast(makeAdmin
    ? `${label}님이 관리자로 지정되었습니다. 다음 로그인부터 관리자 메뉴가 보여요.`
    : `${label}님의 관리자 권한이 해제되었습니다.`);
}
async function toggleAdminRoleFromDetail(){
  const userId = state.editingUserId;
  const user = (state.adminUsers||[]).find(u=>u.id===userId);
  if(!user) return;
  closeAdminUserModal();
  await toggleAdminRole(userId, !user.is_admin);
}

async function deleteUserProfile(userId){
  if(state.currentUser && userId === state.currentUser.id){
    showToast('본인 계정은 여기서 삭제할 수 없어요');
    return;
  }
  const user = (state.adminUsers||[]).find(u=>u.id===userId);
  const label = user ? user.name : '이 계정';
  const ok = confirm(`${label}님의 프로필을 삭제할까요?\n삭제하면 이 사람은 더 이상 로그인해서 서비스를 이용할 수 없게 됩니다.\n(로그인 계정 자체를 완전히 지우려면 Supabase 대시보드의 Authentication → Users에서 별도로 삭제해야 해요.)`);
  if(!ok) return;
  // 2026-12-09 profiles에는 지우기 정책이 없어(클론2) 0행이 지워지고 오류도 없는데 "삭제되었습니다"가 떠, 관리자는 막았다고 믿고 그 사람은 계속 이용하던 것 → 지운 행을 돌려받아 확인
  const { data, error } = await sb.from('profiles').delete().eq('id', userId).select('id');
  if(error){
    showToast('삭제에 실패했습니다: '+friendlyErr(error));
    return;
  }
  if(!data || !data.length){ showToast(`${label}님의 프로필을 지우지 못했어요 (지우기 권한이 없어요). 이용을 막으려면 이용 기간을 끝내거나 권한에서 분야를 빼 주세요.`, 'warn'); await renderAdmin(); return; }
  state.selectedUserIds.delete(userId);
  await renderAdmin();
  showToast(`${label}님의 프로필이 삭제되었습니다`);
}
function openPermissionModal(userId){
  const user = (state.adminUsers||[]).find(u=>u.id===userId);
  if(!user) return;
  state.bulkPermissionMode = false;
  state.editingUserId = userId;
  document.getElementById('perm-modal-title').textContent = `${user.name} 권한 관리`;
  document.getElementById('perm-modal-desc').textContent = '열어 줄 연습 분야에 체크해 주세요. 체크되지 않은 분야는 학생에게 잠금 상태로 보여요.';
  buildPermChecklist('perm-checklist', user.allowed_fields || []);
  document.getElementById('perm-until').value = user.access_until ? String(user.access_until).slice(0,10) : '';
  document.getElementById('perm-until-keep-row').style.display = 'none';
  document.getElementById('perm-bulk-preset').style.display = 'none';
  document.getElementById('perm-status-row').style.display = 'none';
  document.getElementById('modal-permission').classList.add('active');
}
/** profiles 업데이트 — access_until 컬럼이 없으면(SQL 미적용) 그 항목만 빼고 다시 저장 */
async function updateProfileWithUntil(id, patch){
  let { error } = await sb.from('profiles').update(patch).eq('id', id);
  if(error && /ai_override/i.test(error.message||'') && 'ai_override' in patch){
    console.warn('[profiles.ai_override 컬럼 없음 → AI 예외 제외하고 저장] supabase/sql/step6_voice_bank.sql을 실행해 주세요.');
    const p1 = Object.assign({}, patch); delete p1.ai_override;
    ({ error } = await sb.from('profiles').update(p1).eq('id', id));
    if(!error) showToast('AI 예외는 저장되지 않았어요. step6_voice_bank.sql을 먼저 실행해 주세요.');
  }
  if(error && /access_until/i.test(error.message||'') && 'access_until' in patch){
    console.warn('[profiles.access_until 컬럼 없음 → 이용 기간 제외하고 저장] supabase/sql/step5b_access_until.sql을 실행해 주세요.');
    const p2 = Object.assign({}, patch); delete p2.access_until; delete p2.ai_override;
    ({ error } = await sb.from('profiles').update(p2).eq('id', id));
    if(!error) showToast('이용 기간은 저장되지 않았어요. step5b_access_until.sql을 먼저 실행해 주세요.');
  }
  return error;
}
function closePermissionModal(){
  document.getElementById('modal-permission').classList.remove('active');
  state.editingUserId = null;
  state.bulkPermissionMode = false;
}
async function savePermissions(){
  if(state.bulkPermissionMode){
    const fieldsToAdd = readPermChecklist('perm-checklist');
    const changeUntil = !document.getElementById('perm-until-keep').checked;
    const newStatus = (document.getElementById('perm-status')||{}).value || '';
    if(fieldsToAdd.length===0 && !changeUntil && !newStatus){
      showToast('열어 줄 분야, 이용 기간, 준비 단계 중 하나 이상을 정해 주세요');
      return;
    }
    const untilVal = document.getElementById('perm-until').value || null;
    const targetIds = [...state.selectedUserIds];
    const parts = [];
    if(fieldsToAdd.length) parts.push('분야 추가: ' + fieldsToAdd.map(id=>(FIELDS.find(f=>f.id===id)||{}).name||id).join(', '));
    if(changeUntil) parts.push('이용 기간: ' + (untilVal ? untilVal + '까지' : '기한 없음'));
    if(newStatus) parts.push('준비 단계: ' + newStatus);
    if(!confirm(`선택한 ${targetIds.length}명에게 적용할까요?\n\n` + parts.join('\n'))) return;
    let ok = 0, kept = 0; const failed = [];
    for(const id of targetIds){
      const user = (state.adminUsers||[]).find(u=>u.id===id);
      if(!user) continue;
      const patch = {};
      if(fieldsToAdd.length) patch.allowed_fields = [...new Set([...(user.allowed_fields||[]), ...fieldsToAdd])];
      if(changeUntil) patch.access_until = untilVal;
      // 2026-12-02 '준비 단계'와 학교 화면의 '이용 중지'가 같은 status 칸이라, 일괄 적용이 이용 중지를 기록 없이 풀어 버렸음 → 이용 중지된 사람은 상태를 바꾸지 않음
      if(newStatus){ if(user.status === '이용 중지') kept++; else patch.status = newStatus; }
      if(!Object.keys(patch).length) continue;
      const error = await updateProfileWithUntil(id, patch);
      if(error){ failed.push(user.name || id); console.warn('[일괄 설정 실패]', user.name, error.message); } else ok++;
    }
    closePermissionModal();
    state.selectedUserIds.clear();
    await renderAdmin();
    showToast((failed.length ? `${ok}명 적용 · ${failed.length}명 실패 (${failed.slice(0,3).join(', ')}${failed.length>3?' 외':''})` : `${ok}명에게 한 번에 적용했어요`) + (kept ? ` · 이용 중지된 ${kept}명은 준비 단계를 바꾸지 않았어요` : ''));
    return;
  }
  const user = (state.adminUsers||[]).find(u=>u.id===state.editingUserId);
  if(!user) return;
  const allowed = readPermChecklist('perm-checklist');
  const untilVal = document.getElementById('perm-until').value || null;
  const error = await updateProfileWithUntil(user.id, { allowed_fields: allowed, access_until: untilVal });
  if(error){
    showToast('권한 저장에 실패했습니다: '+error.message);
    return;
  }
  try{ if(allowed.length && ((state.apSubmitted||{})[user.id] || ApprovalAdmin.approvingId)) await ApprovalAdmin.markApproved(user.id, allowed); }catch(_){}
  closePermissionModal();
  await renderAdmin();
  showToast(`${user.name}님의 권한이 저장되었습니다`);
}

function openAddUser(){
  showToast('이제 지원자가 직접 회원가입하고, 관리자는 목록에서 권한만 부여하는 방식으로 바뀌었어요. 로그인 화면에서 회원가입하도록 안내해 주세요.');
}

