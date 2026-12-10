// ZAVAPASS 앱 코드 10/17 — 관리자 콘솔
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- admin console ---------------- */
const USER_STATUSES = ['준비 중', '면접 예정', '면접 완료', '합격', '보류'];
function statusChipClass(s){
  if(s==='합격') return 'ok';
  if(s==='면접 예정' || s==='면접 완료') return 'info';
  if(s==='보류') return 'muted';
  return '';
}

async function renderAdmin(){
  const { data: profiles, error } = await sbAll(()=>sb.from('profiles').select('*').order('created_at', {ascending:false}).order('id'));   // 2026-12-02 1,000명에서 잘리던 것
  if(error){
    showToast('면접자 목록을 불러오지 못했습니다: '+error.message);
    return;
  }
  const users = profiles || [];
  await attachAdminEmails(users);
  state.adminUsers = users;
  // 2026-10-27b: 면접 후기를 남긴 사람 (가입 때 약속한 사람이 남겼는지 보려고)
  try{ const rr = await sbAll(()=>sb.from('interview_reports').select('user_id,created_by,source')); if(!rr.error) state.reportUserIds = new Set((rr.data||[]).map(x=>x.user_id || (x.source !== 'phone' ? x.created_by : null)).filter(Boolean)); }catch(_){}

  // 전체 면접 기록 (관리자는 RLS로 전체 조회 가능) → 수강생별 요약과 통계에 사용
  let { data: records, error: recErr } = await sbAll(()=>sb
    .from('interview_records')
    .select('id, user_id, field_id, field_name, score, question_count, duration_label, created_at, mode, set_kind, set_overtime, set_review')   // 2026-10-22e mode 추가 ('AI 대화 면접' 건수가 늘 0이던 문제)
    .order('created_at', {ascending:false}));
  if(recErr && /set_|mode/i.test(recErr.message||'')){   // step16 SQL 전이면 실전 세트 칸 없이
    ({ data: records, error: recErr } = await sbAll(()=>sb.from('interview_records').select('id, user_id, field_id, field_name, score, question_count, duration_label, created_at').order('created_at', {ascending:false})));
  }
  if(recErr){ showToast('면접 기록을 불러오지 못했습니다: '+recErr.message); }
  const allRecords = records || [];
  state.adminRecords = allRecords;
  { const eu = document.getElementById('export-users-count'), er = document.getElementById('export-records-count'); if(eu) eu.innerHTML = `대상 <b>${users.length}건</b>`; if(er) er.innerHTML = `대상 <b>${allRecords.length}건</b>`; }

  const byUser = {};
  allRecords.forEach(r=>{
    if(!byUser[r.user_id]) byUser[r.user_id] = [];
    byUser[r.user_id].push(r);
  });
  state.adminRecordsByUser = byUser;

  // AI 면접 사용량 (step7_ai_usage_limit.sql) — 없으면 빈 값으로 진행
  state.adminAiUsage = {};
  try{
    const { data: usage, error: usageErr } = await sbAll(()=>sb.rpc('ai_usage_admin_summary').order('user_id'));   // 2026-12-07 사람마다 한 줄이라 1,000명이 넘으면 나머지 사용량이 0으로 보이던 것 → 끝까지
    if(usageErr) throw usageErr;
    (usage||[]).forEach(u=>{ state.adminAiUsage[u.user_id] = u; });
    await AiSwitch.load();
  }catch(e){ console.warn('[AI 사용량 조회 실패 — step7_ai_usage_limit.sql 실행 여부 확인]', e.message||e); }
  try{ const { data: ct } = await sb.from('activity_log').select('user_id,created_at').eq('event','capture_try').gte('created_at', new Date(Date.now()-7*86400000).toISOString()).limit(1000); state.captureTries = ct || []; }catch(_){ state.captureTries = []; }   // 2026-10-21p 질문 준비 화면 복사·캡처 시도
  try{ const { data: fbRows } = await sb.from('feedback').select('id,status,auto,message,created_at').order('created_at',{ascending:false}).limit(500); if(fbRows){ state.fbNavRows = fbRows; state.feedbackRows = state.feedbackRows && state.feedbackRows.length && state.feedbackRows[0].detail !== undefined ? state.feedbackRows : fbRows; const badge = document.getElementById('fb-nav-badge'); if(badge){ const n = fbRows.filter(fbAlert).length; badge.textContent = n; badge.style.display = n ? '' : 'none'; try{ AdminFb.set(n); }catch(_){} } } }catch(_){}
  // 2026-10-16a: 서류 합격 증빙(승인 요청) — 확인 대기 건수와 사람별 표시
  state.apSubmitted = {};
  try{ const { data: apr } = await sb.from('approval_requests').select('id,user_id,status,field_id,created_at').eq('status','submitted').order('created_at',{ascending:false}).limit(300); (apr||[]).forEach(r=>{ if(!state.apSubmitted[r.user_id]) state.apSubmitted[r.user_id] = r; }); }catch(_){}
  // 2026-10-21i: 새로 즉석으로 읽은 문장 수 → '설정' 메뉴 배지 (기다리지 않음)
  try{ TcLive.refreshBadge(); }catch(_){}
  // 2026-10-16f: 최근 7일 면접 후기 수 (현황 할 일 · 메뉴 배지)
  state.raRecent = 0;
  try{ const since = new Date(Date.now()-7*86400000).toISOString(); const { data: rr } = await sb.from('interview_reports').select('id,created_at').gte('created_at', since).limit(500); state.raRecent = (rr||[]).length; const bd = document.getElementById('ra-nav-badge'); if(bd){ bd.textContent = state.raRecent; bd.style.display = state.raRecent ? '' : 'none'; } }catch(_){}
  // 2026-10-12: 한 계정 한 기기 — 지금 쓰는 기기와 최근 기기 전환 (active_sessions + activity_log)
  state.adminSessions = {}; state.adminDevices = {};
  try{ const { data: ss, error: sErr } = await sbAll(()=>sb.from('active_sessions').select('*').order('user_id')); if(sErr) throw sErr; (ss||[]).forEach(r=>{ state.adminSessions[r.user_id] = r; }); }catch(e){ console.warn('[기기 정보 읽기 실패]', e.message||e); }
  try{
    const since = new Date(Date.now() - 14*86400000).toISOString();
    const { data: ev, error: eErr } = await sbAll(()=>sb.from('activity_log').select('user_id,event,detail,created_at').in('event', ['session_claim','session_kicked']).gte('created_at', since).order('created_at', {ascending:false}));
    if(eErr) throw eErr;
    const wk = Date.now() - 7*86400000;
    (ev||[]).forEach(e=>{
      const o = state.adminDevices[e.user_id] = state.adminDevices[e.user_id] || { devices:{}, dev7:new Set(), replaced7:0, kicked7:0, recent:[] };
      const det = e.detail || {}; const t = new Date(e.created_at).getTime();
      if(e.event === 'session_claim'){
        const dv = det.device || '알 수 없는 기기';
        o.devices[dv] = o.devices[dv] || { n:0, last:e.created_at }; o.devices[dv].n++;
        if(t >= wk){ o.dev7.add(dv); if(det.replaced) o.replaced7++; }
        if(o.recent.length < 8) o.recent.push({ at:e.created_at, device:dv, replaced:!!det.replaced });
      }else if(e.event === 'session_kicked' && t >= wk) o.kicked7++;
    });
  }catch(e){ console.warn('[기기 전환 기록 읽기 실패]', e.message||e); }
  const aiTotalUsed = Object.values(state.adminAiUsage).reduce((s,u)=>s+(u.used_total||0),0);
  const aiTodayUsed = Object.values(state.adminAiUsage).reduce((s,u)=>s+(u.used_today||0),0);

  const now = Date.now();
  const days7 = now - 7*24*3600*1000;
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0,0,0,0);
  // 2026-10-20j: 현황 숫자·그래프·분야별 평균은 면접자 기록만 (관리자·직원 연습 제외)
  const studentIds = new Set(users.filter(u=>isStudentAcct(u)).map(u=>u.id));
  const statRecords = allRecords.filter(r=>studentIds.has(r.user_id));
  const thisMonth = statRecords.filter(r=>new Date(r.created_at) >= monthStart).length;
  const activeUsers = new Set(statRecords.filter(r=>new Date(r.created_at).getTime() >= days7).map(r=>r.user_id)).size;
  const avgAll = statRecords.length ? Math.round(statRecords.reduce((s,r)=>s+(r.score||0),0)/statRecords.length) : null;

  const students = users.filter(u=>isStudentAcct(u));
  const staffCount = users.filter(u=>isStaffAcct(u)).length, adminCount = users.filter(u=>u.is_admin).length;
  const expiredCount = students.filter(u=>accessInfo(u.access_until).expired).length;
  const soonCount = students.filter(u=>{ const a = accessInfo(u.access_until); return a.until && !a.expired && a.daysLeft <= 3; }).length;
  const grantedCount = students.filter(u=>(u.allowed_fields||[]).length>0).length;
  const pendingCount = students.filter(u=>(u.allowed_fields||[]).length===0 && !accessInfo(u.access_until).expired).length;   // 2026-10-27a 기간 끝난 사람은 권한 대기에서 뺌
  const tile = statTile;
  const elP = document.getElementById('ov-stats-people');
  const activeCount = students.filter(u=>(u.allowed_fields||[]).length && !accessInfo(u.access_until).expired).length;
  if(elP) elP.innerHTML =
      tile((students.length - expiredCount)+'<i>명</i>', '등록 면접자', {scope:'기간 끝난 사람 제외', foot: [expiredCount ? `기간 끝난 ${expiredCount}명 따로` : '', adminCount ? `관리자 ${adminCount}명` : '', staffCount ? `직원 ${staffCount}명` : ''].filter(Boolean).join(' · ') || '관리자 계정 제외', go:"adminGo('users','')"})
    + tile(activeCount+'<i>명</i>', '이용 중', {scope:'현재', cls: expiredCount ? 'warn' : '', foot: (expiredCount || soonCount) ? [soonCount ? `3일 안 만료 ${soonCount}명` : '', expiredCount ? `기간 끝남 ${expiredCount}명` : ''].filter(Boolean).join(' · ') : '권한 있고 기간이 남은 면접자', go: soonCount ? "adminGo('users','__soon')" : expiredCount ? "adminGo('expired')" : "adminGo('users','__active')"})
    + tile(pendingCount+'<i>명</i>', '권한 대기', {scope:'현재', cls: pendingCount ? 'warn' : '', foot:'열어준 분야가 없는 면접자', go:"adminGo('users','__pending')"})
    + tile(activeUsers+'<i>명</i>', '최근 연습한 사람', {scope:'최근 7일', foot:`이번 달 완료 ${thisMonth}회 · 전체 ${statRecords.length}회`, go:"adminGo('live')"});
  const elR = document.getElementById('ov-stats-practice');
  if(elR) elR.innerHTML =
      tile(avgAll!=null ? avgAll+'<i>점</i> <span class="of">/ 100</span>' : '–', '평균 점수', {scope:'전체 기간', foot:`완료된 연습 ${statRecords.length}회 기준`, go:"adminGo('records')"})
    + tile(aiTotalUsed+'<i>회</i>', 'AI 면접 사용', {scope:'누적', foot:`오늘 ${aiTodayUsed}회 · ${(AiSwitch.settings.ai_followup || AiSwitch.settings.ai_grading) ? 'AI 켜짐' : 'AI 꺼짐'}`, go:"adminGo('pipeline')"})
    + tile(`${AiSwitch.limits.daily}<i>회/일</i>`, '1인당 이용 한도', {scope:'AI 면접', foot:`전체 기간 ${AiSwitch.limits.total}회`, go:"adminGo('pipeline')"})
    + tile((aiTotalUsed*AI_COST.interview('basic').total).toLocaleString()+'<i>원</i>', '예상 비용', {scope:'누적 · 추정', foot:'기본 설정 1회 기준 · 실제 청구액 아님', go:"adminGo('pipeline')"});
  const elA = document.getElementById('ov-stats-ai');
  if(elA) elA.innerHTML = '';   // 2026-10-22f 혼자 한 줄을 차지하던 '이용 기간 만료' 칸은 '이용 중' 칸 아래 글로 옮김

  // 확인이 필요한 것
  const todoEl = document.getElementById('ov-todo');
  if(todoEl){
    const items = [];
    { const apN = Object.keys(state.apSubmitted||{}).length; if(apN) items.push({ cls:'warn', txt:`<b>${apN}명</b>이 서류 합격 증빙을 올리고 승인을 기다려요`, go:"adminGo('approvals')", btn:'증빙 보기' }); }
    if(state.raRecent) items.push({ cls:'', txt:`최근 7일 동안 면접 후기 <b>${state.raRecent}건</b>이 들어왔어요 <small>(받은 질문은 연습 문항에 바로 들어가요)</small>`, go:"adminGo('reports')", btn:'후기 보기' });
    if(pendingCount) items.push({ cls:'warn', txt:`<b>${pendingCount}명</b>이 분야 권한을 기다리고 있어요`, go:"adminGo('users','__pending')", btn:'권한 주기' });
    // 2026-10-27a: 기간 끝난 사람은 따로 관리 — 할 일에는 최근 7일 안에 끝난 사람만 알림
    { const ex = students.filter(u=>{ const a = accessInfo(u.access_until); return a.expired && -a.daysLeft <= 7; });
      if(ex.length) items.push({ cls:'warn', txt:`최근 7일 안에 <b>${ex.length}명</b>의 이용 기간이 끝났어요 <small>(${ex.slice(0,4).map(u=>escapeHtml(u.name||'')).join(', ')}${ex.length>4?' 외':''} · 면접자 목록에서 빠지고 '기간 끝난 사람'에 있어요)</small>`, go:"adminGo('expired')", btn:'기간 끝난 사람' }); }
    if(soonCount){ const soon = students.map(u=>({ u, a: accessInfo(u.access_until) })).filter(x=>x.a.until && !x.a.expired && x.a.daysLeft <= 3).sort((a,b)=>a.a.daysLeft-b.a.daysLeft);
      items.push({ cls:'warn', txt:`<b>${soonCount}명</b>의 이용 기간이 3일 안에 끝나요 <small>(${soon.slice(0,4).map(x=>escapeHtml(x.u.name||'') + ' ' + String(x.u.access_until).slice(5,10).replace('-','/')).join(', ')}${soon.length>4?' 외':''})</small>`, go:"adminGo('users','__soon')", btn:'기간 늘리기' }); }
    // 2026-10-22v: 분야는 열려 있는데 이용 기간이 비어 있는 면접자(직원 제외) → 기간 없이 계속 쓸 수 있으니 알려 줌
    { const noEnd = students.filter(u=>(u.allowed_fields||[]).filter(Boolean).length && !u.access_until);
      if(noEnd.length) items.push({ cls:'', txt:`<b>${noEnd.length}명</b>의 이용 기간이 정해지지 않았어요 <small>(${noEnd.slice(0,4).map(u=>escapeHtml(u.name||'')).join(', ')}${noEnd.length>4?' 외':''} · 기간 없이 계속 쓸 수 있어요)</small>`, go:"adminGo('users','__active')", btn:'기간 정하기' }); }
    const activeStudents = students.filter(u=>(u.allowed_fields||[]).length && !accessInfo(u.access_until).expired);
    const idle = activeStudents.filter(u=>{ const recs = byUser[u.id]||[]; return !recs.length || (now - new Date(recs[0].created_at).getTime()) > 3*86400000; });
    if(activeStudents.length && idle.length) items.push({ cls:'', txt:`<b>${idle.length}명</b>이 3일 넘게 연습이 없어요 <small>(${idle.slice(0,4).map(u=>escapeHtml(u.name||'')).join(', ')}${idle.length>4?' 외':''})</small>`, go:"adminGo('live')", btn:'접속 현황' });
    const nearCap = Object.entries(state.adminAiUsage||{}).filter(([id,u])=>{ const p = users.find(x=>x.id===id); if(!p || !isStudentAcct(p)) return false; const lim = AiSwitch.limits.total + (p.ai_bonus||0); return lim && u.used_total >= lim*0.8; }).length;
    if(nearCap) items.push({ cls:'', txt:`<b>${nearCap}명</b>이 AI 면접 총 한도의 80% 이상을 썼어요`, go:"adminGo('users','')", btn:'횟수 추가' });
    { const dw = students.filter(u=>adminDeviceInfo(u.id).warn); if(dw.length) items.push({ cls:'warn', txt:`<b>${dw.length}명</b>이 최근 7일 동안 여러 기기를 번갈아 썼어요 <small>(${dw.slice(0,4).map(u=>escapeHtml(u.name||'')).join(', ')}${dw.length>4?' 외':''} · 계정 공유 의심)</small>`, go:"adminGo('users','__devwarn')", btn:'확인' }); }
    { const ct = state.captureTries || []; const ids = [...new Set(ct.map(x=>x.user_id))]; if(ids.length){ const nm = ids.map(id=>{ const u = users.find(x=>x.id===id); return u ? escapeHtml(u.name||'') : ''; }).filter(Boolean); items.push({ cls:'', txt:`<b>${ids.length}명</b>이 최근 7일 동안 질문 준비 화면을 복사·캡처하려 했어요 <small>(${nm.slice(0,4).join(', ')}${nm.length>4?' 외':''} · ${ct.length}번)</small>`, go:"adminGo('live')", btn:'접속 현황 보기' }); } }
    const fbNew = (state.fbNavRows || state.feedbackRows || []).filter(fbAlert).length;   // 2026-12-09 의견함을 한 번 연 뒤 온 새 의견이 메뉴 숫자엔 있고 할 일엔 없던 것 → 메뉴와 같은 새로 읽은 목록으로
    { const tc = (typeof TcCredit !== 'undefined') ? TcCredit.sub : null; if(tc && tc.plan_credits){ const left = Math.max(0, tc.plan_credits - tc.used_credits), pct = Math.round(left / tc.plan_credits * 100); if(pct < 20) items.push({ cls:'warn', txt:`타입캐스트 크레딧이 <b>${pct}%</b>(${left.toLocaleString('ko-KR')}) 남았어요 <small>(회사 다른 프로그램과 함께 써요)</small>`, go:"showAdminView('tccredit')", btn:'크레딧 보기' }); } }   // 2026-10-22m
    if(fbNew) items.push({ cls:'warn', txt:`아직 안 읽은 <b>의견·문제 ${fbNew}건</b>이 있어요${(state.fbNavRows || state.feedbackRows || []).some(r=>fbAlert(r) && r.auto) ? ' <small>(자동 기록된 오류 포함)</small>' : ''}`, go:"adminGo('feedback')", btn:'읽으러 가기' });
    todoEl.innerHTML = `<div class="ov-todo-title"><span>확인이 필요한 것</span><small>${items.length ? items.length+'개 항목' : '0개 항목'}</small></div>` + (items.length
      ? `<ul class="ov-todo-list">` + items.map(it=>{ const m = it.txt.match(/<b>(\d+)[^<]*<\/b>/); const n = m ? m[1] : ''; return `<li><button type="button" class="ov-todo-item ${it.cls}" onclick="${it.go}"><span class="n">${n || '!'}</span><span class="tx">${it.txt}</span><span class="go">${it.btn} <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg></span></button></li>`; }).join('') + `</ul>`
      : `<div class="ov-todo-empty">지금 확인할 항목이 없어요. 모두 정상이에요.</div>`);
  }
  // 최근 14일 면접 횟수 막대
  const sparkEl = document.getElementById('ov-spark');
  if(sparkEl){
    const days = []; for(let i=13;i>=0;i--){ const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-i); days.push(d); }
    const counts = days.map(d=>{ const s = d.getTime(), e = s + 86400000; return statRecords.filter(r=>{ const t = new Date(r.created_at).getTime(); return t >= s && t < e; }).length; });
    const max = Math.max(1, ...counts), sum = counts.reduce((a,b)=>a+b,0), week = counts.slice(7).reduce((a,b)=>a+b,0), prev = counts.slice(0,7).reduce((a,b)=>a+b,0);
    const diffTxt = prev ? (week > prev ? `지난주보다 +${week-prev}회` : week < prev ? `지난주보다 ${week-prev}회` : '지난주와 같음') : (week ? '지난주 기록 없음' : '');
    sparkEl.innerHTML = `<div class="ov-spark-head"><div><b>최근 14일 면접 횟수</b><small>하루에 몇 번 모의면접이 끝났는지 · 오늘은 주황색</small></div><div class="ov-spark-kpi"><span><b>${sum}</b>회 <small>14일 합계</small></span><span><b>${week}</b>회 <small>최근 7일</small></span><span><b>${(sum/14).toFixed(1)}</b>회 <small>하루 평균</small></span>${diffTxt?`<span class="${week>prev?'up':week<prev?'down':'same'}">${diffTxt}</span>`:''}</div></div>
      <div class="ov-spark-bars">${counts.map((c,i)=>{ const d = days[i]; const lbl = `${d.getMonth()+1}/${d.getDate()}`; const w = ['일','월','화','수','목','금','토'][d.getDay()];
        return `<div class="bar${c?'':' zero'}${i===13?' today':''}${(d.getDay()===0||d.getDay()===6)?' wk':''}" title="${lbl}(${w}) · ${c}회"><b>${c||''}</b><i style="height:${Math.max(4, Math.round(c/max*78))}%"></i><em>${i===13?'오늘':lbl}<small>${w}</small></em></div>`; }).join('')}</div>`;
  }
  // 접이식 패널 요약 글
  const ffSub = document.getElementById('ov-fold-field-sub');
  if(ffSub){ const cnt = {}; statRecords.forEach(r=>{ const k = r.field_name||r.field_id; if(k) cnt[k]=(cnt[k]||0)+1; }); const ks = Object.entries(cnt).sort((a,b)=>b[1]-a[1]); ffSub.textContent = ks.length ? `${ks.length}개 분야 · ${ks.slice(0,2).map(([k,n])=>k+' '+n+'회').join(', ')}` : '아직 기록 없음'; }
  try{ renderOverviewHardQ(); }catch(e){ console.warn('[현황 어려운 문항]', e); }
  const frSub = document.getElementById('ov-fold-recent-sub');
  if(frSub && statRecords.length){ const r0 = statRecords[0]; const nm = (users.find(u=>u.id===r0.user_id)||{}).name||''; frSub.textContent = `가장 최근 ${formatDateFull(r0.created_at)} · ${nm} ${r0.score}점`; }


  // 분야별 평균 점수 / 응시 횟수
  const fieldWrap = document.getElementById('admin-field-stats');
  if(fieldWrap){
    const byField = {};
    statRecords.forEach(r=>{
      const key = r.field_name || r.field_id;
      if(!byField[key]) byField[key] = {n:0, sum:0};
      byField[key].n += 1; byField[key].sum += (r.score||0);
    });
    const rows = Object.entries(byField).sort((a,b)=>b[1].n-a[1].n);
    fieldWrap.innerHTML = rows.length
      ? rows.map(([name,v])=>{
          const avg = Math.round(v.sum/v.n);
          return `<div class="field-stat-row">
            <span class="field-stat-name">${escapeHtml(name)}</span>
            <span class="field-stat-bar"><span style="width:${avg}%"></span></span>
            <span class="field-stat-num">${avg}점 · ${v.n}회</span>
          </div>`;
        }).join('')
      : '<div class="qa-empty">아직 면접 기록이 없어요.</div>';
  }

  // 목록에 더 이상 없는 사용자는 선택에서 정리
  const validIds = new Set(users.map(u=>u.id));
  [...state.selectedUserIds].forEach(id=>{ if(!validIds.has(id)) state.selectedUserIds.delete(id); });

  const list = document.getElementById('admin-list');
  list.innerHTML = users.map(u=>{
    const allowedFields = u.allowed_fields || [];
    const chips = allowedFields.length ? fieldBadgesHtml(allowedFields) : '';
    const checked = state.selectedUserIds.has(u.id) ? 'checked' : '';
    const recs = byUser[u.id] || [];
    const avg = recs.length ? Math.round(recs.reduce((s,r)=>s+(r.score||0),0)/recs.length) : null;
    const ua = (state.adminAiUsage||{})[u.id];
    const aiLimTotal = AiSwitch.limits.total + (u.ai_bonus||0);
    const aiUsed = ua ? ua.used_total : 0, aiToday = ua ? ua.used_today : 0;
    const aiPct = aiLimTotal ? Math.min(100, Math.round(aiUsed/aiLimTotal*100)) : 0;
    const practiceCell = u.is_admin ? '<span class="admin-sub" style="margin:0;">관리자 계정</span>' : `
      <div class="up-line" title="${recs.length ? `연습 ${recs.length}회 · 평균 ${avg}점 · 최근 ${formatDateShort(recs[0].created_at)}` : '아직 연습 기록 없음'}">${recs.length ? `<b>${recs.length}회</b> · 평균 <b>${avg}점</b>` : '<span class="up-none">연습 기록 없음</span>'}</div>
      <div class="up-ai" title="AI 면접 사용 횟수 · 오늘 ${aiToday}/${AiSwitch.limits.daily}회, 총 ${aiUsed}/${aiLimTotal}회${u.ai_bonus ? ' (추가 '+u.ai_bonus+'회 포함)' : ''}"><span class="up-ai-lbl">AI</span><span class="up-ai-bar"><i style="width:${aiPct}%" class="${aiPct>=80?'warn':''}"></i></span><span class="up-ai-txt">${aiUsed}/${aiLimTotal}</span></div>`;
    const status = u.status || '준비 중';
    const isSelf = !!(state.currentUser && u.id === state.currentUser.id);
    const acc = accessInfo(u.access_until);
    const isStaff = isStaffAcct(u);
    const isActive = !u.is_admin && !isStaff && allowedFields.length > 0 && !acc.expired;
    const isPending = !u.is_admin && allowedFields.length === 0;
    const isExpiring = !u.is_admin && !isStaff && (acc.expired || (acc.until && acc.daysLeft <= 3));
    const isEnded = !u.is_admin && !isStaff && acc.expired;   // 2026-10-27a 기간 끝남 → 면접자 목록에서 빠지고 '기간 끝난 사람'에만
    const isSoon = !u.is_admin && !isStaff && !acc.expired && !!acc.until && acc.daysLeft <= 3;
    const endedAgo = isEnded ? Math.max(0, -acc.daysLeft) : 0;
    const di = u.is_admin ? null : adminDeviceInfo(u.id);
    const devLine = !di || !di.s ? '' : `<div class="up-dev${di.warn ? ' warn' : ''}" title="최근 7일 기기 ${di.dev7}대 · 다른 기기로 넘어간 로그인 ${di.rep7}회 · 누적 기기 전환 ${di.s.takeovers||0}회"><span class="up-dev-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/></svg></span>${escapeHtml(di.s.device || '기기 정보 없음')} · ${agoLabel(di.s.last_seen)}${di.warn ? ' <b class="up-dev-tag">기기 주의</b>' : (di.rep7 ? ` · 전환 ${di.rep7}회` : '')}</div>`;
    return `<div class="admin-row" data-devwarn="${di && di.warn ? '1' : '0'}" data-uid="${u.id}" data-admin="${u.is_admin ? '1' : '0'}" data-staff="${isStaff ? '1' : '0'}" data-expired="${isExpiring ? '1' : '0'}" data-ended="${isEnded ? '1' : '0'}" data-soon="${isSoon ? '1' : '0'}" data-pending="${isPending && !isEnded ? '1' : '0'}" data-active="${isActive ? '1' : '0'}" data-fields="${escapeHtml(allowedFields.join(','))}" data-status="${escapeHtml(status)}" data-search="${escapeHtml(((u.name||'')+' '+(u.email||'')+' '+(u.note||'')+' '+(u.phone||'')+' '+phoneDigits(u.phone)).toLowerCase())}">
      <input type="checkbox" ${checked} onchange="toggleUserSelect('${u.id}', this.checked)">
      <div>
        <div class="admin-name">
          <a href="javascript:void(0)" class="admin-name-link" onclick="openAdminUserDetail('${u.id}')" title="클릭하면 상세 기록을 볼 수 있어요">${escapeHtml(u.name || '')}</a>
          ${u.is_admin ? ' <span class="perm-chip">관리자</span>' : ` <span class="status-chip ${statusChipClass(status)}">${escapeHtml(status)}</span>`}${isSelf ? ' <span class="status-chip">나</span>' : ''}${u.is_admin ? '' : ' '+accessChipHtml(u.access_until)}${u.ai_override==='on' ? ' <span class="status-chip until" title="이 사람만 AI 즉석 꼬리질문·채점 켬">AI 켬</span>' : u.ai_override==='off' ? ' <span class="status-chip" title="이 사람만 AI 끔">AI 끔</span>' : ''}
        </div>
        ${isEnded ? `<div class="ul-ended-line"><span class="tag tag-danger">기간 끝남 ${escapeHtml(acc.label.slice(5).replace('-','/'))}</span> ${endedAgo ? `${endedAgo}일 지남` : '오늘 끝남'} ${reportPledgeTag(u)}</div>` : ''}
        ${u.email ? `<div class="admin-sub admin-email" title="로그인 아이디 ${escapeHtml(u.email)}">${escapeHtml(LoginId.label(u.email))}</div>` : ''}
        ${u.phone ? `<div class="admin-sub admin-phone">${escapeHtml(u.phone)}</div>` : '<div class="admin-sub up-none">휴대폰 번호 없음</div>'}
        ${u.is_admin ? '' : `<div class="up-state">${isStaff ? '<span class="tag tag-staff" title="관리자가 직원으로 지정한 계정 · 현황 통계에서 빠져요">직원</span>' : acc.expired ? '' : allowedFields.length ? (acc.until && acc.daysLeft <= 3 ? '<span class="tag tag-warn">만료 임박</span>' : '<span class="tag tag-ok">이용 중</span>') : '<span class="tag tag-warn">권한 대기</span>'}${(state.apSubmitted||{})[u.id] && !allowedFields.length ? ` <button type="button" class="tag tag-ok ap-proof-chip" onclick="adminGo('approvals')" title="서류 합격 증빙을 올렸어요 · 누르면 승인 요청 화면">증빙 제출함</button>` : ''}<span class="up-state-txt">준비 단계 · ${escapeHtml(status)}</span></div>`}
      </div>
      <div class="up-cell">${practiceCell}${devLine}</div>
      <div class="admin-sub admin-note-cell">${u.note ? escapeHtml(u.note) : '<span class="up-none">메모 없음</span>'}</div>
      <div class="admin-perms">${chips || '<span class="none">아직 열어 준 분야 없음</span>'}</div>
      <div class="admin-row-actions">
        <button class="btn-manage" onclick="openAdminUserDetail('${u.id}')">상세</button>
        <button class="btn-manage${isPending ? ' primary' : ''}" onclick="openPermissionModal('${u.id}')">권한 관리</button>
        ${isSelf ? '<span class="row-more-ph" aria-hidden="true"></span>' : `<details class="row-more"><summary class="btn-manage" title="더 보기">⋯</summary><div class="row-menu">
          ${u.is_admin ? `<button onclick="setAcctRole('${u.id}', 'student')">관리자 해제 (면접자로)</button>` : isStaff ? `<button onclick="setAcctRole('${u.id}', 'student')">직원 해제 (면접자로)</button><button onclick="setAcctRole('${u.id}', 'admin')">관리자로 지정</button>` : `<button onclick="setAcctRole('${u.id}', 'staff')">직원으로 지정</button><button onclick="setAcctRole('${u.id}', 'admin')">관리자로 지정</button>`}
          <button class="danger" onclick="deleteUserProfile('${u.id}')">이 사람 삭제</button>
        </div></details>`}
      </div>
    </div>`;
  }).join('') + `<div class="qa-empty" id="admin-list-empty" style="display:none;margin:12px;">검색 조건에 맞는 면접자가 없어요.</div>`;

  // 빠른 필터 칩 (전체 / 권한 대기 / 이용 중 / 만료·임박 / 관리자)
  const chipsEl = document.getElementById('uf-chips');
  if(chipsEl){
    const endedN = students.filter(u=>accessInfo(u.access_until).expired).length;
    const soonN = students.filter(u=>{ const a = accessInfo(u.access_until); return a.until && !a.expired && a.daysLeft <= 3; }).length;
    const pendN = students.filter(u=>(u.allowed_fields||[]).length===0 && !accessInfo(u.access_until).expired).length;
    state.endedCount = endedN;
    const defs = [['', '전체', users.length - endedN], ['__active', '이용 중', students.filter(u=>(u.allowed_fields||[]).length && !accessInfo(u.access_until).expired).length], ['__pending', '권한 대기', pendN], ['__soon', '3일 안 끝남', soonN]];
    { const dw = students.filter(u=>adminDeviceInfo(u.id).warn).length; if(dw) defs.push(['__devwarn', '기기 주의', dw]); }
    if(staffCount) defs.push(['__staff', '직원', staffCount]);
    defs.push(['__admin', '관리자', adminCount]);
    const tone = { __active:'ok', __pending:'warn', __expired:'danger', __soon:'danger', __devwarn:'warn', __staff:'staff', __admin:'mute' };
    chipsEl.innerHTML = defs.map(([v,l,n])=>`<button type="button" class="uf-chip${tone[v] ? ' t-'+tone[v] : ''}" data-val="${v}" onclick="setUserFilter('${v}')">${tone[v] && v !== '__admin' && v !== '__staff' ? '<i class="uf-dot" aria-hidden="true"></i>' : ''}${l} <b>${n}</b></button>`).join('');
  }
  // 분야 칩 (2026-10-20i): 열어 준 분야별로 보기 — 한 명이라도 열린 분야만
  const fieldEl = document.getElementById('uf-field-chips'), fieldRow = document.getElementById('uf-field-row');
  if(fieldEl){
    const fc = {}; students.forEach(u=>(u.allowed_fields||[]).forEach(id=>{ fc[id] = (fc[id]||0) + 1; }));
    const fl = FIELDS.filter(f=>fc[f.id]);
    if(state.userField && !fc[state.userField]) state.userField = '';
    if(fieldRow) fieldRow.style.display = fl.length ? '' : 'none';
    fieldEl.innerHTML = `<button type="button" class="uf-chip" data-val="" onclick="setUserField('')">전체 분야</button>` + fl.map(f=>`<button type="button" class="uf-chip" data-val="${f.id}" onclick="setUserField('${f.id}')">${escapeHtml(f.name)} <b>${fc[f.id]}</b></button>`).join('');
  }

  // 상태 필터 옵션 (현재 선택 유지)
  const stSel = document.getElementById('admin-status-filter');
  if(stSel){
    const cur = stSel.value;
    if(/^__/.test(cur)) state.userChip = cur;
    stSel.innerHTML = '<option value="">모든 준비 단계</option>' + USER_STATUSES.map(s=>`<option value="${s}">준비 단계 · ${s}</option>`).join('');
    stSel.value = /^__/.test(cur) ? '' : cur;
  }
  filterAdminUsers(); try{ syncEndedLink(); }catch(_){}

  // 면접 기록 (사람별 묶음 / 전체 목록)
  const nameOf = {}; const phoneOf = {};
  users.forEach(u=>{ nameOf[u.id] = u.name || ''; phoneOf[u.id] = u.phone || ''; });
  renderAdminRecordsView();

  // 현황 요약: 최근 5건
  const recent = document.getElementById('admin-recent-list');
  if(recent){
    recent.innerHTML = statRecords.length ? statRecords.slice(0,5).map(r=>`
      <div class="record-list-row" onclick="openRecordDetailFromList('${r.id}')">
        <div>
          <div class="history-field">${escapeHtml(nameOf[r.user_id] || '(삭제된 계정)')} · ${escapeHtml(r.field_name||'')}</div>
          <div class="history-meta">${formatDateFull(r.created_at)} · ${r.question_count}문항</div>
        </div>
        <span class="score-pill ${scorePillClass(r.score)}">${r.score}점</span>
      </div>`).join('') : '<div class="qa-empty">아직 면접 기록이 없어요.</div>';
  }

  updateAdminSelectBar();
}
/* ============================================================
 * 질문 말투 변환 (toSpokenQuestion)
 * 기출 자료의 서면체("~하겠는가?", "~설명해보시오.")를 면접관이 실제로 말하는 존댓말로 바꿉니다.
 * DB의 q_spoken이 있으면 그것을 우선 쓰고, 없을 때(HTML 문제은행 폴백 등) 이 함수로 즉석 변환합니다.
 * supabase/sql/step3_question_spoken.sql 을 만든 파이썬 규칙과 같은 규칙입니다.
 * ============================================================ */
