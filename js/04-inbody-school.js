// ZAVAPASS 앱 코드 04/17 — 커리어 인바디 · 학교 관리 화면 · 내 성장
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- 2026-11-03c 커리어 인바디 (Inbody) ----------------
 * 학생이 마이페이지에 학점·어학·자격·경험 수치를 적어 둠 (career_inbody 표). 학교 커리어 인바디가 연동되면 같은 칸을 자동으로 채움.
 *  - 비슷한 학생 비교: inbody_peers() — 같은 목표 분야(가능하면 같은 학년) 학생이 5명 이상일 때만, 이름 없이 분포만. 내 수치를 보탠 학생만 볼 수 있음
 *  - 예상 질문: 수치에서 실제 면접에 자주 나오는 질문을 만듦 → '질문 미리 연습'의 '내 서류·이력' 칸
 *  - 결과 조언: 면접 답변에 내 강점(자격·인턴·어학)을 말했는지, 같은 분야 학생 연습 평균과 비교 */
const OPIC_RANK = ['NL','NM','NH','IL','IM1','IM2','IM3','IH','AL'];
const Inbody = {
  d:null, peers:null, loaded:false, _p:null,
  empty(){ return { grade:'', gpa:null, gpa_max:4.5, major_gpa:null, toeic:null, toeic_speaking:'', opic:'', other_lang:'', certs:[], intern_months:null, activities:null, awards:null, volunteer_hours:null, projects:null, target_field:'', target_role:'', share_stats:false }; },
  ensure(){ if(this.loaded) return Promise.resolve(this.d); if(this._p) return this._p;
    this._p = (async()=>{ try{ if(!state.currentUser) return null; const r = await sb.from('career_inbody').select('*').eq('user_id', state.currentUser.id).maybeSingle(); if(!r.error){ this.d = r.data || null; this.loaded = true; } }catch(_){} finally{ this._p = null; } return this.d; })();
    return this._p; },
  has(){ const d = this.d; return !!(d && (d.gpa != null || d.toeic != null || d.opic || (d.certs || []).length || d.intern_months != null || d.activities != null)); },
  gpa45(d){ return d && d.gpa != null ? Math.round(d.gpa / (d.gpa_max || 4.5) * 4.5 * 100) / 100 : null; },
  fieldName(id){ const f = FIELDS.find(x=>x.id === id); return f ? f.name : ''; },
  /** 수치에서 나오는 예상 질문 (실제 면접에서 자주 묻는 것) */
  questions(d){
    d = d || this.d; if(!d) return []; const out = [], g = this.gpa45(d), certs = (d.certs || []).map(c=>c.name).filter(Boolean);
    const add = (q, why, tip)=>out.push({ q, why, tip });
    if(g != null && g < 3.3) add('학점이 높은 편은 아닌데, 그 이유와 대신 집중한 것은 무엇인가요?', `학점 ${d.gpa}/${d.gpa_max}`, '변명보다 "그 시간에 무엇을 했고 무엇이 남았는지"를 숫자로. 최근 학기 성적이 올랐다면 그 흐름을 말하세요.');
    else if(g != null && g >= 4.0) add('학점 관리를 잘하셨는데, 공부 말고 따로 해 본 경험은 무엇인가요?', `학점 ${d.gpa}/${d.gpa_max}`, '"공부만 했다"로 보이지 않게, 팀으로 일한 경험 하나를 준비하세요.');
    const lang = d.toeic >= 850 || OPIC_RANK.indexOf(d.opic) >= OPIC_RANK.indexOf('IH') || /Lv[6-8]/.test(d.toeic_speaking || '');
    if(lang) add('어학 성적이 좋은데, 실제로 외국어를 써서 일하거나 문제를 해결한 경험이 있나요?', [d.toeic ? `TOEIC ${d.toeic}` : '', d.opic ? `OPIc ${d.opic}` : '', d.toeic_speaking ? `토익스피킹 ${d.toeic_speaking}` : ''].filter(Boolean).join(' · '), '점수보다 "써 본 장면"을 말하세요. 없으면 앞으로 직무에서 어떻게 쓸지 구체적으로.');
    else if(d.toeic == null && !d.opic && !d.toeic_speaking && ['corp','pubcorp'].includes(d.target_field)) add('어학 점수가 없는데, 직무에 필요한 외국어 역량은 어떻게 준비하고 있나요?', '어학 기록 없음', '준비 계획을 날짜와 목표 점수로 말하면 성의 있게 들려요.');
    if(certs.length) add(`${certs[0]} 자격을 딴 이유와, 그 지식을 직무에서 어떻게 쓸 수 있는지 말씀해 주세요.`, `자격 ${certs.slice(0, 3).join(', ')}`, '"왜 땄는지 → 공부하며 배운 것 → 직무의 어느 일에 쓰는지" 순서로.');
    if(d.intern_months > 0) add(`인턴·현장실습 ${d.intern_months}개월 동안 맡은 일과 가장 크게 배운 점을 말씀해 주세요.`, `인턴 ${d.intern_months}개월`, '맡은 일 → 내가 바꾼 것 하나 → 결과. "보조 업무"라도 내가 한 판단을 찾으세요.');
    else if(d.intern_months === 0 && !(d.projects > 0)) add('직무 관련 실무 경험이 없는데, 그 대신 어떤 준비를 해 왔나요?', '인턴·프로젝트 없음', '수업 과제·아르바이트·동아리에서 직무와 닮은 일을 골라 "이 직무의 ○○과 같다"고 연결하세요.');
    if(d.projects > 0) add('가장 기억에 남는 프로젝트에서 본인이 맡은 역할과 결과를 말씀해 주세요.', `프로젝트 ${d.projects}개`, '팀 결과가 아니라 "제가" 한 일과 숫자 결과를 중심으로.');
    if(d.volunteer_hours >= 50) add('봉사 활동을 꾸준히 하셨는데, 가장 기억에 남는 일과 거기서 배운 점은 무엇인가요?', `봉사 ${d.volunteer_hours}시간`, '시간보다 장면 하나를 생생하게. 지원한 일과 이어지는 배움으로 마무리.');
    if(d.awards > 0) add('수상 경험 가운데 본인의 기여가 가장 컸던 것을 말씀해 주세요.', `수상 ${d.awards}번`, '상 이름보다 내가 맡은 부분과 어려움을 넘은 방법을.');
    return out;
  },
  /* ── 2026-11-17 인바디 리포트 PDF 읽기: 올리면 항목을 읽어 칸을 채우고, 그 항목을 근거로 면접 질문을 만듦 ── */
  /** 외부 AI로 보내기 전에 학번·이름·연락처를 가림 (서버 inbody-read에서도 한 번 더 가림). { text, n: 가린 곳 수 } */
  mask(text){
    let n = 0, t = String(text || ''); const hit = r=>()=>{ n++; return r; }, u = state.currentUser || {};
    const nm = String(u.name || '').replace(/\s/g, ''); if(/^[가-힣]{2,5}$/.test(nm)) t = t.replace(new RegExp(nm.split('').join('\\s?'), 'g'), hit('[이름]'));   // 로그인한 학생 본인 이름
    const sid = String(u.email || '').split('@')[0]; if(/^[A-Za-z]?\d{6,12}$/.test(sid)) t = t.replace(new RegExp(sid, 'g'), hit('[학번]'));                   // 본인 학번(로그인 아이디)
    t = t.replace(/\b\d{6}\s?-\s?[1-4]\d{6}\b/g, hit('[주민번호]'));
    t = t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, hit('[이메일]'));
    t = t.replace(/\b01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}\b/g, hit('[전화]'));
    const names = [];   // '성명 홍길동'에서 찾은 이름은 글 안의 다른 곳에서도 가림 (예: "홍길동 학생의 진단 결과")
    t = t.replace(/((?:성\s*명|학생\s*명|성함|(?<![가-힣] ?)이\s*름|Name)\s*[:：]?\s*)([가-힣](?: ?[가-힣]){1,3}(?![가-힣])|[A-Za-z]+(?: [A-Za-z]+)?)/gi, (m, a, v)=>{ n++; const k = v.replace(/\s/g, ''); if(/^[가-힣]{2,4}$/.test(k) && !names.includes(k)) names.push(k); return a + '[이름]'; });
    names.forEach(k=>{ t = t.replace(new RegExp(k.split('').join('\\s?'), 'g'), hit('[이름]')); });
    t = t.replace(/((?:학\s*번|학생\s*번호|수험\s*번호|Student\s*(?:ID|No\.?))\s*[:：]?\s*)([A-Za-z]?\d[\d-]{4,14})/gi, (m, a)=>{ n++; return a + '[학번]'; });
    t = t.replace(/(?<![\d.])\d{8,10}(?![\d.])/g, hit('[번호]'));
    return { text: t, n };
  },
  report(){ const r = this.d && this.d.report; return r && Array.isArray(r.questions) ? r : null; },
  /** 면접에 넣을 리포트 근거 질문 (AI가 리포트에서 만든 것. 없으면 빈 배열) */
  // 2026-11-27a 학교가 권한 내용(개선 방향·추천 자격증·채용공고·추천 자기소개서)에서 나온 질문은 뺌. 11-26a 전에 만들어 저장된 질문에 남아 있음 (학교 시연 4번 "C/C++ 사이드 프로젝트" 질문)
  reportQs(){ const r = this.report(); return r ? r.questions.filter(x=>x && x.q && x.basis && !/(개선\s*방향|추천\s*자격|채용\s*공고|추천\s*자기\s*소개서|자기\s*소개서\s*추천)/.test(String(x.basis))) : []; },
  /** 2026-11-27a 계정마다 아직 안 나온 질문 중에서, 근거 종류(이수 과목·경험·스킬…)가 겹치지 않게 고름.
   *  예전에는 기기(브라우저)마다 순번(zp_ibq_off)을 돌려서, 시연 노트북에서 앞서 한 면접 횟수에 따라 5·6번째 질문이 나왔음 */
  pickReportQs(n){ const L = this.reportQs(); if(!L.length) return [];
    const r = this.report() || {}, uid = (state.currentUser && state.currentUser.id) || 'anon', key = 'zp_ibq_used:' + uid + ':' + String(r.edited_at || r.at || '');
    let used = []; try{ used = JSON.parse(localStorage.getItem(key) || '[]'); if(!Array.isArray(used)) used = []; localStorage.removeItem('zp_ibq_off'); }catch(_){ used = []; }
    let fresh = L.filter(x=>!used.includes(x.q)), carry = [];
    if(fresh.length < Math.min(n, L.length)){ carry = fresh; used = []; fresh = L.filter(x=>!carry.includes(x)); }   // 남은 것을 먼저 쓰고, 모자라면 처음부터
    const sh = fresh.map(x=>[Math.random(), x]).sort((a, b)=>a[0] - b[0]).map(p=>p[1]), kind = x=>String(x.basis || '').split('·')[0].trim();
    const pick = carry.slice(); sh.forEach(x=>{ if(pick.length < n && !pick.some(p=>kind(p) === kind(x))) pick.push(x); }); sh.forEach(x=>{ if(pick.length < n && !pick.includes(x)) pick.push(x); });
    try{ localStorage.setItem(key, JSON.stringify(used.concat(pick.map(x=>x.q)).slice(-30))); }catch(_){}
    return pick.map(x=>({ q: x.q, spoken: x.q, ref: null, hint: x.why || '', qtype: /과목|이수|수강|스킬|자격/.test(String(x.basis || '')) ? 'knowledge' : 'experience', ib: { basis: x.basis, why: x.why || '' } }));   // 2026-11-26a 리포트 질문은 '경험·역량'·'전공 지식'으로 (예전에는 유형이 없어 '가치관·태도'로 되물었음)
  },
  bindReport(){
    const f = document.getElementById('ib-rp-file'); if(f) f.onchange = ()=>{ const file = f.files && f.files[0]; f.value = ''; if(file) this.readReport(file); };
    const del = document.getElementById('ib-rp-del'); if(del) del.onclick = ()=>this.removeReport();
    const on = (id, fn)=>{ const b = document.getElementById(id); if(b) b.onclick = fn; };
    on('ib-rp-edit', ()=>{ this._rpEdit = true; this.redrawReport(); const i = document.querySelector('#ib-rp-view .ib-rp-in'); if(i) i.focus(); });
    document.querySelectorAll('#ib-rp-view textarea.ib-rp-in').forEach(t=>{ const fit = ()=>{ t.style.height = 'auto'; t.style.height = Math.max(34, t.scrollHeight + 2) + 'px'; }; t.addEventListener('input', ()=>{ if(/\n/.test(t.value)) t.value = t.value.replace(/\n+/g, ' '); fit(); }); fit(); });   // 긴 값은 칸이 아래로 늘어남
    on('ib-rp-cancel', ()=>{ this._rpEdit = false; this.redrawReport(); });
    on('ib-rp-save', ()=>this.saveReportEdit(false));
    on('ib-rp-more', ()=>{ const m = document.getElementById('ib-rp-more'); if(m && document.querySelectorAll('#ib-rp-add .ib-rp-ar').length < 10) m.insertAdjacentHTML('beforebegin', this.addRowHtml()); });
    on('ib-rp-requ', ()=>this.saveReportEdit(true));
  },
  redrawReport(){ const v = document.getElementById('ib-rp-view'); if(v){ v.innerHTML = this._rpEdit ? this.editView() : ''; this.bindReport(); if(this._rpEdit) v.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } },
  RP_GROUPS: ['역량','스킬','이수 과목','경험·활동','진로','그 밖의 항목'],   // 2026-11-24 대학 커리어 인바디 칸
  addRowHtml(){ return `<div class="ib-rp-ar"><select class="ib-rp-ag" aria-label="분류">${this.RP_GROUPS.map(g=>`<option>${g}</option>`).join('')}</select><input type="text" class="ib-rp-al" maxlength="40" placeholder="항목 이름 (예: 소통협력 역량)" aria-label="항목 이름"><input type="text" class="ib-rp-av" maxlength="60" placeholder="값 (예: 86.6점 · 학과 평균 72.4)" aria-label="값"></div>`; },
  /** 2026-11-17 읽은 값을 고친 뒤(또는 그대로) 그 항목으로 면접 질문을 다시 만듦. AI가 실패해도 고친 값은 저장 */
  async saveReportEdit(regenOnly){
    const r = this.report(); if(!r || this._rpBusy) return; this._rpBusy = true;
    const say = (m, cls)=>{ const st = document.getElementById('ib-rp-st'); if(st){ st.textContent = m; st.className = 'ib-rp-st' + (cls ? ' ' + cls : ''); } };
    const t0 = Date.now();
    try{
      let items = (r.items || []).map(x=>Object.assign({}, x)), changed = 0;
      if(!regenOnly){
        document.querySelectorAll('#ib-rp-view .ib-rp-in').forEach(inp=>{ const i = +inp.dataset.i, v = String(inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 60); if(items[i] && items[i].value !== v){ items[i].value = v; changed++; } });
        items = items.filter(x=>x.value);
        document.querySelectorAll('#ib-rp-add .ib-rp-ar').forEach(row=>{ const g = row.querySelector('.ib-rp-ag').value, l = row.querySelector('.ib-rp-al').value.replace(/\s+/g, ' ').trim().slice(0, 40), v = row.querySelector('.ib-rp-av').value.replace(/\s+/g, ' ').trim().slice(0, 60); if(l && v && items.length < 30){ items.push({ group: g, label: l, value: v }); changed++; } });
        if(!changed){ this._rpEdit = false; this.redrawReport(); say('바뀐 값이 없어요.'); return; }
      }
      document.querySelectorAll('#ib-rp-save, #ib-rp-cancel, #ib-rp-requ, #ib-rp-edit').forEach(b=>{ b.disabled = true; });
      say(regenOnly ? '질문을 다시 만드는 중이에요… 10~20초쯤 걸려요.' : '고친 값으로 질문을 다시 만드는 중이에요… 10~20초쯤 걸려요.');
      const fs = (typeof StartFlow !== 'undefined' && StartFlow.s) || {};
      let data = null, fail = '';
      try{
        const { data: d, error } = await Promise.race([sb.functions.invoke('inbody-read', { body: { items, dept: (fs.major && fs.major.dept) || '', target: (this.d && this.d.target_role) || '' } }), new Promise((_, rej)=>setTimeout(()=>rej(new Error('시간이 오래 걸려요')), 50000))]);
        if(error) throw new Error(await this.fnErr(error, '질문을 만들지 못했어요'));
        if(!d || d.error) throw new Error((d && (d.message || d.error)) || '질문을 만들지 못했어요');
        data = d;
      }catch(e){ fail = (e && e.message) || '질문을 만들지 못했어요'; console.warn('[리포트 질문 다시 만들기]', e); }
      if(regenOnly && !(data && (data.questions || []).length)){ say('질문을 다시 만들지 못했어요. ' + fail + ' 잠시 뒤 다시 눌러 주세요.', 'warn'); return; }
      const rep2 = Object.assign({}, r, { items: (data && (data.items || []).length) ? data.items.slice(0, 30) : items });
      if(changed) rep2.edited_at = new Date().toISOString();
      const newQ = !!(data && (data.questions || []).length);
      if(newQ){ rep2.questions = data.questions.slice(0, 6); if(data.summary) rep2.summary = data.summary; }
      const { error: se } = await sb.from('career_inbody').update({ report: rep2, updated_at: new Date().toISOString() }).eq('user_id', state.currentUser.id);
      if(se){ say('저장하지 못했어요. ' + friendlyErr(se), 'warn'); return; }
      this.d = Object.assign({}, this.d || {}, { report: rep2 }); this._rpEdit = false; await this.renderMy();
      try{ localStorage.removeItem('zp_ibq_off'); }catch(_){}
      try{ Activity.log('inbody_report_edit', { changed, regen: newQ, ms: Date.now() - t0 }); }catch(_){}
      say(newQ ? (changed ? `값 ${changed}개를 고치고 질문 ${rep2.questions.length}개를 다시 만들었어요.` : `질문 ${rep2.questions.length}개를 다시 만들었어요.`) : `값 ${changed}개는 고쳤지만 질문은 다시 만들지 못했어요(${fail}). '질문 다시 만들기'를 눌러 주세요.`, newQ ? 'ok' : 'warn');
      try{ if(typeof StartFlow !== 'undefined' && StartFlow.s && !StartFlow.s.page) StartFlow.render(); }catch(_){}
    }catch(e){ console.warn('[리포트 값 고치기]', e); say('고치지 못했어요. 잠시 뒤 다시 해 주세요.', 'warn'); }
    finally{ this._rpBusy = false; document.querySelectorAll('#ib-rp-save, #ib-rp-cancel, #ib-rp-requ, #ib-rp-edit').forEach(b=>{ b.disabled = false; }); }
  },
  // 2026-11-24 서버 오류를 학생이 읽을 수 있는 말로 (영어 오류 문구가 그대로 보이던 것)
  async fnErr(error, fallback){
    let j = null; try{ if(error && error.context && typeof error.context.json === 'function') j = await error.context.json(); }catch(_){}
    if(j && j.error === 'limit') return '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 내일 다시 해 주세요.';
    const st = error && error.context && error.context.status;
    if(st === 401 || st === 403) return '로그인이 끝났어요. 다시 로그인한 뒤 해 주세요.';
    if(j && j.message && /[가-힣]/.test(j.message)) return j.message;
    return fallback;
  },
  async readReport(file){
    if(this._rpBusy) return; this._rpBusy = true;
    const say = (m, cls)=>{ const st = document.getElementById('ib-rp-st'); if(st){ st.textContent = m; st.className = 'ib-rp-st' + (cls ? ' ' + cls : ''); } };
    const lb = document.getElementById('ib-rp-lb'); if(lb) lb.classList.add('busy');
    const t0 = Date.now();
    try{
      say('리포트를 읽는 중이에요…');
      const text = await DocText.extract(file, m=>say(m));
      const mk = this.mask(text);
      say(`항목을 찾는 중이에요… 보통 20초쯤 걸려요.${mk.n ? ` (학번·이름 등 ${mk.n}곳은 가리고 읽어요)` : ''}`);
      const fs = (typeof StartFlow !== 'undefined' && StartFlow.s) || {};
      const ocr = !!DocText.lastOcr;
      // 스캔본(사진 속 글자를 읽은 것)은 그래프 숫자의 짝이 섞이기 쉬워, AI에게 주의 문구를 글 앞에 붙여 보냄
      const OCR_NOTE = '[읽는 방법 주의] 아래 글은 스캔한 그림에서 글자를 읽은 것이라 줄 순서가 섞여 있고 오타가 있을 수 있다. 그래프에서 나온 숫자는 어느 항목의 값인지 분명할 때만 쓴다. 숫자와 항목 이름의 짝이 분명하지 않으면 그 숫자는 items와 questions에 넣지 않는다(틀린 짝을 만드는 것보다 빼는 것이 낫다).\n\n';
      const body = { text: (ocr ? OCR_NOTE : '') + mk.text.slice(0, 24000 - (ocr ? OCR_NOTE.length : 0)), dept: (fs.major && fs.major.dept) || '', target: (this.d && !this.d.report && this.d.target_role) || '' };   // 앞서 올린 리포트에서 온 희망 직무는 보내지 않음 (다른 학생 리포트에 섞이지 않게)
      const { data, error } = await Promise.race([sb.functions.invoke('inbody-read', { body }), new Promise((_, rej)=>setTimeout(()=>rej(new Error('리포트를 읽는 데 시간이 오래 걸려요. 잠시 뒤 다시 올려 주세요.')), 75000))]);
      if(error) throw new Error(await this.fnErr(error, '리포트를 읽지 못했어요. 잠시 뒤 다시 올려 주세요.'));
      if(!data || data.error) throw new Error((data && (data.message || data.error)) || '리포트를 읽지 못했어요');
      const F = data.fields || {}, n = Object.keys(F).filter(k=>F[k] != null && F[k] !== '' && !(Array.isArray(F[k]) && !F[k].length) && k !== 'gpa_max').length;
      if(data.is_report === false && !n && !(data.items || []).length) throw new Error('인바디 리포트로 보이지 않아요. 학교에서 받은 리포트 파일인지 확인해 주세요.');
      if(!n && !(data.items || []).length) throw new Error('리포트에서 항목을 찾지 못했어요. 글자가 또렷한 PDF로 다시 올려 주세요.');
      // 리포트 내용으로 칸을 바꿈: 리포트에 없는 수치 칸은 비움 (다른 학생·예전 값이 섞이지 않게). 목표 분야·직무·비교 동의는 그대로
      const row = { user_id: state.currentUser.id, updated_at: new Date().toISOString() };
      ['grade','gpa','major_gpa','toeic','toeic_speaking','opic','other_lang','intern_months','projects','activities','awards','volunteer_hours'].forEach(k=>{ row[k] = (F[k] != null && F[k] !== '') ? F[k] : null; });
      row.gpa_max = F.gpa != null ? (F.gpa_max || 4.5) : 4.5;
      if(F.target_role) row.target_role = F.target_role; else if(this.d && this.d.report) row.target_role = null;   // 앞서 올린 리포트의 희망 직무가 남지 않게
      row.certs = (Array.isArray(F.certs) ? F.certs : []).map(c=>({ name: String(c).slice(0, 40) })).slice(0, 15);
      row.report = { file: String(file.name || '리포트').slice(0, 80), at: new Date().toISOString(), portfolio: data.portfolio || null, items: (data.items || []).slice(0, 30), questions: (data.questions || []).slice(0, 6), summary: data.summary || '', masked: (mk.n || 0) + (data.masked || 0), filled: n, ocr };
      const { error: se } = await sb.from('career_inbody').upsert(row, { onConflict:'user_id' });
      if(se) throw new Error('읽은 내용을 저장하지 못했어요. ' + friendlyErr(se));
      this.d = Object.assign({}, this.d || {}, row); this.loaded = true; this.peers = null;
      try{ Activity.log('inbody_report', { fields: n, items: row.report.items.length, questions: row.report.questions.length, masked: row.report.masked, ms: Date.now() - t0 }); }catch(_){}
      this._rpBusy = false;
      await this.renderMy();
      const H = row.report.portfolio;   // 2026-11-24 대학 커리어 인바디 칸으로 읽음
      const got = H ? [['역량', (H.comp || []).length], ['스킬', (H.skills || []).length], ['과목', (H.courses || []).length], ['활동', (H.extra || []).length + (H.selfd || []).length]].filter(x=>x[1]).map(x=>x[0] + ' ' + x[1] + '개').join(' · ') : '';
      say(`커리어 인바디를 반영했어요. ${got ? got + '를 읽고 ' : ''}면접 질문 ${row.report.questions.length}개를 만들었어요.`
        + (ocr ? ' 스캔본이라 숫자를 틀리게 읽었을 수 있어요. 아래 \'읽은 값 고치기\'로 꼭 확인해 주세요.' : ''), 'ok');
      try{ if(typeof StartFlow !== 'undefined' && StartFlow.s && !StartFlow.s.page) StartFlow.render(); }catch(_){}
    }catch(e){ console.warn('[인바디 리포트]', e); say((e && e.message) || '리포트를 읽지 못했어요.', 'warn'); }
    finally{ this._rpBusy = false; const l2 = document.getElementById('ib-rp-lb'); if(l2) l2.classList.remove('busy'); }
  },
  async removeReport(){
    if(!confirm('올린 커리어 인바디 내용과 거기서 만든 면접 질문을 지울까요?')) return;
    const { error } = await sb.from('career_inbody').update({ report: null, updated_at: new Date().toISOString() }).eq('user_id', state.currentUser.id);
    if(error) return showToast('지우지 못했어요. ' + friendlyErr(error), 'warn');
    if(this.d) this.d.report = null; await this.renderMy(); showToast('리포트를 지웠어요.', 'ok');
  },
  /* ── 2026-11-24 커리어 인바디 화면 (모든 학생 공통) ──
     대학 커리어 인바디(포트폴리오) 구성 그대로: 머리(전공·학년·희망 직무) · 강점/보완 · 역량 프로필(그래프) · 역량 수치(직무 요구 대비) · 보유 스킬 Top 15
     · 이수 과목(직무과목 이수율, H/M/L) · 경험 & 활동 · AI 추천 자기소개서 · 강점/약점/개선 방향 · 추천 자격증 · 관련 채용공고 + 리포트에서 만든 면접 질문.
     예전에 쓰던 직접 입력 칸(학점·어학·자격 수치)·비슷한 학생 비교는 없앰 */
  hal(){ const r = this.report(); return r && r.portfolio && typeof r.portfolio === 'object' ? r.portfolio : null; },
  ciUp(label){ return `<label class="ci-btn" id="ib-rp-lb"><input type="file" id="ib-rp-file" accept="${DocText.ACCEPT}" hidden><span id="ib-rp-lbt">${escapeHtml(label)}</span></label>`; },
  ciRadar(comp){
    const n = comp.length, S = 300, cx = S / 2, cy = S / 2, R = S * 0.34, E = escapeHtml;
    const pt = (i, v)=>[cx + R * v / 100 * Math.sin(2 * Math.PI * i / n), cy - R * v / 100 * Math.cos(2 * Math.PI * i / n)];
    const poly = vals=>vals.map((v, i)=>pt(i, v).map(x=>x.toFixed(1)).join(',')).join(' ');
    let g = [100, 80, 60, 40, 20].map(lv=>`<polygon points="${poly(comp.map(()=>lv))}" fill="${lv === 100 ? '#fbf7f3' : 'none'}" stroke="#eadfd6"/>`).join('');
    g += comp.map((_, i)=>{ const p = pt(i, 100); return `<line x1="${cx}" y1="${cy}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" stroke="#eadfd6"/>`; }).join('');
    g += [40, 80].map(lv=>`<text x="${cx + 3}" y="${(cy - R * lv / 100 + 3).toFixed(1)}" font-size="9" fill="#b3a79d">${lv}</text>`).join('');
    g += `<polygon points="${poly(comp.map(c=>c.req))}" fill="none" stroke="#9c9088" stroke-width="1.6" stroke-dasharray="5 4"/>`;
    g += `<polygon points="${poly(comp.map(c=>c.score))}" fill="rgba(196,71,31,.16)" stroke="#c4471f" stroke-width="2.2" stroke-linejoin="round"/>`;
    comp.forEach((c, i)=>{ const p = pt(i, c.score), l = pt(i, 128), anc = Math.abs(l[0] - cx) < 8 ? 'middle' : (l[0] > cx ? 'start' : 'end'), low = c.gap != null && c.gap < -5;
      g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.6" fill="#fff" stroke="#c4471f" stroke-width="2"/>`;
      g += `<text x="${l[0].toFixed(1)}" y="${l[1].toFixed(1)}" font-size="12" fill="${low ? '#a12e28' : '#2b2521'}" text-anchor="${anc}" font-weight="700">${E(c.name)}</text>`;
      g += `<text x="${l[0].toFixed(1)}" y="${(l[1] + 15).toFixed(1)}" font-size="11" fill="#8a7d73" text-anchor="${anc}">${c.score}${c.gap != null ? ` / 요구 ${c.req}` : ''}</text>`; });
    return `<svg viewBox="-80 -14 ${S + 160} ${S + 40}" class="ci-rd" role="img" aria-label="역량 프로필 그래프">${g}</svg>`; },
  ciRing(a, b){ const r = 34, c = 2 * Math.PI * r, p = b ? Math.min(1, a / b) : 0;
    return `<svg viewBox="0 0 84 84" class="ci-ring" role="img" aria-label="직무과목 이수율 ${a}/${b}"><circle cx="42" cy="42" r="${r}" fill="none" stroke="#f1ebe5" stroke-width="9"/><circle cx="42" cy="42" r="${r}" fill="none" stroke="#3f6fb5" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 42 42)"/><text x="42" y="40" text-anchor="middle" font-size="17" font-weight="700" fill="#2b2521">${a}/${b}</text><text x="42" y="56" text-anchor="middle" font-size="9.5" fill="#8a7d73">직무과목</text></svg>`; },
  ciQs(r, how){ const E = escapeHtml; if(!r || !(r.questions || []).length) return '';
    return `<div class="ci-qs"><div class="ci-qh"><h3>이 리포트에서 나오는 면접 질문</h3><small>${how || '면접을 시작하면 이 가운데 2개가 근거와 함께 나오고, 꼬리질문도 이 질문에 붙어요.'}</small><button type="button" class="ib-rp-lk" id="ib-rp-requ">질문 다시 만들기</button></div>
      <ol>${r.questions.map(x=>`<li><b>${E(x.q)}</b><div><span class="ci-bs">근거 · ${E(x.basis)}</span>${x.why ? `<small>${E(x.why)}</small>` : ''}</div></li>`).join('')}</ol></div>`; },
  ciHtml(){
    const E = escapeHtml, r = this.report(), me = state.currentUser || {};
    const st = '<p class="ib-rp-st" id="ib-rp-st" role="status"></p>';
    let h = this.hal();
    if(!r) return `<div class="ci" id="ci-root"><div class="ci-hero empty"><div><p class="ci-k">커리어 인바디</p><h2>학교 커리어 인바디를 올려 주세요</h2><p>취업진로지원센터에서 받은 커리어 인바디(포트폴리오) PDF를 올리면 역량·스킬·이수 과목·활동을 아래처럼 정리하고, 그 내용으로 면접 질문을 만들어요. 학번·이름은 가리고 읽어요.</p></div>${this.ciUp('PDF 올리기')}</div>${st}
      <div class="ci-ghost"><div class="ci-gc"><h3>역량 프로필</h3><div class="ci-sk1"></div></div><div class="ci-gc"><h3>역량 수치 <small>내 점수 vs 직무 요구</small></h3><div class="ci-sk2"></div><div class="ci-sk2"></div><div class="ci-sk2"></div><div class="ci-sk2"></div></div>
      <div class="ci-gc wide"><h3>보유 스킬 · 이수 과목 · 경험 &amp; 활동 · AI 추천 자기소개서 · 강점 / 약점 / 개선 방향</h3><p>리포트를 올리면 이 자리에 채워져요.</p></div></div></div>`;
    const when = r.at ? formatDateFull(r.at) : '';
    const fileLine = `<span>리포트 반영됨${when ? ' · ' + E(when) : ''}</span>${r.masked ? `<span>개인정보 ${r.masked}곳 가림</span>` : ''}`;
    const foot = `<p class="ci-foot">${(r.items || []).length ? '읽은 값이 틀렸다면 <button type="button" class="ib-rp-lk" id="ib-rp-edit">읽은 값 고치기</button> · ' : ''}<button type="button" class="ib-rp-lk" id="ib-rp-del">리포트 지우기</button>${r.edited_at ? ' <small>직접 고친 값이 있어요</small>' : ''}</p><div id="ib-rp-view"></div>`;
    // 2026-11-24 어떤 리포트든 대학 화면 하나로 보여 줌 (예전 형식 안내·'대학 양식 PDF 올리기' 버튼 없앰). 읽지 못한 칸은 숨김
    if(!h) h = { profile: { grade: (this.d && this.d.grade) || '', target_job: (this.d && this.d.target_role) || '' } };
    const pf = h.profile || {}, comp = (h.comp || []).map(c=>Object.assign({}, c, { req: Math.max(0, Math.min(100, c.gap != null ? c.score - c.gap : c.score)) }));
    const byGap = comp.slice().sort((a, b)=>(a.gap == null ? 0 : a.gap) - (b.gap == null ? 0 : b.gap)), worst = byGap.find(c=>c.gap != null && c.gap < -5);
    const avg = comp.length ? Math.round(comp.reduce((s, c)=>s + c.score, 0) / comp.length) : null, met = comp.filter(c=>c.gap != null && c.gap >= 0).length;
    const sub = [pf.major, pf.grade ? (pf.grade === '졸업' ? '졸업(예정)' : pf.grade + '학년') : ''].filter(Boolean).join(' · ');
    const bars = byGap.map(c=>{ const cls = c.gap == null ? 'ok' : c.gap < -5 ? 'lo' : c.gap < 0 ? 'mid' : 'ok';
      return `<div class="ci-bar ${cls}"><div class="ci-bh"><span>${E(c.name)}</span><b>${c.score}</b>${c.gap != null ? `<em>${c.gap > 0 ? '+' : ''}${c.gap}</em>` : ''}</div><div class="ci-bt"><i class="me" style="width:${Math.max(0, Math.min(100, c.score))}%"></i>${c.gap != null ? `<i class="rq" style="left:${c.req}%"></i>` : ''}</div></div>`; }).join('');
    const rate = /^(\d+)\/(\d+)$/.exec(h.course_rate || ''), courses = h.courses || []; const hasHml = courses.some(c=>(c.h + c.m + c.l) > 0);
    const hml = c=>{ const t = (c.h + c.m + c.l) || 1; return `<div class="ci-hml" title="H ${c.h} · M ${c.m} · L ${c.l}"><i class="h" style="width:${c.h / t * 100}%"></i><i class="m" style="width:${c.m / t * 100}%"></i><i class="l" style="width:${c.l / t * 100}%"></i></div><span class="ci-hn">${c.h}·${c.m}·${c.l}</span>`; };
    const tl = L=>L.map(x=>`<li><i></i><b>${E(x.name)}</b>${x.period ? `<small>${E(x.period)}</small>` : ''}</li>`).join('');
    const intro = h.intro || {}, paras = String(intro.text || '').split(/\n+/).filter(Boolean);
    const card = (cls, title, body)=>`<div class="ci-card ${cls || ''}">${title}${body}</div>`;
    const sec = [];
    sec.push(`<div class="ci-hero"><div><p class="ci-k">커리어 인바디</p><h2>${E(me.name || '')}${sub ? ` <small>${E(sub)}</small>` : ''}</h2>
      <div class="ci-hb">${pf.target_job ? `<span class="job">희망 직무 · ${E(pf.target_job)}</span>` : ''}${fileLine}</div></div>
      <div class="ci-hs">${avg != null ? `<div class="ci-sc"><b>${avg}</b><small>역량 평균</small></div>` : ''}${comp.some(c=>c.gap != null) ? `<div class="ci-sc"><b>${met}/${comp.length}</b><small>직무 요구 충족</small></div>` : ''}${this.ciUp('다른 리포트 올리기')}</div></div>${st}`);
    if((h.strong || []).length || (h.weak || []).length) sec.push(`<div class="ci-tags">${(h.strong || []).length ? `<div><small>강점</small>${h.strong.map(x=>`<i class="g">${E(x)}</i>`).join('')}</div>` : ''}${(h.weak || []).length ? `<div><small>보완</small>${h.weak.map(x=>`<i class="r">${E(x)}</i>`).join('')}</div>` : ''}</div>`);
    if(comp.length) sec.push(`<div class="ci-g2">${comp.length >= 3 ? card('', '<h3>역량 프로필<small><i class="ci-lg"></i>내 역량 <i class="ci-lg rq"></i>직무 요구</small></h3>', this.ciRadar(comp)) : ''}
      ${card('', '<h3>역량 수치<small>모자란 순서 · 세로선 = 직무 요구</small></h3>', bars + (worst ? `<p class="ci-tip">가장 큰 차이 · <b>${E(worst.name)}</b> (${worst.gap}) — 면접에서 이 부분을 어떻게 보완하는지 물을 수 있어요.</p>` : ''))}</div>`);
    if((h.skills || []).length) sec.push(card('', `<h3>보유 스킬 Top ${h.skills.length}</h3>`, `<div class="ci-skills">${h.skills.map((x, i)=>`<i><b>${i + 1}</b>${E(x)}</i>`).join('')}</div>`));
    const cHtml = (rate || courses.length) ? card('', `<h3>이수 과목${courses.length ? ` <small>${courses.length}과목${hasHml ? ' · 과목별 역량 연관 H·M·L' : ''}</small>` : ''}</h3>`, `<div class="ci-crs">${rate ? this.ciRing(+rate[1], +rate[2]) : ''}<div class="ci-cl${hasHml ? '' : ' nh'}">${courses.map(c=>`<div class="ci-cr"><span>${E(c.name)}</span>${hasHml ? hml(c) : ''}</div>`).join('')}${courses.length && hasHml ? '<p class="ci-lgd"><i class="h"></i>높음 <i class="m"></i>보통 <i class="l"></i>낮음</p>' : ''}</div></div>`) : '';
    const aHtml = ((h.extra || []).length || (h.selfd || []).length) ? card('', '<h3>경험 &amp; 활동</h3>', `${(h.extra || []).length ? `<p class="ci-st">비교과 프로그램</p><ul class="ci-tl">${tl(h.extra)}</ul>` : ''}${(h.selfd || []).length ? `<p class="ci-st">자기주도 활동</p><ul class="ci-tl">${tl(h.selfd)}</ul>` : ''}`) : '';
    if(cHtml || aHtml) sec.push(cHtml && aHtml ? `<div class="ci-g2">${cHtml}${aHtml}</div>` : cHtml + aHtml);
    if(paras.length) sec.push(card('ai', '<h3>AI 추천 자기소개서<small>학교 리포트에 들어 있는 글 · 면접 질문 근거로도 써요</small></h3>', `${(intro.keywords || []).length ? `<div class="ci-kw">${intro.keywords.map(x=>`<i>${E(x)}</i>`).join('')}</div>` : ''}${intro.title ? `<h4>${E(intro.title)}</h4>` : ''}<div class="ci-intro" id="ci-intro">${paras.map((p, i)=>`<p${i ? ' class="more"' : ''}>${E(p)}</p>`).join('')}</div>${paras.length > 1 ? '<button type="button" class="ib-rp-lk" id="ci-intro-tg">전체 보기</button>' : ''}`));
    const sw = [['g', '강점', h.good], ['w', '약점', h.bad], ['f', '개선 방향', h.fix]].filter(x=>(x[2] || []).length);
    if(sw.length) sec.push(`<div class="ci-g3">${sw.map(([c, t, L])=>card('ci-sw ' + c, `<h3>${t}</h3>`, `<ul>${L.map(x=>`<li>${E(x)}</li>`).join('')}</ul>`)).join('')}</div>`);
    const ce = (h.certs_reco || []).length ? card('', '<h3>추천 자격증</h3>', `<div class="ci-certs">${h.certs_reco.map(x=>`<i>${E(x)}</i>`).join('')}</div>`) : '';
    const jb = (h.jobs || []).length ? card('', '<h3>관련 채용공고</h3>', h.jobs.map(x=>`<div class="ci-jb"><b>${E(x.company)}</b><span>${E(x.title)}</span><small>${x.date ? '~' + E(x.date) : ''}</small></div>`).join('')) : '';
    if(ce || jb) sec.push(ce && jb ? `<div class="ci-g2">${ce}${jb}</div>` : ce + jb);
    sec.push(this.ciQs(r)); sec.push(foot);
    return `<div class="ci" id="ci-root">${sec.join('')}</div>`; },
  /** 읽은 값 고치기 칸 (리포트에서 만든 항목을 고쳐 질문을 다시 만듦) */
  editView(){ const r = this.report(); if(!r) return ''; const E = escapeHtml;
    const groups = []; (r.items || []).forEach(x=>{ const g = x.group || '그 밖의 항목'; let o = groups.find(y=>y.g === g); if(!o) groups.push(o = { g, L: [] }); o.L.push(x); });
    return `<div class="ci-card ci-edit"><h3>읽은 값 고치기<small>틀리게 읽은 값을 고쳐 주세요. 값을 비우면 그 항목은 빠져요. 고친 값으로 면접 질문을 다시 만들어요.</small></h3>
      <div class="ib-rp-items ed">${groups.map(o=>`<div class="ib-rp-g"><small>${E(o.g)}</small><ul>${o.L.map(x=>`<li><span>${E(x.label)}</span><textarea class="ib-rp-in" rows="1" data-i="${(r.items || []).indexOf(x)}" maxlength="60" aria-label="${E(x.label)} 값">${E(x.value)}</textarea></li>`).join('')}</ul></div>`).join('')}</div>
      <div class="ib-rp-add" id="ib-rp-add"><small>빠진 항목 추가</small>${[0, 1].map(()=>this.addRowHtml()).join('')}<button type="button" class="ib-rp-lk" id="ib-rp-more">+ 한 줄 더</button></div>
      <div class="ib-rp-eb"><button type="button" class="btn btn-solid btn-sm" id="ib-rp-save">저장하고 질문 다시 만들기</button><button type="button" class="btn btn-outline btn-sm" id="ib-rp-cancel">취소</button></div></div>`; },
  async renderMy(){
    const box = document.getElementById('mp-ib'); if(!box) return;
    if(!box.querySelector('#ci-root')) box.innerHTML = '<p class="ib-load">불러오는 중…</p>';
    this.loaded = false; await this.ensure();
    box.innerHTML = this.ciHtml();
    this.bindReport();
    const tg = document.getElementById('ci-intro-tg'); if(tg) tg.onclick = ()=>{ const it = document.getElementById('ci-intro'); const open = it.classList.toggle('open'); tg.textContent = open ? '접기' : '전체 보기'; };
  },
  /* ── 결과 화면: 예전 직접 입력 수치로 만들던 조언은 없앰 (2026-11-24 대학 양식으로 바꾸며) ── */
  async renderResult(){ const box = document.getElementById('ib-result'); if(box){ box.hidden = true; box.innerHTML = ''; } },
};

/* ---------------- 2026-11-03d 학교 관리 화면 (School) ----------------
 * 관리자·교직원·학과 담당이 로그인하면 바로 열림 (학생 화면은 '학생 화면 보기'로).
 * 보이는 범위는 DB가 정함 (007 can_see_user): 관리자·교직원은 모든 학생, 학과 담당은 맡은 학과 학생만. 서류는 학생이 공유를 켠 경우만 (008).
 *  - 현황: 숫자 4개, 주별 연습 추이, 학과별 이용, 많이 고른 기업, 도움이 필요한 학생
 *  - 학생: 목록·거르기 → 상세(점수 추이, 기록, 인바디, 서류, 준비 현황, 상담 메모)
 *  - 연습 기록: 거르기·엑셀(CSV) 내려받기
 *  - 의견·공지 (관리자·교직원), 권한 관리 (관리자) */
const SC_ROLE = { admin:'관리자', staff:'교직원', dept:'학과 담당', student:'학생' };
const SC_CAN = [
  ['학생 현황·연습 기록 보기', '모든 학과', '모든 학과', '맡은 학과만', '본인 것만'],
  ['학생 커리어 인바디 보기', '✓', '✓', '맡은 학과만', '본인 것만'],
  ['학생 자기소개서·이력서 보기', '✓', '학생이 공유한 것만', '맡은 학과 + 학생이 공유한 것만', '본인 것만'],
  ['상담 메모 쓰기', '✓', '✓', '맡은 학과만', '–'],
  ['공지 보내기 · 의견 답장', '✓', '✓', '–', '–'],
  ['권한 부여 · 이용 중지', '✓', '–', '–', '–'],
  ['면접관 목소리 · AI 설정', '✓', '–', '–', '–'],
  ['면접 연습', '✓', '✓', '✓', '✓'],
];
/* 2026-11-09c 보고서 모양 — 화면과 인쇄 창(rpPrint)에 같이 씀 */
const RP_CSS = `
.rp-doc{font-family:Pretendard,'Pretendard Variable',-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1f2329;background:#fff;border:1px solid #e6e3dd;border-radius:14px;padding:32px 36px;max-width:980px;margin:0 auto;box-shadow:0 1px 2px rgba(0,0,0,.03);font-size:13.5px;line-height:1.55;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.rp-top{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:2px solid #1f2329;padding-bottom:14px;margin-bottom:18px;}
.rp-brand{margin:0 0 4px;font-size:12px;font-weight:700;color:#c8441c;letter-spacing:.02em;}
.rp-top h1{margin:0;font-size:22px;letter-spacing:-.01em;}
.rp-meta{margin:6px 0 0;font-size:12px;color:#6b6f76;}
.rp-made{margin:0;font-size:11.5px;color:#6b6f76;text-align:right;white-space:nowrap;}
.rp-note{background:#fff7e6;color:#8a5a00;border-radius:8px;padding:8px 12px;font-size:12.5px;}
.rp-sec{margin:0 0 20px;} .rp-sec h2{break-after:avoid;page-break-after:avoid;} .rp-kpis,.rp-sum,.rp-bands,.rp-grow,.rp-t tr,.rp-top{break-inside:avoid;page-break-inside:avoid;}
.rp-sec h2{font-size:14.5px;margin:0 0 10px;padding-left:9px;border-left:3px solid #c8441c;}
.rp-sum{background:#f7f6f3;border-radius:10px;padding:12px 16px;margin-bottom:12px;}
.rp-sum p{margin:3px 0;} .rp-sum b{color:#1f2329;}
.rp-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;}
.rp-kpi{border:1px solid #e6e3dd;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:2px;}
.rp-kpi span{font-size:11.5px;color:#6b6f76;} .rp-kpi b{font-size:21px;letter-spacing:-.01em;} .rp-kpi small{font-size:11px;color:#6b6f76;}
.rp-d{font-size:11.5px;font-weight:700;white-space:nowrap;} .rp-d.up{color:#1f7a45;} .rp-d.down{color:#c0392b;} .rp-d.same{color:#8a8f96;font-weight:500;}
.rp-t{width:100%;border-collapse:collapse;font-size:12.5px;}
.rp-t th{background:#f3f2ef;font-weight:600;color:#4a4f56;text-align:left;padding:7px 8px;border-bottom:1px solid #dcd9d3;white-space:nowrap;}
.rp-t td{padding:7px 8px;border-bottom:1px solid #eeece8;vertical-align:middle;}
.rp-t .r{text-align:right;} .rp-t td .rp-d{margin-left:4px;}
.rp-t tr.rp-total td{font-weight:700;background:#faf9f7;border-top:1px solid #cfccc6;}
.rp-two{display:grid;grid-template-columns:1fr 1fr;gap:20px;}
.rp-bands{list-style:none;margin:0;padding:0;display:grid;gap:7px;}
.rp-bands li{display:grid;grid-template-columns:72px 1fr 44px 38px;align-items:center;gap:8px;font-size:12.5px;}
.rp-bands i{display:block;height:10px;background:#f0eeea;border-radius:5px;overflow:hidden;} .rp-bands em{display:block;height:100%;background:#c8441c;border-radius:5px;}
.rp-bands b{text-align:right;font-weight:600;} .rp-bands small{color:#8a8f96;text-align:right;}
.rp-grow{margin:12px 0 0;font-size:12.5px;background:#f2f8f4;color:#1f4d33;border-radius:8px;padding:8px 12px;}
.rp-empty{color:#8a8f96;font-size:12.5px;margin:4px 0;}
.rp-foot{margin-top:6px;padding-top:10px;border-top:1px solid #e6e3dd;font-size:11px;color:#8a8f96;}
.rp-h3{margin:0 0 8px;font-size:12.5px;color:#55555c;font-weight:700;} .rp-t + .rp-h3{margin-top:14px;} .rp-sec .rp-kpis + .rp-two{margin-top:14px;}
.rp-ax li{grid-template-columns:96px 1fr 30px 22px;}
@media(max-width:760px){ .rp-doc{padding:20px 16px;} .rp-top{flex-direction:column;} .rp-made{text-align:left;} .rp-kpis{grid-template-columns:repeat(2,1fr);} .rp-two{grid-template-columns:1fr;} .rp-t{font-size:12px;} .rp-sec{overflow-x:auto;} }
`;
try{ document.head.insertAdjacentHTML('beforeend', '<style id="rp-css">' + RP_CSS + '\n.rp-wrap{margin-top:4px;} .rp-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;} .rp-ctl select{height:36px;border:1px solid var(--c-line-strong,#d3d0ca);border-radius:8px;padding:0 10px;font:inherit;background:#fff;}</style>'); }catch(_){}
const School = {
  view:'overview', d:null, hideTest: (()=>{ try{ return localStorage.getItem('zp_hide_test') === '1'; }catch(_){ return false; } })(), f:{ q:'', college:'', dept:'', chip:'' }, rf:{ days:30, field:'', dept:'', q:'', shown:200 }, sel:null, fb:null, nt:null, fbAll:false, rl:null, rlf:'', edit:null,
  G(id){ return document.getElementById(id); },
  role(){ const u = state.currentUser; return u ? (u.role || (u.isAdmin ? 'admin' : u.isStaff ? 'staff' : 'student')) : 'student'; },
  can(what){ const r = this.role(); return what === 'view' ? ['admin','staff','dept'].includes(r) : what === 'manage' ? ['admin','staff'].includes(r) : what === 'admin' ? r === 'admin' : false; },
  isOn(){ return typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS && this.can('view'); },
  afterLogin(){ if(!this.isOn()) return false; this.d = null; openAdminScreen('sch-overview'); return true; },
  /** 대학: 관리자 화면 하나에 예전 기능과 학교 관리를 합침. 교직원·학과 담당은 학교 관리 칸만 */
  allowView(v){ if(!this.isOn() || this.can('admin')) return true; if(!/^sch-/.test(v)) return false; if(v === 'sch-roles') return false; if(v === 'sch-talk') return this.can('manage'); return true; },
  adaptAdmin(){
    const G = ADMIN_GROUPS;
    if(!this._adapted){ this._adapted = true;
      G.today.label = '현황'; G.today.views = [['sch-overview','현황'],['sch-report','보고서'],['overview','할 일 · 요약'],['live','지금 접속 · 접속 기록']];
      G.today.views.splice(1, 0, ['sch-growth','역량 성장']);   // 2026-12-03 DEV-03
      G.today.views.splice(2, 0, ['sch-tasks','연습 과제']);   // 2026-12-07 DEV-04 교직원 연습 과제 (아래 SchoolTasks)
      G.users.label = '학생'; G.users.views = [['sch-students','학생'],['users','계정 관리'],['beta','연습 진행표']];   // 2026-11-09c '기간 끝난 사람'도 뺌 (학교는 이용 기간 없음)   // 대학는 가입하면 바로 열려서 '서류 합격 승인' 없음
      G.questions.views = G.questions.views.filter(([v])=>v !== 'reportcall' && v !== 'sttfix');   // '후기 부탁할 사람' 빼고, '음성 인식 바로잡기'는 AI · 비용으로
      G.results.views = [['sch-records','연습 기록'],['records','면접 기록 (자세히)'],['realset','실전 세트 · 자기소개'],['hardq','점수 낮은 질문'],['export','엑셀로 내려받기 (전체)']];
      G.talk.views = [['sch-talk','의견 · 공지'],['feedback','의견 · 오류 신고 (자세히)'],['notices','공지 보내기 (자세히)']];
      const st = G.settings; delete G.settings; G.roles = { label:'권한 관리', views:[['sch-roles','권한 관리']] }; G.settings = st;
      { const k = st.views.findIndex(([v])=>v === 'devtest'); st.views.splice(k < 0 ? st.views.length : k, 0, ['sttfix','음성 인식 바로잡기']); }
      // 2026-11-09c 개발·운영사용 메뉴(크레딧·즉석 문장·기본 목소리·문제 확인)는 '운영 도구'로 따로 접어 둠
      { const OPS = ['tccredit','ttslive','voice','devtest']; G.ops = { label:'운영 도구', views: st.views.filter(([v])=>OPS.includes(v)) }; st.views = st.views.filter(([v])=>!OPS.includes(v)); st.label = 'AI 설정'; }
      const side = document.querySelector('#screen-admin .admin-sidebar'), talk = side && side.querySelector('[data-group="talk"]'), set = side && side.querySelector('[data-group="settings"]');
      if(talk && set && !side.querySelector('[data-group="roles"]')){ const b = talk.cloneNode(true); b.dataset.group = 'roles'; b.classList.remove('active'); b.querySelectorAll('.menu-badge').forEach(x=>x.remove());
        const svg = b.querySelector('svg'); if(svg) svg.innerHTML = '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'; side.insertBefore(b, set); }
      if(set && !side.querySelector('[data-group="ops"]')){ const b = set.cloneNode(true); b.dataset.group = 'ops'; b.classList.remove('active'); b.classList.add('amb-ops'); b.querySelectorAll('.menu-badge').forEach(x=>x.remove());
        const svg = b.querySelector('svg'); if(svg) svg.innerHTML = '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-2.5z"/>'; set.after(b);
        { const tb = set.querySelector('#tts-nav-badge'), nm = b.querySelector('.amb-name'); if(tb && nm) nm.appendChild(tb); } }   // 즉석 문장 숫자는 운영 도구로
    }
    const TXT = !this.can('admin') ? { today:['현황','학과별 이용 · 역량 성장 · 보고서'], users:['학생','점수 추이 · 상담 메모 · 서류'], results:['연습 결과','기록 목록 · 엑셀 내려받기'], talk:['소통','학생 의견 답장 · 공지'] } : { today:['현황','학과별 이용 · 역량 성장<br>보고서 · 할 일'], users:['학생','학생 상세 · 계정<br>연습 진행표'], results:['연습 결과','연습 기록 · 실전 세트 · 엑셀'], questions:['질문','질문 · 녹음 · 실제 후기'], talk:['소통','의견 · 공지'], roles:['권한 관리','관리자 · 교직원 · 학과 담당'], settings:['AI 설정','AI 켜기 · 횟수<br>면접관 목소리 · 음성 인식'], ops:['운영 도구','크레딧 · 개발용<br>학교 담당자는 안 써도 돼요'] };
    document.querySelectorAll('#screen-admin .admin-menu-btn[data-group]').forEach(b=>{ const g = G[b.dataset.group], vs = g ? g.views.filter(([v])=>this.allowView(v)) : [];
      b.hidden = !vs.length; if(vs.length) b.onclick = ()=>showAdminView(vs[0][0]);
      const t = TXT[b.dataset.group], nm = b.querySelector('.amb-name'), ds = b.querySelector('.amb-desc'); if(t && nm && nm.firstChild && nm.firstChild.nodeType === 3) nm.firstChild.nodeValue = t[0] + ' '; if(t && ds) ds.innerHTML = t[1]; });
    const u = state.currentUser || {}, r = this.role(), tag = this.G('a3-role-tag'), sc = this.G('schl-scope');
    if(tag) tag.textContent = SC_ROLE[r] || '관리자';
    if(sc) sc.innerHTML = r === 'dept' ? `맡은 학과 <b>${escapeHtml((u.scopeDepts || []).join(', ') || '없음')}</b>` : r === 'staff' ? '모든 학과 학생' : '';
    const af = this.G('afind'); if(af) af.hidden = !this.can('admin');   // 예전 관리 기능 찾기는 관리자만
    const st = document.querySelector('#screen-admin .admin-sidebar-title'); if(st) st.textContent = r === 'admin' ? '관리자 메뉴' : `${SC_ROLE[r]} 메뉴`;
  },
  STALE: 15 * 60000,
  // 2026-12-09 교직원이 학교 관리를 종일 열어 두면 아침에 읽은 자료로 현황·'과제 0회'·보고서·엑셀이 만들어지던 것 → 읽은 지 15분이 넘었으면 메뉴를 누를 때 다시 읽음 (과제 칸도 d.at이 바뀌면 다시 읽음)
  show(sub){ if(this.d && !this._ldP && Date.now() - (this.d.at || 0) > this.STALE) this.d = null; this.view = sub; this.closeStudent(); if(sub !== 'roles') this.edit = null; this.paintNav(); if(!this.d){ const uid = (state.currentUser || {}).id; if(!this._ldP || this._ldUid !== uid){ this._ldUid = uid; const p = this._ldP = Promise.resolve().then(()=>this.load()).catch(e=>console.warn('[학교 관리 불러오기]', e)).finally(()=>{ if(this._ldP === p) this._ldP = null; }); } } else this.render(); },   // 2026-12-08 처음 불러오는 중에 메뉴를 누르면 표 8개 전체 읽기가 누른 만큼 겹쳐 돌던 것 — 읽는 중이면 그 결과를 기다림(다 읽으면 마지막 고른 화면을 그림)
  /** 2026-11-12z2 시안 45~51: 교직원·학과 담당은 위 글자 메뉴 하나로 (관리자는 기존 메뉴 그대로) */
  paintNav(){ const on = this.isOn(), adm = this.can('admin'), sc = document.getElementById('screen-admin'), nv = this.G('schl-tnav');
    if(sc){ sc.classList.toggle('schl-lite', on && !adm); sc.classList.toggle('adm-lite', on && adm); } if(!nv) return; nv.hidden = !on; if(!on) return;
    const av = state.adminView || ('sch-' + this.view);
    if(adm && AdminPg.isOps(av)){ const k = AdminPg.navOf(av);
      nv.innerHTML = `<a href="javascript:void(0)" class="tn-back" onclick="School.open('overview')">← 학교 관리</a>` + AdminPg.NAV.map(([v, t])=>`<a href="javascript:void(0)"${v === k ? ' aria-current="page"' : ''} onclick="showAdminView('${v === 'questions' ? 'qbank' : v}')">${t}</a>`).join(''); return; }
    const L = [['overview','현황'],['students','학생'],['records','연습 기록'],['growth','역량 성장'],['tasks','연습 과제'],['report','보고서']].concat(this.can('manage') ? [['talk','의견·공지']] : []).concat(adm ? [['roles','설정']] : []);
    const cur = /^sch-/.test(av) ? av.slice(4) : ({ overview:'overview', live:'overview', records:'records', realset:'records', hardq:'records', export:'records', notices:'talk' })[av] || this.view;
    nv.innerHTML = L.map(([v, t])=>`<a href="javascript:void(0)"${v === cur ? ' aria-current="page"' : ''} onclick="School.open('${v}')">${t}</a>`).join(''); },
  ph(title, desc, prev){ return `<div class="schl-ph"><div><h2>${title}</h2><p>${desc}</p></div>${prev ? `<button type="button" class="btn btn-outline schl-prev" onclick="${prev}">이전으로</button>` : ''}</div>`; },
  async rejectSuspended(profile){
    if(!profile || profile.status !== '이용 중지') return false;
    try{ await sb.auth.signOut(); }catch(_){}
    state.currentUser = null; showScreen('screen-login');
    showToast('이용이 중지된 계정이에요. 학교 담당자에게 문의해 주세요.', 'warn'); return true;
  },
  views(){
    const v = [['overview','현황','학과별 이용 · 연습 추이 · 많이 고른 기업'],['report','보고서','기간별 이용 보고서 · 인쇄 · 엑셀'],['students','학생','점수 추이 · 상담 메모 · 서류·인바디'],['records','연습 기록','기록 목록 · 엑셀 내려받기']];
    v.splice(4, 0, ['growth','역량 성장','역량 7가지 처음 → 최근 · 학과별 · 학생별']);   // 2026-12-03
    v.splice(5, 0, ['tasks','연습 과제','학생에게 연습 과제 내기 · 누가 했는지 확인']);   // 2026-12-07 DEV-04
    if(this.can('manage')) v.push(['talk','의견·공지','학생 의견 답장 · 공지 보내기']);
    if(this.can('admin')) v.push(['roles','권한 관리','관리자·교직원·학과 담당 지정'], ['voice','면접관 목소리','10명 목소리 · AI 설정 (관리 도구)']);
    return v;
  },
  async open(view){
    if(!this.can('view')){ showToast('관리자·교직원·학과 담당만 들어갈 수 있어요.'); return; }
    view = view || 'overview';
    const v = view === 'voice' ? 'ivvoice' : 'sch-' + view;
    const sc = document.querySelector('.screen.active');
    if(sc && sc.id === 'screen-admin') showAdminView(v); else await openAdminScreen(v);
  },
  toStudent(){ this.closeStudent(); goDashboard(); },
  menu(e){ if(e) e.stopPropagation(); const m = this.G('schl-menu'), b = this.G('schl-user-btn'); const open = m.style.display === 'none'; m.style.display = open ? '' : 'none'; b.setAttribute('aria-expanded', String(open));
    if(open) setTimeout(()=>document.addEventListener('click', this._mc = ()=>this.closeMenu(), { once:true }), 0); },
  closeMenu(){ const m = this.G('schl-menu'); if(m) m.style.display = 'none'; const b = this.G('schl-user-btn'); if(b) b.setAttribute('aria-expanded', 'false'); },
  paintHead(){ try{ this.adaptAdmin(); }catch(_){} },
  _oldHead(){
    const u = state.currentUser || {}, r = this.role();
    this.G('schl-role-tag').textContent = SC_ROLE[r];
    this.G('schl-scope').innerHTML = r === 'dept' ? `맡은 학과 <b>${escapeHtml((u.scopeDepts || []).join(', ') || '없음')}</b>` : r === 'staff' ? '모든 학과 학생' : '모든 학과 학생 · 권한 관리';
    this.G('schl-name').textContent = u.name || ''; this.G('schl-avatar').textContent = (u.name || '관').slice(0, 1);
  },
  paintSide(){ try{ renderAdminSubtabs(state.adminView); }catch(_){} },
  _oldSide(){
    const box = this.G('schl-side');
    box.innerHTML = this.views().map(([v, l, d])=>`<button type="button" class="schl-nav${v === this.view ? ' on' : ''}" data-v="${v}" ${v === this.view ? 'aria-current="page"' : ''}><b>${l}${v === 'talk' && this.fbNew ? `<span class="schl-badge">${this.fbNew}</span>` : ''}</b><small>${d}</small></button>`).join('');
    box.querySelectorAll('[data-v]').forEach(b=>b.onclick = ()=>this.open(b.dataset.v));
  },
  deptOf(p){ if(p.dept) return [p.college || '', p.dept]; const m = String(p.note || '').match(/^(\S+대학)\s+(\S+)$/); return m ? [m[1], m[2]] : ['', '']; },
  async load(){
    const seq = this._ldSeq = (this._ldSeq || 0) + 1, uid = (state.currentUser || {}).id;   // 2026-12-08 '새로고침'·'테스트 계정 제외'를 빨리 여러 번 누르면 늦게 끝난 앞 읽기가 새 설정 결과를 덮던 것 — 마지막 읽기만 씀
    const main = this.G('schl-main'); main.innerHTML = '<p class="schl-load">학생 정보를 불러오는 중…</p>';
    const q = p=>Promise.resolve(p).then(r=>r, e=>({ error:e }));
    const since30 = new Date(Date.now() - 30 * 86400000).toISOString();
    const [pf, em, rc, ib, rs, ps, al, db] = await Promise.all([
      q(sbAll(()=>sb.from('profiles').select('id,name,note,role,college,dept,scope_depts,status,created_at,phone,is_test').order('created_at', { ascending:false }))),
      q(sbAll(()=>sb.rpc('school_user_emails').order('id'))),   // 2026-12-02 아래 넷도 1,000줄에서 잘리던 것 → 끝까지 나눠 받음
      q(sbAll(()=>sb.from('interview_records').select('id,user_id,field_id,field_name,company_id,company_name,score,question_count,duration_label,created_at,mode,set_kind').order('created_at', { ascending:false }))),
      q(sbAll(()=>sb.from('career_inbody').select('*').order('user_id'))),
      q(sbAll(()=>sb.from('user_resumes').select('user_id,file_name,cv_file_name,updated_at,cv_updated_at,share_staff,share_staff_at').order('user_id'))),
      q(sbAll(()=>sb.from('prep_state').select('user_id,experiences,prep,updated_at').order('user_id'))),
      q(sbAll(()=>sb.from('activity_log').select('user_id,created_at').eq('event', 'login').gte('created_at', since30).order('created_at', { ascending:false }), 20000)),
      q(sbAll(()=>sb.from('debate_practice').select('id,user_id,kind,org,score,feedback,created_at').order('created_at', { ascending:false }))),   // 2026-11-10 토론·토의·발표 연습 (보고서)
    ]);
    const errs = [[pf, '학생'], [rc, '연습 기록'], [ib, '인바디'], [rs, '서류'], [ps, '준비 현황']].filter(([r])=>r && r.error).map(([r, n])=>`${n}: ${r.error.message || r.error}`);
    const emails = {}; ((em && em.data) || []).forEach(x=>{ emails[x.id] = x.email; });
    const hideT = this.hideTest; const people = ((pf && pf.data) || []).filter(p=>!(hideT && p.is_test)).map(p=>{ const [c, d] = this.deptOf(p); return Object.assign({}, p, { email: emails[p.id] || '', college: c, dept: d, dept0: p.dept || '', role: p.role || 'student' }); });   // 2026-12-09 dept0: 실제 학과 칸 — 과제 대상은 이것만 봄(아래 TaskCalc.pd)
    const by = {}; ((rc && rc.data) || []).forEach(r=>{ (by[r.user_id] = by[r.user_id] || []).push(r); });
    const ibm = {}; ((ib && ib.data) || []).forEach(x=>{ ibm[x.user_id] = x; });
    const rsm = {}; ((rs && rs.data) || []).forEach(x=>{ rsm[x.user_id] = x; });
    const psm = {}; ((ps && ps.data) || []).forEach(x=>{ psm[x.user_id] = x; });
    const last = {}; ((al && al.data) || []).forEach(x=>{ if(!last[x.user_id]) last[x.user_id] = x.created_at; });
    const students = people.filter(p=>p.role === 'student').map(p=>{
      const rr = by[p.id] || [], sc = rr.filter(r=>r.score != null);
      const prep = psm[p.id] || null; let done = 0; try{ Object.values((prep && prep.prep) || {}).forEach(g=>Object.values(g || {}).forEach(x=>{ if(x && x.done) done++; })); }catch(_){}
      return Object.assign(p, { recs: rr, n: rr.length, lastAt: rr[0] ? rr[0].created_at : null, lastScore: sc[0] ? sc[0].score : null,
        avg: sc.length ? Math.round(sc.reduce((a, r)=>a + r.score, 0) / sc.length) : null, recent3: sc.length ? Math.round(sc.slice(0, 3).reduce((a, r)=>a + r.score, 0) / Math.min(3, sc.length)) : null,
        trend: sc.slice(0, 10).reverse().map(r=>r.score), ib: ibm[p.id] || null, docs: rsm[p.id] || null, prepN: done, expN: prep && Array.isArray(prep.experiences) ? prep.experiences.length : 0, loginAt: last[p.id] || null });
    });
    const sid = new Set(students.map(x=>x.id)), sMap = {}; students.forEach(x=>{ sMap[x.id] = x; });
    const recs = ((rc && rc.data) || []).filter(r=>sid.has(r.user_id));
    const dbs = ((db && !db.error && db.data) || []).filter(r=>sid.has(r.user_id));
    if(seq !== this._ldSeq || (state.currentUser || {}).id !== uid) return;   // 그사이 다른 계정으로 바뀌었으면 쓰지 않음
    this.d = { people, pMap: Object.fromEntries(people.map(p=>[p.id, p])), students, sMap, recs, dbs, errs, at: Date.now() };
    if(this.can('manage')) this.loadFbCount();
    this.render();
  },
  async loadFbCount(){ try{ const r = await sb.from('feedback').select('id', { count:'exact', head:true }).eq('status', '새 글'); this.fbNew = r.count || 0; this.paintSide(); }catch(_){} },
  render(){
    const main = this.G('schl-main'); if(!main || !this.d) return;
    try{ AdminPg.subHome(); }catch(_){}
    const fn = this.view === 'roles' && this.edit ? 'vRoleEdit' : ({ overview:'vOverview', report:'vReport', students:'vStudents', records:'vRecords', growth:'vGrowth', tasks:'vTasks', talk:'vTalk', roles:'vRoles' }[this.view] || 'vOverview');
    main.innerHTML = (this.d.errs.length ? `<p class="schl-warn">일부 자료를 읽지 못했어요 (${escapeHtml(this.d.errs.map(x=>String(x).split(':')[0]).join(' · '))}). ${state.currentUser && state.currentUser.isAdmin ? '(' + escapeHtml(this.d.errs.join(' · ')) + ') supabase/clone/007~010 적용을 확인해 주세요.' : '인터넷 연결을 확인한 뒤 다시 열어 주세요. 계속되면 담당자에게 알려 주세요.'}</p>` : '') + this[fn]();   // 2026-12-09 교직원에게 영어 원문·개발자용 SQL 안내가 보이던 것 → 무엇을 못 읽었는지만 (SQL 안내는 관리자에게만)
    this.bind(main);
    if(this.view === 'talk') this.loadTalk();
    if(this.view === 'roles' && !this.edit) this.loadRoleLog();
    if(this.view === 'roles' && this.edit) this.bindRoleEdit(main);
    try{ AdminPg.subUnder(); }catch(_){}
  },
  /** 2026-12-09 찾기 칸에 한글을 치다 0.2초 쉬면 화면 전체를 다시 그리며 칸을 새로 만들어, 조합 중이던 글자가 쪼개지던 것('이수' → '잇ㅜ') →
      새 화면을 따로 그린 뒤 찾기 칸은 그대로 두고 나머지만 바꿔 끼움 (칸이 한 번도 화면에서 빠지지 않아 조합·커서가 이어짐). 모양이 다르면 예전처럼 다시 그림 */
  renderKeep(id){
    const main = this.G('schl-main'), live = this.G(id);
    const full = ()=>{ const pos = live ? live.selectionStart : null; this.render(); const n = this.G(id); if(n){ n.focus(); try{ if(pos != null) n.setSelectionRange(pos, pos); }catch(_){} } };
    if(!main || !live || !main.contains(live) || !this.d) return full();
    const tmp = document.createElement('div'), G0 = this.G;
    try{ this.G = k=>k === 'schl-main' ? tmp : (tmp.querySelector('#' + k) || G0.call(this, k)); this.render(); }catch(e){ this.G = G0; console.warn('[찾기 다시 그리기]', e); return full(); } finally{ this.G = G0; }
    const neu = tmp.querySelector('#' + id); if(!neu) return full();
    const mk = document.createComment('keep'); neu.replaceWith(mk);
    try{ AdminPg.subHome(); }catch(_){}   // 하위 메뉴 줄을 main 밖으로 옮긴 뒤 바꿔 끼움 (안 그러면 앞 화면 조각과 함께 지워짐)
    const graft = (L, T)=>{
      let lc = live; while(lc.parentNode !== L) lc = lc.parentNode;
      let tc = mk; while(tc.parentNode !== T) tc = tc.parentNode;
      [...L.childNodes].forEach(n=>{ if(n !== lc) L.removeChild(n); });
      let before = true; [...T.childNodes].forEach(n=>{ if(n === tc){ before = false; return; } if(before) L.insertBefore(n, lc); else L.appendChild(n); });
      if(tc === mk) return;
      [...lc.attributes].forEach(a=>{ if(!tc.hasAttribute(a.name)) lc.removeAttribute(a.name); }); [...tc.attributes].forEach(a=>lc.setAttribute(a.name, a.value));
      graft(lc, tc);
    };
    try{ graft(main, tmp); }catch(e){ console.warn('[찾기 다시 그리기]', e); return full(); }
    try{ AdminPg.subUnder(); }catch(_){}
  },
  /* ── 작은 도우미 ── */
  ago(iso){ if(!iso) return '–'; const d = Math.round((new Date().setHours(0,0,0,0) - new Date(iso).setHours(0,0,0,0)) / 86400000); return d <= 0 ? '오늘' : d === 1 ? '어제' : d < 7 ? `${d}일 전` : d < 31 ? `${Math.floor(d / 7)}주 전` : formatDateShort(iso); },   // 2026-12-09 24시간 단위로 세 어제 밤 연습이 '오늘', 그제 저녁이 '어제'로 보이던 것 → 기기 날짜로
  fName(id){ const f = FIELDS.find(x=>x.id === id); return f ? f.name : (id || ''); },
  inScope(){ const r = this.role(), u = state.currentUser || {}; if(r !== 'dept') return null; return new Set(u.scopeDepts || []); },
  depts(){ const sc = this.inScope(); const out = []; Object.entries(UNIV_DEPTS).forEach(([c, ds])=>ds.forEach(d=>{ if(!sc || sc.has(d)) out.push([c, d]); })); return out; },
  spark(v){ if(!v || v.length < 2) return '<span class="schl-dim">–</span>'; const w = 84, h = 24, x = i=>2 + i * (w - 4) / (v.length - 1), y = s=>h - 3 - (Math.max(0, Math.min(100, s)) / 100) * (h - 6);
    const up = v[v.length - 1] - v[0]; return `<svg class="schl-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="최근 점수 ${v.join(', ')}"><polyline points="${v.map((s, i)=>`${x(i).toFixed(1)},${y(s).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--schl-ink2)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(v.length - 1).toFixed(1)}" cy="${y(v[v.length - 1]).toFixed(1)}" r="2.5" fill="${up >= 0 ? 'var(--schl-up)' : 'var(--schl-down)'}"/></svg>`; },
  kpi(label, val, sub){ return `<div class="schl-kpi"><span>${label}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`; },
  weekKey(t){ const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); },
  /* ── 현황 ── */
  vOverview(){
    const { students, recs } = this.d, now = Date.now(), D = 86400000;
    const r30 = recs.filter(r=>now - new Date(r.created_at) < 30 * D), r60 = recs.filter(r=>{ const a = now - new Date(r.created_at); return a >= 30 * D && a < 60 * D; });
    const act7 = new Set(recs.filter(r=>now - new Date(r.created_at) < 7 * D).map(r=>r.user_id)).size;
    const avg = a=>{ const s = a.filter(r=>r.score != null); return s.length ? Math.round(s.reduce((x, r)=>x + r.score, 0) / s.length) : null; };
    const a30 = avg(r30), a60 = avg(r60), newM = students.filter(p=>now - new Date(p.created_at) < 30 * D).length;
    // 주별 연습 (8주)
    const w0 = this.weekKey(now), weeks = []; for(let i = 7; i >= 0; i--) weeks.push({ k: w0 - i * 7 * D, n: 0, s: [] });
    recs.forEach(r=>{ const w = weeks.find(x=>x.k === this.weekKey(r.created_at)); if(w){ w.n++; if(r.score != null) w.s.push(r.score); } });
    // 학과별
    const sc = this.inScope(), rows = {};
    students.forEach(p=>{ if(!p.dept) return; const k = p.dept; const o = rows[k] = rows[k] || { c: p.college, d: p.dept, n:0, act:0, r30:0, sc:[], last:null }; o.n++; if(p.n) o.act++; p.recs.forEach(r=>{ if(now - new Date(r.created_at) < 30 * D) o.r30++; if(r.score != null) o.sc.push(r.score); }); if(p.lastAt && (!o.last || p.lastAt > o.last)) o.last = p.lastAt; });
    const deptRows = Object.values(rows).sort((a, b)=>b.n - a.n || a.d.localeCompare(b.d, 'ko'));
    // 많이 고른 기업
    const co = {}; recs.forEach(r=>{ if(r.company_name){ const o = co[r.company_name] = co[r.company_name] || { n:0, people:new Set(), sc:[] }; o.n++; o.people.add(r.user_id); if(r.score != null) o.sc.push(r.score); } });
    const coRows = Object.entries(co).sort((a, b)=>b[1].n - a[1].n).slice(0, 8), coMax = coRows.length ? coRows[0][1].n : 1;
    const fld = {}; recs.forEach(r=>{ const k = r.field_name || this.fName(r.field_id); if(k) fld[k] = (fld[k] || 0) + 1; });
    // 도움이 필요한 학생
    const help = [];
    students.forEach(p=>{ if(!p.n){ if(now - new Date(p.created_at) > 7 * D) help.push([p, '가입 후 연습 없음', 'none']); }
      else if(now - new Date(p.lastAt) > 14 * D) help.push([p, `${Math.floor((now - new Date(p.lastAt)) / D)}일째 연습 없음`, 'idle']);
      else if(p.recent3 != null && p.recent3 < 60) help.push([p, `최근 평균 ${p.recent3}점`, 'low']); });
    try{ SchoolHelp.kick(); SchoolHelp.more(students, help); }catch(e){ console.warn('[상담 참고]', e); }   // 2026-12-08 점수 떨어짐·과제 0회·한마디 안 읽음 더함 (js/04 끝 SchoolHelp)
    const maxW = Math.max(1, ...weeks.map(w=>w.n)), lastW = weeks[weeks.length - 1];
    const W = 640, H = 170, pb = 26, pt = 18, bw = 44, gap = (W - 40 - bw * 8) / 7;
    const bars = weeks.map((w, i)=>{ const h = w.n ? Math.max(3, (H - pb - pt) * w.n / maxW) : 0, x = 20 + i * (bw + gap), y = H - pb - h, d = new Date(w.k), lab = `${d.getMonth() + 1}/${d.getDate()}`, a = w.s.length ? Math.round(w.s.reduce((p, c)=>p + c, 0) / w.s.length) : null;
      const r = Math.min(4, h / 2); const path = h ? `M${x},${H - pb} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${H - pb} Z` : '';
      const show = i === weeks.length - 1 || (w.n === maxW && w.n > 0);
      return `<g class="schl-bar" tabindex="0" aria-label="${lab} 주: ${w.n}회${a != null ? `, 평균 ${a}점` : ''}"><title>${lab} 주 · 연습 ${w.n}회${a != null ? ` · 평균 ${a}점` : ''}</title><rect x="${x - gap / 2}" y="${pt}" width="${bw + gap}" height="${H - pb - pt}" fill="transparent"/>${path ? `<path d="${path}"/>` : ''}${show && w.n ? `<text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" class="v">${w.n}</text>` : ''}<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="t">${lab}</text></g>`; }).join('');
    return this.ph('학생들의 연습 흐름을 확인해요', '교직원용 · 담당 범위의 학생 연습만 모아 보여 줘요.') + `<div class="schl-head"><div><h2>현황</h2><p>${sc ? `맡은 학과(${escapeHtml([...sc].join(', '))}) 학생만 보여요.` : '학생 계정만 셌어요 (관리자·교직원 연습은 빠져요).'} 숫자는 관리 화면을 연 시점 기준이에요.</p></div><div class="schl-headr"><label class="schl-tog"><input type="checkbox" data-hidetest ${this.hideTest ? 'checked' : ''}> 테스트 계정 빼고 보기</label><button type="button" class="schl-btn" data-reload="1">새로 불러오기</button></div></div>
      <div class="schl-kpis">${this.kpi('학생', `${students.length}명`, newM ? `최근 30일 새로 가입 ${newM}명` : '')}${this.kpi('최근 7일 연습한 학생', `${act7}명`, students.length ? `전체의 ${Math.round(act7 / students.length * 100)}%` : '')}${this.kpi('최근 30일 연습', `${r30.length}회`, r60.length ? `그 전 30일 ${r60.length}회` : '')}${this.kpi('최근 30일 평균 점수', a30 != null ? `${a30}점` : '–', a30 != null && a60 != null ? `그 전 30일보다 ${a30 >= a60 ? '+' : ''}${a30 - a60}점` : '')}</div>
      <div class="schl-pg"><div><section class="schl-card"><div class="schl-card-h"><h3>다음 상담에 참고 <span class="schl-count">${help.length}</span></h3><small>가입 후 7일 넘게 연습 없음 · 14일 넘게 쉬는 중 · 최근 3회 평균 60점 미만${(()=>{ try{ return SchoolHelp.sub(); }catch(_){ return ''; } })()}</small></div>
        ${help.length ? `<ul class="schl-help">${help.slice(0, 10).map(([p, why, k, ex])=>`<li><button type="button" class="schl-link" data-stu="${p.id}"><b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.dept || '')}</small></button><span class="schl-tags"><span class="schl-tag ${k}">${escapeHtml(why)}</span>${ex ? SchoolHelp.tags(ex) : ''}</span><span class="schl-dim">${p.n ? `연습 ${p.n}회 · 마지막 ${this.ago(p.lastAt)}` : `가입 ${this.ago(p.created_at)}`}${(()=>{ try{ return SchoolHelp.recBtn(p); }catch(_){ return ''; } })()}</span></li>`).join('')}</ul>${help.length > 10 ? `<button type="button" class="schl-btn ghost" data-gochip="help">${help.length - 10}명 더 보기</button>` : ''}` : '<p class="schl-empty">지금은 따로 챙길 학생이 없어요.</p>'}${(()=>{ try{ return SchoolHelp.note(); }catch(_){ return ''; } })()}</section>
      </div><aside class="zp-aside schl-aside"><b>이용 결과 공유</b><p>기간·학과·집계 기준을 확인하고 이용 보고서를 내려받아요.</p><div class="schl-acts"><button type="button" class="btn btn-outline" onclick="School.open('report')">보고서 만들기</button></div></aside></div>
      <details class="schl-more"><summary>학과별·주별 이용과 관심 기관</summary>
      <section class="schl-card"><div class="schl-card-h"><h3>주별 연습 횟수</h3><small>최근 8주 · 막대에 마우스를 올리면 그 주 평균 점수</small></div>
        ${recs.length ? `<svg class="schl-weeks" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 8주 연습 횟수, 이번 주 ${lastW.n}회"><line x1="12" x2="${W - 12}" y1="${H - pb}" y2="${H - pb}" class="base"/>${bars}</svg>` : '<p class="schl-empty">아직 연습 기록이 없어요.</p>'}</section>
      <div class="schl-two">
        <section class="schl-card"><div class="schl-card-h"><h3>학과별 이용</h3><small>연습한 학생 비율 · 최근 30일 연습 횟수</small></div>
          ${deptRows.length ? `<table class="schl-table"><thead><tr><th>학과</th><th class="r">학생</th><th>연습한 학생</th><th class="r">30일 연습</th><th class="r">평균</th><th>최근</th></tr></thead><tbody>${deptRows.map(o=>{ const pc = Math.round(o.act / o.n * 100), a = o.sc.length ? Math.round(o.sc.reduce((x, y)=>x + y, 0) / o.sc.length) : null;
            return `<tr class="schl-click" data-godept="${escapeHtml(o.d)}" tabindex="0"><td><b>${escapeHtml(o.d)}</b><small>${escapeHtml(o.c)}</small></td><td class="r">${o.n}</td><td><span class="schl-meter" aria-hidden="true"><i style="width:${pc}%"></i></span><span class="schl-num">${o.act}명 · ${pc}%</span></td><td class="r">${o.r30}</td><td class="r">${a != null ? a : '–'}</td><td>${this.ago(o.last)}</td></tr>`; }).join('')}</tbody></table>` : '<p class="schl-empty">학과 정보가 있는 학생이 없어요.</p>'}</section>
        <section class="schl-card"><div class="schl-card-h"><h3>많이 고른 기업·기관</h3><small>기업·직무 맞춤 면접 기준</small></div>
          ${coRows.length ? `<ul class="schl-hbars">${coRows.map(([n, o])=>{ const a = o.sc.length ? Math.round(o.sc.reduce((x, y)=>x + y, 0) / o.sc.length) : null; return `<li title="${escapeHtml(n)} · ${o.n}회 · 학생 ${o.people.size}명${a != null ? ` · 평균 ${a}점` : ''}"><span class="nm">${escapeHtml(n)}</span><span class="bar"><i style="width:${Math.round(o.n / coMax * 100)}%"></i></span><span class="schl-num">${o.n}회 · ${o.people.size}명</span></li>`; }).join('')}</ul>` : '<p class="schl-empty">아직 기업을 골라 연습한 기록이 없어요.</p>'}
          ${Object.keys(fld).length ? `<div class="schl-fields"><span>분야별</span>${Object.entries(fld).sort((a, b)=>b[1] - a[1]).map(([k, n])=>`<em>${escapeHtml(k)} ${n}</em>`).join('')}</div>` : ''}</section>
      </div>
      </details>`;
  },
  vGrowth(){ return SchoolGrowth.view(); },   // 2026-12-03 DEV-03 역량 성장 (아래 SchoolGrowth)
  vTasks(){ return SchoolTasks.view(); },   // 2026-12-07 DEV-04 연습 과제 (아래 SchoolTasks)
  /* ── 학생 ── */
  needHelp(p){ const now = Date.now(), D = 86400000; return (!p.n && now - new Date(p.created_at) > 7 * D) || (p.n && now - new Date(p.lastAt) > 14 * D) || (p.recent3 != null && p.recent3 < 60) || (()=>{ try{ return SchoolHelp.extra(p).length > 0; }catch(_){ return false; } })(); },   // 2026-12-08 새 사유도 '도움 필요'에
  filtered(){
    const f = this.f, q = f.q.trim().toLowerCase(), now = Date.now(), D = 86400000;
    return this.d.students.filter(p=>(!q || (p.name + ' ' + p.email + ' ' + p.dept).toLowerCase().includes(q)) && (!f.college || p.college === f.college) && (!f.dept || p.dept === f.dept)
      && (!f.chip || (f.chip === 'none' ? !p.n : f.chip === 'idle' ? (p.n && now - new Date(p.lastAt) > 14 * D) : f.chip === 'low' ? (p.recent3 != null && p.recent3 < 60) : f.chip === 'docs' ? !!(p.docs && (p.docs.file_name || p.docs.cv_file_name) && (p.docs.share_staff || this.can('admin'))) : f.chip === 'ib' ? !!p.ib : f.chip === 'help' ? this.needHelp(p) : SchoolHelp.chipOk(f.chip, p))));
  },
  vStudents(){
    const f = this.f, list = this.filtered(), ds = this.depts(), cols = [...new Set(ds.map(x=>x[0]))];
    const chips = [['', '전체'], ['help', '도움 필요'], ['none', '연습 없음'], ['idle', '2주 넘게 쉼'], ['low', '점수 낮음'], ['docs', '서류 볼 수 있음'], ['ib', '인바디 있음']];
    try{ SchoolHelp.kick(); SchoolHelp.chips(chips); }catch(e){ console.warn('[상담 참고]', e); }   // 2026-12-08 점수 떨어짐·과제 0회·한마디 안 읽음 칩 (과제·읽음은 읽은 뒤에만)
    return this.ph('학생 찾기', '담당 학과·역할의 열람 범위를 유지합니다.', "School.open('overview')") + `<div class="schl-head"><div><h2>학생</h2><p>이름을 누르면 점수 추이·기록·인바디·서류·상담 메모를 볼 수 있어요.${this.role() === 'dept' ? ' 맡은 학과 학생만 보여요.' : ''}</p></div><div class="schl-headr"><label class="schl-tog"><input type="checkbox" data-hidetest ${this.hideTest ? 'checked' : ''}> 테스트 계정 빼고 보기</label></div></div>
      <div class="schl-tools"><input type="search" id="schl-q" placeholder="이름·이메일·학과 찾기" value="${escapeHtml(f.q)}" aria-label="학생 찾기">
        <select id="schl-col" aria-label="단과대학"><option value="">단과대학 전체</option>${cols.map(c=>`<option${f.college === c ? ' selected' : ''}>${escapeHtml(c)}</option>`).join('')}</select>
        <select id="schl-dept" aria-label="학과"><option value="">학과 전체</option>${ds.filter(x=>!f.college || x[0] === f.college).map(x=>`<option${f.dept === x[1] ? ' selected' : ''}>${escapeHtml(x[1])}</option>`).join('')}</select></div>
      <div class="schl-chips" role="group" aria-label="학생 거르기">${chips.map(([k, l])=>`<button type="button" class="schl-chip" data-chip="${k}" aria-pressed="${f.chip === k}">${l}</button>`).join('')}<span class="schl-count2">${list.length}명</span></div>
      <section class="schl-card flush">${list.length ? `<table class="schl-table schl-stu"><thead><tr><th>학생</th><th>학과</th><th class="r">학년</th><th class="r">연습</th><th class="r">최근 점수</th><th>추이</th><th>마지막 연습</th><th>서류</th><th>인바디</th></tr></thead><tbody>${list.map(p=>{
          const dv = p.docs && (p.docs.file_name || p.docs.cv_file_name), share = dv && p.docs.share_staff;
          return `<tr class="schl-click" data-stu="${p.id}" tabindex="0"><td><b>${escapeHtml(p.name)}</b>${p.is_test ? ' <span class="schl-test">테스트</span>' : ''}<small>${escapeHtml(p.email || '')}</small></td><td>${escapeHtml(p.dept || '–')}</td><td class="r">${p.ib && p.ib.grade ? escapeHtml(p.ib.grade === '졸업' ? '졸업' : p.ib.grade) : '–'}</td><td class="r">${p.n}</td><td class="r">${p.lastScore != null ? `<b class="${p.lastScore < 60 ? 'schl-low' : ''}">${p.lastScore}</b>` : '–'}</td><td>${this.spark(p.trend)}</td><td>${this.ago(p.lastAt)}</td><td>${dv ? (share ? '<span class="schl-tag ok">공유</span>' : '<span class="schl-tag mute">비공개</span>') : '<span class="schl-dim">–</span>'}</td><td>${p.ib ? '<span class="schl-tag ok">있음</span>' : '<span class="schl-dim">–</span>'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="schl-empty pad">조건에 맞는 학생이 없어요.</p>'}</section>`;
  },
  async openStudent(id){
    const p = this.d && this.d.sMap[id]; if(!p) return;
    this.sel = id; const main = this.G('schl-main'); if(!main) return;
    main.innerHTML = `<div class="schl-stu-pg">${this.drawer(p)}</div>`;   // 2026-11-12z2 시안 47: 오른쪽 칸 대신 전체 화면
    const cl = main.querySelector('.schl-dr-close'); if(cl){ cl.className = 'btn btn-outline schl-prev schl-dr-close'; cl.innerHTML = '이전으로'; cl.removeAttribute('aria-label'); }
    { const hp = main.querySelector('.schl-dr-h p'); if(hp) hp.insertAdjacentHTML('beforebegin', '<small class="schl-kick">학생 상세 · 소속과 담당 범위에 맞는 정보만 보여요</small>'); }
    this.bindDrawer(main, p); window.scrollTo(0, 0); try{ main.querySelector('.schl-dr-close').focus({ preventScroll:true }); }catch(_){}
    this.loadNotes(p);
    try{ RecordComments.stuLoad(p.id, ()=>this.sel === p.id); }catch(_){}
    try{ SchoolHelp.paintStu(p); }catch(_){}   // 2026-12-08 받은 연습 과제 (js/04 끝 SchoolHelp, 과제 표가 없으면 칸을 숨김)   // 2026-12-08 학생에게 남긴 한마디·읽음 (js/05 끝, 표가 없으면 칸을 숨김)
    try{ SchoolGrowth.paintStu(p); }catch(e){ console.warn('[역량 변화]', e); }   // 2026-12-03 DEV-03
    this._esc = e=>{ if(e.key === 'Escape'){ if(e.target && e.target.closest && e.target.closest('input, textarea, select')) return; this.backFromStudent(); } }; document.addEventListener('keydown', this._esc);   // 2026-12-09 상담 메모·한마디를 쓰던 칸(관리자는 위 찾기 칸)에서 Esc를 누르면 학생 화면을 나가 적던 글이 사라지던 것 → 칸 안 Esc는 무시
  },
  closeStudent(){ const dr = this.G('schl-drawer'), bg = this.G('schl-drawer-bg'); if(dr) dr.hidden = true; if(bg) bg.hidden = true; document.body.classList.remove('schl-noscroll'); if(this._esc) document.removeEventListener('keydown', this._esc); this.sel = null; },
  backFromStudent(){ this.closeStudent(); if(this.d) this.render(); window.scrollTo(0, 0); },
  trendChart(p){
    const pts = p.recs.filter(r=>r.score != null).slice(0, 15).reverse(); if(pts.length < 2) return '<p class="schl-empty">점수가 2번 이상 쌓이면 추이를 그려요.</p>';
    const W = 520, H = 170, l = 30, r = 12, t = 12, b = 26, x = i=>l + i * (W - l - r) / (pts.length - 1), y = s=>t + (100 - s) / 100 * (H - t - b);
    const grid = [60, 80, 100].map(g=>`<line x1="${l}" x2="${W - r}" y1="${y(g)}" y2="${y(g)}" class="g"/><text x="${l - 6}" y="${y(g) + 4}" text-anchor="end" class="t">${g}</text>`).join('');
    const line = pts.map((q, i)=>`${x(i).toFixed(1)},${y(q.score).toFixed(1)}`).join(' ');
    const dots = pts.map((q, i)=>`<g class="pt" tabindex="0"><title>${formatDateShort(q.created_at)} · ${escapeHtml(q.company_name || q.field_name || '')} · ${q.score}점</title><circle cx="${x(i).toFixed(1)}" cy="${y(q.score).toFixed(1)}" r="9" fill="transparent"/><circle cx="${x(i).toFixed(1)}" cy="${y(q.score).toFixed(1)}" r="4" class="d"/></g>`).join('');
    const lst = pts[pts.length - 1];
    return `<svg class="schl-trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 ${pts.length}번 점수 ${pts.map(q=>q.score).join(', ')}">${grid}<polyline points="${line}" class="ln"/>${dots}<text x="${x(pts.length - 1)}" y="${y(lst.score) - 10}" text-anchor="end" class="v">${lst.score}점</text><text x="${l}" y="${H - 6}" class="t">${formatDateShort(pts[0].created_at)}</text><text x="${W - r}" y="${H - 6}" text-anchor="end" class="t">${formatDateShort(lst.created_at)}</text></svg>`;
  },
  drawer(p){
    const ib = p.ib, dv = p.docs && (p.docs.file_name || p.docs.cv_file_name), adm = this.can('admin');
    const ibRows = ib ? [['목표', [this.fName(ib.target_field), ib.target_role].filter(Boolean).join(' · ')], ['학년', ib.grade ? (ib.grade === '졸업' ? '졸업(예정)' : ib.grade + '학년') : ''], ['학점', ib.gpa != null ? `${ib.gpa} / ${ib.gpa_max}${ib.major_gpa != null ? ` (전공 ${ib.major_gpa})` : ''}` : ''], ['어학', [ib.toeic ? `TOEIC ${ib.toeic}` : '', ib.toeic_speaking ? `토익스피킹 ${ib.toeic_speaking}` : '', ib.opic ? `OPIc ${ib.opic}` : '', ib.other_lang || ''].filter(Boolean).join(' · ')],
      ['자격', (ib.certs || []).map(c=>c.name).join(', ')], ['경험', [ib.intern_months ? `인턴 ${ib.intern_months}개월` : '', ib.projects ? `프로젝트 ${ib.projects}` : '', ib.activities ? `대외활동 ${ib.activities}` : '', ib.awards ? `수상 ${ib.awards}` : '', ib.volunteer_hours ? `봉사 ${ib.volunteer_hours}시간` : ''].filter(Boolean).join(' · ')]].filter(r=>r[1]) : [];
    // 2026-12-09 단과대학·학과가 빈 학생은 머리 줄이 " · 아이디"처럼 구분점부터 시작하던 것 → 있는 값만 이어 붙임 (아래 학교 의견 목록도)
    return `<header class="schl-dr-h"><div><h2>${escapeHtml(p.name)}${p.is_test ? ' <span class="schl-test">테스트</span>' : ''}</h2><p>${escapeHtml([[p.college, p.dept].filter(Boolean).join(' '), p.email ? LoginId.label(p.email) : '', p.phone || ''].filter(Boolean).join(' · '))}</p></div><button type="button" class="schl-dr-close" aria-label="닫기">✕</button></header>
      <div class="schl-dr-body">
        <div class="schl-mini">${this.kpi('연습', `${p.n}회`)}${this.kpi('평균', p.avg != null ? `${p.avg}점` : '–')}${this.kpi('최근 3회', p.recent3 != null ? `${p.recent3}점` : '–')}${this.kpi('마지막 연습', this.ago(p.lastAt))}</div>
        <section><h3>점수 추이 <small>최근 15번</small></h3>${this.trendChart(p)}</section>
        ${SchoolGrowth.stuHtml(p)}
        <section><h3>연습 기록 <small>${p.n}건 · 누르면 문항별 답변</small></h3>${p.recs.length ? `<ul class="schl-recs">${p.recs.slice(0, 12).map(r=>`<li><button type="button" class="schl-link" data-rec="${r.id}"><span>${formatDateShort(r.created_at)}</span><b>${escapeHtml(r.company_name || r.field_name || '')}</b><small>${r.question_count || 0}문항${r.mode === 'dialog' ? ' · 라이브' : ''}</small><em>${r.score != null ? r.score + '점' : '–'}</em></button></li>`).join('')}</ul>${p.recs.length > 12 ? `<p class="schl-dim">그 밖 ${p.recs.length - 12}건은 '연습 기록'에서 볼 수 있어요.</p>` : ''}` : '<p class="schl-empty">아직 연습 기록이 없어요.</p>'}</section>
        <section><h3>커리어 인바디 <small>학생이 마이페이지에 적은 값</small></h3>${ibRows.length ? `<dl class="schl-dl">${ibRows.map(([k, v])=>`<dt>${k}</dt><dd>${escapeHtml(v)}</dd>`).join('')}</dl>` : '<p class="schl-empty">아직 적지 않았어요.</p>'}</section>
        <section><h3>자기소개서·이력서</h3>${dv ? `<p class="schl-dim">${p.docs.share_staff ? `학생이 교직원 공유를 켰어요${p.docs.share_staff_at ? ` (${formatDateShort(p.docs.share_staff_at)})` : ''}.` : (adm ? '학생이 공유를 켜지 않았어요. 관리자라서 보여요 — 상담에는 학생 동의를 받고 쓰세요.' : '')}</p>
          <div class="schl-docs">${p.docs.file_name ? `<button type="button" class="schl-btn ghost" data-doc="resume">자기소개서 · ${escapeHtml(p.docs.file_name)}</button>` : ''}${p.docs.cv_file_name ? `<button type="button" class="schl-btn ghost" data-doc="cv">이력서 · ${escapeHtml(p.docs.cv_file_name)}</button>` : ''}</div><pre class="schl-doc" id="schl-doc" hidden></pre>`
          : '<p class="schl-empty">올린 서류가 없거나, 학생이 교직원 공유를 켜지 않았어요.</p>'}</section>
        <section><h3>면접 준비</h3><p class="schl-dim">저장한 경험 ${p.expN}개 · 질문 미리 연습 ${p.prepN}개 완료</p></section>
        ${(()=>{ try{ return SchoolHelp.stuSec(); }catch(_){ return ''; } })()}
        <section id="schl-rc-sec"><h3>학생에게 남긴 한마디 <small>누르면 그 기록 · 학생이 읽었는지</small></h3><div id="schl-rc"><p class="schl-dim">불러오는 중…</p></div></section>
        <section><h3>상담 메모 <small>학생에게는 보이지 않아요</small></h3><div id="schl-notes"><p class="schl-dim">불러오는 중…</p></div>
          <div class="schl-note-add"><label class="sr" for="schl-note">상담 메모</label><textarea id="schl-note" maxlength="2000" rows="3" placeholder="예: 11/3 상담 — 지원 동기를 회사 사업과 연결하는 연습 필요. 다음 주 모의면접 1회 약속"></textarea><button type="button" class="schl-btn" data-noteadd="1">메모 남기기</button></div></section>
      </div>`;
  },
  bindDrawer(dr, p){
    dr.querySelector('.schl-dr-close').onclick = ()=>this.backFromStudent();
    dr.querySelectorAll('[data-rec]').forEach(b=>b.onclick = ()=>this.openRecord(b.dataset.rec, p.id));
    dr.querySelectorAll('[data-doc]').forEach(b=>b.onclick = async ()=>{ const pre = this.G('schl-doc'); pre.hidden = false; pre.textContent = '불러오는 중…';
      const col = b.dataset.doc === 'cv' ? 'cv_text' : 'resume_text';
      const r = await sb.from('user_resumes').select(col).eq('user_id', p.id).maybeSingle();
      pre.textContent = r.error ? '불러오지 못했어요. ' + friendlyErr(r.error) : (r.data && r.data[col] ? DocQ.clean(r.data[col]).slice(0, 6000) : '내용이 없어요.');   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
      try{ Activity.log('school_doc_view', { student: p.id, doc: b.dataset.doc }); }catch(_){} });
    const add = dr.querySelector('[data-noteadd]'); if(add) add.onclick = ()=>this.addNote(p);
  },
  openRecord(rid, uid){
    const r = this.d.recs.find(x=>String(x.id) === String(rid)); if(!r) return;
    state.historyRecords = [{ id: r.id, fieldName: recKindName(r), score: r.score, durationLabel: r.duration_label || '', dateLabel: `${formatDateFull(r.created_at)} · ${r.question_count || 0}문항` }].concat((state.historyRecords || []).filter(h=>String(h.id) !== String(rid)));
    state.recordBackFn = uid ? ()=>{ closeRecordModal(); this.openStudent(uid); } : ()=>{ closeRecordModal(); };
    this.closeStudent(); state.recordViewOther = true; openRecordDetail(rid, !!uid);   // 2026-11-13d 담당자가 보는 학생 기록: '학생 답변', 학생용 버튼 숨김
  },
  async loadNotes(p){
    const box = this.G('schl-notes'); if(!box) return;
    const r = await sb.from('staff_notes').select('id,author_id,body,created_at').eq('student_id', p.id).order('created_at', { ascending:false }).limit(50);
    if(this.sel !== p.id) return;
    if(r.error){ box.innerHTML = `<p class="schl-warn">메모를 불러오지 못했어요. ${escapeHtml(friendlyErr(r.error))}</p>`; return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    const me = state.currentUser.id, adm = this.can('admin');
    box.innerHTML = (r.data || []).length ? `<ul class="schl-notes">${r.data.map(n=>{ const a = this.d.pMap[n.author_id]; return `<li><p>${escapeHtml(n.body)}</p><small>${escapeHtml(a ? `${a.name} (${SC_ROLE[a.role] || ''})` : '알 수 없음')} · ${formatDateFull(n.created_at)}${(n.author_id === me || adm) ? ` · <button type="button" class="fl-del" data-ndel="${n.id}">지우기</button>` : ''}</small></li>`; }).join('')}</ul>` : '<p class="schl-dim">아직 남긴 메모가 없어요.</p>';
    box.querySelectorAll('[data-ndel]').forEach(b=>b.onclick = async ()=>{ if(!confirm('이 메모를 지울까요?')) return; const { error } = await sb.from('staff_notes').delete().eq('id', b.dataset.ndel); if(error) return showToast('지우지 못했어요. ' + friendlyErr(error), 'warn'); this.loadNotes(p); });
  },
  async addNote(p){
    const t = this.G('schl-note'), body = (t.value || '').trim(); if(!body) return showToast('메모 내용을 적어 주세요');
    if(this._noteBusy) return; const bt = document.querySelector('[data-noteadd]');   // 2026-12-08 저장하는 동안 버튼을 막음 — 두 번 누르면 같은 메모가 두 개 생기던 것
    this._noteBusy = true; if(bt) bt.disabled = true;
    let error; try{ ({ error } = await sb.from('staff_notes').insert({ student_id: p.id, author_id: state.currentUser.id, body })); }catch(e){ error = e; } finally { this._noteBusy = false; if(bt) bt.disabled = false; }
    if(error) return showToast('메모를 남기지 못했어요. ' + friendlyErr(error), 'warn');
    t.value = ''; showToast('상담 메모를 남겼어요', 'ok'); try{ Activity.log('school_note', { student: p.id }); }catch(_){} this.loadNotes(p);
  },
  /* ── 연습 기록 ── */
  recRows(){
    const f = this.rf, now = Date.now(), q = f.q.trim().toLowerCase(), M = this.d.sMap;
    return this.d.recs.filter(r=>{ const p = M[r.user_id] || {}; return (!f.days || now - new Date(r.created_at) < f.days * 86400000) && (!f.field || r.field_id === f.field) && (!f.dept || p.dept === f.dept)
      && (!q || ((p.name || '') + ' ' + (r.company_name || '') + ' ' + (r.field_name || '')).toLowerCase().includes(q)); });
  },
  modeName(r){ return r.set_kind ? '실전 세트' : r.mode === 'dialog' ? '라이브' : r.mode === 'rehearsal' ? '리허설' : '연습'; },
  vRecords(){
    const f = this.rf, rows = this.recRows(), M = this.d.sMap, sc = rows.filter(r=>r.score != null), avg = sc.length ? Math.round(sc.reduce((a, r)=>a + r.score, 0) / sc.length) : null;
    return this.ph('연습 기록 확인', '학생·기간·면접 유형별로 살펴봐요. 줄을 누르면 문항별 답변이 보여요.', "School.open('overview')") + `<div class="schl-head"><div><h2>연습 기록</h2><p>줄을 누르면 문항별 답변을 볼 수 있어요. 엑셀 파일은 지금 거른 기록만 담아요.</p></div><div class="schl-headr"><label class="schl-tog"><input type="checkbox" data-hidetest ${this.hideTest ? 'checked' : ''}> 테스트 계정 빼고 보기</label><button type="button" class="schl-btn" data-csv="1" ${rows.length ? '' : 'disabled'}>엑셀로 내려받기 (${rows.length}건)</button></div></div>
      <div class="schl-tools"><select id="schl-rdays" aria-label="기간">${[[7, '최근 7일'], [30, '최근 30일'], [90, '최근 90일'], [0, '전체 기간']].map(([v, l])=>`<option value="${v}"${f.days === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <select id="schl-rfield" aria-label="분야"><option value="">분야 전체</option>${FIELDS.map(x=>`<option value="${x.id}"${f.field === x.id ? ' selected' : ''}>${escapeHtml(x.name)}</option>`).join('')}</select>
        <select id="schl-rdept" aria-label="학과"><option value="">학과 전체</option>${this.depts().map(x=>`<option${f.dept === x[1] ? ' selected' : ''}>${escapeHtml(x[1])}</option>`).join('')}</select>
        <input type="search" id="schl-rq" placeholder="학생·기업 이름" value="${escapeHtml(f.q)}" aria-label="학생·기업 찾기"></div>
      <p class="schl-sum">${rows.length}건 · 학생 ${new Set(rows.map(r=>r.user_id)).size}명${avg != null ? ` · 평균 ${avg}점` : ''}</p>
      <section class="schl-card flush">${rows.length ? `<table class="schl-table"><thead><tr><th>날짜</th><th>학생</th><th>학과</th><th>면접</th><th>방식</th><th class="r">문항</th><th class="r">점수</th><th class="r">걸린 시간</th></tr></thead><tbody>${rows.slice(0, f.shown).map(r=>{ const p = M[r.user_id] || {};
        return `<tr class="schl-click" data-rec="${r.id}" tabindex="0"><td>${formatDateShort(r.created_at)}</td><td><b>${escapeHtml(p.name || '')}</b></td><td>${escapeHtml(p.dept || '–')}</td><td>${escapeHtml(r.company_name ? `${r.company_name}` : (r.field_name || ''))}${r.company_name ? `<small>${escapeHtml(r.field_name || '')}</small>` : ''}</td><td>${this.modeName(r)}</td><td class="r">${r.question_count || 0}</td><td class="r">${r.score != null ? `<b class="${r.score < 60 ? 'schl-low' : ''}">${r.score}</b>` : '–'}</td><td class="r">${escapeHtml(r.duration_label ? durText(r.duration_label) : '–')}</td></tr>`; }).join('')}</tbody></table>${rows.length > f.shown ? `<button type="button" class="schl-btn ghost wide" data-more="1">${Math.min(200, rows.length - f.shown)}건 더 보기 (남은 ${rows.length - f.shown}건)</button>` : ''}` : '<p class="schl-empty pad">조건에 맞는 기록이 없어요.</p>'}</section><div class="schl-acts schl-bottom"><button type="button" class="btn btn-outline" onclick="School.open('report')">보고서 만들기</button></div>`;
  },
  csv(){
    const rows = this.recRows(), M = this.d.sMap, esc = csvCell;   // 2026-12-09 엑셀 수식으로 읽히는 글을 막는 공용 칸 만들기 (js/14) — 예전 것은 학생 이름 맨 앞 = + - @를 그대로 둠
    const head = ['날짜', '이름', '이메일', '단과대학', '학과', '분야', '기업·기관', '방식', '문항 수', '점수', '걸린 시간'];
    const lines = [head].concat(rows.map(r=>{ const p = M[r.user_id] || {}; return [formatDateFull(r.created_at), p.name, p.email, p.college, p.dept, r.field_name, r.company_name, this.modeName(r), r.question_count, r.score, r.duration_label ? durText(r.duration_label) : '']; }));
    const blob = new Blob(['﻿' + lines.map(l=>l.map(esc).join(',')).join('\r\n')], { type:'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `연습기록_${formatYmd(new Date())}.csv`; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000);   // 2026-12-03 파일 이름 날짜를 화면과 같은 기기 날짜로 (예전 UTC라 아침 9시 전엔 어제 날짜가 붙었음)
    try{ Activity.log('school_export', { rows: rows.length }); }catch(_){}
    showToast(`${rows.length}건을 엑셀 파일(CSV)로 내려받았어요`, 'ok');
  },
  /* ── 의견·공지 ── */
  vTalk(){
    return this.ph('학생 의견과 학교 공지', '답장과 공지 게시를 다른 작업으로 구분해요.', "School.open('overview')") + `<div class="schl-ttabs" role="tablist"><button type="button" role="tab" data-ttab="fb" aria-selected="${(this.ttab || 'fb') === 'fb'}">받은 의견</button><button type="button" role="tab" data-ttab="nt" aria-selected="${this.ttab === 'nt'}">공지 작성·관리</button></div><div class="schl-head"><div><h2>의견·공지</h2><p>학생이 보낸 의견에 답장하면 학생 화면에 알림이 가요. 공지는 로그인한 모든 학생에게 보여요.</p></div></div>
      <div class="schl-two schl-talk" data-tab="${this.ttab || 'fb'}">
        <section class="schl-card schl-t-fb"><div class="schl-card-h"><h3>학생 의견</h3><label class="schl-tog"><input type="checkbox" id="schl-fball"${this.fbAll ? ' checked' : ''}> 답장한 것도 보기</label></div><div id="schl-fb"><p class="schl-dim">불러오는 중…</p></div></section>
        <section class="schl-card schl-t-nt"><div class="schl-card-h"><h3>공지 보내기</h3></div>
          <div class="schl-form"><label>제목<input id="schl-nt-t" maxlength="80" placeholder="예: 11월 모의면접 특강 안내"></label><label>내용<textarea id="schl-nt-b" rows="4" maxlength="2000" placeholder="학생에게 보일 내용"></textarea></label>
            <label>끝나는 날 <small>(비우면 직접 끌 때까지)</small><input id="schl-nt-e" type="date"></label><button type="button" class="schl-btn" data-ntadd="1">공지 올리기</button></div>
          <h4 class="schl-sub">올린 공지</h4><div id="schl-nt"><p class="schl-dim">불러오는 중…</p></div></section>
      </div>`;
  },
  async loadTalk(){
    const [fb, nt] = await Promise.all([sb.from('feedback').select('id,user_id,kind,message,screen,status,created_at,reply,replied_at,auto').order('created_at', { ascending:false }).limit(200), sb.from('notices').select('*').order('created_at', { ascending:false }).limit(50)]);
    if(this.view !== 'talk') return;
    const fbBox = this.G('schl-fb'), ntBox = this.G('schl-nt'); if(!fbBox) return;
    if(fb.error) fbBox.innerHTML = `<p class="schl-warn">의견을 불러오지 못했어요. ${escapeHtml(friendlyErr(fb.error))}</p>`;   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    else { const list = (fb.data || []).filter(x=>!x.auto && (this.fbAll || !x.reply)); this.fbNew = (fb.data || []).filter(x=>x.status === '새 글' && !x.auto).length; this.paintSide();
      fbBox.innerHTML = list.length ? `<ul class="schl-fbl">${list.map(x=>{ const p = this.d.pMap[x.user_id]; return `<li><div class="schl-fb-h"><span class="schl-tag ${x.reply ? 'ok' : 'new'}">${x.reply ? '답장함' : escapeHtml(x.status || '새 글')}</span><b>${escapeHtml(p ? p.name : '알 수 없음')}</b><small>${p && p.dept ? escapeHtml(p.dept) + ' · ' : ''}${escapeHtml(x.kind || '의견')} · ${formatDateFull(x.created_at)}</small></div>
        <p class="schl-fb-m">${escapeHtml(x.message)}</p>${x.reply ? `<p class="schl-fb-r"><b>답장</b> ${escapeHtml(x.reply)}</p>` : ''}
        <div class="schl-fb-a"><label class="sr" for="schl-rp-${x.id}">답장</label><textarea id="schl-rp-${x.id}" rows="2" maxlength="1000" placeholder="${x.reply ? '답장 고치기' : '답장 쓰기'}">${escapeHtml(x.reply || '')}</textarea><button type="button" class="schl-btn" data-reply="${x.id}">${x.reply ? '고치기' : '답장 보내기'}</button></div></li>`; }).join('')}</ul>` : `<p class="schl-empty">${this.fbAll ? '받은 의견이 없어요.' : '답장할 의견이 없어요.'}</p>`;
      fbMarkSeen(fb.data); this.fbNew = 0;
      fbBox.querySelectorAll('[data-reply]').forEach(b=>b.onclick = async ()=>{ const t = this.G('schl-rp-' + b.dataset.reply).value.trim(); if(!t) return showToast('답장 내용을 적어 주세요');
        const { error } = await sb.rpc('reply_feedback', { p_id: +b.dataset.reply, p_reply: t, p_status: '답장함' }); if(error) return showToast('보내지 못했어요. ' + friendlyErr(error), 'warn'); showToast('답장을 보냈어요', 'ok'); this.loadTalk(); }); }
    if(nt.error) ntBox.innerHTML = `<p class="schl-warn">공지를 불러오지 못했어요. ${escapeHtml(friendlyErr(nt.error))}</p>`;   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    else { const now = Date.now(); ntBox.innerHTML = (nt.data || []).length ? `<ul class="schl-ntl">${nt.data.map(n=>{ const ended = n.ends_at && new Date(n.ends_at) < now, on = n.active && !ended;
        return `<li><div><b>${escapeHtml(n.title)}</b><small>${formatDateFull(n.created_at)}${n.ends_at ? ` ~ ${formatDateShort(n.ends_at)}` : ''}</small></div><span class="schl-tag ${on ? 'ok' : 'mute'}">${on ? '보이는 중' : ended ? '기간 끝' : '꺼짐'}</span>${!ended ? `<button type="button" class="fl-del" data-ntog="${n.id}" data-on="${n.active ? 1 : 0}">${n.active ? '끄기' : '켜기'}</button>` : ''}<button type="button" class="fl-del" data-ntdel="${n.id}">지우기</button></li>`; }).join('')}</ul>` : '<p class="schl-empty">올린 공지가 없어요.</p>';
      ntBox.querySelectorAll('[data-ntog]').forEach(b=>b.onclick = async ()=>{ const { error } = await sb.from('notices').update({ active: b.dataset.on !== '1', updated_at: new Date().toISOString() }).eq('id', b.dataset.ntog); if(error) return showToast('바꾸지 못했어요. ' + friendlyErr(error), 'warn'); this.loadTalk(); });
      ntBox.querySelectorAll('[data-ntdel]').forEach(b=>b.onclick = async ()=>{ if(!confirm('이 공지를 지울까요?')) return; const { error } = await sb.from('notices').delete().eq('id', b.dataset.ntdel); if(error) return showToast('지우지 못했어요. ' + friendlyErr(error), 'warn'); this.loadTalk(); }); }
  },
  async addNotice(){
    const t = this.G('schl-nt-t').value.trim(), b = this.G('schl-nt-b').value.trim(), e = this.G('schl-nt-e').value;
    if(!t) return showToast('공지 제목을 적어 주세요');
    if(e && e < TaskCalc.ymd()) return showToast('끝나는 날이 오늘보다 앞이에요. 날짜를 다시 골라 주세요.', 'warn');   // 2026-12-09 지난 날짜로 올리면 '학생 화면에 바로 보여요' 알림과 달리 곧바로 '기간 끝'이 되던 것
    if(this._ntBusy) return; const bt = document.querySelector('[data-ntadd]');   // 2026-12-08 저장하는 동안 버튼을 막음 — 두 번 누르면 공지가 학생 화면에 두 번 뜨던 것
    this._ntBusy = true; if(bt) bt.disabled = true;
    let error; try{ ({ error } = await sb.from('notices').insert({ title: t, body: b, ends_at: e ? new Date(e + 'T23:59:59+09:00').toISOString() : null, active: true })); }catch(e2){ error = e2; } finally { this._ntBusy = false; if(bt) bt.disabled = false; }
    if(error) return showToast('공지를 올리지 못했어요. ' + friendlyErr(error), 'warn');
    showToast('공지를 올렸어요. 학생 화면에 바로 보여요.', 'ok'); this.G('schl-nt-t').value = ''; this.G('schl-nt-b').value = ''; this.G('schl-nt-e').value = ''; this.loadTalk();
  },
  /* ── 권한 관리 ── */
  vRoles(){
    const ppl = this.d.people.filter(p=>!this.rlf || p.role === this.rlf), cnt = r=>this.d.people.filter(p=>p.role === r).length, me = state.currentUser.id;
    return this.ph('담당자와 열람 범위', '역할 변경과 담당 학과 변경을 함께 확인해요. [바꾸기]를 누르면 변경 전후를 비교한 뒤 확정해요.', "School.open('overview')") + `<div class="schl-acts schl-opslink"><button type="button" class="btn btn-outline" onclick="showAdminView('users')">운영 설정 (사용자·문항·면접관·AI·음성·운영 기록)</button></div><div class="schl-head"><div><h2>권한 관리</h2><p>권한은 관리자만 바꿀 수 있고, 바꿀 때마다 기록이 남아요. 관리자는 한 명 이상 남아 있어야 해요.</p></div></div>
      <details class="schl-more"><summary>권한별로 할 수 있는 일</summary><section class="schl-card"><div class="schl-card-h"><h3>권한별로 할 수 있는 일</h3></div>
        <div class="schl-scroll"><table class="schl-table schl-matrix"><thead><tr><th></th>${['admin','staff','dept','student'].map(r=>`<th>${SC_ROLE[r]}</th>`).join('')}</tr></thead><tbody>${SC_CAN.map(row=>`<tr><td>${row[0]}</td>${row.slice(1).map(v=>`<td class="${v === '✓' ? 'y' : v === '–' ? 'n' : 'p'}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
      </details><div class="schl-chips" role="group" aria-label="권한으로 거르기">${[['', '전체', this.d.people.length], ['admin', '관리자', cnt('admin')], ['staff', '교직원', cnt('staff')], ['dept', '학과 담당', cnt('dept')], ['student', '학생', cnt('student')]].map(([k, l, n])=>`<button type="button" class="schl-chip" data-rlf="${k}" aria-pressed="${this.rlf === k}">${l} ${n}</button>`).join('')}</div>
      <section class="schl-card flush"><table class="schl-table schl-roles"><thead><tr><th>계정</th><th>소속</th><th>권한</th><th>상태</th><th></th></tr></thead><tbody>${ppl.map(p=>`<tr${this.edit === p.id ? ' class="on"' : ''}><td><b>${escapeHtml(p.name)}${p.id === me ? ' <small class="schl-me">나</small>' : ''}</b>${p.is_test ? ' <span class="schl-test">테스트</span>' : ''}<small>${escapeHtml(p.email || '')}</small></td><td>${escapeHtml(p.dept || '–')}</td>
          <td><span class="schl-role r-${p.role}">${SC_ROLE[p.role] || p.role}</span>${p.role === 'dept' && (p.scope_depts || []).length ? `<small>${escapeHtml(p.scope_depts.join(', '))}</small>` : ''}</td><td>${p.status === '이용 중지' ? '<span class="schl-tag bad">이용 중지</span>' : '<span class="schl-dim">이용 중</span>'}</td><td class="r"><button type="button" class="schl-btn ghost sm" data-redit="${p.id}">바꾸기</button></td></tr>`).join('')}</tbody></table></section>
      <section class="schl-card"><div class="schl-card-h"><h3>권한 변경 기록</h3><small>최근 30건</small></div><div id="schl-rlog"><p class="schl-dim">불러오는 중…</p></div></section>`;
  },
  roleEditor(p){
    const sc = new Set(p.scope_depts || []);
    return `<div class="schl-re" data-uid="${p.id}"><fieldset><legend>권한</legend><div class="schl-re-roles">${['admin','staff','dept','student'].map(r=>`<label class="schl-re-r"><input type="radio" name="schl-re-role" value="${r}"${p.role === r ? ' checked' : ''}><span><b>${SC_ROLE[r]}</b><small>${r === 'admin' ? '모든 것 + 권한 부여' : r === 'staff' ? '모든 학생 보기 · 공지·의견' : r === 'dept' ? '맡은 학과 학생만 보기' : '면접 연습만'}</small></span></label>`).join('')}</div></fieldset>
      <fieldset class="schl-re-depts" ${p.role === 'dept' ? '' : 'hidden'}><legend>맡을 학과 <small>(하나 이상)</small></legend>${Object.entries(UNIV_DEPTS).map(([c, ds])=>`<div class="schl-re-col"><b>${escapeHtml(c)}</b>${ds.map(d=>`<label><input type="checkbox" value="${escapeHtml(d)}"${sc.has(d) ? ' checked' : ''}> ${escapeHtml(d)}</label>`).join('')}</div>`).join('')}</fieldset>
      <div class="schl-re-row"><label>상태 <select class="schl-re-st"><option value="준비 중"${p.status !== '이용 중지' ? ' selected' : ''}>이용 중</option><option value="이용 중지"${p.status === '이용 중지' ? ' selected' : ''}>이용 중지 (로그인 막음)</option></select></label>
        <label class="grow">바꾸는 이유 <input class="schl-re-why" maxlength="80" placeholder="예: 경영대학 취업지원 담당 조교"></label><button type="button" class="schl-btn" data-rsave="${p.id}">저장</button></div>
      ${p.id === state.currentUser.id ? '<p class="schl-warn">내 계정이에요. 관리자 권한을 내려놓으면 이 화면을 더 쓸 수 없어요.</p>' : ''}</div>`;
  },
  /** 2026-11-12z2 시안 78: 역할·학과 범위 변경을 전후 비교 화면에서 확정 */
  vRoleEdit(){
    const p = this.d.pMap[this.edit]; if(!p){ this.edit = null; return this.vRoles(); }
    const cur = `${SC_ROLE[p.role] || p.role}${p.role === 'dept' && (p.scope_depts || []).length ? ' · ' + (p.scope_depts || []).join(', ') : ''}${p.status === '이용 중지' ? ' · 이용 중지' : ''}`;
    return this.ph('역할과 학과 범위를 확인해요', '변경 전후를 비교한 뒤 확정합니다.', 'School.edit=null;School.render()') + `<div class="schl-pg schl-re-pg">
      <div class="schl-re-now"><h3>현재</h3><p><b>${escapeHtml(p.name)}</b></p><p>${escapeHtml(cur)}</p><p class="schl-dim">${escapeHtml(p.email ? LoginId.label(p.email) : '')}</p></div>
      <div>${this.roleEditor(p)}</div></div>
      <section class="zp-aside schl-impact" id="schl-impact"></section>`;
  },
  impact(from, to){ const ix = { admin:1, staff:2, dept:3, student:4 }, a = ix[from], b = ix[to];
    if(!a || !b || from === to) return '<b>추가로 볼 수 있게 되는 정보</b><p>역할이 그대로라 열람 범위는 바뀌지 않아요. 학과·상태만 바뀔 수 있어요.</p>';
    const rows = SC_CAN.filter(r=>r[a] !== r[b]);
    return `<b>추가로 볼 수 있게 되는 정보</b><p>${SC_ROLE[from]} → ${SC_ROLE[to]}로 바꾸면 아래가 달라져요. 실제 권한은 서버에서 다시 확인해요.</p>${rows.length ? `<ul>${rows.map(r=>`<li><span>${escapeHtml(r[0])}</span><em>${escapeHtml(r[a])}</em> → <b>${escapeHtml(r[b])}</b></li>`).join('')}</ul>` : ''}`; },
  bindRoleEdit(main){ const p = this.d.pMap[this.edit]; if(!p) return; const paint = ()=>{ const to = (main.querySelector('input[name="schl-re-role"]:checked') || {}).value || p.role; const box = this.G('schl-impact'); if(box) box.innerHTML = this.impact(p.role, to); };
    main.querySelectorAll('input[name="schl-re-role"]').forEach(r=>r.addEventListener('change', paint)); paint();
    const sv = main.querySelector('[data-rsave]'); if(sv) sv.textContent = '변경 확정'; },
  async saveRole(uid){
    const box = document.querySelector(`.schl-re[data-uid="${uid}"]`), role = (box.querySelector('input[name="schl-re-role"]:checked') || {}).value;
    const scope = role === 'dept' ? [...box.querySelectorAll('.schl-re-depts input:checked')].map(x=>x.value) : [];
    const st = box.querySelector('.schl-re-st').value, why = box.querySelector('.schl-re-why').value.trim(), p = this.d.pMap[uid];
    if(role === 'dept' && !scope.length) return showToast('학과 담당은 맡을 학과를 하나 이상 골라 주세요');
    const { error } = await sb.rpc('set_user_role', { p_user: uid, p_role: role, p_scope: scope, p_status: st, p_reason: why || null });
    if(error) return showToast('바꾸지 못했어요. ' + friendlyErr(error), 'warn');
    showToast(`${p.name}님 권한을 바꿨어요. 그 사람이 다시 로그인하면 적용돼요.`, 'ok');
    try{ const u = (state.adminUsers || []).find(x=>x.id === uid); if(u) Object.assign(u, { role, scope_depts: scope, status: st }); }catch(_){}   // 2026-12-09 운영 설정 › 사용자 목록·창이 바꾸기 전 역할·상태로 남던 것 (같은 창)
    this.edit = null; this.d = null; await this.load();
  },
  async loadRoleLog(){
    const box = this.G('schl-rlog'); if(!box) return;
    const r = await sb.from('role_log').select('*').order('created_at', { ascending:false }).limit(30);
    if(r.error){ box.innerHTML = `<p class="schl-warn">기록을 불러오지 못했어요. ${escapeHtml(friendlyErr(r.error))}</p>`; return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    const nm = id=>{ const p = this.d && this.d.pMap[id]; return p ? p.name : (id ? '알 수 없음' : '시스템'); };
    box.innerHTML = (r.data || []).length ? `<ul class="schl-log">${r.data.map(l=>`<li><time>${formatDateFull(l.created_at)}</time><span><b>${escapeHtml(nm(l.user_id))}</b> ${escapeHtml(SC_ROLE[l.old_role] || l.old_role || '')} → <b>${escapeHtml(SC_ROLE[l.new_role] || l.new_role || '')}</b>${(l.new_scope || []).length ? ` (${escapeHtml(l.new_scope.join(', '))})` : ''}${l.old_status !== l.new_status ? ` · ${escapeHtml(l.new_status === '이용 중지' ? '이용 중지' : '이용 중으로')}` : ''}${l.reason ? ` <em>“${escapeHtml(l.reason)}”</em>` : ''}</span><small>바꾼 사람 ${escapeHtml(nm(l.changed_by))}</small></li>`).join('')}</ul>` : '<p class="schl-dim">아직 바꾼 기록이 없어요.</p>';
  },
  /* ── 이벤트 ── */
  /* ── 2026-11-09c 보고서: 취업진로지원센터에 내는 기간별 이용 보고서 (인쇄·PDF 저장, 엑셀) ──
     기간을 고르면 그 기간과 바로 앞 같은 길이 기간을 비교. 숫자는 학생 계정만 (관리자·교직원·학과 담당 연습 빠짐).
     학과 담당은 DB 권한 때문에 맡은 학과 학생만 들어옴 → 보고서도 그 학과만 */
  rp: 'm0',
  rpPeriod(key){   // 2026-12-03 key를 주면 그 기간 (역량 성장 칸이 같이 씀)
    const k = key || this.rp || 'm0', now = new Date(), D = 86400000; let s, e, label, ps, pe, plabel;
    if(k[0] === 'm'){ const i = +k.slice(1); s = new Date(now.getFullYear(), now.getMonth() - i, 1); e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      ps = new Date(s.getFullYear(), s.getMonth() - 1, 1); pe = s; label = `${s.getFullYear()}년 ${s.getMonth() + 1}월`; plabel = `${ps.getMonth() + 1}월`; }
    else if(k === 'sem'){ const y = now.getFullYear(), m = now.getMonth();
      if(m >= 2 && m <= 7){ s = new Date(y, 2, 1); e = new Date(y, 8, 1); label = `${y}학년도 1학기 (3~8월)`; ps = new Date(y - 1, 8, 1); }
      else { const y0 = m >= 8 ? y : y - 1; s = new Date(y0, 8, 1); e = new Date(y0 + 1, 2, 1); label = `${y0}학년도 2학기 (9~2월)`; ps = new Date(y0, 2, 1); }
      pe = s; plabel = '지난 학기'; }
    else { const n = k === 'd90' ? 90 : 30; e = new Date(now.getTime() + 1000); s = new Date(e.getTime() - n * D); pe = s; ps = new Date(s.getTime() - n * D); label = `최근 ${n}일`; plabel = `그 전 ${n}일`; }
    // 2026-12-09 진행 중인 달·학기는 앞 기간의 같은 날 수까지와 비교 — 예전엔 12월 1~9일을 11월 한 달 전체와 비교해 연습 횟수·학과별 대비·한마디 수가 거의 늘 '줄었어요'로 나옴
    if((k[0] === 'm' || k === 'sem') && s <= now && e > now){ const cut = new Date(ps.getTime() + (now.getTime() - s.getTime())); if(cut < pe){ pe = cut; plabel += ' 같은 기간'; } }
    const fmt = d=>`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    const end = new Date(Math.min(e.getTime(), now.getTime()) - 1);
    return { s, e, ps, pe, label, plabel, range: `${fmt(s)} ~ ${fmt(end)}`, prange: `${fmt(ps)} ~ ${fmt(new Date(pe.getTime() - 1))}`, future: s > now };
  },
  rpOptions(){
    const now = new Date(), o = [['m0', `이번 달 (${now.getMonth() + 1}월)`]];
    for(let i = 1; i < 12; i++){ const d = new Date(now.getFullYear(), now.getMonth() - i, 1); o.push(['m' + i, `${d.getFullYear()}년 ${d.getMonth() + 1}월`]); }
    return [['sem', '이번 학기'], ['d30', '최근 30일'], ['d90', '최근 90일']].concat(o);
  },
  /** 기간 [s, e) 숫자 */
  rpStats(s, e){
    const { students, recs } = this.d, t0 = s.getTime(), t1 = e.getTime();
    const R = recs.filter(r=>{ const t = new Date(r.created_at).getTime(); return t >= t0 && t < t1; });
    const sc = R.filter(r=>r.score != null).map(r=>r.score), avg = a=>a.length ? Math.round(a.reduce((x, y)=>x + y, 0) / a.length) : null;
    const reg = students.filter(p=>new Date(p.created_at).getTime() < t1), joined = students.filter(p=>{ const t = new Date(p.created_at).getTime(); return t >= t0 && t < t1; });
    const users = new Set(R.map(r=>r.user_id));
    const dept = {}; reg.forEach(p=>{ const k = p.dept || '(학과 미입력)'; const o = dept[k] = dept[k] || { c: p.college || '', d: k, reg:0, act:0, n:0, sc:[] }; o.reg++; });
    R.forEach(r=>{ const p = this.d.sMap[r.user_id]; if(!p) return; const k = p.dept || '(학과 미입력)'; const o = dept[k] = dept[k] || { c: p.college || '', d: k, reg:0, act:0, n:0, sc:[] }; o.n++; if(r.score != null) o.sc.push(r.score); });
    Object.values(dept).forEach(o=>{ o.act = new Set(R.filter(r=>{ const p = this.d.sMap[r.user_id]; return p && (p.dept || '(학과 미입력)') === o.d; }).map(r=>r.user_id)).size; o.avg = avg(o.sc); });
    const fld = {}; R.forEach(r=>{ const k = r.field_name || this.fName(r.field_id) || '기타'; const o = fld[k] = fld[k] || { n:0, sc:[], u:new Set() }; o.n++; o.u.add(r.user_id); if(r.score != null) o.sc.push(r.score); });
    const co = {}; R.forEach(r=>{ if(!r.company_name) return; const o = co[r.company_name] = co[r.company_name] || { n:0, sc:[], u:new Set() }; o.n++; o.u.add(r.user_id); if(r.score != null) o.sc.push(r.score); });
    // 기간 안에서 두 번 이상 점수가 있는 학생: 첫 연습 → 마지막 연습
    const per = {}; R.slice().sort((a, b)=>new Date(a.created_at) - new Date(b.created_at)).forEach(r=>{ if(r.score == null) return; (per[r.user_id] = per[r.user_id] || []).push(r.score); });
    const multi = Object.values(per).filter(a=>a.length >= 2), first = avg(multi.map(a=>a[0])), lastS = avg(multi.map(a=>a[a.length - 1])), up = multi.filter(a=>a[a.length - 1] > a[0]).length;
    const bands = [['90점 이상', x=>x >= 90], ['80~89점', x=>x >= 80 && x < 90], ['70~79점', x=>x >= 70 && x < 80], ['60~69점', x=>x >= 60 && x < 70], ['60점 미만', x=>x < 60]].map(([l, f])=>[l, sc.filter(f).length]);
    // 2026-11-10 토론·토의·발표 연습
    const DB = (this.d.dbs || []).filter(r=>{ const t = new Date(r.created_at).getTime(); return t >= t0 && t < t1; });
    const dsc = DB.filter(r=>r.score != null).map(r=>r.score), dk = {}, dorg = {}, dax = {};
    DB.forEach(r=>{ const k = r.kind || 'debate', o = dk[k] = dk[k] || { n:0, u:new Set(), sc:[] }; o.n++; o.u.add(r.user_id); if(r.score != null) o.sc.push(r.score);
      if(r.org){ const g = dorg[r.org] = dorg[r.org] || { n:0, u:new Set() }; g.n++; g.u.add(r.user_id); }
      const ax = r.feedback && r.feedback.axes; if(ax) Object.entries(ax).forEach(([a, v])=>{ if(+v) (dax[a] = dax[a] || []).push(+v); }); });
    const D = { n: DB.length, users: new Set(DB.map(r=>r.user_id)).size, avg: avg(dsc), local: DB.filter(r=>r.score != null && r.feedback && r.feedback.local).length, scN: dsc.length /* 2026-12-09 rpDebate가 rpStats 안의 dsc를 읽어 기본 점검 토론이 있으면 보고서가 통째로 멈추던 것 → 점수 난 수를 D에 담음 */,  kinds: dk, orgs: dorg, axes: Object.fromEntries(Object.entries(dax).map(([a, v])=>[a, Math.round(v.reduce((x, y)=>x + y, 0) / v.length * 10) / 10])) };   // 2026-12-09 local: AI가 없을 때 기기 안 기본 점검으로 매긴 횟수
    return { R, n: R.length, users: users.size, reg: reg.length, joined: joined.length, avg: avg(sc), scN: sc.length, dept, fld, co, multi: multi.length, first, lastS, up, bands, avgF: avg, D };
  },
  // 2026-12-10 여러 칸 %를 반올림하면 합이 99·101이 됨 → 내림한 뒤 남은 1%씩을 소수점이 큰 칸부터 더함(합 100, 0회 칸은 0%)
  rpPcts(ns, tot){ if(!tot) return ns.map(()=>0); const raw = ns.map(n=>n / tot * 100), out = raw.map(Math.floor); let left = 100 - out.reduce((a, b)=>a + b, 0);
    raw.map((r, i)=>[r - out[i], i]).filter(x=>x[0] > 0).sort((a, b)=>b[0] - a[0] || a[1] - b[1]).forEach(([, i])=>{ if(left > 0){ out[i]++; left--; } }); return out; },
  rpDelta(cur, prev, unit){ if(cur == null || prev == null || (!prev && unit !== '점')) return '';   // 비교 기간에 기록이 없으면 늘어난 양을 보이지 않음
    const d = cur - prev; if(!d) return `<span class="rp-d same">같음</span>`;
    return `<span class="rp-d ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}${unit || ''}</span>`; },
  rpBuild(){
    const P = this.rpPeriod(), A = this.rpStats(P.s, P.e), B = this.rpStats(P.ps, P.pe), sc = this.inScope(), u = state.currentUser || {};
    const pct = (a, b)=>b ? Math.round(a / b * 100) : 0, esc = escapeHtml;
    const scope = sc ? `맡은 학과 (${[...sc].join(', ')})` : '전체 학과';
    const growN = B.n ? Math.round((A.n - B.n) / B.n * 100) : null;
    const sum = [];
    if(!A.n) sum.push(`이 기간에는 연습 기록이 없어요.`);
    else {
      sum.push(`이 기간 학생 <b>${A.users}명</b>이 AI 모의면접을 <b>${A.n}회</b> 연습했어요 (가입 학생의 ${pct(A.users, A.reg)}%).`);
      if(B.n) sum.push(`${P.plabel}보다 연습 횟수가 ${growN === 0 ? '같아요' : `<b>${Math.abs(growN)}% ${growN > 0 ? '늘었어요' : '줄었어요'}</b>`}${A.avg != null && B.avg != null ? `, 평균 점수는 ${A.avg === B.avg ? '같아요' : `<b>${Math.abs(A.avg - B.avg)}점 ${A.avg > B.avg ? '올랐어요' : '내렸어요'}</b>`}` : ''}.`);
      if(A.multi) sum.push(`두 번 이상 연습한 학생 ${A.multi}명은 첫 연습 평균 ${A.first}점에서 마지막 연습 평균 <b>${A.lastS}점</b>으로 바뀌었고, ${A.up}명(${pct(A.up, A.multi)}%)의 점수가 올랐어요.`);
      const topCo = Object.entries(A.co).sort((a, b)=>b[1].n - a[1].n)[0]; if(topCo) sum.push(`가장 많이 연습한 기관은 <b>${esc(topCo[0])}</b>(${topCo[1].n}회)예요.`);
    }
    if(A.D.n) sum.push(`토론·토의·발표 면접 연습은 학생 <b>${A.D.users}명</b>이 <b>${A.D.n}회</b> 했고${A.D.avg != null ? `, 평균 <b>${A.D.avg}점</b>이에요` : '요'}.`);
    const kpi = (l, v, d, s)=>`<div class="rp-kpi"><span>${l}</span><b>${v}</b>${d || ''}${s ? `<small>${s}</small>` : ''}</div>`;
    const deptRows = Object.values(A.dept).filter(o=>o.reg || o.n).sort((a, b)=>(a.c || '').localeCompare(b.c || '', 'ko') || b.reg - a.reg || a.d.localeCompare(b.d, 'ko'));
    const bAll = Object.keys(B.fld).length || Object.keys(B.co).length;
    const fldRows = Object.entries(A.fld).sort((a, b)=>b[1].n - a[1].n), coRows = Object.entries(A.co).sort((a, b)=>b[1].n - a[1].n).slice(0, 10);
    const bandMax = Math.max(1, ...A.bands.map(x=>x[1]));
    const bandPct = this.rpPcts(A.bands.map(x=>x[1]), A.scN);   // 2026-12-10 점수 분포 % 합이 반올림으로 99·101%가 되던 것: 합이 100이 되게 나눔
    const now = new Date();
    return `<article class="rp-doc" id="rp-doc">
      <header class="rp-top"><div><p class="rp-brand">ZAVAPASS · AI 모의면접</p><h1>이용 보고서 · ${esc(P.label)}</h1>
        <p class="rp-meta">기간 ${P.range} · 비교 ${esc(P.plabel)} (${P.prange}) · 범위 ${esc(scope)}${this.hideTest ? ' · 테스트 계정 제외' : ' · 테스트 계정 포함'}</p></div>
        <p class="rp-made">만든 날 ${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}<br>만든 사람 ${esc(u.name || '')}</p></header>
      ${P.future ? '<p class="rp-note">아직 시작하지 않은 기간이에요.</p>' : ''}
      <section class="rp-sec"><h2>한눈에 보기</h2><div class="rp-sum">${sum.map(x=>`<p>${x}</p>`).join('')}</div>
        <div class="rp-kpis">
          ${kpi('가입 학생', `${A.reg}명`, '', A.joined ? `이 기간 새로 가입 ${A.joined}명` : '이 기간 새로 가입 없음')}
          ${kpi('연습한 학생', `${A.users}명`, this.rpDelta(A.users, B.users, '명'), `이용률 ${pct(A.users, A.reg)}%`)}
          ${kpi('연습 횟수', `${A.n}회`, this.rpDelta(A.n, B.n, '회'), A.users ? `1인당 ${(A.n / A.users).toFixed(1)}회` : '')}
          ${kpi('평균 점수', A.avg != null ? `${A.avg}점` : '–', this.rpDelta(A.avg, B.avg, '점'), A.scN ? `점수가 나온 연습 ${A.scN}회` : '')}
        </div></section>
      <section class="rp-sec"><h2>학과별 이용</h2>${deptRows.length ? `<table class="rp-t"><thead><tr><th>단과대학</th><th>학과</th><th class="r">가입</th><th class="r">연습한 학생</th><th class="r">이용률</th><th class="r">연습 횟수</th><th class="r">${esc(P.plabel)} 대비</th><th class="r">평균 점수</th></tr></thead><tbody>
        ${deptRows.map(o=>{ const b = B.dept[o.d]; return `<tr><td>${esc(o.c)}</td><td><b>${esc(o.d)}</b></td><td class="r">${o.reg}</td><td class="r">${o.act}</td><td class="r">${pct(o.act, o.reg)}%</td><td class="r">${o.n}</td><td class="r">${this.rpDelta(o.n, b ? b.n : 0, '회') || '–'}</td><td class="r">${o.avg != null ? o.avg + '점' : '–'}</td></tr>`; }).join('')}
        <tr class="rp-total"><td colspan="2">합계</td><td class="r">${A.reg}</td><td class="r">${A.users}</td><td class="r">${pct(A.users, A.reg)}%</td><td class="r">${A.n}</td><td class="r">${this.rpDelta(A.n, B.n, '회') || '–'}</td><td class="r">${A.avg != null ? A.avg + '점' : '–'}</td></tr></tbody></table>` : '<p class="rp-empty">학과 정보가 있는 학생이 없어요.</p>'}</section>
      <div class="rp-two">
        <section class="rp-sec"><h2>분야별 연습</h2>${fldRows.length ? `<table class="rp-t"><thead><tr><th>분야</th><th class="r">횟수</th><th class="r">학생</th><th class="r">평균</th></tr></thead><tbody>${fldRows.map(([k, o])=>`<tr><td>${esc(k)}</td><td class="r">${o.n}${bAll ? ` ${this.rpDelta(o.n, B.fld[k] ? B.fld[k].n : 0, '')}` : ''}</td><td class="r">${o.u.size}</td><td class="r">${A.avgF(o.sc) != null ? A.avgF(o.sc) + '점' : '–'}</td></tr>`).join('')}</tbody></table>` : '<p class="rp-empty">기록 없음</p>'}</section>
        <section class="rp-sec"><h2>점수 분포</h2>${A.scN ? `<ul class="rp-bands">${A.bands.map(([l, n], bi)=>`<li><span>${l}</span><i><em style="width:${Math.round(n / bandMax * 100)}%"></em></i><b>${n}회</b><small>${bandPct[bi]}%</small></li>`).join('')}</ul>` : '<p class="rp-empty">점수가 나온 연습이 없어요.</p>'}
          ${A.multi ? `<p class="rp-grow">두 번 이상 연습한 학생 <b>${A.multi}명</b> · 첫 연습 평균 ${A.first}점 → 마지막 연습 평균 <b>${A.lastS}점</b> (${A.lastS - A.first >= 0 ? '+' : ''}${A.lastS - A.first}점) · 점수 오른 학생 ${A.up}명</p>` : ''}</section>
      </div>
      <section class="rp-sec"><h2>많이 연습한 기업·기관 TOP 10</h2>${coRows.length ? `<table class="rp-t"><thead><tr><th class="r" style="width:36px">순위</th><th>기업·기관</th><th class="r">횟수</th><th class="r">학생</th><th class="r">평균 점수</th></tr></thead><tbody>${coRows.map(([k, o], i)=>`<tr><td class="r">${i + 1}</td><td>${esc(k)}</td><td class="r">${o.n}</td><td class="r">${o.u.size}</td><td class="r">${A.avgF(o.sc) != null ? A.avgF(o.sc) + '점' : '–'}</td></tr>`).join('')}</tbody></table>` : '<p class="rp-empty">기업·직무 맞춤 면접 기록이 없어요.</p>'}</section>
      ${(()=>{ try{ return SchoolGrowth.rpSec(P, B); }catch(e){ console.warn('[역량별 성장]', e); return ''; } })()}
      ${(()=>{ try{ return SchoolTasks.rpSec(P); }catch(e){ console.warn('[연습 과제]', e); return ''; } })()}
      ${(()=>{ try{ return RecordComments.rpSec(P); }catch(e){ console.warn('[교직원 피드백]', e); return ''; } })()}
      ${this.rpDebate(A, B)}
      <footer class="rp-foot">학생 계정의 연습만 셌어요 (관리자·교직원·학과 담당 연습 제외). 위 숫자(연습 횟수·평균 점수 등)는 AI 모의면접 기준이고, 토론·토의·발표 연습은 따로 셌어요. 점수는 AI 채점 100점 기준이고, 점수가 나오지 않은 연습은 평균에서 빠져요. 이용률 = 연습한 학생 ÷ 기간 끝까지 가입한 학생.</footer>
    </article>`;
  },
  /* 2026-11-10 보고서: 토론·토의·발표 면접 연습 */
  DK: { debate:'토론 (찬반)', group:'토의 (여럿이)', pt:'발표 (PT)' },
  DAX: [['claim', '주장·의견 제시'], ['evidence', '근거'], ['response', '반론·질문 대응'], ['listening', '경청'], ['coordination', '의견 조율'], ['attitude', '태도']],
  rpDebate(A, B){
    const D = A.D, esc = escapeHtml, avgF = A.avgF;
    if(!D.n) return `<section class="rp-sec"><h2>토론·토의·발표 면접 연습</h2><p class="rp-empty">이 기간에는 토론·토의·발표 연습 기록이 없어요.</p></section>`;
    const kpi = (l, v, d, sm)=>`<div class="rp-kpi"><span>${l}</span><b>${v}</b>${d || ''}${sm ? `<small>${sm}</small>` : ''}</div>`;
    const kinds = ['debate', 'group', 'pt'].filter(k=>D.kinds[k]);
    const ax = this.DAX.filter(([k])=>D.axes[k] != null);
    const orgs = Object.entries(D.orgs).sort((a, b)=>b[1].n - a[1].n).slice(0, 5);
    return `<section class="rp-sec"><h2>토론·토의·발표 면접 연습</h2>
        <div class="rp-kpis">
          ${kpi('연습한 학생', `${D.users}명`, this.rpDelta(D.users, B.D.users, '명'), A.reg ? `가입 학생의 ${Math.round(D.users / A.reg * 100)}%` : '')}
          ${kpi('연습 횟수', `${D.n}회`, this.rpDelta(D.n, B.D.n, '회'), D.users ? `1인당 ${(D.n / D.users).toFixed(1)}회` : '')}
          ${kpi('평균 점수', D.avg != null ? `${D.avg}점` : '–', this.rpDelta(D.avg, B.D.avg, '점'), !D.local ? 'AI 피드백 100점 기준' : D.local >= D.scN ? '기본 점검(AI 아님) 100점 기준' : `AI 피드백·기본 점검(${D.local}회) 섞인 100점 기준`)}
          ${kpi('많이 한 방식', esc((this.DK[kinds.slice().sort((a, b)=>D.kinds[b].n - D.kinds[a].n)[0]] || '').replace(/ \(.*\)/, '')), '', '')}
        </div>
        <div class="rp-two">
          <div><h3 class="rp-h3">방식별</h3><table class="rp-t"><thead><tr><th>방식</th><th class="r">횟수</th><th class="r">학생</th><th class="r">평균</th></tr></thead><tbody>${kinds.map(k=>{ const o = D.kinds[k]; return `<tr><td>${this.DK[k]}</td><td class="r">${o.n}</td><td class="r">${o.u.size}</td><td class="r">${avgF(o.sc) != null ? avgF(o.sc) + '점' : '–'}</td></tr>`; }).join('')}</tbody></table>
            ${orgs.length ? `<h3 class="rp-h3">많이 연습한 기관 주제</h3><table class="rp-t"><tbody>${orgs.map(([k, o])=>`<tr><td>${esc(k)}</td><td class="r">${o.n}회</td><td class="r">${o.u.size}명</td></tr>`).join('')}</tbody></table>` : ''}</div>
          <div><h3 class="rp-h3">항목별 평균 (5점 만점)</h3>${ax.length ? `<ul class="rp-bands rp-ax">${ax.map(([k, l])=>`<li><span>${l}</span><i><em style="width:${Math.round(D.axes[k] / 5 * 100)}%"></em></i><b>${D.axes[k]}</b><small>/5</small></li>`).join('')}</ul>
            <p class="rp-grow">가장 낮은 항목은 <b>${ax.slice().sort((a, b)=>D.axes[a[0]] - D.axes[b[0]])[0][1]}</b>이에요. 연습 지도 때 참고하세요.</p>` : '<p class="rp-empty">항목 점수가 없어요.</p>'}</div>
        </div></section>`;
  },
  vReport(){
    const opts = this.rpOptions();
    return this.ph('보고서를 준비해요', '집계 기준과 열람 범위를 확인한 뒤 내려받아요.', "School.open('overview')") + `<div class="schl-pg"><div class="schl-rpf">
        <label class="schl-fld"><span>집계 기간</span><select id="rp-period" aria-label="보고서 기간">${opts.map(([k, l])=>`<option value="${k}"${k === this.rp ? ' selected' : ''}>${escapeHtml(l)}</option>`).join('')}</select></label>
        <label class="schl-tog"><input type="checkbox" data-hidetest ${this.hideTest ? 'checked' : ''}> 테스트 계정 제외</label></div>
      <aside class="zp-aside schl-aside"><b>집계 미리보기</b><p>고른 기간의 가입·연습·평균 점수와 학과별 이용이 아래에 미리 보여요.</p><div class="schl-acts"><button type="button" class="btn btn-outline" data-rpcsv>엑셀 내려받기</button><button type="button" class="btn btn-outline" data-rpprint>인쇄·PDF</button></div></aside></div>
      <div class="rp-wrap">${this.rpBuild()}</div>`;
  },
  rpPrint(){
    const doc = this.G('rp-doc'); if(!doc) return;
    if(/불러오는 중|세는 중/.test(doc.textContent || '')){ showToast('아직 불러오는 중인 절이 있어요. 보고서가 다 보인 뒤 다시 눌러 주세요.', 'warn'); return; }   // 2026-12-09 바로 누르면 '역량 점수를 불러오는 중…'·'진행을 세는 중…'이 그대로 인쇄되던 것 (엑셀은 이미 막음)
    const w = window.open('', '_blank'); if(!w){ showToast('팝업이 막혀 있어요. 주소창 오른쪽에서 팝업을 허용한 뒤 다시 눌러 주세요.', 'warn'); return; }
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${escapeHtml(doc.querySelector('h1').textContent)}</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"><style>${RP_CSS} body{margin:0;background:#fff;} .rp-doc{box-shadow:none;border:0;margin:0 auto;max-width:none;padding:0;font-size:12px;} @page{size:A4;margin:14mm 12mm;} .rp-doc .rp-top{flex-direction:row !important;} .rp-doc .rp-made{text-align:right !important;} .rp-doc .rp-kpis{grid-template-columns:repeat(4,1fr) !important;} .rp-doc .rp-two{grid-template-columns:1fr 1fr !important;} .rp-doc .rp-sec{overflow:visible !important;} .rp-doc .rp-t{font-size:11px !important;} .rp-doc .rp-t th,.rp-doc .rp-t td{padding:5px 6px !important;} .rp-doc .rp-kpi b{font-size:18px;} .rp-doc .rp-top h1{font-size:19px;}</style><\/head><body>${doc.outerHTML}<script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script><\/body><\/html>`);
    w.document.close();
  },
  rpCsv(){
    const P = this.rpPeriod(), A = this.rpStats(P.s, P.e), B = this.rpStats(P.ps, P.pe), avg = A.avgF, rows = [];
    rows.push(['ZAVAPASS AI 모의면접 이용 보고서'], ['기간', P.label, P.range], ['비교 기간', P.plabel, P.prange], ['테스트 계정', this.hideTest ? '제외' : '포함'], []);
    rows.push(['항목', '이번 기간', '비교 기간'], ['가입 학생', A.reg, B.reg], ['연습한 학생', A.users, B.users], ['연습 횟수', A.n, B.n], ['평균 점수', A.avg == null ? '' : A.avg, B.avg == null ? '' : B.avg], ['새로 가입', A.joined, B.joined], []);
    rows.push(['학과별'], ['단과대학', '학과', '가입', '연습한 학생', '이용률(%)', '연습 횟수', '비교 기간 연습 횟수', '평균 점수']);
    Object.values(A.dept).filter(o=>o.reg || o.n).sort((a, b)=>(a.c || '').localeCompare(b.c || '', 'ko') || b.reg - a.reg).forEach(o=>rows.push([o.c, o.d, o.reg, o.act, o.reg ? Math.round(o.act / o.reg * 100) : 0, o.n, B.dept[o.d] ? B.dept[o.d].n : 0, o.avg == null ? '' : o.avg]));
    rows.push([], ['분야별'], ['분야', '횟수', '학생', '평균 점수']);
    Object.entries(A.fld).sort((a, b)=>b[1].n - a[1].n).forEach(([k, o])=>rows.push([k, o.n, o.u.size, avg(o.sc) == null ? '' : avg(o.sc)]));
    rows.push([], ['많이 연습한 기업·기관'], ['기업·기관', '횟수', '학생', '평균 점수']);
    Object.entries(A.co).sort((a, b)=>b[1].n - a[1].n).forEach(([k, o])=>rows.push([k, o.n, o.u.size, avg(o.sc) == null ? '' : avg(o.sc)]));
    rows.push([], ['점수 분포'], ['구간', '횟수']); A.bands.forEach(b=>rows.push(b));
    if(A.multi) rows.push([], ['두 번 이상 연습한 학생', A.multi], ['첫 연습 평균', A.first], ['마지막 연습 평균', A.lastS], ['점수 오른 학생', A.up]);
    { const D = A.D, E = B.D; rows.push([], ['토론·토의·발표 면접 연습'], ['항목', '이번 기간', '비교 기간'], ['연습한 학생', D.users, E.users], ['연습 횟수', D.n, E.n], ['평균 점수', D.avg == null ? '' : D.avg, E.avg == null ? '' : E.avg]);
      rows.push([], ['방식', '횟수', '학생', '평균 점수']); ['debate', 'group', 'pt'].forEach(k=>{ const o = D.kinds[k]; if(o) rows.push([this.DK[k], o.n, o.u.size, avg(o.sc) == null ? '' : avg(o.sc)]); });
      rows.push([], ['항목', '평균(5점 만점)']); this.DAX.forEach(([k, l])=>{ if(D.axes[k] != null) rows.push([l, D.axes[k]]); });
      rows.push([], ['기관 주제', '횟수', '학생']); Object.entries(D.orgs).sort((a, b)=>b[1].n - a[1].n).forEach(([k, o])=>rows.push([k, o.n, o.u.size])); }
    try{ SchoolGrowth.csvRows(P).forEach(r=>rows.push(r)); }catch(e){ console.warn('[역량별 성장]', e); }   // 2026-12-03
    try{ SchoolTasks.csvRows(P).forEach(r=>rows.push(r)); }catch(e){ console.warn('[연습 과제]', e); }   // 2026-12-07 DEV-04 2단계
    try{ RecordComments.csvRows(P).forEach(r=>rows.push(r)); }catch(e){ console.warn('[교직원 피드백]', e); }   // 2026-12-08 교직원 피드백(한마디) 절 (js/05 끝)
    downloadCsv(`AI모의면접_보고서_${P.label.replace(/[^\w가-힣]+/g, '_')}.csv`, rows);
  },
  bind(main){
    const on = (sel, ev, fn)=>main.querySelectorAll(sel).forEach(el=>el.addEventListener(ev, fn));
    on('[data-reload]', 'click', async ()=>{ this.d = null; await this.load(); });
    on('[data-hidetest]', 'change', async e=>{ this.hideTest = e.currentTarget.checked; try{ localStorage.setItem('zp_hide_test', this.hideTest ? '1' : ''); }catch(_){} this.d = null; await this.load(); });
    on('[data-stu]', 'click', e=>this.openStudent(e.currentTarget.dataset.stu));
    on('tr[data-stu],tr[data-rec],tr[data-godept]', 'keydown', e=>{ if(e.key === 'Enter') e.currentTarget.click(); });
    on('[data-godept]', 'click', e=>{ const d = e.currentTarget.dataset.godept, x = this.depts().find(y=>y[1] === d); this.f = { q:'', college: x ? x[0] : '', dept: d, chip:'' }; this.open('students'); });
    on('[data-gochip]', 'click', e=>{ this.f = { q:'', college:'', dept:'', chip: e.currentTarget.dataset.gochip }; this.open('students'); });
    on('[data-hrec]', 'click', e=>{ e.stopPropagation(); this.openRecord(e.currentTarget.dataset.hrec, null); });   // 2026-12-08 '다음 상담에 참고' 줄의 최근 기록 → 기록 창(한마디 남기기), 닫으면 현황 그대로
    const sq = this.G('schl-q'); if(sq) sq.oninput = ()=>{ clearTimeout(this._t); this._t = setTimeout(()=>{ this.f.q = sq.value; this.renderKeep('schl-q'); }, 200); };   // 2026-12-09 찾기 칸은 그대로 두고 다시 그림 (renderKeep)
    const sc = this.G('schl-col'); if(sc) sc.onchange = ()=>{ this.f.college = sc.value; this.f.dept = ''; this.render(); };
    const sd = this.G('schl-dept'); if(sd) sd.onchange = ()=>{ this.f.dept = sd.value; this.render(); };
    on('[data-chip]', 'click', e=>{ this.f.chip = e.currentTarget.dataset.chip; this.render(); });
    on('tr[data-rec]', 'click', e=>this.openRecord(e.currentTarget.dataset.rec, null));
    [['schl-rdays', 'days', true], ['schl-rfield', 'field'], ['schl-rdept', 'dept']].forEach(([id, k, n])=>{ const el = this.G(id); if(el) el.onchange = ()=>{ this.rf[k] = n ? +el.value : el.value; this.rf.shown = 200; this.render(); }; });
    const rq = this.G('schl-rq'); if(rq) rq.oninput = ()=>{ clearTimeout(this._t); this._t = setTimeout(()=>{ this.rf.q = rq.value; this.rf.shown = 200; this.renderKeep('schl-rq'); }, 200); };
    on('[data-more]', 'click', ()=>{ this.rf.shown += 200; this.render(); });
    on('[data-csv]', 'click', ()=>this.csv());
    on('[data-rpcsv]', 'click', ()=>this.rpCsv()); on('[data-rpprint]', 'click', ()=>this.rpPrint());
    { const rp = this.G('rp-period'); if(rp) rp.onchange = ()=>{ this.rp = rp.value; this.render(); }; }
    const fa = this.G('schl-fball'); if(fa) fa.onchange = ()=>{ this.fbAll = fa.checked; this.loadTalk(); };
    on('[data-ntadd]', 'click', ()=>this.addNotice());
    on('[data-rlf]', 'click', e=>{ this.rlf = e.currentTarget.dataset.rlf; this.render(); });
    on('[data-redit]', 'click', e=>{ this.edit = e.currentTarget.dataset.redit; this.render(); window.scrollTo(0, 0); });
    on('[data-ttab]', 'click', e=>{ this.ttab = e.currentTarget.dataset.ttab; const w = main.querySelector('.schl-talk'); if(w) w.dataset.tab = this.ttab; main.querySelectorAll('[data-ttab]').forEach(b=>b.setAttribute('aria-selected', String(b.dataset.ttab === this.ttab))); });
    on('input[name="schl-re-role"]', 'change', e=>{ const fs = main.querySelector('.schl-re-depts'); if(fs) fs.hidden = e.currentTarget.value !== 'dept'; });
    on('[data-rsave]', 'click', e=>this.saveRole(e.currentTarget.dataset.rsave));
    if(this.view === 'growth'){ try{ SchoolGrowth.bind(main); }catch(e){ console.warn('[역량 성장]', e); } }   // 2026-12-03
    if(this.view === 'tasks'){ try{ SchoolTasks.bind(main); }catch(e){ console.warn('[연습 과제]', e); } }   // 2026-12-07 DEV-04
  },
};
/* 2026-11-02v 대학 데모: 학생은 모든 면접을 면접 준비 흐름(목적 → 맞춤 준비 → 질문 연습 → 진행 방식 → 면접관·설정 → 확인)으로만 시작.
   again=true(결과에서 다시 연습)면 지난 선택을 그대로 두고 '맞춤 준비'부터 다시 보여 줌. 관리자는 기존 바로가기 그대로 */
function univFlowGate(again){
  if(typeof DEMO_UNIV_FIELDS === 'undefined' || !DEMO_UNIV_FIELDS) return false;
  if(state.currentUser && state.currentUser.isAdmin) return false;
  if(again) StartFlow.reopen(); else StartFlow.open();
  return true;
}
/* 2026-11-02k 대학 데모: 면접 준비 흐름. 끝나면 고른 분야로 기존 면접 준비 창(openSetup)을 열고 답변 시간·면접관 진행 방식을 맞춰 둠.
   학년·경험·기업·채용공고는 아직 질문 생성에 쓰이지 않고 state.flowCtx에만 담김 (커리어 인바디·채용공고 연동 전 화면 틀) */
document.addEventListener('click', e=>{ try{ if(!e.target.closest('.fl-my')) StartFlow.myMenu(false); }catch(_){} });
const StartFlow = {
  STEPS:['내 경험','진행 방식','장치 점검'],   // 2026-11-12 시안 08·09·10 (0 = 면접 목적 고르기, 1~3 = 위 세 단계)
  EXP_TYPES:['수강 과목','프로젝트','활동'],
  PEOPLE:[ { id:'hr', n:'인사팀장', m:'차분하고 정중한 말투', q:'인성·조직 적합도를 봐요', c:'#5B6B8C', p:'normal' },
    { id:'lead', n:'현업 팀장', m:'실무적이고 간결함', q:'직무 경험을 구체적으로 물어요', c:'#3E7D6B', p:'normal' },
    { id:'exec', n:'임원', m:'짧고 무게감 있는 질문', q:'가치관과 장기 목표를 봐요', c:'#7A5A3A', p:'normal' },
    { id:'senior', n:'입사 선배', m:'친근하고 편한 말투', q:'긴장을 풀어 주며 기본을 물어요', c:'#B0703A', p:'soft' },
    { id:'press', n:'압박형 면접관', m:'단호하고 반박이 잦음', q:'답변의 허점을 파고들어요', c:'#A23B2A', p:'hard' },
    { id:'data', n:'데이터형 면접관', m:'숫자와 근거를 요구', q:'성과를 수치로 확인해요', c:'#4F5DA8', p:'normal' },
    { id:'value', a:'가', n:'인재상 검증형', m:'회사 이야기를 자주 꺼냄', q:'인재상·핵심가치에 맞는지 봐요', c:'#8A4F7D', p:'normal' },
    { id:'logic', n:'논리 검증형', m:'"왜요?"를 차분히 반복', q:'판단의 이유와 앞뒤 논리를 봐요', c:'#2F6F86', p:'normal' },
    { id:'quiet', n:'무반응형 면접관', m:'맞장구 없이 짧게 들음', q:'반응이 없어도 흔들리지 않는지 봐요', c:'#5E5E66', p:'hard' },
    { id:'ethics', n:'공공·청렴형', m:'원칙을 중시하는 말투', q:'공정성·청렴·공공성 판단을 봐요', c:'#6B7A3A', p:'normal' } ],
  ini(x){ return x.a || x.n.slice(0,1); },
  exps:[],      // 학생이 직접 입력한 경험 {id,type,text} — 학교 데이터 미연동이라 이 창을 쓰는 동안만 보관 (DB 저장은 다음 단계)
  s:null,
  // 2026-12-08 '카메라 사용'을 끄고 면접하면 새로고침·다음 접속 때 다시 켜져 있던 것: 학생이 직접 끈 것만 이 기기에 계정별로 기억 (학교 컴퓨터는 여럿이 써서 계정마다 따로)
  //   카메라를 못 찾아 꺼진 것·권한이 없어 꺼진 것은 기억하지 않음. 기기에 쓸 수 없으면 예전처럼 켜짐
  camKey(){ return 'zp_cam_off:' + ((state.currentUser && state.currentUser.id) || ''); },
  camOff(){ try{ return !!(state.currentUser && state.currentUser.id) && localStorage.getItem(this.camKey()) === '1'; }catch(_){ return false; } },
  camSave(on){ try{ if(!(state.currentUser && state.currentUser.id)) return; if(on) localStorage.removeItem(this.camKey()); else localStorage.setItem(this.camKey(), '1'); }catch(_){} },
  field(id){ return FIELDS.find(f=>f.id===id) || FIELDS[0]; },
  /** mode: 'practice'|'real'|null, kind: 'major'|'job'|null (홈의 목적 카드에서 열면 목적을 고른 채 '맞춤 준비'부터) */
  open(mode, kind){
    if(!state.currentUser){ showToast('먼저 로그인해 주세요.'); return; }
    if(isAccessExpired(state.currentUser)){ showToast('이용 기간이 종료되어 면접 연습을 시작할 수 없어요. 연장은 관리자에게 문의해 주세요.'); return; }
    const note = String((state.currentUser && state.currentUser.note) || ''); const dept = (note.match(/(\S+(학과|학부|스쿨|과))\s*$/) || [])[1] || '';
    const f = this.field(state.dashField); const first = !((state.historyRecords || []).length) && !(state.saveDone && state.savedRecordId && state.savedRecordId !== this.oldRec);   // 2026-12-10 결과 화면 '다시 연습하기'로 열면 홈 목록을 아직 다시 읽지 않아 첫 면접 직후에도 난이도 '하'로 시작하던 것 → 이 창에서 방금 저장한 면접이 있으면 첫 면접이 아님 (oldRec: 계정이 바뀔 때 남아 있던 앞 사람 기록 id는 세지 않음)
    const prev = this.s || {};
    this.s = { step: kind ? 1 : 0, kind: kind || null, mode: mode || null, count:2, people:['hr','lead'], spk:0, diff: first ? '하' : '중', showSet:false, fromKind: !!kind, sub:'', openMy:false,
      qcount: (prev.review ? prev.qkeep : prev.qcount) || (+(((document.querySelector('#chip-count .chip.sel') || {}).dataset || {}).val) || 5), cap: !!prev.cap, pip: !!prev.pip, rec: prev.rec !== false, cam: prev.cam != null ? prev.cam !== false : !this.camOff(), typed:false, expText: prev.expText || '', expId: prev.expId || '',   // 2026-12-09 복습(1~3문항) 뒤 보통 면접이 그 문항 수로 진행되던 것 → 복습 전 질문 수(qkeep)로 되돌림
      major:{ dept:'', grade:'' }, use: (prev.use || this.exps.map(e=>e.id)),   // 2026-11-26a 전공·학년은 면접을 시작할 때마다 빈칸 (학생이 직접 입력)
      job:{ field:f.id, company:'', companyId:'', role:'', post:'', jobcat:'', jobPicked:false, eng: !!(prev.job && prev.job.eng) } };
    document.getElementById('modal-flow').classList.add('active'); this.render();
    // 2026-11-03a ⑥ 저장해 둔 경험·학년을 불러와 채움
    const applySaved = ()=>{ if(!this.s) return;   // 2026-11-26a 저장한 전공·학년은 미리 채우지 않음 (경험만 불러옴)
      this.exps.forEach(e=>{ if(!this.s.use.includes(e.id)) this.s.use.push(e.id); }); };
    if(PrepSync.loaded) applySaved(); else PrepSync.pull().then(()=>{ applySaved(); if(document.getElementById('modal-flow').classList.contains('active') && this.s && this.s.step <= 2) this.render(); });
  },
  close(){ try{ PrepRoom.stop(); }catch(_){} this.devLeave(); this.myMenu(false); document.getElementById('modal-flow').classList.remove('active'); },
  /** 2026-11-12u 시안 06 '오늘은 어떻게 연습할까요?': 면접 준비 화면 틀 안의 첫 화면. 예전 연습하기 창의 도구는 '연습 도구 더 보기' 안에 그대로 */
  hub(){ PageNav.drop('hub'); this.open(); if(!this.s) return; this.s.hub = true; this.render(); },
  /** 2026-11-12v 시안 11~13·15·63·64: '내 자료' 화면들 (mat 내 자료 · exps 내 경험 · expadd 경험 추가 · docs 서류 · docq 서류 질문 · ib 커리어 인바디) */
  page(name){ if(name === 'mat') PageNav.drop('mat'); this.open(); if(!this.s) return; this.s.page = name; this.render(); },
  vPage(pg){ const s = this.s, row = (t, d, btn, act, solid)=>`<div class="fl-hub-row"><div><b>${t}</b><span>${d}</span></div><button type="button" class="btn ${solid ? 'btn-solid' : 'btn-outline'}" data-pga="${act}">${btn}</button></div>`;
    if(pg === 'mat') return `${this.vHead('내 자료', '한 번 정리한 자료를 여러 연습에 활용해요.')}<div class="fl-hub">${row('내 경험', `수업·프로젝트·활동 경험 · ${this.exps.length}개`, '경험 보기', 'exps', true)}${row('자기소개서·이력서', '자료 읽기 상태와 질문에 쓰는 내용 확인', '서류 관리', 'docs')}${row('내 질문 모음', '찾아본 질문·담아 둔 질문', '질문 보기', 'bm')}${row('답변 노트', '유형별 내가 정한 답변', '노트 보기', 'note')}</div>
      <div class="fl-cta"><button type="button" class="btn btn-outline" data-pga="ib">커리어 인바디·학교 자료</button><button type="button" class="btn btn-outline" data-pga="coach">자기소개 코치</button></div>`;
    if(pg === 'exps') return `${this.vHead('내 경험', '한 번 입력한 경험을 수정하고 면접에 다시 사용할 수 있어요.')}
      <div class="fl-cta fl-cta-top"><button type="button" class="btn btn-solid" data-pga="expadd">경험 추가</button><button type="button" class="btn btn-outline" data-pga="coachx">도움받으며 정리</button></div>
      ${this.exps.length ? `<div class="fl-hub">${this.exps.map(e=>`<div class="fl-hub-row"><div><b><span class="fl-ty">${escapeHtml(e.type)}</span>${escapeHtml(e.text)}</b><span>${e.star ? '1분 답변으로 정리됨' : '한 줄로 저장됨'}</span></div><div class="fl-row-acts"><button type="button" class="btn btn-outline" data-pga="star:${e.id}">${e.star ? '정리한 내용 보기' : '자세히 정리'}</button><button type="button" class="fl-link" data-pga="del:${e.id}">지우기</button></div></div>`).join('')}</div>`
        : `<div class="fl-empty"><b>아직 저장한 경험이 없어요</b><p>기억나는 일 한 가지부터 적어 보세요.</p><button type="button" class="btn btn-outline" data-pga="expadd">첫 경험 적기</button></div>`}
      <div class="fl-cta fl-cta-line"><button type="button" class="btn btn-outline" data-pga="start">면접 준비로</button></div>`;
    if(pg === 'expadd') return `${this.vHead('내 경험을 정리해요', '상황보다 내가 한 행동과 배운 점을 중심으로 적어요.')}
      <div class="fl-2col"><div class="fl-col">
        <div class="fl-f wide"><label for="pg-exp-type">경험 종류</label><select id="pg-exp-type">${this.EXP_TYPES.map(t=>`<option>${t}</option>`).join('')}</select></div>
        <div class="fl-f wide"><label for="pg-exp-text">경험 한 줄 · 필수</label><input id="pg-exp-text" maxlength="120" placeholder="예: 팀 프로젝트에서 일정 조율"></div>
        <p class="fl-sub">상황·내가 한 일·결과와 배운 점은 '말하기 좋은 답변으로 정리'에서 하나씩 적어요.</p>
        <div class="fl-cta"><button type="button" class="btn btn-solid" data-pga="save">경험 저장</button><button type="button" class="btn btn-outline" data-pga="exps">취소</button></div>
        <div class="fl-cta"><button type="button" class="btn btn-outline" data-pga="savestar">말하기 좋은 답변으로 정리</button></div></div>
        <aside class="fl-panel"><b class="fl-panel-t">면접 질문의 근거가 돼요</b><p>학생이 직접 입력한 내용과 학교에서 연동된 내용을 구분해요. 지금은 학교 연동 전이라 직접 입력한 경험으로 질문을 만들어요.</p></aside></div>`;
    if(pg === 'docs') return `${this.vHead('자기소개서·이력서', '올린 자료와 질문에 쓰는 내용을 구분해서 확인해요.')}
      <div class="fl-2col"><div class="fl-col fl-pg-docs">${this.vDocs()}</div>
        <aside class="fl-panel"><b class="fl-panel-t">질문의 근거가 되는 서류</b><p>올린 서류에서 문장·경력을 찾아 맞춤 질문을 만들어요. 서류를 바꾸면 질문도 새로 만들어져요.</p><div class="fl-cta"><button type="button" class="btn btn-outline" data-pga="start">면접 준비로</button></div></aside></div>
      <div class="fl-cta"><button type="button" class="btn btn-solid" data-pga="docq">서류 근거 질문 보기</button></div>`;
    if(pg === 'docq'){ let L = []; try{ const r = state.resumeFull || state.resumeText || '', c = state.cvFull || state.cvText || ''; L = DocQ.fromResume(r).slice(0, 4).concat(DocQ.fromCv(c).slice(0, 4)); }catch(_){}
      this._dq = L;
      return `${this.vHead('내 서류에서 무엇을 물을까요?', '질문의 근거가 된 문장과 질문을 함께 확인해요.')}
      ${L.length ? `<div class="fl-dq">${L.map((x, i)=>`<div class="fl-dq-row"><div class="fl-dq-src"><small>${x.doc === 'cv' ? '이력서' : '자기소개서'}${x.section ? ' · ' + escapeHtml(x.section) : ''}</small><p>${escapeHtml(String(x.src || x.quoteCore || '').slice(0, 220))}</p></div><div class="fl-dq-q"><small>맞춤 질문</small><p>${escapeHtml(x.q)}</p><button type="button" class="btn btn-solid" data-pga="dq:${i}">이 질문 연습</button></div></div>`).join('')}</div>`
        : `<div class="fl-empty"><b>아직 질문을 만들 서류가 없어요</b><p>자기소개서나 이력서를 올리면 문장·경력에서 맞춤 질문을 찾아요.</p><button type="button" class="btn btn-outline" data-pga="docs">서류 올리기</button></div>`}
      <div class="fl-cta fl-cta-line"><button type="button" class="btn btn-outline" data-pga="docs">자료 바꾸기</button></div>`; }
    if(pg === 'ib') return `${this.vHead('커리어 인바디', '학교 커리어 인바디(포트폴리오) PDF를 올리면 역량·스킬·활동을 정리하고, 그 내용으로 면접 질문을 만들어요.')}
      <div id="mp-ib"></div><div class="fl-cta"><button type="button" class="btn btn-outline" data-pga="start">면접 준비로</button></div>`;   /* 2026-11-17 리포트 항목이 길어 오른쪽이 비던 것 → 한 단으로 넓게, 안내는 위쪽 가로 띠로 */
    return ''; },
  async pageAct(a){ const s = this.s;
    if(a === 'start'){ if(s.pageFrom === 'step'){ s.page = ''; s.pageFrom = ''; this.render(); return; } s.page = ''; s.hub = false; s.step = 0; this.render(); return; }
    if(['mat','exps','expadd','docs','docq','ib'].includes(a)){ s.page = a; this.render(); return; }
    if(a === 'bm'){ try{ await PracticeKit.loadBm(); }catch(_){} PracticeKit.openBmAll(); return; }
    if(a === 'note'){ PageNav.push('pk', ()=>StartFlow.page('mat'), 'mat'); return this.leave(()=>AnswerNote.open()); }   // 2026-11-12z11 이전으로 = 내 자료
    if(a === 'coach'){ PageNav.push('coach', ()=>StartFlow.page('mat'), 'mat'); return this.leave(()=>openCoach()); }
    if(a === 'coachx'){ ExpCoach.open({ from:'mat' }); return; }
    if(a.startsWith('star:')){ ExpCoach.open({ id: a.slice(5), from:'mat' }); return; }
    if(a.startsWith('del:')){ const id = a.slice(4), e = this.exps.find(x=>x.id === id); if(!e) return;
      if(!(await zConfirm({ title:'이 경험을 지울까요?', desc:'면접 준비 화면에서도 함께 빠지고 되돌릴 수 없어요.', ok:'지우기', danger:true }))) return;
      this.exps = this.exps.filter(x=>x.id !== id); s.use = s.use.filter(x=>x !== id); try{ PrepSync.save(); }catch(_){} this.render(); return; }
    if(a.startsWith('dq:')){ const x = (this._dq || [])[+a.slice(3)]; if(x) PracticeKit.openRetry({ q: x.q, fresh: true, pg: true, title: '서류 기반 질문' }); return; }
    if(a === 'save' || a === 'savestar'){ const t = document.getElementById('pg-exp-text'), ty = document.getElementById('pg-exp-type'), v = String((t && t.value) || '').trim();
      if(v.length < 4){ showToast('경험을 한 줄로 적어 주세요.', 'warn'); if(t) t.focus(); return; }
      const id = 'e' + Date.now().toString(36); this.exps.push({ id, type: ty ? ty.value : '활동', text: v.slice(0, 120) }); s.use.push(id); try{ PrepSync.save(); }catch(_){}
      s.page = 'exps'; this.render(); if(a === 'savestar') ExpCoach.open({ id, from:'mat' }); else showToast('경험을 저장했어요.', 'ok'); return; } },
  hubGo(fn){ this.leave(()=>{ const act = document.querySelector('.screen.active'); if(!act || act.id !== 'screen-dashboard') goDashboard(); setDashView('home'); setTimeout(()=>{ try{ fn(); }catch(e){ console.warn(e); } }, 80); }); },
  vHub(){ const row = (t, d, btn, act, solid)=>`<div class="fl-hub-row"><div><b>${t}</b><span>${d}</span></div><button type="button" class="btn ${solid ? 'btn-solid' : 'btn-outline'}" data-hub="${act}">${btn}</button></div>`;
    const tool = (t, d, act)=>`<button type="button" class="fl-hub-tool" data-hub="${act}"><b>${t}</b><span>${d}</span></button>`;
    return `${this.vHead('오늘은 어떻게 연습할까요?', '주요 면접부터 시작하고, 다른 방식은 필요할 때 골라요.')}
    <div class="fl-hubv">
      <button type="button" class="fl-hc fl-hc-main" data-hub="start"><img class="fl-hc-ph" src="imv-panel2a.jpg" alt=""><span class="zv-rec"><i></i>LIVE</span><span class="fl-hc-in"><span class="zv-live"><i></i>AI 면접관 대기 중</span><b>AI 면접관과 연습</b><span>전공·경험 또는 기관·직무에 맞춘 질문을 받아요. 실제 면접처럼 말로 답하고, 끝나면 바로 피드백을 받아요.</span><em class="fl-hc-go">면접 준비하기</em></span></button>
      <button type="button" class="fl-hc fl-hc-sub fl-hc-db" data-hub="debate"><span class="fl-hc-art" aria-hidden="true"><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12h22a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H15l-6 5v-5H6a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3z"/><path d="M35 19h7a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-2v5l-6-5h-9a3 3 0 0 1-3-3v-1"/><path d="M10 19.5h12"/></svg></span><b>토론·발표 면접</b><span>주장을 말하고 AI의 반론에 대응해요.</span><em>유형 고르기</em></button>
      <button type="button" class="fl-hc fl-hc-sub fl-hc-st" data-hub="study"><span class="fl-hc-art" aria-hidden="true"><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="17" cy="16" r="7"/><circle cx="33" cy="18" r="5.5"/><path d="M4 40a13 13 0 0 1 26 0M28 33a10 10 0 0 1 16 7"/></svg></span><b>친구와 함께 면접</b><span>친구를 면접관으로 초대해 서로 물어봐요.</span><em>친구 초대하기</em></button>
    </div>
    <details class="fl-hub-more"><summary>짧게 먼저 해볼래요</summary><div class="fl-cta"><button type="button" class="btn btn-outline" data-hub="coach">1분 자기소개 코치</button><button type="button" class="btn btn-outline" data-hub="docq">서류 기반 질문</button></div></details>
    <details class="fl-hub-more"><summary>연습 도구 더 보기</summary><div class="fl-hub-tools">${tool('오늘의 질문 · 이번 주 목표', '추천 세트와 함께 보기', 'today')}${tool('면접 D-day', '전날·당일·다녀온 뒤', 'dday')}${tool('지난 면접 보완점', '낮았던 질문 다시 연습', 'review')}${tool('답변 노트', '유형별 내 최고 답변', 'note')}${tool('내 질문 모음', '담아 둔 질문 연습', 'bm')}${tool('내 경험', '경험 정리·입력', 'exp')}${tool('최근 면접 기록', '리포트 다시 보기', 'recent')}</div></details>`; },
  hubAct(a){ const s = this.s;
    if(a === 'start'){ s.hub = false; s.step = 0; this.render(); return; }
    if(a === 'docq'){ s.hub = false; s.kind = s.kind || 'major'; s.step = 1; s.openMy = true; s.backHub = true; this.render(); setTimeout(()=>{ const d = document.getElementById('fl-docs'); if(d) d.scrollIntoView({ block:'center', behavior:'smooth' }); }, 120); return; }
    // 2026-11-12z11 연습하기에서 연 화면의 [이전으로]는 연습하기로. 내 경험·내 질문 모음·최근 면접 기록은 작은 탭 창 대신 전체 화면으로
    const backHub = to=>PageNav.push(to, ()=>StartFlow.hub(), 'hub');
    if(a === 'exp'){ s.hub = false; s.page = 'exps'; s.pageFrom = 'hub'; this.render(); return; }
    if(a === 'debate'){ backHub('debate'); return this.leave(()=>navGo('debate')); }
    if(a === 'coach'){ backHub('coach'); return this.leave(()=>openCoach()); }
    if(a === 'study'){ backHub('pk'); return this.hubGo(()=>Study.open()); }
    if(a === 'note'){ backHub('pk'); return this.hubGo(()=>AnswerNote.open()); }
    if(a === 'bm'){ backHub('pk'); return this.hubGo(async ()=>{ try{ await PracticeKit.loadBm(); }catch(_){} PracticeKit.openBmAll(); }); }
    if(a === 'recent'){ backHub('pk'); return this.hubGo(()=>openAllHistory()); }
    if(a === 'dday'){ backHub('pk'); return this.hubGo(()=>PracticeKit.openDday()); }
    if(a === 'today'){ backHub('pop'); return this.hubGo(()=>HomeSimple.toggle(true, false, '연습하기')); }
    backHub('sheet'); this.hubGo(()=>HomeTabs.open(a)); },
  /** 2026-11-12 복습 면접(고른 질문으로)도 새 준비 화면으로: 질문이 정해져 있어 '내 경험'을 건너뛰고 '진행 방식'부터 */
  review(){
    const list = (state.reviewOverride && state.reviewOverride.length ? state.reviewOverride : (state.reviewCandidates || [])).slice(0, 10);
    if(!list.length){ showToast('복습할 질문이 아직 없어요.'); return; }
    const label = state.reviewLabel || '점수가 낮았던 질문', prev = this.s || {};
    state.reviewOverride = null; state.reviewLabel = null;   // 2026-12-09 준비 화면(s.review)으로 옮겼으니 비움 — 닫은 뒤 홈 '이 질문들로 다시 연습'에 아까 닫은 질문이 나오던 것 (시작할 때 devOpen이 s.review에서 다시 채움)
    this.open(prev.mode || null, prev.kind || 'major'); if(!this.s) return;
    Object.assign(this.s, { step: 2, review: { list: list.map(x=>Object.assign({}, x)), label }, qcount: list.length, qkeep: this.s.qcount, fromKind: true });
    if(prev.people && prev.people.length){ this.s.people = prev.people.slice(); this.s.count = prev.count || prev.people.length; }
    this.minPeople(); this.render();
  },
  /** 2026-11-18 면접관은 1~3명 (1명 선택지를 뺐다가 다시 살림): 비어 있으면 추천 순서로 한 명을 채우고, 인원 수를 고른 사람 수에 맞춤 */
  minPeople(){ const s = this.s; if(!s) return; if(!Array.isArray(s.people)) s.people = [];
    if(!s.people.length) s.people.push('hr'); s.people = s.people.slice(0, 3);
    if(!(s.count >= 1)) s.count = s.people.length; if(s.count < s.people.length) s.count = s.people.length; },
  /** 위 메뉴·로고를 누르면 준비 화면을 닫고 그 화면으로 */
  leave(go){ this.close(); try{ go && go(); }catch(_){} },
  myMenu(e){ const m = document.getElementById('fl-my-menu'), b = document.getElementById('fl-my-btn'); if(!m) return; const open = (e && e.stopPropagation) ? (e.stopPropagation(), m.hidden) : (e === true); m.hidden = !open; if(b) b.setAttribute('aria-expanded', String(open)); },
  /** 결과에서 다시 연습: 지난번 고른 목적·회사·면접관·난이도를 그대로 두고 '맞춤 준비'부터 */
  reopen(){
    if(!this.s || !this.s.kind){ this.open(); return; }
    if(!state.currentUser){ showToast('먼저 로그인해 주세요.'); return; }
    if(isAccessExpired(state.currentUser)){ showToast('이용 기간이 종료되어 면접 연습을 시작할 수 없어요. 연장은 관리자에게 문의해 주세요.'); return; }
    if(this.s.review){ this.s.review = null; if(this.s.qkeep) this.s.qcount = this.s.qkeep; }   // 2026-12-09 복습 뒤 결과 '다시 연습'이 지난 복습 질문으로 열리던 것 → 복습 질문은 빼고 (질문 수도 복습 전으로)
    this.s.step = 1; this.s.sub = ''; this.s.typed = false; document.getElementById('modal-flow').classList.add('active'); this.render();
  },
  /** 2026-11-02p 홈 목적 카드: 누른 카드에 '선택됨' 표시를 잠깐 보여 준 뒤 준비 창을 엶 */
  pickFromHome(kind, co){ this.markHome(kind); clearTimeout(this._pt); this._pt = setTimeout(()=>{ try{ AppUpdate.gateStart(()=>{ this.open(null, kind); this.preCo(co); }); }catch(_){ this.open(null, kind); this.preCo(co); } }, 220); },
  /** 2026-12-08 DEV-04 2단계: 학교 과제 카드에서 기관을 정한 과제로 열면 그 기관을 골라 둔 채로 (목록에서 고른 것과 같이 분야도 맞춤). 없거나 실패하면 예전처럼 빈칸 */
  preCo(co){ try{ const s = this.s; if(!co || !co.id || !s || s.kind !== 'job' || !s.job || s.job.companyId) return;
    const id = String(co.id); s.job.companyId = id; s.job.company = String(co.name || ''); this.render();
    const fit = L=>{ const r = (L || []).find(x=>String(x.id) === id); if(!r || !this.s || this.s !== s || s.job.companyId !== id) return false; const fid = CompanyData.fieldFor(r.category); s.job.company = r.name || s.job.company;
      if(FIELDS.some(x=>x.id === fid) && s.job.field !== fid){ s.job.field = fid; s.job.cat = ''; } this.render(); return true; };
    if(!fit(CompanyData._list)) Promise.resolve(CompanyData.list()).then(()=>fit(CompanyData._list)).catch(()=>{}); }catch(_){} },   // 2026-11-05c 예전 화면으로 열려 있으면 새로고침부터
  markHome(kind){ document.querySelectorAll('[data-hm-kind]').forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.hmKind === kind))); },
  back(){ const s = this.s;
    if(s.hub){ this.close(); return; }
    if(s.page){ if(s.pageFrom === 'step'){ s.page = ''; s.pageFrom = ''; this.render(); return; }   // 면접 준비 단계에서 연 인바디 화면 → 하던 단계로
      const up = { exps:'mat', expadd:'exps', docs:'mat', docq:'docs', ib:'mat' }[s.page]; if(up && s.pageFrom === 'mat'){ s.page = up; this.render(); return; }
      if(s.page === 'expadd' && s.pageFrom !== 'mat'){ const top = PageNav.st[PageNav.st.length - 1]; if((top && top.to === 'flow') || s.pageFrom === 'hub'){ s.page = 'exps'; this.render(); return; } }   // 내 경험 → 경험 추가에서 [이전으로]는 내 경험으로
      if(s.pageFrom === 'hub'){ s.page = ''; s.pageFrom = ''; s.hub = true; this.render(); return; }   // 연습하기에서 연 내 경험 → 연습하기로
      this.close(); PageNav.back('flow'); return; }
    if(s.step === 1 && s.backHub && !s.sub){ s.backHub = false; s.hub = true; this.render(); return; }   // 연습하기 '서류 기반 질문' → 이전으로 = 연습하기
    if(s.step === 0 && s.fromHub){ s.hub = true; this.render(); return; }
    if(s.step === 2 && s.review){ this.close(); return; }   // 복습은 '내 경험' 단계가 없음
    if(s.step === 1 && s.sub){ s.sub = ''; this.render(); return; }
    if(s.step === 1){ this.saveNow(); if(s.fromKind){ this.close(); return; } }
    if(s.step > 0){ s.step--; this.render(); } else this.close(); },
  need(){ const s = this.s; if(s.step === 0) return s.kind ? '' : '면접 목적을 골라 주세요';
    if(s.step === 1){ if(!String(s.major.dept).trim()) return '전공을 입력해 주세요'; if(!s.major.grade) return '학년을 골라 주세요'; if(s.kind === 'job' && !String(s.job.role).trim()) return '목표 직무를 입력해 주세요'; return ''; }
    if(s.step === 2){ if(!s.mode) return '연습형과 실전형 중 하나를 골라 주세요'; if(s.people.length !== s.count) return `면접관을 ${s.count}명 골라 주세요 ('면접관·시간·난이도 바꾸기')`; return ''; }
    if(s.step === 3 && this._mic && this._mic !== 'ok' && !s.typed) return this._mic === 'blocked' ? "마이크가 막혀 있어요. 허용한 뒤 '다시 확인'을 누르거나 '글로 답하며 진행하기'를 골라 주세요" : "마이크를 쓸 수 없어요. 다시 확인하거나 '글로 답하며 진행하기'를 골라 주세요";
    return ''; },
  next(){ const why = this.need(); if(why){ showToast(why); const h = document.getElementById('fl-need'); if(h) h.textContent = why; if(this.s.step === 2 && /면접관/.test(why)){ this.s.showSet = true; this.render(); } return; }
    const s = this.s;
    if(s.step === 1){ this.saveNow(); s.sub = ''; try{ const q = this.qbCtx(); if(q) QBank.prefetch(q); }catch(e){ console.warn('[면접 질문 미리 뽑기]', e); } }   // 2026-11-11 기관·직무를 정하면 바로 질문 준비 시작
    if(s.step === 3){ this.enter(); return; }
    s.step++; this.render(); },
  /** 2026-11-12 '이번에 이야기할 경험' 칸 → 내 경험 목록에 저장 (같은 칸을 고치면 같은 항목을 고침, 비우면 이번 면접에서 빼기만 함) */
  saveNow(){ const s = this.s; if(!s) return; const v = String(s.expText || '').trim().slice(0, 120);
    let e = s.expId ? this.exps.find(x=>x.id === s.expId) : null;
    if(!v){ if(e) s.use = s.use.filter(x=>x !== e.id); return; }
    if(e){ if(e.text === v){ if(!s.use.includes(e.id)) s.use.push(e.id); return; } e.text = v; }
    else { const same = this.exps.find(x=>String(x.text).trim() === v); if(same) e = same; else { e = { id: 'e' + Date.now().toString(36), type: '활동', text: v }; this.exps.push(e); } s.expId = e.id; }
    if(!s.use.includes(e.id)) s.use.push(e.id);
    try{ PrepSync.save(); }catch(_){} },
  usedExps(){ return this.exps.filter(e=>this.s.use.includes(e.id)); },
  /** 2026-11-11 면접 DB 질문 뽑기 맥락 (기업·직무 맞춤 + 질문은행 분야일 때만) */
  qbCtx(fid){ const s = this.s; fid = fid || (s.kind === 'job' ? s.job.field : null);
    return (s.kind === 'job' && fid && QBank.applies(fid)) ? { talentId: s.job.companyId || null, companyName: s.job.company || null, grp: QBank.FIELDS[fid], job: s.job.jobcat || QBank.guessJob(s.job.role), role: (s.job.role || '').trim() || null, eng: !!s.job.eng, mood: this.mood() } : null; },
  /** 고른 내용을 면접 맥락(state.flowCtx)으로 정리 · 질문 미리 뽑기 (예전 '확인' 다음에 하던 일) */
  prepare(){
    const s = this.s; this.minPeople();   // 어떤 길로 들어와도 면접관이 1명 이상
    if(s.review){   // 복습: 정해진 질문만 · 기관 질문은행·경험은 쓰지 않음
      const ps0 = s.people.map(id=>(this.PEOPLE.find(p=>p.id===id) || {}).p || 'normal'), pr0 = ps0.includes('hard') ? 'hard' : ps0.every(x=>x === 'soft') ? 'soft' : 'normal';
      state.flowCtx = { purpose: s.kind, review: true, mode: s.mode, interviewers: s.people.slice(), interviewerCount: s.count, pressure: pr0, diff: s.diff, major: { dept: s.major.dept, grade: s.major.grade }, experiences: [], job: null, qbank: null };
      CompanyData.cur = null; state.companyPackP = null; state.flReview = true;
      try{ IvVoice.loadMap(); }catch(_){}
      this._press = pr0; return { fid: 'review', pressure: pr0 }; }
    state.flReview = false;
    const fid = s.kind === 'job' ? s.job.field : (state.dashField || FIELDS[0].id);
    const ps = s.people.map(id=>(this.PEOPLE.find(p=>p.id===id) || {}).p || 'normal');
    const pressure = this.qbOn() ? this.mood() : ps.includes('hard') ? 'hard' : ps.every(x=>x === 'soft') ? 'soft' : 'normal';   // 2026-11-05 질문은행 면접은 고른 분위기
    // 질문 생성에 넘길 맥락: 이름·학번 같은 식별정보는 넣지 않음
    state.flowCtx = { purpose: s.kind, mode: s.mode, interviewers: s.people.slice(), interviewerCount: s.count, pressure, diff: s.diff, major: { dept: s.major.dept, grade: s.major.grade },
      experiences: this.usedExps().map(e=>({ type: e.type, text: e.text, source: '직접 입력' })),
      job: s.kind === 'job' ? { field: fid, company: s.job.company || null, companyId: s.job.companyId || null, role: s.job.role, post: s.job.post || null } : null };
    // 2026-11-05 면접 DB: 대기업·공기업 분야 기업·직무 맞춤 면접은 질문은행 8문항 → 장치 점검하는 동안 미리 뽑아 둠
    state.flowCtx.qbank = this.qbCtx(fid);
    if(state.flowCtx.qbank) try{ QBank.prefetch(state.flowCtx.qbank); }catch(e){ console.warn('[면접 질문 미리 뽑기]', e); }
    CompanyData.cur = null; state.companyPackP = null; try{ PrepSync.save(); }catch(_){}
    if(s.kind === 'job' && s.job.companyId){ state.companyPackP = CompanyData.pack(s.job.companyId).then(p=>{ CompanyData.cur = p; return p; }); }
    try{ IvVoice.loadMap(); }catch(_){}   // 2026-11-03c 이번 면접에서 쓸 면접관 목소리 (시작 때 한 번 읽어 고정)
    if(state.dashField !== fid){ state.dashField = fid; try{ renderDashboard(); }catch(_){} }
    this._press = pressure; return { fid, pressure };
  },
  /** 준비 창(장치 점검)의 설정 칩을 이 흐름에서 고른 값으로 맞춤 */
  pickChips(){ const s = this.s, pressure = this._press || 'normal';
    const pick = (row, val, type)=>{ const r = document.getElementById(row); const c = r && r.querySelector(`.chip[data-val="${val}"]`); if(c && !c.classList.contains('sel')) selectChip(c, type); };
    pick('chip-realset', 'normal', 'realset'); pick('chip-timed', s.mode === 'real' ? 'real' : 'free', 'timed'); pick('chip-pressure', pressure, 'pressure'); pick('chip-diff', s.diff, 'diff'); pick('chip-followups', (FLOW_DIFFS[s.diff] || FLOW_DIFFS['중']).fu, 'followups');
    if(!(state.flowCtx && state.flowCtx.qbank)){ pick('chip-count', String(s.qcount || 5), 'count'); state.questionCount = s.qcount || 5; }   // 2문항(짧게)는 예전 준비 창에 칩이 없어 값을 직접 넣음
  },
  /** (예전 방식) 창을 닫고 '면접 준비' 창을 따로 엶 — 다른 곳에서 부를 때를 위해 남겨 둠 */
  finish(){
    const { fid } = this.prepare();
    this.close();
    openSetup(fid);
    setTimeout(()=>{ try{ this.pickChips(); }catch(_){} }, 450);
  },
  render(){
    const s = this.s, body = document.getElementById('fl-body');
    try{ if(ScriptDemo.on()) imvPreload(); else if(s && s.step >= 2 && !s.hub && !s.page && Array.isArray(s.people) && s.people.length) imvPreload(s.people); }catch(_){}   // 2026-11-23g 대본 계정은 준비 창을 열자마자 대본 영상부터   // 2026-11-18f 면접관을 고른 화면부터 그 구성의 영상을 미리 받음
    const prevStep = this._shown; this._shown = (s.hub ? 'hub' : s.page ? 'pg-' + s.page : s.step) + ':' + (s.sub || '');
    { const nv = document.querySelectorAll('#modal-flow .fl-nav a'); nv.forEach((x, i)=>{ if(i === (s.page ? 3 : 1)) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); }
    if(s.page){ if(s.page === 'mat') s.pageFrom = 'mat'; document.getElementById('fl-steps').innerHTML = ''; try{ PrepRoom.stop(); }catch(_){} this.devLeave();
      body.innerHTML = this.vPage(s.page); if(prevStep !== this._shown){ const sc = document.getElementById('fl-scroll'); if(sc) sc.scrollTop = 0; }
      body.querySelectorAll('[data-prev]').forEach(b=>b.onclick = ()=>this.back()); body.querySelectorAll('[data-pga]').forEach(b=>b.onclick = ()=>this.pageAct(b.dataset.pga));
      if(s.page === 'docs'){ try{ DocBox.mount(); }catch(e){ console.warn('[서류 칸]', e); } }
      if(s.page === 'ib'){ try{ Inbody.renderMy(); }catch(e){ console.warn('[인바디]', e); } }
      // 2026-12-09 한글을 조합하는 중의 Enter(맥 크롬은 조합을 마치는 Enter가 한 번 더 옴)는 거름 — 경험이 두 번 저장되거나 기관이 고르다 만 글자로 골라지던 것
      { const et = document.getElementById('pg-exp-text'); if(et){ et.addEventListener('keydown', e=>{ if(e.isComposing || e.keyCode === 229) return; if(e.key === 'Enter'){ e.preventDefault(); this.pageAct('save'); } }); setTimeout(()=>et.focus(), 30); } }
      return; }
    if(s.hub){ s.fromHub = true; document.getElementById('fl-steps').innerHTML = ''; try{ PrepRoom.stop(); }catch(_){} this.devLeave();
      body.innerHTML = this.vHub(); if(prevStep !== this._shown){ const sc = document.getElementById('fl-scroll'); if(sc) sc.scrollTop = 0; }
      body.querySelectorAll('[data-prev]').forEach(b=>b.onclick = ()=>this.back()); body.querySelectorAll('[data-hub]').forEach(b=>b.onclick = ()=>this.hubAct(b.dataset.hub)); return; }
    document.getElementById('fl-steps').innerHTML = s.step ? (s.review ? ['복습 질문'].concat(this.STEPS.slice(1)) : this.STEPS).map((t,i)=>`<b class="${i+1<s.step?'done':i+1===s.step?'on':''}"${i+1===s.step?' aria-current="step"':''}>${i+1}. ${t}</b>`).join('') : '';
    try{ PrepRoom.stop(); }catch(_){}
    if(s.step !== 3) this.devLeave();
    const views = [()=>this.vKind(), ()=>(s.sub === 'prepq' ? this.vPrepQPage() : this.vExp()), ()=>this.vMode2(), ()=>this.vDev()];
    body.innerHTML = views[s.step]() + '<p class="fl-need" id="fl-need" role="status"></p>';
    if(prevStep !== this._shown){ const sc = document.getElementById('fl-scroll'); if(sc) sc.scrollTop = 0; }
    if(s.step === 1 && s.sub === 'prepq') PrepRoom.mount();
    document.getElementById('fl-next').textContent = '다음'; document.getElementById('fl-back').textContent = s.step === 0 ? '닫기' : '이전';
    const on = (sel, fn)=>body.querySelectorAll(sel).forEach(b=>b.onclick = ()=>{ fn(b); this.render(); });
    body.querySelectorAll('[data-next]').forEach(b=>b.onclick = ()=>this.next());
    body.querySelectorAll('[data-prev]').forEach(b=>b.onclick = ()=>this.back());
    on('[data-sub]', b=>{ if(b.dataset.sub === 'prepq'){ this.saveNow(); } s.sub = b.dataset.sub; });
    on('[data-kind]', b=>{ s.kind = b.dataset.kind; this.markHome(s.kind); });
    { const ks = document.getElementById('fl-kind-sel'); if(ks) ks.onchange = ()=>{ s.kind = ks.value; this.markHome(s.kind); this.render(); }; }
    { const cl = document.getElementById('fl-co-look'); if(cl) cl.onclick = ()=>{ s.kind = 'job'; this.markHome('job'); s.step = 1; this.render(); setTimeout(()=>{ const bb = document.getElementById('fl-co-browse'); if(bb){ bb.scrollIntoView({ block:'center' }); bb.click(); } else { const ci = document.getElementById('fl-company'); if(ci) ci.focus(); } }, 120); }; }
    on('[data-mode]', b=>{ s.mode = b.dataset.mode; });
    on('[data-tg]', b=>{ const k = b.dataset.tg; s[k] = !s[k]; });
    on('[data-field]', b=>{ s.job.field = b.dataset.field; s.job.role = ''; s.job.cat = ''; s.job.roleGroup = '';
      if(s.job.companyId && !fieldCompanies(s.job.field, CompanyData._list || []).some(x=>x.id === s.job.companyId)){ s.job.companyId = ''; s.job.company = ''; } });
    on('[data-use]', b=>{ const a = s.use, i = a.indexOf(b.dataset.use); i < 0 ? a.push(b.dataset.use) : a.splice(i,1); });
    on('[data-del]', b=>{ this.exps = this.exps.filter(e=>e.id !== b.dataset.del); s.use = s.use.filter(x=>x !== b.dataset.del); if(s.expId === b.dataset.del){ s.expId = ''; s.expText = ''; } try{ PrepSync.save(); }catch(_){} });
    on('[data-count]', b=>{ const n = Math.max(1, +b.dataset.count || 1); s.count = n;   // 늘리면 추천 순서(인사팀장 → 현업 팀장 → 임원)로 채우고, 줄이면 뒤에서부터 뺌
      for(const id of ['hr','lead','exec','senior','data','press']){ if(s.people.length >= n) break; if(!s.people.includes(id)) s.people.push(id); } s.people = s.people.slice(0, n); s.spk = 0; });
    body.querySelectorAll('[data-person]').forEach(b=>b.onclick = ()=>{ const id = b.dataset.person, i = s.people.indexOf(id);
      if(i >= 0){ if(s.count === 1) return; s.people.splice(i,1); }
      else if(s.count === 1) s.people = [id];
      else if(s.people.length >= s.count){ showToast(`면접관은 ${s.count}명까지예요. 바꾸려면 먼저 한 명을 빼 주세요.`); return; }
      else s.people.push(id);
      s.spk = 0; this.render(); });
    on('[data-diff]', b=>{ s.diff = b.dataset.diff; });
    on('[data-mood]', b=>{ s.mood = b.dataset.mood; });   // 2026-11-05 면접 분위기
    const setSpk = k=>{ if(k === s.spk) return; s.prevSpk = s.spk; s.spk = k; };
    on('#fl-spk-next', ()=>{ setSpk((s.spk + 1) % Math.max(1, s.people.length)); });
    on('[data-spk]', b=>{ setSpk(+b.dataset.spk); });
    const fold = (id, key)=>{ const d = document.getElementById(id); if(d) d.addEventListener('toggle', ()=>{ s[key] = d.open; }); };
    fold('fl-my', 'openMy'); fold('fl-more', 'showSet');
    try{ DocBox.mount(); }catch(e){ console.warn('[서류 칸]', e); }
    const add = document.getElementById('fl-exp-add');
    if(add) add.onclick = ()=>{ const t = document.getElementById('fl-exp-text'), ty = document.getElementById('fl-exp-type'); const v = String(t.value || '').trim();
      if(!v){ t.focus(); const h = document.getElementById('fl-need'); if(h) h.textContent = '경험 내용을 적어 주세요'; return; }
      const id = 'e' + Date.now().toString(36); this.exps.push({ id, type: ty.value, text: v.slice(0, 120) }); s.use.push(id); try{ PrepSync.save(); }catch(_){} this.render(); setTimeout(()=>{ const n = document.getElementById('fl-exp-text'); if(n) n.focus(); }, 0); };
    const et = document.getElementById('fl-exp-text'); if(et) et.addEventListener('keydown', e=>{ if(e.isComposing || e.keyCode === 229) return; if(e.key === 'Enter'){ e.preventDefault(); add && add.click(); } });
    const bind = (id, obj, key, re)=>{ const el = document.getElementById(id); if(!el) return; el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', ()=>{ obj[key] = el.value; if(re) this.render(); const h = document.getElementById('fl-need'); if(h) h.textContent = ''; }); };
    bind('fl-dept', s.major, 'dept'); bind('fl-grade', s.major, 'grade');
    { const box = document.getElementById('fl-ibm');   // 2026-11-26a 리포트 전공·학년과 다르면 안내 (입력할 때마다 다시 확인)
      if(box){ const re = ()=>{ box.innerHTML = this.ibMajorHint(); };
        ['fl-dept', 'fl-grade'].forEach(id=>{ const e = document.getElementById(id); if(e){ e.addEventListener('input', re); e.addEventListener('change', re); } });
        box.addEventListener('click', ev=>{ if(!ev.target.closest('[data-ibm]')) return; let pf = null; try{ pf = Inbody.hal().profile; }catch(_){} if(!pf) return;
          s.major.dept = String(pf.major || '').trim(); if(/^[1-4]$/.test(String(pf.grade || ''))) s.major.grade = String(pf.grade);
          const d = document.getElementById('fl-dept'), g = document.getElementById('fl-grade'); if(d) d.value = s.major.dept; if(g) g.value = s.major.grade; re(); }); } }
    bind('fl-exp-now', s, 'expText'); bind('fl-role', s.job, 'role'); { const ri = document.getElementById('fl-role'); if(ri) ri.addEventListener('input', ()=>{ s.job.roleGroup = ''; clearTimeout(this._rt); this._rt = setTimeout(()=>this.renderRoles(), 250); }); } bind('fl-post', s.job, 'post');
    { const qc = document.getElementById('fl-qcount'); if(qc) qc.addEventListener('change', ()=>{ s.qcount = +qc.value; this.render(); }); }
    { const goIb = ()=>{ this.saveNow(); s.page = 'ib'; s.pageFrom = 'step'; this.render(); };   // 2026-11-17 인바디 화면을 흐름 안에서 열고, 돌아오면 하던 단계 그대로
      const ib = document.getElementById('fl-inbody'); if(ib) ib.onclick = goIb; body.querySelectorAll('[data-ibgo]').forEach(b=>b.onclick = goIb);
      if(!Inbody.loaded && !this._ibAsk){ this._ibAsk = true; Inbody.ensure().then(()=>{ this._ibAsk = false; if(this.s && !this.s.page && !this.s.hub && Inbody.report() && document.querySelector('#modal-flow [data-ibgo]')) this.render(); }); } }
    { const dq = document.getElementById('fl-docq'); if(dq) dq.onclick = ()=>{ s.openMy = true; this.render(); setTimeout(()=>{ const d = document.getElementById('fl-docs'); if(d){ d.scrollIntoView({ block:'center', behavior:'smooth' }); d.classList.add('fl-flash'); setTimeout(()=>d.classList.remove('fl-flash'), 1600); } }, 60); }; }
    this.bindCompany(); this.renderRoles();
    if(s.kind === 'job') try{ QBank.bindPrep(s); }catch(e){ console.warn('[직종 고르기]', e); }   // 2026-11-05 면접 DB
    if(s.step === 3) this.devOpen();
  },
  /** 2026-11-02y 목표 직무 고르기: 직군 탭 + 직무 버튼. 누르면 목표 직무 칸에 들어가고, 칸에 직접 적어도 됨 */
  renderRoles(){
    const s = this.s, box = document.getElementById('fl-role-pick'); if(!box || s.kind !== 'job') return;
    // 2026-11-05 고른 회사의 채용 직무(최근 공고 기준)를 먼저 보여 줌. 누르면 목표 직무 칸에 들어감
    const pk = s.job.companyId ? CompanyData._packs[s.job.companyId] : null, cr = PastQ.roles(pk), cur0 = String(s.job.role || '').trim();
    const coHtml = cr.length ? `<div class="cb cb-co"><div class="cb-head"><span class="fl-lbl">${escapeHtml(pk.talent.name)} 채용 직무</span><span class="cb-n">최근 채용 공고 기준 ${cr.length}개 · 누르면 목표 직무에 들어가요</span></div><div class="rl-list">${cr.map(r=>`<button type="button" class="rl-item" data-corole="${escapeHtml(r.name)}" title="${escapeHtml([r.division, r.detail].filter(Boolean).join(' · '))}" aria-pressed="${r.name === cur0}">${escapeHtml(r.name)}</button>`).join('')}</div></div>` : '';
    const groups = UNIV_ROLES[s.job.field] || []; if(!groups.length){ box.innerHTML = coHtml; this.bindCoRoles(box); return; }
    const cur = String(s.job.role || '').trim();
    const gi = Math.max(0, groups.findIndex(g=>g[0] === s.job.roleGroup));
    const g = s.job.roleGroup ? groups[gi] : (groups.find(x=>x[1].includes(cur)) || groups[0]);
    box.innerHTML = coHtml + `<div class="cb">
      <div class="cb-head"><span class="fl-lbl">목표 직무 고르기</span><span class="cb-n">${escapeHtml(this.field(s.job.field).name)} 직무 ${univRoles(s.job.field).length}개 · 목록에 없으면 위 칸에 직접 적어요</span></div>
      <div class="cb-tabs" role="group" aria-label="직군">${groups.map(x=>`<button type="button" class="cb-tab" data-rg="${escapeHtml(x[0])}" aria-pressed="${x === g}">${escapeHtml(x[0])} <em>${x[1].length}</em></button>`).join('')}</div>
      <div class="rl-list">${g[1].map(r=>`<button type="button" class="rl-item" data-role="${escapeHtml(r)}" aria-pressed="${r === cur}">${escapeHtml(r)}</button>`).join('')}</div></div>`;
    box.querySelectorAll('[data-rg]').forEach(b=>b.onclick = ()=>{ s.job.roleGroup = b.dataset.rg; this.renderRoles(); });
    box.querySelectorAll('[data-role]').forEach(b=>b.onclick = ()=>{ s.job.role = b.dataset.role; s.job.roleGroup = g[0]; const inp = document.getElementById('fl-role'); if(inp){ inp.value = s.job.role; inp.dispatchEvent(new Event('input')); s.job.roleGroup = g[0]; }   /* 2026-11-09 직무 버튼을 눌러도 직종 칸이 따라 바뀌게 (회사 채용 직무 버튼과 같게) */ const h = document.getElementById('fl-need'); if(h) h.textContent = ''; this.renderRoles(); });
    this.bindCoRoles(box);
  },
  bindCoRoles(box){ const s = this.s;
    box.querySelectorAll('[data-corole]').forEach(b=>b.onclick = ()=>{ s.job.role = b.dataset.corole; const inp = document.getElementById('fl-role');
      if(inp){ inp.value = s.job.role; inp.dispatchEvent(new Event('input')); } s.job.roleGroup = ''; const h = document.getElementById('fl-need'); if(h) h.textContent = ''; this.renderRoles(); }); },
  /** 2026-11-02x 지원 분야의 회사·기관 목록: 구분 탭 + 이름 버튼. 검색칸에 글자를 적으면 목록도 좁혀짐 */
  async renderBrowse(){
    const s = this.s, box = document.getElementById('fl-co-browse'); if(!box) return;
    const f = FIELD_COS[s.job.field];
    if(!f){ box.innerHTML = ''; return; }
    if(f.none && !f.local){ box.innerHTML = `<p class="cb-none">${escapeHtml(f.none)}</p>`; return; }
    if(!CompanyData._list) box.innerHTML = '<p class="cc-load">목록을 불러오는 중…</p>';
    const all = fieldCompanies(s.job.field, await CompanyData.list());
    if(!document.getElementById('fl-co-browse') || this.s !== s) return;
    if(!all.length){ box.innerHTML = '<p class="cb-none">목록을 불러오지 못했어요. 위 칸에 이름으로 검색해 주세요.</p>'; return; }
    const tabs = (f.tabs || []).map(([k,l])=>[k, l, all.filter(r=>r.category === k).length]).filter(t=>t[2]);
    const cat = tabs.some(t=>t[0] === s.job.cat) ? s.job.cat : '';
    const q = s.job.companyId ? '' : CompanyData.norm(s.job.company);
    const L = all.filter(r=>(!cat || r.category === cat) && (!q || r.k.includes(q)));
    box.innerHTML = `<div class="cb">
      ${f.none ? `<p class="cb-none">${escapeHtml(f.none)}</p>` : ''}
      <div class="cb-head"><span class="fl-lbl">목록에서 고르기</span><span class="cb-n">${escapeHtml(f.label || this.field(s.job.field).name)} ${all.length}곳${q ? ` · '${escapeHtml(s.job.company)}' ${L.length}곳` : ''}</span></div>
      ${tabs.length > 1 ? `<div class="cb-tabs" role="group" aria-label="구분">${[['', '전체', all.length]].concat(tabs).map(([k,l,n])=>`<button type="button" class="cb-tab" data-cb-cat="${escapeHtml(k)}" aria-pressed="${k === cat}">${escapeHtml(l)} <em>${n}</em></button>`).join('')}</div>` : ''}
      <div class="cb-list">${L.length ? L.map(r=>`<button type="button" class="cb-item" data-cb-id="${r.id}" aria-pressed="${r.id === s.job.companyId}" title="${escapeHtml(r.category)}">${escapeHtml(r.name)}</button>`).join('') : '<p class="cb-none">이 구분에는 맞는 곳이 없어요.</p>'}</div>
    </div>`;
    box.querySelectorAll('[data-cb-cat]').forEach(b=>b.onclick = ()=>{ s.job.cat = b.dataset.cbCat; this.renderBrowse(); });
    box.querySelectorAll('[data-cb-id]').forEach(b=>b.onclick = ()=>{ const r = all.find(x=>x.id === b.dataset.cbId); if(r && this._pickCompany) this._pickCompany(r); });
    const sel = box.querySelector('.cb-item[aria-pressed="true"]'); if(sel){ const l = box.querySelector('.cb-list'); l.scrollTop = sel.offsetTop - l.offsetTop - 60; }
  },
  /** 2026-11-02q 목표 기업 검색: 이름 일부로 찾아 고르면 회사 ID를 담고 회사 카드를 보여 줌. 목록에 없는 이름은 직무 일반 질문으로 */
  bindCompany(){
    const s = this.s, inp = document.getElementById('fl-company'), ul = document.getElementById('fl-co-list'), box = document.getElementById('fl-co-card');
    if(!inp || !ul) return;
    let hits = [], act = -1, tm = 0;
    const close = ()=>{ ul.hidden = true; inp.setAttribute('aria-expanded','false'); act = -1; };
    const pick = r=>{ s.job.companyId = r.id; s.job.company = r.name;
      const inField = (CompanyData._list ? fieldCompanies(s.job.field, CompanyData._list) : []).some(x=>x.id === r.id);
      const fid = CompanyData.fieldFor(r.category); if(!inField && FIELDS.some(x=>x.id === fid) && s.job.field !== fid){ s.job.field = fid; s.job.cat = ''; }
      this.render(); };
    this._pickCompany = pick;
    this.renderBrowse();
    inp.addEventListener('input', ()=>{ s.job.company = inp.value; if(s.job.companyId){ s.job.companyId = ''; if(box) box.innerHTML = '<p class="cc-load">목록에 없으면 이름만 적어도 돼요. 그때는 직무 일반 질문으로 연습해요.</p>'; }
      const h = document.getElementById('fl-need'); if(h) h.textContent = '';
      clearTimeout(tm); tm = setTimeout(async ()=>{ this.renderBrowse(); hits = await CompanyData.search(inp.value);
        if(!String(inp.value).trim()){ close(); return; }
        ul.innerHTML = hits.length ? hits.map((r,i)=>`<li role="option" id="fl-co-op-${i}" data-i="${i}" aria-selected="false"><b>${escapeHtml(r.name)}</b><span>${escapeHtml(r.category)}${r.verify_status === '미확인' ? ' · 인재상 미확인' : ''}</span></li>`).join('')
          : `<li class="empty" role="option" aria-disabled="true">목록에 없어요. 이대로 두면 직무 일반 질문으로 연습해요.</li>`;
        ul.hidden = false; inp.setAttribute('aria-expanded','true'); act = -1; }, 150); });
    inp.addEventListener('keydown', e=>{ if(e.isComposing || e.keyCode === 229) return; if(ul.hidden || !hits.length) return;   // 2026-12-09 한글을 조합하는 중의 Enter(맥 크롬은 조합을 마치는 Enter가 한 번 더 옴)는 거름 — 경험이 두 번 저장되거나 기관이 고르다 만 글자로 골라지던 것
      if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; ul.querySelectorAll('li').forEach((li,i)=>li.setAttribute('aria-selected', String(i === act))); inp.setAttribute('aria-activedescendant', 'fl-co-op-' + act); }
      else if(e.key === 'Enter'){ e.preventDefault(); pick(hits[Math.max(0, act)]); } else if(e.key === 'Escape') close(); });
    ul.addEventListener('mousedown', e=>{ const li = e.target.closest('[data-i]'); if(li){ e.preventDefault(); pick(hits[+li.dataset.i]); } });
    inp.addEventListener('blur', ()=>setTimeout(close, 150));
    if(s.job.companyId && box) CompanyData.pack(s.job.companyId).then(p=>{ const b = document.getElementById('fl-co-card'); if(b && this.s && this.s.job.companyId === s.job.companyId) b.innerHTML = p ? CompanyCard.html(p, true) : '<p class="cc-load">회사 정보를 불러오지 못했어요. 직무 일반 질문으로 진행할 수 있어요.</p>'; if(p && this.s && this.s.job.companyId === s.job.companyId) this.renderRoles(); });
  },
  vKind(){ const s = this.s; if(!s.kind) s.kind = 'major'; const job = s.kind === 'job';   // 2026-11-12u 시안 07: 목적은 고르기 칸, 오른쪽에 안내
    return `${this.vHead('무엇을 준비하고 있나요?', '목적과 진행 방식은 별도로 선택해요.')}
    <div class="fl-2col"><div class="fl-col">
      <div class="fl-f wide"><label for="fl-kind-sel">면접 목적</label><select id="fl-kind-sel"><option value="major" ${job ? '' : 'selected'}>전공·경험 면접</option><option value="job" ${job ? 'selected' : ''}>기업·직무 맞춤 면접</option></select></div>
      <p class="fl-sub">${job ? '목표 기업·기관과 직무, 채용공고에 맞춰 답변을 준비해요. 다음 단계에서 기관과 직무를 정해요.' : '수강 과목·프로젝트·활동에서 무엇을 했고 배웠는지 말하는 연습이에요. 전공 시험과 구분해요.'}</p>
      <div class="fl-cta"><button type="button" class="btn btn-solid" data-next>${job ? '지원할 곳 정하기로' : '내 경험 확인으로'}</button></div></div>
      <aside class="fl-panel"><b class="fl-panel-t">아직 기관이 정해지지 않아도 괜찮아요</b><p>전공·경험 면접으로 먼저 연습하고, 지원할 곳이 생기면 바꿀 수 있어요.</p><div class="fl-cta"><button type="button" class="btn btn-outline" id="fl-co-look">기관 정보 살펴보기</button></div></aside></div>`; },
  vExps(title, noCoach){ const s = this.s;
    const rows = this.exps.length ? this.exps.map(e=>`<div class="fl-exp"><button type="button" class="fl-chip" data-use="${e.id}" aria-pressed="${s.use.includes(e.id)}">${s.use.includes(e.id)?'✓ 사용':'사용 안 함'}</button><span class="ty">${escapeHtml(e.type)}</span><span class="tx">${escapeHtml(e.text)}</span>${e.star ? `<button type="button" class="fl-ec on" onclick="ExpCoach.open({ id:'${e.id}', from:'flow' })" title="정리한 내용 보기·고치기">1분 답변 정리됨</button>` : `<button type="button" class="fl-ec" onclick="ExpCoach.open({ id:'${e.id}', from:'flow' })" title="경험 정리 도우미로 상황·행동·결과를 정리해요">자세히 정리</button>`}<button type="button" class="fl-del" data-del="${e.id}" aria-label="${escapeHtml(e.text)} 지우기">지우기</button></div>`).join('')
      : `<p class="fl-empty">아직 입력한 경험이 없어요. 없어도 면접은 진행할 수 있고, 경험이 없다고 낮게 평가하지 않아요.</p>`;
    const coach = `<div class="fl-ec-row"><span>말할 경험이 잘 떠오르지 않나요? 수업·아르바이트·생활 속 일에서 함께 찾아 1분 답변까지 만들어 줘요.</span><button type="button" class="btn btn-outline" onclick="ExpCoach.open({ from:'flow' })">경험 정리 도우미</button></div>`;
    return `<div class="fl-f wide"><div class="fl-row"><span class="fl-lbl">${title}</span><span class="fl-badge">학교 데이터 미연동</span></div>
      <p class="fl-sub">커리어 인바디와 연결되면 수강·활동 기록을 불러와요. 지금은 직접 입력으로 계속할 수 있어요.</p>
      <div class="fl-exps">${rows}</div>${noCoach ? '' : coach}
      <div class="fl-add"><label class="sr" for="fl-exp-type">경험 종류</label><select id="fl-exp-type">${this.EXP_TYPES.map(t=>`<option>${t}</option>`).join('')}</select>
      <label class="sr" for="fl-exp-text">경험 내용</label><input id="fl-exp-text" maxlength="120" placeholder="예: 마케팅원론 팀 프로젝트에서 설문 분석 담당"><button type="button" class="btn btn-outline" id="fl-exp-add">추가</button></div></div>`; },
  vSummary(){ const u = this.usedExps(); return `<div class="fl-summary"><b>이번 면접에 활용할 경험</b>${u.length ? `<ul>${u.map(e=>`<li><span>${escapeHtml(e.type)}</span>${escapeHtml(e.text)}</li>`).join('')}</ul>` : '<p>선택한 경험이 없어요. 전공·직무 일반 질문으로 진행해요.</p>'}</div>`; },
  /** 2026-11-26a 올린 커리어 인바디 리포트의 전공·학년과 입력한 값이 다르면 알려 줌 (자동으로 채우지는 않고, 버튼을 누를 때만 채움) */
  ibMajorHint(){
    let pf = null; try{ const h = Inbody.hal(); pf = h && h.profile; }catch(_){}
    const rd = String((pf && pf.major) || '').trim(), rg = String((pf && pf.grade) || '').trim(); if(!rd) return '';
    const m = (this.s && this.s.major) || {}, n = x=>String(x || '').replace(/\s/g, '').replace(/(학과|학부|전공|과)$/, '');
    const md = n(m.dept), same = md && (n(rd).includes(md) || md.includes(n(rd))), gOk = !rg || !/^[1-4]$/.test(rg) || !m.grade || m.grade === rg;
    if(same && gOk) return '';
    const rgT = /^[1-4]$/.test(rg) ? ` · ${rg}학년` : rg ? ` · ${escapeHtml(rg)}` : '';
    return `<p class="fl-hint" style="color:#9a4b12;background:#fff4e8;border-radius:8px;padding:8px 10px;margin-top:6px">${md || m.grade ? '입력한 값이 올린 커리어 인바디 리포트와 달라요. ' : ''}리포트에 적힌 전공·학년: <b>${escapeHtml(rd)}${rgT}</b> · 리포트 질문은 리포트 내용을 기준으로 나와요.
      <button type="button" class="btn btn-outline" data-ibm style="margin-left:6px;padding:4px 10px;font-size:12.5px">리포트 값으로 채우기</button></p>`;
  },
  vProfile(){ const m = this.s.major; return `<div class="fl-grid"><div class="fl-f"><label for="fl-dept">전공 <span class="req">*</span></label><input id="fl-dept" value="${escapeHtml(m.dept)}" placeholder="학과·전공을 직접 입력해 주세요"></div>
    <div class="fl-f"><label for="fl-grade">학년 <span class="req">*</span></label><select id="fl-grade"><option value="">학년 선택</option>${['1','2','3','4'].map(g=>`<option value="${g}" ${g===m.grade?'selected':''}>${g}학년</option>`).join('')}</select></div></div>`; },
  vPrep(){ const s = this.s;
    if(s.kind === 'major') return `<h2 class="fl-h">전공·경험 면접 준비</h2><p class="fl-lead">전공 시험이 아니라, 내 경험을 얼마나 깊이 이해하고 설명하는지 확인하는 면접이에요.</p>${this.vProfile()}${this.vExps('수강 과목·프로젝트·활동')}${this.vDocs()}${this.vSummary()}`;
    return `<h2 class="fl-h">기업·직무 맞춤 면접 준비</h2><p class="fl-lead">기업 정보가 없거나 확인되지 않으면 직무 일반 질문으로 대신해요.</p>${this.vProfile()}${this.vJob()}${this.vExps('활용할 내 경험')}${this.vDocs()}${this.vSummary()}`; },
  /** 기관·직무 맞춤: 지원 분야·기관·직무·채용공고 칸 (예전 '맞춤 준비'와 같음) */
  vJob(){ const j = this.s.job;
    return `<div class="fl-f"><span class="fl-lbl">지원 분야</span><div class="fl-fields">${FIELDS.map(x=>`<button type="button" class="fl-field" data-field="${x.id}" aria-pressed="${x.id===j.field}"><span class="t">${escapeHtml(x.name)}${QBank.applies(x.id) ? '<em class="fl-qb-tag">예상 질문 8문항</em>' : ''}</span><span class="d">${escapeHtml((univRoles(x.id).length ? univRoles(x.id) : (x.roles||[])).slice(0,3).join('·'))} 외</span></button>`).join('')}</div></div>
    <div class="fl-grid"><div class="fl-f"><label for="fl-company">목표 기업·기관 <span class="fl-opt">(선택)</span></label><div class="fl-co"><input id="fl-company" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="fl-co-list" autocomplete="off" value="${escapeHtml(j.company)}" placeholder="이름으로 검색하거나 아래 목록에서 고르세요"><ul id="fl-co-list" class="fl-co-list" role="listbox" hidden></ul></div></div>
    <div class="fl-f"><label for="fl-role">목표 직무 <span class="req">*</span></label><input id="fl-role" list="fl-role-list" value="${escapeHtml(j.role)}" placeholder="아래에서 고르거나 직접 입력 (예: ${escapeHtml(univRoles(j.field)[0] || '영업')})"><datalist id="fl-role-list">${univRoles(j.field).map(r=>`<option value="${escapeHtml(r)}">`).join('')}</datalist></div>
    <div class="fl-f wide" id="fl-co-browse"></div>
    <div class="fl-f wide" id="fl-co-card">${j.companyId ? '<p class="cc-load">회사 정보를 불러오는 중…</p>' : '<p class="cc-load">회사를 고르면 인재상과 면접 전형이 보여요. 목록에 없으면 이름만 적어도 돼요.</p>'}</div>
    <div class="fl-f wide" id="fl-role-pick"></div>
    ${QBank.prepHtml(j)}
    <div class="fl-f wide"><label for="fl-post">채용공고 <span class="fl-opt">(선택)</span></label><textarea id="fl-post" placeholder="자격 요건·우대 사항을 붙여 넣으면 관련 경험을 확인하는 질문이 나와요.">${escapeHtml(j.post)}</textarea></div></div>`; },
  /** 단계 제목 줄 (오른쪽 '이전으로') */
  vHead(t, lead){ return `<div class="fl-head"><div><h2 class="fl-h">${t}</h2><p class="fl-lead">${lead}</p></div><button type="button" class="btn btn-outline fl-prev" data-prev>이전으로</button></div>`; },
  /** 1단계 · 내 경험 (시안 08) */
  vExp(){ const s = this.s, m = s.major, job = s.kind === 'job', nSaved = this.exps.length, nUse = this.usedExps().length;
    return `${this.vHead(job ? '어디에 지원하고, 어떤 경험을 이야기할까요?' : '어떤 경험을 이야기할까요?', '입력한 정보는 다음 단계와 재연습에서도 유지해요.')}
    ${job ? `<section class="fl-sec fl-jobsec" aria-label="지원 기관·직무"><h3 class="fl-sec-t">지원할 곳</h3><p class="fl-hint">기관 정보가 없거나 확인되지 않으면 직무 일반 질문으로 대신해요.</p>${this.vJob()}</section>` : ''}
    <div class="fl-2col">
      <div class="fl-col">
        <div class="fl-grid fl-grid2"><div class="fl-f"><label for="fl-dept">전공 · 필수</label><input id="fl-dept" value="${escapeHtml(m.dept)}" placeholder="학과·전공을 직접 입력해 주세요" autocomplete="off"></div>
          <div class="fl-f"><label for="fl-grade">학년 · 필수</label><select id="fl-grade"><option value="">선택해 주세요</option>${['1','2','3','4'].map(g=>`<option value="${g}" ${g===m.grade?'selected':''}>${g}학년</option>`).join('')}</select></div></div>
        <div id="fl-ibm">${this.ibMajorHint()}</div>
        <div class="fl-f wide"><label for="fl-exp-now">이번에 이야기할 경험 · 선택</label><textarea id="fl-exp-now" rows="4" maxlength="120" placeholder="예: 팀 프로젝트에서 역할을 조율한 경험">${escapeHtml(s.expText || '')}</textarea>
          <p class="fl-hint">수업·프로젝트·활동 중 하나만 적어도 돼요. 떠오르지 않으면 건너뛸 수 있어요. 적은 경험은 '내 자료'에 저장돼 다음에도 쓸 수 있어요.</p></div>
      </div>
      <aside class="fl-panel"><b class="fl-panel-t">경험이 잘 떠오르지 않나요?</b><p>무슨 일이 있었는지, 내가 한 일은 무엇인지부터 정리해요.</p>
        <button type="button" class="btn btn-outline" onclick="StartFlow.saveNow(); ExpCoach.open({ from:'flow' })">경험 정리 도움받기</button>
        ${(()=>{ const rq = Inbody.reportQs(), r = Inbody.report();   /* 2026-11-17 인바디 리포트 */
          return r ? `<div class="fl-ibr"><b><span class="fl-badge ib-rp-ok">리포트 반영됨</span> ${escapeHtml(String(r.file || '인바디 리포트').slice(0, 40))}</b><p>리포트 항목에서 만든 질문 ${rq.length}개 가운데 ${Math.min(2, rq.length)}개가 이번 면접에 근거 항목과 함께 나와요.</p><button type="button" class="btn btn-outline" data-ibgo>커리어 인바디·질문 보기</button></div>`
            : `<div class="fl-ibr"><b>학교 커리어 인바디가 있나요?</b><p>커리어 인바디(포트폴리오) PDF를 올리면 역량·스킬·활동을 읽어 면접 질문을 만들어요. 학번·이름은 가리고 읽어요.</p><button type="button" class="btn btn-outline" data-ibgo>커리어 인바디 올리기</button></div>`; })()}</aside>
    </div>
    <details class="fl-fold" id="fl-my"${s.openMy ? ' open' : ''}><summary>내 자료에서 가져오기 <em>${nSaved ? `저장한 경험 ${nSaved}개 · 이번에 ${nUse}개 사용` : '저장한 경험 없음'}</em></summary>
      <div class="fl-fold-in">${this.vExps('저장한 경험', true)}${this.vDocs()}</div></details>
    <div class="fl-cta"><button type="button" class="btn btn-solid" data-next>진행 방식 고르기</button><button type="button" class="btn btn-outline" data-sub="prepq">질문 먼저 살펴보기</button></div>
    <div class="fl-cta"><button type="button" class="btn btn-outline" id="fl-inbody">커리어 인바디 확인</button><button type="button" class="btn btn-outline" id="fl-docq">서류에서 질문 찾기</button></div>`; },
  /** 1단계 안의 '질문 먼저 살펴보기' (예전 '질문 연습' 단계) */
  vPrepQPage(){ return `<div class="fl-head"><div><h2 class="fl-h">질문 먼저 살펴보기</h2><p class="fl-lead">나올 만한 질문을 미리 보고 말할 거리를 적어 둘 수 있어요. 건너뛰어도 돼요.</p></div><button type="button" class="btn btn-outline fl-prev" data-prev>내 경험으로</button></div>
    ${this.vPrepQ()}<div class="fl-cta"><button type="button" class="btn btn-solid" data-next>진행 방식 고르기</button></div>`; },
  vDocs(){ return '<div class="fl-f wide fl-docs" id="fl-docs">' + DocBox.html() + '</div>'; },
  vPrepQ(){ return '<div class="pr-body" id="pr-body"><p class="cc-load">질문을 불러오는 중…</p></div>'; },
  vMode(){ const s = this.s; return `<h2 class="fl-h">진행 방식을 골라 주세요</h2><p class="fl-lead">어느 목적이든 연습형과 실전형 모두 할 수 있어요.</p>
    <div class="fl-picks"><button type="button" class="fl-pick" data-mode="practice" aria-pressed="${s.mode==='practice'}"><span class="t">연습형</span><span class="d">편하게 익히기</span><ul class="fl-ul"><li>시간 제한 없음</li><li>질문 자막 · 내 답변을 켜서 볼 수 있어요</li><li>중간에 일시정지하고 이어 하기</li><li>끝나면 녹화 영상으로 복기</li></ul></button>
    <button type="button" class="fl-pick" data-mode="real" aria-pressed="${s.mode==='real'}"><span class="t">실전형</span><span class="d">실제 면접처럼</span><ul class="fl-ul"><li>자기소개 60초·답변 90초 제한</li><li>힌트·중간 피드백 없음</li><li>마친 뒤 종합 리포트</li></ul></button></div>`; },
  names(){ return this.s.people.map(id=>(this.PEOPLE.find(x=>x.id===id) || {}).n).filter(Boolean); },
  pressureName(){ if(this.qbOn()) return this.mood() === 'hard' ? '압박' : '일반';
    const ps = this.s.people.map(id=>(this.PEOPLE.find(x=>x.id===id) || {}).p || 'normal'); return ps.includes('hard') ? '압박' : ps.every(x=>x === 'soft') ? '부드러운' : '보통'; },
  /** 2026-11-05 질문은행 면접(대기업·공기업 기업·직무 맞춤)인지 · 면접 분위기(일반/압박): 학생이 고른 값, 안 골랐으면 압박형·무반응형 면접관이 있으면 압박 */
  qbOn(){ const s = this.s; return !!(s && s.kind === 'job' && typeof QBank !== 'undefined' && QBank.applies(s.job.field)); },
  mood(){ const s = this.s; if(s.mood) return s.mood; return s.people.some(id=>(this.PEOPLE.find(x=>x.id===id) || {}).p === 'hard') ? 'hard' : 'normal'; },
  vMood(){ if(!this.qbOn()) return ''; const m = this.mood();
    return `<div class="fl-f wide fl-mood"><div class="fl-row"><span class="fl-lbl">면접 분위기</span><span class="fl-sub">${this.s.mood ? '직접 고른 분위기예요' : '고른 면접관에 맞춰 골라 두었어요. 바꿔도 돼요'}</span></div>
      <div class="fl-moods"><button type="button" class="fl-mood-b" data-mood="normal" aria-pressed="${m === 'normal'}"><b>일반</b><span>실제 면접처럼 담담하고 정중하게 물어요.</span></button>
      <button type="button" class="fl-mood-b" data-mood="hard" aria-pressed="${m === 'hard'}"><b>압박</b><span>근거가 약한 곳을 바로 짚고 "그 방법이 실패하면요?"처럼 파고들어요. 인격 모독·비웃음·반말은 하지 않아요.</span></button></div>
      <p class="fl-sub">꼬리질문은 답변이 부족한 곳에만 면접 전체 1~3개 나와요. 마무리 질문에는 붙지 않아요.</p></div>`; },
  vRoom(){ const s = this.s; const ppl = s.people.map(id=>this.PEOPLE.find(x=>x.id===id)).filter(Boolean); if(!ppl.length) return '';   // 2026-11-11 실제 면접장 사진으로 미리보기 (예전 '면접실 배치 데모' 대신)
    const k = Math.min(s.spk, ppl.length-1), n = Math.min(ppl.length, 3);
    const P = ppl.slice(0, 3).map(x=>Imv.P(x.id)), lo = Imv.layoutFor(P), L = IMV_PHOTOS[lo.layout], c = lo.col[k], x = L.x[c] != null ? L.x[c] : 50;
    const role = p=>p.n.replace(/\s*면접관$/, '');
    const tag = `${n > 1 ? Imv.posFor(lo.layout, c, n) + ' 면접관 · ' : ''}${escapeHtml(role(ppl[k]))}${k === 0 && n > 1 ? ' · 진행' : ''}`;
    return `<div class="fl-r3" aria-label="면접장 미리보기">
      <div class="fl-r3-ph" data-n="${n}" style="--sx:${x}%;--sw:${L.sw}%"><div class="fl-r3-img" style="background-image:url('${L.src}')"></div><div class="fl-r3-shade"></div><span class="fl-r3-tag"><i></i>${tag}</span><span class="fl-r3-spot"></span></div>
      ${n > 1 ? `<div class="fl-r3-ro" role="list">${ppl.slice(0, 3).map((p, i)=>`<button type="button" class="fl-r3-rp${i === k ? ' on' : ''}" data-spk="${i}" role="listitem" aria-pressed="${i === k}">${escapeHtml(Imv.posFor(lo.layout, lo.col[i], n))} · ${escapeHtml(role(p))}${i === 0 ? ' <em>진행</em>' : ''}</button>`).join('')}</div>` : ''}
    </div>`; },
  vSet(){ const s = this.s; const nm = this.names();
    return `<h2 class="fl-h">면접관과 설정</h2><p class="fl-lead">추천 설정으로 바로 시작하거나, '설정 변경'에서 바꿀 수 있어요.</p>
    <div class="fl-reco"><div><b>추천 설정</b><p>면접관 ${nm.join(' · ')} (${s.count}명) · ${this.pressureName()} 면접 · 난이도 ${s.diff}</p></div></div>${this.vMore()}`; },
  /** 2단계 접기 '면접관·시간·난이도 바꾸기' 안쪽 (예전 '면접관·설정' 단계 내용 그대로) */
  vMore(){ const s = this.s;
    return `${this.vMood()}
    <div class="fl-grid"><div class="fl-f"><span class="fl-lbl">면접관 인원</span><div class="fl-chips">${[1,2,3].map(n=>`<button type="button" class="fl-chip" data-count="${n}" aria-pressed="${n===s.count}">${n}명</button>`).join('')}</div></div></div>
    <div class="fl-f"><div class="fl-row"><span class="fl-lbl">면접관 ${s.count}명 고르기 (${s.people.length}/${s.count})</span>${s.count>1?'<span class="fl-sub">처음 고른 면접관이 진행을 맡아요</span>':''}</div>
    <div class="fl-people">${this.PEOPLE.map(x=>{ const k = s.people.indexOf(x.id); return `<button type="button" class="fl-person" data-person="${x.id}" aria-pressed="${k>=0}">${k>=0&&s.count>1?`<span class="ord">${k+1}</span>`:''}<span class="av" style="background:${x.c}">${this.ini(x)}</span><span class="n">${x.n}</span><span class="m">${x.m}</span><span class="q">${x.q}</span></button>`; }).join('')}</div></div>
    <div class="fl-f wide"><span class="fl-lbl">시간</span><p class="fl-sub">${s.mode === 'real' ? '실전형: 자기소개 60초 · 답변 90초 (실제 면접처럼 정해져 있어요)' : s.mode === 'practice' ? '연습형: 시간 제한 없이 답해요' : '연습형은 시간 제한이 없고, 실전형은 자기소개 60초 · 답변 90초예요'}</p></div>
    <div class="fl-f wide"><span class="fl-lbl">난이도</span><div class="fl-diffs">${Object.entries(FLOW_DIFFS).map(([k,v])=>`<button type="button" class="fl-diff" data-diff="${k}" aria-pressed="${k===s.diff}"><b>${k} · ${v.t}</b><span>${v.d}</span></button>`).join('')}</div>
      <p class="fl-sub">직무 질문은 난이도에 맞춰 뽑혀요. 기업 맞춤 질문은 난이도와 상관없이 같은 질문이 나와요.</p></div>
    <div class="fl-f"><div class="fl-row"><span class="fl-lbl">면접장 미리보기</span>${s.people.length>1?'<span class="fl-sub">이름을 누르면 그 면접관이 질문할 때 모습이에요</span>':''}</div>${this.vRoom()}
    ${s.people.length>1?'<p class="fl-sub">본 질문은 진행 면접관이, 꼬리질문은 다른 면접관이 이어서 해요. 질문하는 면접관이 밝게 강조되고 이름표가 바뀌어요.</p>':''}</div>`; },
  vStart(){ const s = this.s, u = this.usedExps();
    const info = s.kind === 'major' ? `${escapeHtml(s.major.dept)} ${s.major.grade}학년` : `${escapeHtml(this.field(s.job.field).name)} · ${escapeHtml(s.job.role)}${s.job.post ? ' · 채용공고 반영' : ''}`;
    const qbOn = s.kind === 'job' && QBank.applies(s.job.field);
    const co = s.kind === 'job' ? (qbOn ? (s.job.companyId ? `<b>${escapeHtml(s.job.company)}</b> · 이 회사 예상 질문으로 출제 (부족하면 같은 ${QBank.FIELDS[s.job.field]} 질문)` : `선택 안 함 · ${QBank.FIELDS[s.job.field]} 전체 예상 질문으로 출제`)
      : (s.job.companyId ? `<b>${escapeHtml(s.job.company)}</b> · 기업 맞춤 질문 2개 포함 (2·3번)` : escapeHtml(s.job.company ? s.job.company + ' (목록에 없어 직무 일반 질문)' : '선택 안 함 (직무 일반 질문)'))) : '';
    const qbLine = qbOn ? `<dt>질문</dt><dd>8개 · 직종 ${escapeHtml(s.job.jobcat || QBank.guessJob(s.job.role))}${s.job.eng ? ' · 영어 질문 1개 포함' : ''} · 꼬리질문 면접 전체 1~3개</dd>` : '';
    return `<h2 class="fl-h">이렇게 면접을 준비했어요</h2><p class="fl-lead">'다음'을 누르면 카메라·마이크를 점검하는 창으로 넘어가요.</p>
    <dl class="fl-sum"><dt>면접 목적</dt><dd>${s.kind === 'major' ? '전공·경험 면접' : '기업·직무 맞춤 면접'}</dd>${co ? `<dt>목표 기업</dt><dd>${co}</dd>` : ''}<dt>내 정보</dt><dd>${info}</dd>${qbLine}
    <dt>활용할 경험</dt><dd>${u.length ? u.map(e=>escapeHtml(e.text)).join(', ') : '선택 안 함 (일반 질문)'}</dd>
    <dt>질문 연습</dt><dd>${(()=>{ const m = PrepRoom.summary(); return m ? `${m.total}개 중 ${m.done}개 연습${m.done ? '' : ' (건너뜀)'}` : '건너뜀'; })()}</dd>
    <dt>진행 방식</dt><dd>${s.mode === 'real' ? '실전형 · 힌트·중간 피드백 없음, 마친 뒤 종합 리포트' : '연습형 · 시간 제한 없음, 질문 자막·내 답변은 켜서 보기, 일시정지하고 이어 하기'}</dd>
    <dt>시간</dt><dd>${s.mode === 'real' ? '자기소개 60초 · 답변 90초' : '시간 제한 없음'}</dd>
    <dt>면접관</dt><dd>${this.names().join(' · ')} (${s.count}명) · ${this.pressureName()} 면접</dd><dt>난이도</dt><dd>${s.diff} · ${escapeHtml((FLOW_DIFFS[s.diff] || FLOW_DIFFS['중']).d)}</dd></dl>`; },
  qn(){ return (this.qbOn() ? 8 : (this.s.qcount || 5)); },
  /** 2단계 · 진행 방식 (시안 09) */
  vMode2(){ const s = this.s, qb = this.qbOn();
    const card = (k, t, d)=>`<button type="button" class="fl-mode" data-mode="${k}" aria-pressed="${s.mode === k}"><b>${t}</b><span>${d}</span></button>`;
    const count = s.review ? `<div class="fl-f"><span class="fl-lbl">복습할 질문 · ${s.review.list.length}개</span><ol class="fl-rvlist">${s.review.list.map(x=>`<li>${escapeHtml(x.q)}</li>`).join('')}</ol><p class="fl-hint">${escapeHtml(s.review.label)}이에요. 결과는 '복습 면접' 기록으로 따로 저장돼요.</p></div>`
      : qb ? `<div class="fl-f"><span class="fl-lbl">질문 수</span><p class="fl-fixed">8문항 · 이 면접은 질문 순서가 정해져 있어요</p></div>`
      : `<div class="fl-f"><label for="fl-qcount">질문 수</label><select id="fl-qcount">${[2,3,5,10].map(n=>`<option value="${n}"${n === s.qcount ? ' selected' : ''}>${n === 2 ? '2문항 (짧게)' : n + '문항'}</option>`).join('')}</select>${s.qcount === 2 ? '<p class="fl-hint">질문 2개와 꼬리질문 1개로 짧게 진행해요. 인바디 리포트를 올렸다면 리포트 근거 질문 2개가 나와요.</p>' : ''}</div>`;   /* 2026-11-17 2문항(짧게): 시연·맛보기용 */
    const tg = (k, t, d)=>`<button type="button" class="fl-tg" data-tg="${k}" role="switch" aria-checked="${!!s[k]}" aria-pressed="${!!s[k]}"><span><b>${t}</b><small>${d}</small></span><i class="sw" aria-hidden="true"></i></button>`;
    return `${this.vHead(s.review ? '복습 면접, 어떻게 연습할까요?' : '어떻게 연습할까요?', s.review ? '고른 질문으로 다시 면접해요. 진행 방식만 고르면 돼요.' : '목적과 진행 방식은 각각 선택해요.')}
    <div class="fl-2col">
      <div class="fl-col">
        <div class="fl-modes">${card('practice', '연습형', '중단·재개 가능 · 도움은 필요할 때')}${card('real', '실전형', '면접에 집중 · 끝난 뒤 평가')}</div>
        ${count}
        <div class="fl-f"><span class="fl-lbl">면접 화면</span><div class="fl-tgs">${tg('pip', '내 얼굴 보기', '면접 중 내 카메라 화면을 작게 보여 줘요')}${tg('cap', '자막', '면접관 질문을 글자로 보여 줘요')}</div>
          <p class="fl-hint">기본은 꺼져 있어요. 켜 두면 면접장에서 켜진 채로 시작하고, 면접 중에도 '화면 옵션'에서 바꿀 수 있어요.</p></div>
      </div>
      ${this.vSumPanel()}
    </div>
    <details class="fl-fold" id="fl-more"${s.showSet ? ' open' : ''}><summary>면접관·시간·난이도 바꾸기 <em>면접관 ${s.count}명 · ${this.pressureName()} · 난이도 ${s.diff}</em></summary><div class="fl-fold-in">${this.vMore()}</div></details>
    <div class="fl-cta"><button type="button" class="btn btn-solid" data-next>장치 점검으로</button></div>`; },
  /** 2단계 오른쪽 '이번 면접' (예전 '확인' 단계 내용) */
  vSumPanel(){ const s = this.s, u = this.usedExps(), qb = this.qbOn();
    if(s.review){ const mode0 = s.mode === 'real' ? '실전형' : s.mode === 'practice' ? '연습형' : '진행 방식 고르기 전';
      return `<aside class="fl-panel fl-sumbox" aria-label="이번 면접 요약"><b class="fl-panel-t">이번 면접</b>
        <ul class="fl-sumlist"><li>복습 면접</li><li>${mode0} · ${s.review.list.length}문항</li><li>면접관 ${s.count}명</li></ul>
        <dl class="fl-sum2"><dt>질문</dt><dd>${escapeHtml(s.review.label)}</dd><dt>시간</dt><dd>${s.mode === 'real' ? '자기소개 60초 · 답변 90초' : '시간 제한 없음'}</dd><dt>화면</dt><dd>${[s.pip ? '내 얼굴 보기' : '', s.cap ? '자막' : ''].filter(Boolean).join(' · ') || '내 얼굴·자막 끔'}</dd></dl>
        <p class="fl-panel-note">원래 면접 기록은 그대로 두고, 복습 결과는 새 기록으로 저장돼요.</p></aside>`; }
    const kind = s.kind === 'major' ? '전공·경험' : '기관·직무';
    const mode = s.mode === 'real' ? '실전형' : s.mode === 'practice' ? '연습형' : '진행 방식 고르기 전';
    const info = s.kind === 'major' ? `${escapeHtml(s.major.dept)} ${escapeHtml(s.major.grade)}학년` : `${escapeHtml(this.field(s.job.field).name)} · ${escapeHtml(s.job.role)}`;
    const co = s.kind === 'job' ? (s.job.companyId ? escapeHtml(s.job.company) + (qb ? ' 예상 질문' : ' 맞춤 질문 포함') : escapeHtml(s.job.company ? s.job.company + ' (직무 일반 질문)' : '기관 선택 안 함 (직무 일반 질문)')) : '';
    const pq = (()=>{ try{ const m = PrepRoom.summary(); return m && m.done ? `질문 ${m.total}개 중 ${m.done}개 미리 연습` : ''; }catch(_){ return ''; } })();
    const view = [s.pip ? '내 얼굴 보기' : '', s.cap ? '자막' : ''].filter(Boolean);
    return `<aside class="fl-panel fl-sumbox" aria-label="이번 면접 요약"><b class="fl-panel-t">이번 면접</b>
      <ul class="fl-sumlist"><li>${kind}</li><li>${mode} · ${this.qn()}문항</li><li>면접관 ${s.count}명</li></ul>
      <dl class="fl-sum2">${co ? `<dt>지원</dt><dd>${co}</dd>` : ''}<dt>내 정보</dt><dd>${info}</dd><dt>경험</dt><dd>${u.length ? u.map(e=>escapeHtml(e.text)).join(', ') : '선택 안 함 (일반 질문)'}</dd>
        <dt>시간</dt><dd>${s.mode === 'real' ? '자기소개 60초 · 답변 90초' : '시간 제한 없음'}</dd><dt>화면</dt><dd>${view.length ? view.join(' · ') + ' 켬' : '내 얼굴·자막 끔'}</dd>${pq ? `<dt>미리 연습</dt><dd>${pq}</dd>` : ''}</dl>
      <p class="fl-panel-note">전공·경험과 기관·직무 모두 연습형·실전형으로 진행할 수 있어요.</p></aside>`; },
  /** 2026-11-17 면접 입장 카드: 고른 면접관 사진(면접장과 같은 사진)으로 미리보기 창 */
  vEntryWin(){ const s = this.s; let src = IMV_PHOTOS['3'].src, n = 3;
    try{ const ppl = (s.people || []).map(id=>this.PEOPLE.find(x=>x.id === id)).filter(Boolean).slice(0, 3); if(ppl.length){ n = ppl.length; const lo = Imv.layoutFor(ppl.map(x=>Imv.P(x.id))); if(IMV_PHOTOS[lo.layout]) src = IMV_PHOTOS[lo.layout].src; } }catch(_){}
    return `<figure class="zv-win zv-win-entry" aria-hidden="true"><img src="${src}" alt=""><span class="zv-rec"><i></i>LIVE</span><span class="zv-tag">AI 면접관 ${n}명</span><p class="zv-sub">"안녕하세요. 지금부터 면접을 시작하겠습니다."</p><span class="zv-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></figure>`; },
  /** 3단계 · 장치·녹화 점검 (시안 10). 카메라·마이크 칸은 기존 '면접 준비' 창의 것을 그대로 빌려 와서 씀 */
  vDev(){ const s = this.s;
    const ck = (id, on, t, d, dis)=>`<label class="fl-ck"><input type="checkbox" id="${id}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span></label>`;
    return `${this.vHead('편하게 말할 준비가 됐나요?', '카메라·마이크·소리를 확인하고 시작해요.')}
    <div class="fl-alert" id="fl-dev-alert" hidden></div>
    <div class="fl-2col fl-dev">
      <div class="fl-col">
        <div class="fl-camslot" data-slot="cam"><p class="fl-hint">카메라를 여는 중…</p></div>
        <div class="fl-devst" aria-label="장치 연결 상태"><span>마이크 <i data-slot="micpill"></i></span><span>카메라 <i data-slot="campill"></i></span></div>
        <div class="fl-micbox"><span class="fl-lbl">마이크 소리</span><div data-slot="meter"></div><div data-slot="check"></div></div>
        <div class="fl-cta fl-cta-s"><button type="button" class="btn btn-outline" id="fl-devsel-b" aria-expanded="${!!s.devSel}">장치 바꾸기</button><button type="button" class="btn btn-outline" onclick="openMicHelp()">문제가 있어요</button></div>
        <div class="fl-devsel"${s.devSel ? '' : ' hidden'} id="fl-devsel"><div data-slot="micsel"></div><div data-slot="camsel"></div></div>
      </div>
      <div class="fl-col">
        <div class="fl-cks">${ck('fl-ck-mic', true, '마이크 사용 · 기본', '면접관 질문에 말로 답해요', false).replace('<label class="fl-ck">', '<label class="fl-ck fl-ck-fixed">').replace('type="checkbox"', 'type="checkbox" onclick="return false" aria-readonly="true"')}${ck('fl-ck-typed', s.typed, '글로 답하기 · 선택', '켜면 마이크 없이 모든 답을 글로 적어요. 주변이 시끄럽거나 소리가 잘 안 잡힐 때 써요. 채점은 똑같이 해요.')}${ck('fl-ck-cam', s.cam, '카메라 사용 · 선택', '끄면 소리만으로 면접해요')}${ck('fl-ck-rec', s.rec, '내 모습 녹화하기 · 선택', '카메라를 켠 경우 끝난 뒤 영상으로, 끈 경우 소리로 다시 볼 수 있어요. 끄면 녹화·표정 분석을 하지 않아요.')}</div>
        <div class="fl-vt"><button type="button" class="btn btn-outline" id="fl-vt-b">목소리 테스트</button><p class="fl-hint" id="fl-vt-out" aria-live="polite">"안녕하세요" 하고 한 문장 말해 보세요. 들린 말을 글자로 보여 줄 뿐, 채점하거나 면접 기록에 저장하지 않아요.</p></div>
        <button type="button" class="btn btn-outline" id="fl-recinfo-b" aria-expanded="${!!s.recInfo}" aria-controls="fl-recinfo">녹화·분석 안내 확인</button>
        <div class="fl-recinfo" id="fl-recinfo"${s.recInfo ? '' : ' hidden'}><p>녹화는 <b>이 기기(브라우저) 안에서만</b> 해요. 영상·음성 파일은 서버에 올리지 않고, 결과 화면에서 내 답변을 다시 보는 데만 써요.</p><p>카메라를 켜면 답하는 동안 표정·시선을 이 기기에서 분석해 결과에 짧은 피드백으로 보여 줘요. 저장되는 건 답변을 글자로 바꾼 내용과 채점 결과예요.</p><p>창을 닫거나 새로고침하면 녹화 파일은 사라져요. 필요하면 결과 화면에서 내려받아 두세요.</p></div>
      </div>
    </div>
    <div class="fl-entry fl-entry-w">${this.vEntryWin()}<div class="fl-entry-b"><span class="zv-live"><i></i>면접관 ${Math.min(s.count || 2, 3)}명이 기다리고 있어요</span><b class="fl-entry-t">면접장이 준비됐어요</b><span class="fl-entry-s">${s.mode === 'real' ? '실전형' : '연습형'} · ${this.qn()}문항 · 입장하면 첫 질문이 바로 나와요</span>
        <button type="button" class="btn btn-solid fl-enter" id="fl-enter" data-next>면접장 입장하기</button></div></div>
    <p class="fl-hint" id="fl-enter-note">${s.pip || s.cap ? `면접장에서 ${[s.pip ? '내 얼굴' : '', s.cap ? '자막' : ''].filter(Boolean).join('·')}이 켜진 채로 시작해요.` : '면접이 시작되면 본인 화면과 자막을 숨겨요. 면접 중 \'화면 옵션\'에서 켤 수 있어요.'}</p>`; },
  /** 3단계를 열 때: 기존 준비 창을 보이지 않게 열어 마이크·카메라 점검을 시작 (이미 열려 있으면 칸만 다시 붙임) */
  devOpen(){ const s = this.s;
    // 2026-12-02 표정·시선 분석 엔진(약 10MB)을 장치 점검 화면에서 미리 준비 — 처음 쓰는 기기에서 면접 첫 질문 때 화면이 2~5초 멈추던 것(받기·준비가 면접관 영상·목소리와 겹침)
    //   받은 뒤 한 번 미리 돌려(warm) 첫 분석 때 그래픽 준비로 1~2초 멈추는 것도 이 화면에서 끝냄
    try{ if(s.cam !== false && typeof FaceCoach !== 'undefined' && !FaceCoach._warmed && !FaceCoach.failed) setTimeout(()=>{ try{ if(this.s && this.s.step === 3 && this.s.cam !== false) FaceCoach.warm(); }catch(_){} }, 1500); }catch(_){}   // 2026-12-08 이 면접에서 고른 카메라(s.cam)로 판단 — 예전 state.camPref는 아직 앞 면접 값이라 카메라를 꺼 둔 학생도 분석을 미리 준비했음
    if(!state.flEmbed){ const { fid } = this.prepare(); state.flEmbed = true; this._mic = ''; this._devKey = ''; this._camN = undefined;
      if(s.cam === false){ const sw = document.getElementById('switch-cam'); if(sw){ sw.checked = false; try{ onSetupCamToggle(false); }catch(_){} } }   // 2026-12-08 카메라를 끈 채 들어오면 준비 창을 열기 전에 꺼 둠 (열면서 카메라가 잠깐 켜졌다 꺼지지 않게)
      if(s.review){ state.reviewOverride = s.review.list.map(x=>Object.assign({}, x)); state.reviewLabel = s.review.label; }   // openSetup('review')가 이 목록을 씀 (이전·다음으로 오가도 같은 질문)
      try{ openSetup(fid); }catch(e){ console.warn('[장치 점검 열기]', e); }
      clearTimeout(this._devT); this._devT = setTimeout(()=>{ const m = document.getElementById('modal-setup');
        if(state.flEmbed && this.s && this.s.step === 3 && !(m && m.classList.contains('active')) && !document.querySelector('.modal-overlay.active:not(#modal-flow):not(#modal-setup)')){ state.flEmbed = false; this.s.step = 2; this.render(); } }, 1800);   // 열리지 않았으면(이용 기간·열리지 않은 분야 등 안내가 이미 나옴) 2단계로
      return; }
    this.devMount(); },
  /** openSetup 끝에서 부름: 빌려 올 칸을 3단계 화면에 붙이고, 이 흐름에서 고른 설정을 준비 창에 맞춤 */
  devMount(){ const body = document.getElementById('fl-body'), s = this.s; if(!body || !s || s.step !== 3 || !state.flEmbed) return;
    if(!this._dev){ const take = el=>{ if(!el || !el.parentNode) return null; const ph = document.createComment('fl-dev'); el.parentNode.insertBefore(ph, el); return { el, ph }; };
      const sel = id=>document.getElementById(id);
      this._dev = { cam: take(sel('setup-cam-preview')), meter: take(sel('mic-level') && sel('mic-level').parentNode), check: take(sel('mic-check')), micsel: take(sel('setup-mic-select') && sel('setup-mic-select').closest('label')), camsel: take(sel('setup-cam-select-row')), micpill: take(sel('setup-mic-pill')), campill: take(sel('setup-cam-pill')) };
      try{ this.pickChips(); }catch(e){ console.warn('[설정 맞춤]', e); }
      const sw = sel('switch-cam'); if(sw && sw.checked !== !!s.cam){ sw.checked = !!s.cam; try{ onSetupCamToggle(!!s.cam); }catch(_){} } }
    Object.entries(this._dev).forEach(([k, d])=>{ const slot = body.querySelector(`[data-slot="${k}"]`); if(d && slot){ slot.innerHTML = ''; slot.appendChild(d.el); } });
    const cam = document.getElementById('fl-ck-cam'), rec = document.getElementById('fl-ck-rec');
    if(cam) cam.onchange = ()=>{ s.cam = cam.checked; this.camSave(s.cam); const sw = document.getElementById('switch-cam'); if(sw){ sw.checked = s.cam; try{ onSetupCamToggle(s.cam); }catch(_){} }
      try{ if(s.cam && typeof FaceCoach !== 'undefined' && !FaceCoach._warmed && !FaceCoach.failed) setTimeout(()=>{ try{ if(this.s && this.s.step === 3 && this.s.cam) FaceCoach.warm(); }catch(_){} }, 1500); }catch(_){} };   // 2026-12-08 꺼 둔 카메라를 장치 점검에서 다시 켜면 분석 미리 준비도 (예전처럼 켜 둔 때와 같게)
    if(rec) rec.onchange = ()=>{ s.rec = rec.checked; };
    { const ty = document.getElementById('fl-ck-typed'); if(ty) ty.onchange = ()=>{ s.typed = ty.checked; this._devKey = ''; this.devCheck(); try{ Activity.log('flow_typed', { on: !!s.typed }); }catch(_){} }; }   // 2026-11-17 처음부터 글로 답하기
    const ds = document.getElementById('fl-devsel-b'); if(ds) ds.onclick = ()=>{ s.devSel = !s.devSel; ds.setAttribute('aria-expanded', String(s.devSel)); document.getElementById('fl-devsel').hidden = !s.devSel; };
    const ri = document.getElementById('fl-recinfo-b'); if(ri) ri.onclick = ()=>{ s.recInfo = !s.recInfo; ri.setAttribute('aria-expanded', String(s.recInfo)); document.getElementById('fl-recinfo').hidden = !s.recInfo; };
    const vt = document.getElementById('fl-vt-b'); if(vt) vt.onclick = ()=>this.voiceTest();
    this._devKey = ''; this.devCheck(); clearInterval(this._devIv); this._devIv = setInterval(()=>this.devCheck(), 900);
  },
  /** 빌려 온 칸을 원래 준비 창 자리로 돌려놓음 (closeSetup에서 부름) */
  devRestore(){ clearInterval(this._devIv); this._devIv = null; this.voiceStop();
    if(this._dev){ Object.values(this._dev).forEach(d=>{ if(d && d.ph.parentNode){ d.ph.parentNode.insertBefore(d.el, d.ph); d.ph.remove(); } }); this._dev = null; } },
  /** 3단계를 떠날 때: 마이크·카메라를 끄고 숨긴 준비 창을 닫음 */
  devLeave(){ clearTimeout(this._devT); if(state.flEmbed){ try{ closeSetup(); }catch(e){ console.warn(e); state.flEmbed = false; this.devRestore(); } } },
  /** 마이크 막힘·마이크 없음·카메라 없음 안내 */
  async devCheck(){ const s = this.s; if(!s || s.step !== 3 || !state.flEmbed) return;
    let perm = 'unknown'; try{ perm = await MicGuard.state(); }catch(_){}
    const mc = document.getElementById('mic-check'), mt = ((document.getElementById('mic-check-text') || {}).textContent || '').trim();
    const err = !!(mc && mc.classList.contains('err'));
    const mic = perm === 'denied' ? 'blocked' : err ? (/권한|차단|막혀|허용/.test(mt) ? 'blocked' : 'err') : 'ok';
    if(this._camN === undefined){ this._camN = null; try{ const d = await navigator.mediaDevices.enumerateDevices(); this._camN = d.filter(x=>x.kind === 'videoinput').length; }catch(_){ this._camN = -1; } }
    const cmsg = ((document.getElementById('setup-cam-msg') || {}).textContent || '');
    const cam = (this._camN === 0 || /연결된 카메라가 없어요|카메라 미리보기를 지원하지 않아요/.test(cmsg)) ? 'none' : 'ok';
    if(!this.s || this.s.step !== 3) return;
    this._mic = mic;
    const key = [mic, cam, !!s.typed, mt].join('|'); if(key === this._devKey) return; this._devKey = key;
    const box = document.getElementById('fl-dev-alert'); if(!box) return;
    const parts = [];
    if(mic !== 'ok' && !s.typed){
      let guide = ''; try{ guide = mic === 'blocked' ? MicGuard.guideHtml(MicGuard.platform(), 'mic', 'site') : ''; }catch(_){}
      parts.push(`<div class="fl-al fl-al-bad" role="alert"><b>${mic === 'blocked' ? '마이크가 막혀 있어요' : '마이크를 쓸 수 없어요'}</b><p>${mic === 'blocked' ? '이 사이트의 마이크 권한이 \'차단\'으로 되어 있어 목소리를 들을 수 없어요. 아래 순서대로 허용으로 바꾼 뒤 \'다시 확인\'을 눌러 주세요.' : escapeHtml(mt || '마이크를 찾지 못했어요. 마이크가 연결돼 있는지 확인해 주세요.')}</p>
        ${guide ? `<div class="fl-al-guide">${guide}</div>` : ''}
        <div class="fl-cta fl-cta-s"><button type="button" class="btn btn-solid" id="fl-mic-re">바꿨어요 · 다시 확인</button><button type="button" class="btn btn-outline" id="fl-typed">글로 답하며 진행하기</button></div>
        <p class="fl-hint">'글로 답하며 진행하기'를 고르면 면접관 질문은 그대로 듣고, 답은 글로 적어요. 채점도 똑같이 해요.</p></div>`);
    } else if(s.typed){
      parts.push(`<div class="fl-al" role="status"><b>글로 답하며 진행해요</b><p>면접장에서 질문을 듣고 답을 글로 적어 주세요. 말로 답하려면 '다시 마이크 쓰기'를 눌러요.</p><div class="fl-cta fl-cta-s"><button type="button" class="btn btn-outline" id="fl-typed-off">다시 마이크 쓰기</button></div></div>`);
    }
    if(cam === 'none'){
      parts.push(`<div class="fl-al" role="status"><b>카메라를 찾지 못했어요</b><p>카메라 없이 소리만으로 면접을 진행해요. 이번에는 녹화도 하지 않아요. 카메라를 연결했다면 새로고침한 뒤 다시 들어와 주세요.</p></div>`);
      const c = document.getElementById('fl-ck-cam'), r = document.getElementById('fl-ck-rec'); s.cam = false; s.rec = false;
      if(c){ c.checked = false; c.disabled = true; } if(r){ r.checked = false; r.disabled = true; }
      const sw = document.getElementById('switch-cam'); if(sw && sw.checked){ sw.checked = false; try{ onSetupCamToggle(false); }catch(_){} }
    }
    box.innerHTML = parts.join(''); box.hidden = !parts.length;
    const re = document.getElementById('fl-mic-re'); if(re) re.onclick = ()=>{ this._devKey = ''; try{ micCheck.srTested = false; startMicLevelAnim(); }catch(_){} setTimeout(()=>this.devCheck(), 1200); };
    const tyck = document.getElementById('fl-ck-typed');
    const ty = document.getElementById('fl-typed'); if(ty) ty.onclick = ()=>{ s.typed = true; if(tyck) tyck.checked = true; this._devKey = ''; this.devCheck(); };
    const tf = document.getElementById('fl-typed-off'); if(tf) tf.onclick = ()=>{ s.typed = false; if(tyck) tyck.checked = false; this._devKey = ''; try{ startMicLevelAnim(); }catch(_){} setTimeout(()=>this.devCheck(), 1200); };
    { const mc = document.getElementById('fl-ck-mic'); if(mc){ mc.checked = !s.typed; const lb = mc.closest('label'), sm = lb && lb.querySelector('small'); if(lb) lb.classList.toggle('is-off', !!s.typed); if(sm) sm.textContent = s.typed ? '글로 답하는 동안은 마이크를 쓰지 않아요' : '면접관 질문에 말로 답해요'; } }   // 2026-11-17j
    const en = document.getElementById('fl-enter'); if(en){ const lock = mic !== 'ok' && !s.typed; en.classList.toggle('is-lock', lock); en.setAttribute('aria-disabled', String(lock)); en.textContent = s.typed ? '면접장 입장하기 (글로 답하기)' : '면접장 입장하기'; }
  },
  /** 목소리 테스트: 들린 말을 글자로만 보여 줌. 채점·저장·기록 없음 */
  voiceTest(){ const out = document.getElementById('fl-vt-out'), b = document.getElementById('fl-vt-b'); if(!out || !b) return;
    if(this._vt){ this.voiceStop(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR && ServerStt.ok()){   // 2026-11-17 서버 음성 인식으로 확인 (말이 끝나면 글자로 보여 줌)
      b.textContent = '듣는 중… (누르면 멈춤)'; out.textContent = '말해 보세요… 말을 마치면 글자로 보여 드려요.';
      const fin = t=>{ if(this._vt && this._vt.srv) this._vt = null; const bb = document.getElementById('fl-vt-b'); if(bb) bb.textContent = '목소리 테스트'; const o = document.getElementById('fl-vt-out'); if(o) o.textContent = t ? `들린 말: "${t}" · 목소리 점검을 마쳤어요. 이 브라우저는 말을 마친 뒤 글자로 바꿔요.` : '소리가 들리지 않았어요. 조금 더 크게 다시 해 보세요.'; };
      this._vt = { srv:true, abort(){ try{ StenoListener.stop('manual'); }catch(_){} } };
      StenoListener.start({ onState: n=>{ if(n === 'transcribing'){ const o = document.getElementById('fl-vt-out'); if(o) o.textContent = '글자로 바꾸는 중…'; } }, onError: ()=>{}, onEnd: r=>{
        // 2026-12-02 서버 변환 실패는 '소리가 안 들림'(마이크 탓)이 아니라 서버 탓이라고 알림 — ServerStt가 꺼져 면접은 브라우저 인식이나 직접 입력으로 진행
        if(r && r.reason === 'error' && StenoListener.failKind === 'srv'){ fin(''); const o = document.getElementById('fl-vt-out'); if(o) o.textContent = StenoListener.supported() ? '목소리는 들렸지만 서버에서 글자로 바꾸지 못했어요. 면접에서는 이 브라우저의 기본 음성 인식으로 들어요. 다시 테스트해 보세요.' : '목소리는 들렸지만 이 브라우저에서는 지금 말을 글자로 바꿀 수 없어요. 면접은 글로 답하며 진행할 수 있어요. (크롬이나 엣지에서는 말로 답할 수 있어요)'; return; }
        fin((r && r.text) || ''); } }, { silenceMs: 1600, maxMs: 9000, noSpeechMs: 7000 }).then(ok=>{ if(!ok) fin(''); });
      return; }
    if(!SR){ out.textContent = '이 브라우저는 말을 글자로 바꾸지 못해요. 크롬이나 엣지에서 해 보세요. 면접은 글로 답하며 진행할 수 있어요.'; return; }
    let txt = ''; const r = new SR(); r.lang = 'ko-KR'; r.interimResults = true; r.continuous = false; this._vt = r;
    b.textContent = '듣는 중… (누르면 멈춤)'; out.textContent = '말해 보세요…';
    r.onresult = e=>{ txt = Array.from(e.results).map(x=>x[0].transcript).join(''); out.textContent = `들린 말: "${txt}"`; };
    r.onerror = e=>{ const c = e.error; out.textContent = c === 'not-allowed' || c === 'service-not-allowed' ? '마이크가 막혀 있어 들을 수 없어요.' : c === 'no-speech' ? '소리가 들리지 않았어요. 조금 더 크게 다시 해 보세요.' : `지금은 확인하지 못했어요 (${c}). 면접은 그대로 할 수 있어요.`; };
    r.onend = ()=>{ if(this._vt === r) this._vt = null; clearTimeout(this._vtT); const bb = document.getElementById('fl-vt-b'); if(bb) bb.textContent = '목소리 테스트'; const o = document.getElementById('fl-vt-out'); if(o && txt) o.textContent = `들린 말: "${txt}" · 목소리 점검을 마쳤어요. 채점하지 않은 점검이라 면접 성적과 섞이지 않아요.`; };
    let tr = null; try{ tr = MicStream.track(); }catch(_){}
    try{ (tr && SR_TRACK_OK && tr.readyState === 'live') ? r.start(tr) : r.start(); }catch(e){ this._vt = null; b.textContent = '목소리 테스트'; out.textContent = '지금은 목소리 테스트를 시작하지 못했어요. 면접은 그대로 할 수 있어요.'; return; }
    clearTimeout(this._vtT); this._vtT = setTimeout(()=>{ try{ r.stop(); }catch(_){} }, 7000); },
  voiceStop(){ clearTimeout(this._vtT); const r = this._vt; this._vt = null; if(r){ try{ r.abort(); }catch(_){} } const b = document.getElementById('fl-vt-b'); if(b) b.textContent = '목소리 테스트'; },
  /** '면접장 입장하기': 이 흐름에서 고른 화면·녹화 설정을 넘기고 기존 시작 버튼과 똑같이 시작 */
  enter(){ const s = this.s;
    state.imvPrefs = { cap: !!s.cap, pip: !!s.pip }; state.recPref = !!s.rec; state.flTyped = !!s.typed;   // 2026-11-17 마이크가 되더라도 '글로 답하기'를 고르면 처음부터 글로
    this.voiceStop(); this._entering = true;
    try{ SetupFlow.go(); }catch(e){ this._entering = false; console.warn('[면접 시작]', e); showToast('면접을 시작하지 못했어요. 다시 눌러 주세요.'); } },
};
/* 2026-11-02g 대학 데모 홈의 '지난 면접의 보완점': 내 성장 페이지의 '보완이 필요한 질문' 목록을 그대로 비춰 보여 줌 */
(function(){
  const src = document.getElementById('review-list'), dst = document.getElementById('hm-review'), sBtn = document.getElementById('review-start-btn'), dBtn = document.getElementById('hm-review-btn');
  if(!src || !dst) return;
  const sync = ()=>{ if(src.innerHTML.trim()) dst.innerHTML = src.innerHTML; if(sBtn && dBtn) dBtn.style.display = sBtn.style.display; };
  try{ new MutationObserver(sync).observe(src, { childList:true, subtree:true, characterData:true }); if(sBtn) new MutationObserver(sync).observe(sBtn, { attributes:true, attributeFilter:['style'] }); }catch(_){}
})();
function startRealSetFromHome(){
  if(univFlowGate()) return;
  if(!state.dashField){ showToast('연습할 분야가 아직 없어요.'); return; }
  if(IosSafariGate.check(()=>startRealSetFromHome())) return;   // 2026-10-28b 사파리 안내를 먼저 (계속을 누르면 고른 세트 그대로)
  openSetup(state.dashField);
  setTimeout(()=>{ try{ const row = document.getElementById('chip-realset'); const chip = row && row.querySelector('.chip[data-val="set"]'); if(chip && !chip.classList.contains('sel')) selectChip(chip, 'realset'); const blk = document.getElementById('setup-realset-block'); if(blk) blk.scrollIntoView({ block:'center', behavior:'smooth' }); }catch(_){} }, 450);
}
/* ---- 내 성장 페이지 ---- */
function setGrowthRange(days){ state.growthDays = days; document.querySelectorAll('#gw-range button').forEach(b=>{ const on = +b.dataset.days === days; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); renderGrowthPage(); }
function gwLineSvg(points){
  const narrow = (window.innerWidth || 1000) < 600;   // 2026-10-26i 휴대폰은 좁은 그림으로 — 글자·점이 줄어들지 않게
  const W = narrow ? 360 : 640, H = narrow ? 230 : 220, L = 30, R = 16, T = 20, B = 30;
  const n = points.length; const px = i => n > 1 ? L + i*((W-L-R)/(n-1)) : W/2; const py = v => T + (100-v)/100*(H-T-B);
  const d = points.map((p,i)=>`${i?'L':'M'}${px(i).toFixed(1)},${py(p.score).toFixed(1)}`).join(' ');
  const area = n > 1 ? `${d} L${px(n-1).toFixed(1)},${H-B} L${L},${H-B} Z` : '';
  const grid = [0,25,50,75,100].map(v=>`<line x1="${L}" x2="${W-R}" y1="${py(v)}" y2="${py(v)}" stroke="var(--c-line)" stroke-width="1"/><text x="${L-6}" y="${py(v)+4}" font-size="12.5" text-anchor="end" fill="var(--c-ink-3)">${v}</text>`).join('');
  const goal = `<line x1="${L}" x2="${W-R}" y1="${py(75)}" y2="${py(75)}" stroke="var(--c-ok,#2f7a4a)" stroke-dasharray="4 4" stroke-width="1.5"/><text x="${W-R}" y="${py(75)-6}" font-size="12.5" text-anchor="end" fill="var(--c-ok,#2f7a4a)" font-weight="700">목표 75</text>`;
  const step = Math.max(1, Math.ceil(n/(narrow ? 4 : 6)));
  const labels = points.map((p,i)=>(i%step===0 || i===n-1) ? `<text x="${px(i)}" y="${H-8}" font-size="12.5" text-anchor="middle" fill="var(--c-ink-3)">${escapeHtml(p.dateShort||'')}</text>` : '').join('');
  const dots = points.map((p,i)=>`<g class="gp" onclick="openRecordDetail('${p.id}')"><title>${escapeHtml(p.dateShort||'')} · ${escapeHtml(p.fieldName||'')} · ${p.score}점</title><circle cx="${px(i)}" cy="${py(p.score)}" r="16" fill="transparent"/><circle cx="${px(i)}" cy="${py(p.score)}" r="${i===n-1?5:3.5}" fill="${i===n-1?'var(--c-accent)':'#fff'}" stroke="var(--c-accent)" stroke-width="2"/></g>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="점수 흐름">${grid}${goal}${area?`<path d="${area}" fill="var(--c-accent)" opacity=".10"/>`:''}<path d="${d}" fill="none" stroke="var(--c-accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${dots}${labels}</svg>`;
}
async function renderGrowthPage(){
  const all = (state.historyRecords || []).slice().sort((a,b)=>a.timestamp - b.timestamp);
  const days = state.growthDays == null ? 30 : state.growthDays;
  const since = days ? Date.now() - days*86400000 : 0;
  const f = state.dashField ? FIELDS.find(x=>x.id===state.dashField) : null;
  const inField = f ? all.filter(h=>h.fieldId === f.id) : [];
  const base = inField.length >= 2 ? inField : all;
  const pool = since ? base.filter(h=>h.timestamp >= since) : base;
  // 2026-12-09 홈은 최근 50회만 읽음 — 그보다 많으면 '첫 연습 …부터'·이정표 날짜가 실제 처음이 아니어서, 전체 횟수(state.historyTotal)로 보완
  const HT = state.historyTotal, total = HT && HT.of === state.historyRecords && HT.n > all.length ? HT.n : all.length, cut = total > all.length;
  const scope = document.getElementById('gw-scope'); if(scope) scope.textContent = `${inField.length >= 2 && f ? f.name : '전체 분야'} · ${cut ? `최근 ${all.length}회 (전체 ${total}회)` : all.length ? '첫 연습 ' + (all[0].dateShort||'') + '부터' : '아직 기록 없음'}`;
  const avg = arr => arr.length ? Math.round(arr.reduce((s,h)=>s+(h.score||0),0)/arr.length) : null;
  const a = avg(pool), best = pool.length ? Math.max(...pool.map(h=>h.score||0)) : null;
  const half = Math.floor(pool.length/2); const d = pool.length >= 4 ? (avg(pool.slice(half)) - avg(pool.slice(0,half))) : null;
  const st = practiceStreak(all);
  // 2026-12-09 '지금 속도면 약 N회 뒤': d는 앞 절반·뒤 절반 평균의 차(두 절반 가운데는 기록 수의 절반만큼 떨어짐)라 1회에 d·2/기록 수씩 오름 — 예전엔 d를 1회당 오름으로 써서 20회·d 10이면 '1회 뒤'라고 함. 50회 넘게 걸리면 횟수 대신 '꾸준히'
  const toGoal = a==null ? null : Math.max(0, 75 - a);
  const kp = document.getElementById('gw-kpis');
  if(kp) kp.innerHTML = [
    ['평균 점수', a==null?'–':a, a==null?'':'점', days?`최근 ${days}일`:'전체 기간', d==null?'':(d===0?'변화 없음':`${d>0?'▲':'▼'} ${Math.abs(d)}점`), d!=null && d<0],   // 2026-12-09 같으면 '▲ 0점' 대신 '변화 없음'
    ['최고 점수', best==null?'–':best, best==null?'':'점', pool.length?`${pool.length}회 중`:'', '', false],
    ['완료한 연습', (cut && !since && base === all) ? total : pool.length, '회', st.streak?`${st.streak}일 연속`:(st.doneToday?'오늘 완료':'오늘은 아직'), '', false],
    ['목표 75점까지', toGoal==null?'–':(toGoal===0?'달성':toGoal), toGoal?'점':'', toGoal==null?'':(toGoal===0?'목표를 넘었어요':(d&&d>0&&Math.ceil(toGoal*pool.length/(2*d))<=50?`지금 속도면 약 ${Math.ceil(toGoal*pool.length/(2*d))}회 뒤`:'꾸준히 하면 올라가요')), '', false]
  ].map(([l,v,u,n,dd,down])=>`<div class="gw-kpi"><div class="l">${l}</div><div class="v"><b>${v}</b><span>${u}</span>${dd?`<span class="d${down?' down':''}">${dd}</span>`:''}</div><div class="n">${n}</div></div>`).join('');
  const line = document.getElementById('gw-line');
  if(line && !all.length && state.historyError) line.innerHTML = `<div class="d3-empty"><p class="d3-empty-title">면접 기록을 불러오지 못했어요</p><p class="d3-empty-desc">인터넷 연결을 확인한 뒤 다시 불러와 주세요. 기록은 지워지지 않았어요.</p><button type="button" class="d3-btn d3-btn-ghost zs-btn" onclick="renderDashboard()">다시 불러오기</button></div>`;   // 2026-12-09 기록을 못 읽었는데 '아직 연습 기록이 없어요'로 보이던 것 (renderDashboard가 성장 화면도 다시 그림)
  else if(line) line.innerHTML = pool.length >= 2 ? gwLineSvg(pool.slice(-12)) : `<div class="d3-empty"><p class="d3-empty-title">${pool.length===1?'비교할 기록이 더 필요해요':'아직 연습 기록이 없어요'}</p><p class="d3-empty-desc">${days?'기간을 "전체"로 바꾸면 더 많은 기록이 보여요.':'첫 모의면접을 마치면 여기에 점수 흐름이 쌓여요.'}</p></div>`;
  try{ renderActivityCalendar(); }catch(_){}
  // 이정표
  const first70 = all.find(h=>h.score>=70), first80 = all.find(h=>h.score>=80), tenth = all[9];
  const setOk = all.find(h=>h.setKind && h.setOvertime === false);
  const topAll = all.length ? Math.max(...all.map(h=>h.score||0)) : null;   // 2026-12-09 '첫 70점'은 기간 평균, '첫 80점'은 기간 안 최고로 남은 점수를 세 실제보다 많이 남은 것으로 보이던 것
  const miles = [['첫 70점', first70, first70 ? (cut ? '달성' : first70.dateShort) : (topAll!=null && topAll<70 ? `${70-topAll}점 남음` : '아직')], ['10회 완료', tenth, tenth ? (cut ? '달성' : tenth.dateShort) : `${all.length}/10회`], ['7일 연속', st.streak>=7 ? {dateShort:'달성'} : null, st.streak>=7 ? '달성' : `${st.streak}/7일`], ['첫 80점', first80, first80 ? (cut ? '달성' : first80.dateShort) : (topAll!=null && topAll<80 ? `${80-topAll}점 남음` : '아직')], ['실전 세트 시간 안에', setOk, setOk ? setOk.dateShort : '아직']];
  const mi = document.getElementById('gw-miles'); const got = miles.filter(m=>m[1]).length;
  if(mi){ mi.innerHTML = miles.map(([t,on,dd])=>`<div class="mi${on?'':' off'}"><span class="ic"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg></span><span class="t">${t}</span><span class="d">${escapeHtml(String(dd))}</span></div>`).join(''); const ms = document.getElementById('gw-miles-scope'); if(ms) ms.textContent = `받은 것 ${got} · 남은 것 ${miles.length-got}`; }
  // 항목별 변화 · 문항 종류별 (답변 태그 읽기)
  const axesBox = document.getElementById('gw-axes'), typesBox = document.getElementById('gw-types'), sameBox = document.getElementById('gw-same');
  if(pool.length < 1){ if(axesBox) axesBox.innerHTML = '<div class="d3-empty"><p class="d3-empty-desc">기록이 쌓이면 항목별 변화가 보여요.</p></div>'; if(typesBox) typesBox.innerHTML = '<div class="d3-empty"><p class="d3-empty-desc">아직 답변이 없어요.</p></div>'; return; }
  const token = (state.growthToken = (state.growthToken||0) + 1);
  const data = await GrowthData.axesFor(pool);
  if(token !== state.growthToken) return;
  // 2026-12-09 기록이 2~5회면 처음 3회와 최근 3회가 겹쳐(2~3회면 같은 것) 모든 항목이 +0으로 보이던 것: 겹치지 않게 절반씩(최대 3회)
  const kN = Math.min(3, Math.floor(data.length / 2)), firstN = kN ? data.slice(0, kN) : [], lastN = kN ? data.slice(-kN) : data.slice(-1);
  const mean = (arr,k)=>{ const vs = arr.map(x=>x.axes[k]).filter(v=>v!=null); return vs.length ? Math.round(vs.reduce((s,v)=>s+v,0)/vs.length) : null; };
  const sc = document.getElementById('gw-axes-scope'); if(sc) sc.textContent = kN ? (kN === 1 ? '처음 → 최근' : `처음 ${kN}회 → 최근 ${kN}회`) : '이번 1회';
  if(axesBox){
    const rows = GW_AXES.map(k=>{ const b = kN ? mean(firstN,k) : null, c = mean(lastN,k); if(c==null && b==null) return ''; const diff = (b!=null && c!=null) ? c-b : null; const flat = diff!=null && Math.abs(diff) < 5;
      return `<div class="ax"><span class="n">${GW_SHORT[k]||k}</span><div class="bar"><i class="${flat?'flat':''}" style="width:${c==null?0:c}%"></i>${b!=null?`<em style="left:${b}%"></em>`:''}</div><span class="v"><b>${c==null?'–':c}</b> <small>${diff==null?(b==null?'새 항목':''):`(${diff>=0?'+':''}${diff})`}</small></span></div>`; }).join('');
    axesBox.innerHTML = rows || '<div class="d3-empty"><p class="d3-empty-desc">항목 점수가 남아 있는 기록이 아직 없어요. 다음 연습부터 쌓여요.</p></div>';
  }
  if(typesBox){
    const byType = {}; data.forEach(x=>x.answers.forEach(an=>{ if(an.kind==='followup' || an.score==null) return; const t = Rubric.detectType(an.question_text); const info = QTYPE_INFO[t]; const lbl = info ? info.label : '기타'; (byType[lbl] = byType[lbl] || []).push(an.score); }));
    const rows = Object.entries(byType).map(([k,vs])=>[k, Math.round(vs.reduce((s,v)=>s+v,0)/vs.length), vs.length]).sort((a,b)=>a[1]-b[1]);
    typesBox.innerHTML = rows.length ? rows.slice(0,6).map(([k,v,n],i)=>`<div class="ty${i===0&&v<70?' low':''}"><span>${escapeHtml(k)} <small style="color:var(--c-ink-3)">${n}회</small></span><div class="r"><div class="bar"><i style="width:${v}%"></i></div><b>${v}</b></div></div>`).join('') + (rows.length && rows[0][1] < 70 ? `<div class="act"><button type="button" onclick="startSelectedField()">${escapeHtml(rows[0][0])} 질문 연습하기</button></div>` : '') : '<div class="d3-empty"><p class="d3-empty-desc">아직 답변이 없어요.</p></div>';
  }
  if(sameBox){
    const byQ = {}; data.forEach((x,i)=>x.answers.forEach(an=>{ if(an.kind==='followup' || an.score==null) return; const key = String(an.question_text||'').replace(/\s+/g,' ').trim(); (byQ[key] = byQ[key] || []).push({ score:an.score, i }); }));
    const rows = Object.entries(byQ).filter(([,v])=>v.length>=2).map(([q,v])=>{ v.sort((a,b)=>a.i-b.i); return [q, v[0].score, v[v.length-1].score, v.length]; }).sort((a,b)=>(b[2]-b[1])-(a[2]-a[1])).slice(0,4);
    sameBox.innerHTML = rows.length ? rows.map(([q,a0,a1,n])=>{ const dd=a1-a0; return `<div class="sm"><b>${escapeHtml(q)}</b>${a0}점 → ${a1}점 <span class="${dd>0?'up':dd<0?'down':''}">${dd>0?'+':''}${dd}</span> <small style="color:var(--c-ink-3)">· ${n}번 답함</small></div>`; }).join('') : '<div class="d3-empty"><p class="d3-empty-title">비교할 기록이 더 필요해요</p><p class="d3-empty-desc">같은 질문을 두 번 이상 답하면 점수 변화가 여기에 보여요.</p></div>';
  }
}
async function openGrowthView(field){
  const all = (state.historyRecords || []).slice().sort((a,b)=>a.timestamp - b.timestamp);
  const fields = [...new Set(all.map(h=>h.fieldId))];
  if(field === undefined) field = (state.dashField && all.some(h=>h.fieldId===state.dashField)) ? state.dashField : (fields.length===1 ? fields[0] : '');
  state.growthField = field;
  const pool = field ? all.filter(h=>h.fieldId===field) : all;
  const fname = field ? ((FIELDS.find(f=>f.id===field)||{}).name || '') : '전체 분야';
  document.getElementById('record-modal-title').textContent = '내 실력 변화';
  document.getElementById('record-modal-desc').textContent = `${fname} · 연습 ${pool.length}회`;
  state.recordBackFn = null;
  document.getElementById('record-back-btn').style.display = '';
  const body = document.getElementById('record-modal-body'); delete body.dataset.rid;   // 2026-12-08 같은 창에 실력 변화를 그림 — 늦게 온 기록이 덮어쓰지 않게 (openRecordDetailOld)
  document.getElementById('modal-record').classList.add('active');
  const chips = fields.length > 1 ? `<div class="gr-fields">${[['','전체']].concat(fields.map(id=>[id, (FIELDS.find(f=>f.id===id)||{}).name || id])).map(([id,nm])=>`<button type="button" class="chip${id===field?' sel':''}" onclick="openGrowthView('${id}')">${escapeHtml(nm)}</button>`).join('')}</div>` : '';
  if(pool.length < 2){ body.innerHTML = chips + '<div class="qa-empty">2회 이상 연습하면 실력 변화를 보여 드려요.</div>'; return; }
  const recent = pool.slice(-12);
  const first = pool[0], last = pool[pool.length-1], d = last.score - first.score;
  const best = pool.reduce((m,h)=>h.score>m.score?h:m, pool[0]);
  body.innerHTML = chips + `<div class="gr-head"><div><b>${first.score}점 → ${last.score}점</b><span class="${d>0?'up':d<0?'down':''}">${d>0?'+':''}${d}점</span></div><p>처음(${first.dateShort}) → 최근(${last.dateShort}) · 최고 ${best.score}점 (${best.dateShort})</p></div>
    <div class="gr-chart" id="gr-chart"></div>
    <div id="gr-more"><div class="qa-empty">항목별 변화를 계산하는 중…</div></div>`;
  renderTrendLine(document.getElementById('gr-chart'), recent);
  // 항목별 변화 + 같은 질문 다시 답한 기록
  const ans = await Growth.answersFor(pool.map(h=>h.id));
  if(state.growthField !== field) return;   // 그 사이 분야를 바꿨으면 무시
  if(ans.err){ const mo = document.getElementById('gr-more'); if(mo) mo.innerHTML = '<div class="gr-sec"><h4>항목별 변화</h4><p class="gr-note">항목별 변화와 같은 질문 기록을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.</p></div>'; return; }   // 2026-12-09 못 읽었는데 "2회 이상 쌓이면…"으로 보이던 것
  const order = {}; pool.forEach((h,i)=>{ order[h.id] = i; });
  const perRec = {};
  ans.forEach(a=>{ if(!Growth.answered(a)) return; const ax = Growth.parseAxes(a.feedback); const r = (perRec[a.record_id] = perRec[a.record_id] || {}); Object.entries(ax).forEach(([k,v])=>{ (r[k] = r[k] || []).push(v); }); });
  const recAx = pool.map(h=>{ const r = perRec[h.id]; if(!r) return null; const o = {}; Object.entries(r).forEach(([k,arr])=>{ o[k] = arr.reduce((s,v)=>s+v,0)/arr.length; }); return o; }).filter(Boolean);
  let axisHtml = '';
  if(recAx.length >= 2){
    const n = Math.min(3, Math.floor(recAx.length/2)) || 1;
    const avgOf = (list,k)=>{ const v = list.map(o=>o[k]).filter(x=>x!=null); return v.length ? Math.round(v.reduce((s,x)=>s+x,0)/v.length) : null; };
    const a0 = recAx.slice(0,n), a1 = recAx.slice(-n);
    const rows = Growth.AXES.map(k=>({ k, label: Rubric.AXIS_LABELS[k], f: avgOf(a0,k), l: avgOf(a1,k) })).filter(r=>r.f!=null && r.l!=null);
    const upMost = rows.slice().sort((x,y)=>(y.l-y.f)-(x.l-x.f))[0];
    const weak = rows.slice().sort((x,y)=>x.l-y.l)[0];
    axisHtml = `<div class="gr-sec"><h4>항목별 변화 <small>처음 ${n}회 평균 → 최근 ${n}회 평균</small></h4>
      <div class="gr-legend"><span><i class="k f"></i>처음 ${n}회</span><span><i class="k l"></i>최근 ${n}회</span><span class="sc"><em>0</em><em>50</em><em>100</em></span></div>
      <div class="gr-axes">${rows.map(r=>{ const dd = r.l - r.f, lo = Math.min(r.f, r.l), hi = Math.max(r.f, r.l); return `<div class="gr-ax" title="${escapeHtml(r.label)}: 처음 ${r.f}점 → 최근 ${r.l}점"><span class="nm">${escapeHtml(r.label)}</span><span class="db"><i class="tr"></i><i class="mid"></i><i class="seg ${dd>0?'up':dd<0?'down':''}" style="left:${lo}%;width:${hi-lo}%"></i><i class="pt f" style="left:${r.f}%"></i><i class="pt l" style="left:${r.l}%"></i></span><span class="num"><b>${r.l}</b><span class="gr-d ${dd>0?'up':dd<0?'down':''}">${dd>0?'+'+dd:dd<0?String(dd):'±0'}</span></span></div>`; }).join('')}</div>
      <p class="gr-note">${upMost && upMost.l-upMost.f>0 ? `가장 많이 오른 항목은 <b>${escapeHtml(upMost.label)}</b>(+${upMost.l-upMost.f})이에요. ` : ''}${weak ? `지금 가장 낮은 항목은 <b>${escapeHtml(weak.label)}</b>(${weak.l}점)이라, 다음 연습에서 이 부분을 신경 써 보세요.` : ''}</p></div>`;
  }else{
    axisHtml = `<div class="gr-sec"><h4>항목별 변화</h4><p class="gr-note">답변이 있는 연습이 2회 이상 쌓이면 내용·구조·구체성 같은 항목별 변화도 보여 드려요.</p></div>`;
  }
  const byQ = {};
  ans.forEach(a=>{ if(a.kind === 'followup' || !Growth.answered(a)) return; (byQ[a.question_text] = byQ[a.question_text] || []).push(a); });
  const rep = Object.entries(byQ).filter(([,arr])=>arr.length >= 2).map(([q,arr])=>{ arr.sort((x,y)=>order[x.record_id]-order[y.record_id]); return { q, arr, lastIdx: order[arr[arr.length-1].record_id] }; }).sort((x,y)=>y.lastIdx - x.lastIdx).slice(0,8);
  const repHtml = rep.length ? `<div class="gr-sec"><h4>같은 질문 다시 답한 기록 <small>${rep.length}개</small></h4>${rep.map(({q,arr})=>{ const f = arr[0], l = arr[arr.length-1], dd = (l.score||0) - (f.score||0); const fd = pool[order[f.record_id]], ld = pool[order[l.record_id]];
      return `<details class="gr-q"><summary><span class="q">${escapeHtml(q)}</span><span class="s">${arr.length}번 · ${f.score}점 → ${l.score}점 <i class="gr-chip ${dd>0?'up':dd<0?'down':''}">${dd>0?'+':''}${dd}</i></span></summary>
        <div class="gr-cmp"><div><b>처음 (${escapeHtml(fd ? fd.dateShort : '')} · ${f.score}점)</b><p>${escapeHtml(f.answer_text||'')}</p></div><div><b>최근 (${escapeHtml(ld ? ld.dateShort : '')} · ${l.score}점)</b><p>${escapeHtml(l.answer_text||'')}</p></div></div></details>`; }).join('')}</div>`
    : `<div class="gr-sec"><h4>같은 질문 다시 답한 기록</h4><p class="gr-note">같은 질문을 두 번 이상 답하면 처음 답변과 최근 답변을 나란히 비교해 드려요. "보완이 필요한 질문" 다시 연습을 활용해 보세요.</p></div>`;
  const more = document.getElementById('gr-more'); if(more) more.innerHTML = axisHtml + repHtml;
}
/* ── 2026-12-03 DEV-03 대학용 성과관리: 학교 관리 › 역량 성장 ──
   고른 기간에 점수가 나온 연습이 두 번 이상인 학생의 첫 연습과 마지막 연습을 비교 (사용자 결정: 첫 1회 vs 마지막 1회, 따로 칸, 학생 이름 목록 보임).
   역량 7가지(GW_AXES)는 역량마다 그 역량을 잰 첫 연습 → 마지막 연습. 역량 점수 = 본 질문 답변 피드백 끝 태그(axesFromFeedback) 평균, 표정·시선 = 기록의 nonverbal(nvScore).
   DB는 바꾸지 않음. 읽는 범위는 DB 권한(supabase/clone/007_roles) 그대로 — 학과 담당은 맡은 학과 학생만 들어옴.
   역량 점수를 못 읽어도(서버·권한·끊김) 종합 점수 비교는 그대로 보이고, '다시 불러오기'로 다시 받음 */
const SchoolGrowth = {
  per:'sem', f:{ college:'', dept:'', field:'' }, more:{}, ax:{}, err:'', partial:false, last:null, _fly:new Set(), _p:Promise.resolve(),
  TIP:{ '내용':'질문이 묻는 것에 먼저 답하는 연습', '구조':'결론부터 말하고 이유·사례로 잇는 연습', '구체성':'숫자·기간·본인 역할을 넣어 답하는 연습', '분량':'답 길이를 1분 안팎으로 맞추는 연습', '태도·언어':'군말을 줄이고 바른 말씨로 답하는 연습', '전달력':'또렷한 목소리와 알맞은 빠르기로 말하는 연습', '표정·시선':'카메라를 보고 답하는 연습' },
  WHO:{ '전달력':'목소리를 잰 연습', '표정·시선':'카메라를 켠 연습' },
  NONE:'(학과 미입력)',
  E(s){ return escapeHtml(s == null ? '' : String(s)); },
  dl(d){ return d == null ? '' : d > 0 ? '▲ ' + d : d < 0 ? '▼ ' + Math.abs(d) : '같음'; },
  dlp(d){ return d ? this.dl(d) + '점' : this.dl(d); },
  dspan(d){ return d == null ? '' : `<span class="sgw-d ${d > 0 ? 'sgw-up' : d < 0 ? 'sgw-down' : 'sgw-same'}">${this.dlp(d)}</span>`; },
  /** 받침이 있으면 '이에요', 없으면 '예요' */
  ie(w){ const c = String(w || '').charCodeAt(String(w || '').length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 === 0 ? '예요' : '이에요'; },
  /** 답변·기록 줄 → 기록마다 역량 점수 { 기록 id: { 내용: 72, … } }. 태그가 없는 기록도 {}로 남겨 '읽었음'을 표시 */
  recAx(ans, recs, ids){
    const by = {}, nv = {}, out = {};
    (ans || []).forEach(a=>{ if(!a || a.kind === 'followup') return; const x = axesFromFeedback(a.feedback); if(x) (by[a.record_id] = by[a.record_id] || []).push(x); });
    (recs || []).forEach(r=>{ if(r) nv[r.id] = r.nonverbal; });
    ids.forEach(id=>{ const L = by[id] || [], o = {};
      GW_AXES.forEach(k=>{ const v = L.map(x=>x[k]).filter(x=>x != null && isFinite(x)); if(v.length) o[k] = Math.round(v.reduce((s, x)=>s + x, 0) / v.length); });
      let s = null; try{ s = nvScore(nv[id]); }catch(_){ s = null; } if(s != null) o['표정·시선'] = s; out[id] = o; });
    return out;
  },
  /** 서버에서 답변 피드백과 표정·시선 기록을 100개씩 나눠 받음 (sbAllIn) */
  fetchAx(ids){
    return Promise.all([
      sbAllIn(()=>sb.from('interview_answers').select('record_id,kind,feedback').order('record_id').order('question_index'), 'record_id', ids),
      sbAllIn(()=>sb.from('interview_records').select('id,nonverbal').order('id'), 'id', ids) ]);
  },
  async loadNow(ids){
    let a, r; try{ [a, r] = await this.fetchAx(ids); }catch(e){ this.err = errText(e) || '알 수 없는 오류'; return false; }   // 2026-12-09 교직원 화면에 영어 오류 원문이 괄호 안에 그대로 나오던 것 → 우리말(errText, 관리자에게는 원문을 덧붙임)
    if(!a || (a.error && !(a.data && a.data.length))){ this.err = (a && a.error) ? errText(a.error) : '알 수 없는 오류'; return false; }
    if(a.partial || !r || r.error || r.partial) this.partial = true;   // 일부만 받음: 받은 만큼 쓰고 알림. 표정·시선만 못 받아도 같음
    Object.assign(this.ax, this.recAx(a.data || [], (r && r.data) || [], ids));
    return true;
  },
  /** 아직 안 읽은 기록이 있으면 읽기 시작하고 다 읽은 뒤 then(). 새로 시작한 게 없으면 false (이미 읽음·읽는 중·오류) */
  kick(ids, then){
    if(this.err) return false;
    const need = [...new Set(ids)].filter(id=>!(id in this.ax) && !this._fly.has(id)); if(!need.length) return false;
    need.forEach(id=>this._fly.add(id));
    const run = ()=>this.loadNow(need).catch(e=>{ this.err = errText(e); }).then(()=>{ need.forEach(id=>this._fly.delete(id)); });
    this._p = this._p.then(run, run);
    this._p.then(()=>{ try{ if(then) then(); }catch(e){ console.warn('[역량 성장]', e); } });
    return true;
  },
  repaint(){ try{ const S = School; if(!S.d || S.sel || !/^sch-(growth|report)$/.test(state.adminView || '')) return; if(S.view === 'growth' || S.view === 'report') S.render(); }catch(e){ console.warn('[역량 성장]', e); } },
  /** 숫자 계산 (화면·보고서·엑셀이 같이 씀). o: { s, e, college, dept, field, ax } */
  calc(students, o){
    const t0 = +o.s, t1 = +o.e, AX = GW_AXES, ax = o.ax || this.ax, NONE = this.NONE, avg = a=>a.length ? Math.round(a.reduce((x, y)=>x + y, 0) / a.length) : null;
    const L = [], one = []; let act = 0, wait = 0;
    (students || []).forEach(p=>{ if((o.college && p.college !== o.college) || (o.dept && (p.dept || NONE) !== o.dept)) return;
      const rr = (p.recs || []).filter(r=>{ const t = new Date(r.created_at).getTime(); return r.score != null && t >= t0 && t < t1 && (!o.field || r.field_id === o.field); }).sort((a, b)=>new Date(a.created_at) - new Date(b.created_at));
      if(!rr.length) return; act++; if(rr.length < 2){ one.push(p); return; }
      const axd = {}; rr.forEach(r=>{ if(!(r.id in ax)) wait++; });
      AX.forEach(k=>{ const v = rr.map(r=>ax[r.id] ? ax[r.id][k] : null).filter(x=>x != null); if(v.length >= 2) axd[k] = [v[0], v[v.length - 1]]; });
      const e = Object.entries(axd), first = rr[0].score, last = rr[rr.length - 1].score;
      L.push({ p, n: rr.length, recs: rr, first, last, d: last - first, axd, best: e.map(([k, v])=>[k, v[1] - v[0]]).sort((a, b)=>b[1] - a[1])[0] || null, weak: e.map(([k, v])=>[k, v[1]]).sort((a, b)=>a[1] - b[1])[0] || null }); });
    const axes = AX.map(k=>{ const S = L.filter(x=>x.axd[k]), f = avg(S.map(x=>x.axd[k][0])), l = avg(S.map(x=>x.axd[k][1])); return { k, n: S.length, f, l, d: S.length ? l - f : null }; });
    const ok = axes.filter(a=>a.n), best = ok.slice().sort((a, b)=>b.d - a.d)[0] || null, least = ok.length > 1 ? ok.slice().sort((a, b)=>a.d - b.d)[0] : null, low = ok.slice().sort((a, b)=>a.l - b.l)[0] || null;
    const dm = {}; L.forEach(x=>{ const k = x.p.dept || NONE; (dm[k] = dm[k] || { c: x.p.college || '', d: k, L: [] }).L.push(x); });
    const depts = Object.values(dm).map(g=>{ const cells = AX.map(k=>{ const S = g.L.filter(x=>x.axd[k]); return S.length ? { n: S.length, f: avg(S.map(x=>x.axd[k][0])), l: avg(S.map(x=>x.axd[k][1])) } : null; });
      const b = cells.map((c, i)=>c ? [AX[i], c.l - c.f] : null).filter(Boolean).sort((a, b2)=>b2[1] - a[1])[0];
      return { c: g.c, d: g.d, n: g.L.length, f: avg(g.L.map(x=>x.first)), l: avg(g.L.map(x=>x.last)), cells, best: b && b[1] > 0 ? b : null }; }).sort((a, b)=>b.n - a.n || a.d.localeCompare(b.d, 'ko'));
    const low0 = L.filter(x=>x.first < 60);
    return { act, n: L.length, L, one, wait, f: avg(L.map(x=>x.first)), l: avg(L.map(x=>x.last)), up: L.filter(x=>x.d > 0).length, up5: L.filter(x=>x.d > 5).length, axes, best, least, low, depts,
      ups: L.filter(x=>x.d > 0).sort((a, b)=>b.d - a.d || b.last - a.last), flats: L.filter(x=>x.n >= 3 && x.d <= 2).sort((a, b)=>a.d - b.d || a.last - b.last), low0: low0.length, lift: low0.filter(x=>x.last >= 70).length };
  },
  ids(R){ return [].concat(...R.L.map(x=>x.recs.map(r=>r.id))); },
  /* ── 화면: 학교 관리 › 역량 성장 ── */
  view(){
    const S = School, E = s=>this.E(s), P = S.rpPeriod(this.per), f = this.f, ds = S.depts(), cols = [...new Set(ds.map(x=>x[0]))];
    const R = this.calc(S.d.students, { s: P.s, e: P.e, college: f.college, dept: f.dept, field: f.field }); this.last = R;
    if(R.wait && !this.err) this.kick(this.ids(R), ()=>this.repaint());
    const busy = R.wait > 0 && !this.err, pct = (a, b)=>b ? Math.round(a / b * 100) : 0, ok = R.axes.filter(a=>a.n);
    let h = S.ph('학생들의 역량이 얼마나 자랐는지 확인해요', '고른 기간에 두 번 이상 연습한 학생의 처음 연습과 최근 연습을 역량 7가지로 비교해요.', "School.open('overview')")
      + `<div class="schl-head"><div><h2>역량 성장</h2></div><div class="schl-headr"><label class="schl-tog"><input type="checkbox" data-hidetest ${S.hideTest ? 'checked' : ''}> 테스트 계정 빼고 보기</label><button type="button" class="schl-btn" data-sgwrp>보고서에서 보기</button></div></div>
      <div class="schl-tools sgw-tools"><select id="sgw-per" aria-label="집계 기간">${S.rpOptions().map(([k, l])=>`<option value="${k}"${k === this.per ? ' selected' : ''}>${E(l)}</option>`).join('')}</select>
        <select id="sgw-col" aria-label="단과대학"><option value="">단과대학 전체</option>${cols.map(c=>`<option${f.college === c ? ' selected' : ''}>${E(c)}</option>`).join('')}</select>
        <select id="sgw-dept" aria-label="학과"><option value="">학과 전체</option>${ds.filter(x=>!f.college || x[0] === f.college).map(x=>`<option${f.dept === x[1] ? ' selected' : ''}>${E(x[1])}</option>`).join('')}</select>
        <select id="sgw-field" aria-label="면접 분야"><option value="">분야 전체</option>${FIELDS.map(x=>`<option value="${E(x.id)}"${f.field === x.id ? ' selected' : ''}>${E(x.name)}</option>`).join('')}</select></div>
      <p class="schl-sum">${E(P.label)} · ${P.range}${S.inScope() ? ' · 맡은 학과 학생만' : ''}${f.dept ? ` · ${E(f.dept)}` : f.college ? ` · ${E(f.college)}` : ''}</p>`;
    if(this.err) h += `<p class="schl-warn sgw-warn">역량 점수를 불러오지 못했어요 (${E(this.err)}). 종합 점수는 그대로 보여요. <button type="button" class="schl-btn ghost sm" data-sgwretry>다시 불러오기</button></p>`;
    else if(this.partial && !busy) h += `<p class="schl-warn sgw-warn">일부 연습의 역량 점수를 읽지 못해 빠졌어요. <button type="button" class="schl-btn ghost sm" data-sgwretry>다시 불러오기</button></p>`;
    if(!R.act) return h + '<section class="schl-card"><p class="schl-empty">이 기간·조건에 연습한 학생이 없어요. 기간이나 학과를 바꿔 보세요.</p></section>';
    h += `<div class="schl-kpis sgw-kpis">${S.kpi('비교한 학생', `${R.n}명`, `연습한 학생 ${R.act}명 중 ${pct(R.n, R.act)}%${R.one.length ? ` · ${R.one.length}명은 1회만 연습` : ''}`)}${S.kpi('종합 점수 (처음 → 최근)', R.n ? `${R.f} → ${R.l}점` : '–', R.n ? this.dspan(R.l - R.f) : '')}${S.kpi('점수가 오른 학생', R.n ? `${R.up}명` : '–', R.n ? `비교한 학생의 ${pct(R.up, R.n)}% · 5점 넘게 오른 학생 ${R.up5}명` : '')}${S.kpi('가장 많이 오른 역량', busy ? '…' : R.best && R.best.d > 0 ? `${E(R.best.k)} ${this.dspan(R.best.d)}` : '–', !busy && R.least && R.least !== R.best ? `가장 덜 오른 역량: ${E(R.least.k)} ${this.dlp(R.least.d)}` : '')}</div>`;
    const oneCard = R.one.length ? `<section class="schl-card"><h3 class="sgw-h">아직 비교할 수 없는 학생 <span class="schl-count">${R.one.length}</span></h3><p class="schl-dim">이 기간에 한 번만 연습했어요. 한 번 더 연습하면 변화가 보여요.</p><details class="sgw-one"><summary>이름 보기</summary><ul class="sgw-list">${R.one.map(p=>`<li><button type="button" class="schl-link" data-stu="${E(p.id)}"><b>${E(p.name || '(이름 없음)')}</b><small>${E(p.dept || '학과 미입력')}</small></button></li>`).join('')}</ul></details></section>` : '';
    if(!R.n) return h + `<div class="sgw-row"><section class="schl-card"><p class="schl-empty">이 기간에 두 번 이상 연습한 학생이 없어요. 한 번 더 연습하면 처음과 최근을 비교할 수 있어요.</p></section><aside class="sgw-side">${oneCard}</aside></div>`;
    // 역량별 처음 → 최근 (아령 모양)
    const all = [].concat(...ok.map(a=>[a.f, a.l])), lo = Math.max(0, Math.floor(Math.min(40, ...all) / 10) * 10), hi = Math.min(100, Math.ceil(Math.max(90, ...all) / 10) * 10);
    const pos = v=>(Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * 100, ticks = []; for(let t = lo; t <= hi; t += 10) ticks.push(t);
    const db = busy ? `<p class="schl-empty">역량 점수를 불러오는 중… (연습 ${R.wait}회)</p>` : !ok.length ? `<p class="schl-empty">역량 점수가 남은 연습이 아직 없어요. AI 채점을 마친 연습부터 역량 점수가 쌓여요.</p>`
      : `<div class="sgw-db"><span class="h">역량</span><span class="h ticks" aria-hidden="true">${ticks.map(t=>`<span>${t}</span>`).join('')}</span><span class="h r">처음 → 최근</span>${R.axes.map(a=>`<span class="nm"><b>${E(a.k)}</b><small>${a.n ? `${a.n}명${this.WHO[a.k] ? ' · ' + this.WHO[a.k] : ''}` : '비교할 기록 없음'}</small></span>`
        + (a.n ? `<span class="tr" role="img" aria-label="${E(a.k)} 처음 ${a.f}점에서 최근 ${a.l}점"><i class="base"></i><i class="seg" style="left:${pos(Math.min(a.f, a.l)).toFixed(1)}%;width:${(pos(Math.max(a.f, a.l)) - pos(Math.min(a.f, a.l))).toFixed(1)}%"></i><i class="f" style="left:${pos(a.f).toFixed(1)}%"></i><i class="l" style="left:${pos(a.l).toFixed(1)}%"></i></span><span class="v"><span class="schl-dim">${a.f} →&nbsp;</span><b>${a.l}</b>${this.dspan(a.d)}</span>` : '<span class="tr"></span><span class="v schl-dim">–</span>')).join('')}</div>`;
    const tip = !busy && ok.length ? `<section class="schl-card sgw-tipc"><h3 class="sgw-h">지도할 때 참고</h3>${R.low ? `<p>최근 연습에서 가장 낮은 역량은 <b>${E(R.low.k)}</b>${this.ie(R.low.k)} (${R.low.f} → ${R.low.l}점). ${E(this.TIP[R.low.k] || '')}을 권해 보세요.</p>` : ''}${R.best && R.best.d > 0 && R.best !== R.low ? `<p>가장 많이 오른 역량은 <b>${E(R.best.k)}</b>${this.ie(R.best.k)} (${R.best.f} → ${R.best.l}점).</p>` : ''}</section>` : '';
    h += `<div class="sgw-row"><section class="schl-card"><div class="sgw-ch"><h3>역량별 처음 → 최근</h3><span class="sgw-key" aria-hidden="true"><span><i class="f"></i>처음 연습 평균</span><span><i class="l"></i>최근 연습 평균</span></span></div>${db}
      <p class="schl-dim sgw-note">전달력은 목소리를 잰 연습만, 표정·시선은 카메라를 켠 연습만 셌어요. 역량 점수는 답변마다 AI 채점이 남긴 항목 점수(100점)의 평균이에요.</p></section><aside class="sgw-side">${tip}${oneCard}</aside></div>`;
    // 학과 × 역량
    const lv = v=>v >= 75 ? 4 : v >= 70 ? 3 : v >= 65 ? 2 : v >= 60 ? 1 : 0;
    h += `<section class="schl-card sgw-heatc"><div class="sgw-ch"><div><h3>학과별 역량</h3><small>칸 숫자 = 최근 연습 평균 · 아래 작은 글씨 = 처음보다 바뀐 점수 · 줄을 누르면 그 학과만 보여요</small></div><span class="sgw-legend" aria-hidden="true"><span>낮음</span><i class="sgw-c lv0"></i><i class="sgw-c lv1"></i><i class="sgw-c lv2"></i><i class="sgw-c lv3"></i><i class="sgw-c lv4"></i><span>높음</span></span></div>`
      + (busy ? '<p class="schl-empty">역량 점수를 불러오는 중…</p>' : `<div class="sgw-heat"><div class="sgw-heat-in"><div class="sgw-hr h"><span>학과</span><span class="r">비교 학생</span>${GW_AXES.map(k=>`<span>${E(GW_SHORT[k] || k)}</span>`).join('')}</div>${R.depts.map(g=>`<button type="button" class="sgw-hr" data-sgwdept="${E(g.d)}" data-sgwcol="${E(g.c)}" aria-label="${E(g.d)} ${g.n}명: ${E(GW_AXES.map((k, i)=>g.cells[i] ? `${k} ${g.cells[i].l}점 (${this.dlp(g.cells[i].l - g.cells[i].f)})` : `${k} 기록 없음`).join(', '))}"><span class="sgw-dn"><b>${E(g.d)}</b><small>${E(g.c)}</small></span><span class="sgw-hn">${g.n}명</span>${g.cells.map(c=>c ? `<span class="sgw-c lv${lv(c.l)}"><b>${c.l}</b><small class="${c.l > c.f ? 'u' : c.l < c.f ? 'dn' : ''}">${this.dl(c.l - c.f)}</small></span>` : '<span class="sgw-c na"><b>–</b></span>').join('')}</button>`).join('')}</div></div>`) + '</section>';
    // 학생 이름 목록
    const item = (x, sub)=>`<li><button type="button" class="schl-link" data-stu="${E(x.p.id)}"><b>${E(x.p.name || '(이름 없음)')}</b><small>${E((x.p.dept || '학과 미입력') + ' · 연습 ' + x.n + '회' + (sub ? ' · ' + sub : ''))}</small></button><span class="v"><span class="schl-dim">${x.first} →&nbsp;</span><b>${x.last}점</b>${this.dspan(x.d)}</span></li>`;
    const list = (key, L, sub, empty)=>{ const on = !!this.more[key], show = on ? L : L.slice(0, 5); return L.length ? `<ul class="sgw-list">${show.map(x=>item(x, sub(x))).join('')}</ul>${L.length > 5 ? `<button type="button" class="schl-btn ghost sm sgw-more" data-sgwmore="${key}" aria-expanded="${on}">${on ? '5명만 보기' : `${L.length}명 모두 보기`}</button>` : ''}` : `<p class="schl-empty">${empty}</p>`; };
    h += `<div class="sgw-two"><section class="schl-card"><h3 class="sgw-h">많이 자란 학생 <span class="schl-count">${R.ups.length}</span></h3><p class="schl-dim">종합 점수가 오른 학생 · 많이 오른 순서 · 칭찬·사례 공유에 참고</p>${list('up', R.ups, x=>!busy && x.best && x.best[1] > 0 ? `${x.best[0]} ${this.dl(x.best[1])} 가장 많이` : '', '이 기간에 종합 점수가 오른 학생이 없어요.')}</section>
      <section class="schl-card"><h3 class="sgw-h">제자리인 학생 <span class="schl-count">${R.flats.length}</span></h3><p class="schl-dim">세 번 이상 연습했는데 종합 점수가 2점 넘게 오르지 않은 학생 · 상담에 참고</p>${list('flat', R.flats, x=>!busy && x.weak ? `${x.weak[0]} ${x.weak[1]}점이 가장 낮음` : '', '해당하는 학생이 없어요.')}</section></div>
      <p class="sgw-foot">집계 기준: 학생 계정의 AI 모의면접 중 점수가 나온 연습만 셌어요(관리자·교직원·학과 담당 제외). 처음 = 기간 안 첫 연습, 최근 = 기간 안 마지막 연습. 역량은 역량마다 그 역량을 잰 첫 연습과 마지막 연습을 비교하고, 꼬리질문 답변은 빼고 본 질문 답변만 평균했어요.${S.inScope() ? ' 맡은 학과 학생만 보여요.' : ''}</p>`;
    return h;
  },
  bind(main){
    const g = id=>main.querySelector('#' + id);
    { const el = g('sgw-per'); if(el) el.onchange = ()=>{ this.per = el.value; School.render(); }; }
    { const el = g('sgw-col'); if(el) el.onchange = ()=>{ this.f.college = el.value; this.f.dept = ''; School.render(); }; }
    { const el = g('sgw-dept'); if(el) el.onchange = ()=>{ this.f.dept = el.value; School.render(); }; }
    { const el = g('sgw-field'); if(el) el.onchange = ()=>{ this.f.field = el.value; School.render(); }; }
    main.querySelectorAll('[data-sgwdept]').forEach(b=>b.onclick = ()=>{ this.f.dept = b.dataset.sgwdept; this.f.college = b.dataset.sgwcol || ''; School.render(); window.scrollTo(0, 0); });
    main.querySelectorAll('[data-sgwmore]').forEach(b=>b.onclick = ()=>{ const k = b.dataset.sgwmore; this.more[k] = !this.more[k]; School.render(); });
    main.querySelectorAll('[data-sgwretry]').forEach(b=>b.onclick = ()=>{ this.err = ''; this.partial = false; this.ax = {}; School.render(); });
    main.querySelectorAll('[data-sgwrp]').forEach(b=>b.onclick = ()=>{ School.rp = this.per; School.open('report'); });
  },
  /* ── 학생 상세 › 역량 변화 (학생의 모든 연습: 처음 → 최근) ── */
  stuHtml(){ return '<section class="sgw-stu" id="sgw-stu"><h3>역량 변화 <small>처음 → 최근 · 역량 7가지</small></h3><div id="sgw-stu-b"><p class="schl-dim">역량 점수를 불러오는 중…</p></div></section>'; },
  paintStu(p){
    const rr = (p.recs || []).filter(r=>r.score != null).sort((a, b)=>new Date(a.created_at) - new Date(b.created_at)), box = ()=>document.getElementById('sgw-stu-b');
    if(rr.length < 2){ const b = box(); if(b) b.innerHTML = '<p class="schl-empty">점수가 나온 연습이 2번 이상 쌓이면 역량별로 처음과 최근을 비교해 보여 줘요.</p>'; return; }
    const draw = ()=>{ const b = box(); if(!b || School.sel !== p.id) return; try{ b.innerHTML = this.stuBody(p, rr); this.bindStu(b, p, rr); }catch(e){ console.warn('[역량 변화]', e); b.innerHTML = '<p class="schl-warn">역량 변화를 그리지 못했어요.</p>'; } };
    const ids = rr.map(r=>r.id);
    if(!this.kick(ids, draw)){ if(ids.some(id=>this._fly.has(id))) this._p.then(draw, draw); else draw(); }
  },
  stuSeries(rr){ const ax = this.ax; return GW_AXES.map(k=>{ const v = rr.map(r=>ax[r.id] && ax[r.id][k] != null ? ax[r.id][k] : null), real = v.filter(x=>x != null); return { k, v, n: real.length, f: real.length >= 2 ? real[0] : null, l: real.length ? real[real.length - 1] : null }; }); },
  stuBody(p, rr){
    const E = s=>this.E(s), ax = this.ax, ser = this.stuSeries(rr), cmp = ser.filter(s=>s.n >= 2), miss = rr.filter(r=>!(r.id in ax)).length;
    let g = null; try{ g = this.calc(School.d.students, { s: 0, e: Infinity, dept: p.dept || this.NONE }).depts.find(d=>d.d === (p.dept || this.NONE)); }catch(_){}   // 2026-12-09 역량 성장 칸에서 마지막에 고른 기간·분야로 거른 값(this.last)을 '학과 평균'으로 쓰던 것
    const dept = k=>{ const c = g && g.cells[GW_AXES.indexOf(k)]; return c ? c.l : null; };
    const best = cmp.slice().sort((a, b)=>(b.l - b.f) - (a.l - a.f))[0], low = ser.filter(s=>s.l != null).sort((a, b)=>a.l - b.l)[0];
    const lines = [];
    if(best && best.l - best.f > 0) lines.push(`가장 많이 오른 역량은 <b>${E(best.k)}</b>${this.ie(best.k)} (${best.f} → ${best.l}점).`);
    if(low) lines.push(`지금 가장 낮은 역량은 <b>${E(low.k)}</b>${this.ie(low.k)} (${low.l}점${dept(low.k) != null ? ` · 학과 평균 ${dept(low.k)}점` : ''}). ${E(this.TIP[low.k] || '')}을 권해 보세요.`);
    const W = 240, H = 56, n = rr.length, y = v=>(H - 5 - (Math.max(30, Math.min(100, v)) - 30) / 70 * (H - 10)).toFixed(1), x = i=>(6 + (n > 1 ? i * (W - 12) / (n - 1) : 0)).toFixed(1);
    const cards = ser.map(s=>{ const pts = s.v.map((v, i)=>v == null ? null : `${x(i)},${y(v)}`).filter(Boolean), li = s.v.map((v, i)=>v == null ? -1 : i).filter(i=>i >= 0).pop(), dv = dept(s.k), d = s.n >= 2 ? s.l - s.f : null;
      return `<div class="sgw-ac"><div class="t"><b>${E(s.k)}</b><span>${s.n >= 2 ? `<span class="schl-dim">${s.f} →&nbsp;</span>` : ''}<b>${s.l != null ? s.l : '–'}</b>${this.dspan(d)}</span></div>`
        + (s.n ? `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${E(s.k)} 점수 흐름 ${s.v.filter(v=>v != null).join(', ')}점${dv != null ? `, 학과 최근 평균 ${dv}점` : ''}">${dv != null ? `<line x1="0" x2="${W}" y1="${y(dv)}" y2="${y(dv)}" class="dp"/>` : ''}${pts.length > 1 ? `<polyline points="${pts.join(' ')}" class="ln"/>` : ''}<circle cx="${x(li)}" cy="${y(s.v[li])}" r="3.5" class="pt"/></svg>` : '')
        + `<small>${s.n ? (dv != null ? `점선 = 학과 최근 평균 ${dv}점 · ${s.l > dv ? `학과보다 ${s.l - dv}점 높음` : s.l < dv ? `학과보다 ${dv - s.l}점 낮음` : '학과와 같음'}` : `연습 ${s.n}회에서 잼`) : (this.WHO[s.k] ? `아직 ${this.WHO[s.k]}이 없어요` : '아직 점수가 없어요')}</small></div>`; }).join('');
    const rows = rr.slice(-12);
    return (miss && this.err ? `<p class="schl-warn">역량 점수 일부를 불러오지 못했어요 (${E(this.err)}).</p>` : '')
      + (lines.length ? `<div class="sgw-tip">${lines.map(t=>`<p>${t}</p>`).join('')}</div>` : '<p class="schl-dim">역량 점수가 남은 연습이 아직 2번이 안 돼요. AI 채점을 마친 연습부터 쌓여요.</p>')
      + `<div class="sgw-cards">${cards}</div>`
      + `<div class="sgw-rt"><table class="schl-table"><thead><tr><th>날짜</th><th>분야 · 기업</th><th class="r">종합</th>${GW_AXES.map(k=>`<th class="r">${E(GW_SHORT[k] || k)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr class="schl-click" data-sgwrec="${E(r.id)}" tabindex="0"><td>${formatDateShort(r.created_at)}</td><td>${E(r.company_name || r.field_name || School.fName(r.field_id))}</td><td class="r"><b>${r.score}</b></td>${GW_AXES.map(k=>{ const v = ax[r.id] ? ax[r.id][k] : null; return `<td class="r${v != null && v < 60 ? ' schl-low' : ''}">${v != null ? v : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`
      + `<p class="schl-dim">– = 그 연습에서 재지 않음 (카메라를 끄면 표정·시선이 비어요).${rr.length > 12 ? ` 최근 12번만 보여요.` : ''} 줄을 누르면 문항별 답변이 보여요.</p>`
      + `<div class="schl-acts"><button type="button" class="schl-btn ghost" data-sgwnote>상담 메모에 붙이기</button></div>`;
  },
  noteText(p, rr){
    const ser = this.stuSeries(rr), cmp = ser.filter(s=>s.n >= 2), d = new Date(), f = rr[0].score, l = rr[rr.length - 1].score;
    const best = cmp.slice().sort((a, b)=>(b.l - b.f) - (a.l - a.f))[0], low = ser.filter(s=>s.l != null).sort((a, b)=>a.l - b.l)[0];
    return `[역량 변화 ${d.getMonth() + 1}/${d.getDate()}] 종합 ${f} → ${l}점 (연습 ${rr.length}회).` + (best && best.l - best.f > 0 ? ` 가장 많이 오른 역량: ${best.k} ${best.f} → ${best.l}점.` : '') + (low ? ` 가장 낮은 역량: ${low.k} ${low.l}점 — ${this.TIP[low.k] || ''} 권함.` : '');
  },
  bindStu(b, p, rr){
    b.querySelectorAll('[data-sgwrec]').forEach(t=>{ t.onclick = ()=>School.openRecord(t.dataset.sgwrec, p.id); t.onkeydown = e=>{ if(e.key === 'Enter') t.click(); }; });
    const nb = b.querySelector('[data-sgwnote]'); if(nb) nb.onclick = ()=>{ const t = document.getElementById('schl-note'); if(!t) return; const v = t.value.trim(); t.value = ((v ? v + '\n' : '') + this.noteText(p, rr)).slice(0, 2000); try{ t.focus(); }catch(_){} showToast("상담 메모 칸에 넣었어요. '메모 남기기'를 누르면 저장돼요", 'ok'); };
  },
  /* ── 이용 보고서의 '역량별 성장' 절 (보고서 기간 그대로, 거르기 없음) ── */
  rpSec(P, B){
    const S = School, E = s=>this.E(s), R = this.calc(S.d.students, { s: P.s, e: P.e });
    if(R.wait && !this.err) this.kick(this.ids(R), ()=>this.repaint());
    const busy = R.wait > 0 && !this.err, head = '<section class="rp-sec" id="rp-growth"><h2>역량별 성장</h2>';
    if(!R.n) return head + '<p class="rp-empty">이 기간에 두 번 이상 연습한 학생이 없어 처음과 최근을 비교할 수 없어요.</p></section>';
    const pct = (a, b)=>b ? Math.round(a / b * 100) : 0, ok = R.axes.filter(a=>a.n), pd = B && B.multi ? B.lastS - B.first : null;
    const kpi = (l, v, d, s)=>`<div class="rp-kpi"><span>${l}</span><b>${v}</b>${d || ''}${s ? `<small>${s}</small>` : ''}</div>`;
    const sum = [`이 기간 두 번 이상 연습한 학생 <b>${R.n}명</b>의 종합 점수가 처음 연습 평균 ${R.f}점에서 최근 연습 평균 <b>${R.l}점</b>으로 ${R.l === R.f ? '그대로예요' : `<b>${Math.abs(R.l - R.f)}점 ${R.l > R.f ? '올랐어요' : '내렸어요'}</b>`}.`, `<b>${R.up}명(${pct(R.up, R.n)}%)</b>의 점수가 올랐어요.`];
    if(!busy && ok.length){ const a = []; if(R.best && R.best.d > 0) a.push(`가장 많이 오른 역량은 <b>${E(R.best.k)}</b>(${this.dlp(R.best.d)})`); if(R.least && R.least !== R.best) a.push(`가장 덜 오른 역량은 <b>${E(R.least.k)}</b>(${this.dlp(R.least.d)})`); if(a.length) sum.push(a.join(', ') + '이에요.'); }
    if(pd != null) sum.push(`${E(P.plabel)}에 비교한 학생 ${B.multi}명은 평균 ${pd ? `${Math.abs(pd)}점 ${pd > 0 ? '올랐어요' : '내렸어요'}` : '그대로였어요'}.`);
    const axT = busy ? '<p class="rp-empty">역량 점수를 불러오는 중…</p>' : ok.length ? `<table class="rp-t"><thead><tr><th>역량</th><th class="r">처음</th><th class="r">최근</th><th class="r">변화</th><th class="r">학생</th></tr></thead><tbody>${R.axes.map(a=>a.n ? `<tr><td>${E(a.k)}</td><td class="r">${a.f}</td><td class="r"><b>${a.l}</b></td><td class="r">${S.rpDelta(a.l, a.f, '점')}</td><td class="r">${a.n}명</td></tr>` : `<tr><td>${E(a.k)}</td><td class="r" colspan="4">기록 없음</td></tr>`).join('')}</tbody></table>` : `<p class="rp-empty">역량 점수가 남은 연습이 없어요${this.err ? ' (불러오지 못함)' : ''}.</p>`;
    const dT = `<table class="rp-t"><thead><tr><th>학과</th><th class="r">학생</th><th class="r">처음 → 최근</th><th>많이 오른 역량</th></tr></thead><tbody>${R.depts.map(g=>`<tr><td><b>${E(g.d)}</b></td><td class="r">${g.n}</td><td class="r">${g.f} → <b>${g.l}</b></td><td>${!busy && g.best ? `${E(g.best[0])} ${this.dl(g.best[1])}` : '–'}</td></tr>`).join('')}<tr class="rp-total"><td>합계</td><td class="r">${R.n}</td><td class="r">${R.f} → ${R.l}</td><td>${!busy && R.best && R.best.d > 0 ? E(R.best.k) : '–'}</td></tr></tbody></table>`;
    return head + (this.err ? '<p class="rp-note">역량 점수를 불러오지 못해 종합 점수만 실었어요. 학교 관리 › 역량 성장에서 다시 불러온 뒤 보고서를 다시 열어 주세요.</p>' : '')
      + `<div class="rp-sum">${sum.map(x=>`<p>${x}</p>`).join('')}</div>
      <div class="rp-kpis">${kpi('비교한 학생', `${R.n}명`, '', `연습한 학생의 ${pct(R.n, R.act)}%`)}${kpi('종합 점수 변화', `${R.f} → ${R.l}점`, S.rpDelta(R.l, R.f, '점'), pd != null ? `${E(P.plabel)} ${this.dlp(pd)}` : '')}${kpi('점수가 오른 학생', `${R.up}명`, '', `비교한 학생의 ${pct(R.up, R.n)}%`)}${kpi('60점 미만 → 70점 이상', R.low0 ? `${R.lift}명` : '–', '', R.low0 ? `처음 60점 미만이던 학생 ${R.low0}명 중` : '처음 60점 미만인 학생 없음')}</div>
      <div class="rp-two"><div><h3 class="rp-h3">역량별 처음 → 최근 (100점)</h3>${axT}</div><div><h3 class="rp-h3">학과별 종합 점수 변화</h3>${dT}</div></div>`
      + (!busy && R.low ? `<p class="rp-grow">다음 지도 제안: 최근 연습에서 가장 낮은 역량은 <b>${E(R.low.k)}</b>(평균 ${R.low.l}점)이에요. ${E(this.TIP[R.low.k] || '')}을 권해요.</p>` : '')
      + '<p class="rp-empty">기준: 기간 안에서 두 번 이상 연습한 학생의 첫 연습과 마지막 연습을 비교했어요. 역량 점수는 본 질문 답변마다 AI 채점이 남긴 항목 점수의 평균이고, 전달력은 목소리를 잰 연습만, 표정·시선은 카메라를 켠 연습만 셌어요.</p></section>';
  },
  csvRows(P){
    const R = this.calc(School.d.students, { s: P.s, e: P.e }), out = [[], ['역량별 성장 (기간 안 첫 연습 → 마지막 연습)'], ['비교한 학생', R.n], ['처음 평균', R.f == null ? '' : R.f], ['최근 평균', R.l == null ? '' : R.l], ['점수 오른 학생', R.up]];
    if(R.wait || this.err){ out.push(['역량 점수', '아직 다 불러오지 못했어요. 화면에 역량별 성장이 다 보인 뒤 다시 내려받아 주세요.']); return out; }
    out.push([], ['역량', '처음', '최근', '변화', '학생']); R.axes.forEach(a=>out.push([a.k, a.f == null ? '' : a.f, a.l == null ? '' : a.l, a.d == null ? '' : a.d, a.n]));
    out.push([], ['단과대학', '학과', '학생', '처음', '최근'].concat(GW_AXES.map(k=>k + ' 최근'), GW_AXES.map(k=>k + ' 변화')));
    R.depts.forEach(g=>out.push([g.c, g.d, g.n, g.f, g.l].concat(g.cells.map(c=>c ? c.l : ''), g.cells.map(c=>c ? c.l - c.f : ''))));
    out.push([], ['학생별'], ['이름', '학과', '연습', '처음', '최근', '변화']); R.L.slice().sort((a, b)=>b.d - a.d).forEach(x=>out.push([x.p.name, x.p.dept, x.n, x.first, x.last, x.d]));
    return out;
  },
};
/* 2026-12-07 DEV-04 교직원 연습 과제 — 표는 supabase/clone/047_practice_tasks.sql, 검토는 docs/dev-04-practice-tasks-review-2026-12-07.md
   진행은 학생 면접 기록(interview_records)의 created_at·purpose·company_id로 셈 → 학생 쪽 쓰기 없음. 학교 관리 › 연습 과제(SchoolTasks)와 학생 홈 카드(js/16 HomeTasks)가 같이 쓰는 계산 */
const TaskCalc = {
  KIND:{ any:'아무 면접', major:'전공·경험 면접', job:'기관·직무 맞춤 면접' },
  /** 기기 날짜 'YYYY-MM-DD' (화면은 기기 날짜 기준 — UTC 날짜를 쓰지 않음) */
  ymd(d){ d = d || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  /** 'YYYY-MM-DD' → 그날 기기 시간 0시 (new Date('YYYY-MM-DD')는 UTC 0시라 쓰지 않음) */
  day(s){ const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; },
  /** 세는 기간 [시작일 0시, 마감일 다음 날 0시) */
  span(t){ const s = t && this.day(t.starts_on), e = t && this.day(t.due_on); if(!s || !e) return null; e.setDate(e.getDate() + 1); return { s: s.getTime(), e: e.getTime() }; },
  /** on 진행 중 · soon 시작 전 · end 끝남(마감 지남 또는 닫음) */
  stateOf(t, today){ today = today || this.ymd(); if(!t.active || t.due_on < today) return 'end'; if(t.starts_on > today) return 'soon'; return 'on'; },
  left(t, today){ const a = this.day(today || this.ymd()), b = this.day(t.due_on); return a && b ? Math.round((b - a) / 86400000) : null; },
  /** 이 기록이 과제 종류에 맞는지: any = 복습 빼고 모두 · major = 전공·경험 · job = 기관·직무(기관을 정했으면 그 기관만) */
  match(t, r){ if(!r) return false; const p = r.purpose || null;
    if(this.ms(t) && !(r.score != null && Number(r.score) >= this.ms(t))) return false;   // 2026-12-08 점수 기준이 있으면 그 점수 이상인 연습만 (점수 없는 기록은 세지 않음)
    if(t.kind === 'major') return p === 'major';
    if(t.kind === 'job') return (p === 'job' || !!r.company_id) && (!t.company_id || r.company_id === t.company_id);
    return p !== 'review'; },
  /** 한 학생의 기록 중 이 과제에 세는 것 (날짜순) */
  hits(t, recs){ const sp = this.span(t); if(!sp) return []; return (recs || []).filter(r=>{ const x = new Date(r.created_at).getTime(); return x >= sp.s && x < sp.e && this.match(t, r); }).sort((a, b)=>new Date(a.created_at) - new Date(b.created_at)); },
  /** 대상인지: 학과가 비어 있으면(null) 모든 학생, 아니면 그 학과 학생만 (학과 미입력 학생은 '모든 학생' 과제만) */
  forMe(t, dept){ return !t.depts || !t.depts.length ? true : !!dept && t.depts.includes(dept); },
  /** 2026-12-09 과제 대상인지 볼 학과: 학과 칸이 비어 메모("OO대학 OO학과")에서 읽은 학과는 쓰지 않음 — 학생 쪽(홈 카드·DB 정책)은 학과 칸만 봐 과제를 못 받는데, 교직원 화면은 대상·'아직 0회'로 세던 것 */
  pd(p){ return p && 'dept0' in p ? p.dept0 : ((p && p.dept) || ''); },
  dateK(s){ const d = this.day(s); return d ? `${d.getMonth() + 1}월 ${d.getDate()}일(${'일월화수목금토'[d.getDay()]})` : ''; },
  what(t){ return t.kind === 'job' && t.company_name ? `${t.company_name} 맞춤 면접` : this.KIND[t.kind] || '면접'; },
  /** 2026-12-08 점수 기준(1~100, 없으면 0) — 049 전 과제·DB에는 칸이 없음 */
  ms(t){ const v = t && t.min_score != null && t.min_score !== '' ? Number(t.min_score) : 0; return Number.isInteger(v) && v >= 1 && v <= 100 ? v : 0; },
  /** 화면에 쓰는 이름: 종류 + 점수 기준 (예: '전공·경험 면접 (70점 이상)') */
  whatMs(t){ return this.what(t) + (this.ms(t) ? ` (${this.ms(t)}점 이상)` : ''); },
};
/* ── 학교 관리 › 연습 과제 (목록 · 새 과제 · 상세) ── */
const SchoolTasks = {
  list:null, err:'', missing:false, loading:false, dAt:null, tab:'on', fdept:'', sel:null, form:null, saving:false, stab:'zero', more:false,
  recs:null, recKey:'', recErr:'', recPartial:false, recBusy:false, coList:null, forUid:'',
  E(s){ return escapeHtml(s == null ? '' : String(s)); },
  /** 표가 아직 없음 (047 실행 전) — 오류 글에 표 이름만 있다고 '없음'으로 보지 않음 */
  isMissing(e){ const c = e && e.code, m = String((e && e.message) || ''); return c === '42P01' || c === 'PGRST205' || /relation "?(public\.)?practice_tasks"? does not exist|Could not find the table '?public\.practice_tasks/i.test(m); },
  uid(){ return (state.currentUser && state.currentUser.id) || ''; },
  canEdit(t){ return School.can('manage') || (!!t.created_by && t.created_by === this.uid()); },
  repaint(){ try{ if(School.d && !School.sel && ((state.adminView === 'sch-tasks' && School.view === 'tasks') || (state.adminView === 'sch-report' && School.view === 'report'))){ const a = document.activeElement, fid = this.form && a && /^spt-/.test(a.id || '') ? a.id : ''; if(this.form) this.grab(); School.render(); if(fid){ const n = document.getElementById(fid); if(n){ n.focus(); } } } }catch(e){ console.warn('[연습 과제]', e); } try{ SchoolHelp.repaint(); }catch(_){} },   // 2026-12-08 현황 '다음 상담에 참고'·학생 목록도 (SchoolHelp) · 2026-12-07 보고서의 '연습 과제' 절도 다 읽으면 다시 그림 · 2026-12-09 새 과제 양식을 쓰는 사이 과제·기록을 다 읽어 다시 그리면 적던 제목·메모가 지워지던 것: 그리기 전에 양식 값을 받아 둠(grab), 쓰던 칸으로 돌아감
  /** 학교 관리 자료를 새로 읽었거나 계정이 바뀌었으면 과제를 처음부터 (목록 화면·보고서 절이 같이 씀) */
  sync(){
    const S = School;
    if(S.d && this.dAt !== S.d.at){ this.dAt = S.d.at; this.reset(); }   // 학교 관리 자료를 새로 읽으면(새로 고침·테스트 계정 빼기) 과제도 다시
    // 2026-12-07 같은 창에서 로그아웃 → 다른 교직원 로그인: 앞 사람이 열어 둔 과제 상세·쓰던 양식·받아 둔 기록이 그대로 남던 것 (실제 계정 크롬 확인에서 찾음)
    if(this.forUid !== this.uid()){ this.forUid = this.uid(); this.reset(); this.sel = null; this.form = null; this.saving = false; this.tab = 'on'; this.fdept = ''; this.stab = 'zero'; this.more = false; this.coList = null; }
  },
  reset(){ this.list = null; this.err = ''; this.missing = false; this.recs = null; this.recKey = ''; this.recErr = ''; this.recPartial = false; },
  async load(){
    if(this.loading) return; this.loading = true; const me = this.uid();   // 2026-12-07 읽는 사이 계정이 바뀌면 앞 사람 결과는 버림
    let r; try{ r = await sbAll(()=>sb.from('practice_tasks').select('*').order('due_on', { ascending:false }).order('id', { ascending:false })); }catch(e){ r = { error: e }; }
    this.loading = false;
    if(me !== this.uid()){ this.repaint(); return; }
    if(!r || (r.error && !(r.data && r.data.length))){ const e = (r && r.error) || {}; if(this.isMissing(e)) this.missing = true; else this.err = errText(e) || '알 수 없는 오류'; }   /* 2026-12-09 교직원 화면에 영어 원문이 나오던 것 → 우리말(errText) */
    else { this.list = r.data || []; this.err = ''; this.missing = false; if(r.partial) this.err = '일부 과제만 불러왔어요'; }
    this.repaint();
  },
  /** 과제들의 기간을 덮는 학생 기록만 읽음 (1,000행 넘어도 sbAll로 끝까지) */
  async loadRecs(force){
    const L = (this.list || []).map(t=>TaskCalc.span(t)).filter(Boolean);
    if(!L.length){ this.recs = {}; this.recKey = 'none'; return; }
    const s = Math.min(...L.map(x=>x.s)), e = Math.max(...L.map(x=>x.e)), key = s + '~' + e;
    if(this.recBusy || (!force && this.recKey === key)) return;
    this.recBusy = true; this.recErr = ''; const me = this.uid();   // 2026-12-07 읽는 사이 계정이 바뀌면 앞 사람 권한으로 읽은 기록은 버림
    let r; try{ r = await sbAll(()=>sb.from('interview_records').select('id,user_id,created_at,score,purpose,company_id').gte('created_at', new Date(s).toISOString()).lt('created_at', new Date(e).toISOString()).order('created_at').order('id')); }catch(x){ r = { error: x }; }
    this.recBusy = false;
    if(me !== this.uid()){ this.repaint(); return; }
    if(!r || r.error){ this.recErr = (r && r.error && errText(r.error)) || '알 수 없는 오류'; }   /* 2026-12-09 영어 원문 → 우리말(errText) */
    else { const by = {}; (r.data || []).forEach(x=>{ (by[x.user_id] = by[x.user_id] || []).push(x); }); this.recs = by; this.recKey = key; this.recPartial = !!r.partial; }
    this.repaint();
  },
  /** 과제 하나의 진행: 대상 학생(지금 보이는 학생 중 대상 학과) · 다 함 · 하는 중 · 0회 · 학과별 */
  prog(t, students, by){
    students = students || (School.d ? School.d.students : []); by = by || this.recs || {};
    const avg = a=>a.length ? Math.round(a.reduce((s, v)=>s + v, 0) / a.length) : null;
    const rows = students.filter(p=>TaskCalc.forMe(t, TaskCalc.pd(p))).map(p=>{ const h = TaskCalc.hits(t, by[p.id]); return { p, n: Math.min(h.length, t.need), all: h.length, last: h.length ? h[h.length - 1] : null, sc: h.filter(r=>r.score != null).map(r=>r.score) }; });
    const done = rows.filter(x=>x.n >= t.need), doing = rows.filter(x=>x.n > 0 && x.n < t.need), zero = rows.filter(x=>!x.n), dm = {};
    rows.forEach(x=>{ const k = x.p.dept || '(학과 미입력)', o = dm[k] = dm[k] || { d: k, n: 0, done: 0, sc: [] }; o.n++; if(x.n >= t.need) o.done++; o.sc.push(...x.sc); });
    return { rows, n: rows.length, done, doing, zero, pct: rows.length ? Math.round(done.length / rows.length * 100) : 0,
      depts: Object.values(dm).map(o=>({ d: o.d, n: o.n, done: o.done, avg: avg(o.sc), pct: o.n ? Math.round(o.done / o.n * 100) : 0 })).sort((a, b)=>b.n - a.n || a.d.localeCompare(b.d, 'ko')) };
  },
  whoTxt(t){ return t.depts && t.depts.length ? t.depts.join(' · ') : '모든 학생'; },
  stTxt(t, today){ const st = TaskCalc.stateOf(t, today), lf = TaskCalc.left(t, today); return st === 'soon' ? ['soon', '시작 전'] : st === 'end' ? ['end', t.active ? '끝남' : '닫음'] : lf <= 3 ? ['near', lf === 0 ? '오늘 마감' : '마감 가까움'] : ['on', '진행 중']; },
  recNote(){ return this.recErr ? `<p class="schl-warn spt-warn">학생 연습 기록을 불러오지 못해 진행을 세지 못했어요 (${this.E(this.recErr)}). <button type="button" class="schl-btn ghost sm" data-sptrecretry>다시 불러오기</button></p>`
    : this.recPartial ? '<p class="schl-warn spt-warn">연습 기록을 일부만 받아 숫자가 실제보다 적을 수 있어요. <button type="button" class="schl-btn ghost sm" data-sptrecretry>다시 불러오기</button></p>' : ''; },
  view(){
    const S = School, E = s=>this.E(s);
    this.sync();   // 2026-12-07 보고서 절도 같이 쓰도록 sync()로 옮김
    const ph = S.ph('학생들에게 연습 과제를 내고 확인해요', '과제를 낸 뒤 학생이 한 면접 연습이 저절로 세어져요. 학생이 따로 제출할 것은 없어요.', "School.open('overview')");
    if(this.missing) return ph + '<section class="schl-card"><p class="schl-empty">연습 과제 기능이 아직 준비되지 않았어요. (DB에 연습 과제 표가 없어요 — 관리자에게 알려 주세요)</p></section>';
    if(!this.list && this.err) return ph + `<p class="schl-warn spt-warn">연습 과제를 불러오지 못했어요 (${E(this.err)}). <button type="button" class="schl-btn ghost sm" data-sptretry>다시 불러오기</button></p>`;
    if(!this.list){ if(!this.loading) this.load(); return ph + '<p class="schl-load">연습 과제를 불러오는 중…</p>'; }
    if(!this.recErr && !this.recBusy) this.loadRecs();
    if(this.form) return ph + this.formHtml();
    if(this.sel != null){ const t = this.list.find(x=>String(x.id) === String(this.sel)); if(t) return ph + this.detailHtml(t); this.sel = null; }
    return ph + this.listHtml();
  },
  listHtml(){
    const S = School, E = s=>this.E(s), today = TaskCalc.ymd(), ready = !!this.recs && !this.recBusy;
    const L = this.list.filter(t=>!this.fdept || (t.depts && t.depts.length ? t.depts.includes(this.fdept) : true)), cnt = { on: 0, soon: 0, end: 0 };
    L.forEach(t=>{ cnt[TaskCalc.stateOf(t, today)]++; });
    const show = L.filter(t=>TaskCalc.stateOf(t, today) === this.tab).sort((a, b)=>this.tab === 'end' ? (a.due_on < b.due_on ? 1 : a.due_on > b.due_on ? -1 : 0) : (a.due_on < b.due_on ? -1 : a.due_on > b.due_on ? 1 : 0));
    const ds = [...new Set([].concat(...this.list.map(t=>t.depts || [])))].sort((a, b)=>a.localeCompare(b, 'ko'));
    let h = `<div class="schl-head"><div><h2>연습 과제</h2></div><div class="schl-headr"><label class="schl-tog"><input type="checkbox" data-hidetest ${S.hideTest ? 'checked' : ''}> 테스트 계정 빼고 보기</label><button type="button" class="schl-btn" data-sptnew>+ 새 과제 만들기</button></div></div>`
      + `<p class="schl-sum">${S.inScope() ? '맡은 학과에 낸 과제만 보여요. ' : ''}줄을 누르면 누가 했는지 보여요.</p>`   // 2026-12-07 학교 관리는 위 제목(ph)이 있어 .schl-head 첫 칸을 숨김 → 안내는 따로
      + (this.err ? `<p class="schl-warn spt-warn">${E(this.err)}. <button type="button" class="schl-btn ghost sm" data-sptretry>다시 불러오기</button></p>` : '') + this.recNote()
      + `<div class="schl-tools spt-tools"><div class="spt-tabs" role="group" aria-label="과제 상태">${[['on', '진행 중'], ['soon', '시작 전'], ['end', '끝난 과제']].map(([k, l])=>`<button type="button" data-spttab="${k}" aria-pressed="${this.tab === k}">${l} ${cnt[k]}</button>`).join('')}</div>`
      + (ds.length ? `<select id="spt-dept" aria-label="학과"><option value="">모든 학과</option>${ds.map(d=>`<option${this.fdept === d ? ' selected' : ''}>${E(d)}</option>`).join('')}</select>` : '') + '</div>';
    if(!this.list.length) return h + `<section class="schl-card"><p class="schl-empty">아직 낸 과제가 없어요. '새 과제 만들기'로 첫 과제를 내 보세요.</p></section>`;
    if(!show.length) return h + `<section class="schl-card"><p class="schl-empty">${this.tab === 'on' ? '지금 진행 중인 과제가 없어요.' : this.tab === 'soon' ? '시작 전인 과제가 없어요.' : '끝난 과제가 없어요.'}</p></section>`;
    return h + `<section class="schl-card spt-wrap"><table class="schl-table spt-table"><thead><tr><th>과제</th><th>대상</th><th>기간</th><th>다 한 학생</th><th class="r">상태</th></tr></thead><tbody>${show.map(t=>{
      const P = ready ? this.prog(t) : null, [tc, tl] = this.stTxt(t, today), lf = TaskCalc.left(t, today);
      return `<tr class="schl-click" data-spt="${E(t.id)}" tabindex="0"><td><b>${E(t.title)}</b><small>${E(TaskCalc.whatMs(t))} · ${t.need}회</small></td><td>${E(this.whoTxt(t))}<small>${P ? `대상 학생 ${P.n}명` : ''}</small></td>`
        + `<td class="spt-nw">${E(TaskCalc.dateK(t.starts_on))} ~ ${E(TaskCalc.dateK(t.due_on))}<small>${tc === 'on' || tc === 'near' ? (lf === 0 ? '오늘 마감' : `${lf}일 남음`) : tc === 'soon' ? `${TaskCalc.left({ due_on: t.starts_on }, today)}일 뒤 시작` : ''}</small></td>`
        + `<td>${P ? `<span class="schl-meter" aria-hidden="true"><i style="width:${P.pct}%"></i></span><span class="schl-num">${P.done.length}명 · ${P.pct}%</span><small>하는 중 ${P.doing.length}명 · 아직 0회 ${P.zero.length}명</small>` : this.recErr ? '<span class="schl-dim">–</span>' : '<span class="schl-dim">세는 중…</span>'}</td>`
        + `<td class="r"><span class="spt-tag ${tc}">${tl}</span></td></tr>`; }).join('')}</tbody></table></section>`;
  },
  detailHtml(t){
    const S = School, E = s=>this.E(s), today = TaskCalc.ymd(), [tc, tl] = this.stTxt(t, today), lf = TaskCalc.left(t, today), P = this.recs && !this.recBusy ? this.prog(t) : null, mine = this.canEdit(t);
    let h = `<div class="spt-dh"><button type="button" class="schl-link spt-back" data-sptback>← 연습 과제</button><h2>${E(t.title)}</h2><p>${E(TaskCalc.whatMs(t))} ${t.need}회 · ${E(this.whoTxt(t))} · ${E(TaskCalc.dateK(t.starts_on))} ~ ${E(TaskCalc.dateK(t.due_on))} · <span class="spt-tag ${tc}">${tl}</span>${tc === 'on' || tc === 'near' ? ` <b>${lf === 0 ? '오늘 마감' : `${lf}일 남음`}</b>` : ''}</p>${t.memo ? `<p class="spt-memo">“${E(t.memo)}”</p>` : ''}</div>`   // 제목 칸은 .schl-head 밖에 (첫 칸이 숨겨지므로)
      + `<div class="schl-head"><div></div><div class="schl-headr">${mine ? '<button type="button" class="schl-btn ghost" data-sptedit>고치기</button>' : ''}<button type="button" class="schl-btn ghost" data-sptagain title="같은 내용으로 오늘부터 새 과제를 내요">이 과제 다시 내기</button><button type="button" class="schl-btn ghost" data-sptcsv${P ? '' : ' disabled'}>엑셀로 내려받기</button>${mine ? `<button type="button" class="schl-btn ghost" data-sptact${this.saving ? ' disabled' : ''}>${t.active ? '과제 닫기' : '다시 열기'}</button>` : ''}</div></div>` + this.recNote();
    if(!P) return h + `<section class="schl-card"><p class="schl-empty">${this.recErr ? '진행을 세지 못했어요.' : '학생 연습 기록을 세는 중…'}</p></section>`;
    if(!P.n) return h + `<section class="schl-card"><p class="schl-empty">대상 학생이 없어요. ${t.depts ? '이 학과에 학과를 입력한 학생이 없거나, 맡은 학과 밖이에요.' : ''}</p></section>`;
    const pc = a=>Math.round(a / P.n * 100);
    h += `<div class="schl-kpis">${S.kpi('대상 학생', `${P.n}명`, S.hideTest ? '테스트 계정 빼고' : '')}${S.kpi('다 한 학생', `${P.done.length}명`, `${P.pct}% · ${t.need}회 모두`)}${S.kpi('하는 중', `${P.doing.length}명`, t.need > 1 ? `1~${t.need - 1}회 함` : '')}${S.kpi('아직 0회', `${P.zero.length}명`, `${pc(P.zero.length)}%`)}</div>`;
    const tabs = [['zero', '아직 0회', P.zero], ['doing', '하는 중', P.doing], ['done', '다 한 학생', P.done]], cur = tabs.find(x=>x[0] === this.stab) || tabs[0], L = cur[2].slice().sort((a, b)=>b.n - a.n || String(a.p.name || '').localeCompare(String(b.p.name || ''), 'ko')), shown = this.more ? L : L.slice(0, 30);
    h += `<div class="schl-two spt-two2"><section class="schl-card"><div class="schl-card-h"><h3>학과별</h3><small>평균 점수 = 이 과제에 세어진 연습들의 종합 점수 평균</small></div><table class="schl-table"><thead><tr><th>학과</th><th class="r">대상</th><th>다 한 학생</th><th class="r">평균 점수</th></tr></thead><tbody>${P.depts.map(o=>`<tr><td><b>${E(o.d)}</b></td><td class="r">${o.n}</td><td><span class="schl-meter" aria-hidden="true"><i style="width:${o.pct}%"></i></span><span class="schl-num">${o.done}명 · ${o.pct}%</span></td><td class="r">${o.avg != null ? o.avg + '점' : '–'}</td></tr>`).join('')}</tbody></table></section>`
      + `<section class="schl-card"><div class="schl-card-h"><h3>학생</h3></div><div class="spt-tabs" role="group" aria-label="학생 나누기">${tabs.map(([k, l, a])=>`<button type="button" data-sptstab="${k}" aria-pressed="${cur[0] === k}">${l} ${a.length}</button>`).join('')}</div>`
      + (L.length ? `<ul class="spt-names">${shown.map(x=>`<li><button type="button" class="schl-link" data-stu="${E(x.p.id)}"><b>${E(x.p.name || '(이름 없음)')}</b><small>${E((x.p.dept || '학과 미입력') + ` · ${x.n}/${t.need}회` + (x.last ? ` · 마지막 ${formatDateShort(x.last.created_at)}` : ''))}</small></button></li>`).join('')}</ul>`
        + `<div class="schl-acts">${L.length > 30 ? `<button type="button" class="schl-btn ghost sm" data-sptmore aria-expanded="${this.more}">${this.more ? '30명만 보기' : `${L.length}명 모두 보기`}</button>` : ''}<button type="button" class="schl-btn ghost sm" data-sptcopy>이름 복사</button></div>`
        : `<p class="schl-empty">${cur[0] === 'zero' ? '모두 한 번 이상 연습했어요.' : cur[0] === 'doing' ? '하는 중인 학생이 없어요.' : '아직 다 한 학생이 없어요.'}</p>`)
      + '<p class="schl-dim">알림은 따로 보내지 않아요. 이름을 복사해 학과 단체방 등에 알려 주세요. 이름을 누르면 학생 상세가 열려요.</p></section></div>';
    return h + `<p class="schl-dim spt-foot">세는 기준: ${E(TaskCalc.dateK(t.starts_on))} 0시부터 ${E(TaskCalc.dateK(t.due_on))} 끝까지 학생이 한 ${t.kind === 'any' ? '면접 연습(복습 면접 빼고)' + (TaskCalc.ms(t) ? ` 중 ${TaskCalc.ms(t)}점 이상` : '') : E(TaskCalc.whatMs(t))}. 학생마다 ${t.need}회까지만 세요.</p>`;
  },
  /* ── 새 과제 · 고치기 ── */
  newForm(t, again){
    const d = new Date(), e = new Date(); e.setDate(e.getDate() + 7);
    this.form = t ? { id: t.id, title: t.title || '', kind: t.kind || 'any', co: t.company_name || '', need: t.need || 1, s: t.starts_on, e: t.due_on, depts: t.depts && t.depts.length ? t.depts.slice() : null, memo: t.memo || '', msg: '' }
      : { id: null, title: '', kind: 'any', co: '', need: 3, s: TaskCalc.ymd(d), e: TaskCalc.ymd(e), depts: School.can('manage') ? null : [], memo: '', msg: '' };
    this.form.ms = t && TaskCalc.ms(t) ? String(TaskCalc.ms(t)) : '';   // 2026-12-08 점수 기준 (비우면 횟수만)
    if(t && again){ const f = this.form, n = Math.max(0, Math.round((TaskCalc.day(t.due_on) - TaskCalc.day(t.starts_on)) / 86400000)), x = new Date(d); x.setDate(x.getDate() + n);   // 2026-12-07 DEV-04 2단계 '이 과제 다시 내기': 같은 내용 · 오늘부터 같은 길이 · 새 과제
      f.id = null; f.s = TaskCalc.ymd(d); f.e = TaskCalc.ymd(x); if(!School.can('manage')){ const mine = School.depts().map(y=>y[1]); f.depts = (f.depts || []).filter(y=>mine.includes(y)); } }   // 학과 담당은 맡은 학과만 남김 (모든 학생 과제는 학과를 다시 고름)
    if(!this.coList) this.loadCo();
  },
  /** 2026-12-07 DEV-04 2단계 과제 틀: 누르면 이름·종류·횟수·마감일을 채움 (대상 학과·한마디는 그대로) */
  TPL:[{ k:'w3', l:'이번 주 아무 면접 3회', kind:'any', need:3, days:6 }, { k:'m2', l:'전공·경험 면접 2회 (2주)', kind:'major', need:2, days:13 }, { k:'j1', l:'기관 맞춤 면접 1회 (1주)', kind:'job', need:1, days:6 }, { k:'r8', l:'한 달 꾸준히 8회', kind:'any', need:8, days:27 }],
  useTpl(k){
    const f = this.form, t = this.TPL.find(x=>x.k === k); if(!f || !t) return;
    this.grab(); const s = TaskCalc.day(f.s) || TaskCalc.day(TaskCalc.ymd()), e = new Date(s); e.setDate(e.getDate() + t.days);
    if(!String(f.title || '').trim() || this.TPL.some(x=>x.l === f.title)) f.title = t.l;   // 직접 적은 이름은 지우지 않음
    f.kind = t.kind; if(t.kind !== 'job') f.co = ''; f.need = t.need; f.s = TaskCalc.ymd(s); f.e = TaskCalc.ymd(e); f.msg = '';
  },
  loadCo(){ try{ Promise.resolve(CompanyData.list()).then(l=>{ this.coList = l || []; if(this.form && this.form.kind === 'job') this.repaintForm(); }, ()=>{ this.coList = []; }); }catch(_){ this.coList = []; } },
  repaintForm(){ this.grab(); this.repaint(); },
  targetN(depts){ const S = School.d; return S ? S.students.filter(p=>TaskCalc.forMe({ depts }, TaskCalc.pd(p))).length : 0; },
  formHtml(){
    const f = this.form, E = s=>this.E(s), all = School.can('manage'), ds = School.depts(), n = this.targetN(f.depts);
    return `<section class="schl-card spt-form" aria-label="${f.id ? '과제 고치기' : '새 연습 과제'}"><h3>${f.id ? '과제 고치기' : '새 연습 과제'}</h3><p class="schl-dim">학생 홈에 과제 카드로 보여요. 진행은 학생의 면접 기록으로 저절로 세어져요.</p>
      ${f.id ? '' : `<div class="spt-f"><span>자주 쓰는 과제 틀 <small>(누르면 아래 칸을 채워요 · 고쳐 써도 돼요)</small></span><div class="spt-chips" role="group" aria-label="과제 틀">${this.TPL.map(t=>`<button type="button" class="spt-chip" data-spttpl="${t.k}">${E(t.l)}</button>`).join('')}</div></div>`}
      <label class="spt-f"><span>과제 이름</span><input id="spt-title" maxlength="60" value="${E(f.title)}" placeholder="예: 공기업 면접 대비 3회"></label>
      <div class="spt-f"><span>어떤 연습을 하나요?</span><div class="spt-chips" role="radiogroup" aria-label="연습 종류">${Object.entries(TaskCalc.KIND).map(([k, l])=>`<button type="button" role="radio" class="spt-chip" data-sptkind="${k}" aria-checked="${f.kind === k}">${k === 'any' ? '아무 면접이나' : l}</button>`).join('')}</div>
        ${f.kind === 'job' ? `<input id="spt-co" list="spt-colist" value="${E(f.co)}" placeholder="기관 이름 (비우면 학생이 골라요)" autocomplete="off" aria-label="기관"><datalist id="spt-colist">${(this.coList || []).map(c=>`<option value="${E(c.name)}"></option>`).join('')}</datalist>` : ''}
        <small>복습 면접은 세지 않아요.${f.kind === 'job' ? ' 기관을 정하면 그 기관 맞춤 면접만 세요.' : ''}</small></div>
      <div class="spt-two"><label class="spt-f"><span>몇 번 하나요? (1~10회)</span><input id="spt-need" type="number" min="1" max="10" step="1" value="${E(f.need)}"></label>
        <div class="spt-f"><span>언제부터 언제까지?</span><div class="spt-dates"><input id="spt-s" type="date" value="${E(f.s)}" aria-label="시작일"><span>~</span><input id="spt-e" type="date" value="${E(f.e)}" aria-label="마감일"></div><small>시작일 전·마감일 뒤에 한 연습은 세지 않아요.</small></div></div>
      <label class="spt-f"><span>점수 기준 <small>(안 써도 돼요 · 적으면 이 점수 이상인 연습만 세요)</small></span><input id="spt-ms" type="number" min="1" max="100" step="1" value="${E(f.ms || '')}" placeholder="예: 70"></label>
      <fieldset class="spt-f"><legend>누구에게 내나요?</legend><div class="spt-chips spt-depts">${all ? `<label class="spt-chk"><input type="checkbox" data-sptall${f.depts ? '' : ' checked'}> 모든 학생</label>` : ''}${ds.map(([c, d])=>`<label class="spt-chk"><input type="checkbox" data-sptdept="${E(d)}"${f.depts && f.depts.includes(d) ? ' checked' : ''}${!f.depts ? ' disabled' : ''}> ${E(d)}</label>`).join('')}</div>
        <small>${f.depts && !f.depts.length ? '받을 학과를 골라 주세요.' : `지금 고른 대상 학생 <b>${n}명</b>${School.hideTest ? '(테스트 계정 빼고)' : ''}.`} 학과를 입력하지 않은 학생은 '모든 학생'일 때만 받아요.${all ? '' : ' 맡은 학과에만 낼 수 있어요.'}</small></fieldset>
      <label class="spt-f"><span>학생에게 한마디 <small>(안 써도 돼요 · 300자까지)</small></span><textarea id="spt-memo" maxlength="300" rows="3">${E(f.memo)}</textarea></label>
      ${f.msg ? `<p class="schl-warn" role="alert">${E(f.msg)}</p>` : ''}
      <div class="schl-acts"><button type="button" class="schl-btn ghost" data-sptcancel>취소</button><button type="button" class="schl-btn" data-sptsave${this.saving ? ' disabled' : ''}>${this.saving ? '저장하는 중…' : f.id ? '고친 내용 저장' : '과제 내기'}</button></div></section>`;
  },
  /** 창에 적힌 값을 form으로 (다시 그리기 전에) */
  grab(){
    const f = this.form, m = document.getElementById('schl-main'); if(!f || !m) return;
    const v = id=>{ const el = m.querySelector('#' + id); return el ? el.value : null; };
    [['spt-title', 'title'], ['spt-co', 'co'], ['spt-need', 'need'], ['spt-s', 's'], ['spt-e', 'e'], ['spt-memo', 'memo'], ['spt-ms', 'ms']].forEach(([id, k])=>{ const x = v(id); if(x != null) f[k] = x; });
    const al = m.querySelector('[data-sptall]'); if(al && al.checked){ f.depts = null; return; }
    if(al || m.querySelector('[data-sptdept]')) f.depts = [...m.querySelectorAll('[data-sptdept]')].filter(x=>x.checked).map(x=>x.dataset.sptdept);
  },
  /** 고칠 것이 있으면 알릴 글, 없으면 '' */
  check(f, canAll){
    const need = Number(f.need);
    if(!String(f.title || '').trim()) return '과제 이름을 적어 주세요.';
    if(!(Number.isInteger(need) && need >= 1 && need <= 10)) return '횟수는 1~10회로 적어 주세요.';
    if(!TaskCalc.day(f.s) || !TaskCalc.day(f.e)) return '시작일과 마감일을 골라 주세요.';
    if(f.e < f.s) return '마감일이 시작일보다 앞이에요.';
    if((TaskCalc.day(f.e) - TaskCalc.day(f.s)) / 86400000 > 366) return '기간은 1년 안으로 정해 주세요.';
    if(!f.depts && !canAll) return '과제를 받을 학과를 하나 이상 골라 주세요.';
    if(f.depts && !f.depts.length) return '과제를 받을 학과를 하나 이상 골라 주세요.';
    if(String(f.ms == null ? '' : f.ms).trim() !== '' && !(Number.isInteger(Number(f.ms)) && Number(f.ms) >= 1 && Number(f.ms) <= 100)) return '점수 기준은 1~100점으로 적거나 비워 주세요.';   // 2026-12-08
    return '';
  },
  async save(){
    if(this.saving || !this.form) return; this.grab();
    const f = this.form, S = School; let msg = this.check(f, S.can('manage')), co = null;
    if(!msg && f.kind === 'job' && String(f.co || '').trim()){ co = (this.coList || []).find(c=>c.name === String(f.co).trim()); if(!co) msg = '기관은 목록에 있는 이름으로 골라 주세요. (비우면 학생이 골라요)'; }
    if(msg){ f.msg = msg; S.render(); return; }
    const row = { title: String(f.title).trim().slice(0, 60), memo: String(f.memo || '').trim().slice(0, 300) || null, kind: f.kind, company_id: co ? String(co.id) : null, company_name: co ? co.name : null,
      need: Number(f.need), starts_on: f.s, due_on: f.e, depts: f.depts && f.depts.length ? f.depts.slice() : null };
    { const ms = String(f.ms == null ? '' : f.ms).trim(); if(ms || (this.list || []).some(x=>x && 'min_score' in x)) row.min_score = ms ? Number(ms) : null; }   // 2026-12-08 점수 기준: 적었거나 DB에 칸이 있을 때만 보냄 (049 전 DB에 없는 칸을 보내 저장이 막히지 않게)
    this.saving = true; f.msg = ''; S.render();
    let r; try{ r = f.id ? await sb.from('practice_tasks').update(Object.assign(row, { updated_at: new Date().toISOString() })).eq('id', f.id).select().single() : await sb.from('practice_tasks').insert(row).select().single(); }catch(e){ r = { error: e }; }
    this.saving = false;
    if(!r || r.error || !r.data){ const e = (r && r.error) || {};
      f.msg = e.code === '42501' || /row-level security/i.test(e.message || '') ? '이 학과에는 과제를 낼 수 없어요. 맡은 학과에만 낼 수 있어요.' : e.code === 'PGRST116' ? '이 과제를 고칠 수 없어요. (내가 낸 과제만 고칠 수 있어요)' : this.isMissing(e) ? '연습 과제 기능이 아직 준비되지 않았어요. (DB 준비 전)' : `저장하지 못했어요 (${e.message || '인터넷 연결을 확인해 주세요'}). 적은 내용은 그대로 있어요.`;
      if(/min_score/.test(String(e.message || '') + String(e.details || '')) && !this.isMissing(e)) f.msg = '점수 기준은 아직 준비되지 않았어요. (DB 준비 전) 점수 기준 칸을 비우고 저장해 주세요.';   // 2026-12-08 049 전 (칸 없음 PGRST204)
      S.render(); return; }
    const L = this.list || (this.list = []), i = L.findIndex(x=>String(x.id) === String(r.data.id)); if(i >= 0) L[i] = r.data; else L.unshift(r.data);
    this.form = null; this.sel = r.data.id; this.tab = TaskCalc.stateOf(r.data); this.stab = 'zero'; this.more = false;
    try{ showToast(f.id ? '고친 내용을 저장했어요.' : '과제를 냈어요. 대상 학생 홈에 보여요.'); }catch(_){}
    S.render(); this.loadRecs();
  },
  async setActive(t){
    if(this.saving) return; this.saving = true; School.render();
    let r; try{ r = await sb.from('practice_tasks').update({ active: !t.active, updated_at: new Date().toISOString() }).eq('id', t.id).select().single(); }catch(e){ r = { error: e }; }
    this.saving = false;
    if(!r || r.error || !r.data){ try{ showToast(`바꾸지 못했어요 (${r && r.error ? friendlyErr(r.error) : '인터넷 연결을 확인해 주세요'}).`, 'warn'); }catch(_){} School.render(); return; }   // 2026-12-09 영어 원문 오류 대신 우리말(friendlyErr — 관리자에게는 원문을 덧붙임)
    Object.assign(t, r.data); try{ showToast(t.active ? '과제를 다시 열었어요.' : '과제를 닫았어요. 학생 홈에서 사라져요.'); }catch(_){} School.render();
  },
  csv(t){   // 2026-12-09 '마지막 연습'을 기기 날짜로 (예전엔 UTC 날짜라 아침 9시 전 연습이 전날로 적힘)
    const P = this.prog(t), rows = [['과제', t.title], ['종류', TaskCalc.whatMs(t)], ['횟수', t.need], ['기간', `${t.starts_on} ~ ${t.due_on}`], ['대상', this.whoTxt(t)], ['대상 학생', P.n], ['다 한 학생', P.done.length], [], ['이름', '학과', '한 횟수', '상태', '마지막 연습', '평균 점수']];
    P.rows.slice().sort((a, b)=>b.n - a.n || String(a.p.dept || '').localeCompare(String(b.p.dept || ''), 'ko')).forEach(x=>rows.push([x.p.name || '', x.p.dept || '', x.n, x.n >= t.need ? '다 함' : x.n ? '하는 중' : '0회', x.last ? TaskCalc.ymd(new Date(x.last.created_at)) : '', x.sc.length ? Math.round(x.sc.reduce((s, v)=>s + v, 0) / x.sc.length) : '']));
    downloadCsv(`연습과제_${String(t.title).replace(/[^\w가-힣]+/g, '_')}_${TaskCalc.ymd()}.csv`, rows);
  },
  /* ── 2026-12-07 DEV-04 2단계 이용 보고서의 '연습 과제' 절 — 보고서 기간과 하루라도 겹치는 과제, 다 했는지는 과제 기간 기준 (DB 변경 없음) ── */
  rpTasks(P){ const s = P.s.getTime(), e = P.e.getTime(); return (this.list || []).filter(t=>{ const sp = TaskCalc.span(t); return !!sp && sp.s < e && sp.e > s; }).sort((a, b)=>a.starts_on < b.starts_on ? -1 : a.starts_on > b.starts_on ? 1 : (a.id || 0) - (b.id || 0)); },
  /** 보고서 기간 과제들의 합계: 받은 학생 · 평균 완료율 · 시작한 과제를 받고 아직 0회인 학생 */
  rpCalc(L, today){
    const G = L.map(t=>({ t, P: this.prog(t) })), got = new Set(), zero = new Map();
    G.forEach(({ t, P })=>{ P.rows.forEach(x=>{ got.add(x.p.id); if(t.starts_on > today) return; zero.set(x.p.id, (zero.has(x.p.id) ? zero.get(x.p.id) : true) && !x.n); }); });
    const has = G.filter(g=>g.P.n);
    return { G, got: got.size, zero: [...zero.values()].filter(Boolean).length, avg: has.length ? Math.round(has.reduce((s, g)=>s + g.P.pct, 0) / has.length) : null };
  },
  rpSec(P){
    this.sync();
    if(this.missing) return '';   // 표가 없으면(047 실행 전) 보고서는 예전 그대로
    const S = School, E = s=>this.E(s), head = '<section class="rp-sec" id="rp-tasks"><h2>연습 과제</h2>';
    if(!this.list && this.err) return head + `<p class="rp-note">연습 과제를 불러오지 못했어요 (${E(this.err)}). 학교 관리 › 연습 과제에서 다시 불러온 뒤 보고서를 다시 열어 주세요.</p></section>`;
    if(!this.list){ if(!this.loading) this.load(); return head + '<p class="rp-empty">연습 과제를 불러오는 중…</p></section>'; }
    const L = this.rpTasks(P), today = TaskCalc.ymd(), warn = this.err ? `<p class="rp-note">${E(this.err)}. 숫자가 실제보다 적을 수 있어요.</p>` : '';
    if(!L.length) return head + warn + '<p class="rp-empty">이 기간에 진행한 연습 과제가 없어요.</p></section>';
    if(!this.recErr && !this.recBusy) this.loadRecs();
    const ready = !!this.recs && !this.recBusy, R = ready ? this.rpCalc(L, today) : null, on = L.filter(t=>TaskCalc.stateOf(t, today) === 'on').length;
    const kpi = (l, v, s)=>`<div class="rp-kpi"><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
    const note = this.recErr ? `<p class="rp-note">학생 연습 기록을 불러오지 못해 진행을 세지 못했어요 (${E(this.recErr)}). 학교 관리 › 연습 과제에서 다시 불러온 뒤 보고서를 다시 열어 주세요.</p>` : this.recPartial ? '<p class="rp-note">연습 기록을 일부만 받아 숫자가 실제보다 적을 수 있어요.</p>' : '';
    const cell = g=>g ? [`<td class="r">${g.n}명</td>`, `<td class="r">${g.done.length}명</td>`, `<td class="r"><b>${g.n ? g.pct + '%' : '–'}</b></td>`] : [0, 1, 2].map(()=>`<td class="r">${this.recErr ? '–' : '…'}</td>`);
    const rows = L.map((t, i)=>{ const g = R ? R.G[i].P : null; return `<tr><td><b>${E(t.title)}</b><br><small>${E(TaskCalc.whatMs(t))} ${t.need}회</small></td><td>${E(this.whoTxt(t))}</td><td>${E(t.starts_on.slice(5).replace('-', '.'))} ~ ${E(t.due_on.slice(5).replace('-', '.'))}</td><td>${E(this.stTxt(t, today)[1])}</td>${cell(g).join('')}</tr>`; }).join('');
    return head + warn + note
      + (R ? `<div class="rp-sum"><p>이 기간 연습 과제 <b>${L.length}개</b>를 학생 <b>${R.got}명</b>에게 냈고${R.avg != null ? `, 과제마다 평균 <b>${R.avg}%</b>의 학생이 다 했어요` : ''}.${R.zero ? ` 시작한 과제를 받고 아직 한 번도 연습하지 않은 학생은 <b>${R.zero}명</b>이에요.` : ''}</p></div>` : '')
      + `<div class="rp-kpis">${kpi('낸 과제', `${L.length}개`, on ? `지금 진행 중 ${on}개` : '')}${kpi('과제를 받은 학생', R ? `${R.got}명` : '–', R && S.d ? `학생 ${S.d.students.length}명 중` : '')}${kpi('평균 완료율', R && R.avg != null ? `${R.avg}%` : '–', '과제마다 다 한 학생 비율의 평균')}${kpi('아직 0회', R ? `${R.zero}명` : '–', '시작한 과제를 받고 한 번도 안 한 학생')}</div>`
      + `<h3 class="rp-h3">과제별 진행</h3><table class="rp-t"><thead><tr><th>과제</th><th>대상</th><th>기간</th><th>상태</th><th class="r">대상 학생</th><th class="r">다 한 학생</th><th class="r">완료율</th></tr></thead><tbody>${rows}</tbody></table>`
      + `<p class="rp-empty">${ready ? '' : this.recErr ? '' : '진행을 세는 중… '}기준: 보고서 기간과 하루라도 겹치는 과제를 실었어요. 다 했는지는 과제 기간(시작일 0시 ~ 마감일 끝) 안에 한 연습 횟수로 셌어요(복습 면접 빼고). 대상 학생은 지금 학교 관리에 보이는 학생이에요.</p></section>`;
  },
  csvRows(P){
    this.sync(); if(this.missing) return [];
    const out = [[], ['연습 과제 (보고서 기간과 겹치는 과제 · 다 했는지는 과제 기간 기준)']];
    if(!this.list){ out.push(['연습 과제', this.err ? `불러오지 못했어요 (${this.err})` : '아직 다 불러오지 못했어요. 화면에 연습 과제 절이 다 보인 뒤 다시 내려받아 주세요.']); return out; }
    const L = this.rpTasks(P), today = TaskCalc.ymd(); if(!L.length){ out.push(['이 기간에 진행한 연습 과제가 없어요']); return out; }
    const ready = !!this.recs && !this.recBusy && !this.recErr, R = ready ? this.rpCalc(L, today) : null;
    if(!ready) out.push(['진행', this.recErr ? `학생 연습 기록을 불러오지 못했어요 (${this.recErr})` : '아직 다 세지 못했어요. 화면에 연습 과제 절이 다 보인 뒤 다시 내려받아 주세요.']);
    else out.push(['낸 과제', L.length], ['과제를 받은 학생', R.got], ['평균 완료율(%)', R.avg == null ? '' : R.avg], ['아직 0회 학생', R.zero]);
    out.push([], ['과제', '종류', '횟수', '대상', '시작일', '마감일', '상태', '대상 학생', '다 한 학생', '하는 중', '아직 0회', '완료율(%)']);
    L.forEach((t, i)=>{ const g = R ? R.G[i].P : null; out.push([t.title, TaskCalc.whatMs(t), t.need, this.whoTxt(t), t.starts_on, t.due_on, this.stTxt(t, today)[1]].concat(g ? [g.n, g.done.length, g.doing.length, g.zero.length, g.n ? g.pct : ''] : ['', '', '', '', ''])); });
    return out;
  },
  async copyNames(t){
    const P = this.prog(t), cur = { zero: P.zero, doing: P.doing, done: P.done }[this.stab] || P.zero, txt = cur.map(x=>x.p.name || '').filter(Boolean).join(', ');
    if(!txt){ showToast('복사할 이름이 없어요.'); return; }
    try{ await navigator.clipboard.writeText(txt); showToast(`${cur.length}명 이름을 복사했어요.`); }catch(_){ showToast('복사하지 못했어요. 엑셀로 내려받아 이름을 옮겨 주세요.', 'warn'); }
  },
  bind(main){
    const all = (q, f)=>main.querySelectorAll(q).forEach(el=>f(el)), cur = ()=>(this.list || []).find(x=>String(x.id) === String(this.sel));
    all('[data-sptretry]', b=>b.onclick = ()=>{ this.reset(); School.render(); });
    all('[data-sptrecretry]', b=>b.onclick = ()=>{ this.recErr = ''; this.recPartial = false; this.loadRecs(true); School.render(); });
    all('[data-spttab]', b=>b.onclick = ()=>{ this.tab = b.dataset.spttab; School.render(); });
    { const el = main.querySelector('#spt-dept'); if(el) el.onchange = ()=>{ this.fdept = el.value; School.render(); }; }
    all('tr[data-spt]', tr=>{ tr.onclick = ()=>{ this.sel = tr.dataset.spt; this.stab = 'zero'; this.more = false; School.render(); window.scrollTo(0, 0); }; tr.onkeydown = e=>{ if(e.key === 'Enter') tr.click(); }; });
    all('[data-sptback]', b=>b.onclick = ()=>{ this.sel = null; School.render(); });
    all('[data-sptstab]', b=>b.onclick = ()=>{ this.stab = b.dataset.sptstab; this.more = false; School.render(); });
    all('[data-sptmore]', b=>b.onclick = ()=>{ this.more = !this.more; School.render(); });
    all('[data-sptcopy]', b=>b.onclick = ()=>{ const t = cur(); if(t) this.copyNames(t); });
    all('[data-sptcsv]', b=>b.onclick = ()=>{ const t = cur(); if(t) this.csv(t); });
    all('[data-sptact]', b=>b.onclick = ()=>{ const t = cur(); if(t) this.setActive(t); });
    all('[data-sptnew]', b=>b.onclick = ()=>{ this.newForm(null); School.render(); window.scrollTo(0, 0); });
    all('[data-sptedit]', b=>b.onclick = ()=>{ const t = cur(); if(t){ this.newForm(t); School.render(); window.scrollTo(0, 0); } });
    all('[data-sptagain]', b=>b.onclick = ()=>{ const t = cur(); if(t){ this.newForm(t, true); School.render(); window.scrollTo(0, 0); } });   // 2026-12-07 DEV-04 2단계
    all('[data-spttpl]', b=>b.onclick = ()=>{ this.useTpl(b.dataset.spttpl); School.render(); });
    all('[data-sptcancel]', b=>b.onclick = ()=>{ this.form = null; School.render(); });
    all('[data-sptsave]', b=>b.onclick = ()=>this.save());
    all('[data-sptkind]', b=>b.onclick = ()=>{ this.grab(); this.form.kind = b.dataset.sptkind; if(this.form.kind !== 'job') this.form.co = ''; School.render(); });
    all('[data-sptall]', b=>b.onchange = ()=>{ this.grab(); if(!b.checked) this.form.depts = []; School.render(); });
    all('[data-sptdept]', b=>b.onchange = ()=>{ this.grab(); School.render(); });
  },
};

/* ══════════════════════════════════════════════════════════════════
   2026-12-08 '다음 상담에 참고'에 더한 사유 셋 (사용자 "2번 진행해")
   현황의 목록(가입 후 연습 없음·쉬는 중·점수 낮음)에 점수 떨어짐·과제 0회·한마디 안 읽음을 더하고, 학생 목록 거르기 칩도 같이.
   점수 떨어짐은 이미 읽은 학교 관리 자료로 셈. 과제는 SchoolTasks가 읽은 과제·기록을 같이 씀(표가 없으면 칩·사유 없음).
   한마디 안 읽음은 052(seen_at) 뒤에만 — 칸·표가 없으면 사유·칩 없음. DB 변경 없음.
   ══════════════════════════════════════════════════════════════════ */
const SchoolHelp = {
  D: 86400000, DROP: 10, TASK_AGE: 3, TASK_NEAR: 3, UN_AGE: 3, UN_DAYS: 60,
  key:'', un:null, unErr:'', unOff:false, unBusy:false,
  uid(){ return (state.currentUser && state.currentUser.id) || ''; },
  sync(){ const k = School.d ? School.d.at + '|' + this.uid() : ''; if(k !== this.key){ this.key = k; this.un = null; this.unErr = ''; this.unOff = false; } return k; },
  /** 화면을 그릴 때 부름: 과제·한마디 읽음을 아직 안 읽었으면 읽기 시작 (다 읽으면 repaint) */
  kick(){ if(!School.d) return; this.sync();
    try{ const T = SchoolTasks; T.sync(); if(!T.list && !T.loading && !T.missing && !T.err) T.load(); else if(T.list && !T.recs && !T.recBusy && !T.recErr) T.loadRecs(); }catch(e){ console.warn('[상담 참고 · 과제]', e); }
    if(!this.un && !this.unBusy && !this.unErr && !this.unOff) this.loadUn(); },
  repaint(){ try{ const S = School; if(!S.d || S.sel) return; const a = document.activeElement, typing = a && /^(schl-q|schl-col|schl-dept)$/.test(a.id || '');
    if((state.adminView === 'sch-overview' && S.view === 'overview') || (state.adminView === 'sch-students' && S.view === 'students' && !typing)) S.render(); }catch(e){ console.warn('[상담 참고]', e); } },
  /** 아직 안 읽은 한마디 (최근 60일, 남긴 지 3일 넘은 것) — 학생별 { n, first } */
  async loadUn(){
    const k = this.key, now = Date.now(); this.unBusy = true;
    let r; try{ r = await sbAll(()=>sb.from('record_comments').select('id,student_id,created_at,seen_at').is('seen_at', null).gte('created_at', new Date(now - this.UN_DAYS * this.D).toISOString()).lt('created_at', new Date(now - this.UN_AGE * this.D).toISOString()).order('id')); }catch(e){ r = { error: e }; }
    this.unBusy = false;
    if(k !== this.sync()){ this.repaint(); return; }   // 읽는 사이 계정·자료가 바뀌면 앞 결과는 버림
    const e = r && r.error;
    if(!r || e){ const c = e && e.code, m = String((e && e.message) || e || ''); if(c === '42703' || /seen_at/.test(m) || RecordComments.missing(e)) this.unOff = true; else { this.unErr = m || '알 수 없는 오류'; console.warn('[상담 참고 · 한마디 읽음]', m); } }
    else { const by = {}, sm = School.d.sMap || {}; (r.data || []).forEach(c=>{ if(c.seen_at || !sm[c.student_id]) return; const o = by[c.student_id] = by[c.student_id] || { n: 0, first: c.created_at }; o.n++; if(c.created_at < o.first) o.first = c.created_at; }); this.un = by; }
    this.repaint();
  },
  avg(a){ return a.length ? Math.round(a.reduce((s, v)=>s + v, 0) / a.length) : null; },
  /** 최근 3회 평균이 그 전 3회(2회 이상)보다 10점 넘게 낮음 */
  drop(p){ const sc = (p.recs || []).filter(r=>r.score != null).map(r=>r.score); if(sc.length < 5) return null; const a = this.avg(sc.slice(0, 3)), b = this.avg(sc.slice(3, 6)); return b - a >= this.DROP ? { a, b } : null; },
  taskOn(){ const T = SchoolTasks; return !!(T.list && T.recs && !T.recErr); },
  /** 진행 중인 과제(시작한 지 3일 넘었거나 마감 3일 안)를 받고 아직 0회 — 마감 가까운 순 */
  tasks(p){ if(!this.taskOn()) return []; const T = SchoolTasks, today = TaskCalc.ymd(), t0 = TaskCalc.day(today);
    return T.list.filter(t=>TaskCalc.stateOf(t, today) === 'on' && TaskCalc.forMe(t, TaskCalc.pd(p)) && (TaskCalc.left(t, today) <= this.TASK_NEAR || (t0 - TaskCalc.day(t.starts_on)) / this.D >= this.TASK_AGE) && !TaskCalc.hits(t, T.recs[p.id]).length)
      .sort((a, b)=>a.due_on < b.due_on ? -1 : a.due_on > b.due_on ? 1 : 0); },
  unOn(){ return !!this.un; },
  /** 학생 하나의 새 사유들 [[글, 종류]] */
  extra(p){ const out = [];
    const d = this.drop(p); if(d) out.push([`점수 떨어짐 ${d.b}→${d.a}점`, 'drop']);
    const ts = this.tasks(p); if(ts.length){ const lf = TaskCalc.left(ts[0]); out.push([`${ts.length > 1 ? `과제 ${ts.length}개` : '과제'} 0회 · ${lf === 0 ? '오늘 마감' : `마감 ${lf}일 남음`}`, 'task']); }
    const u = this.un && this.un[p.id]; if(u) out.push([`한마디 ${u.n}개 안 읽음 · ${Math.max(this.UN_AGE, Math.floor((Date.now() - new Date(u.first)) / this.D))}일째`, 'unread']);
    return out; },
  /** 현황 목록에 더함: 이미 있는 학생은 사유를 덧붙이고, 없는 학생은 새로 — 사유 많은 학생이 위로(같으면 예전 순서) */
  more(students, help){ const at = new Map(help.map((h, i)=>[h[0].id, i]));
    students.forEach(p=>{ const ex = this.extra(p); if(!ex.length) return; if(at.has(p.id)){ const h = help[at.get(p.id)]; h[3] = ex; } else { at.set(p.id, help.length); help.push([p, ex[0][0], ex[0][1], ex.slice(1)]); } });
    const n = h=>1 + (h[3] ? h[3].length : 0), idx = new Map(help.map((h, i)=>[h, i])); help.sort((a, b)=>n(b) - n(a) || idx.get(a) - idx.get(b)); return help; },
  tags(ex){ return (ex || []).map(([w, k])=>`<span class="schl-tag ${k}">${escapeHtml(w)}</span>`).join(''); },
  sub(){ return ' · 최근 3회가 그 전보다 10점 이상 낮음' + (this.taskOn() ? ' · 진행 중 과제 0회' : '') + (this.unOn() ? ' · 한마디 3일 넘게 안 읽음' : ''); },
  note(){ const T = SchoolTasks, w = [];
    if(T.list && T.recErr) w.push('과제 진행'); if(T.err && !T.list) w.push('연습 과제'); if(this.unErr) w.push('한마디 읽음');
    const busy = (!T.missing && !T.err && (!T.list || (!T.recs && !T.recErr))) || this.unBusy;
    return (w.length ? `<p class="schl-dim schl-help-note">${escapeHtml(w.join('·'))}을(를) 불러오지 못해 그 사유는 빠졌어요. 위 ‘새로 불러오기’로 다시 읽어요.</p>` : '') + (busy ? '<p class="schl-dim schl-help-note">과제·한마디 사유를 세는 중…</p>' : ''); },
  /** 학생 목록 거르기 칩 */
  chips(chips){ const k = chips.findIndex(c=>c[0] === 'low') + 1, add = [['drop', '점수 떨어짐']]; if(this.taskOn()) add.push(['task', '과제 0회']); if(this.unOn()) add.push(['unread', '한마디 안 읽음']); chips.splice(k || chips.length, 0, ...add); return chips; },
  chipOk(chip, p){ return chip === 'drop' ? !!this.drop(p) : chip === 'task' ? this.tasks(p).length > 0 : chip === 'unread' ? !!(this.un && this.un[p.id]) : true; },
  /* 2026-12-08 학생 상세 '받은 연습 과제' (사용자 "2번 진행해", DB 변경 없음): 이 학생이 받은 과제(대상 학과)마다 진행 n/need회·기간·상태.
     진행 중·시작 전·30일 안에 끝난 과제만, 8개까지. 셈은 연습 과제 칸과 같음(TaskCalc.hits · SchoolTasks가 읽은 과제·기록을 같이 씀). 누르면 연습 과제 칸의 그 과제 상세.
     과제 표가 없으면(047 전) 칸을 숨김 · 못 읽으면 알림 · 읽는 사이 다른 학생을 열면 그리지 않음 */
  stuSec(){ return '<section id="schl-tk-sec"><h3>받은 연습 과제 <small>진행 중·최근 끝난 과제 · 누르면 과제 상세</small></h3><div id="schl-tk"><p class="schl-dim">불러오는 중…</p></div></section>'; },
  async wait(f, ms){ const t = Date.now(); while(!f() && Date.now() - t < (ms || 10000)) await new Promise(r=>setTimeout(r, 200)); return f(); },
  stuTasks(p, today){ const T = SchoolTasks; today = today || TaskCalc.ymd(); const old = TaskCalc.day(today); if(old) old.setDate(old.getDate() - 30); const lim = old ? TaskCalc.ymd(old) : '';
    const rank = t=>{ const s = TaskCalc.stateOf(t, today); return s === 'on' ? 0 : s === 'soon' ? 1 : 2; };
    return (T.list || []).filter(t=>TaskCalc.forMe(t, TaskCalc.pd(p)) && (TaskCalc.stateOf(t, today) !== 'end' || (t.due_on >= lim && t.active)))
      .sort((a, b)=>rank(a) - rank(b) || (rank(a) === 2 ? (a.due_on < b.due_on ? 1 : a.due_on > b.due_on ? -1 : 0) : (a.due_on < b.due_on ? -1 : a.due_on > b.due_on ? 1 : 0))); },
  async paintStu(p){
    const box = document.getElementById('schl-tk'), cur = ()=>School.sel === p.id && box.isConnected; if(!box || !p) return;
    const T = SchoolTasks; T.sync();
    if(!T.list && !T.missing && !T.err){ if(!T.loading) await T.load(); else await this.wait(()=>!T.loading); }
    if(!cur()) return;
    if(T.missing){ const s = document.getElementById('schl-tk-sec'); if(s) s.remove(); return; }
    if(!T.list){ box.innerHTML = '<p class="schl-warn">연습 과제를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'; return; }
    if(!T.recs && !T.recErr){ if(!T.recBusy) await T.loadRecs(); else await this.wait(()=>!T.recBusy); }
    if(!cur()) return;
    const L = this.stuTasks(p), E = s=>escapeHtml(s == null ? '' : String(s)), today = TaskCalc.ymd();
    if(!L.length){ box.innerHTML = '<p class="schl-dim">지금 받은 과제가 없어요.</p>'; return; }
    const ok = !!T.recs && !T.recErr, d = s=>{ const x = TaskCalc.day(s); return x ? `${x.getMonth() + 1}.${x.getDate()}` : ''; };
    box.innerHTML = (ok ? '' : '<p class="schl-warn">학생 연습 기록을 불러오지 못해 진행을 세지 못했어요.</p>') + `<ul class="schl-recs tk-stu-list">${L.slice(0, 8).map(t=>{ const [k, lab] = T.stTxt(t, today), n = ok ? TaskCalc.hits(t, T.recs[p.id]).length : null, done = n != null && n >= t.need;
      const pr = n == null ? '–' : done ? `다 함 (${Math.min(n, t.need)}/${t.need}회)` : `${n}/${t.need}회`;
      return `<li><button type="button" class="schl-link" data-tkgo="${E(t.id)}"><span>${E(d(t.starts_on))}~${E(d(t.due_on))}</span><b>${E(t.title)}</b><small>${E(TaskCalc.whatMs(t))}</small><em class="tk-pr${done ? ' on' : n === 0 && k !== 'soon' ? ' zero' : ''}">${E(pr)}</em><i class="spt-tag ${E(k)}">${E(lab)}</i></button></li>`; }).join('')}</ul>`
      + (L.length > 8 ? `<p class="schl-dim">그 밖 ${L.length - 8}개는 연습 과제 칸에서 볼 수 있어요.</p>` : '');
    box.querySelectorAll('[data-tkgo]').forEach(b=>b.onclick = ()=>{ try{ T.form = null; T.sel = b.dataset.tkgo; T.stab = 'zero'; T.more = false; School.open('tasks'); }catch(e){ console.warn('[받은 과제]', e); } });
  },
  /** '다음 상담에 참고' 줄의 '최근 기록' 버튼 — 그 학생의 가장 최근 연습 기록 창(거기서 한마디를 남김) */
  recBtn(p){ const r = p && p.recs && p.recs[0]; return r ? ` <button type="button" class="schl-btn ghost sm" data-hrec="${escapeHtml(String(r.id))}" data-hstu="${escapeHtml(String(p.id))}" aria-label="${escapeHtml(p.name || '')} 최근 기록 열기">최근 기록</button>` : ''; },
};
