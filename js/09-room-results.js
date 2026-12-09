// ZAVAPASS 앱 코드 09/17 — 면접실 · 카메라 · 저장 못 한 결과 · 많은 행 나눠 받기(sbAll) · 결과 화면
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- interview room ---------------- */
function updateProgressTag(){
  if(state.interviewMode === 'rehearsal'){
    document.getElementById('iv-progress').textContent = `리허설 ${state.currentQ} / ${REHEARSAL_COUNT}`;
    const qn = document.getElementById('rh-qnum'); if(qn) qn.textContent = String(state.currentQ).padStart(2,'0');
  }else{
    document.getElementById('iv-progress').textContent = `질문 ${state.currentQ} / ${state.questionCount}`;
  }
}
function updateExampleQuestion(){
  const item = state.interviewQuestions[state.currentQ-1];
  document.getElementById('iv-example-q').textContent = item ? item.q : '';
  const badge = document.getElementById('iv-source-badge');
  const notice = document.getElementById('iv-question-notice');
  if(item && item.followup){
    badge.textContent = 'AI 꼬리질문 (Mock)';
    badge.className = 'qcard-source-badge followup';
    if(notice) notice.textContent = '방금 답변을 바탕으로 AI가 즉석에서 만든 후속 질문입니다. (지금은 미리 정해둔 예시 문장을 보여주는 데모용 기능입니다.)';
  }else if(item && item.custom){
    badge.textContent = item.doc === 'cv' ? '이력서 기반' : '자기소개서 기반';
    badge.className = 'qcard-source-badge resume';
    if(notice) notice.textContent = '업로드하신 자기소개서·이력서 내용을 바탕으로 만들어진 맞춤형 질문입니다. 마이크 버튼을 켜고 실제로 답변해 보세요.';
  }else{
    const isRh = state.interviewMode==='rehearsal';
    badge.textContent = isRh ? '리허설 질문' : '문제은행 출제';
    badge.className = 'qcard-source-badge bank';
    if(notice) notice.textContent = isRh
      ? '면접관의 질문을 주의 깊게 듣고, 차분하게 답변해보세요. (채점되지 않아요)'
      : '문제은행에서 출제된 질문입니다. 마이크 버튼을 켜고 실제로 답변해 보세요.';
  }
}
function resetControls(){
  document.getElementById('btn-answer-done').disabled=false;
  document.getElementById('btn-next-q').disabled=true;
  document.getElementById('wave-state').textContent='답변 대기 중';
}
function buildWaveBars(){
  const wrap=document.getElementById('wave-bars');
  wrap.innerHTML='';
  for(let i=0;i<28;i++){ wrap.innerHTML += '<i></i>'; }
  startWaveAnim();
}
function startWaveAnim(){
  stopWaveAnim();
  const bars=document.querySelectorAll('#wave-bars i');
  waveInterval=setInterval(()=>{
    bars.forEach(b=>{
      if(state.micOn){ b.style.height=(6+Math.random()*94)+'%'; }
    });
  },140);
}
function stopWaveAnim(){ if(waveInterval) clearInterval(waveInterval); }

/* 휴대폰 라이브 면접 (2026-10-12 2차): 숨김 메뉴 없이 아래 [답변 완료][마이크][일시정지], 위 [?][종료], 카메라는 "내 화면" 칸을 눌러 끄기/켜기 */
function closeMoreSheet(){}
function syncMoreDot(){
  const b = document.getElementById('btn-mic-m');
  if(b){ b.classList.toggle('off', !state.micOn); const t = state.micOn ? '마이크 끄기 (끄면 답변을 직접 입력)' : '마이크 다시 켜기'; b.setAttribute('aria-label', t); b.title = t; }
  const c = document.getElementById('btn-cam-m');
  if(c){ c.classList.toggle('off', !state.camOn); const t = state.camOn ? '카메라 끄기' : '카메라 다시 켜기'; c.setAttribute('aria-label', t); c.title = t; }
}
function toggleMic(){
  state.micOn=!state.micOn;
  const btn=document.getElementById('btn-mic');
  const lbl=document.getElementById('mic-label');
  const waveWrap=document.getElementById('wave-bars');
  btn.classList.toggle('active-off', !state.micOn);
  lbl.textContent = state.micOn ? '마이크 켜짐' : '마이크 꺼짐';
  waveWrap.classList.toggle('muted', !state.micOn);
  syncMoreDot();
  if(state.interviewMode === 'dialog'){
    // AI 대화 면접: 끄면 답변을 직접 입력, 켜면 이어서 듣기
    StenoLoop.setMic(state.micOn, document.getElementById('steno-input').value);
    if(!state.micOn){ document.getElementById('wave-state').textContent = '마이크 꺼짐'; showToast('마이크를 껐어요. 답변은 아래 칸에 직접 입력해서 제출해 주세요.'); }
    else if(!StenoLoop.typedWait){ document.getElementById('wave-state').textContent = '마이크 켜짐'; }
    return;
  }
  document.getElementById('wave-state').textContent = state.micOn ? '답변 인식 중' : '마이크 꺼짐';
  if(state.micOn && !state.answered){ startRecognition(); }
  else{ stopRecognition(); }
}
function toggleCam(){
  state.camOn=!state.camOn;
  const btn=document.getElementById('btn-cam');
  const lbl=document.getElementById('cam-label');
  const prev=document.getElementById('cam-preview');
  btn.classList.toggle('active-off', !state.camOn);
  lbl.textContent = state.camOn ? '카메라 켜짐' : '카메라 꺼짐';
  prev.classList.toggle('off', !state.camOn);
  syncMoreDot();
  if(state.camOn){ startCamera(); }
  else{ stopCamera(); }
}

