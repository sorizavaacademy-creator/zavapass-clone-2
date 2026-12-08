// 2026-12-08 DEV-04 2단계를 클론2 시험 계정으로 실제 확인 (E2E_ONLINE=1 launch.sh + login.js로 로그인한 뒤)
// 사용: cdp.js <포트> scripts/e2e/check_stage2_live.js 1500 -- <단계> [인자...]
//   staff-task  교직원: 연습 과제 › 새 과제(기관 맞춤 · 한국도로공사 · 2회 · 70점 이상 · 모든 학생) 화면으로 내기 → 상세 숫자
//   comment <학생 이름> <질문 번호|all> <글>   교직원·학과 담당: 학생 상세 → 기록 창 → 한마디 남기기 (기록은 가장 높은 점수)
//   comment-del  방금 연 기록 창에서 내가 쓴 첫 한마디 지우기
//   student     학생: 홈 알림·과제 카드 → 카드 누름 → 면접 준비 기관 → 지난 기록 한마디 → 홈 알림 사라짐
// 시험 계정(@test.invalid)이 아니면 멈춤
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vis = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const txt = el => el ? el.innerText.replace(/\s+/g, ' ').trim() : null;
const u = state.currentUser; if (!u || !/@test\.invalid$/.test(u.email || '')) return { stop: '시험 계정으로 로그인해 주세요' };
const out = { step: ARGS[0], who: u.name };
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await sleep(200); } return null; };

if (ARGS[0] === 'staff-task') {
  showAdminView('sch-tasks'); await sleep(2500);
  const main = document.getElementById('schl-main');
  out.list = txt(main).slice(0, 160);
  main.querySelector('[data-sptnew]').click(); await sleep(800);
  document.querySelector('#schl-main #spt-title').value = '도로공사 70점 2회 (시험)';
  document.querySelector('#schl-main [data-sptkind="job"]').click(); await sleep(600);
  await until(() => SchoolTasks.coList && SchoolTasks.coList.length);
  const co = document.querySelector('#schl-main #spt-co'); co.value = '한국도로공사';
  document.querySelector('#schl-main #spt-need').value = '2'; document.querySelector('#schl-main #spt-ms').value = '70';
  const all = document.querySelector('#schl-main [data-sptall]'); if (all && !all.checked) { all.checked = true; all.dispatchEvent(new Event('change', { bubbles: true })); }
  out.formOk = !!document.querySelector('#schl-main #spt-ms') && vis(document.querySelector('#schl-main #spt-ms'));
  document.querySelector('#schl-main [data-sptsave]').click();
  await until(() => !SchoolTasks.saving && !SchoolTasks.form, 10000); await sleep(2500);
  out.msg = SchoolTasks.form ? SchoolTasks.form.msg : null;
  const t = (SchoolTasks.list || []).find(x => /도로공사 70점/.test(x.title)); out.saved = t ? { id: t.id, kind: t.kind, company_id: t.company_id, need: t.need, min_score: t.min_score, depts: t.depts } : null;
  out.detail = txt(document.querySelector('#schl-main')).slice(0, 700);
}

if (ARGS[0] === 'comment') {
  const name = ARGS[1], q = ARGS[2], body = ARGS[3];
  showAdminView('sch-students'); await sleep(2500);
  const p = (School.d && School.d.students || []).find(s => s.name === name);
  out.canSee = !!p; if (!p) { out.visibleStudents = (School.d && School.d.students || []).map(s => s.name); return out; }
  const { data: recs } = await sb.from('interview_records').select('id,score,company_name').eq('user_id', p.id).order('score', { ascending: false }).limit(5);
  out.recs = (recs || []).map(r => r.score + (r.company_name ? '/' + r.company_name : ''));
  const rid = recs && recs[0] && recs[0].id; if (!rid) return out;
  state.recordViewOther = true; await openRecordDetailOld(rid, false);
  const box = await until(() => { const b = document.querySelector('.rc-staff'); return b && b.querySelector('[data-rcadd]') ? b : null; }, 8000);
  out.box = box ? txt(box).slice(0, 200) : txt(document.querySelector('.rc-staff')) || '한마디 칸 없음';
  if (!box) return out;
  box.querySelector('[data-rcbody]').value = body; box.querySelector('[data-rcq]').value = q === 'all' ? '' : String(+q - 1);
  const n0 = box.querySelectorAll('.rc-item').length; box.querySelector('[data-rcadd]').click();
  await until(() => box.querySelectorAll('.rc-item').length > n0 || box.querySelector('.rc-warn'), 8000);
  out.after = { items: box.querySelectorAll('.rc-item').length, warn: txt(box.querySelector('.rc-warn')), last: txt(box.querySelector('.rc-item:last-child')) };
}

if (ARGS[0] === 'comment-del') {
  const box = document.querySelector('.rc-staff'); if (!box) return { stop: '기록 창이 열려 있지 않음' };
  const n0 = box.querySelectorAll('.rc-item').length, d = box.querySelector('[data-rcdel]'); if (!d) return { stop: '내가 쓴 한마디 없음', n0 };
  d.click(); await until(() => box.querySelectorAll('.rc-item').length < n0 || box.querySelector('.rc-warn'), 8000);
  out.before = n0; out.after = box.querySelectorAll('.rc-item').length; out.warn = txt(box.querySelector('.rc-warn'));
}

if (ARGS[0] === 'student') {
  try { localStorage.removeItem('zp_rc_seen:' + u.id); } catch (_) {}
  await renderDashboard(); showScreen('screen-dashboard'); await sleep(3500);
  out.notice = txt(document.getElementById('hz-rc'));
  out.card = txt(document.querySelector('#hz-tasks .hzt-card'));
  const go = document.querySelector('#hz-tasks [data-hzt]');
  if (go) { go.click(); await sleep(3500); const s = StartFlow.s; out.flow = s ? { kind: s.kind, companyId: s.job && s.job.companyId, company: s.job && s.job.company, field: s.job && s.job.field, shown: (document.getElementById('modal-flow').innerText || '').includes(s.job && s.job.company || '없음') } : null; try { StartFlow.close(); } catch (_) {} await sleep(800); }
  const rgo = document.querySelector('#hz-rc [data-rcgo]');
  if (rgo) { rgo.click(); const st = await until(() => document.querySelector('.rc-student'), 10000); out.record = txt(st); out.screen = (document.querySelector('.screen.active') || {}).id; }
  out.seen = localStorage.getItem('zp_rc_seen:' + u.id);
  await renderDashboard(); showScreen('screen-dashboard'); await sleep(3000);
  const n2 = document.getElementById('hz-rc'); out.noticeAfter = n2 ? (n2.hidden ? '숨김' : txt(n2)) : '없음';
}
return out;