const _KO = {
  decomp(ch){ const c=ch.charCodeAt(0)-0xAC00; if(c<0||c>11171) return null; return [Math.floor(c/588), Math.floor((c%588)/28), c%28]; },
  comp(a,b,c){ return String.fromCharCode(0xAC00+a*588+b*28+c); },
  hasJong(ch){ const d=this.decomp(ch); return !!(d && d[2]!==0); },
  bnikka(stem){ const last=stem.slice(-1); const d=this.decomp(last); if(!d) return stem+'입니까'; if(d[2]===0) return stem.slice(0,-1)+this.comp(d[0],d[1],17)+'니까'; return stem+'습니까'; },
  nGa(word){ const d=this.decomp(word.slice(-1)); if(d && d[2]===4) return word.slice(0,-1)+this.comp(d[0],d[1],17)+'니까'; return null; },
};
const SPOKEN_SPECIAL = { '자기소개 (1분 또는 3분)': '간단하게 자기소개를 해 주시겠습니까?' };
function _spokenTail(t){
  t = t.trim().replace(/\s+/g,' ').replace(/\s*\([^)]*\)\s*$/,'').replace(/(하는|있는|되는)\s+가$/,'$1가');
  if(!t) return '';
  if(/(니다|이다|습니다)$/.test(t)) return t+'.';
  if(/주세요$/.test(t)) return t+'.';   // 2026-10-26a: '…말씀해 주세요'는 평서문 그대로 (복습 모드에서 '주시겠습니까?'로 바뀌던 문제)
  if(/(나요|까요|가요|습니까|입니까|십니까|합니까|어요|아요|해요|겠어요|주십시오|십시오)$/.test(t)) return t+'?';
  const R = [
    [/말(해|하여)\s*보(시오|세요)$/, '말씀해 주시겠습니까?'], [/(해|하여)\s*보(시오|세요)$/, '해 주시겠습니까?'],
    [/어\s*보세요$/, '어 주시겠습니까?'], [/보시오$/, '보시겠습니까?'], [/보세요$/, '보시겠습니까?'], [/하시오$/, '해 주시겠습니까?'],
    [/해\s*주세요$/, '해 주시겠습니까?'], [/주세요$/, '주시겠습니까?'], [/(하|해)세요$/, '해 주시겠습니까?'],
    [/할\s*것인가$/, '하시겠습니까?'], [/될\s*것인가$/, '되겠습니까?'], [/할건가$/, '하실 건가요?'], [/할 건가$/, '하실 건가요?'],
    [/했는가$/, '하셨습니까?'], [/했나$/, '하셨습니까?'], [/왔는가$/, '오셨습니까?'], [/([였었았])는가$/, '$1습니까?'], [/([었았])나$/, '$1습니까?'],
    [/생각하는가$/, '생각하십니까?'], [/생각하나$/, '생각하십니까?'], [/아는가$/, '아십니까?'], [/하는가$/, '하십니까?'], [/하나$/, '하십니까?'], [/보는가$/, '보십니까?'],
    [/어떤가$/, '어떻습니까?'], [/무엇인가$/, '무엇입니까?'],
    [/(인지|한지|는지|건지|은지)$/, '$1 말씀해 주시겠습니까?'],
    [/(다면|라면|하면|생기면|되면|면)$/, '$1 어떻게 하시겠습니까?'], [/(때|경우)$/, '$1는 어떻게 하시겠습니까?'],
    [/성함$/, '성함이 어떻게 되십니까?'],
  ];
  for(const [re_,rp] of R){ if(re_.test(t)) return t.replace(re_, rp); }
  let m = t.match(/^(.+?)겠(는가|나)$/); if(m){ const st=m[1]; return st + (_KO.hasJong(st.slice(-1)) ? '겠습니까?' : '시겠습니까?'); }
  m = t.match(/^(.+?)(는가|은가)$/); if(m) return _KO.bnikka(m[1])+'?';
  m = t.match(/^(.+?)나$/); if(m && t.length>2) return _KO.bnikka(m[1])+'?';
  if(t.endsWith('가')){ const r=_KO.nGa(t.slice(0,-1)); if(r) return r+'?'; }
  if(/(은|는)$/.test(t)) return t+' 무엇입니까?';
  if(/(이유|계기|방법|차이점|차이|경험|장단점|것|점|모습|부분|방향|에피소드|계획|각오|원칙|기준|생각|강점|단점|목표|의미)$/.test(t)) return t + (_KO.hasJong(t.slice(-1)) ? '은' : '는') + ' 무엇입니까?';
  return t+'?';
}
function toSpokenQuestion(q){
  q = (q||'').trim();
  if(SPOKEN_SPECIAL[q]) return SPOKEN_SPECIAL[q];
  const parts = q.split(/(?<=[?？.!])\s+/).filter(p=>p.trim());
  const outs = [];
  for(const p of parts){
    const core = p.replace(/[?？.!。 ]+$/,'');
    if(!core || /^\([^)]*\)$/.test(core.trim())) continue;
    const n = _spokenTail(core); if(n) outs.push(n);
  }
  return outs.join(' ') || q;
}
/** 2026-10-26a 복습 모드 문항에 문항표(questions)의 말할 문장(q_spoken)·녹음본(audio_url)을 붙임.
 *  녹음본은 녹음한 글(audio_text)이 말할 문장과 같을 때만. 서류 질문(custom)·꼬리질문은 건드리지 않음. 시간이 넘으면 그대로 진행 */