/* ---------------- 카메라 미리보기 (실제 웹캠) ---------------- */
/** 카메라·마이크 버튼과 미리보기 상태를 state에 맞게 되돌림 (이전 단계에서 꺼 두었어도 새 면접은 켜진 상태로 시작) */
function syncCamMicUI(){
  const camBtn=document.getElementById('btn-cam'), camLbl=document.getElementById('cam-label'), prev=document.getElementById('cam-preview');
  const micBtn=document.getElementById('btn-mic'), micLbl=document.getElementById('mic-label'), wave=document.getElementById('wave-bars');
  try{ syncMoreDot(); }catch(_){}
  if(camBtn) camBtn.classList.toggle('active-off', !state.camOn);
  if(camLbl) camLbl.textContent = state.camOn ? '카메라 켜짐' : '카메라 꺼짐';
  if(prev) prev.classList.toggle('off', !state.camOn);          // .off 는 미리보기를 반투명(어둡게) 만드는 클래스
  if(micBtn) micBtn.classList.toggle('active-off', !state.micOn);
  if(micLbl) micLbl.textContent = state.micOn ? '마이크 켜짐' : '마이크 꺼짐';
  if(wave) wave.classList.toggle('muted', !state.micOn);
}
async function startCamera(){
  if(state.camOn === false) return;   // 2026-12-08 카메라를 끄고 들어온 면접도 시작할 때 카메라를 한 번 켰다가(불이 잠깐 켜짐) 바로 껐던 것 — 끈 채면 아예 켜지 않음 (켜기 버튼은 camOn을 먼저 켜고 부름)
  const video = document.getElementById('cam-video');
  const icon = document.getElementById('cam-fallback-icon');
  const label = document.getElementById('cam-preview-label');
  const showVideo = ()=>{ video.style.display=''; icon.style.display='none'; label.style.display='none'; try{ const p=video.play(); if(p&&p.catch) p.catch(()=>{}); }catch(_){} };
  // 이미 켜져 있는 스트림이 살아 있으면 그대로 보여줌 (트랙이 끊겼으면 다시 연결)
  if(state.cameraStream){
    const track = state.cameraStream.getVideoTracks()[0];
    if(track && track.readyState === 'live'){ if(video.srcObject !== state.cameraStream) video.srcObject = state.cameraStream; showVideo(); return; }
    try{ state.cameraStream.getTracks().forEach(t=>t.stop()); }catch(_){}
    state.cameraStream = null;
  }
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    label.textContent = '카메라 미지원 브라우저';
    return;
  }
  label.textContent = '카메라 연결 중…'; label.style.display=''; icon.style.display='';
  const my = startCamera._n = (startCamera._n || 0) + 1;   // 2026-12-09 켜는 사이 카메라를 껐다 켜거나 면접을 마치면 앞에서 연 카메라가 꺼지지 않고 남던 것 — 켤 때마다 번호, 늦게 온 앞 것은 끔 (stopCamera도 번호를 올림)
  try{
    const stream = await DevicePref.video({ width:{ideal:1280}, height:{ideal:720}, facingMode:'user' });
    if(!state.camOn || my !== startCamera._n){ stream.getTracks().forEach(t=>t.stop()); return; }   // 기다리는 사이 카메라를 껐다면 폐기
    state.cameraStream = stream;
    video.srcObject = stream;
    showVideo();
    // 카메라가 다른 프로그램에 뺏기거나 뽑히면 안내 문구 표시
    const track = stream.getVideoTracks()[0];
    if(track) track.onended = ()=>{ if(state.cameraStream === stream){ state.cameraStream = null; video.srcObject=null; video.style.display='none'; icon.style.display=''; label.textContent='카메라 연결이 끊겼어요'; label.style.display=''; } };
  }catch(err){
    label.textContent = (err && err.name === 'NotReadableError') ? '다른 프로그램이 카메라를 사용 중' : '카메라 권한 필요';
    label.style.display=''; icon.style.display=''; video.style.display='none';
  }
}
function stopCamera(){
  startCamera._n = (startCamera._n || 0) + 1;
  const video = document.getElementById('cam-video');
  const icon = document.getElementById('cam-fallback-icon');
  const label = document.getElementById('cam-preview-label');
  if(state.cameraStream){
    state.cameraStream.getTracks().forEach(t=>t.stop());
    state.cameraStream = null;
  }
  if(video){ video.srcObject = null; video.style.display='none'; }
  if(icon){ icon.style.display=''; }
  if(label){ label.textContent = '카메라 꺼짐'; label.style.display=''; }
}
function updateCharCount(){
  const v=document.getElementById('steno-input').value;
  const isRh = state.interviewMode === 'rehearsal' || state.interviewMode === 'dialog';
  document.getElementById('type-count').textContent = isRh ? v.length+'자' : v.length+'자 인식됨';
  try{ AnsMeter.paint(v); }catch(_){}
  const panel = document.getElementById('type-panel'); if(panel) panel.classList.toggle('has-text', v.trim().length>0);
}
/** 2026-10-26c 답변 길이 막대 (라이브 면접): 40자 미만 짧아요 → 150자 조금 더 → 좋아요 → 600자 넘으면 핵심만 */
const AnsMeter = {
  level(n){ return n < 40 ? ['short', '짧아요 · 이유나 경험을 덧붙여 보세요'] : n < 150 ? ['mid', '조금 더 말해 보세요'] : n <= 600 ? ['good', '좋아요'] : ['long', '길어요 · 핵심만 정리해 보세요']; },
  paint(v){
    const box = document.getElementById('ans-meter'); if(!box) return;
    const on = state.interviewMode === 'dialog' && !!document.querySelector('#screen-interview.active');
    const n = String(v || '').replace(/\s/g, '').length;
    box.hidden = !on || n === 0; if(box.hidden) return;
    const [cls, txt] = this.level(n);
    box.className = 'ans-meter ' + cls;
    const f = document.getElementById('am-fill'); if(f) f.style.width = Math.min(100, Math.round(n / 300 * 100)) + '%';
    const l = document.getElementById('am-lbl'); if(l) l.textContent = txt;
  },
};
function completeAnswer(){
  const userText = document.getElementById('steno-input').value;
  if(!userText || !userText.trim()){
    showToast('답변을 마이크로 말씀하시거나 입력해 주세요');
    return;
  }
  state.answered=true;
  stopRecognition();
  document.getElementById('btn-answer-done').disabled=true;
  document.getElementById('btn-next-q').disabled=false;

  if(state.interviewMode === 'rehearsal'){
    document.getElementById('wave-state').textContent='답변 완료 (리허설)';
    showToast('편하게 잘 답하셨어요. 다음으로 넘어가볼까요?');
    return;
  }

  const item = state.interviewQuestions[state.currentQ-1];
  const analysis = analyzeAnswer(userText, item ? item.ref : null);
  if(item && item.followup) analysis.followup = true;
  state.answerScores[state.currentQ-1] = analysis.score;
  state.answerFeedback[state.currentQ-1] = analysis;
  state.answerTexts[state.currentQ-1] = userText;
  state.answerDelivery[state.currentQ-1] = computeDelivery(userText, state.qTiming, Date.now());
  document.getElementById('wave-state').textContent='답변 완료';
  showToast(`질문 ${state.currentQ} 답변이 저장되었습니다`);

  // 진짜 AI 채점은 백그라운드로 요청해 두고, 응답이 오면 로컬 채점 결과를 덮어씁니다.
  // (결과 화면으로 넘어갈 때 endInterview()가 아직 끝나지 않은 채점을 잠시 기다립니다)
  if(AI_GRADING_ENABLED && AiSwitch.on('ai_grading') && item){
    const idx = state.currentQ-1;
    const interviewId = state.startTime;
    const p = gradeAnswerWithAI(item.q, item.ref, userText, state.selectedField ? state.selectedField.name : '')
      .then(ai=>{
        if(!ai || state.startTime !== interviewId) return; // 그 사이 새 면접이 시작됐으면 무시
        state.answerScores[idx] = ai.score;
        state.answerFeedback[idx] = Object.assign({}, analysis, {
          score: ai.score, ai: true, aiFeedback: ai.feedback,
          strengths: ai.strengths, improvements: ai.improvements, rewrite: ai.rewrite, model: ai.model, ae: ai.ae,
        });
      });
    state.pendingGrades.push(p);
  }

  // 데모용 AI 꼬리질문(Mock): 첫 답변 뒤 한 번, 답변에서 실제로 언급한 키워드가 있으면 그걸 걸어서
  // 조금 더 자연스럽게 이어붙이고, 없으면 정해진 예시 문장 중 하나를 사용합니다. (진짜 LLM 추론은 아닙니다)
  if(!state.followupInserted && state.currentQ === 1 && state.interviewQuestions.length < 8){
    let followupQ;
    const kwCandidates = tokens_for_followup(userText);
    if(kwCandidates.length){
      const kw = kwCandidates[0];
      const kwTemplates = [
        `방금 답변에서 말씀하신 '${kw}' 부분을 구체적인 사례를 들어 조금 더 말씀해 주세요.`,
        `'${kw}'와 관련해서 실제로 어려움을 겪었던 경험이 있다면 말씀해 주세요.`,
      ];
      followupQ = kwTemplates[Math.floor(Math.random()*kwTemplates.length)];
    }else{
      followupQ = FOLLOWUP_TEMPLATES[Math.floor(Math.random()*FOLLOWUP_TEMPLATES.length)];
    }
    state.interviewQuestions.splice(state.currentQ, 0, {q:followupQ, ref:null, custom:false, followup:true});
    state.questionCount += 1;
    state.followupInserted = true;
  }
}
function tokens_for_followup(text){
  // 답변에서 가장 긴 핵심 명사(3글자 이상 우선)를 골라 꼬리질문에 넣습니다.
  const seen = new Set();
  const list = (text||'').replace(/[.,!?~()·'"\-“”‘’]/g,' ').split(/\s+/).map(koKeyword)
    .filter(w=>w && w.length>=2 && !seen.has(w) && seen.add(w));
  const good = list.filter(w=>!/적$/.test(w));   // '장기적' 같은 부사형은 꼬리질문에 어색해서 제외
  return good.filter(w=>w.length>=3).concat(good.filter(w=>w.length===2)).slice(0,3);
}
function nextQuestion(){
  if(state.interviewMode === 'rehearsal'){
    if(state.currentQ >= Math.min(REHEARSAL_COUNT, state.interviewQuestions.length)){
      showRehearsalComplete();
      return;
    }
  }else if(state.currentQ >= Math.min(state.questionCount, state.interviewQuestions.length)){
    endInterview();
    return;
  }
  state.currentQ += 1;
  state.answered=false;
  updateProgressTag();
  updateExampleQuestion();
  document.getElementById('steno-input').value='';
  updateCharCount();
  resetControls();
  presentCurrentQuestion();
}
function openConfirmEnd(){
  stopRecognition();
  const titleEl = document.getElementById('confirm-end-title');
  const descEl = document.getElementById('confirm-end-desc');
  const confirmBtn = document.getElementById('btn-confirm-end');
  if(state.interviewMode === 'dialog'){
    StenoLoop.pause();   // 말하기·듣기 일시 정지 (취소하면 이어서 진행)
    updateListeningUI(false); stopWaveAnim();
    dialogPhase('', '일시 정지');
    titleEl.textContent = '면접을 여기서 마칠까요?';
    descEl.textContent = '지금까지 완료한 답변으로 복기할 수 있어요. 답변하던 내용도 함께 들어가요.';
    confirmBtn.textContent = '마치고 복기';
    confirmBtn.onclick = function(){
      document.getElementById('modal-confirm').classList.remove('active');
      document.getElementById('modal-pause').classList.remove('active'); clearInterval(pauseTimerIv);
      if(state.dialogPaused){ state.dialogPaused = false; state.pausedMs = (state.pausedMs||0) + (Date.now() - (state.pauseStartedAt||Date.now())); }
      dialogPhase('', '결과를 정리하는 중…');
      if(StenoLoop.running){
        const rid = StenoLoop.runId;
        StenoLoop.stop();   // → 루프가 'aborted' 이벤트를 내고 finishDialogInterview → 결과 화면
        // 감시 타이머: 4초가 지나도 루프가 안 끝나면(예상 못 한 대기 상태) 강제로 결과 정리
        setTimeout(()=>{
          if(StenoLoop.runId !== rid || state.dialogFinishedRun === rid) return;
          console.warn('[면접 종료 감시] 루프가 제때 끝나지 않아 강제로 마무리합니다');
          StenoLoop.running = false; StenoLoop.aborted = true;
          try{ StenoVoice.stop(); }catch(_){} try{ if(StenoListener.active) StenoListener.stop('manual'); }catch(_){}
          state.dialogFinishedRun = rid;
          finishDialogInterview(state.dialogAsks || [], StenoLoop.transcript);
        }, 4000);
      }
      // 2026-12-09 T·U 첫 질문 전(몰입형 카운트다운·준비 중, 면접관 연결 중)에 마치면: 예전엔 결과로 넘어가 '0문항 · 0점' 기록이 저장돼 연습 1회로 셌고(과제·실력 변화), 이어하기를 골랐다면 그 이어하기가 남아 다음 새 면접(다른 계정도)이 앞 면접 질문·답으로 시작됨 → 저장하지 않고 홈으로(답 없이 끝나는 다른 길과 같게), 이어하기는 비움(기기 보관본은 그대로라 다음에 다시 이어 할 수 있음)
      else if(state.dialogRunFor !== state.startTime){ state.resumeDraft = null; state.dialogAbortFor = state.startTime; try{ if(typeof Imv !== 'undefined' && Imv.active) Imv.end(); }catch(_){} try{ StenoVoice.stop(); }catch(_){} showToast('질문을 시작하기 전에 마쳐서 기록을 남기지 않았어요.'); try{ Activity.log('interview_abort', { field: state.selectedField ? state.selectedField.name : '', stage:'질문 전 종료' }); }catch(_){} stopCamera(); goDashboard(); }
      else if(state.dialogFinishedRun && state.dialogFinishedRun === StenoLoop.runId){}   // 2026-12-09 면접이 막 끝나 결과를 정리하는 중 — 한 번 더 마무리하지 않음 (예전엔 결과 정리를 두 번 해 꼬리질문이 잘릴 수 있었음)
      else { try{ if(typeof Imv !== 'undefined' && Imv.active) Imv.end(); }catch(_){} endInterview(); }   // 루프가 이미 끝난 경우의 안전장치 · 2026-12-09 몰입형 카운트다운·준비 중에 마치면 몰입형 화면도 닫음 (예전엔 결과로 넘어간 뒤에도 면접관이 질문을 시작함)
    };
    document.getElementById('modal-confirm').classList.add('active');
    return;
  }
  if(state.interviewMode === 'rehearsal'){
    titleEl.textContent = '리허설을 건너뛰고 라이브 면접을 시작할까요?';
    descEl.textContent = '리허설은 채점되지 않는 연습 단계예요. 준비가 되셨다면 바로 라이브 면접으로 넘어갈 수 있어요.';
    confirmBtn.textContent = '라이브 시작';
    confirmBtn.onclick = function(){ document.getElementById('modal-confirm').classList.remove('active'); stopRecognition(); stopSpeaking(); startDialogInterview(); };
  }else{
    titleEl.textContent = '면접을 여기서 마칠까요?';
    descEl.textContent = '지금까지 완료한 답변으로 복기할 수 있어요.';
    confirmBtn.textContent = '마치고 복기';
    confirmBtn.onclick = endInterview;
  }
  document.getElementById('modal-confirm').classList.add('active');
}
function closeConfirmEnd(){
  document.getElementById('modal-confirm').classList.remove('active');
  if(state.interviewMode === 'dialog'){ if(state.dialogPaused){ document.getElementById('modal-pause').classList.add('active'); return; } dialogResumeAfterCancel(); return; }
  if(state.micOn && !state.answered){ startRecognition(); }
}

async function endInterview(){
  document.getElementById('modal-confirm').classList.remove('active');
  { const key = state.startTime || 0; if(state.endingFor === key && key){ console.warn('[면접 종료] 이미 마무리 중 → 두 번째 호출 무시'); return; } state.endingFor = key; }
  stopRecognition();
  stopSpeaking();
  stopCamera();
  stopWaveAnim();
  const elapsedMs = Math.max(0, Date.now() - (state.startTime||Date.now()) - (state.pausedMs||0));
  const mins = Math.floor(elapsedMs/60000);
  const secs = Math.floor((elapsedMs%60000)/1000);
  const durationLabel = `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
  document.getElementById('rs-time').textContent = durText(durationLabel);
  document.getElementById('rs-count').textContent = `${state.currentQ}문항`;
  { const cp = CompanyData.active(); const pu = curPurpose(), nm = pu === 'major' ? '전공·경험' : pu === 'review' ? '복습' : state.selectedField.name;   // 2026-11-17 전공·경험 면접에 계정 첫 분야 이름이 나오던 것 고침
    document.getElementById('result-title').textContent = cp ? `${cp.talent.name} 맞춤 모의면접 결과` : nm + (state.interviewMode==='dialog' ? ' AI 대화 면접 결과' : ' 모의면접 결과'); }
  try{
    const modeChip = document.getElementById('result-mode-chip'); if(modeChip) modeChip.textContent = (state.demoResult ? '시연용 샘플 · ' : '') + (state.interviewMode==='dialog' ? 'AI 대화 면접' : '모의면접') + (state.interviewMode==='dialog' && state.dialogRealSet && !state.demoResult ? ' · ' + curRealSetName() + (StenoLoop.stats && StenoLoop.stats.setTimeUp ? ' (15분 초과)' : '') : '');
    const modeEl = document.getElementById('rs-mode'); if(modeEl) modeEl.textContent = `${state.difficulty||'중'} · ${(typeof AI_GRADING_ENABLED!=='undefined' && AI_GRADING_ENABLED && AiSwitch.on('ai_grading')) ? 'AI 채점' : '규칙 평가'}`;
    const meta = document.getElementById('result-meta'); if(meta){ const d=new Date(); meta.textContent = `${(state.currentUser&&state.currentUser.name)||''} · ${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')} · ${state.currentQ}문항 · ${durText(durationLabel)}`; }
  }catch(e){}

  // 아직 끝나지 않은 AI 채점이 있으면 잠시 기다립니다 (최대 AI_GRADING_TIMEOUT_MS, 실패해도 로컬 채점 결과로 진행)
  try{ ResultView.histOff(); }catch(_){}   // 2026-11-12 지난 면접 보기에서 나와 새 결과
  let rvProc = false;
  if(state.pendingGrades && state.pendingGrades.length){
    rvProc = true; try{ ResultView.procStart(state.pendingGrades); }catch(e){ console.warn('[분석 중 화면]', e); showToast('AI가 답변을 채점하고 있어요. 잠시만 기다려 주세요…'); }   // 2026-11-12 시안 20 '답변을 정리하고 있어요'
    await Promise.allSettled(state.pendingGrades);
    state.pendingGrades = [];
  }
  try{ await Promise.race([AeReport.load(), new Promise(r=>setTimeout(r, 3000))]); }catch(_){}   // 2026-11-05 A~E 항목 이름·등급표
  renderResultBars();
  renderResultSummary();
  try{ renderResultFocus(); }catch(e){ console.warn('[결과 요약]', e); }
  try{ CoResult.render(); }catch(e){ console.warn('[기업 맞춤 결과]', e); }
  try{ Inbody.renderResult(); }catch(e){ console.warn('[인바디 조언]', e); }
  try{ ResultFold.reset(); ResultFold.apply(); }catch(e){ console.warn('[결과 접기]', e); }
  try{ renderNonverbalPanel(); }catch(e){ console.warn('[표정·시선]', e); }
  try{ Promise.resolve(renderResultTop()).then(()=>{ try{ if(ResultView.mode === 'sum') ResultView.renderSum(); }catch(_){} }); }catch(e){ console.warn('[결과 상단]', e); }   // 종합 점수가 그려진 뒤 요약도 다시
  try{ renderResultDelivery(); }catch(e){ console.warn('[전달력 카드]', e); }
  try{ PracticeKit.renderNext(); }catch(e){ console.warn('[이번에 고칠 한 가지]', e); }
  // 국회 실전 세트: 면접관 종합 의견 (규칙으로 먼저 보여 주고, AI가 켜져 있으면 저장 뒤 AI 의견으로 바꿈)
  const isSetResult = state.interviewMode==='dialog' && !!state.dialogRealSet;
  SetReview.reset();
  if(isSetResult){ state.setReview = SetReview.local(); SetReview.render(state.setReview, SetReview.aiWanted() ? 'loading' : ''); }
  try{ const d = document.getElementById('rv-all'); if(d) d.open = false; if(rvProc && ResultView.failed().length) ResultView.procFail(); else ResultView.show('sum'); }catch(e){ console.warn('[결과 요약]', e); }   // 분석 실패면 '다시 시도' 화면 (기록 저장은 아래에서 그대로)
  showScreen('screen-result');
  try{ state.lastResultKey = Date.now(); BetaRate.render(); }catch(e){ console.warn('[베타 평가]', e); }
  if(!state.demoResult){
    Activity.log('interview_end', { field: state.selectedField.name, mode: state.interviewMode==='dialog'?'dialog':'classic', count: state.currentQ, score: state.lastAverageScore||0, duration: durationLabel });
    Activity.setPresence('result', { field: state.selectedField.name });
  }
  await saveInterviewRecord(durationLabel);
  if(isSetResult && SetReview.aiWanted()) SetReview.fetchAi(durationLabel);
}
function setSaveBanner(kind, text){
  if(kind === 'ok'){ try{ setTimeout(()=>AppUpdate.maybeShow(), 1500); }catch(_){} }
  const b = document.getElementById('save-banner'); if(!b) return;
  if(!kind){ b.style.display='none'; return; }
  b.style.display=''; b.classList.toggle('ok', kind==='ok'); b.classList.toggle('err', kind==='err'); { const tx = document.getElementById('save-banner-text'); if(kind==='err'){ tx.innerHTML = '<b>아직 저장되지 않았어요</b> ' + escapeHtml(text); } else tx.textContent = text; }
  const btn = document.getElementById('save-retry-btn'); if(btn){ btn.disabled = (kind==='saving'); btn.textContent = kind==='saving' ? '저장 중…' : '다시 저장'; }
}
async function retrySaveRecord(){
  if(!state.lastSaveArgs) return;
  await saveInterviewRecord(state.lastSaveArgs.durationLabel);
}
async function saveInterviewRecord(durationLabel){
  if(state.demoResult){ setSaveBanner(null); return; }
  if(!state.currentUser) return;
  if(state.saveInFlight) return;                          // 중복 클릭 방지
  if(state.saveDone) { setSaveBanner('ok', '면접 기록을 저장했어요.'); return; }   // 이미 저장됨 → 두 번 저장하지 않음
  state.lastSaveArgs = { durationLabel };
  state.saveInFlight = true;
  setSaveBanner(null);
  let lastErr = null;
  try{
    if(!state.savePayload) state.savePayload = buildSavePayload(durationLabel);
    const p = state.savePayload;
    const waits = [0, 2000, 5000, 10000];                  // 실패하면 2초·5초·10초 뒤 자동으로 다시 (2026-10-12)
    for(let i=0;i<waits.length;i++){
      if(waits[i]){ setSaveBanner('saving', `인터넷이 불안정해서 다시 저장하고 있어요… (${i}/${waits.length-1})`); await new Promise(r=>setTimeout(r, waits[i])); }
      try{ await saveLocked(p, i>0 || !!p.recordId); lastErr = null; break; }
      catch(e){ lastErr = e; if(p.recordId) state.savedRecordId = p.recordId; console.warn('[기록 저장 실패 '+(i+1)+'회]', e.message||e); if(saveErrPermanent(e)) break; }
    }
    if(!lastErr){
      state.savedRecordId = p.recordId; state.saveDone = true;
      PendingSave.remove(p.pid);
      try{ InterviewDraft.clear(); }catch(_){}
      setSaveBanner('ok', '면접 기록을 저장했어요. "나의 기록"에서 언제든 다시 볼 수 있어요.');
      return;
    }
    // 그래도 안 되면 이 기기에 보관 → 인터넷이 돌아오거나 다음에 로그인하면 자동 저장
    const lost = saveErrPermanent(lastErr) && await saveSessionLost();   // 2026-12-09 다른 창에서 로그아웃(또는 다른 계정으로 로그인)해 권한 오류가 난 것은 다시 로그인하면 저장되므로 보관
    const kept = (!saveErrPermanent(lastErr) || lost) && PendingSave.add(p);
    if(kept){
      try{ InterviewDraft.clear(); }catch(_){}           // 결과는 보관함에 있으니 "이어서 하기" 안내와 겹치지 않게
      if(lost) setSaveBanner('err', '로그인이 끊겨 아직 저장하지 못했어요. 이 기기에 보관해 두었다가 이 계정으로 다시 로그인하면 자동으로 저장해요.');
      else setSaveBanner('err', '인터넷이 불안정해서 아직 저장하지 못했어요. 이 기기에 보관해 두었다가 연결되면 자동으로 저장해요. 바로 하려면 "다시 저장"을 눌러 주세요.');
    }else{
      setSaveBanner('err', '면접 기록을 저장하지 못했어요. ' + friendlyErr(lastErr.sbErr || lastErr) + ' 결과는 화면에 그대로 있으니 "다시 저장"을 눌러 주세요.');
    }
    try{ Feedback.auto('기록 저장', (lastErr.stage==='answers'?'[답변] ':'[기록] ') + (lastErr.message||lastErr), { kept }); }catch(_){}
  }catch(e){
    console.error('[기록 저장 예외]', e);
    setSaveBanner('err', '면접 기록을 저장하지 못했어요. ' + friendlyErr(e) + ' 결과는 화면에 그대로 있으니 "다시 저장"을 눌러 주세요.');
  }finally{ state.saveInFlight = false; }
}
/** 2026-12-09 이 창의 로그인이 끊겼는지: 같은 브라우저 다른 창에서 로그아웃했거나 다른 계정으로 로그인하면 이 창 요청이 권한 오류(42501)로 거절됨 — 그건 '다시 해도 안 되는 오류'가 아님 */
async function saveSessionLost(){ try{ const uid = state.currentUser && state.currentUser.id; const r = await sb.auth.getSession(), s = r && r.data && r.data.session; return !!uid && !(s && s.user && s.user.id === uid); }catch(_){ return false; } }
/** 2026-12-09 같은 기기 두 창이 같은 보관 기록을 동시에 올리면 한 기록에 답변이 두 번 들어갈 수 있던 것 → 기록 하나는 한 번에 한 창만 (잠금을 못 쓰면 예전처럼 바로) */
function saveLocked(p, isRetry){ try{ if(p && p.pid && navigator.locks && navigator.locks.request) return navigator.locks.request('zp-save-' + p.pid, ()=>savePayloadOnce(p, isRetry)); }catch(_){} return savePayloadOnce(p, isRetry); }
/** 권한·형식 문제처럼 다시 해도 안 되는 오류 (인터넷 문제가 아님) */
function saveErrPermanent(e){
  const er = (e && e.sbErr) || e || {};
  const code = String(er.code||''), msg = String(er.message||'');
  return code === '42501' || /row-level security|violates|invalid input syntax|permission denied/i.test(msg);
}
/** 2026-11-17 면접 기록에 보일 이름: 기업 맞춤 > 전공·경험 > 복습 > 분야 이름 (예전 기록은 purpose가 없어서 분야 이름) */
function recKindName(r){
  if(!r) return '';
  if(r.company_name) return `${r.company_name} 맞춤`;
  if(r.purpose === 'major') return '전공·경험';
  if(r.purpose === 'review') return '복습';
  return r.field_name || '';
}
/** 지금 하는 면접의 종류 (저장용): review / major / job, 흐름 밖에서 시작한 면접이면 null */
function curPurpose(){ const fc = state.flowCtx; return fc ? (fc.review ? 'review' : (fc.purpose || null)) : null; }
function buildSavePayload(durationLabel){
  const rec = {
    user_id: state.currentUser.id,
    field_id: state.selectedField.id,
    field_name: state.selectedField.name,
    score: state.lastAverageScore || 0,
    question_count: state.currentQ,
    duration_label: durationLabel,
    mode: state.interviewMode === 'dialog' ? 'dialog' : 'classic',
  };
  if(state.nonverbal) rec.nonverbal = state.nonverbal;
  { const pu = curPurpose(); if(pu) rec.purpose = pu; }   // 2026-11-17 결과 제목에 실제 면접 종류
  if(state.aeReport) rec.ae_report = AeReport.compact(state.aeReport);   // 2026-11-05 면접 DB 5단계 종합 리포트
  { const cp = (typeof CompanyData !== 'undefined') ? CompanyData.active() : null; if(cp){ rec.company_id = cp.talent.id; rec.company_name = cp.talent.name; } }   // 2026-11-02z 기업 맞춤 면접이면 회사도 저장
  if(state.interviewMode === 'dialog' && state.dialogRealSet){ rec.set_kind = (state.selectedField && canRealSet(state.selectedField.id) ? state.selectedField.id : 'assembly') + '_real'; rec.set_overtime = !!state.setOvertime; if(state.setReview) rec.set_review = state.setReview; }
  const answers = state.interviewQuestions.slice(0, state.currentQ).map((item,i)=>({
    question_index: i,
    question_text: item.q,
    answer_text: state.answerTexts[i] || '',
    score: (state.answerScores[i] != null) ? state.answerScores[i] : null,
    kind: item.followup ? 'followup' : 'question',
    feedback: answerFbString(i),
  }));
  return { pid: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), uid: state.currentUser.id, ts: Date.now(), field: state.selectedField.name, rec, answers, recordId: state.savedRecordId || null, tries: 0 };
}
/** 저장할 문항 피드백 글: 본문 + [리포트 등급 · 항목 점수] + [전달력] (2026-11-04e 받아쓴 말 고치기도 같이 씀) */
function answerFbString(i){
  const a = state.answerFeedback && state.answerFeedback[i], d = state.answerDelivery && state.answerDelivery[i];
  return ((a ? buildFeedbackText(a) : '')
    + ((a && a.ae) ? '\n' + AeReport.tag(a.ae) : '')
    + ((a && a.rubric && !a.rubric.empty) ? '\n[리포트 '+a.rubric.grade+' · '+['content','structure','detail','length','attitude'].map(k=>Rubric.AXIS_LABELS[k]+' '+a.rubric.axes[k].score).join(' · ')+']' : '')
    + ((d && d.measured) ? '\n[전달력 '+d.score+'점] '+d.summary : '')) || null;
}
/** 기록 행 저장 (DB에 아직 없는 칸은 빼고 다시 시도) */
async function insertRecordRow(row){
  const recRow = Object.assign({}, row);
  let { data, error } = await sb.from('interview_records').insert(recRow).select().single();
  if(error && /company_(id|name)/i.test(error.message||'')){ delete recRow.company_id; delete recRow.company_name; ({ data, error } = await sb.from('interview_records').insert(recRow).select().single()); }
  if(error && /ae_report/i.test(error.message||'')){ delete recRow.ae_report; ({ data, error } = await sb.from('interview_records').insert(recRow).select().single()); }
  if(error && /purpose/i.test(error.message||'')){ delete recRow.purpose; ({ data, error } = await sb.from('interview_records').insert(recRow).select().single()); }
  if(error && /nonverbal/i.test(error.message||'')){ delete recRow.nonverbal; ({ data, error } = await sb.from('interview_records').insert(recRow).select().single()); }
  if(error && /set_(kind|overtime|review)/i.test(error.message||'')){
    console.warn('[interview_records 실전 세트 칸 없음 → 빼고 저장] SQL: supabase/sql/step16_set_review.sql');
    delete recRow.set_kind; delete recRow.set_overtime; delete recRow.set_review;
    ({ data, error } = await sb.from('interview_records').insert(recRow).select().single());
  }
  if(error && /mode/i.test(error.message||'')){
    console.warn('[interview_records.mode 컬럼 없음 → mode 제외하고 저장] SQL: supabase/sql/step5_dialog.sql');
    delete recRow.mode;
    ({ data, error } = await sb.from('interview_records').insert(recRow).select().single());
  }
  return { data, error };
}
async function insertAnswerRows(rows){
  let { error } = await sb.from('interview_answers').insert(rows);
  if(error && /kind/i.test(error.message||'')){
    console.warn('[interview_answers.kind 컬럼 없음 → kind 제외하고 저장] SQL: supabase/sql/step5_dialog.sql');
    rows = rows.map(r=>{ const c=Object.assign({},r); delete c.kind; return c; });
    ({ error } = await sb.from('interview_answers').insert(rows));
  }
  if(error && /feedback/i.test(error.message||'')){
    console.warn('[interview_answers.feedback 컬럼 없음 → 피드백 제외하고 저장]');
    ({ error } = await sb.from('interview_answers').insert(rows.map(r=>{ const c=Object.assign({},r); delete c.feedback; return c; })));
  }
  return { error };
}
/** 2026-12-09 저장할 글에서 깨진 글자만 지움: 짝 잃은 이모지 반쪽·NUL 글자가 하나라도 섞이면 DB가 그 기록 전체를 거절해 '다시 저장'도 계속 실패하고 답변 0개 기록이 남던 것 (그 밖의 글자는 그대로) */
function cleanSaveText(v){
  if(typeof v === 'string') return v.replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
  if(Array.isArray(v)) return v.map(cleanSaveText);
  if(v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype){ const o = {}; for(const k of Object.keys(v)) o[k] = cleanSaveText(v[k]); return o; }
  return v;
}
/** 보관된 결과 한 건 저장. 기록 행은 한 번만 만들고, 답변은 이미 들어가 있으면 다시 넣지 않음(중복 방지) */
async function savePayloadOnce(p, isRetry){
  try{ p.rec = cleanSaveText(p.rec); p.answers = cleanSaveText(p.answers); }catch(_){}   // 2026-12-09 보관함에 있던 예전 것도 같이
  const fail = (error, stage)=>{ const e = new Error((error && error.message) || String(error||'저장 실패')); e.sbErr = error; e.stage = stage; return e; };
  if(!p.recordId){
    // 2026-12-02 기록 번호를 기기에서 미리 정해 같은 번호로 다시 저장 (예전: 저장은 됐는데 응답만 잃으면 다시 저장할 때 같은 기록이 두 번 생겼음)
    if(!p.recId){ try{ if(window.crypto && crypto.randomUUID) p.recId = crypto.randomUUID(); }catch(_){} }
    let { data, error } = await insertRecordRow(p.recId ? Object.assign({ id: p.recId }, p.rec) : p.rec);
    if(error && error.code === '23505' && p.recId){
      const c = await sb.from('interview_records').select('id').eq('id', p.recId).maybeSingle();
      if(!c.error && c.data){ data = c.data; error = null; isRetry = true; console.info('[면접 기록] 이미 저장돼 있어 다시 만들지 않음', p.recId); }   // 2026-12-09 이미 있던 기록이면 답변도 들어갔는지 먼저 셈(isRetry)
    }
    if(error || !data) throw fail(error, 'record');
    p.recordId = data.id;
    if(state.savePayload && state.savePayload.pid === p.pid) state.savedRecordId = p.recordId;
  }
  if(p.answers && p.answers.length){
    if(isRetry){
      try{ const c = await sb.from('interview_answers').select('id', { count:'exact', head:true }).eq('record_id', p.recordId); if(!c.error && (c.count||0) >= p.answers.length) return p.recordId; }catch(_){}
    }
    const { error } = await insertAnswerRows(p.answers.map(a=>Object.assign({ record_id: p.recordId }, a)));
    if(error) throw fail(error, 'answers');
  }
  return p.recordId;
}
/* ---------------- 저장 못 한 결과 보관함 (2026-10-12) ----------------
 * 면접 결과 저장이 자동 재시도까지 실패하면 이 기기(localStorage)에 보관했다가
 * 인터넷이 다시 연결될 때 · 다음에 로그인할 때 · 화면으로 돌아올 때 자동으로 올립니다. */
const PendingSave = {
  running:false,
  key(uid){ return 'stenotalk_pending_rec_' + uid; },
  list(uid){ if(!uid) return []; try{ const a = JSON.parse(localStorage.getItem(this.key(uid)) || '[]'); return Array.isArray(a) ? a : []; }catch(_){ return []; } },
  write(uid, arr){ try{ if(arr.length) localStorage.setItem(this.key(uid), JSON.stringify(arr)); else localStorage.removeItem(this.key(uid)); return true; }catch(_){ return false; } },
  add(p){ if(!p || !p.uid) return false; const arr = this.list(p.uid).filter(x=>x.pid !== p.pid); arr.push(p); return this.write(p.uid, arr.slice(-10)); },
  remove(pid, uid){ uid = uid || (state.currentUser && state.currentUser.id); if(!uid || !pid) return; const arr = this.list(uid); const next = arr.filter(x=>x.pid !== pid); if(next.length !== arr.length) this.write(uid, next); },
  count(){ return state.currentUser ? this.list(state.currentUser.id).length : 0; },
  async flush(){
    if(this.running || !state.currentUser || state.demoResult) return;
    if(typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const uid = state.currentUser.id; const arr = this.list(uid); if(!arr.length) return;
    if(await saveSessionLost()) return;   // 2026-12-09 로그인이 끊긴 창에서는 올리지 않음 (예전: 권한 오류로 보관본을 지워 버렸음) — 다시 로그인하면 올림
    if(this.running || !state.currentUser || state.currentUser.id !== uid) return;
    this.running = true; let ok = 0;
    try{
      for(const p of arr){
        if(p.uid !== uid) continue;
        const isCurrent = !!(state.savePayload && state.savePayload.pid === p.pid);
        if(isCurrent && state.saveInFlight) continue;
        try{
          if(!this.list(uid).some(x=>x.pid === p.pid)) continue;   // 2026-12-09 다른 창이 그사이 올려 보관함에서 뺀 것
          await saveLocked(p, true);
          ok++; this.remove(p.pid, uid);
          if(isCurrent){ state.savedRecordId = p.recordId; state.saveDone = true; setSaveBanner('ok', '면접 기록을 저장했어요. "나의 기록"에서 언제든 다시 볼 수 있어요.'); }
        }catch(e){
          p.tries = (p.tries||0) + 1;
          if((saveErrPermanent(e) && !(await saveSessionLost())) || p.tries >= 20){ this.remove(p.pid, uid); try{ Feedback.auto('기록 저장', '보관함 저장 포기: ' + (e.message||e), { tries: p.tries }); }catch(_){} }
          else this.add(p);   // 기록 행 번호(recordId)가 생겼으면 함께 보관
        }
      }
    }finally{ this.running = false; }
    if(ok){
      showToast(`저장하지 못했던 면접 기록 ${ok}건을 저장했어요.`);
      try{ const d = document.getElementById('screen-dashboard'); if(d && d.classList.contains('active') && !state.currentUser.isAdmin) renderDashboard(); }catch(_){}
    }
  }
};
/* ---------------- 많은 행 나눠 받기 (2026-10-12) ----------------
 * Supabase는 한 번에 최대 1,000행만 돌려줘서(.limit(5000)이어도 1,000) 기록이 쌓이면 통계가 조용히 틀어짐.
 * make: 매번 새 쿼리를 만드는 함수 (쿼리 객체는 한 번만 쓸 수 있음). 1,000행씩 .range()로 이어 받음. */
async function sbAll(make, max){
  max = max || 50000; const PAGE = 1000; let out = [], from = 0;
  while(true){
    const r = await make().range(from, from + PAGE - 1);
    if(r.error) return out.length ? { data: out, error: null, partial: true } : { data: null, error: r.error };
    const rows = r.data || []; out = out.concat(rows);
    if(rows.length < PAGE || out.length >= max) break;
    from += PAGE;
  }
  return { data: out, error: null };
}
/** .in(칸, 목록)이 길면 주소가 너무 길어져 실패 → 100개씩 나눠 받아 합침 */
async function sbAllIn(make, col, ids, max){
  const CH = 100; let out = [], partial = false;
  for(let i=0;i<ids.length;i+=CH){
    const part = ids.slice(i, i+CH);
    const r = await sbAll(()=>make().in(col, part), max);
    if(r.error) return out.length ? { data: out, error: null, partial: true } : r;
    if(r.partial) partial = true;   // 2026-12-03 한 묶음 안에서 중간에 끊긴 것도 '일부만 받음'으로 알림 (예전엔 이 표시가 사라져 다 받은 것처럼 보였음)
    out = out.concat(r.data || []);
  }
  return partial ? { data: out, error: null, partial: true } : { data: out, error: null };
}
function ensureRubrics(){
  // 결과 화면·저장 전에 답변마다 6축 평가를 계산해 analysis.rubric에 붙이고, 종합 점수를 문항 점수로 사용
  const n = state.currentQ;
  for(let i=0;i<n;i++){
    const item = state.interviewQuestions[i]; if(!item) continue;
    let analysis = state.answerFeedback[i];
    if(!analysis){ analysis = analyzeAnswer(state.answerTexts[i]||'', item.ref); if(item.followup) analysis.followup = true; state.answerFeedback[i] = analysis; }
    const d = (state.answerDelivery||[])[i];
    // 꼬리질문이면 바로 앞의 본 질문(모범답안)과 앞 답변을 함께 넘겨 관련성을 판단
    let root = null; for(let k=i-1;k>=0;k--){ const it = state.interviewQuestions[k]; if(it && !it.followup){ root = it; break; } }
    const ctxItem = Object.assign({}, item, { fieldId: state.selectedField ? state.selectedField.id : '', root: item.followup && root ? root.q : undefined, rootRef: item.followup && root ? root.ref : undefined, prev: i>0 ? (state.answerTexts[i-1]||'') : '' });
    const rb = Rubric.evaluate(ctxItem, state.answerTexts[i]||'', d, analysis.ai ? analysis.score : undefined);
    analysis.rubric = rb;
    if(!analysis.ai && rb.local){ analysis.strengths = rb.local.strengths; analysis.improvements = rb.local.improvements; analysis.rewrite = rb.local.rewrite; analysis.localFb = true; }
    // 서류 질문(과 그 꼬리질문) 답변은 자기소개서·이력서와 대조 (2026-10-14k)
    try{
      const docItem = item.custom && item.src ? item : (item.followup && root && root.custom && root.src ? root : null);
      if(docItem && DocGuard.has()){
        const notes = DocGuard.consistency(state.answerTexts[i] || '', docItem.src);
        analysis.docNotes = notes;
        // "이렇게 말해 보세요" 예시도 서류 숫자로 맞춤
        (DocGuard.lastFix || []).forEach(f=>{ if(analysis.rewrite) analysis.rewrite = analysis.rewrite.split(f.said).join(f.doc); });
      }
    }catch(e){ console.warn('[서류 대조 실패]', e); }
    state.answerScores[i] = rb.total;
    // 2026-11-05 면접 DB 5단계: A~E 채점이 있으면 그 총점(가중치 합)을 문항 점수로
    if(analysis.ae){ const t = Math.round(analysis.ae.total); rb.total = t; rb.grade = Rubric.grade(t); rb.ae = analysis.ae; state.answerScores[i] = t; }
  }
}
function axisChipsHtml(rb){
  const keys = ['content','structure','detail','length','attitude','delivery'];
  return '<div class="axis-chips">' + keys.map(k=>{
    const a = rb.axes[k]; const v = a.score;
    const cls = v==null ? 'na' : v>=75 ? 'good' : v>=55 ? 'mid' : 'low';
    return `<span class="axis-chip ${cls}"><b>${Rubric.AXIS_LABELS[k]}</b>${v==null ? '측정 안 됨' : v+'점'}${a.ai ? ' <i>AI</i>' : ''}</span>`;
  }).join('') + '</div>';
}
function renderResultBars(){
  const wrap=document.getElementById('result-bars');
  ensureRubrics();
  let rows='';
  const scores = state.answerScores || [];
  const feedbacks = state.answerFeedback || [];
  const texts = state.answerTexts || [];
  const deliveryList=[], contentList=[];
  const deliveries = state.answerDelivery || [];
  for(let i=1;i<=state.currentQ;i++){
    const content = (scores[i-1]!=null) ? scores[i-1] : 0;
    contentList.push(content);
    const d = deliveries[i-1];
    if(d && d.measured) deliveryList.push(d.score);
    const analysis = feedbacks[i-1];
    const rb = analysis && analysis.rubric;
    const feedbackText = analysis ? escapeHtml(buildFeedbackText(analysis)) : '답변 기록이 없어 피드백을 생성할 수 없습니다.';
    const isAI = !!(analysis && analysis.ai);
    const ae = analysis && analysis.ae;
    const feedbackLabel = ae ? 'AI 피드백 (면접 DB 채점 기준 A~E)' : isAI ? 'AI 피드백 (OpenAI 채점)' : '피드백 (기본 채점)';
    let extraHtml = '';
    if(analysis && (isAI || analysis.localFb)){
      const s = (analysis.strengths||[]).filter(Boolean).map(escapeHtml);
      const im = (analysis.improvements||[]).filter(Boolean).map(escapeHtml);
      if(s.length)  extraHtml += `<p style="margin-top:6px;"><strong style="color:var(--success);">잘한 점</strong> · ${s.join(' · ')}</p>`;
      if(im.length) extraHtml += `<p style="margin-top:4px;"><strong style="color:var(--amber-600);">보완할 점</strong> · ${im.join(' · ')}</p>`;
      // 2026-10-22q: '이렇게 말해 보세요' 칸 없앰 (예시는 피드백 본문 안에)
    }
    if(analysis && analysis.docNotes && analysis.docNotes.length) extraHtml += `<p class="q-docnote"><strong>서류와 맞춰 보세요</strong> · ${analysis.docNotes.map(escapeHtml).join(' ')}</p>`;
    const item = state.interviewQuestions[i-1];
    const qLabel = item ? ((item.followup ? '<span class="qcard-source-badge followup" style="margin-right:6px;">꼬리질문</span>' : '') + (item.co && !item.followup ? '<span class="q-co-chip">기업 맞춤</span>' : '') + escapeHtml(item.q)) : `질문 ${i}`;
    const answerText = texts[i-1] ? escapeHtml(texts[i-1]) : '<span style="color:var(--slate-400);">기록된 답변이 없습니다.</span>';
    let rubricHtml = '';
    if(ae){ rubricHtml = AeReport.answerHtml(ae) + (rb && rb.modelSummary ? `<details class="q-model"><summary>모범답안 요지 보기</summary><p>${escapeHtml(rb.modelSummary)}</p></details>` : ''); }
    else if(rb && !rb.empty){
      const checks = rb.checklist.map(c=>`<span class="ck ${c.ok?'ok':'no'}">${c.ok?'✓':'✗'} ${escapeHtml(c.label)}</span>`).join('');
      const missing = rb.missing.length ? `<div class="q-missing"><b>빠진 내용</b><ul>${rb.missing.map(m=>`<li>${escapeHtml(m)}</li>`).join('')}</ul></div>` : '';
      const model = rb.modelSummary ? `<details class="q-model"><summary>모범답안 요지 보기</summary><p>${escapeHtml(rb.modelSummary)}</p></details>` : '';
      rubricHtml = `
        <div class="q-rubric">
          <div class="q-rubric-top"><span class="q-grade ${rb.grade.replace('+','p')}">${rb.grade}</span><span class="q-total">${rb.total}점</span><span class="q-type">${escapeHtml(rb.typeLabel)} 유형</span></div>
          ${axisChipsHtml(rb)}
          <div class="q-checklist">${checks}</div>
          ${missing}${model}
          ${rb.real && !DEMO_UNIV_FIELDS ? `<p class="q-real-note"><b>실제 면접 후기에도 나온 질문이에요</b>${rb.real.y ? ` (${escapeHtml(rb.real.y)}년 후기)` : ''}${rb.real.n > 1 ? ` · 후기 ${rb.real.n}건` : ''}</p>` : ''}
        </div>`;
    }
    const gradeTxt = ae ? ae.grade : rb && !rb.empty ? rb.grade : '–';
    const gradeCls = ae ? 'ae ' + AeReport.gradeCls(ae.grade) : rb && !rb.empty ? rb.grade.replace('+','p') : '';
    const scoreTxt = ae ? AeReport.num(ae.total)+'점' : rb && !rb.empty ? rb.total+'점' : (texts[i-1] ? content+'점' : '답변 없음');
    const typeTxt = ae ? ae.qtype : rb && !rb.empty ? rb.typeLabel : '';
    const realChip = rb && rb.real && !DEMO_UNIV_FIELDS ? `<span class="q-real-chip" title="실제 면접 후기에 나온 질문: ${escapeHtml(rb.real.q)}">실제 기출</span>` : '';
    rows += `
      <div class="q-result-group" data-qi="${i-1}">
        <button type="button" class="q-head" onclick="this.parentElement.classList.toggle('open'); this.setAttribute('aria-expanded', this.parentElement.classList.contains('open'))" aria-expanded="false">
          <span class="q-num">Q${i}</span>
          <span class="q-title">${qLabel}</span>
          <span class="q-head-right">${realChip}${typeTxt?`<span class="q-type-chip">${escapeHtml(typeTxt)}</span>`:''}<span class="q-gs"><span class="q-grade ${gradeCls}">${gradeTxt}</span><span class="q-score">${scoreTxt}</span></span><svg class="q-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span>
        </button>
        <div class="q-body">
        ${timeLimitHtml(i-1)}
        ${item && item.co && !item.followup ? CoResult.html(item, texts[i-1]) : ''}
        ${rubricHtml}
        ${d && d.measured ? `<div class="bar-row">
          <div class="bar-top"><span>전달력</span><span>${d.score}점</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${d.score}%"></div></div>
        </div>` : ''}
        ${d && d.measured ? `<div class="delivery-chips">
            <span class="dchip ${/느림|빠름/.test(d.rateLabel)?'warn':''}"><b>말하기 속도</b>${d.rate}자/분 · ${d.rateLabel}</span>
            <span class="dchip ${d.fillers>0 && d.notes.some(n=>n.includes('군말'))?'warn':''}"><b>군말</b>${d.fillerLabel}</span>
            <span class="dchip ${/짧음|김/.test(d.timeLabel)?'warn':''}"><b>답변 시간</b>${d.durSec}초 · ${d.timeLabel}</span>
            <span class="dchip ${d.hesSec!=null && d.hesSec>4?'warn':''}"><b>머뭇거림</b>${d.hesLabel}</span>
          </div>
          <p class="delivery-note">${escapeHtml(d.notes.join(' '))}</p>`
          : `<p class="delivery-note na">${escapeHtml(d ? d.summary : '전달력을 측정할 음성 기록이 없어요.')}</p>`}
        <div class="qanswer">
          <div class="qanswer-head"><span class="qanswer-label">내 답변${analysis && analysis.fixed ? '<span class="af-fixed-me">고친 답변으로 다시 채점함</span>' : ''}</span><span class="qanswer-btns">${SelfCam.buttonHtml(i-1)}${AnswerAudio.buttonHtml(i-1)}${texts[i-1] ? `<button type="button" class="pk-tb pk-fix" onclick="PracticeKit.editAnswer(${i-1})" title="음성 인식이 잘못 받아 적은 말을 고치고 다시 채점해요">✎ 받아쓴 말 고치기</button>` : ''}</span></div>
          ${(state.answerFace && state.answerFace[i-1]) ? `<div class="nv-qchip">${escapeHtml(FaceCoach.chipText(state.answerFace[i-1]))}</div>` : ''}
          <p class="qanswer-text" id="qans-text-${i-1}">${answerText}</p>
        </div>
        <div class="qfeedback">
          <span class="qfeedback-label">${feedbackLabel}</span>
          ${ae ? AeReport.fbHtml(buildFeedbackText(analysis)) : `<p class="q-fb-text">${feedbackText}</p>`}${FaceCoach.answerNoteHtml(state.answerFace && state.answerFace[i-1])}${extraHtml}
        </div>
        ${item ? PracticeKit.toolsHtml(PracticeKit.resultItem(i-1)) : ''}
        </div>
      </div>`;
  }
  AnswerAudio.stop();
  if(PracticeKit.bm === null) PracticeKit.loadBm().catch(()=>{});   // 2026-11-04 별표 상태
  wrap.innerHTML = timeLimitSummaryHtml() + (AnswerAudio.anyRecorded() ? '<p class="aa-note">"다시 듣기"로 내 답변 목소리를 들어볼 수 있어요. 녹음은 이 화면에서만 들을 수 있고 어디에도 저장되지 않아요.</p>' : '') + rows;
  const avg = arr => arr.length ? Math.round(arr.reduce((a,b)=>a+b,0)/arr.length) : 0;
  { const pe = document.getElementById('rs-pronun'); pe.textContent = deliveryList.length ? avg(deliveryList)+'점' : '측정 안 됨'; pe.classList.toggle('na', !deliveryList.length); pe.title = deliveryList.length ? '' : '말로 한 답변이 있어야 속도·군말·시간을 잴 수 있어요.'; }
  // 2026-10-23j: 종합 점수 = 답변 점수 평균 90% + 표정·시선 10% (카메라로 측정됐을 때만, 아니면 답변 점수 그대로)
  { const contentAvg = avg((state.answerScores||[]).filter(s=>s!=null)); const nv = nvScore(state.nonverbal);
    state.lastContentAvg = contentAvg; state.lastNvScore = nv;
    state.lastAverageScore = (nv != null && contentAvg) ? Math.round(contentAvg * 0.9 + nv * 0.1) : contentAvg; }
  countUpEl(document.getElementById('rs-content'), state.lastAverageScore, '점');
  renderResultReport();
  Growth.annotateResult();
  // trigger transition
  requestAnimationFrame(()=>{
    wrap.querySelectorAll('.bar-fill').forEach(el=>{ const w=el.style.width; el.style.width='0%'; requestAnimationFrame(()=>{el.style.width=w;}); });
  });
}
/* ---------- 실전 모드 결과: 시간 준수 (2026-10-07) ---------- */
function timeLimitInfo(i){ const a = state.answerTimeLimit; return a && a[i] ? a[i] : null; }
function timeLimitHtml(i){
  const t = timeLimitInfo(i); if(!t) return '';
  const lim = Math.round(t.limitMs/1000), used = Math.round(t.usedMs/1000);
  if(t.none) return `<div class="tl-row bad"><b>실전 시간</b>답변 없음 · 10초 동안 말이 없어 다음 질문으로 넘어갔어요</div>`;
  if(t.reason === 'max') return `<div class="tl-row warn"><b>실전 시간</b>${lim}초를 모두 써서 답변이 끊겼어요 · 핵심부터 말하고 ${Math.round(lim*0.8)}초 안에 마무리해 보세요</div>`;
  const short = used < lim*0.3;
  return `<div class="tl-row ${short?'warn':'ok'}"><b>실전 시간</b>${used}초 / ${lim}초 · ${short ? '시간 안에 마쳤지만 너무 짧아요' : '시간 안에 마쳤어요'}</div>`;
}
function timeLimitSummaryHtml(){
  const a = state.answerTimeLimit; if(!a) return '';
  const list = a.filter(Boolean); if(!list.length) return '';
  const ok = list.filter(t=>t.reason!=='max' && !t.none).length;
  const cut = list.filter(t=>t.reason==='max').length, none = list.filter(t=>t.none).length;
  return `<div class="tl-sum"><span class="tl-badge">실전 모드</span><b>시간 안에 마친 답변 ${ok} / ${list.length}개</b>${cut?` · 시간 초과로 끊김 ${cut}개`:''}${none?` · 답변 없음 ${none}개`:''}</div>`;
}
/* ---------- 내 답변 다시 듣기 (2026-10-07) ----------
   라이브 면접 답변을 브라우저 메모리에만 녹음 → 결과 화면에서 문항별 재생.
   서버로 보내지 않고 저장하지 않음(비용 0). 새 면접을 시작하거나 로그아웃하면 지워짐. */
const AnswerAudio = {
  items: [], audio: null, playing: -1, part: 0,
  clear(){ this.stop(); this.items.forEach(it=>(it&&it.parts||[]).forEach(p=>{ try{ URL.revokeObjectURL(p.url); }catch(_){} })); this.items = []; },
  async collect(asks){
    this.clear();
    const out = [];
    for(let i=0;i<asks.length;i++){
      const ps = (asks[i] && asks[i].audioParts) || [];
      const got = [];
      for(const pr of ps){
        try{ const r = await Promise.race([Promise.resolve(pr), new Promise(res=>setTimeout(()=>res(null), 3000))]); if(r && r.blob && r.blob.size > 2000) got.push({ url: URL.createObjectURL(r.blob), ms: r.ms||0 }); }catch(_){}
      }
      out[i] = got.length ? { parts: got, ms: got.reduce((s,p)=>s+p.ms,0) } : null;
    }
    this.items = out;
  },
  has(i){ return !!(this.items[i] && this.items[i].parts.length); },
  fmt(ms){ const s = Math.max(1, Math.round(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); },
  buttonHtml(i){
    if(!this.has(i)) return '';
    return `<button type="button" class="aa-btn" id="aa-btn-${i}" onclick="event.stopPropagation(); AnswerAudio.toggle(${i})" aria-label="내 답변 다시 듣기"><span class="aa-ic" aria-hidden="true"></span><span class="aa-txt">다시 듣기</span><span class="aa-len">${this.fmt(this.items[i].ms)}</span></button>`;
  },
  toggle(i){ if(this.playing === i){ this.stop(); return; } this.play(i); },
  play(i){
    this.stop(); if(!this.has(i)) return;
    this.playing = i; this.part = 0; this._ui(i, true); this._playPart();
  },
  _playPart(){
    const it = this.items[this.playing]; if(!it){ this.stop(); return; }
    const p = it.parts[this.part]; if(!p){ this.stop(); return; }
    const a = new Audio(p.url); this.audio = a;
    a.onended = ()=>{ if(this.audio !== a) return; this.part++; if(this.part < it.parts.length) this._playPart(); else this.stop(); };
    a.onerror = ()=>{ if(this.audio !== a) return; showToast('이 브라우저에서는 녹음을 재생하지 못했어요.'); this.stop(); };
    const pr = a.play(); if(pr && pr.catch) pr.catch(()=>{ if(this.audio === a){ showToast('재생을 시작하지 못했어요. 다시 눌러 주세요.'); this.stop(); } });
  },
  stop(){
    if(this.audio){ try{ this.audio.onended = null; this.audio.pause(); }catch(_){} this.audio = null; }
    if(this.playing >= 0) this._ui(this.playing, false);
    this.playing = -1; this.part = 0;
  },
  _ui(i, on){ const b = document.getElementById('aa-btn-'+i); if(!b) return; b.classList.toggle('on', on); const t = b.querySelector('.aa-txt'); if(t) t.textContent = on ? '멈추기' : '다시 듣기'; },
  anyRecorded(){ return this.items.some(Boolean); },
};
/* 6축 레이더 차트 (SVG, 외부 라이브러리 없음) */
function radarSvg(avg){
  const keys = ['content','structure','detail','length','attitude','delivery'];
  const W=300, H=260, cx=150, cy=132, R=92;
  const ang = i => -Math.PI/2 + i*Math.PI/3;
  const pt = (i, r) => [cx + r*Math.cos(ang(i)), cy + r*Math.sin(ang(i))];
  const ring = f => keys.map((_,i)=>pt(i,R*f).map(v=>v.toFixed(1)).join(',')).join(' ');
  const rings = [0.25,0.5,0.75,1].map(f=>`<polygon points="${ring(f)}" class="rd-ring${f===1?' outer':''}"/>`).join('');
  const spokes = keys.map((_,i)=>{ const [x,y]=pt(i,R); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="rd-spoke"/>`; }).join('');
  const vals = keys.map(k=> avg[k]==null ? 0 : Math.max(0,Math.min(100,avg[k])));
  const poly = keys.map((_,i)=>pt(i,R*vals[i]/100).map(v=>v.toFixed(1)).join(',')).join(' ');
  const dots = keys.map((k,i)=>{ const [x,y]=pt(i,R*vals[i]/100); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" class="rd-dot"/>`; }).join('');
  const labels = keys.map((k,i)=>{ const [x,y]=pt(i,R+26); const v = avg[k]; const anchor = Math.abs(x-cx)<4 ? 'middle' : x<cx ? 'end' : 'start';
    return `<text x="${x.toFixed(1)}" y="${(y-4).toFixed(1)}" text-anchor="${anchor}" class="rd-label">${Rubric.AXIS_LABELS[k]}</text><text x="${x.toFixed(1)}" y="${(y+11).toFixed(1)}" text-anchor="${anchor}" class="rd-val">${v==null?'–':v}</text>`; }).join('');
  return `<svg class="rd-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="6축 평가 레이더 차트"><defs><linearGradient id="rdFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B8BFF" stop-opacity=".55"/><stop offset="1" stop-color="#1F5FD6" stop-opacity=".25"/></linearGradient></defs>${rings}${spokes}<polygon points="${poly}" class="rd-area"/>${dots}${labels}</svg>`;
}
/* 종합 리포트: 6축 평균 막대 + 등급 + 강점/보완 + 추천 질문 */
/* ---------------- 2026-11-05 면접 DB 5단계: A~E 채점 결과 보이기 · 종합 리포트 ----------------
   AI는 답변마다 A~E 각 1~4점만 매김 → 총점(점수÷4×가중치의 합)·등급은 서버 프로그램이 엑셀 '평가_가중치'·등급표로 계산(ae.total·ae.grade)
   여기서는 그 결과를 보여 주고, 면접이 끝나면 엑셀 'AI피드백규칙'대로 종합 리포트(항목별 평균 · 가장 약한 항목 1개 · 다음에 연습할 질문 유형 2개)를 만듦.
   항목 이름·기준 문장·가중치·등급 기준점은 DB(사용 중인 판)에서 읽고, 못 읽으면 아래 기본값 */
const AeReport = {
  AX: ['A','B','C','D','E'],
  ref: { axes: { A:{ name:'질문 적합성', looks:'묻는 것에 답했는가', s4:'첫 문장에 답이 있고 끝까지 초점 유지' }, B:{ name:'구체성·정확성', looks:'근거가 있는가, 내용이 맞는가', s4:'본인 행동·수치·결과가 담긴 사례, 지식은 정확' }, C:{ name:'직무·기업 연결', looks:'지원 직무와 회사에 맞는가', s4:'직무 역량과 회사 사업에 구체적으로 연결' }, D:{ name:'논리 구조', looks:'유형에 맞는 틀로 말했는가', s4:'결론→근거→사례→마무리가 분명' }, E:{ name:'전달력·태도', looks:'듣기 쉽고 적절한가', s4:'권장 시간 안, 군말 없이 명확' } },
         grades: [{ grade:'우수', min:85 }, { grade:'양호', min:70 }, { grade:'보완 필요', min:55 }, { grade:'재연습', min:0 }], weights: null },
  loaded: false,
  /** 사용 중인 판의 항목·가중치·등급표 읽기 (학생은 사용 중인 판만 읽을 수 있음) */
  async load(){
    if(this.loaded) return; this.loaded = true;
    try{
      let ver = null; try{ const r = await sb.rpc('qb_active_ver'); if(!r.error) ver = r.data; }catch(_){}
      const q = t=>{ let x = sb.from(t).select('*'); return ver != null ? x.eq('ver', ver) : x; };
      const [ax, gr, wt] = await Promise.all([q('qb_eval_axes'), q('qb_eval_grades'), q('qb_eval_weights')]);
      if(!ax.error && (ax.data||[]).length >= 5) (ax.data||[]).forEach(r=>{ if(this.ref.axes[r.axis]) this.ref.axes[r.axis] = { name:r.name, looks:r.looks||'', s4:r.s4||'' }; });
      if(!gr.error && (gr.data||[]).length) this.ref.grades = gr.data.map(g=>({ grade:g.grade, min:Number(g.min_score) })).sort((a,b)=>b.min-a.min);
      if(!wt.error && (wt.data||[]).length){ const w = {}; wt.data.forEach(r=>{ w[r.qtype] = { A:+r.a, B:+r.b, C:+r.c, D:+r.d, E:+r.e, key:r.key_point||'' }; }); this.ref.weights = w; }
    }catch(e){ console.warn('[A~E 기준 읽기 실패 → 기본값]', e); }
  },
  name(k){ return (this.ref.axes[k] || {}).name || k; },
  num(n){ n = Number(n); return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100); },
  grade(total){ for(const g of this.ref.grades) if(total >= g.min) return g.grade; return this.ref.grades.length ? this.ref.grades[this.ref.grades.length-1].grade : ''; },
  gradeCls(g){ const i = this.ref.grades.findIndex(x=>x.grade === g); return 'g' + (i < 0 ? 3 : i); },
  /** 꼬리질문은 바로 앞 본 질문의 유형으로 채점 (질문은행 면접만 유형 이름이 있음 · 없으면 서버가 질문 문장으로 판단) */
  qtypeAt(list, i){ for(let k = i; k >= 0; k--){ const it = list[k]; if(it && !it.followup) return it.qtype || undefined; } return undefined; },
  /** 저장용 한 줄: 기록을 다시 열거나 '다시 답하기'에서 이전 점수를 읽을 때 씀 */
  tag(ae){ return `[A~E ${this.num(ae.total)}점 · ${ae.grade} · ${ae.qtype} · ${this.AX.map(k=>k+' '+ae.scores[k]).join(' · ')}]`; },
  fromTag(text){
    const m = String(text||'').match(/\[A~E ([\d.]+)점 · ([^·\]]+?) · ([^\]]+?) · A (\d) · B (\d) · C (\d) · D (\d) · E (\d)\]/); if(!m) return null;
    return { total:+m[1], grade:m[2].trim(), qtype:m[3].trim(), scores:{ A:+m[4], B:+m[5], C:+m[6], D:+m[7], E:+m[8] } };
  },
  dots(n){ return '<span class="ae-dots" aria-label="'+n+'점">' + [1,2,3,4].map(x=>`<i class="${x <= n ? 'on' : ''}"></i>`).join('') + '</span>'; },
  /** 문항 카드 안: 총점·등급·유형 + A~E 다섯 줄(점수·가중치·근거) + 확인 필요 */
  answerHtml(ae){
    const rows = this.AX.map(k=>`<div class="ae-row"><b class="ae-k">${k}</b><span class="ae-n">${escapeHtml(this.name(k))}</span>${this.dots(ae.scores[k])}<span class="ae-s">${ae.scores[k]}점</span><span class="ae-w">비중 ${ae.weights ? ae.weights[k] : '–'}%</span><span class="ae-r">${escapeHtml((ae.reasons && ae.reasons[k]) || '')}</span></div>`).join('');
    return `<div class="ae-box">
      <div class="ae-top"><span class="ae-grade ${this.gradeCls(ae.grade)}">${escapeHtml(ae.grade)}</span><span class="ae-total">${this.num(ae.total)}점</span><span class="ae-type">${escapeHtml(ae.qtype)} 유형 기준</span></div>
      ${ae.lang_note ? `<p class="ae-note">${escapeHtml(ae.lang_note)}</p>` : ''}
      <div class="ae-rows">${rows}</div>
      ${(ae.check||[]).length ? `<p class="ae-check"><b>확인 필요</b> ${ae.check.map(escapeHtml).join(' / ')} <small>— 지금 확인할 수 없는 사실이라 점수에 넣지 않았어요. 면접 전에 회사 자료로 확인해 보세요.</small></p>` : ''}
      <p class="ae-how">총점은 AI가 매긴 A~E 점수(1~4점)를 이 유형의 비중대로 계산한 값이에요.</p>
    </div>`;
  },
  /** 종합 리포트 계산: 항목별 평균, 가장 약한 항목 1개, 다음에 연습할 질문 유형 2개 */
  build(){
    const list = (state.answerFeedback || []).slice(0, state.currentQ).map((a, i)=>a && a.ae ? Object.assign({ i }, a.ae) : null).filter(Boolean);
    if(!list.length){ state.aeReport = null; return null; }
    const avg = {}; this.AX.forEach(k=>{ avg[k] = Math.round(list.reduce((t, a)=>t + a.scores[k], 0) / list.length * 100) / 100; });
    const total = Math.round(list.reduce((t, a)=>t + a.total, 0) / list.length * 100) / 100;
    // 가장 약한 항목: 평균이 가장 낮은 것 (같으면 이번 면접에서 비중이 더 컸던 항목)
    const wAvg = k=>list.reduce((t, a)=>t + ((a.weights && a.weights[k]) || 0), 0) / list.length;
    const weakest = this.AX.slice().sort((a, b)=>(avg[a] - avg[b]) || (wAvg(b) - wAvg(a)))[0];
    // 다음 연습 유형 ① 이번에 답한 유형 중 평균 총점이 가장 낮은 유형 ② 가장 약한 항목의 비중이 가장 큰 유형
    const skip = new Set(['마무리','기타','영어','근무조건','PT·토론']);
    const byType = {}; list.forEach(a=>{ if(skip.has(a.qtype)) return; (byType[a.qtype] = byType[a.qtype] || []).push(a.total); });
    const types = [];
    const low = Object.keys(byType).map(t=>({ t, v: byType[t].reduce((x, y)=>x + y, 0) / byType[t].length })).sort((a, b)=>a.v - b.v)[0];
    if(low) types.push({ t: low.t, why: `이번 면접에서 이 유형의 평균 점수가 ${this.num(Math.round(low.v * 100) / 100)}점으로 가장 낮았어요.` });
    const W = this.ref.weights || {};
    const cand = Object.keys(W).filter(t=>!skip.has(t) && !types.some(x=>x.t === t)).sort((a, b)=>(W[b][weakest] - W[a][weakest]));
    if(cand.length) types.push({ t: cand[0], why: `가장 약한 ${weakest} ${this.name(weakest)}의 비중이 ${W[cand[0]][weakest]}%로 가장 큰 유형이라, 이 항목을 집중해서 연습하기 좋아요.` });
    else if(Object.keys(byType).length > 1){ const second = Object.keys(byType).find(t=>!types.some(x=>x.t === t)); if(second) types.push({ t: second, why: '이번 면접에서 점수가 낮았던 다른 유형이에요.' }); }
    const checks = [...new Set(list.flatMap(a=>a.check || []))].slice(0, 4);
    const rep = { n: list.length, of: state.currentQ, avg, total, grade: this.grade(total), weakest, types: types.slice(0, 2), checks };
    state.aeReport = rep;
    return rep;
  },
  /** 5단계 피드백 글을 단계별 칸으로 (맨 위 '총점' 줄은 위 A~E 칸에 이미 있어 뺌) */
  fbHtml(text){
    const KEYS = [['좋아진 항목','up'],['잘한 점','good'],['고칠 점','fix'],['바꿔 말하기','say'],['다음 꼬리질문','next'],['확인 필요','check']];
    const parts = String(text||'').split(/\n\n+/).map(x=>x.trim()).filter(Boolean).filter(x=>!/^총점 /.test(x));
    return '<div class="q-fb-text ae-fb">' + parts.map(b=>{
      const hit = KEYS.find(([k])=>b.startsWith(k));
      if(hit && hit[1] === 'good' && /(아직 없|내용이 아직|내용이 없)/.test(b)) return '';   // 2026-11-10 잘한 점이 없으면 칸을 숨김 (예전 기록도)
      if(!hit) return `<p class="fb-sec"><span class="fb-v">${escapeHtml(b)}</span></p>`;
      let rest = b.slice(hit[0].length), label = hit[0];
      const m = rest.match(/^(\([^)]*\))?\s*[:：]?\s*\n?/); if(m){ if(m[1]) label += ' ' + m[1]; rest = rest.slice(m[0].length); }
      return `<p class="fb-sec ${hit[1]}"><b class="fb-k">${escapeHtml(label)}</b><span class="fb-v">${escapeHtml(rest.trim())}</span></p>`;
    }).join('') + '</div>';
  },
  compact(r){ return { n:r.n, avg:r.avg, total:r.total, grade:r.grade, weakest:r.weakest, types:r.types.map(x=>x.t) }; },
  html(r){
    const ax = this.ref.axes[r.weakest] || {};
    const bars = this.AX.map(k=>{ const v = r.avg[k], pct = Math.round(v / 4 * 100);
      return `<div class="ae-bar${k === r.weakest ? ' weak' : ''}"><span class="ae-bl"><b>${k}</b> ${escapeHtml(this.name(k))}</span><div class="ae-bt"><div class="ae-bf" style="width:${pct}%"></div></div><span class="ae-bv">${this.num(v)} / 4</span></div>`; }).join('');
    return `<section class="ae-rep" aria-label="종합 리포트">
      <div class="ae-rep-head"><div><p class="ae-rep-kicker">종합 리포트 · 면접 DB 채점 기준</p><h3>답변 평균 ${this.num(r.total)}점</h3><p class="ae-rep-sub">A~E로 채점된 답변 ${r.n}개만 본 평균이에요${r.n < r.of ? ` (전체 ${r.of}개 중 · 나머지는 기본 채점)` : ''}. 위의 종합 등급은 여기에 표정·시선(10%)까지 합친 결과라 점수가 조금 다를 수 있어요.</p></div></div>
      <div class="ae-rep-grid">
        <div class="ae-rep-bars"><b class="ae-rep-t">항목별 평균 점수</b>${bars}</div>
        <div class="ae-rep-side">
          <div class="ae-weak"><b class="ae-rep-t">가장 약한 항목</b><p class="ae-weak-k">${r.weakest} ${escapeHtml(this.name(r.weakest))} <small>평균 ${this.num(r.avg[r.weakest])}점</small></p><p>${escapeHtml(ax.looks || '')}${ax.s4 ? ` — 4점 답변은 "${escapeHtml(ax.s4)}"예요.` : ''}</p></div>
          <div class="ae-next"><b class="ae-rep-t">다음에 연습할 질문 유형</b><ol>${r.types.map(x=>`<li><b>${escapeHtml(x.t)}</b><span>${escapeHtml(x.why)}</span></li>`).join('') || '<li>이번 면접만으로는 고르기 어려워요. 다른 유형도 연습해 보세요.</li>'}</ol></div>
        </div>
      </div>
      ${r.checks.length ? `<p class="ae-check"><b>확인 필요</b> ${r.checks.map(escapeHtml).join(' / ')} <small>— 점수에는 넣지 않았어요.</small></p>` : ''}
    </section>`;
  },
};
function renderResultReport(){
  const box = document.getElementById('result-report'); if(!box) return;
  const rbs = (state.answerFeedback||[]).slice(0, state.currentQ).map(a=>a && a.rubric);
  const sum = Rubric.summarize(rbs);
  if(sum.count) sum.grade = Rubric.grade(state.lastAverageScore || 0);   // 2026-12-09 등급을 화면 종합 점수(빈 답·표정 10% 포함)로 매김 — 예전엔 답한 문항만으로 매겨 'B+ (69점)'처럼 맞지 않고, 다시 열면 'B'로 바뀜 (A~E 채점 쪽은 이미 이렇게 함)
  state.lastReport = sum;
  const aeRep = AeReport.build();   // 2026-11-05 면접 DB 5단계: A~E 종합 리포트 (A~E로 채점된 답변이 있을 때)
  // 종합 등급: A~E 채점이 있으면 화면의 종합 점수(답변 평균 90% + 표정·시선 10%)에 엑셀 등급 기준점을 그대로 적용
  if(aeRep) state.aeReport.overall = AeReport.grade(state.lastAverageScore || 0);
  const gradeEl = document.getElementById('rs-grade'); if(gradeEl){ gradeEl.textContent = aeRep ? aeRep.overall : sum.count ? sum.grade : '–'; gradeEl.classList.toggle('ae-word', !!aeRep); }
  const keys = ['content','structure','detail','length','attitude','delivery'];
  const bars = keys.map(k=>{
    const v = sum.avg[k];
    return `<div class="rp-row"><span class="rp-label">${Rubric.AXIS_LABELS[k]}</span><div class="rp-track"><div class="rp-fill ${v==null?'':v>=75?'good':v>=55?'mid':'low'}" style="width:${v==null?0:v}%"></div></div><span class="rp-val">${v==null?'측정 안 됨':v+'점'}</span></div>`;
  }).join('');
  const li = arr => arr.length ? arr.map(x=>`<li>${escapeHtml(x)}</li>`).join('') : '<li class="muted">해당 없음</li>';
  // 추천 질문: 약한 축과 관련된 유형의 문항을 문제은행에서 고름 (이번 면접에 나온 질문 제외)
  let reco = [];
  try{
    const asked = new Set((state.interviewQuestions||[]).map(x=>x.q));
    const field = state.selectedField && state.selectedField.id !== 'review' ? state.selectedField : null;
    const pool = field ? buildQuestionPool(field, state.difficulty) : [];
    const byType = {}; pool.forEach(q=>{ if(asked.has(q.q)) return; const t = Rubric.detectType(q.q); (byType[t] = byType[t]||[]).push(q); });
    const types = [...new Set(sum.recoTypes.concat(['experience','situation','knowledge','general','motive']))];
    for(const t of types){ for(const q of (byType[t]||[])){ if(reco.length>=3) break; if(!reco.includes(q)) reco.push(q); } if(reco.length>=3) break; }
  }catch(e){ reco = []; }
  state.recoQuestions = reco.map(q=>({ q:q.q, ref:q.ref, hint:q.hint, diff:q.diff }));
  const recoHtml = reco.length ? `<ol class="rp-reco-list">${reco.map(q=>`<li>${escapeHtml(q.q)}</li>`).join('')}</ol><button class="btn btn-solid btn-sm" onclick="startRecommendedReview()">이 질문들로 바로 연습</button>` : '<p class="muted">추천할 문항이 없어요.</p>';
  // 2026-12-09 V 레이더 아래 옆 글: 등급은 화면 종합 점수로 매기는데 옆 글은 답한 문항 평균이라 'C · 종합 72점'처럼 맞지 않아 보이던 것(PDF도) → 화면 종합 점수로, 채점한 답이 없으면 점수 대신 '채점한 답변 없음'
  box.innerHTML = `
    <div class="rp-head">
      <div class="rp-radar-tile">
        ${radarSvg(sum.avg)}
        <div class="rp-radar-cap"><b class="rp-grade ${sum.grade.replace('+','p')}">${sum.count ? sum.grade : '–'}</b><span>${sum.count ? `종합 ${state.lastAverageScore || 0}점` : '채점한 답변 없음'} · ${sum.count}개 답변</span></div>
      </div>
      <div class="rp-bars-wrap">
        <div class="rp-bars">${bars}</div>
        <p class="rp-grade-note">질문 유형별 면접 기준(결론 먼저 · 상황 대처 순서 · 경험은 행동과 결과 중심)과 모범답안 요점으로 평가한 참고 결과예요. 실제 면접에서는 내 경험과 생각을 진솔하게 전하는 것이 가장 중요해요. AI 채점을 켜면 내용 축에 AI 점수가 반영돼요.</p>
      </div>
    </div>
    <div class="rp-cols">
      <div class="rp-col good"><b>강점</b><ul>${li(sum.strengths)}</ul></div>
      <div class="rp-col warn"><b>보완할 점</b><ul>${li(sum.improvements.concat(sum.topMiss.length ? ['자주 빠진 항목: '+sum.topMiss.join(', ')] : []))}</ul></div>
    </div>
    <div class="rp-reco"><b>다음 연습 추천 질문</b>${recoHtml}</div>${realIvCardHtml()}`;
  { const top = document.getElementById('ae-rep-top'); if(top){ top.innerHTML = aeRep ? AeReport.html(aeRep) : ''; top.hidden = !aeRep; } }
}
/** 결과 리포트: 실제 면접 후기로 본 이 분야 면접 (형식 2줄 + 면접관이 본 것 2줄) */
function realIvCardHtml(){
  if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS){
    const cp = CompanyData.active(); if(!cp) return '';
    const pr = cp.process || {};
    return `<div class="rp-real"><b>${escapeHtml(cp.talent.name)} 공식 면접 전형</b><p>${pr.provide_level === '미제공' || !pr.stages ? '공식 면접 전형 정보가 없어요.' : escapeHtml(CompanyCard.flat(pr.stages))}${(pr.interview_types||[]).length ? ' · ' + escapeHtml(pr.interview_types.join(', ')) : ''}</p><p class="rp-real-src">회사 공식 채용사이트·공고 기준이에요. 공고·직무·연도마다 달라질 수 있어요.</p></div>`;
  }
  try{
    const fid = state.selectedField && state.selectedField.id !== 'review' ? state.selectedField.id : '';
    const d = REAL_IV.field[fid] || REAL_IV.field.public; if(!d) return '';
    const n = (REAL_IV_SRC_COUNT[fid === 'sunflower' ? 'prosecution' : /^(education|corporate|freelance)$/.test(fid) ? 'public' : fid] || 0);
    const name = state.selectedField ? state.selectedField.name : '공공기관';
    const li = arr=>arr.slice(0,2).map(x=>`<li>${escapeHtml(x)}</li>`).join('');
    return `<div class="rp-real"><b>실제 면접 후기로 본 ${escapeHtml(name)} 면접</b><div class="rp-real-cols"><div><i>면접 형식</i><ul>${li(d.fmt)}</ul></div><div><i>면접관이 본 것</i><ul>${li(d.focus)}</ul></div></div><p class="rp-real-src">실제 면접을 본 사람들의 후기·합격 수기와 채용 공고${n ? ` ${n}건` : ''}을 정리한 내용이에요. 해마다 달라질 수 있어요.</p></div>`;
  }catch(e){ return ''; }
}
function startRecommendedReview(){
  if(!state.recoQuestions || !state.recoQuestions.length) return;
  state.reviewOverride = state.recoQuestions.map(q=>Object.assign({}, q)); state.reviewLabel = '추천 질문';
  showScreen('screen-dashboard'); renderDashboard();
  openReviewFlow();
}
/** 결과 화면 맨 위: 오늘 챙길 것 3가지 + 가장 약한 문항 + 점수 기준 */
function weakResultItems(){
  const out = [];
  const fbs = state.answerFeedback || [], qs = state.interviewQuestions || [];
  for(let i=0;i<(state.currentQ||0);i++){
    const rb = fbs[i] && fbs[i].rubric; const item = qs[i];
    if(!item || !rb || rb.empty || item.followup) continue;   // 꼬리질문은 앞 답변에 묶인 질문이라 복습 문항으로 다시 내지 않음 (2026-10-14)
    out.push({ i, q:item.q, total:rb.total, grade:rb.grade, ref:item.ref, hint:item.hint, diff:item.diff, followup:!!item.followup });
  }
  return out.filter(x=>x.total < 75).sort((a,b)=>a.total-b.total).slice(0,3);
}
function startWeakReview(){
  const w = weakResultItems();
  if(!w.length){ showToast('다시 연습할 약한 문항이 없어요. 추천 질문으로 연습해 보세요.', 'info'); return; }
  state.reviewOverride = w.map(x=>({ q:x.q, ref:x.ref, hint:x.hint, diff:x.diff, review:true })); state.reviewLabel = '이번 면접에서 점수가 낮았던 질문';
  try{ Activity.log('weak_review', { count: w.length }); }catch(_){}
  showScreen('screen-dashboard'); renderDashboard();
  openReviewFlow();
}
function openResultCard(i){
  const g = document.querySelector(`#result-bars .q-result-group[data-qi="${i}"]`); if(!g) return;
  g.classList.add('open'); const h = g.querySelector('.q-head'); if(h) h.setAttribute('aria-expanded','true');
  g.scrollIntoView({ behavior:'smooth', block:'start' });
}

