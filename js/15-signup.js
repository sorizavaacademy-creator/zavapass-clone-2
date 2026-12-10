// ZAVAPASS 앱 코드 15/17 — 회원가입
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
if(window.__ZV_HALT) throw new Error('[clone] 시작 멈춤: ' + window.__ZV_HALT);   // js/00-core.js의 연결 검사가 막으면 이 파일도 실행하지 않음
/* ---------------- signup (applicant self sign-up, no permission granted yet) ---------------- */
/* 단과대학·학과 드롭다운. 일반 예시 목록이라 학교 학사 정보를 받으면 이 표만 바꾸면 됨 */
const UNIV_DEPTS = {
  '인문대학': ['국어국문학과', '영어영문학과', '사학과', '철학과'],
  '사회과학대학': ['심리학과', '사회학과', '미디어커뮤니케이션학과', '법학과', '사회복지학과'],
  '경영대학': ['경영학과', '경제학과', '회계학과'],
  '자연과학대학': ['화학과', '생명과학과', '물리학과'],
  '공과대학': ['컴퓨터공학과', '전자공학과', '정보통신공학과'],
  '의과대학': ['의예과', '의학과'],
  '간호대학': ['간호학과']
};
function fillSignupColleges(){
  const c = document.getElementById('signup-college'); if(!c) return;
  c.innerHTML = '<option value="">단과대학 선택</option>' + Object.keys(UNIV_DEPTS).map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
  fillSignupDepts();
}
function fillSignupDepts(){
  const c = document.getElementById('signup-college'), d = document.getElementById('signup-dept'); if(!c || !d) return;
  const list = UNIV_DEPTS[c.value] || [];
  d.innerHTML = '<option value="">학과 선택</option>' + list.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
  d.disabled = !c.value;
}
function openSignup(){
  document.getElementById('signup-name').value='';
  document.getElementById('signup-pw').value='';
  document.getElementById('modal-signup').classList.add('active');
  ['signup-name','signup-email','signup-phone','signup-pw','signup-pw2','signup-college','signup-dept'].forEach(id=>{ const el=document.getElementById(id); if(el){ el.value=''; el.classList.remove('invalid'); } });
  fillSignupColleges(); { const ue = document.getElementById('signup-univ-err'); if(ue) ue.textContent = ''; }
  { const e2 = document.getElementById('signup-pw2-err'); if(e2){ e2.textContent = ''; e2.classList.remove('ok'); } toggleSignupPwVisible(false); }
  const consent=document.getElementById('signup-consent'); if(consent){ consent.checked=false; validateSignupField('consent'); }
  const pledge=document.getElementById('signup-pledge'); if(pledge){ pledge.checked=false; validateSignupField('pledge'); }
  const pe=document.getElementById('signup-phone-err'); if(pe) pe.textContent='';
  const ee=document.getElementById('signup-email-err'); if(ee) ee.textContent='';
  document.querySelectorAll('#signup-pw-rules [data-rule]').forEach(el=>el.classList.remove('ok','bad'));
  try{ SignupSteps.set(1); }catch(_){}
}
function closeSignup(){
  document.getElementById('modal-signup').classList.remove('active');
}
/* 2026-11-12u 시안 02: 회원가입을 3단계(계정 → 소속·연락 → 동의)로 나눔. 칸·확인 규칙·저장은 그대로, 단계 사이를 오가도 적은 값은 남음 */
const SignupSteps = {
  i:1, LBL:['계정','소속·연락','동의'],
  v(id){ const e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; },
  set(n){ this.i = n; const m = document.getElementById('modal-signup'); if(!m) return; m.dataset.st = n;
    const ln = document.getElementById('su-line'); if(ln) ln.innerHTML = `${n} / 3 · ` + this.LBL.map((t,k)=>k + 1 === n ? `<b>${t}</b>` : t).join(' → ');
    const b = document.getElementById('su-back'); if(b) b.textContent = n === 1 ? '로그인으로' : '이전';
    const x = document.getElementById('su-next'); if(x && !x.disabled) x.textContent = n === 3 ? '가입하기' : '다음 단계';
    m.scrollTop = 0; const bd = m.querySelector('.modal-body'); if(bd) bd.scrollTop = 0; },
  // 2026-12-09 비밀번호는 앞뒤 빈칸을 지우지 않음(로그인·새 비밀번호 정하기와 같게) — 지우고 가입하면 같은 비밀번호(끝에 빈칸)로 로그인이 안 되고, 7자 + 빈칸이면 규칙은 초록인데 여기서 막히던 것
  ok1(){ const raw = id=>{ const e = document.getElementById(id); return e ? String(e.value || '') : ''; }; const name = this.v('signup-name'), pw = raw('signup-pw'), pw2 = raw('signup-pw2');
    validateSignupField('pw', true); validateSignupField('pw2', true); validateSignupField('email', true);
    const n = document.getElementById('signup-name'); if(n) n.classList.toggle('invalid', !name);
    if(!name) return '이름을 입력해 주세요.'; if(!isValidEmail(this.v('signup-email'))) return '이메일 주소를 확인해 주세요.';
    if(!checkPassword(pw).ok) return '비밀번호 규칙(8자 이상·영문·숫자)을 확인해 주세요.'; if(pw !== pw2) return '비밀번호 확인이 서로 달라요.'; return ''; },
  ok2(){ validateSignupField('univ', true); validateSignupField('phone', true);
    if(!this.v('signup-college') || !this.v('signup-dept')) return '소속 단과대학과 학과를 골라 주세요.';
    if(!isValidPhone(this.v('signup-phone'))) return '휴대폰 번호를 확인해 주세요.'; return ''; },
  next(){ const why = this.i === 1 ? this.ok1() : this.i === 2 ? this.ok2() : null;
    if(why === null){ submitSignup(); return; }
    if(why){ showToast(why, 'warn'); return; }
    this.set(this.i + 1); },
  prev(top){ if(this.i === 1 || top && this.i === 1){ closeSignup(); return; } this.set(this.i - 1); }
};
/* 휴대폰 번호: 입력하는 대로 하이픈 자동 삽입, 검색은 숫자만 비교 */
function phoneDigits(v){ return (v||'').replace(/\D/g,''); }
function formatPhone(v){
  const d = phoneDigits(v).slice(0, 11);
  if(d.length < 4) return d;
  if(d.length < 8) return d.slice(0,3)+'-'+d.slice(3);
  if(d.length === 10) return d.slice(0,3)+'-'+d.slice(3,6)+'-'+d.slice(6);
  return d.slice(0,3)+'-'+d.slice(3,7)+'-'+d.slice(7);
}
function isValidPhone(v){ return /^01[016789]\d{7,8}$/.test(phoneDigits(v)); }
function isValidEmail(v){ v = String(v||'').trim(); return v.length <= 120 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v); }

