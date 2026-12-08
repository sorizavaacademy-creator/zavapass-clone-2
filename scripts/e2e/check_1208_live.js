// 2026-12-08 12-08에 만든 것을 클론2 시험 계정으로 실제 확인 (E2E_ONLINE=1 launch.sh + login.js로 로그인한 뒤)
// 시험 자료: backups/create_s3-check_2026-12-08.sql (교직원 zv-s3-staff · 학생1 zv-s3-s1 · 학생2 zv-s3-s2)
// 사용: cdp.js <포트> scripts/e2e/check_1208_live.js 1500 -- <단계>
//   staff-help     교직원: 현황 '다음 상담에 참고'(점수 떨어짐·과제 0회·한마디 안 읽음) · 학생 목록 칩 · 보고서 '교직원 피드백' 절
//   staff-comment  교직원: 학생1 최근 기록 → 한마디 틀 문장으로 Q2에 남기기 → 고치기 → '고침'·'아직 안 읽음'
//   student        학생1: 홈 알림 → 기록 → 한마디 '고침'·'이 질문 다시 연습하기' → 누르면 그 질문 하나로 복습 준비 (면접은 시작하지 않음)
//   staff-after    교직원: 같은 기록 창 '학생이 읽음' · 학교 관리 학생 상세 '학생에게 남긴 한마디'
// 시험 계정(@test.invalid)이 아니면 멈춤. 지우는 일은 하지 않음(시험 자료는 SQL로 지움)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vis = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const txt = el => el ? el.innerText.replace(/\s+/g, ' ').trim() : null;
const u = state.currentUser; if (!u || !/@test\.invalid$/.test(u.email || '')) return { stop: '시험 계정으로 로그인해 주세요' };
const out = { step: ARGS[0], who: u.name };
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await sleep(200); } return null; };
const S1 = '시험상담학생1(자동)', S2 = '시험상담학생2(자동)';
const lastRec = async name => { const p = (School.d && School.d.students || []).find(s => s.name === name); if (!p) return null;
  const { data } = await sb.from('interview_records').select('id,score,created_at').eq('user_id', p.id).order('created_at', { ascending: false }).limit(1); return { p, rid: data && data[0] && data[0].id, score: data && data[0] && data[0].score }; };
const openRec = async rid => { state.recordViewOther = true; await openRecordDetailOld(rid, false); return until(() => { const b = document.querySelector('.rc-staff'); return b && (b.querySelector('[data-rcadd]') || b.querySelector('.rc-item')) ? b : null; }, 10000); };
const closeRec = () => { try { document.getElementById('modal-record').classList.remove('active'); } catch (_) {} };

if (ARGS[0] === 'staff-help') {
  School.d = null; showAdminView('sch-overview'); await until(() => School.d, 15000); await sleep(4000);
  const card = [...document.querySelectorAll('#schl-main .schl-card')].find(c => /다음 상담에 참고/.test(c.innerText));
  out.sub = card && txt(card.querySelector('small'));
  out.rows = card ? [...card.querySelectorAll('.schl-help li')].map(li => txt(li)).filter(t => /시험상담/.test(t)) : null;
  out.note = card ? [...card.querySelectorAll('.schl-help-note')].map(txt) : null;
  showAdminView('sch-students'); await sleep(1500);
  out.chips = [...document.querySelectorAll('#schl-main [data-chip]')].map(b => b.innerText);
  out.byChip = {}; for (const k of ['drop', 'task', 'unread']) { const b = document.querySelector('#schl-main [data-chip="' + k + '"]'); if (!b) { out.byChip[k] = null; continue; } b.click(); await sleep(300); out.byChip[k] = [...document.querySelectorAll('#schl-main .schl-stu tbody tr td:first-child b')].map(x => x.innerText).filter(n => /시험상담/.test(n)); }
  { const b = document.querySelector('#schl-main [data-chip=""]'); if (b) b.click(); }
  showAdminView('sch-report'); await sleep(1000); await until(() => { const s = document.querySelector('#rp-fb'); return s && !/불러오는 중/.test(s.innerText) ? s : null; }, 10000);
  const fb = document.querySelector('#rp-fb'); out.report = fb ? { sum: txt(fb.querySelector('.rp-sum')), kpis: [...fb.querySelectorAll('.rp-kpi')].map(txt), rows: [...fb.querySelectorAll('tbody tr')].map(txt) } : '절 없음';
}