const ReviewAudio = {
  async enrich(list, ms){
    if(!Array.isArray(list) || !list.length || typeof sb === 'undefined' || !sb) return list;
    const want = [...new Set(list.filter(x=>x && x.q && !x.custom && !x.followup && !x.audio_url).map(x=>x.q))];
    if(!want.length) return list;
    const job = (async()=>{
      const { data, error } = await sb.from('questions').select('q,q_spoken,audio_url,audio_text').in('q', want);
      if(error || !Array.isArray(data)) return;
      const by = new Map(); data.forEach(r=>{ if(r && r.q && !by.has(r.q)) by.set(r.q, r); });
      list.forEach(x=>{
        if(!x || !x.q || x.custom || x.followup) return;
        const r = by.get(x.q); if(!r) return;
        if(r.q_spoken && !x.spoken) x.spoken = r.q_spoken;
        if(r.audio_url && !x.audio_url && r.audio_text && r.audio_text === (x.spoken || r.q_spoken)) x.audio_url = r.audio_url;
      });
    })();
    try{ await Promise.race([job, new Promise(r=>setTimeout(r, ms || 3000))]); }catch(e){ console.warn('[복습 녹음본 붙이기 실패]', e && e.message); }
    return list;
  },
};
/* 질문 객체에서 "말할 문장"을 고릅니다 (DB q_spoken 우선) */
function spokenOf(item){ if(!item) return ''; if(item.spoken) return item.spoken; if(item.custom || item.followup) return item.q; return toSpokenQuestion(item.q); }

