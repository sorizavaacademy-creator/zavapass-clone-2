// ZAVAPASS 앱 코드 03/17 — 대시보드 · 문항 DB · 관리자 문항 관리 · 첫 로그인 투어 · 매일 연습 · 실력 변화 · 홈
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- dashboard render ---------------- */
/* ---------- 문항 DB → 질문 준비 화면·리허설 문제은행 (2026-10-07) ----------
   예전에는 질문 준비 화면·리허설이 HTML 안의 문항(COMMON_QA·PUBLIC_COMMON_QA·EXAM_QA)을, 라이브는 DB(pick_questions)를 썼음.
   이제 로그인하면 DB의 활성 문항을 읽어 HTML 문제은행을 그 내용으로 바꿔 둠 → 관리자가 고친 내용이 모든 화면에 똑같이 반영.
   DB를 못 읽으면 HTML 문항을 그대로 씀(대체). */
const QuestionBank = {
  loaded:false, loading:null,
  load(force){
    if(this.loading && !force) return this.loading;
    this.loading = (async()=>{
      try{
        // 2026-10-21d: 한 번에 1,000개까지만 와서 뒤쪽 문항(프리랜서 공통 33개)이 빠지던 문제 → 1,000개씩 나눠 끝까지
        const { data, error } = await sbAll(()=>sb.from('questions').select('id,field_id,bank,category,q,hint,ref,diff,sort_order,is_active').eq('is_active', true).order('sort_order', {ascending:true}).order('id', {ascending:true}));
        if(error) throw error;
        if(Array.isArray(data) && data.length > 50){ this.rebuild(data); this.loaded = true; }
        else if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS){ this.rebuild(data || []); this.loaded = true; }   // 2026-11-04 클론: 문제은행이 비어 있으면 화면에 들어 있는 대학 질문으로 (buildQuestionPool)
        else throw new Error('문항이 너무 적어요 ('+((data||[]).length)+'개)');
      }catch(e){
        if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS){ console.warn('[문항] DB 문항을 못 받아 대학 기본 질문으로 진행:', (e && e.message) || e); this.loaded = true; }
        else { console.warn('[문항] DB에서 질문을 받지 못했어요 (다시 누르면 다시 받아요):', (e && e.message) || e); this.loading = null; }
      }
      return this.loaded;
    })();
    return this.loading;
  },
  rebuild(rows){
    const common = {}, exam = {}, pub = [];
    const catOf = (arr, name)=>{ let c = arr.find(x=>x.category===name); if(!c){ c = { category:name, diff:'중', items:[] }; arr.push(c); } return c; };
    rows.filter(r=>r.is_active !== false).forEach(r=>{
      const it = { dbId:r.id, q:r.q, hint:r.hint || '', ref:r.ref || '', diff:r.diff || '중', cat:r.category || '' };
      if(r.bank === 'exam'){ (exam[r.field_id] = exam[r.field_id] || []).push(it); }
      else if(r.bank === 'public' || r.field_id === 'public'){ catOf(pub, r.category || '공통').items.push(it); }
      else { const arr = (common[r.field_id] = common[r.field_id] || []); catOf(arr, r.category || '공통 질문').items.push(it); }
    });
    const setDiff = c=>{ const cnt = {}; c.items.forEach(i=>{ cnt[i.diff] = (cnt[i.diff]||0) + 1; }); c.diff = Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0] || '중'; };
    Object.keys(COMMON_QA).forEach(k=>{ delete COMMON_QA[k]; }); Object.assign(COMMON_QA, common); Object.values(COMMON_QA).forEach(a=>a.forEach(setDiff));
    PUBLIC_COMMON_QA.length = 0; pub.forEach(c=>{ setDiff(c); PUBLIC_COMMON_QA.push(c); });
    Object.keys(EXAM_QA).forEach(k=>{ delete EXAM_QA[k]; }); Object.assign(EXAM_QA, exam);
    bankLookup = null;
  },
};

/* ---------- 관리자 · 문항 관리 (2026-10-07) ---------- */
const QM_BANKS = { common:'분야 질문', exam:'실전 기출', public:'공공기관 공통' };
const Qm = { rows:null, field:'assembly', bank:'all', editId:null, diff:'중', recRunning:false };
function qmFields(){ return FIELDS.filter(f=>f.id!=='review').map(f=>({ id:f.id, name:f.name })).concat([{ id:'public', name:'공공기관 공통 (국회·의회·법원·검찰 함께)' }]); }
function qmNeedRec(r){ return r.is_active && (!r.audio_url || r.audio_text !== (r.q_spoken || r.q)); }
async function qmLoad(){
  const note = document.getElementById('qm-note');
  const sel = document.getElementById('qm-field');
  if(sel && !sel.options.length) sel.innerHTML = qmFields().map(f=>`<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('');
  if(sel){ if(![...sel.options].some(o=>o.value === Qm.field) && sel.options.length) Qm.field = sel.options[0].value; sel.value = Qm.field; }   // 2026-11-13c 예전 기본 분야(국회)가 없어 빈칸으로 보이던 것
  try{
    const { data, error } = await sbAll(()=>sb.from('questions').select('*').order('sort_order', {ascending:true}).order('id', {ascending:true}));   // 2026-10-21d 1,000개 넘어도 전부
    if(error) throw error;
    Qm.rows = data || [];
    if(note) note.style.display = 'none';
  }catch(e){
    Qm.rows = Qm.rows || [];
    if(note){ note.style.display = ''; note.textContent = '문항을 읽지 못했어요: ' + ((e && e.message) || e); }
  }
  qmRender();
}
function qmSetField(v){ Qm.field = v; Qm.bank = 'all'; qmRender(); }
function qmSetBank(v){ Qm.bank = v; qmRender(); }
function qmRender(){
  const rows = Qm.rows || [];
  const showHidden = !!(document.getElementById('qm-hidden')||{}).checked;
  const q = normalizeSearch((document.getElementById('qm-search')||{}).value || '');
  const inField = rows.filter(r=>r.field_id === Qm.field);
  const banks = [...new Set(inField.map(r=>r.bank))].sort((a,b)=>['public','common','exam'].indexOf(a)-['public','common','exam'].indexOf(b));
  const chips = document.getElementById('qm-banks');
  if(chips) chips.innerHTML = [['all','전체', inField.filter(r=>r.is_active).length]].concat(banks.map(b=>[b, QM_BANKS[b]||b, inField.filter(r=>r.bank===b && r.is_active).length]))
    .map(([v,l,n])=>`<button type="button" class="uf-chip${Qm.bank===v?' on':''}" onclick="qmSetBank('${v}')">${l} <b>${n}</b></button>`).join('');
  let list = inField.filter(r=>(Qm.bank==='all' || r.bank===Qm.bank) && (showHidden || r.is_active));
  if(q) list = list.filter(r=>((r.q||'')+' '+(r.ref||'')+' '+(r.hint||'')+' '+(r.category||'')).toLowerCase().includes(q));
  const needRec = rows.filter(qmNeedRec).length;
  const recBtn = document.getElementById('qm-rec-btn');
  if(recBtn && !Qm.recRunning){ recBtn.textContent = needRec ? `바뀐 문항 녹음 (${needRec}개)` : '바뀐 문항 녹음'; recBtn.disabled = !needRec; }
  const hiddenN = inField.filter(r=>!r.is_active).length;
  document.getElementById('qm-count').textContent = `${list.length}개 표시` + (hiddenN ? ` · 숨긴 문항 ${hiddenN}개` : '') + (needRec ? ` · 전체에서 녹음 필요 ${needRec}개` : '');
  const el = document.getElementById('qm-list');
  if(!list.length){ el.innerHTML = `<div class="qa-empty" style="margin:12px;">${rows.length ? '조건에 맞는 문항이 없어요.' : Qm.rows ? '예전 문항 표가 비어 있어요. 지금 면접 질문은 <a href="javascript:void(0)" onclick="showAdminView(\'qbank\')">면접 DB·버전</a>에서 관리해요.' : '문항을 불러오는 중이에요…'}</div>`; return; }
  const groups = []; const key = r=>(r.bank)+'|'+(r.category||'');
  list.forEach(r=>{ let g = groups.find(x=>x.k===key(r)); if(!g){ g = { k:key(r), bank:r.bank, cat:r.category||'', items:[] }; groups.push(g); } g.items.push(r); });
  el.innerHTML = groups.map(g=>`<section class="qm-group"><header><b>${escapeHtml(g.cat || '(카테고리 없음)')}</b><span>${escapeHtml(QM_BANKS[g.bank]||g.bank)} · ${g.items.length}개</span></header>` + g.items.map((r,i)=>{
    const tags = [`<span class="qm-tag d">${escapeHtml(r.diff||'중')}</span>`];
    if(!r.is_active) tags.push('<span class="qm-tag off">숨김</span>');
    else if(qmNeedRec(r)) tags.push('<span class="qm-tag rec">녹음 필요</span>');
    if(r.updated_at) tags.push(`<span class="qm-tag upd">수정 ${formatDateShort(r.updated_at)}</span>`);
    return `<div class="qm-row${r.is_active?'':' off'}">
      <span class="qm-no">${i+1}</span>
      <div class="qm-main" onclick="qmOpenEdit(${r.id})"><p class="qm-q">${escapeHtml(r.q||'')}</p>${r.ref?`<p class="qm-ref">${escapeHtml(r.ref)}</p>`:(r.category==='합격자 제보' ? '<p class="qm-ref muted">실제 면접 후기 질문 · 모범답안 없이 써요</p>' : '<p class="qm-ref muted">모범답안 없음</p>')}<div class="qm-tags">${tags.join('')}</div></div>
      <div class="qm-act"><button type="button" class="btn-manage" onclick="qmOpenEdit(${r.id})">수정</button><button type="button" class="btn-manage ghost" onclick="qmToggleActive(${r.id})">${r.is_active?'숨기기':'다시 보이기'}</button></div>
    </div>`; }).join('') + '</section>').join('');
}
function qmPickDiff(btn){ document.querySelectorAll('#qe-diff .chip').forEach(c=>c.classList.toggle('sel', c===btn)); Qm.diff = btn.dataset.val; }
function qmFillCatList(){
  const bank = document.getElementById('qe-bank').value;
  const cats = [...new Set((Qm.rows||[]).filter(r=>r.field_id===Qm.editField && r.bank===bank).map(r=>r.category).filter(Boolean))];
  document.getElementById('qe-cat-list').innerHTML = cats.map(c=>`<option value="${escapeHtml(c)}">`).join('');
  const cat = document.getElementById('qe-cat'); if(!Qm.editId && (!cat.value || !cats.includes(cat.value))) cat.value = bank==='exam' ? '실전 기출' : (cats[0] || '');
}
function qmOpenEdit(id){
  const r = id ? (Qm.rows||[]).find(x=>x.id===id) : null;
  Qm.editId = r ? r.id : null; Qm.editField = r ? r.field_id : Qm.field;
  const fname = (qmFields().find(f=>f.id===Qm.editField)||{}).name || Qm.editField;
  document.getElementById('qe-title').textContent = r ? '문항 수정' : '문항 추가';
  document.getElementById('qe-sub').textContent = r ? `${fname} · ${QM_BANKS[r.bank]||r.bank}${r.updated_at ? ' · 마지막 수정 '+formatDateFull(r.updated_at) : ''}` : `${fname}에 새 문항을 추가해요. 저장하면 바로 질문 준비 화면과 면접에 나와요.`;
  const banks = Qm.editField === 'public' ? ['public'] : ['common','exam'];
  const bs = document.getElementById('qe-bank'); bs.innerHTML = banks.map(b=>`<option value="${b}">${QM_BANKS[b]}</option>`).join('');
  bs.value = r ? r.bank : (Qm.bank !== 'all' && banks.includes(Qm.bank) ? Qm.bank : banks[0]);
  document.getElementById('qe-cat').value = r ? (r.category||'') : '';
  document.getElementById('qe-q').value = r ? (r.q||'') : '';
  document.getElementById('qe-spoken').value = r ? (r.q_spoken||'') : '';
  document.getElementById('qe-hint').value = r ? (r.hint||'') : '';
  document.getElementById('qe-ref').value = r ? (r.ref||'') : '';
  Qm.diff = r ? (r.diff||'중') : '중';
  document.querySelectorAll('#qe-diff .chip').forEach(c=>c.classList.toggle('sel', c.dataset.val===Qm.diff));
  document.getElementById('qe-warn').textContent = r && qmNeedRec(r) ? '이 문항은 지금 녹음이 필요해요(질문 문장이 바뀌었거나 아직 녹음 전). 녹음 전까지는 즉석 음성으로 읽어요.' : '';
  qmFillCatList();
  document.getElementById('modal-qedit').classList.add('active');
  setTimeout(()=>{ const t = document.getElementById('qe-q'); if(t) t.focus(); }, 60);
}
function qmCloseEdit(){ document.getElementById('modal-qedit').classList.remove('active'); }
async function qmSave(){
  const qv = document.getElementById('qe-q').value.trim();
  if(!qv){ showToast('질문을 입력해 주세요.'); document.getElementById('qe-q').focus(); return; }
  const payload = {
    bank: document.getElementById('qe-bank').value,
    category: document.getElementById('qe-cat').value.trim() || null,
    q: qv,
    q_spoken: document.getElementById('qe-spoken').value.trim() || null,
    hint: document.getElementById('qe-hint').value.trim() || null,
    ref: document.getElementById('qe-ref').value.trim() || null,
    diff: Qm.diff || '중',
  };
  const btn = document.getElementById('qe-save'); btn.disabled = true; btn.textContent = '저장 중…';
  try{
    let saved;
    if(Qm.editId){
      const { data, error } = await sb.from('questions').update(payload).eq('id', Qm.editId).select().single();
      if(error) throw error; saved = data;
      const i = Qm.rows.findIndex(x=>x.id===Qm.editId); if(i>=0) Qm.rows[i] = saved;
    }else{
      const maxSort = Math.max(0, ...(Qm.rows||[]).map(r=>r.sort_order||0));
      const { data, error } = await sb.from('questions').insert(Object.assign({ field_id: Qm.editField, is_active:true, sort_order: maxSort + 1 }, payload)).select().single();
      if(error) throw error; saved = data; Qm.rows.push(saved);
    }
    qmCloseEdit(); qmRender(); try{ if(state.adminView === 'reportq') ReportQ.render(); }catch(_){}
    QuestionBank.rebuild((Qm.rows||[]).filter(r=>r.is_active));
    showToast(qmNeedRec(saved) ? '저장했어요. 질문 문장이 바뀌어 "바뀐 문항 녹음"으로 다시 녹음하면 면접관 목소리로 나와요.' : '저장했어요.');
  }catch(e){
    showToast('저장하지 못했어요: ' + ((e && e.message) || e));
  }finally{ btn.disabled = false; btn.textContent = '저장'; }
}
async function qmToggleActive(id){
  const r = (Qm.rows||[]).find(x=>x.id===id); if(!r) return;
  const next = !r.is_active;
  if(next === false){
    const left = (Qm.rows||[]).filter(x=>x.field_id===r.field_id && x.is_active && x.id!==id).length;
    if(left < 5){ showToast('이 분야에 남는 문항이 너무 적어서 숨길 수 없어요.'); return; }
  }
  try{
    const { data, error } = await sb.from('questions').update({ is_active: next }).eq('id', id).select().single();
    if(error) throw error;
    Object.assign(r, data); qmRender();
    QuestionBank.rebuild((Qm.rows||[]).filter(x=>x.is_active));
    showToast(next ? '다시 보이게 했어요.' : '숨겼어요. 면접과 질문 준비 화면에 더 이상 나오지 않아요. "숨긴 문항도 보기"에서 되돌릴 수 있어요.');
  }catch(e){ showToast('바꾸지 못했어요: ' + ((e && e.message) || e)); }
}
async function qmRecordChanged(){
  if(Qm.recRunning) return;
  const need = (Qm.rows||[]).filter(qmNeedRec).length; if(!need) return;
  const tts = loadTtsSettings();
  if(!confirm(`바뀐 문항 ${need}개를 면접관 목소리(${ttsEngineLabel(tts)})로 녹음할까요? ${ttsUsesTypecast(tts) ? '타입캐스트 크레딧이 글자 수만큼 쓰여요.' : 'OpenAI 크레딧이 조금 쓰여요(1개에 약 1원).'}`)) return;
  Qm.recRunning = true; const btn = document.getElementById('qm-rec-btn'); btn.disabled = true;
  const opts = recOpts(tts);
  let done = 0, fail = 0;
  try{
    for(let guard=0; guard<60; guard++){
      btn.textContent = `녹음 중… ${done}/${need}`;
      const r = await callGenerateAudio(Object.assign({ action:'run', target:'questions', force:false }, opts));
      done += r.processed; fail += r.failed.length;
      if(r.remaining === 0 || (r.processed === 0 && r.failed.length)) break;
    }
    showToast(fail ? `녹음 ${done}개 완료, ${fail}개 실패했어요. 잠시 뒤 다시 눌러 주세요.` : `녹음 ${done}개를 마쳤어요.`);
  }catch(e){ showToast('녹음하지 못했어요: ' + ((e && e.message) || e)); }
  finally{ Qm.recRunning = false; await qmLoad(); }
}
/* ---------- 첫 로그인 안내 투어 (2026-10-07) ----------
   수강생이 처음 로그인하면 대시보드에서 4단계로 화면을 짚어 줌. 본 사람은 이 브라우저에 기억(steno.tour.<id>).
   사용자 메뉴 "사용 안내 다시 보기"로 언제든 다시 열 수 있음. */
if(KAKAO_CHANNEL_URL){ const mk = document.getElementById('menu-kakao'); if(mk) mk.style.display = ''; document.querySelectorAll('.kakao-show').forEach(el=>{ el.style.display = ''; }); }
function openKakaoChannel(){ if(!KAKAO_CHANNEL_URL){ openFeedback(); return; } window.open(KAKAO_CHANNEL_URL, '_blank', 'noopener'); }
const Tour = { i:0, steps:[], on:false };
function tourSteps(){
  const acc = accessInfo(state.currentUser && state.currentUser.accessUntil);
  const until = acc.until && !acc.expired ? `이용 기간은 ${acc.label.slice(5).replace('-','월 ')}일까지예요. ` : '';
  const kakao = KAKAO_CHANNEL_URL ? '<button type="button" class="tour-kakao" onclick="openKakaoChannel()">카카오톡 채널로 문의하기</button>' : '';
  // 2026-11-12 새 홈(시안 04·05)과 위 메뉴(홈·연습하기·나의 기록·내 자료·내 메뉴)에 맞춘 사용 안내
  const ret = (()=>{ const r = document.getElementById('hz-ret'); return !!(r && !r.hidden); })();
  const adm = !!(state.currentUser && state.currentUser.isAdmin);
  return [
    { sel: ret ? '#hz-ret-acts' : '#hz-hero .hz-acts', alt:'#hz-ret-acts', title:'1. 면접 시작', text: ret
      ? '지금 준비 단계에 맞는 면접을 바로 시작해요. 위의 \'현재 준비 단계\'를 바꾸면 버튼이 바뀌고, 오른쪽에는 지난 연습에서 고칠 한 가지가 나와요.'
      : '\'전공·경험 면접 시작하기\'로 시작하거나, 지원할 기관이 정해졌다면 아래 버튼을 눌러요. 준비 창에서 경험·진행 방식(연습형/실전형)·면접관을 고른 뒤 면접장에 들어가요.' },
    adm ? { sel:'#hz-more-btn', title:'2. 다른 연습', text:'\'다른 방식으로 연습할래요\'를 누르면 토론·발표, 친구와 연습, 오늘의 한 질문 버튼이 바로 아래에 펼쳐져요. 다른 연습 도구는 위 메뉴 \'연습하기\'에 모여 있어요.' } :
    { sel:'#screen-dashboard .d3-nav a[data-go="practice"]', alt:'#hz-more-btn', title:'2. 연습하기', text:'위 메뉴 \'연습하기\'에는 토론·토의·발표 면접, 오늘의 질문, 추천 세트, 면접 D-day 같은 연습 도구가 모여 있어요.' },
    adm ? null : { sel:'#screen-dashboard .d3-nav a[data-go="growth"]', title:'3. 나의 기록', text:`지난 면접의 점수 흐름과 보완할 질문을 봐요. 면접이 끝나면 결과 화면에서 녹화 영상으로 내 답변을 다시 볼 수 있어요. ${until}` },
    { sel:'#d3-user-btn', title: adm ? '4. 내 메뉴' : '4. 내 자료 · 내 메뉴', text:(adm ? '경험·서류·질문 모음은 홈의 \'내 자료 확인\'에, 마이페이지·공지사항·로그아웃은 \'내 메뉴\'에 있어요.' : '경험·서류·질문 모음은 위 메뉴 \'내 자료\'에, 마이페이지·공지사항·의견 보내기·로그아웃은 \'내 메뉴\'에 있어요.') + ' 이 안내는 오른쪽 아래 \'사용 안내\'로 언제든 다시 볼 수 있어요.', extra: kakao },
  ].filter(Boolean).map((st, k)=>Object.assign(st, { title: st.title.replace(/^\d+\./, (k + 1) + '.') }));
}
function tourKey(){ return 'steno.tour.' + ((state.currentUser && state.currentUser.id) || 'anon'); }
function maybeStartTour(){
  try{
    if(!state.currentUser) return;
    if(state.currentUser.isAdmin){ try{ HomeApp.maybeOffer(); }catch(_){} return; }
    const scr = document.querySelector('.screen.active'); if(!scr || scr.id !== 'screen-dashboard') return;
    if(document.querySelector('.modal-overlay.active')) return;
    let seen = null; try{ seen = localStorage.getItem(tourKey()); }catch(_){}
    if(seen){ try{ HomeApp.maybeOffer(); }catch(_){} return; }
    setTimeout(()=>{
      const sc = document.querySelector('.screen.active');
      if(!state.currentUser || state.currentUser.isAdmin || !sc || sc.id !== 'screen-dashboard' || document.querySelector('.modal-overlay.active')) return;
      let s2 = null; try{ s2 = localStorage.getItem(tourKey()); }catch(_){}
      if(!s2) startTour(false);
    }, 700);
  }catch(_){}
}
function startTour(manual){
  if(document.querySelector('.modal-overlay.active') && !manual) return;
  const scr = document.querySelector('.screen.active');
  if(!scr || scr.id !== 'screen-dashboard'){ goDashboard(); setTimeout(()=>startTour(manual), 500); return; }
  Tour.steps = tourSteps(); Tour.i = 0; Tour.on = true;
  const el = document.getElementById('tour'); el.hidden = false; document.body.classList.add('tour-on');
  tourRender();
}
function tourTarget(st){ let t = document.querySelector(st.sel); if((!t || !t.offsetParent) && st.alt) t = document.querySelector(st.alt); return (t && t.offsetParent) ? t : null; }
function tourRender(){
  if(!Tour.on) return;
  const st = Tour.steps[Tour.i]; const n = Tour.steps.length;
  document.getElementById('tour-step').textContent = `${Tour.i+1} / ${n}`;
  document.getElementById('tour-title').textContent = st.title.replace(/^\d+\.\s*/, '');
  document.getElementById('tour-text').textContent = st.text;
  document.getElementById('tour-extra').innerHTML = st.extra || '';
  document.getElementById('tour-prev').style.visibility = Tour.i ? '' : 'hidden';
  document.getElementById('tour-next').textContent = Tour.i === n-1 ? '시작하기' : '다음';
  document.getElementById('tour-dots').innerHTML = Tour.steps.map((_,k)=>`<i class="${k===Tour.i?'on':''}"></i>`).join('');
  const t = tourTarget(st);
  if(t){ t.scrollIntoView({ block:'center' }); }
  requestAnimationFrame(()=>tourPlace(t));
}
function tourPlace(t){
  const spot = document.getElementById('tour-spot'), card = document.getElementById('tour-card');
  const vw = window.innerWidth, vh = window.innerHeight, pad = 8;
  if(!t){ spot.style.cssText = 'left:50%;top:50%;width:0;height:0;'; card.style.left = Math.max(16,(vw-card.offsetWidth)/2)+'px'; card.style.top = Math.max(16,(vh-card.offsetHeight)/2)+'px'; return; }
  const r = t.getBoundingClientRect();
  const top = Math.max(4, r.top - pad), left = Math.max(4, r.left - pad);
  const w = Math.min(vw - left - 4, r.width + pad*2), h = Math.min(vh - top - 4, r.height + pad*2);
  spot.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px;`;
  const cw = card.offsetWidth, ch = card.offsetHeight;
  let cx = Math.min(Math.max(16, r.left), vw - cw - 16);
  let cy = top + h + 12;
  if(cy + ch > vh - 12) cy = top - ch - 12;
  if(cy < 12) cy = Math.min(vh - ch - 12, Math.max(12, top + 12));
  card.style.left = cx+'px'; card.style.top = cy+'px';
}
function tourGo(d){
  const ni = Tour.i + d;
  if(ni >= Tour.steps.length){ endTour(true); return; }
  if(ni < 0) return;
  Tour.i = ni; tourRender();
}
function endTour(done){
  Tour.on = false;
  const el = document.getElementById('tour'); if(el) el.hidden = true; document.body.classList.remove('tour-on');
  try{ localStorage.setItem(tourKey(), new Date().toISOString()); }catch(_){}
  if(done) showToast((state.currentUser && (state.currentUser.isAdmin || (typeof School !== 'undefined' && School.isOn && School.isOn()))) ? '준비됐어요. 위 메뉴에서 필요한 화면을 골라 보세요.' : '준비됐어요. 분야를 고르고 면접을 시작해 보세요.');   // 2026-11-13c 관리자·담당자에게 학생용 문구가 뜨던 것
  try{ setTimeout(()=>HomeApp.maybeOffer(), 600); }catch(_){}
  try{ setTimeout(()=>RealReport.maybeNudge(), 1800); }catch(_){}   // 2026-10-16b 투어가 끝나면 '합격하면 꼭 남겨 주세요' 팝업
}
window.addEventListener('resize', ()=>{ if(Tour.on) tourPlace(tourTarget(Tour.steps[Tour.i])); });
window.addEventListener('scroll', ()=>{ if(Tour.on) tourPlace(tourTarget(Tour.steps[Tour.i])); }, { passive:true });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape' && document.body.classList.contains('rr-drawer-open')){ RealReport.closeDrawer(); return; } });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape'){ const m = document.getElementById('modal-notice'); if(m && m.classList.contains('active')) Notice.close(); } });
document.addEventListener('keydown', (e)=>{ if(!Tour.on) return; if(e.key==='Enter' && e.target && e.target.closest && e.target.closest('#tour button, #tour a')) return;   // 2026-12-09 '다음'을 마우스로 누른 뒤 Enter를 누르면 단추 누름 + Enter로 두 단계를 건너뛰고, 마지막엔 "준비됐어요"가 두 번 뜨던 것 → 단추에 있으면 Enter는 단추에 맡김
  if(e.key==='Escape') endTour(); else if(e.key==='ArrowRight' || e.key==='Enter') tourGo(1); else if(e.key==='ArrowLeft') tourGo(-1); });