function checkPassword(pw){
  const r = { len: (pw||'').length >= 8, alpha: /[A-Za-z]/.test(pw||''), digit: /\d/.test(pw||'') };
  r.ok = r.len && r.alpha && r.digit;
  return r;
}
function toggleSignupPwVisible(on){ ['signup-pw','signup-pw2'].forEach(id=>{ const el = document.getElementById(id); if(el) el.type = on ? 'text' : 'password'; }); document.querySelectorAll('#modal-signup .su-eye').forEach(b=>{ b.classList.toggle('on', !!on); b.setAttribute('aria-label', on ? '비밀번호 숨기기' : '비밀번호 표시'); }); }
function validateSignupField(which, force){
  if(which === 'pw2' || which === 'pw'){
    const pw = document.getElementById('signup-pw').value, pw2 = document.getElementById('signup-pw2').value;   // 2026-12-09 빈칸을 지우지 않음 (ok1 위 주석)
    const err = document.getElementById('signup-pw2-err'), in2 = document.getElementById('signup-pw2');
    let msg = '';
    if(force && !pw2) msg = '비밀번호를 한 번 더 입력해 주세요';
    else if(pw2 && pw !== pw2) msg = '비밀번호가 서로 달라요';
    const ok = !msg && !!pw2 && pw === pw2;
    if(err){ err.textContent = ok ? '비밀번호가 일치해요' : msg; err.classList.toggle('ok', ok); } if(in2) in2.classList.toggle('invalid', !!msg);
    if(which === 'pw2') return;
  }
  if(which === 'pw'){
    const pw = document.getElementById('signup-pw').value;
    const r = checkPassword(pw);
    document.querySelectorAll('#signup-pw-rules [data-rule]').forEach(el=>{
      const ok = r[el.dataset.rule];
      el.classList.toggle('ok', ok);
      el.classList.toggle('bad', !ok && (force || pw.length>0));
    });
    document.getElementById('signup-pw').classList.toggle('invalid', !r.ok && (force || pw.length>0));
  }else if(which === 'phone'){
    const input = document.getElementById('signup-phone');
    const err = document.getElementById('signup-phone-err');
    const v = input.value;
    let msg = '';
    if(!v && force) msg = '휴대폰 번호는 필수예요';
    else if(v && phoneDigits(v).length >= 10 && !isValidPhone(v)) msg = '010으로 시작하는 휴대폰 번호를 입력해 주세요';
    else if(v && force && !isValidPhone(v)) msg = '번호 자리수를 확인해 주세요';
    err.textContent = msg;
    input.classList.toggle('invalid', !!msg);
  }else if(which === 'univ'){
    const c = document.getElementById('signup-college'), d = document.getElementById('signup-dept');
    const msg = force && !c.value ? '소속 단과대학을 골라 주세요' : force && !d.value ? '학과를 골라 주세요' : '';
    c.classList.toggle('invalid', !!force && !c.value); d.classList.toggle('invalid', !!force && !!c.value && !d.value);
    document.getElementById('signup-univ-err').textContent = msg;
  }else if(which === 'email'){
    const input = document.getElementById('signup-email'), err = document.getElementById('signup-email-err'); if(!input) return;
    const v = input.value.trim();
    const msg = !v ? (force ? '로그인에 쓸 이메일을 입력해 주세요' : '') : (!isValidEmail(v) && (force || /@.+\./.test(v))) ? '이메일 주소를 정확히 입력해 주세요 (예: name@example.com)' : '';
    if(err) err.textContent = msg; input.classList.toggle('invalid', !!msg);
  }else if(which === 'consent'){
    const c = document.getElementById('signup-consent');
    const bad = !c.checked && !!force;
    document.getElementById('signup-consent-row').classList.toggle('invalid', bad);
    document.getElementById('signup-consent-err').textContent = bad ? '가입하려면 개인정보 수집·이용에 동의해 주세요' : '';
  }else if(which === 'pledge'){
    const c = document.getElementById('signup-pledge'); if(!c) return;
    const bad = false;
    document.getElementById('signup-pledge-row').classList.toggle('invalid', bad);
    document.getElementById('signup-pledge-err').textContent = '';   // 2026-11-09c 선택 항목이라 오류 없음
  }
}
function openPrivacyNotice(){ document.getElementById('modal-privacy').classList.add('active'); }
function closePrivacyNotice(){ document.getElementById('modal-privacy').classList.remove('active'); }
function agreePrivacy(){ const c=document.getElementById('signup-consent'); if(c){ c.checked=true; validateSignupField('consent'); } closePrivacyNotice(); }
/* 2026-11-02e 대학 데모: 가입하면 관리자 승인 없이 바로 모든 연습 분야를 열어 줌 (원래는 '승인 대기' 뒤 관리자가 분야를 엶).
   승인 절차로 되돌리려면 false */
