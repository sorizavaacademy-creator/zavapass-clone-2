// ZAVAPASS 앱 코드 13/17 — 학생 연습 도구 · 답변 노트 · 10분 마무리 · 오늘의 질문 · 복기 · 친구 연습 · 기관 요약 · 토론·PT · 기관별 질문 · 경험 정리 · 면접 DB(관리자) · AI 질문
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- 2026-11-04 학생 연습 도구 (PracticeKit) ----------------
   ① 이 질문 다시 답하기 — 피드백을 본 뒤 같은 질문에 바로 다시 답하고, 점수·항목·피드백을 전후로 비교
   ② AI가 고친 답변 — 내 답변을 바탕으로 고친 답변(지어낸 사실 없이, 채울 자리는 괄호), 바뀐 부분을 색으로 표시
   ③ 면접 D-day 준비 — 면접 날짜·기업을 넣으면 남은 날, 오늘의 3문항, 전날 점검표
   ④ 내 질문 모음 — 별표한 질문을 모아 두고 한 번에 연습
   DB: supabase/clone/013_practice_kit.sql · 서버 함수: rewrite-answer(②), grade-answer(①) */
const PK_CHECK = [
  ['talent', '지원 기업 인재상 키워드 외우기'],
  ['intro', '1분 자기소개 소리 내어 3번 연습'],
  ['motive', '지원 동기·입사 후 포부 한 번씩 말해 보기'],
  ['docs', '자기소개서·이력서 다시 읽고 나올 질문 표시'],
  ['clothes', '면접 복장 준비 (다림질·구두)'],
  ['id', '신분증·수험표·필기구 챙기기'],
  ['route', '면접 장소 가는 길과 걸리는 시간 확인'],
  ['sleep', '전날 일찍 자고 아침 먹기'],
];
const PK_CHECK_VIDEO = [['cam', '카메라·마이크·조명·배경 점검'], ['net', '인터넷 연결과 충전 확인']];
const PracticeKit = {
  items: new Map(), _n: 0, bm: null, plan: undefined, cur: null, rwCache: new Map(), _pack: null,
  uid(){ return state.currentUser && state.currentUser.id; },
  reg(o){ const k = 'k' + (++this._n); this.items.set(k, o); return k; },
  qn(q){ return String(q || '').replace(/\s+/g, ' ').trim().slice(0, 500); },
  today(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  fbBody(fb){ return String(fb || '').replace(/\[(리포트|전달력)[^\]]*\][^\n]*/g, '').trim(); },
  isBm(q){ const n = this.qn(q); return !!(this.bm && this.bm.some(b=>b.question === n)); },

  /* ── 문항 아래 버튼 줄 (결과 화면·지난 기록) ── */
  toolsHtml(o){
    if(!this.uid() || !o || !o.q) return '';
    const k = this.reg(o), on = this.isBm(o.q), has = !!(o.answer && String(o.answer).trim().length >= 5);
    return `<div class="pk-tools" data-pk-q="${escapeHtml(this.qn(o.q))}">
      <button type="button" class="pk-tb pk-star${on ? ' on' : ''}" onclick="PracticeKit.toggleBm('${k}')" aria-pressed="${on}">${on ? '★ 질문 모음에 담김' : '☆ 질문 모음에 담기'}</button>
      <button type="button" class="pk-tb" onclick="PracticeKit.openRetry('${k}')">↻ 이 질문 다시 답하기</button>
      ${has ? `<button type="button" class="pk-tb pk-ai" onclick="PracticeKit.openRewrite('${k}')">✎ AI가 고친 답변 보기</button>` : ''}
    </div>`;
  },
  syncStars(){
    document.querySelectorAll('.pk-tools[data-pk-q]').forEach(el=>{ const on = this.isBm(el.dataset.pkQ), b = el.querySelector('.pk-star'); if(!b) return;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '★ 질문 모음에 담김' : '☆ 질문 모음에 담기'; });
  },

  /* ── 공용 창 ── */
  modal(html, cls){
    const pg = /\bpg\b/.test(cls || '') || this._nextPg; this._nextPg = false;
    let m = document.getElementById('pk-modal');
    if(!m){ m = document.createElement('div'); m.id = 'pk-modal'; m.className = 'pk-ov'; document.body.appendChild(m);
      m.addEventListener('mousedown', e=>{ if(e.target === m && !m.classList.contains('pg')) this.close(); });   // 2026-11-12z10 전체 화면(pg)일 때는 바깥 빈 곳을 눌러도 닫히지 않음
      document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && m.classList.contains('on')) this.close(); }); }
    m.classList.toggle('pg', !!pg);
    m.innerHTML = (pg ? zpHdr(this._pgNav || 'materials') : '') + `<div class="pk-box ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`; this._pgNav = '';
    if(pg) m.scrollTop = 0;
    m.classList.add('on'); document.documentElement.classList.add('pk-open');
    const f = m.querySelector('[autofocus]'); if(f) setTimeout(()=>f.focus(), 30);
    return m;
  },
  setHead(sub, title){ const m = document.getElementById('pk-modal'); if(!m) return; const a = m.querySelector('.pk-h small'), b = m.querySelector('.pk-h h3'); if(a) a.textContent = sub; if(b) b.textContent = title; },
  pgOpen(nav){ this._nextPg = true; this._pgNav = nav || 'growth'; },
  pgBack(){ this.close(); PageNav.back('pk'); },   // 2026-11-12z11 [이전으로]: 닫고 들어온 화면으로
  close(){ this.stopMic(); this._ddPg = false; try{ if(typeof Finish10 !== 'undefined') Finish10.stop(); }catch(_){} const m = document.getElementById('pk-modal'); if(m){ m.classList.remove('on', 'pg'); m.innerHTML = ''; } document.documentElement.classList.remove('pk-open');
    try{ if(StartFlow.s && StartFlow.s.page && document.getElementById('modal-flow').classList.contains('active')) StartFlow.render(); }catch(_){} },
  head(sub, title){ return `<header class="pk-h"><div><small>${sub}</small><h3>${title}</h3></div><button type="button" class="pk-x" onclick="PracticeKit.close()" aria-label="닫기">✕</button><button type="button" class="btn btn-outline pk-prev" onclick="PracticeKit.pgBack()">이전으로</button></header>`; },

  /* ── ④ 내 질문 모음 ── */
  async loadBm(){
    if(!this.uid()) return [];
    const { data, error } = await sb.from('question_bookmarks').select('id,question,ref,field_id,company_id,company_name,source,created_at').eq('user_id', this.uid()).order('created_at', { ascending:false });
    this.bm = error ? (this.bm || []) : (data || []);
    this.syncStars(); this.renderBm(); return this.bm;
  },
  async toggleBm(k){
    const o = this.items.get(k); if(!o || !this.uid()) return;
    if(this.bm === null) await this.loadBm();
    const q = this.qn(o.q);
    if(this.isBm(q)){
      const { error } = await sb.from('question_bookmarks').delete().eq('user_id', this.uid()).eq('question', q);
      if(error) return showToast('질문 모음에서 빼지 못했어요. ' + friendlyErr(error), 'warn');
      this.bm = this.bm.filter(b=>b.question !== q); showToast('질문 모음에서 뺐어요', 'info');
    }else{
      const row = { question: q, ref: o.ref || null, field_id: o.fieldId || null, company_id: o.companyId || null, company_name: o.companyName || null, source: o.src || null };
      const { data, error } = await sb.from('question_bookmarks').upsert(row, { onConflict:'user_id,question' }).select('id,question,ref,field_id,company_id,company_name,source,created_at').maybeSingle();
      if(error) return showToast('질문 모음에 담지 못했어요. ' + friendlyErr(error), 'warn');
      this.bm = [data || Object.assign({ created_at: new Date().toISOString() }, row)].concat(this.bm.filter(b=>b.question !== q));
      showToast('질문 모음에 담았어요. 홈에서 모아서 연습할 수 있어요', 'ok');
    }
    this.syncStars(); this.renderBm();
  },
  async removeBm(id){
    const { error } = await sb.from('question_bookmarks').delete().eq('id', id);
    if(error) return showToast('지우지 못했어요. ' + friendlyErr(error), 'warn');
    this.bm = (this.bm || []).filter(b=>b.id !== id); this.syncStars(); this.renderBm();
    if(document.getElementById('pk-bm-all')) this.openBmAll();
  },
  srcChip(b){ return b.company_name ? `<span class="pk-chip co">${escapeHtml(b.company_name)}</span>` : b.source === 'dday' ? '<span class="pk-chip">D-day</span>' : ''; },
  renderBm(){
    const box = document.getElementById('pk-bm-card'); if(!box) return;
    const L = this.bm || [];
    box.innerHTML = `<div class="d3-panel-head"><h3 class="d3-panel-title">내 질문 모음 <span class="pk-n">${L.length}</span></h3>${L.length > 5 ? '<button type="button" class="d3-btn-text" onclick="PracticeKit.openBmAll()">전체 보기</button>' : ''}</div>
      ${L.length ? `<ul class="pk-bm">${L.slice(0, 5).map(b=>`<li><span class="pk-bm-q">${escapeHtml(b.question)}</span>${this.srcChip(b)}<button type="button" class="pk-del" onclick="PracticeKit.removeBm('${b.id}')" aria-label="빼기" title="빼기">✕</button></li>`).join('')}</ul>
        <div class="pk-acts"><button type="button" class="d3-btn d3-btn-solid pk-go" onclick="PracticeKit.practiceBm()">▶ 모아서 연습 (${Math.min(10, L.length)}문항)</button></div>`
      : `<div class="qa-empty">면접 결과나 지난 기록에서 <b>☆ 질문 모음에 담기</b>를 누르면 여기에 모여요.<br>어려웠던 질문만 골라 다시 연습할 수 있어요.</div>`}`;
  },
  openBmAll(){
    const L = this.bm || [];
    this._nextPg = true;
    this.modal(this.head('내 질문 모음', `${L.length}개`) + `<div class="pk-b" id="pk-bm-all"><ul class="pk-bm big">${L.map(b=>`<li><span class="pk-bm-q">${escapeHtml(b.question)}</span>${this.srcChip(b)}<button type="button" class="pk-del" onclick="PracticeKit.removeBm('${b.id}')" aria-label="빼기">✕</button></li>`).join('') || '<li class="pk-mut">담은 질문이 없어요</li>'}</ul></div>
      <footer class="pk-f"><button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button>${L.length ? `<button type="button" class="pk-btn pri" onclick="PracticeKit.practiceBm()">▶ 모아서 연습 (${Math.min(10, L.length)}문항)</button>` : ''}</footer>`);
  },
  startReview(list){
    if(!list.length) return showToast('연습할 질문이 없어요');
    this.close(); state.reviewOverride = list.slice(0, 10).map(x=>({ q: x.q, ref: x.ref || null, review: true })); openReviewFlow();
  },
  practiceBm(){ this.startReview((this.bm || []).map(b=>({ q: b.question, ref: b.ref }))); },

  /* ── ① 이 질문 다시 답하기 ── */
  openRetry(k, prefill){
    const o = typeof k === 'string' ? this.items.get(k) : k; if(!o) return; this.cur = o;
    if(o.daily) o.pg = true;
    if(o.pg){ this._nextPg = true; if(o.daily) this._pgNav = 'hub'; }
    const dly = o.daily ? `<h2 class="pk-bigq">${escapeHtml(o.q)}</h2>` : '', dlyAside = o.daily ? `<aside class="pk-aside"><b>더 연습하고 싶다면</b><div class="fl-cta"><button type="button" class="btn btn-outline" onclick="PracticeKit.close(); StartFlow.open(null,'major')">전공·경험 면접</button><button type="button" class="btn btn-outline" onclick="PracticeKit.loadBm().then(()=>PracticeKit.openBmAll())">질문 모음</button></div></aside>` : '';
    const qBig = o.pg && !o.daily ? `<p class="pk-q-big">${escapeHtml(o.q)}</p>` : '';
    this.modal((o.daily ? this.head('오늘은 한 질문만', escapeHtml((o.title || '').replace(/^오늘의 질문/, '짧은 연습도 질문·답변 기록으로 이어집니다'))) : this.head(o.title ? escapeHtml(o.title) : o.fresh ? (o.companyName ? escapeHtml(o.companyName) + ' · 예상 질문' : '예상 질문 연습') : '이 질문 다시 답하기', (o.pg ? '먼저 내 말로 답한 뒤 필요한 도움을 펼쳐요.' : escapeHtml(o.q)))) + `<div class="pk-b${o.daily ? ' pk-2c' : ''}">${dly}${dlyAside}${qBig}
        ${o.answer ? `<details class="pk-prev"><summary>${escapeHtml(o.prevLabel || '이전 답변 보기')} ${o.score != null ? `<span class="pk-sc">${o.score}점</span>` : ''}</summary><p>${escapeHtml(o.answer)}</p>${o.feedback ? `<p class="pk-prev-fb"><b>그때 피드백</b> ${escapeHtml(this.fbBody(o.feedback))}</p>` : ''}</details>` : ''}
        <p class="pk-tip">${o.fresh ? '실제 면접이라고 생각하고 답해 보세요. 결론을 먼저 말하고 경험 하나를 붙이면 좋아요.' : '피드백에서 짚은 점을 넣어 다시 답해 보세요.'} <b>말로 답하거나 직접 써도</b> 돼요.</p>
        <textarea id="pk-ans" rows="6" placeholder="여기에 답변을 쓰거나, 아래 '말로 답하기'를 누르세요" autofocus>${escapeHtml(prefill || '')}</textarea>
        <div class="pk-row"><button type="button" class="pk-btn" id="pk-mic" onclick="PracticeKit.mic()">🎙 말로 답하기</button><span class="pk-mut" id="pk-mic-st"></span><span class="pk-cnt" id="pk-cnt">0자</span></div>
        <div id="pk-res" aria-live="polite"></div>
      </div>
      <footer class="pk-f">${o.back ? '<button type="button" class="pk-btn ghost" onclick="PracticeKit.back()">← 질문 목록</button>' : ''}<button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button><button type="button" class="pk-btn pri" id="pk-grade" onclick="PracticeKit.grade()">${o.fresh ? '채점하기' : '채점하고 비교하기'}</button></footer>`, 'wide');
    const ta = document.getElementById('pk-ans'), cnt = document.getElementById('pk-cnt');
    const upd = ()=>{ cnt.textContent = ta.value.replace(/\s/g, '').length + '자'; }; ta.oninput = upd; upd();   // 2026-11-13f 채점 안내('답변이 n자로 짧아요')와 같은 띄어쓰기 뺀 글자 수
  },
  mic(){
    const btn = document.getElementById('pk-mic'), st = document.getElementById('pk-mic-st'), ta = document.getElementById('pk-ans'); if(!btn || !ta) return;
    if(this._mic){ this.stopMic(); return; }
    if(!StenoListener.supported()) return showToast('이 브라우저는 음성 인식이 안 돼요. 크롬이나 엣지에서 해 주세요. 직접 써도 돼요.');
    const base = ta.value.trim() ? ta.value.trim() + ' ' : '';
    this._mic = true; btn.textContent = '■ 그만 말하기'; btn.classList.add('rec'); st.textContent = '듣고 있어요… 말을 마치면 잠시 뒤 자동으로 멈춰요';
    StenoListener.start({
      onInterim: t=>{ ta.value = base + t; ta.oninput && ta.oninput(); },
      onFinal: t=>{ if(t) ta.value = base + t; ta.oninput && ta.oninput(); },
      onEnd: ()=>{ this._mic = false; btn.textContent = '🎙 말로 답하기'; btn.classList.remove('rec'); st.textContent = ta.value.trim() ? '다 말했으면 "채점하고 비교하기"를 누르세요' : ''; },
      onError: msg=>{ this._mic = false; btn.textContent = '🎙 말로 답하기'; btn.classList.remove('rec'); st.textContent = msg; },
    }, { silenceMs: 2500, noSpeechMs: 10000, maxMs: 150000 });
  },
  stopMic(){ if(this._mic){ this._mic = false; try{ StenoListener.stop('manual'); }catch(_){} } },
  back(){ const b = this.cur && this.cur.back; this.stopMic(); if(typeof b === 'function') b(); else this.close(); },   // 2026-11-09e 후기 질문 목록으로
  async aiOn(){ if(!AiSwitch.loaded){ try{ await AiSwitch.load(); }catch(_){} } return typeof AI_GRADING_ENABLED !== 'undefined' && AI_GRADING_ENABLED && AiSwitch.on('ai_grading'); },   // 설정을 아직 안 읽었으면 먼저 읽음
  async aiGrade(o, ans){
    if(!(await this.aiOn())) return null;
    let qtype = null; try{ qtype = Rubric.edgeType(Rubric.detectType(o.q)); }catch(_){}
    const ctx = (()=>{ try{ return aiCtx() || {}; }catch(_){ return {}; } })();
    const prevAe = o.ae || AeReport.fromTag(o.feedback);
    const call = sb.functions.invoke('grade-answer', { body: { question: o.q, reference: o.ref ? refForAi(o.ref) : '', answer: ans, field: o.fieldName || '', field_id: o.fieldId || undefined,
      qtype: qtype || undefined, is_followup: !!o.followup, interview_id: 'retry-' + this.today(), company_id: o.companyId || undefined, company_seq: o.companySeq || undefined, major_dept: ctx.major_dept || undefined,
      qb_type: o.qbType || (prevAe && prevAe.qtype) || undefined, prior_scores: prevAe ? prevAe.scores : undefined } });   // 2026-11-05 A~E: 같은 질문을 다시 답하면 이전 점수와 비교해 좋아진 항목부터
    let data = null, error = null;
    try{ ({ data, error } = await Promise.race([call, new Promise((_, rej)=>setTimeout(()=>rej(new Error('AI 채점 응답이 늦어요')), 45000))])); }
    catch(e){ this._aiWhy = '응답이 늦어 기본 채점으로 보여 줘요. 잠시 뒤 다시 채점하면 AI 피드백을 받을 수 있어요.'; return null; }
    if(error){ let lim = null; try{ const b = await error.context.json(); if(b && b.error === 'limit') lim = b.limit || {}; }catch(_){}
      this._aiWhy = lim ? (lim.reason === 'total' ? 'AI 채점 횟수를 모두 써서 기본 채점으로 보여 줘요. 더 필요하면 담당자에게 문의해 주세요.' : '오늘 쓸 수 있는 AI 채점 횟수를 다 써서 기본 채점으로 보여 줘요. 내일 다시 AI 피드백을 받을 수 있어요.')
        : 'AI 채점이 잠시 응답하지 않아 기본 채점으로 보여 줘요. 잠시 뒤 다시 채점해 보세요.'; return null; }   // 2026-11-13f 왜 기본 채점인지 알려 줌
    if(!data || typeof data.score !== 'number') return null;
    return { score: Math.max(0, Math.min(100, Math.round(data.score))), feedback: data.feedback || '', strengths: data.strengths || [], improvements: data.improvements || [], ae: data.ae && data.ae.scores ? data.ae : null };
  },
  async grade(){
    const o = this.cur, ta = document.getElementById('pk-ans'), btn = document.getElementById('pk-grade'), res = document.getElementById('pk-res'); if(!o || !ta) return;
    const ans = ta.value.trim(); if(ans.length < 10) return showToast('답변을 조금 더 길게 해 주세요 (10자 이상)');
    this.stopMic(); btn.disabled = true; btn.textContent = '채점하는 중…'; res.innerHTML = '<div class="pk-wait"><i></i>AI가 채점하고 있어요 (10~20초)</div>';
    this._aiWhy = ''; let ai = null; try{ ai = await this.aiGrade(o, ans); }catch(_){}
    let rb = null; try{ rb = Rubric.evaluate({ q: o.q, ref: o.ref || null, followup: !!o.followup, fieldId: o.fieldId }, ans, null, ai ? ai.score : undefined); }catch(_){}
    const score = ai ? ai.score : (rb && !rb.empty ? rb.total : effortScore(ans));
    const axes = rb && !rb.empty ? Object.fromEntries(['content','structure','detail','length','attitude'].map(k=>[Rubric.AXIS_LABELS[k], rb.axes[k].score])) : null;
    const fb = ai ? ai.feedback : (rb ? Rubric.feedbackText(rb, {}) : '');
    const prevAxes = o.axes || axesFromFeedback(o.feedback) || null;
    const d = o.score != null ? score - o.score : null;
    // 2026-11-05 A~E로 채점됐으면 비교 표도 A~E(1~4점)로
    const prevAe = o.ae || AeReport.fromTag(o.feedback);
    const cmpNow = ai && ai.ae ? Object.fromEntries(AeReport.AX.map(k=>[k + ' ' + AeReport.name(k), ai.ae.scores[k]])) : axes;
    const cmpPrev = ai && ai.ae ? (prevAe ? Object.fromEntries(AeReport.AX.map(k=>[k + ' ' + AeReport.name(k), prevAe.scores[k]])) : null) : prevAxes;
    const rows = cmpNow ? Object.keys(cmpNow).map(k=>{ const a = cmpPrev && cmpPrev[k] != null ? cmpPrev[k] : null, b = cmpNow[k]; const dd = a != null && b != null ? b - a : null;
      return `<tr><th>${escapeHtml(k)}</th><td>${a != null ? a : '–'}</td><td><b>${b != null ? b : '–'}</b></td><td class="${dd > 0 ? 'up' : dd < 0 ? 'down' : ''}">${dd == null ? '' : dd > 0 ? '▲' + dd : dd < 0 ? '▼' + (-dd) : '='}</td></tr>`; }).join('') : '';
    res.classList.toggle('pk-fresh', !!o.fresh && o.score == null);   // 2026-11-09e 처음 답한 질문은 이전 점수 칸 없이
    res.innerHTML = `<div class="pk-cmp">
        <div class="pk-big"><div><small>이전</small><b>${o.score != null ? o.score : '–'}</b></div><i>→</i><div><small>${o.fresh && o.score == null ? '점수' : '이번'}</small><b class="now">${score}</b></div>${d != null ? `<span class="pk-delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' + d + '점 올랐어요' : d < 0 ? d + '점' : '그대로예요'}</span>` : ''}</div>
        ${o.noGrowth ? '' : this.growthHtml(o.answer, ans, prevAxes, axes, d)}
        ${rows ? `<table class="pk-ax"><thead><tr><th>항목</th><th>이전</th><th>${o.fresh && o.score == null ? '점수' : '이번'}</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : ''}
        <div class="pk-fb"><b>${ai ? 'AI 피드백' : '피드백 (기본 채점)'}</b>${!ai && this._aiWhy ? `<p class="pk-why">${escapeHtml(this._aiWhy)}</p>` : ''}<p>${escapeHtml(fb)}</p>
          ${ai && ai.strengths.length ? `<p class="pk-s"><b>잘한 점</b> ${ai.strengths.map(escapeHtml).join(' · ')}</p>` : ''}${ai && ai.improvements.length ? `<p class="pk-i"><b>보완할 점</b> ${ai.improvements.map(escapeHtml).join(' · ')}</p>` : ''}</div>
        <div class="pk-acts"><button type="button" class="pk-btn" onclick="PracticeKit.again()">↻ 한 번 더 고쳐 답하기</button><button type="button" class="pk-btn pk-ai" onclick="PracticeKit.rewriteNow()">✎ 이 답변 AI로 고쳐 보기</button></div>
      </div>`;
    btn.disabled = false; btn.textContent = '다시 채점하기';
    this._last = { answer: ans, score, feedback: fb, axes };
    if(o.daily){ try{ DailyQ.done(score); }catch(_){} }   // 2026-11-10 오늘의 질문 완료 기록
    // 2026-12-03 저장 실패를 몰랐음(supabase-js 는 오류를 던지지 않음) → 결과(error)를 보고, 못 남겼으면 알림 (채점 결과는 이 화면에 그대로)
    let rErr = null; try{ const { error } = await sb.from('answer_retries').insert({ record_id: o.recordId || null, question: this.qn(o.q), prev_answer: o.answer || null, prev_score: o.score != null ? o.score : null, answer: ans.slice(0, 4000), score, feedback: fb.slice(0, 4000), axes, graded_by: ai ? 'ai' : 'local' }); rErr = error || null; }catch(e){ rErr = e; }
    if(rErr){ console.warn('[다시 답한 기록 저장]', rErr); try{ showToast('다시 답한 기록을 저장하지 못했어요. 결과는 이 화면에서 볼 수 있어요.', 'warn'); }catch(_){} }
    res.scrollIntoView({ block:'nearest', behavior:'smooth' });
  },
  /** ⑥ 무엇이 달라졌는지 한눈에: 항목 점수 차이 + 답변 글에서 새로 생긴 점(숫자·본인 행동·결과·결론 먼저) */
  growth(prevAns, ans, pa, na){
    const good = [], next = [], P = String(prevAns || ''), N = String(ans || '');
    const UP = { '내용':'질문이 묻는 핵심을 더 많이 짚었어요', '구조':'결론을 먼저 말하고 이유·예시를 붙여 흐름이 또렷해졌어요', '구체성':'숫자·기간·본인 역할을 넣어 더 구체적으로 말했어요', '분량':'알맞은 길이로 말했어요', '태도·언어':'더 격식 있는 말투로 끝까지 답했어요' };
    const DN = { '내용':'질문이 묻는 것에 먼저 답해 보세요', '구조':'첫 문장에 결론부터 말해 보세요', '구체성':'숫자·기간·본인 역할을 다시 넣어 보세요', '분량':'30초~1분 분량으로 맞춰 보세요', '태도·언어':'끝까지 존댓말로 맺어 보세요' };
    if(pa && na) Object.keys(na).forEach(k=>{ const a = pa[k], b = na[k]; if(a == null || b == null) return; if(b - a >= 8 && UP[k]) good.push({ k, t: UP[k], d: b - a }); else if(a - b >= 8 && DN[k]) next.push({ k, t: `${DN[k]} (${k} 점수가 이전보다 ${a - b}점 낮아요)`, d: a - b }); });
    good.sort((x, y)=>y.d - x.d); next.sort((x, y)=>y.d - x.d);
    const has = (re, t)=>(t.match(re) || []).length;
    const num = /\d+|(?:두|세|네|다섯|여섯|열)\s?(?:달|명|가지|차례|주)/g;
    const act = /(제가|저는|직접|맡아|맡았|맡은|주도|제안|해결|만들|정리했|이끌|설득|조율|시도했)/g;
    const res = /(그 결과|결과적으로|덕분에|늘었|줄었|높아졌|낮아졌|개선|달성|성과|해냈|마쳤|배웠)/g;
    const feat = [];
    if(has(num, N) > has(num, P) && !good.some(g=>g.k === '구체성')) feat.push('숫자로 규모·기간·결과를 보여 줬어요');
    if(has(act, N) > has(act, P) + 1) feat.push('본인이 한 행동을 직접 설명했어요');
    if(has(res, N) > has(res, P)) feat.push('행동의 결과까지 말했어요');
    const first = s=>(String(s).split(/(?<=[.!?。])\s+|(?<=습니다|니다|어요|에요)\s+/)[0] || '');
    const concl = /(생각합니다|입니다|하겠습니다|싶습니다|때문입니다|이유는|저는 .{0,20}(사람|지원|강점))/;
    if(concl.test(first(N)) && !concl.test(first(P)) && !good.some(g=>g.k === '구조')) feat.push('첫 문장에서 결론을 먼저 말했어요');
    const A = '본인이 한 행동을 직접 설명했어요', R = '행동의 결과까지 말했어요';
    let items = good.map(g=>g.t).concat(feat).filter((t, x, arr)=>arr.indexOf(t) === x);
    // 머리 문장: "이번에는 본인 행동과 결과를 설명했어요" 처럼 가장 큰 변화를 한 문장으로, 나머지는 아래 목록에
    let head = '';
    if(items.includes(A) && items.includes(R)){ head = '이번에는 본인 행동과 그 결과까지 설명했어요'; items = items.filter(t=>t !== A && t !== R); }
    else if(items.length){ head = '이번에는 ' + items[0]; items = items.slice(1); }
    return { head, rest: items.slice(0, 2), next: next.slice(0, 1).map(x=>x.t) };
  },
  growthHtml(prevAns, ans, pa, na, d){
    if(!prevAns || !String(prevAns).trim()) return '';
    let g; try{ g = this.growth(prevAns, ans, pa, na); }catch(_){ return ''; }
    if(!g.head){
      const t = d != null && d > 0 ? '점수는 올랐지만 눈에 띄게 달라진 점은 아직 적어요. 숫자·본인 행동·결과 중 하나를 더 넣어 보세요.'
        : '이전 답변과 크게 달라진 점이 없어요. 피드백에서 짚은 점을 하나 골라 넣어 다시 말해 보세요.';
      return `<div class="pk-grow flat"><b>무엇이 달라졌나요</b><h4>${escapeHtml(t)}</h4>${g.next.length ? `<ul>${g.next.map(t=>`<li class="nx">다음엔 ${escapeHtml(t)}</li>`).join('')}</ul>` : ''}</div>`;
    }
    return `<div class="pk-grow"><b>무엇이 달라졌나요</b><h4>${escapeHtml(g.head)}</h4>
      ${g.rest.length || g.next.length ? `<ul>${g.rest.map(t=>`<li>${escapeHtml(t)}</li>`).join('')}${g.next.map(t=>`<li class="nx">다음엔 ${escapeHtml(t)}</li>`).join('')}</ul>` : ''}</div>`;
  },
  again(){ const res = document.getElementById('pk-res'), ta = document.getElementById('pk-ans'); if(this._last){ this.cur = Object.assign({}, this.cur, this._last, { noGrowth:false, prevLabel:'' }); } if(res) res.innerHTML = ''; if(ta) ta.focus(); },
  rewriteNow(){ const ta = document.getElementById('pk-ans'); const o = Object.assign({}, this.cur, this._last || {}, { answer: ta ? ta.value.trim() : '' }); this.openRewrite(o); },

  /* ── 2026-11-04e 결과 화면 ⑤ 이번에 고칠 한 가지 · ④ 받아쓴 말 고치기 ── */
  /** 결과 화면 i번째 문항을 연습 도구가 쓰는 모양으로 */
  resultItem(i){
    const item = state.interviewQuestions[i]; if(!item) return null;
    const a = (state.answerFeedback || [])[i], rb = a && a.rubric, sc = (state.answerScores || [])[i];
    return { q: item.q, ref: item.ref || null, followup: !!item.followup, answer: (state.answerTexts || [])[i] || '', score: (rb && !rb.empty) ? rb.total : (sc != null ? sc : null),
      feedback: a ? buildFeedbackText(a) : '', axes: (rb && !rb.empty) ? Object.fromEntries(['content','structure','detail','length','attitude'].map(k=>[Rubric.AXIS_LABELS[k], rb.axes[k].score])) : null,
      fieldId: state.selectedField && state.selectedField.id, fieldName: state.selectedField && state.selectedField.name, companyId: item.co ? item.co.id : null, companySeq: item.co ? item.co.seq : null, companyName: item.co ? item.co.name : null,
      recordId: state.savedRecordId || null, src: 'result', qi: i, ae: a && a.ae ? a.ae : null, qbType: AeReport.qtypeAt(state.interviewQuestions, i) };
  },
  NEXT_TIP: {
    content:   { t:'질문이 묻는 핵심을 빠짐없이 말하기', ex:'답하기 전에 "이 질문이 묻는 것이 무엇인지"를 떠올리고, 첫 문장에서 그 물음에 바로 답해 보세요.' },
    structure: { t:'첫 문장에 결론부터 말하기', ex:'"저는 ○○라고 생각합니다. 이유는 두 가지입니다. 첫째, …" 처럼 결론 → 이유 → 예시 순서로요.' },
    detail:    { t:'숫자·기간·본인 역할을 넣어 말하기', ex:'"3개월 동안 5명이 함께한 활동에서 제가 맡은 일은 ○○였고, 그 결과 ○○가 늘었습니다."' },
    lengthS:   { t:'조금 더 길게, 30초~1분 분량으로 말하기', ex:'결론 한 문장 → 경험 한 가지 → 배운 점 한 문장, 세 덩어리로 말하면 알맞은 길이가 돼요.' },
    lengthL:   { t:'1분 안에 핵심만 말하기', ex:'경험은 하나만 고르고, 결론 → 내가 한 일 → 결과 순서로 줄여 보세요.' },
    attitude:  { t:'끝까지 격식 있는 존댓말로 말하기', ex:'"~했어요" 대신 "~했습니다"로, "그냥·좀·약간" 같은 말은 빼 보세요.' },
    delivery:  { t:'군말을 줄이고 한 박자 쉬어 말하기', ex:'"음·어"가 나오려 할 때 잠깐 숨을 고르고, 문장 끝을 또렷하게 맺어 보세요.' },
  },
  /** 가장 점수가 낮은 문항의 가장 약한 항목 하나를 골라 결과 화면 맨 위에 */
  pickNext(){
    const n = state.currentQ || 0; let best = null;
    for(let i = 0; i < n; i++){
      const t = String((state.answerTexts || [])[i] || '').trim(); if(t.replace(/\s/g, '').length < 5) continue;
      const a = (state.answerFeedback || [])[i], rb = a && a.rubric; if(!rb || rb.empty) continue;
      if(!best || rb.total < best.rb.total) best = { i, a, rb };
    }
    if(!best) return null;
    const { rb } = best;
    const keys = ['content','structure','detail','length','attitude'].concat(rb.axes.delivery && rb.axes.delivery.measured ? ['delivery'] : []);
    let ax = keys[0]; keys.forEach(k=>{ if(rb.axes[k].score < rb.axes[ax].score) ax = k; });
    const L = rb.axes.length; const tipKey = ax === 'length' ? ((L && L.range && L.chars > L.range[1]) ? 'lengthL' : 'lengthS') : ax;
    return Object.assign(best, { ax, tip: this.NEXT_TIP[tipKey], axScore: rb.axes[ax].score, why: ((best.a.improvements || []).filter(Boolean)[0] || '') });
  },
  renderNext(){
    const box = document.getElementById('rs-next'); if(!box) return;
    const p = this.pickNext(); if(!p){ box.hidden = true; box.innerHTML = ''; return; }
    const o = this.resultItem(p.i), k = this.reg(o), item = state.interviewQuestions[p.i];
    const allGood = p.rb.total >= 85;
    box.innerHTML = `<div class="rs-next-k"><i>1</i>${allGood ? '이번에 더 다듬을 한 가지' : '이번에 고칠 한 가지'}</div>
      <h2>${escapeHtml(p.tip.t)}</h2>
      ${p.why ? `<p class="rs-next-why"><b>${p.a.ai ? 'AI가 짚은 점' : '짚은 점'}</b> ${escapeHtml(p.why)}</p>` : ''}
      <p class="rs-next-ex"><b>이렇게 해 보세요</b>${escapeHtml(p.tip.ex)}</p>
      <div class="rs-next-q"><span class="qn">Q${p.i + 1}</span><span class="qt">${item && item.followup ? '[꼬리질문] ' : ''}${escapeHtml(o.q)}</span><span class="ax">${escapeHtml(Rubric.AXIS_LABELS[p.ax])} ${p.axScore}점 · 이 문항 ${p.rb.total}점</span></div>
      <div class="rs-next-acts">
        <button type="button" class="pk-btn pri" onclick="PracticeKit.openRetry('${k}')">↻ 이 질문 다시 답하기</button>
        ${o.answer && o.answer.trim().length >= 5 && this.uid() ? `<button type="button" class="pk-btn pk-ai" onclick="PracticeKit.openRewrite('${k}')">✎ AI가 고친 답변 보기</button>` : ''}
        <button type="button" class="pk-btn" onclick="PracticeKit.showQ(${p.i})">이 질문 결과 보기 ↓</button>
      </div>${['content','detail'].includes(p.ax) && !state.demoResult ? `<p class="rs-next-ec">말할 경험이 부족해서 답이 짧아졌나요? <button type="button" onclick="ExpCoach.open({ from:'result' })">경험 정리 도우미로 소재 찾기 →</button></p>` : ''}`;
    box.hidden = false;
  },
  showQ(i){
    const g = document.querySelector(`#result-bars .q-result-group[data-qi="${i}"]`); if(!g) return;
    g.classList.add('open'); const h = g.querySelector('.q-head'); if(h) h.setAttribute('aria-expanded', 'true');
    g.scrollIntoView({ block:'start', behavior:'smooth' });
  },
  /** ④ 음성 인식이 잘못 받아 적은 말을 결과 화면에서 고치고 그 문항만 다시 채점 */
  editAnswer(i){
    const p = document.getElementById('qans-text-' + i); if(!p || document.getElementById('qans-fix-' + i)) return;
    const old = String((state.answerTexts || [])[i] || '');
    const box = document.createElement('div'); box.className = 'pk-fixbox'; box.id = 'qans-fix-' + i;
    box.innerHTML = `<p class="pk-fix-tip">음성 인식이 <b>잘못 받아 적은 말</b>만 바로잡아 주세요. 면접에서 하지 않은 말을 새로 넣으면 실제 실력과 다른 점수가 나와요. 내용을 바꿔 보고 싶으면 <b>↻ 이 질문 다시 답하기</b>를 쓰세요.</p>
      <textarea id="qans-ta-${i}" aria-label="받아 적은 내 답변 고치기"></textarea>
      <p class="pk-fix-warn" id="qans-warn-${i}" hidden></p>
      <div class="pk-row"><button type="button" class="pk-btn ghost" onclick="PracticeKit.cancelFix(${i})">취소</button><button type="button" class="pk-btn pri" id="qans-go-${i}" onclick="PracticeKit.fixAnswer(${i})">고치고 다시 채점</button></div>`;
    p.hidden = true; p.after(box);
    const ta = box.querySelector('textarea'); ta.value = old;
    const warn = box.querySelector('.pk-fix-warn');
    ta.oninput = ()=>{ const r = this.changeRatio(old, ta.value); warn.hidden = r < 0.4; warn.textContent = '처음 받아 적은 글과 많이 달라졌어요. 잘못 들은 말만 고친 게 맞는지 확인해 주세요.'; };
    ta.focus(); try{ ta.setSelectionRange(ta.value.length, ta.value.length); }catch(_){}
  },
  cancelFix(i){ const b = document.getElementById('qans-fix-' + i), p = document.getElementById('qans-text-' + i); if(b) b.remove(); if(p) p.hidden = false; },
  /** 어절 기준으로 얼마나 바뀌었는지 (0 = 그대로, 1 = 전부 다름) */
  changeRatio(a, b){
    const A = String(a).split(/\s+/).filter(Boolean), B = String(b).split(/\s+/).filter(Boolean); if(!A.length) return B.length ? 1 : 0;
    const cnt = new Map(); A.forEach(w=>cnt.set(w, (cnt.get(w) || 0) + 1)); let same = 0;
    B.forEach(w=>{ const c = cnt.get(w) || 0; if(c){ same++; cnt.set(w, c - 1); } });
    return 1 - same / Math.max(A.length, B.length);
  },
  async fixAnswer(i){
    const ta = document.getElementById('qans-ta-' + i), btn = document.getElementById('qans-go-' + i); if(!ta || this._fixing) return;
    const item = state.interviewQuestions[i]; if(!item) return;
    const old = String(state.answerTexts[i] || ''), text = ta.value.replace(/\s+/g, ' ').trim();
    if(text === old.replace(/\s+/g, ' ').trim()){ this.cancelFix(i); return showToast('바뀐 곳이 없어요'); }
    if(text.replace(/\s/g, '').length < 5) return showToast('답변을 5자 이상 남겨 주세요');
    this._fixing = true; btn.disabled = true; btn.textContent = '다시 채점하는 중…'; ta.readOnly = true;
    const before = (state.answerFeedback[i] && state.answerFeedback[i].rubric && !state.answerFeedback[i].rubric.empty) ? state.answerFeedback[i].rubric.total : state.answerScores[i];
    try{
      const prevA = state.answerFeedback[i] || {};
      const analysis = analyzeAnswer(text, item.ref);
      if(item.followup){ analysis.followup = true; analysis.evaluation = item.evaluation || prevA.evaluation || ''; }
      let ai = null;
      if(typeof AI_GRADING_ENABLED !== 'undefined' && AI_GRADING_ENABLED && AiSwitch.on('ai_grading')){
        ai = await gradeAnswerWithAI(item.q, item.ref, text, state.selectedField ? state.selectedField.name : '', { isFollowup: !!item.followup, priorAnswer: item.followup && i > 0 ? (state.answerTexts[i - 1] || '') : null, qbType: AeReport.qtypeAt(state.interviewQuestions, i), priorScores: prevA.ae ? prevA.ae.scores : undefined });
      }
      if(ai) Object.assign(analysis, { score: ai.score, ai:true, aiFeedback: ai.feedback, strengths: ai.strengths, improvements: ai.improvements, rewrite: ai.rewrite, model: ai.model, ae: ai.ae });
      analysis.fixed = true;
      state.answerTexts[i] = text; state.answerScores[i] = analysis.score; state.answerFeedback[i] = analysis;
      this.rerenderResult(i);
      const a2 = state.answerFeedback[i], after = (a2 && a2.rubric && !a2.rubric.empty) ? a2.rubric.total : state.answerScores[i];
      const saved = await this.saveFix(i);
      showToast(`받아쓴 말을 고치고 다시 채점했어요 (${before != null ? before + '점 → ' : ''}${after}점)` + (saved === false ? ' · 기록에는 아직 반영하지 못했어요' : ''), saved === false ? 'warn' : 'ok');
      try{ Activity.log('answer_fix', { q: i, before, after }); }catch(_){}
    }catch(e){
      console.warn('[받아쓴 말 고치기]', e); showToast('다시 채점하지 못했어요. ' + errText(e), 'warn');   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
      if(btn){ btn.disabled = false; btn.textContent = '고치고 다시 채점'; } if(ta) ta.readOnly = false;
    }finally{ this._fixing = false; }
  },
  /** 고친 뒤 결과 화면을 다시 그림 (펼쳐 둔 문항은 그대로) */
  rerenderResult(i){
    const open = [...document.querySelectorAll('#result-bars .q-result-group.open')].map(g=>g.dataset.qi);
    if(!open.includes(String(i))) open.push(String(i));
    renderResultBars();
    try{ renderResultSummary(); }catch(e){ console.warn(e); }
    try{ renderResultFocus(); }catch(e){ console.warn(e); }
    try{ CoResult.render(); }catch(_){}
    try{ Inbody.renderResult(); }catch(_){}
    try{ ResultFold.apply(); }catch(_){}
    try{ renderResultTop(); }catch(_){}
    try{ renderResultDelivery(); }catch(_){}
    try{ this.renderNext(); }catch(_){}
    try{ ResultView.refresh(); }catch(_){}   // 2026-11-12 결과 요약·질문별 분석도 새 점수로
    open.forEach(qi=>{ const g = document.querySelector(`#result-bars .q-result-group[data-qi="${qi}"]`); if(g){ g.classList.add('open'); const h = g.querySelector('.q-head'); if(h) h.setAttribute('aria-expanded', 'true'); } });
    const g = document.querySelector(`#result-bars .q-result-group[data-qi="${i}"]`); if(g) g.scrollIntoView({ block:'nearest' });
  },
  /** 저장 전이면 저장할 내용에 넣고, 이미 저장됐으면 서버 함수로 그 문항만 바꿈. 실패면 false */
  async saveFix(i){
    if(state.demoResult) return true;
    for(let w = 0; state.saveInFlight && w < 60; w++) await new Promise(r=>setTimeout(r, 500));   // 저장 중이면 끝날 때까지 기다렸다가
    const p = state.savePayload, fb = answerFbString(i), sc = state.answerScores[i] != null ? state.answerScores[i] : null;
    if(p){ const r = p.answers && p.answers.find(x=>x.question_index === i); if(r){ r.answer_text = state.answerTexts[i]; r.score = sc; r.feedback = fb; } if(p.rec) p.rec.score = state.lastAverageScore || 0; }
    if(!state.saveDone || !state.savedRecordId){
      if(p){ try{ if(PendingSave.list(p.uid).some(x=>x.pid === p.pid)) PendingSave.add(p); }catch(_){} }   // 이 기기에 보관 중이면 고친 내용으로 바꿔 둠
      return null;   // 아직 저장 전 → 저장할 때 고친 내용으로 들어감
    }
    try{
      const { error } = await sb.rpc('student_fix_answer', { p_record: state.savedRecordId, p_index: i, p_text: state.answerTexts[i], p_score: sc, p_feedback: fb, p_record_score: state.lastAverageScore || 0 });
      if(error){ console.warn('[받아쓴 말 저장 실패]', error); return false; }
      return true;
    }catch(e){ console.warn('[받아쓴 말 저장 실패]', e); return false; }
  },

  /* ── ② AI가 고친 답변 ── */
  hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); },
  /** 2026-11-12 AI가 고친 답변 받기 (이미 받은 건 다시 씀). 실패하면 이유를 담은 오류 */
  async rewriteData(o){
    const ans = String(o && o.answer || '').trim(); if(ans.length < 5) throw new Error('고칠 답변이 없어요');
    const akey = this.hash(this.qn(o.q) + '|' + ans);
    let r = this.rwCache.get(akey);
    if(!r){ try{ const { data } = await sb.from('answer_rewrites').select('rewrite,points').eq('user_id', this.uid()).eq('akey', akey).maybeSingle(); if(data) r = { rewrite: data.rewrite, points: data.points || [] }; }catch(_){} }
    if(!r){
      if(!(await this.aiOn())) throw new Error('AI 기능이 꺼져 있어요');
      let qtype = null; try{ qtype = Rubric.edgeType(Rubric.detectType(o.q)); }catch(_){}
      const ctx = (()=>{ try{ return aiCtx() || {}; }catch(_){ return {}; } })();
      const { data, error } = await Promise.race([sb.functions.invoke('rewrite-answer', { body: { question: o.q, answer: ans, feedback: this.fbBody(o.feedback), field: o.fieldName || '', field_id: o.fieldId || undefined, qtype: qtype || undefined,
        company_id: o.companyId || undefined, company_seq: o.companySeq || undefined, major_dept: ctx.major_dept || undefined } }), new Promise((_, rej)=>setTimeout(()=>rej(new Error('응답이 늦어요. 잠시 뒤 다시 해 주세요')), 45000))]);
      if(error){ let msg = error.message || String(error); try{ const b = await error.context.json(); if(b && b.error === 'limit') msg = '오늘 쓸 수 있는 AI 횟수를 다 썼어요'; else if(b && b.error) msg = b.error; }catch(_){} throw new Error(msg); }
      if(!data || !data.rewrite) throw new Error('고친 답변을 받지 못했어요');
      r = { rewrite: data.rewrite, points: data.points || [] };
      // 2026-12-03 저장 결과(error)를 봄 — 못 남겨도 고친 답변은 그대로 보여 줌(다음에 다시 만들 뿐)
      try{ const { error } = await sb.from('answer_rewrites').upsert({ akey, question: this.qn(o.q), answer: ans.slice(0, 4000), rewrite: r.rewrite, points: r.points }, { onConflict:'user_id,akey' }); if(error) console.warn('[고친 답변 저장]', error); }catch(e){ console.warn('[고친 답변 저장]', e); }
    }
    this.rwCache.set(akey, r); return r;
  },
  async openRewrite(k){
    const o = typeof k === 'string' ? this.items.get(k) : k; if(!o) return;
    const tk = this._rwTk = (this._rwTk || 0) + 1, rwErr = m=>{ if(tk === this._rwTk) this.rwErr(m); };   // 2026-12-09 고친 답변을 기다리다 닫고 다른 질문을 열면 앞 질문의 고친 답이 새 창에 그려지던 것 → 마지막에 연 것만
    const ans = String(o.answer || '').trim(); if(ans.length < 5) return showToast('고칠 답변이 없어요');
    this.modal(this.head('AI가 고친 답변', escapeHtml(o.q)) + `<div class="pk-b" id="pk-rw"><div class="pk-wait"><i></i>내 답변을 바탕으로 고치고 있어요 (10~20초)</div></div>
      <footer class="pk-f"><button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button></footer>`, 'wide');
    const akey = this.hash(this.qn(o.q) + '|' + ans);
    let r = this.rwCache.get(akey);
    if(!r){ try{ const { data } = await sb.from('answer_rewrites').select('rewrite,points').eq('user_id', this.uid()).eq('akey', akey).maybeSingle(); if(data) r = { rewrite: data.rewrite, points: data.points || [] }; }catch(_){} }
    if(!r){
      if(!(await this.aiOn())){ return rwErr('AI 기능이 꺼져 있어요. 담당자에게 문의해 주세요.'); }
      let qtype = null; try{ qtype = Rubric.edgeType(Rubric.detectType(o.q)); }catch(_){}
      const ctx = (()=>{ try{ return aiCtx() || {}; }catch(_){ return {}; } })();
      try{
        const { data, error } = await Promise.race([sb.functions.invoke('rewrite-answer', { body: { question: o.q, answer: ans, feedback: this.fbBody(o.feedback), field: o.fieldName || '', field_id: o.fieldId || undefined, qtype: qtype || undefined,
          company_id: o.companyId || undefined, company_seq: o.companySeq || undefined, major_dept: ctx.major_dept || undefined } }), new Promise((_, rej)=>setTimeout(()=>rej(new Error('응답이 늦어요. 잠시 뒤 다시 해 주세요')), 45000))]);
        if(error){ let msg = error.message || String(error); try{ const b = await error.context.json(); if(b && b.error === 'limit') msg = '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 내일 다시 해 주세요.'; else if(b && b.error) msg = b.error; }catch(_){} return rwErr(errText(msg)); }   // 2026-12-09 영어 원문(Failed to send a request…) 대신 우리말
        if(!data || !data.rewrite) return rwErr('고친 답변을 받지 못했어요');
        r = { rewrite: data.rewrite, points: data.points || [] };
        try{ const { error } = await sb.from('answer_rewrites').upsert({ akey, question: this.qn(o.q), answer: ans.slice(0, 4000), rewrite: r.rewrite, points: r.points }, { onConflict:'user_id,akey' }); if(error) console.warn('[고친 답변 저장]', error); }catch(e){ console.warn('[고친 답변 저장]', e); }   // 2026-12-03 결과(error)를 봄
      }catch(e){ return rwErr(errText(e)); }
    }
    this.rwCache.set(akey, r);
    if(tk !== this._rwTk) return;
    const box = document.getElementById('pk-rw'); if(!box) return;
    const [a, b] = this.diff(ans, r.rewrite);
    const k2 = this.reg(Object.assign({}, o));
    box.innerHTML = `<div class="pk-two">
        <section><h4>내 답변</h4><p class="pk-dt">${a}</p></section>
        <section class="ai"><h4>AI가 고친 답변 <small>${r.rewrite.length}자 · 말하면 약 ${Math.max(20, Math.round(r.rewrite.length / 6))}초</small></h4><p class="pk-dt">${b}</p></section>
      </div>
      ${r.points.length ? `<div class="pk-pts"><b>이렇게 고쳤어요</b><ol>${r.points.map(p=>`<li>${escapeHtml(p)}</li>`).join('')}</ol></div>` : ''}
      <p class="pk-note"><span class="pk-lg del">빨간 줄</span> 뺀 말 · <span class="pk-lg ins">초록</span> 새로 넣은 말 · <span class="pk-lg mk">노란 칸</span>은 본인 경험으로 채울 자리예요. AI는 지어낸 경험이나 숫자를 넣지 않아요.</p>`;
    const f = document.querySelector('#pk-modal .pk-f');
    if(f) f.innerHTML = `<button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button><button type="button" class="pk-btn" onclick="PracticeKit.copy()">복사</button><button type="button" class="pk-btn pri" onclick="PracticeKit.retryWith('${k2}')">이 답변으로 다시 답하기 →</button>`;
    this._rw = r.rewrite;
  },
  rwErr(msg){ const box = document.getElementById('pk-rw'); if(box) box.innerHTML = `<div class="pk-err">${escapeHtml(msg)}</div>`; },
  copy(){ const t = this._rw || ''; try{ navigator.clipboard.writeText(t).then(()=>showToast('복사했어요', 'ok'), ()=>showToast('복사하지 못했어요')); }catch(_){ showToast('복사하지 못했어요'); } },
  retryWith(k){ const o = this.items.get(k); const t = (this._rw || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/\s+([.,])/g, '$1').replace(/\s{2,}/g, ' ').trim(); this.openRetry(o, t); showToast('괄호 자리는 빼 두었어요. 본인 경험으로 채워 말해 보세요', 'info'); },
  /** 어절 단위 비교: 내 답변에서 빠진 말은 <del>, 고친 답변에서 새로 들어간 말은 <ins> */
  diff(a, b){
    const A = a.split(/\s+/).filter(Boolean), B = b.split(/\s+/).filter(Boolean), n = A.length, m = B.length;
    if(n * m > 250000) return [escapeHtml(a), escapeHtml(b)];
    const norm = w=>w.replace(/[.,!?…~"'“”‘’()]/g, '');
    const L = Array.from({ length: n + 1 }, ()=>new Uint16Array(m + 1));
    for(let i = n - 1; i >= 0; i--) for(let j = m - 1; j >= 0; j--) L[i][j] = norm(A[i]) === norm(B[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ka = new Array(n).fill(false), kb = new Array(m).fill(false); let i = 0, j = 0;
    while(i < n && j < m){ if(norm(A[i]) === norm(B[j])){ ka[i] = kb[j] = true; i++; j++; } else if(L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    const wrap = (W, keep, tag)=>{ let out = '', run = []; const flush = ()=>{ if(run.length){ out += `<${tag}>${escapeHtml(run.join(' '))}</${tag}> `; run = []; } };
      W.forEach((w, x)=>{ if(keep[x]){ flush(); out += escapeHtml(w) + ' '; } else run.push(w); }); flush(); return out.trim(); };
    return [wrap(A, ka, 'del'), wrap(B, kb, 'ins').replace(/(\([^()]{1,40}\)|\[[^\[\]]{1,40}\])/g, '<mark>$1</mark>')];
  },

  /* ── ③ 면접 D-day ── */
  async loadPlan(){
    if(!this.uid()) return null;
    const { data, error } = await sb.from('interview_plans').select('*').eq('user_id', this.uid()).maybeSingle();
    this.plan = error ? null : (data || null);
    if(this.plan && this.plan.company_id){ try{ this._pack = await CompanyData.pack(this.plan.company_id); }catch(_){ this._pack = null; } } else this._pack = null;
    this.renderPlan(); return this.plan;
  },
  dleft(){ if(!this.plan) return null; const t = new Date(this.plan.target_date + 'T00:00:00'), n = new Date(); n.setHours(0, 0, 0, 0); return Math.round((t - n) / 86400000); },
  checks(){ return PK_CHECK.concat(this.plan && this.plan.format === '화상' ? PK_CHECK_VIDEO : []); },
  /** 오늘의 3문항: 날짜마다 바뀌고 같은 날엔 같게. 기업 맞춤 → 내 질문 모음 → 보완 필요 → 공통 순으로 섞어 고름 */
  todays(){
    const seen = new Set(), pool = [];
    const add = (q, ref, tag)=>{ const n = this.qn(q); if(n && !seen.has(n)){ seen.add(n); pool.push({ q: n, ref: ref || null, tag }); } };
    const p = this._pack; if(p && p.questions) p.questions.forEach(x=>add(x.question, null, '기업 맞춤'));
    (this.bm || []).forEach(b=>add(b.question, b.ref, '내 질문'));
    (state.reviewCandidates || []).forEach(x=>add(x.q, x.ref, '보완 필요'));
    try{ [UNIV_QA.first].concat(UNIV_QA.common || []).forEach(x=>x && add(x.q, null, '공통')); }catch(_){}
    let s = 0; for(const c of this.today()) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = ()=>{ s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
    const byTag = {}; pool.forEach(x=>(byTag[x.tag] = byTag[x.tag] || []).push(x));
    Object.values(byTag).forEach(arr=>{ for(let i = arr.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } });
    const out = []; const order = ['기업 맞춤', '내 질문', '보완 필요', '공통'];
    while(out.length < 3 && order.some(t=>(byTag[t] || []).length)) order.forEach(t=>{ if(out.length < 3 && (byTag[t] || []).length) out.push(byTag[t].shift()); });
    return out;
  },
  /** 2026-11-12w 시안 31: 면접 D-day를 전체 화면으로 (홈의 D-day 칸과 같은 내용) */
  async openDday(){ PageNav.drop('dday'); this.pgOpen('hub');
    this.modal(this.head('면접 전날부터 다녀온 뒤까지', '지금 준비 단계에서 필요한 일만 펼쳐요.') + `<div class="pk-b"><section class="d3-panel" id="pk-dday-pg"><div class="pk-wait"><i></i>불러오는 중</div></section></div><footer class="pk-f"><button type="button" class="btn btn-outline" onclick="PageNav.push('pk', ()=>PracticeKit.openDday(), 'dday'); OrgSheet.open()">기관 한 장 요약</button><button type="button" class="btn btn-solid" onclick="PageNav.push('pk', ()=>PracticeKit.openDday(), 'dday'); AnswerNote.open()">답변 노트</button></footer>`, 'wide');
    this._ddPg = true; try{ await this.loadPlan(); }catch(_){} this.renderPlan(); },
  renderPlan(){
    { const pg = document.getElementById('pk-dday-pg'), home = document.getElementById('pk-dday-card'); if(pg && home){ home.id = 'pk-dday-card-x'; pg.id = 'pk-dday-card'; try{ this.renderPlan(); }finally{ pg.id = 'pk-dday-pg'; home.id = 'pk-dday-card'; } } }
    const box = document.getElementById('pk-dday-card'); if(!box) return;
    const p = this.plan;
    if(!p){ box.innerHTML = this.finHtml() + `<div class="d3-panel-head"><h3 class="d3-panel-title">면접 D-day</h3></div>
      <div class="pk-dd-empty"><p>면접 날짜와 기업을 넣으면 <b>남은 날</b>, <b>오늘 연습할 3문항</b>, <b>전날 점검표</b>를 챙겨 드려요.</p><button type="button" class="d3-btn d3-btn-solid" onclick="PageNav.push('pk', ()=>PracticeKit.openDday(), 'dday'); PracticeKit.editPlan()">면접 날짜 넣기</button></div>`; return; }
    const d = this.dleft(), cl = this.checks(), done = cl.filter(([k])=>p.checklist && p.checklist[k]).length, tq = this.todays();
    const t = this._pack && this._pack.talent, kws = t && t.verify_status !== '미확인' ? (t.keywords || []).slice(0, 5) : [];
    const dLabel = d > 0 ? `D-${d}` : d === 0 ? 'D-DAY' : `D+${-d}`, dt = new Date(p.target_date + 'T00:00:00');
    const near = d != null && d <= 3 && d >= 0;
    box.innerHTML = this.finHtml() + `<div class="d3-panel-head"><h3 class="d3-panel-title">면접 D-day</h3><button type="button" class="d3-btn-text" onclick="PageNav.push('pk', ()=>PracticeKit.openDday(), 'dday'); PracticeKit.editPlan()">바꾸기</button></div>
      <div class="pk-dd-top"><b class="pk-dd-d ${d < 0 ? 'past' : near ? 'near' : ''}">${dLabel}</b><div><b>${escapeHtml(p.company_name || '면접')}</b>${p.job ? ` · ${escapeHtml(p.job)}` : ''}<small>${dt.getMonth() + 1}월 ${dt.getDate()}일 (${'일월화수목금토'[dt.getDay()]})${p.format && p.format !== '모름' ? ' · ' + escapeHtml(p.format) + ' 면접' : ''}</small></div></div>
      ${d < 0 ? `<p class="pk-mut">면접이 끝났어요. 수고 많으셨어요! 다음 면접 날짜를 넣으면 다시 준비를 도와드려요.</p>` : `
      ${kws.length ? `<div class="pk-kw"><span>인재상</span>${kws.map(k=>`<i>${escapeHtml(CompanyCard.flat(k))}</i>`).join('')}</div>` : ''}
      <div class="pk-today"><div class="pk-today-h"><b>오늘의 3문항</b><button type="button" class="d3-btn-text" onclick="PracticeKit.practiceToday()">▶ 바로 연습</button></div>
        <ol>${tq.map(x=>`<li><span>${escapeHtml(x.q)}</span><em>${x.tag}</em></li>`).join('')}</ol></div>
      <details class="pk-chk"${near ? ' open' : ''}><summary><b>전날 점검표</b><span class="pk-prog"><i style="width:${Math.round(done / cl.length * 100)}%"></i></span><small>${done}/${cl.length}</small></summary>
        <ul>${cl.map(([k, l])=>`<li><label><input type="checkbox" ${p.checklist && p.checklist[k] ? 'checked' : ''} onchange="PracticeKit.check('${k}', this.checked)"><span>${escapeHtml(l)}${k === 'talent' && kws.length ? `<small>${kws.map(x=>escapeHtml(CompanyCard.flat(x))).join(' · ')}</small>` : ''}</span></label></li>`).join('')}</ul></details>`}`;
  },
  practiceToday(){ this.startReview(this.todays()); },
  finHtml(){   // 2026-11-10 실제로 볼 면접 하나를 전날·당일·다녀온 뒤로 챙김 (AI 모의면접 연습과 구분)
    const p = this.plan, d = this.dleft(), co = p && p.company_name ? escapeHtml(p.company_name) : '', st = d == null ? '' : d > 0 ? 'pre' : d === 0 ? 'day' : 'post';
    const card = (k, step, b, sp, fn, on)=>`<button type="button" class="dd-step${on ? ' on' : ''}" data-k="${k}" onclick="${fn}"><em>${step}</em><b>${b}</b><span>${sp}</span></button>`;
    return `<p class="dd-lead">${p ? `<b>${co || '내 면접'}</b> 면접을 전날·당일·다녀온 뒤까지 챙겨 드려요.` : '실제로 볼 면접의 <b>날짜와 기관</b>을 넣으면, 전날·당일·다녀온 뒤까지 챙겨 드려요.'}</p>
      <div class="dd-steps">${card('sheet', '전날', '📄 기관 한 장 요약', '인재상·전형·자주 나온 질문을 한 장에', 'OrgSheet.open()', st === 'pre' && d <= 1)}${card('f10', '당일', '▶ 10분 마무리', `1분 자기소개 → 지원동기 → ${co ? co + ' ' : ''}예상 질문 2개`, 'Finish10.open()', st === 'day')}${card('review', '다녀온 뒤', '📝 실제 면접 복기', st === 'day' || st === 'post' ? '면접 보고 왔나요? 잊기 전에 적어요' : '받은 질문을 적으면 다음 면접 준비', 'RealReview.open()', st === 'post' || st === 'day')}</div>`;
  },
  async check(k, on){
    if(!this.plan) return; const c = Object.assign({}, this.plan.checklist || {}); if(on) c[k] = true; else delete c[k];
    this.plan.checklist = c; this.renderPlan();
    const { error } = await sb.from('interview_plans').update({ checklist: c, updated_at: new Date().toISOString() }).eq('user_id', this.uid());
    if(error) showToast('점검표를 저장하지 못했어요. ' + friendlyErr(error), 'warn');
  },
  editPlan(){
    const pf = (typeof PrepSync !== 'undefined' && PrepSync.profile) || {};
    const p = this.plan || { company_name: pf.org || '', company_id: pf.org_id || '', job: pf.job || '' }, minD = this.today();   // 2026-11-12z10 내 정보에 적은 관심 기관·직무를 미리 채움
    this.pgOpen('hub');
    this.modal(this.head('면접 전날부터 다녀온 뒤까지', p.target_date ? '면접 정보를 바꿔요.' : '실제 면접 날짜와 기관을 넣어요.') + `<div class="pk-b pk-form">
        <label>면접 날짜<input type="date" id="pk-d" min="${minD}" value="${escapeHtml(p.target_date || '')}" autofocus></label>
        <label>지원 기업·기관 <small>목록에서 고르면 인재상과 기업 맞춤 질문이 함께 나와요</small><input type="text" id="pk-co" placeholder="예: 국민건강보험공단" value="${escapeHtml(p.company_name || '')}" autocomplete="off"><input type="hidden" id="pk-coid" value="${escapeHtml(p.company_id || '')}"><ul class="pk-sug" id="pk-sug"></ul></label>
        <label>지원 직무 <small>(선택)</small><input type="text" id="pk-job" maxlength="60" placeholder="예: 행정직, 간호직, 마케팅" value="${escapeHtml(p.job || '')}"></label>
        <label>면접 방식<select id="pk-fmt">${['모름', '대면', '화상'].map(x=>`<option${(p.format || '모름') === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      </div>
      <footer class="pk-f">${p.target_date ? '<button type="button" class="pk-btn ghost danger" onclick="PracticeKit.delPlan()">지우기</button>' : ''}<button type="button" class="pk-btn ghost" onclick="PracticeKit._ddPg ? PracticeKit.openDday() : PracticeKit.close()">취소</button><button type="button" class="pk-btn pri" onclick="PracticeKit.savePlan()">저장</button></footer>`);
    const inp = document.getElementById('pk-co'), sug = document.getElementById('pk-sug'), hid = document.getElementById('pk-coid');
    inp.oninput = ()=>{ hid.value = ''; clearTimeout(this._st); this._st = setTimeout(async ()=>{ const q = inp.value.trim(); if(!q){ sug.innerHTML = ''; return; }
      const L = await CompanyData.search(q, 6); sug.innerHTML = L.map(c=>`<li><button type="button" data-id="${escapeHtml(c.id)}" data-n="${escapeHtml(c.name)}">${escapeHtml(c.name)}<small>${escapeHtml(c.category || '')}</small></button></li>`).join('');
      sug.querySelectorAll('button').forEach(b=>b.onclick = ()=>{ inp.value = b.dataset.n; hid.value = b.dataset.id; sug.innerHTML = ''; }); }, 200); };
  },
  async savePlan(){
    const d = document.getElementById('pk-d').value; if(!d) return showToast('면접 날짜를 골라 주세요');
    const row = { target_date: d, company_name: document.getElementById('pk-co').value.trim() || null, company_id: document.getElementById('pk-coid').value || null,
      job: document.getElementById('pk-job').value.trim() || null, format: document.getElementById('pk-fmt').value, checklist: (this.plan && this.plan.checklist) || {}, updated_at: new Date().toISOString() };
    const { error } = await sb.from('interview_plans').upsert(row, { onConflict:'user_id' });
    if(error) return showToast('저장하지 못했어요. ' + friendlyErr(error), 'warn');
    const back = this._ddPg; this.close(); showToast('면접 D-day를 저장했어요', 'ok'); await this.loadPlan(); if(back) this.openDday();
  },
  async delPlan(){
    if(!(await zConfirm({ title:'면접 D-day를 지울까요?', desc:'적어 둔 면접 날짜와 기관이 지워져요.', ok:'지우기', danger:true }))) return;
    const { error } = await sb.from('interview_plans').delete().eq('user_id', this.uid());
    if(error) return showToast('지우지 못했어요. ' + friendlyErr(error), 'warn');
    this.close(); this.plan = null; this._pack = null; this.renderPlan();
  },
  /** 홈 화면: 두 카드 그리기 */
  async renderHome(){
    if(!this.uid() || !document.getElementById('pk-dday-card')) return;
    this.renderBm(); this.renderPlan();
    try{ Debate.renderHome(); QBrowse.renderHome(); }catch(_){}   // 2026-11-09e 토론·PT 연습 · 기관별 후기 질문
    try{ ExpCoach.renderHome(); PrepSync.pull().then(()=>ExpCoach.renderHome()); }catch(_){}   // 2026-11-04f 경험 정리 도우미
    await this.loadBm(); await this.loadPlan();
  },
};
/* 2026-11-09h 홈 아래 버튼 한 줄 → 누르면 창 안의 탭으로 (지난 면접 보완점·최근 기록·D-day·질문 모음·후기 질문·내 경험) */
const HomeTabs = {
  KEEP: /editPlan|removeBm|openBmAll|check\(/,   // 이 버튼들은 창을 닫지 않음 (그 위에 작은 창이 뜨거나 제자리에서 바뀜)
  open(t, title){
    if(t === 'dday' && state.currentUser && !state.currentUser.isAdmin){ PracticeKit.openDday(); return; }   // 2026-11-12w 시안 31
    const sh = document.getElementById('hm-sheet'); if(!sh) return;
    const ht = document.getElementById('hm-title'), hh = document.getElementById('hm-title-h'); if(ht){ ht.hidden = !title; if(hh) hh.textContent = title || ''; }
    const mo = document.getElementById('hm-more'); if(mo) mo.classList.toggle('has-title', !!title);   // 2026-11-12 위 메뉴 '내 자료'로 열면 제목
    sh.hidden = false; document.documentElement.classList.add('hm-open'); this.go(t);
  },
  close(){ const sh = document.getElementById('hm-sheet'); if(sh) sh.hidden = true; document.documentElement.classList.remove('hm-open'); },
  go(t){
    const box = document.getElementById('hm-more'); if(!box) return;
    if(!box.querySelector(`.hm-tp[data-t="${t}"]`)) t = 'review';
    box.querySelectorAll('.hm-tabs [data-t]').forEach(b=>{ const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    box.querySelectorAll('.hm-tp').forEach(p=>{ p.hidden = p.dataset.t !== t; });
  },
  init(){
    const box = document.getElementById('hm-more'); if(!box || box._init) return; box._init = true;
    box.addEventListener('click', e=>{ const b = e.target.closest('.hm-tp button, .hm-tp a'); if(!b || b.classList.contains('pk-del')) return; if(this.KEEP.test(b.getAttribute('onclick') || '')) return; setTimeout(()=>this.close(), 0); });   // 다른 화면·창으로 가는 버튼은 이 창을 닫고 감
    document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && !document.getElementById('hm-sheet').hidden && !document.querySelector('.pk-ov.on')) this.close(); });
  },
};
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ()=>HomeTabs.init()); else HomeTabs.init();
/* ---------------- 2026-11-10 나만의 답변 노트 (AnswerNote) ----------------
   그동안 한 답(면접 답변·다시 답하기·AI가 고친 답·직접 쓴 답·10분 마무리)을 질문 유형 7칸으로 모아, 칸마다 가장 좋은 답 하나를 보여 줌
   학생이 '이 답으로 정하기'·고쳐 쓰기로 고정하면 answer_notes에 저장. '자소서와 맞춰 보기'는 note-check 서버 함수 */
const AnswerNote = {
  CATS: [['intro', '1분 자기소개'], ['motive', '지원동기'], ['pers', '장단점·성격'], ['exp', '경험 (갈등·협업·실패)'], ['sit', '상황 대처'], ['plan', '입사 후 포부'], ['job', '직무·가치관']],
  SRC: { interview:'면접 답변', retry:'다시 답하기', rewrite:'AI가 고친 답', mine:'직접 쓴 답', finish10:'10분 마무리' },
  data: null, check: null, edit: null,
  TYPE: { intro:'intro', motive:'motive', personality:'pers', experience:'exp', situation:'sit', plan:'plan', closing:null },
  catOf(q){ let t = 'general'; try{ t = Rubric.detectType(q); }catch(_){} return t in this.TYPE ? this.TYPE[t] : 'job'; },   // 마무리 말은 노트에 안 넣음
  async load(){
    const uid = PracticeKit.uid(); if(!uid) return null;
    // 2026-12-09 면접 기록·정해 둔 답(answer_notes)을 못 읽으면 빈 노트로 보이던 것 → loadErr에 남겨 노트 화면은 '불러오지 못했어요' (다른 곳은 예전처럼 빈 것으로 계속)
    let hard = null;
    const q = (p, must)=>Promise.resolve(p).then(r=>{ if(r && r.error){ if(must && !hard) hard = r.error; return []; } return (r && r.data) || []; }, e=>{ if(must && !hard) hard = e; return []; });
    const recs = await q(sb.from('interview_records').select('id,created_at').eq('user_id', uid).order('created_at', { ascending:false }).limit(60), true);
    const ids = recs.map(r=>r.id), rAt = Object.fromEntries(recs.map(r=>[r.id, r.created_at]));
    const [ans, ret, rw, mine, saved] = await Promise.all([
      ids.length ? q(sb.from('interview_answers').select('record_id,question_text,answer_text,answer_raw,score,created_at').in('record_id', ids).limit(800)) : [],
      q(sb.from('answer_retries').select('question,answer,score,created_at').eq('user_id', uid).order('created_at', { ascending:false }).limit(300)),
      q(sb.from('answer_rewrites').select('question,rewrite,created_at').eq('user_id', uid).order('created_at', { ascending:false }).limit(200)),
      q(sb.from('practice_notes').select('q_text,my_answer,updated_at').eq('user_id', uid).limit(300)),
      q(sb.from('answer_notes').select('*').eq('user_id', uid), true),
    ]);
    this.loadErr = hard;
    const C = []; const add = (src, qq, a, sc, at)=>{ a = String(a || '').trim(); qq = String(qq || '').trim(); if(a.length < 30 || !qq) return; const cat = this.catOf(qq); if(cat) C.push({ cat, q: qq, a, score: sc == null ? null : +sc, src, at }); };
    ans.forEach(r=>add('interview', r.question_text, r.answer_text || r.answer_raw, r.score, rAt[r.record_id] || r.created_at));
    ret.forEach(r=>add('retry', r.question, r.answer, r.score, r.created_at));
    mine.forEach(r=>add('mine', r.q_text, r.my_answer, null, r.updated_at));
    const RW = rw.map(r=>({ cat: this.catOf(r.question), q: r.question, a: String(r.rewrite || '').trim(), at: r.created_at })).filter(r=>r.cat && r.a.length >= 30);
    const best = {}, rew = {}, cnt = {};
    this.CATS.forEach(([k])=>{
      const L = C.filter(c=>c.cat === k); cnt[k] = L.length;
      best[k] = L.slice().sort((a, b)=>((b.score == null ? 55 : b.score) - (a.score == null ? 55 : a.score)) || (new Date(b.at) - new Date(a.at)))[0] || null;   // 점수 없는 직접 쓴 답은 55점으로 보고 비교
      const R = RW.filter(r=>r.cat === k); rew[k] = (best[k] && R.find(r=>r.q === best[k].q)) || R[0] || null;
    });
    if(PracticeKit.uid() !== uid) return null;   // 2026-12-09 읽는 사이 다른 학생으로 바뀌면 앞 학생 노트를 넣지 않음 (공용 PC)
    this.data = { best, rew, cnt, saved: Object.fromEntries(saved.map(s=>[s.cat, s])) };
    return this.data;
  },
  cur(k){ const d = this.data, s = d.saved[k]; if(s) return { q: s.question, a: s.answer, score: s.score, src: s.source || 'mine', fixed: true, at: s.updated_at }; const b = d.best[k]; return b ? Object.assign({ fixed:false }, b) : null; },
  async open(){
    PracticeKit.pgOpen('growth');
    PracticeKit.modal(PracticeKit.head('나만의 답변 노트', '기존 7개 유형을 유지하고, 한 번에 한 유형만 확인해요.') + `<div class="pk-b an-b" id="an-b"><div class="pk-wait"><i></i>그동안 한 답을 모으고 있어요</div></div>`, 'wide');
    try{ await this.load(); if(this.loadErr) throw this.loadErr; }catch(e){ this.data = null; const b = document.getElementById('an-b'); if(b) b.innerHTML = `<p class="pk-err">노트를 불러오지 못했어요. ${escapeHtml(friendlyErr(e))}</p>`; return; }   // 2026-12-09 못 읽었으면 빈 노트 대신 안내(다음에 다시 읽게 data 비움), 영어 원문 대신 우리말
    this.check = null; this.edit = null; this.render();
  },
  render(){
    const b = document.getElementById('an-b'); if(!b || !this.data) return;
    const filled = this.CATS.filter(([k])=>this.cur(k)).length, esc = escapeHtml;
    const ck = this.check, L = Object.fromEntries(this.CATS);
    if(!this.sel || !L[this.sel]) this.sel = (this.CATS.find(([k])=>this.cur(k)) || this.CATS[0])[0];
    const k = this.sel;
    if(this.edit){   // 시안 29 '내 답변을 정해요'
      const e = this.edit, c = this.cur(e);
      PracticeKit.setHead('내 답변을 정해요', '수정 전 내용과 새 답변을 구분합니다.');
      b.innerHTML = `<p class="an-q"><b>${esc(L[e])}</b>${c ? ' · Q. ' + esc(c.q) : ''}</p>${c ? `<div class="an-before"><small>수정 전 답변</small><p>${esc(c.a)}</p></div>` : ''}
        <label class="fl-f wide an-lbl" for="an-ta">내 답변</label><textarea id="an-ta" rows="7" placeholder="내 경험과 실제 결과로 고쳐 주세요.">${esc(c ? c.a : '')}</textarea>
        <div class="fl-cta"><button type="button" class="btn btn-solid" onclick="AnswerNote.saveEdit('${e}')">내 답변 저장</button><button type="button" class="btn btn-outline" onclick="AnswerNote.edit=null;AnswerNote.render()">취소</button></div>`;
      return; }
    if(ck){   // 시안 67 '답변과 서류를 함께 확인해요'
      const c = this.cur(k), doc = String(state.resumeFull || state.resumeText || state.cvFull || state.cvText || '').trim();
      PracticeKit.setHead('답변과 서류를 함께 확인해요', '서로 다른 사실과 빠진 강점을 구분해요.');
      b.innerHTML = `<div class="an-2"><div><small>선택한 답변 · ${esc(L[k])}</small><p>${c ? esc(c.a) : '먼저 답변 노트에 내 답변을 적어 주세요.'}</p></div><div><small>내 서류 내용</small><p>${doc ? esc(doc.slice(0, 260)) + (doc.length > 260 ? '…' : '') : '아직 읽은 서류가 없어요.'}</p></div></div>
        ${this.checkHtml(ck)}
        <div class="fl-cta"><button type="button" class="btn btn-outline" onclick="AnswerNote.check=null;AnswerNote.render()">노트로 돌아가기</button><button type="button" class="btn btn-solid" onclick="AnswerNote.check=null;AnswerNote.edit='${k}';AnswerNote.render()">답변 수정</button></div>`;
      return; }
    PracticeKit.setHead('나만의 답변 노트', '기존 7개 유형을 유지하고, 한 번에 한 유형만 확인해요.');
    b.innerHTML = `<div class="an-pg"><div class="an-main">
        <label class="fl-f wide"><span>질문 유형</span><select id="an-sel">${this.CATS.map(([kk, l])=>`<option value="${kk}"${kk === k ? ' selected' : ''}>${esc(l)}${this.cur(kk) ? '' : ' (비어 있음)'}</option>`).join('')}</select></label>
        <div class="an-list">${this.cardHtml(k, L[k])}</div>
        <p class="an-lead">유형마다 점수가 가장 높은 답을 모았어요. 마음에 드는 답으로 정하거나 고쳐 쓰면 그 답이 노트에 남아요. <span class="an-n">${filled}/7칸 채움</span></p></div>
      <aside class="pk-aside"><b>면접 전 한 번 더</b><div class="fl-cta"><button type="button" class="btn btn-outline" id="an-chk" onclick="AnswerNote.runCheck()">자소서와 맞춰 보기</button><button type="button" class="btn btn-outline" onclick="AnswerNote.print()">인쇄·PDF</button><button type="button" class="btn btn-outline" onclick="Finish10.open()">10분 마무리</button></div></aside></div>`;
    const sel = document.getElementById('an-sel'); if(sel) sel.onchange = ()=>{ this.sel = sel.value; this.render(); };
  },
  cardHtml(k, l){
    const c = this.cur(k), r = this.data.rew[k], ed = this.edit === k, esc = escapeHtml;
    const dt = c && c.at ? new Date(c.at) : null;
    const meta = c ? `<span class="an-src ${c.fixed ? 'fix' : ''}">${c.fixed ? '✓ 내가 정한 답' : esc(this.SRC[c.src] || '')}${c.score != null ? ` · ${c.score}점` : ''}${dt ? ` · ${dt.getMonth() + 1}.${dt.getDate()}` : ''}</span>` : '';
    return `<section class="an-card${c ? '' : ' empty'}" id="an-${k}">
      <header><b>${l}</b>${meta}</header>
      ${c ? `<p class="an-q">Q. ${esc(c.q)}</p>` : ''}
      ${ed ? `<textarea id="an-ta" rows="6">${esc(c ? c.a : '')}</textarea><div class="an-acts"><button type="button" class="pk-btn sm ghost" onclick="AnswerNote.edit=null;AnswerNote.render()">취소</button><button type="button" class="pk-btn sm pri" onclick="AnswerNote.saveEdit('${k}')">저장</button></div>`
        : c ? `<p class="an-a">${esc(c.a)}</p>` : `<p class="an-empty">아직 이 유형의 답이 없어요. 면접이나 '10분 마무리'에서 답하면 여기에 모여요.</p>`}
      ${!ed && r && (!c || r.a !== c.a) ? `<details class="an-rw"><summary>AI가 고친 답 보기</summary><p>${esc(r.a)}</p><button type="button" class="pk-btn sm" onclick="AnswerNote.useRewrite('${k}')">이 답으로 정하기</button></details>` : ''}
      ${!ed ? `<div class="an-acts">${c && !c.fixed ? `<button type="button" class="pk-btn sm" onclick="AnswerNote.fix('${k}')">이 답으로 정하기</button>` : ''}<button type="button" class="pk-btn sm ghost" onclick="AnswerNote.edit='${k}';AnswerNote.render();try{document.getElementById('pk-modal').scrollTop=0}catch(_){}">${c ? '고쳐 쓰기' : '직접 쓰기'}</button>${c && c.fixed ? `<button type="button" class="pk-btn sm ghost" onclick="AnswerNote.unfix('${k}')">자동으로 고르기</button>` : ''}</div>` : ''}
    </section>`;
  },
  async save(k, row){
    const { error } = await sb.from('answer_notes').upsert(Object.assign({ user_id: PracticeKit.uid(), cat: k, updated_at: new Date().toISOString() }, row));
    if(error){ showToast('저장하지 못했어요. ' + friendlyErr(error), 'warn'); return false; }
    this.data.saved[k] = Object.assign({ cat: k, updated_at: new Date().toISOString() }, row); return true;
  },
  async fix(k){ const c = this.cur(k); if(!c) return; if(await this.save(k, { question: c.q, answer: c.a, source: c.src, score: c.score })){ showToast('노트에 이 답을 정했어요'); this.render(); } },
  async useRewrite(k){ const r = this.data.rew[k]; if(!r) return; if(await this.save(k, { question: r.q, answer: r.a, source: 'rewrite', score: null })){ showToast('AI가 고친 답으로 정했어요'); this.render(); } },
  async saveEdit(k){ const ta = document.getElementById('an-ta'); const a = ta ? ta.value.trim() : ''; if(a.length < 20) return showToast('조금 더 써 주세요 (20자 이상)'); const c = this.cur(k);
    const q = c ? c.q : ({ intro:'1분 동안 자기소개를 해 주세요.', motive:'지원 동기를 말씀해 주세요.', pers:'본인의 장점과 단점을 말씀해 주세요.', exp:'갈등이나 어려움을 해결한 경험을 말씀해 주세요.', sit:'예상하지 못한 상황에 어떻게 대처하시겠어요?', plan:'입사 후 포부를 말씀해 주세요.', job:'이 직무에 필요한 역량은 무엇이라고 생각하나요?' })[k];
    if(await this.save(k, { question: q, answer: a, source: 'mine', score: null })){ this.edit = null; showToast('저장했어요'); this.render(); } },
  async unfix(k){ const { error } = await sb.from('answer_notes').delete().eq('user_id', PracticeKit.uid()).eq('cat', k); if(error) return showToast('바꾸지 못했어요. ' + friendlyErr(error), 'warn'); delete this.data.saved[k]; this.render(); },
  async runCheck(){
    const notes = this.CATS.map(([k])=>{ const c = this.cur(k); return c ? { cat: k, question: c.q, answer: c.a } : null; }).filter(Boolean);
    if(!notes.length) return showToast('노트에 답이 아직 없어요');
    if(!(await PracticeKit.aiOn())) return showToast('지금은 AI 기능이 꺼져 있어요. 담당자에게 문의해 주세요.');
    const btn = document.getElementById('an-chk'); if(btn){ btn.disabled = true; btn.textContent = '서류와 맞춰 보는 중…'; }
    try{
      const { data, error } = await Promise.race([sb.functions.invoke('note-check', { body: { notes } }), new Promise((_, rej)=>setTimeout(()=>rej(new Error('AI 응답이 늦어요. 잠시 뒤 다시 눌러 주세요.')), 60000))]);
      let d = data;
      if(error){ let msg = error.message || ''; try{ const j = await error.context.json(); if(j && j.error === 'limit') msg = '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 내일 다시 해 주세요.'; else if(j && j.message) msg = j.message; }catch(_){} throw new Error(msg || 'AI가 답하지 못했어요'); }
      if(!d || d.error) throw new Error((d && (d.message || d.error)) || 'AI가 답하지 못했어요');
      this.check = d; this.render(); const b = document.getElementById('an-b'); if(b) b.scrollTop = 0; try{ document.getElementById('pk-modal').scrollTop = 0; }catch(_){}
    }catch(e){ showToast('맞춰 보지 못했어요. ' + errText(e), 'warn'); }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    if(btn){ btn.disabled = false; btn.textContent = '자소서와 맞춰 보기'; }
  },
  checkHtml(d){
    const esc = escapeHtml, L = Object.fromEntries(this.CATS);
    return `<section class="an-check"><header><b>자소서와 맞춰 본 결과</b>${d.summary ? `<p>${esc(d.summary)}</p>` : ''}</header>
      ${(d.mismatches || []).length ? `<h4>서로 어긋나는 곳 ${d.mismatches.length}곳</h4><ul class="an-mm">${d.mismatches.map(m=>`<li><span class="an-tag">${esc(L[m.cat] || '')}</span><div><p><em>답변</em>${esc(m.note)}</p><p><em>서류</em>${esc(m.doc)}</p><p class="an-tip">→ ${esc(m.tip)}</p></div></li>`).join('')}</ul>` : '<p class="an-ok">✓ 답변과 서류가 서로 어긋나는 곳은 없어요.</p>'}
      ${(d.missing || []).length ? `<h4>서류에 있는데 답에서 빠진 강점</h4><ul class="an-ms">${d.missing.map(m=>`<li><b>${esc(m.strength)}</b> <span class="an-tag">${esc(L[m.where] || '')}에 넣기</span><p>${esc(m.tip)}</p></li>`).join('')}</ul>` : ''}
    </section>`;
  },
  print(){
    if(!this.data) return; const esc = escapeHtml, u = state.currentUser || {}, now = new Date();
    const w = window.open('', '_blank'); if(!w) return showToast('팝업이 막혀 있어요. 주소창 오른쪽에서 팝업을 허용한 뒤 다시 눌러 주세요.', 'warn');
    const body = this.CATS.map(([k, l])=>{ const c = this.cur(k); return `<section><h2>${l}</h2>${c ? `<p class="q">Q. ${esc(c.q)}</p><p class="a">${esc(c.a)}</p>` : '<p class="e">(아직 답 없음)</p>'}</section>`; }).join('');
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>답변 노트 · ${esc(u.name || '')}</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"><style>body{font-family:Pretendard,system-ui,sans-serif;color:#1c1c1e;margin:0;padding:24px;font-size:13px;line-height:1.7;} h1{font-size:20px;margin:0;} .m{color:#8a8a90;font-size:12px;margin:4px 0 18px;} section{border-top:1px solid #e6e3dd;padding:12px 0;break-inside:avoid;} h2{font-size:14px;margin:0 0 4px;color:#c8441c;} .q{margin:0;color:#55555c;font-weight:600;} .a{margin:6px 0 0;white-space:pre-wrap;} .e{color:#aaa;margin:0;} @page{size:A4;margin:14mm 12mm;}</style><\/head><body><h1>나만의 답변 노트</h1><p class="m">${esc(u.name || '')} · ${now.getFullYear()}.${now.getMonth() + 1}.${now.getDate()} · ZAVAPASS</p>${body}<script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script><\/body><\/html>`);
    w.document.close();
  },
};

/* ---------------- 2026-11-10 면접 당일 10분 마무리 (Finish10) ----------------
   1분 자기소개(60초) → 지원동기(60초) → 목표 기관 예상 질문 2개(각 90초). 질문을 목소리로 읽고, 카운트다운·받아쓰기 자동, 시간이 끝나면 다음 질문
   끝나면 AI 채점(grade-answer, 다시 답하기와 같은 함수) + '면접장 들어가기 전 기억할 3가지' + 답변 노트에 담기 */
const Finish10 = {
  s: null, _t: null, _seq: 0,
  COMMON: ['본인의 장점과 단점을 직무와 연결해 말씀해 주세요.', '팀으로 일하다 갈등을 해결했던 경험을 말씀해 주세요.', '입사 후 어떤 직원이 되고 싶은지 말씀해 주세요.', '예상하지 못한 문제가 생겼을 때 어떻게 대처하시겠어요?'],
  stop(){ if(this._t){ clearInterval(this._t); this._t = null; } this._seq++; try{ DebateVoice.stop(); PracticeKit.stopMic(); }catch(_){} },
  body(h){ const b = document.getElementById('f10-b'); if(b){ b.innerHTML = h; b.scrollTop = 0; } },
  foot(h){ const f = document.getElementById('f10-f'); if(f) f.innerHTML = h; },
  async open(){
    this.stop(); try{ HomeTabs.close(); }catch(_){}
    PracticeKit.pgOpen('hub');
    PracticeKit.modal(PracticeKit.head('10분 마무리', '자기소개·지원동기·예상 질문 2개, 총 4문항으로 준비해요.') + `<div class="pk-b" id="f10-b"><div class="pk-wait"><i></i>준비하고 있어요</div></div><footer class="pk-f" id="f10-f"></footer>`, 'wide');
    const m = document.getElementById('pk-modal'); if(m && !m._f10){ m._f10 = true; m.addEventListener('mousedown', e=>{ if(e.target === m && !m.classList.contains('pg')) this.stop(); }); }
    let orgs = []; try{ orgs = (await Debate.loadOrgs()) || []; }catch(_){}
    try{ if(!PracticeKit.plan) await PracticeKit.loadPlan(); }catch(_){}
    try{ if(!AnswerNote.data) await AnswerNote.load(); }catch(_){}
    const p = PracticeKit.plan || {}, hit = orgs.find(o=>o.talent_id === p.company_id) || orgs.find(o=>p.company_name && o.name === p.company_name);
    this.s = { orgs, tid: hit ? hit.talent_id : '', org: hit ? hit.name : (p.company_name || ''), qs: null, i: 0, ans: [] };
    await this.pickQs(); this.startView();
  },
  async pickQs(){
    const s = this.s, org = s.org || '지원한 기관';
    let more = [];
    if(s.tid){ try{ const { data } = await sb.rpc('list_review_questions', { p_talent_id: s.tid, p_debate: false });
      const L = (data || []).filter(r=>!/자기소개|지원동기|마무리|영어/.test(r.qtype || '') && String(r.question || '').length < 90);
      const pick = []; const pool = L.slice(); while(pick.length < 2 && pool.length){ pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); }
      more = pick.map(r=>({ q: r.question, qtype: r.qtype, real: true })); }catch(_){} }
    const cm = this.COMMON.slice().sort(()=>Math.random() - .5);
    while(more.length < 2) more.push({ q: cm.shift(), real: false });
    s.qs = [{ q: '1분 동안 자기소개를 해 주세요.', cat: 'intro', sec: 60 }, { q: `${org}에 지원한 동기를 말씀해 주세요.`, cat: 'motive', sec: 60 }].concat(more.map(x=>({ q: x.q, real: x.real, qtype: x.qtype, cat: AnswerNote.catOf(x.q) || 'job', sec: 90 })));
  },
  startView(){
    this.stop(); const s = this.s, esc = escapeHtml, n = AnswerNote.data;
    const peek = n ? ['intro', 'motive'].map(k=>{ const c = AnswerNote.cur(k); return c ? `<details class="f10-peek"><summary>내 노트의 ${k === 'intro' ? '1분 자기소개' : '지원동기'} 먼저 보기</summary><p>${esc(c.a)}</p></details>` : ''; }).join('') : '';
    this.body(`<p class="f10-lead">면접장 들어가기 전, <b>10분 동안 4문항</b>을 실전처럼 말해 봐요. 질문을 목소리로 읽어 주고 시간을 재요. 시간이 끝나면 다음 질문으로 넘어가요.</p>
      <label class="dbt-sel f10-org"><span>목표 기관</span><select id="f10-org"><option value="">공통 질문으로</option>${s.orgs.map(o=>`<option value="${esc(o.talent_id)}"${o.talent_id === s.tid ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
      <ol class="f10-qs">${s.qs.map((x, i)=>`<li><span class="f10-no">${i + 1}</span><div><p>${esc(x.q)}</p><small>${x.sec}초${x.real ? ' · 기관 예상 질문' : i > 1 ? ' · 공통 예상 질문' : ''}</small></div></li>`).join('')}</ol>
      ${peek}
      <p class="hx-fine">마이크를 허용하면 말한 내용이 글로 받아써져요. 직접 써도 돼요.</p>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="Finish10.stop();PracticeKit.close()">닫기</button><button type="button" class="pk-btn pri" onclick="Finish10.run(0)">▶ 4문항 시작하기</button><button type="button" class="pk-btn" onclick="Finish10.reroll()">↻ 다른 예상 질문</button><button type="button" class="pk-btn" onclick="Finish10.stop();AnswerNote.open()">내 답변 노트</button>`);
    const sel = document.getElementById('f10-org'); if(sel) sel.onchange = async ()=>{ const o = s.orgs.find(x=>x.talent_id === sel.value); s.tid = sel.value; s.org = o ? o.name : ''; await this.pickQs(); this.startView(); };
  },
  async reroll(){ await this.pickQs(); this.startView(); },
  run(i){
    this.stop(); const s = this.s, x = s.qs[i], esc = escapeHtml, my = this._seq; s.i = i; this._runAt = Date.now();   // 2026-12-09 _runAt: next()가 막 그린 버튼의 두 번째 클릭을 거름
    this.body(`<div class="f10-prog">${s.qs.map((_, j)=>`<i class="${j < i ? 'done' : j === i ? 'on' : ''}"></i>`).join('')}<span>${i + 1} / ${s.qs.length}</span></div>
      <div class="dbt-ai f10-q" data-i="0"><b>면접관 질문</b><p>${esc(x.q)}</p></div>
      <div class="dbt-live" id="f10-live" aria-live="polite"></div>
      <textarea id="pk-ans" rows="7" placeholder="말하면 여기에 받아써져요. 직접 써도 돼요"></textarea>
      <div class="pk-row"><button type="button" class="pk-btn" id="pk-mic" onclick="PracticeKit.mic()">🎙 말로 답하기</button><span class="pk-mut" id="pk-mic-st"></span><span class="pk-cnt" id="pk-cnt">0자</span></div>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="Finish10.startView()">처음으로</button><button type="button" class="pk-btn pri" id="f10-next" onclick="Finish10.next()">${i < s.qs.length - 1 ? '다 말했어요, 다음 질문' : '다 말했어요, 결과 보기'}</button>`);
    const ta = document.getElementById('pk-ans'), cnt = document.getElementById('pk-cnt'); ta.oninput = ()=>{ cnt.textContent = ta.value.replace(/\s/g, '').length + '자'; };
    const live = document.getElementById('f10-live'), q = document.querySelector('#f10-b .f10-q');
    live.className = 'dbt-live talk'; live.innerHTML = `<span class="dbt-wave" aria-hidden="true"><i></i><i></i><i></i></span><span><b>면접관</b>이 질문하고 있어요</span><button type="button" class="pk-btn sm" id="f10-skip">건너뛰고 바로 말하기</button>`;
    if(q) q.classList.add('speaking');
    const go = ()=>{ if(my !== this._seq) return; if(q) q.classList.remove('speaking'); this.timer(x.sec); };
    document.getElementById('f10-skip').onclick = ()=>{ this._seq++; DebateVoice.stop(); if(q) q.classList.remove('speaking'); this.timer(x.sec); };
    DebateVoice.speak(x.q, '면접관', ()=>{ setTimeout(go, 300); });
  },
  timer(sec){
    const live = document.getElementById('f10-live'); if(!live) return; const my = this._seq;
    let left = sec;
    const draw = ()=>{ live.className = 'dbt-live tm' + (left <= 10 ? ' warn' : ''); live.innerHTML = `<b>${Debate.fmt(left)}</b><span>${left > 0 ? '말할 시간이 남았어요' : '시간이 끝났어요'}</span><i><em style="width:${100 - left / sec * 100}%"></em></i>`; };
    draw(); try{ if(StenoListener.supported() && !PracticeKit._mic) PracticeKit.mic(); }catch(_){}
    if(this._t) clearInterval(this._t);
    this._t = setInterval(()=>{ if(my !== this._seq || !document.getElementById('f10-live')){ clearInterval(this._t); this._t = null; return; } left--; draw(); if(left <= 0){ clearInterval(this._t); this._t = null; PracticeKit.stopMic(); setTimeout(()=>{ if(my === this._seq) this.next(); }, 900); } }, 1000);
  },
  next(){
    if(Date.now() - (this._runAt || 0) < 700) return;   // 2026-12-09 '다 말했어요, 다음 질문'을 두 번 누르면 같은 자리에 다시 그려진 버튼이 또 눌려 다음 질문이 빈 답으로 넘어가던 것
    const s = this.s, ta = document.getElementById('pk-ans'); if(!ta) return;
    s.ans[s.i] = ta.value.trim(); this.stop();
    if(s.i < s.qs.length - 1) this.run(s.i + 1); else this.result();
  },
  async result(){
    const s = this.s, esc = escapeHtml;
    this.body(`<div class="pk-wait"><i></i>AI가 4개 답을 채점하고 있어요 (20~40초)</div>`); this.foot('');
    const ai = await PracticeKit.aiOn();
    const R = await Promise.all(s.qs.map(async (x, i)=>{ const a = s.ans[i] || ''; if(a.length < 10) return { skip: true };
      if(!ai) return { score: null };
      try{ return (await PracticeKit.aiGrade({ q: x.q, fieldName: '', companyName: s.org, qbType: x.qtype }, a)) || { score: null }; }catch(_){ return { score: null }; } }));
    s.res = R;
    const sc = R.filter(r=>r && r.score != null).map(r=>r.score), avg = sc.length ? Math.round(sc.reduce((a, b)=>a + b, 0) / sc.length) : null;
    const tips = []; R.map((r, i)=>({ r, i })).filter(o=>o.r && o.r.score != null).sort((a, b)=>(a.r.score || 0) - (b.r.score || 0)).forEach(o=>{ const f = this.fbParts(o.r); if(tips.length < 3 && (f.fix || f.title)) tips.push({ i: o.i, t: f.title && f.fix !== f.title ? `<b>${escapeHtml(f.title)}</b> — ${escapeHtml(f.fix)}` : escapeHtml(f.fix || f.title) }); });
    if(tips.length < 3) R.forEach((r, i)=>{ if(tips.length < 3 && r && r.skip) tips.push({ i, t: '이 질문은 거의 답하지 못했어요. 첫 문장(결론)만이라도 미리 정해 두세요.' }); });   // t는 이미 HTML
    this.body(`<div class="dbt-score"><div><small>평균</small><b>${avg != null ? avg : '–'}</b><span>/100</span></div><p>${avg == null ? 'AI 채점이 꺼져 있거나 답이 짧아 점수를 못 냈어요. 아래 답을 한 번 더 읽어 보세요.' : avg >= 75 ? '준비가 잘 되어 있어요. 아래 3가지만 떠올리고 들어가세요.' : '아래 3가지를 먼저 고쳐서 한 번 더 말해 보세요.'}</p></div>
      ${tips.length ? `<section class="f10-tips"><b>면접장 들어가기 전 기억할 3가지</b><ol>${tips.map(t=>`<li>${t.t} <small>(${t.i + 1}번 질문)</small></li>`).join('')}</ol></section>` : ''}
      <ul class="f10-res">${s.qs.map((x, i)=>{ const r = R[i] || {}, a = s.ans[i] || ''; return `<li><header><span class="f10-no">${i + 1}</span><p>${esc(x.q)}</p><b>${r.skip ? '답 없음' : r.score != null ? r.score + '점' : '–'}</b></header>
        ${a ? `<p class="f10-a">${esc(a)}</p>` : ''}${r.score != null ? (()=>{ const f = this.fbParts(r); return `${f.good ? `<p class="f10-fb good"><em>잘한 점</em>${esc(f.good)}</p>` : ''}${f.fix ? `<p class="f10-fb"><em>고칠 점</em>${f.title && f.fix !== f.title ? `<b>${esc(f.title)}</b> — ` : ''}${esc(f.fix)}</p>` : ''}`; })() : ''}
        ${a.length >= 30 ? `<button type="button" class="pk-btn sm" onclick="Finish10.toNote(${i})">답변 노트에 담기</button>` : ''}</li>`; }).join('')}</ul>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="Finish10.stop();PracticeKit.close()">닫기</button><button type="button" class="pk-btn" onclick="AnswerNote.open()">답변 노트 열기</button><button type="button" class="pk-btn pri" onclick="Finish10.run(0)">↻ 한 번 더</button>`);
  },
  /* 채점 글(A~E 형식)에서 '잘한 점'·'고칠 점' 한 문장씩만 뽑아 쉽게 보여 줌 */
  fbParts(r){
    const fb = String((r && r.feedback) || '').replace(/\s+/g, ' ');
    const cut = t=>String(t || '').replace(/\([A-E][^)]*\)/g, '').replace(/^["'“]|["'”]$/g, '').trim();
    let good = (fb.match(/잘한 점[^:]*:\s*(?:"[^"]*"\s*[—-]\s*)?([^.。]+[.。])/) || [])[1] || (r.strengths || [])[0] || '';
    let fix = (fb.match(/고칠 점\s*1\.\s*(.+?)(?=\s*\([A-E]|고칠 점\s*2|$)/) || [])[1] || '';
    const title = cut((r.improvements || [])[0] || '');
    fix = cut(fix);
    return { good: cut(good).slice(0, 140), fix: fix ? fix.slice(0, 160) : title, title };
  },
  async toNote(i){
    const s = this.s, x = s.qs[i], a = s.ans[i], r = (s.res || [])[i] || {}; if(!AnswerNote.data) await AnswerNote.load();
    const k = x.cat || 'job';
    if(await AnswerNote.save(k, { question: x.q, answer: a, source: 'finish10', score: r.score == null ? null : r.score })) showToast(`답변 노트의 '${(AnswerNote.CATS.find(c=>c[0] === k) || [])[1]}' 칸에 담았어요`);
  },
};
/* ---------------- 2026-11-10 오늘의 질문 (DailyQ) ----------------
   하루에 한 질문, 1분 답하기 → 바로 채점(다시 답하기 창 그대로). 답하면 daily_q에 하루 한 줄 → 연속 며칠째인지 보여 줌
   질문: D-day 목표 기관이 후기 질문 있는 곳이면 그 후기 질문, 아니면 공통 질문 모음에서 학생·날짜마다 정해진 하나 */
const DailyQ = {
  POOL: ['1분 동안 자기소개를 해 주세요.', '우리 기관에 지원한 동기를 말씀해 주세요.', '본인의 장점과 단점을 직무와 연결해 말씀해 주세요.', '팀으로 일하다 갈등을 해결했던 경험을 말씀해 주세요.',
    '가장 크게 실패했던 경험과 그 뒤에 바꾼 점을 말씀해 주세요.', '책임감을 발휘했던 경험을 구체적으로 말씀해 주세요.', '예상하지 못한 문제가 생겼을 때 어떻게 대처하시겠어요?', '상사와 의견이 다를 때 어떻게 하시겠어요?',
    '입사 후 3년 안에 이루고 싶은 목표를 말씀해 주세요.', '이 직무에 필요한 역량은 무엇이고, 본인은 어떻게 준비했나요?', '최근 관심 있게 본 사회 이슈와 본인의 생각을 말씀해 주세요.', '민원인이 무리한 요구를 하면 어떻게 하시겠어요?',
    '주변 사람들이 본인을 어떤 사람이라고 하나요?', '스트레스를 받을 때 어떻게 푸나요?', '다른 지원자와 비교해 본인을 뽑아야 하는 이유를 말씀해 주세요.', '규칙을 지키는 것과 효율 중 무엇이 더 중요하다고 생각하나요?',
    '봉사나 공동체 활동을 했던 경험을 말씀해 주세요.', '새로운 것을 빠르게 배웠던 경험을 말씀해 주세요.', '마감이 겹쳤을 때 우선순위를 어떻게 정하나요?', '공직자 또는 의료인에게 가장 필요한 덕목은 무엇이라고 생각하나요?',
    '본인의 전공을 이 직무에 어떻게 살릴 수 있나요?', '동료가 실수를 숨기는 것을 알게 되면 어떻게 하시겠어요?', '지원한 기관의 최근 사업 중 관심 있는 것을 말씀해 주세요.', '마지막으로 하고 싶은 말이 있나요?'],
  rows: [], q: null, org: '', tid: '',
  day(){ return PracticeKit.today(); },
  hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
  async pick(){
    const uid = PracticeKit.uid() || 'x', key = uid + '|' + this.day();
    let pool = null;
    try{ if(!PracticeKit.plan) await PracticeKit.loadPlan(); }catch(_){}
    const p = PracticeKit.plan || {};
    if(p.company_id && /^[GH]\d/.test(p.company_id)){
      try{ const { data } = await sb.rpc('list_review_questions', { p_talent_id: p.company_id, p_debate: false });
        const L = (data || []).filter(r=>!/영어|마무리/.test(r.qtype || '') && String(r.question || '').length < 90);
        if(L.length >= 5){ pool = L.map(r=>({ q: r.question, qtype: r.qtype })); this.org = p.company_name || ''; this.tid = p.company_id; } }catch(_){}
    }
    if(!pool){ pool = this.POOL.map(q=>({ q })); this.org = ''; this.tid = ''; }
    this.q = pool[this.hash(key) % pool.length]; this.qDay = this.day();
    return this.q;
  },
  async load(){
    const uid = PracticeKit.uid(); if(!uid) return;
    const since = formatYmd(new Date(Date.now() - 70 * 86400000));   // 2026-12-03 day 칸은 기기 날짜(today())로 저장하므로 같은 기준으로 (예전 UTC)
    try{ const { data } = await sb.from('daily_q').select('day,question,score').eq('user_id', uid).gte('day', since).order('day', { ascending:false }); this.rows = data || []; }catch(_){ this.rows = []; }
  },
  todayRow(){ return this.rows.find(r=>r.day === this.day()) || null; },
  streak(){
    const set = new Set(this.rows.map(r=>r.day)); let n = 0; const d = new Date();
    if(!set.has(this.day())) d.setDate(d.getDate() - 1);   // 오늘 아직 안 했으면 어제부터 셈
    for(;;){ const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if(!set.has(k)) break; n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  async render(){
    const el = document.getElementById('dq-bar'); if(!el || !PracticeKit.uid()) return;
    await Promise.all([this.load(), this.pick()]);
    const t = this.todayRow(), n = this.streak(), esc = escapeHtml;
    el.hidden = false; el.classList.toggle('done', !!t);
    el.innerHTML = t
      ? `<span class="dq-tag">✓ 오늘의 질문</span><span class="dq-q">완료했어요${t.score != null ? ` · <b>${t.score}점</b>` : ''} — 내일 새 질문이 나와요</span><span class="dq-go">다시 하기 ›</span>${n ? `<span class="dq-st">🔥 ${n}일 연속</span>` : ''}`
      : `<span class="dq-tag">오늘의 질문</span><span class="dq-q">${esc(this.q.q)}</span><span class="dq-go">1분 답하기 ›</span>${n ? `<span class="dq-st">🔥 ${n}일 연속</span>` : ''}`;
  },
  async open(){
    if(!this.q || this.qDay !== this.day()) await this.pick();   // 2026-12-09 밤새 켜 둔 창에서 어제 질문을 오늘 날짜로 저장하던 것 → 날짜가 바뀌었으면 오늘 질문으로
    PracticeKit.openRetry({ q: this.q.q, fresh: true, daily: true, title: `오늘의 질문${this.org ? ' · ' + this.org : ''}`, companyName: this.org || undefined, qbType: this.q.qtype || undefined });
  },
  async done(score){
    // 2026-12-03 저장 결과(error)를 봄 — 못 남기면 오늘 한 것으로 표시되지 않으니 알림
    let dErr = null; try{ const { error } = await sb.from('daily_q').upsert({ user_id: PracticeKit.uid(), day: this.day(), question: (this.q && this.q.q) || '', score: score == null ? null : score }); dErr = error || null; }catch(e){ dErr = e; }
    if(dErr){ console.warn('[오늘의 질문 완료 저장]', dErr); try{ showToast('오늘의 질문 완료를 저장하지 못했어요. 잠시 뒤 다시 해 주세요.', 'warn'); }catch(_){} }
    this.render();
  },
};

/* ---------------- 2026-11-10 실제 면접 복기 (RealReview) ----------------
   면접 보고 온 날: 받은 질문·기억나는 내 답·아쉬웠던 점을 적으면 AI(real-review)가 다음 면접 보완점·나올 만한 꼬리질문을 알려 줌 → 바로 연습 */
const RealReview = {
  list: [], cur: null,
  async load(){ const { data } = await sb.from('real_reviews').select('*').eq('user_id', PracticeKit.uid()).order('created_at', { ascending:false }).limit(30); this.list = data || []; },
  body(h){ const b = document.getElementById('rv-b'); if(b){ b.innerHTML = h; b.scrollTop = 0; } },
  foot(h){ const f = document.getElementById('rv-f'); if(f) f.innerHTML = h; },
  async open(){
    PracticeKit.pgOpen('growth');
    PracticeKit.modal(PracticeKit.head('실제 면접을 기록해요', '받은 질문·내 답·차수·날짜와 선택적 질문 공유를 유지합니다.') + `<div class="pk-b" id="rv-b"><div class="pk-wait"><i></i>불러오는 중</div></div><footer class="pk-f" id="rv-f"></footer>`, 'wide');
    try{ await this.load(); }catch(_){ this.list = []; }
    if(this.list.length) this.home(); else this.form();
  },
  home(){
    const esc = escapeHtml;
    this.body(`<p class="rv-lead">면접에서 받은 질문과 내 답을 잊기 전에 적어 두면, AI가 <b>다음 면접(2차·최종)에서 보완할 점</b>과 <b>나올 만한 질문</b>을 알려 줘요.</p>
      <ul class="rv-list">${this.list.map(r=>`<li><button type="button" onclick="RealReview.view('${r.id}')"><b>${esc(r.org || '기관 미입력')}${r.round ? ` · ${esc(r.round)}` : ''}</b><span>${r.interview_date ? esc(r.interview_date.replace(/-/g, '.')) + ' · ' : ''}질문 ${(r.items || []).length}개${r.ai && r.ai.summary ? ' · ' + esc(r.ai.summary) : ''}</span><i>›</i></button></li>`).join('')}</ul>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button><button type="button" class="pk-btn pri" onclick="RealReview.form()">＋ 새 복기 쓰기</button>`);
  },
  form(r){
    const esc = escapeHtml, p = PracticeKit.plan || {}, items = r ? r.items : [{}, {}, {}];
    this.cur = r || null;
    this.body(`<div class="rv-form">
        <div class="rv-row"><label>기관<input id="rv-org" maxlength="60" value="${esc(r ? r.org : (p.company_name || ''))}" placeholder="예: 국민건강보험공단"></label>
          <label>면접<select id="rv-round">${['1차 면접', '2차 면접', '최종 면접', '기타'].map(x=>`<option${r && r.round === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
          <label>날짜<input type="date" id="rv-date" value="${esc(r && r.interview_date ? r.interview_date : PracticeKit.today())}"></label></div>
        <p class="rv-h">받은 질문과 내 답 <small>답은 기억나는 만큼 짧게 적어도 돼요</small></p>
        <ol class="rv-items" id="rv-items">${items.map((x, i)=>this.itemHtml(x, i)).join('')}</ol>
        <button type="button" class="pk-btn sm" onclick="RealReview.addItem()">＋ 질문 더하기</button>
        <label class="rv-h">아쉬웠던 점 <textarea id="rv-regret" rows="3" maxlength="800" placeholder="예: 지원동기를 물었는데 너무 일반적으로 답했어요.">${esc(r ? r.regret || '' : '')}</textarea></label>
        <label class="rv-share"><input type="checkbox" id="rv-share"${r && r.share ? ' checked' : ''}> 후배들을 위해 <b>이름 없이 질문만</b> 남겨도 좋아요</label>
      </div>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="${this.list.length ? 'RealReview.home()' : 'PracticeKit.close()'}">${this.list.length ? '← 목록' : '닫기'}</button><button type="button" class="pk-btn" onclick="RealReview.save(false)">저장만</button><button type="button" class="pk-btn pri" id="rv-ai" onclick="RealReview.save(true)">AI에게 다음 면접 준비 받기</button>`);
  },
  itemHtml(x, i){ const esc = escapeHtml; return `<li><input class="rv-q" maxlength="200" placeholder="받은 질문 ${i + 1}" value="${esc((x && x.q) || '')}"><textarea class="rv-a" rows="2" maxlength="800" placeholder="내가 한 답 (기억나는 대로)">${esc((x && x.a) || '')}</textarea></li>`; },
  addItem(){ const ol = document.getElementById('rv-items'); if(!ol || ol.children.length >= 12) return; ol.insertAdjacentHTML('beforeend', this.itemHtml({}, ol.children.length)); ol.lastElementChild.querySelector('input').focus(); },
  read(){
    const v = id=>((document.getElementById(id) || {}).value || '').trim();
    const items = [...document.querySelectorAll('#rv-items li')].map(li=>({ q: li.querySelector('.rv-q').value.trim(), a: li.querySelector('.rv-a').value.trim() })).filter(x=>x.q);
    return { org: v('rv-org'), round: v('rv-round'), interview_date: v('rv-date') || null, items, regret: v('rv-regret'), share: !!(document.getElementById('rv-share') || {}).checked };
  },
  // 2026-12-09 처음 저장 때 빨리 두 번 누르면 복기 노트가 두 개 생기던 것: 저장하는 동안 다시 누르면 무시
  async save(ai){ if(this._sv) return; this._sv = true; try{ return await this._save(ai); } finally{ this._sv = false; } },
  async _save(ai){
    const d = this.read(); if(!d.items.length) return showToast('받은 질문을 하나 이상 적어 주세요');
    const btn = document.getElementById('rv-ai');
    const row = Object.assign({ user_id: PracticeKit.uid(), updated_at: new Date().toISOString() }, d);
    let res = this.cur ? await sb.from('real_reviews').update(row).eq('id', this.cur.id).select().single() : await sb.from('real_reviews').insert(row).select().single();
    if(res.error) return showToast('저장하지 못했어요. ' + friendlyErr(res.error), 'warn');
    let r = res.data; this.cur = r;
    if(!ai){ showToast('복기 노트를 저장했어요'); await this.load(); return this.view(r.id); }
    if(!(await PracticeKit.aiOn())){ showToast('지금은 AI 기능이 꺼져 있어요. 저장만 했어요.'); await this.load(); return this.view(r.id); }
    if(btn){ btn.disabled = true; btn.textContent = 'AI가 정리하는 중… (15~30초)'; }
    try{
      const { data, error } = await Promise.race([sb.functions.invoke('real-review', { body: { org: d.org, round: d.round, items: d.items, regret: d.regret } }), new Promise((_, rej)=>setTimeout(()=>rej(new Error('AI 응답이 늦어요. 잠시 뒤 다시 눌러 주세요.')), 60000))]);
      if(error){ let msg = error.message || ''; try{ const j = await error.context.json(); if(j && j.error === 'limit') msg = '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 내일 다시 해 주세요.'; else if(j && j.message) msg = j.message; }catch(_){} throw new Error(msg || 'AI가 답하지 못했어요'); }
      if(!data || data.error) throw new Error((data && (data.message || data.error)) || 'AI가 답하지 못했어요');
      const up = await sb.from('real_reviews').update({ ai: data, updated_at: new Date().toISOString() }).eq('id', r.id).select().single(); if(!up.error) r = up.data;
      else showToast('AI 정리는 받았지만 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요. ' + friendlyErr(up.error), 'warn');   // 2026-12-09 저장 실패면 30초 기다린 뒤 아무 결과·안내 없이 끝나던 것
    }catch(e){ showToast('AI가 답하지 못했어요. ' + errText(e), 'warn'); }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    await this.load(); this.view(r.id);
  },
  view(id){
    const r = this.list.find(x=>x.id === id) || this.cur; if(!r) return this.home(); this.cur = r;
    const esc = escapeHtml, a = r.ai || null;
    this.body(`<div class="rv-top"><b>${esc(r.org || '기관 미입력')}${r.round ? ` · ${esc(r.round)}` : ''}</b><span>${r.interview_date ? esc(r.interview_date.replace(/-/g, '.')) : ''}${r.share ? ' · 후배에게 질문 공유' : ''}</span></div>
      ${a ? `${a.summary ? `<p class="rv-sum">${esc(a.summary)}</p>` : ''}
        ${(a.good || []).length ? `<div class="pk-fb dbt-good"><b>잘한 점</b><ul>${a.good.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${(a.next || []).length ? `<div class="pk-fb"><b>다음 면접에서 보완할 점</b><ol class="rv-next">${a.next.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
        ${(a.followups || []).length ? `<section class="rv-fu"><b>다음 면접에 나올 만한 질문</b><ul>${a.followups.map((f, i)=>`<li><div><p>${esc(f.q)}</p>${f.why ? `<small>${esc(f.why)}</small>` : ''}</div><button type="button" class="pk-btn sm pri" onclick="RealReview.practice(${i})">연습</button></li>`).join('')}</ul></section>` : ''}`
        : `<p class="pk-tip">아직 AI 정리를 받지 않았어요. 아래 '고쳐 쓰기'에서 'AI에게 다음 면접 준비 받기'를 눌러 보세요.</p>`}
      <details class="rv-log"><summary>내가 적은 질문과 답 보기 (${(r.items || []).length}개)</summary><dl>${(r.items || []).map(x=>`<dt>${esc(x.q)}</dt><dd>${esc(x.a || '(답 메모 없음)')}</dd>`).join('')}</dl>${r.regret ? `<p><b>아쉬웠던 점</b> ${esc(r.regret)}</p>` : ''}</details>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="RealReview.home()">← 목록</button><button type="button" class="pk-btn" onclick="RealReview.form(RealReview.cur)">고쳐 쓰기</button>${a ? '' : '<button type="button" class="pk-btn pri" onclick="RealReview.form(RealReview.cur)">AI 정리 받기</button>'}`);
  },
  practice(i){
    const r = this.cur, f = r && r.ai && r.ai.followups && r.ai.followups[i]; if(!f) return; const id = r.id;
    PracticeKit.openRetry({ q: f.q, fresh: true, title: `${r.org ? r.org + ' · ' : ''}다음 면접 예상 질문`, companyName: r.org || undefined, back: ()=>{ PracticeKit.modal(PracticeKit.head('면접 보고 온 날', '실제 면접 복기 노트') + `<div class="pk-b" id="rv-b"></div><footer class="pk-f" id="rv-f"></footer>`, 'wide'); RealReview.view(id); } });
  },
};

/* ---------------- 2026-11-10 친구와 함께 연습 (Study) ----------------
   학생이 질문 5개로 링크를 만들어 친구에게 보내면, 친구는 로그인 없이 그 링크로 면접관이 되어 질문을 읽어 주고
   질문마다 내용·전달·태도(1~5)와 한 줄 의견을 남김 (study_get·study_submit). 학생은 여기서 친구 점수를 봄 */
const Study = {
  sessions: [], fb: {}, draft: null,
  link(t){ return location.origin + location.pathname + '?study=' + t; },
  body(h){ const b = document.getElementById('st-b'); if(b){ b.innerHTML = h; b.scrollTop = 0; } },
  foot(h){ const f = document.getElementById('st-f'); if(f) f.innerHTML = h; },
  async load(){
    const { data } = await sb.from('study_sessions').select('*').eq('user_id', PracticeKit.uid()).order('created_at', { ascending:false }).limit(20); this.sessions = data || [];
    const ids = this.sessions.map(s=>s.id); this.fb = {};
    if(ids.length){ const r = await sb.from('study_feedback').select('*').in('session_id', ids).order('created_at', { ascending:false }); (r.data || []).forEach(f=>{ (this.fb[f.session_id] = this.fb[f.session_id] || []).push(f); }); }
  },
  async open(){
    PracticeKit.pgOpen('hub');
    PracticeKit.modal(PracticeKit.head('친구를 면접관으로 초대해요', '영상으로 함께하거나 같은 장소에서 영상 없이 연습할 수 있어요.') + `<div class="pk-b" id="st-b"><div class="pk-wait"><i></i>불러오는 중</div></div><footer class="pk-f" id="st-f"></footer>`, 'wide');
    try{ await this.load(); }catch(_){ this.sessions = []; }
    this.home();
  },
  home(){
    const esc = escapeHtml, now = Date.now();
    PracticeKit.setHead('친구를 면접관으로 초대해요', '영상으로 함께하거나 같은 장소에서 영상 없이 연습할 수 있어요.');
    this.body(`<div class="st-pg"><div class="st-pg-main"><ol class="st-how"><li><b>질문 5개로 링크 만들기</b><span>내 목표 기관·자주 나오는 질문으로 골라 드려요</span></li><li><b>친구에게 링크 보내기</b><span>카카오톡 등으로. 친구는 로그인 없이 열 수 있어요</span></li><li><b>친구 앞에서, 또는 영상으로 답하기</b><span>친구가 질문을 읽어 주고 내용·전달·태도 점수와 한 줄 의견을 남겨요. 떨어져 있으면 <b>📹 영상으로 시작</b>을 눌러 영상통화처럼 할 수 있어요</span></li></ol>
      <div class="fl-cta"><button type="button" class="btn btn-solid" onclick="Study.make()">새 초대 만들기</button></div></div>
      <aside class="pk-aside"><b>이번 초대가 허용하는 것</b><p>친구에게는 내가 고른 질문과 (영상으로 할 때) 내 얼굴만 보여요. 내 서류와 다른 면접 기록은 보이지 않아요.</p><p>링크는 3일 동안만 열리고, 친구는 로그인 없이 열 수 있어요.</p></aside></div>
      ${this.sessions.length ? `<details class="st-mine" open><summary>내가 만든 초대 목록 (${this.sessions.length})</summary><ul class="st-list">${this.sessions.map(s=>{ const F = this.fb[s.id] || [], live = new Date(s.expires_at).getTime() > now;
        return `<li><div class="st-top"><b>${new Date(s.created_at).toLocaleDateString('ko-KR')} · 질문 ${(s.questions || []).length}개</b><span class="st-badge ${live ? 'on' : ''}">${live ? '열려 있음' : '기한 끝남'}</span>${live ? `<span class="st-acts"><button type="button" class="pk-btn sm" onclick="Study.copy('${s.token}')">링크 복사</button><button type="button" class="pk-btn sm pri" onclick="StudyHost.open('${s.id}')">📹 영상으로 시작</button></span>` : ''}</div>
          ${F.length ? F.map((f, fi)=>this.fbHtml(s, f) + `<button type="button" class="btn btn-outline st-fbgo" onclick="Study.fbView('${s.id}', ${fi})">평가 보기</button>`).join('') : `<p class="st-none">아직 친구 의견이 없어요.</p>`}</li>`; }).join('')}</ul>` : ''}`);
    this.foot('');
  },
  /** 2026-11-12x 시안 40: 친구 평가를 문항별 표로 */
  fbView(sid, fi){
    const s = (this.sessions || []).find(x=>x.id === sid), f = s && (this.fb[sid] || [])[fi]; if(!s || !f) return;
    const esc = escapeHtml, R = Array.isArray(f.ratings) ? f.ratings : [], Q = s.questions || [];
    PracticeKit.setHead('친구가 관찰한 점을 확인해요', '친구 점수와 한 줄 의견을 문항별로 보여 줘요.');
    this.body(`<p class="st-who"><b>${esc(f.rater || '친구')}</b> · ${new Date(s.created_at).toLocaleDateString('ko-KR')} 초대</p>
      <div class="st-tblw"><table class="st-tbl"><thead><tr><th>질문</th><th>내용 / 전달 / 태도</th><th>의견</th></tr></thead><tbody>${Q.map((q, i)=>{ const r = R[i] || {}; return `<tr><td>${esc(q)}</td><td>${Study.sc(r.content)} / ${Study.sc(r.delivery)} / ${Study.sc(r.attitude)}</td><td>${r.note ? esc(r.note) : '의견 없음'}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="st-last"><small>마지막으로 한마디</small><p>${f.comment ? esc(f.comment) : '남긴 말이 없어요.'}</p></div>
      <p class="hx-fine">점수는 친구가 매긴 1~5점이에요. AI 채점과 섞이지 않아요.</p>`);
    this.foot(`<button type="button" class="btn btn-solid" onclick="PracticeKit.startReview(${escapeHtml(JSON.stringify(Q.map(q=>({ q }))))})">이 질문들로 다시 연습</button><button type="button" class="btn btn-outline" onclick="Study.home()">초대 목록으로</button>`);   // 2026-12-09 " 만 바꾸면 질문 글에 &quot; 같은 글자가 있을 때 버튼 코드가 깨질 수 있어 escapeHtml로 통째로
    try{ document.getElementById('pk-modal').scrollTop = 0; }catch(_){}
  },
  /** 2026-12-02 친구 점수는 링크만 있으면 누구나 보낼 수 있으니 1~5 정수만 화면에 (글자·태그는 버림) */
  sc(v){ const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 5 ? n : '–'; },
  fbHtml(s, f){
    const esc = escapeHtml, R = Array.isArray(f.ratings) ? f.ratings : [], avg = k=>{ const v = R.map(r=>Study.sc(r[k])).filter(x=>x > 0); return v.length ? (v.reduce((a, b)=>a + b, 0) / v.length).toFixed(1) : '–'; };
    return `<div class="st-fb"><div class="st-fbh"><b>${esc(f.rater || '친구')}</b><span>내용 <em>${avg('content')}</em> · 전달 <em>${avg('delivery')}</em> · 태도 <em>${avg('attitude')}</em> <small>(5점 만점)</small></span></div>
      ${f.comment ? `<p class="st-cm">“${esc(f.comment)}”</p>` : ''}
      <details><summary>질문별로 보기</summary><ol>${(s.questions || []).map((q, i)=>{ const r = R[i] || {}; return `<li><p>${esc(q)}</p><span>내용 ${Study.sc(r.content)} · 전달 ${Study.sc(r.delivery)} · 태도 ${Study.sc(r.attitude)}</span>${r.note ? `<em>${esc(r.note)}</em>` : ''}</li>`; }).join('')}</ol></details></div>`;
  },
  async pickQs(){
    const p = PracticeKit.plan || {}, org = p.company_name || '', out = ['1분 동안 자기소개를 해 주세요.', `${org || '우리 기관'}에 지원한 동기를 말씀해 주세요.`];
    let more = [];
    if(p.company_id && /^[GH]\d/.test(p.company_id)){ try{ const { data } = await sb.rpc('list_review_questions', { p_talent_id: p.company_id, p_debate: false });
      const L = (data || []).filter(r=>!/자기소개|지원동기|마무리|영어/.test(r.qtype || '') && String(r.question || '').length < 90).map(r=>r.question); while(more.length < 3 && L.length) more.push(L.splice(Math.floor(Math.random() * L.length), 1)[0]); }catch(_){} }
    const pool = DailyQ.POOL.slice(2, 22).sort(()=>Math.random() - .5); while(more.length < 3) more.push(pool.shift());
    return out.concat(more);
  },
  async make(){
    try{ if(!PracticeKit.plan) await PracticeKit.loadPlan(); }catch(_){}
    this.draft = await this.pickQs(); this.editView();
  },
  editView(){
    const esc = escapeHtml;
    PracticeKit.setHead('친구를 면접관으로 초대해요', '친구가 읽어 줄 질문을 골라요. 바꾸고 싶으면 글을 고치세요.');
    this.body(`<p class="st-lead">친구가 읽어 줄 질문이에요. 바꾸고 싶으면 글을 고치세요.</p><ol class="st-qs">${this.draft.map((q, i)=>`<li><input maxlength="150" value="${esc(q)}" data-i="${i}"></li>`).join('')}</ol>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="Study.home()">← 돌아가기</button><button type="button" class="pk-btn" onclick="Study.make()">↻ 다른 질문</button><button type="button" class="pk-btn pri" onclick="Study.create()">링크 만들기</button>`);
  },
  // 2026-12-09 '링크 만들기'를 빨리 두 번 누르면 초대 링크가 두 개 생기던 것: 만드는 동안 다시 누르면 무시
  async create(){ if(this._mk) return; this._mk = true; try{ return await this._create(); } finally{ this._mk = false; } },
  async _create(){
    const qs = [...document.querySelectorAll('#st-b .st-qs input')].map(x=>x.value.trim()).filter(Boolean).slice(0, 8);
    if(qs.length < 1) return showToast('질문을 하나 이상 남겨 주세요');
    const u = state.currentUser || {};
    const { data, error } = await sb.from('study_sessions').insert({ user_id: PracticeKit.uid(), owner_name: (u.name || '').slice(0, 20), questions: qs }).select().single();
    if(error) return showToast('링크를 만들지 못했어요. ' + friendlyErr(error), 'warn');
    await this.load();
    const url = this.link(data.token);
    this.body(`<div class="st-made"><b>링크를 만들었어요</b><p>친구에게 보내 주세요. <b>3일 동안</b> 열려 있고, 친구는 로그인 없이 열 수 있어요.</p>
      <div class="st-url"><input readonly value="${escapeHtml(url)}" id="st-url"><button type="button" class="pk-btn pri" onclick="Study.copy('${data.token}')">복사</button></div>
      <p class="hx-fine">친구가 점수를 남기면 '친구와 함께 연습'에서 볼 수 있어요. 이름은 성을 뺀 이름만 친구에게 보여요.</p>
      <div class="st-vtip"><b>📹 떨어져 있다면 영상으로</b><span>링크를 보낸 뒤 <b>영상으로 시작</b>을 누르고 기다리면, 친구가 링크에서 '영상으로 함께하기'를 눌렀을 때 연결돼요. 같은 방에 있으면 소리가 울리니 영상 없이 하세요. 학교·회사 와이파이에서는 연결이 안 될 수 있어요.</span></div></div>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="Study.home()">← 목록</button><button type="button" class="pk-btn" onclick="Study.copy('${data.token}')">링크 복사</button><button type="button" class="pk-btn pri" onclick="StudyHost.open('${data.id}')">📹 영상으로 시작</button>`);
  },
  async copy(t){ const url = this.link(t); try{ await navigator.clipboard.writeText(url); showToast('링크를 복사했어요. 친구에게 붙여 넣어 보내세요'); }catch(_){ prompt('이 링크를 복사해 친구에게 보내세요', url); } },
};

/* ---------------- 2026-11-10 친구와 영상 연습 (StudyCall · StudyHost) ----------------
   브라우저끼리 바로 영상·음성을 주고받음(WebRTC). 서로 찾는 신호는 Supabase 실시간 채널(study-토큰)로 주고받음
   중계 서버(TURN)는 없음 → 집 와이파이·LTE에서는 대부분 되고, 학교·회사 와이파이 등에서는 안 될 수 있음 (그때는 영상 없이 같이 있거나 다른 영상통화로)
   학생(host)이 먼저 카메라·마이크를 켜고 기다리면, 친구(guest)가 링크에서 '영상으로 함께하기'를 눌렀을 때 연결. 친구가 질문을 넘기면 학생 화면 질문도 같이 넘어감 */
function StudyCall(token, role, h){ this.token = token; this.role = role; this.h = h || {}; this.id = Math.random().toString(36).slice(2); this.pending = []; this.pc = null; this.ch = null; this.stream = null; }
StudyCall.ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
StudyCall.prototype.join = async function(stream){
  this.stream = stream || null;
  this.ch = sb.channel('study-' + this.token, { config: { broadcast: { self: false } } });
  this.ch.on('broadcast', { event: 'sig' }, ({ payload })=>{ this.onSig(payload).catch(e=>console.warn('[영상 연습 신호]', e && e.message || e)); });
  await new Promise((res, rej)=>{ const t = setTimeout(()=>rej(new Error('실시간 연결이 늦어요')), 15000); this.ch.subscribe(st=>{ if(st === 'SUBSCRIBED'){ clearTimeout(t); res(); } else if(st === 'CHANNEL_ERROR' || st === 'TIMED_OUT'){ clearTimeout(t); rej(new Error('실시간 연결에 실패했어요')); } }); });
  this.send({ t: this.role === 'host' ? 'host-ready' : 'hello' });
};
StudyCall.prototype.send = function(p){ try{ this.ch && this.ch.send({ type: 'broadcast', event: 'sig', payload: Object.assign({ from: this.id, role: this.role }, p) }); }catch(_){} };
StudyCall.prototype.newPc = function(){
  try{ if(this.pc) this.pc.close(); }catch(_){}
  const pc = this.pc = new RTCPeerConnection({ iceServers: StudyCall.ICE }); this.pending = [];
  const tr = this.stream ? this.stream.getTracks() : [];
  tr.forEach(t=>pc.addTrack(t, this.stream));
  if(!tr.some(t=>t.kind === 'video')) pc.addTransceiver('video', { direction: 'recvonly' });   // 내 카메라가 없어도 상대 영상은 받음
  if(!tr.some(t=>t.kind === 'audio')) pc.addTransceiver('audio', { direction: 'recvonly' });
  pc.ontrack = e=>{ if(this.h.onRemote) this.h.onRemote(e.streams[0] || new MediaStream([e.track])); };
  pc.onicecandidate = e=>{ if(e.candidate) this.send({ t: 'ice', c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
  pc.onconnectionstatechange = ()=>{ if(this.h.onState) this.h.onState(pc.connectionState); };
  return pc;
};
StudyCall.prototype.flush = async function(){ const L = this.pending; this.pending = []; for(const c of L){ try{ await this.pc.addIceCandidate(c); }catch(_){} } };
StudyCall.prototype.offer = async function(){ this._offT = Date.now(); const pc = this.newPc(); const o = await pc.createOffer(); await pc.setLocalDescription(o); this.send({ t: 'offer', sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription }); };
StudyCall.prototype.onSig = async function(p){
  if(!p || p.from === this.id || p.role === this.role) return;
  if(p.t === 'hello' && this.role === 'host'){ if(this.pc && Date.now() - (this._offT || 0) < 4000) return; if(this.h.onState) this.h.onState('connecting'); return this.offer(); }
  if(p.t === 'host-ready' && this.role === 'guest') return this.send({ t: 'hello' });
  if(p.t === 'offer' && this.role === 'guest'){
    const pc = this.newPc(); await pc.setRemoteDescription(p.sdp); const a = await pc.createAnswer(); await pc.setLocalDescription(a);
    this.send({ t: 'answer', sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription }); return this.flush();
  }
  if(p.t === 'answer' && this.role === 'host' && this.pc){ await this.pc.setRemoteDescription(p.sdp); return this.flush(); }
  if(p.t === 'ice'){ if(this.pc && this.pc.remoteDescription){ try{ await this.pc.addIceCandidate(p.c); }catch(_){} } else this.pending.push(p.c); return; }
  if(this.h.onMsg) this.h.onMsg(p);
};
StudyCall.prototype.retry = function(){ if(this.role === 'host') this.offer(); else this.send({ t: 'hello' }); };
StudyCall.prototype.close = function(){ try{ this.send({ t: 'bye' }); }catch(_){} try{ if(this.pc) this.pc.close(); }catch(_){} try{ if(this.ch) sb.removeChannel(this.ch); }catch(_){} if(this.stream) this.stream.getTracks().forEach(t=>t.stop()); this.pc = null; this.ch = null; };
/* 카메라·마이크 켜기: 카메라가 막히면 마이크만, 둘 다 막히면 null (그래도 상대 영상은 받을 수 있음) */
async function studyMedia(){
  if(!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return { stream: null, why: '이 브라우저는 카메라·마이크를 쓸 수 없어요' };
  try{ return { stream: await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: { echoCancellation: true, noiseSuppression: true } }) }; }
  catch(e1){ try{ return { stream: await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } }), why: '카메라를 켜지 못해 목소리만 보내요' }; }catch(e2){ return { stream: null, why: '카메라·마이크가 막혀 있어요. 주소창 옆 자물쇠에서 허용해 주세요' }; } }
}

/* 학생 쪽 영상 화면 */
const StudyHost = {
  call: null, s: null, mic: true, cam: true,
  async open(id){
    const s = (Study.sessions || []).find(x=>x.id === id); if(!s) return; const tk = this._oTk = (this._oTk || 0) + 1;
    this.s = s; try{ PracticeKit.close(); }catch(_){}
    let ov = document.getElementById('sv-ov'); if(!ov){ ov = document.createElement('div'); ov.id = 'sv-ov'; ov.className = 'sv-ov'; document.body.appendChild(ov); }
    document.documentElement.classList.add('sv-open');
    ov.innerHTML = `<div class="sv-top"><div class="sv-ttl"><b>친구와 함께 연습해요</b><small>지원자 화면 · 친구가 고른 질문과 같은 질문을 확인해요.</small></div><span class="sv-st" id="sv-st">카메라 켜는 중…</span><button type="button" class="sv-end" onclick="StudyHost.end()">끝내기</button></div>
      <div class="sv-stage"><div class="sv-tile"><video id="sv-remote" autoplay playsinline></video><div class="sv-wait" id="sv-wait"><b>친구를 기다리고 있어요</b><p>친구가 보낸 링크를 열고 <b>'영상으로 함께하기'</b>를 누르면 자동으로 연결돼요.</p><button type="button" class="pk-btn" onclick="Study.copy('${s.token}')">링크 다시 복사</button></div><span class="sv-tag" id="sv-who">면접관 · 친구</span></div><div class="sv-tile"><video id="sv-local" autoplay playsinline muted></video><span class="sv-tag">나 (면접자)</span></div></div>
      <div class="sv-q" id="sv-q"><small>친구가 질문을 읽어 줄 거예요</small><p>${escapeHtml((s.questions || [])[0] || '')}</p></div>
      <div class="sv-ctl"><button type="button" id="sv-mic" onclick="StudyHost.toggle('audio')">🎙 마이크 끄기</button><button type="button" id="sv-cam" onclick="StudyHost.toggle('video')">📷 카메라 끄기</button></div>`;
    const m = await studyMedia(); const st = document.getElementById('sv-st'); if(!st || tk !== this._oTk){ try{ if(m.stream) m.stream.getTracks().forEach(t=>t.stop()); }catch(_){} return; }   // 2026-12-09 카메라가 켜지기 전에 '끝내기'를 누르거나 다시 열면 앞 카메라·마이크가 켜진 채 남고 연결이 둘 생기던 것
    if(m.stream){ const v = document.getElementById('sv-local'); v.srcObject = m.stream; }
    if(m.why) showToast(m.why, m.stream ? '' : 'warn');
    this.mic = !!(m.stream && m.stream.getAudioTracks().length); this.cam = !!(m.stream && m.stream.getVideoTracks().length); this.paintCtl();
    this.call = new StudyCall(s.token, 'host', {
      onRemote: ms=>{ const v = document.getElementById('sv-remote'); if(v && v.srcObject !== ms){ v.srcObject = ms; v.play && v.play().catch(()=>{}); } const w = document.getElementById('sv-wait'); if(w && ms.getVideoTracks().length) w.hidden = true; },
      onState: x=>this.state(x),
      onMsg: p=>{ if(p.who){ const w = document.getElementById('sv-who'); if(w) w.textContent = '면접관 · ' + String(p.who).slice(0, 20); } if(p.t === 'q') this.showQ(p.i, p.n, p.text); else if(p.t === 'done') this.showQ(-1); else if(p.t === 'bye') this.state('bye'); },
    });
    try{ await this.call.join(m.stream); this.state('waiting'); }catch(e){ this.state('error', e.message); }
  },
  state(x, msg){
    const st = document.getElementById('sv-st'); if(!st) return;
    const L = { waiting: ['기다리는 중', ''], connecting: ['연결하는 중…', ''], connected: ['연결됨', 'on'], disconnected: ['연결이 잠시 끊겼어요', 'warn'], failed: ['연결하지 못했어요', 'bad'], bye: ['친구가 나갔어요', 'warn'], error: [msg || '연결 오류', 'bad'] }[x] || [x, ''];
    st.textContent = L[0]; st.className = 'sv-st ' + L[1];
    const w = document.getElementById('sv-wait');
    if(x === 'connected' && w){ setTimeout(()=>{ const v = document.getElementById('sv-remote'), w2 = document.getElementById('sv-wait'); if(v && w2 && !(v.srcObject && v.srcObject.getVideoTracks().length)){ w2.hidden = false; w2.innerHTML = `<b>연결됐어요</b><p>친구 카메라가 꺼져 있어요. 목소리는 들릴 수 있어요.</p>`; } }, 2000); }
    if(x === 'failed' && w){ w.hidden = false; w.innerHTML = `<b>영상 연결이 되지 않았어요</b><p>학교·회사 와이파이에서는 막힐 수 있어요. 휴대폰 데이터(LTE)로 바꾸거나, 같이 있거나 다른 영상통화를 켜고 진행해 주세요. 점수 매기기는 그대로 돼요.</p><button type="button" class="pk-btn" onclick="StudyHost.call && StudyHost.call.offer()">다시 연결</button>`; }
    if(x === 'bye' && w){ w.hidden = false; w.innerHTML = `<b>친구가 연습을 마쳤어요</b><p>친구가 점수를 보내면 '친구와 함께 연습'에서 볼 수 있어요.</p><button type="button" class="pk-btn pri" onclick="StudyHost.end()">닫기</button>`; }
  },
  showQ(i, n, text){ const q = document.getElementById('sv-q'); if(!q) return; i = Math.floor(Number(i)); n = Math.floor(Number(n)); if(!isFinite(i)) return; if(!isFinite(n) || n < 1) n = '?';   // 2026-12-08 친구 쪽에서 오는 번호는 확인 없는 값이라 숫자만 씀 — 글이 섞여 오면 HTML로 실행될 수 있던 것
    q.innerHTML = i < 0 ? `<small>질문 끝</small><p>친구가 마지막 한마디를 쓰고 있어요</p>` : `<small>질문 ${i + 1} / ${n}</small><p>${escapeHtml(text || '')}</p>`; },
  toggle(kind){ const s = this.call && this.call.stream; if(!s) return; const tr = kind === 'audio' ? s.getAudioTracks() : s.getVideoTracks(); if(!tr.length) return; const on = !tr[0].enabled; tr.forEach(t=>t.enabled = on); if(kind === 'audio') this.mic = on; else this.cam = on; this.paintCtl(); },
  paintCtl(){ const a = document.getElementById('sv-mic'), v = document.getElementById('sv-cam'); if(a){ a.textContent = this.mic ? '🎙 마이크 끄기' : '🔇 마이크 켜기'; a.classList.toggle('off', !this.mic); } if(v){ v.textContent = this.cam ? '📷 카메라 끄기' : '🚫 카메라 켜기'; v.classList.toggle('off', !this.cam); } },
  end(){ try{ if(this.call) this.call.close(); }catch(_){} this.call = null; const ov = document.getElementById('sv-ov'); if(ov) ov.remove(); document.documentElement.classList.remove('sv-open'); Study.open(); },
};
try{ window.addEventListener('pagehide', ()=>{ try{ if(StudyHost.call) StudyHost.call.close(); }catch(_){} try{ if(StudyGuest.call) StudyGuest.call.close(); }catch(_){} }); }catch(_){}

/* 친구용 화면 (로그인 없음): 주소에 ?study=토큰 이 있으면 로그인 화면 위에 띄움 */
const StudyGuest = {
  t: null, d: null, i: 0, R: [], _tm: null, call: null,
  async start(token){
    this.t = token;
    let ov = document.getElementById('sg-ov'); if(!ov){ ov = document.createElement('div'); ov.id = 'sg-ov'; ov.className = 'sg-ov'; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="sg-wrap"><div class="sg-vid" id="sg-vid" hidden></div><div class="sg-main" id="sg-main"><div class="sg-box"><div class="pk-wait"><i></i>질문을 불러오는 중</div></div></div></div>`;
    try{ const { data, error } = await sb.rpc('study_get', { p_token: token }); if(error) throw error; this.d = data; }catch(_){ this.d = null; }
    if(!this.d){ this.box(`<h2>초대 링크를 사용할 수 없어요</h2><p class="sg-p">기한(3일)이 지났거나 잘못된 링크예요. 초대한 친구에게 새 링크를 요청해 주세요.</p>`); return; }
    this.R = (this.d.questions || []).map(()=>({})); this.intro();
  },
  box(h){ const m = document.getElementById('sg-main'); if(m) m.innerHTML = `<div class="sg-box"><p class="sg-brand">ZAVAPASS · 친구와 함께 면접 연습</p>${h}</div>`; },
  intro(){
    const n = escapeHtml(this.d.name || '친구');
    this.box(`<h2>${n} 님의 면접관이 되어 주세요</h2><p class="sg-p">질문 <b>${(this.d.questions || []).length}개</b>를 차례로 읽어 주고, 답을 들은 뒤 <b>내용·전달·태도</b>를 1~5점으로 매겨 주세요. 한 줄 의견도 남길 수 있어요. 5~10분 걸려요.</p>
      <label class="sg-l">내 이름 (선택)<input id="sg-name" maxlength="20" placeholder="예: 민지"></label>
      <div class="sg-start"><button type="button" class="sg-btn" onclick="StudyGuest.video()">📹 영상으로 함께하기</button><button type="button" class="sg-btn ghost" onclick="StudyGuest.q(0)">같이 있어요 · 영상 없이 시작</button></div>
      <p class="sg-fine">영상으로 하면 ${n} 님 얼굴을 보며 질문할 수 있어요. 카메라·마이크 허용을 눌러 주세요. 같은 방에 있으면 소리가 울리니 영상 없이 시작하세요.</p><p class="sg-fine">로그인 없이 쓸 수 있어요. 남긴 점수는 ${n} 님만 볼 수 있어요.</p>`);
  },
  async video(){
    const nm = document.getElementById('sg-name'); if(nm) this.rater = nm.value.trim();
    const n = escapeHtml(this.d.name || '친구'), ov = document.getElementById('sg-ov'), v = document.getElementById('sg-vid'); if(!v) return this.q(0);
    ov.classList.add('vid'); v.hidden = false;
    v.innerHTML = `<div class="sv-tile"><video id="sg-remote" autoplay playsinline></video><div class="sg-vw" id="sg-vw"><b>${n} 님을 기다리는 중</b><span>${n} 님이 '친구와 함께 연습'에서 <b>📹 영상으로 시작</b>을 누르면 바로 연결돼요. 기다리는 동안 질문을 먼저 봐도 돼요.</span></div><span class="sv-tag">면접자 · ${n}</span></div><div class="sv-tile"><video id="sg-local" autoplay playsinline muted></video><span class="sv-tag">나 (면접관)</span></div><span class="sg-vst" id="sg-vst">카메라 켜는 중…</span>`;
    this.q(0);
    const m = await studyMedia(); const lv = document.getElementById('sg-local');
    if(lv){ if(m.stream) lv.srcObject = m.stream; else lv.hidden = true; }
    if(m.why) showToast(m.why, m.stream ? '' : 'warn');
    this.call = new StudyCall(this.t, 'guest', {
      onRemote: ms=>{ const r = document.getElementById('sg-remote'); if(r && r.srcObject !== ms){ r.srcObject = ms; r.play && r.play().catch(()=>{}); } const w = document.getElementById('sg-vw'); if(w && ms.getVideoTracks().length) w.hidden = true; },
      onState: x=>this.vst(x),
      onMsg: p=>{ if(p.t === 'bye') this.vst('bye'); },
    });
    try{ await this.call.join(m.stream); this.vst('wait'); }catch(e){ this.vst('error', e.message); }
  },
  vst(x, msg){
    const st = document.getElementById('sg-vst'); if(!st) return;
    const L = { wait: ['기다리는 중', ''], connecting: ['연결하는 중…', ''], connected: ['연결됨', 'on'], disconnected: ['잠시 끊겼어요', 'warn'], failed: ['연결 안 됨', 'bad'], bye: ['영상을 껐어요', 'warn'], error: [msg || '연결 오류', 'bad'] }[x] || [x, ''];
    st.textContent = L[0]; st.className = 'sg-vst ' + L[1];
    const w = document.getElementById('sg-vw'), n = escapeHtml(this.d.name || '친구');
    if(x === 'connected') this.sendQ();
    if(x === 'failed' && w){ w.hidden = false; w.innerHTML = `<b>영상 연결이 되지 않았어요</b><span>학교·회사 와이파이에서는 막힐 수 있어요. 휴대폰 데이터(LTE)로 바꾸거나 다른 영상통화를 켜고 진행해 주세요. 점수 매기기는 그대로 돼요.</span><button type="button" class="sg-say" onclick="StudyGuest.call && StudyGuest.call.retry()">다시 연결</button>`; }
    if(x === 'bye' && w){ w.hidden = false; w.innerHTML = `<b>${n} 님이 영상을 껐어요</b><span>점수 매기기는 그대로 이어서 할 수 있어요.</span>`; }
  },
  sendQ(){ const Q = this.d && this.d.questions || []; if(this.call && Q[this.i] != null) this.call.send({ t: 'q', i: this.i, n: Q.length, text: Q[this.i], who: this.rater || '' }); },
  q(i){
    const nm = document.getElementById('sg-name'); if(nm) this.rater = nm.value.trim();
    this.save(); this.i = i; clearInterval(this._tm);
    const Q = this.d.questions || [], r = this.R[i] || {}, esc = escapeHtml;
    const row = (k, l)=>`<div class="sg-rate"><span>${l}</span><div>${[1, 2, 3, 4, 5].map(v=>`<button type="button" class="${r[k] === v ? 'on' : ''}" onclick="StudyGuest.set('${k}',${v},this)">${v}</button>`).join('')}</div></div>`;
    this.box(`<div class="sg-prog">${Q.map((_, j)=>`<i class="${j < i ? 'done' : j === i ? 'on' : ''}"></i>`).join('')}<span>${i + 1} / ${Q.length}</span></div>
      <div class="sg-q"><small>이 질문을 읽어 주세요</small><p>${esc(Q[i])}</p><button type="button" class="sg-say" onclick="StudyGuest.say()">🔊 대신 읽어 주기</button></div>
      <div class="sg-timer" id="sg-timer"><b>0:00</b><span>답한 시간 (1분 안팎이 좋아요)</span></div>
      ${row('content', '내용 <small>질문에 맞게, 구체적으로</small>')}${row('delivery', '전달 <small>목소리·속도·또렷함</small>')}${row('attitude', '태도 <small>눈 맞춤·자세·자신감</small>')}
      <input class="sg-note" id="sg-note" maxlength="120" placeholder="한 줄 의견 (선택) 예: 예시가 구체적이라 좋았어" value="${esc(r.note || '')}">
      <div class="sg-acts">${i ? `<button type="button" class="sg-btn ghost" onclick="StudyGuest.q(${i - 1})">← 이전</button>` : ''}<button type="button" class="sg-btn" onclick="${i < Q.length - 1 ? `StudyGuest.q(${i + 1})` : 'StudyGuest.end()'}">${i < Q.length - 1 ? '다음 질문' : '마치기'}</button></div>`);
    this.sendQ();
    let s = 0; const el = document.getElementById('sg-timer'); this._tm = setInterval(()=>{ s++; if(el && el.isConnected) el.querySelector('b').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; else clearInterval(this._tm); }, 1000);
  },
  say(){ try{ speakQuestion((this.d.questions || [])[this.i], null, { rate: 0.95 }); }catch(_){} },
  set(k, v, btn){ (this.R[this.i] = this.R[this.i] || {})[k] = v; btn.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on', b === btn)); },
  save(){ const n = document.getElementById('sg-note'); if(n && this.R[this.i]) this.R[this.i].note = n.value.trim().slice(0, 120); else if(n){ this.R[this.i] = { note: n.value.trim().slice(0, 120) }; } },
  end(){
    this.save(); clearInterval(this._tm); if(this.call) this.call.send({ t: 'done' });
    this.box(`<h2>마지막으로 한마디</h2><p class="sg-p">전체적으로 좋았던 점이나 고치면 좋을 점을 적어 주세요. (선택)</p><textarea id="sg-cm" rows="4" maxlength="600" placeholder="예: 자기소개가 자연스러웠어. 다만 지원동기는 조금 더 구체적이면 좋겠어."></textarea>
      <div class="sg-acts"><button type="button" class="sg-btn ghost" onclick="StudyGuest.q(${(this.d.questions || []).length - 1})">← 이전</button><button type="button" class="sg-btn" id="sg-send" onclick="StudyGuest.send()">보내기</button></div>`);
  },
  async send(){
    const btn = document.getElementById('sg-send'); if(btn){ btn.disabled = true; btn.textContent = '보내는 중…'; }
    const ratings = this.R.map(r=>({ content: r.content || null, delivery: r.delivery || null, attitude: r.attitude || null, note: r.note || '' }));
    try{ const { data, error } = await sb.rpc('study_submit', { p_token: this.t, p_rater: this.rater || '친구', p_ratings: ratings, p_comment: ((document.getElementById('sg-cm') || {}).value || '').trim() });
      if(error || !data || !data.ok) throw new Error(data && data.error === 'full' ? '이 링크에는 의견을 더 남길 수 없어요 (최대 10번).' : data && data.error === 'expired' ? '링크 기한이 지났어요.' : '보내지 못했어요. 잠시 뒤 다시 눌러 주세요.');
      try{ if(this.call) this.call.close(); }catch(_){} this.call = null; const ov = document.getElementById('sg-ov'), v = document.getElementById('sg-vid'); if(ov) ov.classList.remove('vid'); if(v){ v.hidden = true; v.innerHTML = ''; }
      this.box(`<h2>고마워요! 🙌</h2><p class="sg-p">${escapeHtml(this.d.name || '친구')} 님에게 점수와 의견을 보냈어요. 이 창은 닫아도 돼요.</p>`);
    }catch(e){ if(btn){ btn.disabled = false; btn.textContent = '보내기'; } alert(e.message); }
  },
};
(function(){ try{ const t = new URLSearchParams(location.search).get('study'); if(t && /^[0-9a-f]{16,64}$/.test(t)){ const go = ()=>StudyGuest.start(t); if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else setTimeout(go, 0); } }catch(_){} })();

/* ---------------- 2026-11-10 목표 기관 한 장 요약 (OrgSheet) ----------------
   인재상·면접 전형·후기 숫자·자주 나온 질문·토론 주제·내 지원동기·당일 점검을 한 장에 모아 화면으로 보고 인쇄 */
try{ document.addEventListener('DOMContentLoaded', ()=>{ try{ document.head.insertAdjacentHTML('beforeend', '<style id="os-css">' + OrgSheet.CSS + '</style>'); }catch(_){} }); }catch(_){}
const OrgSheet = {
  async open(tid){
    if(!document.getElementById('os-css')) document.head.insertAdjacentHTML('beforeend', '<style id="os-css">' + this.CSS + '</style>');
    PracticeKit._nextPg = true; const tk = this._tk = (this._tk || 0) + 1;   // 2026-12-09 모으는 사이 닫거나 다른 기관으로 다시 열면 오류가 나거나 앞 기관 내용이 덮어쓰던 것 → 마지막에 연 것만
    PracticeKit.modal(PracticeKit.head('기관 한 장 요약', '기관 정보는 출처와 확인 시점까지 함께 보여 줘요.') + `<div class="pk-b" id="os-b"><div class="pk-wait"><i></i>기관 정보를 모으는 중</div></div><footer class="pk-f" id="os-f"></footer>`, 'wide');
    try{ if(!PracticeKit.plan) await PracticeKit.loadPlan(); }catch(_){}
    const p = PracticeKit.plan || {}; tid = tid || p.company_id || '';
    let orgs = []; try{ orgs = await Debate.loadOrgs(); }catch(_){}
    const b = document.getElementById('os-b'), f = document.getElementById('os-f'); if(tk !== this._tk || !b || !f) return;
    if(!tid){
      b.innerHTML = `<p class="pk-tip">면접 D-day에 기관을 넣으면 그 기관으로 바로 만들어요. 지금은 아래에서 골라 주세요.</p><label class="dbt-sel"><span>기관</span><select id="os-org"><option value="">고르세요</option>${orgs.map(o=>`<option value="${escapeHtml(o.talent_id)}">${escapeHtml(o.name)}</option>`).join('')}</select></label>`;
      f.innerHTML = `<button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button><button type="button" class="pk-btn pri" onclick="OrgSheet.open(document.getElementById('os-org').value)">만들기</button>`; return;
    }
    let pack = null; try{ pack = await CompanyData.pack(tid); }catch(_){}
    let qs = [], topics = [];
    try{ const r1 = await sb.rpc('list_review_questions', { p_talent_id: tid, p_debate: false }); qs = r1.data || []; }catch(_){}
    try{ const r2 = await sb.rpc('list_review_questions', { p_talent_id: tid, p_debate: true }); topics = (r2.data || []).map(r=>String(r.question || '').replace(/^(토론|발표|토의)\s*주제\s*[:：]\s*/, '')); }catch(_){}
    try{ if(!AnswerNote.data) await AnswerNote.load(); }catch(_){}
    if(tk !== this._tk || !b.isConnected) return;
    this.html = this.build(pack, tid, orgs, qs, topics, p);
    b.innerHTML = `<div class="os-doc">${this.html}</div>`;
    f.innerHTML = `<button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button><button type="button" class="pk-btn pri" onclick="OrgSheet.print()">인쇄 · PDF</button>`;
  },
  build(pack, tid, orgs, qs, topics, plan){
    const esc = escapeHtml, f = s=>String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    const t = (pack && pack.talent) || { name: (orgs.find(o=>o.talent_id === tid) || {}).name || '목표 기관' }, pr = (pack && pack.process) || {}, rv = (pack && pack.reviews) || {};
    const kws = (t.keywords || []).length && t.verify_status !== '미확인' ? t.keywords.slice(0, 8).map(f) : [];
    const stages = pr.stages && pr.provide_level !== '미제공' ? f(pr.stages).split(/\s*→\s*/).filter(Boolean) : [];
    const fm = (rv.formats || []).filter(([k])=>!/서류|필기|인\/적성|인적성|기타/.test(k)).slice(0, 3).map(([k])=>k);
    const byType = {}; qs.forEach(r=>{ (byType[r.qtype || '기타'] = byType[r.qtype || '기타'] || []).push(r.question); });
    const top = Object.entries(byType).sort((a, b)=>b[1].length - a[1].length).filter(([k])=>!/영어|마무리/.test(k)).slice(0, 5).map(([k, L])=>({ k, q: L[0], n: L.length }));
    const often = (rv.often || []).slice(0, 3).map(f);
    const motive = AnswerNote.data && AnswerNote.cur('motive'), intro = AnswerNote.data && AnswerNote.cur('intro');
    const dd = plan && plan.company_id === tid && plan.target_date ? plan.target_date.replace(/-/g, '.') : '';
    const checks = (typeof PK_CHECK !== 'undefined' ? PK_CHECK : []).slice(0, 6).map(x=>x[1]);
    return `<header class="os-h"><div><small>목표 기관 한 장 요약${dd ? ` · 면접 ${esc(dd)}` : ''}</small><h2>${esc(t.name)}</h2>${t.category ? `<span>${esc(t.category)}</span>` : ''}</div></header>
      <section><h3>인재상</h3>${kws.length ? `<p class="os-kw">${kws.map(k=>`<i>${esc(k)}</i>`).join('')}</p>` : '<p class="os-dim">공식 인재상 자료가 없어요. 공공기관 공통 가치(공정·책임·소통)로 준비하세요.</p>'}${t.summary && kws.length ? `<p class="os-dim">${esc(f(t.summary))}</p>` : ''}</section>
      <section><h3>면접 전형</h3>${stages.length ? `<p>${stages.map(esc).join(' → ')}</p>` : '<p class="os-dim">공식 전형 정보가 없어요.</p>'}${(pr.interview_types || []).length ? `<p class="os-dim">면접 유형: ${pr.interview_types.map(esc).join(' · ')}</p>` : ''}
        ${rv.reviews >= 3 ? `<p class="os-dim">참고${fm.length ? ` · 주된 면접 ${fm.map(esc).join('·')}` : ''}${(rv.difficulty || [])[0] ? ` · 난이도 '${esc(rv.difficulty[0][0])}'가 가장 많음` : ''}${rv.announce_days != null ? ` · 결과 발표 보통 ${rv.announce_days}일 뒤` : ''}</p>` : ''}</section>
      <section><h3>자주 나오는 예상 질문 ${top.length ? `TOP ${top.length}` : ''}</h3>${top.length ? `<ol class="os-q">${top.map(x=>`<li><span>${esc(x.k)}</span>${esc(x.q)}</li>`).join('')}</ol>` : often.length ? `<ol class="os-q">${often.map(q=>`<li>${esc(q)}</li>`).join('')}</ol>` : '<p class="os-dim">예상 질문이 없어요.</p>'}</section>
      ${topics.length ? `<section><h3>토론·발표 주제 예시</h3><ul class="os-t">${topics.slice(0, 3).map(q=>`<li>${esc(q)}</li>`).join('')}</ul></section>` : ''}
      <section><h3>내 답 핵심</h3>${motive ? `<p><b>지원동기</b> ${esc(motive.a.slice(0, 220))}${motive.a.length > 220 ? '…' : ''}</p>` : '<p class="os-dim">답변 노트에 지원동기가 없어요. 10분 마무리로 먼저 말해 보세요.</p>'}${intro ? `<p><b>1분 자기소개 핵심 문장</b> ${esc((()=>{ const S = intro.a.split(/([.!?。])\s+/).reduce((acc, x, i, arr)=>{ if(i % 2 === 0) acc.push(x + (arr[i + 1] || '')); return acc; }, []).map(x=>x.trim()).filter(Boolean); const first = S.find(x=>x.length >= 15 && !/^안녕하(세요|십니까)/.test(x)) || S[0] || intro.a; return first.slice(0, 140); })())}</p>` : ''}</section>
      ${checks.length ? `<section><h3>당일 점검</h3><ul class="os-c">${checks.map(c=>`<li>☐ ${esc(c)}</li>`).join('')}</ul></section>` : ''}
      <p class="os-fine">인재상·전형은 공개 자료, 예상 질문과 숫자는 연습용 참고 정보예요. 최신 채용 공고도 함께 확인하세요.</p>`;
  },
  print(){
    if(!this.html) return; const w = window.open('', '_blank'); if(!w) return showToast('팝업이 막혀 있어요. 주소창 오른쪽에서 팝업을 허용한 뒤 다시 눌러 주세요.', 'warn');
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>목표 기관 한 장 요약</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"><style>body{font-family:Pretendard,system-ui,sans-serif;color:#1c1c1e;margin:0;padding:18px;font-size:12.5px;line-height:1.6;} ${OrgSheet.CSS} @page{size:A4;margin:12mm;}</style><\/head><body><div class="os-doc">${this.html}</div><script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script><\/body><\/html>`);
    w.document.close();
  },
  CSS: `.os-doc{-webkit-print-color-adjust:exact;print-color-adjust:exact;} .os-doc section{border-top:1px solid #e6e3dd;padding:10px 0;break-inside:avoid;} .os-doc h3{margin:0 0 4px;font-size:13px;color:#c8441c;} .os-doc p{margin:2px 0;} .os-h h2{margin:2px 0 0;font-size:20px;} .os-h small{color:#8a8a90;font-weight:700;} .os-h span{font-size:12px;color:#6b6b72;}
    .os-kw i{display:inline-block;font-style:normal;background:#FBEDE7;color:#a8381a;border-radius:999px;padding:1px 9px;margin:2px 4px 2px 0;font-weight:700;font-size:12px;} .os-dim{color:#6b6b72;font-size:12.5px;}
    .os-q,.os-t{margin:4px 0 0;padding-left:20px;} .os-q li span{display:inline-block;font-size:11px;font-weight:700;color:#2f5bd3;background:#EEF3FF;border-radius:999px;padding:0 7px;margin-right:6px;} .os-c{list-style:none;margin:4px 0 0;padding:0;columns:2;} .os-fine{color:#8a8a90;font-size:11px;margin-top:8px;}`,
};
/* 2026-11-10 토론 연습 목소리: 브라우저 한국어 목소리로 사람마다 높낮이·빠르기를 달리해 읽어 줌 (무료, 서버 안 씀) */
const DebateVoice = {
  P: { '진행자':['female', 1.0, 1.05], '면접관':['male', 0.96, 0.95], '상대 토론자':['male', 1.0, 0.88], '지원자 A':['male', 1.0, 1.0], '지원자 B':['female', 1.02, 1.12], '지원자 C':['male', 0.95, 0.82] },
  ga(w){ const c = String(w || '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '이' : '가'; },
  speak(text, who, onDone){
    const [g, rate, pitch] = this.P[who] || ['female', 1, 1];
    let voice = null; try{ voice = IvVoice.browserVoice(g); }catch(_){}
    try{ speakQuestion(text, onDone, { rate: 0.98 * rate, pitch, voice }); }catch(_){ if(onDone) onDone(); }
  },
  stop(){ try{ if('speechSynthesis' in window) window.speechSynthesis.cancel(); }catch(_){} },
};
/* ---------------- 2026-11-09e 토론·PT 면접 연습 (Debate) ----------------
   지역 기관 면접 후기에서 다시 쓴 토론·발표 주제(list_review_questions p_debate=true)로
   ① 주제 고르기 → ② 준비 1분(메모) → ③ 1차 발언 → ④ AI 반론(토론)·면접관 질문(발표) → ⑤ 2차 발언 → ⑥ 피드백(주장·근거·대응·태도)
   AI: debate-coach 서버 함수. 기록: debate_practice (본인만). 말하기는 연습 도구의 녹음 칸(PracticeKit.mic)을 그대로 씀 */
const Debate = {
  orgs: null, topics: null, s: null, _t: null,
  AX: { claim:'주장', evidence:'근거', response:'반론 대응', attitude:'태도' },
  async loadOrgs(){ if(this.orgs) return this.orgs; const { data, error } = await sb.rpc('list_review_orgs'); if(error) throw error; return (this.orgs = data || []); },
  async loadTopics(){
    if(this.topics) return this.topics;
    const { data, error } = await sb.rpc('list_review_questions', { p_talent_id: null, p_debate: true }); if(error) throw error;
    return (this.topics = (data || []).map(r=>{ const raw = String(r.question || ''); return { id: r.id, tid: r.talent_id, org: r.company, pt: /^발표/.test(raw) || /발표해\s?주세요|발표하세요|프레젠테이션|PT\s?(면접|주제)/.test(raw), q: raw.replace(/^(토론|발표|토의)\s*주제\s*[:：]\s*/, '').trim() }; }));
  },
  renderHome(){
    const box = document.getElementById('dbt-card'); if(!box) return;
    box.innerHTML = `<div class="d3-panel-head"><h3 class="d3-panel-title">토론·토의·발표 면접 연습</h3></div>
      <p class="hx-lead">공공기관 면접에 자주 나오는 토론·토의·발표 면접을 연습해요. 예상 주제로 <b>준비 → 말하기 → AI 반론·다른 지원자 의견 → 다시 말하기 → 피드백</b> 순서예요.</p>
      <div class="hx-acts"><button type="button" class="d3-btn d3-btn-primary" onclick="navGo('debate')">토론 연습 시작하기</button></div><p class="hx-last" id="dbt-last"></p>`;
    this.loadLast();
  },
  async loadLast(){ try{ const { data } = await sb.from('debate_practice').select('topic,score,kind,created_at').order('created_at', { ascending:false }).limit(1); const el = document.getElementById('dbt-last');
    if(el && data && data[0]) el.textContent = `최근 연습 ${data[0].score != null ? data[0].score + '점' : ''} · ${String(data[0].topic).slice(0, 34)}${String(data[0].topic).length > 34 ? '…' : ''}`; }catch(_){} },
  el(id){ return document.querySelector((this.page ? '#d3-debate ' : '#pk-modal ') + '#' + id); },   // 화면·작은 창 둘 다 같은 이름을 쓰므로 지금 쓰는 쪽만
  body(html){ const b = this.el('dbt-b'); if(b){ b.innerHTML = html; b.scrollTop = 0; } if(this.page){ const sc = document.querySelector('#d3-debate .dbm-scroll'); if(sc) sc.scrollTop = 0; } return b; },
  stopTimer(){ if(this._t){ clearInterval(this._t); this._t = null; } this._rseq = (this._rseq || 0) + 1; try{ DebateVoice.stop(); }catch(_){} },   // 2026-11-10 읽어 주던 목소리도 멈춤
  page: false,
  /* 2026-11-09f 기관 카드 등에서 부르면 토론 연습 화면으로 (면접 중에는 예전처럼 작은 창으로) */
  open(tid){
    const act = document.querySelector('.screen.active');
    if(act && act.id === 'screen-interview') return this.openModal(tid);
    openDebateScreen(tid);
  },
  async openPage(tid){
    this.stopTimer(); this.page = true;
    this.renderHist();
    if(this.s && !tid && this.topics){ this.pickView(); return; }   // 다시 들어오면 고르던 화면 그대로
    this.body('<div class="pk-wait"><i></i>주제를 불러오고 있어요</div>'); this.foot('');
    try{ await Promise.all([this.loadOrgs(), this.loadTopics()]); }catch(e){ this.body(`<p class="pk-tip">주제를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요. ${escapeHtml(friendlyErr(e))}</p>`); return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    this.s = { tid: tid || '', kind: 'debate', seed: Math.random(), real: this.realPref() };
    this.pickView();
  },
  realPref(){ try{ return localStorage.getItem('zp_dbt_real') !== '0'; }catch(_){ return true; } },
  _stepK: 'pick',
  step(k){ if(!this.page) return; this._stepK = k; this.paintSteps(); },
  stepNames(){ this.paintSteps(); },
  paintSteps(){   // 2026-11-09m 면접 준비 창과 같은 모양의 단계 표시
    const box = document.getElementById('dbp-steps'); if(!box) return;
    const K = (this.s && this.K[this.s.kind]) || this.K.debate, p = this.s ? this.prepSec() : 60;
    const L = [['pick', '주제 고르기'], ['prep', `준비 ${p / 60}분`], ['s1', K.s1], ['s2', K.s2], ['fb', '피드백']], cur = L.findIndex(x=>x[0] === this._stepK);
    box.innerHTML = L.map(([k, t], i)=>`<li class="${i < cur ? 'done' : i === cur ? 'on' : ''}"${i === cur ? ' aria-current="step"' : ''}>${t}</li>`).join('');
    { const m = document.getElementById('dbp-steps-m'); if(m) m.innerHTML = L.map(([k, t], i)=>`<li class="${i < cur ? 'done' : i === cur ? 'on' : ''}"><em>${i + 1}</em>${t}</li>`).join(''); }
  },
  closeBtn(){ return this.page ? '' : '<button type="button" class="pk-btn ghost" onclick="Debate.close()">닫기</button>'; },
  hist: [],
  async renderHist(){
    const box = document.getElementById('dbt-hist'); if(!box) return;
    try{
      const { data, error } = await sb.from('debate_practice').select('id,org,kind,topic,score,feedback,rounds,created_at').order('created_at', { ascending:false }).limit(20); if(error) throw error;
      this.hist = data || [];
      if(!this.hist.length){ box.innerHTML = '<p class="dbp-empty">아직 토론 연습 기록이 없어요.<br>주제를 하나 골라 첫 연습을 해 보세요.</p>'; return; }
      box.innerHTML = `<ul class="dbp-hist">${this.hist.map((r, i)=>{ const d = new Date(r.created_at); return `<li><button type="button" onclick="Debate.showHist(${i})"><b class="dbp-sc">${r.score != null ? r.score : '-'}<small>점</small></b><span class="dbp-ht"><em>${(this.K[r.kind] || this.K.debate).name} · ${escapeHtml(r.org || '')} · ${d.getMonth() + 1}/${d.getDate()}</em>${escapeHtml(r.topic || '')}</span></button></li>`; }).join('')}</ul>`;
    }catch(e){ box.innerHTML = '<p class="hx-fine">기록을 불러오지 못했어요.</p>'; }
  },
  showHist(i){
    const r = this.hist[i]; if(!r) return; this.stopTimer(); PracticeKit.stopMic();
    const t = (this.topics || []).find(x=>x.q === r.topic) || { id: '', tid: '', org: r.org || '', q: r.topic || '' };
    this.s = Object.assign(this.s || { seed: Math.random(), tid: '' }, { kind: this.K[r.kind] ? r.kind : 'debate', topic: t, rounds: Array.isArray(r.rounds) ? r.rounds : [], memo: '' });
    this.result(r.feedback || {}, { old: r.created_at });
  },
  async openModal(tid){
    this.stopTimer(); this.page = false; const pb = document.querySelector('#d3-debate #dbt-b'); if(pb) pb.innerHTML = '';
    PracticeKit.modal(PracticeKit.head('토론·PT 면접 연습', '주제 고르기') + `<div class="pk-b" id="dbt-b"><div class="pk-wait"><i></i>주제를 불러오고 있어요</div></div><footer class="pk-f" id="dbt-f"><button type="button" class="pk-btn ghost" onclick="Debate.close()">닫기</button></footer>`, 'wide');
    try{ await Promise.all([this.loadOrgs(), this.loadTopics()]); }catch(e){ this.body(`<p class="pk-tip">주제를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요. ${escapeHtml(friendlyErr(e))}</p>`); return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    this.s = { tid: tid || '', kind: 'debate', seed: Math.random(), real: this.realPref() };
    this.pickView();
  },
  close(){ this.stopTimer(); if(this.page){ PracticeKit.stopMic(); this.pickView(); return; } PracticeKit.close(); },
  title(t){ const h = this.page ? document.getElementById('dbt-ptitle') : document.querySelector('#pk-modal .pk-h h3'); if(h) h.textContent = t; },
  foot(html){ const f = this.el('dbt-f'); if(f) f.innerHTML = html; },
  /* 2026-11-09f 방식 3가지: 토론(찬반) · 토의(AI가 다른 지원자 3명, 함께 해결책) · 발표(PT) / 준비 시간 고르기 */
  K: {
    debate: { name:'토론', s1:'내 입장 말하기', s2:'반론에 답하기', prep:60 },
    group:  { name:'토의', s1:'내 의견 말하기', s2:'의견 모으기', prep:60 },
    pt:     { name:'발표', s1:'발표하기', s2:'질문에 답하기', prep:300 },
  },
  kn(){ return (this.K[this.s && this.s.kind] || this.K.debate).name; },
  axLabel(k, kind){ return ({ claim: kind === 'group' ? '의견 제시' : '주장', evidence:'근거', response: kind === 'pt' ? '질문 대응' : '반론 대응', listening: kind === 'group' ? '경청' : '경청·인정', coordination:'의견 조율', attitude:'태도' })[k] || k; },
  prepSec(){ const s = this.s; return s.prep || this.K[s.kind].prep; },
  fmt(sec){ sec = Math.max(0, sec); return sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : String(sec); },
  pickView(){
    this.stopTimer(); try{ PracticeKit.stopMic(); }catch(_){} this.title('주제 고르기');   // 2026-12-09 '그만하고 주제 고르기'를 누르면 마이크도 끔 this.stepNames(); this.step('pick');
    const s = this.s, withT = (this.orgs || []).filter(o=>o.topics > 0), me = (this.orgs || []).find(o=>o.talent_id === s.tid);
    const mine = this.topics.filter(t=>t.tid === s.tid);
    let pool = (mine.length ? mine : this.topics).slice();
    if(s.kind !== 'pt' && pool.some(t=>!t.pt)) pool = pool.filter(t=>!t.pt);   // 토론·토의를 고르면 발표 주제는 빼고
    const x = Math.floor(s.seed * 1e9) >>> 0, hk = id=>{ let v = x ^ 2166136261; const t = String(id); for(let i = 0; i < t.length; i++){ v ^= t.charCodeAt(i); v = Math.imul(v, 16777619) >>> 0; } v ^= v >>> 15; return Math.imul(v, 2246822519) >>> 0; };   // 2026-11-13g 주제 번호 전체로 섞음 (예전엔 마지막 글자 하나로만 섞어 같은 묶음이 되풀이됨)
    pool.sort((a, b)=>(s.kind === 'pt' ? (b.pt - a.pt) : 0) || (hk(a.id) - hk(b.id)));   // 발표를 고르면 발표 주제 먼저
    const list = pool.slice(0, 8);
    const note = s.tid && !mine.length ? `<p class="dbt-note">${me && me.grp === '병원' ? `${escapeHtml(me.name)} 등 병원 면접에는 토론·발표 주제가 거의 없어요. 병원은 인성·직무 면접 위주라, 이 연습은 공공기관을 준비할 때 더 도움이 돼요. 아래는 공공기관 주제예요.` : `${escapeHtml(me ? me.name : '고른 기관')}은 토론·발표 주제 후기가 아직 없어서, 다른 공공기관 주제를 보여 드려요.`}</p>` : '';
    const how = {
      debate: '<b>토론</b> — 입장(찬성·반대)을 정하고 <b>입장 → 이유 두 가지 → 예시</b> 순서로 1분 안팎 말해요. 끝나면 AI가 반대 입장에서 반론을 해요.',
      group: '<b>토의</b> — 다른 지원자 3명(AI)과 함께 <b>해결 방안을 하나로 정하는</b> 면접이에요. 다른 사람 의견을 짚으며 내 의견을 말하고, 마지막에 의견을 모아 정리해요. 이기는 것보다 <b>잘 듣고 잘 모으는 것</b>이 점수예요.',
      pt: '<b>발표(PT)</b> — 준비한 뒤 <b>문제 → 원인 → 해결 방안 → 기대 효과</b> 순서로 2분 안팎 말해요. 끝나면 면접관이 질문 하나를 해요. 실제 발표 면접은 준비 시간이 10~30분인 곳이 많아요.',
    }[s.kind];
    const prep = this.prepSec();
    this.body(`<div class="dbt-ctl">
        <div class="dbt-kind" role="radiogroup" aria-label="면접 방식">${['debate', 'group', 'pt'].map(k=>`<button type="button" role="radio" aria-checked="${s.kind === k}" class="${s.kind === k ? 'on' : ''}" onclick="Debate.setKind('${k}')">${k === 'group' ? '토의 <small>여럿이</small>' : k === 'pt' ? '발표(PT)' : '토론 <small>찬반</small>'}</button>`).join('')}</div>
        <div class="dbt-sels">
          <label class="dbt-sel"><span>기관</span><select id="dbt-org"><option value="">전체 기관 (${this.topics.length}개 주제)</option>${withT.map(o=>`<option value="${escapeHtml(o.talent_id)}"${o.talent_id === s.tid ? ' selected' : ''}>${escapeHtml(o.name)} (${o.topics})</option>`).join('')}${me && !me.topics ? `<option value="${escapeHtml(me.talent_id)}" selected>${escapeHtml(me.name)}</option>` : ''}</select></label>
          <label class="dbt-sel"><span>준비 시간</span><select id="dbt-prep">${[60, 180, 300, 600].map(v=>`<option value="${v}"${v === prep ? ' selected' : ''}>${v / 60}분</option>`).join('')}</select></label>
        </div>
      </div>
      <label class="dbt-real"><input type="checkbox" id="dbt-real"${s.real !== false ? ' checked' : ''}><span><b>실전처럼 연습</b><small>진행자·상대 발언을 목소리로 읽어 주고, 말할 시간을 정해 둬요 (${s.kind === 'pt' ? '발표 2분 · 답변 1분' : '발언마다 1분'}). 시간이 끝나면 자동으로 넘어가요.</small></span></label>
      <p class="dbt-how">${how}</p>
      ${note}${this.topics.length ? '' : `<p class="dbt-note dbt-empty">아직 토론·발표 주제가 준비되지 않았어요. 주제가 들어오면 여기에서 고를 수 있어요.</p>`}${''/* 2026-12-07 주제가 0개면 빈 목록만 보여 고장 난 것처럼 보이던 것: 안내 글을 띄움 */}
      <ul class="dbt-list">${list.map(t=>`<li><button type="button" onclick="Debate.prep('${t.id}')"><span class="dbt-org">${escapeHtml(t.org)}</span><span class="dbt-q">${escapeHtml(t.q)}</span><i aria-hidden="true">›</i></button></li>`).join('')}</ul>`);
    this.foot(`${this.closeBtn()}<button type="button" class="pk-btn" onclick="Debate.shuffle()">↻ 다른 주제 보기</button>`);
    const sel = document.getElementById('dbt-org'); if(sel) sel.onchange = ()=>{ this.s.tid = sel.value; this.s.seed = Math.random(); this.pickView(); };
    const ps = document.getElementById('dbt-prep'); if(ps) ps.onchange = ()=>{ this.s.prep = +ps.value; this.stepNames(); };
    const rl = document.getElementById('dbt-real'); if(rl) rl.onchange = ()=>{ this.s.real = rl.checked; try{ localStorage.setItem('zp_dbt_real', rl.checked ? '1' : '0'); }catch(_){} };
  },
  setKind(k){ this.s.kind = k; this.pickView(); },
  shuffle(){ this.s.seed = Math.random(); this.pickView(); },
  prep(id){
    const t = this.topics.find(x=>x.id === id); if(!t) return;
    Object.assign(this.s, { topic: t, rounds: [], memo: '', noAi: false }); if(t.pt) this.s.kind = 'pt';
    const k = this.s.kind, total = this.prepSec(); this.title(this.kn() + ' 준비'); this.stepNames(); this.step('prep');
    const memo = {
      debate: ['메모에 <b>입장(찬성/반대) · 이유 1 · 이유 2 · 예시</b>를 한 줄씩 적어 보세요.', '입장:\n이유 1:\n이유 2:\n예시:'],
      group: ['메모에 <b>내 의견 · 이유 · 다른 사람이 낼 만한 의견 · 합칠 수 있는 점</b>을 적어 보세요.', '내 의견:\n이유:\n예상되는 다른 의견:\n합칠 수 있는 점:'],
      pt: ['메모에 <b>문제 · 원인 · 해결 방안 · 기대 효과</b>를 한 줄씩 적어 보세요.', '문제:\n원인:\n해결 방안:\n기대 효과:'],
    }[k];
    this.body(`<div class="dbt-topic"><small>${escapeHtml(t.org)} · ${this.kn()} 주제</small><p>${escapeHtml(t.q)}</p></div>
      <div class="dbt-timer" aria-live="polite"><b id="dbt-sec">${this.fmt(total)}</b><span>${total >= 60 ? '' : '초 '}남았어요</span><i><em id="dbt-bar"></em></i></div>
      <p class="pk-tip">${memo[0]} 준비가 끝나면 바로 말해도 돼요.</p>
      <textarea id="dbt-memo" rows="5" placeholder="${memo[1]}"></textarea>`);
    this.foot(`<button type="button" class="pk-btn ghost" onclick="Debate.pickView()">← 주제 다시 고르기</button><button type="button" class="pk-btn pri" onclick="Debate.speak(1)">준비 끝, ${k === 'group' ? '토의 시작' : '말하기'}</button>`);
    let left = total; const sec = document.getElementById('dbt-sec'), bar = document.getElementById('dbt-bar'), unit = sec.nextElementSibling;
    this.stopTimer(); this._t = setInterval(()=>{ if(!document.getElementById('dbt-sec')){ this.stopTimer(); return; } left--; sec.textContent = this.fmt(left); unit.textContent = left >= 60 ? '남았어요' : '초 남았어요'; bar.style.width = (100 - left / total * 100) + '%'; if(left <= 0){ this.stopTimer(); this.speak(1); } }, 1000);
  },
  async speak(round){
    this.stopTimer();
    const m = document.getElementById('dbt-memo'); if(m) this.s.memo = m.value;
    const s = this.s, k = s.kind, pt = k === 'pt', grp = k === 'group';
    this.title(round === 1 ? this.K[k].s1 : this.K[k].s2); this.step(round === 1 ? 's1' : 's2');
    const topicBox = `<div class="dbt-topic sm"><small>${escapeHtml(s.topic.org)} · ${this.kn()} 주제</small><p>${escapeHtml(s.topic.q)}</p></div>`;
    if(grp && round === 1 && !s.rounds.some(r=>r.role === 'ai')){   // 토의: 다른 지원자 3명이 먼저 의견을 냄
      this.body(`${topicBox}<div class="pk-wait"><i></i>다른 지원자들이 첫 의견을 말하고 있어요</div>`); this.foot(`<button type="button" class="pk-btn ghost" onclick="Debate.pickView()">그만하고 주제 고르기</button>`);
      const my0 = this._rseq;
      try{
        const d = await this.ask('open'); if(this.s !== s || s.rounds.length || my0 !== this._rseq) return;   // 2026-12-09 기다리는 사이 '그만하고 주제 고르기'를 누르면 주제 목록 위에 버린 주제가 다시 뜨던 것   // 2026-12-08 AI가 없거나 꺼져도 기기 안 예시 의견으로 이어 감
        (d.members || []).forEach(x=>s.rounds.push({ role: 'ai', who: x.who, view: x.view, text: x.text, local: !!d.local || undefined }));
      }catch(e){ if(this.s !== s || my0 !== this._rseq) return; this.body(`${topicBox}<p class="pk-err">AI가 답하지 못했어요. ${escapeHtml(errText(e))}</p>`); this.foot(`<button type="button" class="pk-btn ghost" onclick="Debate.pickView()">주제 고르기</button><button type="button" class="pk-btn pri" onclick="Debate.speak(1)">다시 시도</button>`); return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    }
    const lastMe = s.rounds.map(r=>r.role).lastIndexOf('me'), ais = s.rounds.slice(lastMe + 1).filter(r=>r.role === 'ai');
    const aiHtml = !ais.length ? '' : grp
      ? `<div class="dbt-grp"><b class="dbt-grp-h">${round === 1 ? '다른 지원자들의 첫 의견' : '이어진 의견'}</b>${ais.map((r, i)=>`<div class="dbt-mem" data-i="${i}"><span class="dbt-av" data-w="${escapeHtml((r.who || '').slice(-1))}">${escapeHtml((r.who || '').slice(-1))}</span><div><b>${escapeHtml(r.who || '다른 지원자')}${r.view ? ` <small>${escapeHtml(r.view)}</small>` : ''}</b><p>${escapeHtml(r.text)}</p></div></div>`).join('')}</div>`
      : `<div class="dbt-ai" data-i="0"><b>${pt ? '면접관 질문' : ais[ais.length - 1].local ? '예상 반론' : 'AI 반론'}</b><p>${escapeHtml(ais[ais.length - 1].text)}</p></div>`;
    const tip = round === 1
      ? { debate:'입장을 먼저 밝히고 1분 안팎으로 말해 보세요.', group:'다른 지원자 의견 하나를 짚고(예: "A님 말씀처럼…"), 내 의견과 이유를 1분 안팎으로 말해 보세요.', pt:'실제 발표처럼 2분 안팎으로 말해 보세요.' }[k]
      : { debate:'반론을 한 번 요약해 받고, 인정할 부분은 인정한 뒤 근거를 들어 다시 말해 보세요.', group:'나온 의견들의 공통점을 찾아 정리하고, 모두 받아들일 수 있는 방안을 제안해 보세요. (예: "정리하면 세 분 모두 …에는 동의하시니, …부터 하면 어떨까요?")', pt:'질문의 핵심에 먼저 답하고, 보완책을 덧붙여 보세요.' }[k];
    this.body(`${topicBox}
      ${s.memo.trim() ? `<details class="dbt-memo-v"><summary>내 메모 보기</summary><p>${escapeHtml(s.memo)}</p></details>` : ''}
      ${aiHtml}
      ${s.real ? '<div class="dbt-live" id="dbt-live" aria-live="polite"></div>' : ''}
      <p class="pk-tip">${tip} 말로 하거나 직접 써도 돼요.</p>
      <textarea id="pk-ans" rows="7" placeholder="여기에 쓰거나, 아래 '말로 답하기'를 누르세요"></textarea>
      <div class="pk-row"><button type="button" class="pk-btn" id="pk-mic" onclick="PracticeKit.mic()">🎙 말로 답하기</button><span class="pk-mut" id="pk-mic-st"></span><span class="pk-cnt" id="pk-cnt">0자</span></div>`);
    const next = round === 1 ? { debate:'다 말했어요, 반론 듣기', group:'다 말했어요, 다음 의견 듣기', pt:'발표 끝, 질문 받기' }[k] : '다 말했어요, 피드백 받기';
    this.foot(`<button type="button" class="pk-btn ghost" onclick="Debate.pickView()">그만하고 주제 고르기</button><button type="button" class="pk-btn pri" id="dbt-next" onclick="Debate.submit(${round})">${next}</button>`);
    const ta = document.getElementById('pk-ans'), cnt = document.getElementById('pk-cnt'); ta.oninput = ()=>{ cnt.textContent = ta.value.replace(/\s/g, '').length + '자'; }; ta.focus();
    if(s.real) this.realFlow(round, ais);
  },
  /* 2026-11-10 실전처럼: 진행자·상대 발언을 목소리로 읽고 → 말할 시간 카운트다운 (끝나면 자동으로 보냄) */
  LIMIT: { debate:[60, 60], group:[60, 60], pt:[120, 60] },
  realFlow(round, ais){
    const s = this.s, k = s.kind, my = this._rseq, q = [], sec = this.LIMIT[k][round - 1];
    if(round === 1){
      const what = { debate:'토론', group:'토의', pt:'발표' }[k];
      q.push({ who:'진행자', text: `${what} 주제는 ${s.topic.q.replace(/[.?]$/, '')}입니다. ${k === 'pt' ? '발표를 시작해 주세요.' : k === 'group' ? '다른 지원자 의견을 먼저 들어 보시고, 이어서 말씀해 주세요.' : '입장을 먼저 밝히고 말씀해 주세요.'}` });
    }
    ais.forEach((r, i)=>q.push({ who: r.who || (k === 'pt' ? '면접관' : '상대 토론자'), text: r.text, i }));
    const live = document.getElementById('dbt-live'); if(!live) return this.realTimer(round, sec);
    const mark = i=>document.querySelectorAll('#d3-debate [data-i]').forEach(el=>el.classList.toggle('speaking', +el.dataset.i === i));
    const play = j=>{
      if(my !== this._rseq) return;
      if(j >= q.length) return this.realTimer(round, sec);
      const it = q[j]; mark(it.i == null ? -1 : it.i);
      live.className = 'dbt-live talk';
      live.innerHTML = `<span class="dbt-wave" aria-hidden="true"><i></i><i></i><i></i></span><span><b>${escapeHtml(it.who)}</b>${DebateVoice.ga(it.who)} 말하고 있어요</span><button type="button" class="pk-btn sm" id="dbt-skip">건너뛰고 바로 말하기</button>`;
      document.getElementById('dbt-skip').onclick = ()=>{ this._rseq++; DebateVoice.stop(); this.realTimer(round, sec); };
      DebateVoice.speak(it.text, it.who, ()=>{ if(my === this._rseq) setTimeout(()=>play(j + 1), 350); });
    };
    play(0);
  },
  realTimer(round, sec){   // 건너뛰기에서 부르는 같은 카운트다운
    const live = document.getElementById('dbt-live'); if(!live) return;
    const my = this._rseq;
    document.querySelectorAll('#d3-debate [data-i]').forEach(el=>el.classList.remove('speaking'));
    let left = sec;
    const draw = ()=>{ live.className = 'dbt-live tm' + (left <= 10 ? ' warn' : ''); live.innerHTML = `<b>${this.fmt(left)}</b><span>${left > 0 ? '말할 시간이 남았어요' : '시간이 끝났어요'}</span><i><em style="width:${100 - left / sec * 100}%"></em></i>`; };
    draw();
    if(StenoListener.supported() && !PracticeKit._mic) try{ PracticeKit.mic(); }catch(_){}
    if(this._t) clearInterval(this._t);
    this._t = setInterval(()=>{
      if(my !== this._rseq || !document.getElementById('dbt-live')){ clearInterval(this._t); this._t = null; return; }
      left--; draw();
      if(left <= 0){
        this.stopTimer(); PracticeKit.stopMic();
        const ta = document.getElementById('pk-ans');
        setTimeout(()=>{ if(my !== this._rseq || this._sub || !ta || !ta.isConnected) return;   // 2026-12-09 그 0.9초 안에 학생이 직접 보냈으면 다시 보내지 않음 — 같은 답이 두 번 가고 AI·기록도 두 번이던 것
          if(ta.value.trim().length >= 15) this.submit(round); else showToast('시간이 끝났어요. 한두 문장이라도 적거나 말한 뒤 보내 주세요.'); }, 900);
      }
    }, 1000);
  },
  /* 2026-12-08 클론2처럼 debate-coach가 없거나 AI가 꺼져 있으면 첫 답에서 "AI가 답하지 못했어요"로 막히던 것:
     AI를 먼저 해 보고, 꺼져 있거나 실패하면 기기 안 기본 점검(DebateLocal)으로 이어 감. 한 번 실패하면 그 주제 동안은 다시 기다리지 않음 */
  async ask(action){
    const s = this.s; let on = false;
    try{ on = await PracticeKit.aiOn(); }catch(_){}
    if(on && !s.noAi){ try{ return await this.call(action); }catch(e){ console.warn('[토론 AI → 기본 점검]', e && e.message); s.noAi = true; if(/횟수를 다 썼어요/.test((e && e.message) || '')) showToast('오늘 AI 연습 횟수를 다 써서 기본 점검으로 이어 가요'); } }
    return DebateLocal.run(action, s);
  },
  async call(action){
    const s = this.s;
    const call = sb.functions.invoke('debate-coach', { body: { action, kind: s.kind, org: s.topic.org, topic: s.topic.q, rounds: s.rounds.map(r=>({ role: r.role, who: r.who, text: r.text })) } });
    const { data, error } = await Promise.race([call, new Promise((_, rej)=>setTimeout(()=>rej(new Error('AI 응답이 늦어요. 잠시 뒤 다시 눌러 주세요.')), 60000))]);
    if(error){ let msg = error.message || ''; try{ const j = await error.context.json(); if(j && j.error === 'limit') msg = '오늘 쓸 수 있는 AI 연습 횟수를 다 썼어요. 내일 다시 해 주세요.'; else if(j && j.message) msg = j.message; }catch(_){} throw new Error(msg || 'AI가 답하지 못했어요'); }
    if(!data || data.error) throw new Error((data && (data.message || data.error)) || 'AI가 답하지 못했어요');
    return data;
  },
  async submit(round){
    const ta = document.getElementById('pk-ans'), btn = document.getElementById('dbt-next'); if(!ta) return;
    const text = ta.value.trim(); if(text.length < 15) return showToast('조금 더 말해 주세요 (15자 이상)');
    if(this._sub) return; this._sub = true;   // 2026-12-09 보내는 중이면 다시 보내지 않음 (시간 끝 자동 보내기와 겹치던 것)
    this.stopTimer(); PracticeKit.stopMic(); btn.disabled = true; btn.textContent = round === 1 ? '듣고 있어요…' : '피드백을 만드는 중…';
    const my = this._rseq;   // 2026-12-09 AI 답을 기다리는 사이 화면을 닫거나 주제 고르기로 가면(_rseq가 오름) 늦게 온 답으로 화면을 그리거나 반론을 읽고 마이크를 켜지 않음
    this.s.rounds.push({ role: 'me', text });
    try{
      if(round === 1){
        const d = await this.ask('rebut'), lc = !!d.local || undefined; if(my !== this._rseq) return;
        if(this.s.kind === 'group') (d.remarks || []).forEach(x=>this.s.rounds.push({ role: 'ai', who: x.who, text: x.text, local: lc }));
        else this.s.rounds.push({ role: 'ai', text: d.rebut, local: lc });
        this.speak(2);
      }
      else { const d = await this.ask('feedback'); if(my !== this._rseq) return; this.result(d); }
    }catch(e){ if(my !== this._rseq) return; this.s.rounds.pop(); btn.disabled = false; btn.textContent = '다시 보내기'; showToast('AI가 답하지 못했어요. ' + errText(e)); }
    finally{ this._sub = false; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
  },
  result(d, opt){
    const s = this.s, pt = s.kind === 'pt', old = opt && opt.old;
    this.title(old ? '지난 피드백' : '피드백'); this.stepNames(); this.step('fb');
    const ax = Object.entries(d.axes || {}).map(([k, v])=>`<li><span>${this.axLabel(k, s.kind)}</span><i><em style="width:${v * 20}%"></em></i><b>${v}<small>/5</small></b></li>`).join('');
    const me = s.rounds.filter(r=>r.role === 'me');
    this.body(`<div class="dbt-topic sm"><small>${escapeHtml(s.topic.org)} · ${this.kn()} 주제${old ? ` · ${new Date(old).toLocaleDateString('ko-KR')} 연습` : ''}</small><p>${escapeHtml(s.topic.q)}</p></div>
      <div class="dbt-score"><div><small>총점</small><b>${d.score}</b><span>/100</span></div><p>${escapeHtml(d.summary || '')}</p></div>
      <ul class="dbt-axes">${ax}</ul>
      ${(d.strengths || []).length ? `<div class="pk-fb dbt-good"><b>잘한 점</b><ul>${d.strengths.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul></div>` : ''}
      ${(d.improvements || []).length ? `<div class="pk-fb"><b>고칠 점</b><ul>${d.improvements.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul></div>` : ''}
      ${d.better_start ? `<div class="dbt-ex"><b>이렇게 시작해 보세요</b><p>${escapeHtml(d.better_start)}</p></div>` : ''}
      <details class="dbt-log"><summary>${s.kind === 'group' ? '토의 내용 다시 보기' : `내 발언과 ${pt ? '질문' : '반론'} 다시 보기`}</summary><dl>${s.rounds.map(r=>`<dt>${r.role === 'ai' ? (s.kind === 'group' ? escapeHtml(r.who || '다른 지원자') : pt ? '면접관 질문' : r.local ? '예상 반론' : 'AI 반론') : '나'}</dt><dd>${escapeHtml(r.text)}</dd>`).join('')}</dl></details>
      <p class="hx-fine">${d.local ? '기본 점검은 AI 채점이 아니에요. 말의 길이와 짜임(이유·예시·받아 주는 말)만 보고 매긴 연습용 참고예요.' : 'AI 피드백은 연습용 참고예요.'} 주제는 연습용 예상 주제예요.</p>`);
    this.foot(`${this.closeBtn()}<button type="button" class="pk-btn" onclick="Debate.pickView()">다른 주제</button>${s.topic.id ? `<button type="button" class="pk-btn pri" onclick="Debate.prep('${s.topic.id}')">같은 주제 다시</button>` : ''}`);
    if(old) return;
    sb.from('debate_practice').insert({ talent_id: s.topic.tid || null, org: s.topic.org, kind: s.kind, topic: s.topic.q.slice(0, 300), rounds: s.rounds, feedback: d, score: d.score })
      .then(r=>{ if(r.error){ console.warn('[토론 기록 저장 실패]', r.error.message); showToast('피드백은 볼 수 있지만 지난 연습에 저장하지 못했어요. ' + friendlyErr(r.error), 'warn'); } else { this.loadLast(); this.renderHist(); } });   // 2026-12-09 저장 실패를 알리지 않던 것
    void me;
  },
};

/* ---------------- 2026-11-09e 기관별 후기 질문 골라 연습 (QBrowse) ----------------
   지역 기관의 면접 후기를 다시 쓴 질문(HLR)·작성 질문(HLQ)을 기관·유형별로 보고, 골라서 바로 답해 봄 (채점은 '다시 답하기' 창 그대로)
   질문은행 원문(엑셀)은 보여 주지 않음 — 서버 함수 list_review_questions가 후기를 다시 쓴 질문만 줌 */
const QBrowse = {
  cache: new Map(), st: null,
  ORDER: ['경험·역량', '인성·가치관', '상황대처', '직무·전공지식', '기업·산업', '지원동기', '입사후포부', '시사·이슈', '자기소개', '마무리', '영어'],
  renderHome(){
    const box = document.getElementById('qbr-card'); if(!box) return;
    box.innerHTML = '';
  },
  body(html){ const b = document.getElementById('qbr-b'); if(b) b.innerHTML = html; return b; },
  async open(tid){
    Debate.stopTimer();
    PracticeKit._nextPg = true;
    PracticeKit.modal(PracticeKit.head('어떤 질문부터 연습할까요?', '불러오는 중') + `<div class="pk-b" id="qbr-b"><div class="pk-wait"><i></i>불러오고 있어요</div></div><footer class="pk-f"><button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button></footer>`, 'wide');
    try{ await Debate.loadOrgs(); }catch(e){ this.body(`<p class="pk-tip">기관 목록을 불러오지 못했어요. ${escapeHtml(friendlyErr(e))}</p>`); return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    if(tid) return this.list(tid);
    this.pick();
  },
  title(t){ const h = document.querySelector('#pk-modal .pk-h h3'); if(h) h.textContent = t; },
  pick(){
    this.title('예상 질문 · 기관 고르기');
    const os = (Debate.orgs || []).filter(o=>o.questions > 0), grp = g=>os.filter(o=>(g === '병원') === (o.grp === '병원'));
    const sec = (t, L)=>L.length ? `<h4 class="qbr-h">${t}</h4><ul class="qbr-orgs">${L.map(o=>`<li><button type="button" onclick="QBrowse.list('${escapeHtml(o.talent_id)}')"><b>${escapeHtml(o.name)}</b><span>${o.questions.toLocaleString()}개</span></button></li>`).join('')}</ul>` : '';
    this.body(sec('병원', grp('병원')) + sec('공공기관', grp('공기업')));
  },
  async list(tid, keep){
    const o = (Debate.orgs || []).find(x=>x.talent_id === tid) || { talent_id: tid, name: '', grp: '' };
    this.title(o.name ? o.name + ' 예상 질문' : '예상 질문');
    if(!this.cache.has(tid)){
      this.body('<div class="pk-wait"><i></i>질문을 불러오고 있어요</div>');
      const { data, error } = await sb.rpc('list_review_questions', { p_talent_id: tid, p_debate: false });
      if(error){ this.body(`<p class="pk-tip">질문을 불러오지 못했어요. ${escapeHtml(friendlyErr(error))}</p>`); return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
      this.cache.set(tid, data || []);
    }
    const all = this.cache.get(tid), cnt = {}; all.forEach(r=>{ cnt[r.qtype] = (cnt[r.qtype] || 0) + 1; });
    const types = this.ORDER.filter(t=>cnt[t]).concat(Object.keys(cnt).filter(t=>!this.ORDER.includes(t)));
    if(!this.st || this.st.tid !== tid) this.st = { tid, type: types[0] || '', q: '', shown: 20 };
    this.st.org = o;
    const st = this.st, kw = st.q.trim();
    const L = all.filter(r=>r.qtype === st.type && (!kw || String(r.question).includes(kw)));
    // 2026-12-09 낱말 찾기 칸에 한글을 치는 도중 칸이 통째로 새로 만들어져 글자 조합이 끊기던 것("갈등" → "갈ㄷ"): 찾을 때는 칸은 그대로 두고 아래 목록만 바꿈(keep)
    const rest = `<div class="qbr-tabs" role="tablist">${types.map(t=>`<button type="button" role="tab" aria-selected="${t === st.type}" class="${t === st.type ? 'on' : ''}" onclick="QBrowse.tab('${t}')">${escapeHtml(t)} <small>${cnt[t]}</small></button>`).join('')}</div>
      ${L.length ? `<ul class="qbr-list">${L.slice(0, st.shown).map(r=>`<li><p>${escapeHtml(r.question)}</p><div class="qbr-meta">${r.job_detail ? `<span class="qbr-tag">${escapeHtml(r.job_detail)}</span>` : ''}<button type="button" class="pk-btn sm" onclick="QBrowse.practice('${escapeHtml(r.id)}')">답해 보기</button></div></li>`).join('')}</ul>
        ${L.length > st.shown ? `<button type="button" class="pk-btn qbr-more" onclick="QBrowse.more()">더 보기 (${L.length - st.shown}개 남음)</button>` : ''}` : '<p class="pk-tip">찾는 질문이 없어요.</p>'}
      <p class="hx-fine">연습용 예상 질문이에요. 실제 면접에서는 표현이 다를 수 있어요.</p>`;
    const restEl = keep && document.getElementById('qbr-rest');
    if(restEl && document.getElementById('qbr-q')){ restEl.innerHTML = rest; return true; }
    this.body(`<div class="qbr-top"><input type="search" id="qbr-q" placeholder="낱말로 찾기 (예: 갈등, 민원)" value="${escapeHtml(st.q)}"></div>
      <div id="qbr-rest" style="display:contents">${rest}</div>`);
    const qi = document.getElementById('qbr-q'); if(qi) qi.oninput = ()=>{ clearTimeout(this._k); this._k = setTimeout(()=>{ const p = qi.selectionStart; st.q = qi.value; st.shown = 20; this.list(tid, true).then(kept=>{ if(kept) return; const n = document.getElementById('qbr-q'); if(n){ n.focus(); try{ n.setSelectionRange(p, p); }catch(_){} } }); }, 250); };
  },
  tab(t){ this.st.type = t; this.st.shown = 20; this.list(this.st.tid); },
  more(){ this.st.shown += 20; this.list(this.st.tid); },
  practice(id){
    const st = this.st, r = (this.cache.get(st.tid) || []).find(x=>x.id === id); if(!r) return;
    const o = st.org || {}, fid = o.grp === '병원' ? 'medical' : 'pubcorp', f = (typeof FIELDS !== 'undefined' ? FIELDS : []).find(x=>x.id === fid);
    PracticeKit.openRetry({ q: r.question, fieldId: fid, fieldName: f ? f.name : '', companyId: /^[GH]\d/.test(st.tid) ? st.tid : null, companyName: o.name || r.company, qbType: r.qtype,
      fresh: true, pg: true, back: ()=>{ QBrowse.open(st.tid); } });
  },
};
/* ---------------- 2026-11-04f 경험 정리 도우미 (ExpCoach) ----------------
   "말할 경험이 없어요"라는 학생을 위해: ① 경험 종류를 고르고 떠올릴 질문으로 기억을 꺼냄 → ② 상황·문제·내 행동·결과·배운 점을 하나씩 답함
   → ③ 정리 카드(강점·빠진 점 점검) + 1분 답변 초안 + 이 경험을 쓸 수 있는 면접 질문 → 바로 말해 보기
   저장: 면접 준비 창의 '내 경험'(StartFlow.exps → prep_state.experiences)에 { id, type, text, star, draft, strengths } 로 함께 저장
   AI는 '다듬기'를 누를 때만(rewrite-answer, 지어낸 사실 없이) 씀 — 나머지는 모두 이 화면에서 바로 계산 */
const EC_CATS = [
  { k:'class', n:'수업·조별과제', d:'발표, 보고서, 조별과제, 시험 준비', p:['가장 오래 붙잡고 있었던 과제는 무엇인가요?', '조별과제에서 내가 맡았던 역할은요?', '발표나 보고서를 고쳐서 더 좋아진 적이 있나요?'],
    ex:{ s:'3학년 1학기 전공 수업에서 5명이 함께 조별과제를 했습니다.', t:'발표 방식을 두고 의견이 갈려 2주 동안 진도가 나가지 않았습니다.', a:'제가 각자 의견의 장단점을 표로 정리해 공유하고, 평가 기준에 맞춰 역할을 다시 나누자고 제안했습니다.', r:'그 결과 마감 3일 전에 발표를 마쳤고 팀 점수도 학과 상위권을 받았습니다.', l:'의견이 다를 때 근거를 함께 보면 빨리 합의할 수 있다는 것을 배웠습니다.' } },
  { k:'field', n:'실습·현장실습', d:'병원·기관·기업 실습, 인턴', p:['실습에서 가장 긴장했던 순간은요?', '실습 선생님께 칭찬이나 지적을 받은 일이 있나요?', '실습하며 내가 새로 익힌 일은 무엇인가요?'],
    ex:{ s:'4학년 때 대학병원 내과 병동에서 4주 동안 실습했습니다.', t:'처음에는 환자 인수인계 내용을 자주 놓쳐 선생님께 지적을 받았습니다.', a:'제가 인수인계 내용을 항목별 메모 양식으로 만들어 근무 전후에 꼭 확인했습니다.', r:'2주차부터는 놓치는 내용이 거의 없어졌고, 마지막 주에는 꼼꼼하다는 칭찬을 들었습니다.', l:'실수를 줄이려면 기억보다 확인하는 습관이 중요하다는 것을 배웠습니다.' } },
  { k:'job', n:'아르바이트', d:'카페, 편의점, 식당, 학원 보조', p:['손님이나 상사 때문에 곤란했던 일은요?', '일하면서 내가 바꾼 방식이 있나요?', '가장 오래 한 아르바이트는 무엇이고 얼마나 했나요?'],
    ex:{ s:'2학년 때 1년 동안 카페에서 주말 아르바이트를 했습니다.', t:'주말 점심마다 주문이 밀려 손님 불만이 자주 나왔습니다.', a:'제가 자주 나가는 메뉴 재료를 미리 준비해 두자고 점장님께 제안하고, 준비 목록을 만들어 직접 챙겼습니다.', r:'그 뒤로 대기 시간이 10분에서 5분 정도로 줄었고 불만도 눈에 띄게 줄었습니다.', l:'작은 준비로도 일의 흐름을 바꿀 수 있다는 것을 배웠습니다.' } },
  { k:'club', n:'동아리·학생회', d:'동아리, 학생회, 학과 행사, 기숙사', p:['행사나 모임을 준비해 본 적이 있나요?', '사람을 모으거나 설득해야 했던 일은요?', '맡은 일이 생각대로 안 됐던 적은요?'],
    ex:{ s:'2학년 때 학과 학생회에서 신입생 환영회 준비를 맡았습니다.', t:'참가 신청이 예상의 절반밖에 되지 않았습니다.', a:'제가 신입생들에게 직접 설문을 돌려 원하는 시간과 프로그램을 물었고, 그에 맞춰 일정을 바꿨습니다.', r:'참가자가 40명에서 75명으로 늘었습니다.', l:'상대가 원하는 것을 먼저 묻는 것이 가장 빠른 해결책이라는 것을 배웠습니다.' } },
  { k:'vol', n:'봉사활동', d:'교육 봉사, 복지관, 지역 행사, 해외 봉사', p:['봉사하면서 기억에 남는 사람이 있나요?', '봉사에서 내가 맡은 일은 무엇이었나요?', '처음 생각과 달랐던 점은요?'],
    ex:{ s:'1년 동안 지역아동센터에서 매주 수학 학습 봉사를 했습니다.', t:'한 아이가 수업에 집중하지 못하고 자주 빠졌습니다.', a:'제가 그 아이가 좋아하는 게임 방식으로 문제를 바꾸고, 매주 짧게 칭찬 메모를 남겼습니다.', r:'두 달 뒤에는 한 번도 빠지지 않았고 단원 평가 점수도 올랐습니다.', l:'상대에 맞춰 방법을 바꾸면 마음을 열 수 있다는 것을 배웠습니다.' } },
  { k:'self', n:'혼자 해낸 일', d:'자격증, 독학, 운동, 습관 만들기', p:['스스로 목표를 세우고 해낸 일은요?', '꾸준히 계속한 일이 있나요?', '포기하고 싶었지만 끝까지 한 일은요?'],
    ex:{ s:'3학년 겨울방학에 컴퓨터활용능력 1급 자격증을 혼자 준비했습니다.', t:'실기 시험에서 한 번 떨어져 자신감이 많이 떨어졌습니다.', a:'제가 틀린 문제 유형을 정리한 오답 노트를 만들고, 매일 기출 문제를 2회씩 시간을 재며 풀었습니다.', r:'6주 만에 다시 응시해 합격했습니다.', l:'실패한 이유를 기록하면 같은 실수를 반복하지 않는다는 것을 배웠습니다.' } },
  { k:'life', n:'생활 속 경험', d:'가족 돌봄, 여행 계획, 이사, 용돈 관리', p:['가족이나 친구를 위해 책임지고 한 일은요?', '계획을 세워 무언가를 준비한 적은요?', '돈이나 시간을 아껴 쓰려고 바꾼 습관은요?'],
    ex:{ s:'고등학생 때 맞벌이하시는 부모님 대신 2년 동안 동생 등하교와 숙제를 챙겼습니다.', t:'제 공부 시간과 겹쳐 둘 다 놓치는 날이 많았습니다.', a:'제가 일주일 시간표를 만들어 동생과 함께 지킬 일을 정하고, 숙제 확인 시간을 정해 두었습니다.', r:'동생 숙제를 빠뜨리는 날이 거의 없어졌고 제 성적도 유지했습니다.', l:'책임을 나누고 시간을 계획하면 여러 일을 함께 해낼 수 있다는 것을 배웠습니다.' } },
  { k:'fail', n:'실패·아쉬웠던 일', d:'잘 안 됐지만 배운 것이 있는 일', p:['다시 하면 다르게 하고 싶은 일은요?', '실수했을 때 어떻게 수습했나요?', '실패한 뒤 바꾼 습관이 있나요?'],
    ex:{ s:'2학년 때 공모전에 친구 3명과 함께 나갔습니다.', t:'역할을 정하지 않고 시작해 마감 직전에 자료가 겹치고 빠진 부분이 생겼습니다.', a:'제가 남은 일을 목록으로 나누고 하루 단위 마감을 정해 밤새 마무리했습니다.', r:'제출은 했지만 수상하지 못했고, 다음 과제부터는 첫날 역할표를 먼저 만들었습니다.', l:'시작할 때 역할과 일정을 정하는 것이 결과를 좌우한다는 것을 배웠습니다.' } },
];
const EC_STEPS = [
  { k:'s', n:'상황', q:'언제, 어디서, 누구와 있었던 일인가요?', tip:'"언제 · 어디서 · 얼마 동안 · 누구와"를 한 문장에 넣어 보세요.', need:true },
  { k:'t', n:'문제·맡은 일', q:'어떤 문제가 있었거나, 내가 맡은 일은 무엇이었나요?', tip:'어려웠던 점이 없었다면 "내가 맡은 일"만 써도 괜찮아요.' },
  { k:'a', n:'내가 한 행동', q:'그때 내가 직접 한 일은 무엇인가요?', tip:'"우리가"가 아니라 "제가 ~했습니다"로 써 보세요. 면접관이 가장 궁금해하는 부분이에요.', need:true },
  { k:'r', n:'결과', q:'그래서 무엇이 달라졌나요?', tip:'몇 명 · 몇 번 · 몇 분 · 몇 %처럼 숫자로 말할 수 있으면 좋아요. 숫자가 없으면 "전보다 ~가 줄었습니다"처럼 달라진 점만 써도 돼요.' },
  { k:'l', n:'배운 점', q:'이 경험으로 무엇을 배웠나요? 일할 때 어떻게 쓸 수 있을까요?', tip:'"~라는 것을 배웠습니다. 입사 후에도 ~하겠습니다"처럼 일과 이어 보세요.' },
];
const EC_STRENGTH = [
  ['협업', /팀|조원|함께|같이|동료|역할을?\s?(나누|분담)|협력/g, '다른 사람과 함께 일해서 좋은 결과를 낸 경험을 말해 주세요.'],
  ['책임감', /맡|끝까지|책임|마감|빠지지|빠뜨리|챙겼/g, '맡은 일을 끝까지 해낸 경험을 말해 주세요.'],
  ['소통', /설명|설득|의견|대화|물어|물었|소통|공유|제안/g, '다른 사람을 설득하거나 의견을 조율한 경험이 있습니까?'],
  ['문제 해결', /문제|해결|개선|바꾸|바꿨|줄였|줄었|줄어|늘었|늘렸|방법|빨라|단축|없어졌|만들었|만들어/g, '어려운 문제를 해결한 경험을 말해 주세요.'],
  ['꼼꼼함', /확인|점검|기록|메모|실수|꼼꼼|정리|목록|오답/g, '실수를 줄이기 위해 노력한 경험이 있습니까?'],
  ['성실함', /매일|매주|꾸준|한 번도|개월|1년|2년|주말마다|계속/g, '꾸준히 노력해서 성과를 낸 경험을 말해 주세요.'],
  ['고객·사람 응대', /손님|고객|환자|민원|응대|아이|어르신|이용자/g, '고객이나 상대방의 불만을 해결한 경험이 있습니까?'],
  ['배우는 힘', /배웠|익혔|처음|공부|자격증|독학|새로/g, '새로운 것을 배워 일에 적용한 경험을 말해 주세요.'],
];
const ExpCoach = {
  v:null,   // { step: 0~2, cat, i(0~4), f:{s,t,a,r,l}, title, id, from, rw }
  async open(opt){
    if(!state.currentUser){ showToast('먼저 로그인해 주세요.'); return; }
    opt = opt || {};
    try{ await Promise.race([PrepSync.pull(), new Promise(r=>setTimeout(r, 4000))]); }catch(_){}   // 저장해 둔 경험을 먼저 불러와야 덮어쓰지 않음
    const e = opt.id ? StartFlow.exps.find(x=>x.id === opt.id) : null;
    if(e && e.star){ this.v = { step: 2, cat: e.star.cat || '', i: 0, f: Object.assign({ s:'', t:'', a:'', r:'', l:'' }, e.star), title: e.text, id: e.id, from: opt.from || '' }; }
    else if(e){ this.v = { step: 0, cat: '', i: 0, f: { s: e.text, t:'', a:'', r:'', l:'' }, title: e.text, id: e.id, from: opt.from || '', seed: e.text }; }
    else this.v = { step: 0, cat: '', i: 0, f: { s:'', t:'', a:'', r:'', l:'' }, title: '', id: null, from: opt.from || '' };
    this.render();
  },
  cat(){ return EC_CATS.find(c=>c.k === this.v.cat) || null; },
  bar(){ const st = this.v.step; return `<ol class="ec-bar">${['떠올리기','하나씩 답하기','정리 결과'].map((t, i)=>`<li class="${i < st ? 'done' : i === st ? 'on' : ''}"><em>${i < st ? '✓' : i + 1}</em>${t}</li>`).join('')}</ol>`; },
  render(){
    const v = this.v; if(!v) return;
    const body = [()=>this.vPick(), ()=>this.vAsk(), ()=>this.vDone()][v.step]();
    PracticeKit._nextPg = true; body.html += `<aside class="pk-aside"><b>정답을 쓰는 시간이 아니에요</b><p>실제로 한 일만 짧게 적어 주세요. 도우미는 적은 내용을 이어 붙일 뿐, 없는 성과나 경력을 만들어 넣지 않아요.</p></aside>`;
    PracticeKit.modal(PracticeKit.head('경험 정리 도우미', v.step === 2 ? '내 경험 카드가 만들어졌어요' : '말할 경험이 없어도 괜찮아요. 함께 찾아봐요') + `<div class="pk-b ec">${this.bar()}${body.html}</div><footer class="pk-f">${body.foot}</footer>`, 'wide ec-box');
    if(body.bind) body.bind();
  },
  /* ① 떠올리기: 경험 종류 고르기 */
  vPick(){
    const v = this.v, c = this.cat();
    const html = `<p class="ec-lead">거창한 경험이 아니어도 돼요. <b>수업, 아르바이트, 생활 속 일</b>도 면접에서 좋은 이야기가 돼요. 먼저 떠오르는 종류를 하나 골라 보세요.</p>
      ${v.seed ? `<p class="ec-seed">정리할 경험: <b>${escapeHtml(v.seed)}</b></p>` : ''}
      <div class="ec-cats" role="group" aria-label="경험 종류">${EC_CATS.map(x=>`<button type="button" class="ec-cat" data-ec-cat="${x.k}" aria-pressed="${v.cat === x.k}"><b>${x.n}</b><small>${x.d}</small></button>`).join('')}</div>
      ${c ? `<div class="ec-remind"><b>이런 질문으로 떠올려 보세요</b><ul>${c.p.map(q=>`<li>${escapeHtml(q)}</li>`).join('')}</ul></div>` : ''}`;
    const foot = `<button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button><button type="button" class="pk-btn pri" id="ec-next" ${c ? '' : 'disabled'} onclick="ExpCoach.go(1)">다음: 하나씩 답하기 →</button>`;
    return { html, foot, bind: ()=>document.querySelectorAll('[data-ec-cat]').forEach(b=>b.onclick = ()=>{ v.cat = b.dataset.ecCat; this.render(); }) };
  },
  /* ② 하나씩 답하기: 상황 → 문제 → 행동 → 결과 → 배운 점 */
  vAsk(){
    const v = this.v, c = this.cat() || EC_CATS[0], st = EC_STEPS[v.i];
    const html = `<div class="ec-dots" aria-label="${v.i + 1} / ${EC_STEPS.length}">${EC_STEPS.map((x, i)=>`<button type="button" class="ec-dot ${i === v.i ? 'on' : String(v.f[x.k] || '').trim() ? 'done' : ''}" data-ec-i="${i}">${i + 1}. ${x.n}</button>`).join('')}</div>
      <div class="ec-q"><small>${escapeHtml(c.n)} · ${v.i + 1} / ${EC_STEPS.length}${st.need ? ' · 꼭 써 주세요' : ' · 비워 둬도 돼요'}</small><h4>${escapeHtml(st.q)}</h4><p class="ec-tip">${escapeHtml(st.tip)}</p></div>
      <textarea id="ec-ans" rows="4" placeholder="한두 문장이면 충분해요. 말로 해도 돼요." autofocus>${escapeHtml(v.f[st.k] || '')}</textarea>
      <div class="pk-row"><button type="button" class="pk-btn" id="ec-mic" onclick="ExpCoach.mic()">🎙 말로 답하기</button><span class="pk-mut" id="ec-mic-st"></span><span class="pk-cnt" id="ec-cnt">0자</span></div>
      <details class="ec-ex"><summary>예시 보기 (${escapeHtml(c.n)})</summary><p>${escapeHtml(c.ex[st.k])}</p><button type="button" class="pk-tb" onclick="ExpCoach.useEx()">예시 문장 틀만 가져오기</button></details>
      ${v.i > 0 ? `<div class="ec-sofar"><b>지금까지 쓴 내용</b>${EC_STEPS.slice(0, v.i).filter(x=>String(v.f[x.k] || '').trim()).map(x=>`<p><span>${x.n}</span>${escapeHtml(v.f[x.k])}</p>`).join('') || '<p class="pk-mut">아직 없어요</p>'}</div>` : ''}`;
    const last = v.i === EC_STEPS.length - 1;
    const foot = `<button type="button" class="pk-btn ghost" onclick="ExpCoach.prev()">← 이전</button>${!st.need && !last ? '<button type="button" class="pk-btn" onclick="ExpCoach.next(true)">건너뛰기</button>' : ''}<button type="button" class="pk-btn pri" onclick="ExpCoach.next()">${last ? '정리하기 ✓' : '다음 →'}</button>`;
    return { html, foot, bind: ()=>{
      const ta = document.getElementById('ec-ans'), cnt = document.getElementById('ec-cnt');
      const upd = ()=>{ v.f[st.k] = ta.value; cnt.textContent = ta.value.trim().length + '자'; }; ta.oninput = upd; upd();
      ta.addEventListener('keydown', e=>{ if(e.key === 'Enter' && (e.ctrlKey || e.metaKey)){ e.preventDefault(); this.next(); } });
      document.querySelectorAll('[data-ec-i]').forEach(b=>b.onclick = ()=>{ PracticeKit.stopMic(); v.i = +b.dataset.ecI; this.render(); });
    } };
  },
  useEx(){ const c = this.cat() || EC_CATS[0], st = EC_STEPS[this.v.i], ta = document.getElementById('ec-ans'); if(!ta) return;
    // 예시의 숫자·고유한 내용은 빈칸으로 바꿔 틀만 줌 (예시를 그대로 내 경험처럼 쓰지 않게)
    ta.value = c.ex[st.k].replace(/\d+(\.\d+)?\s?(학년|학기|명|주|주차|개월|년|분|시간|일|회|%|배)?/g, (m, n, u)=>'○' + (u || '')).replace(/(카페|편의점|대학병원 내과 병동|지역아동센터|컴퓨터활용능력 1급|공모전|신입생 환영회|전공 수업)/g, '(  )');
    ta.oninput(); ta.focus(); showToast('괄호와 ○ 자리를 내 경험으로 바꿔 주세요', 'info'); },
  mic(){
    const btn = document.getElementById('ec-mic'), st = document.getElementById('ec-mic-st'), ta = document.getElementById('ec-ans'); if(!btn || !ta) return;
    if(PracticeKit._mic){ PracticeKit.stopMic(); return; }
    if(!StenoListener.supported()) return showToast('이 브라우저는 음성 인식이 안 돼요. 크롬이나 엣지에서 해 주세요. 직접 써도 돼요.');
    const base = ta.value.trim() ? ta.value.trim() + ' ' : '';
    PracticeKit._mic = true; btn.textContent = '■ 그만 말하기'; btn.classList.add('rec'); st.textContent = '듣고 있어요…';
    const done = ()=>{ PracticeKit._mic = false; btn.textContent = '🎙 말로 답하기'; btn.classList.remove('rec'); };
    StenoListener.start({ onInterim: t=>{ ta.value = base + t; ta.oninput(); }, onFinal: t=>{ if(t) ta.value = base + t; ta.oninput(); },
      onEnd: ()=>{ done(); st.textContent = ''; }, onError: msg=>{ done(); st.textContent = msg; } }, { silenceMs: 2500, noSpeechMs: 10000, maxMs: 90000 });
  },
  go(step){ PracticeKit.stopMic(); this.v.step = step; if(step === 1 && this.v.i == null) this.v.i = 0; this.render(); },
  prev(){ PracticeKit.stopMic(); if(this.v.i > 0){ this.v.i--; this.render(); } else this.go(0); },
  next(skip){
    PracticeKit.stopMic(); const v = this.v, st = EC_STEPS[v.i], val = String(v.f[st.k] || '').trim();
    if(skip) v.f[st.k] = '';
    else if(st.need && val.replace(/\s/g, '').length < 8) return showToast(st.k === 'a' ? '내가 직접 한 일을 한 문장 이상 써 주세요' : '상황을 한 문장 이상 써 주세요');
    if(v.i < EC_STEPS.length - 1){ v.i++; this.render(); return; }
    const miss = EC_STEPS.find(x=>x.need && String(v.f[x.k] || '').replace(/\s/g, '').length < 8);
    if(miss){ v.i = EC_STEPS.indexOf(miss); this.render(); return showToast(`"${miss.n}"을(를) 먼저 써 주세요`); }
    if(!v.title || v.title === v.seed) v.title = this.autoTitle();
    v.rw = null; this.go(2);
  },
  /* ③ 정리 결과 */
  sent(t){ t = String(t || '').replace(/\s+/g, ' ').trim(); if(!t) return ''; return /[.!?]$/.test(t) ? t : t + '.'; },
  draft(){ const f = this.v.f; return ['s','t','a','r','l'].map(k=>this.sent(f[k])).filter(Boolean).join(' '); },
  /** 상황 문장에서 이름을 만듦: "…아르바이트를 했습니다" → "…아르바이트" (종류는 목록에 따로 보이므로 붙이지 않음) */
  autoTitle(){ const f = this.v.f; let t = String(f.s || '').replace(/\s+/g, ' ').trim().replace(/[.。!]+$/, '')
      .replace(/\s*(을|를)?\s*(했|하였|맡았|진행했|참여했|준비했)(습니다|어요)$/, '').replace(/\s*(이|가)?\s*(있었|였|이었|됐|되었)(습니다|어요)$/, '').replace(/(습니다|어요)$/, '');
    if(t.length > 50) t = cutChars(t, 48) + '…'; return t || ((this.cat() || {}).n || '내 경험'); },   // 2026-12-09 cutChars: 48번째 자리의 이모지를 반으로 자르면 연습 준비 저장(prep_state)을 DB가 통째로 거절하던 것
  strengths(){ const f = this.v.f, all = [f.s, f.t, f.a, f.a, f.r, f.l].join(' ');   /* 내가 한 행동은 두 번 셈 (강점은 행동에서 드러남) */ return EC_STRENGTH.map(([n, re, q])=>({ n, q, c: (all.match(re) || []).length })).filter(x=>x.c > 0).sort((a, b)=>b.c - a.c).slice(0, 2); },
  checks(){ const f = this.v.f, all = Object.values(f).join(' ');
    return [
      { ok: /제가|저는|직접/.test(f.a || ''), t:'내가 한 행동이 드러나요', tip:'행동 칸을 "제가 ~했습니다"로 바꿔 보세요', i:2 },
      { ok: String(f.r || '').trim().length >= 8, t:'결과가 있어요', tip:'무엇이 달라졌는지 한 문장 넣어 보세요', i:3 },
      { ok: /\d/.test(f.r || '') || /\d/.test(f.s || ''), t:'숫자가 들어 있어요 (기간·인원·결과)', tip:'기간·인원·횟수 중 하나라도 숫자로 넣으면 훨씬 믿음이 가요', i:3 },
      { ok: String(f.l || '').trim().length >= 8, t:'배운 점과 일의 연결이 있어요', tip:'"입사 후에도 ~하겠습니다"를 붙여 보세요', i:4 },
      { ok: !/우리가|우리 팀이|다 같이/.test(f.a || '') || /제가/.test(f.a || ''), t:'"우리"가 아니라 "나"의 이야기예요', tip:'"우리가" 대신 내가 맡은 부분을 말해 보세요', i:2 },
    ]; },
  vDone(){
    const v = this.v, c = this.cat(), d = v.rw ? v.rw.rewrite : this.draft(), sts = this.strengths(), cks = this.checks();
    const qs = (sts.length ? sts.map(s=>s.q) : ['본인의 강점이 드러난 경험을 말해 주세요.']).concat(['가장 기억에 남는 경험을 말해 주세요.']).filter((q, i, a)=>a.indexOf(q) === i).slice(0, 3);
    v._qs = qs;
    const html = `<label class="ec-title"><span>경험 이름 <small>면접 준비 창의 '내 경험' 목록에 이 이름으로 보여요</small></span><input id="ec-title" maxlength="80" value="${escapeHtml(v.title || '')}"></label>
      <div class="ec-star">${EC_STEPS.map((x, i)=>`<div class="${String(v.f[x.k] || '').trim() ? '' : 'empty'}"><b>${x.n}</b><p>${String(v.f[x.k] || '').trim() ? escapeHtml(v.f[x.k]) : '<span class="pk-mut">비어 있어요</span>'}</p><button type="button" class="ec-edit" onclick="ExpCoach.edit(${i})" aria-label="${x.n} 고치기">고치기</button></div>`).join('')}</div>
      <div class="ec-two">
        <section class="ec-str"><h5>이 경험으로 보여 줄 수 있는 강점</h5>${sts.length ? `<div class="ec-chips">${sts.map(s=>`<span>${escapeHtml(s.n)}</span>`).join('')}</div>` : '<p class="pk-mut">행동과 결과를 조금 더 쓰면 강점을 찾아 드려요.</p>'}
          <h5>점검</h5><ul class="ec-ck">${cks.map(k=>`<li class="${k.ok ? 'ok' : 'no'}">${k.ok ? escapeHtml(k.t) : `<button type="button" onclick="ExpCoach.edit(${k.i})">${escapeHtml(k.tip)}</button>`}</li>`).join('')}</ul></section>
        <section class="ec-draft"><h5>1분 답변 초안 <small>${d.length}자 · 말하면 약 ${Math.max(15, Math.round(d.length / 6))}초</small></h5><p id="ec-draft-t">${v.rw ? PracticeKit.diff(this.draft(), d)[1] : escapeHtml(d)}</p>
          ${v.rw && v.rw.points && v.rw.points.length ? `<ol class="ec-pts">${v.rw.points.map(p=>`<li>${escapeHtml(p)}</li>`).join('')}</ol>` : ''}
          <div class="pk-acts">${v.rw ? '<button type="button" class="pk-tb" onclick="ExpCoach.v.rw=null;ExpCoach.render()">내가 쓴 초안으로 되돌리기</button>' : `<button type="button" class="pk-tb pk-ai" id="ec-ai" onclick="ExpCoach.polish()">✎ AI로 말하기 좋게 다듬기</button>`}<button type="button" class="pk-tb" onclick="ExpCoach.copy()">복사</button></div>
          ${v.rw ? '<p class="pk-note"><span class="pk-lg ins">초록</span> 새로 넣은 말 · <span class="pk-lg mk">노란 칸</span>은 본인 경험으로 채울 자리예요. AI는 지어낸 경험이나 숫자를 넣지 않아요.</p>' : ''}</section>
      </div>
      <div class="ec-qs"><h5>이 경험으로 답할 수 있는 면접 질문</h5>${qs.map((q, i)=>`<div><span>${escapeHtml(q)}</span><button type="button" class="pk-btn" onclick="ExpCoach.practice(${i})">🎙 이 질문으로 말해 보기</button></div>`).join('')}</div>`;
    const foot = `<button type="button" class="pk-btn ghost" onclick="PracticeKit.close()">닫기</button><button type="button" class="pk-btn" onclick="ExpCoach.restart()">다른 경험 정리하기</button><button type="button" class="pk-btn pri" onclick="ExpCoach.save()">${v.id ? '고친 내용 저장' : '내 경험에 저장'}</button>`;
    return { html, foot, bind: ()=>{ const t = document.getElementById('ec-title'); if(t) t.oninput = ()=>{ v.title = t.value; }; } };
  },
  edit(i){ this.v.i = i; this.v.rw = null; this.go(1); },
  restart(){ const from = this.v && this.v.from; this.v = { step: 0, cat: '', i: 0, f: { s:'', t:'', a:'', r:'', l:'' }, title: '', id: null, from }; this.render(); },
  copy(){ const t = this.v.rw ? this.v.rw.rewrite : this.draft(); try{ navigator.clipboard.writeText(t).then(()=>showToast('복사했어요', 'ok'), ()=>showToast('복사하지 못했어요')); }catch(_){ showToast('복사하지 못했어요'); } },
  async polish(){
    const b = document.getElementById('ec-ai'); if(b){ b.disabled = true; b.textContent = 'AI가 다듬는 중… (10~20초)'; }
    if(!(await PracticeKit.aiOn())){ showToast('AI 기능이 꺼져 있어요. 담당자에게 문의해 주세요.'); if(b){ b.disabled = false; b.textContent = '✎ AI로 말하기 좋게 다듬기'; } return; }
    const q = '본인의 경험 하나를 1분 동안 말해 주세요.';   // 특정 질문에 맞추면 없던 갈등·성과를 끼워 넣으려 해서 중립 질문으로
    const ctx = (()=>{ try{ return aiCtx() || {}; }catch(_){ return {}; } })();
    try{
      const { data, error } = await Promise.race([sb.functions.invoke('rewrite-answer', { body: { question: q, answer: this.draft(), feedback: '학생이 경험 정리 도우미로 상황·문제·행동·결과·배운 점을 정리한 1분 답변 초안이다. 학생이 쓴 사실만 쓰고, 갈등·성과·수치처럼 초안에 없는 내용은 새로 만들거나 빈칸으로 요구하지 마라. 첫 문장에 이 경험으로 드러나는 강점을 한 문장으로 밝히고, 말하기 좋은 순서로 다듬어라.', field: '', major_dept: ctx.major_dept || undefined } }),
        new Promise((_, rej)=>setTimeout(()=>rej(new Error('응답이 늦어요. 잠시 뒤 다시 해 주세요')), 45000))]);
      if(error){ let msg = error.message || String(error); try{ const bd = await error.context.json(); if(bd && bd.error === 'limit') msg = '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 내일 다시 해 주세요.'; else if(bd && bd.error) msg = bd.error; }catch(_){} throw new Error(msg); }
      if(!data || !data.rewrite) throw new Error('다듬은 답변을 받지 못했어요');
      this.v.rw = { rewrite: data.rewrite, points: data.points || [] }; this.render();
    }catch(e){ showToast(errText(e), 'warn'); if(b){ b.disabled = false; b.textContent = '✎ AI로 말하기 좋게 다듬기'; } }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
  },
  practice(i){
    const v = this.v, q = (v._qs || [])[i]; if(!q) return;
    const d = v.rw ? v.rw.rewrite : this.draft();
    this.save(true);
    PracticeKit.openRetry({ q, ref: null, answer: d, score: null, feedback: '', prevLabel: '정리한 1분 답변 초안 보기', noGrowth: true, fieldId: state.dashField || null, fieldName: '', src: 'exp' });
  },
  /** StartFlow.exps(→ prep_state)에 저장. quiet면 알림 없이 */
  save(quiet){
    const v = this.v; const title = String(v.title || '').trim() || this.autoTitle(); const c = this.cat();
    // 2026-12-09 정리 글 1,500자 자르기를 글자 단위로(cutChars) — 이모지 반쪽이 남으면 그 경험을 지울 때까지 연습 준비 저장이 매번 실패했음
    const row = { id: v.id || ('e' + Date.now().toString(36)), type: c ? c.n : '활동', text: cutChars(title, 120), star: Object.assign({ cat: v.cat }, v.f), draft: cutChars(v.rw ? v.rw.rewrite : this.draft(), 1500), strengths: this.strengths().map(s=>s.n), at: new Date().toISOString() };
    const i = StartFlow.exps.findIndex(x=>x.id === row.id);
    if(i >= 0) StartFlow.exps[i] = row; else StartFlow.exps.push(row);
    if(StartFlow.exps.length > 30) StartFlow.exps = StartFlow.exps.slice(-30);
    v.id = row.id; v.title = row.text;
    if(StartFlow.s && StartFlow.s.use && !StartFlow.s.use.includes(row.id)) StartFlow.s.use.push(row.id);
    try{ PrepSync.save(); }catch(_){}
    try{ Activity.log('exp_coach_save', { cat: v.cat, strengths: row.strengths }); }catch(_){}
    this.renderHome();
    if(document.getElementById('modal-flow') && document.getElementById('modal-flow').classList.contains('active')) try{ StartFlow.render(); }catch(_){}
    if(!quiet){ showToast('내 경험에 저장했어요. 면접 준비 창의 "활용할 경험"에서 쓸 수 있어요', 'ok'); this.render(); }
  },
  /** 홈 '내 경험·데이터 확인' 줄: 정리한 경험 수 */
  renderHome(){
    const d = document.getElementById('hm-data-desc'); if(!d) return;
    const L = StartFlow.exps || [], n = L.filter(e=>e.star).length;
    d.innerHTML = L.length ? `직접 입력한 경험 <b>${L.length}개</b>${n ? ` · 그중 <b>${n}개</b>는 1분 답변까지 정리했어요` : ''}. 말할 경험이 부족하면 <b>경험 정리 도우미</b>로 하나씩 만들어 보세요.`
      : '말할 경험이 없다고 느껴져도 괜찮아요. <b>경험 정리 도우미</b>가 수업·아르바이트·생활 속 일에서 면접 이야기를 함께 찾아 줘요.';
  },
};
/* ---------------- 2026-11-05 면접 DB (엑셀) — 관리자 ----------------
   '모의면접_DB_프로그램용.xlsx' 7개 시트를 새 판으로 올림 → 숫자 검사 → [이 판으로 바꾸기]를 눌러야 학생 면접에 쓰임. 바로 전 판으로 되돌리기 가능
   엑셀은 이 브라우저에서 필요한 시트 7개만 이름으로 골라 읽고(SheetJS), 줄을 나눠 서버 함수(qb_import_rows)로 보냄
   DB: supabase/clone/015_interview_db.sql (관리자만 넣고 읽을 수 있음) */
const QB_SHEETS = ['기업목록', '질문은행', '평가_공통기준', '평가_가중치', '평가_유형별기준', 'AI피드백규칙', 'AI면접관안전장치'];
const QBankAdmin = {
  rows: null, busy: false, result: null, err: '', prog: null,
  STATUS: { loading:'넣다가 멈춤', checked:'검사 통과', problem:'검사에서 문제 발견', active:'사용 중', old:'지난 판', deleted:'지움' },
  root(){ return document.getElementById('qb-root'); },
  fmt(n){ return n == null ? '–' : Number(n).toLocaleString('ko-KR'); },
  async load(){
    if(!this.root()) return;
    if(!this.rows && !this.busy) this.root().innerHTML = '<p class="ivv-load">불러오는 중…</p>';
    const { data, error } = await sb.from('qb_imports').select('ver,file_name,status,counts,created_at,activated_at').order('ver', { ascending:false }).limit(12);
    this.err = error ? friendlyErr(error) : ''; this.rows = data || [];
    this.render();
  },
  active(){ return (this.rows || []).find(r=>r.status === 'active') || null; },
  prev(){ return (this.rows || []).find(r=>r.status === 'old') || null; },
  sum(o){ return Object.values(o || {}).reduce((a, b)=>a + (+b || 0), 0); },
  render(){
    const box = this.root(); if(!box) return;
    const a = this.active(), c = (a && a.counts) || {}, pv = this.prev();
    const blk = c['출제_안함_금지낱말'] || {};
    box.innerHTML = `<div class="admin-view-head"><div><h2>면접 DB (엑셀)</h2>
        <p>질문은행 · 기업목록 · 평가 기준 · AI 면접관 규칙을 엑셀 파일 하나로 관리해요. 엑셀을 고친 뒤 여기서 올리면 먼저 숫자를 검사하고, <b>[이 판으로 바꾸기]</b>를 눌러야 학생 면접에 쓰여요. 문제가 생기면 바로 전 판으로 되돌릴 수 있어요.</p></div>
        <div class="beta-head-btns">${pv && !this.busy ? `<button type="button" class="btn-manage" onclick="QBankAdmin.rollback()">바로 전 판(${pv.ver}판)으로 되돌리기</button>` : ''}
          <label class="btn-manage qb-up${this.busy ? ' off' : ''}">${this.busy ? '올리는 중…' : '엑셀 올리기'}<input type="file" accept=".xlsx" hidden ${this.busy ? 'disabled' : ''} onchange="QBankAdmin.pick(this)"></label></div></div>
      ${this.err ? `<p class="qb-err">${escapeHtml(this.err)}</p>` : ''}
      <section class="qb-card"><h3>지금 학생 면접에 쓰는 판</h3>
        ${a ? `<p class="qb-sub"><b>${a.ver}판</b> · ${escapeHtml(a.file_name || '')} · ${a.activated_at ? formatDateFull(a.activated_at) + ' 바꿈' : ''}</p>
          <div class="qb-stats">
            <div><small>질문</small><b>${this.fmt(c['질문'])}</b><span>개</span></div>
            <div><small>기업</small><b>${this.fmt(c['기업'])}</b><span>곳 (질문 있는 곳 ${this.fmt(c['질문있는_기업'])})</span></div>
            <div><small>질문 유형</small><b>${this.fmt(c['질문_유형_수'])}</b><span>개</span></div>
            <div><small>출제하지 않는 질문</small><b>${this.fmt(this.sum(blk) + (+c['출제_안함_기타유형'] || 0))}</b><span>개 (금지 낱말 ${this.fmt(this.sum(blk))} · 기타 유형 ${this.fmt(c['출제_안함_기타유형'])})</span></div>
          </div>
          ${Object.keys(blk).length ? `<p class="qb-blk"><b>금지 질문 분류에 걸려 출제하지 않는 질문</b> ${Object.entries(blk).sort((x, y)=>y[1] - x[1]).map(([k, v])=>`<span>${escapeHtml(k)} ${this.fmt(v)}</span>`).join('')}</p>` : ''}
          ${(c['질문없는_기업'] || []).length ? `<p class="qb-note">질문이 없는 기업: ${c['질문없는_기업'].map(escapeHtml).join(', ')} — 같은 구분·직종 질문으로 채워요.</p>` : ''}`
        : '<p class="qb-sub">아직 올린 엑셀이 없어요. 오른쪽 위 <b>엑셀 올리기</b>로 시작하세요.</p>'}
      </section>
      <div id="qb-run">${this.runHtml()}</div>
      ${(this.rows || []).length ? `<section class="qb-card"><h3>올린 기록</h3><div class="qb-scroll"><table class="qb-table"><thead><tr><th>판</th><th>파일</th><th>올린 때</th><th>상태</th><th class="r">질문</th><th class="r">기업</th></tr></thead><tbody>
        ${this.rows.map(r=>`<tr class="${escapeHtml(r.status)}"><td>${r.ver}판</td><td>${escapeHtml(r.file_name || '')}</td><td>${formatDateFull(r.created_at)}</td><td><span class="qb-st ${r.status}">${this.STATUS[r.status] || escapeHtml(r.status)}</span></td><td class="r">${this.fmt(r.counts && r.counts['질문'])}</td><td class="r">${this.fmt(r.counts && r.counts['기업'])}</td></tr>`).join('')}
        </tbody></table></div></section>` : ''}`;
  },
  /** 진행 막대 또는 방금 올린 판의 검사 결과 */
  runHtml(){
    if(this.busy && this.prog) return `<section class="qb-card qb-prog" aria-live="polite"><h3>올리는 중 — 창을 닫지 마세요</h3><p>${escapeHtml(this.prog.t)}</p><div class="qb-bar"><i style="width:${this.prog.p}%"></i></div></section>`;
    const r = this.result; if(!r) return '';
    if(r.err) return `<section class="qb-card qb-bad"><h3>올리지 못했어요</h3><p>${escapeHtml(r.err)}</p><p class="qb-note">엑셀을 확인한 뒤 다시 올려 주세요. 학생 면접에는 지금 쓰는 판이 그대로 쓰여요.</p></section>`;
    const c = r.res || {}, probs = c['문제'] || [], ok = !probs.length, blk = c['출제_안함_금지낱말'] || {};
    const w = c['가중치_합계_틀린_줄'] || [];
    const line = (t, v, good, note)=>`<tr><th>${t}</th><td>${v}</td><td class="${good ? 'ok' : 'no'}">${good ? '✓ 맞아요' : '✗ 확인 필요'}</td><td>${note || ''}</td></tr>`;
    return `<section class="qb-card ${ok ? 'qb-good' : 'qb-bad'}"><h3>${r.ver}판 검사 결과 — ${escapeHtml(r.file || '')}</h3>
      <div class="qb-scroll"><table class="qb-table qb-check"><thead><tr><th>확인한 것</th><th>숫자</th><th>결과</th><th>설명</th></tr></thead><tbody>
        ${line('질문 수', `${this.fmt(c['질문'])}개`, c['질문'] > 0 && c['질문'] === c['기업목록_합계'], `기업목록 시트 합계 줄: ${this.fmt(c['기업목록_합계'])}개`)}
        ${line('기업 수', `${this.fmt(c['기업'])}곳`, c['기업'] > 0 && !(c['질문수_다른_기업'] || []).length, `질문이 있는 기업 ${this.fmt(c['질문있는_기업'])}곳${(c['질문수_다른_기업'] || []).length ? ` · 질문 수가 목록과 다른 기업 ${c['질문수_다른_기업'].length}곳` : ''}`)}
        ${line('질문 유형', `${this.fmt(c['질문_유형_수'])}개`, c['질문_유형_수'] > 0 && c['질문_유형_수'] === c['가중치_줄'], `평가_가중치 시트의 유형 ${this.fmt(c['가중치_줄'])}줄과 비교`)}
        ${line('유형별 가중치 합계', w.length ? `${w.length}줄이 100이 아님` : `${this.fmt(c['가중치_줄'])}줄 모두 100`, !w.length, w.map(x=>`${escapeHtml(x['유형'])} ${x['합계']}`).join(', '))}
        ${line('평가 항목', `${c['평가_항목']}개 (A~E)`, c['평가_항목'] === 5, `등급 ${c['등급']}개`)}
        ${line('AI 피드백 규칙', `${c['피드백_단계']}단계 · 금지 ${c['피드백_금지']}개`, c['피드백_단계'] === 5)}
        ${line('AI 면접관 안전장치', `지시문 ${c['면접관_지시문']}개 · 금지 분류 ${c['금지_분류']}개`, c['금지_분류'] === 9 && c['면접관_지시문'] > 0)}
        <tr><th>출제하지 않는 질문</th><td>${this.fmt(this.sum(blk) + (+c['출제_안함_기타유형'] || 0))}개</td><td class="info">안내</td><td>'기타' 유형 ${this.fmt(c['출제_안함_기타유형'])}개 · 금지 낱말 ${this.fmt(this.sum(blk))}개${Object.keys(blk).length ? ` (${Object.entries(blk).map(([k, v])=>`${escapeHtml(k)} ${v}`).join(', ')})` : ''}</td></tr>
      </tbody></table></div>
      ${probs.length ? `<div class="qb-probs"><b>고칠 점</b><ul>${probs.map(p=>`<li>${escapeHtml(p)}</li>`).join('')}</ul><p class="qb-note">엑셀을 고친 뒤 다시 올려 주세요. 학생 면접에는 지금 쓰는 판이 그대로 쓰여요.</p></div>`
        : r.done ? `<p class="qb-done">✓ ${r.ver}판으로 바꿨어요. ${r.link && (r.link['연결_없는_기업'] || []).length ? `사이트 기관 목록과 연결되지 않은 기업: ${r.link['연결_없는_기업'].map(escapeHtml).join(', ')}` : '127곳 모두 사이트 기관 목록과 연결돼 있어요.'}</p>`
        : `<div class="qb-acts"><p>검사를 통과했어요. 바꾸면 다음 면접부터 이 판의 질문과 평가 기준이 쓰여요.</p><button type="button" class="pk-btn pri" onclick="QBankAdmin.activate(${r.ver})">이 판으로 바꾸기</button></div>`}
    </section>`;
  },
  step(t, p){ this.prog = { t, p: Math.max(1, Math.min(100, Math.round(p))) }; const el = document.getElementById('qb-run'); if(el) el.innerHTML = this.runHtml(); },
  lib(){
    if(window.XLSX && XLSX.read) return Promise.resolve();
    return new Promise((ok, no)=>{ const s = document.createElement('script');
      s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'; s.integrity = 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT'; s.crossOrigin = 'anonymous';
      s.onload = ()=>ok(); s.onerror = ()=>no(new Error('엑셀 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 해 주세요.')); document.head.appendChild(s); });
  },
  /** 서버 함수 부르기: 인터넷이 잠깐 끊기면 세 번까지 다시 (권한·형식 문제는 바로 멈춤) */
  async call(fn, args){
    for(let t = 0; ; t++){
      const { data, error } = await sb.rpc(fn, args);
      if(!error) return data;
      const m = String(error.message || error);
      if(t >= 3 || /관리자|머리글|모르는 시트|끝난 판|검사를 통과|되돌릴/.test(m) || error.code === '42501') throw new Error(m);
      await new Promise(r=>setTimeout(r, 1500 * (t + 1)));
    }
  },
  async pick(input){
    const f = input.files && input.files[0]; input.value = ''; if(!f || this.busy) return;
    if(!/\.xlsx$/i.test(f.name)) return showToast('엑셀(.xlsx) 파일만 올릴 수 있어요');
    if(!(state.currentUser && state.currentUser.isAdmin)) return showToast('관리자만 올릴 수 있어요');
    this.busy = true; this.result = null; this.ver = null; this.render();
    const wait = ()=>new Promise(r=>setTimeout(r, 30));
    try{
      this.step('엑셀 읽기 도구를 준비하는 중…', 2); await this.lib();
      this.step(`"${f.name}"에서 필요한 시트 7개만 골라 읽는 중… (15MB 파일은 10~30초 걸려요)`, 4); await wait();
      const wb = XLSX.read(await f.arrayBuffer(), { type:'array', dense:true, sheets: QB_SHEETS, cellFormula:false, cellHTML:false, cellText:false, cellStyles:false });
      const miss = QB_SHEETS.filter(n=>!wb.Sheets[n]); if(miss.length) throw new Error('엑셀에 이 시트가 없어요: ' + miss.join(', ') + ' (시트 이름을 바꾸지 말아 주세요)');
      const grid = n=>{ const ws = wb.Sheets[n]; const start = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.r : 0;
        return { start, rows: XLSX.utils.sheet_to_json(ws, { header:1, raw:true, defval:null, blankrows:true }) }; };
      const filled = r=>Array.isArray(r) && r.some(v=>v !== null && v !== '');
      this.ver = await this.call('qb_import_begin', { p_file: f.name });
      for(const n of ['기업목록', '질문은행']){
        const g = grid(n), hdr = g.rows[0] || [], body = g.rows.slice(1).filter(filled), CH = 1500;
        if(!body.length) throw new Error(`${n} 시트에 내용이 없어요`);
        for(let i = 0; i < body.length; i += CH){
          await this.call('qb_import_rows', { p_ver: this.ver, p_sheet: n, p_header: hdr, p_rows: body.slice(i, i + CH) });
          const done = Math.min(i + CH, body.length);
          this.step(`${n} 넣는 중… ${this.fmt(done)} / ${this.fmt(body.length)}줄`, n === '기업목록' ? 7 : 8 + 84 * done / body.length);
        }
        delete wb.Sheets[n];   // 다 보낸 시트는 메모리에서 뺌
      }
      this.step('평가 기준과 AI 규칙을 넣는 중…', 93);
      for(const n of QB_SHEETS.slice(2)){
        const g = grid(n), rows = g.rows.map((r, i)=>[g.start + i + 1].concat(r || [])).filter(r=>filled(r.slice(1)));
        await this.call('qb_import_rows', { p_ver: this.ver, p_sheet: n, p_header: null, p_rows: rows });
      }
      this.step('숫자를 검사하는 중…', 97);
      const res = await this.call('qb_import_check', { p_ver: this.ver });
      this.result = { ver: this.ver, file: f.name, res };
      try{ Activity.log('qbank_upload', { ver: this.ver, ok: !(res['문제'] || []).length, n: res['질문'] }); }catch(_){}
    }catch(e){
      console.warn('[면접 DB 올리기]', e);
      this.result = { err: (this.ver ? `${this.ver}판을 넣다가 멈췄어요. ` : '') + (e.message || String(e)), ver: this.ver };
    }finally{ this.busy = false; this.prog = null; await this.load(); }
  },
  async activate(ver){
    if(!confirm(`${ver}판으로 바꿀까요?\n다음 면접부터 이 판의 질문·평가 기준·AI 규칙이 쓰여요. 바로 전 판으로 되돌릴 수 있어요.`)) return;
    try{
      const link = await this.call('qb_import_activate', { p_ver: ver });
      this.result = Object.assign({}, this.result, { done: true, link });
      showToast(`${ver}판으로 바꿨어요`, 'ok');
      this.purge();
    }catch(e){ showToast('바꾸지 못했어요. ' + (e.message || e), 'warn'); }
    await this.load();
  },
  async rollback(){
    const pv = this.prev(); if(!pv) return;
    if(!confirm(`바로 전 판(${pv.ver}판)으로 되돌릴까요?\n다음 면접부터 ${pv.ver}판의 질문·평가 기준이 쓰여요.`)) return;
    try{ await this.call('qb_import_rollback', {}); this.result = null; showToast(`${pv.ver}판으로 되돌렸어요`, 'ok'); }
    catch(e){ showToast('되돌리지 못했어요. ' + (e.message || e), 'warn'); }
    await this.load();
  },
  /** 사용 중·바로 전 판 말고 오래된 판은 조금씩 지움 (뒤에서 조용히) */
  async purge(){ try{ for(let k = 0; k < 30; k++){ const n = await this.call('qb_import_purge', { p_limit: 20000 }); if(!n) break; } }catch(e){ console.warn('[면접 DB 정리]', e); } },
};
/* ---------------- 2026-11-18e AI 관련 면접 질문 ----------------
   질문은행의 'AI 활용' 묶음(qb_additions ADD-9001~, company_key 'AI00') 36개에서 면접마다 1개(9문항 이상이면 2개)를 골라
   가운데 일반 질문 자리에 넣음. 2문항(짧게)·이어하기·복습·실전 세트에는 넣지 않음. 관리자 AI 설정의 'AI 관련 면접 질문 넣기'로 끌 수 있음.
   서버는 질문 번호(qb.qid)로 질문 의도·평가 포인트·예상 꼬리질문을 읽어 꼬리질문과 채점에 씀 (학생 화면에는 질문 문장만 내려옴)
   묶음: 공통 · 보건의료 · 공공행정 · 경영사무 · IT데이터 — 학생이 고른 분야·직무·전공에 맞는 묶음 60%, 공통 40% */
const AiTopic = {
  list: null, _p: null,
  on(){ return !(typeof AiSwitch !== 'undefined' && AiSwitch.settings && AiSwitch.settings.ai_topic === false); },
  load(){
    if(this._p) return this._p;
    this._p = Promise.resolve(sb.rpc('list_ai_questions')).then(({ data, error })=>{ if(error) throw error; this.list = Array.isArray(data) ? data : []; return this.list; })
      .catch(e=>{ console.warn('[AI 관련 질문 목록]', e && e.message); this._p = null; return this.list || []; });
    return this._p;
  },
  /** 이 면접에 맞는 묶음 ('' = 공통만) */
  group(){
    const fc = state.flowCtx || {}, fid = state.selectedField ? state.selectedField.id : '';
    let dept = ''; try{ dept = (StartFlow.s && StartFlow.s.major && StartFlow.s.major.dept) || (state.currentUser && state.currentUser.dept) || ''; }catch(_){}
    const qb = fc.qbank || {}, job = [qb.job, qb.role, fc.job && fc.job.role, fc.job && fc.job.title].filter(x=>typeof x === 'string').join(' ');
    const HEALTH = /간호|보건|의학|의예|의료|임상병리|방사선|물리치료|작업치료|언어치료|언어병리|언어재활|청각|재활|약학|치위생|응급구조/;
    const IT = /컴퓨터|소프트웨어|데이터|인공지능|정보과학|정보통신|전산|빅데이터|통계/;
    if(fc.purpose === 'major'){
      if(HEALTH.test(dept)) return '보건의료'; if(IT.test(dept)) return 'IT데이터';
      if(/행정|법학|정치|사회복지|공공/.test(dept)) return '공공행정'; if(/경영|경제|회계|무역|광고|홍보|미디어|금융/.test(dept)) return '경영사무';
      return '';
    }
    if(fid === 'medical') return /행정|원무|사무|전산/.test(job) ? '' : '보건의료';
    if(qb.job === '개발' || qb.job === '데이터' || /개발자|데이터 ?분석|소프트웨어/.test(job)) return 'IT데이터';
    if(HEALTH.test(job)) return '보건의료';
    if(fid === 'gov' || fid === 'pubcorp') return '공공행정';
    if(fid === 'corp' || fid === 'startup') return '경영사무';
    return '';
  },
  _key(){ return 'zp_aiq_recent_' + ((state.currentUser && state.currentUser.id) || ''); },
  recent(){ try{ const a = JSON.parse(localStorage.getItem(this._key()) || '[]'); return Array.isArray(a) ? a : []; }catch(_){ return []; } },
  remember(ids){ try{ localStorage.setItem(this._key(), JSON.stringify(this.recent().concat(ids).slice(-14))); }catch(_){} },
  /** n개 고르기: 한 면접 안에서는 서로 다른 유형, 최근에 낸 질문은 피함 */
  pickN(n){
    const g = this.group(), noJob = !!(state.flowCtx && state.flowCtx.purpose === 'major');   // 전공·경험 면접은 지원한 곳이 없으므로 '지원하신 직무·곳'을 묻는 질문은 뺌
    const all = (this.list || []).filter(x=>x && x.question && (x.grp === '공통' || x.grp === g) && !(noJob && /지원하신/.test(x.question))), seen = this.recent(), out = [], kinds = new Set();
    for(let i = 0; i < n; i++){
      let cand = all.filter(x=>!out.includes(x) && !kinds.has(x.kind)); if(!cand.length) cand = all.filter(x=>!out.includes(x));
      const pri = cand.filter(x=>x.grp === g && g), com = cand.filter(x=>x.grp === '공통');
      let pool = (pri.length && (!com.length || Math.random() < 0.6)) ? pri : com; if(!pool.length) pool = pri.length ? pri : com; if(!pool.length) break;
      const fresh = pool.filter(x=>!seen.includes(x.id)), from = fresh.length ? fresh : pool, p = from[Math.floor(Math.random() * from.length)];
      out.push(p); kinds.add(p.kind);
    }
    return out;
  },
  item(p){ return { q: p.question, spoken: p.question, ref: '', diff: '중', qtype: p.qtype || null, lang: 'ko', aiq: { id: p.id, kind: p.kind, grp: p.grp }, qb: { qid: p.id, tier: 0, pick: null, company: '', grp: '' } }; },
  mix(questions, opt){
    opt = opt || {};
    if(!this.on() || !this.list || !this.list.length || !Array.isArray(questions)) return questions;
    if(opt.resume || opt.realSet || opt.fieldId === 'review' || questions.some(x=>x && x.aiq)) return questions;
    const n = questions.length >= 9 ? 2 : questions.length >= 3 ? 1 : 0; if(!n) return questions;
    // 바꿀 수 있는 칸: 첫 질문·마지막 질문이 아니고, 서류·인바디 리포트·기출·기업 맞춤·영어·자기소개·지원동기·마무리 질문이 아닌 일반 질문
    const FIX = ['자기소개', '지원동기', '마무리', '영어', '입사후포부'];
    const free = questions.map((x, i)=>(i >= 1 && i <= questions.length - 2 && x && !x.ib && !x.custom && !x.past && !x.co && !x.role && !x.mj && !x.slot && x.lang !== 'en' && !FIX.includes(x.qtype || '')) ? i : -1).filter(i=>i >= 0);
    if(!free.length) return questions;
    const picks = this.pickN(Math.min(n, free.length)); if(!picks.length) return questions;
    const out = questions.slice(), left = free.slice();
    picks.forEach((p, k)=>{
      // 같은 유형 칸이 있으면 그 칸(뒤쪽 것)과 바꾸고, 없으면 가운데보다 조금 뒤 칸. 2개면 앞쪽·뒤쪽으로 나눔
      const same = left.filter(i=>out[i].qtype && out[i].qtype === p.qtype);
      let at = same.length ? same[same.length - 1] : (picks.length === 2 ? (k === 0 ? left[Math.floor(left.length / 3)] : left[left.length - 1]) : left[Math.min(left.length - 1, Math.ceil(left.length / 2))]);
      if(at == null) at = left[left.length - 1];
      out[at] = this.item(p); left.splice(left.indexOf(at), 1);
    });
    this.remember(picks.map(p=>p.id));
    return out;
  },
};

/* ---------------- 2026-12-08 토론 연습 기본 점검 (DebateLocal) ----------------
   AI(debate-coach)가 없거나 꺼져 있거나 실패해도 토론·토의·발표 연습이 끝까지 가게 함 (면접의 기기 안 채점 Rubric과 같은 생각)
   반론·다른 지원자 의견은 정해 둔 예시 문장, 피드백은 말의 길이·이유·예시·받아 주는 말 같은 짜임만 봄 — 내용이 맞는지는 보지 않음 */
const DebateLocal = {
  AXES: { debate: ['claim', 'evidence', 'response', 'listening', 'attitude'], pt: ['claim', 'evidence', 'response', 'attitude'], group: ['claim', 'evidence', 'listening', 'coordination', 'attitude'] },
  REBUT: {
    debate: ['반대 입장에서는 그 방안이 오히려 부담을 키울 수 있다고 봅니다. 이에 대해 어떻게 생각하시나요?', '말씀하신 효과가 실제로 나타난다는 근거가 충분한지 의문입니다. 예상과 다르게 흘러가면 어떻게 하시겠어요?', '그 방안에 드는 비용과 시간을 생각하면 다른 방법이 더 낫지 않을까요? 왜 꼭 그 방안이어야 하나요?'],
    pt: ['발표하신 방안을 실제로 실행할 때 가장 어려운 점은 무엇이고, 어떻게 보완하시겠어요?', '예산이나 인력이 부족하다면 발표하신 방안 중 무엇부터 하시겠어요?', '그 방안의 효과는 어떻게 확인하실 생각인가요? 기준을 하나 말씀해 주세요.'],
  },
  OPEN: [
    { who: '지원자 A', view: '작게 먼저', text: '저는 비용을 적게 들이면서 바로 할 수 있는 방안부터 시작하는 게 좋다고 생각합니다. 작은 것부터 해 보고 효과를 본 뒤 넓혀 가면 어떨까요?' },
    { who: '지원자 B', view: '이용자 입장', text: '저는 실제로 이용하는 분들의 의견을 먼저 듣는 게 중요하다고 봅니다. 현장에서 불편한 점을 모르면 좋은 방안도 잘 쓰이지 않을 것 같습니다.' },
    { who: '지원자 C', view: '오래 가는 방안', text: '저는 한 번에 끝나는 행사보다 꾸준히 이어질 수 있는 제도를 만드는 쪽이 낫다고 생각합니다. 맡을 사람과 점검 방법을 같이 정해야 합니다.' },
  ],
  REPLY: [{ who: '지원자 B', text: '말씀하신 방안도 좋은데, 현장에서 바로 적용하기엔 부담이 있을 수 있을 것 같습니다.' }, { who: '지원자 C', text: '지금까지 나온 의견들이 조금씩 다른데, 어떻게 정리하면 좋을지 의견 주시겠어요?' }],
  kind(s){ const k = s && s.kind; return k === 'pt' || k === 'group' ? k : 'debate'; },
  pick(L, seed){ const t = String(seed || ''); let v = 0; for(let i = 0; i < t.length; i++) v = (v * 31 + t.charCodeAt(i)) >>> 0; return L[v % L.length]; },
  run(action, s){
    const k = this.kind(s), me = ((s && s.rounds) || []).filter(r=>r && r.role === 'me').map(r=>String(r.text || ''));
    if(action === 'open') return { members: this.OPEN.map(x=>Object.assign({}, x)), local: true };
    if(action === 'rebut') return k === 'group' ? { remarks: this.REPLY.map(x=>Object.assign({}, x)), local: true } : { rebut: this.pick(this.REBUT[k], me.join('')), point: '', local: true };
    return this.feedback(k, me);
  },
  n(t){ return String(t || '').replace(/\s/g, '').length; },
  hits(t, re){ return (String(t || '').match(re) || []).length; },
  feedback(k, me){
    const t1 = me[0] || '', t2 = me.length > 1 ? me[me.length - 1] : '', all = me.join(' '), c = v=>Math.max(1, Math.min(5, Math.round(v)));
    const STANCE = /찬성|반대|생각합니다|생각해요|제안|주장|방안은|해야\s?합니다|필요합니다|좋겠습니다/g, WHY = /왜냐하면|때문|이유|첫째|둘째|첫 번째|두 번째|우선|또한|그리고 둘째/g, EX = /예를 들어|예컨대|실제로|사례|경험|통계|조사|\d/g;
    const ACK = /말씀|지적|맞습니다|맞아요|인정|일리|공감|동의/g, TURN = /하지만|다만|그래서|보완|대신|따라서|그렇지만|그럼에도/g, PEER = /[A-D]님|말씀|의견|동의|공감/g, GATHER = /정리하면|모아|함께|공통|합쳐|모두|어떨까요|먼저.*그다음|우선.*이후/g;
    const sents = all.split(/[.?!。\n]+/).map(x=>x.trim()).filter(x=>x.length > 3), polite = sents.filter(x=>/(니다|니까|어요|아요|해요|에요|예요|까요|세요|죠|요)$/.test(x)).length;
    const ax = {
      claim: c(2 + (this.hits(t1, STANCE) ? 1 : 0) + (this.n(t1) >= 80 ? 1 : 0) + (this.n(t1) >= 150 ? 1 : 0)),
      evidence: c(1 + Math.min(2, this.hits(all, WHY)) + Math.min(2, this.hits(all, EX))),
      response: c(!t2 ? 1 : 1 + (this.n(t2) >= 60 ? 1 : 0) + (this.hits(t2, ACK) ? 1 : 0) + (this.hits(t2, TURN) ? 1 : 0) + (this.n(t2) >= 120 ? 1 : 0)),
      listening: c(1 + Math.min(3, this.hits(k === 'group' ? all : t2, k === 'group' ? PEER : ACK)) + (t2 && this.n(t2) >= 60 ? 1 : 0)),
      coordination: c(!t2 ? 1 : 1 + Math.min(3, this.hits(t2, GATHER)) + (this.n(t2) >= 80 ? 1 : 0)),
      attitude: c(!sents.length ? 2 : 2 + (polite / sents.length >= 0.7 ? 2 : polite ? 1 : 0) + (me.every(x=>this.n(x) >= 40) ? 1 : 0)),
    };
    const axes = Object.fromEntries(this.AXES[k].map(x=>[x, ax[x]])), vals = Object.values(axes), avg = vals.reduce((a, b)=>a + b, 0) / vals.length;
    const GOOD = { claim: k === 'group' ? '내 의견을 분명하게 밝혔어요.' : '입장을 분명하게 밝혔어요.', evidence: '이유와 예시를 들어 말했어요.', response: k === 'pt' ? '질문에 보완책까지 덧붙여 답했어요.' : '반론을 받아 준 뒤 다시 내 생각을 말했어요.', listening: k === 'group' ? '다른 지원자 의견을 짚으며 말했어요.' : '상대 말을 인정하는 말로 받아 주었어요.', coordination: '나온 의견을 모아 정리하려고 했어요.', attitude: '끝까지 존댓말로 차분하게 말했어요.' };
    const FIX = { claim: k === 'pt' ? '첫 문장에서 무엇을 발표할지 먼저 말해 보세요.' : k === 'group' ? '첫 문장에 내 의견을 한 줄로 먼저 말해 보세요.' : '첫 문장에 찬성인지 반대인지 먼저 밝혀 보세요.', evidence: '"이유는 두 가지입니다. 첫째… 둘째…"처럼 이유를 나누고, "예를 들어"로 예시를 하나 넣어 보세요.', response: k === 'pt' ? '질문의 핵심에 먼저 답하고 "다만 …은 …로 보완하겠습니다"를 덧붙여 보세요.' : '"말씀하신 …은 맞습니다. 다만 …"처럼 받아 준 뒤 근거를 들어 다시 말해 보세요.', listening: k === 'group' ? '"A님 말씀처럼…"하고 다른 사람 의견을 한 번 짚어 보세요.' : '반론을 한 문장으로 요약해 받은 뒤 답해 보세요.', coordination: '"정리하면 모두 …에는 동의하시니, …부터 하면 어떨까요?"처럼 의견을 모아 보세요.', attitude: '"…습니다/…요"로 끝맺고, 너무 짧게 끝내지 말고 한두 문장 더 말해 보세요.' };
    const ord = Object.entries(axes).sort((a, b)=>b[1] - a[1]);
    const strengths = ord.filter(x=>x[1] >= 4).slice(0, 2).map(x=>GOOD[x[0]]), improvements = ord.slice().reverse().filter(x=>x[1] <= 3).slice(0, 2).map(x=>FIX[x[0]]);
    if(!improvements.length) improvements.push('같은 주제로 한 번 더 해 보고, 이번엔 예시를 바꿔 말해 보세요.');
    const START = { debate: '저는 이 주제에 찬성(반대)합니다. 이유는 두 가지입니다. 첫째, … 둘째, … 예를 들어 …', group: '앞서 A님께서 말씀하신 …에 동의합니다. 여기에 …을 더하면 …할 수 있을 것 같습니다.', pt: '이번 발표에서는 …의 문제와 원인을 짚고, 해결 방안 두 가지와 기대 효과를 말씀드리겠습니다.' };
    return { score: Math.max(20, Math.min(95, Math.round(avg * 20))), axes, summary: '기본 점검이에요 — 말의 길이와 짜임만 보고 매겼어요. 내용이 맞는지는 보지 않아요.', strengths, improvements, better_start: START[k], local: true };
  },
};