/* ---------- 매일 연습 유도 (2026-10-07): 오늘 연습 여부 · 연속 일수 · 최근 7일 ---------- */
function practiceStreak(history){
  const key = d=>{ const x = new Date(d); return x.getFullYear()+'-'+(x.getMonth()+1)+'-'+x.getDate(); };
  const days = new Set((history||[]).map(r=>key(r.timestamp)));
  const today = new Date(); today.setHours(0,0,0,0);
  const doneToday = days.has(key(today));
  let streak = 0; const d = new Date(today); if(!doneToday) d.setDate(d.getDate()-1);
  while(days.has(key(d))){ streak++; d.setDate(d.getDate()-1); }
  const week = []; for(let i=6;i>=0;i--){ const x = new Date(today); x.setDate(x.getDate()-i); week.push({ d:x, done: days.has(key(x)), today: i===0 }); }
  const todayCount = (history||[]).filter(r=>key(r.timestamp)===key(today)).length;
  return { doneToday, streak, week, todayCount };
}
function renderTodayStrip(history, hide){
  const el = document.getElementById('d3-today'); if(!el) return;
  if(hide){ el.style.display = 'none'; return; }
  const s = practiceStreak(history); const wd = ['일','월','화','수','목','금','토'];
  const head = s.doneToday
    ? `<span class="t-ic ok" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5l3.2 3L15 6.5"/></svg></span><b>오늘 연습 완료</b><span class="t-sub">${s.todayCount}회 했어요</span>`
    : `<span class="t-ic" aria-hidden="true"></span><b>오늘은 아직 연습 전이에요</b><span class="t-sub">${s.streak ? `오늘 하면 ${s.streak+1}일 연속이에요` : '하루 한 번, 짧게라도 해 보세요'}</span>`;
  const streak = s.streak ? `<span class="t-streak"><b>${s.streak}일</b> 연속</span>` : '';
  const dots = s.week.map(w=>`<span class="t-day${w.done?' on':''}${w.today?' now':''}" title="${w.d.getMonth()+1}/${w.d.getDate()} ${w.done?'연습함':'안 함'}"><i></i><em>${w.today?'오늘':wd[w.d.getDay()]}</em></span>`).join('');
  el.innerHTML = `<div class="t-left">${head}</div>${streak}<div class="t-week" aria-label="최근 7일 연습">${dots}</div>`;
  el.className = 'd3-today' + (s.doneToday ? ' done' : '');
  el.style.display = '';
}
/** 2026-10-23i: 면접자에게 보일 연습 기록의 분야 = 지금 열려 있는 분야만.
 *  예전에 다른 분야(예: 법원)로 연습했어도 지금 의회만 열려 있으면 법원 기록은 면접자 화면에서 숨김 (지우지 않음 · 같은 분야가 다시 열리면 다시 보임 · 관리자는 모두 봄).
 *  null = 거르지 않음(관리자), [] = 보일 기록 없음 */
