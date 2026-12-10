// ZAVAPASS 앱 코드 08/17 — 리허설·라이브 화면 · 질문 음성(TTS) · 내 모습 다시 보기 · 중간 저장 · 일시정지 · 샘플 리포트 · 음성 인식 · 전달력
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---- 리허설 화면 v3 (젠스파크 시안) ---- */
let rh3Iv = null;
function rh3Apply(on){
  const sec = document.getElementById('screen-interview'); if(sec) sec.classList.toggle('rh3', !!on);
  if(!on){ if(rh3Iv){ clearInterval(rh3Iv); rh3Iv = null; } return; }
  const t = document.getElementById('rh3-title'); if(t && state.selectedField) t.textContent = `${state.selectedField.name} 면접 리허설`;
  { const sub = document.getElementById('rh3-bar-sub'); if(sub) sub.textContent = '짧은 리허설로 목소리와 답변 흐름을 확인해보세요. 채점하지 않아요.'; }
  if(state.currentUser){ const n = document.getElementById('nav-username-rh3'); if(n) n.textContent = state.currentUser.name || ''; const av = document.getElementById('rh3-avatar'); if(av) av.textContent = (state.currentUser.name||'?').slice(0,1); }
  const panel = document.getElementById('rh-panel'); if(panel) panel.classList.remove('open');
}
function rh3Start(){ if(rh3Iv) clearInterval(rh3Iv); rh3Sync(); rh3Iv = setInterval(rh3Sync, 500); }
function rh3Sync(){
  const sec = document.getElementById('screen-interview');
  if(!sec || !sec.classList.contains('rh3') || !sec.classList.contains('active') || state.interviewMode !== 'rehearsal'){ if(rh3Iv){ clearInterval(rh3Iv); rh3Iv = null; } return; }
  const total = Math.min(REHEARSAL_COUNT, (state.interviewQuestions||[]).length) || REHEARSAL_COUNT;
  const q = state.currentQ || 1;
  const qn = document.getElementById('rh3-qno'); if(qn) qn.textContent = `${q} / ${total}`;
  const ct = document.getElementById('rh3-count'); if(ct) ct.textContent = `${q} / ${total}문항`;
  const pf = document.getElementById('rh3-prog-fill'); if(pf) pf.style.width = Math.round(q/total*100)+'%';
  // 질문 상태 알약
  const ws = (document.getElementById('wave-state')||{}).textContent || '';
  const ts = (document.getElementById('type-status-label')||{}).textContent || '';
  let stText = '준비 중', stCls = '';
  if(state.rehearsalPrep) { stText = '시작 전'; stCls = ''; }
  else if(/읽는 중/.test(ws)) { stText = '질문을 읽는 중'; stCls = 'read'; }
  else if(state.answered) { stText = '답변 완료'; stCls = 'done'; }
  else if(/인식 중/.test(ts)) { stText = '듣고 있어요'; stCls = 'listen'; }
  else if(!state.micOn) { stText = '직접 입력 중'; stCls = ''; }
  else { stText = '답변 대기 중'; stCls = ''; }
  const st = document.getElementById('rh3-qstate'); if(st){ st.textContent = stText; st.className = 'rh3-state' + (stCls ? ' '+stCls : ''); }
  // 답변 시간
  const tm = document.getElementById('rh3-timer');
  if(tm && !state.answered){ const t0 = state.qTiming && state.qTiming.listenStart; const sec2 = t0 ? Math.max(0, Math.floor((Date.now()-t0)/1000)) : 0; tm.textContent = String(Math.floor(sec2/60)).padStart(2,'0')+':'+String(sec2%60).padStart(2,'0'); }
  // 장치 알약
  const mp = document.getElementById('rh3-mic-pill');
  if(mp){ const heard = typeof rhMeter !== 'undefined' && rhMeter.heard; const on = state.micOn; mp.textContent = !on ? '꺼짐 · 직접 입력' : heard ? '연결됨 · 입력 감지됨' : (typeof rhMeter !== 'undefined' && rhMeter.stream) ? '연결됨' : '확인 중'; mp.className = 'rh3-pill' + (!on ? ' off' : (heard || (typeof rhMeter !== 'undefined' && rhMeter.stream)) ? ' ok' : ''); }
  const cp = document.getElementById('rh3-cam-pill'); if(cp){ cp.textContent = state.camOn ? '켜짐' : '꺼짐'; cp.className = 'rh3-pill' + (state.camOn ? ' ok' : ' off'); }
  const ms = document.getElementById('rh3-mic-sub'); if(ms) ms.textContent = !state.micOn ? '' : (/인식 중/.test(ts) ? '듣는 중' : '');
  const ml = document.getElementById('mic-label'); if(ml) ml.textContent = state.micOn ? '마이크 끄기' : '마이크 켜기';
  const cl = document.getElementById('cam-label'); if(cl) cl.textContent = state.camOn ? '카메라 끄기' : '카메라 켜기';
  // 팁 개수
  const boxes = [...document.querySelectorAll('.rh-tips-list input[type=checkbox]')]; const tc = document.getElementById('rh3-tips-count'); if(tc) tc.textContent = `${boxes.filter(b=>b.checked).length}/${boxes.length}`;
  // 버튼: 답변 전엔 "답변 마치기", 답변 후엔 "다음 질문"
  const done = document.getElementById('btn-answer-done'), next = document.getElementById('btn-next-q');
  if(done && next){ done.style.display = state.answered ? 'none' : ''; next.style.display = state.answered ? '' : 'none'; next.textContent = (q >= total) ? '리허설 마치기' : '다음 질문'; }
}
/* ---- 라이브 면접 화면 v3 (젠스파크 시안) — rh3 공통 레이아웃 + lv3 차이 ---- */
let lv3Iv = null, lv3 = { listenStart:null, lastSec:0, phase:'' };
function lv3Apply(on){
  const sec = document.getElementById('screen-interview'); if(!sec) return;
  { const sl = document.getElementById('rh3-setleft'); if(sl) sl.hidden = true; const sb = document.getElementById('rh3-setbox'); if(sb) sb.hidden = true; }
  sec.classList.toggle('lv3', !!on); sec.classList.toggle('rh3', !!on || sec.classList.contains('rh3'));
  if(!on){ if(lv3Iv){ clearInterval(lv3Iv); lv3Iv = null; } sec.classList.remove('lv3'); return; }
  if(rh3Iv){ clearInterval(rh3Iv); rh3Iv = null; }
  const t = document.getElementById('rh3-title'); if(t && state.selectedField) t.textContent = `${state.selectedField.name} 라이브 면접`;
  const sub = document.getElementById('rh3-bar-sub'); if(sub) sub.textContent = '질문이 끝나면 자동으로 답변을 듣고, 다 말씀하신 뒤 "답변 완료"를 누르면 다음으로 넘어가요. 이 면접은 채점돼요.';
  const qf = document.getElementById('rh3-qfoot-text'); if(qf) qf.textContent = state.dialogRealSet ? `${curRealSetName()} · 다 말하면 "답변 완료" · 전체 15분` : state.timedMode === 'real' ? '실전 모드 · 자기소개 60초 · 답변 90초 · 다 말하면 "답변 완료"' : '권장 답변 시간 30초~1분 · 다 말하면 "답변 완료"';
  if(state.currentUser){ const n = document.getElementById('nav-username-rh3'); if(n) n.textContent = state.currentUser.name || ''; const av = document.getElementById('rh3-avatar'); if(av) av.textContent = (state.currentUser.name||'?').slice(0,1); }
  const cp = document.getElementById('cam-preview'); if(cp) cp.classList.remove('folded'); const fb = document.getElementById('lv3-fold'); if(fb) fb.textContent = '접기';
  lv3 = { listenStart:null, lastSec:0, phase:'' };
  if(lv3Iv) clearInterval(lv3Iv); lv3Sync(); lv3Iv = setInterval(lv3Sync, 400);
}
function lv3Sync(){
  const sec = document.getElementById('screen-interview');
  if(!sec || !sec.classList.contains('lv3') || !sec.classList.contains('active') || state.interviewMode !== 'dialog'){ if(lv3Iv){ clearInterval(lv3Iv); lv3Iv = null; } return; }
  // 진행: "질문 i / N"
  const pt = (document.getElementById('iv-progress')||{}).textContent || '';
  const m = pt.match(/(\d+)\s*\/\s*(\d+)/); const isSet = !!(state.dialogRealSet || (state.realSet && state.selectedField && canRealSet(state.selectedField.id))); const i = m ? +m[1] : 0, n = m ? +m[2] : (isSet ? 7 : (state.questionCount||5));
  const badge = (document.getElementById('iv-source-badge')||{}).textContent || '';
  const isFu = /꼬리/.test(badge), isCustom = /자기소개서/.test(badge);
  const ql = document.getElementById('rh3-qlabel'); const qn = document.getElementById('rh3-qno');
  if(ql) ql.textContent = isFu ? '꼬리질문' : isCustom ? '자기소개서 질문' : '기본 질문';
  if(qn) qn.textContent = isFu ? '' : (i ? String(i) : '');
  const ct = document.getElementById('rh3-count'); if(ct) ct.textContent = i ? `기본 질문 ${i} / ${n}` : `질문 ${n}개`;
  // 국회 실전 세트: 전체 남은 시간 (15분) — 오른쪽 위 시계 + 줄어드는 막대
  { const box = document.getElementById('rh3-setbox'); const on = !!(state.dialogRealSet && state.interviewMode === 'dialog');
    if(box){ box.hidden = !on;
      if(on){
        const total = REAL_SET_MS; const left = StenoLoop.running ? StenoLoop.setLeftMs() : null;
        const ms = left === null ? total : Math.max(0, left); const s2 = Math.ceil(ms/1000);
        document.getElementById('rh3-setclock').textContent = String(Math.floor(s2/60)).padStart(2,'0') + ':' + String(s2%60).padStart(2,'0');
        document.getElementById('rh3-setfill').style.width = (ms / total * 100).toFixed(2) + '%';
        const usedMin = Math.floor((total - ms) / 60000);
        document.getElementById('rh3-setsub').textContent = left === null ? '면접이 시작되면 시간이 흘러가요' : (ms <= 0 ? '시간 종료 · 마지막 질문' : `전체 15분 중 ${usedMin}분 지남`);
        box.classList.toggle('warn', left !== null && s2 <= 180); box.classList.toggle('over', left !== null && ms <= 0);
        if(left !== null && s2 <= 180 && s2 > 0 && lv3.warnedSet !== StenoLoop.runId){ lv3.warnedSet = StenoLoop.runId; showToast('전체 면접 시간이 3분 남았어요.'); }
      } } }
  const segs = document.getElementById('lv3-segs');
  if(segs && segs.childElementCount !== n){ segs.innerHTML = Array.from({length:n}, ()=>'<i></i>').join(''); }
  if(segs) [...segs.children].forEach((el,k)=>el.classList.toggle('on', k < i));
  // 단계
  const ph = document.getElementById('dialog-phase'); const cls = ph ? (ph.classList.contains('listening') ? 'listening' : ph.classList.contains('speaking') ? 'speaking' : ph.classList.contains('thinking') ? 'thinking' : '') : '';
  const phText = (document.getElementById('dialog-phase-text')||{}).textContent || '';
  const st = document.getElementById('rh3-qstate');
  if(st){ st.textContent = cls==='listening' ? (/멈췄/.test(phText) ? (/답변 완료/.test(phText) ? '잠시 멈춤' : phText.replace(/\s*·.*$/, '') + ' · 곧 제출') : '답변을 듣는 중') : cls==='speaking' ? '면접관이 말하는 중' : cls==='thinking' ? '답변 확인 중' : (phText || '준비 중');
    st.className = 'rh3-state' + (cls==='listening' ? ' listen' : cls==='speaking' ? ' read' : cls==='thinking' ? ' done' : ''); }
  const as = document.getElementById('lv3-ans-status');
  if(as){ as.textContent = cls==='listening' ? (/멈췄|정리한 뒤/.test(phText) ? (/답변 완료/.test(phText) ? phText.replace(' · ', '. ') + '를 눌러 주세요.' : phText) : '답변을 듣고 있어요. 다 말씀하신 뒤 "답변 완료"를 누르면 다음으로 넘어가요.') : cls==='speaking' ? '면접관이 질문하고 있어요. 질문이 끝나면 자동으로 답변을 듣기 시작해요.' : cls==='thinking' ? '답변을 제출했어요. 면접관이 다음 질문을 준비하고 있어요.' : (/일시|정지/.test(phText) ? '일시 정지 중이에요. 이어서 하려면 계속하기를 눌러 주세요.' : /종료|중단|정리/.test(phText) ? '면접을 마무리하고 있어요.' : (phText || '면접관이 연결되면 질문이 시작돼요.')); }
  // 답변 시간 (듣기 시작 ~ 제출)
  if(cls==='listening' && lv3.phase!=='listening'){ lv3.listenStart = Date.now(); }
  if(cls==='listening' && lv3.listenStart){ lv3.lastSec = Math.floor((Date.now()-lv3.listenStart)/1000); }
  if(cls==='speaking' && lv3.phase!=='speaking'){ lv3.lastSec = 0; lv3.listenStart = null; }
  lv3.phase = cls;
  const real = !!(state.dialogRealMode && StenoLoop.running);
  const limSec = real ? Math.round((StenoLoop._curLimit||90000)/1000) : 90;
  const tm = document.getElementById('rh3-timer'), tl = document.getElementById('rh3-timer-lbl');
  if(real){
    const left = cls==='listening' ? Math.max(0, limSec - lv3.lastSec) : limSec;
    if(tm){ tm.textContent = String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0'); tm.classList.toggle('tl-warn', cls==='listening' && left<=10); }
    if(tl) tl.textContent = '실전 · 남은 시간';
    if(cls==='listening' && left===10 && lv3.warned10 !== lv3.listenStart){ lv3.warned10 = lv3.listenStart; showToast('10초 남았어요. 마무리해 주세요.'); }
  }else{
    if(tm){ tm.textContent = String(Math.floor(lv3.lastSec/60)).padStart(2,'0')+':'+String(lv3.lastSec%60).padStart(2,'0'); tm.classList.remove('tl-warn'); }
    if(tl) tl.textContent = '답변 시간';
  }
  // 파형: 제한 시간(기본 90초) 대비 진행을 초록 칸으로
  const bars = document.querySelectorAll('#wave-bars i'); if(bars.length){ const k = cls==='listening' ? Math.min(bars.length, Math.max(1, Math.round(lv3.lastSec/limSec*bars.length))) : 0; bars.forEach((b,idx)=>b.classList.toggle('on', idx < k)); }
  // 버튼·카메라 라벨
  const ml = document.getElementById('mic-label'); if(ml) ml.textContent = state.micOn ? '마이크 끄기' : '마이크 켜기';
  const ms = document.getElementById('rh3-mic-sub'); if(ms) ms.textContent = (state.micOn && cls==='listening') ? '듣는 중' : '';
  const cl = document.getElementById('cam-label'); if(cl) cl.textContent = state.camOn ? '카메라 끄기' : '카메라 켜기';
  const cs = document.getElementById('lv3-cam-state'); if(cs){ cs.textContent = state.camOn ? '켜짐' : '꺼짐'; cs.className = state.camOn ? 'on' : ''; }
}
function toggleLv3Fold(){ const cp = document.getElementById('cam-preview'); if(!cp) return; cp.classList.toggle('folded'); const b = document.getElementById('lv3-fold'); if(b) b.textContent = cp.classList.contains('folded') ? '펼치기' : '접기'; }
function rh3Replay(){
  MobileAudio.unlock();
  const item = state.interviewQuestions[state.currentQ-1]; if(!item) return;
  if(state.answered){ StenoVoice.provider = DIALOG_VOICE_PROVIDER; StenoVoice.applySettings(); StenoVoice.speak(item.followup || item.custom ? item.q : spokenOf(item), null, item.audio_url ? { url: item.audio_url } : undefined); } else { presentCurrentQuestion(); }
}
function toggleRh3Tips(){ const p = document.getElementById('rh-panel'); if(p) p.classList.toggle('open'); }
function toggleRh3UserMenu(e){ if(e) e.stopPropagation(); const m = document.getElementById('rh3-user-menu'), b = document.getElementById('rh3-user-btn'); if(!m) return; const open = m.style.display === 'none'; m.style.display = open ? '' : 'none'; if(b) b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
function closeRh3UserMenu(){ const m = document.getElementById('rh3-user-menu'), b = document.getElementById('rh3-user-btn'); if(m) m.style.display = 'none'; if(b) b.setAttribute('aria-expanded','false'); }
document.addEventListener('click', (e)=>{ const u = document.querySelector('#screen-interview .d3-user'); if(u && !u.contains(e.target)) closeRh3UserMenu(); });
/** 라이브 면접 진행 순서 3단계 (준비 창·리허설 완료 창에서 같이 사용) */
function readyStepsHtml(){
  const isSet = !!(state.realSet && state.selectedField && canRealSet(state.selectedField.id));
  return [
    ['면접관이 인사와 함께 질문해요', isSet ? `${(realSetCfg(state.selectedField.id)||{}).org} 실전 순서로 7문항, 전체 15분이에요.` : '질문이 끝나면 자동으로 듣기 시작해요.'],
    ['바로 말로 답하세요', '마이크 버튼은 누르지 않아도 돼요. 잠깐 멈춰도 넘어가지 않아요.'],
    ['다 말했으면 "답변 완료 · 다음으로"', '버튼을 눌러야 면접관이 다음 질문을 해요.'],
  ].map((x,k)=>`<div class="rs-step"><span class="rs-no">${k+1}</span><div><b>${x[0]}</b><span>${x[1]}</span></div></div>`).join('')
    + (MobileAudio.isMobile ? '<p class="rs-tip">휴대폰은 <b>무음 모드를 끄고</b> 소리를 조금 키워 주세요. 이어폰을 쓰면 더 또렷하게 들려요.</p>' : '')
    + (state.camOn !== false && state.camPref !== false ? '<p class="rs-tip">카메라가 켜져 있으면 답하는 모습을 <b>이 기기에서만</b> 녹화·분석해서, 결과 화면에서 다시 보고 표정·시선 피드백을 받을 수 있어요. 서버에는 올리지 않아요.</p>' : '');
}
function showReadyGate(){
  try{ if(!state.flTyped) MicGuard.precheck('live'); }catch(_){}   // 2026-11-12 '글로 답하며 진행하기'를 고른 경우 다시 묻지 않음
  const title = document.getElementById('ready-title');
  const desc = document.getElementById('ready-desc');
  { const st0 = document.getElementById('ready-steps'); if(st0){ st0.hidden = true; st0.innerHTML = ''; } }
  { const row = document.getElementById('ready-skip-row'); if(row) row.hidden = true; }
  if(state.interviewMode === 'rehearsal'){
    title.textContent = '워밍업부터 시작할게요';
    desc.textContent = '리허설은 면접관 없이 진행돼요. 카메라 속 내 모습과 목소리 크기를 보면서 질문 2개에 편하게 답해 보세요. 채점되지 않고, 끝나면 바로 라이브 면접으로 넘어갑니다.';
  }else if(state.interviewMode === 'dialog' && state.resumeDraft){
    const rd = state.resumeDraft;
    title.textContent = '이어서 면접을 진행할게요';
    desc.textContent = `${(rd.doneQ||0)+1}번째 질문부터 이어서 해요. 앞에서 답한 ${rd.asks.filter(a=>String(a.answer||'').trim()).length}개는 결과에 그대로 들어가요.`;
    const steps = document.getElementById('ready-steps'); if(steps){ steps.innerHTML = readyStepsHtml(); steps.hidden = false; }
  }else if(state.interviewMode === 'dialog'){
    { const row = document.getElementById('ready-skip-row'), ck = document.getElementById('ready-skip-ck'); if(row){ row.hidden = false; if(ck) ck.checked = false; } }
    title.textContent = 'AI 대화 면접 준비되셨나요?';
    desc.textContent = '시작을 누르면 면접관이 연결되고, 아래 순서로 진행돼요.';
    const steps = document.getElementById('ready-steps');
    if(steps){
      steps.innerHTML = readyStepsHtml();
      steps.hidden = false;
    }
  }else{
    title.textContent = '라이브 면접 준비되셨나요?';
    desc.textContent = '카메라와 마이크는 이미 켜져 있어요. 화면 속 내 모습과 소리를 확인하고, 준비되면 시작해 주세요.';
  }
  document.getElementById('modal-ready').classList.add('active');
}
/* 라이브 면접: "시작"을 누르면 바로 면접관이 말하지 않고, 면접관을 연결하는 연출을 잠깐 보여준 뒤 시작 */
let LIVE_CONNECT_DELAYS = [1700, 1300, 1100];   // 연결 중 → 입장 중 → 입장 완료 (ms). 테스트에서 줄일 수 있음
async function connectInterviewer(){
  const token = state.startTime;
  const li = document.getElementById('live-interviewer'), box = document.getElementById('li-connect'), txt = document.getElementById('li-connect-text'), sub = document.getElementById('li-connect-sub');
  const pill = document.querySelector('.live-pill'), chip = document.querySelector('.live-chip');
  const setPill = (t)=>{ [pill, chip].forEach(el=>{ if(el){ el.childNodes.forEach(n=>{ if(n.nodeType===3) n.textContent=t; }); } }); };
  const alive = ()=> state.interviewMode === 'dialog' && state.startTime === token && document.getElementById('screen-interview').classList.contains('active');
  const wait = ms => new Promise(r=>setTimeout(r, ms));
  if(!li || !box){ return true; }
  li.classList.add('connecting','waiting'); li.classList.remove('revealed'); box.classList.remove('joined'); box.style.display='';
  txt.textContent = '면접관을 연결하고 있습니다…'; sub.textContent = '잠시만 기다려 주세요'; setPill('면접관 연결 중');
  dialogPhase('', '연결 중…');
  await wait(LIVE_CONNECT_DELAYS[0]); if(!alive()) return false;
  txt.textContent = '면접관이 면접장에 입장하고 있습니다…'; sub.textContent = '카메라와 자세를 확인해 주세요';
  await wait(LIVE_CONNECT_DELAYS[1]); if(!alive()) return false;
  li.classList.remove('connecting','waiting'); li.classList.add('revealed'); box.classList.add('joined'); txt.textContent = '면접관이 입장했습니다'; sub.textContent = ''; setPill('면접 진행 중');
  dialogPhase('', '면접관 입장');
  await wait(LIVE_CONNECT_DELAYS[2]); if(!alive()) return false;
  box.style.display='none';
  return true;
}
/** 2026-10-26j: '준비되셨나요?' 안내 건너뛰기 (이 기기·이 계정에만 기억) */
const ReadySkip = {
  key(){ return 'stenotalk_ready_skip_' + ((state.currentUser && state.currentUser.id) || ''); },
  on(){ try{ return localStorage.getItem(this.key()) === '1'; }catch(_){ return false; } },
  set(v){ try{ if(v) localStorage.setItem(this.key(), '1'); else localStorage.removeItem(this.key()); }catch(_){} },
};
function confirmReady(){
  MobileAudio.unlock();
  { const ck = document.getElementById('ready-skip-ck'), row = document.getElementById('ready-skip-row'); if(ck && row && !row.hidden && ck.checked){ ReadySkip.set(true); try{ Activity.log('ready_skip_on'); }catch(_){} } }
  document.getElementById('modal-ready').classList.remove('active');
  if(state.interviewMode === 'dialog'){ if(typeof Imv !== 'undefined' && Imv.active){ runDialogInterview(); return; } const st0 = state.startTime; connectInterviewer().then(ok=>{ if(ok && state.dialogAbortFor !== st0 && state.startTime === st0) runDialogInterview(); }); return; }   // 2026-12-09 연결 중에 마치고 홈으로 갔으면 연결된 뒤 면접을 시작하지 않음
  presentCurrentQuestion();
}
function showRehearsalComplete(){
  stopRecognition();
  stopSpeaking();
  stopRehearsalMeter();
  { const st = document.getElementById('rhd-steps'); if(st) st.innerHTML = readyStepsHtml(); }
  document.getElementById('modal-rehearsal-done').classList.add('active');
}
function restartRehearsal(){
  document.getElementById('modal-rehearsal-done').classList.remove('active');
  startRehearsal();
}
function closeRehearsalDoneAndGoLive(){
  MobileAudio.unlock();
  document.getElementById('modal-rehearsal-done').classList.remove('active');
  // 카메라는 끄지 않고 그대로 이어서 사용 (껐다 켜면 잠시 검게 나오거나 권한을 다시 묻는 문제가 있었음)
  // 2026-10-12: 리허설 완료 창에서 진행 순서를 이미 보여 줬으므로 "준비되셨나요?" 창은 건너뛰고 바로 연결
  state.skipReadyGate = true;
  startDialogInterview();   // 라이브 면접 = AI 대화 면접
}

function startInterview(){
  if(!bankReadyOr(startInterview)) return;
  closeSetup();
  state.interviewMode = 'live';
  state.currentQ=1;
  state.answered=false;
  state.micOn=true;
  state.camOn=true;
  state.startTime=Date.now();
  state.answerScores=[];
  state.answerFeedback=[];
  state.answerTexts=[];
  state.answerDelivery=[];
  state.pendingGrades=[];
  state.followupInserted=false;

  state.interviewQuestions = buildQuestionSet(state.questionCount);

  state.savedRecordId = null; state.saveDone = false; state.lastSaveArgs = null; state.savePayload = null; setSaveBanner(null); state.quietHintShown = false;
  applyInterviewModeUI();
  syncCamMicUI();
  document.getElementById('steno-input').placeholder = '질문이 끝나면 자동으로 듣기 시작해요. 말하면 이곳에 글자로 표시돼요.';
  updateProgressTag();
  updateExampleQuestion();
  resetControls();
  buildWaveBars();
  document.getElementById('steno-input').value='';
  updateCharCount();
  showScreen('screen-interview');
  showToast('라이브 면접을 시작합니다');
  initSpeechRecognition();
  if(!state.speechSupported){
    showToast('이 브라우저는 실시간 음성 인식을 지원하지 않아 직접 입력해 주세요.');
  }
  startCamera();
  showReadyGate();
}

/* ---------------- 질문 음성 안내 (TTS, 브라우저 내장 음성합성) ---------------- */
/* 한국어 음성 목록을 "자연스러운 순서"로 정렬합니다.
 * 1순위: 엣지 브라우저의 온라인 Natural 음성 (SunHi, InJoon 등 — 무료, 가장 자연스러움)
 * 2순위: 크롬의 Google 한국어 음성
 * 3순위: 윈도우 기본 Heami 등 나머지 ko 음성
 */
function getKoreanVoices(){
  if(!('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices().filter(v=>v.lang && v.lang.toLowerCase().replace('_','-').startsWith('ko'));
  const rank = v=>{
    const n = (v.name||'').toLowerCase();
    if(n.includes('natural') || n.includes('online')) return 0;
    if(n.includes('google')) return 1;
    return 2;
  };
  return voices.sort((a,b)=>rank(a)-rank(b) || a.name.localeCompare(b.name));
}
function pickKoreanVoice(){
  const voices = getKoreanVoices();
  if(!voices.length) return null;
  let saved = null;
  try{ saved = localStorage.getItem('stenotalk_voice'); }catch(_){}
  if(saved){
    const found = voices.find(v=>v.name===saved);
    if(found) return found;
  }
  return voices[0];
}
/* 환경 점검 모달의 "면접관 목소리" 선택 UI */
function renderVoiceSelect(){
  const sel = document.getElementById('voice-select');
  if(!sel) return;
  const voices = getKoreanVoices();
  if(!voices.length){
    sel.innerHTML = '<option value="">이 브라우저에는 한국어 음성이 없어요 (엣지 또는 크롬 권장)</option>';
    return;
  }
  const note = document.getElementById('voice-note');
  const hasNatural = voices.some(v=>/natural|online/i.test(v.name));
  const isEdge = /Edg\//.test(navigator.userAgent);
  if(note){
    if(hasNatural){
      note.className = 'diff-note';
      note.textContent = '"자연스러움" 표시가 붙은 음성을 고르시면 훨씬 사람 같은 목소리로 질문을 읽어줘요.';
    }else{
      note.className = 'diff-note voice-note-tip';
      note.textContent = isEdge
        ? '자연스러운 목소리를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 새로고침해 보세요.'
        : `지금 브라우저에서는 기본 목소리 ${voices.length}가지만 제공돼요. 엣지(Edge) 브라우저로 열면 사람 같은 자연스러운 목소리 4가지를 고를 수 있어요.`;
    }
  }
  const current = pickKoreanVoice();
  sel.innerHTML = voices.map(v=>{
    const n = v.name.toLowerCase();
    const tag = (n.includes('natural')||n.includes('online')) ? ' · 자연스러움' : (n.includes('google') ? ' · 보통' : '');
    return `<option value="${escapeHtml(v.name)}"${current && current.name===v.name ? ' selected' : ''}>${escapeHtml(v.name.replace(/^Microsoft\s+/,'').replace(/\s*-\s*Korean.*$/,''))}${tag}</option>`;
  }).join('');
}
/* 환경 점검: 라이브 면접에서 쓰는 녹음된 목소리 표시 + 미리 듣기(녹음된 인사말 재생 = 비용 0, 없으면 실시간 합성) */
function renderPrimaryVoice(){
  const sub = document.getElementById('voice-primary-sub'); const title = document.getElementById('voice-primary-title');
  if(!sub) return;
  if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS){   // 2026-11-04 목소리는 모두 타입캐스트: 고른 면접관마다 정해진 목소리를 보여 줌
    const ids = (state.flowCtx && Array.isArray(state.flowCtx.interviewers) && state.flowCtx.interviewers.length) ? state.flowCtx.interviewers : ['hr'];
    let lo = null; try{ if(ids.length <= 3) lo = Imv.layoutFor(ids.map(id=>Imv.P(id))); }catch(_){}   // 면접장 사진(1~3명)에서는 앉는 얼굴의 목소리
    const names = ids.slice(0, 4).map((id, k)=>{ const p = IvVoice.P(id), c = (lo && IvVoice.faceEff(lo.col[k])) || IvVoice.eff(id, (IvVoice.map || {})[id]); return p ? `${p.n} ${c.voice_name || ''}`.trim() : ''; }).filter(Boolean);
    title.textContent = '라이브 면접: 타입캐스트 면접관 목소리';
    sub.textContent = `타입캐스트 · ${names.join(' · ')}${ids.length > 4 ? ` 외 ${ids.length - 4}명` : ''}`;
    if(!IvVoice.map && !renderPrimaryVoice._ld){ renderPrimaryVoice._ld = true; IvVoice.loadMap().then(()=>{ if(IvVoice.map) try{ renderPrimaryVoice(); }catch(_){} }); }
    return;
  }
  const st = loadTtsSettings();
  const preset = st.model==='gpt-4o-mini-tts' ? (st.preset==='custom' ? '직접 지시' : ((TTS_INSTRUCTION_PRESETS[st.preset]||{}).label||'')) : '';
  const recorded = VoiceBank.loaded && VoiceBank.byText.size > 0;
  title.textContent = recorded ? '라이브 면접: 녹음된 면접관 목소리' : (DIALOG_VOICE_PROVIDER==='openai' ? '라이브 면접: OpenAI 면접관 목소리' : '라이브 면접: 브라우저 목소리');
  sub.textContent = `${st.voice} · ${st.speed}배${preset ? ' · '+preset : ''}${recorded ? ' · 질문·인사말 녹음본 재생' : ''}`;
}
async function previewStoredVoice(){
  StenoVoice.stop();
  const fid = state.selectedField ? state.selectedField.id : 'court';
  const g = VoiceBank.greeting(fid);
  if(g.openUrl){ StenoVoice.speak(g.open, null, {url: g.openUrl}); return; }
  if(DIALOG_VOICE_PROVIDER === 'openai'){ StenoVoice.provider='openai'; StenoVoice.applySettings(); StenoVoice.speak(g.open); return; }
  previewVoice();
}
function onVoiceChange(sel){
  try{ localStorage.setItem('stenotalk_voice', sel.value); }catch(_){}
}
function previewVoice(){
  const voices = getKoreanVoices();
  if(!voices.length){ showToast('이 브라우저에서는 사용할 수 있는 한국어 음성이 없어요.'); return; }
  speakQuestion('안녕하세요. 지금부터 모의면접을 시작하겠습니다. 간단히 자기소개를 해 주세요.', null);
}
if('speechSynthesis' in window){
  // 음성 목록은 브라우저가 비동기로 불러오기 때문에, 준비되면 목록을 다시 그립니다.
  window.speechSynthesis.onvoiceschanged = renderVoiceSelect;
}
function stopSpeaking(){
  if('speechSynthesis' in window){ window.speechSynthesis.cancel(); }
  if(typeof StenoVoice !== 'undefined' && StenoVoice.audio){ try{ StenoVoice.audio.pause(); StenoVoice.dropUrl(StenoVoice.audio); }catch(_){} StenoVoice.audio = null; }   // 2026-12-09 끊긴 문장 소리 파일도 놓음
}
/* 발음 교정 사전: 관리자 목소리 비교 화면에서 "노트북=노트 북" 처럼 한 줄에 하나씩. 브라우저에 저장, 실시간 합성과 녹음 모두에 적용 */
function loadSpeechFixes(){ try{ return JSON.parse(localStorage.getItem('stenotalk_speech_fixes')||'{}') || {}; }catch(_){ return {}; } }
function saveSpeechFixes(obj){ try{ localStorage.setItem('stenotalk_speech_fixes', JSON.stringify(obj||{})); }catch(_){} }
function parseSpeechFixes(text){ const o={}; String(text||'').split(/\n/).forEach(l=>{ const m=l.split('='); if(m.length>=2){ const k=m[0].trim(), v=m.slice(1).join('=').trim(); if(k && v && k!==v) o[k]=v; } }); return o; }
function applySpeechFixes(text){ const f = loadSpeechFixes(); let t = text; Object.keys(f).sort((a,b)=>b.length-a.length).forEach(k=>{ t = t.split(k).join(f[k]); }); return t; }
function sanitizeForSpeech(text){
  return applySpeechFixes(text)
    .replace(/\s*\/\s*/g, ' 또는 ')   // "수정/삭제" → "수정 또는 삭제" (기호를 그대로 읽지 않도록)
    .replace(/·/g, ' ')
    .replace(/~/g, '에서 ')
    .replace(/%/g, '퍼센트')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
function speakQuestion(text, onDone, opt){
  state.ttsSupported = 'speechSynthesis' in window;
  if(!state.ttsSupported || !text){ if(text && !state.ttsSupported && typeof Imv !== 'undefined' && Imv.active){ try{ Imv.voiceFail(); }catch(_){} } if(onDone) onDone(); return; }   // 2026-12-02 음성합성이 없는 브라우저(앱 안 브라우저 등): 영상 면접장은 자막으로
  window.speechSynthesis.cancel();
  MobileAudio.beforeSpeak();
  const utter = new SpeechSynthesisUtterance(sanitizeForSpeech(text));
  utter.volume = 1;
  utter.lang = 'ko-KR';
  utter.rate = (opt && opt.rate) || 0.95;   // 면접관답게 살짝 차분한 속도 (2026-11-03c 면접관별 목소리면 그 속도)
  utter.pitch = (opt && opt.pitch) || 1.0;
  const voice = (opt && opt.voice) || pickKoreanVoice();
  if(voice) utter.voice = voice;
  let done = false;
  let keep = 0;
  const finish = ()=>{ if(done) return; done = true; clearTimeout(guard); clearInterval(keep); try{ ImvLip.end(); }catch(_){} if(onDone) onDone(); };
  utter.onend = finish;
  utter.onerror = finish;
  try{ if(state.interviewMode === 'dialog'){ ImvLip.begin(utter.text, null, utter.rate); utter.onstart = ()=>ImvLip.started(); utter.onboundary = e=>{ if(e && e.charIndex != null) ImvLip.boundary(e.charIndex); }; } }catch(_){}   /* 2026-11-17 면접관 입 그림 */
  // 안전장치: 브라우저가 끝났다는 신호를 주지 않아도(탭 전환·크롬 버그) 글자 수 기준 예상 시간 + 4초 뒤에는 다음으로 진행
  const guard = setTimeout(()=>{ if(!done){ console.warn('[TTS] 종료 신호 없음 → 강제 진행'); try{ window.speechSynthesis.cancel(); }catch(_){} finish(); } }, Math.max(6000, utter.text.length * 220 + 4000));
  try{ if(window.speechSynthesis.paused) window.speechSynthesis.resume(); }catch(_){}
  window.speechSynthesis.speak(utter);
  window.__lastUtter = utter;   // 가비지 컬렉션으로 onend가 사라지는 크롬 버그 방지
  // 2026-12-02 크롬의 온라인 목소리('Google 한국의' 등)는 15초쯤 지나면 끝 신호 없이 말을 멈춤 → 긴 질문 뒤쪽이 안 들리고 안전장치까지 수십 초 기다렸음
  //   말하는 동안 9초마다 잠깐 멈췄다 이어 말하게 함 (PC만: 안드로이드는 멈춤이 곧 취소라 하지 않음)
  try{ const v = utter.voice; if(v && v.localService === false && !MobileAudio.isMobile && utter.text.length > 60)
    keep = setInterval(()=>{ if(done){ clearInterval(keep); return; } try{ const ss = window.speechSynthesis; if(ss.speaking && !ss.paused){ ss.pause(); ss.resume(); } }catch(_){} }, 9000); }catch(_){}
}
function presentCurrentQuestion(){
  hideSttAlert();
  const item = state.interviewQuestions[state.currentQ-1];
  const text = item ? (item.followup || item.custom ? item.q : spokenOf(item)) : '';
  stopRecognition();
  state.qTiming = { listenStart:null, firstSpeech:null, lastSpeech:null };
  document.getElementById('wave-state').textContent = 'AI가 질문을 읽는 중';
  // 녹음된 파일이 있으면 그걸, 없으면 저장된 면접관 목소리 설정(OpenAI), 그것도 안 되면 브라우저 목소리
  StenoVoice.provider = DIALOG_VOICE_PROVIDER; StenoVoice.applySettings();
  StenoVoice.speak(text, ()=>{
    // 질문 낭독이 끝난 순간부터 "머뭇거림" 시간을 잽니다
    if(state.qTiming && !state.qTiming.listenStart) state.qTiming.listenStart = Date.now();
    // 휴대폰: 질문을 읽기 전에 닫은 리허설 마이크 측정기를 다시 켬
    const go = ()=>{ if(state.micOn) startRecognition(); };
    if(state.interviewMode === 'rehearsal' && typeof rhMeter !== 'undefined' && !rhMeter.stream && !(MobileAudio.isMobile && !SR_TRACK_OK)){
      // 마이크(공용 스트림)를 먼저 연 뒤 음성 인식을 그 트랙으로 시작 (휴대폰에서 마이크를 두 번 여는 일 방지)
      let p = null; try{ p = startRehearsalMeter(); }catch(_){}
      if(p && p.then) p.then(go, go); else go();
    } else go();
  }, (item && item.audio_url) ? { url: item.audio_url } : undefined);
  if(!('speechSynthesis' in window)){
    showToast('이 브라우저는 음성 안내(TTS)를 지원하지 않아 질문이 텍스트로만 제공됩니다.');
  }
}

/* ============================================================
 * AI 대화 면접 (실제 면접 화면에서 StenoLoop 실행) — Step 5-A
 * ============================================================ */
const DIALOG_VOICE_PROVIDER = 'openai';    // 녹음 파일 → OpenAI 목소리(최대 4번 재시도). 면접 화면에서는 어느 모드든 브라우저 목소리로 바꾸지 않음 (2026-10-14)
/* 2026-11-05e 영어 질문: 듣기는 되는데 영어로 말하기가 어려운 학생은 '한국어로 답할게요'를 눌러 한국어로 답함 (그 질문만) */
function ivLangUI(isEn){
  const row = document.getElementById('iv-lang-row'); if(!row) return;
  if(typeof isEn === 'boolean') row.hidden = !isEn;
  const ko = StenoLoop._langOverride === 'ko';
  const b = document.getElementById('iv-lang-btn'), n = document.getElementById('iv-lang-note');
  if(b){ b.textContent = ko ? '영어로 답할게요' : '한국어로 답할게요'; b.classList.toggle('on', ko); }
  if(n) n.textContent = ko ? '한국어로 받아 적고 있어요. 꼬리질문도 한국어로 드려요.' : '영어 질문이에요. 영어로 답해 보세요.';
}
function ivToggleAnswerLang(){
  const ko = StenoLoop._langOverride !== 'ko';
  StenoLoop.setAnswerLang(ko ? 'ko' : null);
  ivLangUI();
  showToast(ko ? '한국어로 답해도 괜찮아요. 지금부터 한국어로 받아 적어요.' : '다시 영어로 받아 적어요.');
}
function dialogPhase(cls, text){ const p=document.getElementById('dialog-phase'); if(!p) return; p.className='dialog-phase '+(cls||''); document.getElementById('dialog-phase-text').textContent=text;
  const li=document.getElementById('live-interviewer'); if(li){ li.classList.remove('speaking','listening','thinking'); if(cls) li.classList.add(cls); } const lt=document.getElementById('live-phase-text'); if(lt) lt.textContent=text;
  if(typeof Persona !== 'undefined') Persona.setState(cls);
  try{ if(typeof IvPanel !== 'undefined') IvPanel.phase(cls); }catch(_){}
  try{ if(typeof Imv !== 'undefined') Imv.phase(cls); }catch(_){} }
/* ---------------- 내 모습 다시 보기 + 표정·시선 분석 (2026-10-12) ----------------
   - 라이브 면접에서 카메라가 켜져 있으면, 답변하는 동안의 내 모습을 답변마다 녹화 → 결과 화면에서 문항별로 다시 보기
   - 같은 시간 동안 얼굴 위치·고개 방향·시선·표정을 초당 약 3번 분석 → "표정·시선" 피드백
   - 2026-10-23j: 손이 얼굴로 가는 습관(손 분석, 약 1초에 1번 · 느린 기기·데이터 절약이면 생략), 고개를 자주 움직임, 화면에 다른 얼굴, 자세가 내려감도 잡음.
     문항별 피드백에 '표정·시선' 한 줄을 붙이고, 측정된 면접은 종합 점수에 10% 반영(답변 점수 90% + 표정·시선 10%)
   - 영상과 분석은 모두 이 기기 안에서만 처리. 서버에는 숫자 요약(nonverbal)만 저장하고 영상은 올리지 않음
   - 분석 엔진(MediaPipe Face Landmarker)은 카메라를 켠 라이브 면접에서만 불러옴. 못 불러오면 분석만 빠지고 녹화는 그대로 */
const FACE_TASKS_VER = '0.10.21';
const FACE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
/* 2026-12-07 새 기기 첫 장치 점검 때 화면이 약 7초 멈추던 것: 그래픽 카드로 하는 첫 분석이 계산 프로그램을 처음 만드는 동안(얼굴 5.8초·손 3.3초, 컴퓨터마다 처음 한 번)
   화면 쪽 일이 모두 기다렸음 → 분석을 화면과 따로 도는 일꾼(Web Worker)에서 함. 이 함수는 화면에서는 부르지 않고 글자로 바꿔 일꾼에 넣음(FaceCoach.wkLoad).
   일꾼은 결과에서 쓰는 값(얼굴 점 x·y, 표정 점수, 고개 행렬, 손 점)만 돌려줌 → 받은 뒤 세는 일(add·addHand)은 예전 그대로 */
function FaceWorkerBody(){
  var V = null, fs = null, lm = null, hm = null, handP = null;
  var make = function(Task, o, d){ var b = Object.assign({}, o.baseOptions, { delegate: d }); return Task.createFromOptions(fs, Object.assign({}, o, { baseOptions: b })); };
  var mk = function(Task, o){ return make(Task, o, 'GPU').catch(function(){ return make(Task, o, 'CPU'); }); };   // 그래픽 카드가 안 되면 CPU로
  var blank = function(){ var c = new OffscreenCanvas(256, 256); var x = c.getContext('2d'); if(x){ x.fillStyle = '#888'; x.fillRect(0, 0, 256, 256); } return c; };
  var pts = function(l){ return l.map(function(p){ return { x: p.x, y: p.y }; }); };
  var slim = function(r){ r = r || {}; return {
    faceLandmarks: (r.faceLandmarks || []).map(pts),
    faceBlendshapes: (r.faceBlendshapes || []).slice(0, 1).map(function(b){ return { categories: (b.categories || []).map(function(c){ return { categoryName: c.categoryName, score: c.score }; }) }; }),
    facialTransformationMatrixes: (r.facialTransformationMatrixes || []).slice(0, 1).map(function(m){ return { data: Array.from(m.data || []) }; }) }; };
  self.onmessage = async function(e){ var m = e.data || {};
    try{
      if(m.t === 'init'){   // 엔진·얼굴 분석을 만들고 바로 알림. 손 분석은 따로 만들어 다 되면 { t:'hand' }로 알림
        V = await import(m.base + '/vision_bundle.mjs'); fs = await V.FilesetResolver.forVisionTasks(m.base + '/wasm');
        lm = await mk(V.FaceLandmarker, m.face); self.postMessage({ id: m.id, ok: true });
        if(m.hand){ handP = mk(V.HandLandmarker, m.hand).then(function(h){ hm = h; self.postMessage({ t: 'hand', ok: true }); }, function(){ self.postMessage({ t: 'hand', ok: false }); }); }
        return; }
      if(m.t === 'warm'){ var s = m.img || blank();   // 미리 한 번씩 돌림 (그래픽 준비가 여기서 끝남)
        try{ lm.detectForVideo(s, m.ts); }catch(_){}
        if(handP){ try{ await handP; }catch(_){} } if(hm){ try{ hm.detectForVideo(s, m.ts); }catch(_){} }
        if(m.img && m.img.close) m.img.close(); self.postMessage({ id: m.id, ok: true }); return; }
      if(m.t === 'det'){ var r = lm.detectForVideo(m.img, m.ts), h = null, hms = 0;   // 한 장 분석. 손은 부탁받았고 얼굴이 보일 때만
        if(m.hand && hm && r && r.faceLandmarks && r.faceLandmarks[0] && r.faceLandmarks[0].length){ var b = performance.now();
          try{ var rh = hm.detectForVideo(m.img, m.ts); h = { landmarks: (rh.landmarks || []).map(pts) }; }catch(_){} hms = performance.now() - b; }
        if(m.img && m.img.close) m.img.close(); self.postMessage({ id: m.id, r: slim(r), h: h, hms: hms }); return; }
    }catch(err){ try{ if(m.img && m.img.close) m.img.close(); }catch(_){} self.postMessage({ id: m.id, err: String(err && err.message || err) }); }
  };
}
const FaceCoach = {
  lm:null, loading:null, failed:false, busy:false, timer:null, acc:null, lastTs:0, slow:0, interval:333, hm:null, handLoading:null, handOff:false, handSlow:0, tickN:0,
  load(){
    if(this.lm || this.failed) return Promise.resolve(this.lm);
    if(this.loading) return this.loading;
    const conn = navigator.connection;
    if(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))){ this.failed = true; return Promise.resolve(null); }   // 데이터 절약·아주 느린 망에서는 받지 않음
    this.loading = (async ()=>{
      try{
        try{ const w = await this.wkLoad(); if(w){ this.lm = w; return this.lm; } }catch(_){}   // 2026-12-07 일꾼(Web Worker)에서 먼저. 못 쓰면 아래 예전 방식
        const base = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${FACE_TASKS_VER}`;
        const vision = await import(`${base}/vision_bundle.mjs`);
        const fileset = await vision.FilesetResolver.forVisionTasks(`${base}/wasm`);
        const opts = d=>({ baseOptions:{ modelAssetPath: FACE_MODEL_URL, delegate: d }, runningMode:'VIDEO', numFaces:2, outputFaceBlendshapes:true, outputFacialTransformationMatrixes:true });   // 2026-10-23j: 2명까지 (다른 사람이 화면에 보이는지)
        try{ this.lm = await vision.FaceLandmarker.createFromOptions(fileset, opts('GPU')); }
        catch(e){ this.lm = await vision.FaceLandmarker.createFromOptions(fileset, opts('CPU')); }
        this.loadHand(vision, fileset);   // 손 분석은 따로 (실패해도 얼굴 분석은 그대로)
        return this.lm;
      }catch(e){ console.warn('[표정·시선 분석을 불러오지 못해 끔]', e && e.message || e); this.failed = true; return null; }
      finally{ this.loading = null; }
    })();
    return this.loading;
  },
  /** 2026-10-23j: 손이 얼굴 쪽으로 가는지 보는 손 분석 (데이터 절약·느린 망이면 받지 않음) */
  loadHand(vision, fileset){
    if(this.hm || this.handLoading || this.handOff) return;
    const conn = navigator.connection;
    if(conn && (conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || ''))){ this.handOff = true; return; }
    this.handLoading = (async ()=>{
      try{
        const opts = d=>({ baseOptions:{ modelAssetPath: HAND_MODEL_URL, delegate: d }, runningMode:'VIDEO', numHands:2 });
        try{ this.hm = await vision.HandLandmarker.createFromOptions(fileset, opts('GPU')); }
        catch(e){ this.hm = await vision.HandLandmarker.createFromOptions(fileset, opts('CPU')); }
      }catch(e){ console.warn('[손 분석을 불러오지 못해 끔]', e && e.message || e); this.handOff = true; }
      finally{ this.handLoading = null; }
    })();
  },
  /** 2026-12-02 첫 분석 한 번에 그래픽 준비(useProgram·readPixels)로 화면이 1~2초 멈춤 — 크롬 시험에서 면접 첫 '답변 시작하기' 때 1.86초.
   *  장치 점검 화면에서 카메라 미리보기(없으면 빈 그림)로 얼굴·손 분석을 한 번씩 미리 돌려 면접 중에는 멈추지 않게. 실패해도 면접에는 영향 없음 */
  async warm(src){
    if(this._warmed || this.failed) return false;
    const lm = await this.load(); if(!lm || this._warmed) return false;
    this._warmed = true;
    if(lm.wk){ let img = null; try{ const v = src || document.getElementById('setup-cam-video'); if(v && v.readyState >= 2 && v.videoWidth) img = await createImageBitmap(v); }catch(_){ img = null; }   // 2026-12-07 일꾼이면 일꾼 안에서 미리 돌림 (카메라가 아직이면 일꾼이 빈 그림으로)
      const t = Math.max(this.lastTs + 1, Math.round(performance.now())); this.lastTs = t;
      const r = await this.wkCall({ t:'warm', img, ts:t }, 60000, img ? [img] : []); if(r && r.err) console.warn('[표정·시선 분석 미리 돌리기]', r.err); return true; }
    const pick = ()=>{ const v = src || document.getElementById('setup-cam-video'); if(v && v.readyState >= 2 && v.videoWidth) return v; const c = document.createElement('canvas'); c.width = 256; c.height = 256; return c; };
    const ts = ()=>{ const t = Math.max(this.lastTs + 1, Math.round(performance.now())); this.lastTs = t; return t; };
    try{ lm.detectForVideo(pick(), ts()); }catch(e){ console.warn('[표정·시선 분석 미리 돌리기]', e && e.message); }
    try{ if(this.handLoading) await this.handLoading; if(this.hm && !this.handOff){ await new Promise(r=>setTimeout(r, 400)); this.hm.detectForVideo(pick(), ts()); } }catch(e){ console.warn('[손 분석 미리 돌리기]', e && e.message); }
    return true;
  },
  /** 2026-12-07 일꾼(Web Worker): 처음 그래픽 준비를 일꾼이 기다리고 화면은 멈추지 않음. 일꾼을 못 만들거나(오래된 브라우저)
   *  엔진을 못 받으면 null → 예전처럼 화면에서 함. 면접 도중 일꾼이 죽으면 그 면접은 분석만 빠지고, 다음 면접은 예전 방식으로 */
  wk:null, wkReq:null, wkSeq:0, wkHand:false, wkBad:false,
  async wkLoad(){
    if(this.wkBad || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function' || typeof FaceWorkerBody !== 'function') return null;
    let w = null, url = '';
    try{ url = URL.createObjectURL(new Blob(['(' + FaceWorkerBody.toString() + ')()'], { type:'text/javascript' })); w = new Worker(url); }catch(e){ this.wkBad = true; return null; }
    this.wk = w; this.wkReq = new Map(); this.wkHand = false;
    w.onmessage = e=>{ const m = e.data || {}; if(m.t === 'hand'){ this.wkHand = !!m.ok; if(!m.ok) this.handOff = true; return; } const f = this.wkReq && this.wkReq.get(m.id); if(f){ this.wkReq.delete(m.id); f(m); } };
    w.onerror = e=>{ try{ e.preventDefault(); }catch(_){} if(this.wk === w) this.wkDrop('일꾼 오류 ' + (e && e.message || '')); };
    const conn = navigator.connection; if(conn && (conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || ''))) this.handOff = true;   // 손 분석은 예전처럼 느린 망이면 받지 않음
    const r = await this.wkCall({ t:'init', base:`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${FACE_TASKS_VER}`,
      face:{ baseOptions:{ modelAssetPath: FACE_MODEL_URL }, runningMode:'VIDEO', numFaces:2, outputFaceBlendshapes:true, outputFacialTransformationMatrixes:true },
      hand: this.handOff ? null : { baseOptions:{ modelAssetPath: HAND_MODEL_URL }, runningMode:'VIDEO', numHands:2 } }, 90000);
    try{ URL.revokeObjectURL(url); }catch(_){}
    if(!r || r.err || !r.ok || this.wk !== w){ console.warn('[표정·시선 분석 일꾼을 못 써 예전 방식으로]', r && r.err || ''); if(this.wk === w) this.wkDrop(); this.wkBad = true; return null; }
    return { wk:true };
  },
  /** 일꾼을 내림: 기다리던 부탁은 모두 실패로 끝냄. 쓰던 분석이 일꾼이었으면 분석을 비우고 다음엔 예전 방식으로(미리 돌리기도 다시) */
  wkDrop(why){ const w = this.wk, q = this.wkReq; this.wk = null; this.wkReq = null; this.wkHand = false;
    if(this.lm && this.lm.wk){ this.lm = null; this.wkBad = true; this._warmed = false; }
    try{ if(w) w.terminate(); }catch(_){} if(q) q.forEach(f=>{ try{ f({ err: why || '일꾼 멈춤' }); }catch(_){} }); },
  /** 일꾼에 부탁 하나 → 답(오류·시간 초과도 { err }로, 밖으로 던지지 않음) */
  wkCall(msg, ms, tr){ return new Promise(res=>{ const w = this.wk, q = this.wkReq; if(!w || !q){ res({ err:'일꾼 없음' }); return; } const id = ++this.wkSeq; msg.id = id;
    const to = setTimeout(()=>{ if(q.delete(id)) res({ err:'시간 초과' }); }, ms);
    q.set(id, m=>{ clearTimeout(to); res(m); });
    try{ w.postMessage(msg, tr || []); }catch(e){ q.delete(id); clearTimeout(to); res({ err: String(e && e.message || e) }); } }); },
  /** 일꾼으로 한 장 분석 (tick이 부름). 답이 늦게 와 그 답변 구간이 이미 끝났으면 버림. 느리면 예전처럼 1초에 한 번으로 */
  wkTick(v){ const acc = this.acc; this.busy = true; const t0 = performance.now();
    const ts = Math.max(this.lastTs + 1, Math.round(performance.now())); this.lastTs = ts;
    const hand = this.wkHand && !this.handOff && (++this.tickN % 3 === 0);   // 손은 예전처럼 3번에 1번, 얼굴이 보일 때만 (얼굴은 일꾼이 이 장에서 봄)
    return Promise.resolve().then(()=>createImageBitmap(v)).then(img=>this.wkCall({ t:'det', img, ts, hand }, 4000, [img])).then(m=>{
      if(m && m.r && this.acc === acc){ this.add(acc, m.r); if(m.h) this.addHand(acc, m.h); }
      if(m && m.hms > 220 && ++this.handSlow >= 4) this.handOff = true;
    }).catch(()=>{}).then(()=>{ this.busy = false; const dt = performance.now() - t0;
      if(dt > 160 && ++this.slow >= 6 && this.interval < 1000){ this.interval = 1000; if(this.timer){ clearInterval(this.timer); this.timer = setInterval(()=>this.tick(), this.interval); } } }); },
  newAcc(){ return { n:0, face:0, front:0, down:0, away:0, smile:0, centered:0, far:0, near:0, multi:0, move:0, low:0, hand:0, handN:0, py:null, pp:null, box:null }; },
  startSeg(acc){ this.acc = acc; if(!this.timer) this.timer = setInterval(()=>this.tick(), this.interval); },
  endSeg(acc){
    if(this.acc === acc) this.acc = null;
    if(!this.acc && this.timer){ clearInterval(this.timer); this.timer = null; }
    return this.summarize(acc);
  },
  tick(){
    if(!this.acc || !this.lm || this.busy) return;
    const v = document.getElementById('cam-video');
    if(!v || v.readyState < 2 || !v.videoWidth || document.visibilityState !== 'visible') return;
    if(this.lm.wk) return this.wkTick(v);   // 2026-12-07 일꾼이 분석 (화면은 기다리지 않음)
    this.busy = true; const t0 = performance.now();
    try{
      const ts = Math.max(this.lastTs + 1, Math.round(performance.now())); this.lastTs = ts;
      const r = this.lm.detectForVideo(v, ts);
      this.add(this.acc, r);
      // 2026-10-23j: 손 분석은 3번에 1번(약 1초에 1번), 얼굴이 보일 때만 · 너무 느리면 끔
      if(this.hm && !this.handOff && this.acc.box && (++this.tickN % 3 === 0)){
        const h0 = performance.now();
        try{ this.addHand(this.acc, this.hm.detectForVideo(v, ts)); }catch(_){}
        if(performance.now() - h0 > 220 && ++this.handSlow >= 4) this.handOff = true;
      }
    }catch(e){ /* 한 장 실패는 건너뜀 */ }
    const dt = performance.now() - t0;
    if(dt > 160 && ++this.slow >= 6 && this.interval < 1000){ this.interval = 1000; if(this.timer){ clearInterval(this.timer); this.timer = setInterval(()=>this.tick(), this.interval); } }   // 느린 휴대폰은 1초에 한 번
    this.busy = false;
  },
  /** 한 장 분석 → 누적 */
  add(acc, r){
    acc.n++;
    const lms = r && r.faceLandmarks && r.faceLandmarks[0];
    acc.box = null;
    if(!lms || !lms.length){ acc.py = null; return; }
    acc.face++;
    if(r.faceLandmarks.length >= 2) acc.multi++;   // 2026-10-23j 다른 얼굴
    let minX=1, maxX=0, minY=1, maxY=0;
    for(const pt of lms){ if(pt.x<minX) minX=pt.x; if(pt.x>maxX) maxX=pt.x; if(pt.y<minY) minY=pt.y; if(pt.y>maxY) maxY=pt.y; }
    const cx = (minX+maxX)/2, cy = (minY+maxY)/2, w = maxX-minX;
    acc.box = { minX, maxX, minY, maxY };
    if(Math.abs(cx-0.5) < 0.2 && Math.abs(cy-0.45) < 0.25) acc.centered++;
    if(w < 0.16) acc.far++; else if(w > 0.7) acc.near++;
    if(cy > 0.68) acc.low++;   // 2026-10-23j 얼굴이 화면 아래쪽 = 자세가 내려감
    const a = this.angles(r);
    if(acc.py != null && (Math.abs(a.yaw - acc.py) > 12 || Math.abs(a.pitch - acc.pp) > 10)) acc.move++;   // 2026-10-23j 짧은 사이 고개가 크게 움직임
    acc.py = a.yaw; acc.pp = a.pitch;
    const bs = {}; ((r.faceBlendshapes && r.faceBlendshapes[0] && r.faceBlendshapes[0].categories) || []).forEach(c=>{ bs[c.categoryName] = c.score; });
    const eyeDown = ((bs.eyeLookDownLeft||0) + (bs.eyeLookDownRight||0)) / 2;
    const eyeSide = Math.max(((bs.eyeLookOutLeft||0) + (bs.eyeLookInRight||0)) / 2, ((bs.eyeLookInLeft||0) + (bs.eyeLookOutRight||0)) / 2);
    acc.smile += ((bs.mouthSmileLeft||0) + (bs.mouthSmileRight||0)) / 2;
    const down = eyeDown > 0.42;
    const away = !down && (Math.abs(a.yaw) > 24 || Math.abs(a.pitch) > 24 || eyeSide > 0.55);
    if(down) acc.down++; else if(away) acc.away++; else acc.front++;
  },
  /** 2026-10-23j: 손가락 끝이 얼굴 상자(조금 넓힘) 안에 들어오면 '손이 얼굴로' */
  addHand(acc, rh){
    const b = acc.box; if(!b) return;
    acc.handN++;
    const pad = 0.04, hands = (rh && rh.landmarks) || [];
    const hit = hands.some(h=>[4,8,12,16,20].some(k=>{ const p = h[k]; return p && p.x > b.minX-pad && p.x < b.maxX+pad && p.y > b.minY-pad && p.y < b.maxY+pad; }));
    if(hit) acc.hand++;
  },
  /** 얼굴 변환 행렬 → 좌우(yaw)·위아래(pitch) 각도 (도). 행렬은 열 우선 4×4 */
  angles(r){
    const m = r && r.facialTransformationMatrixes && r.facialTransformationMatrixes[0] && r.facialTransformationMatrixes[0].data;
    if(!m || m.length < 16) return { yaw:0, pitch:0 };
    const r20 = m[2], r21 = m[6], r22 = m[10];
    let yaw = Math.asin(Math.max(-1, Math.min(1, -r20))) * 180 / Math.PI;
    let pitch = Math.atan2(r21, r22) * 180 / Math.PI;
    if(pitch > 90) pitch -= 180; else if(pitch < -90) pitch += 180;
    return { yaw, pitch };
  },
  /** 2026-11-18g 정면·시선 아래·옆·위는 한 화면을 셋 중 하나로만 세므로 합이 100%여야 함. 따로 반올림하면 99%·101%가 될 수 있어 남는 1%를 소수점이 큰 쪽에 줌 */
  split3(a, b, c){ const t = (a || 0) + (b || 0) + (c || 0); if(!(t > 0)) return [0, 0, 0];
    const raw = [a, b, c].map(x=>(x || 0) / t * 100), out = raw.map(Math.floor); let left = 100 - out.reduce((s, x)=>s + x, 0);
    raw.map((x, i)=>[x - out[i], i]).sort((p, q)=>q[0] - p[0]).forEach(([, i])=>{ if(left > 0){ out[i]++; left--; } }); return out; },
  summarize(acc){
    if(!acc || acc.n < 3) return null;
    const pct = (x, d)=> d ? Math.round(x / d * 100) : 0;
    const f = acc.face, [fp, dp, ap] = this.split3(acc.front, acc.down, acc.away);
    return { frames: acc.n, facePct: pct(f, acc.n), frontPct: fp, downPct: dp, awayPct: ap,
             smile: f ? Math.round(acc.smile / f * 100) / 100 : 0, centeredPct: pct(acc.centered, f), farPct: pct(acc.far, f), nearPct: pct(acc.near, f),
             multiPct: pct(acc.multi, f), movePct: pct(acc.move, f), lowPct: pct(acc.low, f), handPct: acc.handN >= 3 ? pct(acc.hand, acc.handN) : null };
  },
  /** 여러 답변을 프레임 수로 가중 평균 */
  overall(list){
    const xs = (list || []).map((x,i)=>x ? Object.assign({ i }, x) : null).filter(x=>x && x.frames >= 3);
    if(!xs.length) return null;
    const W = xs.reduce((s,x)=>s + x.frames, 0);
    const avg = k => Math.round(xs.reduce((s,x)=>s + x[k] * x.frames, 0) / W);
    const fw = xs.reduce((s,x)=>s + x.frames * x.facePct / 100, 0) || 1;
    const avgF = k => Math.round(xs.reduce((s,x)=>s + x[k] * x.frames * x.facePct / 100, 0) / fw);
    const rawF = k => xs.reduce((s,x)=>s + (x[k] || 0) * x.frames * x.facePct / 100, 0) / fw, [fp, dp, ap] = this.split3(rawF('frontPct'), rawF('downPct'), rawF('awayPct'));   // 2026-11-18g 합 100%
    return { v:1, frames: W, answers: xs.length, facePct: avg('facePct'), frontPct: fp, downPct: dp, awayPct: ap,
             smile: Math.round(xs.reduce((s,x)=>s + x.smile * x.frames * x.facePct / 100, 0) / fw * 100) / 100,
             centeredPct: avgF('centeredPct'), farPct: avgF('farPct'), nearPct: avgF('nearPct'),
             multiPct: avgF('multiPct') || 0, movePct: avgF('movePct') || 0, lowPct: avgF('lowPct') || 0,
             handPct: (()=>{ const hs = xs.filter(x=>x.handPct != null); if(!hs.length) return null; const hw = hs.reduce((s,x)=>s + x.frames, 0); return Math.round(hs.reduce((s,x)=>s + x.handPct * x.frames, 0) / hw); })(),
             items: xs.map(x=>({ i:x.i, facePct:x.facePct, frontPct:x.frontPct, downPct:x.downPct, awayPct:x.awayPct, movePct:x.movePct || 0, multiPct:x.multiPct || 0, lowPct:x.lowPct || 0, handPct:x.handPct })) };
  },
  /** 요약 → 잘한 점 / 고칠 점 문장 */
  tips(o){
    const good = [], fix = [];
    if(!o) return { good, fix };
    if(o.facePct < 70) fix.push(`답변하는 동안 얼굴이 화면에 보인 시간이 ${o.facePct}%예요. 휴대폰·노트북을 눈높이에 고정하고 얼굴과 어깨가 화면 가운데 오게 맞춰 보세요.`);
    if(o.downPct >= 30) fix.push(`시선이 아래로 내려간 시간이 ${o.downPct}%예요. 메모나 대본을 읽는 것처럼 보일 수 있어요. 카메라를 면접관의 눈이라고 생각하고 말해 보세요.`);
    else if(o.downPct >= 15) fix.push(`가끔 시선이 아래로 내려가요(${o.downPct}%). 생각할 때도 고개를 들고 카메라 쪽을 보는 연습을 해 보세요.`);
    if(o.awayPct >= 25) fix.push(`고개나 시선이 옆·위로 돌아간 시간이 ${o.awayPct}%예요. 답을 떠올릴 때 시선이 흩어지지 않게, 말을 시작할 때마다 카메라를 다시 봐 주세요.`);
    if(o.facePct >= 70 && o.farPct >= 40) fix.push('얼굴이 화면에서 작게 보여요. 카메라에 조금 더 가까이 앉으면 표정이 잘 전달돼요.');
    // 2026-10-23j 행동
    if(o.handPct != null && o.handPct >= 10) fix.push(`손이 얼굴·머리 쪽으로 간 순간이 ${o.handPct}% 있었어요. 얼굴을 만지거나 턱을 괴는 습관은 긴장하거나 자신 없어 보일 수 있어요. 손은 책상 위나 무릎에 편하게 올려 두세요.`);
    if((o.movePct||0) >= 20) fix.push(`고개를 자주 크게 움직였어요(${o.movePct}%). 고개를 흔들거나 자주 끄덕이면 산만해 보일 수 있어요. 말할 때는 고개를 가만히 두고 카메라를 바라봐 주세요.`);
    if((o.multiPct||0) >= 5) fix.push('화면에 다른 사람 얼굴이 함께 잡힌 때가 있었어요. 실제 화상 면접은 혼자 있는 조용한 곳에서 보세요.');
    if((o.lowPct||0) >= 40) fix.push(`얼굴이 화면 아래쪽에 있는 시간이 길었어요(${o.lowPct}%). 몸이 처져 보일 수 있으니 허리를 펴고 카메라를 눈높이에 맞춰 주세요.`);
    if(o.smile < 0.06) fix.push('답변 내내 표정이 굳어 보였어요. 첫인사와 마지막 말에서는 입꼬리를 살짝 올려 부드러운 인상을 만들어 보세요.');
    if(o.frontPct >= 75) good.push(`카메라(정면)를 보며 답한 시간이 ${o.frontPct}%로 안정적이에요.`);
    if(o.facePct >= 90 && o.centeredPct >= 70) good.push('얼굴이 화면 가운데에 안정적으로 자리 잡고 있었어요.');
    if(o.smile >= 0.12 && o.smile <= 0.6) good.push('표정이 부드러워 편안한 인상을 줬어요.');
    if(o.handPct != null && o.handPct < 5 && (o.movePct||0) < 10) good.push('손이나 고개를 크게 움직이지 않고 차분한 자세를 지켰어요.');
    return { good, fix };
  },
  chipText(x){ return x ? `정면 ${x.frontPct}% · 시선 아래 ${x.downPct}% · 얼굴 보임 ${x.facePct}%` : ''; },
  /** 2026-10-23j: 문항 하나의 표정·시선·행동 → 피드백에 붙이는 짧은 문장 (문제 큰 것 2개까지) */
  answerNote(x){
    if(!x || !(x.frames >= 3 || x.facePct != null)) return null;
    const w = [];
    if(x.facePct < 60) w.push(`얼굴이 화면에 보인 시간이 ${x.facePct}%뿐이었어요`);
    if(x.downPct >= 30) w.push(`시선이 아래로 내려간 시간이 ${x.downPct}%예요(대본을 읽는 것처럼 보일 수 있어요)`);
    else if(x.awayPct >= 25) w.push(`시선이 옆·위로 돌아간 시간이 ${x.awayPct}%예요`);
    if(x.handPct != null && x.handPct >= 15) w.push('손이 얼굴 쪽으로 자주 갔어요');
    if((x.movePct||0) >= 25) w.push('고개를 자주 크게 움직였어요');
    if((x.multiPct||0) >= 5) w.push('화면에 다른 사람 얼굴이 잡혔어요');
    if(w.length) return { warn:true, text: w.slice(0,2).join(' · ') + '.' };
    if(x.facePct >= 80 && x.frontPct >= 70) return { warn:false, text:`카메라를 보며 안정적으로 답했어요(정면 ${x.frontPct}%).` };
    return null;
  },
  answerNoteHtml(x){ const n = this.answerNote(x); return n ? `<p class="q-fb-nv${n.warn?' warn':''}"><b>표정·시선</b>${escapeHtml(n.text)}</p>` : ''; },
};
const SelfCam = {
  clips: [], seg: null,
  enabled(){
    const st = state.cameraStream;
    return !!(window.MediaRecorder && state.interviewMode === 'dialog' && state.camOn && state.recPref !== false && st && st.getVideoTracks().some(t=>t.readyState === 'live'));   // 2026-11-12 녹화를 끄면 답변 영상·표정 분석도 안 함
  },
  reset(){ this.stopSeg(); this.clips.forEach(c=>{ if(c && c.url){ try{ URL.revokeObjectURL(c.url); }catch(_){} } }); this.clips = []; },
  /** 답변 듣기가 시작될 때 */
  begin(resume){
    // 2026-12-09 답하던 중 멈췄다 같은 답을 이어 들으면 예전엔 앞부분 답변 영상·표정 기록을 버리고 새로 시작 → 멈춘 녹화를 이어서 (pause와 짝)
    if(resume && this.seg && this.seg.rec){ try{ if(this.seg.rec.state === 'paused') this.seg.rec.resume(); }catch(_){} return; }
    this.stopSeg();
    if(!this.enabled()) return;
    const seg = { t0: Date.now(), chunks: [], rec: null, done: null, face: FaceCoach.newAcc() };
    this.seg = seg;
    FaceCoach.startSeg(seg.face);
    const vt = state.cameraStream.getVideoTracks()[0];
    const startRec = (audioTrack)=>{
      if(this.seg !== seg) return;
      const ms = new MediaStream([vt].concat(audioTrack ? [audioTrack] : []));
      // 소리가 없으면 영상 전용 형식으로 (소리 코덱을 지정한 채 소리 없이 시작하면 실패하는 브라우저가 있음)
      const types = audioTrack ? ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a', 'video/mp4'] : ['video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4'];
      const cands = types.filter(t=>{ try{ return MediaRecorder.isTypeSupported(t); }catch(_){ return false; } }).concat(['']);
      for(const type of cands){
        try{
          const rec = new MediaRecorder(ms, Object.assign({ videoBitsPerSecond: 450000 }, audioTrack ? { audioBitsPerSecond: 48000 } : {}, type ? { mimeType: type } : {}));
          rec.ondataavailable = e=>{ if(e.data && e.data.size) seg.chunks.push(e.data); };
          seg.done = new Promise(res=>{ rec.onstop = ()=>res(); });
          rec.start(1000);
          seg.rec = rec; seg.type = rec.mimeType || type || 'video/webm'; seg.recT0 = Date.now();
          break;
        }catch(e){ seg.rec = null; }
      }
    };
    // 답변 듣기용 마이크가 열리면 그 소리도 함께 담음 (새로 마이크를 열지 않음 — 휴대폰 통화 모드 방지). 0.6초 안에 없으면 영상만
    let tries = 0;
    const wait = ()=>{
      if(this.seg !== seg) return;
      const st = StenoListener.stream; const at = st && st.getAudioTracks ? st.getAudioTracks().find(t=>t.readyState === 'live') : null;
      if(at || ++tries > 5) startRec(at || null); else setTimeout(wait, 120);
    };
    wait();
  },
  /** 2026-12-09 면접을 멈추면 답변 녹화도 멈춤 (멈춘 동안의 빈 화면이 답변 영상에 들어가지 않게) */
  pause(){ try{ const r = this.seg && this.seg.rec; if(r && r.state === 'recording') r.pause(); }catch(_){} },
  /** 답변이 끝났을 때 → Promise<{blob, ms, type, face}> */
  end(){
    const seg = this.seg; this.seg = null;
    if(!seg) return Promise.resolve(null);
    const face = FaceCoach.endSeg(seg.face);
    if(!seg.rec) return Promise.resolve(face ? { face } : null);
    try{ if(seg.rec.state !== 'inactive') seg.rec.stop(); }catch(_){}
    const ms = Date.now() - (seg.recT0 || seg.t0);
    return Promise.race([seg.done || Promise.resolve(), new Promise(r=>setTimeout(r, 2500))]).then(()=>{
      const blob = seg.chunks.length ? new Blob(seg.chunks, { type: seg.type }) : null;
      return { blob: blob && blob.size > 1500 ? blob : null, ms, type: seg.type, face };
    });
  },
  /** 답변으로 이어지지 않은 녹화(다시 묻기·건너뛰기)는 버림 */
  stopSeg(){
    const s = this.seg; this.seg = null; if(!s) return;
    try{ if(s.rec && s.rec.state !== 'inactive'){ s.rec.ondataavailable = null; s.rec.stop(); } }catch(_){}
    FaceCoach.endSeg(s.face);
  },
  async collect(asks){
    this.reset();
    const out = [];
    for(let i=0;i<asks.length;i++){
      const pr = asks[i] && asks[i].selfcamP;
      if(!pr){ out[i] = null; continue; }
      try{
        const r = await Promise.race([pr, new Promise(res=>setTimeout(()=>res(null), 3500))]);
        out[i] = r ? { url: r.blob ? URL.createObjectURL(r.blob) : null, ms: r.ms || 0, type: r.type || '', face: r.face || null } : null;
      }catch(_){ out[i] = null; }
    }
    this.clips = out;
  },
  face(i){ return (this.clips[i] && this.clips[i].face) || null; },
  has(i){ return !!(this.clips[i] && this.clips[i].url); },
  any(){ return this.clips.some(c=>c && c.url); },
  buttonHtml(i){
    if(!this.has(i)) return '';
    return `<button type="button" class="sc-btn" onclick="event.stopPropagation(); SelfCam.open(${i})" aria-label="내 모습 다시 보기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/></svg><span>내 모습 보기</span></button>`;
  },
  open(i){
    const c = this.clips[i]; if(!c || !c.url) return;
    try{ AnswerAudio.stop(); }catch(_){}
    const item = (state.interviewQuestions || [])[i];
    document.getElementById('sc-title').textContent = `Q${i+1} 내 모습 다시 보기`;
    document.getElementById('sc-q').textContent = item ? item.q : '';
    const v = document.getElementById('sc-video'); v.src = c.url;
    const f = c.face;
    const t = FaceCoach.tips(f);
    document.getElementById('sc-face').innerHTML = f
      ? `<div class="sc-chips"><span><b>${f.frontPct}%</b>정면</span><span class="${f.downPct>=30?'warn':''}"><b>${f.downPct}%</b>시선 아래</span><span class="${f.awayPct>=25?'warn':''}"><b>${f.awayPct}%</b>옆·위</span><span class="${f.facePct<70?'warn':''}"><b>${f.facePct}%</b>얼굴 보임</span></div>`
        + (t.fix.length || t.good.length ? `<ul class="sc-tips">${t.fix.slice(0,2).map(x=>`<li class="fix">${escapeHtml(x)}</li>`).join('')}${t.good.slice(0,1).map(x=>`<li class="good">${escapeHtml(x)}</li>`).join('')}</ul>` : '')
      : '<p class="sc-none">이 답변은 표정·시선 분석 기록이 없어요.</p>';
    const ext = /mp4/.test(c.type) ? 'mp4' : 'webm';
    const dl = document.getElementById('sc-download'); dl.href = c.url; dl.download = `ZAVAPASS_Q${i+1}.${ext}`;
    document.getElementById('modal-selfcam').classList.add('active');
    try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(_){}
  },
  close(){ const v = document.getElementById('sc-video'); try{ v.pause(); }catch(_){} document.getElementById('modal-selfcam').classList.remove('active'); },
};
/** 결과 화면: 표정·시선 패널 */
function renderNonverbalPanel(){
  const box = document.getElementById('nv-panel'); if(!box) return;
  const o = state.nonverbal;
  if(!o){
    box.hidden = !SelfCam.any();
    if(!box.hidden) box.innerHTML = `<div class="section-title"><span>표정·시선</span></div><p class="nv-note">이번에는 표정·시선 분석을 하지 못했어요(분석 도구를 불러오지 못함). 문항별 "내 모습 보기"로 직접 확인해 보세요.</p>`;
    return;
  }
  const t = FaceCoach.tips(o);
  const tile = (v, l, warn)=>`<div class="nv-tile${warn?' warn':''}"><b>${v}</b><span>${l}</span></div>`;
  box.innerHTML = `<div class="section-title"><span>표정·시선 <small class="nv-tag">카메라 분석 · 종합 점수에 10% 반영</small></span></div>
    <div class="nv-tiles${o.handPct != null && o.movePct != null ? ' six' : ''}">${tile(o.frontPct+'%', '정면(카메라)을 본 시간', o.frontPct < 60)}${tile(o.downPct+'%', '시선이 아래로', o.downPct >= 30)}${tile(o.awayPct+'%', '옆·위를 본 시간', o.awayPct >= 25)}${tile(o.facePct+'%', '얼굴이 화면에 보임', o.facePct < 70)}${o.handPct != null ? tile(o.handPct+'%', '손이 얼굴 쪽으로', o.handPct >= 10) : ''}${o.movePct != null ? tile(o.movePct+'%', '고개를 크게 움직임', o.movePct >= 20) : ''}</div>
    ${state.lastNvScore != null && state.lastContentAvg ? `<p class="nv-score-note">종합 점수 ${state.lastAverageScore}점 = 답변 점수 ${state.lastContentAvg}점 × 90% + 표정·시선 ${state.lastNvScore}점 × 10%</p>` : ''}
    ${t.good.length ? `<div class="nv-col good"><b>잘한 점</b><ul>${t.good.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul></div>` : ''}
    ${t.fix.length ? `<div class="nv-col fix"><b>다듬을 점</b><ul>${t.fix.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul></div>` : ''}
    <p class="nv-note">답변하는 동안의 얼굴 방향·시선·표정을 이 기기에서만 분석했어요. 영상은 서버에 올리지 않고, 이 화면을 닫으면 사라져요. 필요하면 문항별 "내 모습 보기"에서 영상을 저장하세요.${SelfCam.any() ? '' : ' (이번 면접은 녹화 영상이 없어요)'}</p>`;
  box.hidden = false;
}
/** 지난 기록 상세: 저장된 표정·시선 요약 */
function nonverbalMiniHtml(o){
  if(!o || !o.frames) return '';
  const t = FaceCoach.tips(o);
  return `<div class="nv-mini"><b>표정·시선</b><span>정면 ${o.frontPct}% · 시선 아래 ${o.downPct}% · 옆·위 ${o.awayPct}% · 얼굴 보임 ${o.facePct}%</span>${t.fix.length ? `<p>${escapeHtml(t.fix[0])}</p>` : (t.good.length ? `<p>${escapeHtml(t.good[0])}</p>` : '')}</div>`;
}
/* ---------------- 면접 중간 저장 (2026-10-12) ----------------
   답변 하나가 끝날 때마다 이 기기에 임시 저장 → 휴대폰이 꺼지거나 새로고침·창 닫힘으로 끊겨도
   다시 들어오면 "이어서 하기 / 지금까지 결과 보기 / 지우기"를 고를 수 있음. 결과가 저장되면 지움. (음성 녹음 파일은 저장하지 않음) */
const InterviewDraft = {
  key(){ return 'stenotalk_iv_draft_' + ((state.currentUser && state.currentUser.id) || 'anon'); },
  save(part){
    if(!state.currentUser || state.demoResult || state.interviewMode !== 'dialog') return;
    try{ if(ScriptDemo.on()) return; }catch(_){}   // 2026-11-23f 대본 시연 계정은 이어하기를 남기지 않음 (늘 처음부터 대본대로)
    const asks = (part.asks || []).map(a=>{ const o = Object.assign({}, a); delete o.audioParts; delete o.selfcamP; return o; });
    const d = {
      v:1, uid: state.currentUser.id, savedAt: Date.now(), startTime: state.startTime,
      activeMs: Math.max(0, Date.now() - state.startTime - (state.pausedMs||0)),
      fieldId: state.selectedField && state.selectedField.id, fieldName: state.selectedField && state.selectedField.name,
      realSet: !!state.dialogRealSet, difficulty: state.difficulty, questionCount: state.questionCount, pressure: state.dialogPressure,
      followups: state.dialogFollowups, timedMode: state.timedMode,
      reviewQuestions: (state.selectedField && state.selectedField.id === 'review') ? (state.reviewQuestions || null) : null,
      questions: part.questions || null, doneQ: part.doneQ || 0, setLeftMs: part.setLeftMs, asks,
      prefs: { typed: !!state.flTyped, cam: state.camPref !== false, rec: state.recPref, imv: state.imvPrefs || null, review: !!state.flReview },   // 2026-12-09 되살리면 카메라 끔·글로 답하기·녹화 끔이 풀리고 복습은 몰입형 대신 예전 화면으로 나오던 것: 준비에서 고른 것도 같이 보관
      flowCtx: state.flowCtx ? JSON.parse(JSON.stringify(state.flowCtx)) : null,   // 2026-12-07 새로고침·브라우저가 꺼진 뒤 '이어서 연습'하면 면접 준비에서 고른 것(면접관·면접 종류·기관)이 없어져 목소리가 자막으로만 나오고 기록의 면접 종류·기관이 비던 것: 같이 보관
    };
    try{ localStorage.setItem(this.key(), JSON.stringify(d)); }catch(_){}
  },
  load(){
    try{
      const d = JSON.parse(localStorage.getItem(this.key()) || 'null');
      if(!d || d.v !== 1 || !state.currentUser || d.uid !== state.currentUser.id) return null;
      if(Date.now() - d.savedAt > 3 * 86400000){ this.clear(); return null; }   // 3일 지난 것은 버림
      if(!(d.asks || []).some(a=>String(a.answer||'').trim())){ this.clear(); return null; }   // 답한 게 없으면 버림
      return d;
    }catch(_){ return null; }
  },
  clear(){ try{ localStorage.removeItem(this.key()); }catch(_){} },
  /** 대시보드에 들어왔을 때 끝나지 않은 면접이 있으면 안내 */
  offer(opt){
    if(!state.currentUser || state.currentUser.isAdmin || isPendingUser()) return;
    if(typeof interviewInProgress === 'function' && interviewInProgress()) return;
    if(!(opt && opt.lockChecked) && IvLock.can()){ const u = state.currentUser.id; IvLock.other().then(b=>{ if(!b && state.currentUser && state.currentUser.id === u) this.offer({ lockChecked:true }); }); return; }   // 2026-12-09 같은 계정 다른 창이 면접 중이면 '중간에 끊겼어요'를 띄우지 않음 (거기서 결과 보기·이어서 연습을 누르면 기록이 하나 더 생기던 것)
    const d = this.load(); if(!d) return;
    const answered = d.asks.filter(a=>String(a.answer||'').trim()).length;
    const total = d.questions ? d.questions.length : null;
    const left = total != null ? Math.max(0, total - (d.doneQ||0)) : null;
    const t = new Date(d.savedAt);
    const when = `${t.getMonth()+1}월 ${t.getDate()}일 ${String(t.getHours()).padStart(2,'0')}:${String(t.getMinutes()).padStart(2,'0')}`;
    document.getElementById('draft-desc').textContent = `${when}에 하던 ${d.fieldName || ''} ${d.realSet ? '실전 세트 ' : ''}면접이 중간에 끊겼어요. 답변 ${answered}개는 이 기기에 저장되어 있어요.`;
    const rb = document.getElementById('draft-resume');
    if(rb){ rb.hidden = !(left && d.questions); rb.textContent = left ? `이어서 연습 (남은 질문 ${left}개)` : '이어서 연습'; }
    document.getElementById('modal-draft').classList.add('active');
    try{ Activity.log('draft_offer', { answered, left }); }catch(_){}
  },
  applyState(d){
    const f = FIELDS.find(x=>x.id === d.fieldId) || (d.fieldId === 'review' ? REVIEW_FIELD : null);
    if(!f) return false;
    state.selectedField = f; state.difficulty = d.difficulty || state.difficulty; state.questionCount = d.questionCount || state.questionCount;
    state.dialogPressure = d.pressure || state.dialogPressure; if(d.followups != null) state.dialogFollowups = d.followups;
    state.timedMode = d.timedMode || 'free'; state.realSet = !!d.realSet; state.interviewStyle = 'dialog';
    if(d.reviewQuestions) state.reviewQuestions = d.reviewQuestions;
    { const p = d.prefs || {}; if(d.prefs){ state.flTyped = !!p.typed; state.camPref = p.cam !== false; state.recPref = p.rec; state.imvPrefs = p.imv || null; } state.flReview = !!(p.review || (d.flowCtx && d.flowCtx.review)); try{ if(StartFlow.camOff()) state.camPref = false; }catch(_){} }   // 2026-12-09 준비에서 고른 것 되살림 (예전 보관본은 복습 여부·이 기기 '카메라 끔'만)
    if('flowCtx' in d){ state.flowCtx = d.flowCtx || null; CompanyData.cur = null; state.companyPackP = null;   // 2026-12-07 면접 준비에서 고른 것 되살림 (예전에 보관한 것은 flowCtx가 없어 예전 그대로)
      const fc = state.flowCtx; if(fc && fc.purpose === 'job' && fc.job && fc.job.companyId){ try{ state.companyPackP = CompanyData.pack(fc.job.companyId).then(p=>{ CompanyData.cur = p; return p; }); }catch(_){} } }   // 기관 맞춤이면 기관 자료도 다시 (저장할 때 기관이 같이 남게)
    return true;
  },
};
function draftClose(){ document.getElementById('modal-draft').classList.remove('active'); }
/** 이어서 하기: 같은 면접(같은 문항 목록)으로 남은 질문부터 */
function draftResume(){
  const d = InterviewDraft.load(); draftClose();
  if(!d || !InterviewDraft.applyState(d)){ showToast('이어서 할 면접 정보를 찾지 못했어요.', 'warn'); return; }
  MobileAudio.unlock();
  state.resumeDraft = d;
  try{ Activity.log('draft_resume', { done: d.doneQ }); }catch(_){}
  startDialogInterview();
}
/** 지금까지 결과 보기: 답한 내용으로 결과 리포트를 만들고 기록에 저장 */
async function draftShowResult(){
  const d = InterviewDraft.load(); draftClose();
  if(!d || !InterviewDraft.applyState(d)){ showToast('저장된 답변을 찾지 못했어요.', 'warn'); return; }
  try{
    state.demoResult = false; state.interviewMode = 'dialog'; state.dialogRealSet = !!d.realSet;
    state.startTime = d.startTime; state.pausedMs = Math.max(0, (Date.now() - d.startTime) - (d.activeMs || 0));
    state.pendingGrades = []; state.savedRecordId = null; state.saveDone = false; state.lastSaveArgs = null; state.savePayload = null;
    state.answerScores=[]; state.answerFeedback=[]; state.answerTexts=[]; state.answerDelivery=[];
    StenoLoop.stats = { setTimeUp:false };
    try{ Activity.log('draft_result', { answered: d.asks.length }); }catch(_){}
    if(state.companyPackP){ try{ await Promise.race([state.companyPackP, new Promise(r=>setTimeout(r, 5000))]); }catch(_){} }   // 2026-12-07 바로 저장하니 기관 자료를 잠깐(최대 5초) 기다림 — 못 받아도 저장은 그대로
    await finishDialogInterview(d.asks.map(a=>Object.assign({}, a)), []);
  }catch(e){ console.error(e); showToast('결과를 만들지 못했어요. '+friendlyErr(e), 'warn'); }
}
async function draftDiscard(){
  if(!(await zConfirm({ title:'이 기록을 삭제할까요?', desc:'이 기기에 보관한 답변이 지워지고 되돌릴 수 없어요. 결과로 남기려면 취소하고 \'지금까지 답한 내용으로 결과 보기\'를 눌러 주세요.', ok:'삭제', cancel:'취소', danger:true }))) return;
  InterviewDraft.clear(); draftClose(); showToast('끊겼던 면접 기록을 지웠어요.', 'info');
}
function startDialogInterview(){
  try{ SessionGuard.check('interview'); }catch(_){}
  AnswerAudio.clear(); state.answerTimeLimit = null;
  try{ SelfCam.reset(); state.nonverbal = null; state.answerFace = null; if(state.camPref !== false) FaceCoach.load(); }catch(_){}
  closeSetup();
  state.interviewMode = 'dialog';
  try{ Imv.begin(); }catch(e){ console.warn('[실전 모드 화면]', e); }
  state.currentQ = 0; state.answered = false; state.micOn = true; state.camOn = state.camPref !== false;
  state.startTime = Date.now(); state.dialogAbortFor = 0;   // 2026-12-09 앞에서 질문 전에 마친 표시는 새로 시작할 때 비움 (같은 이어하기를 다시 골라도 시작되게)
  state.answerScores=[]; state.answerFeedback=[]; state.answerTexts=[]; state.answerDelivery=[]; state.pendingGrades=[]; state.followupInserted=true;
  state.interviewQuestions = []; state.dialogTranscript = [];
  state.savedRecordId = null; state.saveDone = false; state.lastSaveArgs = null; state.savePayload = null; setSaveBanner(null); state.quietHintShown = false;
  state.dialogRealSet = !!state.realSet && canRealSet(state.selectedField.id);
  Activity.log('interview_start', Object.assign({ field: state.selectedField.name, mode:'dialog' }, state.dialogRealSet ? { set:'real' } : {}));
  try{ IvLock.hold(); }catch(_){}   // 2026-12-09 면접 중임을 같은 기기 다른 창에 알림
  try{ IvTrace.start(); }catch(_){}
  Activity.setPresence('interview', { field: state.selectedField.name, mode:'dialog', q:0 });
  applyInterviewModeUI();
  syncCamMicUI();
  document.getElementById('iv-progress').textContent = '준비 중';
  document.getElementById('iv-example-q').textContent = '면접관이 곧 인사와 함께 질문을 시작합니다.';
  document.getElementById('iv-source-badge').textContent = 'AI 대화 면접'; document.getElementById('iv-source-badge').className = 'qcard-source-badge followup';
  document.getElementById('iv-question-notice').textContent = '질문이 끝나면 자동으로 듣기 시작해요. 다 말씀하신 뒤 "답변 완료"를 누르면 면접관이 이어서 질문합니다.';
  document.getElementById('steno-input').value=''; document.getElementById('steno-input').readOnly = true; updateCharCount();
  document.getElementById('steno-input').placeholder = '면접관의 질문이 끝나면 자동으로 듣기 시작해요. 말씀하시면 이곳에 실시간으로 표시돼요.';
  buildWaveBars(); resetControls();
  { const sb0 = document.getElementById('btn-dialog-stop-listen'); sb0.disabled = true; sb0.classList.remove('typed'); sb0.textContent = '면접관 연결 중…'; }
  dialogPhase('', '준비 중');
  showScreen('screen-interview');
  hideSttAlert(); setDialogTypedUI(false); StenoLoop.micEnabled = true; state.pausedMs = 0; state.dialogPaused = false;
  if(state.flTyped){ state.micOn = false; StenoLoop.micEnabled = false; const mb = document.getElementById('btn-mic'), ml = document.getElementById('mic-label'); if(mb) mb.classList.add('active-off'); if(ml) ml.textContent = '마이크 꺼짐'; }   // 2026-11-12 준비 화면에서 '글로 답하며 진행하기'를 고른 경우 처음부터 글로 답하기
  // 1인당 AI 횟수: 이미 한도에 닿았으면 이번 면접은 처음부터 AI 없이 진행 (서버가 최종 판단)
  AiQuota.resetForInterview();
  if(AiSwitch.anyOn() && !(state.currentUser && state.currentUser.isAdmin)){
    AiQuota.refresh().then(st=>{
      if(st && st.allowed === false){
        AiQuota.limitedInterview = String(state.startTime);
        const reason = st.daily_left <= 0 ? 'daily' : 'total';
        const desc = document.getElementById('ready-desc');
        if(desc && document.getElementById('modal-ready').classList.contains('active')) desc.textContent = AiQuota.message(Object.assign({reason}, st)) + ' 시작을 누르면 바로 진행돼요.';
        else { AiQuota.noticed = true; showToast(AiQuota.message(Object.assign({reason}, st)), 'warn'); }
        AiQuota.noticed = true;
      }
    });
  }
  if(!StenoListener.supported()){ showToast('이 브라우저는 음성 인식을 지원하지 않아 답변을 직접 입력하는 방식으로 진행돼요. 말로 답변하려면 크롬 또는 엣지를 사용해 주세요.'); }
  startCamera();
  // 2026-11-12z7 카운트다운·준비하는 동안 인사말 목소리를 진행 면접관(첫째) 목소리로 미리 만들어 둠 (면접관 자리 목소리는 Imv.begin에서 정해짐)
  try{ StenoVoice.clearPre(); StenoVoice.provider = DIALOG_VOICE_PROVIDER; StenoVoice.applySettings(); if(!state.resumeDraft){ const g = VoiceBank.greeting(state.selectedField.id), p0 = IvPanel.people()[0]; if(g && !g.openUrl) StenoVoice.prefetch(g.open, p0 ? p0.id : null); } }catch(_){}
  // 2026-12-02 시작 준비 중 기다리는 일(다른 기기 면접 기록 맞추기 최대 1.5초 · 인바디 리포트 최대 2.5초)을 카운트다운·준비 창 동안 미리 시작 (결과는 저장돼 시작할 때 다시 기다리지 않음)
  if(!state.resumeDraft){ try{ if(typeof UnivRecent !== 'undefined') UnivRecent.sync(); }catch(_){} try{ if(typeof Inbody !== 'undefined' && Inbody.ensure) Promise.resolve(Inbody.ensure()).catch(()=>{}); }catch(_){} }
  if(typeof Imv !== 'undefined' && Imv.active){ state.skipReadyGate = false; Imv.countdown().then(()=>{ if(Imv.active) confirmReady(); }); }   // 2026-11-11 실전 모드: 입장 전환 → 3초 카운트다운 → 바로 시작
  else if(state.skipReadyGate){ state.skipReadyGate = false; confirmReady(); }
  else if(!state.resumeDraft && ReadySkip.on()){ confirmReady(); }   // 2026-10-26j: '다음부터 바로 시작'을 고른 사람
  else showReadyGate();
}
function dialogStopListening(){
  if(StenoLoop.running && StenoLoop.typedWait){ StenoLoop.submitAnswer(document.getElementById('steno-input').value); return; }   // 직접 입력 제출
  if(StenoListener.active){ if(AnsConfirm.need()) return; StenoListener.finish('manual'); }   // 2026-12-02 바로 끊지 않고 방금 한 말의 결과까지 받은 뒤 끝냄
}
/** 2026-10-26c 답변 끊김 막기: 말이 덜 끝났는데(문장 끝맺음 없음·지금 말하는 중) 또는 답이 아주 짧은데 '답변 완료'를 누르면 한 번만 물어봄 */
const AnsConfirm = {
  _key: null,
  text(){ return joinSpeech(StenoListener.transcript || '', StenoListener.interim || '').trim(); },
  why(t, now){
    now = now || Date.now();
    // 2026-12-02 글자가 하나도 없을 때는 묻지 않음: '답변 완료'를 누른 것 자체가 넘기겠다는 뜻 (사용자 요청 — '넘길까요?' 확인을 넣었다가 뺌)
    //   방금 목소리가 들렸으면 finish()가 마지막 결과를 기다리고, 아무 말이 없었으면 바로 다음 질문
    if(!t) return '';
    const talking = !!(StenoListener.interim && StenoListener.interim.trim()) || (now - Math.max(StenoListener.lastVoiceAt || 0, StenoListener.spokeAt || 0) < 900);
    const ended = /(다|요|죠|까|니다|습니다|입니다|겠습니다|했습니다|감사합니다|이상입니다)[.!?…]*$/.test(t);
    if(talking && !ended) return 'talking';
    if(!ended && t.length >= 6) return 'unfinished';
    if(t.replace(/\s/g, '').length < 20) return 'short';
    return '';
  },
  need(){
    const key = String(StenoListener.startedAt || '');
    // 2026-12-02 '답변 시작하기'와 같은 자리 버튼이라 듣기 시작 1.2초 안에 글자 없이 또 눌린 것은 두 번 누름으로 보고 무시
    if(!this.text() && Date.now() - (StenoListener.startedAt || 0) < 1200) return true;
    // 2026-12-03 말하는 도중·짧은 답에서 '이어서 말할까요?'를 묻던 것도 뺌 (사용자 요청 — 답변 완료를 눌렀으면 바로 넘어감).
    //   방금까지 말하고 있었으면 finish()가 마지막 결과까지 받아 적은 뒤 끝내므로 말이 잘리지 않음. 아래 창 띄우는 코드는 다시 쓸 때를 위해 남겨 둠
    return false;
    if(this._key === key) return false;   // 한 답변에 한 번만
    const w = this.why(this.text());
    if(!w) return false;
    this._key = key;
    const msg = w === 'short' ? '답이 아주 짧아요. 경험이나 이유를 한 가지 더 덧붙여 볼까요?' : '아직 말이 이어지는 것 같아요. 이어서 말할까요?';
    const box = document.getElementById('ans-confirm'), tx = document.getElementById('ac-text');
    if(!box) return false;
    tx.textContent = msg; box.hidden = false; box.dataset.why = w;
    try{ Activity.log('answer_confirm', { why: w }); }catch(_){}
    return true;
  },
  keep(){ this.hide(); try{ Activity.log('answer_confirm_keep'); }catch(_){} },
  done(){ this.hide(); if(StenoListener.active) StenoListener.finish('manual'); },
  hide(){ const b = document.getElementById('ans-confirm'); if(b) b.hidden = true; },
  reset(){ this.hide(); },
};
/** 2026-10-26c 라이브 면접 첫 질문이 나올 때까지 몇 초째인지 (오래 걸리면 안심 문구) */
const FirstQWait = {
  iv: null, t0: 0,
  start(){
    this.stop(); this.t0 = Date.now();
    const tick = ()=>{
      if(!document.querySelector('#screen-interview.active') || state.interviewMode !== 'dialog'){ this.stop(); return; }
      const sec = Math.floor((Date.now() - this.t0) / 1000);
      dialogPhase('', sec < 8 ? `첫 질문을 준비하는 중 · ${sec}초` : `조금 오래 걸리고 있어요 · ${sec}초 · 곧 시작해요`);
    };
    tick(); this.iv = setInterval(tick, 1000);
  },
  stop(){ if(this.iv){ clearInterval(this.iv); this.iv = null; } },
};
/** 2026-10-26c 라이브 면접을 첫 답 전에 그만뒀을 때 이유 하나만 묻기 (3일에 한 번 · 다른 기기 로그인으로 끊긴 경우 제외) */
const QuitAsk = {
  key(){ return 'stenotalk_quit_ask_' + ((state.currentUser || {}).id || ''); },
  maybe(){
    if(!state.currentUser || state.currentUser.isAdmin || state.demoResult) return;
    if(typeof SessionGuard !== 'undefined' && SessionGuard.kicked) return;
    try{ const last = +localStorage.getItem(this.key()) || 0; if(Date.now() - last < 3 * 86400000) return; }catch(_){}
    this.field = state.selectedField ? state.selectedField.name : '';
    setTimeout(()=>{ if(document.querySelector('.modal-overlay.active')) return; const m = document.getElementById('modal-quit'); if(m) m.classList.add('active'); try{ localStorage.setItem(this.key(), String(Date.now())); }catch(_){} }, 700);
  },
  pick(btn){
    const r = btn && btn.dataset.r;
    try{ Activity.log('abort_reason', { reason: btn.textContent.trim(), code: r, field: this.field || '' }); }catch(_){}
    this.close();
    if(r === 'mic'){ try{ openMicHelp(); }catch(_){} }
    else showToast('알려 주셔서 고마워요. 준비되면 언제든 다시 시작해 보세요.');
  },
  close(){ const m = document.getElementById('modal-quit'); if(m) m.classList.remove('active'); },
};
/** 2026-10-26c 준비 창: 라이브 면접을 2번 이상 마친 사람은 리허설 없이 바로 라이브(리허설은 고를 수 있음). 3분 체험도 리허설 없이 */
const SetupFlow = {
  done(){ return (state.historyRecords || []).length; },
  skipRh(){ if(state.trialMode) return true; if(state.selectedField && state.selectedField.id === 'review') return false; return this.done() >= 2; },
  paint(keep){
    if(!keep){ state.trialMode = !!state._trialNext; state._trialNext = false; }
    if(state.trialMode){
      const want = { realset:'normal', count:'3', diff:'하', followups:'0', timed:'free' };
      Object.entries(want).forEach(([type, val])=>{ const row = document.getElementById('chip-' + type); const chip = row && row.querySelector(`.chip[data-val="${val}"]`); if(chip && !chip.classList.contains('sel')) selectChip(chip, type); });
      const rc = document.getElementById('setup-reco'); if(rc) rc.hidden = true;
    }
    const skip = this.skipRh();
    const ft = document.getElementById('setup-flow-text'), lbl = document.getElementById('setup-go-lbl'), alt = document.getElementById('setup-alt');
    if(ft) ft.innerHTML = state.trialMode ? '<b>3분 체험 면접</b> · 질문 3개 · 꼬리질문 없음 · 리허설 없이 바로 시작' : skip ? '<b>라이브 면접</b>을 바로 시작해요 (리허설은 건너뜀)' : '<b>리허설</b> 2문항 · 채점 없음 → 이어서 <b>라이브 면접</b> 시작';
    if(lbl) lbl.textContent = state.trialMode ? '체험 면접 시작' : skip ? '라이브 면접 시작' : '리허설 시작하기';
    if(alt){ alt.hidden = !!state.trialMode; alt.textContent = skip ? '리허설부터 할게요' : '리허설 없이 바로 라이브'; }
    if(typeof Imv !== 'undefined' && Imv.want()){   // 2026-11-11 실전 모드: 리허설 없이 면접장으로
      try{ imvPreload(); }catch(_){}
      if(ft) ft.innerHTML = Imv.practice() ? '<b>연습형</b> · 시간 제한 없이 연습해요 · 질문 자막·내 답변은 화면 옵션에서 켤 수 있어요' : '<b>실전형</b> · 시작하면 전체 화면으로 바뀌고 면접관이 질문을 시작해요'; if(lbl) lbl.textContent = '면접 시작'; if(alt) alt.hidden = true; }
  },
  go(){ try{ MobileAudio.unlock(); }catch(_){} if(typeof Imv !== 'undefined' && Imv.want()) return Imv.enter(); if(this.skipRh()) this.live(); else startRehearsal(); },
  alt(){ try{ MobileAudio.unlock(); }catch(_){} if(this.skipRh()) startRehearsal(); else this.live(); },
  live(){
    if(!bankReadyOr(()=>SetupFlow.live())) return;
    try{ Activity.log('rehearsal_skipped', { field: state.selectedField && state.selectedField.id, trial: !!state.trialMode }); }catch(_){}
    startDialogInterview();
  },
};
/** 직접 입력 모드 켜기/끄기 (마이크가 안 될 때 답변창을 편집 가능하게) */
function setDialogTypedUI(on, why, partial){
  const ta = document.getElementById('steno-input'); const stopBtn = document.getElementById('btn-dialog-stop-listen');
  ta.readOnly = !on;
  { const tp = document.getElementById('type-panel'); if(tp) tp.classList.toggle('typed', !!on); }
  if(on){
    const msg = why==='mic-off' ? '마이크가 꺼져 있어요. 답변을 직접 입력하고 "답변 제출"을 누르거나, 마이크를 다시 켜면 이어서 들어요.'
      : why==='no-speech' ? '말이 두 번 인식되지 않았어요. 마이크를 확인하거나 답변을 직접 입력해 주세요. (비워 두고 제출하면 이 질문은 건너뜁니다)'
      : why==='unsupported' ? '이 브라우저는 음성 인식을 지원하지 않아 답변을 직접 입력해 주세요.'
      : why==='heard' ? '말씀하신 소리는 들렸는데 글자로 바뀌지 않았어요. 이번 답변만 직접 입력하고 "답변 제출"을 눌러 주세요. (비워 두고 제출하면 이 질문은 건너뜁니다 · 다음 질문부터는 다시 말로 답해요)'
      : why==='nosr' ? '마이크 소리는 들어오는데 글자로 바뀌지 않아요. 이번 답변은 직접 입력하고 "답변 제출"을 눌러 주세요. (크롬을 최신 버전으로 업데이트하거나 엣지 브라우저를 써 보세요)'
      : why==='srv' ? (StenoListener.supported() ? '답변을 글자로 바꾸지 못했어요. 받아 적힌 내용을 확인해 이번 답변만 직접 입력하고 "답변 제출"을 눌러 주세요. 다음 질문부터는 다시 말로 답할 수 있어요.' : '이 브라우저에서는 지금 말을 글자로 바꿀 수 없어요. 이번 면접은 답변을 직접 입력해 주세요. (크롬이나 엣지에서는 말로 답할 수 있어요)')
      : '마이크나 음성 인식을 사용할 수 없어 이번 면접은 답변을 직접 입력해 주세요.';
    showSttAlert(msg);
    ta.placeholder = '여기에 답변을 입력하고 "답변 제출"을 누르세요.'; if(partial) ta.value = partial; updateCharCount();
    stopBtn.textContent = '답변 제출'; stopBtn.disabled = false; stopBtn.classList.add('typed');
    dialogPhase('listening', why==='no-speech' ? '답변을 직접 입력해 주세요 (또는 건너뛰기)' : why==='mic-off' ? '마이크 꺼짐 · 답변을 직접 입력해 주세요' : '답변을 직접 입력해 주세요');
    document.getElementById('wave-state').textContent = '직접 입력 모드';
    updateListeningUI(false); stopWaveAnim();
    setTimeout(()=>{ try{ ta.focus(); }catch(_){} }, 50);
  }else{
    stopBtn.textContent = '답변 완료 · 다음으로'; stopBtn.classList.remove('typed');
  }
}
/* ---------------- 일시정지 (AI 대화 면접) ---------------- */
let pauseTimerIv = null;
function dialogPause(){
  if(state.interviewMode !== 'dialog' || !StenoLoop.running || state.dialogPaused) return;
  state.dialogPaused = true; state.pauseStartedAt = Date.now();
  { const pr = document.getElementById('pause-reason'); if(pr) pr.hidden = true; }
  StenoLoop.pause(); try{ SelfCam.pause(); }catch(_){}   // 2026-12-09 답변 녹화도 멈춤
  updateListeningUI(false); stopWaveAnim();
  dialogPhase('', '일시 정지');
  document.getElementById('wave-state').textContent = '일시 정지';
  const tEl = document.getElementById('pause-timer'); tEl.textContent = '00:00';
  clearInterval(pauseTimerIv);
  pauseTimerIv = setInterval(()=>{ const sec = Math.floor((Date.now()-state.pauseStartedAt)/1000); tEl.textContent = String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'); }, 500);
  document.getElementById('modal-pause').classList.add('active');
}
function dialogResume(){
  MobileAudio.unlock(); ScreenKeep.on();
  { const pr = document.getElementById('pause-reason'); if(pr) pr.hidden = true; }
  document.getElementById('modal-pause').classList.remove('active');
  clearInterval(pauseTimerIv);
  if(!state.dialogPaused) return;
  state.dialogPaused = false;
  state.pausedMs = (state.pausedMs||0) + (Date.now() - (state.pauseStartedAt||Date.now()));
  if(StenoLoop.running) StenoLoop.resume();
}
function dialogEndFromPause(){
  document.getElementById('modal-pause').classList.remove('active');
  clearInterval(pauseTimerIv);
  openConfirmEnd();   // 이미 pause 상태 → 확인창만 뜸. 취소하면 일시정지 창으로 돌아감
}
function dialogResumeAfterCancel(){
  // 종료를 취소한 경우: 멈췄던 지점(말하기/듣기)부터 루프를 이어감
  if(StenoLoop.running) StenoLoop.resume();
}
async function runDialogInterview(){
  StenoVoice.provider = DIALOG_VOICE_PROVIDER;
  StenoVoice.applySettings();
  const ta = document.getElementById('steno-input');
  const qEl = document.getElementById('iv-example-q');
  const badge = document.getElementById('iv-source-badge');
  const stopBtn = document.getElementById('btn-dialog-stop-listen');
  // 2026-10-12: 끊겼던 면접을 이어서 하는 경우 앞에서 답한 내용과 문항 목록을 그대로 이어받음
  const resume = state.resumeDraft || null; state.resumeDraft = null;
  let asks = resume ? resume.asks.map(a=>Object.assign({}, a)) : [];         // 면접관이 던진 질문/꼬리질문 목록 (결과 화면용)
  state.dialogAsks = asks; state.dialogFinishedRun = 0;
  if(resume){
    state.startTime = resume.startTime;   // 같은 면접으로 이어짐 (AI 횟수도 다시 세지 않음)
    state.pausedMs = Math.max(0, (Date.now() - resume.startTime) - (resume.activeMs || 0));   // 끊겨 있던 시간은 면접 시간에서 뺌
  }
  let planned = resume ? resume.questions.slice() : null, doneQ = resume ? (resume.doneQ||0) : 0, curQIndex = doneQ;
  let pendingAsk = null; // 지금 답변을 기다리는 질문
  let curSlotName = '';  // 실전 세트: 지금 질문의 칸 이름 (꼬리질문도 같은 칸으로 묶음)
  const opt = {
    fieldId: state.selectedField.id, count: state.questionCount, maxFollowups: 1, followupTotal: state.dialogFollowups, diff: state.difficulty, pressure: state.dialogPressure,
    silenceMs: 1800, maxAnswerMs: 5 * 60 * 1000, recordAnswers: true, realMode: state.timedMode === 'real', manualStart: !!(typeof Imv !== 'undefined' && Imv.active),
    manualEnd: true,   // 2026-10-12: 말이 멈춰도 자동으로 넘기지 않고, 면접자가 "답변 완료"를 눌러야 다음 질문으로 (한 답변 안전장치 5분)
  };
  // 국회 실전 세트: 순서 고정 7문항 · 전체 15분 · 실전 시간 제한
  const realSet = !!state.realSet && canRealSet(state.selectedField.id);
  state.dialogRealSet = realSet;
  if(realSet){ opt.realSet = true; opt.realMode = false; opt.count = 7; opt.setDurationMs = REAL_SET_MS; opt.maxAnswerMs = 5 * 60 * 1000; opt.silenceMs = 7000; }   // 답변별 시간 제한 없음: 말을 마치고 7초 조용하면 다음으로(생각할 틈), 안전장치로 한 답변 최대 5분
  state.dialogRealMode = opt.realMode;
  if(realSet) tipOnce('realset', curRealSetName() + '예요. 실제 면접 순서로 7문항을 15분 안에 진행해요. 답변마다 시간 제한은 없고, 다 말씀하신 뒤 "답변 완료"를 누르면 면접관이 이어서 질문해요. 15분이 지나면 마지막 질문으로 넘어가요.');
  else if(opt.realMode) tipOnce('realmode', '실전 모드예요. 다 말씀하신 뒤 "답변 완료"를 눌러 주세요. 자기소개 60초, 답변 90초가 지나면 끊기고, 10초 동안 말을 시작하지 않으면 다음 질문으로 넘어가요.');
  else tipOnce('dialog', '다 말씀하신 뒤 "답변 완료"를 누르면 다음으로 넘어가요. 말이 잠깐 멈춰도 넘어가지 않으니 천천히 답해도 돼요.');
  // 복습 모드는 정해진 문항으로, 그 외에는 DB에서 뽑되 자기소개서 맞춤 질문이 있으면 2번째 자리부터 끼워 넣음
  // (실전 세트는 자기소개서 맞춤 질문 1개를 6번 "경험" 자리에 넣음)
  // 2026-10-22o: 면접을 시작할 때마다 서류 질문을 새로 골라(최근에 물은 문장은 뒤로, 말투도 바꿔) 같은 질문이 그대로 반복되지 않게 함
  if(!resume && !(state.selectedField.id === 'review' && state.reviewQuestions) && (state.resumeFull || state.resumeText || state.cvFull || state.cvText)){ try{ refreshDocQuestions(); }catch(_){} }
  if(!resume && state.customQuestions && state.customQuestions.length){ try{ DocQ.remember(realSet ? state.customQuestions.slice(0, 1) : state.customQuestions); }catch(_){} }
  if(state.selectedField.id === 'review' && state.reviewQuestions){ opt.questions = state.reviewQuestions.map(x=>Object.assign({}, x)); try{ await ReviewAudio.enrich(opt.questions, 3000); }catch(_){} }   // 2026-10-26a 문항표의 녹음본·말할 문장 붙이기
  else if(realSet){ if(state.customQuestions && state.customQuestions.length) opt.docQuestion = Object.assign({}, state.customQuestions[0]); }
  else if(state.customQuestions && state.customQuestions.length){ opt.extraQuestions = state.customQuestions.map(x=>Object.assign({}, x)); }
  // 2026-11-17 인바디 리포트를 올렸으면 그 항목을 근거로 한 질문 2개 (실전 세트·복습·이어하기는 빼고)
  let ibQs = [];
  if(!resume && !realSet && !opt.questions){ try{ await Promise.race([Inbody.ensure(), new Promise(r=>setTimeout(r, 2500))]); ibQs = Inbody.pickReportQs(2); }catch(e){ console.warn('[인바디 리포트 질문]', e); }
    if(ibQs.length){ opt.extraQuestions = ibQs.concat(opt.extraQuestions || []); opt.replaceN = ibQs.length;
      opt.fuIbOnly = state.dialogFollowups !== 0; } }   // 꼬리질문은 리포트 질문에만 1개씩 (꼬리질문 '없음'을 골랐으면 그대로 없음)
  // 2026-11-17 2문항(짧게): 질문 2개 + 꼬리질문은 첫 질문에 1개만. 리포트 질문이 2개 있으면 그 둘만, 1개면 일반 질문 1개 + 리포트 질문 1개, 없으면 일반 질문 2개
  if(!resume && !realSet && !opt.questions && state.questionCount === 2 && !QBank.on()){
    opt.fuShort = state.dialogFollowups !== 0; delete opt.fuIbOnly; delete opt.replaceN; delete opt.extraQuestions;
    if(ibQs.length >= 2){ opt.questions = ibQs.slice(0, 2); opt.count = 2; }
    else if(ibQs.length === 1){ opt.extraQuestions = ibQs.slice(); opt.count = 1; }
    else opt.count = 2;
  }
  // 2026-11-05 면접 DB: 대기업·공기업 기업·직무 맞춤 면접은 질문은행 8문항 (미리 뽑아 둔 것, 없으면 지금 뽑음)
  state.qbPick = null;
  if(!resume && !realSet && !opt.questions && QBank.on()){
    FirstQWait.start();
    const qbq = await QBank.questions(state.flowCtx.qbank, state.selectedField.id);
    if(qbq && qbq.length){ opt.questions = qbq; opt.count = qbq.length; delete opt.extraQuestions; delete opt.replaceN; delete opt.fuIbOnly;
      if(ibQs.length && qbq.length >= 5) opt.questions.splice(1, ibQs.length, ...ibQs);
      opt.fuDynamic = { total: 3, min: 1, perQ: 2 };   // 2026-11-05 4단계: 꼬리질문 면접 전체 1~3개 (한 질문 최대 2개)
      opt.pressure = state.flowCtx.qbank.mood === 'hard' ? 'hard' : 'normal'; }
    // 2026-11-05 고른 회사에 2024·2025 면접 기출이 있으면 같은 유형 칸 하나를 그 기출로
    if(opt.questions && state.qbPick){ try{ if(state.companyPackP) await Promise.race([state.companyPackP, new Promise(r=>setTimeout(r, 3000))]);
      const cp = CompanyData.active(); if(cp) opt.questions = PastQ.mixIntoQBank(opt.questions, cp, state.flowCtx.qbank.job); }catch(e){ console.warn('[면접 기출 섞기]', e); } }
  }
  // 2026-11-02q 기업·직무 맞춤으로 회사를 골랐으면 그 회사 예상 질문 2개(6문항 이상이면 3개)를 2·3번 자리에
  if(!resume && !realSet && !opt.questions && state.flowCtx && state.flowCtx.purpose === 'job'){
    try{ if(state.companyPackP) await Promise.race([state.companyPackP, new Promise(r=>setTimeout(r, 4000))]); }catch(_){}
    const cp = CompanyData.active();
    if(cp){ const n = (opt.count || 5) >= 6 ? 3 : 2, pq = PastQ.pick(cp, '', 1).map(p=>PastQ.item(cp, p));   // 2026-11-05 기출이 있으면 1개는 기출
      const cq = CompanyData.questions(cp, n - pq.length, true); opt.extraQuestions = pq.concat(cq, opt.extraQuestions || []); }
  }
  if(resume){
    opt.questions = resume.questions.map(x=>Object.assign({}, x)); delete opt.extraQuestions; delete opt.docQuestion;
    opt.resume = { startIndex: doneQ, setLeftMs: resume.setLeftMs != null ? resume.setLeftMs : null };
  }
  // 2026-11-23d 대본 시연 계정: 무엇을 골랐든 대본 2문항 + 대본 꼬리질문 1개로만 진행
  if(!resume && ScriptDemo.on()){
    ['extraQuestions', 'replaceN', 'fuIbOnly', 'fuShort', 'fuDynamic', 'docQuestion', 'setDurationMs'].forEach(k=>{ delete opt[k]; });
    opt.questions = ScriptDemo.questions(); opt.count = 2; opt.realSet = false; opt.script = true; opt.pressure = 'normal'; state.qbPick = null;
  }
  if((state.endingFor && state.endingFor === (state.startTime || 0)) || (state.dialogAbortFor && state.dialogAbortFor === state.startTime)){ try{ FirstQWait.stop(); }catch(_){} try{ if(typeof Imv !== 'undefined' && Imv.active) Imv.end(); }catch(_){} return; }   // 2026-12-09 준비하는 몇 초 사이 '면접 마치기'·뒤로를 눌렀으면 질문을 시작하지 않음
  state.dialogRunFor = state.startTime;   // 2026-12-09 T·U 질문을 시작한 면접 표시 — 그 전(카운트다운·준비·연결 중)에 마치면 저장하지 않고 홈으로 (js/09 openConfirmEnd), 위 줄은 준비 중에 그렇게 마친 면접이면 멈춤(dialogAbortFor)
  FirstQWait.start();   // 2026-10-26c 첫 질문이 나올 때까지 몇 초째인지 보여 줌
  const saveDraft = ()=>{ try{ InterviewDraft.save({ asks, questions: planned, doneQ, setLeftMs: (StenoLoop.setEndsAt != null && typeof StenoLoop.setLeftMs === 'function') ? StenoLoop.setLeftMs() : null }); }catch(_){} };
  await StenoLoop.run(opt, (type, d)=>{
    try{ Imv.ev(type, d); }catch(_){}
    try{ IvTrace.ev(type, d); }catch(_){}
    if(type==='questions'){ planned = d.list.map(x=>{ const o = Object.assign({}, x); delete o.audioBlob; return o; }); document.getElementById('iv-progress').textContent = `질문 ${doneQ} / ${d.list.length}`; saveDraft(); try{ IvPanel.setup(); }catch(_){} }
    else if(type==='question'){
      curQIndex = d.index;
      state.currentQ = d.index; document.getElementById('iv-progress').textContent = `질문 ${d.index} / ${d.total}`;
      Activity.setPresence('interview', { field: state.selectedField.name, mode:'dialog', q:d.index });
      pendingAsk = { q: d.q.q, ref: d.q.ref, hint: d.q.hint || '', qid: (d.q.id != null ? d.q.id : d.q.dbId), kind:'question', custom: !!d.q.custom, spoken: spokenOf(d.q), slot: d.q.slot || null, slotName: d.q.slotName || '', doc: d.q.doc || '', src: d.q.src || '', co: d.q.co || null, speaker: 0, qtype: d.q.qtype || null, lang: d.q.lang || null, qb: d.q.qb || null, ib: d.q.ib || null };
      curSlotName = d.q.slotName || '';
      qEl.textContent = d.q.q; { const qn=document.getElementById('rh-qnum'); if(qn) qn.textContent = String(d.index).padStart(2,'0'); }
      if(d.q.custom){ const dn = d.q.doc === 'cv' ? '이력서' : '자기소개서'; badge.textContent = d.q.slotName ? `실전 세트 · ${dn} 기반` : `${dn} 기반`; badge.className='qcard-source-badge resume'; }
      else if(d.q.ib){ badge.textContent = `인바디 리포트 근거 · ${d.q.ib.basis}`; badge.className='qcard-source-badge resume'; }   // 2026-11-17
      else if(d.q.past){ badge.textContent = `${d.q.past.company} 면접 기출 · ${d.q.past.when}`; badge.className='qcard-source-badge resume'; }   // 2026-11-05
      else if(d.q.aiq){ badge.textContent = 'AI 활용 질문'; badge.className='qcard-source-badge resume'; }   // 2026-11-18e
      else if(d.q.qb){ badge.textContent = `${d.q.qb.company || (d.q.qb.grp ? d.q.qb.grp : '기업')} 면접 질문 · ${d.q.qtype || ''}${d.q.lang === 'en' && d.q.qtype !== '영어' ? ' · 영어 질문' : ''}`; badge.className='qcard-source-badge resume'; }   // 2026-11-05 면접 DB
      else if(d.q.co){ badge.textContent = '기업 맞춤 질문'; badge.className='qcard-source-badge resume'; }
      else { badge.textContent = d.q.slotName ? `실전 세트 · ${d.q.slotName}` : state.selectedField.id==='review' ? '복습 문항' : '문제은행 출제'; badge.className='qcard-source-badge bank'; }
      try{ IvPanel.onQuestion(d.q); }catch(_){}
      ivLangUI(d.q.lang === 'en');
      ta.value=''; updateCharCount();
    }
    else if(type==='speaking'){ FirstQWait.stop(); try{ SelfCam.stopSeg(); }catch(_){} dialogPhase('speaking', '면접관이 말하는 중'); document.getElementById('wave-state').textContent='면접관 발화 중'; stopBtn.disabled = true; if(!stopBtn.classList.contains('typed')) stopBtn.textContent = '면접관이 말하는 중…'; stopWaveAnim();
      // 2026-12-09 카운트다운·준비 중(아직 면접이 돌기 전)에 탭을 바꾸면 자동 멈춤이 걸리지 않아, 인사말·첫 질문이 아무도 없는 탭에서 지나가던 것 → 말하기 시작할 때 화면이 가려져 있으면 그때 멈춤 (탭을 바꿀 때 멈추는 것과 같게)
      if(document.visibilityState === 'hidden' && !state.dialogPaused){ setTimeout(()=>{ try{ if(document.visibilityState === 'hidden' && !state.dialogPaused && StenoLoop.running){ dialogPause(); state.autoPaused = true; const pr = document.getElementById('pause-reason'); if(pr) pr.hidden = false; } }catch(_){} }, 0); } }
    else if(type==='listening'){ FirstQWait.stop(); AnsConfirm.reset(); try{ SelfCam.begin(!!(d && d.resume)); }catch(_){} setDialogTypedUI(false); hideSttAlert(); stopBtn.classList.remove('nudge'); dialogPhase('listening', '답변을 듣는 중 · 다 말하면 "답변 완료"'); document.getElementById('wave-state').textContent='답변 인식 중'; updateListeningUI(true); startWaveAnim(); stopBtn.disabled = false; ta.value=''; updateCharCount(); }
    else if(type==='interim'){ ta.value = d.text; ta.scrollTop = ta.scrollHeight; updateCharCount(); }
    else if(type==='listen-typed'){ setDialogTypedUI(true, d.why, d.partial); }
    else if(type==='skipped'){
      try{ SelfCam.stopSeg(); }catch(_){}
      hideSttAlert(); setDialogTypedUI(false); ta.value=''; updateCharCount(); showToast(d && d.realTimeout ? '10초 동안 답변이 없어 다음 질문으로 넘어가요.' : '답변 없이 다음 질문으로 넘어갑니다.');
      if(d && d.realTimeout && pendingAsk){ pendingAsk.answer = ''; pendingAsk.endReason = 'silence'; pendingAsk.limitMs = StenoLoop._curLimit || null; asks.push(pendingAsk); pendingAsk = null; }
      if(!pendingAsk || pendingAsk.kind === 'question') doneQ = Math.max(doneQ, curQIndex);
      saveDraft();
    }
    else if(type==='listen-state'){
      if(d.name==='pause'){ dialogPhase('listening', '잠시 멈췄어요 · 이어서 말하거나 "답변 완료"'); stopBtn.classList.add('nudge'); }
      else if(d.name==='resume'){ dialogPhase('listening', '답변 인식 중…'); stopBtn.classList.remove('nudge'); }
      else if(d.name==='waiting'){ dialogPhase('listening', '생각을 정리한 뒤 말씀하세요 · 넘어가려면 "답변 완료"'); }
      else if(d.name==='finishing'){ dialogPhase('thinking', '마지막 말을 글자로 받아 적는 중…'); }   // 2026-12-02 '답변 완료' 뒤 늦게 오는 인식 결과를 기다림 (최대 2.5초)
      else if(d.name==='transcribing'){ dialogPhase('thinking', '답변을 글자로 바꾸는 중…'); }   // 2026-11-17 서버 음성 인식
      else if(d.name==='server'){ if(!state.srvSttHintShown){ state.srvSttHintShown = true; showToast('이 브라우저에서는 말하는 도중 몇 초 간격으로 글자가 나오고, 답변이 끝나면 한 번 더 정확히 받아 적어요.', 'info'); } }
      else if(d.name==='quiet'){ if(!state.quietHintShown){ state.quietHintShown = true; showToast('목소리가 작게 들려요. 마이크에 20~30cm 정도로 가까이 말하면 더 정확하게 알아들어요.', 'info'); } }
      else if(d.name==='silence') dialogPhase('listening', `말이 멈췄어요 · ${d.extra!=null?d.extra.toFixed(1):''}초 후 다음으로`);
      else if(d.name==='speaking' && !StenoListener._pauseHint && !(StenoListener.opt && StenoListener.opt.manualEnd)) dialogPhase('listening','답변 인식 중…');
    }
    else if(type==='answer'){
      updateListeningUI(false); stopWaveAnim(); stopBtn.disabled = true; stopBtn.classList.remove('nudge'); hideSttAlert(); setDialogTypedUI(false); stopBtn.textContent = '답변을 넘기는 중…';
      ta.value = d.text; updateCharCount();
      if(pendingAsk){
        pendingAsk.answer = d.text; pendingAsk.durMs = d.durMs; pendingAsk.timing = d.timing || null; pendingAsk.audioParts = d.audioParts || [];
        try{ pendingAsk.selfcamP = SelfCam.end(); }catch(_){}
        pendingAsk.endReason = d.reason || ''; pendingAsk.limitMs = d.limitMs || null; asks.push(pendingAsk);
        if(pendingAsk.kind === 'question') doneQ = Math.max(doneQ, curQIndex);   // 본 질문에 답했으면 다음에 이어서 할 때 그다음 질문부터
        pendingAsk = null;
        if(d.reason !== 'aborted') saveDraft();
      }
    }
    else if(type==='thinking'){ dialogPhase('thinking', '면접관이 답변을 듣고 생각하는 중…'); document.getElementById('wave-state').textContent='꼬리질문 준비 중'; stopBtn.disabled = true; stopBtn.textContent = '면접관이 생각하는 중…'; }
    else if(type==='followup'){
      try{ IvPanel.onFollowup(); }catch(_){}
      pendingAsk = { q: d.followup, ref: null, kind:'followup', followup:true, source:d.source, evaluation:d.evaluation||'', slotName: curSlotName, speaker: IvPanel.cur };
      qEl.textContent = d.followup; badge.textContent = d.source==='llm' ? 'AI 꼬리질문' : 'AI 꼬리질문 (템플릿)'; badge.className='qcard-source-badge followup';
      ta.value=''; updateCharCount();
    }
    else if(type==='error'){ showSttAlert(d.message); }
    else if(type==='set-timeup'){ showToast('15분이 지나 마지막 질문으로 넘어가요.', 'warn'); }
    else if(type==='set-fallback'){ showToast('실전 세트 문항을 불러오지 못해 일반 방식으로 7문항을 진행해요.', 'warn'); }
    else if(type==='done' || type==='aborted'){
      FirstQWait.stop(); AnsConfirm.hide();
      if(state.dialogFinishedRun === StenoLoop.runId) return;   // 감시 타이머가 먼저 마무리한 경우 중복 방지
      state.dialogFinishedRun = StenoLoop.runId;
      dialogPhase('', type==='done' ? '면접 종료' : '면접 중단');
      finishDialogInterview(asks, d.transcript);
    }
  });
}

/* ---------------- 시연용 샘플 리포트 (면접을 본 것처럼 결과 화면을 채움) ----------------
 * 관리자 화면 "시연용 샘플 리포트 열기" 버튼 또는 주소 뒤에 ?demo=report 를 붙여 로그인하면 열립니다.
 * DB에 저장하지 않고, 접속 기록에도 남기지 않습니다. */
const DEMO_REPORT_ASKS = [
  { q:'간단하게 자기소개를 해주세요.', ref:'속기 자격 취득, 법원 실무 경험, 정확성과 집중력, 비밀 유지 의식',
    answer:'안녕하십니까. 법원 속기사에 지원한 김수강입니다. 2024년 한글속기 1급을 취득했고, 지방법원에서 6개월 동안 실무 보조로 근무하며 공판조서 작성을 도왔습니다. 저의 강점은 정확성과 집중력입니다. 당시 하루 평균 4시간 이상 공판 기록을 담당하면서 오탈자를 줄이기 위해 매일 검수 절차를 만들어 실천했고, 그 결과 정정 요청이 절반으로 줄었습니다. 재판 기록은 당사자의 권리와 직결되는 만큼, 비밀 유지 의식을 갖고 정확한 기록으로 재판부에 기여하겠습니다.', rate:300 },
  { q:'법원 속기사에 지원한 동기는 무엇입니까?', ref:'공적 기록의 의미, 직무 이해, 개인 경험 연결, 장기적 목표',
    answer:'재판 기록이 한 사람의 권리를 지키는 공적 기록이라는 점에 매력을 느껴 지원했습니다. 속기 학원에서 모의 공판 기록을 연습하면서, 한 문장의 정확성이 판결의 근거가 될 수 있다는 것을 배웠습니다. 실무 보조 기간에는 속기록 정정 절차를 직접 보며 직무를 이해했습니다. 입사 후에는 형사·민사 재판 기록을 두루 익혀 5년 안에 어떤 재판이든 믿고 맡길 수 있는 속기사가 되는 것이 목표입니다.', rate:290 },
  { q:'법정 속기 중 증인의 발언이 빠르고 불명확할 때 어떻게 대응하시겠습니까?', ref:'재판장에게 발언 속도 조정 요청, 녹음 확인, 정확성 최우선, 정정 절차',
    answer:'우선 재판장께 발언 속도 조정을 정중히 요청하겠습니다. 그래도 불명확한 부분이 있으면 임의로 추측해 적지 않고 해당 구간을 표시해 둔 뒤, 공판 후 녹음을 확인해 정확하게 보완하겠습니다. 실무 보조 때도 비슷한 상황에서 녹음 대조로 두 군데를 바로잡은 경험이 있습니다. 속기록은 공식 기록이므로 속도보다 정확성을 최우선으로 두겠습니다.', rate:280 },
  { q:'그렇게 판단하신 근거를 구체적으로 말씀해 주시겠습니까?', ref:null, kind:'followup', followup:true, evaluation:'근거 보강 필요',
    answer:'속기록은 재판의 공식 기록이고 당사자가 열람해 이의를 제기할 수 있기 때문입니다. 추측으로 적은 한 단어가 사실관계를 바꿀 수 있어서, 확인 절차를 거치는 것이 결국 더 빠르고 안전하다고 판단했습니다.', rate:270 },
  { q:'동료와 업무 방식에 대한 의견이 다를 때 어떻게 하시겠습니까?', ref:'경청, 근거 제시, 기준 확인, 상급자 보고',
    answer:'먼저 상대의 의견을 끝까지 듣고 어떤 부분이 다른지 정리하겠습니다. 그다음 제 방식의 근거를 설명하고, 둘 다 타당하면 조서 작성 기준이나 선례를 확인해 기준에 맞는 쪽을 따르겠습니다. 그래도 합의가 안 되면 상급자에게 보고해 판단을 구하겠습니다.', rate:265 },
  { q:'본인의 단점은 무엇이며 어떻게 보완하고 있습니까?', ref:'단점 인정, 구체적 개선 노력, 결과',
    answer:'꼼꼼하게 확인하다 보니 처음에는 속도가 느린 편이었습니다. 이를 보완하려고 매일 30분씩 속도 연습을 하고 있고, 분당 타수를 기록해 관리했습니다. 그 결과 6개월 만에 분당 320타에서 380타로 올렸습니다.', rate:255 },
];
function buildDemoAsks(){
  let t = Date.now() - 8*60*1000 - 32*1000;
  return DEMO_REPORT_ASKS.map(a=>{
    const chars = (a.answer||'').replace(/\s/g,'').length;
    const durMs = Math.round(chars / (a.rate/60)) * 1000;
    const listenStart = t + 4000, firstSpeech = listenStart + 1200, lastSpeech = firstSpeech + durMs, endAt = lastSpeech + 1500;
    t = endAt + 9000;
    return { q:a.q, ref:a.ref, kind:a.kind||'question', followup:!!a.followup, evaluation:a.evaluation||'', answer:a.answer, timing:{ listenStart, firstSpeech, lastSpeech, endAt } };
  });
}
async function openDemoReport(){
  try{
    ['modal-setup','modal-ready','modal-confirm','modal-mypage','modal-record'].forEach(id=>{ const m=document.getElementById(id); if(m) m.classList.remove('active'); });
    if(!state.currentUser){ showToast('먼저 로그인해 주세요.'); return; }
    state.demoResult = true;
    state.selectedField = FIELDS.find(f=>f.id==='court') || FIELDS[0];
    state.difficulty = '중'; state.interviewMode = 'dialog'; state.interviewStyle = 'dialog'; state.dialogRealSet = false;
    state.startTime = Date.now() - 8*60*1000 - 32*1000; state.pausedMs = 0; state.pendingGrades = [];
    state.savedRecordId = null; state.saveDone = false; state.lastSaveArgs = null; state.savePayload = null; state.micOn = false; state.camOn = false;
    state.answerScores=[]; state.answerFeedback=[]; state.answerTexts=[]; state.answerDelivery=[];
    await finishDialogInterview(buildDemoAsks(), []);
    showToast('시연용 샘플 리포트예요. DB에는 저장되지 않아요.', 'info');
  }catch(e){ console.error(e); showToast('샘플 리포트를 열지 못했어요. '+friendlyErr(e), 'warn'); }
}
function maybeOpenDemoFromUrl(){
  try{
    if(state.demoUrlConsumed) return;
    const q = new URLSearchParams(location.search);
    if(q.get('demo') === 'report' && state.currentUser){ state.demoUrlConsumed = true; setTimeout(openDemoReport, 400); }
  }catch(e){}
}
async function finishDialogInterview(asks, transcript){
  try{ IvTrace.end(); }catch(_){}
  // 결과 화면·저장 코드가 기대하는 형태로 옮겨 담기 (기존 채점·전달력 측정 재사용)
  state.dialogTranscript = transcript || [];
  state.interviewQuestions = asks.map(a=>({ q: a.q, ref: a.ref, hint: a.hint || '', qid: a.qid, followup: !!a.followup, custom: !!a.custom, evaluation: a.evaluation||'', slotName: a.slotName||'', doc: a.doc||'', src: a.src||'', co: a.co || null, speaker: a.speaker != null ? a.speaker : null, qtype: a.qtype || null, lang: a.lang || null, qb: a.qb || null, ib: a.ib || null }));
  state.setOvertime = !!(state.dialogRealSet && StenoLoop.stats && StenoLoop.stats.setTimeUp);
  state.answerTexts = asks.map(a=>a.answer || '');
  state.answerScores = []; state.answerFeedback = []; state.answerDelivery = [];
  state.answerTimeLimit = asks.map(a=>{
    if(!a.limitMs) return null;
    if(a.endReason === 'typed' || (!(a.timing && a.timing.listenStart) && a.endReason !== 'silence')) return null;   // 2026-12-09 W 실전형에서 글로 답하면(말한 시간이 없음) 모든 답이 "0초 · 너무 짧아요"로 보이던 것 → 시간 표시에서 뺌 (말 없이 시간 초과는 그대로 '답변 없음')
    const t = a.timing; const used = t && t.listenStart ? Math.max(0, ((t.lastSpeech || t.endAt || Date.now()) - t.listenStart)) : 0;
    // 2026-11-05k '답변 없음'은 말이 멈춰 넘어갔고 받아쓴 답도 없을 때만 (말을 마친 뒤 멈춰서 넘어간 답은 시간 안에 마친 답)
    return { limitMs: a.limitMs, usedMs: Math.min(used, a.limitMs), reason: a.endReason || '', none: a.endReason === 'silence' && String(a.answer || '').replace(/\s/g, '').length < 5 };
  });
  if(!state.answerTimeLimit.some(Boolean)) state.answerTimeLimit = null;
  await AnswerAudio.collect(asks);
  try{ SelfCam.stopSeg(); await SelfCam.collect(asks); state.answerFace = asks.map((a,i)=>SelfCam.face(i)); state.nonverbal = FaceCoach.overall(state.answerFace); }catch(e){ console.warn('[내 모습·표정 정리 실패]', e); state.answerFace = null; state.nonverbal = null; }
  try{ await Promise.race([RubricPoints.load(), new Promise(r=>setTimeout(r, 3000))]); }catch(_){}
  asks.forEach((a,i)=>{
    const analysis = analyzeAnswer(a.answer||'', a.ref);
    if(a.followup){ analysis.followup = true; analysis.evaluation = a.evaluation || ''; }
    state.answerScores[i] = analysis.score; state.answerFeedback[i] = analysis;
    state.answerDelivery[i] = computeDelivery(a.answer||'', a.timing, (a.timing && a.timing.endAt) || Date.now());
    if(a.endReason==='silence' && !(state.answerDelivery[i] && state.answerDelivery[i].measured && String(a.answer||'').replace(/\s/g,'').length >= 5)) state.answerDelivery[i] = { measured:false, summary:'답변이 없어 전달력을 측정하지 않았어요.' };
  });
  state.currentQ = asks.length;
  state.questionCount = asks.length;
  // AI 채점(켜져 있을 때): 답변마다 백그라운드로 요청, endInterview가 잠시 기다렸다가 결과에 반영
  if(AI_GRADING_ENABLED && AiSwitch.on('ai_grading')){
    const interviewId = state.startTime;
    asks.forEach((a,i)=>{
      const ans = (a.answer||'').trim(); if(!ans) return;
      const prev = i>0 ? (asks[i-1].answer||'') : '';
      const p = gradeAnswerWithAI(a.q, a.ref, ans, state.selectedField ? state.selectedField.name : '', { isFollowup: !!a.followup, priorAnswer: a.followup ? prev : null, qbType: AeReport.qtypeAt(asks, i), qbQid: a.followup ? null : ((a.qb && a.qb.qid) || null), typed: a.endReason === 'typed' }).then(ai=>{
        if(!ai || state.startTime !== interviewId) return;
        state.answerScores[i] = ai.score;
        state.answerFeedback[i] = Object.assign({}, state.answerFeedback[i] || {}, { score: ai.score, ai:true, aiFeedback: ai.feedback, strengths: ai.strengths, improvements: ai.improvements, rewrite: ai.rewrite, model: ai.model, ae: ai.ae });
      });
      state.pendingGrades.push(p);
    });
  }
  // 2026-12-09 X 실전형에서 모든 질문이 말 없이 시간 초과되면(받아쓴 답이 하나도 없음) 예전엔 '0점 · D' 기록이 저장돼 연습 1회·과제로 셌음 → 연습형에서 모두 건너뛴 것처럼 저장하지 않고 홈으로
  if(asks.length && !asks.some(a=>String(a.answer||'').trim())){ showToast('받아 적은 답변이 없어 결과 없이 대시보드로 돌아가요. 마이크가 켜져 있는지 확인해 주세요.', 'warn'); try{ Activity.log('interview_abort', { field: state.selectedField.name, stage:'답변 없음' }); }catch(_){} stopCamera(); goDashboard(); return; }
  if(!asks.length){ showToast('기록된 답변이 없어 결과 없이 대시보드로 돌아갑니다.'); Activity.log('interview_abort', { field: state.selectedField.name, stage:'답변 전 종료' }); stopCamera(); goDashboard(); try{ QuitAsk.maybe(); }catch(_){} return; }
  await endInterview();
}

/* ---------------- 음성 인식 (마이크 답변 → 텍스트 자동 변환) ---------------- */
function initSpeechRecognition(){
  if(state.recognition) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ state.speechSupported = false; return; }
  state.speechSupported = true;
  const rec = new SR();
  rec.lang = 'ko-KR';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;   // 2026-10-26: 후보 문장 여러 개 중 속기·면접 낱말이 더 많이 맞는 쪽을 고름
  applySttPhrases(rec);
  rec.onresult = (e)=>{
    let interim = '';
    for(let i=e.resultIndex; i<e.results.length; i++){
      const transcript = fixSpeech((e.results[i].isFinal ? sttBestAlt(e.results[i]) : (e.results[i][0].transcript || '')).trim());
      if(!transcript) continue;
      if(e.results[i].isFinal){
        // 끊어 말한 문장끼리 붙지 않도록 띄어쓰기를 넣어줍니다 · 이어 붙인 뒤 한 번 더 바로잡음(끊긴 곳에 걸친 낱말)
        state.finalTranscript = fixSpeech(joinSpeech(state.finalTranscript, transcript));
      }else{
        interim = joinSpeech(interim, transcript);
      }
    }
    state.sttGotResult = true; state.sttLastResultAt = Date.now(); state.sttNetworkErrors = 0;   // 2026-10-22b 잘 들리면 끊김 횟수 초기화
    markSpeech(true);
    hideSttAlert();
    const ta = document.getElementById('steno-input');
    ta.value = joinSpeech(state.finalTranscript, interim);
    ta.scrollTop = ta.scrollHeight;
    updateCharCount();
  };
  rec.onerror = (e)=>{
    console.warn('[음성 인식 오류]', e.error, e.message || '');
    if(e.error === 'no-speech' || e.error === 'aborted') return;   // 조용했을 뿐 → 자동 재시작
    if(e.error === 'phrases-not-supported'){ rec._phrOff = true; return; }   // 2026-12-08 듣는 도중 힌트를 비우면 크롬이 꺼질 수 있어 → 끝난 뒤(onend) 비우고 다시 시작
    // 트랙으로 시작했다가 실패하면 기본 마이크(브라우저가 직접 엶)로 한 번 더
    if(state.sttViaTrack && ['audio-capture','not-allowed','service-not-allowed','network'].includes(e.error) && !state.sttTrackFailed){ state.sttTrackFailed = true; console.warn('[음성 인식] 트랙 시작 실패 → 기본 마이크로 재시도', e.error); return; }
    const fatal = ['not-allowed','service-not-allowed','audio-capture'].includes(e.error);
    if(e.error === 'network'){
      // 2026-10-22b: 오래 켜 둔 화면에서 띄엄띄엄 난 끊김이 쌓여 멈추던 문제 → 2분 안에 5번 연속일 때만 멈춤
      const nowT = Date.now();
      if(nowT - (state.sttNetErrAt||0) > 120000) state.sttNetworkErrors = 0;
      state.sttNetErrAt = nowT;
      state.sttNetworkErrors = (state.sttNetworkErrors||0) + 1;
      if(navigator.onLine === false){ state.sttWaitOnline = true; showSttAlert(micErrorMessage(e).text); return; }   // 인터넷이 돌아오면 자동으로 다시 들음
      if(state.sttNetworkErrors < 5) return;  // 일시적인 끊김은 간격을 늘려 가며 다시 시도
    }
    const m = micErrorMessage(e);
    showSttAlert(m.text);
    if(fatal || e.error === 'network') Feedback.auto('음성 인식', `${e.error}: ${m.text}`);
    if(fatal || e.error === 'network'){
      state.recognitionShouldRun = false;
      updateListeningUI(false);
      const ws = document.getElementById('wave-state'); if(ws) ws.textContent = '음성 인식 중단됨 · 직접 입력 가능';
      const ta = document.getElementById('steno-input'); if(ta) ta.readOnly = false;
    }
  };
  rec.onstart = ()=>{ state.sttLastStart = Date.now(); };
  rec.onspeechstart = ()=>{ markSpeech(false); };
  rec.onend = ()=>{
    if(state.recognitionShouldRun){
      // 너무 빠르게 끝났다 켜지기를 반복하면(오류 루프) 잠깐 쉬었다가 재시작
      const quick = Date.now() - (state.sttLastStart||0) < 800;
      state.sttQuickEnds = quick ? (state.sttQuickEnds||0)+1 : 0;
      if(state.sttQuickEnds >= 5){
        state.recognitionShouldRun = false;
        updateListeningUI(false);
        showSttAlert('음성 인식이 계속 끊겨요. 마이크 설정을 확인하거나 엣지 브라우저를 사용해 주세요. 답변은 직접 입력할 수도 있어요.');
        return;
      }
      if(state.sttWaitOnline) return;   // 2026-10-22b 인터넷이 끊긴 동안은 기다렸다가 'online'에서 다시 시작
      let delay = state.sttNetworkErrors ? Math.min(6000, 800 * state.sttNetworkErrors) : (quick ? 400 : 0);
      if(rec._phrOff){ rec._phrOff = false; try{ rec.phrases = []; }catch(_){} delay = Math.max(delay, 300); }   // 2026-12-08 힌트는 끝난 뒤에만 비우고, 비운 것이 크롬에 닿은 뒤(0.3초) 다시 시작
      setTimeout(()=>{ if(state.recognitionShouldRun){ try{ srStart(rec); }catch(err){} } }, delay);
    }else{
      updateListeningUI(false);
    }
  };
  state.recognition = rec;
}
/** 음성 인식 시작: 공용 마이크 트랙이 있고 브라우저가 지원하면 그 트랙으로(권한 재요청 없음, 고른 마이크 그대로), 아니면 기본 방식 */
function srStart(rec){
  const tr = (SR_TRACK_OK && !state.sttTrackFailed && typeof MicStream !== 'undefined') ? MicStream.track() : null;
  if(tr){ try{ rec.start(tr); state.sttViaTrack = true; return; }catch(e){ if(e && e.name === 'InvalidStateError') throw e; console.warn('[음성 인식] 트랙으로 시작 실패 → 기본 마이크', e); } }
  state.sttViaTrack = false;
  rec.start();
}
/** "소리는 들리는데 글자가 안 나옴" 감시: 8초 넘게 목소리가 들리는데 결과가 없으면 한 번 다시 시작, 그래도 없으면 직접 입력 안내 */
function sttWatchTick(){
  if(!state.recognitionShouldRun){ clearInterval(state.sttWatch); state.sttWatch = null; return; }
  const lv = (typeof rhMeter !== 'undefined' && rhMeter.lastVoiceAt) || 0;
  if(lv < state.sttStartAt) return;                       // 이번 듣기 중 목소리가 아직 없음
  if((state.sttLastResultAt||0) >= state.sttStartAt){ state.sttVoiceTicks = 0; return; }   // 글자가 오고 있음
  if(Date.now() - lv > 1500){ state.sttVoiceTicks = 0; return; }   // 지금 조용하면(생각 중) 처음부터
  state.sttVoiceTicks = (state.sttVoiceTicks||0) + 1;
  if(state.sttVoiceTicks < 8) return;                     // 8초 연속으로 목소리가 들리는데 글자가 없을 때만
  state.sttVoiceTicks = 0;
  if(!state.sttWatchRestarts){
    state.sttWatchRestarts = 1; state.sttStartAt = Date.now();
    console.warn('[음성 인식] 목소리는 들리는데 결과 없음 → 다시 시작');
    try{ state.recognition.stop(); }catch(_){}            // onend에서 자동 재시작
    return;
  }
  clearInterval(state.sttWatch); state.sttWatch = null;
  Feedback.auto('음성 인식', 'nosr: 마이크 음량은 들어오는데 음성 인식 결과 없음 (track=' + (state.sttViaTrack?'y':'n') + ')');
  showSttAlert('마이크 소리는 들어오는데 글자로 바뀌지 않아요. 답변을 직접 입력할 수 있어요. (크롬을 최신 버전으로 업데이트하거나 엣지 브라우저를 써 보세요)');
  const ta = document.getElementById('steno-input'); if(ta) ta.readOnly = false;
  const ws = document.getElementById('wave-state'); if(ws) ws.textContent = '음성 인식 안 됨 · 직접 입력 가능';
}
/* ---------------- 전달력 측정 (말하기 속도 · 군말 · 답변 시간 · 머뭇거림) ----------------
 * 브라우저에서 실제로 잴 수 있는 값만 사용합니다. (발음 정확도는 유료 발음 평가 API가 필요해 제외)
 */
function markSpeech(isResult){
  const t = state.qTiming;
  if(!t || state.answered) return;
  const now = Date.now();
  if(!t.firstSpeech) t.firstSpeech = isResult ? now - 700 : now;   // 결과는 말한 시점보다 조금 늦게 도착
  if(isResult) t.lastSpeech = now;
}
const FILLER_WORDS = ['음','음음','으음','어','어어','에','에에','아','저기','뭐','막','이제','약간','그러니까','뭐랄까','그냥','있잖아요'];
function countFillers(text){
  const toks = (text||'').replace(/[.,!?~…·"'“”‘’()]/g,' ').split(/\s+/).filter(Boolean);
  const found = {};
  toks.forEach(w=>{ if(FILLER_WORDS.includes(w)) found[w] = (found[w]||0) + 1; });
  const total = Object.values(found).reduce((a,b)=>a+b,0);
  const top = Object.entries(found).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([w,n])=>`'${w}' ${n}회`);
  return { total, top };
}
/** 2026-11-12 음량 요약 (말한 구간만): 끝부분이 처음보다 작아졌는지 · 아주 작게 들어온 시간. 마이크·거리마다 달라 점수로 쓰지 않고 같은 답변 안에서만 비교 */
function volSummary(vs, th){
  if(!vs) return null; const b = vs.b.slice(); if(vs.n) b.push(vs.sum / vs.n); if(b.length < 8) return null;
  const avg = a=>a.reduce((x, y)=>x + y, 0) / Math.max(1, a.length);
  const first = avg(b.slice(0, Math.ceil(b.length / 2))), last = avg(b.slice(-Math.max(2, Math.floor(b.length / 4))));
  const low = b.filter(x=>x < (th || 0.045) * 1.4).length;
  return { n: b.length, endDrop: first > 0 ? Math.max(0, Math.round((1 - last / first) * 100)) : 0, lowPct: Math.round(low / b.length * 100) };
}
function volLabel(v){ if(!v) return null;
  const drop = v.endDrop >= 30, low = v.lowPct >= 40;
  return { label: drop && low ? '작고 끝이 작아짐' : drop ? '끝부분이 작아짐' : low ? '작게 들어옴' : '고름',
    note: drop ? `답변 끝부분이 처음보다 ${v.endDrop}% 작아졌어요. 마지막 문장까지 같은 크기로 또렷하게 맺어 보세요.` : low ? `말한 시간의 ${v.lowPct}%는 소리가 아주 작게 들어왔어요. 마이크에 조금 더 가까이, 한 톤 크게 말해 보세요.` : '처음부터 끝까지 비슷한 크기로 말했어요.' }; }
function computeDelivery(text, timing, endAt){
  const t = timing || {};
  if(!t.firstSpeech){
    return { measured:false, summary:'직접 입력한 답변이라 전달력은 측정되지 않았어요.' };
  }
  // 2026-10-07 수정: 소리(잡음)는 감지됐지만 알아들은 말이 거의 없으면 측정하지 않음
  //   (예전엔 이 경우에도 measured=true로 82점 같은 점수가 붙어 리포트·실력 변화에 섞였음)
  if((text||'').replace(/[\s.,!?~…·"'“”‘’()\-]/g,'').length < 5){
    return { measured:false, summary:'답변이 거의 없어 전달력을 측정하지 않았어요.' };
  }
  const lastAt = t.lastSpeech ? t.lastSpeech + 500 : endAt;
  let durMs = Math.max(0, lastAt - t.firstSpeech);
  if(durMs < 2000) durMs = Math.max(durMs, endAt - t.firstSpeech);
  const durSec = Math.max(1, Math.round(durMs/1000));
  const chars = (text||'').replace(/[\s.,!?~…·"'“”‘’()\-]/g,'').length;
  const rate = Math.round(chars / (durMs/60000));           // 1분당 글자(음절) 수 — 문장 사이 쉼도 포함된 값
  // 기준(조정 가능): 200~380자/분 적당. 뉴스 아나운서는 쉼 없이 약 300자/분 이상, 면접 답변은 쉼이 섞여 조금 낮게 나옵니다.
  const hesSec = t.listenStart ? Math.max(0, (t.firstSpeech - t.listenStart)/1000) : null;
  const fillers = countFillers(text);
  const fillersPerMin = fillers.total / Math.max(durMs/60000, 0.25);

  let score = 100; const notes = [];
  let rateLabel = '적당';
  if(durSec >= 5){
    if(rate < 150){ rateLabel='많이 느림'; score -= 22; notes.push('말하기가 많이 느려요. 조금 더 또박또박 이어서 말해 보세요.'); }
    else if(rate < 200){ rateLabel='조금 느림'; score -= 10; notes.push('말하기가 조금 느린 편이에요.'); }
    else if(rate > 450){ rateLabel='많이 빠름'; score -= 22; notes.push('말이 많이 빨라요. 핵심 단어에서 한 박자 쉬어 가세요.'); }
    else if(rate > 380){ rateLabel='조금 빠름'; score -= 10; notes.push('말이 조금 빠른 편이에요.'); }
  }else{ rateLabel='측정하기엔 짧음'; }
  let fillerLabel = fillers.total === 0 ? '없음' : `${fillers.total}회`;
  if(fillersPerMin > 10){ score -= 22; notes.push(`군말이 잦아요 (${fillers.top.join(', ')}). 말을 시작하기 전에 잠깐 생각을 정리해 보세요.`); }
  else if(fillersPerMin > 5){ score -= 10; notes.push(`군말이 조금 있어요 (${fillers.top.join(', ')}).`); }
  let timeLabel = '적당';
  if(durSec < 15){ timeLabel='짧음'; score -= 18; notes.push('답변이 너무 짧아요. 경험이나 이유를 한두 문장 더 덧붙여 보세요.'); }
  else if(durSec < 25){ timeLabel='조금 짧음'; score -= 8; }
  else if(durSec > 120){ timeLabel='김'; score -= 12; notes.push('답변이 2분을 넘었어요. 핵심만 1분 안팎으로 정리해 보세요.'); }
  let hesLabel = hesSec==null ? '측정 안 됨' : `${hesSec.toFixed(1)}초`;
  if(hesSec != null){
    if(hesSec > 8){ score -= 18; notes.push(`질문 후 말을 시작하기까지 ${Math.round(hesSec)}초가 걸렸어요. "네, 말씀드리겠습니다"로 먼저 시작해 보세요.`); }
    else if(hesSec > 4){ score -= 8; notes.push('말을 시작하기까지 조금 머뭇거렸어요.'); }
  }
  score = Math.max(30, Math.min(100, Math.round(score)));
  const vol = t.vol ? Object.assign({}, t.vol, volLabel(t.vol)) : null;   // 음량은 점수에 넣지 않음
  if(vol && vol.label !== '고름') notes.push(vol.note);
  if(!notes.length) notes.push('속도·군말·답변 시간 모두 안정적이었어요.');
  const summary = `말하기 속도 ${rate}자/분(${rateLabel}) · 군말 ${fillerLabel} · 답변 ${durSec}초(${timeLabel}) · 머뭇거림 ${hesLabel}${vol ? ` · 음량 ${vol.label}` : ''}`;
  return { measured:true, score, rate, rateLabel, fillers:fillers.total, fillerTop:fillers.top, fillerLabel, durSec, timeLabel, hesSec, hesLabel, notes, summary, vol };
}

/* 음성 인식이 자주 잘못 알아듣는 속기·면접 용어를 바로잡습니다.
 * 팀원 테스트에서 확인: '속기사' → '스키사', '되고' → '대구' 등. 새로 발견되면 이 목록에 추가하면 됩니다. */
/* 음성 인식 용어 힌트 (지원하는 브라우저만): 속기·국회 회의에서 자주 나오는 말을 더 잘 알아듣게 (2026-10-14 국회 공식 자료 조사로 보강) */
const STT_PHRASES = ['속기사','속기록','속기','국회','의회','법원','검찰','해바라기센터','공판','조서','녹취','발언',
  '회의록','의사일정','개의','산회','정회','속개','차수 변경','상정','부의','회부','대체토론','축조심사','찬반토론','체계·자구 심사','법제사법위원회',
  '공청회','청문회','수정동의','표결','가결','부결','의사정족수','의결정족수','재적의원','교섭단체','원내대표','간사','국정감사','국정조사','피감기관',
  '대정부질문','5분 자유발언','신상발언','의사진행발언','무제한토론','종결동의','신속처리안건','자구 정정','불게재','비공개회의록','소위원회','계류','본회의','상임위원회',
  '번문','약어','약어장','한글속기','속기직','속기 자격증','응시번호','재의결','재의 요구','법률안','예산안','예결위','정례회','질의응답','소관','사후 속기','국회사무처','위원회 중심주의','시정연설','국정통제','검수','편집'];
/* 2026-10-19: 분야별 전문 용어 힌트 — 고른 분야의 용어만 함께 넣음(의회·법원·검찰·해바라기·교육·기업·프리랜서) */
const STT_FIELD_PHRASES = {"council": ["지방의회", "시의회", "도의회", "구의회", "군의회", "광역의회", "기초의회", "의회사무처", "의회사무국", "의사담당관", "정례회", "임시회", "회기", "행정사무감사", "행정사무조사", "예산결산특별위원회", "예결위", "윤리특별위원회", "의회운영위원회", "특별위원회", "조례안", "일부개정조례안", "전부개정조례안", "주민조례발안", "청원", "결산 승인", "추가경정예산안", "추경", "계수조정", "업무보고", "집행부", "집행기관", "지방자치단체장", "단체장", "재의 요구", "정책지원관", "정책지원 전문인력", "인사권 독립", "지방자치법", "회의규칙", "전자회의록", "임시회의록", "영상회의록", "보존회의록", "지방의정포털", "의장단", "부의장", "상임위원장", "전반기", "후반기", "시정질문", "도정질문", "군정질문", "구정질문", "번문", "발언 취소", "발언보충서", "서면질문", "출석 공무원", "사무처장"], "court": ["변론기일", "변론준비기일", "공판기일", "공판준비기일", "선고기일", "증인신문", "주신문", "반대신문", "재주신문", "피고인신문", "원고", "피고", "피고인", "변호인", "소송대리인", "공소장", "공소사실", "모두진술", "최후진술", "구형", "판결", "기각", "각하", "인용", "항소", "상고", "항고", "집행유예", "선고유예", "보석", "구속영장", "증거조사", "증거목록", "서증", "갑 제1호증", "을 제1호증", "감정인", "선서", "위증", "국민참여재판", "배심원", "평결", "재판장", "배석판사", "참여관", "법원사무관", "법정경위", "영상재판", "전자소송", "재판소원", "공소청", "중대범죄수사청", "화해권고결정", "지급명령", "가압류", "가처분", "공시송달", "손해배상", "회생법원", "형사소송법 제56조의2"], "prosecution": ["공소청", "지방공소청", "광역공소청", "중대범죄수사청", "중수청", "공수처", "검사실", "수사관", "참여관", "형사법무직", "피의자", "피고인", "참고인", "고소인", "고발인", "신뢰관계인", "피의자신문조서", "피신조서", "진술조서", "대질조사", "영상녹화", "영상녹화물", "영상녹화조사", "녹취록", "접견 녹음", "전화 녹음", "기명날인", "간인", "입건", "송치", "불송치", "이의신청", "재수사요청", "보완수사요구", "수사지휘", "수사권 조정", "수사종결권", "직접수사", "기소", "불기소", "기소유예", "공소제기", "공소유지", "공소시효", "항고", "재정신청", "구속영장", "체포영장", "압수수색", "영장실질심사", "구속 전 피의자심문", "구속적부심", "진술거부권", "증거능력", "피의사실 공표", "불송치심사부", "중대범죄기소부", "직무수행계획서"], "sunflower": ["진술녹화", "영상녹화", "영상녹화물", "진술조력인", "신뢰관계인", "동석", "2차 피해", "피해자다움", "성인지 감수성", "증거보전", "반대신문", "증인신문", "중계장치", "영상증인신문", "특신상태", "증거능력", "전문심리위원", "성폭력처벌법", "성폭력방지법", "아청법", "여성폭력방지기본법", "성폭력피해자통합지원센터", "위기지원형", "아동형", "통합형", "성평등가족부", "여성긴급전화 1366", "응급키트", "증거채취", "국립과학수사연구원", "수사팀", "수사관", "사법경찰관", "피해자 진술조서", "수사속기", "동시속기", "사후속기", "메인 속기사", "서브 속기사", "비언어 표현", "피해자", "피의자", "피고인", "참고인", "법정대리인", "친권자", "국선변호사", "피해자 변호사", "친족 성폭력", "가정폭력", "성매매", "디지털 성범죄", "불법촬영물", "허위영상물", "딥페이크", "스토킹", "데이트폭력", "친고죄", "트라우마", "지적장애"], "education": ["문자통역", "문자통역사", "교육 속기", "교육 속기사", "학습지원 속기사", "장애학생지원센터", "장애인고등교육지원센터", "특수교육지원센터", "특수교육법", "장애인차별금지법", "정당한 편의", "편의 제공", "교육지원인력", "교육보조인력", "특별지원위원회", "심사청구", "실태조사", "실태평가", "한국대학교육협의회", "국가인권위원회", "청각장애", "청각장애인", "농인", "난청", "인공와우", "보청기", "한국수어", "수어통역", "수어통역사", "폐쇄자막", "화면해설", "괄호 주석", "상황 주석", "판서", "강의록", "교안", "강의계획서", "약어 등록", "약어 사전", "원격 문자통역", "비대면 수업", "대면 수업", "쉐어타이핑", "화자 구분", "대필", "점역", "점자자료", "순회교육", "특수교사", "특수교육 관련서비스", "학습권", "정보접근", "민감정보", "장애인식개선", "비장애인", "평생학습관", "복지관", "입 모양", "실시간 자막", "음성 인식"], "corporate": ["이사회", "주주총회", "의사록", "이사회 의사록", "주주총회 의사록", "경과요령", "기명날인", "반대이유", "사외이사", "독립이사", "감사위원", "대표이사", "의결권", "전자투표", "전자주주총회", "보통결의", "특별결의", "충실의무", "공증", "인수합병", "후속 조치", "결정 사항", "미결", "타운홀", "출장 속기", "녹취록", "번문", "청취 불가", "화자", "발언자", "폐쇄자막", "화면해설", "한국수어", "실시간 자막", "자막방송", "문자통역", "장애인방송", "방송미디어통신위원회", "영업비밀", "비밀유지계약", "보안 서약서", "기밀", "개인정보 보호법", "개인정보처리자", "정보주체", "위탁자", "수탁자", "파기", "과징금", "개인정보 보호책임자", "통신비밀보호법", "부정경쟁방지법", "징벌적 손해배상", "AI 회의록", "클로바노트", "다글로", "음성인식", "오인식", "한글속기", "속기사무소"], "freelance": ["녹취록", "녹취서", "화자", "화자 구분", "청취 불가", "불명확 구간", "재생 시각", "축어록", "발췌", "원본 대조", "원본 동일성", "해시값", "편집본", "통신비밀보호법", "타인 간의 대화", "대화 당사자", "증거능력", "검증", "민사소송규칙", "형사소송규칙", "민사소송법", "형사소송법", "국립과학수사연구원", "개인정보 보호법", "수탁자", "재위탁", "파기", "영구 삭제", "비밀유지서약서", "원천징수", "사업소득", "3.3%", "종합소득세", "지방소득세", "인적용역", "홈택스", "견적서", "세금계산서", "표준계약서", "노무제공자", "고용노동부", "내용증명", "지급명령", "소액사건", "속기사무소", "법무법인", "출장 속기", "현장 속기", "실시간 자막", "단축어", "용어집", "보이스레코더", "이중 녹음", "주주총회", "이사회", "재개발 조합", "징계위원회", "음성인식", "오인식", "외래어 표기법"]};
function applySttPhrases(rec){
  // 2026-12-08 크롬이 통째로 꺼지던 것(network_speech_recognition_engine_impl.cc:532 upstream_loader_): 용어 힌트는 기기 안에서 듣는 인식(processLocally)만 받고,
  //   보통(구글 서버로 듣는) 인식은 바로 'phrases-not-supported'를 냄. 그때 듣는 도중 힌트를 비우면 크롬 158이 서버 연결만 끊고 상태는 그대로 둬, 다음 소리 조각에서 브라우저가 꺼질 수 있음
  //   → 서버로 듣는 인식에는 힌트를 아예 넣지 않음 (넣어도 효과가 없었음)
  if(!rec || rec.processLocally !== true) return;
  try{ if(typeof SpeechRecognitionPhrase !== 'undefined' && 'phrases' in rec){
    const docTerms = (typeof DocGuard !== 'undefined') ? DocGuard.sttTerms().filter(w=>!STT_PHRASES.includes(w)) : [];   // 내 서류의 낱말(기관·직함·업무명)도 잘 알아듣게
    const fid = (typeof state !== 'undefined' && state.selectedField) ? state.selectedField.id : '';
    const fieldTerms = (STT_FIELD_PHRASES[fid] || []).filter(w=>!STT_PHRASES.includes(w));
    rec.phrases = STT_PHRASES.map(w=>new SpeechRecognitionPhrase(w, 5.0)).concat(fieldTerms.map(w=>new SpeechRecognitionPhrase(w, 4.5))).concat(docTerms.filter(w=>!fieldTerms.includes(w)).map(w=>new SpeechRecognitionPhrase(w, 4.0)));
  } }catch(_){ /* 미지원 브라우저 */ }
}
/* 2026-11-02z 대학: 속기 분야 용어 힌트 대신 대학생 면접에서 자주 나오는 말로 (아래 STT_FIXES 끝에서 속기 전용 교정도 뺌) */
if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS){ STT_PHRASES.splice(0, STT_PHRASES.length, '자기소개','지원 동기','인재상','핵심가치','직무','팀 프로젝트','팀원','동아리','아르바이트','봉사','공모전','인턴','현장 실습','학과','전공','학년','고객','데이터','마케팅','공공기관','공기업','사회복지','성과','목표','경험','역량','협업','갈등','리더'); }
const STT_FIXES = [
  [/(스키사|속끼사|속기싸|속깃사|소기사|손기사|속기 사|쏙기사|수기사)/g, '속기사'],
  [/(스키|속끼|쏙기)(?=\s*(자격|업무|록|실무|타자|키보드|능력|시험|교육|기계|프로그램))/g, '속기'],
  [/속기\s*록/g, '속기록'],
  [/해바라기\s*센터/g, '해바라기센터'],
  [/(쏘리자바|소리 자바|소리잡아)/g, '소리자바'],
  [/(에이아이|a\.?i)(?=\s*속기)/gi, 'AI'],
  [/(국외|국회의)\s*(속기)/g, '국회 $2'],
  // 2026-10-14 팀 테스트에서 확인된 오인식
  [/(존리사|종리사|촉기사|속이사)/g, '속기사'],
  [/속기\s*력/g, '속기록'],
  [/소비로\s*(기록|남기)/g, '속기로 $1'],
  [/공개\s*시안/g, '공개 시한'],
  [/악습하고/g, '학습하고'],
  [/온\s*회의에서/g, '본회의에서'],
  [/(상임\s*위원회|상임위원외|상해\s*위원회|상위\s*위원회)/g, '상임위원회'],
  [/문자\s*통령/g, '문자통역'],
  [/주문관(?=님|께|이|과|와|에게|\s|$)/g, '주무관'],
  [/보네이아/g, '본회의와'],
  [/국회\s*속\s+기사/g, '국회 속기사'],
  [/회의\s*록/g, '회의록'],
  [/조끼\s*(외에|말고|이외)/g, '속기 $1'],
  [/영문\s*야권(은|이|을)?/g, (m, j)=>'영문 약어' + ({은:'는', 이:'가', 을:'를'}[j] || '')],
  [/품목이나\s*(어깨|손가락|팔)/g, '손목이나 $1'],
  [/(신속하게|즉시|바로|담당자(?:한테|에게))\s*보호하(여|고|겠)/g, '$1 보고하$2'],
  [/오\s*회나\s*견해/g, '오해나 견해'],
  [/축축하거나\s*(수정|생략|바꾸)/g, '축소하거나 $1'],
  // 2026-10-14 국회 용어 (공식 자료 조사)
  [/정쪽수/g, '정족수'],
  [/교석\s*단체/g, '교섭단체'],
  [/자고\s*정정/g, '자구 정정'],
  [/심상\s*발언/g, '신상발언'],
  [/불\s*개재/g, '불게재'],
  [/피검\s*기관/g, '피감기관'],
  [/제적\s*의원/g, '재적의원'],
  [/대체\s*도론/g, '대체토론'],
  [/수정\s*동이(?=[\s.,?!]|$)/g, '수정동의'],
  [/오분\s*자유\s*발언/g, '5분 자유발언'],
  [/(조문별로?|조항별로?|소위원회에서|법안을?)\s*축소\s*심사/g, '$1 축조심사'],
  // 2026-10-19 분야별 용어 (의회·법원·검찰·해바라기·교육·기업·프리랜서 자료 조사)
  [/정녜회|정예회/g, '정례회'],
  [/재이\s*요구/g, '재의 요구'],
  [/증인\s*심문/g, '증인신문'],
  [/피고인\s*심문/g, '피고인신문'],
  [/(반대|재주)\s*심문/g, '$1신문'],
  [/(^|\s)주\s*심문(?=[은는이가을를의에과와도]|\s|$)/g, '$1주신문'],
  [/갑\s*제?\s*(일|1)\s*호증/g, '갑 제1호증'],
  [/을\s*제?\s*(이|2)\s*호증/g, '을 제2호증'],
  [/제\s*56\s*조\s*의\s*(2|이)(?![0-9])/g, '제56조의2'],
  [/(형사|민사)\s+소송법/g, '$1소송법'],
  [/법원\s+조직법/g, '법원조직법'],
  [/공\s+소청|공소\s+청(?=[은는이가을를의에과와도]|\s|$)/g, '공소청'],
  [/중대\s*범죄\s+수사청|중대범죄\s+수사청/g, '중대범죄수사청'],
  [/피의자\s+신문\s*조서|피의자신문\s+조서/g, '피의자신문조서'],
  [/녹취\s+록/g, '녹취록'],
  [/구속\s*적\s*부심|구속적\s+부심/g, '구속적부심'],
  [/진술\s+조력인|진술조력\s+인/g, '진술조력인'],
  [/신뢰\s+관계인|신뢰관계\s+인/g, '신뢰관계인'],
  [/성평등\s+가족부/g, '성평등가족부'],
  [/성폭력\s+처벌법/g, '성폭력처벌법'],
  [/이차\s*피해|2차피해/g, '2차 피해'],
  [/인공\s+와우|인공와요/g, '인공와우'],
  [/주주\s+총회/g, '주주총회'],
  [/사외\s+이사/g, '사외이사'],
  [/폐쇄\s+자막/g, '폐쇄자막'],
  [/속기\s+사무소/g, '속기사무소'],
  [/클로바\s+노트/g, '클로바노트'],
  [/엔디에이/g, 'NDA'],
  [/통신\s*비밀\s+보호법|통신비밀\s+보호법/g, '통신비밀보호법'],
  [/개인\s+정보\s*보호법|개인정보보호법/g, '개인정보 보호법'],
  [/원천\s+징수/g, '원천징수'],
  [/종합\s+소득세/g, '종합소득세'],
  [/해쉬\s*값|해시\s+값/g, '해시값'],
  [/(삼점삼|삼쩜삼|3\.3)\s*퍼센트/g, '3.3%'],
  // 2026-10-26 실제 면접 답변(음성 인식)에서 모은 오인식 — 속기 분야 낱말
  [/(?:부케\s*속|쾌속)기사/g, '국회 속기사'],
  [/국회\s*속히\s*사(?=[를가는로의]|\s|$)/g, '국회 속기사'],
  [/계속\s*기사(?=를|가|로|에서|의|는|님)/g, '속기사'],
  [/토끼\s*사(?=는|가|로|의|를)/g, '속기사'],
  [/한글\s*(?:소개|조끼|속히|쏙기|소기)(?=\s*(?:[1-3]|일|이|삼|상)\s*급|\s*자격)/g, '한글 속기'],
  [/(^|[^조신급가])속히(?=\s*(?:연습|업무|자격|공부|실력|타자|[1-3]\s*급|사(?:로|가|는|를|의|님)?(?:\s|$)))/g, '$1속기'],
  [/(속기|자격증?)\s+(일|이|삼)\s*급(?=[을를이은과도에의]|\s|$)/g, (m, a, n)=>a + ' ' + ({일:'1', 이:'2', 삼:'3'}[n]) + '급'],
  [/한글\s*속기\s*(일|이|삼)\s*급(?=[을를이은과도에의까]|\s|$)/g, (m, n)=>'한글 속기 ' + ({일:'1', 이:'2', 삼:'3'}[n]) + '급'],
  [/상급(?=\s*자격|을\s*(?:취득|따|땄)|\s*취득)/g, '3급'],
  [/속(?:기|해)지(?:개|게)(?=\s)/g, '속기직에'],
  [/속해지기에서/g, '속기직에서'],
  [/소기록/g, '속기록'],
  [/회의력(?=[이은을의과에])/g, '회의록'],
  [/4호\s*속기/g, '사후 속기'],
  [/법문\s*안은\s*과정/g, '번문하는 과정'],
  [/법문(?=\s*(?:과정|하|할|한\s|을\s*하|을\s*할|작업|단계|상황))/g, '번문'],
  [/검문(?=을\s*하는\s*과정|\s*과정)/g, '검수'],
  [/낙원은\s*속기사/g, '약어는 속기사'],
  [/(?:낙어|약어)\s*(?:짝|장)(?=[만이을은에도]|\s|$)/g, '약어장'],
  [/야구장이라도\s*매일/g, '약어장이라도 매일'],
  [/약어장애(?=는)/g, '약어'],
  [/트럼프(?=가\s*(?:오|왔|올|자연))/g, '슬럼프'],
  [/감사\s*생활/g, '강사 생활'],
  [/음식\s*번호/g, '응시번호'],
  // 국회·의회 용어
  [/예결의(?=[를에가는]|\s)/g, '예결위'],
  [/예상\s*결산/g, '예산 결산'],
  [/양도\s*예산안/g, '연도 예산안'],
  [/한인\s*위원회/g, '상임위원회'],
  [/의\s*장이\s*정\s*회/g, '의장이 정회'],
  [/정\s*회를\s*선호/g, '정회를 선포'],
  [/정의(를\s*(?:선언|선포)|\s*이후)/g, '정회$1'],
  [/속죄(를\s*(?:선언|선포))/g, '속개$1'],
  [/지방(?:을|이)\s*정례/g, '지방의회 정례'],
  [/지방의\s*(회의록|상임위원회|정례회|속기)/g, '지방의회 $1'],
  [/전문\s*영화/g, '전문 용어'],
  [/영어에\s*정확성/g, '용어의 정확성'],
  [/병렬안/g, '법률안'],
  [/법률한(?=\s*(?:의결|심사|처리)|[이을은의])/g, '법률안'],
  [/제\s*해결(?=에서\s*(?:출석|찬성|의결)|\s*요건)/g, '재의결'],
  [/제의를\s*요구/g, '재의를 요구'],
  [/국가(의)?\s*제정을(?=\s*(?:관리|위한|위해))/g, '국가$1 재정을'],
  [/의전\s*기록/g, '의정 기록'],
  [/의겨\s*과정/g, '의결 과정'],
  [/수관\s*분야/g, '소관 분야'],
  [/지뢰\s*응답/g, '질의응답'],
  [/공개되는\s*시안/g, '공개되는 시한'],
  [/시안이(?=\s*(?:\d+|삼십)\s*일)/g, '시한이'],
  [/(주호관|주모관)(?=님|께|이|과|와|에게|\s|$)/g, '주무관'],
  [/송모\s*업무/g, '송무 업무'],
  // 자주 틀리는 일반 낱말
  [/실뢰/g, '신뢰'],
  [/쌍급자/g, '상급자'],
  [/바로자가\s*불분명/g, '발언자가 불분명'],
  [/상사화에\s*갈등/g, '상사와의 갈등'],
  [/내양형/g, '내향형'],
  [/실물을\s*시작/g, '실무를 시작'],
  [/일치\s*않고/g, '잃지 않고'],
  [/(중요한|잘못된|올바른|기본)\s*전세/g, '$1 자세'],
  [/수능하면서/g, '수용하면서'],
  [/저의\s*본부는/g, '저의 본분은'],
  [/경의가\s*무엇/g, '경위가 무엇'],
  [/정정하게\s*거절/g, '정중하게 거절'],
  [/사랑과의\s*관계/g, '사람과의 관계'],
  // 띄어쓰기: 음성 인식이 '이'·'들은'을 앞말에 붙여 쓰는 경우
  [/(에서|을|를)(들은|들을)(?=\s)/g, '$1 $2'],
  [/(니다|그리고|그래서|위해|위해서|때문에|또)이(?=\s)/g, '$1 이'],
  // 답을 끝내며 소리 내어 말한 '답변 완료'는 답변 글에서 뺌
  [/\s+(?:다음\s*)?답변\s*완료(?:입니다|요|했습니다)?\s*$/g, ''],
];
// 2026-11-02z 대학: '계속 기사→속기사'처럼 속기 분야 낱말로 바꾸는 교정은 일반 면접 답변을 잘못 고칠 수 있어 뺌
if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS){ for(let k = STT_FIXES.length - 1; k >= 0; k--){ const to = STT_FIXES[k][1]; if(typeof to === 'function' || /속기|국회|의회|법원|공판|조서|녹취|번문|약어|회의록|검찰|해바라기|재의|예결위|정례회|사무처/.test(String(to))) STT_FIXES.splice(k, 1); } }
/** 2026-10-26: 음성 인식 후보(최대 3개) 중 고르기 — 기본은 1번 후보, 다른 후보가 속기·분야·내 서류 낱말을 더 많이 담고 있을 때만 그쪽 */
function sttTerms(){
  const fid = (typeof state !== 'undefined' && state.selectedField) ? state.selectedField.id : '';
  let doc = []; try{ if(typeof DocGuard !== 'undefined') doc = DocGuard.sttTerms() || []; }catch(_){}
  const key = fid + '|' + doc.length;
  if(sttTerms._k !== key){ sttTerms._k = key; sttTerms._v = [...new Set(STT_PHRASES.concat(STT_FIELD_PHRASES[fid] || [], doc))].filter(w=>w && w.length >= 2); }
  return sttTerms._v;
}
function sttAltScore(text){
  const t = String(text || '').replace(/\s+/g, ''); let n = 0;
  sttTerms().forEach(w=>{ if(t.includes(w.replace(/\s+/g, ''))) n += Math.min(4, w.replace(/\s+/g, '').length); });
  // 이미 알려진 오인식이 들어 있으면 감점 (바로잡기 전 글자 기준)
  STT_FIXES.forEach(([re])=>{ re.lastIndex = 0; if(re.test(text)) n -= 1; re.lastIndex = 0; });
  return n;
}
function sttBestAlt(result){
  try{
    const first = (result && result[0] && result[0].transcript) || '';
    if(!result || result.length < 2) return first;
    let best = first, bestScore = sttAltScore(first);
    for(let k = 1; k < result.length; k++){
      const alt = result[k] && result[k].transcript; if(!alt || !alt.trim()) continue;
      const sc = sttAltScore(alt);
      if(sc >= bestScore + 2){ best = alt; bestScore = sc; }   // 확실히 나을 때만 바꿈
    }
    return best;
  }catch(_){ return (result && result[0] && result[0].transcript) || ''; }
}
/** 2026-10-26d 관리자 '음성 인식 바로잡기' 목록 (app_settings.stt_fixes = { pairs:[{ wrong, right, on }] }) — 배포 없이 모두에게 적용 */
const SttDict = {
  pairs: [], _re: [],
  set(row){ const v = row && row.value; this.pairs = (v && Array.isArray(v.pairs)) ? v.pairs.filter(p=>p && p.wrong && p.right) : []; this.build(); },
  esc(x){ return String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); },
  ok(w, r){ w = String(w || '').trim(); r = String(r || '').trim(); if(!w || !r || w === r) return '잘못 들린 말과 바른 말을 둘 다 적어 주세요.'; if(r.replace(/\s/g, '').includes(w.replace(/\s/g, ''))) return '바른 말 안에 잘못 들린 말이 그대로 들어 있으면 넣을 수 없어요(계속 덧붙여져요).'; if(w.replace(/\s/g, '').length < 2) return '잘못 들린 말은 두 글자 이상이어야 해요.'; return ''; },
  build(){ this._re = this.pairs.filter(p=>p.on !== false && !this.ok(p.wrong, p.right)).map(p=>[new RegExp(String(p.wrong).trim().split(/\s+/).join('').split('').map(c=>this.esc(c)).join('\\s*'), 'g'), String(p.right).trim()]); },
  apply(t){ let x = t || ''; this._re.forEach(([re, to])=>{ re.lastIndex = 0; x = x.replace(re, to); }); return x; },
};
/** 2026-10-26d 관리자 화면: 바로잡기 목록 · 자동으로 찾은 후보 · 지난 답변 한꺼번에 바로잡기 · 시험해 보기 (면접자는 할 일 없음) */
const SttAdmin = {
  answers: [], cands: [], skip: new Set(), sel: new Set(), past: null,
  skipKey: 'stenotalk_sttfix_skip',
  async load(force){
    const note = document.getElementById('sf-note'); if(note) note.style.display = 'none';
    try{ this.skip = new Set(JSON.parse(localStorage.getItem(this.skipKey) || '[]')); }catch(_){ this.skip = new Set(); }
    try{ const { data } = await sb.from('app_settings').select('key,value').eq('key', 'stt_fixes').maybeSingle(); SttDict.set(data || null); }catch(_){}
    try{
      const since = new Date(Date.now() - 60 * 86400000).toISOString();
      const r = await sbAll(()=>sb.from('interview_answers').select('record_id,question_index,answer_text,answer_raw,created_at').gte('created_at', since).order('created_at', { ascending:false }));
      if(r.error) throw r.error; this.answers = (r.data || []).filter(a=>a.answer_text && a.answer_text.trim());
      if(!Qm.rows || !Qm.rows.length){ const q = await sbAll(()=>sb.from('questions').select('q,ref,hint,q_spoken')); if(!q.error) this.vocabRows = q.data || []; }
    }catch(e){ this.answers = []; if(note){ note.style.display = ''; note.textContent = '최근 답변을 읽지 못했어요: ' + ((e && e.message) || e); } }
    this.findCands(); this.past = null; this.render(); this.test();
  },
  /** 조사 떼기 */
  core(w){ return String(w || '').replace(/[^가-힣A-Za-z0-9]/g, '').replace(/(에서는|에서|으로|로서|로써|에게|께서|까지|부터|이라|라고|이고|하고|처럼|보다|만큼|은|는|이|가|을|를|에|의|로|과|와|도|만)$/, ''); },
  /** 한글 음절을 자모로 풀어서(초·중·종) 비교 — '번분/번문'처럼 소리가 한 끗 다른 말만 후보로 */
  jamo(w){ let o = ''; for(const ch of String(w)){ const c = ch.charCodeAt(0) - 0xAC00; if(c < 0 || c > 11171){ o += ch; continue; } o += String.fromCharCode(0x1100 + Math.floor(c / 588), 0x1161 + Math.floor((c % 588) / 28)) + (c % 28 ? String.fromCharCode(0x11A7 + c % 28) : ''); } return o; },
  lev(a, b){ const m = a.length, n = b.length; if(Math.abs(m - n) > 1) return 9; const d = Array.from({ length:m + 1 }, (_, i)=>[i].concat(Array(n).fill(0))); for(let j = 1; j <= n; j++) d[0][j] = j; for(let i = 1; i <= m; i++) for(let j = 1; j <= n; j++) d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1)); return d[m][n]; },
  terms(){ const all = new Set(STT_PHRASES.concat(...Object.values(STT_FIELD_PHRASES))); return [...all].map(t=>t.replace(/\s+/g, '')).filter(t=>/^[가-힣]{2,8}$/.test(t)); },
  vocab(){
    const v = new Set(); const add = t=>String(t || '').split(/\s+/).forEach(w=>{ const c = this.core(w); if(c.length >= 2) v.add(c); });
    (Qm.rows && Qm.rows.length ? Qm.rows : (this.vocabRows || [])).forEach(r=>{ add(r.q); add(r.ref); add(r.hint); add(r.q_spoken); });
    return v;
  },
  findCands(){
    const terms = this.terms(), tset = new Set(terms), vocab = this.vocab(), cnt = new Map(), joined = terms.join('|');
    const COMMON = new Set(['회의','기록','의원','위원','질문','답변','생각','경우','부분','내용','정도','시간','업무','경험','상황','자료','확인','정리','과정','방법','사람','이후','먼저','우선','다시','정확','중요','노력','기관','공부','준비']);
    this.answers.forEach(a=>String(a.answer_text).split(/\s+/).forEach(w=>{ const c = this.core(w); if(c.length < 2 || c.length > 8 || !/^[가-힣]+$/.test(c) || tset.has(c) || vocab.has(c) || COMMON.has(c) || joined.includes(c) || fixSpeech(c) !== c) return; /* 용어의 일부(회의 ⊂ 회의록)나 흔한 말은 빼고 */ cnt.set(c, (cnt.get(c) || 0) + 1); }));
    const out = [];
    cnt.forEach((n, w)=>{ let best = null; for(const t of terms){ if(t.length !== w.length) continue; if(t[0] !== w[0] && t[t.length-1] !== w[w.length-1]) continue; if(this.lev(this.jamo(w), this.jamo(t)) === 1){ best = t; break; } } if(best && !this.skip.has(w + '>' + best) && !SttDict.pairs.some(p=>p.wrong.replace(/\s+/g, '') === w)) out.push({ wrong:w, right:best, n }); });
    this.cands = out.sort((a, b)=>b.n - a.n).slice(0, 40);
  },
  render(){
    const bn = document.getElementById('sf-base-n'); if(bn) bn.textContent = STT_FIXES.length;
    const cnt = document.getElementById('sf-count'); if(cnt) cnt.textContent = SttDict.pairs.length ? `${SttDict.pairs.filter(p=>p.on !== false).length}개 켜짐` : '';
    const list = document.getElementById('sf-list');
    if(list) list.innerHTML = SttDict.pairs.length ? SttDict.pairs.map((p, i)=>`<div class="sf-row ${p.on === false ? 'off' : ''}"><span class="sf-w">${escapeHtml(p.wrong)}</span><span class="sf-arrow">→</span><span class="sf-r">${escapeHtml(p.right)}</span><span class="sf-acts"><button type="button" class="btn-manage" onclick="SttAdmin.edit(${i})">고치기</button><button type="button" class="btn-manage" onclick="SttAdmin.toggle(${i})">${p.on === false ? '켜기' : '끄기'}</button></span></div>`).join('') : '<p class="sf-empty">아직 넣은 말이 없어요. 위에서 넣거나 오른쪽 후보에서 골라 주세요.</p>';
    const sub = document.getElementById('sf-sug-sub'); if(sub) sub.textContent = `최근 답변 ${this.answers.length}개에서`;
    const sg = document.getElementById('sf-sug');
    const live = new Set(this.cands.map(g=>g.wrong)); this.sel = new Set([...(this.sel || [])].filter(w=>live.has(w)));
    const bk = document.getElementById('sf-bulk');
    if(bk) bk.innerHTML = this.cands.length ? `<label class="sf-all"><input type="checkbox" id="sf-all" onchange="SttAdmin.pickAll(this.checked)"><span>전체 선택</span></label><span class="sf-sel-n" id="sf-sel-n"></span><label class="sf-also"><input type="checkbox" id="sf-also-past" checked><span>지난 답변도 같이 바로잡기</span></label><span class="sf-bulk-btns"><button type="button" class="btn btn-solid" id="sf-bulk-add" onclick="SttAdmin.acceptSel()">선택한 것 한꺼번에 넣기</button><button type="button" class="btn-manage" id="sf-bulk-skip" onclick="SttAdmin.ignoreSel()">선택 넘기기</button></span>` : '';
    if(sg) sg.innerHTML = this.cands.length ? this.cands.map((g, k)=>`<div class="sf-row"><label class="sf-ck"><input type="checkbox" id="sf-ck-${k}" ${this.sel.has(g.wrong) ? 'checked' : ''} onchange="SttAdmin.pick(${k}, this.checked)" aria-label="'${escapeHtml(g.wrong)}' 고르기"></label><span class="sf-w">${escapeHtml(g.wrong)}</span><span class="sf-arrow">→</span><input class="sf-cand-r" id="sf-cand-${k}" value="${escapeHtml(g.right)}" aria-label="바른 말"><span class="sf-n">${g.n}번</span><span class="sf-acts"><button type="button" class="btn-manage primary" onclick="SttAdmin.accept(${k})">목록에 넣기</button><button type="button" class="btn-manage" onclick="SttAdmin.ignore(${k})">넘기기</button></span></div>`).join('') : '<p class="sf-empty">지금은 수상한 낱말이 없어요.</p>';
    this.syncSel(); this.renderPast();
  },
  /** 후보 여러 개 골라서 한꺼번에 (2026-10-26e 사용자 요청: 하나씩 넣으면 너무 오래 걸림) */
  pick(k, on){ const g = this.cands[k]; if(!g) return; if(on) this.sel.add(g.wrong); else this.sel.delete(g.wrong); this.syncSel(); },
  pickAll(on){ this.sel = new Set(on ? this.cands.map(g=>g.wrong) : []); this.cands.forEach((g, k)=>{ const c = document.getElementById('sf-ck-' + k); if(c) c.checked = on; }); this.syncSel(); },
  syncSel(){
    const n = this.sel ? this.sel.size : 0, all = document.getElementById('sf-all'), t = this.cands.length;
    if(all){ all.checked = t > 0 && n === t; all.indeterminate = n > 0 && n < t; }
    const sn = document.getElementById('sf-sel-n'); if(sn) sn.textContent = n ? `${n}개 고름` : '';
    const ba = document.getElementById('sf-bulk-add'), bs = document.getElementById('sf-bulk-skip');
    if(ba){ ba.disabled = !n; ba.textContent = n ? `선택한 ${n}개 한꺼번에 넣기` : '선택한 것 한꺼번에 넣기'; } if(bs) bs.disabled = !n;
  },
  async acceptSel(){
    const picked = this.cands.map((g, k)=>({ g, k })).filter(x=>this.sel.has(x.g.wrong)); if(!picked.length) return;
    const add = [], bad = [];
    picked.forEach(({ g, k })=>{ const inp = document.getElementById('sf-cand-' + k); const r = String(inp ? inp.value : g.right).trim(); if(SttDict.ok(g.wrong, r)) bad.push(g.wrong); else add.push({ wrong:g.wrong, right:r, on:true, at:new Date().toISOString() }); });
    if(!add.length){ showToast('넣을 수 없는 말이에요: ' + bad.join(', ')); return; }
    const ba = document.getElementById('sf-bulk-add'); if(ba){ ba.disabled = true; ba.textContent = '넣는 중…'; }
    const also = !!(document.getElementById('sf-also-past') || {}).checked;
    const keys = new Set(add.map(p=>p.wrong.replace(/\s/g, '')));
    const pairs = SttDict.pairs.filter(p=>!keys.has(p.wrong.replace(/\s/g, ''))).concat(add);
    const keep = this.sel; this.sel = new Set();
    const okd = await this.save(pairs, null); if(!okd){ this.sel = keep; this.syncSel(); return; }   // 2026-12-09 저장에 실패하면 버튼이 '넣는 중…'으로 멈추고 고른 것도 풀리던 것: 고른 것·버튼을 되돌림(고친 바른 말 칸도 그대로)
    let msg = `${add.length}개를 목록에 넣었어요. 앞으로 모든 면접자에게 바로 적용돼요.`;
    if(also){ const done = await this.applyPast(true); if(done > 0) msg += ` 지난 답변 ${done}개도 바로잡았어요(점수는 그대로).`; }
    if(bad.length) msg += ` (넣지 못한 말: ${bad.join(', ')})`;
    showToast(msg);
  },
  ignoreSel(){
    const picked = this.cands.filter(g=>this.sel.has(g.wrong)); if(!picked.length) return;
    picked.forEach(g=>this.skip.add(g.wrong + '>' + g.right)); try{ localStorage.setItem(this.skipKey, JSON.stringify([...this.skip].slice(-500))); }catch(_){}
    this.cands = this.cands.filter(g=>!this.sel.has(g.wrong)); this.sel = new Set(); this.render(); showToast(`${picked.length}개를 넘겼어요. 다시 후보로 올리지 않아요.`);
  },
  /** 지난 답변 중 지금 규칙을 적용하면 바뀌는 것 */
  pastItems(){ return this.answers.map(a=>{ const t = fixSpeech(a.answer_text); return t !== a.answer_text ? { record_id:a.record_id, question_index:a.question_index, before:a.answer_text, text:t } : null; }).filter(Boolean); },
  renderPast(){
    const el = document.getElementById('sf-past'); if(!el) return;
    const items = this.past || this.pastItems();
    if(!items.length){ el.innerHTML = '<p class="sf-empty">최근 60일 답변 중 바로잡을 곳이 없어요.</p>'; return; }
    const ex = items.slice(0, 3).map(it=>{ const ps = AnsDiff.pairs(it.before, it.text).slice(0, 3); return `<li>${ps.map(p=>`<s>${escapeHtml(p.wrong)}</s> → <b>${escapeHtml(p.right)}</b>`).join(' · ')}</li>`; }).join('');
    el.innerHTML = `<p class="sf-past-n">바로잡을 수 있는 답변 <b>${items.length}</b>개</p><ul class="sf-past-ex">${ex}</ul><button type="button" class="btn btn-solid" id="sf-past-go" onclick="SttAdmin.applyPast()">${items.length}개 답변 한꺼번에 바로잡기</button>`;
  },
  async applyPast(quiet){
    const items = this.pastItems(); if(!items.length) return 0;
    const btn = document.getElementById('sf-past-go'); if(btn){ btn.disabled = true; btn.textContent = '바로잡는 중…'; }
    let done = 0;
    try{
      for(let i = 0; i < items.length; i += 100){
        const chunk = items.slice(i, i + 100).map(x=>({ record_id:x.record_id, question_index:x.question_index, text:x.text }));
        const { data, error } = await sb.rpc('admin_fix_answers', { p_items: chunk }); if(error) throw error;
        done += (data && data.updated) || chunk.length;
        chunk.forEach(c=>{ const a = this.answers.find(y=>y.record_id === c.record_id && y.question_index === c.question_index); if(a){ a.answer_raw = a.answer_raw || a.answer_text; a.answer_text = c.text; } });
      }
      try{ Activity.log('answers_fixed', { n: done }); }catch(_){}
      if(!quiet) showToast(`지난 답변 ${done}개를 바로잡았어요. 점수는 그대로예요.`);
    }catch(e){ const m = String((e && e.message) || e); console.warn('[답변 바로잡기]', m); showToast('지난 답변을 바로잡지 못했어요. ' + (/schema cache|does not exist|Could not find/i.test(m) ? '서버 준비가 아직 안 됐어요. 개발 담당자에게 알려 주세요.' : /관리자만/.test(m) ? '관리자만 할 수 있어요.' : '잠시 후 다시 눌러 주세요.')); done = -1; }
    this.past = null; this.renderPast(); return done;
  },
  async save(pairs, msg){
    try{ const { error } = await sb.from('app_settings').upsert({ key:'stt_fixes', value:{ pairs }, updated_at: new Date().toISOString() }); if(error) throw error; SttDict.set({ value:{ pairs } }); this.findCands(); this.render(); this.test(); if(msg) showToast(msg); return true; }
    catch(e){ showToast('저장하지 못했어요: ' + ((e && e.message) || e)); return false; }
  },
  async add(w, r){
    const wi = document.getElementById('sf-wrong'), ri = document.getElementById('sf-right');
    const fromForm = w == null;
    w = (w != null ? w : wi.value).trim(); r = (r != null ? r : ri.value).trim();
    const bad = SttDict.ok(w, r); const m = document.getElementById('sf-add-msg'); if(bad){ if(m){ m.textContent = bad; m.classList.add('warn'); } else showToast(bad); return false; }
    if(m){ m.classList.remove('warn'); m.innerHTML = `띄어쓰기는 달라도 맞춰 줘요. 프로그램 안에 기본 규칙 <b id="sf-base-n">${STT_FIXES.length}</b>개가 따로 들어 있어요.`; }
    const pairs = SttDict.pairs.filter(p=>p.wrong.replace(/\s/g, '') !== w.replace(/\s/g, '')).concat([{ wrong:w, right:r, on:true, at:new Date().toISOString() }]);
    const ok = await this.save(pairs, `'${w}' → '${r}'를 넣었어요. 앞으로 모든 면접자에게 바로 적용돼요.`);
    if(ok && fromForm){ wi.value = ''; ri.value = ''; }
    return ok;
  },
  edit(i){ const p = SttDict.pairs[i]; if(!p) return; document.getElementById('sf-wrong').value = p.wrong; document.getElementById('sf-right').value = p.right; document.getElementById('sf-wrong').focus(); showToast('위 칸에서 고친 뒤 "넣기"를 누르면 바뀌어요.'); },
  toggle(i){ const pairs = SttDict.pairs.map((p, k)=>k === i ? Object.assign({}, p, { on: p.on === false }) : p); this.save(pairs, pairs[i].on === false ? '껐어요. 다시 켤 수 있어요.' : '다시 켰어요.'); },
  accept(k){ const g = this.cands[k]; if(!g) return; const inp = document.getElementById('sf-cand-' + k); this.add(g.wrong, inp ? inp.value : g.right); },
  ignore(k){ const g = this.cands[k]; if(!g) return; this.skip.add(g.wrong + '>' + g.right); try{ localStorage.setItem(this.skipKey, JSON.stringify([...this.skip].slice(-500))); }catch(_){} this.cands.splice(k, 1); this.render(); showToast('넘겼어요. 다시 후보로 올리지 않아요.'); },
  test(){ const i = document.getElementById('sf-test-in'), o = document.getElementById('sf-test-out'); if(!i || !o) return; const v = i.value.trim(); if(!v){ o.innerHTML = ''; return; } const r = fixSpeech(v); o.innerHTML = r === v ? '<span class="sf-same">바뀌는 곳이 없어요.</span>' : `<b>바로잡은 결과</b><p>${escapeHtml(r)}</p>`; },
};
/** 낱말 단위 비교로 바뀐 말 짝 뽑기 (지난 답변 바로잡기 예시 표시용) */
const AnsDiff = {
  pairs(a, b){
    const A = String(a || '').trim().split(/\s+/).filter(Boolean), B = String(b || '').trim().split(/\s+/).filter(Boolean);
    if(A.length > 600 || B.length > 600) return [];
    const n = A.length, m = B.length, L = Array.from({ length:n + 1 }, ()=>new Uint16Array(m + 1));
    for(let i = n - 1; i >= 0; i--) for(let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i+1][j+1] + 1 : Math.max(L[i+1][j], L[i][j+1]);
    const out = []; let i = 0, j = 0, del = [], ins = [];
    const flush = ()=>{ if(del.length && ins.length){ const w = del.join(' '), r = ins.join(' '); if(w.length <= 30 && r.length <= 30) out.push({ wrong:w, right:r }); } del = []; ins = []; };
    while(i < n || j < m){ if(i < n && j < m && A[i] === B[j]){ flush(); i++; j++; } else if(j < m && (i >= n || L[i][j+1] >= L[i+1][j])){ ins.push(B[j]); j++; } else { del.push(A[i]); i++; } }
    flush(); return out.slice(0, 10);
  },
};
/** 2026-10-26d 관리자 '후기 질문 정리': 합격자 제보 문항을 빈출·모범답안·비슷한 질문 기준으로 정리 (숨기기만, 지우지 않음) */
const ReportQ = {
  rows: [], reports: [],
  norm(t){ return String(t || '').replace(/[^가-힣A-Za-z0-9]/g, ''); },
  grams(t){ const s = this.norm(t), g = new Set(); for(let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; },
  sim(a, b){ const A = this.grams(a), B = this.grams(b); if(!A.size || !B.size) return 0; let x = 0; A.forEach(v=>{ if(B.has(v)) x++; }); return x / (A.size + B.size - x); },
  async load(force){
    const note = document.getElementById('rq-note'); if(note) note.style.display = 'none';
    const sel = document.getElementById('rq-field'); if(sel && sel.options.length <= 1) sel.innerHTML = '<option value="">모든 분야</option>' + FIELDS.filter(f=>f.id !== 'review').map(f=>`<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('');
    try{
      const [q, r] = await Promise.all([ sbAll(()=>sb.from('questions').select('*').order('id', { ascending:true })), sb.from('interview_reports').select('id,field_id,org,interview_date,result,questions,created_at,hidden').order('created_at', { ascending:false }).limit(1000) ]);
      if(q.error) throw q.error; Qm.rows = q.data || []; this.reports = (r && !r.error && r.data) ? r.data.filter(x=>!x.hidden) : [];
    }catch(e){ if(note){ note.style.display = ''; note.textContent = '불러오지 못했어요: ' + ((e && e.message) || e); } }
    this.render();
  },
  build(){
    const all = Qm.rows || [], rep = all.filter(x=>x.source_report_id != null), bank = all.filter(x=>x.source_report_id == null && x.is_active);
    const repQs = []; this.reports.forEach(r=>(Array.isArray(r.questions) ? r.questions : []).forEach(x=>{ const t = typeof x === 'string' ? x : (x && x.q); if(t) repQs.push({ rid:r.id, f:r.field_id, q:t }); }));
    const items = rep.map(x=>{
      const rids = new Set(repQs.filter(y=>y.f === x.field_id && this.sim(y.q, x.q) >= 0.55).map(y=>y.rid)); if(x.source_report_id) rids.add(x.source_report_id);
      let near = null, best = 0; bank.forEach(b=>{ if(b.field_id !== x.field_id && b.field_id !== 'public') return; const s = this.sim(b.q, x.q); if(s > best){ best = s; near = b; } });
      const src = this.reports.find(r=>r.id === x.source_report_id) || {};
      return { x, freq: rids.size, near: best >= 0.55 ? near : null, org: src.org || '', date: src.interview_date || '' };
    });
    // 비슷한 합격자 제보끼리 묶음
    const groups = []; items.forEach(it=>{ const g = groups.find(g=>g[0].x.field_id === it.x.field_id && this.sim(g[0].x.q, it.x.q) >= 0.55); if(g) g.push(it); else groups.push([it]); });
    return groups.map(g=>g.sort((a,b)=>(b.x.is_active - a.x.is_active) || ((b.x.ref ? 1 : 0) - (a.x.ref ? 1 : 0)) || (a.x.id - b.x.id)));
  },
  render(){
    const list = document.getElementById('rq-list'); if(!list) return;
    const fld = (document.getElementById('rq-field') || {}).value || '', view = (document.getElementById('rq-view') || {}).value || 'all';
    let groups = this.build().filter(g=>!fld || g[0].x.field_id === fld);
    const flat = groups.flat(), active = flat.filter(i=>i.x.is_active);
    const sum = document.getElementById('rq-summary'); if(sum) sum.innerHTML = `<span>합격자 제보 문항 <b>${flat.length}</b>개</span><span>연습에 나오는 것 <b>${active.length}</b>개</span><span>빈출(2명 이상) <b>${active.filter(i=>i.freq >= 2).length}</b>개</span><span>비슷한 질문 묶음 <b>${groups.filter(g=>g.filter(i=>i.x.is_active).length > 1).length}</b>개</span>`;
    groups = groups.filter(g=>{ const h = g.some(i=>!i.x.is_active), a = g.filter(i=>i.x.is_active);
      if(view === 'hidden') return h; if(!a.length) return false;
      if(view === 'freq') return a.some(i=>i.freq >= 2); return true; })
      .sort((a, b)=>Math.max(...b.map(i=>i.freq)) - Math.max(...a.map(i=>i.freq)));
    if(!groups.length){ list.innerHTML = `<p class="sf-empty">${flat.length ? '조건에 맞는 질문이 없어요.' : '아직 남겨진 실제 면접 질문이 없어요. 기간이 끝난 회원이 질문을 남기면 여기에 모여요.'}</p>`; return; }
    const fname = id=>(FIELDS.find(f=>f.id===id)||{}).name || id;
    list.innerHTML = groups.map(g=>{
      const live = g.filter(i=>i.x.is_active);
      return `<div class="rq-group">${g.map((i, k)=>`<div class="rq-row ${i.x.is_active ? '' : 'off'}">
        <div class="rq-main"><div class="rq-tags"><span class="rq-f">${escapeHtml(fname(i.x.field_id))}</span>${i.freq >= 2 ? `<span class="rq-freq">빈출 · ${i.freq}명</span>` : ''}${i.x.is_active ? '' : '<span class="rq-hid">숨김</span>'}</div>
          <p class="rq-q">${escapeHtml(i.x.q)}</p>
          <p class="rq-meta">${escapeHtml([i.org, i.date ? String(i.date).slice(0, 7).replace('-', '.') : ''].filter(Boolean).join(' · ') || '합격자 제보')}${i.near ? ` · <span class="rq-near">기존 문항과 비슷해요: "${escapeHtml(String(i.near.q).slice(0, 40))}${String(i.near.q).length > 40 ? '…' : ''}"</span>` : ''}</p></div>
        <div class="rq-acts"><button type="button" class="btn-manage" onclick="qmOpenEdit(${i.x.id})">질문 고치기</button><button type="button" class="btn-manage" onclick="ReportQ.toggle(${i.x.id})">${i.x.is_active ? '숨기기' : '다시 보이기'}</button></div>
      </div>`).join('')}${live.length > 1 ? `<div class="rq-merge"><span>비슷한 질문 ${live.length}개 · 같은 질문이면 하나만 남겨요</span><button type="button" class="btn-manage" onclick="ReportQ.keepOne([${live.map(i=>i.x.id).join(',')}])">맨 위 하나만 남기기</button></div>` : ''}</div>`; }).join('');
  },
  async setActive(ids, on){
    try{ const { error } = await sb.from('questions').update({ is_active: on }).in('id', ids); if(error) throw error; (Qm.rows || []).forEach(r=>{ if(ids.includes(r.id)) r.is_active = on; }); QuestionBank.rebuild((Qm.rows||[]).filter(x=>x.is_active)); this.render(); return true; }
    catch(e){ showToast('바꾸지 못했어요: ' + ((e && e.message) || e)); return false; }
  },
  async toggle(id){ const r = (Qm.rows || []).find(x=>x.id === id); if(!r) return; if(await this.setActive([id], !r.is_active)) showToast(r.is_active ? '다시 보이게 했어요.' : '숨겼어요. 연습에 나오지 않아요. "숨긴 것"에서 되돌릴 수 있어요.'); },
  async keepOne(ids){ const rest = ids.slice(1); if(!rest.length) return; if(await this.setActive(rest, false)) showToast(`비슷한 질문 ${rest.length}개를 숨기고 하나만 남겼어요. 지우지 않았으니 "숨긴 것"에서 되돌릴 수 있어요.`); },
};
function fixSpeech(text){
  let t = text || '';
  STT_FIXES.forEach(([re, to])=>{ t = t.replace(re, to); });
  try{ t = SttDict.apply(t); }catch(_){}   // 2026-10-26d 관리자가 넣은 바로잡기 목록
  try{ if(typeof DocGuard !== 'undefined') t = DocGuard.fixSpeech(t); }catch(_){}   // 내 서류에 있는 낱말로 한 글자 틀린 말 바로잡기 (2026-10-14k)
  return t;
}
function joinSpeech(a, b){
  a = (a||'').trim(); b = (b||'').trim();
  if(!a) return b;
  if(!b) return a;
  return a + ' ' + b;
}
function showSttAlert(text){
  const el = document.getElementById('stt-alert');
  if(!el) { showToast(text); return; }
  const canRetry = !!(state.speechSupported && state.recognition && /(서버|끊겼|끊겨|멈췄)/.test(text) && document.querySelector('#screen-interview.active'));
  el.innerHTML = escapeHtml(text) + (canRetry ? ' <a onclick="sttRetryNow()">다시 듣기</a> ·' : '') + ' <a onclick="openMicHelp()">해결 방법 보기</a>';
  el.classList.add('show');
}
/** 2026-10-22b: 음성 인식이 끊겨 멈췄을 때 '다시 듣기' — 지금까지 받아 적은 글은 그대로 두고 이어서 들음 */
function sttRetryNow(){
  try{
    state.sttWaitOnline = false; state.sttNetworkErrors = 0; state.sttQuickEnds = 0;
    if(!state.recognition) return;
    state.finalTranscript = (document.getElementById('steno-input')||{}).value ? document.getElementById('steno-input').value.trim() : (state.finalTranscript||'');
    state.recognitionShouldRun = true; hideSttAlert(); updateListeningUI(true);
    const ws = document.getElementById('wave-state'); if(ws) ws.textContent = '듣는 중';
    try{ srStart(state.recognition); }catch(e){ if(!(e && e.name === 'InvalidStateError')) throw e; }
  }catch(e){ console.warn('[다시 듣기 실패]', e); showToast('음성 인식을 다시 시작하지 못했어요. 답변은 직접 입력해 주세요.', 'warn'); }
}
window.addEventListener('online', ()=>{ try{ if(state.sttWaitOnline && state.recognitionShouldRun){ state.sttWaitOnline = false; state.sttNetworkErrors = 0; hideSttAlert(); srStart(state.recognition); } }catch(_){} });
function hideSttAlert(){ const el = document.getElementById('stt-alert'); if(el) el.classList.remove('show'); }
function startRecognition(){
  if(!state.speechSupported || !state.recognition) return;
  state.finalTranscript = document.getElementById('steno-input').value.trim();
  state.sttNetworkErrors = 0; state.sttQuickEnds = 0; state.sttTrackFailed = false;
  if(state.sttWaitOnline && navigator.onLine !== false) state.sttWaitOnline = false;   // 2026-12-09 인터넷이 잠깐 끊긴 채 답을 마치면 이 표시가 남아, 다음 질문부터 듣기가 처음 한 번 끝난 뒤 조용히 멈추던 것
  state.recognitionShouldRun = true;
  // 트랙 시작을 지원하지 않는 휴대폰(아이폰·구형 크롬·삼성 인터넷)은 음성 인식이 마이크를 따로 열어야 하므로 측정용 마이크를 먼저 닫음 (이중 캡처 → 인식 안 됨 방지)
  if(MobileAudio.isMobile && !SR_TRACK_OK){ try{ stopRehearsalMeter(); }catch(_){} try{ MicStream.close(); }catch(_){} const note = document.getElementById('rh-meter-note'); if(note) note.textContent = '듣는 중 · 이 기기는 듣는 동안 음량 표시가 쉬어요'; }
  updateListeningUI(true);
  state.sttStartAt = Date.now(); state.sttLastResultAt = 0; state.sttVoiceTicks = 0; state.sttWatchRestarts = 0;
  if(state.sttWatch) clearInterval(state.sttWatch);
  state.sttWatch = setInterval(sttWatchTick, 1000);
  try{ srStart(state.recognition); }catch(err){ /* 이미 시작된 경우 무시 */ }
}
function stopRecognition(){
  state.recognitionShouldRun = false;
  if(state.sttWatch){ clearInterval(state.sttWatch); state.sttWatch = null; }
  updateListeningUI(false);
  if(state.recognition){ try{ state.recognition.stop(); }catch(err){} }
}
function updateListeningUI(active){
  const dot = document.getElementById('cam-rec-dot');
  const dotLabel = document.getElementById('cam-rec-label');
  const status = document.getElementById('type-status');
  const statusLabel = document.getElementById('type-status-label');
  const ta = document.getElementById('steno-input');
  if(dot){ dot.classList.toggle('listening', active); }
  if(dotLabel){ dotLabel.textContent = active ? '인식 중' : '대기'; }
  if(status){ status.classList.toggle('listening', active); }
  if(statusLabel){ statusLabel.textContent = active ? '음성 인식 중' : (state.speechSupported ? ((state.interviewMode==='rehearsal' || state.interviewMode==='dialog') ? '음성 인식 대기 중' : '일시 정지') : '수동 입력 모드'); }
  if(ta && state.speechSupported){ ta.readOnly = active; }
  const panel = document.getElementById('type-panel'); if(panel) panel.classList.toggle('typing', !!active);
}

/* 2026-12-09 같은 계정으로 창을 두 개 열고 한 창에서 면접하는 중에 다른 창 홈이 '중간에 끊겼어요'(이어하기 보관본)를 띄우던 것:
   면접하는 창이 브라우저 잠금(navigator.locks)을 잡고 있고, 다른 창은 그 잠금이 잡혀 있으면 띄우지 않음. 창을 닫으면 잠금은 저절로 풀림. 잠금을 못 쓰는 브라우저는 예전 그대로 */
const IvLock = {
  _on:false,
  can(){ try{ return !!(navigator.locks && navigator.locks.request && navigator.locks.query); }catch(_){ return false; } },
  name(){ return 'zp-iv-' + ((state.currentUser && state.currentUser.id) || 'anon'); },
  /** 면접이 끝날 때까지(면접 화면을 떠나면) 잡아 둠 — 시작 직후 15초는 면접관 연결 중이라 그대로 잡음 */
  hold(){ if(this._on || !this.can() || !state.currentUser) return; this._on = true; const t0 = Date.now();
    try{ navigator.locks.request(this.name(), ()=>new Promise(res=>{ const tick = ()=>{ let busy = false; try{ busy = Date.now() - t0 < 15000 || interviewInProgress(); }catch(_){} if(busy) setTimeout(tick, 2000); else { this._on = false; res(); } }; setTimeout(tick, 2000); })).catch(()=>{ this._on = false; }); }catch(_){ this._on = false; } },
  /** 다른 창이 면접 중인지 (이 창이 잡은 것은 빼고) */
  async other(){ if(this._on || !this.can()) return false; try{ const q = await navigator.locks.query(), n = this.name(); return (q.held || []).some(l=>l.name === n); }catch(_){ return false; } },
};