/* ============================================================
 * STEP 1 · 대화 파이프라인 모듈 (StenoDialog)
 * ------------------------------------------------------------
 * 세 가지 부품으로 구성됩니다. 나중에 Step 2~5에서 실제 면접 화면이 이 부품들을 그대로 씁니다.
 *   StenoDialog.pickQuestions(fieldId, count, diff)   : DB(questions 테이블)에서 질문 뽑기. DB가 없으면 HTML 안의 문제은행으로 대체
 *   StenoDialog.followup({...})                        : Edge Function 'followup-question'(OpenAI)으로 꼬리질문 생성. 실패하면 템플릿 꼬리질문으로 대체
 *   StenoDialog.speak(text, onDone)                    : 브라우저 기본 TTS로 읽기 (기존 speakQuestion 재사용)
 * ============================================================ */
/* ============================================================
 * 음성 은행 (voice_lines): 인사말·마무리·시스템 문장·일반형 꼬리질문의 녹음 파일
 *   VoiceBank.urlFor(text)         → 같은 문장이 녹음돼 있으면 mp3 주소
 *   VoiceBank.greeting(fieldId)    → {open, close, openUrl, closeUrl}
 *   VoiceBank.pickFollowup(tone)   → 녹음된 일반형 꼬리질문 하나 {text, url}
 * ============================================================ */