function recordFieldScope(){
  const u = state.currentUser; if(!u || u.isAdmin) return null;
  return (u.allowed || []).filter(Boolean);
}
async function renderDashboard(){
  const isAdmin = !!(state.currentUser && state.currentUser.isAdmin);
  try{ HomeDay.mark(); }catch(_){}   // 2026-12-09 홈을 그린 날짜 (날짜가 바뀐 뒤 돌아오면 다시 그림, js/16 끝)
  const allowed = (state.currentUser && state.currentUser.allowed) || [];
  const heroSub = document.getElementById('hero-sub');
  heroSub.textContent = '내 전공과 활동 경험을 바탕으로 연습해보세요.';   // 2026-11-02g 대학 데모 홈 문구

  let history = [];
  const scope = recordFieldScope();
  if(!isAdmin && state.currentUser && scope && scope.length){
    const { data, error } = await sb
      .from('interview_records')
      .select('*')
      .eq('user_id', state.currentUser.id)
      .in('field_id', scope)   // 2026-10-23i 지금 열린 분야의 기록만
      .order('created_at', {ascending:false})
      .limit(50);
    state.historyError = !!error;   // 2026-12-02 불러오기 실패를 '기록 없음'과 나눠 보여 줌 (예전: 인터넷이 잠깐 끊기면 '아직 연습 기록이 없어요'가 떴음)
    if(error) console.warn('[나의 면접 기록 불러오기 실패]', error.message || error);
    if(!error && data){
      history = data.map(r=>({
        id: r.id, fieldId: r.field_id, fieldName: recKindName(Object.assign({}, r, { company_name: null })), mode: r.mode || null, nonverbal: r.nonverbal || null, setKind: r.set_kind || null, setOvertime: r.set_overtime == null ? null : !!r.set_overtime,
        durationLabel: r.duration_label || '', questionCount: r.question_count,
        dateLabel: `${formatDateFull(r.created_at)} · ${r.question_count}문항`,
        dateShort: formatDateShort(r.created_at), score: r.score, timestamp: new Date(r.created_at).getTime(),
      }));
    }
  }
  state.historyRecords = history;
  // 2026-12-09 최근 50회만 읽으므로 50회면 전체 횟수만 따로 셈 (120회 한 학생도 '50회'로 나오던 것). 읽는 양은 그대로, 2초 안에 못 세면 예전처럼
  state.historyTotal = null;
  if(history.length >= 50 && state.currentUser && scope && scope.length){ try{ const c = await Promise.race([sb.from('interview_records').select('id', { count:'exact', head:true }).eq('user_id', state.currentUser.id).in('field_id', scope), new Promise(r=>setTimeout(()=>r(null), 2000))]); if(c && !c.error && c.count > history.length) state.historyTotal = { n: c.count, of: history }; }catch(_){} }
  const doneN = state.historyTotal ? state.historyTotal.n : history.length;
  try{ HomeApp.pcCard(history.length, isAdmin); }catch(_){}
  try{ HomeSimple.renderMode(); }catch(e){ console.warn('[홈 처음/다시 방문]', e); }
  try{ RecordComments.homeLoad(); }catch(e){ console.warn('[한마디]', e); }   // 2026-12-08 선생님이 남긴 새 한마디 알림 (js/05 끝, 표가 없거나 없으면 안 보임)
  try{ HomeTasks.load(); }catch(e){ console.warn('[학교 과제]', e); }   // 2026-12-07 DEV-04 학교에서 낸 연습 과제 카드 (js/16 끝 HomeTasks) — 과제가 없거나 서버가 안 되면 카드 없이 예전 홈

  // 이용 기간
  const acc = accessInfo(state.currentUser && state.currentUser.accessUntil);
  const expired = !isAdmin && acc.expired;
  const banner = document.getElementById('access-banner');
  if(banner){
    if(isAdmin || !acc.until){ banner.style.display='none'; }
    else if(acc.expired){ banner.style.display=''; banner.className='access-banner expired'; banner.innerHTML = `<b>이용 기간이 종료되었어요</b> (${acc.label}까지) · 연습을 이어가려면 담당자에게 문의해 주세요.`; }
    else { banner.style.display=''; banner.className='access-banner'+(acc.daysLeft<=3?' warn':''); banner.innerHTML = `<b>이용 기간</b> ${acc.label}까지 · ${acc.daysLeft===0 ? '오늘까지' : acc.daysLeft+'일 남음'}`; }
  }
  if(expired) heroSub.textContent = '이용 기간이 끝나 면접 연습이 잠겨 있어요. 지난 기록은 아래에서 볼 수 있어요.';
  try{ PermReady.paint(isAdmin || expired, history.length); }catch(_){}
  const quotaChip = document.getElementById('ai-quota-chip');
  if(quotaChip){
    quotaChip.style.display = 'none';
    // 2026-10-22l: 1인당 AI 면접 한도(하루·전체 남은 횟수)는 관리자만 보고 조절 → 면접자 홈에는 보여 주지 않음
  }

  // 분야 선택 (기본: 마지막 연습 분야 → 첫 허용 분야)
  const allowedIds = FIELDS.filter(f=>isAdmin || allowed.includes(f.id)).map(f=>f.id);
  if(!state.dashField || !allowedIds.includes(state.dashField)){
    const last = history.find(hh=>allowedIds.includes(hh.fieldId));
    state.dashField = last ? last.fieldId : (allowedIds[0] || null);
  }
  const selField = FIELDS.find(f=>f.id===state.dashField) || null;

  // 인사 카드 메타 (분야 · 이용 기간)
  const meta = document.getElementById('d3-greet-meta');
  if(meta){
    const parts = [];
    if(selField) parts.push(`<span>${escapeHtml(selField.name)}</span>`);
    // 2026-10-26j: 이용 기간은 아래 칩('○일 남음')에만 — 두 번 보이지 않게
    meta.innerHTML = parts.join('<i class="d3-sep"></i>');
    meta.style.display = parts.length ? '' : 'none';
  }
  // 시작 버튼
  const startBtn = document.getElementById('d3-start-btn'), startLbl = document.getElementById('d3-start-label'), startHint = document.getElementById('d3-start-hint');
  if(startBtn){
    if(expired){ startBtn.disabled = true; startLbl.textContent = '이용 기간 종료'; startHint.textContent = '연장은 담당자에게 문의해 주세요'; }
    else if(!selField){ startBtn.disabled = true; startLbl.textContent = '면접 시작'; startHint.textContent = '담당자가 분야를 열어 주면 연습할 수 있어요'; }
    else { startBtn.disabled = false; startLbl.textContent = `${selField.name} 면접 시작`; startHint.textContent = allowedIds.length > 1 ? '분야는 아래에서 바꿀 수 있어요' : '리허설 2문항 → 라이브 면접 순서로 진행돼요'; }
  }

  renderTodayStrip(history, isAdmin || expired);
  try{ renderHomeExtras(history, false, expired); }catch(e){ console.warn('[홈 추가 요소]', e); }
  try{ if(isAdmin){ const rc = document.getElementById('rr-card'); if(rc) rc.style.display = 'none'; RealReport.mine = []; RealReport.closeDrawer(); RealReport.paintMenu(); } else RealReport.refreshHome(); }catch(e){ console.warn('[면접 질문 남기기 카드]', e); }   // 2026-10-15b: 관리자도 로그인 직후 추천 세트·주간 목표가 바로 보이게 (분야 클릭 후와 같은 화면)
  if(isAdmin) setDashView('home');
  if(!isAdmin) setTimeout(()=>{ try{ PendingSave.flush(); }catch(_){} }, 800);
  // 기록 카드 (검정)
  const statsEl = document.getElementById('d3-stats');
  if(statsEl){
    if(isAdmin){
      const { data: allProfiles, error: profErr } = await sbAll(()=>sb.from('profiles').select('*').order('id'));   // 2026-12-02 1,000명에서 잘리던 것
      const list = (!profErr && allProfiles) ? allProfiles : [];
      await attachAdminEmails(list);
      state.adminUsers = list;
      const students = list.filter(u=>isStudentAcct(u));
      const opened = students.filter(u=>(u.allowed_fields||[]).length>0).length, waiting = students.length - opened;
      const now = Date.now(), weekAgoIso = new Date(now - 7*86400000).toISOString();
      const [pr, rr] = await Promise.all([
        sbAll(()=>sb.from('user_presence').select('user_id,screen,updated_at').order('user_id')).then(r=>r, ()=>({error:true})),
        sbAll(()=>sb.from('interview_records').select('user_id,created_at').gte('created_at', weekAgoIso)).then(r=>r, ()=>({error:true}))
      ]);
      const sIds = new Set(students.map(u=>u.id));
      const onlineN = (pr && !pr.error && pr.data) ? pr.data.filter(x=>sIds.has(x.user_id) && x.screen!=='offline' && now - new Date(x.updated_at).getTime() < 90000).length : null;
      const meId = state.currentUser && state.currentUser.id;
      const staffIds = new Set(list.filter(u=>(isStaffAcct(u) || u.is_admin) && u.id !== meId).map(u=>u.id));   // 2026-10-22d 직원·관리자(본인 제외)
      const staffOnN = (pr && !pr.error && pr.data) ? pr.data.filter(x=>staffIds.has(x.user_id) && x.screen!=='offline' && now - new Date(x.updated_at).getTime() < 90000).length : 0;
      const weekN = (rr && !rr.error && rr.data) ? new Set(rr.data.filter(x=>sIds.has(x.user_id)).map(x=>x.user_id)).size : null;
      const soonN = students.filter(u=>{ const a = accessInfo(u.access_until); return a.until && !a.expired && a.daysLeft <= 3; }).length;
      const expN = students.filter(u=>accessInfo(u.access_until).expired).length;
      const total = students.length, pctOpen = total ? Math.round(opened/total*100) : 0;
      const kv = (v,u)=> v==null ? '<span class="as-k muted">–</span>' : `<span class="as-k">${v}</span><span class="as-u">${u}</span>`;
      statsEl.innerHTML = `<div class="d3-stats-head"><p class="d3-stats-title">면접자 현황</p><span class="d3-stats-scope">관리자 · 전체</span></div>
        <div class="as-hero">
          <div><p class="d3-stat-label">등록된 면접자</p><div class="d3-stat-big"><span class="num">${total}</span><span class="unit">명</span></div></div>
          ${waiting ? `<button type="button" class="as-alert" onclick="dashAdminGo('__pending')"><em>권한 대기 <b>${waiting}명</b></em><span>눌러서 권한 주기 →</span></button>` : (total ? `<span class="as-ok">✓ 모두 분야가 열려 있어요</span>` : '')}
        </div>
        <div class="as-bar" role="img" aria-label="분야 열어 줌 ${opened}명, 권한 대기 ${waiting}명"><span class="as-bar-open" style="width:${total?pctOpen:0}%"></span>${waiting?`<span class="as-bar-wait" style="width:${100-pctOpen}%"></span>`:''}</div>
        <div class="as-legend"><span><i class="dot open"></i>분야 열어 줌 <b>${opened}</b></span><span><i class="dot wait"></i>권한 대기 <b>${waiting}</b></span></div>
        ${adminWeekChart(rr && !rr.error ? rr.data : null, sIds)}
        <div class="as-mini">
          <div><p>7일간 연습</p><div>${kv(weekN,'명')}</div></div>
          <div id="as-online" class="${onlineN?'live':''}">${AdminHomeLive.cell(onlineN, '면접자 접속')}</div>
          <div id="as-online-staff" class="${staffOnN?'live staff':'staff'}">${AdminHomeLive.cell(staffOnN, '직원·관리자 접속')}</div>
          <div class="${(soonN||expN)?'warn':''}"><p>${expN ? '기간 만료' : '3일 안 만료'}</p><div>${kv(expN||soonN,'명')}</div></div>
        </div>
        <button type="button" class="as-go" onclick="dashAdminGo('')">면접자 관리 열기 <span aria-hidden="true">→</span></button>`;
      try{ AdminHomeLive.start(sIds, staffIds); }catch(_){}
    }else{
      const now = Date.now(), DAY = 86400000;
      const inRange = (r, from, to) => r.timestamp > now - from*DAY && r.timestamp <= now - to*DAY;
      const last30 = history.filter(r=>inRange(r,30,0)), week = history.filter(r=>inRange(r,7,0)), prev = history.filter(r=>inRange(r,14,7));
      const avg = arr => arr.length ? arr.reduce((s,r)=>s+(r.score||0),0)/arr.length : null;
      const a30 = avg(last30), aw = avg(week), ap = avg(prev);
      const delta = (aw!=null && ap!=null) ? Math.round(aw-ap) : null;
      // 2026-10-12 새 디자인: 평균 + 최근 점수 막대 + 지난번 대비 + 작은 칸 3개
      const GOAL = 75;
      const recent = history.slice(0, 10).slice().reverse();          // 오래된 것 → 최근
      const last = history[0], prevOne = history[1];
      const diff = (last && prevOne) ? Math.round((last.score||0) - (prevOne.score||0)) : null;
      const best = history.length ? Math.max(...history.map(r=>r.score||0)) : null;
      const weekN = week.length;
      const ghost = !history.length;
      const bars = (ghost ? [38,52,46,60,57,68] : recent.map(r=>r.score||0)).map((v,i,arr)=>{
        const isLast = !ghost && i === arr.length-1;
        const r = ghost ? null : recent[i];
        const tip = r ? `${r.dateShort||''} · ${r.fieldName||''} · ${v}점` : '';
        return `<span class="us-bar${isLast?' last':''}${ghost?' ghost':''}" style="height:${Math.max(4, v)}%"${tip?` title="${escapeHtml(tip)}"`:''}>${isLast?`<em>${v}</em>`:''}</span>`;
      }).join('');
      const chart = `<div class="us-chart" role="img" aria-label="${ghost ? '아직 점수 기록 없음' : `최근 ${recent.length}회 점수: ${recent.map(r=>r.score||0).join(', ')}점`}">
          <div class="us-goal" style="bottom:${GOAL}%"></div>
          <div class="us-bars">${bars}</div>
        </div>
        <div class="us-chart-cap"><span>${ghost ? '연습하면 점수가 여기 쌓여요' : `최근 ${recent.length}회 점수`} · <i class="us-goal-key"></i>목표 ${GOAL}점</span>${ghost ? '' : `<span>${escapeHtml(last.dateShort||'')} 최근</span>`}</div>`;
      const head = `<div class="d3-stats-head"><p class="d3-stats-title">나의 기록</p><span class="d3-stats-scope">전체 분야</span></div>`;   // 2026-12-09 '최근 30일'은 평균에만 맞아 평균 칸에 적음 (완료 횟수·최고 점수는 전체 기간)
      if(ghost){
        statsEl.innerHTML = head + `<div class="us-top"><div><p class="d3-stat-label">평균 점수</p><div class="d3-stat-big"><span class="num muted">–</span><span class="of">아직 기록 없음</span></div></div></div>
          ${chart}
          <p class="us-empty">첫 모의면접을 마치면 평균 점수와 변화가 여기에 표시돼요.</p>`;
      }else{
        const avgTxt = a30!=null ? Math.round(a30) : null;
        const goalChip = avgTxt==null ? '' : avgTxt >= GOAL ? `<span class="us-chip ok">✓ 목표 ${GOAL}점 넘었어요</span>` : `<span class="us-chip">목표까지 <b>${GOAL-avgTxt}점</b></span>`;
        const diffHtml = diff==null
          ? `<div class="us-diff muted">한 번 더 하면<br>변화가 보여요</div>`
          : `<div class="us-diff ${diff>0?'up':diff<0?'down':''}"><b>${diff>0?'▲ +':diff<0?'▼ ':''}${diff===0?'변화 없음':diff+'점'}</b><span>지난번보다</span></div>`;
        statsEl.innerHTML = head + `<div class="us-top">
            <div><p class="d3-stat-label">평균 점수 · 최근 30일</p><div class="d3-stat-big">${avgTxt!=null ? `<span class="num">${avgTxt}</span><span class="unit">점</span><span class="of">/ 100</span>` : `<span class="num muted">–</span><span class="of">최근 30일 기록 없음</span>`}</div>${goalChip}</div>
            ${diffHtml}
          </div>
          ${chart}
          <div class="as-mini us-mini">
            <div><p>완료한 연습</p><div><span class="as-k">${doneN}</span><span class="as-u">회</span></div></div>
            <div><p>최근 7일</p><div><span class="as-k">${weekN}</span><span class="as-u">회</span></div></div>
            <div><p>최고 점수</p><div><span class="as-k">${best}</span><span class="as-u">점</span></div></div>
          </div>
          <button type="button" class="as-go" onclick="openAllHistory()">내 기록 자세히 보기 <span aria-hidden="true">→</span></button>`;
      }
    }
  }

  // 분야 카드
  const grid = document.getElementById('field-grid');
  const note = document.getElementById('d3-fields-note');
  if(note) note.textContent = isAdmin ? '관리자는 모든 분야를 체험할 수 있어요. 카드를 눌러 분야를 선택하세요.' : expired ? '이용 기간이 끝나 분야가 잠겨 있어요.' : allowedIds.length ? `현재 ${allowedIds.length}개 분야를 연습할 수 있어요. 카드를 눌러 분야를 선택하세요.` : '서류 합격 확인 후 관리자가 분야를 열어드려요.';
  grid.innerHTML = FIELDS.map(f=>{
    const ok = allowedIds.includes(f.id) && !expired;
    const sel = ok && f.id === state.dashField;
    const badge = sel ? '<span class="d3-badge d3-badge-selected"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5l3.2 3L15 6.5"/></svg>선택됨</span>'
      : ok ? `<span class="d3-forg">${f.group}</span>`
      : `<span class="d3-badge d3-badge-soon">${expired ? '기간 만료' : '안 열림'}</span>`;
    return `<li class="${ok ? '' : 'd3-lock-li'}"><button type="button" class="d3-fcard" aria-pressed="${sel?'true':'false'}" aria-disabled="${ok?'false':'true'}" onclick="selectDashField('${f.id}')" ondblclick="${ok?`openPractice('${f.id}')`:''}" title="${ok ? (sel ? '선택됨 · 위의 면접 시작 버튼을 누르세요 (두 번 누르면 바로 시작)' : '누르면 이 분야가 선택돼요') : (expired ? '이용 기간이 끝났어요' : '서류 합격 확인 후 관리자가 열어드려요')}">
      <div class="d3-fcard-top"><span class="d3-ficon">${svg(f.icon)}</span>${badge}</div>
      <p class="d3-fname">${escapeHtml(f.name)}</p>
      <p class="d3-fdesc">${escapeHtml(ok ? f.desc : (expired ? '이용 기간이 끝났어요. 연장은 관리자에게 문의해 주세요.' : f.desc))}</p>
    </button></li>`;
  }).join('');
  /* 2026-10-26j: 면접자에게는 열린 분야만 — 나머지는 '다른 분야 N개 보기'로 접어 둠 */
  { const nLock = isAdmin || expired ? 0 : FIELDS.filter(f=>!allowedIds.includes(f.id)).length;
    grid.classList.toggle('lock-fold', nLock > 0); grid.classList.remove('show-locked');
    if(nLock) grid.insertAdjacentHTML('beforeend', `<li class="d3-more-li"><button type="button" class="d3-more-fields" aria-expanded="false" onclick="toggleLockedFields(this)"><span>다른 분야 ${nLock}개 보기</span><small>서류 합격이 확인된 분야만 열려요. 다른 기관에 합격했다면 담당자에게 알려 주세요.</small></button></li>`); }

  if(!isAdmin){
    // 최근 연습
    const hist = document.getElementById('history-list');
    if(history.length){
      hist.innerHTML = `<ul class="d3-rlist">` + history.slice(0,4).map((hh,i)=>`<li><a href="javascript:void(0)" class="d3-rrow" onclick="openRecordDetail('${hh.id}')" title="답변과 피드백을 다시 볼 수 있어요">
          <span><p class="d3-rfield">${escapeHtml(hh.fieldName)}</p><p class="d3-rmeta"><span>${hh.dateLabel.replace(' · ',' · ')}</span>${hh.durationLabel?`<span class="dot">${escapeHtml(durText(hh.durationLabel))}</span>`:''}${hh.mode==='dialog'?'<span class="dot">AI 대화</span>':''}</p></span>
          <span class="d3-rscore${i===0?' latest':''}">${hh.score}<span class="unit">점</span></span>
          <svg class="d3-rchev" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg></a></li>`).join('') + `</ul>`;
    }else if(state.historyError){
      hist.innerHTML = `<div class="d3-empty"><p class="d3-empty-title">면접 기록을 불러오지 못했어요</p><p class="d3-empty-desc">인터넷 연결을 확인한 뒤 다시 불러와 주세요. 기록은 지워지지 않았어요.</p><button type="button" class="d3-btn d3-btn-ghost zs-btn" onclick="renderDashboard()">다시 불러오기</button></div>`;
    }else{
      hist.innerHTML = `<div class="d3-empty"><p class="d3-empty-title">아직 연습 기록이 없어요</p><p class="d3-empty-desc">첫 면접을 마치면 결과를 확인할 수 있어요.</p><button type="button" class="d3-btn d3-btn-ghost zs-btn" onclick="StartFlow.open('practice')">첫 면접 시작</button></div>`;
    }
    // 점수 추이 (선택 분야 기록이 2회 이상이면 그 분야, 아니면 전체)
    const scopeEl = document.getElementById('d3-trend-scope');
    let pool = selField ? history.filter(hh=>hh.fieldId===selField.id) : [];
    let scopeTxt = selField ? `${selField.name} · 최근 6회` : '최근 6회';
    if(pool.length < 2){ pool = history; scopeTxt = '전체 분야 · 최근 6회'; }
    if(scopeEl) scopeEl.textContent = scopeTxt;
    renderTrendLine(document.getElementById('trend-chart'), pool.slice(0,6).slice().reverse());
    const insightEl = document.getElementById('insight-note');
    if(history.length >= 2){
      const diff = history[0].score - history[1].score;
      insightEl.innerHTML = diff === 0 ? `${escapeHtml(history[0].fieldName)} 점수가 지난번과 같았어요.` : `${escapeHtml(history[0].fieldName)} 점수가 지난번보다 <b class="${diff>0?'up':'down'}">${diff>0?'+':''}${diff}점</b> ${diff>0?'올랐어요':'내려갔어요'}.${pool !== history ? ' 분야마다 평가 기준이 달라 선택한 분야의 기록만 표시해요.' : ''}`;
    }else if(history.length === 1){ insightEl.textContent = '첫 모의면접을 완료하셨어요. 한 번 더 연습하면 점수 변화를 비교해 드릴게요.'; }
    else insightEl.textContent = '';
  }

  const extraGrid = document.getElementById('user-extra-grid');
  const adminBtn = document.getElementById('nav-admin-btn');
  if(adminBtn){ const sOn = typeof School !== 'undefined' && School.isOn(); adminBtn.style.display = (isAdmin || sOn) ? '' : 'none'; adminBtn.textContent = (sOn && !isAdmin) ? '관리 화면' : '관리자 화면'; }
  if(isAdmin){
    if(extraGrid) extraGrid.style.display = 'none';
    const b = document.querySelector('#screen-dashboard .d3-bottom'); if(b && b !== extraGrid) b.style.display = 'none';
  }else{
    if(extraGrid) extraGrid.style.display = '';
    const b = document.querySelector('#screen-dashboard .d3-bottom'); if(b) b.style.display = '';
    await Promise.all([renderReviewPanel(history), renderActivityCalendar()]);
    if(state.dashView === 'growth') { try{ renderGrowthPage(); }catch(_){} }
  }
  PracticeKit.renderHome().catch(e=>console.warn('[연습 도구 불러오기 실패]', e && e.message || e));
  try{ DailyQ.render(); }catch(_){}   // 2026-11-10 오늘의 질문   // 2026-11-04 면접 D-day · 내 질문 모음
}
/* 대시보드 v3 보조: 분야 선택 · 시작 · 사용자 메뉴 · 선 그래프 (2026-10-01, 디자인 시안 반영) */
function selectDashField(fieldId){
  const isAdmin = !!(state.currentUser && state.currentUser.isAdmin);
  const allowed = (state.currentUser && state.currentUser.allowed) || [];
  const acc = accessInfo(state.currentUser && state.currentUser.accessUntil);
  if(!isAdmin && acc.expired){ showToast('이용 기간이 종료되었어요. 연장은 담당자에게 문의해 주세요.'); return; }
  if(!isAdmin && !allowed.includes(fieldId)){ zAccess(); return; }
  if(state.dashField === fieldId) return;
  state.dashField = fieldId;
  const f = FIELDS.find(x=>x.id===fieldId);
  document.querySelectorAll('#field-grid .d3-fcard').forEach(btn=>{
    const id = (btn.getAttribute('onclick')||'').match(/'([^']+)'/); const bid = id ? id[1] : '';
    const sel = bid === fieldId; btn.setAttribute('aria-pressed', sel ? 'true' : 'false');
    const top = btn.querySelector('.d3-fcard-top'); if(!top) return;
    const ff = FIELDS.find(x=>x.id===bid); const ok = btn.getAttribute('aria-disabled') !== 'true';
    const old = top.querySelector('.d3-badge, .d3-forg'); if(old) old.remove();
    if(ok) top.insertAdjacentHTML('beforeend', sel ? '<span class="d3-badge d3-badge-selected"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5l3.2 3L15 6.5"/></svg>선택됨</span>' : `<span class="d3-forg">${ff ? ff.group : ''}</span>`);
  });
  const lbl = document.getElementById('d3-start-label'); if(lbl && f) lbl.textContent = `${f.name} 면접 시작`;
  const meta = document.getElementById('d3-greet-meta'); if(meta && f){ const first = meta.querySelector('span'); if(first) first.textContent = f.name; }
  try{ renderHomeExtras(state.historyRecords || [], false, false); }catch(_){}
  // 점수 추이도 선택 분야 기준으로
  const history = state.historyRecords || []; let pool = history.filter(hh=>hh.fieldId===fieldId); let scopeTxt = `${f.name} · 최근 6회`;
  if(pool.length < 2){ pool = history; scopeTxt = '전체 분야 · 최근 6회'; }
  const scopeEl = document.getElementById('d3-trend-scope'); if(scopeEl) scopeEl.textContent = scopeTxt;
  renderTrendLine(document.getElementById('trend-chart'), pool.slice(0,6).slice().reverse());
}
function toggleLockedFields(btn){ const g = document.getElementById('field-grid'); if(!g) return; const on = g.classList.toggle('show-locked'); if(btn){ btn.setAttribute('aria-expanded', on ? 'true' : 'false'); const t = btn.querySelector('span'); if(t) t.textContent = on ? '다른 분야 접기' : `다른 분야 ${g.querySelectorAll('.d3-lock-li').length}개 보기`; } }
function startSelectedField(){ if(!state.dashField){ showToast('연습할 분야가 아직 없어요. 관리자에게 문의해 주세요.'); return; } openPractice(state.dashField); }
function toggleUserMenu(e){ if(e) e.stopPropagation(); const m = document.getElementById('d3-user-menu'), b = document.getElementById('d3-user-btn'); if(!m) return; const open = m.style.display === 'none'; if(open){ try{ const nb = document.getElementById('nt-bubble'); if(nb && !nb.hidden){ nb.classList.remove('on'); nb.hidden = true; } }catch(_){} }   /* 2026-10-21o 메뉴를 열면 종 말풍선을 숨김 (휴대폰에서 메뉴를 가렸음). 다음 순서(합격 후기 팝업)는 말풍선 타이머가 그대로 이어감 */ m.style.display = open ? '' : 'none'; if(b) b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
function toggleAdminUserMenu(e){ if(e) e.stopPropagation(); const m = document.getElementById('a3-user-menu'), b = document.getElementById('a3-user-btn'); if(!m) return; const open = m.style.display === 'none'; m.style.display = open ? '' : 'none'; if(b) b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
function closeAdminUserMenu(){ const m = document.getElementById('a3-user-menu'), b = document.getElementById('a3-user-btn'); if(m) m.style.display = 'none'; if(b) b.setAttribute('aria-expanded','false'); }
document.addEventListener('click', (e)=>{ const u = document.querySelector('#screen-admin .d3-user'); if(u && !u.contains(e.target)) closeAdminUserMenu(); });
function closeUserMenu(){ const m = document.getElementById('d3-user-menu'), b = document.getElementById('d3-user-btn'); if(m) m.style.display = 'none'; if(b) b.setAttribute('aria-expanded','false'); }
document.addEventListener('click', (e)=>{ const u = document.querySelector('#screen-dashboard .d3-user'); if(u && !u.contains(e.target)) closeUserMenu(); });
function renderTrendLine(wrap, points){
  // 2026-10-07 디자인 정리: 얇은 선 + 옅은 면, 실선 헤어라인 격자, 값은 처음·최근(·최고)만, 마우스를 올리면 그 회차 값 표시
  if(!wrap) return;
  if(!points || points.length < 2){ wrap.innerHTML = `<div class="d3-empty"><p class="d3-empty-title">비교할 기록이 더 필요해요</p><p class="d3-empty-desc">${points && points.length === 1 ? '한 번 더 연습하면 점수 흐름이 그려져요.' : '2회 이상 연습하면 점수 흐름이 보여요.'}</p></div>`; return; }
  const W = 560, H = 220, padL = 30, padR = 22, padT = 26, padB = 30, iw = W-padL-padR, ih = H-padT-padB, n = points.length;
  const x = i => padL + (iw*i)/(n-1), y = s => padT + ih*(1 - Math.max(0, Math.min(100, s))/100);
  const md = p => { const m = String(p.dateShort||'').match(/(\d{1,2})\.(\d{1,2})$/); return m ? `${Number(m[1])}/${Number(m[2])}` : String(p.dateShort||''); };
  const ticks = [0, 25, 50, 75, 100];
  const pts = points.map((p,i)=>[x(i), y(p.score)]);
  const line = pts.map((q,i)=>`${i?'L':'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[n-1][0].toFixed(1)},${y(0).toFixed(1)} L${pts[0][0].toFixed(1)},${y(0).toFixed(1)} Z`;
  let best = 0; points.forEach((p,i)=>{ if(p.score > points[best].score) best = i; });
  const labelIdx = new Set([0, n-1]); if(best !== n-1 && best !== 0) labelIdx.add(best);
  const step = n <= 7 ? 1 : Math.ceil((n-1)/6);
  const showDate = i => i === 0 || i === n-1 || (i % step === 0 && (n-1-i) >= step*0.6);
  const colW = n > 1 ? iw/(n-1) : iw;
  const uid = 'tl' + Math.random().toString(36).slice(2,8);
  wrap.innerHTML = `<div class="tl-wrap" id="${uid}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" class="d3-chart-svg tl-svg" role="img" aria-label="회차별 점수: ${points.map(p=>md(p)+' '+p.score+'점').join(', ')}">
    <defs><linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1c1e" stop-opacity=".09"/><stop offset="1" stop-color="#1c1c1e" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map(tk=>`<line x1="${padL}" x2="${W-padR}" y1="${y(tk).toFixed(1)}" y2="${y(tk).toFixed(1)}" class="tl-grid${tk===0?' base':''}"/><text x="${padL-8}" y="${(y(tk)+4).toFixed(1)}" text-anchor="end" class="tl-tk">${tk}</text>`).join('')}
    <path d="${area}" fill="url(#${uid}g)"/>
    <path d="${line}" class="tl-line"/>
    <line class="tl-cross" x1="0" x2="0" y1="${padT}" y2="${y(0).toFixed(1)}" style="display:none"/>
    ${pts.map((q,i)=>{ const last = i===n-1; return `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${last?5.5:4}" class="tl-dot${last?' last':''}"/>`; }).join('')}
    ${[...labelIdx].map(i=>{ const last = i===n-1, isBest = i===best && !last && i!==0; const ax = i===0 ? 'start' : last ? 'end' : 'middle'; const dx = i===0 ? -4 : last ? 6 : 0;
        return `<text x="${(pts[i][0]+dx).toFixed(1)}" y="${(pts[i][1]-12).toFixed(1)}" text-anchor="${ax}" class="tl-val${last?' last':''}">${points[i].score}${isBest?'<tspan class="tl-best"> 최고</tspan>':''}</text>`; }).join('')}
    ${points.map((p,i)=>showDate(i) ? `<text x="${pts[i][0].toFixed(1)}" y="${H-8}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}" class="tl-date${i===n-1?' last':''}">${md(p)}</text>` : '').join('')}
    ${pts.map((q,i)=>`<rect x="${(q[0]-colW/2).toFixed(1)}" y="${padT-10}" width="${colW.toFixed(1)}" height="${ih+20}" fill="transparent" class="tl-hit" data-i="${i}"/>`).join('')}
  </svg><div class="tl-tip" style="display:none"></div></div>`;
  const box = wrap.querySelector('.tl-wrap'), svg = box.querySelector('svg'), tip = box.querySelector('.tl-tip'), cross = box.querySelector('.tl-cross');
  const dots = box.querySelectorAll('.tl-dot');
  const show = i => {
    const p = points[i], q = pts[i], prev = i > 0 ? points[i-1].score : null, d = prev == null ? null : p.score - prev;
    cross.setAttribute('x1', q[0]); cross.setAttribute('x2', q[0]); cross.style.display = '';
    dots.forEach((el,k)=>el.classList.toggle('on', k===i));
    tip.innerHTML = `<b>${p.score}점</b><span>${escapeHtml(md(p))}${p.fieldName ? ' · '+escapeHtml(p.fieldName) : ''}</span>${d!=null ? `<span class="tl-d">${d>0?'▲ +'+d:d<0?'▼ '+d:'변화 없음'} <em>지난 회차 대비</em></span>` : ''}`;
    tip.style.display = '';
    const r = svg.getBoundingClientRect(), bx = box.getBoundingClientRect();
    const px = r.left - bx.left + q[0]/W*r.width, py = r.top - bx.top + q[1]/H*r.height;
    const tw = tip.offsetWidth || 120;
    tip.style.left = Math.max(0, Math.min(bx.width - tw, px - tw/2)) + 'px';
    tip.style.top = Math.max(0, py - tip.offsetHeight - 14) + 'px';
  };
  const hide = ()=>{ tip.style.display = 'none'; cross.style.display = 'none'; dots.forEach(el=>el.classList.remove('on')); };
  box.querySelectorAll('.tl-hit').forEach(el=>{ const i = Number(el.dataset.i); el.addEventListener('mouseenter', ()=>show(i)); el.addEventListener('click', ()=>show(i)); });
  svg.addEventListener('mouseleave', hide);
}


/* ---------------- 내 실력 변화 (2026-10-07) ----------------
 * 1) 실력 변화 창: 점수 흐름(최근 12회) · 항목별(6축) 처음 vs 최근 · 같은 질문을 다시 답한 기록
 *    6축 점수는 interview_answers.feedback 끝의 "[리포트 B · 내용 70 · 구조 60 …]" "[전달력 80점]" 줄에서 읽음 (추가 DB 없음)
 * 2) 결과 화면: 지난번에 받았던 같은 질문이면 "지난번 ○점 → 이번 ○점"과 지난 답변을 함께 보여 줌 */
const Growth = {
  AXES: ['content','structure','detail','length','attitude','delivery'],
  parseAxes(fb){
    const out = {}; if(!fb) return out;
    const m = String(fb).match(/\[리포트 [^\]·]*·([^\]]+)\]/);
    if(m){ Object.keys(Rubric.AXIS_LABELS).forEach(k=>{ if(k === 'delivery') return; const lbl = Rubric.AXIS_LABELS[k].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const mm = m[1].match(new RegExp('(?:^|·)\\s*' + lbl + '\\s+(\\d{1,3})')); if(mm) out[k] = Number(mm[1]); }); }   // "태도·언어"처럼 이름에 ·가 있어 이름으로 찾음
    // 2026-12-09 예전 5점 기록("내용 4 · 구조 3")을 100점 기록과 그대로 섞어 "처음 4점 → 최근 78점"으로 보이던 것 → axesFromFeedback처럼 ×20
    if(Object.keys(out).length && Math.max(...Object.values(out)) <= 5) Object.keys(out).forEach(k=>{ out[k] = out[k]*20; });
    const d = String(fb).match(/\[전달력 (\d{1,3})점\]([^\n]*)/);
    if(d && !/측정하지 않았/.test(d[2]||'')) out.delivery = Number(d[1]);
    return out;
  },
  answered(a){ return a && String(a.answer_text||'').replace(/\s/g,'').length >= 5; },
  async answersFor(recordIds, qTexts){
    if(!recordIds.length) return [];
    // 2026-12-09 질문 글에 큰따옴표(")나 \가 있으면 supabase-js가 in(...) 안에서 그대로 넣어 요청이 깨지고, 실력 변화가 "불러오지 못했어요"로 나오던 것: 그때는 질문 글로 거르지 않고 받은 뒤 기기에서 거름
    const odd = !!(qTexts && qTexts.some(t=>/["\\]/.test(String(t || ''))));
    const mk = ()=>{ let q = sb.from('interview_answers').select('record_id,question_text,answer_text,score,feedback,kind,question_index'); if(qTexts && qTexts.length && !odd) q = q.in('question_text', qTexts); return q.order('record_id').order('question_index'); };
    const { data, error } = await sbAllIn(mk, 'record_id', recordIds);
    if(error){ console.warn('[실력 변화] 답변을 읽지 못함', error.message); const none = []; none.err = true; return none; }   // 2026-12-09 못 읽음 표시(err) — "기록 없음"과 나눔, 빈 결과를 기억해 두지 않게
    if(odd){ const want = new Set(qTexts); return (data || []).filter(a=>want.has(a.question_text)); }
    return data || [];
  },
  async annotateResult(){
    const tok = (this._tok = (this._tok||0) + 1);
    try{
      if(state.demoResult || !state.currentUser || !sb) return;
      const items = (state.interviewQuestions||[]).slice(0, state.currentQ);
      const qTexts = [...new Set(items.filter(it=>it && !it.followup).map(it=>it.q))];
      if(!qTexts.length) return;
      const since = state.startTime ? new Date(state.startTime).toISOString() : new Date().toISOString();
      const scope = recordFieldScope(); if(scope && !scope.length) return;
      let rq = sb.from('interview_records').select('id,created_at').eq('user_id', state.currentUser.id).lt('created_at', since);
      if(scope) rq = rq.in('field_id', scope);   // 2026-10-23i 지난 답변 비교도 지금 열린 분야끼리만
      const { data: recs, error } = await rq.order('created_at', {ascending:false}).limit(50);
      if(error || !recs || !recs.length) return;
      const when = {}; recs.forEach(r=>{ when[r.id] = r.created_at; });
      const ans = (await this.answersFor(recs.map(r=>r.id).filter(id=>id !== state.savedRecordId), qTexts)).filter(a=>a.kind !== 'followup' && this.answered(a));
      if(tok !== this._tok || document.querySelector('#result-bars .gr-sum, #result-bars .gr-prev')) return;   // 결과 화면이 다시 그려졌거나 이미 표시됨
      let shown = 0, up = 0;
      items.forEach((it, i)=>{
        if(!it || it.followup) return;
        const prev = ans.filter(a=>a.question_text === it.q).sort((a,b)=>new Date(when[b.record_id]) - new Date(when[a.record_id]));
        if(!prev.length) return;
        const p = prev[0], curText = (state.answerTexts||[])[i] || '', hasNow = !!curText.trim();
        // 2026-10-12: 지난 답과 이번 답을 "지금 채점 기준"으로 다시 채점해 공정하게 비교 (전달력 제외) + 무엇이 달라졌는지
        let now = (state.answerScores||[])[i], prevScore = p.score, cmpLine = '';
        try{
          const ci = Object.assign({}, it, { fieldId: state.selectedField ? state.selectedField.id : '', qid: it.qid != null ? it.qid : it.dbId });
          const rN = Rubric.evaluate(ci, curText, null), rP = Rubric.evaluate(ci, p.answer_text || '', null);
          if(hasNow){ now = rN.total; prevScore = rP.total; }
          const okP = new Set((rP.cov||[]).filter(c=>c.covered).map(c=>c.text)), okN = new Set((rN.cov||[]).filter(c=>c.covered).map(c=>c.text));
          const added = [...okN].filter(t=>!okP.has(t)), lost = [...okP].filter(t=>!okN.has(t));
          const still = (rN.cov||[]).filter(c=>!c.covered && !okP.has(c.text)).sort((x,y)=>(y.core?1:0)-(x.core?1:0)).map(c=>c.text);
          const ckAdd = rN.rp ? [] : rN.checklist.filter(c=>c.ok && !(rP.checklist.find(x=>x.label===c.label)||{}).ok).map(c=>c.label);
          const parts = [];
          if(added.length || ckAdd.length) parts.push(`<b class="gp-up">새로 들어간 것</b> ${escapeHtml(added.concat(ckAdd).slice(0,3).join(', '))}`);
          if(lost.length) parts.push(`<b class="gp-down">지난번엔 있었는데 빠진 것</b> ${escapeHtml(lost.slice(0,2).join(', '))}`);
          if(still.length) parts.push(`<b class="gp-still">아직 빠진 것</b> ${escapeHtml(still.slice(0,2).join(', '))}`);
          const fP = rP.axes.attitude.fillers, fN = rN.axes.attitude.fillers;
          if(fP >= 3 && fN < fP) parts.push(`군말 ${fP}번 → ${fN}번`);
          const lP = rP.axes.length.chars, lN = rN.axes.length.chars;
          if(lP && lN && (lN >= lP*1.6 || lN <= lP*0.6)) parts.push(`분량 ${lP}자 → ${lN}자`);
          if(rP.gate !== 'ok' && rP.gate !== 'short' && (rN.gate === 'ok' || rN.gate === 'short')) parts.unshift('지난번엔 제대로 답하지 못했는데 이번엔 답을 채웠어요');
          if(parts.length) cmpLine = `<div class="gr-cmp">${parts.map(x=>`<div>${x}</div>`).join('')}</div>`;
        }catch(e){ console.warn('[실력 변화] 다시 채점 실패', e); }
        const diff = hasNow && now != null && prevScore != null ? now - prevScore : null;
        p.score = prevScore;
        if(diff != null && diff > 0) up++;
        const grp = document.querySelector(`#result-bars .q-result-group[data-qi="${i}"]`); if(!grp) return;
        const right = grp.querySelector('.q-head-right');
        if(right && diff != null) right.insertAdjacentHTML('afterbegin', `<span class="gr-chip ${diff>0?'up':diff<0?'down':''}" title="지난번 같은 질문 ${p.score}점">${diff>0?'▲':diff<0?'▼':'='} ${diff>0?'+':''}${diff}</span>`);
        const body = grp.querySelector('.q-body');
        if(body) body.insertAdjacentHTML('afterbegin', `<div class="gr-prev"><div class="gr-prev-top"><b>지난번에도 받은 질문</b><span>${formatDateShort(when[p.record_id])} · ${p.score!=null?p.score+'점':'점수 없음'}${diff!=null?` → 이번 ${now}점 <i class="${diff>0?'up':diff<0?'down':''}">(${diff>0?'+':''}${diff})</i>`:''}${prev.length>1?` · 이 질문 ${prev.length+1}번째`:''}${diff!=null?' · 전달력 빼고 같은 기준으로 다시 채점':''}</span></div>${cmpLine}<details><summary>지난번 내 답변 보기</summary><p>${escapeHtml(p.answer_text||'')}</p></details></div>`);
        shown++;
      });
      if(shown){
        const wrap = document.getElementById('result-bars');
        if(wrap) wrap.insertAdjacentHTML('afterbegin', `<div class="gr-sum"><b>지난번에도 받은 질문 ${shown}개</b>${up ? ` · 그중 ${up}개는 점수가 올랐어요` : ''} · 문항을 펼치면 지난 답변과 비교할 수 있어요</div>`);
      }
    }catch(e){ console.warn('[실력 변화] 결과 비교 실패', e); }
  },
};