if (ARGS[0] === 'staff-comment') {
  showAdminView('sch-students'); await until(() => School.d, 15000); await sleep(1000);
  const r = await lastRec(S1); if (!r || !r.rid) return Object.assign(out, { stop: '학생1 기록 없음' }); out.rec = r.score;
  const box = await openRec(r.rid); if (!box) return Object.assign(out, { stop: '한마디 칸 없음' });
  const n0 = box.querySelectorAll('.rc-item').length;
  box.querySelector('.rc-tpl summary').click(); await sleep(200);
  const b = box.querySelector('[data-rctpl="3"]'); out.tplText = b && b.innerText; b.click();
  box.querySelector('[data-rcq]').value = '1'; out.typed = box.querySelector('[data-rcbody]').value;
  box.querySelector('[data-rcadd]').click();
  await until(() => box.querySelectorAll('.rc-item').length > n0 || box.querySelector('.rc-warn'), 10000);
  out.added = { items: box.querySelectorAll('.rc-item').length, warn: txt(box.querySelector('.rc-warn')), tplOpen: !!(box.querySelector('.rc-tpl') || {}).open };
  const ed = [...box.querySelectorAll('[data-rcedit]')].pop(); if (!ed) return Object.assign(out, { stop: '고치기 버튼 없음' });
  ed.click(); await sleep(300); const ta = box.querySelector('[data-rcebody]'); ta.value = ta.value + ' 이 질문을 다시 연습해 보세요.';
  box.querySelector('[data-rcsave]').click();
  await until(() => !box.querySelector('[data-rcebody]') || box.querySelector('.rc-warn'), 10000);
  out.edited = { warn: txt(box.querySelector('.rc-warn')), items: [...box.querySelectorAll('.rc-item')].map(txt) };
  closeRec();
}

if (ARGS[0] === 'student') {
  try { localStorage.removeItem('zp_rc_seen:' + u.id); } catch (_) {}
  const calls = []; const rpc0 = sb.rpc.bind(sb); sb.rpc = (n, a) => { if (n === 'record_comments_seen') calls.push(a && a.p_ids); return rpc0(n, a); };
  try {
    await renderDashboard(); showScreen('screen-dashboard'); await sleep(4000);
    out.notice = txt(document.getElementById('hz-rc'));
    const rgo = document.querySelector('#hz-rc [data-rcgo]'); if (!rgo) return Object.assign(out, { stop: '홈 알림 없음' });
    rgo.click(); const st = await until(() => document.querySelector('.rc-student .rc-item') && document.querySelector('.rc-student'), 10000);
    await sleep(1500); out.record = txt(st); out.retryBtns = st ? st.querySelectorAll('[data-rcretry]').length : 0; out.seenRpc = calls;
    const rb = st && st.querySelector('[data-rcretry]');
    if (rb) { rb.click(); await sleep(3500);
      out.review = { list: (state.reviewOverride || []).map(x => x.q), label: state.reviewLabel, screen: (document.querySelector('.screen.active') || {}).id, modals: [...document.querySelectorAll('.modal.active')].filter(vis).map(m => m.id), flowTxt: txt(document.getElementById('modal-flow') || document.querySelector('.modal.active')) };
      try { StartFlow.close(); } catch (_) {} try { closeSetup(); } catch (_) {} await sleep(800); }
    await renderDashboard(); showScreen('screen-dashboard'); await sleep(3000);
    const n2 = document.getElementById('hz-rc'); out.noticeAfter = n2 ? (n2.hidden ? '숨김' : txt(n2)) : '없음';
  } finally { sb.rpc = rpc0; }
}

if (ARGS[0] === 'staff-after') {
  School.d = null; showAdminView('sch-students'); await until(() => School.d, 15000); await sleep(1000);
  const r = await lastRec(S1); const box = r && r.rid ? await openRec(r.rid) : null;
  out.record = box ? [...box.querySelectorAll('.rc-item')].map(txt) : '칸 없음'; closeRec(); await sleep(500);
  await School.openStudent(r.p.id); await until(() => { const x = document.getElementById('schl-rc'); return x && !/불러오는 중/.test(x.innerText) ? x : null; }, 10000);
  out.detail = txt(document.getElementById('schl-rc-sec'));
  try { School.backFromStudent(); } catch (_) {}
  showAdminView('sch-overview'); await sleep(3000);
  const card = [...document.querySelectorAll('#schl-main .schl-card')].find(c => /다음 상담에 참고/.test(c.innerText));
  out.helpRows = card ? [...card.querySelectorAll('.schl-help li')].map(li => txt(li)).filter(t => /시험상담/.test(t)) : null;
}
return out;