/* ---------------- 2026-10-14 확정 시안: 결과 상단(등급·7각형·오늘 이것만) · 전달력 카드 ---------------- */
function resultNextPractice(){ if(state.recoQuestions && state.recoQuestions.length) startRecommendedReview(); else retryPractice(); }
function radar7Svg(cur, prev){
  const keys = ['내용','구조','구체성','분량','태도','전달력','표정·시선'];
  const W = 340, H = 262, cx = W/2, cy = 131, R = 86, n = keys.length;   /* 2026-10-26f 글자 키움(13/12.5px) → 아래 여유 */
  const pt = (v,i,r)=>{ const a = -Math.PI/2 + i*2*Math.PI/n; const rr = (r==null?R:r)*(v==null?0:v)/100; return [cx+Math.cos(a)*rr, cy+Math.sin(a)*rr]; };
  const poly = arr => arr.map((v,i)=>pt(v==null?0:v,i).map(x=>x.toFixed(1)).join(',')).join(' ');
  const grid = [25,50,75,100].map(k=>`<polygon points="${poly(Array(n).fill(k))}" fill="none" stroke="var(--c-line)" stroke-width="1"/>`).join('');
  const spokes = keys.map((_,i)=>{ const [x,y]=pt(100,i); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--c-line)"/>`; }).join('');
  const prevPoly = prev ? `<polygon points="${poly(prev)}" fill="var(--c-ink-3)" opacity=".10" stroke="var(--c-ink-3)" stroke-width="1.5" stroke-dasharray="3 3"/>` : '';
  const curPoly = `<polygon points="${poly(cur)}" fill="var(--c-accent)" opacity=".18" stroke="var(--c-accent)" stroke-width="2.5" stroke-linejoin="round"/>`;
  const dots = cur.map((v,i)=>{ if(v==null) return ''; const [x,y]=pt(v,i); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="var(--c-accent)"/>`; }).join('');
  const labels = keys.map((k,i)=>{ const [x,y]=pt(100,i,R+30); const anchor = Math.abs(x-cx)<6 ? 'middle' : x<cx ? 'end' : 'start'; const v = cur[i]; return `<text x="${x.toFixed(1)}" y="${(y+1).toFixed(1)}" font-size="13" font-weight="700" text-anchor="${anchor}" fill="var(--c-ink-2)">${k}</text><text x="${x.toFixed(1)}" y="${(y+16).toFixed(1)}" font-size="12.5" text-anchor="${anchor}" fill="${v==null?'var(--c-ink-3)':'var(--c-ink)'}">${v==null?'–':v}</text>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="7가지 항목 점수">${grid}${spokes}${prevPoly}${curPoly}${dots}${labels}</svg>`;
}
function resultAxesNow(){
  const sum = state.lastReport; if(!sum || !sum.count) return null;
  const a = sum.avg || {};
  return [a.content, a.structure, a.detail, a.length, a.attitude, a.delivery, nvScore(state.nonverbal)].map(v=>v==null?null:Math.round(v));
}
async function renderResultTop(){
  const sum = state.lastReport;
  const radarBox = document.getElementById('r4-radar'), foot = document.getElementById('r4-grade-foot');
  const cur = resultAxesNow();
  if(radarBox){
    if(!cur){ radarBox.innerHTML = `<div class="section-title"><span>7가지 항목</span></div><p class="nv-na">답변이 채점되면 여기에 7각형이 그려져요.</p>`; }
    else radarBox.innerHTML = `<div class="section-title"><span>7가지 항목</span><span class="r4-radar-note" id="r4-radar-note">지난 기록을 찾는 중…</span></div>${radar7Svg(cur, null)}${cur[6]==null?'<p class="nv-na">표정·시선은 카메라를 켜고 답하면 측정돼요 (측정되면 종합 점수에 10% 반영)</p>':'<p class="nv-na">표정·시선은 종합 점수에 10% 반영돼요</p>'}`;
  }
  // 지난 기록 대비 (같은 분야 가장 최근 기록)
  const hist = (state.historyRecords || []).filter(h=>!state.savedRecordId || String(h.id)!==String(state.savedRecordId));
  const prev = hist.find(h=>state.selectedField && h.fieldId === state.selectedField.id) || hist[0] || null;
  const avg = state.lastAverageScore || 0;
  if(foot){
    const toGoal = Math.max(0, 75 - avg);
    foot.innerHTML = `${prev ? `<div class="r4-delta${avg-prev.score<0?' down':''}">${avg-prev.score>0?'▲ +':avg-prev.score<0?'▼ ':''}${avg-prev.score===0?'변화 없음':Math.abs(avg-prev.score)+'점'}<small>지난번 ${prev.score}점</small></div>` : ''}<div class="bar on"><i style="width:${Math.max(2,Math.min(100,avg))}%"></i></div><p>${toGoal ? `목표 75점까지 <b>${toGoal}점</b>` : '<b>목표 75점을 넘었어요</b>'}${prev ? '' : ' · 첫 기록이에요'}</p>`;
  }
  const note = document.getElementById('r4-radar-note');
  if(!cur || !prev){ if(note) note.textContent = prev ? '' : '첫 기록 · 다음부터 지난번과 비교해요'; return; }
  try{
    const [d] = await GrowthData.axesFor([prev]);
    const pv = GW_AXES.map(k=>d.axes[k]==null?null:d.axes[k]);
    if(pv.some(v=>v!=null) && radarBox){ const svg = radarBox.querySelector('svg'); if(svg) svg.outerHTML = radar7Svg(cur, pv); if(note) note.textContent = `점선 = 지난번 (${prev.dateShort||''})`; }
    else if(note) note.textContent = '지난 기록에는 항목 점수가 없어요';
  }catch(_){ if(note) note.textContent = ''; }
}
function renderResultDelivery(){
  const box = document.getElementById('r4-delivery'); if(!box) return;
  const n = state.currentQ || 0;
  const dl = (state.answerDelivery || []).slice(0, n);
  const measured = dl.filter(d=>d && d.measured);
  if(!measured.length){ box.hidden = true; return; }
  box.hidden = false;
  const avg = arr => arr.length ? Math.round(arr.reduce((s,v)=>s+v,0)/arr.length) : null;
  const rate = avg(measured.filter(d=>d.durSec>=5).map(d=>d.rate)), fillers = measured.reduce((s,d)=>s+(d.fillers||0),0), hes = Math.max(0, ...measured.map(d=>d.hesSec||0)), dur = avg(measured.map(d=>d.durSec));
  const score = avg(measured.map(d=>d.score));
  const rateN = rate==null ? '' : rate < 150 ? '많이 느림' : rate < 200 ? '조금 느림' : rate > 450 ? '많이 빠름' : rate > 380 ? '조금 빠름' : '적당';
  const fpm = fillers / Math.max(0.25, measured.reduce((s,d)=>s+(d.durSec||0),0)/60);
  const filN = fillers === 0 ? '없음' : fpm > 10 ? '많음' : fpm > 5 ? '조금 많음' : '적당';
  const hesN = hes > 8 ? '머뭇거림 큼' : hes > 4 ? '조금 머뭇거림' : '좋음';
  const durN = dur==null ? '' : dur < 15 ? '짧음' : dur < 25 ? '조금 짧음' : dur > 120 ? '김' : '적당';
  const cls = t => /적당|좋음|없음/.test(t) ? 'ok' : /많이|큼|많음|김|^짧음/.test(t) ? 'warn' : '';
  const tile = (l,v,u,nn)=>`<div class="r4-tile ${cls(nn)}"><div class="l">${l}</div><div class="v"><b>${v==null?'–':v}</b><span>${u}</span></div><div class="n">${nn}</div></div>`;
  const o = state.nonverbal; const nvs = nvScore(o);
  const nvLine = (o && nvs != null) ? `카메라를 보는 시간 ${o.frontPct}% · 시선이 아래로 ${o.downPct}% · 옆·위로 ${o.awayPct}%${SelfCam.any() ? ' · <a onclick="resultOpenSelfCam()">내 모습 다시 보기 ▶</a>' : ''}` : (SelfCam.any() ? '분석은 안 됐지만 <a onclick="resultOpenSelfCam()">내 모습 다시 보기 ▶</a>는 가능해요' : '카메라를 켜고 답하면 표정·시선도 함께 봐 드려요.');
  // 문항별 답변 시간
  const secs = dl.map(d=>(d && d.measured) ? d.durSec : 0);
  const MAXS = 150, W = 560, H = 96, bw = (W-8)/Math.max(1,secs.length)-6;
  const bars = secs.map((v,i)=>{ const h = Math.min(H, H*v/MAXS); const c = !v ? 'var(--c-line)' : v < 25 ? 'var(--c-warn,#8a5a00)' : v > 120 ? 'var(--c-accent-ink)' : 'var(--c-ink-3)'; return `<rect x="${4+i*(bw+6)}" y="${H-h}" width="${Math.max(4,bw)}" height="${h}" rx="4" fill="${c}"><title>${i+1}번 · ${v?v+'초':'측정 안 됨'}</title></rect>`; }).join('');
  const okN = secs.filter(v=>v>=25 && v<=120).length, shortN = secs.filter(v=>v>0 && v<25).length, longN = secs.filter(v=>v>120).length;
  box.innerHTML = `<div class="section-title"><span>전달력 · 말하기</span><span class="r4-pill ${score>=75?'':score>=55?'warn':'warn'}">${score}점</span></div>
    <div class="r4-tiles">${tile('말 속도', rate, '자/분', rateN)}${tile('음·어 군말', fillers, '회', filN)}${tile('머뭇거림', hes ? hes.toFixed(1) : '0', '초 최대', hesN)}${tile('평균 답변', dur, '초', durN)}</div>
    <div class="r4-sub"><b>표정 · 시선</b><span class="r4-pill ${nvs==null?'na':nvs>=70?'':'warn'}">${nvs==null?'측정 안 됨':nvs+'점 · 종합의 10%'}</span></div>
    <p class="r4-nvline">${nvLine}</p>
    <div class="r4-sub"><b>문항별 답변 시간</b><span style="font-size:12px;color:var(--c-ink-3)">초록 띠 = 25~120초 권장</span></div>
    <div class="r4-times"><div class="band" style="top:${(100-120/MAXS*100).toFixed(1)}%;height:${((120-25)/MAXS*100).toFixed(1)}%"></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bars}</svg></div>
    <div class="r4-times-x">${secs.map((_,i)=>`<span>${i+1}번</span>`).join('')}</div>
    <div class="r4-chips">${okN?`<span class="ok">25~120초 ${okN}문항</span>`:''}${shortN?`<span class="warn">25초 미만 ${shortN}문항</span>`:''}${longN?`<span>120초 초과 ${longN}문항</span>`:''}</div>`;
}
function resultOpenSelfCam(){ try{ const n = state.currentQ||0; for(let i=0;i<n;i++){ if(SelfCam.has && SelfCam.has(i)){ SelfCam.open(i); return; } } SelfCam.open(0); }catch(_){ const nv = document.getElementById('nv-panel'); if(nv) nv.scrollIntoView({behavior:'smooth'}); } }
/** 2026-10-26c 결과 리포트 요약 먼저: PC·휴대폰 모두 말하기·표정·시선·종합 리포트를 접어 두고, 문항별 평가를 먼저 보여 줌. 인쇄·PDF는 다 펼침 */
const ResultFold = {
  ITEMS: [ ['r4-delivery', '말하기 습관', '말 빠르기 · 군말 · 답변 시간'], ['nv-panel', '표정 · 시선', '종합 점수에 10% 반영돼요'], ['result-report-panel', '종합 리포트', '항목별 점수 · 잘한 점 · 보완할 점 · 다음 연습'] ],
  apply(){
    this.ITEMS.forEach(([id, title, sub])=>{
      const p = document.getElementById(id); if(!p) return;
      let bar = document.querySelector(`.rf-bar[data-for="${id}"]`);
      if(!bar){
        bar = document.createElement('button'); bar.type = 'button'; bar.className = 'rf-bar'; bar.dataset.for = id; bar.setAttribute('aria-expanded', 'false'); bar.setAttribute('aria-controls', id);
        bar.innerHTML = `<span class="rf-bt"><b>${title}</b><small>${sub}</small></span><span class="rf-more">자세히 보기</span>`;
        bar.onclick = ()=>this.toggle(id);
        p.parentNode.insertBefore(bar, p);
        try{ new MutationObserver(()=>{ bar.hidden = !!p.hidden; }).observe(p, { attributes:true, attributeFilter:['hidden'] }); }catch(_){}   // 나중에 보이거나 숨겨지는 패널(말하기·표정)도 막대가 따라감
      }
      p.classList.add('rf-fold');
      if(!p.dataset.rfInit){ p.dataset.rfInit = '1'; p.classList.remove('rf-open'); bar.setAttribute('aria-expanded', 'false'); const m = bar.querySelector('.rf-more'); if(m) m.textContent = '자세히 보기'; }
      bar.hidden = !!p.hidden;
    });
  },
  toggle(id){
    const p = document.getElementById(id), bar = document.querySelector(`.rf-bar[data-for="${id}"]`); if(!p || !bar) return;
    const open = !p.classList.contains('rf-open'); p.classList.toggle('rf-open', open);
    bar.setAttribute('aria-expanded', open ? 'true' : 'false'); const m = bar.querySelector('.rf-more'); if(m) m.textContent = open ? '접기' : '자세히 보기';
    if(open) try{ Activity.log('result_unfold', { part: id }); }catch(_){}
  },
  reset(){ this.ITEMS.forEach(([id])=>{ const p = document.getElementById(id); if(p){ delete p.dataset.rfInit; p.classList.remove('rf-open'); } }); },
};
try{ const _rnp26c = renderNonverbalPanel; renderNonverbalPanel = function(){ const r = _rnp26c.apply(this, arguments); try{ ResultFold.apply(); }catch(_){} return r; }; }catch(_){}
/* 2026-11-02q 결과: 기업 맞춤 면접이면 '인재상과 내 답변', 면접 준비 창에서 면접관을 골랐으면 '면접관 종합 의견'
   AI 채점이 연결되기 전에는 답변 점수·체크리스트로 정리한 기본 의견이고, 인재상은 행동과 결과가 둘 다 있어야 '잘 드러남' */
const CoResult = {
  verdict(text){
    const t = String(text || '');
    if(!t.trim()) return ['no','답변 없음'];
    const act = /(제가|저는|직접)/.test(t) && /(만들|정리|분석|제안|설득|바꾸|줄이|시도|진행했|맡았|맡아|찾아|모았|홍보|정했|공개했|해결|개선|기획|운영|설계)/.test(t);
    const res = /\d/.test(t) && /(결과|모았|늘|줄|달성|향상|개선|완료|받았|%|명|건)/.test(t);
    return act && res ? ['ok','잘 드러남'] : (act || res) ? ['mid','일부 드러남'] : ['no','드러나지 않음'];
  },
  html(item, text){
    if(!item || !item.co) return '';
    const v = this.verdict(text);
    return `<div class="q-co"><b>이 질문이 확인한 인재상</b> · ${escapeHtml(CompanyCard.flat(item.co.lk))}<span class="co-vd ${v[0]}">${v[1]}</span><p>평가포인트 · ${escapeHtml(item.co.ev)}</p></div>`;
  },
  render(){
    const box = document.getElementById('co-result'); if(!box) return;
    const p = CompanyData.active(), ppl = (typeof IvPanel !== 'undefined') ? IvPanel.people() : [];
    if(!p && !ppl.length){ box.hidden = true; box.innerHTML = ''; return; }
    const qs = state.interviewQuestions || [], texts = state.answerTexts || [], n = state.currentQ || qs.length;
    const items = qs.slice(0, n).map((x,i)=>({ x, i, a: texts[i] || '' }));
    const coItems = items.filter(o=>o.x.co && !o.x.followup);
    const sum = state.lastReport || { avg:{} }, avg = sum.avg || {};
    const weak = (typeof weakResultItems === 'function') ? weakResultItems() : [];
    const nums = items.filter(o=>!o.x.followup && /\d/.test(o.a)).length;
    const cliche = items.filter(o=>/(최선을 다하|열심히 하|열심히 배우)/.test(o.a)).length;
    const okCo = coItems.filter(o=>this.verdict(o.a)[0] === 'ok').length;
    const name = p ? p.talent.name : '';
    let html = '';
    if(p){
      const asked = new Set(coItems.map(o=>o.x.co.seq));
      const left = (p.questions || []).filter(q=>!asked.has(q.seq));
      this._left = left;
      html += `<h3>${escapeHtml(name)} 인재상과 내 답변</h3>
        ${coItems.length ? coItems.map(o=>{ const v = this.verdict(o.a); return `<div class="co-tal"><span class="cc-kw">${escapeHtml(CompanyCard.flat(o.x.co.lk).slice(0, 28))}</span><span class="co-vd ${v[0]}">${v[1]}</span><span class="co-muted">Q${o.i+1} · ${escapeHtml(o.x.co.ev)}</span></div>`; }).join('') : '<p class="co-muted">이번 면접에는 기업 맞춤 질문에 답한 기록이 없어요.</p>'}
        ${left.length ? `<p class="co-muted">이번 면접에서 확인하지 않은 인재상 · ${escapeHtml([...new Set(left.map(q=>CompanyCard.flat(q.linked_talent)))].slice(0,4).join(', '))}</p>` : ''}
        <p class="co-muted">행동과 결과가 둘 다 있으면 '잘 드러남', 하나만 있으면 '일부 드러남'으로 봐요. 인재상 키워드를 말했다는 것만으로는 인정하지 않아요.</p>
        ${left.length ? `<div><button type="button" class="btn btn-solid btn-sm" onclick="CoResult.practiceLeft()">${escapeHtml(name)} 남은 예상 질문 ${left.length}개로 연습</button></div>` : ''}`;
    }
    if(ppl.length){
      const op = id => ({
        hr: (avg.attitude == null || avg.attitude >= 80 ? '답변 태도는 안정적이었어요.' : '"~습니다"로 맺고 군말을 줄이면 더 단정해 보여요.') + (weak[0] ? ` '${weak[0].q.slice(0, 24)}…' 답변은 마음가짐보다 실제 행동으로 바꿔 보세요.` : ''),
        lead: avg.detail == null ? '경험 질문에서는 팀이 한 일과 내가 한 일을 나눠 말해 주세요.' : avg.detail >= 70 ? '경험 답변에서 내가 한 행동이 잘 보였어요. 결과 숫자까지 붙인 답이 좋았어요.' : "경험 답변에서 '내가 한 행동'이 흐려요. 팀이 한 일과 내가 한 일을 나눠 말해 주세요.",
        exec: name ? `왜 ${name}인지가 더 분명해야 해요. 인재상 중 하나를 골라 내 경험과 이어서 지원 이유를 말해 보세요.` : '지원 분야를 고른 이유와 장기 목표를 첫 문장에 분명하게 말해 주세요.',
        senior: weak.length ? `처음치고 흐름이 좋아요. 점수가 낮았던 ${weak.length}문항만 다시 답해 보면 훨씬 단단해져요.` : '전체적으로 흐름이 좋아요. 같은 내용을 조금 더 짧고 또렷하게 말해 보세요.',
        press: cliche ? `"최선을 다한다", "열심히 하겠다"는 말이 ${cliche}번 나왔어요. 그 말을 증명할 경험이 없으면 면접관은 믿지 않아요.` : '막연한 다짐 대신 경험으로 답한 점은 좋았어요. 다만 결과를 더 단정하게 말해 주세요.',
        data: `숫자가 들어간 답은 ${nums}개였어요. 결과를 말할 때 전·후 비교 숫자를 붙여 주세요.`,
        value: name ? `기업 맞춤 질문 ${coItems.length}개 중 인재상이 잘 드러난 답은 ${okCo}개예요. 키워드를 말하기보다 그 키워드가 보이는 행동을 말해 주세요.` : '지원하는 곳의 인재상을 하나 정해 두고, 그 가치가 드러난 경험으로 답해 보세요.',
        logic: avg.structure == null || avg.structure >= 75 ? '결론부터 말하는 구조가 좋았어요. 판단 근거를 한 문장씩 더하면 더 설득력 있어요.' : '결론이 뒤에 나오는 답이 있었어요. 첫 문장에 결론, 이어서 이유와 근거 순서로 말해 주세요.',
        quiet: avg.length == null || avg.length >= 70 ? '반응이 없어도 답변 길이가 크게 흔들리지 않았어요.' : '짧게 끝난 답이 있었어요. 면접관 반응이 없어도 준비한 내용을 끝까지 말해 보세요.',
        ethics: '원칙을 묻는 질문에서는 "규정 확인 → 보고 → 사후 점검" 순서로 말하면 공정성이 잘 드러나요.',
      }[id] || '');
      html += `<h3>면접관 종합 의견</h3><div class="co-ops">${ppl.map(x=>`<div class="co-op"><span class="av" style="background:${x.c}">${escapeHtml(StartFlow.ini(x))}</span><div><b>${escapeHtml(x.n)}</b><p>${escapeHtml(op(x.id))}</p></div></div>`).join('')}</div>
        <p class="co-muted">답변 점수와 체크리스트로 정리한 의견이에요. AI 면접관이 연결되면 면접 전체 답변을 읽고 고른 면접관의 시선으로 다시 써 줘요.</p>`;
    }
    if(p) html += CompanyCard.html(p, true);
    box.innerHTML = html; box.hidden = false;
  },
  practiceLeft(){
    const left = this._left || []; if(!left.length) return;
    const p = CompanyData.active();
    state.recoQuestions = left.map(q=>({ q: q.question, ref: null, hint: q.eval_point || '', diff: '중', co: p ? { id: p.talent.id, name: p.talent.name, seq: q.seq, lk: q.linked_talent || '', ev: q.eval_point || '' } : null }));
    startRecommendedReview();
  },
};
function renderResultFocus(){
  const box = document.getElementById('result-focus'); if(!box) return;
  const sum = state.lastReport;
  if(!sum || !sum.count){ box.hidden = true; return; }
  const fixes = (sum.improvements || []).slice(0, 3);
  const weak = weakResultItems();
  const li = fixes.length ? fixes.map((x,k)=>`<li><span class="rf-no">${k+1}</span><span>${escapeHtml(x)}</span></li>`).join('')
    : `<li><span class="rf-no">✓</span><span>크게 보완할 점이 없어요. 같은 질문을 더 짧고 또렷하게 말하는 연습으로 완성도를 올려 보세요.</span></li>`;
  const wk = weak.length ? `<div class="rf-weak"><b>점수가 낮았던 문항</b>${weak.map(x=>`<button type="button" class="rf-q" onclick="openResultCard(${x.i})"><span class="q-grade ${x.grade.replace('+','p')}">${x.grade}</span><span class="rf-qt">${x.followup?'<em>꼬리질문</em> ':''}${escapeHtml(x.q)}</span><span class="rf-qs">${x.total}점</span></button>`).join('')}</div>` : '';
  box.innerHTML = `
    <div class="rf-head"><h2>오늘 이것만 챙기세요</h2></div>
    <ol class="rf-list">${li}</ol>
    ${wk}
    <div class="rf-actions">
      ${weak.length ? `<button type="button" class="btn btn-solid" onclick="startWeakReview()">약한 문항 ${weak.length}개 다시 답해 보기</button>` : ''}
      ${(state.recoQuestions && state.recoQuestions.length) ? `<button type="button" class="btn btn-outline" onclick="startRecommendedReview()">추천 새 질문으로 연습</button>` : ''}
    </div>
    <details class="rf-guide"><summary>점수는 이렇게 매겨요</summary>
      <ul>
        <li><b>문항 점수</b>는 내용·구조·구체성·분량·태도·언어·전달력을 질문 유형(자기소개·지식·상황 대처 등)에 맞춰 합친 점수예요.</li>
        <li><b>종합 점수</b>는 꼬리질문까지 포함한 모든 답변 점수의 평균이에요. 그래서 잘한 문항(A)이 있어도 짧거나 빠진 답이 있으면 종합은 낮아질 수 있어요.</li>
        <li><b>등급</b> A+ 90점 이상 · A 80 · B+ 70 · B 60 · C 50 · D 50점 미만</li>
        <li>음성 인식 받아쓰기라 띄어쓰기·맞춤법은 감점하지 않아요. 점수는 참고용이고, 실제 면접에서는 내 경험과 생각을 진솔하게 전하는 것이 가장 중요해요.</li>
      </ul>
    </details>`;
  box.hidden = false;
}
function renderResultSummary(){
  const el = document.getElementById('result-summary-line');
  const avg = state.lastAverageScore || 0;
  const rp = state.lastReport;
  const grade = state.aeReport ? (state.aeReport.overall || state.aeReport.grade) : rp && rp.count ? rp.grade : Rubric.grade(avg);
  let text, low=false;
  // 2026-11-10 A~E 채점이면 문장도 등급(우수·양호·보완 필요·재연습)과 같은 기준으로 고름 (예전에는 50점 기준이라 54점이 '재연습'인데 '보완 필요' 문장이 나왔음)
  const band = state.aeReport ? ({ '우수':85, '양호':70, '보완 필요':50 }[grade] ?? 0) : avg;
  if(!state.aeReport && rp && !rp.count){ el.textContent = '채점할 답변이 없어요 — 받아 적은 답변이 없어 점수를 매기지 않았어요. 마이크를 확인하고 다시 연습해 보세요.'; el.classList.add('low'); return; }   // 2026-12-09 X 위 등급은 '–'인데 이 줄만 "종합 D (0점)"이던 것 (지난 기록을 다시 열어도 같게)
  if(band >= 85){ text = `종합 ${grade} (${avg}점) — 내용과 구조가 모두 안정적이에요. 이 정도면 실전에서도 자신 있게 답하실 수 있겠어요.`; }
  else if(band >= 70){ text = `종합 ${grade} (${avg}점) — 전반적으로 잘 정리된 답변이에요. 아래 "보완할 점"의 한두 가지만 챙기면 더 좋아질 거예요.`; }
  else if(band >= 50){ text = `종합 ${grade} (${avg}점) — 답변 방향은 맞지만 빠진 요소가 있어요. ` + (state.aeReport ? '아래 종합 리포트의 가장 약한 항목과 문항별 "고칠 점"을 확인해 보세요.' : '문항별 "빠진 내용"과 체크리스트를 확인해 보세요.'); low = true; }
  else { text = `종합 ${grade} (${avg}점) — 핵심 내용과 구조를 더 보강해야 해요. 모범답안 요지를 읽고 추천 질문으로 다시 연습해 보세요.`; low = true; }
  el.textContent = text;
  el.classList.toggle('low', low);
}
function toggleAllResultCards(){
  const groups = [...document.querySelectorAll('#result-bars .q-result-group')];
  const anyClosed = groups.some(g=>!g.classList.contains('open'));
  groups.forEach(g=>{ g.classList.toggle('open', anyClosed); const b=g.querySelector('.q-head'); if(b) b.setAttribute('aria-expanded', anyClosed?'true':'false'); });
  const btn = document.getElementById('q-toggle-all'); if(btn) btn.textContent = anyClosed ? '모두 접기' : '모두 펼치기';
}
/* 2026-11-12 시안 20·21·22 결과 화면: 분석 중(rv-proc) → 결과 요약(rv-sum) → 질문별 답변 분석(rv-q)
   점수·등급·A~E는 기존 계산 결과(renderResult* 가 그린 값, answerFeedback)를 그대로 읽어서 보여 줌. 새 숫자는 만들지 않음 */
const ResultView = {
  mode: 'sum', qi: 0, busy: false,
  scr(){ return document.getElementById('screen-result'); },
  aiOn(){ return !!(typeof AI_GRADING_ENABLED !== 'undefined' && AI_GRADING_ENABLED && typeof AiSwitch !== 'undefined' && AiSwitch.on('ai_grading')); },
  /** AI 분석을 마치지 못한 답변 (답이 있는데 AI 채점 결과가 없는 문항) */
  failed(){ if(!this.aiOn() || state.histView || aiGradingDown || !AiQuota.canUse()) return [];   /* 2026-12-02 키 없음·승인 전·이번 면접 횟수 한도는 다시 해도 안 되므로 '다시 시도' 없이 기본 채점 결과로 */ const n = state.currentQ || 0, out = [];
    for(let i = 0; i < n; i++){ const t = String((state.answerTexts || [])[i] || '').trim(); const a = (state.answerFeedback || [])[i]; if(t && !(a && a.ai)) out.push(i); }
    return out; },
  show(mode, qi){ const pm = this.mode, pq = this.qi; if(mode === 'sum') this.hist = []; else if(!this._back && pm && pm !== mode && pm !== 'proc' && pm !== 'fail'){ this.hist = this.hist || []; this.hist.push({ m: pm, q: pq }); if(this.hist.length > 12) this.hist.shift(); } this._back = false;   // 2026-11-13e 지나온 결과 화면 기억
    this.mode = mode; if(qi != null) this.qi = qi; const sc = this.scr(); if(!sc) return; sc.dataset.rv = mode;
    if(mode !== 'dv') this.dvStop(); if(mode !== 'rt') this.rtMicStop();
    if(mode === 'sum') this.renderSum(); else if(mode === 'q') this.renderQ(this.qi); else if(mode === 'ae') this.renderAe(this.qi); else if(mode === 'rw') this.renderRw(this.qi); else if(mode === 'dv') this.renderDv(this.qi); else if(mode === 'rt') this.renderRt(this.qi); else if(mode === 'cmp') this.renderCmp(this.qi);
    try{ window.scrollTo(0, 0); }catch(_){} },
  /** [이전으로]·휴대폰 뒤로: 들어온 결과 화면으로 (기억이 없으면 기본 화면) */
  back(def){ const h = (this.hist || []).pop(); this._back = true; if(h) this.show(h.m, h.q); else this.show(def || 'sum', def === 'sum' ? undefined : this.qi); },
  refresh(){ if(this.mode === 'sum') this.renderSum(); else if(this.mode === 'q') this.renderQ(this.qi); else if(this.mode === 'ae') this.renderAe(this.qi); else if(this.mode === 'dv') this.renderDv(this.qi); },
  /* ── 20 분석 중 ── */
  procStart(list){ const total = list.length; let done = 0; this.mode = 'proc'; const sc = this.scr(); if(sc) sc.dataset.rv = 'proc';
    this.paintProc(0, total);
    list.forEach(pr=>Promise.resolve(pr).finally(()=>{ done++; if(this.mode === 'proc') this.paintProc(done, total); }));
    showScreen('screen-result'); },
  paintProc(done, total){ const box = document.getElementById('rv-proc'); if(!box) return; const pct = total ? Math.round(done / total * 100) : 100;
    box.innerHTML = `<div class="rv-head"><h1 class="rv-h">답변을 정리하고 있어요</h1><p class="rv-lead">면접 기준(A~E)으로 답변마다 채점하고, 피드백을 질문과 연결하고 있어요.</p></div>
      <div class="rv-proc-box"><p class="rv-proc-t">${done < total ? `답변과 피드백을 연결하는 중 · ${done} / ${total}` : '결과를 화면에 정리하는 중'}</p>
        <div class="rv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${Math.max(4, pct)}%"></i></div>
        <p class="rv-note">오래 걸려도 답변 기록은 그대로 남아 있고, 결과는 '나의 기록'에서 다시 볼 수 있어요.</p></div>`; },
  /** 분석 실패 (common-states: analysis) */
  procFail(){ const L = this.failed(), box = document.getElementById('rv-proc'); if(!box) return; this.mode = 'fail'; this.scr().dataset.rv = 'proc';
    box.innerHTML = `<div class="rv-head"><h1 class="rv-h">결과를 아직 정리하지 못했어요</h1><p class="rv-lead">답변 기록은 보존하고 같은 작업을 다시 시도할 수 있어요.</p></div>
      <div class="rv-proc-box rv-fail"><p class="rv-proc-t">답변 ${L.length}개의 AI 분석을 마치지 못했어요</p>
        <p class="rv-note">인터넷이 잠시 불안정했거나 분석 서버가 늦게 답했을 수 있어요. 답변은 ${state.demoResult ? '화면에 그대로 있어요 (시연용 샘플은 저장하지 않아요)' : '면접 기록에 저장돼요'}. 지금 결과를 보면 이 답변들은 기본 채점으로 보여요.</p>
        <div class="rv-acts"><button type="button" class="btn btn-solid" onclick="ResultView.retry()">분석 다시 시도</button><button type="button" class="btn btn-outline" onclick="ResultView.show('sum')">지금 결과 보기</button></div></div>`;
    try{ window.scrollTo(0, 0); }catch(_){} },
  /** 분석 다시 시도: 실패한 답변만 같은 채점 함수로 다시 → 화면 다시 그림 → 저장된 기록의 그 문항만 고침 (답변 글은 바꾸지 않음) */
  async retry(){ if(this.busy) return; const L = this.failed(); if(!L.length){ this.show('sum'); return; }
    this.busy = true; let done = 0; const ok = [];
    this.mode = 'proc'; this.scr().dataset.rv = 'proc'; this.paintProc(0, L.length);
    await Promise.allSettled(L.map(async i=>{
      try{ const item = state.interviewQuestions[i], text = String(state.answerTexts[i] || ''), prevA = state.answerFeedback[i] || {};
        const ai = await gradeAnswerWithAI(item.q, item.ref, text, state.selectedField ? state.selectedField.name : '', { isFollowup: !!item.followup, priorAnswer: item.followup && i > 0 ? (state.answerTexts[i - 1] || '') : null, qbType: AeReport.qtypeAt(state.interviewQuestions, i), qbQid: item.followup ? null : ((item.qb && item.qb.qid) || null) });
        if(ai){ const analysis = analyzeAnswer(text, item.ref); if(item.followup){ analysis.followup = true; analysis.evaluation = item.evaluation || prevA.evaluation || ''; }
          Object.assign(analysis, { score: ai.score, ai:true, aiFeedback: ai.feedback, strengths: ai.strengths, improvements: ai.improvements, rewrite: ai.rewrite, model: ai.model, ae: ai.ae }); if(prevA.fixed) analysis.fixed = true;
          state.answerScores[i] = ai.score; state.answerFeedback[i] = analysis; ok.push(i); }
      }catch(e){ console.warn('[분석 다시 시도]', e); }
      finally{ done++; this.paintProc(done, L.length); } }));
    // 2026-12-09 Z 결과 위쪽(실력 변화 읽기)과 고친 문항 저장을 문항마다 차례로 기다려, 버튼 없는 '분석 중' 화면에 오래(앞 저장 중이면 문항마다 최대 30초 + 서버 30초) 갇히던 것 → 처음 결과 화면처럼 기다리지 않고 바로 결과로, 저장은 뒤에서 차례로 (그사이 새 면접을 시작했으면 멈춤)
    if(ok.length){ try{ renderResultBars(); renderResultSummary(); renderResultFocus(); CoResult.render(); Inbody.renderResult(); ResultFold.apply(); Promise.resolve(renderResultTop()).then(()=>{ try{ if(ResultView.mode === 'sum') ResultView.renderSum(); }catch(_){} }); renderResultDelivery(); PracticeKit.renderNext(); }catch(e){ console.warn(e); }
      const st0 = state.startTime; (async ()=>{ for(const i of ok){ if(state.startTime !== st0) break; try{ await PracticeKit.saveFix(i); }catch(e){ console.warn('[다시 분석 저장]', e); } } })();
      try{ Activity.log('result_regrade', { n: ok.length, of: L.length }); }catch(_){} }
    this.busy = false;
    if(this.failed().length) this.procFail(); else { this.show('sum'); showToast('분석을 마쳤어요.', 'ok'); } },
  /* ── 공통 ── */
  key(i){ try{ const o = PracticeKit.resultItem(i); return o ? PracticeKit.reg(o) : ''; }catch(_){ return ''; } },
  txt(id){ const e = document.getElementById(id); return e ? String(e.textContent || '').trim() : ''; },
  rec(){ try{ return (typeof Imv !== 'undefined' && Imv.rec && Imv.rec.startTime === state.startTime) ? Imv.rec : null; }catch(_){ return null; } },
  hasSelfCam(){ if(state.histView) return false; try{ const n = state.currentQ || 0; for(let i = 0; i < n; i++) if(SelfCam.has && SelfCam.has(i)) return true; }catch(_){} return false; },   // 2026-12-09 지난 기록을 볼 때 방금 면접의 녹화 영상·표정 값이 섞이던 것 → 지난 기록이면 이번 면접 영상(SelfCam)을 쓰지 않음 (dvMedia·dvItems도)
  /** 접어 둔 자세한 결과를 펼치고 그 칸으로 */
  goAll(id){ this.show('sum'); const d = document.getElementById('rv-all'); if(d) d.open = true;
    setTimeout(()=>{ let el = id ? document.getElementById(id) : d; if(el && el.hidden) el = d;
      if(id && el && el.classList && el.classList.contains('rf-fold') && !el.classList.contains('rf-open')){ try{ ResultFold.toggle(id); }catch(_){} const bar = document.querySelector(`.rf-bar[data-for="${id}"]`); if(bar) el = bar; }
      if(el) el.scrollIntoView({ block:'start', behavior:'smooth' }); }, 60); },
  goDelivery(){ const v = document.getElementById('imv-review'); if(v){ this.goAll('imv-review'); return; } const r = document.getElementById('r4-delivery'); this.goAll(r && !r.hidden ? 'r4-delivery' : 'result-bars'); },
  goQAll(i){ this.goAll('result-bars'); setTimeout(()=>{ try{ PracticeKit.showQ(i); }catch(_){} }, 120); },
  fixText(i){ this.goQAll(i); setTimeout(()=>{ try{ PracticeKit.editAnswer(i); }catch(_){} }, 600); },
  /** 문항 등급·점수 (문항별 평가 목록과 같은 값) */
  qScore(i){ const a = (state.answerFeedback || [])[i], rb = a && a.rubric, ae = a && a.ae, t = String((state.answerTexts || [])[i] || '').trim();
    if(ae) return { g: ae.grade, s: AeReport.num(ae.total) + '점', type: ae.qtype || '', by: 'A~E 기준' };
    if(rb && !rb.empty) return { g: rb.grade, s: rb.total + '점', type: rb.typeLabel || '', by: a && a.ai ? 'AI 채점' : '기본 채점' };
    return { g: '–', s: t ? ((state.answerScores || [])[i] != null ? state.answerScores[i] + '점' : '') : '답변 없음', type: '', by: '' }; },
  /** 문항에서 가장 약한 항목의 팁 (결과 맨 위 '고칠 한 가지'와 같은 규칙) */
  qTip(i){ const a = (state.answerFeedback || [])[i], rb = a && a.rubric; if(!rb || rb.empty || !rb.axes) return null;
    const keys = ['content','structure','detail','length','attitude'].concat(rb.axes.delivery && rb.axes.delivery.measured ? ['delivery'] : []);
    let ax = keys[0]; keys.forEach(k=>{ if(rb.axes[k] && rb.axes[ax] && rb.axes[k].score < rb.axes[ax].score) ax = k; });
    const L = rb.axes.length; const tk = ax === 'length' ? ((L && L.range && L.chars > L.range[1]) ? 'lengthL' : 'lengthS') : ax;
    return Object.assign({ ax, total: rb.total }, PracticeKit.NEXT_TIP[tk] || {}); },
  goodLine(){ const n = state.currentQ || 0; let best = null;
    for(let i = 0; i < n; i++){ const a = (state.answerFeedback || [])[i], rb = a && a.rubric; if(!rb || rb.empty) continue; if(!best || rb.total > best.rb.total) best = { i, a, rb }; }
    if(!best) return '';
    const s = (best.a.strengths || []).filter(Boolean)[0]; if(s) return s;
    const keys = ['content','structure','detail','length','attitude']; let ax = keys[0]; keys.forEach(k=>{ if(best.rb.axes[k] && best.rb.axes[k].score > best.rb.axes[ax].score) ax = k; });
    return `질문 ${best.i + 1}에서 '${Rubric.AXIS_LABELS[ax]}' 점수가 가장 높았어요.`; },
  /* ── 지난 면접 다시 보기: 저장된 기록(질문·답변·점수·A~E·전달력 요약)으로 같은 화면을 그림. 다시 채점하지 않음 ── */
  async openRecord(id, fromList){
    const u = state.currentUser; if(!u || u.isAdmin) return false;
    if(state.saveInFlight || (state.savePayload && !state.saveDone)) return false;   // 막 끝난 결과를 아직 저장하는 중이면 그 화면을 지키려고 예전 창
    // 2026-12-08 지난 기록을 누르면 몇 초 동안 아무 표시가 없어 다시 누르게 되고, 다른 기록을 또 누르면 먼저 누른 것이 늦게 와서 덮어쓰던 것 — 0.5초 넘으면 "여는 중" 알림, 마지막에 누른 것만, 그사이 다른 화면으로 가면 열지 않음
    const seq = this._orSeq = (this._orSeq || 0) + 1, scr0 = (document.querySelector('.screen.active') || {}).id, tm = setTimeout(()=>{ if(seq === this._orSeq) showToast('기록을 여는 중이에요…'); }, 500);
    const stale = ()=>seq !== this._orSeq || (document.querySelector('.screen.active') || {}).id !== scr0 || !state.currentUser || state.currentUser.id !== u.id;
    let rr, ar; try{ [rr, ar] = await Promise.all([sb.from('interview_records').select('*').eq('id', id).maybeSingle(), sb.from('interview_answers').select('*').eq('record_id', id).order('question_index', { ascending:true })]); }finally{ clearTimeout(tm); }
    if(stale()) return true;
    const rec = rr && !rr.error ? rr.data : null, ans = ar && !ar.error ? (ar.data || []) : [];
    if(!rec || rec.user_id !== u.id || !ans.length) return false;
    try{ await Promise.race([AeReport.load(), new Promise(r=>setTimeout(r, 3000))]); }catch(_){}
    if(stale()) return true;
    const KEY = Object.fromEntries(Object.entries(Rubric.AXIS_LABELS).map(([k, v])=>[v, k]));
    const VOL = { '고름':'처음부터 끝까지 비슷한 크기로 말했어요.', '끝부분이 작아짐':'답변 끝부분이 처음보다 작아졌어요. 마지막 문장까지 또렷하게 맺어 보세요.', '작게 들어옴':'소리가 아주 작게 들어온 시간이 많았어요. 마이크에 조금 더 가까이 말해 보세요.', '작고 끝이 작아짐':'소리가 작게 들어오고 끝부분이 더 작아졌어요. 한 톤 크게, 마지막까지 또렷하게 말해 보세요.' };
    const parse = a=>{ const fb = String(a.feedback || ''), cut = fb.indexOf('\n['), body = (cut >= 0 ? fb.slice(0, cut) : fb).trim();
      let ae = null; try{ ae = AeReport.fromTag(fb); if(ae){ const w = (AeReport.ref.weights || {})[ae.qtype]; ae.weights = w || null; ae.reasons = null; ae.check = []; } }catch(_){}
      const ax = axesFromFeedback(fb) || {}, g = (fb.match(/\[리포트 ([^·\]]+)·/) || [])[1];
      const keys = ['content','structure','detail','length','attitude'], has = keys.some(k=>ax[Rubric.AXIS_LABELS[k]] != null);
      const rubric = has ? { empty:false, total: a.score != null ? a.score : 0, grade: (g || '').trim() || (ae ? ae.grade : ''), axes: Object.assign(Object.fromEntries(keys.map(k=>[k, { score: ax[Rubric.AXIS_LABELS[k]] != null ? ax[Rubric.AXIS_LABELS[k]] : null }])), { delivery:{ measured:false, score:null } }) } : { empty:true };
      const good = (body.match(/잘한 점[^:：\n]*[:：]\s*([^\n]+)/) || [])[1], fix = (body.match(/고칠 점\s*\n?\s*1\.\s*([^\n]+)/) || [])[1];
      return { ai: !!ae, aiFeedback: body, ae, rubric, strengths: good ? [good.replace(/\s*\([A-E][^)]*\)\s*$/, '').trim()] : [], improvements: fix ? [fix.replace(/\s*\([A-E][^)]*\)\s*$/, '').trim()] : [], rewrite: '', hist: true }; };
    const delv = a=>{ const fb = String(a.feedback || ''), m = fb.match(/\[전달력 (\d+)점\]\s*([^\n]*)/); if(!m) return { measured:false, summary:'이 답변은 전달력을 저장하지 않았어요.' };
      const sm = m[2] || '', x = sm.match(/말하기 속도 (\d+)자\/분\(([^)]+)\) · 군말 ([^·]+?) · 답변 (\d+)초\(([^)]+)\) · 머뭇거림 ([^·]+?)(?: · 음량 (.+))?$/);
      if(!x) return { measured:true, score:+m[1], summary: sm, notes:[sm], rate:null };
      const hes = parseFloat(x[6]); return { measured:true, score:+m[1], summary: sm, notes:[], rate:+x[1], rateLabel:x[2], fillerLabel:x[3].trim(), fillers: /없음/.test(x[3]) ? 0 : (parseInt(x[3], 10) || 0), durSec:+x[4], timeLabel:x[5], hesLabel:x[6].trim(), hesSec: isNaN(hes) ? null : hes,
        vol: x[7] ? { label: x[7].trim(), note: VOL[x[7].trim()] || '', endDrop: 0 } : null }; };
    try{ document.getElementById('modal-record').classList.remove('active'); }catch(_){}
    const f = FIELDS.find(x=>x.id === rec.field_id);
    state.histView = { id: rec.id, fromList: !!fromList, at: rec.created_at };
    state.demoResult = false; state.interviewMode = rec.mode === 'classic' ? 'classic' : 'dialog'; state.dialogRealSet = false; state.trialMode = false;
    state.selectedField = f || { id: rec.field_id || 'review', name: rec.field_name || '모의면접' };
    state.interviewQuestions = ans.map(a=>({ q: a.question_text || '', followup: a.kind === 'followup', ref: null }));
    state.answerTexts = ans.map(a=>a.answer_text || ''); state.answerScores = ans.map(a=>a.score);
    state.answerFeedback = ans.map(parse); state.answerDelivery = ans.map(delv);
    const nv = rec.nonverbal && Array.isArray(rec.nonverbal.items) ? rec.nonverbal.items : [];
    state.answerFace = ans.map((a, i)=>{ const it = nv.find(x=>x.i === (a.question_index != null ? a.question_index : i)); return it && (it.facePct || 0) >= 20 ? Object.assign({ frames: 9 }, it) : null; });   // 얼굴이 거의 안 잡힌 답변은 '측정 안 됨'
    state.nonverbal = nvScore(rec.nonverbal) != null ? rec.nonverbal : null;   // 2026-11-19 얼굴이 안 잡힌 기록은 '측정 안 됨'. '전달 방식'의 표정·시선 줄이 마지막으로 본 면접 값이 아니라 이 기록 값을 쓰게
    state.currentQ = ans.length; state.questionCount = ans.length; state.startTime = new Date(rec.created_at).getTime(); state.flowCtx = null;
    state.recoQuestions = [];   // 2026-12-09 지난 기록 메뉴 '다음 추천 연습'이 방금 면접의 추천 질문으로 열리던 것 → 지난 기록에는 추천 질문이 없음(같은 메뉴는 '다시 연습'으로)
    state.lastAverageScore = rec.score || 0; state.savedRecordId = rec.id; state.saveDone = true; state.savePayload = null; state.pendingGrades = [];
    const d = new Date(rec.created_at), title = rec.company_name ? `${rec.company_name} 맞춤 면접 결과` : rec.purpose === 'major' || rec.purpose === 'review' ? `${recKindName(rec)} 면접 결과` : `${rec.field_name || '모의면접'} 결과`;
    const set = (k, v)=>{ const e = document.getElementById(k); if(e) e.textContent = v; };
    set('result-title', title); set('rs-time', rec.duration_label ? durText(rec.duration_label) : ''); set('rs-grade', state.answerFeedback.some(a=>a.ae) ? AeReport.grade(rec.score || 0) : Rubric.grade(rec.score || 0)); set('rs-content', (rec.score || 0) + '점');
    this.histDate = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    const sc = this.scr(); if(sc) sc.dataset.hist = '1';
    this.rts = {}; this.rtDraft = {}; this.drafts = {}; this._rwP = {};
    showScreen('screen-result'); this.show('sum');
    try{ Activity.log('record_view_new', { id: rec.id }); }catch(_){}
    return true; },
  histOff(){ state.histView = null; const sc = this.scr(); if(sc) delete sc.dataset.hist; },
  /* ── 21 결과 요약 ── */
  renderSum(){
    const box = document.getElementById('rv-sum'); if(!box) return;
    const p = (()=>{ try{ return PracticeKit.pickNext(); }catch(_){ return null; } })();
    const n = state.currentQ || 0, fails = this.failed();
    const grade = this.txt('rs-grade'), score = this.txt('rs-content');
    const meta = [state.histView ? '지난 면접 · ' + (this.histDate || '') : '', this.txt('result-title'), n ? n + '문항' : '', this.txt('rs-time'), state.demoResult ? '시연용 샘플 · 저장 안 함' : ''].filter(Boolean).join(' · ');
    const allGood = p && p.rb.total >= 85;
    const kick = !p ? '이번 면접 결과예요' : allGood ? '이번 면접, 잘 해냈어요. 한 가지만 더 다듬어요' : '이번 면접, 한 가지만 더 좋아져요';
    const kick2 = state.histView ? kick.replace(/^이번 면접/, '이 면접') : kick;
    const head = p ? p.tip.t : (n ? '답이 짧아 고칠 점을 고르지 못했어요' : '기록된 답변이 없어요');
    const good = this.goodLine();
    const fixAlt = p ? (()=>{ try{ const lab = p.ax && Rubric.AXIS_LABELS[p.ax], ax = p.rb && p.rb.axes && p.rb.axes[p.ax]; return lab ? `질문 ${p.i + 1}에서 '${lab}' 점수가 가장 낮았어요${ax && ax.score != null ? ` (${ax.score}점)` : ''}.` : ''; }catch(_){ return ''; } })() : '';   // 2026-11-13e '이렇게 해 보세요' 문장을 되풀이하지 않게
    const fix = p ? (p.why || fixAlt) : (n ? '답변을 조금 더 길게 말하면 질문별 피드백을 받을 수 있어요.' : '');
    const k = p ? this.key(p.i) : '';
    const canRw = p && String((state.answerTexts || [])[p.i] || '').trim().length >= 5 && PracticeKit.uid();
    const rec = this.rec(), vid = !!(rec && rec.url), cam = this.hasSelfCam();
    const recTxt = state.histView ? '지난 면접은 녹화 영상을 서버에 저장하지 않아 다시 볼 수 없어요. 그때 잰 말 빠르기·군말·답변 시간은 볼 수 있어요.' : vid ? '면접 녹화 영상과 답변 내용을 함께 확인해요. 실제로 녹화·분석된 항목만 보여 줘요.'
      : cam ? '답변할 때 녹화된 내 모습과 말하기 방식을 확인해요. 실제로 녹화·분석된 항목만 보여 줘요.'
      : (state.recPref === false ? "이번 면접은 '내 모습 녹화하기'를 꺼서 영상이 없어요." : '이번 면접은 녹화 영상이 없어요 (카메라를 끄거나 녹화를 지원하지 않는 브라우저).') + ' 말 빠르기·군말·답변 시간은 볼 수 있어요.';
    box.innerHTML = `${fails.length ? `<div class="rv-warn" role="status"><p><b>답변 ${fails.length}개는 AI 분석을 마치지 못해 기본 채점으로 보여요.</b> 답변 기록은 그대로 있어요.</p><button type="button" class="btn btn-outline" onclick="ResultView.retry()">분석 다시 시도</button></div>` : ''}
      <div class="rv-save" data-slot="save"></div>
      <div class="rv-head"><p class="rv-kick">${escapeHtml(kick2)}</p><p class="rv-meta">${escapeHtml(meta)}</p></div>
      <div class="rv-2col">
        <div class="rv-main">
          <h1 class="rv-big">${escapeHtml(head).replace(/(\S+~\S+)/g, '<span class="nw">$1</span>')}</h1>
          ${p ? `<p class="rv-ex"><b>이렇게 해 보세요</b> ${escapeHtml(p.tip.ex)}</p>` : ''}
          <ul class="rv-lines">${good ? `<li><b>잘한 점</b> ${escapeHtml(good)}</li>` : ''}${fix ? `<li><b>보완할 점</b> ${escapeHtml(fix)}</li>` : ''}</ul>
          ${grade && grade !== '–' ? `<p class="rv-grade">종합 <b>${escapeHtml(grade)}</b>${typeof state.lastAverageScore === 'number' && isFinite(state.lastAverageScore) ? ` · ${Math.round(state.lastAverageScore)}점` : ''} <span>A~E 평가 항목과 점수 계산은 그대로예요</span></p>` : ''}
          <div class="rv-acts">${p ? `<button type="button" class="btn btn-solid" onclick="ResultView.show('q', ${p.i})">보완할 질문 보기</button><button type="button" class="btn btn-outline" onclick="ResultView.show('rt', ${p.i})">같은 질문 다시 연습</button>` : `<button type="button" class="btn btn-solid" onclick="retryPractice()">다시 연습하기</button>`}</div>
          ${p && ['content','detail'].includes(p.ax) && !state.demoResult ? `<p class="rv-ec">말할 경험이 부족해서 답이 짧아졌나요? <button type="button" onclick="ExpCoach.open({ from:'result' })">경험 정리 도우미로 소재 찾기</button></p>` : ''}
        </div>
        <aside class="rv-panel"><b class="rv-panel-t">내 모습을 돌아볼까요?</b><p>${escapeHtml(recTxt)}</p><button type="button" class="btn btn-outline" onclick="ResultView.show('dv', ${p ? p.i : 0})">${vid || cam ? '영상·전달 방식 보기' : '전달 방식 보기'}</button></aside>
      </div>
      <div class="rv-links">
        <button type="button" class="btn btn-outline" onclick="ResultView.show('q', ${p ? p.i : 0})"${n ? '' : ' disabled'}>모든 질문 분석</button>
        <button type="button" class="btn btn-outline" onclick="openAllHistory()">면접 기록으로</button>
        <button type="button" class="btn btn-outline" onclick="AnswerNote.open()">답변 노트에 정리</button>
        <button type="button" class="btn btn-outline" onclick="ResultView.show('ae', ${p ? p.i : 0})"${n ? '' : ' disabled'}>A~E 점수·비중·근거</button>
        ${canRw ? `<button type="button" class="btn btn-outline" onclick="ResultView.show('rw', ${p.i})">원본과 수정안 비교</button>` : ''}
        <button type="button" class="btn btn-outline rv-fb-m" onclick="openFeedback()">의견·문제 보내기</button>
      </div>
      ${state.histView ? `<div class="rv-histnote"><p>저장된 기록으로 보여 줘요. 영상과 질문의 근거는 저장하지 않아서 이 화면에서는 볼 수 없어요.</p><div class="rv-acts">${state.histView.fromList ? '<button type="button" class="btn btn-outline" onclick="openAllHistory()">기록 목록으로</button>' : ''}<button type="button" class="btn btn-outline" onclick="openRecordDetailOld(${JSON.stringify(String(state.histView.id)).replace(/"/g, '&quot;')}, false)">예전 기록 창으로 보기</button>${state.currentUser && !state.currentUser.isAdmin ? `<button type="button" class="hp-del" onclick="HistoryPage.del(${JSON.stringify(String(state.histView.id)).replace(/"/g, '&quot;')}, true)">이 기록 삭제</button>` : ''}</div></div>` : ''}`;
    const sv = document.getElementById('save-banner'), slot = box.querySelector('[data-slot="save"]'); if(sv && slot) slot.appendChild(sv);
    try{ if(state.histView && state.histView.id && typeof RecordComments !== 'undefined') RecordComments.mountStudent(box, state.histView.id); }catch(_){}   // 2026-12-08 지난 기록이면 선생님이 남긴 한마디 (없거나 표가 없으면 안 보임)
  },
  /* ── 22 질문별 답변 분석 ── */
  basisHtml(i){ const item = state.interviewQuestions[i] || {}; let root = item;
    if(item.followup){ for(let k = i - 1; k >= 0; k--){ const it = state.interviewQuestions[k]; if(it && !it.followup){ root = it; break; } } }
    const parts = [];
    if(item.followup) parts.push(`<p>앞 질문 <b>"${escapeHtml(String(root.q || '').slice(0, 60))}"</b>에 대한 내 답에서 이어진 꼬리질문이에요.</p>`);
    if(root.custom && root.src) parts.push(`<p><b>${root.doc === 'cv' ? '이력서' : '자기소개서'}에서 나온 질문이에요</b></p><blockquote>${escapeHtml(String(root.src).slice(0, 240))}</blockquote>`);
    if(root.co && root.co.name) parts.push(`<p><b>${escapeHtml(root.co.name)}</b> 맞춤 질문이에요. 기관 인재상·면접 자료를 바탕으로 했어요.</p>`);
    if(root.hint) parts.push(`<p><b>질문 의도</b> ${escapeHtml(root.hint)}</p>`);
    const ex = (state.flowCtx && Array.isArray(state.flowCtx.experiences)) ? state.flowCtx.experiences : [];
    if(ex.length) parts.push(`<p><b>이번 면접에 고른 내 경험</b></p><ul>${ex.map(e=>`<li>${escapeHtml(e.text)}</li>`).join('')}</ul><p class="rv-dim">질문마다 어떤 경험을 썼는지는 따로 기록하지 않아요.</p>`);
    if(!parts.length) parts.push(state.histView ? '<p>지난 면접은 질문의 근거(고른 경험·서류)를 따로 저장하지 않아 보여 줄 수 없어요.</p>' : '<p>기본 질문이라 연결된 내 경험이나 서류가 없어요.</p>');
    return parts.join(''); },
  renderQ(i){
    const box = document.getElementById('rv-q'); if(!box) return; const n = state.currentQ || 0; if(!n){ box.innerHTML = ''; return; }
    i = Math.max(0, Math.min(n - 1, i || 0)); this.qi = i;
    const item = state.interviewQuestions[i] || {}, a = (state.answerFeedback || [])[i] || {}, ans = String((state.answerTexts || [])[i] || ''), sc = this.qScore(i), tip = this.qTip(i);
    const pk = (()=>{ try{ return PracticeKit.pickNext(); }catch(_){ return null; } })();
    const title = !ans.trim() ? '이 질문은 답변이 없었어요' : tip && tip.t && (tip.total < 85 || (pk && pk.i === i)) ? tip.t : '이 질문은 잘 답했어요';
    const opts = Array.from({ length: n }, (_, k)=>{ const s2 = this.qScore(k), it = state.interviewQuestions[k] || {}; return `<option value="${k}"${k === i ? ' selected' : ''}>질문 ${k + 1} · ${escapeHtml(it.followup ? '꼬리질문' : (s2.type || '질문'))}${s2.g && s2.g !== '–' ? ` · ${escapeHtml(s2.g)}` : ''}</option>`; }).join('');
    const S = (a.strengths || []).filter(Boolean), I = (a.improvements || []).filter(Boolean);
    const k = this.key(i), canRw = ans.trim().length >= 5 && PracticeKit.uid();
    const rw = String(a.rewrite || '').trim();
    box.innerHTML = `<div class="rv-head rv-head-row"><div><h1 class="rv-h">${escapeHtml(title)}</h1><p class="rv-lead">질문 ${i + 1} / ${n}${sc.type ? ' · ' + escapeHtml(sc.type) : ''}${sc.g && sc.g !== '–' ? ` · ${escapeHtml(sc.g)} ${escapeHtml(sc.s)}` : sc.s ? ' · ' + escapeHtml(sc.s) : ''}${sc.by ? ` <span class="rv-dim">(${escapeHtml(sc.by)})</span>` : ''}</p></div><button type="button" class="btn btn-outline rv-prev" onclick="ResultView.back('sum')">이전으로</button></div>
      <div class="rv-f"><label for="rv-qsel">돌아볼 질문</label><select id="rv-qsel" onchange="ResultView.show('q', +this.value)">${opts}</select></div>
      <div class="rv-2col rv-qgrid">
        <div class="rv-main">
          <h2 class="rv-qt">${item.followup ? '<span class="rv-fu">꼬리질문</span>' : ''}${escapeHtml(item.q || '')}</h2>
          <div class="rv-ans"><span class="rv-ans-l">내 답변${a.fixed ? ' · 받아쓴 말을 고친 답' : ''}</span><p>${ans.trim() ? escapeHtml(ans) : '<span class="rv-dim">기록된 답변이 없어요.</span>'}</p></div>
          ${ans.trim() && !state.histView ? `<button type="button" class="rv-link" onclick="ResultView.fixText(${i})">음성 인식이 잘못 받아 적었나요? 받아쓴 말 고치기</button>` : ''}
          <details class="rv-fold"><summary>질문의 근거가 된 내 경험</summary><div class="rv-fold-in">${this.basisHtml(i)}</div></details>
        </div>
        <div class="rv-side">
          <h3 class="rv-side-t">피드백과 근거</h3>
          ${a.hist && a.aiFeedback ? `<div class="rv-fb"><b>그때 받은 피드백</b><p class="rv-histfb">${escapeHtml(a.aiFeedback)}</p></div>` : ''}
          ${a.hist ? '' : `<div class="rv-fb"><b>좋았던 점</b>${S.length ? `<ul>${S.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul>` : `<p class="rv-dim">${ans.trim() ? '이 답변에서 따로 짚은 잘한 점은 없어요.' : '답변이 없어 평가하지 않았어요.'}</p>`}</div>
          <div class="rv-fb"><b>보완할 점</b>${I.length ? `<ul>${I.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul>` : tip && tip.ex ? `<p>${escapeHtml(tip.ex)}</p>` : '<p class="rv-dim">따로 짚은 보완할 점은 없어요.</p>'}</div>`}
          ${a.hist && tip && tip.ex ? `<div class="rv-fb"><b>다음에 해 볼 것</b><p>${escapeHtml(tip.ex)}</p></div>` : ''}
          ${a.docNotes && a.docNotes.length ? `<div class="rv-fb"><b>서류와 맞춰 보세요</b><p>${a.docNotes.map(escapeHtml).join(' ')}</p></div>` : ''}
          <details class="rv-fold"><summary>바꿔 말하기 예시</summary><div class="rv-fold-in">${rw ? `<p class="rv-dim">${a.ai ? 'AI가' : '채점 규칙으로'} 다듬은 예시예요. 내 원래 답변은 그대로 남아 있어요.</p><p class="rv-rwtxt">${escapeHtml(rw)}</p>` : '<p class="rv-dim">이 답변은 바꿔 말하기 예시가 없어요.</p>'}</div></details>
          <div class="rv-acts">${ans.trim() || item.q ? `<button type="button" class="btn btn-solid" onclick="ResultView.show('rt', ${i})">이 질문 다시 연습</button>` : ''}<button type="button" class="btn btn-outline" onclick="ResultView.show('dv', ${i})">전달 방식 보기</button>${ans.trim().length >= 30 && PracticeKit.uid() && !state.demoResult ? `<button type="button" class="btn btn-outline" onclick="ResultView.toNote(${i})">답변 노트에 담기</button>` : ''}</div>
        </div>
      </div>
      <div class="rv-links">
        <button type="button" class="btn btn-outline" onclick="ResultView.show('ae', ${i})">A~E 점수·비중·근거</button>
        ${canRw ? `<button type="button" class="btn btn-outline" onclick="ResultView.show('rw', ${i})">원본과 수정안 비교</button>` : ''}
        <span class="rv-pg">${i > 0 ? `<button type="button" class="btn btn-outline" onclick="ResultView.show('q', ${i - 1})">이전 질문</button>` : ''}${i < n - 1 ? `<button type="button" class="btn btn-outline" onclick="ResultView.show('q', ${i + 1})">다음 질문</button>` : ''}</span>
      </div>`;
  },
  /* ── 24 같은 질문 다시 연습 (원래 기록은 그대로, 다시 답한 내용은 answer_retries에 새 기록으로) ── */
  rts: {}, rtDraft: {},
  rk(i){ return state.startTime + ':' + i; },
  renderRt(i){ const box = document.getElementById('rv-rt'); if(!box) return; const n = state.currentQ || 0; if(!n){ box.innerHTML = ''; return; }
    i = Math.max(0, Math.min(n - 1, i || 0)); this.qi = i;
    const item = state.interviewQuestions[i] || {}, ans = String((state.answerTexts || [])[i] || '').trim(), tip = this.qTip(i), sc = this.qScore(i);
    const focus = tip && tip.t ? tip.t : '결론을 먼저 말하고 경험 하나를 붙여 말하기';
    const ex = (state.flowCtx && Array.isArray(state.flowCtx.experiences)) ? state.flowCtx.experiences : [];
    const done = this.rts[this.rk(i)];
    box.innerHTML = `${this.headRow('같은 질문에 다시 답해볼까요?', '원래 결과는 그대로 남기고, 새로운 연습으로 따로 기록해요.')}
      ${this.qSel('rt', i)}
      <div class="rv-2col">
        <div class="rv-main">
          <h2 class="rv-qt">${item.followup ? '<span class="rv-fu">꼬리질문</span>' : ''}${escapeHtml(item.q || '')}</h2>
          <p class="rv-focus">이번에 집중할 한 가지: <b>${escapeHtml(focus)}</b></p>
          <div class="rv-f rv-f-ta"><label for="rv-rt-ta">다시 답한 내용</label><textarea id="rv-rt-ta" rows="6" placeholder="여기에 답을 쓰거나, 아래 '말로 답하기'를 눌러 말해 보세요.">${escapeHtml(this.rtDraft[this.rk(i)] || '')}</textarea>
            <div class="rv-rt-row"><button type="button" class="btn btn-outline" id="rv-rt-mic">말로 답하기</button><span class="rv-dim" id="rv-rt-st"></span><span class="rv-dim rv-cnt" id="rv-rt-cnt">0자</span></div></div>
          ${ans ? `<details class="rv-fold"><summary>이전 답변 보기${sc.s ? ` <em>${escapeHtml(sc.g && sc.g !== '–' ? sc.g + ' · ' : '')}${escapeHtml(sc.s)}</em>` : ''}</summary><div class="rv-fold-in"><p>${escapeHtml(ans)}</p></div></details>` : ''}
          <div class="rv-acts"><button type="button" class="btn btn-solid" id="rv-rt-go">채점하고 비교하기</button><button type="button" class="btn btn-outline" onclick="ResultView.show('cmp', ${i})">${done ? '방금 다시 한 답과 비교' : '이전 결과와 비교'}</button></div>
        </div>
        <aside class="rv-panel"><b class="rv-panel-t">이번 질문의 맥락</b>
          <p>${ex.length ? '이전 면접에서 고른 경험을 그대로 써요.' : '이전 면접에서 고른 경험이 없어요. 생각나는 경험 하나를 넣어 말해 보세요.'}</p>
          ${ex.length ? `<ul class="rv-ctx">${ex.map(e=>`<li>${escapeHtml(e.text)}</li>`).join('')}</ul>` : ''}
          <p class="rv-panel-note">설정을 처음부터 다시 고르지 않아요. 말로 답하면 마이크만 다시 확인해요. ${state.demoResult ? '시연용 샘플은 기록에 저장하지 않아요.' : '다시 답한 내용은 새 연습 기록으로 저장되고, 원래 면접 기록은 바뀌지 않아요.'}</p></aside>
      </div>`;
    const ta = document.getElementById('rv-rt-ta'), cnt = document.getElementById('rv-rt-cnt');
    const upd = ()=>{ cnt.textContent = ta.value.trim().length + '자'; this.rtDraft[this.rk(i)] = ta.value; }; ta.addEventListener('input', upd); upd();
    document.getElementById('rv-rt-mic').onclick = ()=>this.rtMic();
    document.getElementById('rv-rt-go').onclick = ()=>this.rtGrade(i); },
  rtMic(){ const b = document.getElementById('rv-rt-mic'), st = document.getElementById('rv-rt-st'), ta = document.getElementById('rv-rt-ta'); if(!b || !ta) return;
    if(this._rtMic){ this.rtMicStop(); return; }
    if(!StenoListener.supported()) return showToast('이 브라우저는 음성 인식이 안 돼요. 크롬이나 엣지에서 해 주세요. 직접 써도 돼요.');
    const base = ta.value.trim() ? ta.value.trim() + ' ' : '', fire = ()=>ta.dispatchEvent(new Event('input'));
    this._rtMic = true; b.textContent = '■ 그만 말하기'; st.textContent = '듣고 있어요… 말을 마치면 잠시 뒤 자동으로 멈춰요';
    const end = msg=>{ this._rtMic = false; const bb = document.getElementById('rv-rt-mic'), s2 = document.getElementById('rv-rt-st'); if(bb) bb.textContent = '말로 답하기'; if(s2) s2.textContent = msg || ''; };
    StenoListener.start({ onInterim: t=>{ ta.value = base + t; fire(); }, onFinal: t=>{ if(t) ta.value = base + t; fire(); },
      onEnd: ()=>end(ta.value.trim() ? "다 말했으면 '채점하고 비교하기'를 누르세요" : ''), onError: msg=>end(msg) }, { silenceMs: 2500, noSpeechMs: 10000, maxMs: 150000 }); },
  rtMicStop(){ if(this._rtMic){ this._rtMic = false; try{ StenoListener.stop('manual'); }catch(_){} } },
  async rtGrade(i){ const ta = document.getElementById('rv-rt-ta'), btn = document.getElementById('rv-rt-go'); if(!ta || !btn || this._rtBusy) return;
    const ansNew = ta.value.trim(); if(ansNew.length < 10) return showToast('답변을 조금 더 길게 해 주세요 (10자 이상)');
    this.rtMicStop(); this._rtBusy = true; btn.disabled = true; btn.textContent = '채점하는 중… (10~20초)';
    try{
      const o = PracticeKit.resultItem(i); let ai = null; try{ ai = await PracticeKit.aiGrade(o, ansNew); }catch(_){}
      let rb = null; try{ rb = Rubric.evaluate({ q: o.q, ref: o.ref || null, followup: !!o.followup, fieldId: o.fieldId }, ansNew, null, ai ? ai.score : undefined); }catch(_){}
      const score = ai ? (ai.ae ? Math.round(ai.ae.total) : ai.score) : (rb && !rb.empty ? rb.total : effortScore(ansNew));
      const axes = rb && !rb.empty ? Object.fromEntries(['content','structure','detail','length','attitude'].map(k=>[Rubric.AXIS_LABELS[k], rb.axes[k].score])) : null;
      const fb = ai ? ai.feedback : (rb ? Rubric.feedbackText(rb, {}) : '');
      const r = { answer: ansNew, score, ae: ai && ai.ae ? ai.ae : null, axes, fb, by: ai ? (ai.ae ? 'ae' : 'ai') : 'local', strengths: ai ? ai.strengths : [], improvements: ai ? ai.improvements : [], at: new Date().toISOString(), saved: false };
      if(!state.demoResult && PracticeKit.uid()){
        try{ const { error } = await sb.from('answer_retries').insert({ record_id: state.savedRecordId || null, question: PracticeKit.qn(o.q), prev_answer: o.answer || null, prev_score: o.score != null ? o.score : null, answer: ansNew.slice(0, 4000), score, feedback: (fb || '').slice(0, 4000), axes, graded_by: ai ? 'ai' : 'local' }); r.saved = !error; }catch(_){}
        try{ Activity.log('result_retry', { q: i, score }); }catch(_){}
      }
      this.rts[this.rk(i)] = r; delete this.rtDraft[this.rk(i)];
      this.show('cmp', i);
      showToast(r.saved ? '다시 답한 내용을 새 연습 기록으로 저장했어요. 원래 면접 기록은 그대로예요.' : state.demoResult ? '시연용 샘플이라 저장하지 않았어요.' : '채점은 했지만 기록에 저장하지 못했어요.', r.saved ? 'ok' : 'info');
    }catch(e){ console.warn('[다시 연습]', e); showToast('채점하지 못했어요. 다시 눌러 주세요.', 'warn'); }
    finally{ this._rtBusy = false; const b2 = document.getElementById('rv-rt-go'); if(b2){ b2.disabled = false; b2.textContent = '채점하고 비교하기'; } } },
  /* ── 25 다시 연습 전후 비교 ── */
  async renderCmp(i){ const box = document.getElementById('rv-cmp'); if(!box) return; const n = state.currentQ || 0; if(!n){ box.innerHTML = ''; return; }
    i = Math.max(0, Math.min(n - 1, i || 0)); this.qi = i;
    const item = state.interviewQuestions[i] || {}, a = (state.answerFeedback || [])[i] || {}, prev = String((state.answerTexts || [])[i] || '').trim();
    let r = this.rts[this.rk(i)], from = 'now';
    const head = `${this.headRow('전보다 무엇이 달라졌을까요?', '같은 질문을 다시 답한 내용을 이번 면접 답과 나란히 비교해요.', 'rt')}${this.qSel('cmp', i)}
      <h2 class="rv-qt">${item.followup ? '<span class="rv-fu">꼬리질문</span>' : ''}${escapeHtml(item.q || '')}</h2>`;
    if(!r && PracticeKit.uid()){ box.innerHTML = head + '<p class="rv-dim">이 질문을 다시 답한 기록을 찾는 중…</p>';
      try{ const { data } = await sb.from('answer_retries').select('answer,score,feedback,axes,graded_by,created_at').eq('user_id', PracticeKit.uid()).eq('question', PracticeKit.qn(item.q)).order('created_at', { ascending:false }).limit(1);
        const d = (data || [])[0]; if(d && d.answer){ const ae = AeReport.fromTag(d.feedback); r = { answer: d.answer, score: d.score, ae, axes: d.axes || null, fb: d.feedback || '', by: ae ? 'ae' : d.graded_by, at: d.created_at, saved: true }; from = 'db'; } }catch(_){}
      if(this.mode !== 'cmp' || this.qi !== i) return; }
    if(!r || !prev){
      box.innerHTML = head + `<div class="rv-empty" role="status"><b>비교할 기록이 더 필요해요</b><p>${prev ? '이 질문을 아직 다시 답하지 않았어요. ' : '이번 면접에서 이 질문에 답한 기록이 없어요. '}같은 평가 기준으로 다시 답하면 무엇이 달라졌는지 볼 수 있어요.</p>
        <div class="rv-acts"><button type="button" class="btn btn-solid" onclick="ResultView.show('rt', ${i})">한 번 더 연습</button><button type="button" class="btn btn-outline" onclick="openAllHistory()">면접 기록으로</button></div></div>`;
      return; }
    const sameAe = !!(a.ae && r.ae), sameRule = !a.ae && !a.ai && r.by === 'local';
    const before = a.ae ? Math.round(a.ae.total) : (a.rubric && !a.rubric.empty ? a.rubric.total : (state.answerScores || [])[i]);
    let scoreLine = '';
    if(sameAe || sameRule){ const d = (r.score != null && before != null) ? r.score - before : null;
      scoreLine = `<p class="rv-cmp-sc">${sameAe ? 'A~E 기준' : '기본 채점'} <b>${before != null ? before : '–'}점 → ${r.score != null ? r.score : '–'}점</b>${d != null ? ` <span class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '▲' + d : d < 0 ? '▼' + (-d) : '변화 없음'}</span>` : ''}</p>`;
      if(sameAe) scoreLine += `<div class="rv-tbl-w"><table class="rv-tbl rv-tbl-s"><thead><tr><th scope="col">기준</th><th scope="col">이전</th><th scope="col">다시</th></tr></thead><tbody>${AeReport.AX.map(k=>{ const x = a.ae.scores[k], y = r.ae.scores[k], dd = y - x; return `<tr><th scope="row"><b>${k}</b> · ${escapeHtml(AeReport.name(k))}</th><td>${x} / 4</td><td>${y} / 4 ${dd ? `<span class="${dd > 0 ? 'up' : 'down'}">${dd > 0 ? '▲' : '▼'}${Math.abs(dd)}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`; }
    else scoreLine = '<p class="rv-dim">평가 기준이 달라(A~E 채점 / 기본 채점) 점수는 비교하지 않고 답변 글만 비교해요.</p>';
    let g = null; try{ const same = sameAe || sameRule; g = PracticeKit.growth(prev, r.answer, same ? PracticeKit.resultItem(i).axes : null, same ? r.axes : null); }catch(_){}   // 기준이 다르면 항목 점수 차이는 말하지 않고 글만 비교
    const diffTxt = g && g.head ? `<p><b>${escapeHtml(g.head)}</b></p>${g.rest && g.rest.length ? `<ul>${g.rest.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul>` : ''}` : '<p>이전 답변과 크게 달라진 점은 아직 적어요. 숫자·본인 행동·결과 중 하나를 더 넣어 보세요.</p>';
    const nextTxt = g && g.next && g.next.length ? `<p class="rv-dim">다음에는: ${escapeHtml(g.next[0])}</p>` : (r.improvements && r.improvements[0] ? `<p class="rv-dim">다음에는: ${escapeHtml(r.improvements[0])}</p>` : '');
    const when = r.at ? new Date(r.at) : null, whenTxt = when ? `${when.getMonth() + 1}/${when.getDate()} ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}` : '';
    const cat = (()=>{ try{ return AnswerNote.catOf(item.q); }catch(_){ return null; } })();
    box.innerHTML = head + `<div class="rv-2col rv-cmpgrid">
        <div><h3 class="rv-sub">이전 답변 <small>이번 면접</small></h3><div class="rv-ans"><p>${escapeHtml(prev)}</p></div></div>
        <div><h3 class="rv-sub">다시 한 답변 <small>${from === 'db' ? '지난 연습 기록 · ' : ''}${escapeHtml(whenTxt)}</small></h3><div class="rv-ans"><p>${escapeHtml(r.answer)}</p></div></div>
      </div>
      <div class="rv-cmp-diff"><h3 class="rv-sub">달라진 점</h3>${diffTxt}${nextTxt}${scoreLine}</div>
      <div class="rv-acts"><button type="button" class="btn btn-solid" id="rv-cmp-note"${cat && PracticeKit.uid() && !state.demoResult ? '' : ' disabled'}>답변 노트에 정리</button><button type="button" class="btn btn-outline" onclick="openAllHistory()">면접 기록으로</button></div>
      <p class="rv-dim">${state.demoResult ? '시연용 샘플은 답변 노트에 저장하지 않아요.' : !cat ? '마무리 말은 답변 노트에 담지 않아요.' : "'답변 노트에 정리'를 누르면 다시 한 답변이 답변 노트에 담겨요. 원래 면접 답변은 그대로예요."}</p>`;
    const nb = document.getElementById('rv-cmp-note'); if(nb) nb.onclick = async ()=>{ nb.disabled = true; try{ if(!AnswerNote.data) await AnswerNote.load(); if(await AnswerNote.save(cat, { question: item.q, answer: r.answer, source: 'retry', score: r.score == null ? null : r.score })) showToast(`답변 노트 '${(AnswerNote.CATS.find(c=>c[0] === cat) || [])[1]}' 칸에 정리했어요`, 'ok'); }catch(e){ showToast('저장하지 못했어요. 다시 눌러 주세요.', 'warn'); } finally{ nb.disabled = false; } };
  },
  /** 공통: 돌아볼 질문 고르기 */
  qSel(mode, i){ const n = state.currentQ || 0;
    return `<div class="rv-f"><label for="rv-sel-${mode}">돌아볼 질문</label><select id="rv-sel-${mode}" onchange="ResultView.show('${mode}', +this.value)">${Array.from({ length: n }, (_, k)=>{ const s2 = this.qScore(k), it = state.interviewQuestions[k] || {}; return `<option value="${k}"${k === i ? ' selected' : ''}>질문 ${k + 1} · ${escapeHtml(it.followup ? '꼬리질문' : (s2.type || '질문'))} · ${escapeHtml(String(it.q || '').slice(0, 28))}${String(it.q || '').length > 28 ? '…' : ''}</option>`; }).join('')}</select></div>`; },
  headRow(t, lead, back){ return `<div class="rv-head rv-head-row"><div><h1 class="rv-h">${t}</h1><p class="rv-lead">${lead}</p></div><button type="button" class="btn btn-outline rv-prev" onclick="ResultView.back('${back || 'q'}')">이전으로</button></div>`; },
  /* ── 65 A~E 평가 근거 ── */
  renderAe(i){ const box = document.getElementById('rv-ae'); if(!box) return; const n = state.currentQ || 0; if(!n){ box.innerHTML = ''; return; }
    i = Math.max(0, Math.min(n - 1, i || 0)); this.qi = i;
    const a = (state.answerFeedback || [])[i] || {}, ae = a.ae, ans = String((state.answerTexts || [])[i] || '').trim(), fails = this.failed().includes(i);
    const W = ae && ae.weights ? ae.weights : null;
    const rows = AeReport.AX.map(k=>{ const ref = AeReport.ref.axes[k] || {};
      return `<tr><th scope="row"><b>${k}</b> · ${escapeHtml(AeReport.name(k))}</th><td class="rv-num">${ae ? `${AeReport.dots(ae.scores[k])} ${ae.scores[k]} / 4` : '— / 4'} · ${W && W[k] != null ? W[k] + '%' : '— %'}</td><td>${ae && ae.reasons && ae.reasons[k] ? escapeHtml(ae.reasons[k]) : `<span class="rv-dim">${escapeHtml(ref.looks || '')}</span>`}</td></tr>`; }).join('');
    const status = ae ? `총점은 A~E 점수(1~4점)를 이 질문 유형(${escapeHtml(ae.qtype || '')})의 비중대로 계산한 값이에요 → <b>${AeReport.num(ae.total)}점 · ${escapeHtml(ae.grade)}</b>${state.histView ? '<br><span class="rv-dim">지난 면접은 기준별 근거 글을 저장하지 않아, 각 기준이 보는 내용을 대신 보여 줘요.</span>' : ''}`
      : !ans ? '답변이 없어 A~E로 채점하지 않았어요.'
      : fails ? 'AI 분석을 마치지 못해 이 답변은 아직 A~E로 채점하지 않았어요. 기본 채점 결과는 \'질문별 답변 분석\'에서 볼 수 있어요.'
      : '이 답변은 A~E 기준으로 채점하지 않았어요 (AI 채점이 꺼져 있었어요). 점수 자리는 비워 두고, 각 기준이 보는 내용만 보여 줘요.';
    const check = ae && (ae.check || []).length ? `<ul>${ae.check.map(c=>`<li>${escapeHtml(c)}</li>`).join('')}</ul><p>지금 확인할 수 없는 사실이라 점수에 넣지 않았어요. 면접 전에 기관 자료로 확인해 보세요.</p>`
      : `<p>${ae ? '이 답변에는 따로 확인이 필요한 사실이 없어요.' : '채점 전이라 아직 확인한 내용이 없어요.'} 기관 정보나 내가 말한 성과 중 확인하지 못한 사실은 여기에 따로 보여 주고, 근거 없이 점수로 단정하지 않아요.</p>`;
    const k = this.key(i);
    box.innerHTML = `${this.headRow('왜 이런 피드백을 받았나요?', '기존 A~E 다섯 기준과 질문 유형별 비중을 그대로 써요.')}
      ${this.qSel('ae', i)}
      <p class="rv-status${ae ? '' : ' rv-dim'}">${status}</p>
      ${ae && ae.lang_note ? `<p class="rv-dim">${escapeHtml(ae.lang_note)}</p>` : ''}
      <div class="rv-tbl-w"><table class="rv-tbl"><thead><tr><th scope="col">기준</th><th scope="col">점수 / 비중</th><th scope="col">근거·확인할 내용</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${fails ? `<div class="rv-acts"><button type="button" class="btn btn-outline" onclick="ResultView.retry()">분석 다시 시도</button></div>` : ''}
      <div class="rv-box"><b>사실 확인이 필요한 부분</b>${check}</div>
      <div class="rv-acts">${ans.length >= 5 && PracticeKit.uid() ? `<button type="button" class="btn btn-solid" onclick="ResultView.show('rw', ${i})">개선 예시 보기</button>` : ''}<button type="button" class="btn btn-outline" onclick="ResultView.show('cmp', ${i})">재연습 비교</button><button type="button" class="btn btn-outline" onclick="ResultView.show('q', ${i})">질문별 답변 분석</button></div>`; },
  /* ── 66 답변 다듬기·원본 비교 ── */
  drafts: {},
  async renderRw(i){ const box = document.getElementById('rv-rw'); if(!box) return; const n = state.currentQ || 0;
    i = Math.max(0, Math.min(n - 1, i || 0)); this.qi = i;
    const item = state.interviewQuestions[i] || {}, ans = String((state.answerTexts || [])[i] || '').trim();
    const cat = (()=>{ try{ return AnswerNote.catOf(item.q); }catch(_){ return null; } })(), catName = cat ? (AnswerNote.CATS.find(c=>c[0] === cat) || [])[1] : '';
    const dkey = state.startTime + ':' + i, d = this.drafts[dkey];
    box.innerHTML = `${this.headRow('내 답변을 내 말로 다듬어요', '원본은 그대로 두고, 수정안만 고쳐요.')}
      ${this.qSel('rw', i)}
      <h2 class="rv-qt">${item.followup ? '<span class="rv-fu">꼬리질문</span>' : ''}${escapeHtml(item.q || '')}</h2>
      <p class="rv-status rv-dim" id="rv-rw-st">${d ? (d.src === 'ai' ? 'AI가 고친 답을 바탕으로 한 수정안이에요. 내 말로 고쳐 보세요.' : '내 원본을 복사한 수정안이에요. 직접 고쳐 보세요.') : ans.length >= 5 ? 'AI가 고친 답변을 불러오는 중… (10~20초)' : '답변이 짧아 다듬을 수 없어요.'}</p>
      <div class="rv-2col rv-rwgrid">
        <div class="rv-main"><h3 class="rv-sub">내 원본 답변</h3><div class="rv-ans" id="rv-rw-orig"><p>${ans ? escapeHtml(ans) : '<span class="rv-dim">기록된 답변이 없어요.</span>'}</p></div><p class="rv-dim">면접에서 실제로 한 답이에요. 이 화면에서는 바뀌지 않아요.</p></div>
        <div class="rv-side"><label class="rv-sub" for="rv-rw-ta">다듬은 답변</label>
          <textarea id="rv-rw-ta" rows="9" placeholder="실제 행동과 결과를 구체적으로 적어 보세요."${ans.length >= 5 ? '' : ' disabled'}>${escapeHtml(d ? d.cur : '')}</textarea>
          <p class="rv-hint">자료에 없는 성과·수치·경력은 넣지 않아요. ( ) 자리는 내 경험으로 채워요.</p>
          <div class="rv-acts"><button type="button" class="btn btn-outline" id="rv-rw-reset">내 초안으로 되돌리기</button><button type="button" class="btn btn-solid" id="rv-rw-save"${PracticeKit.uid() && !state.demoResult && cat ? '' : ' disabled'}>이 답변으로 정리</button></div>
          <p class="rv-dim">${state.demoResult ? '시연용 샘플은 답변 노트에 저장하지 않아요.' : cat ? `'이 답변으로 정리'를 누르면 답변 노트 '${escapeHtml(catName)}' 칸의 정한 답이 이 수정안으로 바뀌어요.` : '마무리 말은 답변 노트에 담지 않아요.'}</p>
          <div class="rv-acts rv-acts-s"><button type="button" class="btn btn-outline" id="rv-rw-diff" aria-expanded="false">달라진 곳 보기</button><button type="button" class="btn btn-outline" id="rv-rw-retry">이 답변으로 다시 연습</button></div>
        </div>
      </div>
      <div class="rv-diff" id="rv-rw-dv" hidden></div><div id="rv-rw-pts"></div>`;
    const ta = document.getElementById('rv-rw-ta'), st = document.getElementById('rv-rw-st');
    const paintPts = r=>{ const b = document.getElementById('rv-rw-pts'); if(b) b.innerHTML = r && r.points && r.points.length ? `<div class="rv-box"><b>AI가 이렇게 고쳤어요</b><ol>${r.points.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ol></div>` : ''; };
    const rwTk = this._rwTk = (this._rwTk || 0) + 1;
    if(ans.length >= 5 && !d){
      // 2026-12-09 AI 답을 기다리는 사이 다른 질문에 갔다 돌아오면 AI를 한 번 더 불러 하루 횟수가 2번 빠지고, 첫 답은 사라진 칸에 들어가 "불러오는 중"이 계속되던 것
      //   → 질문마다 기다리는 요청은 하나만(_rwP), 받은 답은 그 자리에서 수정안으로 담아 두고, 지금 그린 화면(rwTk)에만 그림. 실패 글은 우리말(errText)
      const P = this._rwP = this._rwP || {};
      if(!P[dkey]) P[dkey] = PracticeKit.rewriteData(PracticeKit.resultItem(i)).then(r=>({ r: r || null, err: '' }), e=>({ r: null, err: errText(e) })).then(x=>{ delete P[dkey]; if(!this.drafts[dkey]){ const b = x.r && x.r.rewrite ? x.r.rewrite : ans; this.drafts[dkey] = { start: b, cur: b, src: x.r ? 'ai' : 'mine', ai: x.r }; } return x; });
      const { r, err } = await P[dkey];
      if(this.mode !== 'rw' || this.qi !== i || rwTk !== this._rwTk) return;
      const dd = this.drafts[dkey] || {}, base = dd.cur != null ? dd.cur : ans;
      if(ta){ ta.value = base; }
      if(st) st.textContent = r ? 'AI가 고친 답을 바탕으로 한 수정안이에요. 내 말로 고쳐 보세요.' : `AI 수정안을 받지 못했어요${err ? ' (' + err + ')' : ''}. 내 원본을 복사해 두었으니 직접 고쳐 보세요.`;
      paintPts(r);
    } else if(d) paintPts(d.ai);
    const cur = ()=>this.drafts[dkey];
    if(ta) ta.addEventListener('input', ()=>{ const x = cur(); if(x) x.cur = ta.value; });
    const rs = document.getElementById('rv-rw-reset'); if(rs) rs.onclick = ()=>{ const x = cur(); if(!x || !ta) return; ta.value = x.start; x.cur = x.start; showToast('처음 수정안으로 되돌렸어요'); };
    const dv = document.getElementById('rv-rw-diff'); if(dv) dv.onclick = ()=>{ const b = document.getElementById('rv-rw-dv'); if(!b || !ta) return; const open = b.hidden; b.hidden = !open; dv.setAttribute('aria-expanded', String(open));
      if(open){ const [x, y] = PracticeKit.diff(ans, ta.value || ''); b.innerHTML = `<div class="pk-two"><section><h4>내 원본</h4><p class="pk-dt">${x}</p></section><section class="ai"><h4>수정안</h4><p class="pk-dt">${y}</p></section></div><p class="rv-dim"><del>빨간 줄</del> 뺀 말 · <ins>초록</ins> 새로 넣은 말</p>`; } };
    const rt = document.getElementById('rv-rw-retry'); if(rt) rt.onclick = ()=>{ const t = String(ta && ta.value || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/\s{2,}/g, ' ').trim(); PracticeKit.openRetry(PracticeKit.resultItem(i), t); };
    const sv = document.getElementById('rv-rw-save'); if(sv) sv.onclick = async ()=>{ const t = String(ta && ta.value || '').trim(); if(t.length < 20) return showToast('조금 더 써 주세요 (20자 이상)'); const x = cur();
      sv.disabled = true; try{ if(!AnswerNote.data) await AnswerNote.load(); const src = x && x.ai && t === String(x.ai.rewrite || '').trim() ? 'rewrite' : 'mine';
        if(await AnswerNote.save(cat, { question: item.q, answer: t, source: src, score: null })) showToast(`답변 노트 '${catName}' 칸에 정리했어요. 원래 면접 답변은 그대로예요.`, 'ok'); }catch(e){ console.warn(e); showToast('저장하지 못했어요. 다시 눌러 주세요.', 'warn'); } finally{ sv.disabled = false; } };
  },
  /* ── 23 영상·말하기 방식 복기 ── */
  dvItem: 'rate',
  dvStop(){ try{ const v = document.getElementById('rv-dv-v'); if(v) v.pause(); }catch(_){} },
  dvMedia(i){ const r = this.rec();
    if(r && r.url){ const marks = r.marks || [], qs = state.interviewQuestions || [], used = new Set(); let at = null;
      qs.forEach((q, k)=>{ const m = marks.findIndex((x, j)=>!used.has(j) && x.q === q.q); if(m >= 0){ used.add(m); if(k === i) at = marks[m].t; } });
      return { url: r.url, kind: r.kind === 'audio' ? 'audio' : 'video', at, whole: true }; }
    try{ if(!state.histView && SelfCam.has && SelfCam.has(i)) return { url: SelfCam.clips[i].url, kind: 'video', at: 0, whole: false }; }catch(_){}
    return null; },
  dvWhy(){ if(state.demoResult) return '시연용 샘플 결과라 녹화 영상이 없어요.';
    if(state.histView) return '녹화 영상은 면접한 그 기기 안에서만 보관하고 서버에 올리지 않아서, 지난 면접은 다시 볼 수 없어요.';
    if(state.recPref === false) return "준비 화면에서 '내 모습 녹화하기'를 꺼서 이번 면접은 녹화하지 않았어요.";
    if(typeof window.MediaRecorder === 'undefined') return '이 브라우저는 녹화를 지원하지 않아 영상이 없어요. 크롬이나 엣지에서는 녹화돼요.';
    if(state.camPref === false || state.camOn === false) return '카메라를 끄고 면접해서 영상이 없어요. 마이크까지 쓸 수 없어 소리 녹음도 남지 않았어요.';
    return '카메라·마이크를 쓸 수 없었거나 녹화가 시작되지 않아 영상이 없어요.'; },
  dvItems(i){ const d = (state.answerDelivery || [])[i], f = (state.answerFace || [])[i] || ((!state.histView && typeof SelfCam !== 'undefined' && SelfCam.face) ? SelfCam.face(i) : null);
    const m = !!(d && d.measured), fm = !!(f && f.frames >= 3);
    const fx = k=>{ try{ return (FaceCoach.tips(f).fix || []).find(t=>k.test(t)) || ''; }catch(_){ return ''; } };
    return [
      ['rate', '말 빠르기', (m && d.rate != null) ? `${d.rate}자/분${d.rateLabel ? ' · ' + d.rateLabel : ''}` : null, (m && d.rate != null) ? (/느림/.test(d.rateLabel) ? '조금 더 또박또박 이어서 말해 보세요. 문장 사이 쉼을 짧게 줄이면 좋아요.' : /빠름/.test(d.rateLabel) ? '문장 끝마다 한 박자 쉬어 가며 말해 보세요.' : '알맞은 빠르기로 말했어요.') : ''],
      ['filler', '군말 (음·어)', (m && d.fillerLabel) ? d.fillerLabel : null, m ? (d.fillers > 0 ? '"음·어"가 나오려 할 때 잠깐 숨을 고르고 다음 문장을 시작해 보세요.' : '군말 없이 말했어요.') : ''],
      ['hes', '머뭇거림', (m && d.hesLabel) ? d.hesLabel : null, m ? (d.hesSec != null && d.hesSec > 4 ? '질문을 듣고 첫 문장을 시작하기까지 오래 걸렸어요. 결론 한 문장을 먼저 말해 보세요.' : '질문을 듣고 바로 답을 시작했어요.') : ''],
      ['time', '답변 시간', (m && d.durSec != null) ? `${d.durSec}초${d.timeLabel ? ' · ' + d.timeLabel : ''}` : null, (m && d.durSec != null) ? (/짧음/.test(d.timeLabel) ? '경험 한 가지와 결과를 덧붙여 30초~1분으로 말해 보세요.' : /김/.test(d.timeLabel) ? '경험은 하나만 골라 결론 → 내가 한 일 → 결과 순서로 줄여 보세요.' : '알맞은 길이로 답했어요.') : ''],
      ['gaze', '시선 (카메라 정면)', fm ? `정면 ${f.frontPct}% · 아래 ${f.downPct || 0}%` : null, fm ? (fx(/시선|아래|정면|카메라/) || '카메라 쪽을 보며 답했어요.') : ''],
      ['pose', '자세 (고개 움직임)', fm ? `크게 움직인 시간 ${f.movePct || 0}%` : null, fm ? (fx(/움직|자세|고개|손/) || '자세가 안정적이었어요.') : ''],
      ['vol', '음량', m && d.vol ? (d.vol.endDrop >= 30 ? `끝부분이 ${d.vol.endDrop}% 작아짐` : d.vol.label) : null, m && d.vol ? d.vol.note : ''],
      ['tone', '목소리 톤·말투', null, ''],
    ].map(([k, n, v, t])=>({ k, n, v, t, pre: k === 'tone', na: v == null })); },
  renderDv(i){ const box = document.getElementById('rv-dv'); if(!box) return; const n = state.currentQ || 0;
    i = Math.max(0, Math.min(n - 1, i || 0)); this.qi = i;
    const md = this.dvMedia(i), L = this.dvItems(i), cur = L.find(x=>x.k === this.dvItem) || L[0];
    const fmt = t=>t == null ? '' : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const camOff = state.camPref === false || state.camOn === false;
    const val = cur.pre ? `<p class="rv-dv-v"><b>분석 전</b></p><p class="rv-dim">목소리 높낮이·말투는 아직 분석하지 않아요. 존댓말 같은 표현은 답변 글로 '태도' 항목에서 봐요.</p>`
      : cur.na ? `<p class="rv-dv-v"><b>측정 안 됨</b></p><p class="rv-dim">${['gaze','pose'].includes(cur.k) ? (camOff ? '카메라를 끄고 면접해서 시선·자세는 보지 않았어요.' : '얼굴이 충분히 잡히지 않았거나 이 답변은 분석하지 못했어요.') : cur.k === 'vol' ? '이 답변은 말한 시간이 짧거나 소리 크기를 잴 수 없는 환경(일부 휴대폰·글로 답한 경우)이라 음량을 재지 못했어요.' : '이 답변은 소리 기록이 없어 측정하지 못했어요.'}</p>`
      : `<p class="rv-dv-v">${escapeHtml(cur.v)}</p><p>${escapeHtml(cur.t)}</p>${cur.k === 'vol' ? '<p class="rv-dim">마이크·거리에 따라 달라지는 값이라 점수로 만들지 않고, 같은 답변 안에서 처음과 끝을 비교했어요.</p>' : ''}`;
    box.innerHTML = `${this.headRow('말하는 모습과 목소리를 돌아봐요', '실제로 녹화·측정한 항목만 보여 주고, 개선할 점을 장면과 함께 알려 줘요.')}
      ${this.qSel('dv', i)}
      <div class="rv-2col">
        <div class="rv-main">
          ${md ? `<div class="rv-media"><${md.kind} id="rv-dv-v" src="${md.url}" controls playsinline preload="metadata"></${md.kind}></div>
            <p class="rv-dim">${md.whole ? (md.at != null ? `질문 ${i + 1}은 ${fmt(md.at)}부터예요.` : '이 질문이 시작된 위치를 찾지 못했어요. 재생 막대로 찾아 주세요.') : '이 답변을 말하는 동안 녹화된 영상이에요.'} 영상은 이 기기 안에서만 재생돼요.</p>`
            : `<div class="rv-media none"><b>녹화 영상이 없어요</b><p>${escapeHtml(this.dvWhy())}</p></div>`}
          <div class="rv-acts">${md && md.whole && md.at != null ? `<button type="button" class="btn btn-outline" onclick="ResultView.dvSeek(${md.at})">이 질문 장면으로 (${fmt(md.at)})</button>` : ''}<button type="button" class="btn btn-outline" onclick="ResultView.show('q', ${i})">내용·근거 보기</button></div>
        </div>
        <div class="rv-side">
          <div class="rv-f"><label for="rv-dv-item">확인할 항목</label><select id="rv-dv-item" onchange="ResultView.dvItem = this.value; ResultView.renderDv(${i})">${L.map(x=>`<option value="${x.k}"${x.k === cur.k ? ' selected' : ''}>${escapeHtml(x.n)}${x.pre ? ' · 분석 전' : x.na ? ' · 측정 안 됨' : ''}</option>`).join('')}</select></div>
          <div class="rv-dv-box"><h3>${escapeHtml(cur.n)}</h3>${val}</div>
          <p class="rv-dim">시선·자세·음성은 관찰 지표예요. 자신감·합격 가능성 같은 판단은 참고 지표로 개발 중이며, 지금은 점수에 넣지 않아요.</p>
          <div class="rv-acts"><button type="button" class="btn btn-solid" onclick="ResultView.show('rt', ${i})">같은 질문 다시 연습</button></div>
        </div>
      </div>
      <h3 class="rv-sub rv-dv-allt">이 답변에서 잰 것 <small>질문 ${i + 1}</small></h3>
      <ul class="rv-dv-all">${L.map(x=>`<li><span>${escapeHtml(x.n)}</span><b class="${x.pre ? 'pre' : x.na ? 'na' : ''}">${x.pre ? '분석 전' : x.na ? '측정 안 됨' : escapeHtml(x.v)}</b></li>`).join('')}</ul>`;
    if(md){ const v = document.getElementById('rv-dv-v'); if(v){ const at = (md.whole && md.at != null) ? md.at : null;
      const go = ()=>{ if(at != null){ try{ v.currentTime = at; }catch(_){} } };
      // 2026-11-23c 크롬 녹화 파일은 전체 길이가 비어 있어 재생 막대가 깨짐: 맨 끝으로 한 번 보내 길이를 알아낸 뒤 원래 위치로 돌아옴
      const fix = ()=>{ if(v.duration !== Infinity) return go(); let done = false;
        const back = ()=>{ if(done || !isFinite(v.duration)) return; done = true; v.removeEventListener('durationchange', back); try{ v.currentTime = at != null ? at : 0; }catch(_){} };
        v.addEventListener('durationchange', back); setTimeout(()=>{ if(!done){ done = true; v.removeEventListener('durationchange', back); try{ v.currentTime = at != null ? at : 0; }catch(_){} } }, 2500);
        try{ v.currentTime = 1e101; }catch(_){ back(); } };
      if(v.readyState >= 1) fix(); else v.addEventListener('loadedmetadata', fix, { once: true }); } } },
  dvSeek(t){ const v = document.getElementById('rv-dv-v'); if(!v) return; try{ v.currentTime = t; v.play().catch(()=>{}); }catch(_){} },
  async toNote(i){ try{ if(!AnswerNote.data) await AnswerNote.load(); const q = (state.interviewQuestions[i] || {}).q, a = String(state.answerTexts[i] || '').trim(); const k = AnswerNote.catOf(q);
    if(!k){ showToast('마무리 말은 답변 노트에 담지 않아요.'); return; }
    const sc = (state.answerScores || [])[i];
    if(await AnswerNote.save(k, { question: q, answer: a, source: 'interview', score: sc == null ? null : sc })) showToast(`답변 노트의 '${(AnswerNote.CATS.find(c=>c[0] === k) || [])[1]}' 칸에 담았어요`); }catch(e){ console.warn('[답변 노트]', e); showToast('답변 노트에 담지 못했어요. 다시 눌러 주세요.', 'warn'); } },
};
function printReport(){
  try{ if(ResultView.mode !== 'sum') ResultView.show('sum'); }catch(_){}
  const groups = [...document.querySelectorAll('#result-bars .q-result-group')];
  const wasOpen = groups.map(g=>g.classList.contains('open'));
  const dets = [...document.querySelectorAll('#screen-result details')];
  const wasDet = dets.map(d=>d.open);
  groups.forEach(g=>g.classList.add('open')); dets.forEach(d=>d.open=true);
  document.body.classList.add('printing');
  const restore = ()=>{ document.body.classList.remove('printing'); groups.forEach((g,i)=>g.classList.toggle('open', wasOpen[i])); dets.forEach((d,i)=>d.open=wasDet[i]); window.removeEventListener('afterprint', restore); };
  window.addEventListener('afterprint', restore);
  try{ Activity.log('report_print', { field: state.selectedField && state.selectedField.name }); }catch(e){}
  setTimeout(()=>{ try{ window.print(); }catch(e){ restore(); } }, 60);
}
function goDashboard(){ stopLiveRefresh(); if(state.dashView && state.dashView !== 'home') setDashView('home'); renderDashboard(); showScreen('screen-dashboard'); Activity.setPresence('dashboard'); maybeOpenDemoFromUrl(); }
function retryPractice(){ openSetupFromResult(); }
function openSetupFromResult(){
  showScreen('screen-dashboard');
  renderDashboard();
  if(state.selectedField && state.selectedField.id === 'review'){
    // 2026-12-09 Y 복습 면접 뒤 '다시 연습하기'·'다음 연습'이 그 복습을 다시 하지 않던 것(홈 복습 후보로 다른 질문이 열리거나, 한마디·서류 질문 복습 뒤엔 "복습할 질문이 아직 없어요") → 방금 복습한 질문(지난 기록을 다시 열었으면 그 기록의 질문)을 넘김
    try{ const L = state.histView ? (state.interviewQuestions || []).filter(x=>x && x.q && !x.followup).map(x=>({ q: x.q, ref: x.ref || null, review: true })) : (state.reviewQuestions || []).map(x=>Object.assign({}, x));
      if(L.length){ state.reviewOverride = L.slice(0, 10); state.reviewLabel = state.histView ? '지난 복습 면접 질문' : (state.reviewLabel || '방금 복습한 질문'); } }catch(_){}
    openReviewFlow(); return; }
  if(univFlowGate(true)) return;   // 2026-11-02v 대학: 다시 연습도 준비 흐름으로
  if(state.interviewMode === 'dialog'){ openSetup(state.selectedField.id); return; }
  openPractice(state.selectedField.id);
}