const DEMO_AUTO_APPROVE = true;
async function submitSignup(){
  const name = document.getElementById('signup-name').value.trim();
  const pw = document.getElementById('signup-pw').value;   // 2026-12-09 빈칸을 지우지 않음 — 로그인이 받는 비밀번호와 같게
  const college = document.getElementById('signup-college').value, dept = document.getElementById('signup-dept').value;
  const note = college && dept ? `${college} ${dept}` : '';
  const phone = formatPhone(document.getElementById('signup-phone').value);
  if(!name){
    document.getElementById('signup-name').focus();
    showToast('이름을 입력해 주세요');
    return;
  }
  const email = LoginId.toEmail(document.getElementById('signup-email').value);   // 2026-12-01 이메일이 로그인 아이디
  if(!email){
    validateSignupField('email', true);
    document.getElementById('signup-email').focus();
    showToast('로그인에 쓸 이메일 주소를 정확히 입력해 주세요');
    return;
  }
  if(!college || !dept){
    validateSignupField('univ', true);
    document.getElementById(!college ? 'signup-college' : 'signup-dept').focus();
    showToast('소속 단과대학·학과를 골라 주세요');
    return;
  }
  if(!phone){
    validateSignupField('phone', true);
    document.getElementById('signup-phone').focus();
    showToast('휴대폰 번호를 입력해야 가입할 수 있어요');
    return;
  }
  if(!isValidPhone(phone)){
    validateSignupField('phone', true);
    document.getElementById('signup-phone').focus();
    showToast('휴대폰 번호를 010-1234-5678 형식으로 정확히 입력해 주세요');
    return;
  }
  const contactEmail = email;   // 연락용 이메일도 로그인 이메일과 같음
  const pwCheck = checkPassword(pw);
  if(!pwCheck.ok){
    validateSignupField('pw', true);
    document.getElementById('signup-pw').focus();
    showToast('비밀번호는 영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요');
    return;
  }
  { const pw2 = document.getElementById('signup-pw2').value;
    if(pw2 !== pw){ validateSignupField('pw2', true); document.getElementById('signup-pw2').focus(); showToast(pw2 ? '비밀번호 확인이 서로 달라요. 같은 비밀번호를 두 번 입력해 주세요' : '비밀번호를 한 번 더 입력해 주세요'); return; } }
  if(!document.getElementById('signup-consent').checked){
    validateSignupField('consent', true);
    showToast('개인정보 수집·이용에 동의해야 가입할 수 있어요');
    return;
  }
  const pledged = !!document.getElementById('signup-pledge').checked;   // 2026-11-09c 후기 약속은 선택
  const signupBtn = document.querySelector('#modal-signup .btn-solid'); if(signupBtn){ signupBtn.disabled = true; signupBtn.textContent = '가입 중…'; }
  const restoreBtn = ()=>{ if(signupBtn){ signupBtn.disabled = false; signupBtn.textContent = '가입하기'; } };
  let signRes; try{ signRes = await sb.auth.signUp({ email, password: pw, options: { data: { zv_signup: { name, phone, contact_email: contactEmail, college: college || null, dept: dept || null, note: note || '서류 결과 확인 중', privacy_agreed_at: new Date().toISOString(), report_pledge_at: pledged ? new Date().toISOString() : null } } } }); }catch(e){ restoreBtn(); showToast('회원가입 요청에 실패했어요. 인터넷 연결을 확인해 주세요.'); return; }
  const { data, error } = signRes;
  if(error){
    restoreBtn();
    const msg = authErrorMessage(error, 'signup');
    showToast(msg);
    if(/이미 가입된/.test(msg)){
      // 이미 계정이 있으면 가입창을 닫고 로그인칸에 이메일을 채워 둠
      closeSignup();
      const loginId = document.getElementById('login-id'); if(loginId){ loginId.value = email; }
      const loginPw = document.getElementById('login-pw'); if(loginPw){ loginPw.value = ''; loginPw.focus(); }
    }
    return;
  }
  const userId = data.user ? data.user.id : null;
  if(!userId){
    restoreBtn();
    showToast('가입 요청은 보냈지만 계정 정보를 받지 못했어요. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if(!data.session){
    // 2026-12-02 이메일 확인을 켠 프로젝트: 아직 로그인 전이라 프로필을 저장할 수 없음 → 확인 뒤 처음 로그인할 때 만듦 (ensureSignupProfile)
    restoreBtn(); closeSignup();
    showToast('가입 신청을 받았어요. 보내 드린 이메일의 확인 링크를 누른 뒤 로그인해 주세요.');
    return;
  }
  const profileRow = { id: userId, name, phone, contact_email: contactEmail, college: college || null, dept: dept || null, note: note || '서류 결과 확인 중', is_admin:false, allowed_fields: DEMO_AUTO_APPROVE ? FIELDS.map(f => f.id) : [], privacy_agreed_at: new Date().toISOString(), report_pledge_at: pledged ? new Date().toISOString() : null };
  let { error: insertErr } = await sb.from('profiles').insert(profileRow);
  // profiles.contact_email·college·dept 컬럼이 아직 없으면(SQL 024 미적용) 빼고 저장
  if(insertErr && /contact_email|college|dept/i.test(insertErr.message||'')){ console.warn('[profiles 컬럼 없음] supabase/clone/024_profiles_contact_email.sql'); delete profileRow.contact_email; delete profileRow.college; delete profileRow.dept; ({ error: insertErr } = await sb.from('profiles').insert(profileRow)); }
  // profiles.report_pledge_at 컬럼이 아직 없으면(SQL step38 미적용) 빼고 저장
  if(insertErr && /report_pledge_at/i.test(insertErr.message||'')){ console.warn('[profiles.report_pledge_at 컬럼 없음] sql/step38_report_pledge_2026-10-27.sql'); delete profileRow.report_pledge_at; ({ error: insertErr } = await sb.from('profiles').insert(profileRow)); }
  // profiles.privacy_agreed_at 컬럼이 아직 없으면(SQL 미적용) 동의 시각만 빼고 저장
  if(insertErr && /privacy_agreed_at/i.test(insertErr.message||'')){
    console.warn('[profiles.privacy_agreed_at 컬럼 없음 → 제외하고 저장] supabase/sql/step5b_privacy_consent.sql을 실행해 주세요.');
    delete profileRow.privacy_agreed_at;
    ({ error: insertErr } = await sb.from('profiles').insert(profileRow));
  }
  // profiles.phone 컬럼이 아직 없으면(SQL 미적용) 번호만 빼고 저장
  if(insertErr && /phone/i.test(insertErr.message||'')){
    console.warn('[profiles.phone 컬럼 없음 → 번호 제외하고 저장] supabase/sql/2026-09-17_add_phone.sql을 실행해 주세요.');
    const r2 = Object.assign({}, profileRow); delete r2.phone;
    ({ error: insertErr } = await sb.from('profiles').insert(r2));
  }
  restoreBtn();
  if(insertErr){
    showToast('가입 정보를 저장하지 못했어요. '+friendlyErr(insertErr), 'warn');
    return;
  }
  closeSignup();

  if(data.session && DEMO_AUTO_APPROVE){
    // 바로 쓰는 데모: 로그인할 때와 같은 준비(문항·AI 설정·기기 등록)를 거쳐 홈으로
    await tryRestoreSession();
    showToast('회원가입을 마쳤어요. 바로 면접 연습을 시작할 수 있어요.');
  }else if(data.session){
    // 이메일 확인이 꺼져 있는 프로젝트라면 가입과 동시에 로그인 세션이 생깁니다.
    state.currentUser ={ id:userId, email, name, phone, note: note || '서류 결과 확인 중', isAdmin:false, allowed:[], status:'준비 중' };
    state.username = name;
    document.getElementById('nav-username').textContent = name; { const av = document.getElementById('d3-avatar'); if(av) av.textContent = (name||'?').slice(0,1); }
    document.getElementById('hero-greeting').innerHTML = `${escapeHtml(name)}님, 오늘의 맞춤 면접을 준비했어요.`;
    await renderDashboard();
    showScreen('screen-dashboard');
    showToast('회원가입을 마쳤어요. 담당자가 이용 권한을 열어 드리면 바로 연습할 수 있어요.');
  }else{
    showToast('회원가입을 마쳤어요. 이메일 확인 후 로그인해 주세요.');
  }
}