/* 2026-11-09k 관리자 홈 '면접자 현황' 가운데: 최근 7일 하루별 연습한 면접자 수 막대그래프 (기록이 없으면 흐린 막대로 그래프 자리임을 알려 줌) */
function adminWeekChart(rows, sIds){
  const DAY = 86400000, kst = t=>new Date(new Date(t).getTime() + 9*3600000).toISOString().slice(0,10);
  const days = []; for(let i = 6; i >= 0; i--){ const d = new Date(Date.now() - i*DAY); days.push({ key: kst(d), lab: i === 0 ? '오늘' : '일월화수목금토'[new Date(d.getTime() + 9*3600000).getUTCDay()], set: new Set() }); }
  const ok = Array.isArray(rows);
  if(ok) rows.forEach(r=>{ if(sIds && !sIds.has(r.user_id)) return; const d = days.find(x=>x.key === kst(r.created_at)); if(d) d.set.add(r.user_id); });
  const vals = days.map(d=>d.set.size), max = Math.max(1, ...vals), any = vals.some(v=>v > 0);
  const ghost = [40, 65, 30, 80, 55, 70, 45];
  const bars = days.map((d, i)=>{ const v = vals[i], h = any ? Math.max(4, Math.round(v / max * 100)) : ghost[i];
    return `<span class="${any ? '' : 'ghost'}${i === 6 ? ' today' : ''}" style="height:${h}%" title="${d.key} · ${v}명">${any && v ? `<em>${v}</em>` : ''}</span>`; }).join('');
  return `<div class="as-chart${any ? '' : ' empty'}" aria-label="최근 7일 하루별 연습한 면접자 수">
      <div class="as-chart-h"><b>최근 7일 연습한 면접자</b><span>하루별 · 명</span></div>
      <div class="as-chart-box"><div class="as-bars">${bars}</div>${any ? '' : '<p class="as-chart-note">면접자가 연습하면 여기에 하루별 그래프가 보여요</p>'}</div>
      <div class="as-chart-x">${days.map(d=>`<i>${d.lab}</i>`).join('')}</div>
    </div>`;
}
/* ---------------- 2026-10-14 확정 시안: 상단 메뉴 5개 · 홈 추천 세트 · 내 성장 ---------------- */
function navGo(where){
  try{ closeUserMenu(); }catch(_){}
  if(where === 'home'){ setDashView('home'); goDashboard(); return; }
  if(where === 'practice'){
    if(state.currentUser && !state.currentUser.isAdmin){ StartFlow.open(); return; }   // 2026-11-02k '면접 시작' = 면접 준비 흐름 (면접 종류 → 내 정보 → 연습형·실전형 → 면접관)
    const act = document.querySelector('.screen.active');
    if(!act || act.id !== 'screen-dashboard'){ setDashView('home'); goDashboard(); }
    setDashView('home');
    setTimeout(()=>{ const sec = document.getElementById('field-grid'); if(sec) sec.scrollIntoView({ behavior:'smooth', block:'start' }); }, 80);
    return;
  }
  if(where === 'reports'){ openAllHistory(); return; }
  if(where === 'hub' && state.currentUser && !state.currentUser.isAdmin){ StartFlow.hub(); return; }   // 2026-11-12u 시안 06: 연습하기 = 전체 화면
  if(where === 'materials' && state.currentUser && !state.currentUser.isAdmin){ StartFlow.page('mat'); return; }   // 2026-11-12v 시안 11: 내 자료 = 전체 화면
  if(where === 'hub' || where === 'materials'){   // 2026-11-12 연습하기 창 · 내 자료(내 경험 창) — 홈 화면 안의 창이라 홈으로 먼저
    const act = document.querySelector('.screen.active'); if(!act || act.id !== 'screen-dashboard') goDashboard(); setDashView('home');
    setTimeout(()=>{ try{ if(where === 'hub') HomeSimple.toggle(true, false, '연습하기'); else HomeTabs.open('exp', '내 자료'); }catch(e){ console.warn(e); } }, 60); return; }
  if(where === 'growth'){ openGrowthScreen(); return; }
  if(where === 'debate'){ openDebateScreen(); return; }
  if(where === 'coach'){ openCoach(); return; }
}
function setDashView(view){
  const home = document.getElementById('d3-home'), gw = document.getElementById('d3-growth'), db = document.getElementById('d3-debate');
  if(!home || !gw) return;
  const v = view === 'growth' ? view : 'home';
  home.hidden = v !== 'home'; gw.hidden = v !== 'growth'; if(db && !db.hidden) closeDebateScreen();   // 2026-11-09m 토론 연습은 팝업 — 화면을 바꾸면 닫음
  document.querySelectorAll('#screen-dashboard .d3-nav a[data-go]').forEach(a=>{ const on = a.dataset.go === v; if(on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  state.dashView = v;
}
/* 2026-11-09f 토론 연습 전용 화면 — 면접 흐름과 따로, 홈의 '토론·발표 면접' 버튼과 위 메뉴 '토론 연습'으로 들어옴 */
function openDebateScreen(tid){
  if(!state.currentUser){ showToast('먼저 로그인해 주세요.'); return; }
  try{ PracticeKit.close(); }catch(_){}
  const act = document.querySelector('.screen.active');
  if(!act || act.id !== 'screen-dashboard'){ if(state.dashView && state.dashView !== 'home') setDashView('home'); goDashboard(); }
  const box = document.getElementById('d3-debate'); if(!box) return;
  box.hidden = false; document.documentElement.classList.add('dbm-open');   // 2026-11-09m 팝업으로 열림
  { const h = document.getElementById('dbm-hdr'); if(h) h.innerHTML = zpHdr('hub'); }   // 2026-11-12x 시안 34: 전체 화면
  Debate.openPage(tid);
}
/* 2026-11-09n 홈 '토론·토의·발표 면접' 버튼: 누르면 주황으로 바뀌어 눌렸다는 걸 보여 주고, 잠깐 뒤 팝업을 엶 (팝업을 닫으면 원래 색) */
function pressDebateBtn(btn){
  if(btn) btn.setAttribute('aria-pressed', 'true');
  setTimeout(()=>navGo('debate'), 180);
}
function closeDebateScreen(){
  const box = document.getElementById('d3-debate'); if(!box || box.hidden) return;
  try{ Debate.stopTimer(); PracticeKit.stopMic(); }catch(_){}
  box.hidden = true; document.documentElement.classList.remove('dbm-open');
  { const b = box.querySelector('#dbt-b'); if(b) b.innerHTML = ''; }   // 2026-11-10 숨긴 창의 입력칸(pk-ans 등)이 다른 창과 겹치지 않게 비움
  document.querySelectorAll('.hm-mode.hm-debate').forEach(b=>b.setAttribute('aria-pressed', 'false'));
  try{ Debate.loadLast(); }catch(_){}
}
document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && !document.querySelector('.pk-ov.on')){
  // 2026-12-09 ⓘ 말풍선을 닫으려고 누른 Esc, 답·메모를 쓰던 칸에서 누른 Esc까지 토론 창을 통째로 닫아 진행 중인 판과 적은 답이 사라지던 것 → 말풍선만 닫거나 그대로 둠
  try{ if(typeof PageInfo !== 'undefined' && PageInfo.cur) return; const t = e.target; if(t && t.closest && t.closest('#d3-debate') && t.matches && t.matches('input, textarea') && String(t.value || '').trim()) return; }catch(_){}
  closeDebateScreen(); } });