const VoiceBank = {
  lines: [], byText: new Map(), loaded:false,
  async load(){
    try{
      const { data, error } = await sb.from('voice_lines').select('id,kind,field_id,tone,text,audio_url,audio_text,sort_order,is_active').eq('is_active', true);
      if(error) throw error;
      this.lines = data || []; this.byText = new Map(); this.byKey = new Map();
      this.lines.forEach(l=>{ if(l.audio_url && l.audio_text === l.text){ this.byText.set(l.text, l.audio_url); const k = this._key(l.text); if(k && !this.byKey.has(k)) this.byKey.set(k, l.audio_url); } });
      this.loaded = true;
    }catch(e){ console.warn('[음성 은행 읽기 실패 → 실시간 음성 사용] step6_voice_bank.sql 실행 여부 확인', e.message||e); }
  },
  // 2026-10-21j: 띄어쓰기·문장부호·읽기용 변환(sanitizeForSpeech)이 달라도 같은 문장이면 녹음본을 씀 ('녹음본으로 저장'한 문장은 읽기용으로 바뀐 글자로 저장됨)
  byKey: new Map(),
  _key(t){ try{ return String(sanitizeForSpeech(String(t || ''))).replace(/[\s.,!?~'"‘’“”·]/g, ''); }catch(_){ return String(t || '').replace(/[\s.,!?~'"‘’“”·]/g, ''); } },
  urlFor(text){ return this.byText.get(text) || (text ? this.byKey.get(this._key(text)) : null) || null; },
  greeting(fieldId){
    const find = (kind)=>{ const l = this.lines.find(x=>x.kind===kind && x.field_id===fieldId) || this.lines.find(x=>x.kind===kind && !x.field_id); return l || null; };
    const o = find('greet_open'), c = find('greet_close');
    const fb = FIELD_GREETINGS[fieldId] || DEFAULT_GREETING;
    return { open: o ? o.text : fb.open, close: c ? c.text : fb.close, openUrl: o ? this.urlFor(o.text) : null, closeUrl: c ? this.urlFor(c.text) : null };
  },
  pickFollowup(tone, exclude){
    let pool = this.lines.filter(l=>l.kind==='followup' && (l.tone===tone || !l.tone));
    if(!pool.length) pool = this.lines.filter(l=>l.kind==='followup');
    if(exclude && exclude.size) { const p2 = pool.filter(l=>!exclude.has(l.text)); if(p2.length) pool = p2; }
    if(!pool.length) return null;
    const l = pool[Math.floor(Math.random()*pool.length)];
    return { text: l.text, url: this.urlFor(l.text) };
  },
};

/* ============================================================
 * AI 기능 스위치 (무료 운영 모드)
 *   app_settings: ai_followup / ai_grading (관리자가 켜고 끔, 기본 꺼짐)
 *   profiles.ai_override: 'on' | 'off' | null (사람별 예외)
 *   꺼져 있으면: 꼬리질문은 녹음된 일반형 문장, 채점은 기본 채점 → OpenAI 비용 0
 * ============================================================ */
/* (2026-10-06) 국회 면접 D-day 표시는 분야별 공통이 아니어서 제거함. 아래 날짜 도우미는 다른 곳에서 계속 사용 */
function daysUntil(ymd){ const t = new Date(ymd+'T00:00:00'); if(isNaN(t)) return null; const n = new Date(); const d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((t - d0)/86400000); }
function fmtMD(ymd){ const [y,m,d] = ymd.split('-'); const w = ['일','월','화','수','목','금','토'][new Date(ymd+'T00:00:00').getDay()]; return `${Number(m)}/${Number(d)}(${w})`; }
/** 점수 알약 색: 85↑ hi · 75~84 기본 · 60~74 mid · 60↓ low */
function scorePillClass(s){ s = Number(s)||0; return s >= 85 ? 'hi' : s >= 75 ? '' : s >= 60 ? 'mid' : 'low'; }
/* 분야 배지 (면접자 관리 · 면접 기록): 아이콘 동그라미 + 짧은 이름. 4개 이상이면 아이콘만 + "n개 분야", 누르면 전체 이름이 펼쳐짐 */
const FIELD_HUES = { assembly:'#2C55D6', council:'#0E7C5C', court:'#7A4D00', prosecution:'#5B3FD6', sunflower:'#D97706', education:'#0F766E', corporate:'#475569', freelance:'#BE185D' };
/* 직원 계정: 2026-10-21s부터 profiles.is_staff로 표시(관리자가 지정, 분야는 골라서 엶). 칸이 없던 예전 데이터만 '8개 분야 모두'로 판단
 * → 면접자 관리에서 '직원'으로 따로 모으고, 현황·통계·분야별 인원·연락할 사람 등 면접자 숫자에서는 뺌 */
function isStaffAcct(u){ if(!u || u.is_admin) return false; if(typeof u.is_staff === 'boolean') return u.is_staff; const a = u.allowed_fields || []; return FIELDS.length > 0 && FIELDS.every(f=>a.includes(f.id)); }
function isStudentAcct(u){ return !!u && !u.is_admin && !isStaffAcct(u); }
function acctChip(u){ return !u ? '' : u.is_admin ? ' <span class="perm-chip">관리자</span>' : isStaffAcct(u) ? ' <span class="perm-chip staff">직원</span>' : ''; }
function fieldBadgesHtml(ids){
  ids = (ids||[]).filter(Boolean);
  const list = ids.map(id=>FIELDS.find(f=>f.id===id) || { id, name:id, icon:'dome' });
  if(!list.length) return '<span class="none">아직 열어 준 분야 없음</span>';
  if(list.length === FIELDS.length) return `<span class="fb-all" title="${escapeHtml(FIELDS.map(f=>f.name).join(', '))}">전체 ${FIELDS.length}개 분야</span>`;
  if(document.querySelector('#screen-admin.v3')){
    if(list.length === 1) return `<span class="fb-txt"><b>${escapeHtml(list[0].name)}</b></span>`;
    return `<button type="button" class="fb-txt fb-txt-toggle" onclick="event.stopPropagation(); this.classList.toggle('open');" title="누르면 전체 분야를 보여줘요"><b>${escapeHtml(list[0].name)}</b><span class="more">외 ${list.length-1}개 <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg></span><span class="full">${list.map(f=>escapeHtml(f.name)).join(', ')}</span></button>`;
  }
  const short = f => (f.name||'').replace(' 속기사','');
  const badge = f => `<span class="fb" style="--fc:${FIELD_HUES[f.id]||'#2C55D6'}" title="${escapeHtml(f.name)}">${svg(f.icon||'dome')}</span>`;
  const full = `<span class="fb-full">${list.map(f=>`<span class="fb-name" style="--fc:${FIELD_HUES[f.id]||'#2C55D6'}">${svg(f.icon||'dome')}${escapeHtml(short(f))}</span>`).join('')}</span>`;
  if(list.length <= 3) return `<span class="fb-row">${full}</span>`;
  return `<button type="button" class="fb-row fb-toggle" onclick="event.stopPropagation(); this.classList.toggle('open');" title="누르면 분야 이름을 모두 보여줘요"><span class="fb-icons">${list.map(badge).join('')}</span><span class="fb-count">${list.length}개 분야</span>${full}</button>`;
}
/** 관리자 화면 이동 (현황 요약 숫자 칸 클릭) — filter: 면접자 관리의 빠른 필터 값 */
function adminGo(view, filter){
  if(view === 'users' && filter === '__expired'){ view = 'expired'; filter = undefined; }   // 2026-10-27a 예전 '만료 · 임박' 바로가기 → 기간 끝난 사람
  showAdminView(view);
  if(view === 'users' && filter !== undefined){ try{ setUserFilter(filter, false); }catch(_){} }
}
/* AI 비용 추정 모델 (원, 추정치 · 1달러 1,400원 기준 · 2026-10-01)
   - 꼬리질문은 면접 전체 최대 n개(기본 3, 최대 5)를 랜덤한 질문에 1개씩 배치 (2026-10-01, 이전엔 질문마다 1~2개)
   - 꼬리질문 1개: Luna 입력 ≈4,500토큰(직무 맥락·모범답안·앞선 답변·자기소개서 1,200자) + 출력 ≈150토큰 ≈ 1.5원
                   + 꼬리질문 목소리 합성(gpt-4o-mini-tts ≈ $0.015/분, 10초) ≈ 3.5원 → 약 5원
   - 채점 1개: 입력 ≈2,500토큰 + 출력 ≈450토큰(점수·피드백·이렇게 말해 보세요) ≈ 1.5원
   실제 금액은 OpenAI 사용량 페이지가 정확. 화면의 숫자는 모두 이 표에서 계산됨 */
const AI_COST = {
  followupText: 1.5, followupVoice: 3.5, grade: 1.5,
  presets: { basic: { label:'기본 설정 (5문항 · 꼬리질문 최대 3개)', q:5, fu:3 }, max: { label:'최대 설정 (10문항 · 꼬리질문 최대 5개)', q:10, fu:5 } },
  perFollowup(){ return this.followupText + this.followupVoice; },
  /** 면접 1회 예상 비용. on = {followup, grading} 켜짐 여부 */
  interview(preset, on){
    const p = this.presets[preset] || this.presets.basic, followups = p.fu, answers = p.q + p.fu;
    const fu = on && on.followup === false ? 0 : followups * this.perFollowup();
    const gr = on && on.grading === false ? 0 : answers * this.grade;
    return { followups, answers, followup: Math.round(fu), grade: Math.round(gr), total: Math.round(fu + gr) };
  },
  won(n){ const v = n < 10 ? Math.round(n*10)/10 : Math.round(n); return v.toLocaleString() + '원'; },
};
const AiSwitch = {
  settings: { ai_followup:false, ai_grading:false, ai_topic:true }, loaded:false, limits:{ daily:10, total:120 },   // 2026-11-18e ai_topic = AI 관련 면접 질문 넣기 (기본 켜짐)
  guard: { enabled:true, month_cap:30000, min_left_pct:10, user_cap:1500 },   // 2026-10-21j 타입캐스트 크레딧 안전장치 (app_settings.tts_guard)
  async load(){
    try{
      const { data, error } = await sb.from('app_settings').select('key,value');
      if(error) throw error;
      (data||[]).forEach(r=>{ if(r.key in this.settings) this.settings[r.key] = !!(r.value && r.value.enabled); if(r.key==='ai_limits' && r.value){ this.limits = { daily: Number(r.value.daily)||10, total: Number(r.value.total)||120 }; } if(r.key==='tts_guard' && r.value){ this.guard = { enabled: r.value.enabled !== false, month_cap: Math.max(0, Number(r.value.month_cap)||0), min_left_pct: Math.max(0, Number(r.value.min_left_pct)||0), user_cap: (r.value.user_cap === undefined || r.value.user_cap === null) ? 1500 : Math.max(0, Number(r.value.user_cap)||0) }; } });
      // 2026-10-07: 관리자가 저장한 면접관 목소리를 모든 사람에게 똑같이 적용 (예전엔 관리자 브라우저에만 저장돼 수강생은 기본 onyx로 들림)
      try{ SttDict.set((data||[]).find(r=>r.key==='stt_fixes')); }catch(_){}   // 2026-10-26d
      const tv = (data||[]).find(r=>r.key==='tts_voice');
      if(tv && tv.value && tv.value.voice){ saveTtsSettings(Object.assign({}, TTS_DEFAULTS, tv.value)); if(typeof StenoVoice !== 'undefined') StenoVoice.applySettings(); }
      this.loaded = true;
    }catch(e){ console.warn('[AI 스위치 읽기 실패 → 기본값(꺼짐)] step6_voice_bank.sql 실행 여부 확인', e.message||e); }
  },
  /** 현재 로그인 사용자 기준으로 기능이 켜져 있는지 */
  on(feature){
    const u = state.currentUser;
    if(u && u.aiOverride === 'on') return true;
    if(u && u.aiOverride === 'off') return false;
    return !!this.settings[feature];
  },
  async set(feature, enabled){
    const { error } = await sb.from('app_settings').upsert({ key: feature, value: { enabled: !!enabled }, updated_at: new Date().toISOString() });
    if(error) throw error;
    this.settings[feature] = !!enabled;
  },
  /** AI 기능이 하나라도 켜져 있는지 (횟수 안내 표시 여부) */
  anyOn(){ return this.on('ai_followup') || this.on('ai_grading'); },
  async setLimits(daily, total){
    const value = { daily: Math.max(0, parseInt(daily,10)||0), total: Math.max(0, parseInt(total,10)||0) };
    const { error } = await sb.from('app_settings').upsert({ key: 'ai_limits', value, updated_at: new Date().toISOString() });
    if(error) throw error;
    this.limits = value;
  },
};
