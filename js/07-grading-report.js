// ZAVAPASS 앱 코드 07/17 — 마이크 점검·진단 · AI 채점 · 리포트 엔진 · 실제 면접 후기 · 문항별 채점 포인트
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- 환경 점검: 실제 마이크 입력 확인 ----------------
 * 예전에는 막대가 무작위로 움직이는 애니메이션이었는데, 이제 실제 마이크 소리 크기를 보여줍니다.
 * 권한 차단 / 마이크 없음 / 다른 프로그램 사용 중 / 소리 없음을 구분해서 안내합니다.
 */
let micCheck = { stream:null, ctx:null, raf:null, heard:false, startedAt:0 };
function setMicCheck(kind, text, noReport){
  if(kind === 'err' && !noReport && typeof Feedback !== 'undefined') Feedback.auto('마이크', text);
  const box = document.getElementById('mic-check');
  if(!box) return;
  box.className = 'mic-check' + (kind ? ' '+kind : '');
  document.getElementById('mic-check-text').textContent = text;
  const tag = document.getElementById('setup-device-tag');
  if(tag){ tag.className = 'setup-step-tag ' + (kind||''); tag.textContent = kind==='ok' ? '준비 완료' : kind==='err' ? '확인 필요' : kind==='warn' ? '주의' : '확인 중'; }
  const label = kind==='ok' ? '연결됨' : kind==='err' ? '확인 필요' : kind==='warn' ? '확인 중' : '확인 중';
  const pill = document.getElementById('setup-mic-pill'); if(pill){ pill.textContent = label; pill.className = 'dev-pill' + (kind ? ' '+kind : ''); }
  const ms = document.getElementById('setup-ms-device'); if(ms){ ms.textContent = label; ms.className = kind||''; }
}
/* 2026-10-26f 아이폰 음성 인식 안내 — 아이폰은 '받아쓰기'가 꺼져 있거나 사파리가 아닌 앱이면 음성 인식이 막힘(PC용 안내로는 못 고침) */
const IosSpeech = {
  is(){ const u = navigator.userAgent || ''; return /iPhone|iPad|iPod/i.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  other(){ return /CriOS|FxiOS|EdgiOS|Whale|NAVER|KAKAOTALK|DaumApps|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent || ''); },
  text(){
    return this.other()
      ? '아이폰에서는 크롬·네이버·카카오톡 안에서 음성 인식이 잘 안 돼요. 사파리로 열어 주세요. 사파리에서도 안 되면 아이폰 설정 → 일반 → 키보드 → "받아쓰기 활성화"를 켜 주세요.'
      : '아이폰 설정 → 일반 → 키보드 → "받아쓰기 활성화"를 켜 주세요. 그래도 안 되면 사파리 주소창 왼쪽 "가가"(aA) 버튼 → 웹 사이트 설정 → 마이크를 "허용"으로 바꾼 뒤 새로고침해 주세요.';
  }
};
function micErrorMessage(err){
  const name = (err && (err.name || err.error)) || '';
  const emsg = String((err && err.message) || '').toLowerCase();
  if((name === 'not-allowed' || name === 'service-not-allowed') && IosSpeech.is())
    return {kind:'err', text:'음성 인식이 막혀 있어요. ' + IosSpeech.text(), help:true};
  if(name==='NotAllowedError' && /system/.test(emsg))
    return {kind:'err', text:'윈도우(기기) 설정에서 마이크가 꺼져 있어요. 설정 → 개인 정보 및 보안 → 마이크를 켠 뒤 브라우저를 다시 열어 주세요.', help:true};
  if(name==='NotAllowedError' && /dismiss/.test(emsg))
    return {kind:'err', text:'마이크 사용을 묻는 창이 닫혔어요. 다시 시도해서 "허용"을 눌러 주세요.', help:true};
  if(name==='NotAllowedError' || name==='SecurityError' || name==='not-allowed' || name==='service-not-allowed')
    return {kind:'err', text:'마이크 권한이 차단되어 있어요. 주소창 왼쪽 아이콘에서 마이크를 "허용"으로 바꾼 뒤 새로고침해 주세요.', help:true};
  if(name==='NotFoundError' || name==='OverconstrainedError' || name==='audio-capture')
    return {kind:'err', text:'연결된 마이크를 찾지 못했어요. 마이크(헤드셋) 연결과 윈도우 마이크 설정을 확인해 주세요.', help:true};
  if(name==='NotReadableError' || name==='AbortError')
    return {kind:'err', text:'마이크를 열 수 없어요. 줌·팀즈 등 다른 프로그램이 마이크를 쓰고 있는지 확인해 주세요.', help:true};
  if(name==='network'){
    // 2026-10-22b: 엣지 사용자에게 '엣지를 쓰라'고 하던 문구를 브라우저에 맞게
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    const off = typeof navigator !== 'undefined' && navigator.onLine === false;
    if(off) return {kind:'err', text:'인터넷 연결이 끊겨 음성 인식이 멈췄어요. 연결되면 자동으로 다시 들어요. 그동안 답변은 직접 입력할 수 있어요.', help:true};
    const who = /Edg\//.test(ua) ? '마이크로소프트' : /Chrome\//.test(ua) ? '구글' : '음성 인식';
    return {kind:'err', text:`${who} 음성 인식 서버와 연결이 끊겼어요. 인터넷(와이파이)을 확인해 주세요. 회사 보안 프로그램·VPN이 막는 경우도 있어요. 답변은 직접 입력할 수도 있어요.`, help:true};
  }
  return {kind:'err', text:'마이크 오류가 발생했어요 ('+(name||'알 수 없음')+'). "마이크가 안 되나요?"를 눌러 확인해 주세요.', help:true};
}
async function startMicLevelAnim(){
  stopMicLevelAnim();
  const fill = document.getElementById('mic-level');
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    setMicCheck('err', '이 브라우저는 마이크를 지원하지 않아요. 크롬 또는 엣지를 사용해 주세요.');
    return;
  }
  { let perm = 'unknown'; try{ if(navigator.permissions && navigator.permissions.query) perm = (await navigator.permissions.query({ name:'microphone' })).state; }catch(_){}
    setMicCheck('', perm === 'prompt' ? '마이크 확인 중… 권한을 물어보면 "항상 허용"("사이트 방문 시 허용")을 눌러 주세요.' : '마이크 확인 중… (권한을 물어보면 "허용"을 눌러주세요)'); }
  try{
    const gen = (startMicLevelAnim._g = (startMicLevelAnim._g||0) + 1);
    const stream = await MicStream.get('setup');
    if(gen !== startMicLevelAnim._g){ return; }   // 그 사이 다른 마이크를 골랐으면 이건 버림 (공용 스트림은 새 요청이 다시 씀)
    if(!document.getElementById('modal-setup').classList.contains('active')){ MicStream.release('setup'); return; }   // 기다리는 사이 창을 닫음
    micCheck.stream = stream;
    const track = stream.getAudioTracks()[0];
    const devName = (track && track.label) ? track.label : '기본 마이크';
    { const st = track && track.getSettings ? track.getSettings() : {}; refreshDeviceSelects(st.deviceId, null); }
    { const dv = document.getElementById('setup-mic-dev'); if(dv) dv.textContent = devName; }
    const AC = window.AudioContext || window.webkitAudioContext;
    micCheck.ctx = new AC();
    const src = micCheck.ctx.createMediaStreamSource(stream);
    const analyser = micCheck.ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    micCheck.heard = false; micCheck.startedAt = Date.now();
    setMicCheck('warn', `"아~" 하고 소리를 내 보세요`);
    // 마이크는 열렸어도 음성 인식(말→글자)이 따로 막혀 있을 수 있어 한 번만 짧게 검사 (크롬 file:// 제한, 서버 연결 실패 등)
    if(!micCheck.srTested && (window.SpeechRecognition || window.webkitSpeechRecognition)){
      micCheck.srTested = true; micCheck.srResult = null;
      quickSpeechTest(6000, MicStream.track()).then(r=>{
        micCheck.srResult = r;
        // 트랙 시작을 지원하지 않는 휴대폰은 측정용 마이크와 겹쳐 audio-capture가 날 수 있음 → 실제 면접에서는 측정을 닫고 들으므로 막힌 걸로 보지 않음
        if(r.error === 'audio-capture' && MobileAudio.isMobile && !SR_TRACK_OK) return;
        if(!r.ok && r.error!=='timeout' && r.error!=='ended' && r.error!=='no-speech' && r.error!=='aborted'){
          const why = (r.error==='not-allowed'||r.error==='service-not-allowed') ? (location.protocol==='file:' ? '파일을 직접 연 페이지라 브라우저가 음성 인식을 막았어요' : '음성 인식 권한이 차단되어 있어요')
            : r.error==='network' ? '음성 인식 서버에 연결하지 못했어요(인터넷 연결 확인)'
            : r.error==='audio-capture' ? '다른 앱(통화·녹음·카메라 앱)이 마이크를 쓰고 있어 음성 인식을 시작하지 못했어요'
            : r.error==='language-not-supported' ? '이 브라우저가 한국어 음성 인식을 지원하지 않아요'
            : '음성 인식을 시작하지 못했어요';
          const iosHow = (r.error==='not-allowed'||r.error==='service-not-allowed') && IosSpeech.is() ? ' ' + IosSpeech.text() : '';
          // 2026-12-02 인터넷이 잠깐 끊긴 것(network)은 면접에서 다시 연결해 보므로 '직접 입력하게 돼요'라고 하지 않음
          if(r.error === 'network'){ setMicCheck('warn', '마이크는 정상이지만 음성 인식 서버에 잠깐 연결하지 못했어요. 면접에서 다시 연결해 보고, 계속 안 되면 답변을 직접 입력하도록 바꿔 드려요.'); micCheck.srBlocked = true; return; }
          setMicCheck('err', iosHow ? `마이크는 정상이지만 음성 인식이 막혀 있어요.${iosHow} 이대로 시작하면 답변을 직접 입력하게 돼요.` : `마이크는 정상이지만 ${why}. 이대로 시작하면 답변을 직접 입력하게 돼요.`);
          micCheck.srBlocked = true;
        }
      });
    }
    const loop = ()=>{
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for(let i=0;i<buf.length;i++){ const v=(buf[i]-128)/128; sum += v*v; }
      const rms = Math.sqrt(sum/buf.length);
      const pct = Math.min(100, Math.round(rms*420));
      fill.style.width = Math.max(4, pct)+'%';
      if(pct > 12 && !micCheck.heard){
        micCheck.heard = true;
        if(!micCheck.srBlocked) setMicCheck('ok', `마이크 정상 · 목소리가 잘 들려요`);
      }else if(!micCheck.heard && !micCheck.srBlocked && Date.now()-micCheck.startedAt > 6000){
        micCheck.startedAt = Date.now() + 1e12; // 한 번만 안내
        setMicCheck('warn', `소리가 감지되지 않아요. 위 "입력 장치"에서 다른 마이크를 골라 보세요.`);
      }
      micCheck.raf = requestAnimationFrame(loop);
    };
    loop();
  }catch(err){
    console.warn('[마이크 확인 실패]', err);
    const m = micErrorMessage(err);
    const blocked = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    setMicCheck(m.kind, m.text, blocked);   // 막힘은 아래 안내창이 원인과 함께 한 번만 기록
    if(blocked){ try{ MicGuard.lastMicErr = err; if(!state.flEmbed) MicGuard.open('setup', 'mic', err); }catch(_){} }   // 새 준비 화면은 3단계 안에 안내
    fill.style.width = '4%';
    { const dv = document.getElementById('setup-mic-dev'); if(dv) dv.textContent = '마이크를 찾지 못했어요'; }
  }
}
function stopMicLevelAnim(){
  if(micLevelInterval) clearInterval(micLevelInterval);
  if(micCheck.raf) cancelAnimationFrame(micCheck.raf);
  if(micCheck.stream){ try{ MicStream.release('setup'); }catch(_){} }
  if(micCheck.ctx){ try{ micCheck.ctx.close(); }catch(_){} }
  micCheck = { stream:null, ctx:null, raf:null, heard:false, startedAt:0, srTested: micCheck.srTested, srResult: micCheck.srResult, srBlocked:false };
  const fill = document.getElementById('mic-level');
  if(fill) fill.style.width='4%';
}
function recheckMic(){
  micCheck.srTested = false; micCheck.srBlocked = false;
  const sw = document.getElementById('switch-mic');
  if(document.getElementById('modal-setup').classList.contains('active') && sw && sw.classList.contains('on')) startMicLevelAnim();
}
/* ---------------- 마이크 자동 진단 ---------------- */
function browserName(){
  const ua = navigator.userAgent;
  if(/Edg\//.test(ua)) return '엣지';
  if(/Whale\//.test(ua)) return '웨일';
  if(/SamsungBrowser/.test(ua)) return '삼성 인터넷';
  if(/OPR\//.test(ua)) return '오페라';
  if(/Chrome\//.test(ua)) return '크롬';
  if(/Safari\//.test(ua)) return '사파리';
  if(/Firefox\//.test(ua)) return '파이어폭스';
  return '기타';
}
/** 음성 인식(SpeechRecognition)이 실제로 시작되는지 짧게 검사 (onstart면 성공, onerror면 코드 반환) */
function quickSpeechTest(timeoutMs, track){
  return new Promise(res=>{
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR) return res({ok:false, error:'unsupported'});
    const useTrack = !!(track && SR_TRACK_OK && track.readyState === 'live');
    let done=false; const rec = new SR(); rec.lang='ko-KR'; rec.continuous=false; rec.interimResults=false;
    const finish=(r)=>{ if(done) return; done=true; clearTimeout(t); try{ rec.onend=null; rec.abort(); }catch(_){} res(r); };
    const t=setTimeout(()=>finish({ok:false, error:'timeout'}), timeoutMs||5000);
    rec.onstart=()=>setTimeout(()=>finish({ok:true}), 400);   // 시작 직후 오류가 오는 경우를 잠깐 기다림
    rec.onerror=(e)=>finish({ok:false, error:e.error||'unknown'});
    rec.onend=()=>finish({ok:false, error:'ended'});
    try{ useTrack ? rec.start(track) : rec.start(); }catch(e){ finish({ok:false, error:'start-failed: '+(e.message||e)}); }
  });
}
let micDiagReport = '';
async function runMicDiagnostic(){
  const list = document.getElementById('mic-diag-list'), verdict = document.getElementById('mic-diag-verdict'), btn = document.getElementById('mic-diag-btn');
  list.style.display=''; list.innerHTML=''; verdict.style.display='none'; btn.disabled=true; btn.textContent='진단 중…';
  const rows=[]; const add=(kind, text)=>{ rows.push({kind,text}); list.insertAdjacentHTML('beforeend', `<li class="${kind}"><i>${kind==='ok'?'✓':kind==='bad'?'✗':kind==='warn'?'!':'·'}</i><span>${escapeHtml(text)}</span></li>`); };
  const f = {};
  f.browser = browserName(); f.isFile = location.protocol==='file:'; f.online = navigator.onLine;
  add('info', `브라우저: ${f.browser} · 열린 방식: ${f.isFile ? '파일을 직접 열음(file://)' : location.protocol.replace(':','')+' 주소'} · 인터넷: ${f.online?'연결됨':'끊김'}`);
  // 권한 상태
  try{ const st = await navigator.permissions.query({name:'microphone'}); f.perm = st.state; }catch(_){ f.perm='unknown'; }
  add(f.perm==='granted'?'ok':f.perm==='denied'?'bad':'info', `브라우저 마이크 권한: ${f.perm==='granted'?'허용됨':f.perm==='denied'?'차단됨':f.perm==='prompt'?'아직 안 물어봄(물어보면 허용 필요)':'확인 불가'}`);
  // 장치 목록
  try{ const devs = await navigator.mediaDevices.enumerateDevices(); const ins = devs.filter(d=>d.kind==='audioinput'); f.inputs = ins.length; f.labels = ins.map(d=>d.label).filter(Boolean);
    add(ins.length?'ok':'bad', `마이크 장치: ${ins.length}개 감지${f.labels.length?' ('+f.labels.join(', ')+')':''}`); }catch(e){ f.inputs=-1; add('warn','마이크 장치 목록을 읽지 못했어요: '+(e.name||e)); }
  // 실제 열기
  try{ const st = await DevicePref.audio(); const tr = st.getAudioTracks()[0]; f.gum='ok'; f.gumLabel = tr && tr.label || '';
    // 1.5초 음량 측정
    let peak=0; try{ const AC=window.AudioContext||window.webkitAudioContext; const ctx=new AC(); const an=ctx.createAnalyser(); an.fftSize=1024; ctx.createMediaStreamSource(st).connect(an); const buf=new Uint8Array(an.fftSize); const t0=Date.now();
      await new Promise(r=>{ const lp=()=>{ an.getByteTimeDomainData(buf); let sum=0; for(let i=0;i<buf.length;i++){ const v=(buf[i]-128)/128; sum+=v*v; } peak=Math.max(peak, Math.sqrt(sum/buf.length)); if(Date.now()-t0<1500) requestAnimationFrame(lp); else r(); }; lp(); }); try{ ctx.close(); }catch(_){} }catch(_){}
    f.peak = peak; st.getTracks().forEach(t=>t.stop());
    add('ok', `마이크 열기: 성공 (${f.gumLabel||'기본 마이크'}) · 1.5초 동안 입력 음량 ${peak>0.01?'감지됨':'거의 없음'}`);
  }catch(e){ f.gum = e.name||'error'; add('bad', `마이크 열기: 실패 (${f.gum}) — ${micErrorMessage(e).text}`); }
  // 음성 인식
  const sr = await quickSpeechTest(6000); f.sr = sr.ok ? 'ok' : sr.error;
  add(sr.ok?'ok':'bad', `음성 인식(말→글자) 시작: ${sr.ok?'성공':'실패 ('+sr.error+')'}`);
  // 판정
  let title='', body='', ok=false;
  if(f.gum==='ok' && sr.ok){ ok=true; title='모두 정상이에요.'; body='지금 이 브라우저에서는 마이크와 음성 인식이 모두 동작해요. 면접 화면에서 안 됐다면 "다시 확인하기"를 눌러 환경 점검을 다시 해 보시고, 그래도 안 되면 이 결과를 복사해서 보내 주세요.'; }
  else if(f.perm==='denied' || f.gum==='NotAllowedError' || f.gum==='SecurityError'){
    title='이 사이트의 마이크가 "차단"으로 저장되어 있어요.';
    body = f.isFile
      ? `${f.browser}에서 주소창에 ${f.browser==='엣지'?'edge':'chrome'}://settings/content/microphone 을 입력 → "마이크 사용이 허용되지 않은 사이트" 목록에서 file:// 로 시작하는 항목을 삭제(휴지통) → 이 창을 새로고침(F5)하고 권한을 물어보면 "허용". (파일을 직접 열면 브라우저가 권한을 오래 기억하지 않아 매번 물어볼 수 있어요.)`
      : `주소창 왼쪽 자물쇠(사이트 정보) 아이콘 → 마이크 → "허용"으로 바꾼 뒤 새로고침(F5). 안 보이면 ${f.browser==='엣지'?'edge':'chrome'}://settings/content/microphone 에서 차단 목록의 이 사이트를 삭제하세요.`;
  }
  else if(f.gum==='NotFoundError' || f.inputs===0){ title='브라우저가 마이크 장치를 찾지 못해요.'; body='윈도우 설정 → 개인 정보 및 보안 → 마이크 → "마이크 액세스"와 "데스크톱 앱에서 마이크에 액세스하도록 허용"을 모두 켠 뒤 브라우저를 완전히 닫았다가 다시 여세요. 헤드셋·USB 마이크라면 연결과 윈도우 소리 설정의 입력 장치도 확인하세요.'; }
  else if(f.gum==='NotReadableError' || f.gum==='AbortError'){ title='마이크가 있지만 열 수 없어요 (윈도우 차단 또는 다른 프로그램 사용 중).'; body='① 윈도우 설정 → 개인 정보 및 보안 → 마이크 → "데스크톱 앱에서 마이크에 액세스하도록 허용" 켜기 ② 줌·팀즈·카카오톡 통화·녹음 프로그램 종료 ③ 브라우저 완전히 종료 후 다시 열기. 회사 PC라면 보안 프로그램이 마이크를 막을 수 있어요.'; }
  else if(f.gum==='ok' && f.peak<=0.01){ title='마이크는 열렸지만 소리가 들어오지 않아요.'; body=`브라우저가 다른 마이크를 쓰고 있을 수 있어요. ${f.browser==='엣지'?'edge':'chrome'}://settings/content/microphone 맨 위에서 실제로 쓰는 마이크를 선택하고, 윈도우 소리 설정에서 입력 장치와 마이크 볼륨(음소거 아님)을 확인하세요. 음성 인식 결과: ${sr.ok?'정상':sr.error}`; if(!sr.ok) body += ' — 아래 음성 인식 안내도 확인하세요.'; }
  else if(f.gum==='ok' && !sr.ok){
    if(sr.error==='not-allowed' || sr.error==='service-not-allowed'){
      title = f.isFile && f.browser==='크롬' ? '크롬은 "파일을 직접 연" 페이지에서 음성 인식을 막는 경우가 있어요.' : '음성 인식 서비스가 허용되지 않았어요.';
      body = IosSpeech.is() ? IosSpeech.text() : f.isFile
        ? '마이크 자체는 정상인데 음성 인식(말→글자)만 막혔어요. 해결: ① 같은 파일을 엣지로 열기(엣지는 이 제한이 없어요) ② 또는 인터넷 주소(https://…)로 배포된 버전으로 접속하기(GitHub Pages 배포 = Step 5-C) ③ 급하면 면접 화면에서 답변을 직접 입력하는 방식으로 진행돼요.'
        : '사이트 권한에서 마이크를 허용으로 바꾸고 새로고침한 뒤에도 같다면 엣지로 접속해 보세요.';
    }else if(sr.error==='network'){ title='음성 인식 서버에 연결하지 못했어요.'; body='크롬의 음성 인식은 구글 서버가 필요해요. 인터넷·회사 방화벽을 확인하거나, 서버 연결 없이도 되는 엣지로 열어 주세요.'; }
    else if(sr.error==='unsupported'){ title='이 브라우저는 음성 인식을 지원하지 않아요.'; body='크롬 또는 엣지를 사용해 주세요. 지금 브라우저에서는 답변을 직접 입력하는 방식으로 면접이 진행돼요.'; }
    else if(sr.error==='audio-capture'){ title='음성 인식이 마이크를 잡지 못했어요.'; body=`${f.browser==='엣지'?'edge':'chrome'}://settings/content/microphone 에서 실제 마이크를 선택하고 브라우저를 완전히 닫았다가 다시 여세요.`; }
    else { title=`음성 인식이 시작되지 않았어요 (${sr.error}).`; body='브라우저를 완전히 닫았다가 다시 열어 보고, 그래도 안 되면 엣지로 열어 주세요. 이 결과를 복사해서 보내 주시면 원인을 찾아드릴게요.'; }
  }
  else { title='원인을 특정하지 못했어요.'; body='"결과 복사"를 눌러 내용을 보내 주세요.'; }
  verdict.style.display=''; verdict.className='diag-verdict'+(ok?' ok':''); verdict.innerHTML = '<b>'+escapeHtml(title)+'</b>'+escapeHtml(body);
  micDiagReport = `[ZAVAPASS 마이크 진단 ${new Date().toLocaleString()}]\n` + rows.map(r=>(r.kind==='ok'?'O ':r.kind==='bad'?'X ':'- ')+r.text).join('\n') + `\n판정: ${title} ${body}\nUA: ${navigator.userAgent}`;
  document.getElementById('mic-diag-copy').style.display='';
  btn.disabled=false; btn.textContent='다시 진단';
}
async function copyMicDiagnostic(){
  try{ await navigator.clipboard.writeText(micDiagReport); showToast('진단 결과를 복사했어요. 붙여넣기 해서 보내 주세요.'); }
  catch(_){ prompt('아래 내용을 복사해 주세요', micDiagReport); }
}
function openMicHelp(reason){
  if(reason && reason.length > 8) document.getElementById('mic-help-reason').textContent = reason;
  try{ MicGuard.state().then(v=>{ if(v === 'denied'){ closeMicHelp(); MicGuard.open('help'); } }); }catch(_){}
  { const mh = document.getElementById('modal-mic-help'); mh.classList.toggle('mobile', !!MobileAudio.isMobile); mh.querySelectorAll('.file-only').forEach(el=>{ el.hidden = location.protocol !== 'file:'; });
    // 보이는 단계만 1, 2, 3… 순서로 번호 다시 매김 (휴대폰은 PC 전용 단계가 빠지므로)
    let no = 0; mh.querySelectorAll('.help-step > b:first-child').forEach(b=>{ const step = b.parentElement; if(!/^\d+\.\s/.test(b.textContent)) return; if(MobileAudio.isMobile && step.classList.contains('pc-only')) return; no++; b.firstChild.textContent = b.firstChild.textContent.replace(/^\d+\./, no + '.'); });
    const subEl = mh.querySelector('.modal-head p'); if(subEl){ if(!subEl.dataset.orig) subEl.dataset.orig = subEl.textContent; subEl.textContent = MobileAudio.isMobile ? '위에서부터 순서대로 확인해 주세요. 대부분 1번에서 해결돼요.' : subEl.dataset.orig; }
  }
  document.getElementById('modal-mic-help').classList.add('active');
}
function closeMicHelp(){ document.getElementById('modal-mic-help').classList.remove('active'); }

function buildQuestionPool(field, difficulty){
  let pool = [];
  (COMMON_QA[field.id]||[]).forEach(cat=>cat.items.forEach(it=>pool.push({q:it.q, ref:it.ref, diff:it.diff})));
  if(field.group === '공공기관'){
    PUBLIC_COMMON_QA.forEach(cat=>cat.items.forEach(it=>pool.push({q:it.q, ref:it.ref, diff:it.diff})));
  }
  (EXAM_QA[field.id]||[]).forEach(it=>pool.push({q:it.q, ref:it.ref, diff:it.diff}));
  if(!pool.length && typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS){   // 2026-11-02r 클론: 문제은행이 비면 대학 기본 질문
    univMidQuestions(field.id).forEach(it=>pool.push({ q:it.q, ref:'', diff:it.diff, univ:true, role:!!it.role, mj:!!it.mj }));
  }
  for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  // 선택한 난이도를 우선 배치하고, 해당 난이도 문항이 부족하면 나머지 난이도로 채웁니다.
  const primary = pool.filter(p=>p.diff===difficulty);
  const rest = pool.filter(p=>p.diff!==difficulty);
  return primary.concat(rest);
}
function countByDifficulty(field, difficulty){
  let n = 0;
  (COMMON_QA[field.id]||[]).forEach(cat=>cat.items.forEach(it=>{ if(it.diff===difficulty) n++; }));
  if(field.group === '공공기관'){
    PUBLIC_COMMON_QA.forEach(cat=>cat.items.forEach(it=>{ if(it.diff===difficulty) n++; }));
  }
  (EXAM_QA[field.id]||[]).forEach(it=>{ if(it.diff===difficulty) n++; });
  if(!n && typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS && buildQuestionPool(field, difficulty).some(x=>x.univ)){   // 2026-11-04 대학 기본 질문으로 낼 때는 그 질문 수로
    univMidQuestions(field.id).forEach(it=>{ if(it.diff===difficulty) n++; });
  }
  return n;
}
function updateDifficultyNote(){
  const el = document.getElementById('diff-note');
  if(!el || !state.selectedField) return;
  if(state.selectedField.id === 'review'){ el.textContent = ''; return; }
  const n = countByDifficulty(state.selectedField, state.difficulty);
  if(n >= state.questionCount){
    el.textContent = `'${state.difficulty}' 난이도 문항 ${n}개 중에서 ${state.questionCount}문항이 무작위로 출제됩니다.`;
  }else{
    el.textContent = `'${state.difficulty}' 난이도 문항은 ${n}개뿐이라, 나머지는 다른 난이도에서 채워 총 ${state.questionCount}문항이 출제됩니다.`;
  }
}
const FEEDBACK_STOPWORDS = new Set(['그리고','또한','때문에','생각합니다','생각한다','생각하나요','합니다','하겠습니다','있습니다','하는','것','수','때','등','만약',
  '그런','에서','으로','에게','까지','부터','한다고','한다','하며','하고','통해','위해','대해','대한','같은','정도','경우',
  '저는','제가','것입니다','했습니다','싶습니다','싶어요','있어요','됩니다','되었습니다','않고','않는','않을','않겠습니다']);

/* 한국어 단어에서 조사를 떼어 "핵심 명사"만 남깁니다. (예: 피해자에게 → 피해자, 기록으로 → 기록)
 * 서술어(되고, 싶습니다, 선택했습니다…)나 인사말, '000' 같은 자리표시자는 키워드에서 제외합니다. */
const KO_PARTICLES = ['에게서','으로서','으로써','에서는','에게는','이라는','라는','으로','에서','에게','까지','부터','처럼','보다','이나','이며','이고','과의','와의',
  '은','는','이','가','을','를','에','의','도','와','과','로','만','나'];
const KO_PREDICATE_RE = /(습니다|십니까|합니다|입니다|됩니다|했다|한다|하고|하며|하여|해서|하는|하게|되고|되는|되어|된다|싶어|싶은|있는|없는|같은|받는|주는|드리|겠|았|었|였|니다|어요|아요|해요|세요|지요|네요|는데|면서|거나|도록|려고|으면|다고|라고)$/;
const KO_SKIP_WORDS = new Set(['안녕하십니까','안녕하세요','감사합니다','지원자','본인','자신','여러분','오늘','이번','그것','이것','저것','무엇','어떤','어떻게','왜','정말','매우','항상','많이','조금','가장']);
function koKeyword(w){
  if(!w) return '';
  if(/[0-9○◯◎xX＊*]/.test(w)) return '';          // 000입니다, ○○기관 같은 자리표시자
  if(KO_SKIP_WORDS.has(w) || FEEDBACK_STOPWORDS.has(w)) return '';
  if(KO_PREDICATE_RE.test(w)) return '';             // 서술어·활용형
  if(/(껴|져|워|쳐|려|해|돼|봐)$/.test(w) && w.length<=3) return '';   // 느껴, 어려워 같은 활용형
  let base = w;
  for(const pt of KO_PARTICLES){
    if(base.length > pt.length && base.endsWith(pt)){ base = base.slice(0, -pt.length); break; }
  }
  if(base.length >= 3 && /[한할]$/.test(base)) base = base.slice(0, -1);   // 정확한 → 정확, 신중한 → 신중
  if(base.length < 2 || KO_SKIP_WORDS.has(base) || FEEDBACK_STOPWORDS.has(base)) return '';
  return base;
}
function analyzeAnswer(userText, refText){
  if(!userText || !userText.trim()){
    return {score:0, matched:[], missed:[], noRef:false, empty:true};
  }
  const tokens = s => s.replace(/[.,!?~()·'"\-“”‘’\[\]]/g,' ').trim().split(/\s+/);
  const clean = s => tokens(s).map(koKeyword).filter(Boolean);
  if(!refText){
    return {score: effortScore(userText), matched:[], missed:[], noRef:true, empty:false};
  }
  const userWords = new Set(clean(userText));
  const refWordsAll = clean(refText);
  const refWords = [...new Set(refWordsAll)].sort((a,b)=>b.length-a.length).slice(0,10);
  if(refWords.length===0){
    return {score: effortScore(userText), matched:[], missed:[], noRef:true, empty:false};
  }
  const userJoined = ' ' + tokens(userText).join(' ') + ' ';
  const has = w => userWords.has(w) || userJoined.includes(w);
  const matched = refWords.filter(has);
  const missed = refWords.filter(w=>!has(w));
  const ratio = matched.length/refWords.length;
  const score = Math.max(20, Math.min(100, Math.round(42+ratio*58+(Math.random()*6-3))));
  return {score, matched, missed, noRef:false, empty:false};
}
/* 정해진 모범답안이 없는 질문은 "얼마나 구체적으로 답했는지"를 참고 점수로 줍니다.
 * (분량, 서로 다른 핵심 단어 수, '모르겠습니다' 같은 회피 표현) — 무작위 점수는 쓰지 않습니다. */
function effortScore(text){
  const t = (text||'').trim();
  if(!t) return 0;
  const words = t.split(/\s+/);
  const uniq = new Set(words.map(koKeyword).filter(Boolean)).size;
  let score = 30 + Math.min(35, Math.round(words.length*1.6)) + Math.min(25, uniq*3);
  if(/(모르겠|잘 모르|기억이 안|없습니다$|글쎄)/.test(t)) score -= 25;
  return Math.max(15, Math.min(90, score));
}
function computeAnswerScore(userText, refText){
  return analyzeAnswer(userText, refText).score;
}

/* ---------------- 진짜 AI 채점 (Supabase Edge Function 'grade-answer' → OpenAI) ----------------
 * 성공하면 {score, feedback, strengths, improvements}를 돌려주고,
 * 실패(미배포·네트워크·키 없음 등)하면 null을 돌려줍니다. 호출한 쪽에서 로컬 채점으로 대체합니다.
 * 실패 원인은 콘솔(console.warn)에 그대로 남기고, 첫 실패 때 한 번만 토스트로 알려줍니다.
 */
let aiGradingWarned = false;
/** 2026-12-02 다시 해도 안 되는 채점 실패(서버에 키 없음·승인 전)를 기억 (횟수 한도는 AiQuota가 면접마다 따로 기억): 답변마다 서버를 다시 부르지 않고, 결과 화면에서 '분석 다시 시도'를 띄우지 않음 */
let aiGradingDown = '';
async function gradeAnswerWithAI(question, refText, answerText, fieldName, extra){
  if(!AI_GRADING_ENABLED || !AiSwitch.on('ai_grading')) return null;
  if(aiGradingDown) return null;
  if(!AiQuota.canUse()) return null;
  try{
    extra = extra || {};
    let qtype = null; try{ qtype = (typeof Rubric !== 'undefined' && Rubric.detectType) ? Rubric.edgeType(Rubric.detectType(extra.rootQuestion || question)) : null; }catch(e){}
    const invokePromise = sb.functions.invoke('grade-answer', {
      body: { question, reference: refForAi(refText), answer: answerText, field: fieldName || '',
              field_id: state.selectedField ? state.selectedField.id : undefined, qtype: qtype || undefined,
              is_followup: !!extra.isFollowup, prior_answer: extra.priorAnswer || null,
              qb_type: extra.qbType || undefined, typed: !!extra.typed, prior_scores: extra.priorScores || undefined,   // 2026-11-05 면접 DB 5단계 A~E 채점
              qb_qid: extra.qbQid || undefined,   // 2026-11-09 대학 추가 질문: 질문 의도·평가 포인트를 피드백 참고로
              resume_summary: state.resumeText ? state.resumeText.slice(0, 1200) : null,
              interview_id: state.demoResult ? null : String(state.startTime || ''), ...aiCtx() },
    });
    const timeoutPromise = new Promise((_, reject)=>
      setTimeout(()=>reject(new Error('AI 채점 응답 시간 초과 ('+(AI_GRADING_TIMEOUT_MS/1000)+'초)')), AI_GRADING_TIMEOUT_MS));
    const { data, error } = await Promise.race([invokePromise, timeoutPromise]);
    if(error){
      // Edge Function이 4xx/5xx로 답한 경우, 본문의 error 메시지를 최대한 꺼내서 보여줍니다.
      let detail = error.message || String(error); let limitBody = null;
      try{
        if(error.context && typeof error.context.json === 'function'){
          const body = await error.context.json();
          if(body && body.error) detail = body.error;
          if(body && body.error==='limit') limitBody = body.limit || {};
        }
      }catch(_){}
      if(limitBody){ AiQuota.hit(limitBody); return null; }
      if(/API_KEY|Secret이 설정|not_approved/i.test(detail)) aiGradingDown = detail.slice(0, 120);
      throw new Error(detail);
    }
    if(data && data.limit && typeof data.limit.daily_left === 'number') AiQuota.status = Object.assign({}, AiQuota.status||{}, data.limit);
    if(!data || typeof data.score !== 'number'){
      throw new Error('AI 채점 응답 형식이 올바르지 않습니다: '+JSON.stringify(data).slice(0,200));
    }
    return {
      score: Math.max(0, Math.min(100, Math.round(data.score))),
      feedback: data.feedback || '',
      strengths: Array.isArray(data.strengths) ? data.strengths : [],
      improvements: Array.isArray(data.improvements) ? data.improvements : [],
      rewrite: data.rewrite || '',
      model: data.model || '',
      ae: data.ae && data.ae.scores ? data.ae : null,   // 2026-11-05 A~E 점수·총점·등급 (서버 프로그램이 가중치로 계산)
    };
  }catch(e){
    console.warn('[AI 채점 실패 → 로컬 채점으로 대체]', e);
    if(!aiGradingWarned){
      aiGradingWarned = true;
      showToast('AI 채점이 잠시 응답하지 않아 기본 채점으로 진행해요. 결과는 그대로 저장돼요.' + ((state.currentUser && state.currentUser.isAdmin) ? ' ('+String(e.message||e).slice(0,80)+')' : ''), 'info');
    }
    return null;
  }
}

function buildFeedbackText(analysis){
  if(analysis && analysis.hist) return analysis.aiFeedback || '';   // 2026-11-12 지난 면접 다시 보기: 저장된 피드백 글 그대로
  if(analysis.empty){
    return '답변 내용이 기록되지 않았습니다.';
  }
  if(analysis.ai && analysis.aiFeedback){
    return analysis.aiFeedback;
  }
  if(analysis.rubric){
    return Rubric.feedbackText(analysis.rubric, analysis);
  }
  if(analysis.noRef){
    const kind = analysis.followup ? '답변을 이어서 묻는 꼬리질문' : '자기소개서를 바탕으로 한 맞춤형 질문';
    if(analysis.followup && analysis.evaluation){ return `면접관 메모: ${analysis.evaluation} (참고 점수는 답변의 분량과 구체성 기준이에요.)`; }
    const s = analysis.score;
    const tail = s >= 70 ? '구체적으로 잘 답변하셨어요.'
      : s >= 45 ? '조금 더 구체적인 경험이나 이유를 덧붙이면 좋아요.'
      : '답변이 짧거나 질문을 비켜간 느낌이에요. 실제 경험을 한두 문장이라도 들어 답해 보세요.';
    return `이 질문은 ${kind}이라 정해진 모범답안이 없어서, 답변의 분량과 구체성을 기준으로 참고 점수를 드렸어요. ${tail}`;
  }
  const {score, matched, missed} = analysis;
  let opening;
  if(score>=85) opening = '핵심 내용을 폭넓게 잘 짚어 답변하셨어요.';
  else if(score>=70) opening = '전반적으로 방향은 잘 잡으셨어요.';
  else if(score>=50) opening = '답변의 큰 방향은 맞지만 조금 더 구체화가 필요해요.';
  else opening = '핵심 내용이 답변에 충분히 드러나지 않았어요.';

  const parts = [opening];
  if(matched.length){
    parts.push(`특히 '${matched.slice(0,2).join("', '")}' 같은 부분을 잘 짚어 답변하셨습니다.`);
  }
  if(missed.length){
    parts.push(`'${missed.slice(0,2).join("', '")}' 같은 내용은 답변에 없었는데, 다음엔 이 부분도 함께 언급해 보시면 더 좋은 답변이 될 거예요.`);
  }
  return parts.join(' ');
}

/* ---------------- 면접 리포트 3.0 · AI 꺼짐 피드백 엔진 (2026-10-12) ----------------
   AI 채점을 꺼도 AI와 같은 모양으로 피드백합니다: 답변 인용으로 잘한 점 → 빠진 핵심(모범답안 요점 단위) → 질문 유형·기관 관점
   → 말투 메모 + 잘한 점·보완할 점 칩 + "이렇게 말해 보세요". 브라우저 안에서만 계산(비용 0).
   기준(면접 자료 정리): 두괄식(결론 먼저) / 상황 질문 = 첫 대응 → 판단 기준(규정·절차·정확성) → 보고·협조 → 사후 확인 /
   경험 질문 = 상황은 짧게, 내가 한 행동과 결과(숫자)를 길게 / 모를 때 = 솔직히 인정 → 아는 부분 → 확인·학습 의지 /
   "성실·열심히" 같은 상투어는 근거와 함께 / 공무원 면접 평가요소(소통·공감, 헌신·열정, 창의·혁신, 윤리·책임).
   음성 인식 받아쓰기라 마침표·띄어쓰기·오탈자는 감점하지 않고, 반말·군말만 봅니다. */
const STENO_TERMS = ['속기','속기록','녹취','녹취록','회의록','조서','공판','증인','발언','정확','정확성','신속','비밀','기밀','보안','중립','공정','객관','집중','지구력','타자','속도','교정','검수','문자통역','실시간','법정','의회','국회','검찰','수사','피의자','피해자','증언','기록','원고','피고','재판','재판장','판사','검사','변호사','상임위원회','본회의','의원','질의','교육','청각','통역','자막','규정','절차','원칙','책임감','성실','꼼꼼','침착','협업','소통','의사소통','경청','정정','오탈자','속기사','회의','안건','위원장','발언자','녹음','영상','대조','검토','상급자'];
const SYN_GROUPS = [['고객','손님','이용자','민원인','소비자','방문객'],['실패','실수','좌절','못했','놓쳤','망쳤','틀렸','빠뜨','떨어졌','떨어진'],['정확','정확성','정확하게','정확히','오탈자','오류','틀리','오기'],['비밀','기밀','보안','유출','보호','누설'],['신속','빠르','속도','실시간','즉시','바로'],['집중','몰입','지구력','체력','인내'],['책임','책임감','성실','꾸준','끝까지'],['소통','의사소통','협업','협력','팀워크','경청','배려','존중','대화'],['공정','중립','객관','편향','치우치'],['규정','절차','원칙','매뉴얼','지침','법','기준'],['경험','경력','실무','현장','사례','실제'],['교육','훈련','학습','공부','자격','자격증','연습'],['침착','차분','안정','냉정','당황하지'],['확인','검토','검수','교정','점검','대조','재확인','체크'],['기록','속기록','녹취록','회의록','조서','문서'],['상사','선배','동료','팀장','조직','상급자','팀원'],['보고','공유','전달','안내','알리','알려','말씀드리'],['개선','보완','수정','발전','성장','고치','고쳐'],['이해','파악','판단','분석'],
  ['스트레칭','운동','체조','휴식','쉬는','쉬어','루틴'],['자세','받침대','장비','의자','키보드','도구','마우스'],['치료','병원','진료','물리치료'],['통증','아프','아파','부상','손목','어깨'],['녹음','영상','녹취','재생','다시 들'],['미리','사전','준비','예습','정리해 두','숙지','익혀'],['숫자','수치','통계','단위','금액'],['약어','영문','용어','외래어','약자','기호'],['정정','바로잡','고치','수정'],['발언자','발언권','화자','발언 순서'],['메모','표시','적어 두','체크해'],['의도','뜻','취지','기대'],['정중','예의','공손'],['일정','교대','분담','조정'],['장애','청각','학생'],['경청','들어','듣고','귀 기울','물어','묻고','여쭤'],['불만','민원','이의','불편'],['배운','배웠','배우','깨달','교훈'],['어려웠','어려운','어렵','힘들'],['협력','협조','도와','함께'],['맡은','맡았','담당','역할'],['다르게','달리','바꾸','바꿔','달라','바뀌','변했','변화'],['골라','고르','골랐','꼽아','꼽는'],['다룰','다루','다뤄','다뤘'],['보람','뿌듯','기뻤'],['계기','처음','시작'],['실수','오류','잘못','틀린'],['바로잡','정정','고쳤','수정'],['근거','이유','때문']];

/* ---- 낱말 → 어간 (조사·어미를 두 번까지 떼어 냄: 상급자에게 → 상급자, 알리고 → 알리, 관리하겠습니다 → 관리) ---- */
const LF_END = /(하겠습니다|겠습니다|했습니다|하였습니다|습니다|합니다|입니다|됩니다|십시오|한다면|다면|마다|에는|에서는|하였|하여|하고|하며|하면|하는|하게|하기|하지|해서|했던|했고|되는|되고|되어|으로|에서|에게|까지|부터|처럼|보다|라고|이라|이고|이며|들이|들을|들은|들의|을|를|은|는|이|가|에|의|도|와|과|로|고|며|면|서|게|지|요|다|한|할|된|함)$/;
const LF_WEAK = new Set(['먼저','그런','이런','평소','그래도','다만','또한','그리고','특히','반드시','가장','정말','함께','위해','통해','대해','같은','다른','모든','많이','바로','이후','경우','부분','생각','업무','속기','속기사','기록','내용','저희','우리','본인','지원자','하나','한번','다시','계속','위한','대한','있는','없는','사람','그것','이것','정도','시간','항상','더욱','이번','지금','그때','실제','실제로','진짜','이를','그만큼','따라','때문','때문에','하는','되는','있습니','합니','입니','생각합','것입','수','것','때','등','및','중','후','전','더','잘','꼭','제','저','그','이','일','말','점','곳','분','있','없','되','하','같','싶','아니','이상','이라고','라고','겁니','거예','거구','정도로','하고','하며','최대한','일단','우선','좀','이제','그냥','생기','않도록','않고','않는','않을','않게','대해서','관련','통한','하기보다','보다는','이라는','라는','되도록','되면','하면','그러면','그래','다음']);
function lfStem(w){
  let s = String(w||'').replace(/[^가-힣A-Za-z0-9]/g,''); if(s.length < 2) return '';
  for(let k=0;k<2;k++){
    const m = s.match(LF_END); if(!m) break;
    if(s.length - m[0].length >= 2){ s = s.slice(0, -m[0].length); continue; }
    // 2026-12-02 두 번째로 뗄 때는 남김: 예전엔 태도는 → 태도 → ('도'를 조사로 보고) 지움, 중요하게 → 중요 → 지움, 평가를 → 평가 → 지움
    //   → 질문의 '태도·중요·평가·속도·필요' 같은 2글자 낱말이 빠져, 질문을 그대로 되받은 답도 관련 낱말 0개로 봤음
    if(k > 0) break;
    if(s.length <= 3 || /니다$/.test(m[0])) return '';   // 일이·있게·뒤에, 받겠습니다 같은 한 글자 + 조사/어미
    break;
  }
  if(s.length === 2 && /[긴한된던진린운른]$/.test(s)) return '';   // 생긴·정한 같은 꾸밈말
  return s;
}
function lfStems(text){
  const out = [];
  String(text||'').replace(/[“”"'‘’()\[\]·…]/g,' ').split(/[\s,./!?~]+/).forEach(w=>{ const s = lfStem(w); if(s && s.length>=2 && !LF_WEAK.has(s) && !/^\d+$/.test(s)) out.push(s); });
  return out;
}
const LF_FILLERS = ['어','음','음음','으음','어어','에','아','저기','뭐','막','이제','약간','그러니까','그니까','뭐랄까','그냥','좀','일단은','요런','이런저런'];
const LF = {
  /** 답변 앞뒤 정리: 군말 빼기, "되면은 → 되면" 같은 말버릇 다듬기 (인용·예시 문장에 사용) */
  clean(t){
    return ' ' + String(t||'').replace(/\s+/g,' ') + ' ';
  },
  tidy(t){
    let s = ' ' + String(t||'').replace(/\s+/g,' ').trim() + ' ';
    s = s.replace(/(^|\s)(어+|음+|으음|에|저기|뭐|막|이제|약간|그니까|뭐랄까|좀|일단은?|요런|아+)(?=[\s,.])/g, ' ');
    s = s.replace(/되면은/g,'되면').replace(/하면은/g,'하면').replace(/거구요|거고요/g,'것이고').replace(/같구요|같고요/g,'같고').replace(/하구요|하고요/g,'하고').replace(/\s+([,.?!])/g,'$1');
    return s.replace(/\s+/g,' ').trim();
  },
  ns(t){ return String(t||'').replace(/[^가-힣A-Za-z0-9]/g,''); },
  /** 어간 하나가 답변에 있는지 (같은 뜻 묶음 포함) */
  has(ansNs, stem){
    if(!stem) return false;
    if(ansNs.includes(stem)) return true;
    if(stem.length >= 4 && ansNs.includes(stem.slice(0, 3))) return true;
    const gs = SYN_GROUPS.filter(g=>g.some(w=>w.length>=2 && (stem.includes(w) || (w.includes(stem) && stem.length>=2))));
    return gs.some(g=>g.some(w=>ansNs.includes(w.replace(/\s/g,''))));
  },
  /** 모범답안 → 요점(문장·쉼표 단위) */
  points(ref){
    const raw = String(ref||'').replace(/[“”"]/g,'').replace(/\s+/g,' ').trim(); if(!raw) return [];
    const sents = raw.split(/(?<=[.!?])\s+|(?<=니다)\s+(?=[가-힣])/).map(s=>s.trim()).filter(Boolean);
    const out = [];
    sents.forEach(s=>{
      const parts = s.split(/,\s*/).map(x=>x.trim()).filter(Boolean);
      parts.forEach((p, j)=>{
        const keys = [...new Set(lfStems(p))].sort((a,b)=>b.length-a.length).slice(0,5);
        if(!keys.length) return;
        if(keys.length === 1 && out.length && j > 0){ const last = out[out.length-1]; last.text += ', ' + p; last.keys = [...new Set(last.keys.concat(keys))].slice(0,6); return; }
        out.push({ text: p, keys, last: j === parts.length-1, fut: /겠습니다\.?$/.test(s) });
      });
    });
    return out.slice(0, 6);
  },
  cover(points, answer){
    const a = this.ns(answer);
    return points.map(p=>{
      const hits = p.keys.filter(k=>this.has(a, k));
      const need = p.keys.length >= 4 ? 2 : 1;
      return Object.assign({}, p, { hits, covered: hits.length >= need, partial: hits.length >= 1 && hits.length < need });
    });
  },
  /** 모범답안 구절 → 따옴표 안에 넣기 좋은 짧은 평서형 ("하겠습니다" → "하겠다") */
  plain(s, max){
    let t = String(s||'').replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'').replace(/^(그래서|그리고|또한|다만|특히|그래도|하지만|따라서|그러므로|먼저|우선|이를 위해)\s+/,'');
    t = t.replace(/하겠습니다$/,'하겠다').replace(/겠습니다$/,'겠다').replace(/했습니다$/,'했다').replace(/었습니다$/,'었다').replace(/았습니다$/,'았다').replace(/생각합니다$/,'생각한다').replace(/(중요|필요|가능|분명|명확|정확|확실|당연|소중|적합|적절|충분|부족|익숙|유용|신중|성실|꼼꼼|정직|투명|공정|원활|신속|철저|필수적|기본적|핵심적)합니다$/,'$1하다').replace(/합니다$/,'한다').replace(/입니다$/,'이다').replace(/됩니다$/,'된다').replace(/습니다$/,'다');
    max = max || 36;
    if(t.length > max){ const cut = t.lastIndexOf(' ', max); t = t.slice(0, cut > max*0.5 ? cut : max) + '…'; }
    return t;
  },
  /** 모범답안 구절을 이어 말하기 형태로 ("관리하겠습니다" → "관리하고") */
  connective(s){
    let t = String(s||'').trim().replace(/[.!?]+$/,'');
    if(/(하겠습니다|합니다|했습니다)$/.test(t)) return t.replace(/(하겠습니다|합니다|했습니다)$/,'하고');
    if(/되겠습니다$/.test(t)) return t.replace(/되겠습니다$/,'되고');
    if(/겠습니다$/.test(t)) return t.replace(/겠습니다$/,'고');
    if(/입니다$/.test(t)) return t.replace(/입니다$/,'이고');
    if(/됩니다$/.test(t)) return t.replace(/됩니다$/,'되고');
    if(/습니다$/.test(t)) return t.replace(/습니다$/,'고');
    return t;
  },
  finalize(s, fut){
    let t = String(s||'').trim().replace(/[.!?]+$/,'');
    if(/(니다|니까|세요|어요|아요|해요)$/.test(t)) return t + '.';
    const m = t.match(/^(.*?)(이고|이며|하고|하며|되고|되며|고|며)$/);
    if(m){
      const st = m[1], e = m[2];
      if(e==='이고'||e==='이며') return st + '입니다.';
      if(e==='하고'||e==='하며') return st + (fut ? '하겠습니다.' : '합니다.');
      if(e==='되고'||e==='되며') return st + (fut ? '되겠습니다.' : '됩니다.');
      if(fut) return st + '겠습니다.';
      const last = st.slice(-1);
      if(this.batchim(last)) return st + '습니다.';
      const code = last.charCodeAt(0); if(code >= 0xAC00 && code < 0xD7A4) return st.slice(0,-1) + String.fromCharCode(code + 17) + '니다.';
      return st + '습니다.';
    }
    return t + '.';
  },
  /** "이렇게 말해 보세요": 지원자가 짚은 요점 1개 + 빠진 요점 1~2개를 모범답안 순서대로 이어 붙임 */
  refRewrite(cov){
    if(!cov || !cov.length) return '';
    const firstHit = cov.findIndex(p=>p.covered);
    const miss = cov.map((p,i)=>i).filter(i=>!cov[i].covered);
    let pick = [];
    if(firstHit >= 0) pick.push(firstHit);
    miss.sort((a,b)=>cov[a].hits.length - cov[b].hits.length || a-b).slice(0, pick.length ? 1 : 2).forEach(i=>pick.push(i));
    if(pick.length < 2) cov.forEach((p,i)=>{ if(pick.length < 2 && !pick.includes(i)) pick.push(i); });
    pick = [...new Set(pick)].sort((a,b)=>a-b);
    const build = arr=>arr.map((i, k)=>{ let t = cov[i].text.trim(); if(k > 0) t = t.replace(/^(그래서|그리고|또한|다만|특히|그래도|하지만|따라서|그러므로|먼저|우선)\s+/,''); return k < arr.length-1 ? this.connective(t) : this.finalize(t, cov[i].fut); }).join(', ');
    let out = build(pick);
    if(out.length > 140 && pick.length > 1){ const alt = build([pick[pick.length-1]]); out = alt.length >= 20 ? alt : out; }
    if(out.length > 170) out = this.finalize(cov[pick[0]].text, cov[pick[0]].fut);
    return out;
  },
  /** 지원자 답변 인용 (말끝은 그대로, 길면 줄임) */
  quote(s, max){
    let t = String(s||'').replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'');
    max = max || 28;
    if(t.length > max){ const cut = t.lastIndexOf(' ', max); t = t.slice(0, cut > max*0.5 ? cut : max) + '…'; }
    return t;
  },
  batchim(ch){ const code = String(ch||'').charCodeAt(0) - 0xAC00; return code >= 0 && code < 11172 && code % 28 !== 0; },
  /** 빠진 요점 → 칩용 짧은 명사구 ("상급자·치료 넣기") */
  chip(p){
    const t = String(p.text||'');
    const MAP = [[/(미리|사전|회의 전|안건 자료)/,'사전 준비 넣기'],[/(상급자|보고하|보고를|알리)/,'상급자 보고 넣기'],[/(녹음|영상|대조)/,'녹음·자료 대조 넣기'],[/(경청|의견)/,'경청 단계 넣기'],[/(스트레칭|자세|예방)/,'평소 예방 넣기'],[/(일정|공백)/,'업무 공백 대책 넣기'],[/(회복|복귀)/,'복귀 후 각오 넣기'],[/(기준|규정|원칙|절차)/,'판단 기준 넣기'],[/(재검토|검토|확인)/,'재확인 단계 넣기'],[/(의도|이해하려)/,'상대 의도 파악 넣기'],[/(정중|예의)/,'정중한 전달 넣기'],[/(이유|때문)/,'이유 한 가지 넣기'],[/(제도|이란|단체입니다|말합니다)/,'정의 한 문장 넣기'],[/(책임|신뢰)/,'책임감의 근거 넣기'],[/(정확|보존)/,'정확한 기록의 의미 넣기'],[/(익히|배우|공부)/,'배우려는 계획 넣기']];
    const hit = MAP.find(([re])=>re.test(t)); if(hit) return hit[1];
    const ns = String(t).split(/\s+/).filter(w=>!/(진|린|한|된|운|는|던|른|할|일|히|게|이|리)$/.test(w.replace(/[^가-힣]/g,''))).map(koKeyword).filter(k=>k && !LF_WEAK.has(k)).slice(0,2);
    return ns.length ? `${ns.join('·')} 넣기` : '빠진 요점 넣기';
  },
  josa(w, a, b){ const c = String(w||'').replace(/[^가-힣]/g,'').slice(-1); if(!c) return a; const code = c.charCodeAt(0) - 0xAC00; return (code >= 0 && code % 28 !== 0) ? a : b; },
};

/* ---- 질문 유형별 체크리스트: [보이는 이름, 잘했을 때 칩(12자 안), 보완 행동(18자 안), 판정] ---- */
const LF_CK = (label, good, act, fn)=>({ label, good, act, fn });
const QTYPE_INFO = {
  intro: { label:'자기소개', range:[180,450], view:'자기소개는 "한 줄 강점 → 그 강점을 보여 주는 경험(숫자) → 입사 후 각오" 순서로 1분 안에 말하면 면접관 기억에 남아요.', check:[
    LF_CK('한 줄 소개', '한 줄 소개', '첫 문장에 강점 한 줄', a=>/(입니다|지원자|속기사)/.test(a.lead)),
    LF_CK('지원 분야와 연결', '분야와 연결', '지원 기관과 연결하기', a=>a.domain>=1),
    LF_CK('강점의 근거 경험', '근거 경험 제시', '근거 경험 한 가지 추가', a=>a.exp),
    LF_CK('숫자로 구체화', '숫자로 구체화', '기간·자격·횟수 넣기', a=>a.numbers>0),
    LF_CK('입사 후 각오', '각오로 마무리', '마지막에 각오 한 문장', a=>a.closing) ] },
  motive: { label:'지원 동기', range:[160,400], view:'지원 동기는 "왜 하필 이 기관인지"가 첫 문장에 나와야 다른 지원자와 구분되고, 계기·준비 과정·입사 후 목표가 뒤를 받쳐 줘야 해요.', check:[
    LF_CK('이 기관이어야 하는 이유', '기관 이유 제시', '왜 이 기관인지 먼저', a=>a.org && /(때문|이유|매력|의미|가치|중요|보람|공공|역사|공식)/.test(a.text)),
    LF_CK('직무 이해', '직무 이해', '맡을 업무를 구체적으로', a=>a.domain>=2),
    LF_CK('계기·준비 과정', '계기·준비 과정', '계기·준비 과정 추가', a=>/(계기|처음|준비|공부|자격|연습|취득|수료|경험|보면서|알게)/.test(a.text)),
    LF_CK('입사 후 목표', '입사 후 목표', '입사 후 목표 한 문장', a=>a.closing) ] },
  experience: { label:'경험', range:[200,480], view:'경험 질문은 상황은 한두 문장으로 짧게, "내가 한 행동"과 "결과(숫자·사실)"를 길게 말하는 것이 핵심이에요(STAR).', check:[
    LF_CK('상황(언제·어디서)', '상황 설명', '언제·어디서를 한 줄로', a=>a.when),
    LF_CK('내가 한 행동', '본인 행동 중심', '내가 한 행동 중심으로', a=>a.myAction),
    LF_CK('결과(숫자·사실)', '결과 제시', '결과를 숫자로 말하기', a=>a.result),
    LF_CK('배운 점·직무 연결', '직무와 연결', '배운 점을 업무와 연결', a=>a.learn || a.domain>=2) ] },
  situation: { label:'상황 대처', range:[150,400], view:'상황 질문은 "먼저 무엇을 하고 → 어떤 기준(규정·정확성)으로 판단하고 → 누구에게 알리고 → 끝난 뒤 무엇을 확인하는지" 순서로 답하면 판단력이 잘 드러나요.', check:[
    LF_CK('첫 대응(무엇부터)', '첫 대응 제시', '가장 먼저 할 일부터', a=>a.firstStep),
    LF_CK('판단 기준(규정·정확성)', '판단 기준 제시', '판단 기준(규정) 밝히기', a=>a.principle),
    LF_CK('보고·협조', '보고·협조 언급', '상급자 보고·협조 넣기', a=>a.report),
    LF_CK('사후 확인·재발 방지', '사후 조치 언급', '사후 확인 단계 추가', a=>a.after) ] },
  method: { label:'방법·전략', range:[130,380], view:'방법을 묻는 질문은 "방법 한 줄 → 단계별 절차 → 실제로 해 본 사례와 효과" 순서로 말하면 실제로 해 본 사람처럼 들려요.', check:[
    LF_CK('방법 먼저', '방법 먼저 제시', '방법을 첫 문장에', a=>a.conclusionFirst),
    LF_CK('단계별 절차', '단계별 설명', '먼저·다음·마지막 순서로', a=>a.steps),
    LF_CK('실제로 해 본 사례', '실천 사례', '실제로 해 본 사례 추가', a=>a.exp),
    LF_CK('효과·결과', '효과 제시', '효과를 숫자로 말하기', a=>a.result) ] },
  knowledge: { label:'직무 지식', range:[120,350], view:'지식 질문은 첫 문장에 정의를 말하고, 핵심 요소 두세 가지와 지원 업무에서 왜 중요한지를 덧붙이면 돼요. 모르면 아는 부분까지만 솔직하게 말하는 편이 낫습니다.', check:[
    LF_CK('첫 문장에 정의', '정의부터 제시', '첫 문장에 정의부터', a=>a.defFirst),
    LF_CK('핵심 요소', '핵심 요소 언급', '빠진 핵심 요소 추가', a=>a.refCov==null ? a.domain>=2 : a.refCov>=0.5),
    LF_CK('업무와 연결', '업무와 연결', '지원 업무와 연결하기', a=>/(속기|기록|회의록|조서|발언|받아|업무|직무|회사|기관|고객|현장)/.test(a.text) && a.sentences>=2) ] },
  value: { label:'태도·가치관', range:[130,380], view:'태도·가치관 질문은 입장을 첫 문장에 밝히고, 이유와 "실제로 그렇게 했던 사례"를 붙여야 말뿐인 답으로 들리지 않아요.', check:[
    LF_CK('입장 먼저', '입장 먼저 제시', '입장을 첫 문장에', a=>a.conclusionFirst),
    LF_CK('이유', '이유 제시', '이유 한 가지 덧붙이기', a=>a.reason),
    LF_CK('실천 사례', '실천 사례', '실천 사례 한 가지 추가', a=>a.exp),
    LF_CK('업무와 연결', '업무와 연결', '지원 업무와 연결하기', a=>a.domain>=1) ] },
  personality: { label:'성격·장단점', range:[150,400], view:'성격 질문은 특성을 한 단어로 먼저 말하고, 그걸 보여 주는 일화 하나를 붙이면 돼요. 단점이라면 보완 노력과 그 결과까지 말해야 해요.', check:[
    LF_CK('특성 한마디', '특성 먼저 제시', '특성을 한 단어로 먼저', a=>a.conclusionFirst),
    LF_CK('근거 일화', '근거 일화', '근거 일화 한 가지', a=>a.exp),
    LF_CK('보완 노력·결과', '보완 노력 제시', '보완 노력과 결과 추가', a=>a.weakQ ? (/(보완|개선|노력|고치|연습|줄이|바꾸)/.test(a.text) && (a.result||a.numbers>0)) : (a.result || a.numbers>0 || a.report)),
    LF_CK('업무와 연결', '업무와 연결', '지원 업무와 연결하기', a=>a.domain>=1) ] },
  plan: { label:'계획·자기계발', range:[130,350], view:'계획 질문은 "목표 → 구체적인 방법(주기·기간) → 기관에 주는 도움" 순서로 말해야 실천할 사람처럼 들려요.', check:[
    LF_CK('목표 한 문장', '목표 제시', '목표를 첫 문장에', a=>a.conclusionFirst),
    LF_CK('구체적 방법', '방법 제시', '방법·주기를 구체적으로', a=>/(매일|매주|매달|꾸준히|공부|연습|자격|교육|과정|읽|정리|기록|훈련|스터디)/.test(a.text)),
    LF_CK('기간·수치', '수치 목표', '기간·수치 목표 넣기', a=>a.numbers>0),
    LF_CK('기관 기여', '기여 방향', '기관에 주는 도움 말하기', a=>/(기여|도움|보탬|신뢰|믿고|역할|되겠습니다)/.test(a.text)) ] },
  closing: { label:'마지막 할 말', range:[60,250], view:'마지막 할 말은 감사 인사 → 기억에 남길 강점 하나 → 각오 순서로 30초 안에 끝내는 것이 좋아요.', check:[
    LF_CK('감사 인사', '감사 인사', '감사 인사로 시작', a=>/(감사|고맙)/.test(a.text)),
    LF_CK('강점 한 가지', '강점 각인', '강점 한 가지 다시 말하기', a=>a.domain>=1 || /(강점|장점)/.test(a.text)),
    LF_CK('각오', '각오로 마무리', '각오 한 문장으로 끝내기', a=>a.closing) ] },
  general: { label:'일반', range:[130,400], view:'결론을 먼저 말하고 이유와 예시를 붙이는 두괄식으로 답하면 면접관이 핵심을 놓치지 않아요.', check:[
    LF_CK('결론부터', '결론 먼저 제시', '결론부터 말하기', a=>a.conclusionFirst),
    LF_CK('이유', '이유 제시', '이유 한 가지 덧붙이기', a=>a.reason),
    LF_CK('예시·경험', '예시 제시', '예시·경험 추가', a=>a.exp),
    LF_CK('마무리', '마무리', '한 문장으로 마무리', a=>a.closing) ] },
  followup: { label:'꼬리질문', range:[70,300], view:'꼬리질문은 면접관이 짚은 것(근거·결과·역할 등)을 첫 문장에 바로 답하는 것이 핵심이에요. 앞 답변을 되풀이하면 감점 요인이 됩니다.', check:[] },
};
/* 꼬리질문이 요구하는 것 → 판정과 예시 틀 */
const LF_DEMAND = [
  // 2026-10-12: 실제 면접 후기에서 면접관이 이어 물은 꼬리질문
  { id:'persist', re:/(계속 같은 주장|모두 반대한다면|친한 동료라도|그래도 상대가)/, label:'원칙 지키기', act:'원칙 + 이유 + 대안 순서로', fn:a=>(a.principle || a.reason) && !/(그냥\s*따르|어쩔\s*수\s*없)/.test(a.text), tpl:'그래도 원칙은 지키겠습니다. [이유] 때문이고, 대신 [상대를 도울 다른 방법]을 함께 찾겠습니다.' },
  { id:'other',   re:/(다른 경험도)/, label:'다른 경험', act:'다른 경험 하나 더 말하기', fn:a=>a.exp && (a.when || a.myAction), tpl:'또 다른 경험으로는 [언제·어디서] [상황]에서 제가 [한 행동]을 했던 일이 있습니다.' },
  { id:'regret',  re:/(아쉬웠던 점)/, label:'아쉬운 점과 보완', act:'아쉬운 점 → 지금의 보완', fn:a=>/(아쉬|부족|다시|보완|다음에는|이후로)/.test(a.text), tpl:'아쉬웠던 점은 [부족했던 부분]이었고, 그 뒤로는 [보완한 방법]을 지키고 있습니다.' },
  { id:'own',     re:/(담당자로서 직접)/, label:'내가 할 일', act:'내가 직접 할 일부터', fn:a=>a.myAction || a.firstStep, tpl:'담당자로서 먼저 [직접 할 일]을 하고, [결과 확인 방법]으로 점검하겠습니다.' },
  { id:'cert',    re:/(자격증 말고)/, label:'실무 경험', act:'실제로 해 본 실무 말하기', fn:a=>a.exp && /(해\s*봤|해\s*본|했습니다|맡았|작성했|정리했|연습했)/.test(a.text), tpl:'[언제] [어떤 일·과제]에서 [지원 직무와 비슷한 일]을 직접 해 봤습니다.' },
  { id:'concrete',re:/(실제 업무 장면으로|구체적으로 어떤 일)/, label:'실제 장면', act:'실제 장면 하나로 말하기', fn:a=>a.exp || a.numbers>0, tpl:'예를 들어 [실제 장면]에서 [한 행동]을 했고, [결과]가 있었습니다.' },
  { id:'motive2', re:/(다른 기관도 지원)/, label:'이 기관이어야 하는 이유', act:'왜 꼭 이곳인지 말하기', fn:a=>a.org && (a.reason || a.domain>=2), tpl:'[이 기관만의 업무 특징] 때문에 제 최종 목표는 이곳입니다. [준비해 온 과정]도 이 일을 위한 것이었습니다.' },
  { id:'reason',  re:/(근거|이유는 무엇|확신하는 이유|나은 이유|왜 그렇게|이유를)/, label:'근거 제시', act:'근거를 첫 문장에', fn:a=>a.reason || a.principle, tpl:'그렇게 판단한 근거는 [근거 한 가지]입니다. 실제로 [사례]에서 [결과]가 있었습니다.' },
  { id:'result',  re:/(결과는|결과를|증명|수치나 사실|무엇이 달라졌)/, label:'결과 제시', act:'결과를 숫자로 말하기', fn:a=>a.result || a.numbers>0, tpl:'그 결과 [수치·사실]이 달라졌고, 이후에도 [바뀐 방식]을 계속 지키고 있습니다.' },
  { id:'role',    re:/(기여한 부분|맡았던 역할|본인이 한 일|본인의 역할)/, label:'본인 역할 구분', act:'내가 한 일만 따로 말하기', fn:a=>a.myAction, tpl:'제가 맡은 부분은 [본인 역할]이었고, 특히 [직접 한 행동]은 제가 주도했습니다.' },
  { id:'learning',re:/(배운 점|달라진 점|교훈)/, label:'배운 점', act:'배운 점과 바뀐 습관 말하기', fn:a=>a.learn, tpl:'그 경험으로 [배운 점]을 배웠고, 지금은 [달라진 업무 습관]을 지키고 있습니다.' },
  { id:'hardship',re:/(어려웠던 점|힘들었던 점)/, label:'어려움과 해결', act:'어려움 → 해결 순서로', fn:a=>/(어려|힘들|부담|문제)/.test(a.text) && /(해결|극복|그래서|덕분|바꾸|개선|노력)/.test(a.text), tpl:'가장 어려웠던 점은 [어려움]이었고, [해결 방법]으로 [결과]를 얻었습니다.' },
  { id:'priority',re:/(우선순위|포기하고)/, label:'우선순위 기준', act:'우선순위 기준 밝히기', fn:a=>a.principle || /(우선|먼저|중요)/.test(a.text), tpl:'저는 [가장 중요한 기준]을 먼저 지키고, [덜 급한 일]은 [방법]으로 조정하겠습니다.' },
  { id:'retro',   re:/(다시 그 상황|다르게|또 겪는다면)/, label:'다르게 할 점', act:'다르게 할 점 한 가지', fn:a=>a.firstStep || /(다르게|이번에는|그때보다|더 일찍|미리)/.test(a.text), tpl:'다시 그 상황이 온다면 [다르게 할 점]부터 하겠습니다. 그러면 [기대 효과]를 얻을 수 있기 때문입니다.' },
  { id:'coop',    re:/(협력|주변 사람|동료가 어려움)/, label:'협력 방법', act:'협력한 방법 구체적으로', fn:a=>a.report && (a.myAction || a.firstStep), tpl:'[동료·상사]와 [공유·분담한 방법]으로 협력했고, 그 덕분에 [결과]를 얻었습니다.' },
  { id:'risk',    re:/(단점이나 위험|실패했다면|틀렸을 가능성|가장 약한)/, label:'위험과 보완책', act:'위험과 보완책 함께 말하기', fn:a=>/(단점|위험|부족|약한|실수|틀릴|문제)/.test(a.text) && /(보완|대비|그래서|확인|줄이)/.test(a.text), tpl:'[단점·위험]이 있을 수 있어서, [보완책]을 함께 두겠습니다.' },
  { id:'counter', re:/(반론|반대 입장)/, label:'반론 인정', act:'반론 인정 후 내 기준', fn:a=>/(반대|반론|다른 의견|그럴 수|물론)/.test(a.text), tpl:'[반대 입장]이라는 의견도 있을 수 있지만, [제 판단 기준] 때문에 저는 이 방법이 낫다고 봅니다.' },
  { id:'example', re:/(구체적인 사례|풀어서|자세히|원론적인|실제로 본인이)/, label:'구체 사례', act:'언제·무엇을 했는지 말하기', fn:a=>a.exp && (a.when || a.numbers>0), tpl:'예를 들어 [언제·어디서] [상황]에서 제가 [한 행동]을 했고, [결과]가 있었습니다.' },
  { id:'summary', re:/(한 문장으로|결론이 무엇|핵심만)/, label:'한 문장 결론', act:'한 문장으로 결론 말하기', fn:a=>a.sentences<=2 && a.conclusionFirst, tpl:'한 문장으로 말씀드리면, [핵심 결론]입니다.' },
  { id:'time',    re:/(얼마나 걸렸|시간이 절반|시간 관리)/, label:'기간·시간 관리', act:'기간과 관리 방법 말하기', fn:a=>a.numbers>0 || /(기간|일정|마감|시간)/.test(a.text), tpl:'[기간]이 걸렸고, [시간 관리 방법]으로 일정을 맞췄습니다.' },
  { id:'apply',   re:/(업무에서 어떻게|업무에 어떻게|적용|도움이 될)/, label:'업무 적용', act:'지원 업무 장면과 연결', fn:a=>a.domain>=2, tpl:'이 경험은 [지원 업무 장면]에서 [구체적으로 쓰일 점]으로 이어질 것입니다.' },
  { id:'motive',  re:/(계기)/, label:'계기', act:'계기가 된 장면 말하기', fn:a=>a.exp || a.when, tpl:'그렇게 생각하게 된 계기는 [구체 경험]입니다. 그때 [느낀 점]이 지금의 기준이 되었습니다.' },
  { id:'pressure',re:/(상급자가 다른|지시)/, label:'원칙과 존중', act:'존중 + 원칙 + 근거 순서로', fn:a=>(a.report || /(지시|따르|존중)/.test(a.text)) && (a.principle || a.reason), tpl:'먼저 상급자의 지시를 존중하되, [원칙·규정]에 어긋난다면 근거를 들어 정중히 말씀드리겠습니다.' },
  { id:'error',   re:/(실수나 오류|바로잡)/, label:'실수와 바로잡은 방법', act:'실수 → 바로잡은 방법 순서로', fn:a=>/(실수|오류|틀|잘못|어려운)/.test(a.text) && /(바로잡|정정|수정|고치|확인|공부|보완|찾아)/.test(a.text), tpl:'[어떤 실수]가 있었는데, [발견한 방법]으로 알아차려 [바로잡은 방법]으로 정정했습니다. 이후 [재발 방지 습관]을 지키고 있습니다.' },
  { id:'joy',     re:/(보람)/, label:'보람 장면', act:'보람을 느낀 장면 말하기', fn:a=>a.exp, tpl:'가장 보람 있었던 순간은 [장면]이었습니다. [이유] 때문에 이 일을 계속하고 싶다고 느꼈습니다.' },
  { id:'first',   re:/(가장 먼저)/, label:'첫 대응', act:'가장 먼저 할 일부터', fn:a=>a.firstStep, tpl:'가장 먼저 [첫 대응]을 하겠습니다. 그래야 [이유]이기 때문입니다.' },
  { id:'principle',re:/(규정이나 원칙|기준이 되는)/, label:'판단 기준', act:'규정·원칙 이름 말하기', fn:a=>a.principle, tpl:'판단 기준은 [규정·원칙]입니다. 그래서 [구체 행동]을 하겠습니다.' },
  { id:'report',  re:/(보고하시겠|보고하실|알리시겠|알리실)/, label:'보고 시점·방법', act:'언제·누구에게 보고할지', fn:a=>a.report, tpl:'[시점]에 [상급자]께 [내용]을 바로 보고하고, 지시에 따라 처리하겠습니다.' },
  { id:'after',   re:/(사후|재발|해결되지 않으면)/, label:'사후 조치', act:'끝난 뒤 확인 단계 말하기', fn:a=>a.after, tpl:'끝난 뒤에는 [확인 방법]으로 다시 점검하고, [재발 방지책]을 기록해 두겠습니다.' },
  { id:'jobwhy',  re:/(속기 업무에서는 왜|속기 업무와 연결)/, label:'업무 연결', act:'지원 업무 장면과 연결', fn:a=>a.domain>=2, tpl:'지원 업무에서는 [이유] 때문에 중요하고, 특히 [업무 장면]에서 필요합니다.' },
  { id:'unique',  re:/(차별점|누구나)/, label:'나만의 강점', act:'나만의 근거 한 가지', fn:a=>a.numbers>0 || (a.exp && a.myAction), tpl:'제 차별점은 [나만의 경험·수치]입니다. [사례]에서 이를 보여 드렸습니다.' },
  { id:'known',   re:/(알고 계신 범위|아는 범위)/, label:'아는 범위', act:'아는 한 가지부터 말하기', fn:a=>a.chars>=20, tpl:'정확하지는 않지만, 제가 알기로는 [아는 내용]입니다. 면접 후 꼭 확인해 두겠습니다.' },
];
const LF_FIELD_VIEW = {
  assembly: '국회 회의록은 국회법에 따라 공개되는 공식 기록이라, 면접관은 정확성을 지키는 구체적인 절차를 듣고 싶어 해요.',
  court: '공판조서는 재판의 공식 기록이라, 불명확한 부분을 추측하지 않고 확인하는 절차를 보여 주는 것이 중요해요.',
  council: '지방의회 회의록은 주민에게 공개되는 기록이라, 중립과 정정 절차를 함께 말하면 신뢰를 줘요.',
  prosecution: '수사 기록은 보안과 "진술을 있는 그대로" 적는 것이 생명이라, 비밀 유지와 중립을 함께 보여 주세요.',
  sunflower: '피해자 진술 기록은 2차 피해를 막는 세심함이 핵심이라, 피해자 입장에서의 배려를 함께 말해 주세요.',
  education: '문자통역은 학생의 학습권과 직결돼서, 정확성과 학생 눈높이의 소통을 함께 보여 주는 것이 좋아요.',
  corporate: '기업 회의록은 의사결정의 근거라, 정확한 요약과 기밀 유지를 함께 보여 주는 것이 좋아요.',
  freelance: '프리랜서는 납기와 품질이 곧 신뢰라, 일정 관리와 검수 절차를 구체적으로 말하면 좋아요.',
  public: '공공기관 면접은 소통·공감, 헌신·열정, 윤리·책임을 보므로, 원칙을 지키면서도 협력하는 모습을 보여 주세요.',
};
/** 답변 상태 판정: 정상 / 너무 짧음 / 잡음 / 모름 / 질문 이해 못 함 / "없습니다" / 면접 밖 말투 / 동떨어진 이야기 */
/* 2026-10-22s 기록 분석: '하기 싫고 시간이 없을 때도 매일 연습했다'처럼 꾸준함을 말하는 표현까지 위험 표현으로 잡아 35점으로 묶던 문제 → 이런 말은 빼고 검사 */
function lfRiskText(t){ return String(t || '').replace(/(하기\s*싫|귀찮|짜증)[^.!?]{0,25}?(때|날|순간|상황)(에)?\s*(도|라도|조차|마저)/g, ' ').replace(/(하기\s*싫어도|하기\s*싫더라도|귀찮아도|귀찮더라도|짜증이 나도)/g, ' '); }
/* 2026-10-22s: 이름·개수·날짜를 묻는 짧은 사실 질문(예: '의장님 성함은?')은 짧게 맞게 답하는 것이 정답 → '짧은 답' 상한(38점)을 걸지 않음 */
const LF_SHORTQ = /(성함|이름은|이름이 무엇|몇\s*(개|명|석|곳|년|번째|대|회)|언제\s*(인가|입니까|였)|어디(인가|입니까)|누구(인가|입니까|예요))/;
const LF_GATE_CAP = { noise:10, nonanswer:12, pass:10, offtone:22, offtopic:25, dontKnow:25, confused:25, deny:28, short:55 };
const LF_RISKY = /(폐쇄(?!\s*(자막|회로|형))|갇혀|집에 가|잘렸|칼퇴|월급만|하기 싫(?!은\s*(일|업무))|귀찮|대충|짜증|이 녀석|몰라이|네가 알|ㅋㅋ|ㅎㅎ)/;   // 2026-10-19e: '폐쇄자막'·'하기 싫은 일과 부당 지시 구분'은 위험 표현이 아님
/* 2026-10-14 팀 테스트: "동료가 있어서 죽였습니다"(51점) 같은 폭력·욕설 표현이 짧은 답으로만 처리돼 점수가 높게 나옴 → 말투 부적절로 */
const LF_HARM = /(죽였|죽여|죽일|죽이겠|때렸|때려|패버|팼습|박살|꺼져|미친\s*(놈|년|거)|병신|씨발|시발|ㅅㅂ|존나|개같|개새)/;
const LF_CLICHE = /(성실하게|성실한|성실히|열심히|최선을 다|열정|책임감 있게|완전 중요|많은 부분이 중요)/;

const REAL_IV_QUESTIONS = [["1분 동안 자기소개를 해 주세요.", "assembly", 1, "2023"], ["속기사가 되려고 한 이유는 무엇인가요?", "assembly", 1, "2023"], ["속기사가 갖춰야 할 자질은 무엇이라고 생각하나요?", "assembly", 1, "2023"], ["지방에서 근무하면서 사고(문제)는 없었나요?", "assembly", 1, "2023"], ["자기소개서에 적은 속기 실무 경력에 대해 설명해 주세요.", "assembly", 2, "2023"], ["마지막으로 하고 싶은 말이 있나요?", "assembly", 1, "2023"], ["국회사무처에 지원한 동기는 무엇인가요?", "assembly", 1, "2017"], ["국회사무처는 어떤 업무와 역할을 하는 기관인가요?", "assembly", 1, "2017"], ["입법부의 역할은 무엇이라고 생각하나요?", "assembly", 1, "2017"], ["국정감사와 국정조사는 어떻게 다른가요?", "assembly", 1, "2017"], ["법률과 예산은 어떤 차이가 있나요?", "assembly", 1, "2017"], ["법률유보 원칙이 무엇인지 설명해 보세요.", "assembly", 1, "2017"], ["교섭단체와 비교섭단체는 어떻게 나뉘고, 지금 교섭단체는 몇 개인가요?", "assembly", 1, "2017"], ["'원내'라는 말은 무슨 뜻인가요?", "assembly", 1, "2017"], ["불체포특권과 면책특권은 무엇이며 왜 국회의원에게 주어지나요?", "assembly", 1, "2017"], ["재적의원 3분의 2 이상 찬성이 필요한 사안에는 무엇이 있나요?", "assembly", 1, "2017"], ["국회의원 정수는 몇 명이고, 현재 의장과 부의장은 누구인가요?", "assembly", 1, "2017"], ["현재 원내 정당과 각 당 대표의원은 누구인가요?", "assembly", 1, "2017"], ["행정부가 아닌 국회 공무원에게 특히 필요한 덕목이나 가치는 무엇인가요?", "assembly", 1, ""], ["실패했던 경험을 말해 주세요.", "assembly", 1, ""], ["헌법이나 법률에 정해진 공무원의 의무에는 무엇이 있나요?", "assembly", 1, ""], ["1년 뒤 직장에서 어떤 모습일 것 같나요?", "assembly", 1, ""], ["토론 주제였던 저출산·고령화에 본인은 어떻게 대비하겠나요?", "assembly", 1, ""], ["법원에서 일할 뜻이 있나요? 최종 목표가 법원인가요?", "court", 1, "2024"], ["이전 경력 가운데 공공기관(방송사) 파견 근무에서는 어떤 일을 했나요?", "court", 1, "2024"], ["오래 해 온 운동(취미·특기)에 대해 이야기해 보세요.", "court", 1, "2015"], ["속기 말고 차 준비 같은 보조업무도 맡을 수 있겠습니까?", "court", 1, "2009"], ["판사가 속기록을 고쳐 달라고 하면 어떻게 하겠습니까?", "court", 1, "2025"], ["원고·피고와 피고인은 어떻게 다른가요?", "court", 1, "2025"], ["법률용어는 어떻게 공부했나요(공부하겠습니까)?", "court", 1, "2025"], ["자기소개를 해 보세요.", "court", 1, "2025"], ["지금은 어떤 일을 하고 있나요?", "court", 1, "2025"], ["봉사활동을 해 본 적이 있나요?", "court", 1, "2025"], ["대학에서 어떤 활동을 했나요?", "court", 1, "2025"], ["본인의 장점과 단점은 무엇인가요?", "court", 1, "2025"], ["스스로 생각하는 본인의 성격은 어떤가요?", "court", 1, "2025"], ["성향이 맞지 않는 동료와는 어떻게 지내겠습니까?", "court", 1, "2025"], ["마지막으로 하고 싶은 말이 있나요?", "court", 1, "2025"], ["악성 민원인을 만나면 어떻게 하겠습니까?", "court", 1, "2020"], ["최근에 남의 부탁을 거절한 경험이 있나요?", "court", 1, "2020"], ["법원에서 송달 업무가 왜 중요하다고 생각하나요?", "court", 1, "2020"], ["주변 사람들은 당신을 어떤 사람이라고 하나요?", "court", 1, "2020"], ["시험 준비 공백기에는 무엇을 했고, 다른 시험도 준비했나요?", "court", 1, "2012"], ["오늘 맨 넥타이 색은 왜 골랐나요?", "court", 1, "2012"], ["대한민국 국민으로서 자랑스럽거나 뿌듯했던 일은 무엇인가요?", "court", 1, "2012"], ["공무원 노조에 대해 어떻게 생각하나요?", "court", 1, "2012"], ["법원 공무원에게 필요한 자세와 역할은 무엇이라고 생각하나요?", "court", 1, "2018"], ["입직 후 이런 상황이 생기면 법원 공무원으로서 어떻게 하겠습니까?", "court", 1, "2018"], ["법원에 들어오면 어떤 일을 하고 싶나요?", "court", 1, "2018"], ["(전공) 이 법률 개념의 정의를 설명해 보세요.", "court", 1, "2025"], ["자기소개를 해 보세요.", "council", 1, "2021"], ["지원 동기와 자기소개를 합쳐서 짧게 말해 보세요.", "council", 1, "2025"], ["지정도서의 저자가 이 책으로 무엇을 말하고 싶었다고 생각하나요?", "council", 1, "2021"], ["속기록을 지워 달라는 요청이 들어오면 어떻게 대처하겠습니까?", "council", 1, "2021"], ["계급제와 직위분류제의 차이를 설명해 보세요.", "council", 1, "2021"], ["사회적 가치란 무엇이라고 생각하나요?", "council", 1, "2021"], ["공무원의 6대 의무를 말해 보세요.", "council", 1, "2021"], ["6대 의무 중 가장 중요하다고 생각하는 것은 무엇인가요?", "council", 1, "2021"], ["게리맨더링이 무엇인지 설명해 보세요.", "council", 1, "2021"], ["국민이 원하는 공무원은 어떤 모습이라고 생각하나요?", "council", 1, "2021"], ["이 일을 하는 데 필요한 직무역량은 무엇이라고 보나요?", "council", 1, "2021"], ["공무원으로서 갖춰야 할 정신자세는 무엇인가요?", "council", 1, "2022"], ["조직에서 상사와 갈등이 생기면 어떻게 풀겠습니까?", "council", 1, "2022"], ["속기사로서 본인의 발전 가능성은 어떻다고 보나요?", "council", 1, "2022"], ["우리 의회에 대해 얼마나 알고 있나요? 의회가 하는 일을 말해 보세요.", "council", 2, "2022"], ["사관이 임금이 적지 말라고 한 말까지 실록에 적은 것을 잘한 일로 보나요, 잘못한 일로 보나요?", "council", 1, "2022"], ["의회에 들어오면서 본 나무 가운데 다섯 가지 이름을 말해 보세요.", "council", 1, "2015"], ["회기 중에는 워라밸이 무너질 수 있는데 어떻게 생각하나요?", "council", 1, "2025"], ["우리 의회의 의석수는 몇 석인가요?", "council", 1, "2025"], ["이번 회기가 언제 시작했는지 알고 있나요?", "council", 1, "2025"], ["도청이나 시·군청이 아니라 의회에 지원한 이유는 무엇인가요?", "council", 1, "2025"], ["내 의견이 옳은데 상사가 무시하면 어떻게 하겠습니까?", "council", 1, "2025"], ["좋은 정책이라도 반대에 부딪히면 어떻게 하겠습니까?", "council", 1, "2025"], ["전공과 연결해서 가장 잘할 수 있는 업무는 무엇인가요?", "council", 1, "2025"], ["현장 실무에 바로 적응할 수 있겠습니까?", "council", 1, "2026"], ["식사는 하고 오셨나요?", "council", 1, "2025"], ["마지막으로 하고 싶은 말이 있나요?", "council", 1, "2025"], ["검찰청에 지원한 동기가 무엇인가요?", "prosecution", 1, "2018"], ["검찰·법률과 관련된 일반 상식을 묻는 질문(준비하지 않은 주제)", "prosecution", 1, "2018"], ["속기 관련 용어를 아는지 묻는 질문", "prosecution", 1, "2022"], ["자기소개, 지원동기, 장단점 같은 기본 인성 질문", "prosecution", 1, "2022"], ["가장 중요하다고 생각하는 공직가치는 무엇인가요?", "prosecution", 2, "2022"], ["검찰의 이미지를 개선하려면 어떻게 해야 할까요?", "prosecution", 1, "2024"], ["국민 참여를 넓힐 수 있는 검찰 업무로는 무엇이 있을까요?", "prosecution", 1, "2022"], ["검찰시민위원회 같은 국민참여 제도의 문제점은 무엇이고, 그래도 운영하는 게 나은가요?", "prosecution", 1, "2022"], ["근무하면서 개선하고 싶은 점이 있다면 무엇인가요?", "prosecution", 1, "2022"], ["상사가 당신의 판단에 반대하면 어떻게 하겠습니까?", "prosecution", 1, "2022"], ["조직이 과도한 헌신을 요구한다면 어떻게 하겠습니까?", "prosecution", 1, "2024"], ["갈등 상황을 해결해 본 경험이 있나요?", "prosecution", 1, "2024"], ["팀워크를 발휘한 경험을 말해 보세요.", "prosecution", 1, "2024"], ["지원한 부서(업무)를 고른 계기는 무엇인가요?", "prosecution", 2, "2022"], ["본인의 어떤 점이 업무에 도움이 될까요?", "prosecution", 1, "2024"], ["준비한 자격증(또는 교육)을 왜 준비했나요?", "prosecution", 1, "2024"], ["민주성·공익성 외에 중요하다고 생각하는 공직가치는?", "prosecution", 1, "2022"], ["마지막으로 하고 싶은 말이 있나요?", "prosecution", 1, "2024"], ["제시문 사례에서 어떤 공직가치를 끌어낼 수 있고, 공직자는 어떤 자세를 가져야 하나요?", "public", 6, "2022"], ["왜 그 부처(부서)에서 일하고 싶은가요?", "public", 5, "2022"], ["맡고 싶은 직무는 무엇이고 그 이유는요?", "public", 2, "2018"], ["조직과 개인(조직 가치와 개인 가치) 중 무엇이 더 중요하다고 보나요?", "public", 4, "2022"], ["부정 청탁을 받거나 목격하면 어떻게 하겠어요?", "public", 2, "2024"], ["상사가 부당한 지시를 하면 어떻게 하겠어요?", "public", 1, "2024"], ["내가 낸 안(홍보안·개선안)을 상사가 반대하면 어떻게 하겠어요?", "public", 2, "2024"], ["상사와 업무상 갈등이 생기면 어떻게 하겠어요?", "public", 1, "2025"], ["동료나 친구와 갈등을 겪은 경험과 해결 방법을 말해 주세요.", "public", 3, "2022"], ["공무원이 되기로 한 계기와 주변 반응은 어땠나요?", "public", 2, "2024"], ["시험을 준비하며 가장 힘들었던 점은 무엇인가요?", "public", 2, "2024"], ["공공성과 효율성(또는 효율성과 형평성)이 부딪히면 무엇을 우선하나요?", "public", 2, "2024"], ["요즘 젊은 공무원의 야근 문제를 어떻게 생각하나요?", "public", 1, "2024"], ["남을 위해 희생했던 경험이 있나요?", "public", 1, "2022"], ["까다로운 민원인을 만나면 어떻게 대응하겠어요?", "public", 1, "2022"], ["전공(경험)을 이 일에 어떻게 살릴 수 있나요?", "public", 3, "2022"], ["창의성을 발휘해 문제를 풀거나 성과를 낸 경험이 있나요?", "public", 3, "2022"], ["스트레스(인간관계 스트레스)는 어떻게 푸나요? 자기계발은 무엇을 하나요?", "public", 3, "2022"], ["내부 고객과 외부 고객 중 누가 더 중요하다고 보나요?", "public", 1, "2022"], ["10년 뒤 어떤 모습이고 싶나요?", "public", 1, "2022"], ["지금까지 가장 힘들었던 경험은 무엇인가요?", "public", 1, "2022"], ["짧게(30초~1분) 자기소개를 해 주세요.", "public", 3, "2023"], ["우리 기관 사업 중 관심 있는 사업은 무엇인가요?", "public", 1, "2023"], ["조직에서 협력·소통이 왜 중요한지, 관련 경험과 함께 말해 주세요.", "public", 1, "2023"], ["일하면서 누군가에게 배운 점이 있나요?", "public", 1, "2023"], ["신규 공무원의 단기 퇴직이 늘어난 이유는 뭐고, 본인은 어떤 자세로 일하겠어요?", "public", 1, "2023"], ["적극행정이란 무엇이고, 어떻게 활성화할 수 있나요?", "public", 1, "2023"], ["모두가 피하는 업무를 다른 부서와 함께 추진해야 한다면 어떻게 하겠어요?", "public", 1, "2023"], ["평정 항목 가운데 어떤 항목으로 가장 평가받고 싶나요?", "public", 1, "2018"], ["자신을 한 단어로 표현한다면요?", "public", 1, "2018"], ["아직 안 받은 질문 중 자신 있게 답할 수 있는 게 있나요?", "public", 1, "2018"], ["민간 회사 경험 전후로 공무원에 대한 생각이 달라졌나요?", "public", 1, "2018"], ["요즘 공무원 청렴도를 어떻게 보나요?", "public", 1, "2020"], ["본인은 기획형인가요, 현장형인가요?", "public", 1, "2020"], ["살면서 받은 오해가 있나요?", "public", 1, "2020"], ["마지막으로 하고 싶은 말이 있나요?", "public", 3, "2023"], ["전 직장을 그만둔 이유와 전공을 살려 일했는지 말해 주세요.", "public", 1, "2021"], ["일과 개인 생활 중 하나를 고른다면 무엇을 택하나요?", "public", 1, "2021"], ["AI를 공공 업무에 어떻게 활용할 수 있고, 문제점은 무엇인가요?", "public", 3, "2024"], ["주민이 반대하는 시설(교도소·복지시설 등)을 짓는 상황이라면 어떻게 하겠어요?", "public", 2, "2024"], ["공익근무요원이 몰래 아르바이트를 하다 걸렸고 생계가 어렵다며 선처를 바란다면 어떻게 하겠어요?", "public", 2, "2022"], ["속기 자격증을 따는 데 얼마나 걸렸나요?", "public", 1, "2022"], ["전문 용어는 어떻게 공부하나요?", "public", 1, "2022"], ["실시간 속기 경력이 있나요?", "public", 1, "2021"], ["이력서에 적은 다른 자격증(비서, 한국사 등)은 왜 땄나요?", "public", 1, "2021"], ["회의록을 쓸 때 가장 중요한 것은 무엇인가요?", "public", 1, "2025"], ["공직자 윤리에 대해 어떻게 생각하나요?", "public", 1, "2025"], ["속기 외 행정 업무 경험에 대해 말해 주세요.", "public", 1, "2025"], ["희망하는 업무를 맡지 못하면 어떻게 하겠습니까?", "council", 1, "2025"], ["그 의견이 정말 확실히 옳다면 어떻게 하겠습니까?", "council", 1, "2025"], ["공무원에 지원한 동기는 무엇인가요?", "council", 1, "2025"], ["속기록과 회의록의 차이는 무엇인가요?", "council", 1, "2024"], ["속기록을 쓸 때 시간 엄수와 완성도 중 무엇이 더 중요한가요?", "council", 1, "2021"], ["우리 의회 의원은 모두 몇 분인지 알고 있나요?", "council", 1, "2021"], ["우리 도의정이 추구하는 방향은 무엇인가요?", "council", 1, "2021"], ["우리 시의회 상임위원회는 몇 개인가요?", "council", 1, "2020"], ["검찰 속기사의 업무 환경에서 개선할 부분이 있다면?", "prosecution", 3, "2025"], ["자기계발을 위해 무엇을 하고 있나요?", "prosecution", 7, "2025"], ["앞으로의 입사 포부는 무엇인가요?", "prosecution", 5, "2025"], ["일과 가정이 극단적으로 겹치면 무엇을 선택하겠습니까?", "prosecution", 3, "2025"], ["조직생활에서 가장 중요하게 생각하는 것은 무엇인가요?", "prosecution", 4, "2025"], ["나와 맞지 않는 상사와 어떻게 관계를 유지하겠습니까?", "prosecution", 2, "2025"], ["가장 보람 있었던 순간은 언제인가요?", "prosecution", 6, "2025"], ["국어능력은 어느 정도라고 생각하나요?", "prosecution", 6, "2025"], ["마지막 각오 또는 입사 후 각오는?", "prosecution", 7, "2025"]];
const REAL_IV_SRC_COUNT = {"assembly":12,"court":20,"council":12,"prosecution":15,"public":32};
/* ---------------- 실제 면접 후기 데이터 (2026-10-12) ----------------
   국회·법원·지방의회·검찰·해바라기센터·공공기관·문자통역 면접을 본 사람들의 후기·복기·합격수기와 채용 공고 91건을 읽고
   실제로 나온 질문, 면접관이 이어 물은 꼬리질문, 면접관이 본 것, 합격자가 효과를 본 답, 감점으로 이어진 답을 내 말로 요약해 정리함.
   (원문을 옮기지 않음. 출처 목록은 프로젝트 문서 "실제면접후기_데이터" 참고) */
const REAL_IV = {
  /** 분야별: 면접 형식(fmt)과 면접관이 본 것(focus) */
  field: {
    assembly: { fmt: ['면접관 3명 대 지원자 1명, 15분 안팎의 개별면접 (2023 속기 9급 합격 후기)', '당일 자기기술서(2~3문항, 15분)를 쓴 뒤 면접 · 미리 낸 자기소개서가 질문의 바탕', '1분 자기소개 → 속기사가 된 이유·갖춰야 할 자질 → 경력 질문 → 마지막 할 말 순서였고 압박은 없었다는 후기', '2026년 국회 속기직(14명 선발): 실기 10/15 → 면접 10/27~30 → 최종 발표 11/6 · 한글속기 자격증이 면접일에 유효해야 응시 가능 (공고·기사 기준)'],
      focus: ['경력이 있는 지원자에게는 지원 동기보다 자기소개서에 쓴 경력을 집중적으로 물었어요.', '국정감사·교섭단체·면책특권 같은 국회 상식을 짧게 확인하는 질문이 나와요.', '속기사가 갖춰야 할 자질을 직접 물어 직무 이해도를 봤어요.'] },
    court: { fmt: ["법원 속기사는 주로 전문임기제(속기사, 마급)·한시임기제(속기, 9호) 경력경쟁채용으로 뽑고, 서류 다음 면접 2단계예요. 필기·실기는 없어요 (2021~2026 공고).", "평정 요소: 인성·공직관·전문지식과 응용능력·업무수행 능력·적격성 (2021 서울중앙지법 공고)", "서류에 이력서·자기소개서·직무수행계획서를 내고, 판사가 면접관으로 들어온 사례도 있어요 (2015·2022 후기).", "속기 외에 부속실·판사실·일반행정·송무 지원도 맡을 수 있다고 공고에 적혀 있어요 (2021 공고)."],
      focus: ["\"최종 목표가 법원\"이라는 분명한 의지를 반겼고, 면접·회식·차담회에서 가장 자주 받은 질문이었다는 후기가 있어요 (2024).", "공공기관이나 그에 준하는 곳의 경력, 한시임기제 같은 법원 근무 경력, 공백 없는 이력을 눈여겨봤어요 (2021·2024 후기).", "틀에 박힌 모범답안보다 자기 경험으로 한 답을 좋게 봤고, 밝은 표정·태도가 중요했다고 해요 (2021 후기)."] },
    council: { fmt: ["면접관 2~3명, 20분 안팎의 개별 면접이에요 (충남 2021·경기 2022 속기 9급 후기)", "의회에 따라 지정도서 발표(충남 2021)나 사전조사서·5분 스피치(경기도의회 2025, 행정직)가 먼저 있어요", "임기제·기간제 속기는 실기 없이 서류+면접인 곳이 많고, 정례회 기간만 일하는 속기보조는 서류전형만 보기도 해요 (창원시의회 2026 공고)", "평정요소 5가지: 공무원으로서의 정신자세, 전문지식과 응용능력, 의사표현의 정확성·논리성, 예의·품행·성실성, 창의력·의지력·발전가능성 (지방공무원 임용령, 2025 의회 공고)"],
      focus: ["속기록 삭제 요청, 사관의 기록 원칙처럼 '기록을 지키는 태도'를 직접 물었어요.", "의석수·회기·의장·상임위원회 같은 지원 의회의 기본 정보를 물었어요. 2026년 7월 새 의회가 출범해 면접 직전 확인이 필수예요.", "꼬리질문이 많고 짧은 답을 원했어요. 기간제 면접에서는 자격증보다 번문·검수 같은 실무 적응력을 봤다고 해요 (2026 합격 후기)."] },
    prosecution: { fmt: ["검찰 공무직·기간제 속기사는 서류전형(자격·경력·자기소개서·직무수행계획서) 뒤 면접으로 뽑고 실기는 없었어요 (2019 서울남부지검·2020 광주지검 공고)", "면접은 5개 항목(공무직근로자로서의 자세·전문지식과 응용능력·의사표현의 정확성과 논리성·예의와 성실성·창의력과 발전 가능성)을 상·중·하로 평가해요", "위원 과반이 한 항목이라도 '하'를 주거나 두 항목 이상을 '하'로 주면 불합격이라 약점 없는 고른 답이 중요해요", "2026년 10월 2일 검찰청이 폐지되고 공소청(법무부)·중대범죄수사청(행정안전부)이 출범했어요. 지원 기관 이름과 최신 공고를 면접 직전 확인하세요"],
      focus: ["\"이 기관에서 내가 할 만한 일이 있는지\"를 보여 주라는 합격자의 말이 있어요(2018 검찰청 실무관 후기). 개인 바람보다 업무 적성을 말하세요.", "고소·고발 차이, 경찰·검찰·법원의 역할, 검경 수사권 조정 같은 기본 법률 상식을 물었어요. 이제는 공소청·중수청 개편 내용까지 알고 가세요.", "면접 자료와 크게 다르지 않은 기본 질문과 속기·기관 용어 질문이 나왔다는 합격 후기가 있어요(2022 지방검찰청 속기사)."] },
    sunflower: { fmt: ["한국AI속기사협회가 모집해 전국 해바라기센터·피해자 전담 조사팀에 배치, 한글속기 3급 이상(2019 경찰청 수사 전문 속기사 모집 기사)", "아동·장애인 피해자 조사 때 진술과 함께 행동·표정까지 속기하고, 조사 종료 후 30분 이내 기록 제출(2019 모집 기사)", "메인 속기사와 서브 속기사(대타·추가 조사)로 나뉘어 조사가 잡힐 때 일정을 조율해 근무, 조서는 동시속기·사후속기로 작성(2022 근무 후기)", "공개된 면접 질문 후기는 아직 없어, 검찰 속기 면접 기출을 해바라기센터에 맞게 바꿔 연습해요(2026년 10월 기준)"],
      focus: ["현직 속기사는 행동이나 잘 안 들리는 말을 추측하지 않고 객관적으로 쓰는 것을 가장 신경 쓴다고 했어요(2022 근무 후기).", "서브 속기사라도 한 사건 조서를 처음부터 끝까지 혼자 책임지는 책임감과 신속 제출이 필요해요.", "피해자를 탓하거나 진술을 의심하지 않는 말과 태도, 철저한 비밀 유지가 기본이에요."] },
    education: { fmt: ["대학 장애학생지원센터 교육 속기사는 한 학기(약 4개월) 비상근 계약이 많고, 서류 뒤 면접으로 뽑아요(2026 삼육대 공고).", "교육속기 채용은 서류·면접이 기본이고 때로 실기를 보며, 한글속기 2급 이상을 요구하는 곳이 많아요(한국카스속기협회 취업처 안내, 2026).", "문자통역 기관은 서류(실시간 문자통역 녹화 파일), 실기·면접, 평판조회 순으로 뽑은 사례가 있어요(에이유디, 2022).", "근무는 강의실에 함께 들어가는 대면과, 프로그램으로 음성을 받아 입력하는 비대면 두 방식이 있어요(대학 학습지원 속기사 후기, 2026)."],
      focus: ["말소리뿐 아니라 화면 자료·판서·교수 몸짓·웃음까지 괄호 주석으로 전하는 능력을 중요하게 꼽았어요(대학 교육속기사 후기, 2026).", "수업 전날 교안·PPT 예습과 전공 용어 약어 등록 같은 사전 준비가 실시간 통역의 완성도를 좌우한다고 해요(후기, 2023·2026).", "공고는 '장애인에 대한 서비스 정신'을 자격 요건으로, 장애인 교육 속기 지원 경험을 우대 사항으로 적었어요(2026 삼육대 공고)."] },
    corporate: { fmt: ["자막방송·속기사무소·기업 속기는 대부분 수시 채용으로 서류전형과 면접을 봐요. 자막방송은 한글속기 2급 이상(또는 CAS속기사)을 요구하는 곳이 많아요(한국카스속기협회 취업처 안내, 2026).", "속기사무소는 실무교육 → 프리랜서 작업 → 소장 평가 후 정직원 전환처럼 결과물로 뽑는 경로가 흔해요(속기사무소 취업 수기, 2025).", "공공 속기 면접은 3:1, 10분 안팎에 자기소개·자격증 취득 기간·용어 공부법·마지막 말을 물었어요(외교부 속기사 후기, 2022). 기업 속기 면접 질문이 공개된 후기는 아직 찾지 못했어요."],
      focus: ["발언자를 정확히 구분하고 문맥이 매끄러운 회의록이 다음 의뢰로 이어졌다는 사례가 있어요.", "타자 속도보다 약속한 마감에 검수한 최종본을 보내고, 모르는 용어를 끝까지 확인하는 신뢰가 재의뢰로 이어진다고 해요(현장 속기 후기, 2026).", "소음·고성이 오간 현장에서도 번문까지 마무리해 본 경험을 결과물로 보여 준 답이 합격으로 이어졌다는 후기가 있어요(합격수기, 2026)."] },
    freelance: { fmt: ["정식 면접보다 첫 출장·첫 녹취 결과물이 사실상 시험이에요. 결과가 좋으면 다음 회의를 지정해 다시 맡겨요(소리자바아카데미 프리랜서 후기, 2026).", "속기사무소는 프리랜서 작업자로 먼저 일을 맡겨 보고 정직원으로 전환하기도 해요(속기사무소 취업 수기, 2025).", "미팅에서는 자격·경력과 함께 납기, 견적, 법원 제출용 형식을 맞출 수 있는지 확인해요(녹취록 서비스 안내, 2026)."],
      focus: ["발언자 매칭(화자 구분)이 정확하고 문맥이 깔끔한지 보고 다음 일을 맡겼다고 해요(2026 후기).", "다시 찾는 이유로 마감 엄수와 모르는 용어를 끝까지 찾아내는 태도를 꼽았어요. 현장 속기는 장비 이중화(백업)가 필수라고 해요(2026 후기).", "음성인식이 흔해진 만큼 오류 없이 검수된 최종본을 마감에 맞춰 주는 책임감을 본다고 해요(2026 출장 속기 후기)."] },
    public: { fmt: ['국가직 9급은 5분 발표 → 경험 과제 → 상황 과제, 약 30분 (2023 후기)', '부처 속기사 면접은 면접관 3명 대 1명, 10분 안팎으로 짧았어요 (외교부 2022 후기)', '평정 요소 두 개가 "미흡"이면 다른 항목이 우수해도 불합격인 곳이 있어요'],
      focus: ['원칙을 예외 없이 끝까지 지키는지 단계별로 압박하며 확인했어요.', '원론적인 해결책을 말하면 "구체적인 방법과 자료는?"이라고 다시 물었어요.', '답이 길어지면 끊거나 표정이 굳었고, 짧고 핵심적인 답을 선호했어요.'] },
  },
  /** 질문 유형별: 합격자가 효과를 봤다는 답 방식 */
  tips: {
    all: ['쉬운 질문도 내 경험 하나를 붙여 답하면 기억에 남는다는 합격 후기가 많아요.', '외운 문장보다 질문별 핵심 낱말 몇 개만 정해 두고 말하는 편이 자연스러웠다고 해요.', '같은 질문을 다시 받으면 앞의 답을 짧게 다시 정리하면 된다고 해요.'],
    situation: ['원칙은 지키되 당사자를 도울 방법은 따로 찾겠다고 덧붙인 답이 합격으로 이어졌다는 후기가 있어요.', '동료가 반대하면 "먼저 그렇게 생각하는 이유를 묻겠다"는 답이 좋게 평가됐어요.', '상사가 반대하면 원인(예산·인력)을 확인하고 시범 운영을 제안한 답이 좋았다고 해요.', '곧바로 결론 내기보다 정해진 절차부터 확인하겠다고 답하면 안정적이에요.'],
    method: ['해결책을 원론으로 말하면 "구체적인 방법과 자료는?"이라는 꼬리질문이 이어졌어요. 실제로 쓰는 도구·순서를 말하세요.'],
    experience: ['자격증 급수보다 동시 발언 속 맥락 파악, 번문 기준 같은 실무를 구체적으로 말한 지원자가 좋은 평을 받았어요.', '공개된 지난 회의록으로 혼자 속기·번문해 본 연습도 실무 준비의 근거가 됐다는 후기가 있어요.', '바꾼 방식과 그 뒤의 성과까지 이어서 말한 답이 좋았다고 해요.'],
    motive: ['"제 최종 목표는 이곳입니다"라고 분명히 말하자 면접관들이 반겼다는 법원 합격 후기가 있어요.', '지원 기관이 하는 일, 의석수·회기 같은 기본 정보를 묻는 경우가 많아요. 미리 확인해 두세요.'],
    knowledge: ['정확한 용어를 다 쓰지 못해도 핵심을 이해하고 있다는 걸 보여 주면 된다는 후기가 있어요.', '정책·제도를 잘못 단정하면 바로 지적받았다고 해요. 모르면 아는 데까지만 말하세요.'],
    value: ['속기록 삭제 요청, 사관의 기록 원칙처럼 기록을 지키는 태도를 묻는 질문이 실제로 나왔어요. 원칙과 절차를 함께 말하세요.'],
    personality: ['오래 해 온 활동 이야기로 자연스럽게 사람됨을 보여 준 지원자가 있었어요.', '자기소개서에 쓴 성격은 실제 사례로 뒷받침할 수 있어야 꼬리질문에 버틸 수 있어요.'],
    intro: ['경력이 있으면 지원 동기보다 자기소개서의 경력을 집중적으로 물었다는 국회 후기가 있어요. 경력 하나를 기간·역할·결과로 정리해 두세요.'],
    plan: ['"담당자로서 직접 할 수 있는 일은?"이라는 꼬리질문이 실제로 나왔어요. 남에게 맡기지 말고 내가 할 일을 말하세요.'],
    closing: ['마지막 말은 앞에서 한 말을 되풀이하지 말고 짧은 각오로 끝내라는 조언이 많아요.'],
    followup: ['꼬리질문은 앞 답의 사실 여부와 일관성을 확인하는 경우가 많아요. 지어낸 내용은 꼬리질문에서 드러난다는 후기가 있어요.'],
  },
  /** 감점으로 이어졌다는 답 방식 → 답변에서 찾을 신호 */
  flags: [
    { id:'dialogOnly', types:/^(situation|value|method|general)$/, re:/대화(를|로)?\s*(하겠|해\s*보겠|나누겠|풀겠)|이야기를\s*(나누|해\s*보)겠/, unless:a=>a.report && (a.after || a.steps), note:'실제 면접 후기: "대화하겠다"에서 멈추면 "그걸로 해결될까요?"라는 꼬리질문이 이어졌어요. 대화가 안 되면 무엇을 할지(원인 확인 → 대안 → 보고)까지 말해 두세요.' },
    { id:'justFollow', types:/^(situation|value|general)$/, re:/(따르겠|시키는\s*대로|지시대로\s*하겠|그냥\s*따르)/, unless:a=>a.reason && a.principle, note:'실제 면접 후기: 상사가 반대하면 "따르겠다"고만 했다가 소극적이라는 지적을 받았어요. 존중하되 근거를 들어 한 번 더 설명하는 단계를 넣어 보세요.' },
    { id:'delegate', types:/^(situation|method|plan|general)$/, re:/(건의하겠|상부에\s*올리|위에\s*맡기|윗선에)/, unless:a=>a.myAction && a.firstStep, note:'실제 면접 후기: 개선안을 윗선 건의로만 답하자 "담당자로서 직접 할 수 있는 일은?"이라는 질문이 이어졌어요.' },
    { id:'certOnly', types:/^(intro|motive|experience|personality)$/, re:/(자격증|[1-3]\s*급|급수)/, unless:a=>/(해\s*봤|해\s*본|했습니다|맡았|작성했|일했|근무했|연습했|정리했)/.test(a.text) && a.exp, note:'실제 면접 후기: 실무 역량을 물을 때 자격증만 내세우면 약하다고 봤어요. 동시 발언 정리, 번문 기준처럼 실제로 해 본 속기 실무를 말해 보세요.' },
    { id:'idealistic', types:/^(value|general|motive|plan)$/, re:/(최고의|완벽한|모든\s*국민|무조건|항상\s*행복|누구보다)/, unless:a=>a.exp && a.numbers>0, note:'실제 면접 후기: 너무 이상적·추상적인 답은 "현실을 알고 있나요?"라는 질문으로 이어졌어요. 실제 업무 장면 하나로 말해 보세요.' },
    { id:'overwork', types:/./, re:/(과로|쓰러질|밤새|몸이\s*부서|죽을\s*만큼)/, unless:()=>false, note:'실제 면접 후기: 근무 강도 질문에 극단적인 표현을 쓰면 오해를 샀어요. "일정에 맞춰 책임감 있게 대응하고, 평소 체력 관리로 준비하겠다" 정도가 좋아요.' },
    { id:'personalMotive', types:/^(motive)$/, re:/(집에서\s*가깝|집이\s*가깝|안정적이라|정년|월급|칼퇴|연금)/, unless:a=>a.org && a.reason && a.domain>=2, note:'실제 면접 후기: 면접관은 "개인의 바람"보다 "이 기관에서 이 일을 해낼 사람인지"를 본다고 했어요. 개인 이유는 짧게, 업무 적성과 기여로 마무리하세요.' },
    { id:'putdown', types:/./, re:/(그건\s*틀렸|다들\s*못|그런\s*건\s*의미\s*없)/, unless:()=>false, note:'실제 면접 후기: 다른 사람의 의견을 깎아내리는 말은 감점 요인이 됐어요. 상대 의견을 인정한 뒤 내 근거를 말하세요.' },
  ],
};
/** 실제 후기 질문과 비슷한지 (두 글자 묶음 겹침) → {n, y} */
const RealIV = {
  _cache: new Map(),
  _gram(t){ const n = String(t||'').replace(/[^가-힣A-Za-z0-9]/g,''); const g = new Set(); for(let i=0;i<n.length-1;i++) g.add(n.slice(i,i+2)); return g; },
  match(q, fieldId){
    if(!q) return null; const key = fieldId + '|' + q; if(this._cache.has(key)) return this._cache.get(key);
    const A = this._gram(q); let best = null;
    (typeof REAL_IV_QUESTIONS !== 'undefined' ? REAL_IV_QUESTIONS : []).forEach(([rq, rf, n, y])=>{
      if(fieldId && rf !== fieldId && rf !== 'public' && !(fieldId === 'public')) return;
      const B = this._gram(rq); let h = 0; A.forEach(x=>{ if(B.has(x)) h++; });
      let dice = 2*h / Math.max(1, A.size + B.size);
      // 낱말(어간) 겹침도 함께 봄: "국정감사와 국정조사의 차이" ↔ "국정감사와 국정조사는 어떻게 다른가"
      if(dice < 0.55 && typeof lfStems === 'function'){ const sa = new Set(lfStems(q)), sb2 = new Set(lfStems(rq)); const sh = [...sa].filter(x=>sb2.has(x)).length; const jac = sh / Math.max(1, new Set([...sa, ...sb2]).size); if(sh >= 2 && jac >= 0.4) dice = Math.max(dice, 0.55 + jac/10); }
      if(dice >= 0.55 && (!best || dice > best.d)) best = { q: rq, f: rf, n: n||1, y: y||'', d: dice };
    });
    this._cache.set(key, best); return best;
  },
  /** 질문 유형별 후기 팁 하나 (질문 글자로 고정 선택 → 같은 질문엔 같은 팁) */
  tip(type, seed){
    if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS) return '';   // 2026-11-02z 국회 속기 면접 후기 팁은 대학 화면에서 쓰지 않음
    const arr = (REAL_IV.tips[type] || []).concat(type === 'followup' ? [] : REAL_IV.tips.all);
    if(!arr.length) return '';
    let h = 0; String(seed||'').split('').forEach(c=>{ h = (h*31 + c.charCodeAt(0)) >>> 0; });
    return arr[h % arr.length];
  },
};

/* ---- 문항별 채점 포인트 (2026-10-12): 문제은행 844문항마다 면접관이 볼 요점 3~5개·같은 뜻 낱말·감점 신호·예시 답을 미리 정리한 파일
   rubric-points.json(사이트에 함께 올림)을 한 번 읽어 둠. 없는 문항(새로 추가한 문항·복습 문항 등)은 모범답안 자동 분해로 채점 ---- */
const RubricPoints = {
  map: null, loading: null,
  load(){
    if(this.map) return Promise.resolve(true);
    if(typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS) return Promise.resolve(false);   // 2026-11-13f 대학: 예전 문항별 채점 포인트 표는 없음 → 부르지 않고 모범답안 자동 분해로
    if(this.loading) return this.loading;
    // 2026-10-22v: 공개 파일(rubric-points.json) 대신 DB(rubric_points)에서 — 이용 중인 사람만 받을 수 있음
    this.loading = sbAll(()=>sb.from('rubric_points').select('id,data').order('id', { ascending:true })).then(({ data, error })=>{
      if(error) throw error;
      if(!data || !data.length) throw new Error('채점 포인트가 비어 있어요');
      const m = new Map(); data.forEach(r=>{ const x = r && r.data; if(x && r.id != null) m.set(Number(r.id), x); }); this.map = m; return true;
    }).catch(e=>{ console.warn('[채점 포인트] 불러오지 못해 모범답안 자동 분해로 채점해요', e && e.message); this.loading = null; return false; });
    return this.loading;
  },
  get(item){
    if(!this.map || !item) return null;
    const id = item.qid != null ? item.qid : item.dbId != null ? item.dbId : item.id;
    return id != null ? (this.map.get(Number(id)) || null) : null;
  },
};
/** 앞 답변과 지금 답변 비교 (꼬리질문 일관성): 되풀이 비율·새 내용·숫자 어긋남 */
function lfConsistency(prev, cur){
  const gram = x=>{ const n = LF.ns(x), g = new Set(); for(let i=0;i<n.length-1;i++) g.add(n.slice(i,i+2)); return g; };
  const A = gram(cur), B = gram(prev); let h = 0; A.forEach(z=>{ if(B.has(z)) h++; });
  const repeat = A.size ? h / A.size : 0;
  const ps = new Set(lfStems(prev)); const fresh = [...new Set(lfStems(cur))].filter(k=>!ps.has(k) && ![...ps].some(q=>q.includes(k)||k.includes(q)));
  const link = [...new Set(lfStems(cur))].some(k=>ps.has(k));
  // 기간 숫자 어긋남: 앞뒤 답에 기간이 하나씩만 나오고 서로 크게 다를 때만 (잘못 짚는 일을 줄이려고 보수적으로)
  const period = t=>{ const m = String(t).match(/(\d+)\s*(년|개월)/g) || []; return m.map(x=>{ const mm = x.match(/(\d+)\s*(년|개월)/); return { raw:x.replace(/\s/g,''), months: +mm[1] * (mm[2]==='년' ? 12 : 1) }; }); };
  const pa = period(prev), pb = period(cur);
  let clash = null;
  if(pa.length === 1 && pb.length === 1 && Math.max(pa[0].months, pb[0].months) / Math.max(1, Math.min(pa[0].months, pb[0].months)) >= 1.5) clash = { before: pa[0].raw, now: pb[0].raw };
  return { repeat, fresh: fresh.length, link, clash };
}
const Rubric = {
  detectType(q){
    if(typeof UNIV_QTYPE !== 'undefined' && UNIV_QTYPE[q]) return UNIV_QTYPE[q];   // 2026-11-03a 대학 직군 질문
    const s = String(q||'').replace(/\s+/g,' ');
    if(/(마지막으로|하고 싶은 말|끝으로 한 말씀)/.test(s)) return 'closing';
    if(/(자기\s*소개(?!서)|본인을 소개|간단히 소개|소개해\s*(주|보))/.test(s)) return 'intro';
    if(/(지원\s*동기|지원한 이유|왜 지원|지원하게 된|지원한 동기|지원하셨|선택한 이유|선택하게 된|속기를 선택|마음에 드는 부분|이 직무를 선택|우리 (기관|회사|법원|의회|국회|검찰|센터))/.test(s)) return 'motive';
    if(/(장점|단점|강점|약점|성격|보는 지원자|어떤 사람이라고|별명)/.test(s)) return 'personality';
    if(/(다면|생기면|발생하면|발생할 경우|요구하면|지시하면|겹칠|불만을 제기하면|어떻게\s*(하겠|하시겠|대처|대응|처리|해결|하실|하시|정리하시)|때(는|에)?\s*어떻게|경우(에)?(는)?\s*어떻게)/.test(s)) return 'situation';
    if(/(경험|해 본 적|했던|겪었|극복|성취|실패|어려웠던|힘들었던|보람|기억에 남는|이전 직장|업무를 했)/.test(s)) return 'experience';
    if(/(앞으로|계획|자기\s*계발|입사 후|목표|포부|년 후|노력하고 있는)/.test(s)) return 'plan';
    if(/(이란|란 무엇|무엇인가요|무엇입니까|무엇인지|뜻은|정의|차이|구성되|절차는|제도|종류|어떻게 다른|설명해)/.test(s) && !/(전략|방법|비결)/.test(s)) return 'knowledge';
    if(/(생각하(나요|십니까|는가|는지|세요)|생각하시(는지|나요)|중요한지|어떻게 생각|중요하다고|중요한 것|태도|자세|가치|덕목|필요한 (자질|역량)|해야 한다고|지켜야|왜 중요|중요한가)/.test(s)) return 'value';
    if(/(전략|방법|비결|노하우|어떤 노력|어떻게\s*(줄|최소화|관리|극복|유지|높|향상|지키|교정|준비))/.test(s)) return 'method';
    return 'general';
  },
  /** Edge Function(AI)에 넘길 유형 이름 (AI 쪽은 기존 7가지만 앎) */
  edgeType(t){ return ({ value:'general', personality:'general', closing:'general', plan:'motive', method:'situation' })[t] || t; },
  _tokens(s){ return (s||'').replace(/[.,!?~()·'"\-“”‘’\[\]]/g,' ').trim().split(/\s+/).filter(Boolean); },
  _sentences(s){
    const t = (s||'').replace(/\s+/g,' ').trim(); if(!t) return [];
    return t.split(/(?<=(?:습니다|입니다|합니다|됩니다|겠습니다|였습니다|었습니다|했습니다|니다|어요|아요|해요|세요|지요|네요|죠|구요|고요|는데요|거든요)[.!?]?)\s+|(?<=[.!?])\s+/).map(x=>x.trim()).filter(x=>x.length>1);
  },
  _synMatch(text, kw){
    if(!kw) return false;
    if(text.includes(kw)) return true;
    const g = SYN_GROUPS.find(gr=>gr.some(w=>kw.includes(w) || w.includes(kw)));
    return !!(g && g.some(w=>text.includes(w)));
  },
  /** 2026-12-02 영어로 한 답인지 (영문자가 한글보다 훨씬 많으면) */
  _isEn(t){ const en = (String(t).match(/[A-Za-z]/g) || []).length, ko = (String(t).match(/[가-힣]/g) || []).length; return en >= 20 && en > ko * 3; },
  /** 영어 칸의 일상 질문 (취미·주말·자기소개·아무 주제 …) — 어떤 이야기든 맞는 답이 될 수 있어 '관계없는 이야기'로 보지 않음 */
  _EN_OPEN: /\b(hobb\w*|weekend|any topic|introduce yourself|(about|describe) yourself|personality|free time|favou?rite|thinking about|life goals?|daily life|vacation|holiday|last (week|night|year))\b/i,
  _EN_STOP: new Set('a an the and or but so if of to in on at for with from by as is am are was were be been being do does did done have has had i me my mine we our us you your he she it its they them their this that these those there here what which who whom whose when where why how would could should will can may might must shall not no yes very really just also too more most much many some any all one two three about into over after before then than up down out like want get got go went going make made take took think know see saw say said tell told please let us thing things way lot well good great'.split(' ')),
  _enWords(s){ return (String(s).toLowerCase().match(/[a-z]+/g) || []).filter(w=>w.length >= 3 && !this._EN_STOP.has(w)).map(w=>w.replace(/(ing|ed|es|s)$/, '')).filter(w=>w.length >= 3); },
  /** 영어 같은 뜻 묶음 (질문 낱말 → 답에 이 중 하나가 있으면 겹친 것으로) */
  _EN_SYN: [['overseas','abroad','foreign','exchange','international','country','countries'],['teamwork','team','cooperat','collaborat','communicat','together'],['education','educat','student','teacher','school','class','learn','study','studie'],
    ['promote','product','game','service','feature','user','play','customer','buy','try ','you can','enjoy','fun'],['career','job','work','money','salary','grow','company'],['vision','goal','aim','future','mission','want'],['applied','apply','application','join','chose','choose'],
    ['responsibilit','role','manage','task','duty','duties','charge'],['strength','good at','patien','careful','calm','honest','diligent'],['handle','deal','priorit','deadline','schedule','list','first','step','plan','progress','one by one','break'],['important','matter','key','essential','need'],
    ['compar','similar','both','same','differ','alike','valid'],
    ['weakness','improv','sometimes','too much','too long','try to','trying to','now i','working on'],
    ['stress','pressure','relax','calm','rest','exercise','run','walk','music','sleep','helps me','clear my'],
    ['help','support','assist','explain','taught','teach','tutor','showed'],['major','engineer','field','subject','science','design','machine','theory','lab'],
    ['guide','visit','client','guest','office','meeting room','parking','welcome','thank you for coming','let me','follow me','this way','elevator','floor','lobby','inside','door']],
  _enRel(q, t){
    const qs = new Set(this._enWords(q)), tl = String(t).toLowerCase(), ql = String(q).toLowerCase();
    if(this._enWords(t).some(w=>qs.has(w))) return true;
    if(/\b[A-Z]{2,5}\b/.test(t) && (String(q).match(/\b[A-Z]{2,5}\b/g) || []).some(a=>new RegExp('\\b' + a + '\\b').test(t))) return true;   // AI·KT 같은 약어
    if(this._EN_SYN.some(g=>g.some(w=>ql.includes(w)) && g.some(w=>tl.includes(w)))) return true;
    if(/\b(jobs?|work(ed|ing|s)?|team ?(member|project|leader)s?|teamwork|project|class|course|major|semester|professor|assignment|customers?|clients?|company|office|experience|tasks?|data|report|goals?|skills?|strengths?|weakness|results?|roles?|responsib\w*|part-time|intern(ship)?|volunteer\w*|club|colleagues?|manager|meeting|guests?|visitors?|students?|teachers?|school|universit(y|ies)|stud(y|ied)|learn(ed|ing)?|communicat\w*|career)\b/i.test(t)) return true;
    // 직접 한 일·학교 과제·일하는 방식 낱말 (복수형 포함)
    if(/\b(we|i|our team) (made|built|designed|created|developed|planned|organi[sz]ed|analy[sz]ed|solved|improved|presented|prepared|researched|tested|led|ran|wrote|interviewed)\b/i.test(t)) return true;
    if(/\b(steps?|process(es)?|problems?|ideas?|plans?|surveys?|research|proposals?|seminars?|capstone|presentations?|mistakes?|practi[cs]e|progress|quality|users?|products?|services?|features?|programs?|programming|languages?)\b/i.test(t)) return true;
    return /\b(because|so that|i would|i'd|i will|i'll|first(ly)?|for example|for instance|as a result|i learned|in charge|my role|which helped|that helped)\b/i.test(t);
  },
  /** 답변 상태 판정 */
  gate(text, ctx){
    const t = String(text||'').trim(); if(!t) return 'empty';
    const core = LF.ns(LF.tidy(t).replace(/(하하|허허|흐흐|히히|ㅋ+|ㅎ+)/g,''));
    if(core.length < 3 || /^(하|허|흐|히|아|어|음|에|네|예)+$/.test(core)) return 'noise';
    if(/^(네|예)?[,.\s]*(패스|넘어가|다음 질문|통과)/.test(t)) return 'pass';
    // 2026-12-02 영어 모름·패스: 짧아서 영어 판정(_isEn, 영문자 20자 이상)에 들지 못해 "I don't know"는 짧은 답, "Pass"는 답이 아님으로 봤음
    if(/[A-Za-z]/.test(t) && !/[가-힣]/.test(t)){
      const words = (t.match(/[A-Za-z']+/g) || []).length;
      if(words < 14 && /\b(i (do not|don't) know|i'm not sure|i am not sure|i have no idea|i (can't|cannot) (think|remember)|i don't remember|no idea)\b/i.test(t)) return 'dontKnow';
      if(words < 6 && /^(pass|skip|next( question)?)\b/i.test(t)) return 'pass';
    }
    const rel = ctx.relevance || 0;
    if(/((질문이|무슨)\s*(잘\s*)?(뭔지|무슨|말씀인지|말인지|이해가)|뭘 묻는|무슨 말씀|무슨 뜻|다시 (한\s*번\s*)?말씀|못 들었|잘 못 알아|비슷한 상황이 뭔지)/.test(t) && core.length < 45) return 'confused';
    if(/(모르겠|잘 모르|알 수가 없|알 수 없|기억이 (잘\s*)?(안|나지)|생각이 (잘\s*)?안 나|모름|몰라)/.test(t) && core.length < 45) return 'dontKnow';
    // 2026-11-27a "경험이 부족해서 고민해 봐야겠다"처럼 해 본 적이 없다고만 밝힌 짧은 답도 '모름'으로 (학교 시연에서 '보통'으로 보고 더 캐물었음. 서버 followup-question의 answerKind와 같은 기준, 짧은 답만)
    { const a = t.replace(/\s/g, '');
      if(core.length < 70 && (/(경험|해본적|해본일|다뤄본적|써본적|배운적|지식|전문성)(이|은|도)?(많이|거의|아직|전혀|별로)?(부족|없|적(습|어|다|은|고))/.test(a) || /(고민해봐야|생각해봐야|생각해보아야|고민해보아야|공부해봐야|알아봐야|더배워야|강화한후에|학습한후에|배운후에)/.test(a))) return 'dontKnow'; }
    if(/^(네|예|아+|음+|어+)?[,.\s]*(없습니다|없어요|없어|아닙니다|아니요|딱히 없|특별히 없|그런 거 없|따로 없|없는 것 같습니다|지금 말한 부분이 다|그게 다|아닙니다\s*없습니다)/.test(t) && core.length < 30) return 'deny';
    if(/(면접\s*(종료|끝)|테스트|마이크|스피커|화면이|버튼|안 들려|들리진 않|인식(돼|이 안)|에이아이로|프레임|안\s*잡혀|잡히나|잡혀요\?|들리나요|들려요\?|녹음\s*(돼|되나|되고))/.test(t) && rel <= 1) return 'offtopic';
    if(core.length < 12 && rel === 0 && (/(감사|안녕|수고|^네|^예)/.test(t) || !/(니다|요)$/.test(t.replace(/[.!?\s]+$/,'')))) return 'nonanswer';
    const banmal = ctx.banmal || 0, sentN = Math.max(1, ctx.sentences || 1);
    if(LF_HARM.test(t)) return 'offtone';
    if(LF_RISKY.test(lfRiskText(t)) && (rel <= 1 || banmal >= 1)) return 'offtone';
    if(banmal >= 1 && banmal/sentN >= 0.4 && rel <= 1) return 'offtone';
    // 2026-12-02 영어로 한 답: 아래 한국어 판정은 영어에 맞지 않음 (you·and·the 같은 흔한 낱말이 질문과 겹쳐 엉뚱한 답 15개가 모두 '보통 답')
    //   → 흔한 낱말을 뺀 질문 낱말 겹침 · 일·학교 낱말 · 답하는 말(because·I would·first·for example …)이 모두 없으면 관계없는 이야기
    if(this._isEn(t)){
      const words = (t.match(/[A-Za-z']+/g) || []).length;
      if(words >= 8 && !this._EN_OPEN.test(ctx.qText || '') && !this._enRel(ctx.qText || '', t)) return 'offtopic';
      return words < 6 || core.length < ctx.lo*0.3 ? 'short' : 'ok';
    }
    // 2026-12-02 대학생 면접 낱말 추가: 질문 낱말과 겹치지 않으면 맞는 답도 '관계없는 이야기'(점수 상한 25)로 봤음
    //   예시 답변 앞 두 단락(짧은 답) 292개 중 29개(10%) → 점검 scripts/tests/test_followup_e2e.js. 엉뚱한 답(영화·날씨·점심 …)은 그대로 잡음
    const relLoose = rel + (/(속기|기록|회의록|자격|지원자|면접|업무|직무|회사|기관|고객|이용자|주민|환자|학생|동료|팀원|선배|담당자|상급자|과제|수업|과목|전공|실습|프로젝트|아르바이트|근로|봉사|경험|역할|맡았|맡아|맡은|결과|배운|배웠|규정|원칙|절차|보고|입사|지원했|지원하게|질문|보호자|의료진|원인|방법|기준|안내|설명드|설명하|확인하|조사|분석|개선|학과|학교|학기|매출)/.test(t) ? 1 : 0);
    // 2026-12-02 길이 기준 40 → 25, 대신 '답하는 말'(하겠·때문·방법·~게 되었·~수 있습니다·예를 들면 …)이 있으면 관계없는 이야기로 보지 않음
    //   예전: 40자 안팎의 엉뚱한 답(영화·점심·버스 …) 48개 중 6개가 '보통 답'으로 꼬리질문까지 받았고, 답하는 말이 있는 맞는 답도 40자를 넘으면 잡혔음
    //   지금: 엉뚱한 답 '관계없는 이야기' 24 → 47개, 보통 답 6 → 0 · 맞는 답 잘못 잡음 예시 답변 전체 1 → 0, 앞 두 단락 3 → 1, 첫 문장 7 → 6
    //   '생각합니다·좋겠습니다·싶습니다'는 엉뚱한 답에도 흔해서 답하는 말로 치지 않음
    // 2026-12-02 같은 뜻 묶음(SYN_GROUPS)에 개선↔고치, 달라지다↔바뀌다, 골라↔고르, 다룰↔다뤄를 더함 → 첫 문장 잘못 잡음 6 → 2, 앞 두 단락 1 → 0
    //   동아리·학년·'~야 한다고'는 넣지 않음 (엉뚱한 답 "동아리 친구들이랑 노래방…", "줘야 한다고 동물병원에서…"가 빠져나감)
    if(relLoose === 0 && core.length >= 25 && !/(하겠|드리겠|찾겠|알리겠|듣겠|묻겠|여쭙겠|보겠|쓰겠|지키겠|때문|위해|노력|방법|되고 싶|배우|배운|해결|먼저|확인|소통|책임|도움|활용|적용|설명|게\s?되었|게\s?됐|수\s?있습니다|예입니다|예를\s?들|대표적)/.test(t)) return 'offtopic';
    if(core.length < 30 || core.length < ctx.lo*0.3) return 'short';
    return 'ok';
  },
  /** 답변 하나 평가. item: {q, ref, hint, followup, root, rootRef, prev, fieldId}, delivery: computeDelivery 결과, aiScore: AI 채점 점수(있으면 내용 축에 사용) */
  evaluate(item, answer, delivery, aiScore){
    item = item || {};
    const text = (answer||'').trim();
    const empty = !text;
    const isFu = !!item.followup;
    const rp = isFu ? null : (item.rp || RubricPoints.get(item));
    const type = isFu ? 'followup' : (rp && QTYPE_INFO[rp.type] ? rp.type : this.detectType(item.q));
    const rootType = isFu ? this.detectType(item.root || '') : type;
    const info = QTYPE_INFO[type];
    const fieldId = item.fieldId || (typeof state !== 'undefined' && state.selectedField ? state.selectedField.id : '');
    const tidy = LF.tidy(text);
    const sents = this._sentences(text);
    const tsents = this._sentences(tidy);
    const body = tsents.filter(x=>!/^(안녕하십니까|안녕하세요|반갑습니다|감사합니다|네[,.]?$|네 |예 )/.test(x) || x.length > 14);
    const first = (body[0] || tsents[0] || '');
    const chars = text.replace(/\s/g,'').length;
    const ansNs = LF.ns(text);
    const kws = this._tokens(text).map(koKeyword).filter(Boolean);
    // --- 관련성: 질문·모범답안·힌트(꼬리질문이면 본 질문·앞 답변)의 낱말이 답변에 얼마나 나오나 ---
    const ctxStems = [...new Set(lfStems([item.q, item.ref, item.hint, item.root, item.rootRef].filter(Boolean).join(' ')))];
    if(rp) rp.points.forEach(pt=>(pt.k||[]).forEach(k=>{ if(k && k.length>=2 && !ctxStems.includes(k)) ctxStems.push(k); }));
    const relHits = ctxStems.filter(k=>LF.has(ansNs, k));
    const domainSet = new Set(((typeof DEMO_UNIV_FIELDS !== 'undefined' && DEMO_UNIV_FIELDS) ? UNIV_TERMS : STENO_TERMS).filter(w=>text.includes(w)));   // 2026-11-03a 대학: 일반 직무 낱말
    const relevance = relHits.length + Math.min(2, [...domainSet].filter(w=>!/^(속기|속기사|기록)$/.test(w)).length);
    // --- 내용 (모범답안 요점 단위) ---
    const refText = item.ref || '';
    const pts = rp ? [] : (refText ? LF.points(refText) : []);
    // 채점 포인트가 있으면: 요점마다 같은 뜻 낱말 중 하나라도 나오면 말한 것으로 (핵심 요점은 두 배 비중)
    const qNs = LF.ns(item.q || '');
    const cov = rp ? rp.points.map(pt=>{ const ks0 = (pt.k||[]).filter(k=>k && !qNs.includes(k.replace(/\s/g,''))); const ks = ks0.length ? ks0 : (pt.k||[]); const hits = ks.filter(k=>k && (ansNs.includes(k.replace(/\s/g,'')) || (k.length >= 4 && ansNs.includes(k.slice(0,3))))); return { text: pt.p, keys: pt.k||[], hits, covered: hits.length >= 1, partial:false, core: !!pt.core, chipText: pt.chip || '', rp:true }; })
      : (pts.length ? LF.cover(pts, text) : []);
    const wOf = p=>p.core ? 2 : 1;
    const refCov = cov.length ? (cov.reduce((a,p)=>a + wOf(p)*(p.covered ? 1 : p.partial ? 0.5 : 0), 0) / cov.reduce((a,p)=>a+wOf(p), 0)) : null;
    const refInFirst = cov.some(p=>p.covered && p.hits.some(k=>LF.ns(first).includes(k)));
    // --- 문장 신호 ---
    const NUM_RE = /\d+\s*(명|번|회|년|개월|주|일|시간|분|개|건|퍼센트|%|급|타|자|배|점|월)|(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(명|번|회|년|개월|주|시간|건|가지)|\d{2,}/g;
    const numbers = (text.match(NUM_RE)||[]).length;
    const qEcho = item.q ? lfStems(item.q).filter(k=>LF.ns(first).includes(k)).length >= 2 : false;
    const conclusionFirst = !!first && first.replace(/\s/g,'').length <= 95 && !/^(음|어|그|저기|일단|글쎄)/.test(first) && (refInFirst || qEcho || /(니다|중요)[.!]?$/.test(first) || /(생각합니다|입니다|하겠습니다|중요)/.test(first));
    const reason = /(왜냐하면|이유는|때문|근거|덕분|므로|기에|해야|이라서|라서|위해서|위해)/.test(text);
    const when = /(당시|때|시절|년|개월|학기|인턴|근무|재학|동아리|프로젝트|아르바이트|실습|학원|과정|회사|기간|동안|정례|회기|저번에|예전에|지난|의회에서|법원에서|센터에서)/.test(text);
    const myAction = /(제가|저는|직접|맡아|맡았|담당|주도|제안|만들었|정리했|시도|해결했|진행했|작성했|했습니다|하였습니다)/.test(text);
    const result = /(결과|덕분에|그 뒤|이후|줄었|늘었|올랐|높아|개선|완료|성공|받았|칭찬|인정|성과|달라졌|해냈|마쳤)/.test(text);
    const learn = /(배웠|깨달|느꼈|알게|교훈|달라졌|이후로|그때부터|계기로|중요한지)/.test(text);
    const exp = /(예를 들어|예컨대|경험|당시|사례|실제로|했을 때|했던|한 적|해 봤|해 본|\d+\s*년|개월|때는|시절|근무했|근무하며|근무할 때|일했|인턴|동아리|실습|저번에|지난번)/.test(text);
    const firstStep = /(먼저|우선|가장 먼저|즉시|바로|일단|첫째|첫 번째)/.test(text);
    const principle = /(규정|절차|원칙|지침|매뉴얼|기준|법|정확|있는 그대로|임의로|추측|중립|공정|비밀|보안|책임|객관)/.test(text);
    const report = /(보고|상급자|상사|선배|팀장|동료|팀원|위원장|재판장|담당자|알리|알려|공유|요청|협의|분담|말씀드리|대화를|물어보)/.test(text);
    const after = /(이후|사후|끝나고|끝난 (뒤|후)|마친 (뒤|후)|작성 후|재발|예방|다시 (확인|듣|들으)|재확인|점검|대조|보완|정정|검토|체크)/.test(text);
    const steps = (text.match(/(먼저|우선|그다음|그 다음|다음으로|마지막으로|둘째|셋째|첫째|그리고 나서|이후)/g)||[]).length >= 2 || (firstStep && tsents.length >= 3);
    const closing = /(따라서|그래서|결론적으로|앞으로|하겠습니다|노력하겠|되겠습니다|기여|마지막으로|다짐|정리하면|이상입니다)/.test(text);
    const org = /(국회|법원|의회|검찰|센터|기관|학교|회사|공단|이곳|이 기관|사무처)/.test(text);
    const defFirst = refInFirst || /(은|는|이란|란)\s.*(입니다|말합니다|제도|것|뜻|의미)/.test(first);
    const weakQ = /(단점|약점)/.test(item.q||'');
    // --- 말투 (음성 인식이라 마침표는 보지 않음) ---
    const endOf = s=>s.replace(/[.!?~…]+$/,'').trim();
    const banmalS = sents.filter(s=>{ const e = endOf(s); return /(어|아|야|지|해|냐|니|잖아|거든|겠지|래|자|싶어|좋아|몰라|했어|있어|없어|이야|거야|는데)$/.test(e) && !/(요|다|까|죠|니다)$/.test(e) && e.length >= 3; });
    const haeyo = sents.filter(s=>/(구요|고요|거든요|는데요|더라고요)$/.test(endOf(s))).length;
    const fillerList = this._tokens(text).filter(w=>LF_FILLERS.includes(w));
    const fillerTop = [...new Set(fillerList)].slice(0,3);
    const ctx = { text, tidy, first, lead: tsents.slice(0,2).join(' '), sentences: tsents.length, chars, numbers, domain: domainSet.size, example: exp, exp, reason, closing, conclusionFirst, refInFirst, refCov,
      when, myAction, result, learn, firstStep, principle, report, after, steps, org, defFirst, weakQ, relevance, banmal: banmalS.length, lo: info.range[0],
      qText: [item.q, item.root].filter(Boolean).join(' ') };   // 2026-12-02 영어 답 판정용
    if(isFu && item.prev && !empty) ctx.cons = lfConsistency(item.prev, text);
    const g = empty ? 'empty' : this.gate(text, ctx);
    // --- 체크리스트 ---
    let checks = info.check;
    if(!isFu){ const hc = (typeof univChecks === 'function') ? univChecks(item.q) : null; if(hc) checks = hc; }   // 2026-11-03a 대학 질문은 질문별 평가 요소로
    let demand = null;
    if(isFu){
      demand = LF_DEMAND.find(d=>d.re.test(item.q||'')) || null;
      checks = [ LF_CK('질문에 바로 답함', '바로 답함', '요구한 내용을 첫 문장에', a=>a.conclusionFirst && (a.relevance>=1 || (demand && demand.fn(a)))) ];
      if(demand) checks.push(LF_CK(demand.label, demand.label.slice(0,10), demand.act, demand.fn));
      checks.push(LF_CK('구체적 근거·사례', '구체적 근거', '사례나 숫자 하나 넣기', a=>(a.exp && a.myAction) || a.numbers>0));
      if(item.prev && LF.ns(item.prev).length >= 10) checks.push(LF_CK('앞 답변에 새 내용 더함', '새 내용 추가', '앞 답에 없던 근거 더하기', a=>a.cons && a.cons.repeat < 0.6 && a.cons.fresh >= 3));
    }
    const checklist = checks.map(c=>({ label:c.label, good:c.good, act:c.act, ok: !empty && g!=='noise' && g!=='nonanswer' && g!=='pass' && !!c.fn(ctx) }));
    const checkRatio = checklist.length ? checklist.filter(c=>c.ok).length / checklist.length : 0;
    // --- 내용 점수 ---
    let content;
    if(empty) content = { score:0, matched:[], missed:[], noRef: !pts.length };
    else{
      const checkScore = 32 + checkRatio*50 + Math.min(10, relevance*2) + (numbers?5:0);
      let sc;
      if(cov.length && rp){ const covScore = 30 + refCov*64 + Math.min(4, relevance); sc = 0.7*covScore + 0.3*checkScore; }
      else if(cov.length){ const covScore = 32 + refCov*60 + Math.min(6, relevance); sc = Math.max(covScore, 0.8*checkScore + 0.2*covScore); }
      else sc = checkScore;
      if(relevance === 0) sc = Math.min(sc, 40);
      content = { score: Math.round(Math.min(98, sc)), matched: cov.filter(p=>p.covered).map(p=>LF.plain(p.text, 30)), missed: cov.filter(p=>!p.covered).map(p=>LF.plain(p.text, 40)), noRef: !cov.length, ratio: refCov, points: cov };
    }
    // 감점 신호(틀린 답·위험한 답): "~하지 않겠다"처럼 바로 뒤에 부정이 붙으면 제외
    const xHits = [];
    if(rp && rp.x && !empty) rp.x.forEach(x=>{ const k = (x.k||[]).find(k=>{ const i = k ? ansNs.indexOf(k.replace(/\s/g,'')) : -1; return i >= 0 && !/^.{0,6}(않|안|말|못|없|아니)/.test(ansNs.slice(i + k.length)); }); if(k) xHits.push(x); });
    if(xHits.length && content.score) content.score = Math.max(20, content.score - 12*xHits.length);
    // 꼬리질문: 앞 답을 그대로 되풀이하면 내용 점수를 낮춤
    if(ctx.cons && ctx.cons.repeat >= 0.6 && chars >= 20) content.score = Math.min(content.score, 50);
    if(typeof aiScore === 'number') content = Object.assign({}, content, { score: aiScore, ai:true });
    // --- 구조 ---
    const structure = { score: empty ? 0 : Math.min(100, 25 + (conclusionFirst?22:0) + (reason?18:0) + (exp?15:0) + (closing?12:0) + (steps?10:0) + (tsents.length>=3?0:-8)), conclusionFirst, reason, example: exp, closing, sentences: tsents.length };
    // --- 구체성 ---
    const proper = (text.match(/(국회|법원|검찰|의회|센터|공단|공사|위원회|대학|고등학교|회사|사무처|재판부|경찰|학원|사무국)/g)||[]).length;
    const uniq = new Set(kws).size;
    let detailScore = empty ? 0 : Math.min(100, 28 + Math.min(30, numbers*12) + Math.min(28, domainSet.size*6) + Math.min(12, proper*6) + Math.min(15, Math.round(uniq*0.7)) + (firstStep&&after?6:0));
    if(chars < 40 && !empty) detailScore = Math.min(detailScore, 40);
    const detail = { score: detailScore, numbers, domain: domainSet.size, domainTerms:[...domainSet].slice(0,6), proper, uniq };
    // --- 분량 ---
    const [lo, hi] = info.range; let lenScore, lenLabel;
    if(empty){ lenScore = 0; lenLabel = '없음'; }
    else if(chars < lo){ lenScore = Math.max(20, Math.round(100*chars/lo)); lenLabel = chars < lo*0.5 ? '많이 짧음' : '조금 짧음'; }
    else if(chars > hi){ lenScore = Math.max(50, Math.round(100 - (chars-hi)/hi*60)); lenLabel = chars > hi*1.6 ? '많이 김' : '조금 김'; }
    else { lenScore = 100; lenLabel = '적당'; }
    const length = { score: lenScore, chars, label: lenLabel, range:[lo,hi] };
    // --- 태도·언어 ---
    let att = 88; const attNotes = [];
    if(banmalS.length){ att -= Math.min(35, 18 + banmalS.length*6); attNotes.push(`반말로 끝난 문장이 있어요("${LF.plain(endOf(banmalS[0]).slice(-18), 18)}"). 연습이라도 모든 문장을 "~습니다"로 맺어 주세요.`); }
    const risky = lfRiskText(text).match(LF_RISKY) || text.match(LF_HARM);
    if(risky){ att -= 18; attNotes.push(`"${risky[0]}"처럼 면접에서 오해를 살 수 있는 표현이 있어요. 기관과 업무는 공공성·기록의 의미와 연결해 말해 주세요.`); }
    const avoid = (text.match(/(모르겠|글쎄|딱히|별로 없|없는 것 같|잘 모르|기억이 안)/g)||[]).length;
    if(avoid && g === 'ok'){ att -= 10; attNotes.push('"잘 모르겠다·딱히" 같은 말은 빼고, 아는 범위에서 결론부터 말해 보세요.'); }
    if(LF_CLICHE.test(text) && !numbers && !(exp && myAction && when) && content.score){ content.score = Math.max(20, content.score - 8); }
    if(LF_CLICHE.test(text) && !numbers && !(exp && myAction && when)){ att -= 6; attNotes.push(`"${(text.match(LF_CLICHE)||[''])[0]}" 같은 말은 누구나 하는 표현이라 사례나 숫자가 붙어야 힘이 생겨요. 실제 면접에서도 "그 책임감을 구체적으로 설명해 주세요"라는 꼬리질문이 이어졌어요.`); }
    if(fillerList.length >= 3 && fillerList.length/Math.max(1,chars)*100 >= 1.2){ att -= Math.min(14, fillerList.length*2); attNotes.push(`"${fillerTop.join('", "')}" 같은 군말이 ${fillerList.length}번 나왔어요. 말하기 전에 첫 문장을 정해 두면 줄어요.`); }
    if(/(것 같습니다|거 같습니다|것 같아요|거 같아요)/.test(text) && g === 'ok' || /(것 같습니다|거 같습니다)$/.test(text.replace(/[.!?\s]+$/,''))){ att -= 4; attNotes.push('"~것 같습니다"보다 "~하겠습니다", "~입니다"로 단정하면 확신 있게 들려요.'); }
    if(haeyo >= 2){ att -= 5; attNotes.push('"~구요·~거든요"로 말끝이 늘어지는 곳이 있어요. "~고, ~습니다"로 끊어 말하면 더 단정해 보여요.'); }
    if(/(못했|부족합니다|자신이 없|힘들었습니다)/.test(text) && !/(보완|노력|극복|개선)/.test(text)){ att -= 6; attNotes.push('자신을 낮추는 말 뒤에는 "그래서 이렇게 보완하고 있다"를 꼭 붙여 주세요.'); }
    if(/(노력하겠|하겠습니다|준비했|준비하고|기여)/.test(text)) att += 6;
    // 실제 면접 후기에서 감점으로 이어졌다는 답 방식
    const rType = isFu ? rootType : type;
    const rflags = (g === 'ok' || g === 'short') ? REAL_IV.flags.filter(f=>f.types.test(rType) && f.re.test(text) && !f.unless(ctx)) : [];
    rflags.forEach(f=>{ att -= 6; attNotes.unshift(String(f.note).replace(/^실제 면접 후기:\s*/, '')); });
    if(rflags.length && content.score) content.score = Math.max(20, content.score - Math.min(10, 5*rflags.length));
    xHits.forEach(x=>{ att -= 8; attNotes.unshift(x.n); });
    if(ctx.cons){
      if(ctx.cons.repeat >= 0.6 && chars >= 20) attNotes.unshift('앞 답변을 거의 그대로 되풀이했어요. 꼬리질문에는 앞에서 말하지 않은 근거·사례·숫자를 더해야 해요.');
      if(ctx.cons.clash){ att -= 5; const ra = w=>LF.batchim(String(w).slice(-1)) ? '이라고' : '라고'; attNotes.push(`앞에서는 "${ctx.cons.clash.before}"${ra(ctx.cons.clash.before)} 했는데 이번엔 "${ctx.cons.clash.now}"${ra(ctx.cons.clash.now)} 했어요. 같은 경험이라면 숫자를 맞춰 주세요.`); }
    }
    const attitude = { score: empty ? 0 : Math.max(20, Math.min(100, att)), avoid, notes: attNotes, banmal: banmalS.length, fillers: fillerList.length };
    // --- 전달력 ---
    const dl = (delivery && delivery.measured) ? { score: delivery.score, measured:true } : { score:null, measured:false };
    // --- 합계 + 답변 상태에 따른 상한 ---
    const W = { content:35, structure:15, detail:15, length:10, attitude:10, delivery:15 };
    const cap = LF_GATE_CAP[g];
    if(cap != null && cap < 50){ content.score = Math.min(content.score, cap); structure.score = Math.min(structure.score, cap + 10); detail.score = Math.min(detail.score, cap + 10); attitude.score = Math.min(attitude.score, (g==='dontKnow'||g==='confused'||g==='deny') ? 60 : cap + 15); }
    const parts = [['content',content.score],['structure',structure.score],['detail',detail.score],['length',length.score],['attitude',attitude.score]];
    if(dl.measured) parts.push(['delivery', dl.score]);
    const wsum = parts.reduce((a,[k])=>a+W[k],0);
    let total = empty ? 0 : Math.round(parts.reduce((a,[k,v])=>a+W[k]*v,0)/wsum);
    const shortQ = !isFu && LF_SHORTQ.test(String(item.q || '')) && String(item.q || '').length <= 45;
    if(g === 'short' && shortQ){ length.score = Math.max(length.score, 90); structure.score = Math.max(structure.score, 80); detail.score = Math.max(detail.score, 75); total = empty ? 0 : Math.round(parts.map(([k,v])=>[k, k==='length'?length.score:k==='structure'?structure.score:k==='detail'?detail.score:v]).reduce((a,[k,v])=>a+W[k]*v,0)/wsum); }
    else if(g === 'short'){ const sc = (chars < 15 ? 38 : chars < 25 ? 45 : 55) + (refCov != null && refCov >= 0.5 ? 10 : 0); total = Math.min(total, sc); content.score = Math.min(content.score, sc + 10); }
    else if(cap != null) total = Math.min(total, cap);
    if(ctx.cons && ctx.cons.repeat >= 0.6 && chars >= 20) total = Math.min(total, 55);
    // 보정(2026-10-12, AI 채점 기준 41개 답변과 비교): 오해 표현은 35점 위로 못 가게, 군말이 많으면 조금 깎음
    if(risky && !empty) total = Math.min(total, 35);
    if(fillerList.length >= 6 && !empty) total = Math.max(0, total - 4);
    // 2026-10-19e: 지식·상황·방법·가치 문항에서 채점 요점을 거의 하나도 말하지 않으면(다른 질문의 답·엉뚱한 답) 55점 위로 못 가게
    //   (모범답안 자체는 요점 95% 안팎, 실제 좋은 답변은 50% 이상이라 영향 없음. 자기소개·경험처럼 사람마다 다른 문항은 제외)
    const offTopic = !!(rp && !isFu && !empty && typeof aiScore !== 'number' && refCov != null && refCov < 0.2 && /^(knowledge|situation|method|value|general)$/.test(type) && (g === 'ok' || g === 'short'));
    if(offTopic) total = Math.min(total, 55);
    const grade = this.grade(total);
    // --- 빠진 내용 ---
    const missing = [];
    if(g === 'ok' || g === 'short'){
      cov.filter(p=>!p.covered).sort((a,b)=>(b.core?1:0)-(a.core?1:0)).slice(0,2).forEach(p=>missing.push(p.rp ? `${p.core ? '핵심 요점' : '요점'} "${p.text}"이 빠졌어요.`.replace(/"이 빠졌/, LF.batchim(p.text.slice(-1)) ? '"이 빠졌' : '"가 빠졌') : `모범답안의 "${LF.plain(p.text, 40)}" 부분이 빠졌어요.`));
      const ckFail = checklist.filter(c=>!c.ok);
      // 채점 포인트가 있는 문항은 요점 위주로 보고, 일반 체크 항목은 둘 이상 빠졌을 때만 덧붙임
      if(!rp || ckFail.length >= 2) ckFail.slice(0, missing.length ? 1 : 2).forEach(c=>missing.push(`${c.label} 부분이 없어요 → ${c.act}`));
    }
    if(offTopic) missing.unshift('질문이 묻는 요점이 거의 나오지 않았어요. 질문을 다시 듣고 묻는 것에 먼저 답해 보세요.');
    const modelSummary = refText ? this._sentences(refText).slice(0,3).join(' ').slice(0,220) : '';
    const rb = { shortQ: (typeof shortQ !== 'undefined') && shortQ, type, rootType, typeLabel: info.label, axes:{ content, structure, detail, length, attitude, delivery: dl }, total, grade, checklist, missing, modelSummary, empty, gate: g, demand: demand ? demand.id : null, fieldId, cov, ctx, rp: rp ? { say: rp.say || '', id: rp.id } : null, xHits: xHits.length, flags: rflags.map(f=>f.id), real: isFu ? null : RealIV.match(item.q, fieldId) };
    rb.local = this.compose(item, text, rb);
    return rb;
  },
  /** AI 채점과 같은 모양의 피드백 만들기: {feedback, strengths[], improvements[], rewrite} */
  compose(item, text, rb){
    const g = rb.gate, c = rb.ctx, cov = rb.cov || [], info = QTYPE_INFO[rb.type];
    const demand = rb.demand ? LF_DEMAND.find(d=>d.id===rb.demand) : null;
    const fieldView = LF_FIELD_VIEW[rb.fieldId] || '';
    const personal = /^(intro|motive|experience|personality|plan|closing)$/.test(rb.type);
    const refIsList = !!item.ref && !/(니다|이다|한다)\.?/.test(item.ref);
    const refRw = rb.rp && rb.rp.say ? rb.rp.say : (cov.length && !refIsList && !personal) ? LF.refRewrite(cov) : '';
    const usePts = cov.length && (!personal || !!rb.rp);
    const tplRw = demand ? demand.tpl : (LF_TPL[rb.type] || LF_TPL.general);
    const keyPoint = rb.rp && cov.length ? (cov.filter(p=>p.core).map(p=>p.text).slice(0,2).join(', ') || cov[0].text) : cov.length ? LF.plain(cov[0].text + (cov[1] && cov[0].text.length < 18 ? ', ' + cov[1].text : ''), 48) : '';
    const quote = LF.quote(text, 26);
    const J = (w, a, b)=>w + LF.josa(w, a, b);
    const out = { feedback:'', strengths:[], improvements:[], rewrite:'' };
    if(g === 'empty'){ out.feedback = '답변 내용이 기록되지 않았습니다.'; return out; }
    if(g !== 'ok' && g !== 'short'){
      const S = [];
      if(g === 'noise' || g === 'pass'){
        S.push(`답변이 거의 기록되지 않았어요("${quote}").`);
        S.push('실제 면접에서 웃음이나 침묵으로 넘기면 준비가 안 된 것으로 보입니다. 생각할 시간이 필요하면 "잠시 생각을 정리해도 되겠습니까?"라고 양해를 구한 뒤 핵심 한 문장부터 말해 보세요.');
        out.improvements = ['핵심 한 문장부터 말하기', '생각할 시간 양해 구하기'];
      }else if(g === 'nonanswer'){
        S.push(`"${quote}"는 질문에 대한 답이 아니었어요.`);
        S.push('준비가 덜 된 질문이라도 "잠시 생각을 정리해도 되겠습니까?"라고 양해를 구한 뒤, 결론 한 문장과 이유 한 가지만이라도 말해 보세요.');
        S.push(info.view);
        out.improvements = ['결론 한 문장부터 말하기', '이유 한 가지 덧붙이기'];
      }else if(g === 'dontKnow'){
        S.push(`"${quote}"로 답을 마치면 면접관은 준비가 부족하다고 받아들여요.`);
        S.push('모를 때는 ① 솔직히 인정하고 ② 아는 범위의 한 가지라도 말한 뒤 ③ "면접 후 꼭 확인해 익히겠습니다"처럼 배우려는 자세를 덧붙이면 오히려 좋은 인상을 줄 수 있어요.');
        if(keyPoint) S.push(`이 질문의 핵심은 "${keyPoint}"예요.`);
        S.push('"정확히는 모르지만 꼭 익히겠습니다"처럼 인정하고 배우겠다고 하는 답이 좋게 평가받아요.');
        out.strengths = /(죄송|솔직)/.test(text) ? ['솔직하게 인정'] : [];
        out.improvements = ['아는 범위부터 말하기', '확인·학습 의지 덧붙이기'];
      }else if(g === 'confused'){
        S.push(`"${quote}"라고 답하셨는데, 질문이 잘 이해되지 않을 때는 "죄송하지만 질문을 한 번만 더 말씀해 주시겠습니까?"라고 확인해도 감점되지 않아요.`);
        S.push(demand ? `이 꼬리질문은 "${demand.label}"${LF.josa(demand.label,'을','를')} 확인하려는 질문이에요.` : info.view);
        out.improvements = ['질문 다시 확인 요청하기', '확인 후 결론부터 답하기'];
      }else if(g === 'deny'){
        S.push(`"${quote}"로만 끝나면 대화가 끊기고, 면접관이 확인하려던 것을 보여 줄 기회를 놓쳐요.`);
        S.push('정말 해당하는 일이 없다면 "직접 겪은 일은 없지만, 그런 상황이라면 이렇게 하겠습니다"처럼 비슷한 경험이나 대처 방법으로 이어 가 보세요.');
        if(demand) S.push(`이 꼬리질문은 "${demand.label}"${LF.josa(demand.label,'을','를')} 듣고 싶어 하는 질문이에요.`);
        out.improvements = ['비슷한 경험으로 이어 가기', '대처 방법 한 가지 말하기'];
      }else if(g === 'offtone'){
        S.push(`"${quote}"는 면접 답변으로는 말투와 내용이 질문과 맞지 않아요.`);
        S.push('연습이라도 실제 면접처럼 "~습니다"로, 질문에 맞는 내용을 말해야 정확한 피드백을 받을 수 있어요.');
        S.push(demand ? `이 꼬리질문은 "${demand.label}"${LF.josa(demand.label,'을','를')} 묻고 있어요.` : info.view);
        out.improvements = ['"~습니다"로 답하기', '질문에 맞는 내용 말하기'];
      }else if(g === 'offtopic'){
        S.push('질문과 관계없는 이야기가 이어졌어요. 면접관은 질문에 대한 답을 첫 문장에서 듣고 싶어 해요.');
        S.push(demand ? `이 꼬리질문은 "${demand.label}"${LF.josa(demand.label,'을','를')} 묻고 있어요.` : info.view);
        out.improvements = ['질문을 되짚고 답하기', '결론부터 한 문장으로'];
      }
      out.feedback = S.join(' ');
      out.rewrite = (g === 'confused' ? '죄송하지만 질문을 한 번만 더 말씀해 주시겠습니까? ' : '') + (refRw || tplRw);
      if(g === 'dontKnow' && !refRw) out.rewrite = '정확하지는 않지만, 제가 알기로는 [아는 내용 한 가지]입니다. 면접 후 꼭 확인해 익혀 두겠습니다.';
      return out;
    }
    // ---- 정상 답변: ① 인용으로 잘한 점 ② 빠진 핵심 ③ 유형·기관 관점 ④ 말투·분량 메모 ----
    const S = [];
    const qStems = lfStems(item.q || '');
    const sents = this._sentences(c.tidy).filter(s=>s.replace(/\s/g,'').length >= 6 && !/^(네[,.]?\s*)?(안녕하십니까|안녕하세요|반갑습니다)[.!]?$/.test(s.trim()));
    const scored = sents.map((s, i)=>{
      const sn = LF.ns(s); let sc = 0, why = '';
      const echo = qStems.filter(k=>sn.includes(k)).length >= 2 && sn.length < 40 && !/(겠습니다|했습니다)$/.test(s);
      const hitPt = cov.find(p=>p.covered && p.hits.some(k=>sn.includes(k)));
      if(hitPt && (!personal || rb.rp)){ sc += 3; why = '면접관이 기대하는 핵심을 짚었어요'; }
      if(/\d+\s*(명|번|회|년|개월|주|일|시간|분|개|건|%|급|타|자|배|점)|\d{2,}/.test(s)){ sc += 2; if(!why) why = '숫자를 넣어 구체적으로 말했어요'; }
      if(i === 0 && c.conclusionFirst && !echo){ sc += 1.5; if(!why) why = '첫 문장에서 결론을 먼저 말했어요'; }
      if(/(먼저|우선)/.test(s) && /situation|method/.test(rb.type)){ sc += 1; if(!why) why = '무엇부터 할지 먼저 밝혀 판단 순서가 보여요'; }
      if(/(규정|절차|원칙|정확|있는 그대로|임의로|추측)/.test(s)){ sc += 1; if(!why) why = '판단 기준을 분명히 했어요'; }
      if(/(제가|저는|직접|맡)/.test(s) && (rb.type==='experience' || rb.rootType==='experience' || personal)){ sc += 1; if(!why) why = '내가 한 일을 중심으로 말했어요'; }
      if(/(배웠|깨달|알게)/.test(s)){ sc += 1; if(!why) why = '경험에서 배운 점까지 이어 갔어요'; }
      if(demand && i === 0 && rb.checklist.some(x=>x.label===demand.label && x.ok)){ sc += 2; if(!why) why = '질문이 요구한 내용을 첫 문장에서 바로 말했어요'; }
      if(echo) sc -= 3;
      if(sn.length > 70) sc -= 1;
      return { s, sc, why };
    }).sort((a,b)=>b.sc-a.sc);
    const best = scored[0];
    const NEED = { situation:'구체적인 대응 순서', method:'실제로 쓰는 방법', value:'이유와 근거', knowledge:'정확한 개념', experience:'실제 경험의 내용', personality:'근거가 되는 일화', motive:'이 기관을 택한 이유', plan:'구체적인 계획', intro:'나를 보여 줄 경험', closing:'기억에 남길 강점', general:'핵심 답과 이유', followup: demand ? demand.label : '면접관이 묻는 내용' };
    const low = rb.total < 45 || !best || best.sc <= 0;
    if(low){
      S.push(`"${LF.quote(best ? best.s : text, 28)}"만으로는 ${J(NEED[rb.type] || '핵심 답', '이', '가')} 드러나지 않아요.`);
    }else{
      S.push(`"${LF.quote(best.s, 30)}"처럼 ${best.why}.`);
    }
    // ② 빠진 것
    const missPts = cov.filter(p=>!p.covered).sort((a,b)=>((b.core?1:0)-(a.core?1:0)) || (a.hits.length - b.hits.length));
    const failedAll = rb.checklist.filter(x=>!x.ok);
    const failed = rb.rp ? (failedAll.length >= 2 ? failedAll : []) : failedAll;
    if(missPts.length && usePts){
      const a = LF.plain(missPts[0].text, 38);
      if(low) S.push(`"${a}"` + (missPts[1] ? `, "${LF.plain(missPts[1].text, 30)}"` : '') + ' 같은 내용이 들어가야 해요.');
      else if(missPts.length >= 2 && rb.total < 75) S.push(`"${a}", "${LF.plain(missPts[1].text, 30)}" 같은 내용은 답변에서 빠져 있어요.`);
      else S.push(`"${a}" 같은 내용은 답변에서 빠졌어요.` + (rb.total >= 60 ? ' 이 한 문장만 더하면 훨씬 단단해집니다.' : ''));
    }else if(failed.length){
      const names = failed.slice(0,2).map(x=>x.label);
      S.push(low ? `${names.join(', ')}${LF.josa(names[names.length-1],'이','가')} 들어가야 해요.` : `${names.join(', ')} 부분은 아직 보이지 않아요.`);
    }else if(rb.total >= 75 && demand){
      S.push(`면접관이 물은 "${demand.label}"${LF.josa(demand.label,'을','를')} 첫 문장에서 바로 답해 설득력이 높아요.`);
    }else if(rb.total >= 80){
      S.push('질문 유형에 필요한 요소를 고루 갖춘 답변이에요.');
    }
    // ③ 관점
    if(demand && failed.some(x=>x.label===demand.label)) S.push(`이 꼬리질문은 "${demand.label}"${LF.josa(demand.label,'을','를')} 확인하려는 질문이라, 그 내용을 첫 문장에 바로 말해야 해요.`);
    else if(failed.length >= 2 || (personal && failed.length)) S.push(info.view);
    else if(fieldView && /situation|knowledge|value|method/.test(rb.type)) S.push(fieldView);
    // ③-2 실제 면접 후기 팁 (감점 신호가 없고 자리가 남을 때)
    if(!(rb.flags && rb.flags.length) && rb.total < 85 && S.length <= 3){ const tp = RealIV.tip(rb.type, item.q || ''); if(tp) S.push(tp); }
    // ④ 말투·분량
    const notes = rb.axes.attitude.notes;
    if(notes.length) S.push(notes[0]);
    const L = rb.axes.length;
    if(rb.shortQ && g === 'short'){ /* 짧게 묻는 사실 질문은 짧은 답이 맞음 */ }
    else if(g === 'short' || L.label === '많이 짧음') S.push(`답변이 ${L.chars}자로 짧아요. 이유나 예시를 한두 문장 더해 ${L.range[0]}자 안팎으로 말해 보세요.`);
    else if(L.label === '많이 김') S.push(`답변이 ${L.chars}자로 길어요. 핵심 위주로 ${L.range[1]}자 안쪽으로 줄여 보세요.`);
    out.feedback = S.slice(0, 5).join(' ');
    // 칩
    const nSt = rb.total >= 75 ? 3 : rb.total >= 55 ? 2 : rb.total >= 45 ? 1 : 0;
    const st = [];
    rb.checklist.filter(x=>x.ok).forEach(x=>{ if(st.length < nSt && x.good) st.push(x.good); });
    if(st.length < nSt && c.numbers > 0) st.push('숫자로 구체화');
    if(st.length < nSt && cov.length && c.refCov >= 0.6 && !personal) st.push('핵심 요소 포함');
    if(st.length < nSt && !notes.length && rb.axes.attitude.score >= 85 && rb.total >= 55) st.push('단정한 말투');
    out.strengths = [...new Set(st)].slice(0, nSt);
    const im = [];
    const FLAG_CHIP = { dialogOnly:'대화 다음 단계 넣기', justFollow:'근거로 한 번 더 설명', delegate:'내가 할 일 넣기', certOnly:'실제로 해 본 실무 말하기', idealistic:'실제 장면으로 말하기', overwork:'극단적 표현 빼기', personalMotive:'업무 적성으로 마무리', putdown:'상대 의견 인정하기' };
    (rb.flags||[]).forEach(id=>{ if(FLAG_CHIP[id] && im.length < 2) im.push(FLAG_CHIP[id]); });
    if(missPts.length && usePts) im.push(missPts[0].chipText || LF.chip(missPts[0]));
    if(missPts[1] && missPts[1].core && missPts[1].chipText && im.length < 2) im.push(missPts[1].chipText);
    failed.forEach(x=>{ if(im.length < 3 && !im.includes(x.act) && !im.some(y=>y.slice(0,4)===x.act.slice(0,4))) im.push(x.act); });
    if(im.length < 3 && rb.axes.attitude.banmal) im.push('"~습니다"로 맺기');
    if(im.length < 3 && rb.axes.attitude.fillers >= 3) im.push('군말 줄이기');
    if(im.length < 3 && g === 'short') im.push('이유·예시 한 문장 더');
    out.improvements = im.slice(0,3).map(x=>x.length > 18 ? x.slice(0,17)+'…' : x);
    // 이렇게 말해 보세요
    const politeFirst = g === 'short' ? null : sents.find(s=>/(니다)$/.test(s.replace(/[.!?]+$/,'')) && s.replace(/\s/g,'').length >= 10 && s.length <= 60 && !LF_RISKY.test(s) && !LF_CLICHE.test(s));
    const goodS = scored.filter(x=>x.sc > 0 && /니다$/.test(x.s.replace(/[.!?]+$/,'')) && x.s.length <= 90).slice(0,2).map(x=>x.s);
    if(refRw && !(rb.total >= 85 && goodS.length >= 2 && refIsList)){
      out.rewrite = refRw;
    }else if(rb.total >= 85 && goodS.length >= 2){
      // 이미 좋은 답: 핵심 두 문장만 남겨 더 짧고 단단하게
      const ordered = sents.filter(s=>goodS.includes(s));
      out.rewrite = ordered.map(s=>LF.finalize(s)).join(' ');
      if(out.rewrite.length > 160) out.rewrite = LF.finalize(ordered[0]);
    }else if(personal && politeFirst && LF_TPL_NEXT[rb.type]){
      out.rewrite = LF.finalize(politeFirst) + ' ' + LF_TPL_NEXT[rb.type];
    }else out.rewrite = tplRw;
    return out;
  },
  grade(t){ return t>=90?'A+':t>=80?'A':t>=70?'B+':t>=60?'B':t>=50?'C':'D'; },
  AXIS_LABELS: { content:'내용', structure:'구조', detail:'구체성', length:'분량', attitude:'태도·언어', delivery:'전달력' },
  /** 문항별 피드백 문장 (AI가 꺼져 있을 때 결과 화면·저장에 쓰임) */
  feedbackText(rb, analysis){
    if(!rb || rb.empty) return '답변 내용이 기록되지 않았습니다.';
    const loc = rb.local || this.compose({}, '', rb);
    let t = loc.feedback;
    if(analysis && analysis.followup && analysis.evaluation) t += ` 면접관 메모: ${analysis.evaluation}`;
    // 2026-10-22q: '이렇게 말해 보세요' 칸 대신 예시 문장을 피드백 안에 이어 씀
    const rw = String((analysis && analysis.rewrite) || '').trim();
    if(rw && !analysis.ai) t += `\n\n예를 들어 이렇게 말해 볼 수 있어요. "${rw.replace(/["“”]/g, '')}"`;
    return t;
  },
  /** 면접 전체 요약: 축 평균·등급·강점·보완·추천 유형 */
  summarize(list){
    const all = list.filter(Boolean);
    const rbs = all.filter(r=>!r.empty); const keys = ['content','structure','detail','length','attitude','delivery'];
    const avg = {}; keys.forEach(k=>{ const v = rbs.map(r=>r.axes[k].score).filter(x=>typeof x==='number'); avg[k] = v.length ? Math.round(v.reduce((a,b)=>a+b,0)/v.length) : null; });
    const total = rbs.length ? Math.round(rbs.reduce((a,r)=>a+r.total,0)/rbs.length) : 0;
    const S = { content:'질문마다 핵심 내용을 대부분 짚어 답했어요.', structure:'결론을 먼저 말하고 이유·예시를 붙이는 구조가 안정적이에요.', detail:'숫자·기관명·직무 용어로 구체적으로 말했어요.', length:'답변 분량이 질문에 맞게 적당했어요.', attitude:'격식 있는 말투와 긍정적인 표현이 좋았어요.', delivery:'말하기 속도·군말·답변 시간이 안정적이었어요.' };
    const I = { content:'모범답안의 핵심 요점이 빠진 답변이 있어요. 문항별 피드백에 있는 예시 문장을 소리 내어 따라 해 보세요.', structure:'첫 문장에 결론을 말하고 이유·예시를 붙이는 순서를 연습해 보세요.', detail:'기간·횟수·자격 같은 숫자와 실제 업무 장면을 넣어 말해 보세요.', length:'질문 유형에 맞는 분량(대체로 30초~1분)을 맞춰 보세요.', attitude:'반말·군말·"성실·열심히" 같은 상투어를 줄이고 "~습니다"로 맺어 보세요.', delivery:'말하기 속도와 군말, 답변 시간을 의식하면서 연습해 보세요.' };
    const ranked = keys.filter(k=>avg[k]!=null).sort((a,b)=>avg[b]-avg[a]);
    const strengths = ranked.filter(k=>avg[k]>=75).slice(0,3).map(k=>S[k]);
    const weak = ranked.slice().reverse().filter(k=>avg[k]<65).slice(0,3);
    const improvements = [];
    const gates = {}; rbs.forEach(r=>{ if(r.gate && r.gate!=='ok' && r.gate!=='short') gates[r.gate] = (gates[r.gate]||0)+1; });
    const nonAns = (gates.noise||0)+(gates.nonanswer||0)+(gates.pass||0)+(gates.offtone||0)+(gates.offtopic||0);
    if(gates.dontKnow) improvements.push(`"모르겠습니다"로 끝난 답이 ${gates.dontKnow}개 있어요. 아는 범위 한 가지 + "확인해 익히겠습니다"로 답하는 연습을 해 보세요.`);
    if(gates.deny) improvements.push(`"없습니다"로 끝난 답이 ${gates.deny}개 있어요. 비슷한 경험이나 "그런 상황이라면 이렇게 하겠다"로 이어 가 보세요.`);
    if(nonAns) improvements.push(`질문과 맞지 않거나 거의 말하지 않은 답이 ${nonAns}개 있어요. 연습도 실제 면접처럼 해야 정확한 피드백이 나와요.`);
    weak.forEach(k=>{ if(improvements.length < 4) improvements.push(I[k]); });
    const missCount = {}; rbs.forEach(r=>{ if(r.gate==='ok'||r.gate==='short') r.checklist.filter(c=>!c.ok).forEach(c=>{ missCount[c.label]=(missCount[c.label]||0)+1; }); });
    const topMiss = Object.entries(missCount).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([l,n])=>`${l} (${n}회 누락)`);
    const recoTypes = weak.length ? weak.map(k=>({content:'knowledge',structure:'situation',detail:'experience',length:'general',attitude:'motive',delivery:'general'}[k])) : ['experience','situation'];
    return { total, grade: this.grade(total), avg, strengths, improvements, topMiss, recoTypes, count: rbs.length, gates };
  },
};
/* 지원자의 첫 문장 뒤에 붙일 이어 말하기 틀 (자기 경험 질문) */
const LF_TPL_NEXT = {
  intro: '[기간] 동안 [경험]을 하며 [숫자로 된 성과]를 냈고, 이 경험을 지원한 직무에서 살리겠습니다.',
  motive: '특히 [계기·준비 과정]을 거치며 확신이 생겼고, 입사 후 [구체적 목표]를 이루겠습니다.',
  experience: '그때 제가 [한 행동]을 했고, 그 결과 [숫자로 된 결과]를 얻었습니다.',
  personality: '예를 들어 [일화]에서 [한 행동]을 했고, [결과·보완 노력]으로 이어졌습니다.',
  plan: '이를 위해 [매일·매주 할 방법]을 이어 가고, [기간] 안에 [수치 목표]를 이루겠습니다.',
  closing: '제 강점인 [강점]으로 [지원 분야]에서 믿고 맡길 수 있는 사람이 되겠습니다.',
};
/* 빈칸 예시 틀 (모범답안이 없는 질문의 "이렇게 말해 보세요") */
const LF_TPL = {
  intro: '안녕하십니까, [강점 한 단어]을 갖춘 지원자입니다. [기간] 동안 [경험]을 하며 [숫자 결과]를 냈고, 이 경험을 지원한 직무에서 살리겠습니다.',
  motive: '제가 이 기관에 지원한 이유는 [이 기관만의 특징] 때문입니다. [계기·준비 과정]을 거쳐 왔고, 입사 후 [구체적 목표]를 이루겠습니다.',
  experience: '[언제·어디서] [상황]에서 제가 [한 행동]을 했고, 그 결과 [숫자로 된 결과]를 얻었습니다. 이 경험으로 배운 [배운 점]을 업무에 적용하겠습니다.',
  situation: '먼저 [첫 대응]을 하고, [규정·정확성 기준]에 따라 판단하겠습니다. 필요하면 [상급자]께 보고하고, 끝난 뒤 [사후 확인]으로 마무리하겠습니다.',
  method: '저는 [방법 한 가지]로 [목표]를 지킵니다. 먼저 [1단계], 다음으로 [2단계]를 하고, 실제로 [사례]에서 [효과]가 있었습니다.',
  knowledge: '[용어]는 [한 문장 정의]입니다. 핵심은 [요소 1·2]이고, 지원 업무에서는 [실무에서 주의할 점]이 중요합니다.',
  value: '저는 [입장]이라고 생각합니다. [이유] 때문이고, 실제로 [경험]에서 그렇게 했습니다.',
  personality: '제 [장점·단점]은 [특성]입니다. [일화]에서 [한 행동]을 했고, [결과·보완 노력]으로 이어졌습니다.',
  plan: '앞으로 [목표]를 위해 [매일·매주 할 방법]을 이어 가겠습니다. [기간] 안에 [수치 목표]를 이루어 기관에 보탬이 되겠습니다.',
  closing: '기회를 주셔서 감사합니다. 제 강점인 [강점]으로 [지원 분야]에서 믿고 맡길 수 있는 사람이 되겠습니다.',
  general: '결론부터 말씀드리면 [핵심 답]입니다. 그 이유는 [근거]이고, 예를 들어 [사례]가 있습니다.',
  followup: '결론부터 말씀드리면 [핵심 답]입니다. 그 이유는 [근거]이고, 예를 들어 [사례]가 있습니다.',
};

const REHEARSAL_COUNT = 2;
const FOLLOWUP_TEMPLATES = [
  '방금 답변에서 말씀하신 내용 중 가장 어려웠던 부분을 말씀해 주세요.',
  '그렇게 판단하신 구체적인 이유를 조금 더 설명해 주세요.',
  '비슷한 상황이 다시 생긴다면 다르게 대응하실 부분을 말씀해 주세요.',
];
/* 2026-12-02 규칙 꼬리질문의 기본 문장 (태그 = LF_DEMAND id)
 *   규칙 꼬리질문은 녹음 문장(voice_lines)에서만 골랐는데, 클론2는 그 표가 비어 있어 답변 분석(본인 역할·결과·배운 점 중 빠진 것)을 하고도
 *   일반 문장 3개(FOLLOWUP_TEMPLATES)만 돌려 썼음 → 녹음 문장이 없는 태그는 아래 문장으로 물음 (목소리는 실시간 음성)
 *   · 모두 평서문 · 지원자가 말하지 않은 경험(인턴·동아리 등)을 전제하지 않음 · 가정 질문용 태그(first·report·after …)에는 과거형을 쓰지 않음 */
const RULE_LINES = {
  example:  ['말씀하신 내용을 실제로 어떻게 해 보셨는지 장면 하나로 말씀해 주세요.','말씀하신 방법을 실제 업무에서는 어떤 순서로 하실지 자세히 말씀해 주세요.'],
  role:     ['그 일에서 본인이 맡았던 역할만 따로 말씀해 주세요.', '함께 한 일 가운데 본인이 기여한 부분을 말씀해 주세요.'],
  result:   ['그렇게 해서 결과는 무엇이 달라졌는지 말씀해 주세요.', '그 결과를 보여 줄 수 있는 수치나 사실이 있다면 말씀해 주세요.'],
  learning: ['그 경험에서 배운 점을 한 가지만 말씀해 주세요.', '그 일을 겪은 뒤 달라진 점을 말씀해 주세요.'],
  hardship: ['그 과정에서 가장 힘들었던 점과 그것을 넘긴 방법을 말씀해 주세요.'],
  other:    ['비슷한 다른 경험도 있다면 하나 더 말씀해 주세요.'],
  regret:   ['지금 돌아보면 아쉬웠던 점은 무엇인지 말씀해 주세요.'],
  apply:    ['그 경험을 지원하신 업무에 어떻게 적용하실지 말씀해 주세요.'],
  coop:     ['그때 주변 사람과 어떻게 협력하셨는지 말씀해 주세요.'],
  error:    ['그 과정에서 실수나 오류가 있었다면 어떻게 바로잡으셨는지 말씀해 주세요.'],
  joy:      ['그 일에서 가장 보람을 느낀 순간을 말씀해 주세요.'],
  unique:   ['다른 지원자와 다른 본인만의 차별점을 한 가지 말씀해 주세요.'],
  retro:    ['다시 그 상황이 온다면 다르게 하실 점을 말씀해 주세요.'],
  motive:   ['그렇게 생각하게 된 계기를 말씀해 주세요.'],
  motive2:  ['여러 곳 가운데 꼭 이곳이어야 하는 이유를 말씀해 주세요.'],
  reason:   ['그렇게 판단하신 근거를 한 가지만 말씀해 주세요.'],
  first:    ['그 상황이라면 가장 먼저 무엇을 하실지 말씀해 주세요.'],
  principle:['판단할 때 기준으로 삼으실 규정이나 원칙을 말씀해 주세요.'],
  report:   ['그 내용을 언제, 누구에게 알리실지 말씀해 주세요.'],
  pressure: ['상급자가 다른 방법을 지시한다면 어떻게 하실지 말씀해 주세요.'],
  after:    ['일이 끝난 뒤 같은 문제가 다시 생기지 않게 어떻게 확인하실지 말씀해 주세요.'],
  persist:  ['상대가 계속 반대한다면 그래도 어떻게 하실지 말씀해 주세요.'],
  risk:     ['그 방법의 약점이 무엇이고 어떻게 보완하실지 말씀해 주세요.'],
  counter:  ['반대 입장에서는 어떤 의견이 나올 수 있는지 말씀해 주세요.'],
  jobwhy:   ['지원하신 업무에서는 그 점이 왜 중요한지 말씀해 주세요.'],
  summary:  ['말씀하신 내용을 한 문장으로 정리해 주세요.'],
  time:     ['그 일에 걸린 기간과 시간을 관리한 방법을 말씀해 주세요.'],
  known:    ['아시는 범위에서 한 가지만 말씀해 주세요.'],
  cert:     ['자격증 말고 실제로 해 본 일을 하나 말씀해 주세요.'],
  own:      ['담당자로서 직접 하실 일부터 말씀해 주세요.'],
  concrete: ['실제 업무 장면 하나로 바꿔 말씀해 주세요.'],
};

function buildQuestionSet(count){
  if(state.selectedField && state.selectedField.id === 'review' && state.reviewQuestions){
    // 복습 모드: 정해진 문항만, 자기소개서 맞춤 질문은 섞지 않음
    return state.reviewQuestions.slice(0, count).map(x=>Object.assign({}, x));
  }
  const pool = buildQuestionPool(state.selectedField, state.difficulty);
  let selected = pool.slice(0, count);
  if(state.customQuestions && state.customQuestions.length){
    state.customQuestions.forEach((cq, idx)=>{
      const insertAt = Math.min(idx+1, selected.length-1);
      if(insertAt>=0) selected[insertAt] = cq;
    });
  }
  return selected;
}

function applyInterviewModeUI(){
  const ring = document.getElementById('avatar-ring');
  const caption = document.getElementById('avatar-caption');
  const iconPerson = document.getElementById('avatar-icon-person');
  const iconAudio = document.getElementById('avatar-icon-audio');
  const rehearsalBadge = document.getElementById('iv-rehearsal-badge');
  const endBtn = document.getElementById('btn-end-interview');
  { const g0 = document.getElementById('rh3-startgate'); if(g0 && state.interviewMode !== 'rehearsal') g0.hidden = true; }
  const isDialog = state.interviewMode === 'dialog';
  if(isDialog) lv3Apply(true); else { lv3Apply(false); rh3Apply(false); }
  if(isDialog){ state.rehearsalPrep = false; const w = document.querySelector('#screen-interview .interview-wrap'); if(w){ w.classList.remove('rehearsal'); w.classList.remove('prep'); w.classList.add('light'); w.classList.add('live'); } document.getElementById('rh-head').style.display='none'; document.getElementById('rh-panel').style.display='none'; stopRehearsalMeter();
    const tt = document.getElementById('rh-top-title'); if(tt) tt.textContent = 'AI 모의면접 라이브';
    const et = document.getElementById('rh-answer-empty-text'); if(et) et.innerHTML = '면접관의 질문이 끝나면 자동으로 듣기 시작해요.<br>말씀하시면 이곳에 실시간으로 표시돼요.';
    const tp = document.getElementById('type-panel'); if(tp){ tp.classList.remove('has-text'); tp.classList.remove('typing'); tp.classList.remove('typed'); }
    const qn = document.getElementById('rh-qnum'); if(qn) qn.textContent = '—';
    const tsl = document.getElementById('type-status-label'); if(tsl) tsl.textContent = '음성 인식 대기 중';
    if(typeof Persona !== 'undefined') Persona.loadPhoto();
    const lc = document.getElementById('li-connect'); if(lc){ lc.style.display='none'; lc.classList.remove('joined'); } const liEl = document.getElementById('live-interviewer'); if(liEl){ liEl.classList.remove('connecting','revealed'); liEl.classList.add('waiting'); }
  }
  document.getElementById('dialog-phase').style.display = isDialog ? '' : 'none';
  document.getElementById('btn-answer-done').style.display = isDialog ? 'none' : '';
  document.getElementById('btn-next-q').style.display = isDialog ? 'none' : '';
  document.getElementById('btn-mic').style.display = '';
  document.getElementById('btn-dialog-pause').style.display = isDialog ? '' : 'none';
  document.getElementById('btn-dialog-stop-listen').style.display = isDialog ? '' : 'none';
  if(isDialog){
    ring.classList.remove('rehearsal');
    caption.innerHTML = 'AI 면접관<br><b>답변을 듣고 꼬리질문을 이어갑니다</b>';
    iconPerson.style.display = ''; iconAudio.style.display = 'none'; rehearsalBadge.style.display = 'none';
    document.getElementById('iv-field-name').textContent = state.selectedField.name+' · AI 대화 면접';
    endBtn.textContent = '면접 종료';
    return;
  }
  const wrap = document.querySelector('#screen-interview .interview-wrap');
  const isRehearsal = state.interviewMode === 'rehearsal';
  if(wrap){ wrap.classList.toggle('rehearsal', isRehearsal); wrap.classList.toggle('light', isRehearsal); wrap.classList.remove('live'); }
  rh3Apply(isRehearsal);
  const tt = document.getElementById('rh-top-title'); if(tt) tt.textContent = 'AI 모의면접 리허설';
  const et = document.getElementById('rh-answer-empty-text'); if(et) et.innerHTML = '마이크 버튼을 누르고 답변하면<br>음성이 자동으로 텍스트로 변환됩니다.';
  document.getElementById('rh-head').style.display = isRehearsal ? '' : 'none';
  document.getElementById('rh-panel').style.display = isRehearsal ? '' : 'none';
  if(isRehearsal){ startRehearsalMeter(); document.querySelectorAll('.rh-tips-list input[type=checkbox]').forEach(b=>b.checked=false); updateRhTipCount(); } else stopRehearsalMeter();
  if(isRehearsal){
    ring.classList.add('rehearsal');
    caption.innerHTML = '';
    iconPerson.style.display = 'none';
    iconAudio.style.display = '';
    rehearsalBadge.style.display = '';
    document.getElementById('iv-field-name').textContent = state.selectedField.name+' · 리허설 (워밍업)';
    document.getElementById('iv-question-notice').textContent = '면접관 없이 질문만 음성과 글자로 나와요. 편하게 답하고 "답변 완료"를 누르세요.';
    endBtn.textContent = '리허설 건너뛰기';
  }else{
    document.getElementById('iv-question-notice').textContent = '문제은행에서 출제된 질문입니다. 마이크 버튼을 켜고 실제로 답변해 보세요.';
    ring.classList.remove('rehearsal');
    caption.innerHTML = 'AI 면접관 아바타 영역<br><b>실제 아바타 엔진 연동 예정</b>';
    iconPerson.style.display = '';
    iconAudio.style.display = 'none';
    rehearsalBadge.style.display = 'none';
    document.getElementById('iv-field-name').textContent = state.selectedField.name+' · 모의면접';
    endBtn.textContent = '면접 종료';
  }
}

/* 리허설 목소리 크기 미터: 마이크 음량을 막대로 (음성 인식과는 별개, 카메라·마이크 해제 시 같이 정지) */
const rhMeter = { stream:null, ctx:null, raf:null, heard:false };
async function startRehearsalMeter(){
  stopRehearsalMeter();
  const fill = document.getElementById('rh-meter-fill'); const note = document.getElementById('rh-meter-note'); const box = document.querySelector('.rh-meter');
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ if(note) note.textContent='이 브라우저는 마이크 측정을 지원하지 않아요'; return; }
  try{
    const stream = await MicStream.get('rh');
    if(rhMeter.stream) return;   // 기다리는 사이 다른 호출이 먼저 켬 (같은 'rh' 사용자이므로 해제하지 않음)
    if(state.interviewMode !== 'rehearsal' || !document.getElementById('screen-interview').classList.contains('active')){ MicStream.release('rh'); return; }
    rhMeter.stream = stream;
    const AC = window.AudioContext || window.webkitAudioContext; rhMeter.ctx = new AC();
    const an = rhMeter.ctx.createAnalyser(); an.fftSize = 1024; rhMeter.ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize); let peakHold = 0;
    const loop = ()=>{
      an.getByteTimeDomainData(buf); let sum=0; for(let i=0;i<buf.length;i++){ const v=(buf[i]-128)/128; sum+=v*v; }
      const rms = Math.sqrt(sum/buf.length); const pct = Math.min(100, Math.round(rms*420));
      peakHold = Math.max(pct, peakHold*0.9);
      if(pct >= 28) rhMeter.lastVoiceAt = Date.now();   // 음성 인식 감시용 (소리는 들리는데 글자가 안 나오는지) — 잔잔한 생활 소음은 제외
      if(fill) fill.style.width = Math.max(3, Math.round(peakHold))+'%';
      const badge = document.getElementById('rh-meter-badge');
      // 목소리가 작게만 들리면(막대가 6~20% 사이로만 움직임) 마이크에 가까이 말하라고 한 번 안내
      if(pct >= 6 && pct < 20 && !rhMeter.heard){ rhMeter.quietMs = (rhMeter.quietMs||0) + 16; if(rhMeter.quietMs > 2500 && !rhMeter.quietHint){ rhMeter.quietHint = true; if(note) note.textContent = '목소리가 작게 들려요 · 마이크에 20~30cm 정도로 조금 더 가까이'; if(badge){ badge.textContent='작음'; badge.className='rh-meter-badge quiet'; } } }
      if(pct >= 35 && pct <= 75 && !rhMeter.heard){ rhMeter.heard = true; if(note) note.textContent = '좋아요, 이 정도 크기면 잘 들려요'; if(box) box.classList.add('ok'); if(badge){ badge.textContent='좋음'; badge.className='rh-meter-badge ok'; } }
      else if(pct > 75 && note && !rhMeter.loudWarned){ rhMeter.loudWarned = true; note.textContent = '조금 커요 · 마이크에서 조금 떨어져 보세요'; if(badge){ badge.textContent='조금 큼'; badge.className='rh-meter-badge loud'; } setTimeout(()=>{ rhMeter.loudWarned=false; if(badge && rhMeter.heard){ badge.textContent='좋음'; badge.className='rh-meter-badge ok'; } }, 4000); }
      rhMeter.raf = requestAnimationFrame(loop);
    };
    loop();
  }catch(e){ if(note) note.textContent = micErrorMessage(e).text; }
}
function stopRehearsalMeter(){
  if(rhMeter.raf) cancelAnimationFrame(rhMeter.raf);
  if(rhMeter.stream){ try{ MicStream.release('rh'); }catch(_){} }
  if(rhMeter.ctx){ try{ rhMeter.ctx.close(); }catch(_){} }
  rhMeter.stream=null; rhMeter.ctx=null; rhMeter.raf=null; rhMeter.heard=false; rhMeter.lastVoiceAt=0; rhMeter.quietMs=0; rhMeter.quietHint=false;
  const fill = document.getElementById('rh-meter-fill'); if(fill) fill.style.width='3%';
  const box = document.querySelector('.rh-meter'); if(box) box.classList.remove('ok');
  const note = document.getElementById('rh-meter-note'); if(note) note.textContent = '"안녕하세요" 하고 말해 보세요';
  const badge = document.getElementById('rh-meter-badge'); if(badge){ badge.textContent='대기'; badge.className='rh-meter-badge'; }
}
function updateRhTipCount(){
  const boxes = [...document.querySelectorAll('.rh-tips-list input[type=checkbox]')];
  const n = boxes.filter(b=>b.checked).length;
  const c = document.getElementById('rh-tips-count'); const f = document.getElementById('rh-tips-foot');
  if(c){ c.textContent = n+' / '+boxes.length; c.classList.toggle('done', n===boxes.length); }
  if(f){ f.textContent = n===boxes.length ? '준비 완료! 아래 버튼을 눌러 시작하세요' : (n ? (boxes.length-n)+'개 남았어요' : '항목을 하나씩 확인하며 체크해 보세요'); f.classList.toggle('done', n===boxes.length); }
  const allBtn = document.getElementById('rh-tips-all'); if(allBtn) allBtn.textContent = (n===boxes.length && boxes.length) ? '모두 해제' : '모두 체크';
  const btn = document.getElementById('rh-start-btn');
  if(btn && state.rehearsalPrep){ const ready = n===boxes.length; btn.disabled = !ready; btn.classList.toggle('ready', ready); btn.textContent = ready ? '리허설 시작하기' : '점검을 모두 마치면 시작할 수 있어요'; }
}
/** 모두 체크 / 모두 해제 토글 */
function toggleAllRhTips(){
  const boxes = [...document.querySelectorAll('.rh-tips-list input[type=checkbox]')];
  const allOn = boxes.length && boxes.every(b=>b.checked);
  boxes.forEach(b=>{ b.checked = !allOn; });
  updateRhTipCount();
}
/** 점검을 마친 뒤 첫 질문 낭독 시작 (그 전에는 음성이 나오지 않음) */
function beginRehearsalQuestions(){
  if(state.interviewMode !== 'rehearsal' || !state.rehearsalPrep) return;
  MobileAudio.unlock();
  state.rehearsalPrep = false;
  const gate = document.getElementById('rh3-startgate'); if(gate) gate.hidden = true;
  { const ad = document.getElementById('btn-answer-done'); if(ad) ad.disabled = false; const rp0 = document.querySelector('#screen-interview .rh3-replay'); if(rp0) rp0.style.visibility = ''; }
  const sq = state.interviewQuestions && state.interviewQuestions[0]; if(sq) document.getElementById('iv-example-q').textContent = sq.q;
  const wrap = document.querySelector('#screen-interview .interview-wrap'); if(wrap) wrap.classList.remove('prep');
  const btn = document.getElementById('rh-start-btn'); if(btn){ btn.disabled = true; btn.classList.remove('ready'); btn.textContent = '리허설 진행 중'; }
  document.getElementById('rh-tips-foot').textContent = '준비 완료 · 질문에 편하게 답해 보세요';
  updateExampleQuestion();
  document.getElementById('iv-question-notice').textContent = '면접관의 질문을 주의 깊게 듣고, 차분하게 답변해보세요. 답변이 끝나면 "답변 완료"를 누르세요.';
  presentCurrentQuestion();
}
/* 2026-10-22v: 문항이 아직 안 받아졌으면 받은 뒤 다시 시작 (화면 파일에 문항을 넣지 않으므로) */
function bankReadyOr(retry){
  if(QuestionBank.loaded || (state.selectedField && state.selectedField.id === 'review')) return true;
  showToast('질문을 불러오는 중이에요… 잠시만 기다려 주세요.', 'info');
  // 2026-12-09 불러오는 사이 입장을 두 번 누르면 받은 뒤 면접이 두 번 시작될 수 있던 것 → 기다리는 다시 시도는 하나만(마지막에 누른 것)
  bankReadyOr._r = retry; if(bankReadyOr._w) return false; bankReadyOr._w = true;
  const fail = ()=>showToast('질문을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.');
  QuestionBank.load().then(ok=>{ bankReadyOr._w = false; const r = bankReadyOr._r; bankReadyOr._r = null; if(ok){ if(r) r(); } else fail(); }, ()=>{ bankReadyOr._w = false; bankReadyOr._r = null; fail(); });
  return false;
}
function startRehearsal(){
  if(!bankReadyOr(startRehearsal)) return;
  closeSetup();
  state.interviewMode = 'rehearsal';
  Activity.log('interview_start', { field: state.selectedField.name, mode:'rehearsal' });
  Activity.setPresence('interview', { field: state.selectedField.name, mode:'rehearsal', q:1 });
  state.currentQ = 1;
  state.answered = false;
  state.micOn = true;
  state.camOn = state.camPref !== false;
  state.interviewQuestions = buildQuestionSet(REHEARSAL_COUNT);
  if(state.selectedField && state.selectedField.id === 'review'){ try{ ReviewAudio.enrich(state.interviewQuestions, 3000).catch(()=>{}); }catch(_){} }   // 2026-10-26a 복습 문항도 녹음본으로
  // 녹음된 목소리로 읽기 위해 DB 문항(audio_url 포함)으로 바꿔 둠 — 점검하는 동안 조용히 불러옴 (실패하면 HTML 문제은행 그대로)
  if(state.selectedField && state.selectedField.id !== 'review'){
    const rid = state.startTime = Date.now();
    StenoDialog.pickQuestions(state.selectedField.id, REHEARSAL_COUNT, state.difficulty).then(list=>{
      if(state.interviewMode !== 'rehearsal' || state.startTime !== rid || !state.rehearsalPrep || !list || !list.length) return;
      state.interviewQuestions = list.map(x=>({ q:x.q, ref:x.ref, spoken:x.spoken||null, audio_url:x.audio_url||null, hint:x.hint }));
      // 2026-10-12: 시작 전에는 질문을 미리 보여 주지 않음 (시작을 누르면 표시·낭독)
    }).catch(()=>{});
  }

  state.savedRecordId = null; state.saveDone = false; state.lastSaveArgs = null; state.savePayload = null; setSaveBanner(null); state.quietHintShown = false;
  applyInterviewModeUI();
  syncCamMicUI();
  document.getElementById('steno-input').placeholder = '질문이 끝나면 자동으로 듣기 시작해요. 말하면 이곳에 글자로 표시돼요.';
  updateProgressTag();
  // 준비 단계: 점검을 모두 마치기 전에는 질문을 보여주지도, 읽지도 않음
  state.rehearsalPrep = true;
  const wrap = document.querySelector('#screen-interview .interview-wrap'); if(wrap) wrap.classList.add('prep');
  document.getElementById('iv-example-q').textContent = '시작을 누르면 첫 질문이 나와요.';
  document.getElementById('iv-source-badge').textContent = '준비 중'; document.getElementById('iv-source-badge').className = 'qcard-source-badge bank';
  document.getElementById('iv-question-notice').textContent = '카메라 속 모습과 목소리 크기를 먼저 확인하고, 준비되면 "리허설 시작"을 눌러 주세요.';
  const qn0 = document.getElementById('rh-qnum'); if(qn0) qn0.textContent = '01';
  const tsl = document.getElementById('type-status-label'); if(tsl) tsl.textContent = state.speechSupported ? '음성 인식 대기 중' : '수동 입력 모드';
  const tp = document.getElementById('type-panel'); if(tp){ tp.classList.remove('has-text'); tp.classList.remove('typing'); }
  document.getElementById('wave-state').textContent = '점검 중';
  updateRhTipCount();
  resetControls();
  buildWaveBars();
  document.getElementById('steno-input').value='';
  updateCharCount();
  showScreen('screen-interview');
  showToast('리허설이에요 — 채점되지 않으니 편하게 답해 보세요');
  initSpeechRecognition();
  if(!state.speechSupported){
    showToast('이 브라우저는 실시간 음성 인식을 지원하지 않아 직접 입력해 주세요.');
  }
  startCamera();
  // 2026-10-12: 바로 시작하지 않고 "준비됐어요 · 리허설 시작"을 눌러야 첫 질문을 읽음 (준비 팁은 오른쪽에서 선택적으로)
  { const ad = document.getElementById('btn-answer-done'); if(ad) ad.disabled = true; const rp0 = document.querySelector('#screen-interview .rh3-replay'); if(rp0) rp0.style.visibility = 'hidden'; }
  { const gate = document.getElementById('rh3-startgate'); if(gate) gate.hidden = false; const go = document.getElementById('rh3-start-go'); if(go) setTimeout(()=>{ try{ go.focus({ preventScroll:true }); }catch(_){} }, 300); }   /* 2026-10-27f 버튼으로 화면이 내려가면 맨 위 카메라가 가려져서 움직이지 않게 */
  rh3Start();
}