function openGrowthScreen(){
  if(!state.currentUser){ showToast('먼저 로그인해 주세요.'); return; }
  if(state.currentUser.isAdmin){ showToast('나의 기록은 면접자 계정에서 볼 수 있어요.'); return; }
  const act = document.querySelector('.screen.active');
  const onDash = act && act.id === 'screen-dashboard';
  if(!onDash){ showScreen('screen-dashboard'); Activity.setPresence('dashboard'); }
  setDashView('growth');
  window.scrollTo(0,0);
  renderGrowthPage();
  // 2026-12-03 면접 결과 화면 등 다른 화면에서 '나의 기록'을 누르면 기록을 다시 불러옴: 예전에는 홈에서 미리 불러 둔 목록을 그대로 써서
  //   방금 끝낸 면접이 빠진 채(예: 4회인데 '3회') 보였음. 다 불러오면 renderDashboard가 나의 기록 화면도 다시 그림. 실패해도 지금 화면은 그대로
  if(!onDash){ try{ const p = renderDashboard(); if(p && p.catch) p.catch(e=>console.warn('[나의 기록 다시 불러오기 실패]', e && e.message || e)); }catch(e){ console.warn('[나의 기록 다시 불러오기 실패]', e && e.message || e); } }
}
/* 답변 피드백 글에 남긴 [리포트 …] · [전달력 N점] 태그를 읽어 항목 점수로 */
function axesFromFeedback(fb){
  const out = {}; const t = String(fb||'');
  const m = t.match(/\[리포트 [^·\]]+·([^\]]+)\]/);
  if(m){ for(const mm of m[1].matchAll(/\s*([^\d]+?)\s+(\d+)\s*(?:·|$)/g)){ const k = mm[1].replace(/^[·\s]+/,'').trim(); if(k) out[k] = +mm[2]; } }
  if(Object.keys(out).length && Math.max(...Object.values(out)) <= 5) Object.keys(out).forEach(k=>{ out[k] = out[k]*20; });
  const d = t.match(/\[전달력 (\d+)점\]/); if(d) out['전달력'] = +d[1];
  return Object.keys(out).length ? out : null;
}
function nvScore(o){
  if(!o || !o.frames) return null;
  // 2026-11-19b 얼굴이 거의 잡히지 않았으면(정면·아래·옆이 모두 0이거나 얼굴 보임 20% 미만) '측정 안 됨' → 종합 점수는 답변 점수 평균 그대로 (예전엔 0%로 계산돼 40점이 들어갔음)
  if(!((o.frontPct || 0) + (o.downPct || 0) + (o.awayPct || 0)) || (o.facePct != null && o.facePct < 20)) return null;
  let v = 0.6*(o.frontPct||0) + 0.25*(100-(o.downPct||0)) + 0.15*(100-(o.awayPct||0));
  // 2026-10-23j 행동 감점 (예전 기록에는 값이 없어 그대로)
  if(o.handPct != null) v -= Math.min(15, o.handPct * 0.3);
  v -= Math.min(10, (o.movePct||0) * 0.2);
  if((o.multiPct||0) >= 5) v -= 5;
  if((o.lowPct||0) >= 50) v -= 3;
  return Math.max(0, Math.min(100, Math.round(v)));
}
const GW_AXES = ['내용','구조','구체성','분량','태도·언어','전달력','표정·시선'];
const GW_SHORT = { '태도·언어':'태도' };
/* 기록 id 목록의 항목별 평균 (답변 태그 기반). 캐시: 한 세션에 한 번만 읽음 */
const GrowthData = { cache:{}, async axesFor(records){
  const need = records.filter(r=>!this.cache[r.id]), tmp = {};
  if(need.length){
    const ans = await Growth.answersFor(need.map(r=>r.id));
    if(ans.err) return records.map(r=>this.cache[r.id] || { axes:{}, answers:[] });   // 2026-12-09 잠깐 끊겨 못 읽으면 "항목 점수 없음"으로 기억해 새로고침 전까지 계속 비어 보이던 것 → 기억하지 않고 다음에 다시 읽음
    const by = {}; ans.forEach(a=>{ if(a.kind === 'followup') return; const ax = axesFromFeedback(a.feedback); if(!ax) return; (by[a.record_id] = by[a.record_id] || []).push(ax); });
    need.forEach(r=>{ const list = by[r.id] || []; const avg = {}; GW_AXES.forEach(k=>{ const vs = list.map(x=>x[k]).filter(v=>v!=null); if(vs.length) avg[k] = Math.round(vs.reduce((s,v)=>s+v,0)/vs.length); });
      const nv = nvScore(r.nonverbal); if(nv!=null) avg['표정·시선'] = nv;
      const mine = ans.filter(a=>a.record_id === r.id), v = { axes: avg, answers: mine };
      if(mine.length) this.cache[r.id] = v; else tmp[r.id] = v; });   // 2026-12-09 답변 저장이 늦어진(기기 보관함이 나중에 올리는) 면접을 "항목 점수 없음"으로 기억해 새로고침 전까지 비어 보이던 것 → 답변이 하나도 없으면 기억하지 않음
  }
  return records.map(r=>this.cache[r.id] || tmp[r.id] || { axes:{}, answers:[] });
} };
/* ---- 홈: 이번 주 목표 링 · 오늘의 추천 세트 · 최근 리포트 ---- */
function renderHomeExtras(history, isAdmin, expired){
  const wk = document.getElementById('g4-week'), reco = document.getElementById('g4-reco'), repSec = document.getElementById('g4-reports-sec'), rep = document.getElementById('g4-reports');
  if(!wk || !reco || !repSec) return;
  if(isAdmin){ wk.style.display = 'none'; reco.style.display = 'none'; repSec.style.display = 'none'; return; }
  // 2026-11-02l 대학 데모 홈: 첫 이용 안내 · 성장 요약 (실제 기록만 씀. 비교는 같은 분야 기록끼리)
  { const fg = document.getElementById('hm-first'); if(fg) fg.hidden = history.length > 0 || !!state.historyError; }   // 2026-12-09 기록을 못 읽었으면 '처음 쓰는 분' 안내를 띄우지 않음
  { const box = document.getElementById('hm-sum'); if(box){
    if(!history.length && state.historyError) box.innerHTML = '<p class="qa-empty">면접 기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요. 기록은 지워지지 않았어요.</p><button type="button" class="d3-btn d3-btn-ghost zs-btn" onclick="renderDashboard()">다시 불러오기</button>';   // 2026-12-09 못 읽었는데 '아직 기록이 없어요'로 보이던 것
    else if(!history.length) box.innerHTML = '<p class="qa-empty">아직 면접 기록이 없어요. 첫 면접을 마치면 점수와 변화가 여기에 보여요.</p>';
    else { const last = history[0], same = history.filter(h=>h.fieldId === last.fieldId && h.score != null); const prev = same[1];
      const avg = Math.round(history.filter(h=>h.score != null).reduce((a,h)=>a+h.score,0) / Math.max(1, history.filter(h=>h.score != null).length));
      const diff = prev && last.score != null ? last.score - prev.score : null;
      box.innerHTML = `<div class="hm-sum"><div><span>완료한 면접</span><b>${state.historyTotal && state.historyTotal.of === history ? state.historyTotal.n : history.length}회</b></div><div><span>평균 점수</span><b>${avg}점</b></div>`
        + `<div><span>최근 점수 변화</span><b>${diff == null ? '–' : (diff > 0 ? '+' : '') + diff + '점'}</b><small>${diff == null ? '같은 분야 기록이 2회 이상이면 비교해요' : escapeHtml(last.fieldName || '') + ' · 지난번과 비교'}</small></div></div>`; } } }
  // 이번 주(월~일) 연습 횟수 · 연속 일수
  const now = new Date(); const dow = (now.getDay()+6)%7; const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate()-dow);
  const weekN = history.filter(r=>r.timestamp >= mon.getTime()).length; const GOAL = 5;
  const st = practiceStreak(history);
  const pct = Math.min(100, Math.round(weekN/GOAL*100)); const r = 24, c = 2*Math.PI*r;
  wk.style.display = '';
  wk.innerHTML = `<div class="ring"><svg viewBox="0 0 56 56" width="56" height="56"><circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--c-surface-2,#efede9)" stroke-width="6"/><circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--c-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-pct/100)}" transform="rotate(-90 28 28)"/></svg><b>${Math.min(weekN,GOAL)}/${GOAL}</b></div>
    <div><div class="wt">이번 주 목표</div><div class="wm">${weekN >= GOAL ? '이번 주 목표 달성!' : weekN === 0 ? '이번 주 첫 연습을 해 보세요' : `${GOAL-weekN}번만 더 하면 달성`}</div><div class="ws">${st.streak ? `${st.streak}일 연속 연습 중 🔥` : (st.doneToday ? '오늘 연습 완료' : '하루 한 번이면 충분해요')}</div></div>`;
  // 최근 리포트 3개
  if(history.length){
    repSec.style.display = '';
    rep.innerHTML = history.slice(0,3).map((h,i)=>{
      const g = Rubric.grade(h.score||0);
      const line = [h.mode === 'dialog' ? 'AI 대화 면접' : '', h.questionCount ? `${h.questionCount}문항` : '', durText(h.durationLabel)].filter(Boolean).join(' · ');
      return `<button type="button" class="g4-rep" onclick="openRecordDetail('${h.id}')"><div class="rd"><span>${escapeHtml(h.dateShort||'')} · ${escapeHtml(h.fieldName||'')}</span>${i===0?'<i title="가장 최근"></i>':''}</div><div class="rs"><b>${h.score}</b><span class="gr">${g}</span></div><div class="rt">${escapeHtml(line)}</div><div class="rb"><span>리포트 보기</span></div></button>`;
    }).join('');
  }else repSec.style.display = 'none';
  // 오늘의 추천 세트
  const f = state.dashField ? FIELDS.find(x=>x.id===state.dashField) : null;
  if(!f || expired){ reco.style.display = 'none'; return; }
  reco.style.display = '';
  const canSetHome = canRealSet(f.id);
  const btns = `<div class="d3-greet-actions g4-reco-acts" style="padding-top:14px;"><button class="d3-btn d3-btn-primary" onclick="startRecommendedSet()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>이 세트로 시작</button>${canSetHome?`<button class="d3-btn d3-btn-ghost" onclick="startRealSetFromHome()">${escapeHtml(realSetCfg(f.id).org)} 실전 세트</button>`:''}<button class="d3-btn-text" type="button" onclick="startSelectedField()">질문 직접 고르기</button></div>`;
  const base = (title, desc, chips, mins)=>`<div class="g4-reco-head"><span class="g4-reco-eyebrow">오늘의 추천 세트</span><span class="g4-reco-time">약 ${mins}분</span></div><h2>${title}</h2><p>${desc}</p>${chips.length?`<div class="g4-reco-chips">${chips.map(c=>`<span>${escapeHtml(c)}</span>`).join('')}</div>`:''}${btns}`;
  const sub = document.getElementById('hero-sub');
  // 2026-10-26c: 아직 라이브 면접을 마친 적 없는 사람 → '3분 체험 면접' 하나만 크게 (다른 시작 버튼은 덜 눈에 띄게)
  { const sb0 = document.getElementById('d3-start-btn'); const first = history.length === 0;
    /* 2026-10-26j(사용자 요청으로 고침): '국회 속기사 면접 시작'은 그대로 둠. 주황은 추천 세트의 '이 세트로 시작' 하나라 이 버튼은 흰 버튼 */
    if(sb0){ sb0.hidden = false; sb0.classList.remove('d3-btn-primary'); sb0.classList.add('d3-btn-ghost'); }
    { const hint0 = document.getElementById('d3-start-hint'); if(hint0) hint0.hidden = false; }
    if(first){
      reco.innerHTML = `<div class="g4-reco-head"><span class="g4-reco-eyebrow">처음이라면 여기부터</span><span class="g4-reco-time">약 3분</span></div><h2>3분 체험 면접</h2><p>질문 3개에 말로 답해 보세요. 리허설 없이 AI 면접관과 바로 대화하고, 끝나면 결과를 보여 드려요.</p><div class="g4-reco-chips"><span>질문 3개</span><span>꼬리질문 없음</span><span>채점 결과 바로</span></div><div class="d3-greet-actions" style="padding-top:14px;"><button class="d3-btn d3-btn-primary g4-trial-go" id="g4-trial-go" onclick="startTrialInterview()"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7 5.5v9l7-4.5-7-4.5z" fill="currentColor"/></svg>3분 체험 면접 시작</button><button class="d3-btn-text" type="button" onclick="startRecommendedSet()">기본 세트(5문항)로 할게요 →</button></div>`;
      return;
    } }
  if(history.length < 2){
    reco.innerHTML = base(`${escapeHtml(f.name)} 기본 세트 · 5문항`, '질문 5개 · 난이도 중 · 꼬리질문 최대 3개. 리허설 2문항으로 목소리를 확인한 뒤 라이브 면접으로 이어져요.', ['자기소개','지원 동기','경험','상황 대처','직무 지식'], 12);
    return;
  }
  reco.innerHTML = base('약한 항목을 찾는 중…', '최근 연습의 항목 점수를 읽고 있어요.', [], 12);
  const recent = history.slice(0,3);
  GrowthData.axesFor(recent).then(list=>{
    if(state.dashField !== f.id) return;
    const sums = {}; list.forEach(x=>Object.entries(x.axes).forEach(([k,v])=>{ if(k==='표정·시선') return; (sums[k] = sums[k] || []).push(v); }));
    const avgs = Object.entries(sums).map(([k,vs])=>[k, Math.round(vs.reduce((s,v)=>s+v,0)/vs.length)]).sort((a,b)=>a[1]-b[1]);
    if(!avgs.length){ reco.innerHTML = base(`${escapeHtml(f.name)} 기본 세트 · 5문항`, '질문 5개 · 난이도 중 · 꼬리질문 최대 3개.', ['자기소개','지원 동기','경험','상황 대처','직무 지식'], 12); return; }
    const [weak, wv] = avgs[0]; state.weakAxis = weak;
    const tip = { '내용':['핵심 질문 집중', '질문이 묻는 것에 바로 답하고 근거 한 가지를 붙이는 연습이에요.', ['지원 동기','직무 지식','가치관']],
      '구조':['두괄식 집중', '결론부터 말하고 이유 → 예시 → 마무리 순서를 지키는 연습이에요.', ['상황 대처','경험','지원 동기']],
      '구체성':['구체성 집중 · 경험 질문', '숫자·기간·역할이 들어간 답을 연습하는 세트예요. 꼬리질문이 "그래서 결과는?"을 물어요.', ['팀 경험','갈등 해결','실수 대처','지원 동기','1분 자기소개']],
      '분량':['답변 길이 집중', '너무 짧거나 긴 답을 60~90초 안팎으로 맞추는 연습이에요.', ['자기소개','경험','상황 대처']],
      '태도·언어':['말투·표현 집중', '"음·어" 군말을 줄이고 존댓말·정중한 표현을 지키는 연습이에요.', ['자기소개','가치관','마지막 한마디']],
      '전달력':['전달력 집중', '말 속도와 머뭇거림을 줄이는 연습이에요. 질문이 끝나면 바로 "네, 말씀드리겠습니다"로 시작해 보세요.', ['자기소개','지원 동기','경험']] }[weak] || ['기본 세트', '질문 5개 · 난이도 중.', []];
    reco.innerHTML = base(`${escapeHtml(tip[0])} · 5문항`, `지난 ${list.length}회에서 ${escapeHtml(josa('"'+weak+'"', '이/가'))} 평균 ${wv}점으로 가장 낮았어요. ${escapeHtml(tip[1])} 꼬리질문 2개 포함.`, tip[2], 12);
    // 2026-11-02g 대학 데모: 홈 안내 문구는 '내 전공과 활동 경험을 바탕으로…'로 고정 (약한 항목 안내는 추천 세트 카드에만)
  }).catch(()=>{});
}
function startRecommendedSet(){
  if(univFlowGate()) return;
  if(!state.dashField){ showToast('연습할 분야가 아직 없어요.'); return; }
  if(IosSafariGate.check(()=>startRecommendedSet())) return;   // 2026-10-28b 사파리 안내를 먼저 (계속을 누르면 고른 세트 그대로)
  state.recoFromHome = true;
  openSetup(state.dashField);
  setTimeout(()=>{ try{
    const row = document.getElementById('chip-realset'); const chip = row && row.querySelector('.chip[data-val="normal"]'); if(chip && !chip.classList.contains('sel')) selectChip(chip, 'realset');
    const card = document.getElementById('setup-reco'); if(card){ const t = card.querySelector('.sr-txt b'); if(t && state.weakAxis) t.textContent = `오늘의 추천 세트: "${state.weakAxis}" 집중 · 5문항`; card.scrollIntoView({ block:'center', behavior:'smooth' }); card.classList.add('pulse'); setTimeout(()=>card.classList.remove('pulse'), 2400); }
  }catch(_){} }, 450);
}
/** 2026-10-26c 처음 온 사람용 3분 체험 면접: 질문 3개 · 꼬리질문 없음 · 난이도 하 · 리허설 없이 바로 라이브 */
function startTrialInterview(){
  if(!state.dashField){ showToast('연습할 분야가 아직 없어요.'); return; }
  if(univFlowGate()) return;
  if(IosSafariGate.check(()=>startTrialInterview())) return;   // 2026-10-28b 사파리 안내를 먼저 (계속을 누르면 고른 세트 그대로)
  state._trialNext = true;
  try{ Activity.log('trial_open', { field: state.dashField }); }catch(_){}
  openSetup(state.dashField);
}
/** 2026-11-02g 대학 데모 홈의 [연습형 면접]·[실전형 면접] → 2026-11-02k 면접 준비 흐름을 고른 방식으로 엶 */
function startModeFromHome(kind){ StartFlow.open(kind === 'real' ? 'real' : 'practice'); }
/* 2026-11-03a ⑨ 회사 DB에 없는 분야의 공통 기준 (공무원: 인사혁신처 공직가치 / 민간 복지기관: 사회복지사 윤리강령 바탕). 회사처럼 고르면 같은 방식으로 연습 */
const LOCAL_PACKS = {"GOV-COMMON":{"talent":{"id":"GOV-COMMON","name":"공무원 공통 (공직가치)","category":"공무원 공통","talent_type":"인사혁신처 공직가치 (국가관·공직관·윤리관)","keywords":["애국심","민주성","다양성","책임성","투명성","공정성","청렴성","도덕성","공익성"],"keyword_meanings":["나라와 공동체에 책임감을 갖는 것","국민의 뜻과 절차를 존중하는 것","다른 생각과 배경을 존중하는 것","맡은 일을 끝까지 해내는 것","일하는 과정을 숨기지 않고 공개하는 것","누구에게나 같은 기준을 적용하는 것","부당한 이익을 받지 않는 것","바르게 행동하는 것","개인보다 공동체의 이익을 먼저 생각하는 것"],"summary":"국가관(애국심·민주성·다양성), 공직관(책임성·투명성·공정성), 윤리관(청렴성·도덕성·공익성) 9가지 공직가치를 바탕으로 연습해요.","themes":["공정","청렴","책임"],"verify_status":"부분확인","reference_only":false,"merge_planned":false,"needs_review":false,"local_note":"인사혁신처가 제시한 공직가치 9가지를 바탕으로 정리했어요. 시험·기관마다 면접 평정요소가 다를 수 있으니 응시하는 시험 공고를 꼭 확인하세요."},"process":{"provide_level":"일부 제공","stages":"필기시험 → 면접시험 → 최종 합격","interview_types":["인성","상황(SJT)"],"detail":"세부 면접 방식은 시험(국가직·지방직)과 공고마다 달라요. 응시하는 시험 공고를 꼭 확인하세요.","base_posting":"국가·지방공무원 공개경쟁채용 일반 안내","posted_month":null,"group_common":true,"secondary_source":false},"questions":[{"seq":1,"question":"같은 기준을 지키기 위해 손해를 감수했던 경험을 말씀해 주세요.","linked_talent":"공정성","eval_point":"사적인 관계나 이익보다 같은 기준을 지킨 구체적인 행동이 있는지.","basis":"공직가치"},{"seq":2,"question":"작은 편의나 선물을 거절해야 했던 경험, 또는 그런 상황이라면 어떻게 하겠는지 말씀해 주세요.","linked_talent":"청렴성","eval_point":"청렴의 기준을 구체적인 행동과 이유로 설명하는지.","basis":"공직가치"},{"seq":3,"question":"맡은 일이 끝난 뒤에도 결과를 끝까지 확인했던 경험을 말씀해 주세요.","linked_talent":"책임성","eval_point":"결과까지 책임지는 태도가 행동과 사실로 드러나는지.","basis":"공직가치"},{"seq":4,"question":"생각이 다른 사람들과 함께 일하며 의견을 모았던 경험을 말씀해 주세요.","linked_talent":"다양성","eval_point":"다른 의견을 존중하고 조율한 과정이 구체적인지.","basis":"공직가치"},{"seq":5,"question":"개인의 편의보다 다수의 이익을 먼저 생각해 판단했던 경험을 말씀해 주세요.","linked_talent":"공익성","eval_point":"공익을 판단 기준으로 삼은 이유와 결과가 분명한지.","basis":"공직가치"},{"seq":6,"question":"일하는 과정을 다른 사람이 알 수 있게 기록하거나 공개해 본 경험이 있나요?","linked_talent":"투명성","eval_point":"과정을 투명하게 공유해 신뢰를 얻은 경험인지.","basis":"공직가치"}]},"WEL-COMMON":{"talent":{"id":"WEL-COMMON","name":"사회복지 현장 공통 (윤리 기준)","category":"사회복지 현장 공통","talent_type":"사회복지사 윤리강령 바탕 공통 가치","keywords":["인간 존엄성","사회정의","자기결정 존중","비밀보장","전문성"],"keyword_meanings":["모든 사람을 있는 그대로 존중하는 것","차별과 불평등을 줄이려는 노력","이용자가 스스로 선택하도록 돕는 것","이용자의 정보를 지키는 것","꾸준히 배우고 근거로 일하는 것"],"summary":"인간 존엄성과 사회정의를 바탕으로, 이용자의 자기결정을 존중하고 비밀을 지키며 전문성을 키우는 태도를 연습해요.","themes":["존중","윤리","전문성"],"verify_status":"부분확인","reference_only":false,"merge_planned":false,"needs_review":false,"local_note":"사회복지사 윤리강령을 바탕으로 정리한 현장 공통 가치예요. 기관마다 강조하는 가치가 다르니 지원 기관의 미션과 채용 공고도 함께 확인하세요."},"process":{"provide_level":"일부 제공","stages":"서류 → 면접 → 최종 합격","interview_types":["인성","상황(SJT)"],"detail":"민간 복지기관·학교·비영리 단체마다 전형이 달라요. 지원 기관의 채용 공고를 꼭 확인하세요.","base_posting":"민간 복지기관·비영리 단체 일반 안내","posted_month":null,"group_common":true,"secondary_source":false},"questions":[{"seq":1,"question":"도움을 받는 사람을 존중하기 위해 특별히 신경 썼던 경험을 말씀해 주세요.","linked_talent":"인간 존엄성","eval_point":"상대를 존중한 구체적인 말과 행동이 있는지.","basis":"현장 공통"},{"seq":2,"question":"이용자가 내 생각과 다른 선택을 한다면 어떻게 하겠습니까?","linked_talent":"자기결정 존중","eval_point":"자기결정을 존중하면서도 안전을 살피는 균형이 있는지.","basis":"현장 공통"},{"seq":3,"question":"이용자의 사정을 다른 사람이 물어본다면 어떻게 하겠습니까?","linked_talent":"비밀보장","eval_point":"비밀보장의 원칙과 예외 상황을 정확히 아는지.","basis":"현장 공통"},{"seq":4,"question":"지원이 필요한데 제도 밖에 있는 사람을 본 경험이나, 그런 사람을 어떻게 도울지 말씀해 주세요.","linked_talent":"사회정의","eval_point":"불평등을 줄이려는 관점과 실천 방법이 있는지.","basis":"현장 공통"},{"seq":5,"question":"현장 실습이나 봉사에서 부족함을 느끼고 스스로 배웠던 경험을 말씀해 주세요.","linked_talent":"전문성","eval_point":"부족함을 인정하고 배운 방법과 변화가 구체적인지.","basis":"현장 공통"},{"seq":6,"question":"대하기 어려운 이용자를 만났던 경험이나, 만난다면 어떻게 하겠는지 말씀해 주세요.","linked_talent":"인간 존엄성","eval_point":"감정을 다루며 존중을 지키는 방법이 있는지.","basis":"현장 공통"}]}};
const LOCAL_PACK_FIELD = { 'GOV-COMMON':'gov', 'WEL-COMMON':'welfare' };
function localPackItem(id){ const p = LOCAL_PACKS[id]; if(!p) return null; const t = p.talent; return { id, name:t.name, category:t.category, category_order:0, no:0, verify_status:t.verify_status, reference_only:false, local:true, k: CompanyData.norm(t.name) }; }
/* 2026-11-02q 기업 맞춤 면접: 회사 검색·자료 (키는 회사 ID). 면접자는 list_companies·get_company_pack 함수로만 읽음 (supabase/clone/004)
   예상 질문은 인재상을 바탕으로 자체 작성한 연습용 질문이라 '기출'이라고 보여 주지 않음 */
const CompanyData = {
  _list:null, _packs:{}, cur:null,
  norm(s){ return String(s||'').toLowerCase().replace(/\(주\)|㈜|주식회사|\s+/g,'').replace(/[()·\-]/g,''); },
  async list(){
    if(this._list) return this._list;
    try{ const { data, error } = await sb.rpc('list_companies'); if(error) throw new Error(error.message);
      this._list = Object.keys(LOCAL_PACKS).map(localPackItem).concat((data||[]).map(r=>Object.assign(r, { k: this.norm(r.name) }))); }
    catch(e){ console.warn('[회사 목록 불러오기 실패]', e.message || e); return Object.keys(LOCAL_PACKS).map(localPackItem); }
    return this._list;
  },
  async search(q, n){
    const k = this.norm(q); if(!k) return [];
    const L = await this.list();
    return L.filter(r=>r.k.includes(k)).sort((a,b)=>(a.k.startsWith(k)?0:1)-(b.k.startsWith(k)?0:1) || ((a.reference_only?1:0)-(b.reference_only?1:0)) || a.category_order-b.category_order).slice(0, n || 8);
  },
  async pack(id){
    if(!id) return null; if(LOCAL_PACKS[id]) return LOCAL_PACKS[id]; if(this._packs[id]) return this._packs[id];
    try{ const { data, error } = await sb.rpc('get_company_pack', { p_id: id }); if(error) throw new Error(error.message); if(!data || !data.talent) return null; return (this._packs[id] = data); }
    catch(e){ console.warn('[회사 자료 불러오기 실패]', e.message || e); return null; }
  },
  fieldFor(category){ if(category === '공무원 공통') return 'gov'; if(category === '사회복지 현장 공통') return 'welfare'; if(category === '의료기관') return 'medical'; return /공기업|준정부|기타공공/.test(category||'') ? 'pubcorp' : /IT·플랫폼/.test(category||'') ? 'startup' : 'corp'; },
  /** 면접 질문으로 넣을 예상 질문 n개 (2·3번 자리에 들어감) */
  questions(pack, n, shuffle){
    if(!pack || !pack.questions) return [];
    let list = pack.questions.slice();
    if(shuffle){ for(let i=list.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [list[i],list[j]] = [list[j],list[i]]; } list = list.slice(0, n).sort((a,b)=>a.seq-b.seq); }
    return list.slice(0, n).map(q=>({ q: q.question, ref: null, hint: q.eval_point || '', id: `cq-${pack.talent.id}-${q.seq}`, diff: '중',
      co: { id: pack.talent.id, name: pack.talent.name, seq: q.seq, lk: q.linked_talent || '', ev: q.eval_point || '' } }));
  },
  /** 지금 면접에 쓸 회사 자료 (기업·직무 맞춤으로 회사를 고른 경우만) */
  active(){ const fc = state.flowCtx, p = this.cur; return (fc && fc.purpose === 'job' && fc.job && fc.job.companyId && p && p.talent && p.talent.id === fc.job.companyId) ? p : null; },
};
/* 2026-11-05 면접 자료 수집(supabase/clone/018·019): 고른 회사의 채용 직무와 2024·2025 면접 기출. get_company_pack의 collection으로 받음
   기출은 면접 후기를 요약한 문장이에요. 출처는 DB에도 없고 화면에도 보여 주지 않음. 면접에서 묻지 않는 질문(병역 등)은 DB 함수가 빼고 줌 */
