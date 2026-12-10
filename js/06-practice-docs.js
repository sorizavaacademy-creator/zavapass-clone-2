// ZAVAPASS 앱 코드 06/17 — 연습 화면 · 면접 준비 창 · 휴대폰 소리 · 장치·마이크 · 서류 분석 · 의견 보내기 · 관리자 의견·공지 · 이용 기간 · 마이페이지 · 이력서 · DocQ · DocGuard
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- practice (연습) screen ---------------- */
function openPractice(fieldId){
  const bankWait = !QuestionBank.loaded && !!state.currentUser;   // 2026-10-22v 문항은 DB에서만 받음 → 받는 동안 '불러오는 중'
  if(bankWait){
    QuestionBank.load().then(ok=>{ const sc = document.querySelector('.screen.active'); if(!(sc && sc.id==='screen-practice' && state.selectedField && state.selectedField.id===fieldId)) return;
      if(ok) openPractice(fieldId); else { const el = document.getElementById('qa-common'); if(el) el.innerHTML = '<div class="qa-empty">질문을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 <button type="button" class="btn btn-sm" onclick="openPractice(\''+fieldId+'\')">다시 불러오기</button></div>'; } });
  }
  const isAdmin = !!(state.currentUser && state.currentUser.isAdmin);
  const allowed = (state.currentUser && state.currentUser.allowed) || [];
  if(!isAdmin && !allowed.includes(fieldId)){
    zAccess();
    return;
  }
  const field = FIELDS.find(f=>f.id===fieldId);
  state.selectedField = field;
  state.viewedQA = new Set();
  state.practiceScope = 'tab'; state.practiceSeen = 'all';
  const sIn = document.getElementById('p3-search'); if(sIn) sIn.value = '';
  document.querySelectorAll('#p3-scope button').forEach(b=>b.classList.toggle('on', b.dataset.v==='tab'));
  document.querySelectorAll('#p3-seen button').forEach(b=>b.classList.toggle('on', b.dataset.v==='all'));

  // 상단 이름·아바타
  if(state.currentUser){ const n = document.getElementById('nav-username-practice'); if(n) n.textContent = state.currentUser.name || ''; const av = document.getElementById('p3-avatar'); if(av) av.textContent = (state.currentUser.name||'?').slice(0,1); }

  const tag = document.getElementById('practice-field-tag');
  tag.textContent = `${field.group} · ${field.name}`;
  const icon = document.getElementById('practice-field-icon'); if(icon) icon.innerHTML = svg(field.icon);
  document.getElementById('practice-title').textContent = field.name+' 면접 준비';

  const isPublicGroup = field.group === '공공기관';
  const common = COMMON_QA[fieldId] || [];
  const examItems = EXAM_QA[fieldId] || [];

  // 탭 구성: 존재하는 소스만 노출
  const tabs = [];
  if(isPublicGroup && PUBLIC_COMMON_QA.length){
    const n = PUBLIC_COMMON_QA.reduce((s,c)=>s+c.items.length,0);
    tabs.push({key:'public', label:'공공기관 공통', count:n, desc:`공공기관 면접에서 두루 나오는 질문을 주제별로 묶었어요. <b>질문 ${n}개</b>`});
  }
  if(common.length){
    const n = common.reduce((s,c)=>s+c.items.length,0);
    tabs.push({key:'common', label: isPublicGroup ? `${field.name} 질문` : '공통 질문', count:n, desc:`${field.name} 면접에 특히 자주 나오는 질문이에요. <b>질문 ${n}개</b>`});
  }
  if(examItems.length){
    tabs.push({key:'exam', label:'실전 기출', count:examItems.length, desc:`실제 면접에서 나왔던 질문을 난이도별로 모았어요. <b>질문 ${examItems.length}개</b>`});
  }
  state.practiceTabs = tabs;

  document.getElementById('practice-tabs').innerHTML = tabs.map(t=>
    `<button type="button" class="practice-tab-btn" role="tab" data-tab="${t.key}" onclick="switchPracticeTab('${t.key}')">
      <span>${t.label}</span><span class="tab-count">${t.count}</span>
    </button>`
  ).join('');
  tabs.forEach(t=>{ const pt = document.querySelector(`#qa-panel-${t.key} .p3-panel-title`); if(pt) pt.textContent = `${t.label} · ${t.count}문항`; });
  const tn = document.getElementById('p3-tab-n'); if(tn) tn.textContent = tabs.length;

  document.getElementById('qa-public').innerHTML = isPublicGroup ? renderQACategoryList(PUBLIC_COMMON_QA, 'p') : '';
  document.getElementById('qa-common').innerHTML = (bankWait && !common.length) ? '<div class="qa-empty">질문을 불러오는 중이에요…</div>' : renderQACategoryList(common, 'c');
  document.getElementById('qa-exam').innerHTML = examItems.length ? renderQACategoryList(groupByDifficulty(examItems), 'e') : '';

  const defaultTab = tabs.length ? tabs[0].key : 'common';
  switchPracticeTab(defaultTab);
  // 첫 분류는 펼쳐 두기
  const firstBlock = document.querySelector(`#qa-panel-${defaultTab} .qa-cat-block`); if(firstBlock) firstBlock.classList.add('open');

  updatePracticeProgress();
  showScreen('screen-practice');
  try{ PNotes.paint(); PNotes.load().then(()=>PNotes.paint()); }catch(_){}   // 2026-10-22t 체크한 질문·내 답변
  // 2026-10-21a 관리자 '접속 현황'에서 질문 준비 화면 이용을 볼 수 있게
  try{ PracticeTrack.start(field, document.querySelectorAll('#qa-public .qa-item, #qa-common .qa-item, #qa-exam .qa-item').length); Activity.setPresence('practice', { field: field.name }); }catch(_){}
}
function switchPracticeTab(tabKey){
  state.practiceTab = tabKey;
  document.querySelectorAll('.practice-tab-btn').forEach(b=>{ const on = b.dataset.tab===tabKey; b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  const t = (state.practiceTabs||[]).find(x=>x.key===tabKey);
  const d = document.getElementById('p3-tab-desc'); if(d) d.innerHTML = t ? t.desc : '';
  const sIn = document.getElementById('p3-search'); if(sIn) sIn.placeholder = t ? `'${t.label}'에서 검색` : '질문 검색';
  filterPracticeQA();
}
function setPracticeScope(v){ state.practiceScope = v; document.querySelectorAll('#p3-scope button').forEach(b=>b.classList.toggle('on', b.dataset.v===v)); filterPracticeQA(); }
function setPracticeSeen(v){ { const sc = document.getElementById('screen-practice'); if(sc) sc.classList.toggle('star-mode', v === 'star'); } if(v === 'star' && state.practiceScope !== 'all'){ state.practiceScope = 'all'; document.querySelectorAll('#p3-scope button').forEach(b=>b.classList.toggle('on', b.dataset.v==='all')); } state.practiceSeen = v; document.querySelectorAll('#p3-seen button').forEach(b=>b.classList.toggle('on', b.dataset.v===v)); filterPracticeQA(); }
/* 검색어 · 현재 탭/전체 · 열람 여부 조건으로 질문 보이기/숨기기 */
function filterPracticeQA(){
  const q = ((document.getElementById('p3-search')||{}).value || '').trim().toLowerCase();
  const scope = state.practiceScope || 'tab', seen = state.practiceSeen || 'all';
  const tabs = state.practiceTabs || [];
  let shownTotal = 0;
  ['public','common','exam'].forEach(k=>{
    const panel = document.getElementById('qa-panel-'+k); if(!panel) return;
    const exists = tabs.some(t=>t.key===k);
    const panelOn = exists && (scope==='all' || k===(state.practiceTab||''));
    panel.classList.toggle('active', panelOn);
    panel.classList.toggle('multi', scope==='all');
    if(!panelOn) return;
    let shownInPanel = 0;
    panel.querySelectorAll('.qa-cat-block').forEach(block=>{
      let n = 0;
      block.querySelectorAll('.qa-item').forEach(item=>{
        const id = item.id.replace(/^qa-/, '');
        const viewed = state.viewedQA.has(id);
        const text = (item.dataset.q || '').toLowerCase();
        const ok = (!q || text.includes(q)) && (seen==='all' || (seen==='star' ? PNotes.isStarred(item.dataset.q) : seen==='seen' ? viewed : !viewed));
        item.classList.toggle('hidden', !ok); if(ok) n++;
      });
      block.classList.toggle('hidden', n===0);
      if(q && n>0) block.classList.add('open');
      shownTotal += n; shownInPanel += n;
    });
    panel.classList.toggle('none', shownInPanel===0 && scope==='all');
  });
  const empty = document.getElementById('p3-empty'); if(empty){ empty.style.display = shownTotal ? 'none' : ''; empty.textContent = (seen === 'star' && !shownTotal) ? '아직 체크한 질문이 없어요. 질문 왼쪽의 ☆를 눌러 취약한 질문을 체크해 두세요.' : '조건에 맞는 질문이 없어요. 검색어나 필터를 바꿔보세요.'; }
  try{ PNotes.paintBar(); }catch(_){}
}
function togglePracticeTips(){ const el = document.getElementById('p3-tips'); if(!el) return; el.classList.toggle('open'); const sp = el.querySelector('.p3-tips-toggle span'); if(sp) sp.textContent = el.classList.contains('open') ? '팁 접기' : '답변 연습 팁 더 보기'; }
function togglePracticeUserMenu(e){ if(e) e.stopPropagation(); const m = document.getElementById('p3-user-menu'), b = document.getElementById('p3-user-btn'); if(!m) return; const open = m.style.display === 'none'; m.style.display = open ? '' : 'none'; if(b) b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
function toggleResultMenu(e){ if(e) e.stopPropagation(); const m = document.getElementById('r3-my-menu'), b = document.getElementById('r3-my-btn'); if(!m) return; const open = m.style.display === 'none'; m.style.display = open ? '' : 'none'; if(b) b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
function closeResultMenu(){ const m = document.getElementById('r3-my-menu'), b = document.getElementById('r3-my-btn'); if(m) m.style.display = 'none'; if(b) b.setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', (e)=>{ const u = document.querySelector('#screen-result .r3-my'); if(u && !u.contains(e.target)) closeResultMenu(); });
function closePracticeUserMenu(){ const m = document.getElementById('p3-user-menu'), b = document.getElementById('p3-user-btn'); if(m) m.style.display = 'none'; if(b) b.setAttribute('aria-expanded','false'); }
document.addEventListener('click', (e)=>{ const u = document.querySelector('#screen-practice .d3-user'); if(u && !u.contains(e.target)) closePracticeUserMenu(); });
function groupByDifficulty(items){
  const order = [['하','하 난이도'], ['중','중 난이도'], ['상','상 난이도']];
  return order
    .filter(([d])=>items.some(it=>it.diff===d))
    .map(([d,label])=>({ category: label, items: items.filter(it=>it.diff===d) }));
}
function renderQAList(list, prefix){
  return list.map((item,i)=>{
    const id = prefix+i;
    const diffBadge = (item.cat === '합격자 제보' ? '<span class="rr-badge">합격자 제보</span>' : '') + (item.diff ? `<span class="diff-badge diff-${escapeHtml(item.diff)}">${escapeHtml(item.diff)}</span>` : '');
    const ref = item.ref ? `<button type="button" class="qa-ref-toggle" onclick="toggleQARef(this)"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8l4 4 4-4"/></svg><span>참고 문장 접기</span></button>
        <div class="qa-ref"><b>참고 문장</b><p>${escapeHtml(item.ref)}</p><small>참고용 예시예요. 그대로 외우기보다 내 경험과 상황에 맞게 바꿔 말해보세요.</small></div>` : '';
    try{ (state.pQAMap = state.pQAMap || new Map()).set(PNotes.key(item.q), item); }catch(_){}
    return `<div class="qa-item" id="qa-${id}" data-q="${escapeHtml(item.q)}">
      <div class="qa-q-row"><button type="button" class="qa-star" onclick="PNotes.toggleStar(this)" aria-pressed="false" title="취약한 질문으로 체크해 두기">☆</button>
      <button type="button" class="qa-question" onclick="toggleQA('${id}')">
        <span class="qa-q-text">${diffBadge}${escapeHtml(item.q)}</span>
        <span class="qa-seen-mark"><svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10l3.5 3.5L15 7"/></svg>열람함</span>
        <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      </div>
      <div class="qa-answer"><div class="qa-answer-inner"><span class="qa-label">${item.cat === '합격자 제보' ? '어디서 나온 질문인가요' : '질문 의도'}</span><p>${escapeHtml(item.hint||'')}</p>${ref}
        <div class="qa-my"><button type="button" class="qa-my-btn" onclick="PNotes.openEditor(this)">✎ 내 답변 쓰기</button><div class="qa-my-prev" onclick="PNotes.openEditor(this)"></div></div>
      </div></div>
    </div>`;
  }).join('');
}
function toggleQARef(btn){ const item = btn.closest('.qa-answer-inner'); if(!item) return; item.classList.toggle('ref-closed'); const sp = btn.querySelector('span'); if(sp) sp.textContent = item.classList.contains('ref-closed') ? '참고 문장 보기' : '참고 문장 접기'; }
function renderQACategoryList(categories, prefix){
  return categories.map((cat, ci)=>{
    const catId = prefix+'cat'+ci;
    return `<div class="qa-cat-block" id="${catId}-block">
      <button type="button" class="qa-cat-header" onclick="toggleCat('${catId}')">
        <span class="qa-cat-no">${String(ci+1).padStart(2,'0')}</span>
        <span class="qa-cat-title">${escapeHtml(cat.category)}</span>
        <span class="qa-cat-meta"><span class="qa-cat-seen">열람 0 / ${cat.items.length}</span><span class="qa-cat-count">${cat.items.length}문항</span>
          <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
        </span>
      </button>
      <div class="qa-cat-items" id="${catId}-items">${renderQAList(cat.items, prefix+ci+'_')}</div>
    </div>`;
  }).join('');
}
function toggleCat(catId){
  document.getElementById(catId+'-block').classList.toggle('open');
}
function toggleQA(id){
  const el = document.getElementById('qa-'+id);
  el.classList.toggle('open');
  if(el.classList.contains('open')){
    state.viewedQA.add(id);
    el.classList.add('seen');
    try{ PracticeTrack.view(el.dataset.q || id); }catch(_){}
    updatePracticeProgress();
  }
}
function updatePracticeProgress(){
  const total = document.querySelectorAll('#qa-public .qa-item, #qa-common .qa-item, #qa-exam .qa-item').length;
  const pp = document.getElementById('practice-progress'); if(pp) pp.textContent = `확인한 질문 ${state.viewedQA.size} / ${total}`;
  const t = document.getElementById('practice-total'), v = document.getElementById('practice-viewed'), f = document.getElementById('practice-bar-fill'), pt = document.getElementById('p3-prog-txt');
  if(t) t.textContent = total; if(v) v.textContent = state.viewedQA.size; if(f) f.style.width = (total ? Math.round(state.viewedQA.size/total*100) : 0)+'%';
  if(pt) pt.textContent = `${state.viewedQA.size} / ${total}`;
  // 분류별 열람 수
  document.querySelectorAll('#screen-practice .qa-cat-block').forEach(block=>{
    const items = block.querySelectorAll('.qa-item'); let n = 0;
    items.forEach(it=>{ if(state.viewedQA.has(it.id.replace(/^qa-/, ''))) n++; });
    const el = block.querySelector('.qa-cat-seen'); if(el) el.textContent = `열람 ${n} / ${items.length}`;
  });
}
function startFromPractice(){
  if(univFlowGate()) return;
  try{ PracticeTrack.wentSetup(); }catch(_){}
  openSetup(state.selectedField.id);
}

/* ---------------- setup modal ---------------- */
/* 2026-10-28b 아이폰·아이패드인데 사파리가 아닌 브라우저(크롬·파이어폭스·엣지·웨일 등)면 면접 준비 창을 열기 전에 사파리 안내.
   카카오톡 등 앱 안 창은 맨 앞의 앱 안 창 안내가 따로 맡음. '이 브라우저로 계속'을 누르면 이번 접속 동안은 다시 안 물음 */
const IosSafariGate = {
  KEY:'zp_ios_safari_ok', cont:null,
  need(){ try{ const u = uaLabel(navigator.userAgent); return u.ios && u.iosOther && !u.inApp; }catch(_){ return false; } },
  passed(){ try{ return sessionStorage.getItem(this.KEY) === '1'; }catch(_){ return false; } },
  check(cont){
    if(!this.need() || this.passed()) return false;
    this.cont = cont;
    const u = uaLabel(navigator.userAgent); const bn = u.browser === 'Chrome' ? '크롬' : u.browser === 'Firefox' ? '파이어폭스' : u.browser === 'Edge' ? '엣지' : u.browser;
    const lead = document.getElementById('ios-sf-lead');
    if(lead) lead.innerHTML = `<span class="nw">${escapeHtml(u.device)}의 ${escapeHtml(bn)}에서는</span> <span class="nw">말로 답하는 음성 인식이 되지 않아요.</span><br><span class="nw">사파리에서 열면 그대로 이어서 할 수 있어요.</span>`;
    const c = document.getElementById('ios-sf-copy'); if(c){ c.textContent = '주소 복사하기'; c.disabled = false; }
    document.getElementById('modal-ios-safari').classList.add('active');
    try{ Activity.log('ios_safari_gate', { browser: u.browser, device: u.device }); }catch(_){}
    return true;
  },
  async copy(btn){
    try{ await HomeApp.copyLink(btn); }catch(_){}
    if(btn) btn.textContent = '복사했어요 · 사파리에 붙여 넣어 주세요';
  },
  goOn(){
    try{ sessionStorage.setItem(this.KEY, '1'); }catch(_){}
    document.getElementById('modal-ios-safari').classList.remove('active');
    try{ Activity.log('ios_safari_continue'); }catch(_){}
    const c = this.cont; this.cont = null; if(c) c();
  }
};
function openSetup(fieldId){   // 2026-10-22v: 새 버전 확인 뒤 준비 창 열기
  if(!openSetup._ios && IosSafariGate.check(()=>{ openSetup._ios = true; try{ openSetup(fieldId); }finally{ openSetup._ios = false; } })) return;   // 2026-10-28b
  if(typeof AppUpdate !== 'undefined' && AppUpdate.gateStart && !openSetup._gated){ AppUpdate.gateStart(()=>{ openSetup._gated = true; try{ openSetup(fieldId); }finally{ openSetup._gated = false; } }); return; }
  state.demoResult = false;
  if(!state.flEmbed){ state.imvPrefs = null; state.recPref = undefined; state.flTyped = false; state.flReview = false; }   // 2026-11-12 내 얼굴·자막·녹화 설정은 새 준비 화면(3단계)에서 들어갈 때만
  setTimeout(()=>{ try{ const m = document.getElementById('modal-setup'); if(m && m.classList.contains('active') && !m.classList.contains('fl-embed')) MicGuard.precheck('setup'); }catch(_){} }, 350);   // 새 준비 화면은 3단계 안에 막힘 안내를 보여 줌
  micCheck.srTested = false; micCheck.srBlocked = false;   // 환경 점검을 열 때마다 음성 인식 검사 다시
  const isReview = fieldId === 'review';
  const isAdmin = !!(state.currentUser && state.currentUser.isAdmin);
  const allowed = (state.currentUser && state.currentUser.allowed) || [];
  if(isAccessExpired(state.currentUser)){ showToast('이용 기간이 종료되어 면접 연습을 시작할 수 없어요. 연장은 관리자에게 문의해 주세요.'); return; }
  if(!isReview && !isAdmin && !allowed.includes(fieldId)){
    zAccess();
    return;
  }
  if(isReview){
    state.selectedField = REVIEW_FIELD;
    // 결과 화면의 "약한 문항 다시"·"추천 질문으로 연습"은 reviewOverride로 넘어옴 (없으면 대시보드 복습 후보)
    state.reviewQuestions = (state.reviewOverride && state.reviewOverride.length ? state.reviewOverride : (state.reviewCandidates || [])).slice(); state.reviewOverride = null;
    state.questionCount = state.reviewQuestions.length;
  }else{
    state.selectedField = FIELDS.find(f=>f.id===fieldId);
    state.reviewQuestions = null;
    // 복습에서 돌아온 경우 문항 수 칩과 상태를 다시 맞춤
    const selChip = document.querySelector('#chip-count .chip.sel');
    state.questionCount = selChip ? parseInt(selChip.dataset.val,10) : 5;
  }
  // 2026-11-05 면접 DB: 질문은행 면접은 8문항으로 정해져 있어 '기본 질문 수'를 숨김
  { const qbOn = !isReview && typeof QBank !== 'undefined' && state.flowCtx && state.flowCtx.qbank && state.flowCtx.job && state.flowCtx.job.field === fieldId;
    if(qbOn) state.questionCount = 8;
    const cr = document.getElementById('chip-count'), box = cr && cr.closest('.opt'); if(box) box.hidden = !!qbOn;
    let note = document.getElementById('qb-count-note');
    if(qbOn && !note && box){ note = document.createElement('p'); note.id = 'qb-count-note'; note.className = 'qb-count-note'; box.parentNode.insertBefore(note, box); }
    if(note){ note.hidden = !qbOn; note.textContent = qbOn ? '이 면접은 질문 8개로 진행해요 (자기소개 → 지원동기 → 경험·역량 2 → ' + (state.flowCtx.qbank.eng ? '영어' : '인성·가치관') + ' → 직무·전공지식 → ' + (state.flowCtx.qbank.talentId ? '기업·산업' : '직무·전공지식') + ' → 마무리).' : ''; } }
  state.customQuestions = [];
  document.getElementById('setup-title').textContent = state.selectedField.name+' 면접 준비';
  try{ const ic=document.getElementById('setup-head-ic'); if(ic && state.selectedField.icon){ ic.innerHTML = svg(state.selectedField.icon); } }catch(e){}
  document.getElementById('setup-std-options').style.display = isReview ? 'none' : '';
  { const rb = document.getElementById('setup-realset-block'); const canSet = canRealSet(fieldId); if(rb) rb.style.display = canSet ? '' : 'none'; if(!canSet) state.realSet = false; applyRealSetUI(); }
  state.interviewStyle = 'dialog';
  const reviewNote = document.getElementById('review-setup-note');
  reviewNote.style.display = isReview ? '' : 'none';
  if(isReview){
    reviewNote.textContent = `${state.reviewLabel || '점수가 낮았던 질문'} ${state.reviewQuestions.length}개로 복습 면접을 진행합니다. 리허설 후 라이브 면접에서 채점되고, 결과는 "복습 모드"로 기록돼요.`;
  }
  state.reviewLabel = null;
  { const rc = document.getElementById('setup-reco'); if(rc) rc.hidden = isReview; }
  document.getElementById('modal-setup').classList.add('active');
  if(state.flEmbed) document.getElementById('modal-setup').classList.add('fl-embed');   // 2026-11-12 새 준비 화면 3단계: 창은 숨기고 장치 칸만 빌려 씀
  try{ SetupFlow.paint(); }catch(e){ console.warn('[준비 창 흐름]', e); }
  updateDifficultyNote();
  renderVoiceSelect(); renderPrimaryVoice();
  { const vp = document.getElementById('voice-primary'); if(vp) vp.style.display = isAdmin ? '' : 'none'; }   // 면접관 목소리 정보는 관리자에게만 (2026-10-08)
  document.getElementById('resume-file').value = '';
  document.getElementById('resume-drop-label').textContent = '파일을 끌어다 놓거나 눌러서 올려 주세요 (PDF·한글·워드·사진)';
  const statusEl = document.getElementById('resume-status');
  statusEl.style.display='none'; statusEl.className='resume-status'; statusEl.textContent='';
  syncResumeCard(); updateSetupSummary(); setCamPill('확인 중','');
  startMicLevelAnim();
  loadSavedResume();
  const camChk = document.getElementById('switch-cam'); if(camChk && camChk.checked) startCamPreview(); else setCamPill('꺼짐','');
  if(state.flEmbed){ try{ StartFlow.devMount(); }catch(e){ console.warn('[장치 점검 칸]', e); } }
}
function closeSetup(){
  stopSpeaking();
  const m = document.getElementById('modal-setup'), emb = m.classList.contains('fl-embed');
  m.classList.remove('active');
  stopMicLevelAnim(); stopCamPreview();
  if(emb || state.flEmbed){ m.classList.remove('fl-embed'); state.flEmbed = false; try{ StartFlow.devRestore(); }catch(e){ console.warn(e); } }   // 2026-11-12 빌려 간 장치 칸을 제자리로
  if(StartFlow._entering){ StartFlow._entering = false; StartFlow.close(); }   // 면접장에 들어가면 준비 화면도 닫음
}
/* ---- 휴대폰 소리 안정화 (2026-10-12) ----
   문제: 휴대폰에서 마이크를 쓴 뒤 면접관 음성이 0처럼 작아지거나 끊김.
   원인: ① 안드로이드는 에코 제거를 켠 마이크가 열려 있으면 "통화 모드"로 바뀌어 미디어 볼륨 대신 통화 볼륨으로 재생
         ② 아이폰은 마이크를 쓰면 오디오 세션이 녹음 모드로 바뀌고, 음성을 WebAudio로 돌리면 세션이 끊길 때 무음이 됨
         ③ 시작 버튼을 누른 뒤 몇 초 뒤에 새 오디오를 재생하면 자동재생 제한에 걸릴 수 있음
   해결: 휴대폰은 마이크를 에코 제거 없이 열고, 말하기 직전에 남은 마이크를 모두 닫고, 오디오 세션을 재생 모드로 돌리고,
         시작 버튼을 누를 때 재생기를 한 번 "깨워 둔" 같은 오디오 요소를 계속 다시 씀. 입 모양은 휴대폰에서 시간 기준으로. */
const MobileAudio = {
  isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent || '')),
  isIOS: /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent || '')),
  el: null, streams: new Set(), unlocked: false,
  SILENT: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=',
  /** 사용자가 버튼을 누른 그 순간에 부름: 재생기·음성합성·오디오 세션을 미리 깨워 둠 */
  unlock(){
    try{
      if(!this.el){ this.el = new Audio(); this.el.setAttribute('playsinline', ''); this.el.preload = 'auto'; }
      this.session('playback');
      const a = this.el; a.muted = false; a.volume = 1; a.src = this.SILENT;
      const pr = a.play(); if(pr && pr.then) pr.then(()=>{ this.unlocked = true; }).catch(()=>{});
    }catch(_){}
    try{ if(typeof Persona !== 'undefined' && Persona.ctx && Persona.ctx.state !== 'running') Persona.ctx.resume().catch(()=>{}); }catch(_){}
    try{ if('speechSynthesis' in window && this.isMobile){ const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ko-KR'; window.speechSynthesis.speak(u); } }catch(_){}
  },
  /** 면접관 음성용 오디오 요소 (휴대폰은 깨워 둔 같은 요소를 계속 사용) */
  element(src){
    if(this.isMobile){
      if(!this.el){ this.el = new Audio(); this.el.setAttribute('playsinline', ''); }
      const a = this.el; try{ a.pause(); }catch(_){} a.onended = null; a.onerror = null; a.muted = false; a.volume = 1; a.src = src; return a;
    }
    const a = new Audio(src); a.setAttribute('playsinline', ''); return a;
  },
  /** iOS 17+ 오디오 세션 종류 (지원하지 않으면 무시) */
  session(type){ try{ if(navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; }catch(_){} },
  track(stream){ if(stream) this.streams.add(stream); return stream; },
  /** 말하기 직전: 듣는 중이 아닌 마이크를 모두 닫아 통화 모드에서 빠져나옴 */
  beforeSpeak(){
    this.session('playback');
    if(!this.isMobile) return;   // PC는 마이크를 계속 열어 둠 (한 번 받은 권한을 화면이 바뀌어도 유지) — 2026-10-14
    const keep = (typeof StenoListener !== 'undefined' && StenoListener.active) ? StenoListener.stream : null;
    try{ if(typeof rhMeter !== 'undefined' && rhMeter.stream && rhMeter.stream !== keep) stopRehearsalMeter(); }catch(_){}
    try{ if(typeof MicStream !== 'undefined' && MicStream.stream && MicStream.stream !== keep) MicStream.close(); }catch(_){}
    this.streams.forEach(st=>{ if(st === keep) return;
      try{ st.getTracks().forEach(t=>{ if(t.readyState !== 'ended') t.stop(); }); }catch(_){} this.streams.delete(st); });
  },
  /** 휴대폰은 에코 제거·잡음 제거를 끈 채로 마이크를 엶 (통화 모드 방지) */
  constraints(base){
    const b = Object.assign({}, base || {});
    if(this.isMobile){ b.echoCancellation = false; b.noiseSuppression = false; b.autoGainControl = true; }   // 2026-10-14: 멀리서 말해도 음량이 보정되도록 AGC는 켬
    return b;
  },
};
/* ---- 장치 선택 (2026-10-07): 면접 준비 창에서 고른 마이크·카메라를 면접 전체에 사용 ----
   브라우저에 "고른 장치 id"만 기억(개인정보 아님). 고른 장치가 빠지면 자동으로 기본 장치로 돌아감 */
const DevicePref = {
  mic: (()=>{ try{ return localStorage.getItem('steno.micId') || ''; }catch(_){ return ''; } })(),
  cam: (()=>{ try{ return localStorage.getItem('steno.camId') || ''; }catch(_){ return ''; } })(),
  set(kind, id){ id = (id==='default') ? '' : (id||''); this[kind] = id; try{ if(id) localStorage.setItem('steno.'+kind+'Id', id); else localStorage.removeItem('steno.'+kind+'Id'); }catch(_){} },
  async audio(base){
    const b = MobileAudio.constraints(base);
    if(MobileAudio.isMobile) MobileAudio.session('play-and-record');
    return MobileAudio.track(await this._audio(b));
  },
  async _audio(b){
    if(this.mic){ try{ return await navigator.mediaDevices.getUserMedia({ audio: Object.assign({}, b, { deviceId:{ exact:this.mic } }) }); }
      catch(e){ if(e && (e.name==='OverconstrainedError' || e.name==='NotFoundError')){ console.warn('[장치] 고른 마이크가 없어 기본 마이크로', e); this.set('mic',''); } else throw e; } }
    return await navigator.mediaDevices.getUserMedia({ audio: Object.keys(b).length ? b : true });
  },
  async video(base){
    const b = Object.assign({}, base||{});
    if(this.cam){ const c = Object.assign({}, b, { deviceId:{ exact:this.cam } }); delete c.facingMode;
      try{ return await navigator.mediaDevices.getUserMedia({ video:c, audio:false }); }
      catch(e){ if(e && (e.name==='OverconstrainedError' || e.name==='NotFoundError')){ console.warn('[장치] 고른 카메라가 없어 기본 카메라로', e); this.set('cam',''); } else throw e; } }
    return await navigator.mediaDevices.getUserMedia({ video:b, audio:false });
  },
};
/* ---- 공용 마이크 스트림 (2026-10-14 마이크 버그 수정) ----
   문제: 준비창·리허설·라이브가 각각 마이크를 열고 닫아, "이번만 허용"을 고른 크롬에서는 다음 화면에서 권한이 풀리고,
         음성 인식(SpeechRecognition)은 별도로 마이크를 또 열어 휴대폰·일부 PC에서 "듣는 중"만 뜨고 글자가 안 나옴.
   해결: 면접 화면에 있는 동안 스트림 하나를 계속 열어 두고(PC), 음량 측정·녹음·음성 인식이 모두 이 스트림을 같이 씀.
         크롬 138+는 음성 인식을 이 스트림의 트랙으로 시작(start(track)) → 권한을 다시 묻지 않고, 고른 마이크 그대로 들음. */
const SR_TRACK_OK = (()=>{ try{ const SR = window.SpeechRecognition || window.webkitSpeechRecognition; return !!SR && ('processLocally' in SR.prototype); }catch(_){ return false; } })();
const MicStream = {
  stream:null, _p:null, users:new Set(), hold:false, _closeT:null, _warned:false,
  /** PC는 한 번 허용된 마이크를 로그아웃·탭 닫기까지 계속 열어 둠 ("이번만 허용"을 골라도 화면이 바뀌거나 다른 탭을 봐도 풀리지 않음). 휴대폰은 소리 재생 문제로 말하기 전마다 닫음 */
  get persistent(){ return !MobileAudio.isMobile && typeof state !== 'undefined' && !!(state && state.currentUser); },
  live(){ return !!(this.stream && this.stream.getAudioTracks().some(t=>t.readyState === 'live')); },
  track(){ return (this.stream && this.stream.getAudioTracks().find(t=>t.readyState === 'live')) || null; },
  async get(who){
    if(this._closeT){ clearTimeout(this._closeT); this._closeT = null; }
    if(this.live()){ this.users.add(who); return this.stream; }
    if(!this._p){
      const gen = (this._gen = (this._gen||0) + 1);
      this._p = DevicePref.audio({echoCancellation:true, noiseSuppression:true, autoGainControl:true}).then(st=>{
        if(gen !== this._gen){ try{ st.getTracks().forEach(t=>t.stop()); MobileAudio.streams.delete(st); }catch(_){} throw new Error('closed'); }   // 기다리는 사이 close()됨
        this._p = null; this.stream = st; this._warned = false;
        st.getAudioTracks().forEach(t=>{ t.addEventListener('ended', ()=>this._onEnded(st)); });
        return st;
      }, e=>{ if(gen === this._gen) this._p = null; throw e; });
    }
    const st = await this._p; this.users.add(who); return st;
  },
  release(who){
    this.users.delete(who);
    if(this.users.size || this.hold || this.persistent) return;
    if(this._closeT) clearTimeout(this._closeT);
    this._closeT = setTimeout(()=>{ this._closeT = null; if(!this.users.size && !this.hold) this.close(); }, 1500);   // 화면 전환 사이 잠깐은 열어 둠
  },
  setHold(v){ this.hold = !!v; if(!this.hold && !this.users.size && !this.persistent) this.close(); },
  close(){
    if(this._closeT){ clearTimeout(this._closeT); this._closeT = null; }
    this._gen = (this._gen||0) + 1; this._p = null;   // 진행 중인 get()은 결과를 버림
    const st = this.stream; this.stream = null; this.users.clear();
    if(st){ try{ st.getTracks().forEach(t=>{ if(t.readyState !== 'ended') t.stop(); }); }catch(_){} try{ MobileAudio.streams.delete(st); }catch(_){} }
  },
  /** 권한이 중간에 풀리거나(이번만 허용) 장치가 빠지면 트랙이 끝남 → 다음 get()에서 다시 엶 */
  _onEnded(st){
    if(this.stream !== st) return;
    if(!this.stream.getAudioTracks().some(t=>t.readyState === 'live')){
      this.stream = null; try{ MobileAudio.streams.delete(st); }catch(_){}
      try{ if(typeof rhMeter !== 'undefined' && rhMeter.stream === st) stopRehearsalMeter(); }catch(_){}
      try{ if(typeof micCheck !== 'undefined' && micCheck.stream === st && document.getElementById('modal-setup').classList.contains('active')) setTimeout(()=>startMicLevelAnim(), 300); }catch(_){}
      if(this.hold && !this._warned){
        this._warned = true;
        try{ Feedback.auto('마이크', '면접 도중 마이크 스트림이 끊김 (권한 만료 또는 장치 분리)'); }catch(_){}
        try{ showToast('마이크 연결이 끊겼어요. 권한을 "이번만 허용"으로 골랐다면 화면이 바뀔 때 풀릴 수 있어요. 다시 물어보면 "사이트 방문 시 허용"을 눌러 주세요.', 'warn'); }catch(_){}
      }
    }
  },
};
async function refreshDeviceSelects(activeMicId, activeCamId){
  if(!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  let list = []; try{ list = await navigator.mediaDevices.enumerateDevices(); }catch(_){ return; }
  const fill = (selId, kind, activeId, prefId, emptyText)=>{
    const sel = document.getElementById(selId); if(!sel) return;
    const devs = list.filter(d=>d.kind===kind && d.deviceId !== 'communications');
    if(!devs.length){ sel.innerHTML = `<option value="">${emptyText}</option>`; sel.disabled = true; return; }
    const named = devs.some(d=>d.label);
    if(!named){ sel.innerHTML = '<option value="">권한을 허용하면 목록이 보여요</option>'; sel.disabled = true; return; }
    let n = 0;
    sel.innerHTML = devs.map(d=>{
      const lbl = d.deviceId==='default' ? (d.label ? d.label.replace(/^(기본값|Default)\s*-\s*/i, '기본 · ') : '기본 장치') : (d.label || ((kind==='audioinput'?'마이크 ':'카메라 ')+(++n)));
      return `<option value="${escapeHtml(d.deviceId)}">${escapeHtml(lbl)}</option>`;
    }).join('');
    sel.disabled = false;
    const want = prefId || activeId || (devs.find(d=>d.deviceId==='default') || devs[0]).deviceId;
    if([...sel.options].some(o=>o.value===want)) sel.value = want;
  };
  fill('setup-mic-select', 'audioinput', activeMicId, DevicePref.mic, '마이크를 찾지 못했어요');
  fill('setup-cam-select', 'videoinput', activeCamId, DevicePref.cam, '카메라를 찾지 못했어요');
  const note = document.getElementById('setup-mic-note'); if(note){ note.hidden = !DevicePref.mic; if(SR_TRACK_OK) note.textContent = '기본이 아닌 마이크를 골랐어요. 음성 인식도 이 마이크로 들어요.'; }
}
function onMicDeviceChange(id){ DevicePref.set('mic', id); const note = document.getElementById('setup-mic-note'); if(note) note.hidden = !DevicePref.mic; try{ MicStream.close(); }catch(_){} startMicLevelAnim(); }
function onCamDeviceChange(id){ DevicePref.set('cam', id); const chk = document.getElementById('switch-cam'); if(chk && chk.checked) startCamPreview(); }
if(navigator.mediaDevices && navigator.mediaDevices.addEventListener){
  navigator.mediaDevices.addEventListener('devicechange', ()=>{ const m = document.getElementById('modal-setup'); if(m && m.classList.contains('active')){ refreshDeviceSelects(); try{ const chk = document.getElementById('switch-cam'); if(chk && chk.checked && !setupCam.stream) startCamPreview(); }catch(_){} } });   // 2026-12-09 끊긴 카메라를 다시 꽂으면 미리보기를 다시 켬
}
/* ---- 면접 준비 창 v3: 카메라 미리보기 · 요약 줄 · 서류 카드 ---- */
let setupCam = { stream:null };
function setCamPill(text, kind){ const el = document.getElementById('setup-cam-pill'); if(el){ el.textContent = text; el.className = 'dev-pill' + (kind ? ' '+kind : ''); } const ms = document.getElementById('setup-ms-device'); if(ms && kind==='err'){ /* 마이크 상태가 우선 */ } }
async function startCamPreview(){
  stopCamPreview(); const my = startCamPreview._n = (startCamPreview._n || 0) + 1;   // 2026-12-09 켜는 1초 안에 '카메라 사용'을 껐다 켜거나 카메라를 바꾸면 앞에서 연 카메라가 꺼지지 않고 남아(불이 계속 켜짐) — 켤 때마다 번호, 늦게 온 앞 것은 끔
  const box = document.getElementById('setup-cam-preview'), v = document.getElementById('setup-cam-video'), msg = document.getElementById('setup-cam-msg');
  if(!box) return; box.classList.remove('on','off');
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ if(msg) msg.textContent = '이 브라우저는 카메라 미리보기를 지원하지 않아요'; box.classList.add('off'); setCamPill('지원 안 됨','warn'); return; }
  if(msg) msg.textContent = '카메라 여는 중…';
  try{
    const stream = await DevicePref.video({ width:{ideal:640}, height:{ideal:360}, facingMode:'user' });
    const chk = document.getElementById('switch-cam');
    if(my !== startCamPreview._n || !chk || !chk.checked || !document.getElementById('modal-setup').classList.contains('active')){ stream.getTracks().forEach(t=>t.stop()); return; }
    setupCam.stream = stream; v.srcObject = stream; box.classList.add('on'); setCamPill('연결됨','ok');
    // 2026-12-09 장치 점검 중 웹캠을 뽑으면 화면은 멈췄는데 '연결됨'이 그대로이던 것 → 끊겼다고 알림 (다시 꽂으면 아래 devicechange가 다시 켬)
    try{ const vt = stream.getVideoTracks()[0]; if(vt) vt.addEventListener('ended', ()=>{ if(setupCam.stream !== stream) return; setupCam.stream = null; box.classList.remove('on'); box.classList.add('off'); if(msg) msg.textContent = '카메라 연결이 끊겼어요. 다시 꽂거나 다른 카메라를 골라 주세요'; setCamPill('끊김','err'); }); }catch(_){}
    { const tr = stream.getVideoTracks()[0]; const st = tr && tr.getSettings ? tr.getSettings() : {}; refreshDeviceSelects(null, st.deviceId); }
  }catch(err){
    console.warn('[카메라 미리보기 실패]', err);
    const name = err && err.name || '';
    if(name==='NotAllowedError'){ try{ MicGuard.lastCamErr = err; }catch(_){} if(msg){ msg.innerHTML = '카메라가 막혀 있어요 · <a href="javascript:void(0)" onclick="MicGuard.open(\'setup\', \'cam\')" style="text-decoration:underline;color:#fff;font-weight:700;">푸는 방법 보기</a><br><small>면접은 카메라 없이도 진행돼요</small>'; } box.classList.add('off'); setCamPill('차단됨','warn'); try{ if(!MicGuard.camShown){ MicGuard.camShown = true; MicGuard.open('setup', 'cam', err); } }catch(_){} return; }
    if(msg) msg.textContent = name==='NotAllowedError' ? '카메라 권한이 차단되어 있어요 · 면접은 카메라 없이도 진행돼요' : name==='NotFoundError' ? '연결된 카메라가 없어요 · 면접은 카메라 없이도 진행돼요' : '카메라를 열지 못했어요 · 면접은 카메라 없이도 진행돼요';
    box.classList.add('off'); setCamPill('확인 필요','warn');
  }
}
function stopCamPreview(){ startCamPreview._n = (startCamPreview._n || 0) + 1; if(setupCam.stream){ setupCam.stream.getTracks().forEach(t=>t.stop()); setupCam.stream = null; } const v = document.getElementById('setup-cam-video'); if(v) v.srcObject = null; const box = document.getElementById('setup-cam-preview'); if(box) box.classList.remove('on'); }
function onSetupCamToggle(on){ state.camPref = !!on; { const row = document.getElementById('setup-cam-select-row'); if(row) row.style.display = on ? '' : 'none'; } if(on) startCamPreview(); else { stopCamPreview(); const box = document.getElementById('setup-cam-preview'), msg = document.getElementById('setup-cam-msg'); if(box) box.classList.add('off'); if(msg) msg.textContent = '카메라를 끄고 면접을 진행해요'; setCamPill('꺼짐',''); } updateSetupSummary(); }
function updateSetupSummary(){
  const el = document.getElementById('setup-summary'); if(!el) return;
  const isReview = state.selectedField && state.selectedField.id === 'review';
  const pr = {soft:'부드럽게', normal:'보통', hard:'압박'}[state.dialogPressure||'normal'] || '보통';
  const fu = (state.dialogFollowups===0) ? '꼬리질문 없음' : `꼬리질문 최대 ${state.dialogFollowups||3}개`;
  const cam = (document.getElementById('switch-cam')||{}).checked ? '카메라 켬' : '카메라 끔';
  const hasResume = (state.customQuestions && state.customQuestions.length) || !!state.cvText;
  const realSet = !isReview && state.realSet && state.selectedField && canRealSet(state.selectedField.id);
  const parts = isReview ? [`복습 질문 ${state.questionCount||0}개`] : realSet ? [`${curRealSetName()} 7문항 · 15분`, fu] : [`기본 질문 ${state.questionCount||5}개`, fu, `난이도 ${state.difficulty||'중'}`];
  parts.push(`진행 방식 ${pr}`, cam); if(state.timedMode==='real' && !realSet) parts.push('실전 시간 제한'); if(hasResume) parts.push('서류 반영');
  el.textContent = parts.join(' · ');
  const ms = document.getElementById('setup-ms-config'); if(ms) ms.textContent = isReview ? `복습 ${state.questionCount||0}개` : realSet ? '실전 세트' : `질문 ${state.questionCount||5}개`;
  try{ syncRealSetDocStep(); }catch(e){}
}
const RESUME_DROP_DEFAULT = '파일을 끌어다 놓거나 눌러서 올려 주세요 (PDF·한글·워드·사진)';
function syncResumeCard(){
  const label = (document.getElementById('resume-drop-label')||{}).textContent || '';
  const st = document.getElementById('resume-status'), card = document.getElementById('resume-card'), drop = document.getElementById('resume-drop');
  if(!card || !drop) return;
  const has = label && label !== RESUME_DROP_DEFAULT;
  card.style.display = has ? '' : 'none'; drop.style.display = has ? 'none' : '';
  const ms = document.getElementById('setup-ms-resume'); if(ms){ const any = has || !!state.cvText; ms.textContent = any ? '첨부됨' : '선택'; ms.className = any ? 'ok' : ''; }
  if(has){
    const ok = st && st.classList.contains('ok'), warn = st && st.classList.contains('warn');
    document.getElementById('resume-card-name').textContent = label;
    document.getElementById('resume-card-meta').textContent = state.resumeFileSize ? (state.resumeFileSize >= 1048576 ? (state.resumeFileSize/1048576).toFixed(1)+'MB' : Math.round(state.resumeFileSize/1024)+'KB') : '계정에 저장된 서류';
    const badge = document.getElementById('resume-card-badge'); badge.textContent = ok ? '✓ 맞춤 질문에 활용 준비됨' : warn ? '일반 질문으로 대체' : '분석 중…'; badge.className = 'rc-badge' + (ok ? ' ok' : warn ? ' warn' : '');
  }
  updateSetupSummary();
}
async function removeResume(){ await deleteSavedResume(); state.resumeFileSize = 0; syncResumeCard(); }

/* ---------------- 자기소개서 · 이력서 분석 (맞춤형 질문 생성, 데모 목업) ---------------- */
/* 2026-10-22v: PDF 읽기 부품은 서류를 올릴 때만 받음 (첫 화면이 가벼워짐). cdnjs → jsdelivr 순서, 파일이 바뀌었으면 쓰지 않음 */
const PdfLib = {
  p:null,
  INT:'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e',
  SRC:[['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'],
       ['https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js']],
  load(){
    if(typeof pdfjsLib !== 'undefined') return Promise.resolve(true);
    if(this.p) return this.p;
    this.p = (async()=>{
      for(const [lib, worker] of this.SRC){
        const ok = await new Promise(res=>{
          let done = false; const fin = v=>{ if(!done){ done = true; res(v); } };
          const sc = document.createElement('script'); sc.src = lib; sc.integrity = this.INT; sc.crossOrigin = 'anonymous';
          sc.onload = ()=>fin(typeof pdfjsLib !== 'undefined'); sc.onerror = ()=>{ try{ sc.remove(); }catch(_){} fin(false); };
          document.head.appendChild(sc); setTimeout(()=>fin(typeof pdfjsLib !== 'undefined'), 20000);
        });
        if(ok){ try{ pdfjsLib.GlobalWorkerOptions.workerSrc = worker; }catch(_){} return true; }
      }
      this.p = null; return false;
    })();
    return this.p;
  },
};
const RESUME_KEYWORDS = ['국회','의회','법원','검찰','한글속기','자격증','인턴','아르바이트','봉사',
  '동아리','팀장','팀원','전공','컴퓨터활용능력','워드프로세서','논문','프로젝트','공모전','대외활동','수상'];

async function handleResumeUpload(event){
  const file = event.target.files[0];
  if(!file) return;
  processResumeFile(file);
}
function handleResumeDragOver(event){
  event.preventDefault();
  document.getElementById('resume-drop').classList.add('dragover');
}
function handleResumeDragLeave(event){
  event.preventDefault();
  document.getElementById('resume-drop').classList.remove('dragover');
}
function handleResumeDrop(event){
  event.preventDefault();
  document.getElementById('resume-drop').classList.remove('dragover');
  const file = event.dataTransfer.files && event.dataTransfer.files[0];
  if(!file) return;
  document.getElementById('resume-file').value = '';
  processResumeFile(file);
}
async function processResumeFile(file){ state.resumeFileSize = file ? file.size : 0; try{ await processResumeFileInner(file); } finally { syncResumeCard(); } }
async function processResumeFileInner(file){
  const statusEl = document.getElementById('resume-status');
  setTimeout(syncResumeCard, 0);
  document.getElementById('resume-drop-label').textContent = file.name;
  statusEl.style.display=''; statusEl.className='resume-status';
  statusEl.textContent = '자기소개서를 분석해 맞춤형 질문을 준비하는 중입니다…';

  if(!DocText.ok(file.name)){
    statusEl.className='resume-status warn';
    statusEl.textContent = `'${file.name}'은 읽을 수 없는 형식이에요. ${DocText.LABEL} 파일로 올려 주세요.`;
    return;
  }
  const uid0 = state.currentUser && state.currentUser.id;
  try{
    const text = await DocText.extract(file, m=>{ statusEl.textContent = m; });
    if((state.currentUser && state.currentUser.id) !== uid0) return;   // 2026-12-09 읽는 사이 다른 계정으로 바뀌면 앞 사람 서류를 새 계정에 넣지 않음
    state.resumeName = file.name;
    state.resumeFull = DocQ.clean(text || ''); state.resumeText = state.resumeFull.slice(0, 2000);
    refreshDocQuestions();
    if(state.customQuestions.length && state.customQuestions[0].src){
      statusEl.className='resume-status ok';
      statusEl.textContent = `분석 완료: ${file.name}에 실제로 적힌 문장·경력으로 맞춤형 질문 ${state.customQuestions.length}개가 면접 중간에 포함됩니다.`;
    }else{
      statusEl.className='resume-status warn';
      statusEl.textContent = '문서에서 경험·경력 문장을 찾지 못해 일반 자기소개서 질문 1개를 추가했습니다.';
    }
    // 추출한 텍스트를 계정에 저장 → 다음 면접부터 자동으로 불러옵니다
    const saved = await saveResumeText(file.name, text);
    if(saved) statusEl.textContent += ' 이 자기소개서는 계정에 저장되어 다음 면접에도 자동으로 사용돼요.';
  }catch(err){
    statusEl.className='resume-status warn';
    statusEl.textContent = (err && err.friendly ? err.message : '파일 내용을 읽지 못했어요.') + ' 서류 없이도 면접은 할 수 있어요.';
    state.customQuestions = [];
  }
}
async function extractPdfText(file){
  if(!(await PdfLib.load())) throw new Error('PDF 분석 라이브러리를 불러오지 못했습니다');
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({data: buf}).promise;
  let text = '';
  for(let p=1; p<=pdf.numPages; p++){
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    // 글자 조각 사이 실제 간격을 보고 띄어쓰기·줄바꿈을 정함 (예전엔 조각마다 공백을 넣어 "1   급"처럼 깨졌음)
    let lastY = null, lastEnd = null, line = '';
    const lines = [];
    content.items.forEach(it=>{
      const str = it.str || ''; const tr = it.transform || [1,0,0,1,0,0];
      const x = tr[4], y = tr[5], h = Math.abs(tr[3]) || Math.abs(tr[0]) || 10;
      if(lastY !== null && Math.abs(y - lastY) > h * 0.5){ lines.push(line); line = ''; lastEnd = null; }
      if(str){
        if(line && lastEnd !== null){ const gap = x - lastEnd; if(gap > h * 0.18 && !/\s$/.test(line) && !/^\s/.test(str)) line += ' '; }
        line += str;
        lastEnd = x + (it.width || 0);
      }
      if(it.hasEOL){ lines.push(line); line = ''; lastEnd = null; lastY = null; } else lastY = y;
    });
    if(line) lines.push(line);
    text += lines.join('\n') + '\n';
  }
  return DocQ.clean(text);
}

/* 2026-11-03b 서류 읽기 (DocText): PDF(글자 PDF + 스캔 PDF), 한글(HWP·HWPX), 워드(DOCX·DOC), 사진(JPG·PNG).
 * 읽는 부품(압축 풀기·글자 인식)은 그 파일을 올릴 때만 받음. HWP·DOC는 OLE 복합 문서를 직접 읽음.
 * 글자 인식(스캔 PDF·사진)은 tesseract.js 한국어 모델로 브라우저 안에서 처리 (파일을 밖으로 보내지 않음) */
const DocText = {
  EXT: /\.(pdf|hwp|hwpx|docx|doc|jpe?g|png|webp)$/i,
  ACCEPT: '.pdf,.hwp,.hwpx,.docx,.doc,.jpg,.jpeg,.png,.webp',
  LABEL: 'PDF·한글(HWP)·워드·사진',
  ok(name){ return this.EXT.test(String(name || '')); },
  kind(name){ const m = String(name || '').toLowerCase().match(/\.([a-z]+)$/); return m ? m[1].replace('jpeg', 'jpg') : ''; },
  fail(msg){ const e = new Error(msg); e.friendly = true; return e; },
  korLen(t){ return (String(t || '').match(/[가-힣]/g) || []).length; },
  _js:{},
  script(src, integrity, test){
    if(test()) return Promise.resolve(true);
    if(this._js[src]) return this._js[src];
    return this._js[src] = new Promise(res=>{
      let done = false; const fin = v=>{ if(!done){ done = true; if(!v) delete this._js[src]; res(v); } };
      const sc = document.createElement('script'); sc.src = src; if(integrity){ sc.integrity = integrity; sc.crossOrigin = 'anonymous'; }
      sc.onload = ()=>fin(test()); sc.onerror = ()=>{ try{ sc.remove(); }catch(_){} fin(false); };
      document.head.appendChild(sc); setTimeout(()=>fin(test()), 30000);
    });
  },
  /** 파일 → 글자 (DocQ.clean까지). say(문장)으로 진행 상황을 알림. 못 읽으면 이유가 담긴 Error */
  async extract(file, say){
    say = say || (()=>{});
    if(!file) throw this.fail('파일이 없어요.');
    if(!this.ok(file.name)) throw this.fail(`${this.LABEL} 파일만 읽을 수 있어요.`);
    if(file.size > 20 * 1024 * 1024) throw this.fail('파일이 너무 커요. 20MB 이하로 올려 주세요.');
    const k = this.kind(file.name);
    let text = ''; this.lastOcr = false;   // 2026-11-17 사진 속 글자를 읽었는지(스캔본) — 리포트 읽기에서 주의 안내에 씀
    try{
      if(k === 'pdf'){
        say('파일을 읽는 중이에요…');
        text = await extractPdfText(file);
        if(this.korLen(text) < 40){ say('글자를 고를 수 없는 스캔 PDF예요. 사진 속 글자를 읽는 중이에요 (처음 한 번은 20~40초 걸려요)…'); text = await this.ocrPdf(file, say); this.lastOcr = true; }
      }else if(k === 'docx'){ say('워드 파일을 읽는 중이에요…'); text = await this.docx(file); }
      else if(k === 'hwpx'){ say('한글 파일을 읽는 중이에요…'); text = await this.hwpx(file); }
      else if(k === 'hwp'){ say('한글 파일을 읽는 중이에요…'); text = await this.hwp(file); }
      else if(k === 'doc'){ say('워드 파일을 읽는 중이에요…'); text = await this.doc(file); }
      else { say('사진 속 글자를 읽는 중이에요 (처음 한 번은 20~40초 걸려요)…'); text = await this.ocr([file], say); this.lastOcr = true; }
    }catch(e){
      if(e && e.friendly) throw e;
      console.warn('[서류 읽기]', k, e);
      throw this.fail(k === 'pdf' ? 'PDF 내용을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요.' : '파일 내용을 읽지 못했어요. 그 프로그램에서 PDF로 저장해 올려 주세요.');
    }
    text = DocQ.clean(String(text || '').replace(/ /g, ' '));
    if(this.korLen(text) < 20) throw this.fail('파일에서 글자를 거의 읽지 못했어요. 글자가 또렷한 파일로 다시 올려 주세요.');
    return text;
  },
  ent(t){ return String(t).replace(/&#x([0-9a-f]+);/gi, (m, h)=>String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d)=>String.fromCodePoint(+d))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); },
  async zip(){
    const I = 'sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG';
    for(const u of ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'])
      if(await this.script(u, I, ()=>typeof JSZip !== 'undefined')) return JSZip;
    throw this.fail('한글·워드 파일을 읽는 부품을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
  },
  /** DOCX: word/document.xml의 문단(w:p)·글자(w:t) */
  async docx(file){
    const Z = await this.zip(); const z = await Z.loadAsync(await file.arrayBuffer());
    const f = z.file('word/document.xml'); if(!f) throw this.fail('워드 문서 형식이 아니에요.');
    const xml = await f.async('string'); let out = '';
    const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<\/w:p>|<w:tab\/>|<w:br\/>|<w:cr\/>/g; let m;
    while((m = re.exec(xml))){ if(m[1] !== undefined) out += this.ent(m[1]); else out += m[0] === '<w:tab/>' ? ' ' : '\n'; }
    return out;
  },
  /** HWPX: Contents/section*.xml의 문단(hp:p)·글자(hp:t) */
  async hwpx(file){
    const Z = await this.zip(); const z = await Z.loadAsync(await file.arrayBuffer());
    const names = Object.keys(z.files).filter(n=>/^Contents\/section\d+\.xml$/i.test(n)).sort((a, b)=>+a.match(/(\d+)\.xml$/i)[1] - +b.match(/(\d+)\.xml$/i)[1]);
    if(!names.length) throw this.fail('한글(HWPX) 문서 형식이 아니에요.');
    let out = '';
    for(const n of names){
      const xml = await z.file(n).async('string');
      const re = /<hp:t(?:\s[^>]*)?\/>|<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>|<\/hp:p>/g; let m;
      while((m = re.exec(xml))){ if(m[0].startsWith('</')) out += '\n'; else if(m[1]) out += this.ent(m[1].replace(/<hp:lineBreak\s*\/>/g, '\n').replace(/<[^>]+>/g, ' ')); }
      out += '\n';
    }
    return out;
  },
  /** OLE(복합 문서) 아주 작게 읽기: 경로 → 스트림 바이트 (HWP 5.x, Word 97~2003) */
  cfb(buf){
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    if(buf.byteLength < 512 || dv.getUint32(0, true) !== 0xE011CFD0) throw this.fail('파일 형식을 알아볼 수 없어요. 그 프로그램에서 PDF로 저장해 올려 주세요.');
    const END = 0xFFFFFFFA, ss = 1 << dv.getUint16(0x1E, true), mss = 1 << dv.getUint16(0x20, true);
    const nFat = dv.getUint32(0x2C, true), dir0 = dv.getUint32(0x30, true), cutoff = dv.getUint32(0x38, true), mf0 = dv.getUint32(0x3C, true);
    const sec = n=>(n + 1) * ss;
    const fatSecs = [];
    for(let i = 0; i < 109 && fatSecs.length < nFat; i++){ const v = dv.getUint32(0x4C + i * 4, true); if(v < END) fatSecs.push(v); }
    for(let d = dv.getUint32(0x44, true), g = 0; d < END && fatSecs.length < nFat && g < 10000; g++){
      const o = sec(d); for(let i = 0; i < ss / 4 - 1 && fatSecs.length < nFat; i++){ const v = dv.getUint32(o + i * 4, true); if(v < END) fatSecs.push(v); }
      d = dv.getUint32(o + ss - 4, true);
    }
    const fat = []; fatSecs.forEach(x=>{ const o = sec(x); for(let i = 0; i < ss / 4 && o + i * 4 + 4 <= buf.byteLength; i++) fat.push(dv.getUint32(o + i * 4, true)); });
    const chain = (start, tbl)=>{ const out = []; for(let n = start, g = 0; n < END && n < tbl.length && g < 1e6; g++){ out.push(n); n = tbl[n]; } return out; };
    const read = (start, size)=>{ const out = new Uint8Array(size); let p = 0;
      for(const x of chain(start, fat)){ const len = Math.min(ss, size - p); if(len <= 0) break; out.set(u8.subarray(sec(x), sec(x) + len), p); p += len; } return out; };
    const dc = chain(dir0, fat), dir = new Uint8Array(dc.length * ss); dc.forEach((x, i)=>dir.set(u8.subarray(sec(x), sec(x) + ss), i * ss));
    const ddv = new DataView(dir.buffer), ents = [];
    for(let o = 0; o + 128 <= dir.length; o += 128){
      const nl = ddv.getUint16(o + 0x40, true); let name = '';
      for(let i = 0; i < Math.min(31, Math.max(0, nl / 2 - 1)); i++) name += String.fromCharCode(ddv.getUint16(o + i * 2, true));
      ents.push({ name, type: dir[o + 0x42], l: ddv.getUint32(o + 0x44, true), r: ddv.getUint32(o + 0x48, true), c: ddv.getUint32(o + 0x4C, true), start: ddv.getUint32(o + 0x74, true), size: ddv.getUint32(o + 0x78, true) });
    }
    const root = ents[0]; if(!root) throw this.fail('파일 형식을 알아볼 수 없어요.');
    const mfat = []; if(mf0 < END) chain(mf0, fat).forEach(x=>{ const o = sec(x); for(let i = 0; i < ss / 4; i++) mfat.push(dv.getUint32(o + i * 4, true)); });
    const mini = root.size ? read(root.start, root.size) : new Uint8Array(0);
    const readMini = (start, size)=>{ const out = new Uint8Array(size); let p = 0;
      for(const x of chain(start, mfat)){ const len = Math.min(mss, size - p); if(len <= 0) break; out.set(mini.subarray(x * mss, x * mss + len), p); p += len; } return out; };
    const files = {}, seen = new Set();
    const walk = (i, path)=>{ if(i >= END || i >= ents.length || seen.has(i)) return; seen.add(i); const e = ents[i];
      walk(e.l, path); walk(e.r, path); if(e.type === 2) files[path + e.name] = e; else if(e.type === 1) walk(e.c, path + e.name + '/'); };
    walk(root.c, '');
    return { files, get(p){ const e = files[p]; if(!e) return null; return e.size < cutoff ? readMini(e.start, e.size) : read(e.start, e.size); } };
  },
  async inflateRaw(u8){
    if(typeof DecompressionStream !== 'undefined'){
      try{ return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }catch(_){}
    }
    const ok = await this.script('https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako_inflate.min.js', 'sha384-taEjHL+GUvC8IhXeCaTNUxz3O8ItsajGFLDFj4v/VJvM24HU36qP/6sRpuAGGfeT', ()=>typeof pako !== 'undefined');
    if(!ok) throw this.fail('한글 파일을 읽는 부품을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
    return pako.inflateRaw(u8);
  },
  /** HWP 5.x: FileHeader(압축·암호·배포용 여부) → BodyText/Section* 의 문단 글자(HWPTAG_PARA_TEXT = 67) */
  async hwp(file){
    const buf = await file.arrayBuffer();
    if(new Uint8Array(buf, 0, 4).every((b, i)=>b === [0x50, 0x4B, 0x03, 0x04][i])) return this.hwpx(file);   // 확장자만 hwp인 HWPX
    const c = this.cfb(buf), fh = c.get('FileHeader');
    if(!fh || !/HWP Document File/.test(String.fromCharCode(...fh.subarray(0, 17)))) throw this.fail('한글 문서 형식이 아니에요. 한글에서 PDF로 저장해 올려 주세요.');
    const prop = new DataView(fh.buffer, fh.byteOffset, fh.byteLength).getUint32(36, true);
    if(prop & 2) throw this.fail('암호가 걸린 한글 문서라 읽을 수 없어요. 암호를 풀거나 PDF로 저장해 올려 주세요.');
    if(prop & 4) throw this.fail('배포용(복사 막힘) 한글 문서라 읽을 수 없어요. 한글에서 PDF로 저장해 올려 주세요.');
    const names = Object.keys(c.files).filter(p=>/^BodyText\/Section\d+$/.test(p)).sort((a, b)=>+a.match(/\d+$/)[0] - +b.match(/\d+$/)[0]);
    if(!names.length) throw this.fail('한글 문서에서 본문을 찾지 못했어요.');
    const out = [];
    for(const n of names){ let d = c.get(n); if(prop & 1) d = await this.inflateRaw(d); out.push(this.hwpParas(d)); }
    return out.join('\n');
  },
  hwpParas(d){
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength), lines = []; let o = 0;
    const ONE = new Set([0, 10, 13, 24, 25, 26, 27, 28, 29, 30, 31]);   // 1글자짜리 제어 문자 (나머지 제어 문자는 8글자 = 16바이트)
    while(o + 4 <= d.length){
      const h = dv.getUint32(o, true); o += 4; const tag = h & 0x3FF; let size = (h >>> 20) & 0xFFF;
      if(size === 0xFFF){ if(o + 4 > d.length) break; size = dv.getUint32(o, true); o += 4; }
      if(o + size > d.length) break;
      if(tag === 67){ let t = '';
        for(let i = 0; i + 1 < size; ){ const ch = dv.getUint16(o + i, true);
          if(ch < 32){ if(ONE.has(ch)){ if(ch === 10 || ch === 13) t += '\n'; i += 2; } else { if(ch === 9) t += ' '; i += 16; } }
          else { t += String.fromCharCode(ch); i += 2; } }
        lines.push(t); }
      o += size;
    }
    return lines.join('\n');
  },
  /** Word 97~2003(.doc): WordDocument의 FIB → 표 스트림의 조각 표(piece table)로 본문 글자 */
  async doc(file){
    const c = this.cfb(await file.arrayBuffer()), wd = c.get('WordDocument');
    if(!wd) throw this.fail('워드 문서 형식이 아니에요. 워드에서 PDF나 DOCX로 저장해 올려 주세요.');
    const dv = new DataView(wd.buffer, wd.byteOffset, wd.byteLength);
    if(dv.getUint16(0, true) !== 0xA5EC) throw this.fail('워드 문서 형식이 아니에요.');
    const flags = dv.getUint16(0x0A, true);
    if(flags & 0x0100) throw this.fail('암호가 걸린 워드 문서라 읽을 수 없어요.');
    const tbl = c.get((flags & 0x0200) ? '1Table' : '0Table'); if(!tbl) throw this.fail('워드 문서 형식을 읽지 못했어요.');
    const tv = new DataView(tbl.buffer, tbl.byteOffset, tbl.byteLength);
    let o = dv.getUint32(0x01A2, true); const end = o + dv.getUint32(0x01A6, true);
    while(o < end && tbl[o] === 0x01) o += 3 + tv.getUint16(o + 1, true);
    if(tbl[o] !== 0x02) throw this.fail('워드 문서 형식을 읽지 못했어요.');
    const lcb = tv.getUint32(o + 1, true); o += 5; const n = Math.floor((lcb - 4) / 12); let t = '';
    for(let i = 0; i < n; i++){
      const cp0 = tv.getUint32(o + i * 4, true), cp1 = tv.getUint32(o + (i + 1) * 4, true), len = cp1 - cp0;
      let fc = tv.getUint32(o + (n + 1) * 4 + i * 8 + 2, true); const comp = !!(fc & 0x40000000); fc &= 0x3FFFFFFF;
      if(comp){ fc = fc / 2; for(let k = 0; k < len && fc + k < wd.length; k++) t += String.fromCharCode(wd[fc + k]); }
      else for(let k = 0; k < len && fc + k * 2 + 1 < wd.length; k++) t += String.fromCharCode(dv.getUint16(fc + k * 2, true));
    }
    return t.replace(/\x13[^\x14\x15]*\x14?/g, '').replace(/\x15/g, '').replace(/[\r\x07\x0b\x0c]/g, '\n').replace(/[\x00-\x08\x0e-\x1f]/g, ' ');
  },
  /** 글자 인식 (스캔 PDF·사진). 한국어 모델은 처음 한 번만 받음 (약 1.5MB) */
  async tess(){
    const ok = await this.script('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js', 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F', ()=>typeof Tesseract !== 'undefined');
    if(!ok) throw this.fail('사진 속 글자를 읽는 부품을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
    if(!this._w) this._w = Tesseract.createWorker('kor', 1, {
      workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js', corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
      langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/kor/4.0.0_best_int',
      logger: m=>{ if(m && m.status === 'recognizing text' && this._say) this._say(m.progress || 0); } }).catch(e=>{ this._w = null; throw e; });
    return this._w;
  },
  async ocr(srcs, say){
    const w = await this.tess(); let out = '';
    for(let i = 0; i < srcs.length; i++){
      this._say = p=>say(`사진 속 글자를 읽는 중이에요… ${srcs.length > 1 ? `${i + 1}/${srcs.length}쪽 ` : ''}${Math.round(p * 100)}%`);
      const r = await w.recognize(srcs[i]); out += (r && r.data ? r.data.text : '') + '\n';
    }
    this._say = null;
    // 한국어 인식 결과에서 낱글자 사이에 끼는 띄어쓰기 줄이기 (가 나 다 → 가나다)
    return out.replace(/([가-힣]) (?=[가-힣](?: [가-힣]){2,})/g, '$1').replace(/[|]/g, ' ');
  },
  async ocrPdf(file, say){
    if(!(await PdfLib.load())) throw this.fail('PDF 분석 부품을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, pages = [];
    for(let p = 1; p <= Math.min(pdf.numPages, 5); p++){
      const page = await pdf.getPage(p), vp = page.getViewport({ scale: 2 }), cv = document.createElement('canvas');
      cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
      await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; pages.push(cv);
    }
    return this.ocr(pages, say);
  },
};

/* ============================================================
 * 접속 기록 (activity_log) + 실시간 현황 (user_presence)
 *   logActivity(event, detail) : 로그인/로그아웃/면접 시작·종료 기록 (실패해도 조용히)
 *   setPresence(screen, extra) : 지금 어느 화면인지 저장 + 30초 heartbeat
 *   관리자 "접속 현황" 뷰: 15초마다 다시 읽기
 * ============================================================ */
/* ---------------- 의견·문제 보내기 + 오류 자동 기록 (feedback 표, step8_feedback.sql · 2026-10-01) ---------------- */
const Feedback = {
  disabled:false, sent:{}, autoCount:0, lastError:null,
  screenName(){ const s = document.querySelector('.screen.active'); return s ? s.id.replace('screen-','') : ''; },
  context(){
    const ua = navigator.userAgent || '';
    const ul = uaLabel(ua); const browser = ul.browser;   // 2026-10-28b 아이폰 크롬이 'Safari'로 적히던 것 고침
    const mobile = /Mobi|Android|iPhone|iPad/.test(ua);
    return { ver: (typeof APP_VERSION!=='undefined'?APP_VERSION:''), browser, device: ul.device, mobile, ua: ua.slice(0,200), width: window.innerWidth, field: state.selectedField ? state.selectedField.name : null, mode: state.interviewMode || null,
      lastError: this.lastError, url: location.href.split('?')[0].slice(-80), when: new Date().toISOString() };
  },
  /** 자동 오류 기록: 같은 내용은 10분에 한 번, 세션당 30건까지 */
  async auto(kind, message, detail){
    if(!state.currentUser || this.disabled) return;
    const key = state.currentUser.id + '|' + kind + '|' + String(message).slice(0,80); const now = Date.now();
    // 새로고침해도 같은 내용이 또 쌓이지 않게 브라우저에 10분간 기억 (2026-10-20e)
    if(!this._lsLoaded){ this._lsLoaded = true; try{ const o = JSON.parse(localStorage.getItem('stenotalk_fb_sent') || '{}'); for(const k in o){ if(now - o[k] < 10*60*1000 && !this.sent[k]) this.sent[k] = o[k]; } }catch(_){} }
    if(this.sent[key] && now - this.sent[key] < 10*60*1000) return;
    if(this.autoCount >= 30) return;
    this.sent[key] = now; this.autoCount++;
    try{ const o = {}; for(const k in this.sent){ if(now - this.sent[k] < 10*60*1000) o[k] = this.sent[k]; } localStorage.setItem('stenotalk_fb_sent', JSON.stringify(o)); }catch(_){}
    this.lastError = { kind, message: String(message).slice(0,200), at: new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}) };
    try{
      const { error } = await sb.from('feedback').insert({ user_id: state.currentUser.id, kind:'오류', message: `[${kind}] ${String(message).slice(0,800)}`, screen: this.screenName(), detail: Object.assign(this.context(), detail||{}), auto:true });
      if(error) throw error;
    }catch(e){ if(/feedback/.test(e.message||'') && /not find|does not exist|schema cache/.test(e.message||'')) this.disabled = true; console.warn('[오류 자동 기록 실패]', e.message||e); }
  },
  async send(kind, message){
    const { error } = await sb.from('feedback').insert({ user_id: state.currentUser.id, kind, message: message.slice(0,1500), screen: this.screenName(), detail: this.context(), auto:false });
    if(error) throw error;
  },
};
window.addEventListener('error', (e)=>{ const m = (e && e.message) || ''; if(!m || /ResizeObserver|Script error/.test(m)) return; Feedback.auto('화면 오류', m, { file: (e.filename||'').split('/').pop(), line: e.lineno }); });
window.addEventListener('unhandledrejection', (e)=>{ const r = e && e.reason; const m = r && (r.message || String(r)); if(!m || /AbortError|NotAllowedError: play/.test(m)) return; Feedback.auto('처리 오류', m); });

let fbKind = '의견';
function fbPickKind(el){ fbKind = el.dataset.val; document.querySelectorAll('#fb-kind .chip').forEach(c=>c.classList.toggle('sel', c===el)); }
function openFeedback(){
  { const h = document.getElementById('fb-hdr'); if(h) h.innerHTML = zpHdr(''); }
  if(!state.currentUser){ showToast('로그인 후에 보낼 수 있어요'); return; }
  const m = document.getElementById('modal-feedback'); if(!m) return;
  const ctx = Feedback.context();
  const auto = document.getElementById('fb-auto');
  if(auto) auto.innerHTML = `<b>자동으로 함께 보내지는 정보</b> 보낸 사람 ${escapeHtml(state.currentUser.name||'')} · 화면 ${escapeHtml(Feedback.screenName()||'-')} · ${escapeHtml(ctx.device ? ctx.device + ' · ' + ctx.browser : ctx.browser)}${ctx.lastError ? ` · 최근 오류 ${escapeHtml(ctx.lastError.at)} ${escapeHtml(ctx.lastError.kind)}` : ''}`;
  m.classList.add('active'); setTimeout(()=>{ const t = document.getElementById('fb-text'); if(t) t.focus(); }, 50);
}
function closeFeedback(){ const m = document.getElementById('modal-feedback'); if(m) m.classList.remove('active'); }
async function sendFeedback(){
  const ta = document.getElementById('fb-text'); const text = (ta.value||'').trim();
  if(text.length < 5){ showToast('내용을 조금 더 적어 주세요 (5자 이상)'); ta.focus(); return; }
  const btn = document.getElementById('fb-send'); btn.disabled = true; btn.textContent = '보내는 중…';
  try{ await Feedback.send(fbKind, text); ta.value = ''; closeFeedback(); showToast('보냈어요. 담당자가 확인할게요. 고마워요!', 'ok'); }
  catch(e){ showToast('의견을 보내지 못했어요. ' + friendlyErr(e) + ((state.currentUser && state.currentUser.isAdmin && /feedback/.test(e.message||'')) ? ' (관리자: step8_feedback.sql 실행 필요)' : ''), 'warn'); }
  btn.disabled = false; btn.textContent = '보내기';
}

/* ---------------- 관리자: 의견·문제 목록 ---------------- */
const FB_STATUSES = ['새 글','확인 중','처리 완료'];
/* 2026-11-03k 관리자가 의견 목록을 열면 그때 본 '새 글'을 '확인 중'(읽었고 아직 처리 전)으로 바꿔 메뉴 숫자를 지움.
   이번 화면에서는 무엇이 새로 왔는지 보이게 표시는 그대로 두고, 다음에 열 때부터 '확인 중'으로 보임 */
async function fbMarkSeen(rows){
  try{
    if(!(state.currentUser && state.currentUser.isAdmin)) return;
    const ids = (rows || []).filter(fbAlert).map(r=>r.id); if(!ids.length) return;
    const { error } = await sb.from('feedback').update({ status:'확인 중', updated_at: new Date().toISOString() }).in('id', ids).eq('status', '새 글');
    if(error){ console.warn('[의견 읽음 표시]', error.message); return; }
    (state.feedbackRows || []).forEach(r=>{ if(ids.includes(r.id)) r.status = '확인 중'; });
    const b = document.getElementById('fb-nav-badge'); if(b){ b.textContent = '0'; b.style.display = 'none'; }
    try{ syncTabBadges(); }catch(_){} try{ AdminFb.set(0); }catch(_){}
  }catch(_){}
}
async function loadFeedback(force){
  const note = document.getElementById('fb-note');
  try{
    const { data, error } = await sb.from('feedback').select('*').order('created_at', {ascending:false}).limit(500);
    if(error) throw error;
    // 2026-12-09 자동 오류 기록이 쌓여 500건이 넘으면 그보다 오래된 '새 글'이 목록·숫자에서 빠지고 읽음 처리도 안 되던 것 → 오래된 새 글은 따로 받아 붙이고, 최근 500건만 보인다고 적음
    let rows = data || [];
    if(rows.length >= 500){ try{ const r2 = await sb.from('feedback').select('*').eq('status', '새 글').lt('created_at', rows[rows.length - 1].created_at).order('created_at', {ascending:false}).limit(1000); if(!r2.error && r2.data && r2.data.length) rows = rows.concat(r2.data); }catch(_){} }
    state.feedbackRows = rows;
    if(note){ if((data || []).length >= 500){ note.style.display = ''; note.textContent = '의견이 많아 최근 500건과 그보다 오래된 새 글만 보여요. 위 숫자도 이 안에서 센 거예요.'; } else note.style.display = 'none'; }
  }catch(e){
    state.feedbackRows = state.feedbackRows || [];
    if(note){ note.style.display = ''; note.textContent = '의견·문제 표가 아직 없어요. supabase/sql/step8_feedback.sql 을 SQL Editor에서 실행하면 이 화면이 채워집니다. (' + (e.message||e) + ')'; }
  }
  renderFeedback();
  const badge = document.getElementById('fb-nav-badge');
  if(badge){ const n = (state.feedbackRows||[]).filter(fbAlert).length; badge.textContent = n; badge.style.display = n ? '' : 'none'; try{ AdminFb.set(n); }catch(_){} }
  fbMarkSeen(state.feedbackRows);
}
/* ---------- 관리자 · 베타 현황 (2026-10-07) ----------
   면접자(관리자 제외)별: 마지막 접속(activity_log login) · 연습 횟수(interview_records) · 평균/최근 점수 · 자동 오류/의견(feedback) · 이용 기간 */
async function loadBetaView(force){
  const note = document.getElementById('beta-note');
  if(force){ try{ await renderAdmin(); }catch(_){} }
  const since = new Date(Date.now() - 30*86400000).toISOString();
  let logs = [], fb = [], miss = [];
  try{ const r = await sbAll(()=>sb.from('activity_log').select('user_id,event,created_at').gte('created_at', since).order('created_at', {ascending:false})); if(r.error) throw r.error; logs = r.data || []; }catch(e){ miss.push('접속 기록'); }
  try{ const r = await sbAll(()=>sb.from('feedback').select('user_id,auto,kind,status,created_at').order('created_at', {ascending:false})); if(r.error) throw r.error; fb = r.data || []; }catch(e){ miss.push('의견·오류'); }
  state.betaLogs = logs; state.betaFb = fb;
  if(note){ note.style.display = miss.length ? '' : 'none'; if(miss.length) note.textContent = miss.join('·') + ' 표를 읽지 못해 그 칸은 비어 있어요.'; }
  renderBetaView();
}
function betaRows(){
  const users = (state.adminUsers||[]).filter(u=>isStudentAcct(u));
  const recs = state.adminRecordsByUser || {}; const logs = state.betaLogs || []; const fb = state.betaFb || [];
  const now = Date.now(), DAY = 86400000;
  const lastLogin = {}; logs.forEach(l=>{ if(l.event==='login' && !lastLogin[l.user_id]) lastLogin[l.user_id] = new Date(l.created_at).getTime(); });
  return users.map(u=>{
    const rs = (recs[u.id]||[]).slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    const n = rs.length, recent = rs.filter(r=>now - new Date(r.created_at).getTime() < 3*DAY).length;
    const scores = rs.map(r=>r.score).filter(v=>v!=null);
    const avg = scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : null;
    const lastRec = rs[0] ? new Date(rs[0].created_at).getTime() : null;
    const last = Math.max(lastLogin[u.id]||0, lastRec||0) || null;
    const days = last ? Math.floor((now - last)/DAY) : null;
    const mine = fb.filter(f=>f.user_id===u.id);
    const errs = mine.filter(f=>f.auto).length, notes = mine.length - errs;
    const acc = accessInfo(u.access_until);
    const hasPerm = (u.allowed_fields||[]).length > 0;
    let st = 'mid';
    if(!n) st = 'none'; else if(days!=null && days >= 2) st = 'idle'; else if(lastRec && now - lastRec < 2*DAY) st = 'hot';
    if(acc.expired) st = 'expired';
    return { u, n, recent, avg, lastScore: rs[0] ? rs[0].score : null, last, days, errs, notes, acc, hasPerm, st };
  });
}
/* ---- 관리자 · 실전 세트 · 자기소개 코치 모아보기 (2026-10-08) ---- */
async function loadRealSetView(force){
  const note = document.getElementById('rs-note');
  if(force || !state.adminRecords){ try{ await renderAdmin(); }catch(_){} }
  const since = new Date(Date.now() - 60*86400000).toISOString(); const miss = [];
  state.rsLogs = []; state.rsScripts = {};
  try{ const r = await sbAll(()=>sb.from('activity_log').select('user_id,event,created_at').in('event', ['intro_coach','intro_coach_practice']).gte('created_at', since).order('created_at', {ascending:false})); if(r.error) throw r.error; state.rsLogs = r.data || []; }catch(e){ miss.push('코치 사용 기록'); }
  try{ const r = await sbAll(()=>sb.from('user_resumes').select('user_id,intro_script_at').order('user_id'));   /* 2026-12-07 학생 1,000명이 넘으면 나머지 대본이 빠지던 것 → 끝까지 */ if(r.error) throw r.error; (r.data||[]).forEach(x=>{ if(x.intro_script_at) state.rsScripts[x.user_id] = x.intro_script_at; }); }catch(e){ miss.push('저장된 대본'); }
  const hasCols = (state.adminRecords||[]).some(r=>'set_kind' in r) || !(state.adminRecords||[]).length;
  if(!hasCols) miss.push('실전 세트 기록(step16 SQL 필요)');
  if(note){ note.style.display = miss.length ? '' : 'none'; if(miss.length) note.textContent = josa(miss.join(' · '), '을/를') + ' 읽지 못해 그 칸은 비어 있어요.'; }
  renderRealSetView();
}
function realSetRows(){
  const users = (state.adminUsers||[]).filter(u=>isStudentAcct(u));
  const recs = state.adminRecordsByUser || {}; const logs = state.rsLogs || [];
  return users.map(u=>{
    const sets = (recs[u.id]||[]).filter(r=>r.set_kind).slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    const scores = sets.map(r=>r.score).filter(v=>v!=null);
    const mine = logs.filter(l=>l.user_id===u.id);
    return { u, sets, n: sets.length, last: sets[0] || null, best: scores.length ? Math.max(...scores) : null,
      avg: scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : null,
      over: sets.filter(r=>r.set_overtime).length,
      coachMake: mine.filter(l=>l.event==='intro_coach').length, coachPractice: mine.filter(l=>l.event==='intro_coach_practice').length,
      script: (state.rsScripts||{})[u.id] || null };
  });
}
function setRealSetFilter(v){ state.rsFilter = v; renderRealSetView(); }
function toggleRealSetRow(uid){ state.rsOpen = state.rsOpen === uid ? null : uid; renderRealSetView(); }
function openSetRecordFromAdmin(recordId, ev){
  if(ev) ev.stopPropagation();
  const r = (state.adminRecords||[]).find(x=>String(x.id)===String(recordId));
  if(r){
    const u = (state.adminUsers||[]).find(x=>x.id===r.user_id);
    state.historyRecords = [{ id:r.id, fieldName: (u && u.name ? u.name+' · ' : '') + recKindName(r), score:r.score, durationLabel:r.duration_label||'', dateLabel:`${formatDateFull(r.created_at)} · ${r.question_count}문항` }]
      .concat((state.historyRecords||[]).filter(h=>String(h.id)!==String(recordId)));
  }
  state.recordBackFn = null;
  openRecordDetail(recordId, false);
}
function renderRealSetView(){
  const all = realSetRows(); const cur = state.rsFilter || 'all';
  const q = normalizeSearch((document.getElementById('rs-search')||{}).value || '');
  const setsAll = all.reduce((a,r)=>a.concat(r.sets), []);
  const setPeople = all.filter(r=>r.n).length, coachPeople = all.filter(r=>r.coachMake || r.coachPractice || r.script).length;
  const sc = setsAll.map(r=>r.score).filter(v=>v!=null); const avg = sc.length ? Math.round(sc.reduce((a,b)=>a+b,0)/sc.length) : null;
  const over = setsAll.filter(r=>r.set_overtime).length;
  const mk = all.reduce((a,r)=>a+r.coachMake,0), pr = all.reduce((a,r)=>a+r.coachPractice,0);
  document.getElementById('rs-stats').innerHTML =
      statTile(`${setsAll.length}<i>회</i>`, '실전 세트 응시', {foot:`${setPeople}명이 응시 · 수강생 ${all.length}명 중`})
    + statTile(avg!=null ? `${avg}<i>점</i>` : '–', '실전 세트 평균 점수', {foot: sc.length ? `최고 ${Math.max(...sc)}점 · 최저 ${Math.min(...sc)}점` : '아직 기록 없음'})
    + statTile(`${over}<i>회</i>`, '15분 초과', {cls: over ? 'warn' : '', foot: setsAll.length ? `전체의 ${Math.round(over/setsAll.length*100)}%` : '–'})
    + statTile(`${mk}<i>회</i>`, '자기소개 대본 생성', {foot:`따라 말하기 ${pr}회 · ${coachPeople}명 사용`});
  const defs = [['all','전체',all.length],['set','실전 세트 응시',setPeople],['noset','아직 안 봄',all.length-setPeople],['over','15분 초과 있음',all.filter(r=>r.over).length],['coach','코치 사용',coachPeople]];
  document.getElementById('rs-chips').innerHTML = defs.map(([v,l,n])=>`<button type="button" class="uf-chip${cur===v?' on':''}" onclick="setRealSetFilter('${v}')">${l} <b>${n}</b></button>`).join('');
  const pass = r => cur==='all' || (cur==='set' && r.n) || (cur==='noset' && !r.n) || (cur==='over' && r.over) || (cur==='coach' && (r.coachMake || r.coachPractice || r.script));
  const rows = all.filter(pass).filter(r=>{ if(!q) return true; const h = ((r.u.name||'')+' '+(r.u.email||'')+' '+(r.u.phone||'')+' '+phoneDigits(r.u.phone||'')).toLowerCase(); return h.includes(q); })
    .sort((a,b)=>((b.last ? new Date(b.last.created_at).getTime() : 0) - (a.last ? new Date(a.last.created_at).getTime() : 0)) || (b.coachMake+b.coachPractice) - (a.coachMake+a.coachPractice) || (a.u.name||'').localeCompare(b.u.name||''));
  const el = document.getElementById('rs-table');
  if(!rows.length){ el.innerHTML = `<div class="qa-empty" style="margin:12px;">${all.length ? '조건에 맞는 사람이 없어요.' : '아직 수강생이 없어요.'}</div>`; return; }
  el.innerHTML = `<div class="bt-row rs-row bt-head"><span>면접자</span><span>실전 세트</span><span>최근 점수</span><span>15분 초과</span><span>최근 종합 의견</span><span>자기소개 코치</span></div>` + rows.map(r=>{
    const rv = r.last && r.last.set_review || null;
    const head = r.last ? (rv && rv.headline ? `<span class="rs-headline">${escapeHtml(rv.headline)}<small>${rv.source==='ai'?'AI 면접관':'점수 기준'} · ${formatDateShort(r.last.created_at)}</small></span>` : `<span class="muted">의견 없음 · ${formatDateShort(r.last.created_at)}</span>`) : '<span class="muted">아직 안 봄</span>';
    const coach = (r.coachMake || r.coachPractice || r.script) ? `<b>대본 ${r.coachMake} · 연습 ${r.coachPractice}</b><small>${r.script ? '저장된 대본 있음 · '+formatDateShort(r.script) : '저장된 대본 없음'}</small>` : '<span class="muted">사용 안 함</span>';
    let open = '';
    if(state.rsOpen === r.u.id){
      open = `<div class="rs-open" onclick="event.stopPropagation()">` + (r.sets.length ? r.sets.slice(0,10).map(x=>{
        const v = x.set_review || {};
        return `<div class="rs-rec"><span>${formatDateFull(x.created_at)}<small>${escapeHtml(durText(x.duration_label))}</small></span><span><b>${x.score!=null?x.score+'점':'–'}</b>${x.set_overtime?'<small class="bt-bad">15분 초과</small>':''}</span><span class="rs-headline">${escapeHtml(v.headline || '종합 의견 없음')}${(v.improvements||[]).length ? `<small>보완: ${escapeHtml(v.improvements[0])}</small>` : ''}</span><button type="button" class="btn-manage" onclick="openSetRecordFromAdmin('${x.id}', event)">기록 보기</button></div>`;
      }).join('') : '<div class="muted" style="padding:6px 0;">실전 세트 기록이 아직 없어요.</div>') + `<div style="padding-top:8px;"><button type="button" class="btn-manage" onclick="event.stopPropagation(); openAdminUserDetail('${r.u.id}')">면접자 상세 열기</button></div></div>`;
    }
    return `<div class="bt-row rs-row" onclick="toggleRealSetRow('${r.u.id}')" title="누르면 실전 세트 기록이 펼쳐져요">
      <span class="bt-name"><b>${escapeHtml(r.u.name||'(이름 없음)')}</b>${r.u.email?`<small class="bt-email">${escapeHtml(LoginId.label(r.u.email))}</small>`:''}${r.u.phone?`<small>${escapeHtml(r.u.phone)}</small>`:''}</span>
      <span class="bt-cell" data-l="실전 세트">${r.n ? `<b>${r.n}회</b><small>평균 ${r.avg!=null?r.avg+'점':'–'}</small>` : '<span class="muted">0회</span>'}</span>
      <span class="bt-cell" data-l="최근 점수">${r.last && r.last.score!=null ? `<b>${r.last.score}점</b><small>최고 ${r.best!=null?r.best+'점':'–'}</small>` : '<span class="muted">–</span>'}</span>
      <span class="bt-cell" data-l="15분 초과">${r.over ? `<span class="bt-pill none">${r.over}회</span>` : (r.n ? '<span class="muted">없음</span>' : '<span class="muted">–</span>')}</span>
      <span class="bt-cell" data-l="종합 의견">${head}</span>
      <span class="bt-cell" data-l="코치">${coach}</span>
      ${open}
    </div>`;
  }).join('');
}
function setBetaFilter(v){ state.betaFilter = v; renderBetaView(); }
function renderBetaView(){
  const all = betaRows(); const cur = state.betaFilter || 'all';
  const q = normalizeSearch((document.getElementById('beta-search')||{}).value || '');
  const today0 = new Date(); today0.setHours(0,0,0,0);
  const todayPeople = all.filter(r=>((state.adminRecordsByUser||{})[r.u.id]||[]).some(x=>new Date(x.created_at) >= today0)).length;
  const active = all.filter(r=>r.st!=='expired');
  const cnt = k => active.filter(r=>r.st===k).length;
  document.getElementById('beta-stats').innerHTML =
      statTile(`${active.length}<i>명</i>`, '면접자', {foot:`이용 기간이 남은 면접자 · 권한 없는 사람 ${active.filter(r=>!r.hasPerm).length}명`})
    + statTile(`${todayPeople}<i>명</i>`, '오늘 연습한 사람', {cls: todayPeople?'live':'', foot:`최근 3일 연습 ${active.reduce((s,r)=>s+r.recent,0)}회`})
    + statTile(`${cnt('none')}<i>명</i>`, '아직 시작 안 함', {cls: cnt('none')?'warn':'', foot:'면접을 한 번도 안 한 사람'})
    + statTile(`${cnt('idle')}<i>명</i>`, '2일 이상 미접속', {cls: cnt('idle')?'warn':'', foot:'연습은 했지만 이틀 넘게 안 들어옴'});
  const defs = [['all','전체',all.length],['none','시작 안 함',cnt('none')],['idle','2일+ 미접속',cnt('idle')],['hot','활발',cnt('hot')],['expired','기간 끝남',all.filter(r=>r.st==='expired').length]];
  document.getElementById('beta-chips').innerHTML = defs.map(([v,l,n])=>`<button type="button" class="uf-chip${cur===v?' on':''}" onclick="setBetaFilter('${v}')">${l} <b>${n}</b></button>`).join('');
  const order = { none:0, idle:1, mid:2, hot:3, expired:4 };
  const rows = all.filter(r=>cur==='all' || r.st===cur).filter(r=>{ if(!q) return true; const h = ((r.u.name||'')+' '+(r.u.email||'')+' '+(r.u.phone||'')+' '+phoneDigits(r.u.phone||'')).toLowerCase(); return h.includes(q); })
    .sort((a,b)=>(order[a.st]-order[b.st]) || ((b.days??999)-(a.days??999)) || (a.u.name||'').localeCompare(b.u.name||''));
  const pill = { none:['none','시작 안 함'], idle:['idle','2일+ 미접속'], hot:['hot','활발'], mid:['','보통'], expired:['exp','기간 끝남'] };
  const el = document.getElementById('beta-table');
  if(!rows.length){ el.innerHTML = `<div class="qa-empty" style="margin:12px;">${all.length ? '조건에 맞는 사람이 없어요.' : '아직 면접자가 없어요.'}</div>`; return; }
  el.innerHTML = `<div class="bt-row bt-head"><span>면접자</span><span>상태</span><span>마지막 접속</span><span>연습</span><span>점수</span><span>오류 · 의견</span><span>이용 기간</span></div>` + rows.map(r=>{
    const [pc, pt] = pill[r.st];
    const lastTxt = r.last ? (r.days===0 ? '오늘' : r.days+'일 전') + `<small>${formatDateShort(r.last)}</small>` : '<span class="muted">기록 없음</span>';
    const accTxt = r.acc.until ? (r.acc.expired ? '<span class="bt-bad">끝남</span>' : `${r.acc.label}<small>${r.acc.daysLeft===0?'오늘까지':r.acc.daysLeft+'일 남음'}</small>`) : '<span class="muted">기한 없음</span>';
    const perm = r.hasPerm ? '' : ' <span class="bt-warn-tag">권한 없음</span>';
    return `<div class="bt-row" onclick="openAdminUserDetail('${r.u.id}')" title="누르면 면접자 상세가 열려요">
      <span class="bt-name"><b>${escapeHtml(r.u.name||'(이름 없음)')}</b>${perm}${r.u.email?`<small class="bt-email">${escapeHtml(LoginId.label(r.u.email))}</small>`:''}${r.u.phone?`<small>${escapeHtml(r.u.phone)}</small>`:''}</span>
      <span><span class="bt-pill ${pc}">${pt}</span></span>
      <span class="bt-cell" data-l="마지막 접속">${lastTxt}</span>
      <span class="bt-cell" data-l="연습"><b>${r.n}회</b><small>최근 3일 ${r.recent}회</small></span>
      <span class="bt-cell" data-l="점수">${r.avg!=null ? `<b>평균 ${r.avg}점</b><small>최근 ${r.lastScore!=null?r.lastScore+'점':'–'}</small>` : '<span class="muted">–</span>'}</span>
      <span class="bt-cell" data-l="오류 · 의견">${r.errs ? `<span class="bt-bad">오류 ${r.errs}</span>` : '<span class="muted">오류 0</span>'}<small>의견 ${r.notes}</small></span>
      <span class="bt-cell" data-l="이용 기간">${accTxt}</span>
    </div>`;
  }).join('');
}
function copyBetaNudgeList(){
  const list = betaRows().filter(r=>r.hasPerm && (r.st==='none' || r.st==='idle')).sort((a,b)=>(a.st===b.st?0:a.st==='none'?-1:1) || ((b.days??999)-(a.days??999)));
  if(!list.length){ showToast('지금은 독려할 사람이 없어요. (권한이 없는 사람은 먼저 면접자 관리에서 권한을 열어 주세요)'); return; }
  const text = list.map(r=>`${r.u.name||''}\t${r.u.phone||''}\t${r.st==='none' ? '아직 시작 안 함' : r.days+'일째 미접속'}`).join('\n');
  copyText(text, `독려 대상 ${list.length}명의 이름·연락처를 복사했어요`);
}
// 관리자 공통 · 숫자 타일 (라벨 위 · 숫자 아래 · 범위/보조 설명)
function statTile(num, lbl, o={}){ return `<div class="admin-stat${o.cls?' '+o.cls:''}${o.go?' link':''}"${o.go?` onclick="${o.go}" title="누르면 이동"`:''}><div class="lbl">${lbl}${o.scope?`<span class="scope">${o.scope}</span>`:''}</div><div class="num">${num}</div>${o.foot?`<div class="foot">${o.foot}</div>`:''}</div>`; }
function fbUserName(id){ const u = (state.adminUsers||[]).find(x=>x.id===id); return u ? (u.name||'') : '(알 수 없음)'; }
function fbUserPhone(id){ const u = (state.adminUsers||[]).find(x=>x.id===id); return u ? (u.phone||'') : ''; }
function fbIsPerm(r){ const m = String(r.message||''); return !!r.auto && (/^\[(권한 차단|카메라 차단 안내|마이크 차단 안내)\]/.test(m) || /권한이 차단되어|설정에서 마이크가 꺼져|묻는 창이 닫혔|권한 상태 변경|not-allowed/.test(m)); }
/** 2026-10-21n: 관리자 알림(숫자)에 셀 글 = '새 글' 중 면접자 기기 권한 차단 자동 기록은 뺌 (프로그램 문제가 아니라서) */
function fbAlert(r){ return !!r && r.status==='새 글' && !fbIsPerm(r); }
function fbKindCls(r){ if(fbIsPerm(r)) return 'perm'; return r.auto || r.kind==='오류' ? 'err' : r.kind==='문제' ? 'bug' : r.kind==='질문' ? 'q' : r.kind==='사용 후기' ? 'review' : 'idea'; }
function setFeedbackFilter(v){ state.feedbackFilter = v; renderFeedback(); }
function renderFeedback(){
  const rows = state.feedbackRows || [];
  const stats = document.getElementById('fb-stats');
  const newN = rows.filter(fbAlert).length, bugN = rows.filter(r=>!r.auto && r.kind==='문제').length, errN = rows.filter(r=>r.auto && !fbIsPerm(r)).length, permN = rows.filter(fbIsPerm).length, ideaN = rows.filter(r=>!r.auto && r.kind!=='문제' && r.kind!=='사용 후기').length;
  const revRows = rows.filter(r=>!r.auto && r.kind==='사용 후기'), revN = revRows.length;   // 2026-10-29a 사용 후기
  const weekAgo = Date.now() - 7*86400000; const weekN = rows.filter(r=>new Date(r.created_at).getTime() >= weekAgo).length;
  const checkingN = rows.filter(r=>r.status==='확인 중').length, doneN = rows.filter(r=>r.status==='처리 완료').length;
  if(stats) stats.innerHTML = statTile(`${newN}<i>건</i>`, '새 글', {scope:'처리 상태', cls: newN?'warn':'', foot:'아직 확인하지 않은 글 · 메뉴 배지와 같은 기준 (권한 차단 기록 제외)'})
    + statTile(`${checkingN}<i>건</i>`, '확인 중', {scope:'처리 상태', foot:'읽었고 아직 처리 전'})
    + statTile(`${doneN}<i>건</i>`, '처리 완료', {scope:'처리 상태', foot:`최근 7일 들어온 글 ${weekN}건`});
  const chips = document.getElementById('fb-chips');
  const cur = state.feedbackFilter || '';
  if(chips){ const defs = [['', '전체', rows.length], ['new', '새 글', newN], ['bug', '문제', bugN], ['idea', '의견·질문', ideaN], ['review', '사용 후기', revN], ['err', '자동 오류', errN], ['perm', '권한 차단', permN]];
    chips.innerHTML = defs.map(([v,l,n])=>`<button type="button" class="uf-chip${cur===v?' on':''}" onclick="setFeedbackFilter('${v}')">${l} <b>${n}</b></button>`).join(''); }
  const q = ((document.getElementById('fb-search')||{}).value || '').trim().toLowerCase();
  const hideDone = !!(document.getElementById('fb-hide-done')||{}).checked;
  const list = document.getElementById('fb-list'); if(!list) return;
  const shown = rows.filter(r=>{
    if(cur==='new' && !fbAlert(r)) return false;
    if(cur==='bug' && (r.auto || r.kind!=='문제')) return false;
    if(cur==='idea' && (r.auto || r.kind==='문제' || r.kind==='사용 후기')) return false;
    if(cur==='review' && (r.auto || r.kind!=='사용 후기')) return false;
    if(cur==='err' && (!r.auto || fbIsPerm(r))) return false;
    if(cur==='perm' && !fbIsPerm(r)) return false;
    if(cur!=='perm' && fbIsPerm(r) && (document.getElementById('fb-hide-perm')||{}).checked) return false;   // 2026-10-22f 권한 차단 기록은 기본으로 숨김 ('권한 차단' 칩으로 보기)
    if(hideDone && r.status==='처리 완료' && cur!=='') return false;
    if(hideDone && r.status==='처리 완료' && cur==='') return false;
    if(q && !((fbUserName(r.user_id)+' '+(r.message||'')+' '+(r.admin_note||'')+' '+(r.reply||'')).toLowerCase().includes(q))) return false;
    return true;
  });
  const cnt = document.getElementById('fb-count'); if(cnt) cnt.textContent = `${shown.length}건`;
  if(!shown.length){ list.innerHTML = `<div class="qa-empty" style="margin:12px;">${rows.length ? '조건에 맞는 글이 없어요.' : '아직 받은 의견·문제가 없어요.'}</div>`; return; }
  list.innerHTML = shown.map(r=>{
    const d = r.detail || {}; const cls = fbKindCls(r);
    const isPerm = fbIsPerm(r);
    const kindLabel = isPerm ? '권한 차단' : r.auto ? '자동 오류' : r.kind;
    const ulc = d.ua ? uaLabel(d.ua) : null;
    const permCause = (ulc && ulc.iosOther && !ulc.inApp) ? `원인: ${ulc.device}의 ${ulc.browser}로 열었음 — 사파리로 열어야 해요` : d.cause === 'system' ? (d.mobile ? '원인: 휴대폰 설정에서 브라우저 권한이 꺼져 있음' : '원인: 컴퓨터(윈도우·맥) 설정에서 꺼져 있음') : d.cause === 'dismissed' ? '원인: 권한을 묻는 창을 그냥 닫음' : d.cause === 'inapp' ? '원인: 카카오톡 등 앱 안의 창으로 열었음' : d.cause === 'site' ? '원인: 브라우저에서 이 사이트를 차단함' : '';
    const ulb = d.ua ? uaLabel(d.ua) : null;   // 2026-10-28b 예전 기록도 UA로 다시 읽어 '아이폰 · Chrome'처럼
    const meta = [ulb ? ulb.label + (ulb.iosOther && !ulb.inApp ? ' (사파리 아님 → 음성 인식 안 됨)' : '') : d.browser ? d.browser + (d.mobile ? ' · 휴대폰' : '') : '', r.screen ? '화면 ' + r.screen : '', d.field ? d.field : '', d.lastError && !r.auto ? '최근 오류 ' + d.lastError.kind : ''].filter(Boolean).join(' · ');
    return `<div class="fb-card ${cls}${fbAlert(r) ? ' new' : ''}" data-id="${r.id}">
      <div class="fb-card-head">
        <span class="fb-kind ${cls}">${escapeHtml(kindLabel)}</span>
        <span class="fb-who"><b>${escapeHtml(fbUserName(r.user_id))}</b>${fbUserPhone(r.user_id) ? `<small>${escapeHtml(fbUserPhone(r.user_id))}</small>` : ''}</span>
        <span class="fb-when">${formatDateFull(r.created_at)} ${new Date(r.created_at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})} · ${agoLabel(r.created_at)}</span>
        <span class="fb-state-badge ${r.status==='처리 완료'?'done':r.status==='확인 중'?'mid':(isPerm?'mid':'new')}">${isPerm && r.status==='새 글' ? '알림 제외' : escapeHtml(r.status)}</span>
      </div>
      <div class="fb-msg">${escapeHtml(r.message||'')}</div>
      ${isPerm ? `<div class="fb-hint">면접자 기기·브라우저 설정 문제예요(프로그램 오류 아님). 면접자 화면에 푸는 방법이 함께 떴어요.${permCause ? ' ' + escapeHtml(permCause) + '.' : ''} 계속 안 되면 다른 브라우저(크롬)나 휴대폰으로 열도록 안내해 주세요. 관리자 알림 숫자에는 세지 않아요.</div>` : ''}
      ${meta ? `<div class="fb-meta">${escapeHtml(meta)}</div>` : ''}
      <details class="fb-detail"><summary>자동 첨부 정보</summary><pre>${escapeHtml(JSON.stringify(d, null, 1))}</pre></details>
      <div class="fb-admin-row">
        <div class="fb-admin-col"><label class="fb-admin-lbl">처리 상태 <small>· 바꾸면 바로 저장</small></label><select class="voice-select fb-status ${r.status==='처리 완료'?'done':r.status==='확인 중'?'mid':''}" onchange="updateFeedback(${r.id}, {status:this.value})">${FB_STATUSES.map(s=>`<option${s===r.status?' selected':''}>${s}</option>`).join('')}</select>${fbNotifyLine(r)}</div>
        <div class="fb-admin-col grow"><label class="fb-admin-lbl" for="fb-note-${r.id}">면접자에게 보낼 답장 <small>· 처리 완료 알림에 함께 보여요</small></label><div class="fb-note-row"><textarea class="pipe-input fb-reply-in" id="fb-note-${r.id}" rows="2" maxlength="600" placeholder="예: 알려 주셔서 고마워요. 말씀하신 부분을 고쳤어요.">${escapeHtml(r.reply != null ? r.reply : (r.admin_note||''))}</textarea><button class="btn-manage" onclick="saveFbReply(${r.id})">답장 저장</button></div>${fbReplyHint(r)}</div>
      </div>
      <div class="fb-card-foot"><button class="fb-del" onclick="deleteFeedback(${r.id})">삭제</button></div>
    </div>`;
  }).join('');
}
async function updateFeedback(id, patch){
  // 2026-10-20h: '처리 완료'로 바꾸면 보낸 사람 종(알림)에 '해결됐어요'가 뜸 (replied_at = 알림 보낸 시각). 완료를 되돌리면 알림도 거둠
  const prev = (state.feedbackRows||[]).find(x=>x.id===id);
  let notify = '';
  if(patch.status && prev && patch.status !== prev.status){
    if(patch.status === '처리 완료'){ patch = Object.assign({}, patch, { replied_at: new Date().toISOString(), reply_seen_at: null }); notify = 'on'; }
    else if(prev.status === '처리 완료'){ patch = Object.assign({}, patch, { replied_at: null, reply_seen_at: null }); notify = 'off'; }
  }
  try{ let { error } = await sb.from('feedback').update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq('id', id);
    if(error && notify && /replied_at|reply_seen_at/.test(error.message||'')){ const p2 = Object.assign({}, patch); delete p2.replied_at; delete p2.reply_seen_at; notify = ''; patch = p2; ({ error } = await sb.from('feedback').update(Object.assign({ updated_at: new Date().toISOString() }, p2)).eq('id', id)); }
    if(error) throw error;
    const r = (state.feedbackRows||[]).find(x=>x.id===id); if(r) Object.assign(r, patch);
    const who = r ? fbUserName(r.user_id) : '';
    showToast(notify === 'on' ? `처리 완료로 바꿨어요. ${who ? who + ' 님' : '보낸 사람'}께 '해결됐어요' 알림이 가요.` : notify === 'off' ? `"${patch.status}"으로 바꿨어요. 해결 알림은 거뒀어요.` : patch.status ? `"${patch.status}"으로 바꿨어요` : '메모를 저장했어요', 'ok'); renderFeedback();
    const badge = document.getElementById('fb-nav-badge'); if(badge){ const n = (state.feedbackRows||[]).filter(fbAlert).length; badge.textContent = n; badge.style.display = n ? '' : 'none'; try{ AdminFb.set(n); }catch(_){} }
  }catch(e){ showToast('저장 실패: ' + (e.message||e)); }
}
async function deleteFeedback(id){
  if(!confirm('이 글을 삭제할까요? 되돌릴 수 없어요.')) return;
  try{ const { error } = await sb.from('feedback').delete().eq('id', id); if(error) throw error; state.feedbackRows = (state.feedbackRows||[]).filter(x=>x.id!==id); renderFeedback(); showToast('삭제했어요', 'ok'); }
  catch(e){ showToast('삭제 실패: ' + (e.message||e)); }
}

/* ============================================================
 * 공지사항 + 의견·문제 답장 (2026-10-20f · step24)
 *  · 면접자: 위쪽 종(알림)에 안 본 개수. 새 소식이 있으면 로그인 직후 종 아래 말풍선을 8초 띄움(2026-10-20g: 큰 창 대신)
 *    종을 누르면 목록이 펼쳐지고 그때 읽음 표시. '합격하면 남겨 주세요' 팝업은 말풍선 다음
 *  · 내 메뉴 → 공지사항: 같은 목록을 엶
 *  · 관리자: 현황 → 공지사항(쓰기·수정·내리기·읽은 사람 수), 의견·문제 카드마다 '면접자에게 답장'
 * ============================================================ */
function ntMD(iso){ if(!iso) return ''; const d = new Date(iso); return `${d.getMonth()+1}/${d.getDate()}`; }
function ntText(s){ return escapeHtml(String(s||'')).replace(/\n/g, '<br>'); }
/** 면접자가 보낸 글을 짧게: 자동 기록은 앞의 [종류]를 빼고 '자동으로 기록된 문제'로 */
function ntQuote(r){
  let m = String(r.message||'').trim();
  if(r.auto) return /카메라|마이크|권한/.test(m) ? '카메라·마이크가 막혀 있던 문제 (프로그램이 자동으로 알려 준 기록)' : '사용 중 생긴 오류 (프로그램이 자동으로 알려 준 기록)';
  return m.length > 140 ? m.slice(0, 140) + '…' : m;
}
/** 글 종류별 '해결' 문구: 의견 → 반영됐어요, 질문 → 확인했어요, 문제·자동 기록 → 해결됐어요 */
function ntDoneWord(r){
  const k = r.auto ? '문제' : (r.kind || '');
  if(k === '의견' || k === '베타 평가') return { noun:'의견', done:'의견이 반영됐어요', bubble:'보내 주신 의견이 반영됐어요', tip:'' };
  if(k === '질문') return { noun:'질문', done:'질문을 확인했어요', bubble:'보내 주신 질문을 확인했어요', tip:'' };
  if(k === '사용 후기') return { noun:'후기', done:'후기를 잘 읽었어요', bubble:'남겨 주신 사용 후기를 담당자가 읽었어요', tip:'' };
  return { noun:'문제', done:'해결됐어요', bubble:'보내 주신 문제가 해결됐어요', tip:'새로고침(F5) 후 다시 써 보세요. 또 생기면 \'의견 · 문제 보내기\'로 알려 주세요.' };
}
const Notice = {
  pending:false, checked:false, cur:null, cache:null, newIds:null,
  isUser(){ return !!(state.currentUser && !state.currentUser.isAdmin); },
  seenKey(){ return 'stenotalk_notice_seen_' + ((state.currentUser||{}).id || ''); },
  localSeen(){ try{ return JSON.parse(localStorage.getItem(this.seenKey()) || '{}') || {}; }catch(_){ return {}; } },
  rKey(r){ return 'r' + r.id + '@' + (r.replied_at || ''); },   // 답장을 고쳐 다시 보내면 새 답장으로 다시 알림
  live(n){ const now = Date.now(); return n && n.active !== false && (!n.starts_at || new Date(n.starts_at).getTime() <= now) && (!n.ends_at || new Date(n.ends_at).getTime() > now); },
  async fetch(){
    const uid = (state.currentUser||{}).id; const out = { notices:[], read:new Set(), replies:[] };
    try{ const r = await sb.from('notices').select('id,title,body,starts_at,ends_at,active,created_at').not('active', 'is', false).or('ends_at.is.null,ends_at.gt.' + new Date().toISOString()).order('starts_at', {ascending:false}).limit(20);   /* 2026-12-02 내려간 공지는 서버에서 빼고 받음 (예전: 지난 공지 20개가 쌓이면 아직 게시 중인 공지가 안 보였음) */ if(!r.error) out.notices = (r.data||[]).filter(n=>this.live(n)); }catch(_){}
    try{ const r = await sb.from('notice_reads').select('notice_id').eq('user_id', uid); if(!r.error) (r.data||[]).forEach(x=>out.read.add(x.notice_id)); }catch(_){}
    try{ const r = await sb.from('feedback').select('id,kind,message,auto,status,created_at,reply,replied_at,reply_seen_at').eq('user_id', uid).not('replied_at', 'is', null).order('replied_at', {ascending:false}).limit(20); if(!r.error) out.replies = r.data||[]; }catch(_){}
    out.replies = out.replies.filter(x=>x.replied_at && (!x.status || x.status === '처리 완료')).sort((a,b)=>new Date(b.replied_at||0) - new Date(a.replied_at||0));
    this.cache = out; return out;
  },
  /** 아직 안 본 공지·답장 */
  unseen(){
    const d = this.cache; if(!d) return { ns:[], rs:[] }; const ls = this.localSeen();
    return { ns: d.notices.filter(n=>!d.read.has(n.id) && !ls['n'+n.id]), rs: d.replies.filter(r=>!r.reply_seen_at && !ls[this.rKey(r)]) };
  },
  /** 홈에 들어올 때 한 번: 종에 숫자를 달고, 새 소식이 있으면 종 아래 말풍선을 잠깐 띄움 (2026-10-20g: 큰 창 대신) */
  async check(){
    if(!this.isUser() || this.checked) return;
    this.checked = true;
    const wrap = document.getElementById('nt-bell-wrap'); if(wrap) wrap.style.display = ''; try{ zpBellSync(); }catch(_){}
    try{
      await this.fetch(); this.paint();
      const u = this.unseen();
      if(u.ns.length || u.rs.length){ this.pending = true; this.waitBubble(0); }
    }catch(e){ this.pending = false; console.warn('[공지 확인 실패]', e.message||e); }
  },
  waitBubble(tries){
    clearTimeout(this._t);
    if(!this.isUser()){ this.pending = false; return; }
    const act = document.querySelector('.screen.active');
    let tourSeen = true; try{ tourSeen = !!localStorage.getItem(tourKey()); }catch(_){}
    const busy = !act || act.id !== 'screen-dashboard' || document.querySelector('.modal-overlay.active') || (typeof Tour !== 'undefined' && Tour.on)
      || document.body.classList.contains('hs-open') || document.body.classList.contains('rr-drawer-open') || (!tourSeen && tries < 4);
    if(busy){ if(tries < 120) this._t = setTimeout(()=>this.waitBubble(tries+1), 1500); else this.pending = false; return; }
    this.bubble();
  },
  bubble(){
    const b = document.getElementById('nt-bubble'), t = document.getElementById('nt-bubble-t'); if(!b || !t){ this.pending = false; return; }
    const u = this.unseen(); const n = u.ns.length + u.rs.length;
    if(!n){ this.pending = false; return; }
    t.textContent = u.rs.length && !u.ns.length ? (u.rs.length === 1 ? ((u.rs[0].reply||'').trim() ? '담당자가 답장을 남겼어요' : ntDoneWord(u.rs[0]).bubble) : `보내 주신 글 ${u.rs.length}개에 답이 왔어요`) : u.ns.length === 1 && !u.rs.length ? '새 공지: ' + (u.ns[0].title || '') : `새 소식 ${n}개가 있어요`;
    b.hidden = false; requestAnimationFrame(()=>b.classList.add('on'));
    try{ Activity.log('notice_bubble', { notices: u.ns.map(x=>x.id), replies: u.rs.map(x=>x.id) }); }catch(_){}
    clearTimeout(this._bt); this._bt = setTimeout(()=>this.hideBubble(), 8000);
  },
  hideBubble(){
    clearTimeout(this._bt);
    const b = document.getElementById('nt-bubble'); if(b){ b.classList.remove('on'); setTimeout(()=>{ b.hidden = true; }, 200); }
    if(this.pending){ this.pending = false; try{ setTimeout(()=>RealReport.maybeNudge(), 700); }catch(_){} }   // 말풍선 다음 차례: '합격하면 남겨 주세요'
  },
  /** 종 숫자 */
  paint(){
    const u = this.unseen(); const n = u.ns.length + u.rs.length;
    const bd = document.getElementById('nt-badge'); if(bd){ bd.textContent = n > 9 ? '9+' : String(n); bd.hidden = !n; }
    const bell = document.getElementById('nt-bell'); if(bell) bell.setAttribute('aria-label', n ? `알림 · 새 소식 ${n}개` : '알림');
    const dot = document.getElementById('nt-menu-dot'); if(dot) dot.hidden = !n;
    try{ zpBellSync(); }catch(_){}
  },
  panelHtml(ns, rs, newSet){
    let h = '';
    if(rs.length){
      h += `<section class="nt-sec"><h3 class="nt-h">보내 주신 글</h3>` + rs.map(r=>{ const w = ntDoneWord(r); const isNew = newSet.has('r'+r.id); return `<div class="nt-reply${isNew ? ' new' : ''}">
        <div class="nt-done"><span class="nt-ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b>${w.done}</b>${isNew ? '<i class="nt-new">새 소식</i>' : ''}<time>${ntMD(r.replied_at)}</time></div>
        <div class="nt-q"><span class="nt-who">내가 보낸 글 · ${ntMD(r.created_at)}</span><p>${escapeHtml(ntQuote(r))}</p></div>
        ${(r.reply||'').trim() ? `<div class="nt-ans"><span>담당자 답장</span><p>${ntText(r.reply.trim())}</p></div>` : ''}${w.tip ? `<p class="nt-tip">${w.tip}</p>` : ''}</div>`; }).join('') + `</section>`;
    }
    if(ns.length){
      h += `<section class="nt-sec"><h3 class="nt-h">공지</h3>` + ns.map(n=>`<article class="nt-item${newSet.has('n'+n.id) ? ' new' : ''}"><h4>${newSet.has('n'+n.id) ? '<i class="nt-new">새 공지</i>' : ''}${escapeHtml(n.title||'')}</h4><time>${ntMD(n.starts_at || n.created_at)}${n.ends_at ? ` · ${ntMD(n.ends_at)}까지` : ''}</time><p>${ntText(n.body)}</p></article>`).join('') + `</section>`;
    }
    return h || '<div class="nt-empty"><b>새 소식이 없어요</b><span>공지나 보내 주신 의견의 답장이 오면 여기에 보여요.</span></div>';
  },
  togglePanel(e){ if(e) e.stopPropagation(); const p = document.getElementById('nt-panel'); if(p && !p.hidden) this.closePanel(); else this.openPanel(); },
  /** 종을 누르면: 목록을 펼치고, 안 본 것은 '새' 표시와 함께 보여 준 뒤 읽음으로 */
  async openPanel(){
    if(!state.currentUser) return;
    this.hideBubble(); try{ closeUserMenu(); }catch(_){}
    const p = document.getElementById('nt-panel'), body = document.getElementById('nt-panel-body'), bell = document.getElementById('nt-bell'); if(!p || !body) return;
    if(!this.cache) body.innerHTML = '<div class="nt-empty"><span>불러오는 중…</span></div>';
    p.hidden = false; if(bell) bell.setAttribute('aria-expanded', 'true'); document.body.classList.add('nt-panel-open');
    try{ await this.fetch(); }catch(_){}
    const d = this.cache || { notices:[], replies:[], read:new Set() }; const u = this.unseen();
    const newSet = new Set([...u.ns.map(n=>'n'+n.id), ...u.rs.map(r=>'r'+r.id)]);
    body.innerHTML = this.panelHtml(d.notices, d.replies, newSet);
    body.scrollTop = 0;
    if(newSet.size) this.markRead(u.ns, u.rs);
  },
  closePanel(){ const p = document.getElementById('nt-panel'), bell = document.getElementById('nt-bell'); if(p) p.hidden = true; if(bell) bell.setAttribute('aria-expanded', 'false'); document.body.classList.remove('nt-panel-open'); },
  async markRead(ns, rs){
    const ls = this.localSeen(); const now = Date.now();
    ns.forEach(n=>{ ls['n'+n.id] = now; }); rs.forEach(r=>{ ls[this.rKey(r)] = now; });
    try{ localStorage.setItem(this.seenKey(), JSON.stringify(ls)); }catch(_){}
    this.paint();
    try{ if(ns.length){ const { error } = await sb.from('notice_reads').upsert(ns.map(n=>({ notice_id:n.id, user_id: state.currentUser.id })), { onConflict:'notice_id,user_id', ignoreDuplicates:true }); if(error) throw error; } }catch(e){ console.warn('[공지 읽음 저장 실패]', e.message||e); }
    try{ if(rs.length){ const { error } = await sb.rpc('feedback_reply_seen', { p_ids: rs.map(r=>r.id) }); if(error) throw error; rs.forEach(r=>{ r.reply_seen_at = new Date().toISOString(); }); } }catch(e){ console.warn('[답장 읽음 저장 실패]', e.message||e); }
    try{ Activity.log('notice_seen', { notices: ns.map(x=>x.id), replies: rs.map(x=>x.id) }); }catch(_){}
  },
  /** 내 메뉴 → 공지사항: 종 목록을 엶 */
  // 2026-10-20k: 관리자는 종이 없으므로(목록 패널이 숨겨져 아무 반응이 없던 문제) 관리자 화면 → 공지사항 쓰기로 이동
  openAll(){ if(state.currentUser && state.currentUser.isAdmin){ try{ openAdminScreen('notices'); }catch(_){} return; } this.openPage(); },
  /** 2026-11-12z 시안 42: 내 메뉴 → 공지사항은 전체 화면 (종 버튼은 작은 알림 창 그대로) */
  async openPage(){
    if(!state.currentUser) return; try{ this.closePanel(); }catch(_){}
    PracticeKit.pgOpen('none');
    PracticeKit.modal(PracticeKit.head('공지·알림', '학교 소식과 내가 보낸 의견의 답장을 모아요.') + `<div class="pk-b" id="ntp-b"><div class="pk-wait"><i></i>불러오는 중</div></div><footer class="pk-f"><button type="button" class="btn btn-outline" onclick="PracticeKit.close(); openFeedback()">의견 보내기</button></footer>`, 'wide');
    try{ await this.fetch(); }catch(_){}
    const d = this.cache || { notices:[], replies:[], read:new Set() }, u = this.unseen();
    const newSet = new Set([...u.ns.map(n=>'n'+n.id), ...u.rs.map(r=>'r'+r.id)]);
    const b = document.getElementById('ntp-b'); if(!b) return;
    b.innerHTML = `<section class="ntp-sec"><h3>학교 공지</h3>${d.notices.length ? this.panelHtml(d.notices, [], newSet) : '<p class="ntp-none">아직 학교 공지가 없어요. 새 공지가 오면 여기에 보여요.</p>'}</section>
      <section class="ntp-sec"><h3>의견에 대한 답장</h3>${d.replies.length ? this.panelHtml([], d.replies, newSet) : '<p class="ntp-none">보낸 의견에 담당자가 답하면 여기에 이어서 보여요.</p>'}</section>`;
    if(newSet.size) this.markRead(u.ns, u.rs);
  },
  /** 관리자 미리 보기: 면접자가 종을 눌렀을 때 보이는 모양 그대로 창으로 */
  show(ns, rs, mode){
    const m = document.getElementById('modal-notice'); if(!m) return;
    document.getElementById('nt-kicker').textContent = '미리 보기';
    document.getElementById('nt-title').textContent = '면접자가 종(알림)을 누르면 이렇게 보여요';
    document.getElementById('nt-body').innerHTML = this.panelHtml(ns, rs, new Set(ns.map(n=>'n'+n.id)));
    document.getElementById('nt-ok').textContent = '닫기';
    m.classList.add('active');
  },
  close(){ const m = document.getElementById('modal-notice'); if(m) m.classList.remove('active'); },
  reset(){ clearTimeout(this._t); clearTimeout(this._bt); this.checked = false; this.pending = false; this.cache = null; this.closePanel(); const b = document.getElementById('nt-bubble'); if(b){ b.hidden = true; b.classList.remove('on'); } const w = document.getElementById('nt-bell-wrap'); if(w) w.style.display = 'none'; this.close(); this.paint(); },
};
document.addEventListener('click', (e)=>{ const p = document.getElementById('nt-panel'); if(!p || p.hidden) return; const w = document.getElementById('nt-bell-wrap'); if(w && w.contains(e.target)) return; if(e.target && e.target.closest && e.target.closest('#nt-menu-item')) return; Notice.closePanel(); });   // 내 메뉴 '공지사항'으로 연 목록이 같은 클릭에 바로 닫히던 문제 (2026-10-20k)
document.addEventListener('keydown', (e)=>{ if(e.key !== 'Escape') return; const p = document.getElementById('nt-panel'); if(p && !p.hidden) Notice.closePanel(); });

/* ---------------- 관리자: 공지사항 쓰기·관리 ---------------- */
const NoticeAdmin = {
  rows:[], reads:{}, editId:null,
  defaultEnd(){ const d = new Date(Date.now() + 7*86400000); return formatYmd(d); },
  async load(force){
    const list = document.getElementById('nt-list'); if(!list) return;
    if(!this.editId) this.resetForm(true);
    try{
      const r = await sb.from('notices').select('*').order('created_at', {ascending:false}).limit(100); if(r.error) throw r.error; this.rows = r.data || [];
      const rr = await sbAll(()=>sb.from('notice_reads').select('notice_id,user_id'));
      const reads = {}; ((rr && rr.data) || []).forEach(x=>{ reads[x.notice_id] = (reads[x.notice_id]||0) + 1; }); this.reads = reads;
      document.getElementById('nt-admin-note').style.display = 'none';
    }catch(e){ this.rows = this.rows || []; const n = document.getElementById('nt-admin-note'); if(n){ n.style.display = ''; n.textContent = '공지사항 표를 읽지 못했어요. (' + (e.message||e) + ')'; } }
    this.render();
  },
  stateOf(n){ const now = Date.now(); if(!n.active) return ['off','내림']; if(n.ends_at && new Date(n.ends_at).getTime() <= now) return ['end','기간 끝남']; if(n.starts_at && new Date(n.starts_at).getTime() > now) return ['wait','예약']; return ['on','게시 중']; },
  render(){
    const list = document.getElementById('nt-list'); if(!list) return;
    const students = (state.adminUsers||[]).filter(u=>isStudentAcct(u)).length;
    const cnt = document.getElementById('nt-list-count'); if(cnt) cnt.textContent = this.rows.length ? `공지 ${this.rows.length}개` : '';
    if(!this.rows.length){ list.innerHTML = '<div class="qa-empty" style="margin:12px 0;">아직 쓴 공지가 없어요. 위에서 첫 공지를 써 보세요.</div>'; return; }
    list.innerHTML = this.rows.map(n=>{ const [cls, lbl] = this.stateOf(n); const rd = this.reads[n.id] || 0;
      return `<div class="nt-card ${cls}${this.editId===n.id?' editing':''}">
        <div class="nt-card-head"><span class="nt-state ${cls}">${lbl}</span><b>${escapeHtml(n.title||'')}</b></div>
        <div class="nt-card-meta">${ntMD(n.starts_at||n.created_at)} ~ ${n.ends_at ? ntMD(n.ends_at) : '끝나는 날 없음'} · 읽은 사람 <b>${rd}</b>명${students ? ` / 면접자 ${students}명` : ''}</div>
        <p class="nt-card-body">${ntText(n.body)}</p>
        <div class="nt-card-acts"><button type="button" class="btn-manage" onclick="NoticeAdmin.edit(${n.id})">수정</button><button type="button" class="btn-manage" onclick="NoticeAdmin.preview(${n.id})">미리 보기</button><button type="button" class="btn-manage" onclick="NoticeAdmin.toggle(${n.id})">${n.active ? '내리기' : '다시 올리기'}</button><button type="button" class="fb-del" onclick="NoticeAdmin.remove(${n.id})">삭제</button></div>
      </div>`; }).join('');
  },
  formVals(){ const t = document.getElementById('nt-in-title').value.trim(), b = document.getElementById('nt-in-body').value.trim(), noEnd = document.getElementById('nt-in-noend').checked, end = document.getElementById('nt-in-end').value;
    return { title:t, body:b, ends_at: noEnd || !end ? null : new Date(end + 'T23:59:59').toISOString() }; },
  count(){ const b = document.getElementById('nt-in-body'), c = document.getElementById('nt-count'); if(b && c) c.textContent = `${b.value.length} / 2000`; },
  noEndChanged(){ const ne = document.getElementById('nt-in-noend').checked; document.getElementById('nt-in-end').disabled = ne; },
  resetForm(silent){
    this.editId = null;
    const set = (id,v)=>{ const el = document.getElementById(id); if(el) el.value = v; };
    set('nt-in-title',''); set('nt-in-body',''); set('nt-in-end', this.defaultEnd());
    const ne = document.getElementById('nt-in-noend'); if(ne){ ne.checked = false; this.noEndChanged(); }
    const h = document.getElementById('nt-form-title'); if(h) h.textContent = '새 공지 쓰기';
    const s = document.getElementById('nt-save'); if(s) s.textContent = '게시하기';
    const c = document.getElementById('nt-cancel-edit'); if(c) c.style.display = 'none';
    this.count(); if(!silent) this.render();
  },
  edit(id){
    const n = this.rows.find(x=>x.id===id); if(!n) return;
    this.editId = id;
    document.getElementById('nt-in-title').value = n.title || ''; document.getElementById('nt-in-body').value = n.body || '';
    document.getElementById('nt-in-noend').checked = !n.ends_at; document.getElementById('nt-in-end').value = n.ends_at ? formatYmd(new Date(n.ends_at)) : this.defaultEnd(); this.noEndChanged();
    document.getElementById('nt-form-title').textContent = '공지 고치기'; document.getElementById('nt-save').textContent = '고친 내용 저장';
    document.getElementById('nt-cancel-edit').style.display = ''; this.count(); this.render();
    document.getElementById('nt-form').scrollIntoView({ block:'start', behavior:'smooth' });
  },
  async save(){
    const v = this.formVals();
    if(!v.title){ showToast('제목을 써 주세요.'); document.getElementById('nt-in-title').focus(); return; }
    if(!v.body){ showToast('내용을 써 주세요.'); document.getElementById('nt-in-body').focus(); return; }
    if(v.ends_at && new Date(v.ends_at).getTime() <= Date.now()){ showToast('끝나는 날은 오늘이나 그 뒤로 골라 주세요.'); return; }
    const btn = document.getElementById('nt-save'); if(btn) btn.disabled = true;
    try{
      if(this.editId){ const { error } = await sb.from('notices').update(Object.assign({ updated_at: new Date().toISOString() }, v)).eq('id', this.editId); if(error) throw error; showToast('공지를 고쳤어요. 이미 읽은 사람에게는 새 소식으로 다시 알리지 않아요.', 'ok'); }
      else { const { error } = await sb.from('notices').insert(Object.assign({ active:true }, v)); if(error) throw error; showToast('게시했어요. 면접자 화면의 종(알림)에 숫자가 붙어요.', 'ok'); }
      this.resetForm(true); await this.load(true);
    }catch(e){ showToast('저장 실패: ' + (e.message||e)); }
    finally{ if(btn) btn.disabled = false; }
  },
  preview(id){
    const n = id ? this.rows.find(x=>x.id===id) : Object.assign({ starts_at: new Date().toISOString() }, this.formVals());
    if(!n || !n.title){ showToast('제목을 쓰면 미리 볼 수 있어요.'); return; }
    Notice.show([n], [], 'preview');
  },
  async toggle(id){
    const n = this.rows.find(x=>x.id===id); if(!n) return; const nv = !n.active;
    try{ const { error } = await sb.from('notices').update({ active: nv, updated_at: new Date().toISOString() }).eq('id', id); if(error) throw error; n.active = nv; showToast(nv ? '다시 올렸어요.' : '내렸어요. 면접자에게 더 이상 보이지 않아요.', 'ok'); this.render(); }
    catch(e){ showToast('저장 실패: ' + (e.message||e)); }
  },
  async remove(id){
    if(!confirm('이 공지를 삭제할까요? 읽은 기록도 함께 지워지고 되돌릴 수 없어요. (잠시 숨기려면 "내리기"를 쓰세요)')) return;
    try{ const { error } = await sb.from('notices').delete().eq('id', id); if(error) throw error; this.rows = this.rows.filter(x=>x.id!==id); if(this.editId===id) this.resetForm(true); showToast('삭제했어요.', 'ok'); this.render(); }
    catch(e){ showToast('삭제 실패: ' + (e.message||e)); }
  },
};

/* ---------------- 관리자: 의견·문제 '해결됐어요' 알림 표시 (2026-10-20h) ---------------- */
function fbNotifyLine(r){
  if(r.status !== '처리 완료') return `<small class="fb-notify">'처리 완료'로 바꾸면 ${escapeHtml(fbUserName(r.user_id))} 님께 '해결됐어요' 알림이 가요.</small>`;
  if(!r.replied_at) return '<small class="fb-notify">알림 없이 처리 완료됨 (알림 기능 전에 끝낸 글)</small>';
  const what = (r.reply || '').trim() ? '해결 알림·답장' : '해결 알림';
  return r.reply_seen_at ? `<small class="fb-notify ok">✓ ${what} 보냄 · <span class="nw">${ntMD(r.reply_seen_at)}에 확인함</span></small>` : `<small class="fb-notify wait">✓ ${what} 보냄 · <span class="nw">아직 안 봄</span></small>`;
}
/* 2026-10-29c 관리자 메모 → '면접자에게 보낼 답장' (feedback.reply). 처리 완료 알림을 누르면 면접자가 '담당자 답장'으로 봄 */
function fbReplyHint(r){
  return r.status === '처리 완료'
    ? '<small class="fb-notify">저장하면 면접자 알림(종)에 답장이 새로 떠요.</small>'
    : '<small class="fb-notify">미리 적어 둘 수 있어요. \'처리 완료\'로 바꿀 때 알림과 함께 보여요.</small>';
}
async function saveFbReply(id){
  const el = document.getElementById('fb-note-' + id); if(!el) return;
  const r = (state.feedbackRows||[]).find(x=>x.id===id); if(!r) return;
  const text = el.value.trim().slice(0, 600);
  const prev = (r.reply != null ? r.reply : (r.admin_note || '')).trim();
  const patch = { reply: text || null };
  const done = r.status === '처리 완료';
  if(done && text && text !== prev){ patch.replied_at = new Date().toISOString(); patch.reply_seen_at = null; }   // 처리 완료 뒤 답장을 새로 쓰면 다시 알림
  try{
    const { error } = await sb.from('feedback').update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq('id', id);
    if(error) throw error;
    Object.assign(r, patch);
    const who = fbUserName(r.user_id);
    showToast(!text ? '답장을 비웠어요.' : done ? (patch.replied_at ? `답장을 저장했어요. ${who ? who + ' 님' : '보낸 사람'}께 알림이 가요.` : '답장을 저장했어요.') : "답장을 저장했어요. '처리 완료'로 바꾸면 알림과 함께 보여요.", 'ok');
    renderFeedback();
  }catch(e){ showToast('저장 실패: ' + (e.message||e)); }
}

const Activity = {
  disabled:false, warned:false, hb:null, cur:null,
  async log(event, detail){
    if(!state.currentUser || this.disabled) return;
    try{
      const { error } = await sb.from('activity_log').insert({ user_id: state.currentUser.id, event, detail: detail||null });
      if(error) this._fail(error);
    }catch(e){ this._fail(e); }
  },
  async setPresence(screen, extra){
    if(!state.currentUser || this.disabled) return;
    this.cur = Object.assign({ screen }, extra||{});
    const pushed = await this._push();
    if(!this.hb && pushed !== false) this.hb = setInterval(()=>{ if(document.visibilityState==='visible') this._push(); }, 30000);   // 2026-12-07 로그인이 끊겨 401이면(_push가 false) 반복을 켜지 않음
  },
  async _push(){
    if(!state.currentUser || !this.cur || this.disabled) return;   // 2026-12-07 표가 없어 끈 뒤에도 30초마다 보내던 것 (disabled 확인)
    try{
      const row = { user_id: state.currentUser.id, screen: this.cur.screen, field_name: this.cur.field||null, mode: this.cur.mode||null, question_no: this.cur.q!=null ? this.cur.q : null, updated_at: new Date().toISOString() };
      const { error, status } = await sb.from('user_presence').upsert(row, { onConflict:'user_id' });
      // 2026-12-07 로그인이 끊긴 채(계정 삭제·다른 기기 로그인 등) 화면이 열려 있으면 30초마다 401이 끝없이 쌓였음(12-03 서버 기록 114건)
      //   → 401이면 30초 반복만 멈춤. 다음에 화면을 옮겨 setPresence가 불리면(다시 로그인 포함) 다시 시작
      if(status === 401){ if(this.hb){ clearInterval(this.hb); this.hb = null; } return false; }
      if(error) this._fail(error);
    }catch(e){ this._fail(e); }
  },
  async offline(){
    if(!state.currentUser) return;
    if(this.hb){ clearInterval(this.hb); this.hb=null; }
    this.cur = { screen:'offline' }; await this._push(); this.cur = null;
  },
  _fail(e){
    const msg = (e && e.message) || String(e);
    // 테이블이 아직 없으면(SQL 미실행) 한 번만 안내하고 이후 조용히 끔
    // 2026-12-07 예전엔 오류 글에 표 이름만 있어도(권한 거절 'row-level security … "user_presence"', 지운 계정의 409 등) 표가 없다고 보고 끝까지 꺼 버렸음 → 정말 표가 없을 때만
    if((e && (e.code === '42P01' || e.code === 'PGRST205')) || /does not exist|schema cache|could not find the table/i.test(msg)){ this.disabled = true; if(!this.warned){ this.warned=true; console.warn('[접속 기록 비활성] supabase/sql/step5b_activity.sql을 실행하면 켜져요:', msg); } }
    else console.warn('[접속 기록 실패]', msg);
  },
};
/* ---------------- 2026-10-21a 질문 준비 화면 이용 기록 (practice_visits) ----------------
   면접자가 '질문 준비'(질문 의도·참고 문장)에 들어오면 방문 한 줄을 만들고, 머무는 동안 30초마다
   실제로 본 시간(화면이 켜져 있고 5분 안에 손댄 시간)·펼쳐 본 질문을 갱신 → 관리자 '접속 현황'에서 확인.
   관리자 계정은 기록하지 않음. 저장은 화면을 닫는 순간에도 가도록 keepalive 요청으로 보냄. */

/* 2026-10-21p 질문 준비 화면 보호 (면접자만, 관리자는 제외)
   - 글자 선택·복사·잘라내기·오른쪽 클릭·끌기·인쇄(PDF 저장)·Ctrl/Cmd+C·A·P·S·U 막기
   - PC 캡처 방해: PrintScreen을 누르면 클립보드를 비우고 잠깐 가림, Windows/⌘ 키(캡처 단축키의 시작)나 창을 벗어나면 내용을 흐리게 가림
   - 시도는 activity_log 'capture_try'로 남김(같은 방법은 1분에 한 번) → 관리자 접속 현황·현황 요약에 보임
   ※ 휴대폰 자체 캡처·화면 녹화는 웹페이지가 막을 수 없음 */
const PracticeGuard = {
  on:false, _logT:{}, _toastT:0, _hideT:null, _bound:false,
  set(active){
    const cu = state.currentUser; const staff = !!(cu && cu.isStaff);   // 직원 계정도 제외 (2026-10-21s profiles.is_staff)
    const want = !!(active && cu && !cu.isAdmin && !staff);
    this.on = want; document.body.classList.toggle('pq-guard', want);
    if(!want) this.show(true);
    if(want && !this._bound) this.bind();
  },
  inPractice(el){ return !!(el && el.closest && el.closest('#screen-practice, #modal-mynote')); },
  isField(el){ return !!(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]')); },
  note(how, toast){
    const now = Date.now();
    if(toast !== false && now - this._toastT > 2500){ this._toastT = now; try{ showToast('질문 준비 화면의 내용은 복사·캡처할 수 없어요.', 'warn'); }catch(_){} }
    if(this._logT[how] && now - this._logT[how] < 60000) return; this._logT[how] = now;
    try{ Activity.log('capture_try', { how, field: state.selectedField ? state.selectedField.name : null }); }catch(_){}
  },
  hide(ms){ if(!this.on) return; clearTimeout(this._hideT); document.body.classList.add('pq-hide'); if(ms) this._hideT = setTimeout(()=>this.show(), ms); },
  show(force){ clearTimeout(this._hideT); if(force || document.hasFocus()) document.body.classList.remove('pq-hide'); },
  clearClip(){ try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('').catch(()=>{}); }catch(_){} },
  bind(){
    this._bound = true; const G = this;
    const block = (how, toast)=>(e)=>{ if(!G.on) return; const t = e.target; if(!G.inPractice(t) && !(how==='복사' && G.selInPractice())) return; if(G.isField(t)) return; e.preventDefault(); G.note(how, toast); };
    document.addEventListener('copy', block('복사'), true);
    document.addEventListener('cut', block('복사'), true);
    document.addEventListener('contextmenu', block('오른쪽 클릭·길게 누르기'), true);
    document.addEventListener('dragstart', block('끌어서 옮기기', false), true);
    document.addEventListener('selectstart', (e)=>{ if(G.on && G.inPractice(e.target) && !G.isField(e.target)) e.preventDefault(); }, true);
    document.addEventListener('keydown', (e)=>{
      if(!G.on) return;
      if(e.key === 'PrintScreen'){ G.clearClip(); G.hide(1800); G.note('PrintScreen'); return; }
      if(e.key === 'Meta' || e.key === 'OS'){ G.hide(); return; }   // Windows 키(+Shift+S)·Mac ⌘(+Shift+3/4/5) 캡처의 시작
      if(e.metaKey && e.shiftKey && /^[345sS]$/.test(e.key)){ G.hide(2500); G.note('캡처 단축키'); return; }
      const mod = e.ctrlKey || e.metaKey; if(!mod) return;
      const k = String(e.key||'').toLowerCase();
      if(k === 'a' && G.isField(document.activeElement)) return;
      if(k === 'c' || k === 'x'){ if(G.isField(document.activeElement)) return; e.preventDefault(); G.note('복사'); return; }
      if(k === 'a' || k === 'p' || k === 's' || k === 'u'){ e.preventDefault(); G.note(k==='p' ? '인쇄' : k==='s' ? '페이지 저장' : k==='u' ? '소스 보기' : '전체 선택'); }
    }, true);
    document.addEventListener('keyup', (e)=>{
      if(!G.on) return;
      if(e.key === 'PrintScreen'){ G.clearClip(); G.hide(1800); G.note('PrintScreen'); return; }
      if(e.key === 'Meta' || e.key === 'OS') setTimeout(()=>G.show(), 400);
    }, true);
    window.addEventListener('beforeprint', ()=>{ if(G.on) G.note('인쇄', false); });
    window.addEventListener('blur', ()=>{ if(G.on) G.hide(); });
    window.addEventListener('focus', ()=>{ if(G.on) setTimeout(()=>G.show(), 150); });
    document.addEventListener('visibilitychange', ()=>{ if(!G.on) return; if(document.visibilityState === 'hidden') G.hide(); else setTimeout(()=>G.show(), 150); });
    const sh = document.getElementById('pq-shield'); if(sh) sh.addEventListener('pointerdown', ()=>{ try{ window.focus(); }catch(_){} G.show(true); });
  },
  selInPractice(){ try{ const s = window.getSelection(); return !!(s && s.anchorNode && this.inPractice(s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement)); }catch(_){ return false; } },
};
/* 2026-10-22t: 질문 준비 화면 — 취약한 질문 체크(★)와 질문별 '내 답변' (직원 의견)
   DB practice_notes(step33)에 저장해 PC·휴대폰 어디서나 같게 보이고, 안 되면 이 기기에만 저장했다가 다음에 올림.
   관리자는 면접자 상세에서 읽기만 함(면접자 화면에는 표시 없음). */
const PNotes = {
  map: new Map(), uid: null, loaded: false, timers: {},
  key(q){ return String(q || '').replace(/\s+/g, ' ').trim().slice(0, 300); },
  _lk(){ return 'stenotalk_pnotes_' + (this.uid || 'guest'); },
  _saveLocal(){ try{ localStorage.setItem(this._lk(), JSON.stringify([...this.map.values()])); this._lsOk = true; }catch(_){ this._lsOk = false; } },   // 2026-12-09 _lsOk: 이 기기에 쓰였는지 (저장 공간이 가득 차면 false)
  _ensureUser(){ const u = state.currentUser; if(!u) return false; if(this.uid !== u.id){ this.uid = u.id; this.map = new Map(); this.loaded = false; try{ (JSON.parse(localStorage.getItem(this._lk()) || '[]') || []).forEach(r=>{ if(r && r.q_key) this.map.set(r.q_key, r); }); }catch(_){} } return true; },
  async load(){
    if(!this._ensureUser() || this.loaded) return;
    try{
      const { data, error } = await sb.from('practice_notes').select('q_key,q_text,field_id,starred,my_answer,updated_at').eq('user_id', this.uid);
      if(error) throw error;
      (data || []).forEach(r=>{ const loc = this.map.get(r.q_key); if(!loc || !loc.dirty || String(loc.updated_at || '') <= String(r.updated_at || '')) this.map.set(r.q_key, Object.assign({}, r, { dirty:false })); });
      this.loaded = true; this._saveLocal();
      [...this.map.values()].filter(r=>r.dirty).forEach(r=>this.push(r.q_key));
    }catch(e){ console.warn('[내 답변 불러오기 실패 → 이 기기 기록 사용]', e.message || e); this.loaded = true; }
  },
  get(q){ this._ensureUser(); return this.map.get(this.key(q)); },
  isStarred(q){ const r = this.get(q); return !!(r && r.starred); },
  starred(){ this._ensureUser(); return [...this.map.values()].filter(r=>r.starred); },
  set(q, patch){
    this._ensureUser(); const k = this.key(q); if(!k) return null;
    const r = Object.assign({ q_key:k, q_text:String(q).slice(0, 500), field_id:(state.selectedField && state.selectedField.id) || '', starred:false, my_answer:'' }, this.map.get(k) || {}, patch, { updated_at:new Date().toISOString(), dirty:true });
    this.map.set(k, r); this._saveLocal(); return r;
  },
  async push(k){
    const r = this.map.get(k); if(!r || !this.uid) return false;
    try{
      const { error } = await sb.from('practice_notes').upsert({ user_id:this.uid, q_key:r.q_key, q_text:r.q_text, field_id:r.field_id || '', starred:!!r.starred, my_answer:String(r.my_answer || '').slice(0, 3000), updated_at:r.updated_at }, { onConflict:'user_id,q_key' });
      if(error) throw error;
      r.dirty = false; this._saveLocal(); return true;
    }catch(e){ console.warn('[내 답변 저장 실패 → 이 기기에만 저장]', e.message || e); return false; }
  },
  toggleStar(btn){
    const it = btn.closest('.qa-item'); if(!it) return;
    const on = !this.isStarred(it.dataset.q);
    this.set(it.dataset.q, { starred:on }); this.push(this.key(it.dataset.q));
    this.paintItem(it);
    try{ showToast(on ? '취약한 질문으로 체크했어요. 위쪽 "★ 체크한 질문"에서 모아 볼 수 있어요.' : '체크를 풀었어요.', on ? 'ok' : 'info'); }catch(_){}
    if(state.practiceSeen === 'star') filterPracticeQA(); else this.paintBar();
  },
  /** 2026-10-22t: 내 답변은 카드 안에 큰 칸을 두지 않고 팝업(휴대폰은 아래에서 올라오는 창)에서 씀. 카드에는 버튼과 두 줄 미리 보기만 */
  _editQ: null,
  _modal(){
    let m = document.getElementById('modal-mynote'); if(m) return m;
    m = document.createElement('div'); m.className = 'modal-overlay mn-overlay'; m.id = 'modal-mynote';
    m.innerHTML = `<div class="modal-box mn-box" role="dialog" aria-modal="true" aria-labelledby="mn-q">
      <div class="mn-head"><div><span class="mn-kicker">내 답변</span><h3 id="mn-q"></h3></div><button type="button" class="mn-x" onclick="PNotes.closeEditor()" aria-label="닫기">✕</button></div>
      <div class="mn-body">
        <details class="mn-ref" id="mn-ref"><summary>참고 문장 보기</summary><p id="mn-ref-text"></p></details>
        <textarea id="mn-ta" class="mn-ta" maxlength="3000" placeholder="면접에서 말할 내 답변을 적어 두세요. 적는 대로 저장돼요.&#10;예) 결론 한 문장 → 이유 → 내 경험 순서로" oninput="PNotes.onInput(this)"></textarea>
        <div class="mn-meta"><span id="mn-st"></span><span id="mn-n">0 / 3000</span></div>
      </div>
      <div class="mn-foot"><button type="button" class="mn-star" id="mn-star" onclick="PNotes.toggleStarEditor()">☆ 취약 질문 체크</button><button type="button" class="btn btn-solid mn-done" onclick="PNotes.closeEditor()">완료</button></div>
    </div>`;
    // 2026-10-22u: 바깥을 눌러도 닫히지 않음 — 쓰던 창이 갑자기 사라지지 않게 ✕나 '완료'로만 닫음
    document.body.appendChild(m); return m;
  },
  openEditor(el){
    const it = el.closest('.qa-item'); if(!it) return;
    const q = it.dataset.q; this._editQ = q; this._editItem = it;
    const m = this._modal(), r = this.get(q), src = (state.pQAMap && state.pQAMap.get(this.key(q))) || {};
    document.getElementById('mn-q').textContent = q;
    const ref = document.getElementById('mn-ref'); ref.style.display = src.ref ? '' : 'none'; ref.open = false; document.getElementById('mn-ref-text').textContent = src.ref || '';
    const ta = document.getElementById('mn-ta'); ta.value = (r && r.my_answer) || '';
    document.getElementById('mn-st').textContent = r && r.my_answer ? '저장됨' : '';
    document.getElementById('mn-n').textContent = `${ta.value.length} / 3000`;
    this._paintEditorStar();
    m.classList.add('active'); document.body.classList.add('mn-open');
    setTimeout(()=>{ try{ ta.focus({ preventScroll:true }); const L = ta.value.length; ta.setSelectionRange(L, L); }catch(_){} }, 60);
  },
  closeEditor(){
    const m = document.getElementById('modal-mynote'); if(!m) return;
    const k = this.key(this._editQ || ''); if(this.timers[k]){ clearTimeout(this.timers[k]); this.timers[k] = null; this.push(k); }
    m.classList.remove('active'); document.body.classList.remove('mn-open');
    if(this._editItem) this.paintItem(this._editItem);
    this.paintBar();
  },
  _paintEditorStar(){ const b = document.getElementById('mn-star'); if(!b) return; const on = this.isStarred(this._editQ); b.textContent = on ? '★ 취약 질문으로 체크됨' : '☆ 취약 질문 체크'; b.classList.toggle('on', on); },
  toggleStarEditor(){ if(!this._editQ) return; const on = !this.isStarred(this._editQ); this.set(this._editQ, { starred:on }); this.push(this.key(this._editQ)); this._paintEditorStar(); if(this._editItem) this.paintItem(this._editItem); },
  onInput(ta){
    const q = this._editQ; if(!q) return; const k = this.key(q); this.set(q, { my_answer: ta.value });
    const st = document.getElementById('mn-st'), n = document.getElementById('mn-n'); if(st) st.textContent = '저장 중…'; if(n) n.textContent = `${ta.value.length} / 3000`;
    clearTimeout(this.timers[k]);
    this.timers[k] = setTimeout(async ()=>{ this.timers[k] = null; const ok = await this.push(k); if(st && this._editQ === q) st.textContent = ok ? '저장됨' : this._lsOk === false ? '저장하지 못했어요 — 연결을 확인해 주세요' : '이 기기에 저장됨'; }, 900);   // 2026-12-09 서버·이 기기 둘 다 못 썼는데 '이 기기에 저장됨'이라 하던 것
  },
  paintItem(it){
    const r = this.get(it.dataset.q), on = !!(r && r.starred);
    const b = it.querySelector('.qa-star'); if(b){ b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    it.classList.toggle('starred', on);
    const has = !!(r && r.my_answer && r.my_answer.trim());
    const btn = it.querySelector('.qa-my-btn'); if(btn) btn.textContent = has ? '✎ 내 답변 고치기' : '✎ 내 답변 쓰기';
    const pv = it.querySelector('.qa-my-prev'); if(pv) pv.textContent = has ? r.my_answer.trim() : '';
    it.classList.toggle('has-my', has);
  },
  paint(){ document.querySelectorAll('#screen-practice .qa-item').forEach(it=>this.paintItem(it)); this.paintBar(); },
  paintBar(){
    const items = [...document.querySelectorAll('#screen-practice .qa-item')].filter(it=>this.isStarred(it.dataset.q));
    const n = items.length, nEl = document.getElementById('p3-star-n'); if(nEl) nEl.textContent = n;
    { const qb = document.getElementById('p3-star-quick'), qn = document.getElementById('p3-star-qn'); if(qb) qb.hidden = !n; if(qn) qn.textContent = n; }
    const bar = document.getElementById('p3-star-bar'), txt = document.getElementById('p3-star-txt');
    if(bar){ bar.hidden = !(state.practiceSeen === 'star' && n > 0); if(txt) txt.innerHTML = `체크한 질문 <b>${n}</b>개 · 내 답변 ${items.filter(it=>{ const r = this.get(it.dataset.q); return r && r.my_answer; }).length}개 작성`; }
  },
  /** 휴대폰에서 면접 직전 바로: 체크한 질문만 펼쳐 보기 */
  showStarred(){
    setPracticeSeen('star');
    document.querySelectorAll('#screen-practice .qa-item.starred').forEach(it=>{ const b = it.closest('.qa-cat-block'); if(b) b.classList.add('open'); });
    const t = document.getElementById('p3-seen'); if(t){ const y = t.getBoundingClientRect().top + window.scrollY - 90; window.scrollTo({ top: Math.max(0, y), behavior:'smooth' }); }
  },
  /** 체크한 질문으로 복습 면접 (최대 10개) */
  practice(){
    const items = [...document.querySelectorAll('#screen-practice .qa-item')].filter(it=>this.isStarred(it.dataset.q)).map(it=>(state.pQAMap && state.pQAMap.get(this.key(it.dataset.q))) || { q: it.dataset.q });
    const uniq = []; const seen = new Set(); items.forEach(x=>{ const k = this.key(x.q); if(!seen.has(k)){ seen.add(k); uniq.push(x); } });
    if(!uniq.length){ showToast('먼저 질문 왼쪽의 ☆를 눌러 체크해 주세요.', 'info'); return; }
    const pick = uniq.slice().sort(()=>Math.random() - 0.5).slice(0, 10);
    state.reviewOverride = pick.map(x=>({ q:x.q, ref:x.ref || null, hint:x.hint, diff:x.diff, review:true })); state.reviewLabel = '체크해 둔 질문';
    try{ Activity.log('star_practice', { count: pick.length }); }catch(_){}
    if(uniq.length > 10) showToast(`체크한 질문 ${uniq.length}개 중 10개를 골라 연습해요.`, 'info');
    showScreen('screen-dashboard'); renderDashboard();
    openReviewFlow();
  },
  /** 관리자: 면접자 상세에 체크한 질문·내 답변 */
  async adminHtml(userId){
    try{
      const { data, error } = await sb.from('practice_notes').select('q_text,field_id,starred,my_answer,updated_at').eq('user_id', userId).order('updated_at', { ascending:false }).limit(200);
      if(error) throw error;
      const rows = (data || []).filter(r=>r.starred || (r.my_answer && r.my_answer.trim()));
      if(!rows.length) return '';
      const fname = id=>{ const f = (typeof FIELDS !== 'undefined' ? FIELDS : []).find(x=>x.id === id); return f ? f.name : ''; };
      const nStar = rows.filter(r=>r.starred).length, nAns = rows.filter(r=>r.my_answer && r.my_answer.trim()).length;
      return `<details class="au-notes-box"><summary><b>체크한 질문 · 내 답변</b><small>체크 ${nStar}개 · 답변 ${nAns}개 · 면접자가 질문 준비 화면에 적어 둔 것</small></summary>`
        + rows.map(r=>`<div class="au-note"><div class="au-note-q">${r.starred ? '<span class="au-note-star">★</span>' : ''}${escapeHtml(r.q_text || '')}${r.field_id ? ` <small>${escapeHtml(fname(r.field_id))}</small>` : ''}</div>${r.my_answer && r.my_answer.trim() ? `<div class="au-note-a">${escapeHtml(r.my_answer)}</div>` : '<div class="au-note-a empty">내 답변은 아직 없어요</div>'}<div class="au-note-t">${formatDateShort(r.updated_at)}</div></div>`).join('')
        + `</details>`;
    }catch(e){ console.warn('[내 답변 불러오기 실패]', e.message || e); return ''; }
  },
};
const PracticeTrack = {
  v:null, off:false, _tick:null, _save:null, _last:0, lastAct:0, dirty:false, _tok:'', IDLE:5*60*1000,
  can(){ return !!(state.currentUser && !state.currentUser.isAdmin && !this.off); },
  newId(){
    try{ if(crypto.randomUUID) return crypto.randomUUID(); }catch(_){}
    const b = new Uint8Array(16); try{ crypto.getRandomValues(b); }catch(_){ for(let i=0;i<16;i++) b[i] = Math.floor(Math.random()*256); }
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map(x=>x.toString(16).padStart(2,'0')).join('');
    return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
  },
  start(field, total){
    if(this.v && this.v.field_id === field.id){ this.v.total = total; this.dirty = true; return; }   // 문항을 다 불러와 같은 화면을 다시 그린 경우
    this.end('other');
    if(!this.can()) return;
    this.v = { id:this.newId(), field_id:field.id, field_name:field.name || '', started_at:new Date().toISOString(), secs:0, viewed:new Set(), total, next:null };
    this._last = this.lastAct = Date.now(); this.dirty = true;
    clearInterval(this._tick); clearInterval(this._save);
    this._tick = setInterval(()=>this.tick(), 5000);
    this._save = setInterval(()=>{ if(this.dirty) this.save(); }, 30000);
    this.save();
  },
  act(){ if(this.v) this.lastAct = Date.now(); },
  tick(){
    if(!this.v) return; const now = Date.now(); const dt = Math.min(6000, now - this._last); this._last = now;
    if(document.visibilityState === 'visible' && now - this.lastAct < this.IDLE){ this.v.secs += dt/1000; this.dirty = true; }
  },
  view(q){ if(!this.v || !q) return; this.act(); if(!this.v.viewed.has(q) && this.v.viewed.size < 1000){ this.v.viewed.add(q); this.dirty = true; } },
  wentSetup(){ if(this.v){ this.v.next = 'setup'; this.dirty = true; this.save(); } },
  row(){
    const v = this.v; return { id:v.id, user_id:state.currentUser.id, field_id:v.field_id, field_name:v.field_name, started_at:v.started_at, updated_at:new Date().toISOString(),
      active_secs:Math.min(86400, Math.round(v.secs)), viewed_count:v.viewed.size, viewed_q:[...v.viewed], total_q:v.total||0, next_step:v.next };
  },
  async token(){ try{ const { data } = await sb.auth.getSession(); const t = data && data.session && data.session.access_token; if(t) this._tok = t; }catch(_){} return this._tok; },
  send(row, tok){
    return fetch(SUPABASE_URL + '/rest/v1/practice_visits?on_conflict=id', { method:'POST', keepalive:true,
      headers:{ 'apikey':SUPABASE_ANON_KEY, 'Authorization':'Bearer ' + tok, 'Content-Type':'application/json', 'Prefer':'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(row) });
  },
  async save(){
    if(!this.v || !state.currentUser) return; this.dirty = false;
    const row = this.row(); const tok = await this.token(); if(!tok) return;
    try{
      const r = await this.send(row, tok);
      if(!r.ok){ const t = await r.text().catch(()=>''); if(/practice_visits|relation|schema cache/i.test(t)){ this.off = true; console.warn('[질문 준비 기록 꺼짐] step25 SQL이 필요해요'); } else console.warn('[질문 준비 기록 실패]', r.status, t.slice(0,160)); }
    }catch(e){ this.dirty = true; console.warn('[질문 준비 기록 실패]', e.message || e); }
  },
  /** 화면을 떠날 때 — 마지막 한 번 저장 (닫히는 중에도 가도록 저장해 둔 토큰으로 바로 보냄) */
  end(next){
    if(!this.v) return;
    this.tick(); if(!this.v.next) this.v.next = next || 'other';
    const row = state.currentUser ? this.row() : null; const tok = this._tok;
    clearInterval(this._tick); clearInterval(this._save); this._tick = this._save = null; this.v = null;
    if(row && tok) try{ this.send(row, tok).catch(()=>{}); }catch(_){}
  },
};
['click','keydown','scroll','touchstart','input'].forEach(ev=>document.addEventListener(ev, ()=>{ if(PracticeTrack.v) PracticeTrack.act(); }, { passive:true, capture:true }));
document.addEventListener('visibilitychange', ()=>{ if(!PracticeTrack.v) return; if(document.visibilityState === 'hidden'){ PracticeTrack.tick(); PracticeTrack.save(); } else { PracticeTrack._last = Date.now(); PracticeTrack.act(); } });
window.addEventListener('pagehide', ()=>{ try{ PracticeTrack.end('other'); }catch(_){} });
const ACTIVITY_LABEL = { answers_fixed:'지난 답변 바로잡기', abort_reason:'그만둔 이유', trial_open:'3분 체험 열기', rehearsal_skipped:'리허설 건너뜀', answer_confirm:'답변 완료 확인', takeover_ask:'다른 기기 면접 중 확인', practice_view:'질문 준비', login:'로그인', logout:'로그아웃', interview_start:'면접 시작', interview_end:'면접 종료', interview_abort:'면접 중단', password_reset:'임시 비밀번호 발급', password_changed:'새 비밀번호 설정', intro_coach:'자기소개 대본 생성', intro_coach_practice:'자기소개 연습', capture_try:'복사·캡처 시도' };
const ACTIVITY_CLS = { practice_view:'prep', login:'login', logout:'logout', interview_start:'start', interview_end:'end', interview_abort:'abort', password_reset:'logout', password_changed:'login', intro_coach:'start', intro_coach_practice:'end', capture_try:'abort' };
function presenceLabel(p){
  if(!p) return '';
  if(p.screen==='interview') return `<b>${escapeHtml(p.field_name||'')}</b> ${p.mode==='rehearsal' ? '리허설' : 'AI 대화 면접'}${p.question_no ? ' · 질문 '+p.question_no : ''} 진행 중`;
  if(p.screen==='practice') return `<b>${escapeHtml(p.field_name||'')}</b> 질문 준비 보는 중`;
  if(p.screen==='result') return '결과 화면 보는 중';
  if(p.screen==='admin') return '관리자 화면';
  if(p.screen==='dashboard') return '대시보드';
  return escapeHtml(p.screen||'');
}
/** 관리자: 기기 사용이 의심스러운지 (최근 7일 기기 3대 이상 또는 다른 기기로 넘어간 로그인 4회 이상) */
function adminDeviceInfo(uid){
  const s = (state.adminSessions||{})[uid] || null, d = (state.adminDevices||{})[uid] || null;
  const dev7 = d ? d.dev7.size : 0, rep7 = d ? d.replaced7 : 0;
  return { s, d, dev7, rep7, warn: dev7 >= 3 || rep7 >= 4 };
}
function agoLabel(iso){
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime())/1000));
  if(s < 60) return s+'초 전'; if(s < 3600) return Math.floor(s/60)+'분 전'; if(s < 86400) return Math.floor(s/3600)+'시간 전'; return Math.floor(s/86400)+'일 전';
}
let liveTimer = null;
function startLiveRefresh(){ stopLiveRefresh(); refreshLiveView(); liveTimer = setInterval(()=>{ if(state.adminView==='live' && document.visibilityState==='visible') refreshLiveView(); }, 15000); }
function stopLiveRefresh(){ if(liveTimer){ clearInterval(liveTimer); liveTimer=null; } }
async function refreshLiveView(){
  const note = document.getElementById('live-note');
  const users = state.adminUsers || [];
  const nameOf = id=>{ const u=users.find(x=>x.id===id); return u ? (u.name||'') : '(삭제된 계정)'; };
  // 1) 현재 접속 (90초 안에 신호가 온 사람)
  let presence = [], logs = [], tableMissing = false, logCap = false, loginLogs = null;
  try{
    const r1 = await sbAll(()=>sb.from('user_presence').select('*').order('updated_at', {ascending:false}).order('user_id'));
    if(r1.error) throw r1.error; presence = r1.data || [];
    const since = new Date(Date.now() - 30*86400000).toISOString();
    const r2 = await sbAll(()=>sb.from('activity_log').select('*').gte('created_at', since).order('created_at', {ascending:false}), 20000);
    if(r2.error) throw r2.error; logs = (r2.data || []).slice().sort((a,b)=>new Date(b.created_at) - new Date(a.created_at));
    // 2026-12-09 활동이 많아 2만 건에서 잘리면 그보다 앞에 마지막으로 로그인한 학생이 '최근 30일 접속 없음'으로, 오늘·이번 주 로그인 수도 적게 나오던 것 → 잘렸을 때만 로그인 기록을 따로 받아 셈
    if(logs.length >= 20000){ logCap = true; try{ const r4 = await sbAll(()=>sb.from('activity_log').select('user_id,event,created_at').eq('event', 'login').gte('created_at', since).order('created_at', {ascending:false}), 20000); if(!r4.error) loginLogs = r4.data || []; }catch(_){} }
  }catch(e){ tableMissing = true; console.warn('[접속 현황 읽기 실패]', e.message||e); }
  // 2026-10-21a 질문 준비 화면 방문 (최근 30일)
  try{
    const since30 = new Date(Date.now() - 30*86400000).toISOString();
    const r3 = await sbAll(()=>sb.from('practice_visits').select('id,user_id,field_id,field_name,started_at,updated_at,active_secs,viewed_count,viewed_q,total_q,next_step').gte('started_at', since30).order('started_at', {ascending:false}), 5000);
    if(r3.error) throw r3.error; state.livePractice = r3.data || []; state.livePracticeMissing = false;
  }catch(e){ state.livePractice = []; state.livePracticeMissing = /practice_visits|relation|schema cache/i.test((e && e.message) || ''); console.warn('[질문 준비 기록 읽기 실패]', (e && e.message) || e); }
  if(note){ note.style.display = tableMissing ? '' : 'none'; if(tableMissing) note.textContent = '접속 기록 표가 아직 없어요. supabase/sql/step5b_activity.sql 을 SQL Editor에서 실행하면 이 화면이 채워집니다.'; }
  if(note && !tableMissing && logCap){ note.style.display = ''; note.textContent = '최근 30일 활동이 많아 최근 2만 건만 보여요 (타임라인·면접 시작 수). 로그인·미접속은 로그인 기록을 따로 세었어요.'; }
  state.liveLogs = logs;
  const now = Date.now();
  const online = presence.filter(p=>p.screen!=='offline' && now - new Date(p.updated_at).getTime() < 90000);
  const practicing = online.filter(p=>p.screen==='interview');
  const dayAgo = now - 86400000, weekAgo = now - 7*86400000, todayStart = new Date(); todayStart.setHours(0,0,0,0);
  const loginUsers = (evs)=>new Set(evs.filter(l=>l.event==='login').map(l=>l.user_id)).size;
  const lgs = loginLogs || logs;   // 2026-12-09 잘렸으면 따로 받은 로그인 기록으로
  const todayLogins = loginUsers(lgs.filter(l=>new Date(l.created_at) >= todayStart));
  const weekLogins = loginUsers(lgs.filter(l=>new Date(l.created_at).getTime() >= weekAgo));
  const todayPractice = logs.filter(l=>l.event==='interview_end' && new Date(l.created_at) >= todayStart).length;
  // 2일 이상 미접속 (권한 있고 이용 기간이 남은 사람 기준) — 베타 기간 독려 연락용
  const inactiveRows = (()=>{
    const lastLogin = {}; lgs.forEach(l=>{ if(l.event==='login' && !lastLogin[l.user_id]) lastLogin[l.user_id] = l.created_at; });
    const onlineIds = new Set(online.map(p=>p.user_id));
    const targets = users.filter(u=>isStudentAcct(u) && (u.allowed_fields||[]).length && !accessInfo(u.access_until).expired && !onlineIds.has(u.id));
    const rows = targets.map(u=>{ const t = lastLogin[u.id] ? new Date(lastLogin[u.id]).getTime() : null; return { u, t, days: t ? Math.floor((now - t)/86400000) : null }; })
      .filter(x=>x.t === null || x.days >= 2).sort((a,b)=>(b.days==null?999:b.days)-(a.days==null?999:a.days));
    return { rows, targets };
  })();
  // 2026-10-22f 관리자 홈처럼 면접자와 직원·관리자를 나눠 셈 (관리자 본인은 직원·관리자에서도 뺌)
  const uById = {}; users.forEach(u=>{ uById[u.id] = u; });
  const meId = state.currentUser && state.currentUser.id;
  const onStu = online.filter(p=>isStudentAcct(uById[p.user_id]));
  const onStaff = online.filter(p=>uById[p.user_id] && !isStudentAcct(uById[p.user_id]) && p.user_id !== meId);
  const practStu = practicing.filter(p=>isStudentAcct(uById[p.user_id]));
  document.getElementById('live-stats').innerHTML =
      statTile(`${onStu.length}<i>명</i>`, '면접자 접속', {cls: onStu.length?'live':'', foot: `직원·관리자 접속 ${onStaff.length}명 (나 빼고)`})
    + statTile(`${practStu.length}<i>명</i>`, '면접 진행 중', {cls: practStu.length?'live':'', foot:'면접자 중 지금 면접 화면에 있는 사람'})
    + statTile(`${todayLogins}<i>명</i>`, '오늘 활동', {foot:`오늘 로그인한 사람 · 완료 면접 ${todayPractice}건 · 최근 7일 ${weekLogins}명`})
    + statTile(`${inactiveRows.rows.length}<i>명</i>`, '장기 미접속', {cls: inactiveRows.rows.length?'warn':'', foot:'이용 중인데 2일 이상 접속 없음'});
  // 최근 7일 · 날짜별 들어온 사람 수 / 끝낸 면접 수 (두 색 막대)
  const chartEl = document.getElementById('live-chart');
  if(chartEl){
    const days = []; for(let i=6;i>=0;i--){ const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-i); days.push(d); }
    const rows = days.map(d=>{ const s = d.getTime(), e = s + 86400000; const inDay = logs.filter(l=>{ const t = new Date(l.created_at).getTime(); return t >= s && t < e; });
      return { d, people: new Set(inDay.filter(l=>l.event==='login').map(l=>l.user_id)).size, ends: inDay.filter(l=>l.event==='interview_end').length }; });
    const max = Math.max(1, ...rows.map(r=>Math.max(r.people, r.ends)));
    const wd = ['일','월','화','수','목','금','토'];
    chartEl.innerHTML = tableMissing ? '' : `<div class="live-chart-head"><div><b>최근 7일 활동</b><small>날짜별로 들어온 사람 수와 끝낸 면접 수</small></div>
        <div class="live-legend"><span><i class="a"></i>들어온 사람</span><span><i class="b"></i>끝낸 면접</span></div></div>
      <div class="live-chart-bars">${rows.map((r,i)=>`<div class="lc-day${i===6?' today':''}${(r.d.getDay()===0||r.d.getDay()===6)?' wk':''}" title="${r.d.getMonth()+1}/${r.d.getDate()} · 들어온 사람 ${r.people}명 · 끝낸 면접 ${r.ends}건">
          <div class="lc-pair"><div class="lc-bar a${r.people?'':' zero'}"><b>${r.people||''}</b><i style="height:${Math.max(4, Math.round(r.people/max*78))}%"></i></div><div class="lc-bar b${r.ends?'':' zero'}"><b>${r.ends||''}</b><i style="height:${Math.max(4, Math.round(r.ends/max*78))}%"></i></div></div>
          <em>${i===6?'오늘':(r.d.getMonth()+1)+'/'+r.d.getDate()}<small>${wd[r.d.getDay()]}</small></em></div>`).join('')}</div>`;
  }
  document.getElementById('live-online-count').textContent = online.length+'명';
  document.getElementById('live-updated').textContent = '갱신 '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const dot = document.getElementById('live-nav-dot'); if(dot) dot.style.display = practicing.length ? '' : 'none';
  document.getElementById('live-online-list').innerHTML = online.length ? online.map(p=>{
    const u = users.find(x=>x.id===p.user_id);
    const idle = now - new Date(p.updated_at).getTime() > 45000;
    const nm = nameOf(p.user_id);
    const stateCls = p.screen==='interview' ? 'practice' : idle ? 'idle' : 'browse';
    const stateTxt = p.screen==='interview' ? '면접 중' : idle ? '잠시 멈춤' : p.screen==='practice' ? '질문 보는 중' : '둘러보는 중';
    return `<div class="online-row">
      <span class="av ${stateCls}">${escapeHtml((nm||'?').slice(0,1))}<i class="online-dot${idle?' idle':''}${p.screen==='interview'?' practice':''}"></i></span>
      <span><span class="admin-name">${escapeHtml(nm)}</span>${acctChip(u)} <span class="st-pill ${stateCls}">${stateTxt}</span>${u && u.phone ? `<span class="admin-sub admin-phone" style="display:block;margin:1px 0 0;">${escapeHtml(u.phone)}</span>` : ''}</span>
      <span class="online-where">${presenceLabel(p)}</span>
      <span class="admin-sub" style="margin:0;white-space:nowrap;">${agoLabel(p.updated_at)}</span>
    </div>`;
  }).join('') : '<div class="qa-empty" style="margin:12px;">지금 접속해 있는 사람이 없어요.</div>';
  const inactiveEl = document.getElementById('live-inactive-list');
  if(inactiveEl){
    const { rows, targets } = inactiveRows;
    inactiveEl.innerHTML = tableMissing ? '<div class="qa-empty" style="margin:12px;">접속 기록 표가 없어 계산할 수 없어요.</div>'
      : rows.length ? rows.map(({u,t,days})=>`<div class="inactive-row">
          <span><span class="admin-name">${escapeHtml(u.name||'')}</span>${u.phone ? `<span class="admin-sub admin-phone" style="display:block;margin:1px 0 0;">${escapeHtml(u.phone)}</span>` : ''}</span>
          <span class="inactive-days${days==null || days>=5 ? ' bad' : ''}">${t ? `${days}일째 안 들어옴` : '최근 30일 접속 없음'}</span>
          <span class="admin-sub" style="margin:0;white-space:nowrap;">${t ? '마지막 '+formatDateShort(t) : ''}</span>
        </div>`).join('')
      : `<div class="qa-empty ok" style="margin:12px;">${targets.length ? '모두 2일 안에 들어왔어요.' : '권한이 있고 이용 기간이 남은 면접자가 없어요.'}</div>`;
  }
  renderPracticeVisits();
  renderLiveTimeline();
}
/* ---------------- 2026-10-21a 관리자: 질문 준비 화면 이용 (접속 현황) ---------------- */
function pvMin(secs){ const m = Math.round((secs||0)/60); return secs < 60 ? (secs > 0 ? '1분 미만' : '0분') : m < 60 ? m + '분' : Math.floor(m/60) + '시간 ' + (m%60 ? (m%60) + '분' : ''); }
function pvNextLabel(v){
  const live = !v.next_step && Date.now() - new Date(v.updated_at).getTime() < 90000;
  if(live) return '<span class="pv-next live">지금 보는 중</span>';
  return v.next_step === 'setup' ? '<span class="pv-next setup">면접 준비실로 이동</span>' : v.next_step === 'home' ? '<span class="pv-next">홈으로 나감</span>' : '<span class="pv-next">화면을 닫음</span>';
}
/** 사람별로 묶기: 방문 수·머문 시간·펼쳐 본 질문(중복 빼고)·면접 시작 수 */
function pvGroups(){
  const users = state.adminUsers || []; const visits = state.livePractice || []; const logs = state.liveLogs || [];
  const starts = {}; logs.forEach(l=>{ if(l.event === 'interview_start') starts[l.user_id] = (starts[l.user_id] || 0) + 1; });
  const map = new Map();
  visits.forEach(v=>{
    const u = users.find(x=>x.id === v.user_id); if(!u || !isStudentAcct(u)) return;   // 관리자·직원·삭제 계정 제외
    if(!map.has(v.user_id)) map.set(v.user_id, { u, visits:[], secs:0, qs:new Set(), fields:new Set(), last:v.updated_at, starts: starts[v.user_id] || 0 });
    const g = map.get(v.user_id); g.visits.push(v); g.secs += v.active_secs || 0; (v.viewed_q || []).forEach(q=>g.qs.add(q)); if(v.field_name) g.fields.add(v.field_name);
    if(new Date(v.updated_at) > new Date(g.last)) g.last = v.updated_at;
  });
  return [...map.values()].sort((a,b)=>new Date(b.last) - new Date(a.last));
}
function setPvFilter(v){ state.pvFilter = v; document.querySelectorAll('#pv-seg button').forEach(b=>b.classList.toggle('on', b.dataset.v === v)); renderPracticeVisits(); }
function togglePvRow(uid){ state.pvOpen = state.pvOpen || new Set(); if(state.pvOpen.has(uid)) state.pvOpen.delete(uid); else state.pvOpen.add(uid); const r = document.querySelector(`#pv-list .pv-row[data-uid="${CSS.escape(uid)}"]`); if(r) r.classList.toggle('open', state.pvOpen.has(uid)); }
function renderPracticeVisits(){
  const box = document.getElementById('pv-list'); if(!box) return;
  if(state.livePracticeMissing){ box.innerHTML = '<div class="qa-empty" style="margin:12px;">질문 준비 기록 표가 아직 없어요. supabase/sql/step25_practice_visits SQL을 실행하면 채워져요.</div>'; return; }
  const all = pvGroups(); const only = all.filter(g=>!g.starts);
  const f = state.pvFilter || 'all'; const list = f === 'only' ? only : all;
  const seg = document.getElementById('pv-seg');
  if(seg) seg.innerHTML = `<button type="button" data-v="all" class="${f==='all'?'on':''}" onclick="setPvFilter('all')">전체 <b>${all.length}</b>명</button><button type="button" data-v="only" class="${f==='only'?'on':''}" onclick="setPvFilter('only')">면접 없이 질문 준비만 <b>${only.length}</b>명</button>`;
  state.pvOpen = state.pvOpen || new Set();
  box.innerHTML = list.length ? list.map(g=>{
    const u = g.u, uid = u.id;
    const visits = g.visits.slice().sort((a,b)=>new Date(b.started_at) - new Date(a.started_at));
    const qs = [...g.qs];
    const body = visits.map(v=>`<div class="pv-visit"><span class="t">${formatDateShort(v.started_at)} ${new Date(v.started_at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})}</span>
        <span class="f">${escapeHtml(v.field_name || '')}</span><span>${pvMin(v.active_secs)} 봄</span><span>질문 <b>${v.viewed_count||0}</b>${v.total_q ? ' / ' + v.total_q : ''}개 펼쳐 봄</span>${pvNextLabel(v)}</div>`).join('')
      + (qs.length ? `<details class="pv-qs"><summary>펼쳐 본 질문 ${qs.length}개 보기</summary><ol>${qs.slice(0,80).map(q=>`<li>${escapeHtml(q)}</li>`).join('')}</ol>${qs.length > 80 ? `<small>외 ${qs.length - 80}개</small>` : ''}</details>` : '');
    return `<div class="pv-row${state.pvOpen.has(uid) ? ' open' : ''}" data-uid="${escapeHtml(uid)}">
      <div class="pv-head" onclick="togglePvRow('${escapeHtml(uid)}')">
        <svg class="person-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
        <span class="pv-who"><span class="admin-name">${escapeHtml(u.name || '')}</span><span class="admin-sub">${escapeHtml([...g.fields].join(' · '))}</span></span>
        <span class="tl-chips"><span class="tl-chip"><b>${g.visits.length}</b>회 방문</span><span class="tl-chip"><b>${pvMin(g.secs)}</b> 봄</span><span class="tl-chip"><b>${qs.length}</b>개 질문</span>${g.starts ? `<span class="tl-chip ok">면접 <b>${g.starts}</b>회 시작</span>` : '<span class="tl-chip warn"><b>면접은 아직 안 함</b></span>'}</span>
        <span class="pv-last admin-sub">${agoLabel(g.last)}</span>
      </div>
      <div class="pv-body">${body}</div>
    </div>`;
  }).join('') : `<div class="qa-empty${f==='only' ? ' ok' : ''}" style="margin:12px;">${f === 'only' ? '질문 준비만 보고 면접을 안 한 사람은 없어요.' : '최근 30일 동안 질문 준비 화면을 쓴 면접자가 없어요.'}</div>`;
}
function renderLiveTimeline(){
  const wrap = document.getElementById('live-timeline'); if(!wrap) return;
  const logs = state.liveLogs || []; const users = state.adminUsers || [];
  const q = normalizeSearch((document.getElementById('live-search')||{}).value || '');
  state.liveOpen = state.liveOpen || new Set();
  const groups = new Map();
  // 2026-10-21a 질문 준비 방문도 같은 줄에 (들어온 시각 기준)
  const pvEv = (state.livePractice || []).map(v=>({ user_id:v.user_id, event:'practice_view', created_at:v.started_at, detail:{ field:v.field_name, secs:v.active_secs, viewed:v.viewed_count, total:v.total_q, next:v.next_step } }));
  logs.concat(pvEv).sort((a,b)=>new Date(b.created_at) - new Date(a.created_at)).forEach(l=>{ if(!groups.has(l.user_id)) groups.set(l.user_id, []); groups.get(l.user_id).push(l); });
  const rows = [...groups.entries()].map(([uid, evs])=>{
    const u = users.find(x=>x.id===uid); const nm = u ? (u.name||'') : '(삭제된 계정)'; const ph = u ? (u.phone||'') : '';
    const search = (nm+' '+ph+' '+phoneDigits(ph)).toLowerCase();
    if(q && !search.includes(q)) return '';
    const logins = evs.filter(e=>e.event==='login').length, ends = evs.filter(e=>e.event==='interview_end').length;
    const last = evs[0];
    const open = q || state.liveOpen.has(uid) ? ' open' : '';
    // 날짜별로 묶어서 표시
    const byDay = new Map(); evs.forEach(e=>{ const d = formatDateFull(e.created_at); if(!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(e); });
    const body = [...byDay.entries()].map(([d, list])=>`<div class="tl-day">${d}</div>` + list.map(e=>{
      const dt = e.detail || {}; let extra = '';
      if(e.event==='interview_start') extra = `${dt.field||''}${dt.mode==='rehearsal'?' · 리허설':dt.mode==='dialog'?' · AI 대화':''}${dt.set==='real'?' · 실전 세트':''}`;
      else if(e.event==='interview_end') extra = `${dt.field||''}${dt.count!=null?' · '+dt.count+'문항':''}${dt.score!=null?' · '+dt.score+'점':''}${dt.duration?' · '+dt.duration:''}`;
      else if(e.event==='interview_abort') extra = `${dt.field||''}${dt.stage?' · '+dt.stage:''}`;
      else if(e.event==='abort_reason') extra = `${dt.field ? dt.field + ' · ' : ''}${dt.reason||''}`;
      else if(e.event==='login' && dt.restored) extra = '(자동 로그인)';
      else if(e.event==='practice_view') extra = `${dt.field||''} · ${pvMin(dt.secs||0)} 봄 · 질문 ${dt.viewed||0}개 펼쳐 봄${dt.next==='setup' ? ' · 면접 준비실로 이동' : ''}`;
      else if(e.event==='intro_coach') extra = `${dt.field||''}${dt.chars?' · '+dt.chars+'자':''}`;
      else if(e.event==='capture_try') extra = `${dt.field ? dt.field + ' 질문 준비 · ' : '질문 준비 · '}${dt.how||''}`;
      else if(e.event==='intro_coach_practice') extra = `${dt.sec!=null?dt.sec+'초':''}${dt.cov!=null?' · 대본 '+dt.cov+'%':''}`;
      const t = new Date(e.created_at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});
      return `<div class="tl-ev"><span class="t">${t}</span><span class="ev-tag ${ACTIVITY_CLS[e.event]||''}">${ACTIVITY_LABEL[e.event]||escapeHtml(e.event)}</span><span>${escapeHtml(extra)}</span></div>`;
    }).join('')).join('');
    const activeDays = new Set(evs.map(e=>formatDateFull(e.created_at))).size;
    const aborts = evs.filter(e=>e.event==='interview_abort').length;
    const preps = evs.filter(e=>e.event==='practice_view').length;
    return `<div class="tl-group${open}" data-uid="${escapeHtml(uid)}">
      <div class="tl-head" onclick="toggleLiveGroup('${escapeHtml(uid)}')">
        <svg class="person-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
        <span class="tl-who"><span class="av">${escapeHtml((nm||'?').slice(0,1))}</span><span><span class="admin-name">${escapeHtml(nm)}</span>${acctChip(u)}${ph ? `<span class="admin-sub admin-phone" style="display:block;margin:1px 0 0;">${escapeHtml(ph)}</span>` : ''}</span></span>
        <span class="tl-chips tl-hide"><span class="tl-chip"><b>${activeDays}</b>일 활동</span><span class="tl-chip"><b>${logins}</b>회 접속</span><span class="tl-chip ok"><b>${ends}</b>회 면접 완료</span>${aborts?`<span class="tl-chip warn"><b>${aborts}</b>회 중단</span>`:''}${preps?`<span class="tl-chip"><b>${preps}</b>회 질문 준비</span>`:''}</span>
        <span class="tl-last"><span class="ev-tag ${ACTIVITY_CLS[last.event]||''}">${ACTIVITY_LABEL[last.event]||escapeHtml(last.event)}</span><small>${agoLabel(last.created_at)}</small></span>
      </div>
      <div class="tl-body">${body}</div>
    </div>`;
  }).filter(Boolean);
  wrap.innerHTML = rows.length ? rows.join('') : '<div class="qa-empty" style="margin:12px;">최근 30일 접속 기록이 없어요.</div>';
}
function toggleLiveGroup(uid){
  state.liveOpen = state.liveOpen || new Set();
  if(state.liveOpen.has(uid)) state.liveOpen.delete(uid); else state.liveOpen.add(uid);
  const g = document.querySelector(`#live-timeline .tl-group[data-uid="${CSS.escape(uid)}"]`); if(g) g.classList.toggle('open', state.liveOpen.has(uid));
}

/* ---------------- 이용 기간 (profiles.access_until) ---------------- */
function parseAccessUntil(v){ if(!v) return null; const d = new Date(String(v).slice(0,10)+'T23:59:59'); return isNaN(d) ? null : d; }
/** {until: Date|null, label:'2026-10-05'|'', expired:bool, daysLeft:number|null} — until이 없으면 기한 없음 */
function accessInfo(v){
  const until = parseAccessUntil(v);
  if(!until) return { until:null, label:'', expired:false, daysLeft:null };
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const untilDay = new Date(until.getFullYear(), until.getMonth(), until.getDate());
  const daysLeft = Math.round((untilDay - dayStart) / 86400000);
  return { until, label: formatYmd(until), expired: now > until, daysLeft };
}
function formatYmd(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function accessChipHtml(v){
  const a = accessInfo(v);
  if(!a.until) return '';
  if(a.expired) return `<span class="status-chip until expired" title="이용 기간 ${a.label}까지">기간 만료</span>`;
  const warn = a.daysLeft <= 3 ? ' warn' : '';
  return `<span class="status-chip until${warn}" title="이용 기간 ${a.label}까지">~${a.label.slice(5).replace('-','/')}${a.daysLeft<=7 ? ' · '+a.daysLeft+'일' : ''}</span>`;
}
function isAccessExpired(user){ return !!(user && !user.isAdmin && accessInfo(user.accessUntil).expired); }
/** 날짜 입력 옆 빠른 선택: 오늘부터 n일 뒤 (n=null → 비움) */
function setUntilQuick(inputId, days){
  const el = document.getElementById(inputId); if(!el) return;
  if(days == null){ el.value = ''; }
  else { const d = new Date(); d.setDate(d.getDate() + days); el.value = formatYmd(d); }
  if(inputId === 'perm-until') permUntilTouched();
}
function setUntilDate(inputId, ymd){ const el = document.getElementById(inputId); if(!el) return; el.value = ymd; if(inputId === 'perm-until') permUntilTouched(); }
/** 일괄 설정에서 날짜를 건드리면 "이용 기간은 바꾸지 않음"을 자동으로 해제 (예전엔 체크를 직접 풀어야 해서 날짜가 적용되지 않는 일이 있었음) */
function permUntilTouched(){ if(state.bulkPermissionMode){ const k = document.getElementById('perm-until-keep'); if(k) k.checked = false; } }

/* ---------------- 마이페이지 ---------------- */
async function openMyPage(){
  PageNav.drop('mypage');
  const u = state.currentUser;
  if(!u) return;
  try{ UiPref.render(); }catch(_){}   // 2026-11-17 화면 설정 (색약용 화면)
  document.getElementById('mp-name').textContent = u.name || '';
  document.getElementById('mp-email').textContent = LoginId.label(u.email || '');   // 로그인 이메일 그대로
  { const r = document.getElementById('mp-cemail-row'), v = document.getElementById('mp-cemail'); if(r && v){ r.hidden = !u.contactEmail; v.textContent = u.contactEmail || ''; } }
  document.getElementById('mp-phone').textContent = u.phone || '등록된 번호 없음';
  const fieldNames = (u.allowed || []).map(id=>{ const f=FIELDS.find(x=>x.id===id); return f?f.name:id; });
  document.getElementById('mp-fields').textContent = u.isAdmin ? '관리자 (전체)' : (fieldNames.length ? fieldNames.join(', ') : '아직 없음 (관리자 확인 후 열립니다)');
  const ua = accessInfo(u.accessUntil);
  document.getElementById('mp-until').innerHTML = u.isAdmin ? '해당 없음' : (!ua.until ? '기한 없음' : (ua.expired ? `${ua.label}까지 · <span class="status-chip until expired">종료</span>` : `${ua.label}까지 · ${ua.daysLeft===0?'오늘까지':ua.daysLeft+'일 남음'}`));
  const st = document.getElementById('mp-status');
  st.innerHTML = u.isAdmin ? '관리자' : `<span class="status-chip ${statusChipClass(u.status||'준비 중')}">${escapeHtml(u.status||'준비 중')}</span>`;
  const s = document.getElementById('mp-resume-status'); s.style.display='none'; s.className='resume-status'; s.textContent='';
  const cs = document.getElementById('mp-cv-status'); if(cs){ cs.style.display='none'; cs.className='resume-status'; cs.textContent=''; }
  document.getElementById('modal-mypage').classList.add('active');
  { const h = document.getElementById('mp-hdr'); if(h) h.innerHTML = zpHdr(''); }
  MyProf.edit = ""; MyProf.render();
  await renderMyPageResume();
  await renderMyPageCv();
  try{ await DocBox.loadShare(); }catch(_){}
  try{ if(!state.currentUser.isAdmin) await Inbody.renderMy(); else { const b = document.getElementById('mp-ib'); if(b) b.innerHTML = '<p class="ib-empty">관리자 계정에는 인바디가 없어요.</p>'; } }catch(e){ console.warn('[인바디]', e); }
}
function closeMyPage(){ document.getElementById('modal-mypage').classList.remove('active'); }
/* 2026-11-12z 시안 41: 면접용 프로필 (보여 주기만, 고치는 곳으로 이어 줌 — 저장하는 곳을 두 군데로 만들지 않음) */
const MyProf = {
  edit: '',   // 2026-11-12z10 지금 고치는 줄 ('' | 'major' | 'org' | 'job')
  async render(quick){
    const box = document.getElementById('mp-prof'); if(!box) return; const esc = escapeHtml;
    if(!quick){   // '바꾸기'·'취소'·'저장' 뒤에는 다시 불러오지 않고 바로 그림 (입력칸이 늦게 바뀌지 않게)
      try{ if(!PrepSync.ok) await Promise.race([PrepSync.pull(), new Promise(r=>setTimeout(r, 3000))]); }catch(_){}   // 2026-12-09 loaded → ok: 읽기에 실패했으면 열 때마다 다시 읽음
      try{ if(!PracticeKit.plan) await PracticeKit.loadPlan(); }catch(_){} }
    const pr = PrepSync.profile || {}, pl = PracticeKit.plan || {};
    const org = pl.company_name || pr.org || '', job = pl.job || pr.job || '';
    // 2026-11-12z10 '바꾸기'를 누르면 다른 화면으로 넘어가지 않고 이 줄에서 바로 고치고 [저장]
    const row = (k, l, v)=>this.edit === k ? `<div class="mp-pf mp-pf-ed" data-k="${k}"><span>${l}</span><div class="mp-ed">${this.form(k, pr, org, job)}</div>
        <div class="mp-ed-acts"><button type="button" class="btn btn-solid btn-sm" onclick="MyProf.save('${k}')">저장</button><button type="button" class="btn btn-outline btn-sm" onclick="MyProf.open('')">취소</button></div></div>`
      : `<div class="mp-pf"><span>${l}</span><b>${v ? esc(v) : '<em>아직 없음</em>'}</b><button type="button" class="btn btn-outline btn-sm" onclick="MyProf.open('${k}')">바꾸기</button></div>`;
    box.innerHTML = `<h3 class="mp-sec-t">면접용 프로필</h3>
      ${row('major', '전공·학년', [pr.dept, pr.grade ? pr.grade + '학년' : ''].filter(Boolean).join(' · '))}
      ${row('org', '관심 기관', org)}
      ${row('job', '희망 직무', job)}
      <p class="hx-fine">여기서 바꾼 값은 면접 준비 화면과 면접 D-day에도 그대로 쓰여요.</p>`;
    const f = box.querySelector('.mp-pf-ed input, .mp-pf-ed select'); if(f) try{ f.focus({ preventScroll:true }); }catch(_){}
    box.querySelectorAll('.mp-pf-ed input').forEach(i=>i.addEventListener('keydown', e=>{ if(e.isComposing || e.keyCode === 229) return; if(e.key === 'Enter'){ e.preventDefault(); MyProf.save(this.edit); } if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); MyProf.open(''); } }));   // 2026-12-09 한글을 조합하는 중의 Enter(맥 크롬은 한 번 더 옴)는 거름
    if(this.edit === 'org') this.bindOrg();
  },
  form(k, pr, org, job){ const esc = escapeHtml;
    if(k === 'major'){ const depts = []; try{ Object.values(UNIV_DEPTS).forEach(L=>L.forEach(d=>depts.push(d))); }catch(_){}
      return `<label class="mp-ed-f">전공<input id="mp-ed-dept" value="${esc(pr.dept || '')}" placeholder="예: 경영학과" list="mp-ed-depts" autocomplete="off"><datalist id="mp-ed-depts">${depts.map(d=>`<option value="${esc(d)}">`).join('')}</datalist></label>
        <label class="mp-ed-f">학년<select id="mp-ed-grade"><option value="">선택해 주세요</option>${['1','2','3','4'].map(g=>`<option value="${g}"${String(pr.grade || '') === g ? ' selected' : ''}>${g}학년</option>`).join('')}</select></label>`; }
    if(k === 'org') return `<label class="mp-ed-f mp-ed-w">기관 이름 <small>목록에서 고르면 인재상과 기업 맞춤 질문이 함께 나와요</small><input id="mp-ed-org" value="${esc(org)}" placeholder="예: 국민건강보험공단" autocomplete="off"><input type="hidden" id="mp-ed-orgid" value="${esc((PracticeKit.plan || {}).company_id || (PrepSync.profile || {}).org_id || '')}"><ul class="pk-sug mp-ed-sug" id="mp-ed-sug"></ul></label>`;
    return `<label class="mp-ed-f mp-ed-w">직무<input id="mp-ed-job" value="${esc(job)}" maxlength="60" placeholder="예: 행정직, 간호직, 마케팅" autocomplete="off"></label>`;
  },
  bindOrg(){
    const inp = document.getElementById('mp-ed-org'), sug = document.getElementById('mp-ed-sug'), hid = document.getElementById('mp-ed-orgid'); if(!inp || !sug) return;
    inp.oninput = ()=>{ hid.value = ''; clearTimeout(this._st); this._st = setTimeout(async ()=>{ const q = inp.value.trim(); if(!q){ sug.innerHTML = ''; return; }
      let L = []; try{ L = await CompanyData.search(q, 6); }catch(_){}
      sug.innerHTML = L.map(c=>`<li><button type="button" data-id="${escapeHtml(c.id)}" data-n="${escapeHtml(c.name)}">${escapeHtml(c.name)}<small>${escapeHtml(c.category || '')}</small></button></li>`).join('');
      sug.querySelectorAll('button').forEach(b=>b.onclick = ()=>{ inp.value = b.dataset.n; hid.value = b.dataset.id; sug.innerHTML = ''; }); }, 200); };
  },
  open(k){ this.edit = k || ''; this.render(true); },
  async save(k){
    const v = id=>{ const e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; };
    try{
      if(k === 'major'){
        const dept = v('mp-ed-dept'), grade = v('mp-ed-grade');
        if(!dept) return showToast('전공을 적어 주세요'); if(!grade) return showToast('학년을 골라 주세요');
        PrepSync.profile = Object.assign({}, PrepSync.profile, { dept, grade });
        try{ if(StartFlow.s && StartFlow.s.major){ StartFlow.s.major.dept = dept; StartFlow.s.major.grade = grade; } }catch(_){}   // 저장할 때 면접 준비 화면 값이 덮어쓰지 않게
        const r = await PrepSync.flush(); if(r && !r.ok) return showToast(PrepSync.notSaved(r), 'warn');   // 2026-12-09 서버에 못 써도 '저장했어요'가 뜨던 것 (고치던 칸은 열어 둠)
      } else {
        const pl = PracticeKit.plan;
        const val = k === 'org' ? v('mp-ed-org') : v('mp-ed-job'), oid = k === 'org' ? (v('mp-ed-orgid') || null) : null;
        if(pl && pl.target_date){   // 면접 D-day가 있으면 그 날짜는 그대로 두고 기관·직무만 바꿈
          const patch = k === 'org' ? { company_name: val || null, company_id: oid } : { job: val || null };
          const { error } = await sb.from('interview_plans').update(Object.assign(patch, { updated_at: new Date().toISOString() })).eq('user_id', state.currentUser.id);
          if(error) return showToast('저장하지 못했어요. ' + friendlyErr(error), 'warn');
          PracticeKit.plan = Object.assign({}, pl, patch);
        }
        // 면접 날짜가 없어도 저장 (D-day를 처음 만들 때 이 값이 미리 채워짐)
        PrepSync.profile = Object.assign({}, PrepSync.profile, k === 'org' ? { org: val, org_id: oid || '' } : { job: val });
        const r = await PrepSync.flush(); if(r && !r.ok) return showToast(PrepSync.notSaved(r), 'warn');   // 2026-12-09 위와 같음
      }
      this.edit = ''; await this.render(true); showToast('저장했어요', 'ok');
    }catch(e){ showToast('저장하지 못했어요. ' + errText(e), 'warn'); }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
  },
};

async function renderMyPageResume(){
  const box = document.getElementById('mp-resume');
  const delBtn = document.getElementById('mp-resume-delete');
  box.innerHTML = '<span style="color:var(--slate-400);">불러오는 중…</span>';
  const { data, error } = await sb.from('user_resumes').select('file_name, resume_text, updated_at')
    .eq('user_id', state.currentUser.id).maybeSingle();
  if(error){
    box.innerHTML = `<span style="color:var(--danger);">불러오지 못했어요. ${escapeHtml(friendlyErr(error))}</span>`;   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    delBtn.style.display = 'none';
    return;
  }
  if(!data || !data.resume_text){
    box.innerHTML = '<span style="color:var(--slate-400);">저장된 자기소개서가 없어요. 아래에서 파일(PDF·한글·워드·사진)을 올리면 면접 때 자동으로 맞춤 질문에 써요.</span>';
    delBtn.style.display = 'none';
    return;
  }
  const cleanR = DocQ.clean(data.resume_text); const qCount = DocQ.fromResume(cleanR).length || 1;
  box.innerHTML = `
    <div class="mp-resume-name">${escapeHtml(data.file_name || '자기소개서')}</div>
    <div class="mp-resume-meta">${formatDateFull(data.updated_at)} 저장 · 약 ${cleanR.length.toLocaleString()}자 · 질문 후보 ${qCount}개</div>
    <p class="mp-resume-preview">${escapeHtml(cleanR.slice(0, 400))}</p>`;
  delBtn.style.display = '';
}

async function handleMyPageResumeUpload(event){
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if(!file) return;
  const s = document.getElementById('mp-resume-status');
  s.style.display=''; s.className='resume-status';
  if(!DocText.ok(file.name)){
    s.className='resume-status warn'; s.textContent=`${DocText.LABEL} 파일만 올릴 수 있어요.`; return;
  }
  s.textContent = '자기소개서를 읽는 중입니다…';
  const uid0 = state.currentUser && state.currentUser.id;
  try{
    const text = await DocText.extract(file, m=>{ s.textContent = m; });
    if((state.currentUser && state.currentUser.id) !== uid0) return;   // 2026-12-09 위와 같음
    state.resumeName = file.name;
    const ok = await saveResumeText(file.name, text);
    if(!ok){ s.className='resume-status warn'; s.textContent='저장에 실패했어요. 잠시 후 다시 시도해 주세요.'; return; }
    s.className='resume-status ok'; s.textContent = `'${file.name}' 파일을 저장했어요. 다음 면접부터 자동으로 사용돼요.`;
    state.resumeFull = DocQ.clean(text); state.resumeText = state.resumeFull.slice(0, 2000); refreshDocQuestions();
    { const lbl = document.getElementById('resume-drop-label'); if(lbl) lbl.textContent = file.name; }
    await renderMyPageResume();
  }catch(err){
    s.className='resume-status warn'; s.textContent = err && err.friendly ? err.message : '파일 내용을 읽지 못했어요. 파일이 열리는지 확인한 뒤 다시 올려 주세요.';   // 2026-12-09 읽기 도구의 영어 원문 대신 할 일을 알려 줌
  }
}
async function deleteSavedResumeFromMyPage(){
  if(!(await zConfirm({ title:'자기소개서를 지울까요?', desc:'계정에 저장된 자기소개서와 서류로 만든 맞춤 질문이 함께 지워져요. 필요하면 다시 올릴 수 있어요.', ok:'지우기', danger:true }))) return;
  await deleteSavedResume();
  await renderMyPageResume();
}


/* ---------------- 이력서 (2026-10-07) ----------------
 * 자기소개서와 따로 올리는 이력서 PDF. user_resumes.cv_* 칸에 저장(step12).
 * AI 꼬리질문(followup-question)에 cv_summary(앞 1,200자)로 함께 보내 서류 내용과 답변을 연결해 되묻게 함. */
const CV_DROP_DEFAULT = '이력서 파일을 끌어다 놓거나 눌러서 올려 주세요 (PDF·한글·워드·사진)';
function syncCvCard(){
  const card = document.getElementById('cv-card'), drop = document.getElementById('cv-drop');
  if(!card || !drop) return;
  const has = !!state.cvText;
  card.style.display = has ? '' : 'none'; drop.style.display = has ? 'none' : '';
  if(has){
    document.getElementById('cv-card-name').textContent = state.cvFileName || '이력서';
    document.getElementById('cv-card-meta').textContent = state.cvUpdatedAt ? `${formatDateShort(state.cvUpdatedAt)} 저장 · 계정에 저장된 서류` : '계정에 저장된 서류';
    const b = document.getElementById('cv-card-badge');
    if(b){ const on = (typeof AiSwitch !== 'undefined') && AiSwitch.on('ai_followup'); const n = DocQ.fromCv(state.cvFull || state.cvText || '').length; b.textContent = n ? `✓ 맞춤 질문에 활용${on ? ' · AI 꼬리질문' : ''}` : '저장됨 · 경력 줄을 못 찾음'; b.className = 'rc-badge' + (n ? ' ok' : ' warn'); }
  }
  const lbl = document.getElementById('cv-drop-label'); if(lbl && !has) lbl.textContent = CV_DROP_DEFAULT;
  const ms = document.getElementById('setup-ms-resume'); if(ms){ const any = has || !!(state.customQuestions && state.customQuestions.length); ms.textContent = any ? '첨부됨' : '선택'; ms.className = any ? 'ok' : ''; }
  if(typeof updateSetupSummary === 'function') updateSetupSummary();
}
async function readCvPdf(file, statusEl){
  const say = (cls, msg)=>{ if(statusEl){ statusEl.style.display=''; statusEl.className='resume-status' + (cls ? ' '+cls : ''); statusEl.textContent = msg; } };
  if(!file) return null;
  if(!DocText.ok(file.name)){ say('warn', `${DocText.LABEL} 파일만 올릴 수 있어요.`); return null; }
  say('', '이력서를 읽는 중입니다…');
  try{
    return await DocText.extract(file, m=>say('', m));
  }catch(err){ say('warn', err && err.friendly ? err.message : '파일 내용을 읽지 못했어요: ' + (err.message || err)); return null; }
}
async function saveCvText(fileName, text){
  if(!state.currentUser) return false;
  const now = new Date().toISOString();
  const { error } = await sb.from('user_resumes').upsert({ user_id: state.currentUser.id, cv_file_name: fileName, cv_text: (text||'').slice(0, 20000), cv_updated_at: now });   // 2026-12-09 updated_at은 자기소개서 '저장한 날'로 보이는 칸이라 이력서만 올릴 때는 건드리지 않음 (예전엔 자기소개서 날짜가 이력서 올린 날로 바뀜)
  if(error){ console.warn('[이력서 저장 실패] ' + error.message + ' — supabase/sql/step12_cv_text.sql을 확인해 주세요.'); return false; }
  state.cvUpdatedAt = now;
  return true;
}
async function processCvFile(file){
  const st = document.getElementById('cv-status'), uid0 = state.currentUser && state.currentUser.id;
  const text = await readCvPdf(file, st); if(!text) return;
  if((state.currentUser && state.currentUser.id) !== uid0) return;   // 2026-12-09 위와 같음
  state.cvFull = DocQ.clean(text); state.cvText = state.cvFull.slice(0, 2000); state.cvFileName = file.name;
  refreshDocQuestions();
  const ok = await saveCvText(file.name, text);
  st.style.display=''; st.className = 'resume-status ok';
  st.textContent = `이력서를 읽었어요 (${file.name}). 이력서에 적힌 경력·활동으로 맞춤형 질문을 만들어요.` + ((typeof AiSwitch !== 'undefined' && AiSwitch.on('ai_followup')) ? ' AI 꼬리질문도 이력서 내용과 답변을 연결해 물어봐요.' : '') + (ok ? ' 계정에 저장돼 다음 면접에도 쓰여요.' : '');
  syncCvCard();
}
function handleCvUpload(event){ const f = event.target.files && event.target.files[0]; event.target.value = ''; if(f) processCvFile(f); }
function handleCvDrop(event){ event.preventDefault(); const d = document.getElementById('cv-drop'); if(d) d.classList.remove('dragover'); const f = event.dataTransfer.files && event.dataTransfer.files[0]; if(f) processCvFile(f); }
async function deleteSavedCv(){
  if(!state.currentUser) return false;
  const { error } = await sb.from('user_resumes').update({ cv_file_name: null, cv_text: null, cv_updated_at: null }).eq('user_id', state.currentUser.id);
  if(error){ showToast('이력서를 삭제하지 못했어요. ' + friendlyErr(error), 'warn'); return false; }
  state.cvText = ''; state.cvFull = ''; state.cvFileName = ''; state.cvUpdatedAt = null;
  refreshDocQuestions();
  return true;
}
async function removeCv(){ if(await deleteSavedCv()){ const st = document.getElementById('cv-status'); if(st){ st.style.display='none'; st.textContent=''; } showToast('저장된 이력서를 삭제했어요'); } syncCvCard(); }
async function renderMyPageCv(){
  const box = document.getElementById('mp-cv'), del = document.getElementById('mp-cv-delete'); if(!box) return;
  box.innerHTML = '<span style="color:var(--slate-400);">불러오는 중…</span>';
  const { data, error } = await sb.from('user_resumes').select('cv_file_name, cv_text, cv_updated_at').eq('user_id', state.currentUser.id).maybeSingle();
  if(error){ box.innerHTML = `<span style="color:var(--danger);">불러오지 못했어요. ${escapeHtml(friendlyErr(error))}</span>`; if(del) del.style.display='none'; return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
  if(!data || !data.cv_text){ box.innerHTML = '<span style="color:var(--slate-400);">저장된 이력서가 없어요. 올리면 이력서에 적힌 경력·활동으로 맞춤 질문과 꼬리질문이 나와요.</span>'; if(del) del.style.display='none'; return; }
  const cleanC = DocQ.clean(data.cv_text);
  box.innerHTML = `<div class="mp-resume-name">${escapeHtml(data.cv_file_name || '이력서')}</div><div class="mp-resume-meta">${data.cv_updated_at ? formatDateFull(data.cv_updated_at) + ' 저장 · ' : ''}약 ${cleanC.length.toLocaleString()}자 · 질문 후보 ${DocQ.fromCv(cleanC).length}개</div><p class="mp-resume-preview">${escapeHtml(cleanC.slice(0, 300))}</p>`;
  if(del) del.style.display = '';
}
async function handleMyPageCvUpload(event){
  const f = event.target.files && event.target.files[0]; event.target.value = ''; if(!f) return;
  const st = document.getElementById('mp-cv-status'), uid0 = state.currentUser && state.currentUser.id;
  const text = await readCvPdf(f, st); if(!text) return;
  if((state.currentUser && state.currentUser.id) !== uid0) return;   // 2026-12-09 위와 같음
  const ok = await saveCvText(f.name, text);
  if(!ok){ st.className='resume-status warn'; st.textContent='저장에 실패했어요. 잠시 후 다시 시도해 주세요.'; return; }
  state.cvFull = DocQ.clean(text); state.cvText = state.cvFull.slice(0, 2000); state.cvFileName = f.name; refreshDocQuestions();
  st.className='resume-status ok'; st.textContent = `'${f.name}' 파일을 저장했어요. 다음 면접부터 이력서 맞춤 질문과 꼬리질문에 쓰여요.`;
  await renderMyPageCv(); syncCvCard();
}
async function removeCvFromMyPage(){ if(!(await zConfirm({ title:'이력서를 지울까요?', desc:'계정에 저장된 이력서와 서류로 만든 맞춤 질문이 함께 지워져요. 필요하면 다시 올릴 수 있어요.', ok:'지우기', danger:true }))) return; if(await deleteSavedCv()) showToast('저장된 이력서를 삭제했어요'); await renderMyPageCv(); syncCvCard(); }
/* ---------------- 자기소개서 텍스트 저장 / 자동 불러오기 (user_resumes 테이블) ---------------- */
async function saveResumeText(fileName, text){
  if(!state.currentUser) return false;
  const { error } = await sb.from('user_resumes').upsert({
    user_id: state.currentUser.id,
    file_name: fileName,
    resume_text: (text || '').slice(0, 20000),
    updated_at: new Date().toISOString(),
  });
  if(error){
    console.warn('[자기소개서 저장 실패] '+error.message+' — user_resumes 테이블이 없다면 supabase/sql/2026-09-17_backend_features.sql을 실행해 주세요.');
    return false;
  }
  return true;
}
async function loadSavedResume(){ try{ await loadSavedResumeInner(); } finally { state.resumeFileSize = 0; syncResumeCard(); syncCvCard(); } }
async function loadSavedResumeInner(){
  const statusEl = document.getElementById('resume-status');
  if(!state.currentUser) return;
  let { data, error } = await sb.from('user_resumes').select('file_name, resume_text, updated_at, cv_file_name, cv_text, cv_updated_at')
    .eq('user_id', state.currentUser.id).maybeSingle();
  if(error && /cv_/i.test(error.message||'')){   // step12 SQL 전이면 이력서 칸 없이
    ({ data, error } = await sb.from('user_resumes').select('file_name, resume_text, updated_at').eq('user_id', state.currentUser.id).maybeSingle());
  }
  if(error){ console.warn('[저장된 자기소개서 조회 실패] '+error.message); return; }
  if(data && data.cv_text && !state.cvText){ state.cvFull = DocQ.clean(data.cv_text); state.cvText = state.cvFull.slice(0, 2000); state.cvFileName = data.cv_file_name || '저장된 이력서'; state.cvUpdatedAt = data.cv_updated_at; syncCvCard(); }
  if(!data || !data.resume_text){ refreshDocQuestions(); return; }
  if(!state.resumeText){ state.resumeFull = DocQ.clean(data.resume_text); state.resumeText = state.resumeFull.slice(0, 2000); }
  // 저장본·새로 올린 파일 모두 같은 규칙으로 (서류에 실제로 적힌 문장·경력만 사용)
  refreshDocQuestions();
  document.getElementById('resume-drop-label').textContent = data.file_name || '저장된 자기소개서';
  statusEl.style.display='';
  statusEl.className='resume-status ok';
  statusEl.innerHTML = `저장된 자기소개서(${escapeHtml(data.file_name || '')}, ${formatDateShort(data.updated_at)})를 사용합니다. 맞춤형 질문 ${state.customQuestions.length}개가 포함돼요. 새 PDF를 올리면 교체돼요.`;
}
async function deleteSavedResume(){
  if(!state.currentUser) return;
  // 2026-10-07: 이력서(cv_*)는 같은 행에 있으므로 행을 지우지 않고 자기소개서 칸만 비움
  let { error } = await sb.from('user_resumes').update({ file_name: null, resume_text: null }).eq('user_id', state.currentUser.id);
  if(error){ ({ error } = await sb.from('user_resumes').delete().eq('user_id', state.currentUser.id)); }
  if(error){ showToast('자기소개서를 삭제하지 못했어요. '+friendlyErr(error), 'warn'); return; }
  state.resumeText = ''; state.resumeFull = ''; refreshDocQuestions();
  document.getElementById('resume-drop-label').textContent = '파일을 끌어다 놓거나 눌러서 올려 주세요 (PDF·한글·워드·사진)';
  const statusEl = document.getElementById('resume-status');
  statusEl.style.display='none'; statusEl.className='resume-status'; statusEl.textContent='';
  showToast('저장된 자기소개서를 삭제했어요');
  syncResumeCard();
}

/* ---------------- 서류 기반 질문 (DocQ, 2026-10-14j) ----------------
 * 자기소개서·이력서에 "실제로 적힌 문장·경력"에서만 질문을 만듭니다(지어내지 않음).
 *  - clean(): PDF에서 뽑은 글자의 띄어쓰기 깨짐 정리 ("자 기 소 개 서", "1   급", "합니다   ." 등)
 *  - fromResume(): 자기소개서를 항목(1. 지원 동기 …)·문장으로 나눠 경험·결과·갈등·동기·포부 문장을 골라 그 문장을 짧게 인용해 질문
 *  - fromCv(): 이력서의 경력·활동·수상·교육 줄(기간 + 내용)을 골라 질문. 학력·인적 사항·연락처는 쓰지 않음
 *  - 각 질문에는 같은 서류에서 뽑은 꼬리질문(follow)과 근거 문장(src)을 함께 붙임 → AI가 꺼져 있어도 서류에 있는 내용으로만 되물음 */
const DocQ = {
  clean(raw){
    // 2026-12-02 표에서 붙여 넣은 "지원 동기<탭>저는 …"은 탭이 띄어쓰기로 바뀌기 전에 "지원 동기: 저는 …"으로 (항목 머리말로 알아보게)
    // 2026-12-09 PDF에서 섞여 오는 NUL 글자도 지움 — 그대로 두면 서류 저장을 DB가 거절함
    let t = String(raw || '').replace(/[\r\u0000]/g, '').replace(/^([^\t\n]{2,20}?)[ \t]*\t+(?=[가-힣A-Za-z"'“‘])/gm, (m, a)=> /(동기|역량|경험|포부|과정|장단점|계획|목표|강점|약점|이유|성격|가치관|활동|비전|각오)$/.test(a.trim()) ? a.trim() + ': ' : m).replace(/[ 　\t]+/g, ' ');
    t = t.split('\n').map(line=>{
      let s = line.replace(/ {2,}/g, ' ').trim();
      // 한 글자씩 띄워 쓴 제목 (자 기 소 개 서 / 이 력 서)
      s = s.replace(/(^|[^가-힣])((?:[가-힣] ){2,}[가-힣])(?![가-힣])/g, (m, a, b)=> a + b.replace(/ /g, ''));
      // 문장부호 앞 공백, 괄호 안쪽 공백
      s = s.replace(/ +([.,!?:;)\]%])/g, '$1').replace(/([(\[]) +/g, '$1');
      // 숫자 + 단위 (1 급 → 1급, 320 자 → 320자)
      s = s.replace(/(\d) +(년간|개월간|주간|일간|시간|개월|과목|학기|학년|급|년|개|건|회|자|명|분|초|월|주|일|차|위|점|배|권|곳|기|등|세)(?![가-힣])/g, '$1$2');
      s = s.replace(/([가-힣]) · ([가-힣])/g, '$1·$2');
      s = s.replace(/(\d) +(급|년|개월|건|회|자|명|시간|분|월|위|점)(?=[을를이가은는의로와과에도만])/g, '$1$2');
      // 숫자·%·괄호 뒤 조사 (98% 를 → 98%를)
      s = s.replace(/([\d%)]) +(을|를|이|가|은|는|의|로|으로|와|과|에|에서|부터|까지|도|만)(?=[ ,.]|$)/g, '$1$2');
      // 약어 뒤 조사 (AI 음성 X, AI 를 → AI를)
      s = s.replace(/([A-Za-z]) +(을|를|이|가|은|는|의|로|와|과|에)(?=[ ,.]|$)/g, '$1$2');
      // 마침표 뒤 띄어쓰기
      s = s.replace(/([가-힣])\.(?=[가-힣A-Za-z])/g, '$1. ');
      return s.replace(/ {2,}/g, ' ').trim();
    }).filter(Boolean).join('\n');
    return t;
  },
  // 사람 정보·샘플 안내 등 질문 재료로 쓰면 안 되는 문장
  _skip(s){
    return /(시연용|가상 샘플|실존 인물|성명|연락처|이메일|e-?mail|생년|주소|휴대폰|전화|010-|@|주민등록|\d{6}-\d)/i.test(s);
  },
  /** 2026-12-02 인용하면 안 되는 개인 신상 (AI 면접관 안전장치 4번: 학생이 먼저 써도 그 내용은 묻지 않음) — 인용할 절에 있으면 그 문장으로 질문을 만들지 않음 */
  //   '환자 가족'·'입원 환자'·'장애학생지원센터 봉사'처럼 학생 본인 이야기가 아닌 말은 걸리지 않게 본인 쪽 표현만 봄
  _sensitive(s){
    return /(아버지|아버님|어머니|어머님|부모님|엄마|아빠|할머니|할아버지|(우리|저희|제|저의|나의)\s?(가족|형|동생|언니|오빠|누나|집안)|가정\s?형편|종교|교회|성당|절에\s?다니|신앙|투병|지병|장애(가|를)\s?(있|가지|앓)|우울증|공황|군\s?(생활|복무|대)|입대|전역|결혼|연애|임신|출산|이혼)/.test(String(s || ''));
  },
  _j(word, pair){
    const w = String(word||'').replace(/['"’”)\]]+$/, '');
    const ch = w.charCodeAt(w.length - 1);
    let bat;
    if(ch >= 0xAC00 && ch <= 0xD7A3) bat = (ch - 0xAC00) % 28;
    else if(/[0-9]$/.test(w)) bat = /[013678]$/.test(w) ? 1 : 0;
    else if(/[A-Za-z]$/.test(w)) bat = /[lmnr]$/i.test(w) ? 1 : 0;
    else bat = 0;
    const [a, b] = pair.split('/');
    if(pair === '으로/로') return word + ((bat && bat !== 8) ? '으로' : '로');
    if(pair === '이라고/라고') return word + (bat ? '이라고' : '라고');
    return word + (bat ? a : b);
  },
  _plain(clause){
    // 문장 끝을 인용하기 좋게 평서형으로 (들였습니다 → 들였다, 생각합니다 → 생각한다)
    let s = clause.replace(/[.!?]+$/, '').trim();
    const rules = [[/있습니다$/, '있다'], [/없습니다$/, '없다'], [/([았었였했겠됐])습니다$/, '$1다'], [/합니다$/, '한다'], [/됩니다$/, '된다'], [/입니다$/, '이다'], [/습니다$/, '다'], [/니다$/, '다']];
    for(const [re, rep] of rules){ if(re.test(s)) return s.replace(re, rep); }
    return null;
  },
  _trimLead(s){
    // 2026-12-02 '그때·이때·그 후'처럼 앞 문장을 가리키는 말로 시작하면 인용만 들어서는 뜻이 안 통해 뗌 ("'그때 작은 관찰이 …'고 쓰셨는데요")
    return s.replace(/^(특히|또한|그리고|그래서|그 결과|결과적으로|이후|이후에는|당시|당시에|그때|이때|그 후|그 뒤|이를 통해|이 경험을 통해|그 과정에서|저는|제가|저도|먼저|무엇보다|이처럼|그러나|하지만|다만)\s*,?\s*/g, '').replace(/^(특히|또한|저는|제가|먼저|그때|이때)\s+/, '').trim();
  },
  _sections(text){
    // "1. 지원 동기" 같은 항목 머리말로 나눔. 줄바꿈이 없던 옛 저장본도 처리
    { // [지원 동기] 【성장 과정】 <입사 후 포부> ■ 직무 역량 같은 머리말
      const BR = /(?:^|\n|\s)(?:[\[【〈<]\s*([가-힣A-Za-z ·/&]{2,20}?)\s*[\]】〉>]|[■◆●▶□◇]\s*([가-힣A-Za-z ·/&]{2,20}?)(?=\n|$))/g;
      const hs = []; let b;
      while((b = BR.exec(text))){ const title = (b[1] || b[2] || '').trim(); if(title && !/(시연|샘플)/.test(title)) hs.push({ title, start: b.index, bodyStart: BR.lastIndex }); }
      if(hs.length >= 2) return hs.map((h, i)=>({ title: h.title, kind: this._kindOf(h.title), body: text.slice(h.bodyStart, i + 1 < hs.length ? hs[i+1].start : text.length).trim() }));
    }
    { // 2026-12-02 기업 자소서의 긴 문항 한 줄 ("2. 본인이 경험한 가장 큰 도전과 이를 극복한 과정을 구체적으로 기술해 주십시오 (500자)")
      //   예전: 번호 뒤 네 낱말 안에 '동기·경험·포부'로 끝나는 말이 없으면 머리말로 보지 않아, 그 문항의 답이 앞 항목에 붙어 다른 항목 이름으로 인용됐음
      const PROMPT = /^[ \t]*(?:(?:Q|문항)\s?)?(?:[1-9]\s*[.):]\s*)?((?=[^\n]*(?:경험|이유|동기|포부|과정|역할|목표|계획|강점|약점|장단점|가치|성장|역량|사례|노력|비전|계기|생각))[^\n]{6,140}?(?:주십시오|주세요|하시오|하십시오|서술|기술)\.?)\s*(?:[(\[]\s*(?:최대\s*|공백\s*(?:포함|제외)\s*)?\d[\d,]*\s*자[^)\]\n]*[)\]])?[ \t]*$/gm;
      const ps = []; let p;
      while((p = PROMPT.exec(text))) ps.push({ title: p[1].replace(/\.$/, '').trim(), start: p.index, bodyStart: PROMPT.lastIndex });
      if(ps.length && !text.slice(0, ps[0].start).trim().replace(/^.{0,40}$/, ''))   // 첫 문항 앞에 본문이 없을 때만 (제목 한 줄 정도는 괜찮음)
        return ps.map((h, i)=>({ title: h.title, kind: this._kindOf(h.title), body: text.slice(h.bodyStart, i + 1 < ps.length ? ps[i+1].start : text.length).trim() })).filter(x=>x.body);
    }
    // 2026-12-02 제목 낱말 사이를 [ \t]로 (예전 \s는 줄을 넘어가 "2) 성격의 장단점\n꼼꼼한 성격 …"의 제목을 '성격의 장단점 꼼꼼한 성격'으로 잡고 본문 첫 말을 잘랐음)
    const HEAD = /(?:^|\n|\s)([1-9])\s*[.)]\s*((?:[가-힣A-Za-z·/&]+[ \t]?){1,4}?)(?=\s|\n|$)/g;
    const ENDW = /(동기|역량|경험|포부|과정|장단점|해결|계획|가치관|목표|강점|약점|소개|이유|사례|자세|태도|노력|성격|생활|활동|각오|비전|관|점)$/;
    { // 2026-12-02 줄 단위 머리말: ①·가.·Ⅰ.·#1·Q1.·문항 1·[문항 1]·- 제목 -·번호 없는 제목 줄·'제목: 본문'·'제목<탭>본문'
      //   예전엔 이런 형식을 나누지 못해 한 덩어리로 보고, 머리말이 본문과 붙어 "'③입사 후 포부 입사 후에는 …'고 쓰셨는데요"처럼 인용됐음
      //   머리 표시: 글자가 아닌 기호·숫자 6자 이하(①·◎·※·(1)·<1>·1.·#1·Ⅰ.·- …) 또는 문항 1·Q1·STEP 1·1번·가.·A.
      //   제목 뒤: 줄 끝 · 쌍점 · 탭 · " - 본문" · " → 본문" (글자 수 안내 "(700자 이내)"는 건너뜀)
      const LINE = /^[ \t]*(?:\[?\s*문항\s?\d{1,2}\s*[\].):]?|Q\s?\d{1,2}\s*[.):]?|STEP\s?\d{1,2}\s*[.):]?|\d{1,2}\s*번\s*[.)]?|[가-하A-Z]\s*[.)]|[^가-힣A-Za-z\s]{1,6})?[ \t]*([가-힣A-Za-z][가-힣A-Za-z ·/&]{1,19}?)[ \t]*(?:\([^)\n]{0,20}\))?[ \t]*(?:[-–—]?[ \t]*(?::|：|\t|$)|[-–—→▶][ \t]+(?=\S))/;
      const hs = []; let pos = 0;
      for(const line of text.split('\n')){
        const m = line.match(LINE), title = m ? m[1].trim() : '';
        if(m && ENDW.test(title) && !/(니다|어요|해요|다)$/.test(title)) hs.push({ title, start: pos, bodyStart: pos + m[0].length });
        pos += line.length + 1;
      }
      if(hs.length >= 2 && !text.slice(0, hs[0].start).trim().replace(/^.{0,40}$/, ''))
        return hs.map((h, i)=>({ title: h.title, kind: this._kindOf(h.title), body: text.slice(h.bodyStart, i + 1 < hs.length ? hs[i+1].start : text.length).trim() })).filter(x=>x.body);
    }
    const heads = [];
    let m;
    while((m = HEAD.exec(text))){
      const words = m[2].trim().split(/\s+/);
      let title = '';
      for(let k = 1; k <= words.length; k++){ const cand = words.slice(0, k).join(' '); if(ENDW.test(cand)) { title = cand; } }
      if(!title) continue;
      const start = m.index + m[0].indexOf(m[1]);
      const bodyStart = text.indexOf(title, start) + title.length;
      heads.push({ n: m[1], title, start, bodyStart });
    }
    if(!heads.length) return [{ title:'', kind:'general', body: text }];
    const out = [];
    heads.forEach((h, i)=>{
      const end = i + 1 < heads.length ? heads[i+1].start : text.length;
      out.push({ title: h.title, kind: this._kindOf(h.title), body: text.slice(h.bodyStart, end).trim() });
    });
    return out;
  },
  _kindOf(title){
    // 2026-12-02 긴 문항("공동의 목표를 위해 다른 사람과 협력했던 경험과 본인의 역할을 …")은 여러 말이 섞여 있어 지원 동기 → 협력 → 경험 → 계획 순으로
    if(title.length > 15){
      if(/지원\s?(동기|이유|한 이유|하게 된 (이유|계기))|선택한 이유/.test(title)) return 'motive';   // '지원하신 직무에 필요한 역량…'은 동기가 아님
      if(/갈등|협업|협력|소통|의견|팀/.test(title)) return 'conflict';
      if(/경험|사례|과정|극복|도전|노력|역량|활동/.test(title)) return 'competency';
    }
    if(/동기|이유/.test(title)) return 'motive';
    if(/포부|계획|목표|각오|비전/.test(title)) return 'plan';
    if(/갈등|협업|협력|소통|팀/.test(title)) return 'conflict';
    if(/장단점|성격|강점|약점|가치관|태도|자세/.test(title)) return 'personality';
    if(/역량|경험|경력|사례|노력|활동|과정|생활/.test(title)) return 'competency';
    return 'general';
  },
  _sentences(body){
    // 2026-10-22a: PDF 줄바꿈이 낱말 가운데서 끊긴 경우 붙임 (예: '만들었습\n니다' → '만들었습니다'. 예전엔 띄어서 '만들었습 다'로 인용됐음)
    body = body.replace(/([가-힣])\n(?=(?:습니다|읍니다|니다|니까)(?:[.!?,]|\s|$))/g, '$1').replace(/(니)\n(?=다(?:[.!?,]|\s|$))/g, '$1');
    // 다음 줄이 조사·어미 한 글자로 시작하면 앞 낱말에 붙임 (역량\n을 → 역량을, 꼼꼼하\n게 → 꼼꼼하게, 각\n종 → 각종). 그·이·더처럼 혼자 쓰는 말은 제외
    body = body.replace(/([가-힣])\n(?=([가-힣])(?:[\s,.!?]|$))/g, (m, a, b)=> /[그이저더잘또꼭늘및등약총첫한두세네몇안못좀제내수]/.test(b) ? a + '\n' : a);
    // 2026-10-26a: 줄 끝 조각이 한 글자이고 그 앞이 띄어쓰기·문장 시작이면 다음 줄과 붙임 (중\n환자실 → 중환자실). 혼자 쓰는 말(그·이·수 …)은 제외
    body = body.replace(/(^|[\s(])([가-힣])\n(?=[가-힣])/g, (m, pre, a)=> /[그이저더잘또꼭늘및등약총첫한두세네몇안못좀제내수]/.test(a) ? m : pre + a);
    // 그 밖에 한글과 한글 사이 줄바꿈은 낱말이 끊긴 것인지 알 수 없어 표시(\u2063)해 두고, 인용할 때 이 표시가 든 절은 뒤로 미룸
    body = body.replace(/([가-힣])\n(?=[가-힣])/g, '$1\u2063');
    return body.replace(/\n/g, ' ').split(/(?<=[다요])\.\s+|(?<=[.!?])\s+(?=[가-힣A-Z"'‘“])/).map(s=>s.trim()).filter(s=>s.length >= 12);
  },
  _feat(s){
    return {
      action: /(했|하였|들였|줄였|줄이|높였|높이|늘렸|늘리|만들|제안|맡|작성|담당|겪|경험|취득|유지|활용|정리|대조|확인|수행|참여|기록|일하|근무|봉사|통역|준비|극복|해결|개선|배웠|익혔|모았|모으|홍보|분석|조사|기획|운영|설계|개발|발표|진행|바꿨|바꾸|찾아)/.test(s),
      num: /\d/.test(s),
      result: /(결과|줄였|높였|늘렸|개선|절반|자리\s?잡|활용되었|향상|달성|성공|인정|수상|합격|칭찬|모았|늘었|줄었|증가|감소|\d+\s?(?:%|배|명|건|개)(?:의|을|를|으로|로|에서)?\s?(?:응답|참여|매출|방문|모집|달성|확보|늘|줄)|만에\s?\d)/.test(s),
      conflict: /(의견이 달|갈등|설득|입장|조율|다투|충돌|이견|양보|타협)/.test(s),
      motive: /(지원했|지원하게|일하고 싶|하고 싶어|계기)/.test(s),
      plan: /(되겠|하겠|싶습니다|기여|노력하겠|성장)/.test(s),
      belief: /(생각합니다|생각했습니다|믿습니다|라고 봅니다)$/.test(s.replace(/[.!?]+$/, '')),
      // 2026-12-02 '~하겠습니다'로 끝나는 다짐 — '개선·정리' 같은 낱말 때문에 이미 한 일(결과)로 보고 "그 결과를 만들기 위해 가장 먼저 손댄 부분"을 물었음
      future: /(겠습니다|겠다|겠어요)$/.test(s.replace(/[.!?\s]+$/, '')),
    };
  },
  /** 2026-10-22a: 깨진 인용 거르기 — 낱말이 잘려 띄어진 끝(습 다), 날짜·기호 조각('30. ~'), 한글이 거의 없는 조각은 질문에 쓰지 않음 */
  _quoteOk(q){
    const t = String(q || '').trim();
    if(t.length < 4) return false;
    if(/(습|었|았|였|겠|했|됐|있|없|합|됩|입|니)\s+(다|니다|니까)$/.test(t)) return false;
    if(/^[\d\s.~∼～\-–—/·,)]+/.test(t) && /^\d/.test(t)) return false;
    if(/[~∼～]/.test(t)) return false;
    if((t.match(/[가-힣]/g) || []).length < 2) return false;
    if(/(^|\s)[가-힣](\s[가-힣]){2,}(\s|$)/.test(t)) return false;   // '자 기 소 개'처럼 한 글자씩 끊긴 조각
    return true;
  },
  // 문장에서 인용할 절 하나 고르기 (너무 길면 쉼표·연결어미로 자른 뒤 동작이 있는 마지막 절)
  _quote(s){
    // 2026-10-21h: 질문이 길어지지 않게 짧은 인용(44자 이하)을 먼저 찾고, 없을 때만 예전 길이(66·58자)까지 허용
    const plainAll = this._plain(this._trimLead(s));
    // 쉼표로 자른 뒤 절에서는 이음말만 떼고 '제가·저는'은 남김 (떼면 '친 글자가…'처럼 어색해짐)
    const parts = s.split(/,\s*/).map((x, i)=>i === 0 ? this._trimLead(x) : x.replace(/^(특히|또한|그리고|그래서|그 결과|결과적으로|이후에는|이후|당시에|당시|이를 통해|이 경험을 통해|그 과정에서|먼저|무엇보다|이처럼|그러나|하지만|다만)\s*,?\s*/, '').trim()).filter(Boolean);
    const pickClause = max=>{
      for(let i = parts.length - 1; i >= 0; i--){
        const pl = this._plain(parts[i]);
        if(pl && pl.length >= 10 && pl.length <= max && !/^(그|이|저|그것|이것)\s/.test(pl)) return pl;
      }
      return null;
    };
    // 2026-10-26a: 38자 이하를 먼저 → 없으면 연결어미 뒤 핵심 구절(14~38자) → 그래도 없으면 예전 순서(44 → 66/58 → '~경험')
    if(plainAll && plainAll.length <= 38) return plainAll;
    { const c = parts.length > 1 ? pickClause(38) : null; if(c) return c; }
    { const t = this._shortTail(plainAll); if(t) return t; }
    if(plainAll && plainAll.length <= 44) return plainAll;
    { const c = parts.length > 1 ? pickClause(44) : null; if(c) return c; }
    if(plainAll && plainAll.length <= 66) return plainAll;
    { const c = pickClause(58); if(c) return c; }
    // 마지막 수단: "~경험" 명사구
    const np = s.match(/([가-힣A-Za-z0-9·\s]{4,34}?경험)(?=을|이|과|에서|을 바탕|으로)/);
    if(np) return { np: np[1].trim().replace(/^(또한|특히|그리고)\s+/, '') };
    return null;
  },
  /** 2026-10-26a 긴 문장에서 연결어미(며·면서·고·하여·해서·뒤·후 …) 다음의 핵심 구절만 남김 (14~38자, 가장 긴 것) */
  _shortTail(plain){
    if(!plain) return null;
    const re = /(?:며|면서|으며|하여|해서|하고|고|뒤|후에?|서)[,\s]+/g; let m, best = null;
    while((m = re.exec(plain))){
      const tail = plain.slice(m.index + m[0].length).trim();
      if(tail.length < 14 || tail.length > 38) continue;
      if(/^(그|이|저|그것|이것)\s/.test(tail)) continue;
      if(!best || tail.length > best.length) best = tail;
    }
    return best;
  },
  /** 2026-10-22o: 같은 서류 문장이라도 매번 조금씩 다르게 묻기 (오전·오후에 토씨 하나 안 틀리고 같은 질문이 나왔던 문제) */
  _pick(arr){ return arr[Math.floor(Math.random() * arr.length)]; },
  ASK: {
    result: ['그 결과를 얻기까지 본인이 직접 바꾼 것을 말씀해 주세요.', '그 결과가 나오기까지 본인이 맡은 역할을 구체적으로 말씀해 주세요.', '그 결과를 만들기 위해 가장 먼저 손댄 부분이 무엇이었는지 말씀해 주세요.'],
    conflict: ['그 의견 차이를 어떻게 좁히셨는지 말씀해 주세요.', '서로 생각이 달랐을 때 어떤 순서로 풀어 가셨는지 말씀해 주세요.'],
    conflictAct: ['상대방이 그 방법을 받아들이도록 어떻게 설명하셨는지 말씀해 주세요.', '그 방법을 제안할 때 상대방을 어떻게 설득하셨는지 말씀해 주세요.'],
    skill: ['그 실력을 갖추기까지 어떻게 연습하셨는지 말씀해 주세요.', '그 수준에 이르기까지 어떤 방법으로 준비하셨는지 말씀해 주세요.', '그 과정에서 가장 효과가 있었던 연습 방법을 말씀해 주세요.', '그 실력을 유지하려고 지금은 어떻게 연습하고 계신지 말씀해 주세요.'],
    motive: ['그렇게 마음먹게 된 구체적인 경험을 하나 말씀해 주세요.', '그 마음이 생긴 장면을 하나 골라 말씀해 주세요.'],
    // 2026-12-02 지원 동기 항목에 '경험'을 적은 문장 — 마음이 아니라 경험을 인용했으므로 그 경험과 지원 결심을 잇는 질문으로 (예전: '…보고한 경험이 있다' → "그 마음이 생긴 장면을")
    motiveExp: ['그 경험에서 무엇을 보고 이 일을 하고 싶어지셨는지 말씀해 주세요.', '그 경험이 지원을 결심하는 데 어떻게 이어졌는지 말씀해 주세요.'],
    // 2026-12-02 '흥미·재미·보람을 느꼈다' — 깨달음이 아니라 관심이므로 (예전: '흥미를 느꼈다' → "그 깨달음을 얻은 순간을")
    interest: ['그 일에 흥미를 느끼게 된 구체적인 장면을 하나 말씀해 주세요.', '그 관심을 키우기 위해 직접 해 본 일을 말씀해 주세요.'],
    plan: ['그 다짐을 위해 입사 후 첫 1년 동안 무엇을 하실 계획인지 말씀해 주세요.', '그 목표를 위해 지금 준비하고 있는 것을 말씀해 주세요.'],
    belief: ['그렇게 생각하게 된 계기를 말씀해 주세요.', '그 생각을 갖게 된 경험을 하나 말씀해 주세요.'],
    learn: ['그렇게 느끼게 된 장면을 하나 말씀해 주세요.', '그 깨달음을 얻은 순간을 구체적으로 말씀해 주세요.'],
    decide: ['그렇게 마음먹게 된 결정적인 계기를 말씀해 주세요.', '그 결심을 하게 된 상황을 말씀해 주세요.'],
    trait: ['그런 성향이 드러났던 일을 하나 말씀해 주세요.', '그 성향이 실제로 도움이 됐던 일을 말씀해 주세요.'],
    action: ['실제로 어떤 상황에서 어떻게 하셨는지 말씀해 주세요.', '그때 본인이 맡은 일과 결과를 말씀해 주세요.', '그 일을 하면서 가장 신경 쓴 부분을 말씀해 주세요.'],
  },
  /** 2026-12-02 서류 질문은 100자 안쪽으로: 문장 틀 가운데 100자 이하인 것에서 고르고, 하나도 없으면 가장 짧은 것 (null: 맞는 것 없음 → 다음 후보로) */
  _MAXQ: 100,
  _len(q){ return String(q).replace(/⁣/g, ' ').replace(/\s{2,}/g, ' ').length; },
  _fit(opts, orNull){
    const fit = opts.filter(q=>this._len(q) <= this._MAXQ);
    if(fit.length) return this._pick(fit);
    return orNull ? null : opts.slice().sort((a, b)=>this._len(a) - this._len(b))[0];
  },
  _q(sec, kind, quote){
    // 2026-10-21h: 한 번에 하나만 묻도록 짧게 (나머지는 꼬리질문으로)
    // 2026-12-02 말머리·묻는 말 조합 중 100자 이하에서 고름 → 없으면 항목 이름을 빼고 → 그래도 없으면 가장 짧은 것
    //   (예전: 말머리·묻는 말을 따로 골라 긴 인용이면 106자까지 나왔음)
    const wheres = sec && sec.title && sec.title.length <= 15 ? [`자기소개서 '${sec.title}'에`, '자기소개서에'] : ['자기소개서에'];   // 긴 문항 이름은 질문에 넣지 않음
    let all = [];
    for(const where of wheres){
      let opts;
      if(quote && typeof quote === 'object'){
        const it = this._j("'" + quote.np + "'", '을/를');
        opts = [`${where} ${it} 적으셨는데요, 어떤 경험이었는지 말씀해 주세요.`, `${where} 적으신 '${quote.np}'에서 본인이 맡은 일을 말씀해 주세요.`];
      } else {
        const said = [`${where} '${quote}'고 쓰셨는데요,`, `${where} '${quote}'고 적어 주셨는데요,`, `${where} '${quote}'는 내용이 있는데요,`];
        opts = said.flatMap(a=>(this.ASK[kind] || this.ASK.action).map(b=>`${a} ${b}`));
      }
      const q = this._fit(opts, true);
      if(q) return q;
      all = all.concat(opts);
    }
    return this._fit(all);
  },
  _follow(kind, quote){
    // 같은 문장에 대해 한 번 더 들어가는 꼬리질문 (서류 내용 범위 안에서)
    const q = typeof quote === 'object' ? quote.np : quote;
    switch(kind){
      case 'result': return '그 결과를 무엇으로 확인하셨는지 말씀해 주세요.';
      case 'conflict': case 'conflictAct': return '지금 다시 그 상황이 온다면, 처음부터 다르게 하실 부분을 말씀해 주세요.';
      case 'skill': return '그 실력이 지원한 일에서 어떤 장면에 가장 잘 쓰일지 말씀해 주세요.';
      case 'motive': return '그 경험이 지금 지원한 일을 고르는 데 어떤 영향을 주었는지 말씀해 주세요.';
      case 'motiveExp': return '그 경험에서 본인이 직접 한 일을 하나 골라 말씀해 주세요.';
      case 'interest': return '그 관심이 지원한 일에서 어떻게 쓰일지 말씀해 주세요.';
      case 'plan': return '그 계획을 이루는 데 지금 가장 부족한 점이 무엇인지 말씀해 주세요.';
      case 'belief': return '그 생각이 실제로 일하는 태도에서 어떻게 드러나는지 말씀해 주세요.';
      case 'learn': return '그 깨달음이 지금 공부하거나 일하는 방식에 어떻게 이어지고 있는지 말씀해 주세요.';
      case 'decide': return '준비하면서 가장 힘들었던 순간을 어떻게 넘기셨는지 말씀해 주세요.';
      case 'trait': return '그 성향이 지원한 일에서 어떤 장점이 되는지 말씀해 주세요.';
      default: return q ? '그렇게 했을 때 실제로 달라진 점을 말씀해 주세요.' : '';
    }
  },
  fromResume(raw){
    const text = this.clean(raw);
    if(!text) return [];
    const out = [];
    this._sections(text).forEach(sec=>{
      // 2026-12-02 문항 아래 "답변: …" 표시는 떼고 (예전엔 "'답변: 입사 후에는 …'고 쓰셨는데요"처럼 인용됐음)
      const sents = this._sentences(sec.body.replace(/(^|\n)[ \t]*(?:답변|답|A)[ \t]*[.:：)][ \t]*/g, '$1')).filter(s=>!this._skip(s));
      sents.forEach((s, i)=>{
        const f = this._feat(s);
        let kind = null, score = 0;
        const skill = /(취득|유지하고 있|합격했|자격을|급을|타수|정확도)/.test(s);
        if(f.belief){ if(sec.kind === 'motive' || sec.kind === 'general'){ kind = 'belief'; score = 2; } }
        else if(f.future){ kind = 'plan'; score = 3 + (/경험/.test(s) ? 1 : 0); }   // 2026-12-02 다짐은 어느 항목에 있든 계획 질문으로
        else if(f.result && f.action){ kind = 'result'; score = f.num ? 9 : 6; }
        else if((sec.kind === 'conflict' || f.conflict) && /(제안|설득|듣고|조율|대화|양보|맞춰|절충)/.test(s)){ kind = 'conflictAct'; score = 8; }
        else if(f.conflict || (sec.kind === 'conflict' && f.action)){ kind = 'conflict'; score = 5; }
        else if(sec.kind === 'motive' && /경험/.test(s)){ kind = f.motive ? 'motive' : 'motiveExp'; score = 7; }   // 2026-12-02 동기를 밝힌 문장이 아니라 경험만 적은 문장은 motiveExp
        else if(f.motive){ kind = 'motive'; score = 6; }   // 2026-11-03b '…해서 지원했습니다'는 지원 동기로 (예전엔 '그 일을 하면서 신경 쓴 부분'처럼 어긋나게 물었음)
        else if(skill){ kind = 'skill'; score = 5; }
        else if(/(흥미|재미|보람|관심)(을|를)?\s?(느꼈|느끼게|갖게|가지게)/.test(s)){ kind = 'interest'; score = sec.kind === 'motive' ? 6 : 4; }   // 2026-12-02
        else if(/(알게 되었|알게 됐|깨달|배웠|느꼈|결심|다짐|마음먹)/.test(s)){ kind = /(결심|다짐|마음먹)/.test(s) ? 'decide' : 'learn'; score = sec.kind === 'motive' ? 6 : 5; }
        else if(/(좋아했|즐겼|관심이 많|관심을 가|흥미를)/.test(s)){ kind = 'trait'; score = 3; }
        else if(f.action && !f.plan){ kind = 'action'; score = 5 + (f.num ? 1 : 0) + (sec.kind === 'competency' ? 1 : 0); }
        else if(sec.kind === 'plan' && f.plan){ kind = 'plan'; score = 3 + (/경험/.test(s) ? 1 : 0); }
        else if(sec.kind === 'conflict' && f.result){ kind = 'result'; score = 5; }
        if(!kind) return;
        const quote = this._quote(s);
        if(!quote) return;
        if(!this._quoteOk(typeof quote === 'object' ? quote.np : quote)) return;
        // 2026-12-02 \uac00\uc871\u00b7\uac74\uac15\u00b7\uc885\uad50\u00b7\ubcd1\uc5ed \ub4f1 \uc2e0\uc0c1\uc774 \ub4e0 \ubb38\uc7a5\uc740 \uc778\uc6a9 \ubd80\ubd84\uc774 \uc544\ub2c8\uc5b4\ub3c4 \uc4f0\uc9c0 \uc54a\uc74c (\uc608: '\uc544\ubc84\uc9c0\uaed8\uc11c \uc740\ud589\uc5d0 \ub2e4\ub2c8\uc154\uc11c \u2026, \uacbd\uc81c \ub3d9\uc544\ub9ac\uc5d0\uc11c \u2026' \u2014 \ub4b7\ubd80\ubd84\ub9cc \uc778\uc6a9\ud574\ub3c4 \uc9c8\ubb38\uc774 \uac00\uc871 \uc774\uc57c\uae30\ub85c \uc774\uc5b4\uc9d0)
        if(this._sensitive(s)) return;
        // 2026-12-02 '\uad00\uc2ec\uc744 \uac16\uac8c \ub418\uc5c8\uace0, \u2026\ub300\ud68c\uc5d0 \ucc38\uac00\ud588\ub2e4'\ucc98\ub7fc \uad00\uc2ec\uc740 \uc55e \uc808\uc5d0\ub9cc \uc788\uace0 \uc778\uc6a9\uc740 \ub4a4 \uc808\uc774\uba74 \uad00\uc2ec \uc9c8\ubb38\uc774 \uc5b4\uae0b\ub098\ubbc0\ub85c \uc77c\ubc18 \uc9c8\ubb38\uc73c\ub85c
        if(kind === 'interest' && !/(\ud765\ubbf8|\uc7ac\ubbf8|\ubcf4\ub78c|\uad00\uc2ec)/.test(typeof quote === 'object' ? quote.np : quote)) kind = 'action';
        { const qs = typeof quote === 'object' ? quote.np : quote; if(/\u2063/.test(qs)) score -= 8; }   // 줄바꿈에서 낱말이 끊겼을 수 있는 인용은 뒤로 (2026-10-26a 3 → 8)
        const q = this._q(sec, kind, quote).replace(/\u2063/g, ' ');
        if(q.length > 190) return;
        const quoteCore = typeof quote === 'object' ? quote.np : quote.slice(0, Math.max(6, Math.min(16, quote.length - 3)));
        out.push({ q, ref:null, custom:true, doc:'resume', section: sec.title || '', src: s.replace(/\u2063/g, ' '), kind, score, quoteCore: String(quoteCore).replace(/\u2063/g, ' '),
                   follow: [this._follow(kind, quote)].filter(Boolean),
                   hint: '자기소개서에 쓴 내용과 같은 사실(언제·어디서·내가 한 일·결과)로 답해 보세요.' });
      });
    });
    return out.sort((a,b)=>b.score-a.score);
  },
  _cvLabel: /(학력|자격증|자격 사항|자격사항|자격|면허|어학|속기 속도|경력 및 실무 경험|경력사항|경력 사항|경력|실무 경험|대외활동|활동 사항|활동|봉사활동|봉사|교육 및 수상|교육 사항|교육|수상 경력|수상|기타|인적 사항|인적사항|병역|컴퓨터 활용)/,
  fromCv(raw){
    // 2026-10-22a: '2023. 05. 30.'처럼 날짜까지 적힌 경우 일(日)을 떼고 연·월만 남김 (예전엔 '30. ~'이 경력 이름으로 인용됐음)
    const text = this.clean(raw).replace(/\n/g, ' ')
      .replace(/(\d{4}\s*[.\-/]\s*\d{1,2})\s*[.\-/]\s*\d{1,2}\s*\.?(?=\s|[~∼～–—-]|$)/g, '$1.')
      .replace(/(\d{4}\s*년\s*\d{1,2}\s*월)\s*\d{1,2}\s*일/g, '$1');
    if(!text) return [];
    // 2024.03 / 2024-03 / 2024/03 / 2024년 3월 (+ ~ 현재 / ~ 2025.02)
    const D = String.raw`(\d{4})\s*(?:[.\-/]\s*|년\s*)(\d{1,2})(?:\s*월)?\.?`;
    const re = new RegExp(D + String.raw`(?:\s*[~∼～–—-]\s*(현재|재직\s*중|진행\s*중|` + String.raw`\d{4}\s*(?:[.\-/]\s*|년\s*)\d{1,2}(?:\s*월)?\.?` + `))?\\s+`, 'g');
    const marks = [];
    let m;
    while((m = re.exec(text))){ marks.push({ at: m.index, end: re.lastIndex, y: +m[1], mo: +m[2], until: (m[3] || '').trim() }); }
    const LABEL = /\s(학력(?:\s?사항)?|자격증|자격\s?사항|어학|속기 속도|경력 및 실무 경험|경력\s?사항|실무 경험|교육 및 수상|교육\s?사항|교육\s?이수|수상\s?(?:경력|내역)?|대외\s?활동|활동\s?사항|봉사\s?활동|기타\s?사항|인적\s?사항|병역\s?사항|자기\s?소개)(?=\s|$)/;
    const ROLE = /(봉사|보조|계약직|정규직|인턴|아르바이트|근무|담당|사원|주임|대리|강사|운영|속기사|정리|작성|통역사|기록원|조교|위원)(?=\s|$|,)/g;
    const out = [];
    marks.forEach((mk, i)=>{
      let body = text.slice(mk.end, i + 1 < marks.length ? marks[i+1].at : text.length).trim();
      const lab = body.search(LABEL);
      if(lab > 0) body = body.slice(0, lab).trim();
      body = body.replace(/\s+(경력|교육|자격|자격증|수상|활동|봉사|어학|학력|기타|면허)$/, '').trim();   // 2026-10-22o '경력 2023.03 … 교육 2022.05 …'처럼 다음 칸 이름이 끝에 붙으면 뗌 (그 말 때문에 경력이 '수료'로 잘못 분류됐음)
      { const bl = body.search(/\s*[￭■◆●▶□◇※]/); if(bl > 0) body = body.slice(0, bl).trim(); }
      { const ol = body.search(/\s(개인\s?능력|외국어\s?능력|어학\s?능력|컴퓨터\s?능력|보유\s?역량|특기\s?사항|병역\s?사항)/); if(ol > 0) body = body.slice(0, ol).trim(); }   // 표 밖의 다른 칸 이름 앞에서 자름   // 2026-10-22a 다음 항목 머리표(￭ 자격 및 면허 등) 앞에서 자름
      // 2026-10-21h: '○○대학교 장애학생지원센터 문자통역 봉사'처럼 학교에서 한 일은 학력으로 보지 않음
      const eduWord = /(졸업|입학|재학|학점|휴학|편입|전공)/.test(body) || (/(대학교|대학원|고등학교|중학교)/.test(body) && !/(봉사|근무|보조|센터|인턴|아르바이트|조교|통역|속기|기록|담당)/.test(body));
      if(eduWord || this._skip(body) || this._sensitive(body)) return;   // 2026-12-02 병역(군 복무·전역) 같은 신상 줄은 질문으로 만들지 않음
      body = body.replace(/[○◯●]+\s*/g, '').replace(/\((주|유|사|재|株)\)\s*/g, '').replace(/\s{2,}/g, ' ').trim();
      if(body.length < 4) return;
      let kind = 'career';
      if(/(\d급|자격|기능사|기사\b|능력검정|면허|TOEIC|토익|토스|OPIc|JLPT|HSK)/i.test(body) && body.length < 40) kind = 'cert';
      if(/(수상|장려상|우수상|최우수상|대상|금상|은상|동상|입상|표창|감사장)/.test(body)) kind = 'award';
      else if(/(수료|과정|교육|연수|강좌|이수)/.test(body) && kind === 'career') kind = 'training';
      else if(/봉사/.test(body) && kind === 'career') kind = 'volunteer';
      // 한 줄에 여러 일이 붙은 경우: ") " 뒤는 따로 / 너무 길면 역할 이름(…보조, …봉사)에서 끊고 나머지는 세부 내용으로
      const pieces = body.split(/(?<=\))\s+/).map(x=>x.trim()).filter(x=>x.length >= 4);
      let main = pieces[0], extra = pieces.slice(1);
      let paren = ((main.match(/\(([^)]*)\)/) || [])[1] || '').trim();
      main = main.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
      if(main.length > 30){
        let cut = -1; ROLE.lastIndex = 0; let r;
        while((r = ROLE.exec(main))){ const e = r.index + r[0].length; if(e >= 8 && e <= 46) cut = e; }
        if(cut > 0 && cut < main.length - 3){ const rest = main.slice(cut).replace(/^[\s,]+/, '').trim(); main = main.slice(0, cut).trim(); if(!paren) paren = rest; else extra.unshift(rest); }
        else if(main.length > 46){ main = main.slice(0, 46).replace(/\s\S*$/, ''); }
      }
      if(kind === 'training') main = main.replace(/\s*(수료|이수)$/, '');
      main = main.replace(/\s*\/\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();   // '송무팀 / 주임' → '송무팀 주임' (읽을 때 빗금이 어색함)
      if(!this._quoteOk(main)) return;   // 2026-10-22a 깨진 조각은 질문에서 뺌
      const until = mk.until ? (/현재|재직|진행/.test(mk.until) ? '부터 지금까지' : (()=>{ const u = mk.until.match(/(\d{4})\D+(\d{1,2})/); return u ? `부터 ${+u[1]}년 ${+u[2]}월까지` : ''; })()) : '';
      const when = `${mk.y}년 ${mk.mo}월${until}`;
      out.push({ kind, when, main, paren, extra, raw: body, y: mk.y });
    });
    const rel = x=>(/(속기|회의록|녹취|문자통역|자막|기록|의회|국회|법원|공청회|통역|검찰|재판)/.test(x.raw) ? 5 : 0);
    const kindScore = { career: 6, volunteer: 4, award: 4, training: 3, cert: 1 };
    out.forEach(x=>{ x.score = (kindScore[x.kind]||0) + rel(x) + (x.extra.length || x.paren ? 1 : 0) + Math.max(0, Math.min(8, x.y - 2018)) * 0.2; });
    out.sort((a,b)=>b.score-a.score);
    const J = (w, p)=>this._j(w, p);
    return out.filter(x=>x.kind !== 'cert' || out.length < 3).map(x=>{
      const item = `'${x.main}'`;
      let q, follow = [];
      if(x.kind === 'award'){
        q = /(대회|경진|경연|공모전|올림피아드)/.test(x.main)
          ? this._fit([`이력서에 ${x.y}년 ${J(item, '을/를')} 받으셨다고 적으셨는데요, 그 대회를 어떻게 준비하셨는지 말씀해 주세요.`, `이력서에 적으신 ${x.y}년 ${item} 수상에 대해, 준비 과정에서 가장 힘들었던 점을 말씀해 주세요.`])
          : this._fit([`이력서에 ${x.y}년 ${J(item, '을/를')} 받으셨다고 적으셨는데요, 어떤 일로 받으셨는지 말씀해 주세요.`, `이력서에 적으신 ${x.y}년 ${item} 수상에 대해, 어떤 노력이 인정받은 것인지 말씀해 주세요.`]);
        follow.push('그 경험에서 얻은 것이 지원한 일에 어떻게 도움이 되는지 말씀해 주세요.');
      }else if(x.kind === 'training'){
        q = this._fit([`이력서에 ${J(item, '을/를')} 수료하셨다고 적으셨는데요, 그 과정에서 가장 크게 배운 것을 말씀해 주세요.`, `이력서에 적으신 ${item}에서 배운 것 가운데, 실무에 바로 쓸 수 있었던 내용을 말씀해 주세요.`]);
        follow.push('배운 내용을 실제 업무에 어떻게 쓰고 계신지 말씀해 주세요.', '배운 내용 중 실무에서 생각처럼 잘 되지 않았던 부분이 있으면 말씀해 주세요.');
      }else if(x.kind === 'cert'){
        q = this._fit([`이력서에 ${item} 자격을 적으셨는데요, 준비하며 가장 힘들었던 점을 어떻게 넘기셨는지 말씀해 주세요.`, `이력서에 적으신 ${item} 자격을 준비하실 때, 가장 효과가 있었던 공부 방법을 말씀해 주세요.`]);
      }else{
        q = this._fit([`이력서에 ${x.when} ${item} 경력을 적으셨는데요, 그 일에서 맡으신 역할을 말씀해 주세요.`, `이력서에 적으신 ${item} 경력에서, 가장 많이 하신 업무를 말씀해 주세요.`, `이력서를 보니 ${x.when} ${item} 일을 하셨는데요, 그때 가장 어려웠던 일을 어떻게 해결하셨는지 말씀해 주세요.`]);
        // 2026-10-21h: 괄호 안 내용의 뜻(분량·계약 형태·업무 설명)에 맞춰 묻기 ("그만큼의 일을 하면서"처럼 어색한 말 없애기)
        if(x.paren){
          const pq = J("'" + cutChars(x.paren, 40) + "'", '이라고/라고');   // 2026-12-09 cutChars: 이모지 반쪽이 질문 글에 남으면 면접 기록 저장을 DB가 거절함
          if(/\d+\s*(건|시간|쪽|페이지|매|분량|개|편|회의)/.test(x.paren) && !/주\s*\d+\s*회/.test(x.paren)) follow.push(`이력서에 ${pq} 적으셨는데요, 그 정도 분량을 맡으시면서 정확성을 어떻게 지키셨는지 말씀해 주세요.`);
          else if(/(기간제|계약직|임기제|인턴|아르바이트|파트|비상근|위촉|프리랜서|주\s*\d+\s*회)/.test(x.paren)) follow.push(`이력서에 ${pq} 적으셨는데요, 그 기간에 맡으신 일 가운데 가장 책임이 컸던 일을 말씀해 주세요.`);
          else follow.push(`이력서에 ${pq} 적으셨는데요, 그 일에서 본인이 직접 맡은 부분이 어디까지였는지 말씀해 주세요.`);
        }
        if(x.extra.length) follow.push(`같은 기간에 '${cutChars(x.extra[0].replace(/\s*\([^)]*\)\s*/g,' ').trim(), 40)}'도 하셨다고 적으셨는데요, 그 일이 앞의 일과 어떻게 달랐는지 말씀해 주세요.`);
        follow.push('그 일에서 가장 기억에 남는 상황을 하나 말씀해 주세요.');
      }
      return { q: q.replace(/\s{2,}/g, ' '), ref:null, custom:true, doc:'cv', section: x.kind, src: x.raw, kind: x.kind, score: x.score, quoteCore: x.main, follow: follow.filter(Boolean).slice(0, 2),
               hint: '이력서에 적은 기간·역할·숫자와 맞게, 내가 직접 한 일을 중심으로 답해 보세요.' };
    });
  },
  /** 면접에 넣을 서류 질문 고르기: 자기소개서 1 + 이력서 1 (한쪽만 있으면 그쪽에서 2). 상위 후보 안에서 매번 조금씩 바꿈 */
  build(resumeRaw, cvRaw, max){
    max = max || 2;
    const r = this.fromResume(resumeRaw || ''), c = this.fromCv(cvRaw || '');
    // 각 서류에서: 상위 3개 중 하나를 무작위로 먼저, 나머지는 점수 순 (같은 항목·같은 유형은 뒤로)
    // 2026-10-22o: 최근 면접에서 물어본 서류 문장은 뒤로 미룸 (같은 사람에게 같은 내용이 연달아 나오지 않게)
    const recent = this.recent();
    const order = list=>{
      if(!list.length) return [];
      const fresh = list.filter(x=>!recent.includes(this.keyOf(x))), pool = fresh.length ? fresh : list.slice().sort((a,b)=>recent.indexOf(this.keyOf(a)) - recent.indexOf(this.keyOf(b)));
      list = pool.concat(list.filter(x=>!pool.includes(x)));
      const top = pool.slice(0, 3), first = top[Math.floor(Math.random() * top.length)];
      const rest = list.filter(x=>x !== first);
      const diverse = rest.filter(x=>!(x.section === first.section && x.kind === first.kind));
      const same = rest.filter(x=>x.section === first.section && x.kind === first.kind);
      return [first].concat(diverse, same);
    };
    const R = order(r), C = order(c);
    const out = [];
    for(let i = 0; out.length < max && (i < R.length || i < C.length); i++){
      if(i < R.length) out.push(R[i]);
      if(out.length < max && i < C.length) out.push(C[i]);
    }
    out.forEach(x=>this.followMap.set(x.q, (x.follow || []).slice()));
    return out.slice(0, max);
  },
  followMap: new Map(),
  keyOf(x){ return String((x && (x.src || x.quoteCore || x.q)) || '').replace(/\s+/g, '').slice(0, 60); },
  _rk(){ const u = state.currentUser; return 'stenotalk_docq_recent_' + (u && u.id ? u.id : 'guest'); },
  recent(){ try{ return JSON.parse(localStorage.getItem(this._rk()) || '[]') || []; }catch(_){ return []; } },
  /** 면접에 실제로 넣은 서류 질문의 근거 문장을 기억 (최근 6개, 오래된 것부터 다시 나옴) */
  remember(list){ try{ const keys = (list || []).map(x=>this.keyOf(x)).filter(Boolean); if(!keys.length) return; const r = this.recent().filter(k=>!keys.includes(k)); localStorage.setItem(this._rk(), JSON.stringify(keys.concat(r).slice(0, 6))); }catch(_){} },
  /** 규칙 꼬리질문(AI 꺼짐)에서: 이 서류 질문에 붙여 둔 꼬리질문을 먼저 사용 */
  nextFollow(root, used){
    const list = this.followMap.get(root);
    if(!list || !list.length) return null;
    return list.find(x=>!(used && used.has(x))) || null;
  },
  /** 서류 질문의 근거 문장 (AI 꼬리질문에 함께 보냄) */
  srcOf(q){ const it = (state.customQuestions || []).find(x=>x.q === q); return it && it.src ? { doc: it.doc, section: it.section || '', src: String(it.src).slice(0, 300) } : null; },
};
/** 자기소개서·이력서가 바뀔 때마다 서류 질문을 다시 만듦 (state.resumeFull·cvFull 원문 기준) */
function refreshDocQuestions(){
  const r = state.resumeFull || state.resumeText || '', c = state.cvFull || state.cvText || '';
  let qs = [];
  try{
    // 자체 검사: 인용한 부분이 서류에 실제로 있는 질문만 사용 (없으면 버리고 기록)
    const okQ = x=>{ if(!x.quoteCore || DocGuard.inDocs(x.quoteCore)) return true; DocGuard.log('doc_guard', { reason:'q_quote_missing', q: String(x.q).slice(0, 80) }); return false; };
    const all = DocQ.build(r, c, 4).filter(okQ);
    qs = all.slice(0, 2).map(x=>Object.assign(x, { spoken: DocGuard.forSpeech(x.q), follow: (x.follow || []).map(f=>DocGuard.forSpeech(f)) }));
    qs.forEach(x=>DocQ.followMap.set(x.q, x.follow.slice()));
  }catch(e){ console.warn('[서류 질문 만들기 실패]', e); }
  if(!qs.length && r.trim()) qs = [{q:'제출하신 자기소개서에서 가장 강조하고 싶었던 경험 하나를, 언제·어디서·무엇을 했는지 중심으로 말씀해 주세요.', ref:null, custom:true, doc:'resume'}];
  state.customQuestions = qs;
  try{ syncRealSetDocStep(); }catch(_){}
  return qs;
}
function buildCustomQuestionsFromText(text){ return DocQ.build(text, state.cvFull || state.cvText || '', 2); }
/* ---------------- 서류 안전장치 (DocGuard, 2026-10-14k) ----------------
 * 여러 수강생이 서로 다른 자기소개서·이력서를 올려도 같은 기준으로 지키는 규칙:
 *  ① 발음: 서류 질문을 읽을 때 기호·괄호·특수문자를 소리 내기 좋게 정리 (forSpeech)
 *  ② 음성 인식: 서류에 있는 낱말(주무관·문자통역·공청회 …)을 인식 힌트로 쓰고, 한 글자 틀린 말은 서류 표기로 바로잡음 (fixSpeech)
 *  ③ AI 꼬리질문 검사: 서류를 언급하면서 서류에 없는 인용·숫자·기관 경력을 말하거나, 개인정보·잘못 들린 말을 인용하면 버리고 규칙 꼬리질문으로 (checkFollowup)
 *  ④ 답변 대조: 서류 질문에 답할 때 서류와 다른 숫자, 서류에 없는 기관 경력을 말하면 결과 화면에 "서류와 맞춰 보세요"로 알려 줌 (consistency)
 *  ⑤ 학습 기록: 위에서 걸러지거나 고친 내용을 activity_log(doc_guard·doc_stt_fix·doc_mismatch)에 남겨 매주 규칙을 보강 */
const DocGuard = {
  docs(){ return ((state.resumeFull || state.resumeText || '') + '\n' + (state.cvFull || state.cvText || '')).trim(); },
  has(){ return this.docs().length > 20; },
  _ns(s){ return String(s || '').replace(/[\s'"‘’“”·,.()\[\]]/g, ''); },
  inDocs(span){ const d = this._ns(this.docs()); const s = this._ns(span); return !!s && d.includes(s); },
  _logged: new Set(),
  log(event, detail){
    try{
      const key = event + ':' + JSON.stringify(detail || {}).slice(0, 120);
      if(this._logged.has(key)) return; this._logged.add(key);
      if(typeof Activity !== 'undefined') Activity.log(event, Object.assign({ ver: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '' }, detail || {}));
    }catch(_){}
  },

  /* ① 읽기 좋게 */
  forSpeech(t){
    const circ = '①②③④⑤⑥⑦⑧⑨⑩';
    return String(t || '')
      .replace(/[①-⑩]/g, c=>(circ.indexOf(c) + 1) + '번 ')
      .replace(/[※★☆●○◎◆◇■□▶▷►•▪︎❖✔✓→⇒]+/g, ' ')
      .replace(/[\[\]【】〈〉<>{}]/g, '')
      .replace(/\s*&\s*/g, ' 그리고 ')
      .replace(/\s*\+\s*/g, ' 플러스 ')
      .replace(/#/g, '')
      .replace(/\bAI\b/g, '에이아이')
      .replace(/\(([^)]{1,30})\)/g, ', $1,')
      .replace(/\s*,\s*,/g, ',').replace(/,\s*(?=[’'])/g, '')
      .replace(/\s{2,}/g, ' ').trim();
  },

  /* ② 서류 낱말 (음성 인식 힌트·교정용) */
  _vocabCache: { key: '', list: [] },
  vocab(){
    const docs = this.docs(); if(!docs) return [];
    if(this._vocabCache.key === docs) return this._vocabCache.list;
    const PART = /(으로부터|에서부터|에게서|으로서|으로써|이라고|이라는|에서는|에서도|에서의|까지는|부터는|에서|에게|으로|이며|이고|이나|하며|하고|과의|와의|와는|과는|에는|에도|의|을|를|이|가|은|는|에|로|와|과|도|만|께서|께|란|라는|처럼|보다)$/;
    const VERB = /(다|고|며|서|면|게|지|요|니|음|함|됨|된|던|한|할|해|했|였|었|겠|기|든|라|야|하|받|자|거나|라는|질|적|인|운|른|될|일|는|은|를|을|가|의|에|로)$/;
    const nm = state.currentUser && state.currentUser.name ? String(state.currentUser.name).trim() : '';
    const seen = new Map();
    docs.replace(/[○◯]+/g, ' ').split(/[^가-힣A-Za-z0-9]+/).forEach(tok=>{
      let w = tok;
      if(!/^[가-힣]+$/.test(w)) return;
      { const m = w.match(PART); if(m && w.length - m[0].length >= 2) w = w.slice(0, -m[0].length); }
      if(w.length < 3 || w.length > 9 || VERB.test(w)) return;
      if((nm && w.includes(nm)) || /(시연용|샘플|연락처|이메일|성명|생년|주소|휴대폰|전화|인적)/.test(w)) return;   // 개인정보·안내 문구는 낱말 목록에서 뺌
      if(/^(그리고|그래서|하지만|그러나|저는|제가|특히|또한|이후|당시|처음|먼저|최대한|가장|함께|모두|같은|다시|자주|빠르게|정확한|새로운)$/.test(w)) return;
      seen.set(w, (seen.get(w) || 0) + 1);
    });
    const list = [...seen.keys()].sort((a,b)=>(seen.get(b) - seen.get(a)) || (b.length - a.length));
    this._vocabCache = { key: docs, list };
    return list;
  },
  sttTerms(){ return this.has() ? this.vocab().slice(0, 40) : []; },
  _jamo(ch){ const c = ch.charCodeAt(0) - 0xAC00; if(c < 0 || c > 11171) return null; return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]; },
  _close(a, b){ const x = this._jamo(a), y = this._jamo(b); if(!x || !y) return 0; return (x[0]===y[0]) + (x[1]===y[1]) + (x[2]===y[2]); },
  fixSpeech(text){
    if(!text || !this.has()) return text;
    const terms = this.vocab().filter(w=>w.length >= 3);
    if(!terms.length) return text;
    const docNs = this._ns(this.docs());
    const PARTICLE_SYL = /^[로를을이가은는의에와과도만고며서면게지다요]$/;
    return text.replace(/[가-힣]{3,}/g, tok=>{
      if(docNs.includes(tok)) return tok;   // 서류에 그대로 있는 말은 건드리지 않음
      for(const term of terms){
        const L = term.length; if(tok.length < L) continue;
        const span = tok.slice(0, L); if(span === term) return tok;
        let diff = -1, n = 0;
        for(let i = 0; i < L; i++){ if(span[i] !== term[i]){ n++; diff = i; } }
        if(n !== 1) continue;
        const sim = this._close(span[diff], term[diff]);
        if(sim < (L >= 4 ? 1 : 2)) continue;
        if(diff === L - 1 && tok.length === L && PARTICLE_SYL.test(span[diff])) continue;   // "회의로"(회의+로)를 "회의록"으로 바꾸지 않도록
        if(diff === 0) continue;   // 첫 글자가 다르면 다른 낱말일 가능성이 큼
        if(tok.length > L && !/^(님|씨)?(께서|에게|에서|으로|이랑|하고|이며|이고|과의|과|와|을|를|이|가|은|는|의|에|로|도|만|께)?$/.test(tok.slice(L))) continue;   // "주문관리"처럼 뒤에 다른 말이 붙으면 다른 낱말
        const fixed = term + tok.slice(L);
        this.log('doc_stt_fix', { from: tok, to: fixed });
        return fixed;
      }
      return tok;
    });
  },

  /* 서류에서 "실제로 일한 곳"으로 적힌 기관인지 (지원 분야·희망으로만 적힌 기관은 제외: 예 "국회에서 일하고 싶어 지원") */
  expHas(org){
    if(!org) return false;
    try{
      const cv = DocQ.fromCv(state.cvFull || state.cvText || '');
      if(cv.some(x=>x.kind !== 'cert' && String(x.src).includes(org))) return true;
    }catch(_){}
    const sents = String(state.resumeFull || state.resumeText || '').replace(/\n/g, ' ').split(/(?<=[다요])\.\s+/);
    return sents.some(sn=>{
      const i = sn.indexOf(org); if(i < 0) return false;
      if(/(싶|지원했|지원하게|되겠|되고자|꿈|목표|희망|포부)/.test(sn)) return false;
      return /(근무|일하|일했|보조|담당|맡|작성|통역|봉사|실습|인턴|참여|활동)/.test(sn.slice(i, i + 40));
    });
  },
  /* ③ AI 꼬리질문 검사 */
  ORG: /(국회사무처|국회|법원|검찰청|검찰|지방의회|시의회|도의회|구의회|군의회|의회|시청|구청|군청|도청|해바라기센터|방송국|방송사|속기사무소|속기 사무소|법무법인|경찰서|교육청|학교|대학교|센터|공단|공사)/,
  checkFollowup(f, answer, question){
    f = String(f || '');
    const ans = String(answer || '');
    // 개인정보는 서류 유무와 상관없이 금지
    const nm = state.currentUser && state.currentUser.name ? String(state.currentUser.name).trim() : '';
    if(/\d{2,3}-\d{3,4}-\d{4}|@[a-z0-9.-]+\.[a-z]{2,}|생년월일|주민등록/i.test(f) || (nm.length >= 2 && f.includes(nm))) return { ok:false, reason:'personal' };
    if(!this.has()) return { ok:true };
    const refersDoc = /(자기소개서|이력서|서류|적으셨|쓰셨|기재하|작성하신 내용)/.test(f);
    const quotes = [...f.matchAll(/['‘“"]([^'’”"]{2,60})['’”"]/g)].map(m=>m[1].trim());
    const pool = this._ns(this.docs() + ans + (question || ''));
    for(const q of quotes){
      const qs = this._ns(q);
      if(!pool.includes(qs)){ if(refersDoc) return { ok:false, reason:'quote_not_in_doc', detail:q }; continue; }
      // 답변에서만 나온 인용인데 서류 표기와 한 글자 다른 말(잘못 들린 말)이면 인용 금지
      if(!this.inDocs(q) && this.fixSpeech(q) !== q) return { ok:false, reason:'quotes_stt_error', detail:q };
    }
    if(refersDoc){
      const nums = [...f.matchAll(/(\d+(?:\.\d+)?)\s*(년간|개월|년|건|회|시간|자|명|급|%|퍼센트|주)/g)];
      const src = this._ns(this.docs() + ans + (question || ''));
      const raw = this.docs() + ' ' + ans + ' ' + (question || '');
      for(const m of nums){ if(!src.includes(m[1] + m[2]) && !new RegExp('(?<![\\d.])' + m[1].replace('.', '\\.') + '(?![\\d.])').test(raw)) return { ok:false, reason:'number_not_in_doc', detail:m[0] }; }
    }
    // "○○에서 근무하신/일하신 경험" 처럼 경력을 전제하는데, 그 기관이 서류·답변 어디에도 없으면
    const claim = f.match(new RegExp(this.ORG.source + '[^.?!]{0,10}?(근무하신|근무하셨|일하신|일하셨|근무 경험|근무 경력|에서의 경험|에서 경험하신|에서 하신 일|경력)'));
    if(claim && !this.expHas(claim[1]) && !this._ns(ans).includes(claim[1])) return { ok:false, reason:'org_not_in_doc', detail:claim[0] };
    return { ok:true };
  },

  /* ④ 답변과 서류 대조 → 결과 화면 메모 */
  consistency(answer, src){
    const out = []; this.lastFix = [];
    if(!this.has()) return out;
    const a = String(answer || ''); if(a.replace(/\s/g, '').length < 10) return out;
    const docs = this.docs();
    const unitRe = /(\d+(?:\.\d+)?)\s*(년간|개월|건|회|시간|자|명|급|%)/g;
    const docNums = {}; let m;
    while((m = unitRe.exec(docs))){ (docNums[m[2]] = docNums[m[2]] || new Set()).add(m[1]); }
    const srcText = String(src || '');
    const seenU = new Set();
    unitRe.lastIndex = 0;
    while((m = unitRe.exec(a))){
      const [all, n, u] = m;
      if(!docNums[u] || docNums[u].has(n) || seenU.has(u)) continue;
      const sm = srcText ? srcText.match(new RegExp('([^,.]{0,12})(\\d+(?:\\.\\d+)?)\\s*' + u.replace('%','\\%'))) : null;
      if(!sm) continue;   // 이 질문의 근거 문장에 같은 단위가 있을 때만 (다른 이야기의 숫자는 건드리지 않음)
      seenU.add(u);
      const lead = sm[1].replace(/[()\[\]]/g, ' ').trim().split(/\s+/).slice(-2).join(' ');
      const docPhrase = `'${(lead ? lead + ' ' : '') + sm[2] + u}'`;
      out.push(`서류에는 ${DocQ._j(docPhrase, '으로/로')} 적혀 있는데 답변에서는 ${DocQ._j("'" + all.replace(/\s+/g, '') + "'", '이라고/라고')} 했어요. 같은 일을 말한 거라면 서류와 숫자를 맞춰 주세요.`);
      this.lastFix.push({ said: all, doc: sm[2] + u });
      this.log('doc_mismatch', { kind:'number', doc: (sm[2] + u), said: all });
    }
    const claimRe = new RegExp(this.ORG.source + '[^.?!]{0,8}?(에서|의)\\s?[^.?!]{0,6}?(근무했|일했|근무하던|일하던|근무할 당시|일할 당시|근무한 경험|일한 경험|인턴을 했|실습을 했|경력이 있)', 'g');
    let c;
    while((c = claimRe.exec(a))){
      const org = c[1];
      if(this.expHas(org)) continue;
      out.push(`답변에서 '${org}' 근무 경험을 말했는데 자기소개서·이력서에는 그 경력이 없어요. 실제 면접에서는 서류와 다른 경력을 말하면 신뢰를 잃을 수 있어요.`);
      this.log('doc_mismatch', { kind:'org', org });
      break;
    }
    return out.slice(0, 2);
  },
};
function toggleSwitch(el,type){
  el.classList.toggle('on');
  const on = el.classList.contains('on');
  if(type==='mic'){ if(on) startMicLevelAnim(); else { stopMicLevelAnim(); setMicCheck('', '마이크가 꺼져 있어요. 직접 입력으로 답변할 수 있어요.'); } }
  showToast((type==='mic'?'마이크':'카메라')+(on?' 연결됨':' 연결 해제됨'));
}
/** 면접 준비: 추천 설정으로 칩을 맞추고 바로 리허설 시작 (장치 점검은 리허설 화면에서 그대로 진행) */
function startWithRecommended(){
  const want = { realset:'normal', count:'5', diff:'중', pressure:'normal', followups:'3', timed:'free' };
  Object.entries(want).forEach(([type, val])=>{
    const row = document.getElementById('chip-' + type); if(!row || row.offsetParent === null && type === 'realset' && document.getElementById('setup-realset-block').style.display === 'none') return;
    const chip = row && row.querySelector(`.chip[data-val="${val}"]`);
    if(chip && !chip.classList.contains('sel')) selectChip(chip, type);
  });
  try{ Activity.log('setup_recommended', { field: state.selectedField && state.selectedField.id }); }catch(_){}
  SetupFlow.go();   // 2026-10-26c: 익숙한 사람은 리허설 없이 라이브로
}
function selectChip(el,type){
  const row = el.parentElement;
  [...row.children].forEach(c=>c.classList.remove('sel'));
  el.classList.add('sel');
  if(type==='count') state.questionCount = parseInt(el.dataset.val);
  else if(type==='pressure') state.dialogPressure = el.dataset.val;
  else if(type==='followups') state.dialogFollowups = parseInt(el.dataset.val,10);
  else if(type==='timed'){ state.timedMode = el.dataset.val === 'real' ? 'real' : 'free'; try{ SetupFlow.paint(true); }catch(_){} }
  else if(type==='realset'){ state.realSet = el.dataset.val === 'set'; applyRealSetUI(); }
  else state.difficulty = el.dataset.val;
  updateDifficultyNote(); updateSetupSummary();
}
/* 국회 실전 세트: 켜면 질문 수·난이도를 숨기고(순서·문항 고정) 답변 시간을 "실전"으로 고정. 끄면 전에 고른 답변 시간으로 돌아감 */
function applyRealSetUI(){
  const on = !!state.realSet && !!(state.selectedField && canRealSet(state.selectedField.id));
  const rsc = realSetCfg(state.selectedField ? state.selectedField.id : '') || realSetCfg('assembly');
  document.querySelectorAll('#chip-realset .chip').forEach(c=>c.classList.toggle('sel', (c.dataset.val==='set') === on));
  const steps = document.getElementById('realset-steps'); if(steps) steps.hidden = !on;
  { const nb = document.querySelector('#setup-realset-block .opt-new'); if(nb){ nb.hidden = !on; nb.textContent = rsc.org + ' 실전 세트'; } }
  document.querySelectorAll('#realset-steps .rs-know').forEach(li=>{ li.textContent = rsc.know; });
  { const rs = document.getElementById('realset-sub'); if(rs){ if(!rs.dataset.setHtml) rs.dataset.setHtml = rs.innerHTML; rs.innerHTML = on ? rs.dataset.setHtml.replace('실제 국회 면접', '실제 ' + escapeHtml(rsc.org) + ' 면접') : `일반 면접은 아래에서 고른 질문 수·난이도로 진행해요. <b>${escapeHtml(rsc.org)} 실전 세트</b>를 고르면 실제 ${escapeHtml(rsc.org)} 면접 순서로 7문항을 15분 안에 진행해요.`; } }
  const std = document.getElementById('setup-std-options');
  const isReview = state.selectedField && state.selectedField.id === 'review';
  if(std) std.style.display = (isReview || on) ? 'none' : '';
  // 실전 세트는 답변별 시간 제한 없이 대화처럼 진행 → 답변 시간 칸을 숨김 (2026-10-08). 고른 값은 일반 면접용으로 그대로 둠
  const tb = document.getElementById('setup-time-block'); if(tb) tb.style.display = on ? 'none' : '';
  syncRealSetDocStep();
  updateSetupSummary();
}
function syncRealSetDocStep(){
  const s6 = document.getElementById('realset-step6'); if(!s6) return;
  const hasDoc = !!(state.customQuestions && state.customQuestions.length);
  s6.textContent = hasDoc ? '자기소개서 질문' : '경험 질문'; s6.classList.toggle('doc', hasDoc);
}