const PastQ = {
  col(pack){ return (pack && pack.collection) || null; },
  list(pack){ const c = this.col(pack); return c && Array.isArray(c.past) ? c.past : []; },
  jobs(pack){ const c = this.col(pack); return c && Array.isArray(c.jobs) ? c.jobs : []; },
  when(p){ return `${p.year}${p.half ? ' ' + p.half : ''}`; },
  years(pack){ return [...new Set(this.list(pack).map(x=>x.year))].sort().join('·'); },
  /** 회사 카드·직무 버튼에 쓸 직무 이름 (같은 직무군은 한 번만) */
  roles(pack){ const seen = new Set(), out = [], f = CompanyCard.flat;
    this.jobs(pack).forEach(j=>{ const name = f(j.job_group || j.job_detail || j.division); if(!name || seen.has(name)) return; seen.add(name); out.push({ name, division: f(j.division), detail: f(j.job_detail) }); });
    return out; },
  /** 후기 요약체(~하라. / ~인가?)를 면접관이 묻는 존댓말로 */
  END: [[/하라\.?$/, '해 주세요.'], [/겠는가\?$/, '겠습니까?'], [/있는가\?$/, '있습니까?'], [/없는가\?$/, '없습니까?'], [/했는가\?$/, '했습니까?'], [/었는가\?$/, '었습니까?'], [/였는가\?$/, '였습니까?'],
    [/하는가\?$/, '하십니까?'], [/보는가\?$/, '보십니까?'], [/싶은가\?$/, '싶습니까?'], [/같은가\?$/, '같습니까?'], [/다른가\?$/, '다릅니까?'], [/인가\?$/, '입니까?'], [/는가\?$/, '습니까?']],
  speak(t){ const s = String(t || '').trim(); for(const [re, to] of this.END) if(re.test(s)) return s.replace(re, to); return s; },
  /** 질문은행 8칸의 유형으로 나눔 (같은 유형 칸에 넣으려고) */
  qtype(t, pack){ const s = String(t || ''), c = this.col(pack), names = [c && c.target && c.target.name, pack && pack.talent && pack.talent.name].filter(Boolean).map(x=>String(x).split(/[\s(·]/)[0]).filter(x=>x.length >= 2);
    if(/자기\s*소개|자신을\s*소개/.test(s)) return '자기소개';
    if(/궁금한|마지막으로|하고\s*싶은\s*말|꼭\s*전하고\s*싶은/.test(s)) return '마무리';
    if(/지원\s*동기|(지원|입사|희망|선택)\S*\s(\S+\s){0,3}\S*(동기|이유)|왜\s*(우리|이\s*회사|당사|이\s*기관)/.test(s)) return '지원동기';
    if(names.some(n=>s.includes(n)) || /에\s*대해\s*알고/.test(s)) return '기업·산업';
    if(/경험|사례|해결했|극복|갈등|충돌|협업|팀원|프로젝트|성과|힘들었던|활동|대응했/.test(s)) return '경험·역량';
    if(/회사|기업|당사|기관|산업|사업|제품|경쟁사|업계|시장|브랜드|전략|비전|고객/.test(s)) return '기업·산업';
    if(/직무|기술|원리|정규화|설계|공정|전공|분석|데이터|차이|다른가|비교|업무|도구|활용|툴|프로그램|방법론|개념|RPA|엑셀|코딩|알고리즘/i.test(s)) return '직무·전공지식';
    // 2026-11-05k 어느 유형인지 모르면 넣지 않음 (전에는 모두 '인성·가치관' 칸에 들어가 "RPA 장단점" 같은 질문이 인성 칸에 나옴)
    if(/성격|장점|단점|강점|약점|가치관|좌우명|신념|스트레스|존경|롤\s*모델|원칙|태도|습관|취미|어떤\s*사람|중요하게\s*생각|동료|조직\s*생활|윤리|청렴|책임감/.test(s)) return '인성·가치관';
    return ''; },
  /** 기출 n개 고르기: 고른 직종과 직무 구분이 겹치는 것을 먼저, 나머지는 무작위 */
  pick(pack, jobcat, n){
    const L = this.list(pack).slice(); for(let i = L.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    const tok = x=>String(x || '').split(/[\/·]/).map(y=>y.trim()).filter(Boolean), want = new Set(tok(jobcat));
    const hit = p=>tok(p.job_category).some(x=>want.has(x)) ? 1 : 0;
    return L.sort((a, b)=>hit(b) - hit(a)).slice(0, n); },
  /** 면접 질문 한 개 (StenoLoop 질문 모양) */
  item(pack, p, qtype){ const c = this.col(pack) || {}, q = this.speak(p.question);
    return { q, spoken: q, ref: '', hint: '', diff: '중', id: `past-${p.no}`, qtype: qtype || undefined, lang: 'ko',
      past: { no: p.no, when: this.when(p), job: p.job_category || '', company: (c.target && c.target.name) || pack.talent.name } }; },
  /** 질문은행 8문항 중 한 칸을 이 회사 기출로 바꿈 (같은 유형 칸만, 자기소개·마무리·영어 칸은 그대로) */
  mixIntoQBank(list, pack, jobcat){
    for(const p of this.pick(pack, jobcat, 8)){
      const t = this.qtype(p.question, pack); if(!t || t === '자기소개' || t === '마무리') continue;
      let idx = -1; list.forEach((x, i)=>{ if(x && x.qtype === t && x.lang !== 'en') idx = i; });   // 같은 유형이 둘이면 뒤 칸 (경험·역량 두 번째)
      if(idx < 0) continue;
      const out = list.slice(); out[idx] = this.item(pack, p, t); return out;
    }
    return list; },
};
const CompanyCard = {
  /** 2026-11-05 채용 직무·면접 기출 줄 (면접 자료 수집 대상에 묶인 회사만) */
  colHtml(p, compact){
    const c = PastQ.col(p); if(!c) return '';
    const f = this.flat, roles = PastQ.roles(p), past = PastQ.list(p), max = compact ? 8 : 16;
    const tn = c.target && c.target.name && f(c.target.name) !== f(p.talent.name) ? f(c.target.name) : '';
    const jobs = roles.length ? `<div><div class="cc-kws">${roles.slice(0, max).map(r=>`<span class="cc-kw" title="${escapeHtml([r.division, r.detail].filter(Boolean).join(' · '))}">${escapeHtml(r.name)}</span>`).join('')}${roles.length > max ? `<span class="cc-kw cc-more">+${roles.length - max}</span>` : ''}</div>${tn ? `<p class="cc-soft">${escapeHtml(tn)} 채용 공고 기준이에요.</p>` : ''}</div>`
      : '<span class="cc-none">채용 직무 정보가 없어요.</span>';
    const pq = past.length ? `<div><p class="cc-meta"><b>예상 질문 ${past.length}문항</b> · 질문 미리 연습에서 모두 볼 수 있고, 본 면접에 1개 나올 수 있어요.</p>${compact ? '' : `<ul class="cc-past">${past.slice(0, 3).map(x=>`<li>${escapeHtml(PastQ.speak(x.question))} <small>${escapeHtml(PastQ.when(x))}</small></li>`).join('')}</ul>`}</div>` : '';
    return `<div class="cc-row"><span class="cc-lbl">채용 직무</span>${jobs}</div>${pq ? `<div class="cc-row"><span class="cc-lbl">예상 질문</span>${pq}</div>` : ''}`;
  },
  flat(s){ return String(s == null ? '' : s).replace(/\s+/g,' ').trim(); },
  /** 2026-11-09d 'A · B · C' — 줄이 바뀌어도 가운뎃점이 줄 맨 앞에 오지 않게 앞 낱말에 붙임 (내용은 이미 escape된 것) */
  dots(arr){ const a = (arr || []).filter(Boolean); return a.map((x, i)=>`<span class="cc-nw">${x}${i < a.length - 1 ? ' ·' : ''}</span>`).join(' '); },
  /** 2026-11-09 지역 18개 기관 면접 DB: 실제 지원자 후기를 숫자로 모은 요약 (원문은 보여 주지 않음) */
  reviewHtml(p, compact){
    const r = p && p.reviews; if(!r || !(r.reviews >= 3)) return '';
    const fm = (r.formats || []).filter(([k])=>!/서류|필기|인\/적성|인적성|기타/.test(k)).slice(0, 3).map(([k])=>k);
    const df = (r.difficulty || [])[0], res = r.result || {}, done = (res['합격'] || 0) + (res['불합격'] || 0);
    const yr = r.year_from && r.year_to ? (r.year_from === r.year_to ? `${r.year_to}년` : `${r.year_from}~${r.year_to}년`) : '';
    const facts = [fm.length ? ['주된 면접', CompanyCard.dots(fm.map(escapeHtml))] : null, df ? ['난이도', `<b>${escapeHtml(df[0])}</b>이 가장 많아요`] : null,
      r.announce_days != null ? ['결과 발표', `보통 ${r.announce_days}일 뒤`] : null].filter(Boolean);
    const often = !compact && (r.often || []).length ? `<p class="cc-sub">자주 나오는 예상 질문</p><ul class="cc-past">${r.often.slice(0, 3).map(x=>`<li>${escapeHtml(this.flat(x))}</li>`).join('')}</ul>` : '';
    const tid = p.talent && p.talent.id && /^[GH]\d/.test(p.talent.id) ? p.talent.id : '';
    const acts = !compact && tid ? `<div class="cc-acts"><button type="button" class="cc-btn" onclick="QBrowse.open('${tid}')">예상 질문 ${(()=>{ const o = (Debate.orgs || []).find(x=>x.talent_id === tid); return o && o.questions ? o.questions.toLocaleString() + '개 ' : ''; })()}골라 연습</button><button type="button" class="cc-btn" onclick="Debate.open('${tid}')">토론·PT 연습</button></div>` : '';
    return `<div class="cc-row"><span class="cc-lbl">면접 정보</span><div>${facts.length ? `<dl class="cc-facts cc-facts-top">${facts.map(([k, v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}${often}${acts}
      <div class="cc-fine"><p>연습용 참고 정보예요. 연습할 때는 AI가 질문을 자연스럽게 다듬어 물어요. 공고·연도마다 다를 수 있어요.</p></div></div></div>`;
  },
  html(p, compact){
    const t = p.talent, pr = p.process || {}, f = this.flat;
    const kw = (t.keywords||[]).length && t.verify_status !== '미확인' ? `<div class="cc-kws">${t.keywords.slice(0,9).map(k=>`<span class="cc-kw">${escapeHtml(f(k))}</span>`).join('')}</div>` : '<span class="cc-none">공식 인재상 정보가 없어서, 직무 이해·협업·문제 해결 같은 일반 역량 질문으로 연습해요.</span>';
    const st = pr.provide_level === '미제공' || !pr.stages ? '<span class="cc-none">공식 면접 전형 정보가 없어요. 일반적인 인성·직무 면접으로 진행해요.</span>'
      : `<div><ol class="cc-steps">${f(pr.stages).split(/\s*→\s*/).filter(Boolean).map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ol>
        <dl class="cc-facts">${(pr.interview_types||[]).length ? `<dt>면접 유형</dt><dd>${CompanyCard.dots(pr.interview_types.map(escapeHtml))}</dd>` : ''}${pr.base_posting ? `<dt>기준 공고</dt><dd>${escapeHtml(f(pr.base_posting))}${pr.posted_month ? ` <span class="cc-dim">(${escapeHtml(pr.posted_month)})</span>` : ''}</dd>` : ''}</dl>
        <p class="cc-fine">공고·직무·연도마다 달라질 수 있어요.</p></div>`;   // 2026-11-09d 단계·항목을 줄 맞춰 보여 줌
    return `<section class="cc" aria-label="${escapeHtml(t.name)} 면접 정보"><header><b>${escapeHtml(t.name)}</b><span>${escapeHtml(t.category||'')}</span></header>
      <div class="cc-row"><span class="cc-lbl">인재상</span><div>${kw}${!compact && t.summary && t.verify_status !== '미확인' ? `<p class="cc-desc">${escapeHtml(t.summary)}</p>` : ''}</div></div>
      ${t.local_note ? `<p class="cc-soft">${escapeHtml(t.local_note)}</p>` : t.verify_status === '부분확인' ? (t.category === '의료기관' ? '<p class="cc-soft">공고문이나 채용 안내 글에서 확인한 내용이에요. 지원 전에 최신 공고에서 한 번 더 확인하세요.</p>' : '<p class="cc-soft">그룹 공통이거나 대표 계열사 기준 인재상일 수 있어요.</p>') : ''}
      ${t.needs_review ? '<p class="cc-soft">자료를 다시 확인하고 있는 곳이에요. 인재상이 최근에 바뀌었을 수 있으니 공식 채용 페이지도 함께 확인하세요.</p>' : ''}
      ${t.merge_planned ? '<p class="cc-soft">통폐합이 예정된 기관이에요. 기관 이름과 채용 일정이 바뀔 수 있어요.</p>' : ''}
      <div class="cc-row"><span class="cc-lbl">면접 전형</span>${st}</div>
      ${this.colHtml(p, compact)}
      ${this.reviewHtml(p, compact)}
      <p class="cc-note">예상 질문은 연습용이에요. 실제 면접에서는 표현이 다를 수 있어요.</p></section>`;
  },
};
/** 2026-11-02y 지원 분야별 목표 직무 (직군 → 직무). 직접 입력도 됨 */
const UNIV_ROLES = {"gov":[["행정",["일반행정","지방행정","교육행정","세무","관세","고용노동","출입국관리","통계","사서","우정"]],["사법·안전",["법원사무","등기","검찰","교정","보호","경찰","소방","해양경찰"]],["복지·보건",["사회복지","보건","간호","식품위생","보건진료"]],["기술",["전산","정보보호","토목","건축","전기","기계","환경","농업","임업","공업","화공","해양수산"]]],"pubcorp":[["경영·사무",["행정·경영지원","기획·전략","인사·노무","총무","재무·회계","법무·감사","구매·계약","홍보·대외협력"]],["사업·고객",["사업 운영","고객지원·민원","상담","현장 관리","국제협력"]],["기술",["전기","기계","토목","건축","화학","환경","원자력","통신","안전관리"]],["IT·데이터",["전산·IT","정보보안","데이터 분석","디지털 전환"]],["연구·전문",["연구·조사","정책 연구","간호·보건","의료기사","약무"]]],"corp":[["경영지원",["기획·전략","인사(HR)","총무","재무·회계","법무","IR·공시","구매·SCM"]],["영업·마케팅",["국내영업","해외영업","기술영업","영업관리","마케팅","브랜드·광고","상품기획(MD)","CRM·고객관리","유통·물류"]],["생산·기술",["연구개발(R&D)","생산관리","품질관리","공정·설비","안전·환경","설계","시공·현장관리"]],["IT·데이터",["IT·개발","데이터 분석","정보보안","디지털 마케팅"]],["금융",["은행 영업점","기업금융","자산운용","리스크관리","보험 영업·언더라이팅","증권 리서치","디지털 금융"]],["서비스·디자인",["고객서비스(CS)","교육·HRD","디자인","콘텐츠 기획","홍보(PR)"]]],"startup":[["기획·디자인",["서비스 기획(PM)","프로덕트 오너(PO)","UX/UI 디자인","브랜드 디자인"]],["개발·데이터",["프론트엔드 개발","백엔드 개발","앱 개발","QA","데이터 분석","AI·머신러닝"]],["마케팅·성장",["퍼포먼스 마케팅","콘텐츠 마케팅","그로스 마케팅","브랜드 마케팅","커뮤니티 매니저","SNS 운영"]],["사업·운영",["사업개발(BD)","B2B 영업","운영(오퍼레이션)","CX·고객경험","MD","파트너십"]],["경영지원",["인사·피플팀","재무·경영지원","총무·오피스 매니저"]]],"welfare":[["사회복지",["사회복지사","의료사회복지사","정신건강 사회복지","장애인복지","노인복지","지역사회복지","사례관리"]],["상담·심리",["청소년 상담","가족 상담","직업상담사","학교 상담(위클래스)","심리지원"]],["교육",["보육교사","유아교육","평생교육사","청소년 지도사","방과후 강사","교직원(교육행정)","학습 지원·튜터"]],["비영리·공익",["사업 기획·운영","모금·후원 관리","NGO 홍보","국제개발협력","자원봉사 관리","공익 캠페인"]]],"medical":[["간호",["간호사","전문간호(수술실·중환자실 등)","보건교사·산업간호"]],["보건의료기사",["언어재활사","청능사(청각)","임상병리사","방사선사","물리치료사","작업치료사"]],["병원 행정·지원",["원무·행정","의료사회복지사","보험심사·의무기록","병원 홍보·전산"]]]};
const univRoles = fid => (UNIV_ROLES[fid] || []).flatMap(g=>g[1]);
/** 2026-11-02x 지원 분야별로 보여 줄 회사·기관 목록 (회사 DB의 구분). 교육·복지·비영리는 공공기관 중 교육·복지·보건 기관 */
const FIELD_COS = {
  pubcorp: { tabs:[['공기업','공기업'],['준정부기관','준정부기관'],['기타공공기관','기타공공기관']] },
  corp: { tabs:[['대기업 그룹','대기업 그룹'],['재계 그룹(31~102위)','재계 31~102위'],['시가총액 상위 기업','시가총액 상위'],['금융권','금융권'],['시총 101~200위·코스닥','중견·코스닥']] },
  startup: { tabs:[['IT·플랫폼·유니콘','IT·플랫폼·유니콘'],['시총 101~200위·코스닥','중견·코스닥']] },
  welfare: { local:['WEL-COMMON'], tabs:[['공기업','공기업'],['준정부기관','준정부기관'],['기타공공기관','기타공공기관']], only:/복지|사회보장|장애|노인|아동|청소년|보육|교육|학교|장학|인권|여성|가족|건강|보건|의료|병원|상담/, label:'교육·복지·보건 공공기관' },
  medical: { tabs:[['의료기관','강원권 병원'],['기타공공기관','국립대·공공병원'],['준정부기관','건강보험·보훈']], only:/의료원|병원|암센터|적십자|보훈복지의료|건강보험|심사평가/, label:'병원·의료기관' },   // 2026-11-09
  gov: { local:['GOV-COMMON'], none:'공무원은 기관별 인재상 자료가 없어요. 대신 아래 공직가치 공통 기준으로 연습하거나, 목표 기관(예: ○○시청)을 직접 적어도 돼요.' },
};
function fieldCompanies(fid, list){ const f = FIELD_COS[fid]; if(!f) return []; const loc = (f.local || []).map(localPackItem).filter(Boolean);
  if(!f.tabs) return loc; const cats = f.tabs.map(t=>t[0]); return loc.concat(list.filter(r=>!r.local && cats.includes(r.category) && (!f.only || f.only.test(r.name)))); }
/** 난이도별 설명과 면접 전체 꼬리질문 최대 개수 (면접 준비 창 '꼬리질문' 칩 값과 같음) */
const FLOW_DIFFS = { '하':{ t:'기본 질문 위주', d:'쉬운 직무 질문 · 꼬리질문 최대 3개', fu:'3' }, '중':{ t:'실제 면접 수준', d:'꼬리질문 최대 5개 · 역할·결과를 구체적으로 확인', fu:'5' }, '상':{ t:'깊게 파고들기', d:'어려운 직무 질문 · 꼬리질문 최대 5개 · 판단 근거까지 확인', fu:'5' } };
/* 2026-11-03a ⑥ 면접 준비 창에 입력한 경험·학년과 질문 연습 기록(메모·연습함·시간)을 DB(prep_state)에 저장 → 다른 기기·새로고침 뒤에도 남음
   이 기기 저장(localStorage)은 빠른 표시용으로 함께 씀. DB를 못 쓰면 지금처럼 이 기기에만 남음 */
const PrepSync = {
  loaded:false, profile:{}, _t:0, _p:null,
  // 2026-12-09 ok: 서버 것을 실제로 읽었는지. 읽기에 실패했는데도 다 읽은 것으로 두고 저장하면, 이 기기에 있는 것만 서버에 덮어써
  //   다른 기기에서 쓴 경험·메모·학년/학과가 지워지던 것 → 못 읽었으면 저장 전에 다시 읽고, 끝내 못 읽으면 서버에 쓰지 않음(_dirty: 읽으면 그때 저장)
  ok:false, _dirty:false,
  // 2026-12-09 base: 서버와 마지막으로 맞춘 것(경험 번호·프로필) — 쓰기 직전에 서버 것을 다시 읽어 셋을 견줘 합침(merge3)
  base:null,
  // 2026-12-09 mem: 연습 메모를 메모리에도 둠 — 공용 PC에서 저장 공간이 가득 차 이 기기에 못 쓰면 메모가 사라지고, 서버 것까지 빈 채로 덮어쓰던 것. _srvPrep: 마지막으로 읽은 서버 메모
  mem:{}, _srvPrep:null,
  local(fk){ if(this.mem[fk]) return this.mem[fk]; try{ return JSON.parse(localStorage.getItem(fk) || '{}') || {}; }catch(_){ return {}; } },
  setBase(exps, profile){ this.base = { ids: new Set((Array.isArray(exps) ? exps : []).filter(e=>e && e.id).map(e=>e.id)), profile: Object.assign({}, profile || {}) }; },
  /** 2026-12-09 하루 종일 연 창에서 메모 하나를 쓰면 그사이 다른 기기에서 더한 경험·고친 학년이 사라지던 것: 다른 기기에서 더한 경험은 넣고, 이 창에서 지운 것은 빼고(다른 기기에서 지운 것도 빼고), 프로필 값은 이 창에서 바꾼 것만 이 창 값으로, 연습 메모는 질문마다 합침 */
  merge3(data){ const b = this.base || { ids: new Set(), profile: {} }; this._srvPrep = data.prep || {};
    const S = Array.isArray(data.experiences) ? data.experiences.filter(e=>e && e.id && e.text) : [], sIds = new Set(S.map(e=>e.id)), L = (StartFlow.exps || []).filter(e=>e && e.id), lIds = new Set(L.map(e=>e.id));
    StartFlow.exps = L.filter(e=>!(b.ids.has(e.id) && !sIds.has(e.id))).concat(S.filter(e=>!lIds.has(e.id) && !b.ids.has(e.id))).slice(-30);
    const sp = data.profile || {}, bp = b.profile || {}, lp = this.profile || {}, out = {};
    new Set(Object.keys(sp).concat(Object.keys(lp))).forEach(k=>{ out[k] = (k in lp && lp[k] !== bp[k]) ? lp[k] : (k in sp ? sp[k] : lp[k]); }); this.profile = out;
    const pre = this.prefix(); Object.entries(data.prep || {}).forEach(([k, v])=>{ try{ const cur = this.local(pre + k); const m = Object.assign({}, v || {});
      Object.entries(cur).forEach(([qid, r])=>{ m[qid] = Object.assign({}, m[qid] || {}, r || {}); }); this.mem[pre + k] = m; localStorage.setItem(pre + k, JSON.stringify(m)); }catch(_){} }); },
  prefix(){ return `zp_prep_${(state.currentUser && state.currentUser.id) || 'me'}_`; },
  pull(){
    if(this._p) return this._p;
    if(!state.currentUser){ return Promise.resolve(); }
    const uid = state.currentUser.id;
    const p = this._p = (async ()=>{
      try{
        const { data, error } = await sb.from('prep_state').select('experiences,prep,profile').eq('user_id', uid).maybeSingle();
        if(error) throw error;
        if(uid !== (state.currentUser && state.currentUser.id)) return;   // 2026-12-09 읽는 사이 계정이 바뀌면 앞 사람 경험을 새 계정에 넣지 않음
        if(data){
          // 2026-12-09 늦게 읽혔으면(3~4초 기다리다 먼저 진행) 그사이 이 기기에서 더한 경험을 버리지 않고 서버 것 뒤에 붙임 (전엔 이 기기에 하나라도 있으면 서버 것을 버림)
          if(Array.isArray(data.experiences)){ const got = data.experiences.filter(e=>e && e.id && e.text), have = new Set(got.map(e=>e.id));
            StartFlow.exps = got.concat((StartFlow.exps || []).filter(e=>e && e.id && !have.has(e.id))).slice(-30); }
          const pre = this.prefix();
          Object.entries(data.prep || {}).forEach(([k, v])=>{ try{ const cur = this.local(pre + k); const m = Object.assign({}, v || {});
            Object.entries(cur).forEach(([qid, r])=>{ m[qid] = Object.assign({}, m[qid] || {}, r || {}); }); this.mem[pre + k] = m; localStorage.setItem(pre + k, JSON.stringify(m)); }catch(_){} });
          // 2026-12-09 읽기 전에 이 기기에서 고친 값(빈 값 아닌 것)은 남김 — 전엔 서버 값으로 통째로 바꿔 방금 고친 학년·학과가 사라짐
          const mine = {}; Object.entries(this.profile || {}).forEach(([k, v])=>{ if(v !== '' && v != null) mine[k] = v; });
          this.profile = Object.assign({}, data.profile || {}, mine);
        }
        this.setBase(data && data.experiences, data && data.profile); if(data) this._srvPrep = data.prep || {};
        this.ok = true;
        if(this._dirty){ this._dirty = false; this.save(); }   // 2026-12-09 못 읽어 미뤄 둔 저장을 이제 함
      }catch(e){ console.warn('[연습 준비 불러오기 실패 — 이 기기 기록만 씀]', e.message || e); if(this._p === p) this._p = null; }   // 2026-12-09 다음에 다시 읽음
      if(uid === (state.currentUser && state.currentUser.id)) this.loaded = true;
    })();
    return p;
  },
  save(){ clearTimeout(this._t); this._t = setTimeout(()=>this.flush(), 800); },
  /** 2026-12-09 저장 못 했을 때 알림 글 */
  notSaved(r){ return r && r.local ? '지금은 저장된 내용을 불러오지 못해 서버에 저장하지 않았어요. 연결을 확인한 뒤 다시 저장해 주세요' : '서버에 저장하지 못했어요. 잠시 후 다시 저장해 주세요'; },
  /** 2026-12-09 결과를 돌려줌: { ok } — ok가 아니면 서버에 못 씀(local: 서버 것을 못 읽어 일부러 안 씀) */
  async flush(){
    if(!state.currentUser) return { ok:false };
    const uid = state.currentUser.id;
    if(!this.ok){   // 2026-12-09 서버 것을 아직 못 읽었으면 먼저 읽고 합친 뒤 씀 — 못 읽으면 덮어쓰지 않음
      try{ await Promise.race([this.pull(), new Promise(r=>setTimeout(r, 4000))]); }catch(_){}
      if(uid !== (state.currentUser && state.currentUser.id)) return { ok:false };
      if(!this.ok){ this._dirty = true; console.warn('[연습 준비 저장 미룸 — 서버 것을 못 읽어 덮어쓰지 않음, 이 기기에는 남아 있음]'); return { ok:false, local:true }; }
    }
    try{ const { data, error } = await sb.from('prep_state').select('experiences,prep,profile').eq('user_id', uid).maybeSingle(); if(!error && data && uid === (state.currentUser && state.currentUser.id)) this.merge3(data); }catch(_){}   // 2026-12-09 쓰기 직전에 서버 것을 다시 읽어 합침 (못 읽으면 예전처럼 씀)
    if(uid !== (state.currentUser && state.currentUser.id)) return { ok:false };
    const pre = this.prefix(), prep = {}, put = (k, v)=>{ if(v && typeof v === 'object') prep[k] = Object.assign({}, prep[k] || {}, v); };
    Object.entries(this._srvPrep || {}).forEach(([k, v])=>put(k, v));   // 2026-12-09 서버 메모를 바탕으로 이 기기·메모리 것을 얹음 (이 기기에 못 쓰거나 못 읽어도 서버 메모가 지워지지 않게)
    try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && k.startsWith(pre)) put(k.slice(pre.length), JSON.parse(localStorage.getItem(k) || '{}')); } }catch(_){}
    Object.entries(this.mem).forEach(([fk, v])=>{ if(fk.startsWith(pre)) put(fk.slice(pre.length), v); });
    const s = StartFlow.s; if(s && s.major){ this.profile = Object.assign({}, this.profile, { grade: s.major.grade || this.profile.grade || '', dept: s.major.dept || this.profile.dept || '' }); }
    const exps = StartFlow.exps.slice(0, 30), prof = Object.assign({}, this.profile);
    try{ const { error } = await sb.from('prep_state').upsert({ user_id: uid, experiences: exps, prep, profile: prof, updated_at: new Date().toISOString() });
      if(error) throw error; this.setBase(exps, prof); return { ok:true }; }
    catch(e){ console.warn('[연습 준비 저장 실패 — 이 기기에는 남아 있음]', e.message || e); return { ok:false }; }
  },
};
/* 2026-11-02r 질문 미리 연습: 본 면접 전에 나올 수 있는 질문을 모아 보고, 질문마다 '이 질문이 보는 것·답변 구성·내 경험·피할 말'을 참고해
   키워드 메모를 남기고 소리 내어 연습함 (모범답안은 주지 않음). 메모·연습 표시는 이 기기에만 저장 */
const PrepRoom = {
  items:[], tab:'all', timer:null, tq:-1, t0:0, key:'',
  ctx(){ const s = StartFlow.s || {}; const job = s.kind === 'job';
    const fid = job ? s.job.field : (state.dashField || (FIELDS[0] && FIELDS[0].id));
    return { kind: s.kind || 'major', fid, field: StartFlow.field(fid), companyId: job ? (s.job.companyId || '') : '', company: job ? (s.job.company || '') : '', role: job ? (s.job.role || '') : '', mode: s.mode, exps: StartFlow.usedExps ? StartFlow.usedExps() : [] }; },
  tx(t){ return String(t || '').replace(/속기 업무/g, '지원 업무').replace(/기관 기여/g, '회사·기관 기여'); },
  load(){ return JSON.parse(JSON.stringify(PrepSync.local(this.key) || {})); },   // 2026-12-09 메모리 것을 먼저 (이 기기에 못 쓴 메모도 보이게)
  save(d){ PrepSync.mem[this.key] = d; try{ localStorage.setItem(this.key, JSON.stringify(d)); }catch(_){ if(!this._full){ this._full = true; showToast('이 기기 저장 공간이 가득 차서 메모는 서버에만 저장해요.', 'warn'); } } try{ PrepSync.save(); }catch(_){} },
  hash(t){ let h = 0; for(const ch of String(t)) h = (h * 31 + ch.charCodeAt(0)) | 0; return 'q' + (h >>> 0).toString(36); },
  /** 면접 준비 창 3단계 안에 질문 목록을 그림 (회사 자료는 캐시를 씀) */
  async mount(){
    const c = this.ctx(); this._c = c;
    const uid = (state.currentUser && state.currentUser.id) || 'me';
    this.key = `zp_prep_${uid}_${c.companyId || (c.kind === 'major' ? 'major' : c.fid)}`;
    const pack = c.companyId ? await CompanyData.pack(c.companyId) : null;
    try{ await DocBox.ensure(); }catch(_){}
    try{ await Inbody.ensure(); }catch(_){}
    if(pack){ try{ await Debate.loadOrgs(); }catch(_){} }   // 2026-11-10 예상 질문 '모두 보기' 버튼용
    if(!document.getElementById('pr-body')) return;   // 그사이 다른 단계로 넘어감
    this.pack = pack;
    const items = [];
    if(pack) (pack.questions || []).forEach(q=>items.push({ grp:'co', q:q.question, co:{ lk:q.linked_talent || '', ev:q.eval_point || '' } }));
    PastQ.list(pack).forEach(p=>items.push({ grp:'past', q:PastQ.speak(p.question), past:{ when:PastQ.when(p), job:p.job_category || '' } }));   // 2026-11-05 면접 기출 (후기 요약)
    // 2026-11-03b 내 서류(자기소개서 4 + 이력서 2)에서 만든 질문. 문장 표현은 매번 조금 달라서 메모는 근거 문장으로 묶음
    try{ DocQ.fromResume(DocBox.text('resume')).slice(0, 4).concat(DocQ.fromCv(DocBox.text('cv')).slice(0, 2)).forEach(x=>items.push({ grp:'doc', q:x.q, doc:x })); }catch(e){ console.warn('[서류 질문]', e); }
    try{ Inbody.questions().forEach(x=>items.push({ grp:'ib', q:x.q, ib:x })); }catch(e){ console.warn('[인바디 질문]', e); }
    items.push({ grp:'base', q:UNIV_QA.first.q }); items.push({ grp:'base', q:UNIV_QA.last.q });
    this._rg = c.kind === 'job' ? univRoleGroup(c.fid, c.role) : null;   // 2026-11-03a 고른 직무의 직군 질문
    if(this._rg) this._rg.qs.forEach(x=>items.push({ grp:'role', q:x.q, diff:x.d }));
    // 2026-12-02 전공 질문 (전공·경험 면접은 4개, 기관·직무 면접은 전공을 일에 쓰는 질문 1개)
    this._mg = univMajorGroup((StartFlow.s && StartFlow.s.major && StartFlow.s.major.dept) || (this.profile && this.profile.dept) || '');
    if(this._mg) this._mg.qs.filter(x=>c.kind === 'major' || x.w).forEach(x=>items.push({ grp:'major', q:x.q, diff:x.d }));
    (c.kind === 'major' ? UNIV_QA.major.filter(x=>!(this._mg && UNIV_MAJOR_DUP.test(x.q))) : (UNIV_QA[c.fid] || [])).forEach(x=>items.push({ grp:'field', q:x.q, diff:x.diff }));
    UNIV_QA.common.forEach(x=>items.push({ grp:'common', q:x.q, diff:x.diff }));
    items.forEach(it=>{ it.id = this.hash(it.doc ? 'doc:' + DocQ.keyOf(it.doc) : it.ib ? 'ib:' + it.q : it.q); try{ it.type = Rubric.detectType(it.q); }catch(_){ it.type = 'general'; } if(it.doc && it.type === 'general') it.type = it.doc.kind === 'plan' ? 'plan' : it.doc.kind === 'motive' ? 'motive' : 'experience'; });
    this.items = items; this.tab = 'all'; this.dirty = false;
    try{ Activity.log('prep_open', { company: c.companyId || null, field: c.fid, kind: c.kind }); }catch(_){}
    this.render();
  },
  summary(){ if(!this.items.length) return null; const d = this.load(); return { done: this.items.filter(it=>d[it.id] && d[it.id].done).length, total: this.items.length }; },
  LOOK: { intro:'나를 한 줄로 기억하게 만드는지', motive:'왜 여기인지, 무엇을 준비했는지', experience:'내가 한 행동과 그 결과가 보이는지', situation:'먼저 할 일과 판단 기준이 분명한지',
    method:'실제로 해 본 방법인지', knowledge:'정확히 알고 설명하는지', value:'입장이 분명하고 실천한 사례가 있는지', personality:'성격을 보여 주는 일화가 있는지',
    plan:'목표와 구체적인 방법이 있는지', closing:'마지막에 강점 하나를 남기는지', general:'결론이 먼저 나오는지' },
  AVOID: { intro:'이력을 나열만 하기', motive:'"안정적이라서", "1위 기업이라서" 같은 이유', experience:'"팀이 함께 했습니다"처럼 내 역할이 안 보이는 말', situation:'"상황에 따라 다르겠지만"으로 시작하기',
    personality:'단점을 장점처럼 포장하기', plan:'"열심히 배우겠습니다"처럼 방법이 없는 계획', value:'입장 없이 양쪽 다 맞다는 답', closing:'감사 인사만 하고 끝내기', general:'배경 설명부터 길게 하기' },
  /** 예시 답변: 기본 질문은 UNIV_EX(가상의 학생 예시 + 좋은 이유), 기업 맞춤 질문은 평가포인트·연결 인재상을 넣은 '예시 답변 틀' */
  example(it){
    if(it.ib){ return { title:'답변 틀 보기', time:'1분 안팎으로', whyTitle:'말할 때 챙길 점', note:'내 이력 수치로 만든 질문이라 정답 예시 대신 답변 틀을 보여 드려요.',
        parts:[['사실 인정','수치를 숨기지 말고 짧게 인정하거나 확인해요. 예) "네, 맞습니다. ○○은 ○○입니다."'],['이유·과정','그 수치가 나온 과정과 그때의 판단을 한두 문장으로.'],['보여 줄 것','수치 뒤에 있는 경험 하나를 "제가" 한 일과 결과로.'],['지원한 일과 연결','그래서 입사 후 어떻게 쓸지(또는 채울지) 한 문장으로.']],
        points:['수치에 대한 질문은 방어보다 "그래서 무엇을 했는지"를 보려는 거예요.', '학점·어학처럼 약한 부분은 1문장만 인정하고, 나머지 시간은 대신 한 일에 쓰세요.', '강점 수치는 자랑보다 "써 본 장면"으로 말하면 기억에 남아요.'] }; }
    if(it.doc){ const cv = it.doc.doc === 'cv';
      return { title:'답변 틀 보기', time:'1분 안팎으로', whyTitle:'말할 때 챙길 점', note:'내 서류 문장으로 만든 질문이라 정답 예시 대신 답변 틀을 보여 드려요. ○○ 자리에 서류와 같은 사실을 넣어 말해 보세요.',
        parts: cv ? [['언제·어디서','이력서에 적은 기간·기관을 그대로. 예) "○○년 ○월부터 ○개월 동안 ○○에서 ○○을 맡았습니다."'],['맡은 일','내가 직접 한 일 두 가지. 예) "주로 ○○을 했고, 특히 ○○은 제가 혼자 맡았습니다."'],['어려움과 대처','가장 어려웠던 상황 하나와 어떻게 넘었는지.'],['결과·배운 점','숫자나 사실로 결과를 말하고, 지원한 일에서 어떻게 쓸지 한 문장으로.']]
                  : [['서류와 같은 장면','서류에 쓴 장면을 한 문장으로 다시 꺼내요. 예) "네, 그 일은 ○학년 ○○ 때였습니다."'],['내가 한 행동','서류보다 한 단계 더 자세히, "제가" 한 일 두 가지와 그렇게 한 이유.'],['결과','서류에 적은 숫자·결과를 그대로 말하고, 어떻게 확인했는지 덧붙이기.'],['지원한 일과 연결','그 경험이 지원한 일에서 어떻게 쓰일지 한 문장으로 마무리.']],
        points: ['면접관은 서류와 말이 같은지 확인해요. 숫자·기간·역할을 서류와 똑같이 말하세요.', '서류에 없던 내용을 덧붙일 때는 "서류에는 짧게 적었지만"으로 시작하면 자연스러워요.', '아래 "이어질 질문"까지 답을 준비해 두면 꼬리질문에 당황하지 않아요.'] }; }
    if(!it.co){ const ex = UNIV_EX[it.q]; if(!ex) return null;
      const ph = ex.a.some(x=>/[○△□◇]/.test(x[1])), len = ex.a.reduce((n,x)=>n + x[1].replace(/\s/g,'').length, 0);
      return { title:'예시 답변 보기', parts: ex.a, points: ex.p, time: `말하면 약 ${Math.round(len / 5.2 / 10) * 10}초`,
        note: '가상의 학생 예시예요. 그대로 외우지 말고, 좋은 이유에 적힌 방법을 내 경험에 적용해 말해 보세요.' + (ph ? ' ○○ 자리는 실제로 조사한 내용으로 바꿔 말하세요.' : '') }; }
    const lk = CompanyCard.flat(it.co.lk) || '이 회사의 인재상', ev = CompanyCard.flat(it.co.ev);
    const T = {
      experience: [
        ['상황','언제·어디서·무슨 일이었는지 1~2문장으로 짧게. 예) "3학년 ○○ 수업 팀 프로젝트에서 ○○을 목표로 했는데, 중간에 ○○ 문제가 생겼습니다."'],
        ['내가 한 행동','팀이 아니라 "제가" 한 일 두 가지와 그렇게 한 이유. 예) "저는 먼저 ○○을 확인해 원인이 ○○이라는 것을 찾았고, 그래서 ○○을 바꾸자고 제안했습니다."'],
        ['어려움과 대처','중간에 부딪힌 어려움 하나와 어떻게 넘었는지. 예) "처음에는 ○○이 반대했지만, ○○로 설득했습니다."'],
        ['결과','전·후를 숫자나 사실로 비교. 예) "그 결과 ○○이 ○명에서 ○명으로 늘었습니다."'],
        ['인재상과 연결', `이 질문이 보는 '${lk}'과 이어서 마무리. 예) "이 경험으로 '${lk}'이 ○○하는 것이라는 걸 배웠고, 입사 후 ○○에서 그렇게 일하겠습니다."`] ],
      situation: [
        ['첫 대응','가장 먼저 무엇을 확인할지. 예) "먼저 ○○이 사실인지, 어디까지 영향을 주는지 확인하겠습니다."'],
        ['판단 기준','무엇을 기준으로 판단할지와 그 이유. 예) "고객 안전과 규정을 기준으로 판단하겠습니다. ○○이기 때문입니다."'],
        ['행동','상황에 따라 나눠서 무엇을 할지. 예) "작은 문제라면 ○○하고, 피해가 생길 수 있다면 바로 ○○하겠습니다."'],
        ['보고·협조','누구에게 무엇을 함께 알릴지. 예) "상급자께 상황과 원인, 제가 생각한 대안 두 가지를 함께 보고하겠습니다."'],
        ['비슷한 경험', `실제로 비슷하게 대처한 경험 한 줄 + '${lk}' 연결. 예) "○○ 때도 이렇게 해 ○○한 적이 있습니다. 이것이 '${lk}'이라고 생각합니다."`] ],
      plan: [
        ['목표','그림이 그려지는 목표 한 문장. 예) "입사 후 ○년 안에 ○○을 맡을 수 있는 사람이 되고 싶습니다."'],
        ['이유','그 목표를 갖게 된 계기. 예) "○○ 경험에서 ○○이 중요하다는 것을 느꼈기 때문입니다."'],
        ['단계별 방법','연차별로 무엇을 할지. 예) "처음 2년은 ○○을 익히고, 3년 차부터는 ○○을 제안하겠습니다."'],
        ['지금까지 준비','이미 하고 있는 준비. 예) "지금까지 ○○을 해 왔고, ○○을 준비하고 있습니다."'],
        ['인재상과 연결', `"이것이 제가 '${lk}'을 실천하는 방법입니다."`] ],
    };
    const def = [
      ['결론','첫 문장에 내 생각을 한 줄로. 예) "저는 ○○이 가장 중요하다고 생각합니다."'],
      ['이유','"왜냐하면 ○○이기 때문입니다." 이유를 한두 문장으로'],
      ['경험','그렇게 생각하게 된 실제 경험 하나와 결과. 예) "실제로 ○○했을 때, ○○해서 ○○이 달라졌습니다."'],
      ['인재상과 연결', `"이런 점에서 저는 '${lk}'과 맞닿아 있는 사람이라고 생각합니다."`] ];
    return { title:'예시 답변 틀 보기', parts: T[it.type] || def,
      points: [ev ? `평가포인트("${ev}")가 '내가 한 행동'이나 '경험'에서 드러나게 하세요.` : '질문이 확인하려는 행동이 내 경험에서 드러나게 하세요.', '결과는 꼭 전·후 숫자나 사실로 말하세요. "좋은 평가를 받았다"보다 "○명에서 ○명으로"가 강해요.', `'${lk}'을 그대로 읽지 말고, 그 키워드가 보이는 행동으로 보여 주세요.`],
      time: '1분 안팎으로', whyTitle: '말할 때 챙길 점', note: '○○ 자리에 내 경험을 넣어 말해 보세요. 회사가 정한 정답이 아니라 연습용 틀이에요.' };
  },
  secs(info){ return `${Math.round(info.range[0] / 5.2)}~${Math.round(info.range[1] / 5.2)}초`; },
  refs(it){
    const info = QTYPE_INFO[it.type] || QTYPE_INFO.general, c = this._c || {};
    let tal = '';
    if(it.co){ const lk = CompanyCard.flat(it.co.lk), t = this.pack && this.pack.talent; let m = '';
      if(t){ const i = (t.keywords || []).findIndex(k=>CompanyCard.flat(k) && lk.includes(CompanyCard.flat(k).split(' ')[0]));
        if(i >= 0 && t.keyword_meanings && t.keyword_meanings[i]){ const k = CompanyCard.flat(t.keywords[i]); m = CompanyCard.flat(t.keyword_meanings[i]); if(m.startsWith(k)) m = m.slice(k.length).replace(/^\s*[:：\-–]\s*/, ''); } }
      tal = escapeHtml(lk) + (m ? ` <small>· ${escapeHtml(m)}</small>` : ''); }
    const exps = (c.exps || []).slice(0, 2);
    return `<dl class="pr-ref">
      <dt>보는 것</dt><dd>${escapeHtml(it.co ? it.co.ev : (this.LOOK[it.type] || this.LOOK.general))}</dd>
      ${it.co ? `<dt>인재상</dt><dd>${tal}</dd>` : ''}
      ${(()=>{ const ev = univEval(it.q); return ev ? `<dt>평가 요소</dt><dd><ol class="pr-flow">${ev.map(e=>`<li>${escapeHtml(e[0])}</li>`).join('')}</ol></dd>` : `<dt>구성</dt><dd><ol class="pr-flow">${info.check.map(k=>`<li>${escapeHtml(this.tx(k.label).replace(/\(.*?\)/g, ''))}</li>`).join('')}</ol></dd>`; })()}
      ${it.ib ? `<dt>내 이력</dt><dd class="pr-src">${escapeHtml(it.ib.why)}<small>마이페이지 커리어 인바디</small></dd><dt>답변 방향</dt><dd>${escapeHtml(it.ib.tip)}</dd>` : ''}
      ${it.doc ? `<dt>내 서류</dt><dd class="pr-src">“${escapeHtml(String(it.doc.src || '').slice(0, 180))}”<small>${it.doc.doc === 'cv' ? '이력서' : '자기소개서'}${it.doc.section && it.doc.doc !== 'cv' ? ` · ${escapeHtml(it.doc.section)}` : ''}</small></dd>${(it.doc.follow || []).length ? `<dt>이어질 질문</dt><dd><ul class="pr-fu">${it.doc.follow.map(f=>`<li>${escapeHtml(f)}</li>`).join('')}</ul></dd>` : ''}` : ''}
      <dt>피할 말</dt><dd>${escapeHtml(it.doc ? '서류와 다른 숫자·기간·역할 말하기' : (this.AVOID[it.type] || this.AVOID.general))}</dd>
      ${exps.length ? `<dt>내 경험</dt><dd>${exps.map(e=>escapeHtml(e.text)).join(' · ')}</dd>` : ''}
      ${(()=>{ const ex = this.example(it); return ex ? `<dt>예시</dt><dd><details class="pr-ex"><summary>${ex.title}<small>${escapeHtml(ex.time)}</small></summary><ol class="pr-exl">${ex.parts.map(([l,t])=>`<li><b>${escapeHtml(l)}</b><span>${escapeHtml(t)}</span></li>`).join('')}</ol>${ex.points && ex.points.length ? `<div class="pr-why"><b>${ex.whyTitle || '이 답변이 좋은 이유'}</b><ul>${ex.points.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul></div>` : ''}<p class="pr-exn">${escapeHtml(ex.note)}</p></details></dd>` : ''; })()}
    </dl>`;
  },
  render(){
    const d = this.load(), all = this.items, done = all.filter(it=>d[it.id] && d[it.id].done).length;
    const show = all.filter(it=>this.tab === 'all' || (this.tab === 'co' && (it.grp === 'co' || it.grp === 'past')) || (this.tab === 'doc' && (it.grp === 'doc' || it.grp === 'ib')) || (this.tab === 'field' && (it.grp === 'field' || it.grp === 'base' || it.grp === 'role' || it.grp === 'major')) || (this.tab === 'common' && it.grp === 'common') || (this.tab === 'todo' && !(d[it.id] && d[it.id].done)));
    const pack = this.pack, c = this._c;
    const group = (g, title, note, extra)=>{ const G = [].concat(g), L = show.filter(it=>G.includes(it.grp)); if(!L.length) return '';
      return `<section class="pr-sec"><h3>${title}<small>${note}</small></h3><div class="pr-list">${L.map(it=>this.card(it, all.indexOf(it) + 1, d[it.id] || {})).join('')}</div>${extra || ''}</section>`; };
    const ro = pack && (Debate.orgs || []).find(o=>o.talent_id === pack.talent.id && o.questions > 0);
    const more = ro ? `<button type="button" class="pr-moreq" onclick="QBrowse.open('${escapeHtml(ro.talent_id)}')">${escapeHtml(pack.talent.name)} 예상 질문 <b>${ro.questions.toLocaleString()}개</b> 모두 보기 · 골라서 답해 보기 →</button>` : '';
    document.getElementById('pr-body').innerHTML = `
      <h2 class="fl-h">질문 미리 연습</h2>
      <p class="fl-lead">본 면접에 나올 수 있는 질문이에요. 연습은 선택이라, 바로 '다음'으로 넘어가도 돼요.</p>
      <ol class="pr-how"><li><b>1</b>질문을 눌러 참고 보기</li><li><b>2</b>말할 거리 키워드 메모</li><li><b>3</b>소리 내어 시간 재기</li></ol>
      <div class="pr-tools">
        <div class="pr-tabs" role="group" aria-label="질문 보기">${[['all','전체'],['co','기업 예상 질문'],['doc','내 서류·이력'],['field', c.kind === 'major' ? '전공·경험' : '직무'],['common','공통'],['todo','남은 질문']].filter(([k])=>(k !== 'co' || pack) && (k !== 'doc' || all.some(it=>it.grp === 'doc' || it.grp === 'ib'))).map(([k,l])=>`<button type="button" class="pr-tab" data-tab="${k}" aria-pressed="${this.tab === k}">${l}</button>`).join('')}</div>
        <div class="pr-bar"><span class="pr-cnt">연습 ${done}/${all.length}</span><div class="pr-prog"><i style="width:${all.length ? Math.round(done / all.length * 100) : 0}%"></i></div></div>
      </div>
      ${group(['co', 'past'], pack ? `${escapeHtml(pack.talent.name)} 예상 질문` : '', '본 면접에 2~3개 나올 수 있어요', more)}
      ${pack && show.some(it=>it.grp === 'co') ? `<details class="pr-co"><summary>${escapeHtml(pack.talent.name)} 인재상·면접 전형</summary>${CompanyCard.html(pack, false)}</details>` : ''}
      ${group('doc', '내 서류에서 나온 질문', '본 면접에 1~2개 나와요')}
      ${group('ib', '내 이력(인바디)에서 나올 질문', '마이페이지에 적은 학점·어학·자격·경험 기준')}
      ${!all.some(it=>it.grp === 'doc' || it.grp === 'ib') && this.tab === 'all' ? `<p class="pr-nodoc">자기소개서·이력서를 올리거나 마이페이지에 커리어 인바디를 적으면, 내 서류·이력에서 나올 질문도 여기서 미리 연습할 수 있어요. <button type="button" class="d3-btn-text" data-goto-docs>서류 올리러 가기</button></p>` : ''}
      ${group('base', '꼭 나오는 질문', '첫 질문과 마지막 질문')}
      ${this._rg ? group('role', `${escapeHtml(this._rg.role)} 직무 질문`, `${escapeHtml(this._rg.name)} 직군 · 본 면접에 1~2개 나와요`) : ''}
      ${this._mg ? group('major', `${escapeHtml(this._mg.dept)} 전공 질문`, c.kind === 'major' ? `${escapeHtml(this._mg.name)} 전공 · 본 면접에 2개 나와요` : '연습용 · 본 면접에 나올 수도 있어요') : ''}
      ${group('field', c.kind === 'major' ? '전공·경험 질문' : `${escapeHtml(c.field.name)} 질문`, '난이도에 맞춰 일부 출제')}
      ${group('common', '공통 질문', '난이도에 맞춰 일부 출제')}
      ${!show.length ? '<p class="cc-load">남은 질문이 없어요. 모두 연습했어요!</p>' : ''}
      <p class="pr-foot">${pack ? '예상 질문은 연습용이라 실제 면접에서는 표현이 다를 수 있어요. ' : ''}메모와 연습 기록은 내 계정에 저장돼 다른 기기에서도 이어서 볼 수 있어요.</p>`;
    this.bind();
  },
  card(it, no, rec){
    const info = QTYPE_INFO[it.type] || QTYPE_INFO.general;
    return `<details class="pr-q" data-id="${it.id}"><summary><span class="no">${no}</span><span class="qt">${escapeHtml(it.q)}</span><span class="st${rec.done ? ' ok' : ''}">${rec.done ? '✓ 연습함' : escapeHtml(info.label)}</span></summary>
      <div class="pr-in">${this.refs(it)}
        <div class="pr-memo"><label class="sr" for="pr-m-${it.id}">말할 거리 메모</label><textarea id="pr-m-${it.id}" data-memo="${it.id}" maxlength="200" placeholder="말할 거리를 키워드로만 적어 보세요 (예: 설문 300명 목표 → 2주 만에 326명)">${escapeHtml(rec.memo || '')}</textarea></div>
        <div class="pr-acts"><button type="button" class="btn btn-outline btn-sm" data-say="${it.id}">질문 듣기</button><button type="button" class="btn btn-solid btn-sm" data-time="${it.id}">연습 시작</button><span class="pr-timer" id="pr-t-${it.id}">0:00</span><span class="pr-band">권장 ${this.secs(info)}${rec.best ? ` · 지난번 ${Math.floor(rec.best / 60)}:${String(rec.best % 60).padStart(2, '0')}` : ''}</span></div>
      </div></details>`;
  },
  bind(){
    const body = document.getElementById('pr-body');
    body.querySelectorAll('[data-tab]').forEach(b=>b.onclick = ()=>{ this.tab = b.dataset.tab; this.stop(); this.render(); });
    body.querySelectorAll('[data-memo]').forEach(t=>t.addEventListener('input', ()=>{ const d = this.load(); d[t.dataset.memo] = Object.assign({}, d[t.dataset.memo], { memo: t.value.slice(0, 200) }); this.save(d); }));
    body.querySelectorAll('[data-say]').forEach(b=>b.onclick = ()=>{ const it = this.items.find(x=>x.id === b.dataset.say); if(it) try{ speakQuestion(it.q, null); }catch(_){} });
    body.querySelectorAll('[data-time]').forEach(b=>b.onclick = ()=>this.toggle(b.dataset.time, b));
    body.querySelectorAll('[data-goto-docs]').forEach(b=>b.onclick = ()=>{ this.stop(); StartFlow.s.step = 1; StartFlow.s.sub = ''; StartFlow.s.openMy = true; StartFlow.render(); setTimeout(()=>{ const d = document.getElementById('fl-docs'); if(d) d.scrollIntoView({ block:'center', behavior:'smooth' }); }, 60); });
  },
  toggle(id, btn){
    if(this.tq === id){ this.finishTimer(); return; }
    this.stop(); this.tq = id; this.t0 = Date.now(); btn.textContent = '연습 끝';
    const it = this.items.find(x=>x.id === id), info = QTYPE_INFO[it.type] || QTYPE_INFO.general, lo = Math.round(info.range[0] / 5.2), hi = Math.round(info.range[1] / 5.2);
    const el = document.getElementById('pr-t-' + id);
    this.timer = setInterval(()=>{ const sec = Math.floor((Date.now() - this.t0) / 1000); if(el){ el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; el.className = 'pr-timer' + (sec > hi ? ' over' : sec >= lo ? ' ok' : ''); } }, 250);
  },
  finishTimer(){
    const id = this.tq, sec = Math.floor((Date.now() - this.t0) / 1000); this.stop();
    if(sec >= 5){ const d = this.load(); d[id] = Object.assign({}, d[id], { done: true, best: sec }); this.save(d);
      const it = this.items.find(x=>x.id === id), info = QTYPE_INFO[it.type] || QTYPE_INFO.general, lo = Math.round(info.range[0] / 5.2), hi = Math.round(info.range[1] / 5.2);
      showToast(sec < lo ? `${sec}초 · 조금 짧아요. 경험이나 결과를 한 문장 더 넣어 보세요.` : sec > hi ? `${sec}초 · 조금 길어요. 결론부터 말하고 배경을 줄여 보세요.` : `${sec}초 · 권장 시간 안에 말했어요.`, 'info');
      const open = id; this.render(); const q = document.querySelector(`#pr-body .pr-q[data-id="${open}"]`); if(q) q.open = true; }
    else showToast('5초 넘게 말하면 연습한 것으로 표시돼요.', 'info');
  },
  stop(){ if(this.timer){ clearInterval(this.timer); this.timer = null; } const b = this.tq !== -1 ? document.querySelector(`[data-time="${this.tq}"]`) : null; if(b) b.textContent = '연습 시작'; this.tq = -1; },
};

/* 2026-11-03b 면접 준비 흐름 '맞춤 준비' 단계의 서류 칸 (자기소개서·이력서). 올리면 계정에 저장하고 서류 질문을 바로 만듦.
   교직원 열람 동의(user_resumes.share_staff)도 여기서·마이페이지에서 켜고 끔 */
const DocBox = {
  busy:'', msg:null, share:null, _loaded:false,
  text(k){ return k === 'resume' ? (state.resumeFull || state.resumeText || '') : (state.cvFull || state.cvText || ''); },
  name(k){ return k === 'resume' ? (state.resumeName || ((document.getElementById('resume-drop-label') || {}).textContent !== RESUME_DROP_DEFAULT && (document.getElementById('resume-drop-label') || {}).textContent) || '저장된 자기소개서') : (state.cvFileName || '저장된 이력서'); },
  count(k){ try{ return k === 'resume' ? DocQ.fromResume(this.text(k)).length : DocQ.fromCv(this.text(k)).length; }catch(_){ return 0; } },
  async ensure(){ if(this._loaded || !state.currentUser) return; this._loaded = true;
    try{ if(!state.resumeFull && !state.cvFull) await loadSavedResume(); }catch(_){}
    try{ await this.loadShare(); }catch(_){} },
  slot(k, title, sub){
    const has = !!this.text(k), n = has ? this.count(k) : 0, busy = this.busy === k, id = 'fl-doc-' + k;
    return `<div class="fl-doc${has ? ' has' : ''}"><div class="fl-doc-h"><b>${title}</b><small>${sub}</small></div>
      ${busy ? '<p class="fl-doc-n">읽는 중…</p>' : has ? `<p class="fl-doc-n"><span class="nm">${escapeHtml(this.name(k))}</span><span class="${n ? 'ok' : 'warn'}">${n ? `맞춤 질문 ${n}개` : '질문 재료를 못 찾음'}</span></p>` : '<p class="fl-doc-n none">아직 없어요</p>'}
      <div class="fl-doc-a"><label class="btn btn-outline btn-sm" for="${id}">${has ? '바꾸기' : '파일 올리기'}</label><input type="file" id="${id}" data-doc="${k}" accept="${DocText.ACCEPT}" hidden ${busy ? 'disabled' : ''}>${has && !busy ? `<button type="button" class="fl-del" data-docdel="${k}">지우기</button>` : ''}</div></div>`;
  },
  html(){
    const m = this.msg;
    return `<div class="fl-row"><span class="fl-lbl">자기소개서·이력서</span><span class="fl-opt">(선택)</span></div>
      <p class="fl-sub">올리면 서류에 적은 문장·경력으로 맞춤 질문을 만들어, 다음 '질문 미리 연습'과 본 면접에 함께 넣어요. PDF·한글(HWP)·워드·사진 모두 돼요.</p>
      <div class="fl-doc-row">${this.slot('resume', '자기소개서', '지원 동기·경험·포부')}${this.slot('cv', '이력서', '경력·활동·수상·자격')}</div>
      ${m && m[0] === 'fail' ? `<div class="fl-doc-fail" id="fl-doc-st" role="alert"><b>서류를 읽지 못했어요</b><p>${escapeHtml(m[1])}</p><p class="sm">PDF·한글(HWP)·워드·사진 파일인지 확인해 주세요. 서류 없이도 면접은 그대로 진행할 수 있어요.</p><label class="btn btn-outline btn-sm" for="fl-doc-${this.failK === 'cv' ? 'cv' : 'resume'}">다시 올리기</label></div>` : `<p class="fl-doc-st${m ? ' ' + m[0] : ''}" id="fl-doc-st" role="status" aria-live="polite">${m ? escapeHtml(m[1]) : ''}</p>`}
      <label class="doc-share"><input type="checkbox" id="fl-doc-share" ${this.share ? 'checked' : ''}><span><b>학교 교직원과 서류 함께 보기</b><small>켜 두면 취업지원센터 교직원·학과 담당이 내 서류를 보고 상담과 첨삭에 써요. 언제든 끌 수 있어요.</small></span></label>`;
  },
  mount(){
    const box = document.getElementById('fl-docs'); if(!box) return;
    box.innerHTML = this.html(); this.bind(box);
    if(!this._loaded) this.ensure().then(()=>{ const b = document.getElementById('fl-docs'); if(b){ b.innerHTML = this.html(); this.bind(b); } });
  },
  bind(box){
    box.querySelectorAll('input[data-doc]').forEach(inp=>inp.onchange = ()=>{ const f = inp.files && inp.files[0]; inp.value = ''; if(f) this.upload(inp.dataset.doc, f); });
    box.querySelectorAll('[data-docdel]').forEach(b=>b.onclick = ()=>this.remove(b.dataset.docdel));
    const sh = box.querySelector('#fl-doc-share'); if(sh) sh.onchange = ()=>this.setShare(sh.checked);
  },
  say(cls, msg){ this.msg = msg ? [cls, msg] : null; const el = document.getElementById('fl-doc-st'); if(el){ el.className = 'fl-doc-st' + (cls ? ' ' + cls : ''); el.textContent = msg || ''; } },
  async upload(k, file){
    if(this.busy) return;
    this.busy = k; this.msg = ['', `${file.name} 읽는 중…`]; this.mount();
    const uid0 = state.currentUser && state.currentUser.id;
    try{
      const text = await DocText.extract(file, m=>this.say('', m));
      if((state.currentUser && state.currentUser.id) !== uid0){ this.busy = ''; this.msg = null; return; }   // 2026-12-09 읽는 사이 다른 계정으로 바뀌면 앞 사람 서류를 새 계정에 넣지 않음
      let saved;
      if(k === 'resume'){
        state.resumeFull = text; state.resumeText = text.slice(0, 2000); state.resumeName = file.name; state.resumeFileSize = file.size;
        saved = await saveResumeText(file.name, text);
        const lbl = document.getElementById('resume-drop-label'); if(lbl) lbl.textContent = file.name;
        const st = document.getElementById('resume-status'); if(st){ st.style.display = ''; st.className = 'resume-status ok'; st.textContent = `${file.name}을 면접 준비 흐름에서 올렸어요.`; }
      }else{
        state.cvFull = text; state.cvText = text.slice(0, 2000); state.cvFileName = file.name;
        saved = await saveCvText(file.name, text);
      }
      try{ refreshDocQuestions(); }catch(_){}
      try{ syncResumeCard(); syncCvCard(); }catch(_){}
      try{ PrepRoom.dirty = true; }catch(_){}
      const n = this.count(k);
      this.busy = '';
      this.msg = n ? ['ok', `${file.name}에서 맞춤 질문 ${n}개를 만들었어요. 다음 '질문 미리 연습'의 '내 서류' 칸에서 미리 연습할 수 있어요.${saved ? '' : ' (계정 저장은 실패해서 이번 면접에만 써요)'}`]
                   : ['warn', `${file.name}을 읽었지만 경험·경력 문장을 찾지 못해 맞춤 질문은 만들지 못했어요. 항목(1. 지원 동기 …)이나 기간(2024.03 ~)이 적힌 서류면 잘 찾아요.`];
      try{ Activity.log('doc_upload', { kind: k, ext: DocText.kind(file.name), questions: n, where: 'flow' }); }catch(_){}
    }catch(e){ this.busy = ''; this.failK = k; this.msg = ['fail', e && e.message ? e.message : '파일을 읽지 못했어요.']; }
    this.mount();
  },
  async remove(k){
    if(!(await zConfirm({ title: (k === 'resume' ? '자기소개서' : '이력서') + '를 지울까요?', desc:'계정에 저장된 서류와 서류로 만든 맞춤 질문이 함께 지워져요. 필요하면 다시 올릴 수 있어요.', ok:'지우기', danger:true }))) return;
    if(k === 'resume'){ await deleteSavedResume(); state.resumeName = ''; } else await removeCv();
    try{ PrepRoom.dirty = true; }catch(_){}
    this.msg = null; this.mount();
  },
  async loadShare(){
    if(!state.currentUser) return;
    const uid = state.currentUser.id, r = await sb.from('user_resumes').select('share_staff').eq('user_id', uid).maybeSingle();
    if(!state.currentUser || state.currentUser.id !== uid) return;   // 2026-12-08 읽는 사이 다른 학생으로 바뀌면 앞 학생 동의를 넣지 않음
    if(r.error){ console.warn('[서류 공유 동의 읽기]', r.error.message); return; }
    this.share = !!(r.data && r.data.share_staff);
    const a = document.getElementById('fl-doc-share'), b = document.getElementById('mp-share'); if(a) a.checked = this.share; if(b) b.checked = this.share;
  },
  async setShare(on){
    if(!state.currentUser) return;
    const now = new Date().toISOString();
    const { error } = await sb.from('user_resumes').upsert({ user_id: state.currentUser.id, share_staff: !!on, share_staff_at: on ? now : null }, { onConflict: 'user_id' });   // 2026-12-09 updated_at은 자기소개서 '저장한 날'이라 열람 동의만 바꿀 때는 건드리지 않음
    if(error){ showToast('동의를 저장하지 못했어요. ' + friendlyErr(error), 'warn'); const a = document.getElementById('fl-doc-share'), b = document.getElementById('mp-share'); if(a) a.checked = !!this.share; if(b) b.checked = !!this.share; return; }
    this.share = !!on;
    const a = document.getElementById('fl-doc-share'), b = document.getElementById('mp-share'); if(a) a.checked = this.share; if(b) b.checked = this.share;
    showToast(on ? '교직원이 내 서류를 볼 수 있게 했어요.' : '교직원이 내 서류를 볼 수 없게 했어요.', 'ok');
    try{ Activity.log('doc_share', { on: !!on }); }catch(_){}
  },
};

