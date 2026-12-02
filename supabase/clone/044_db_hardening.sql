-- 2026-12-02 DEV-02 안정화: Supabase 점검(advisors)에서 나온 것 중 안전하게 고칠 수 있는 것 (클론2에만 적용)
-- 동작은 바뀌지 않음. 사용자가 늘 때 느려지거나 경고가 남는 것을 미리 정리

-- ① 질문은행 도우미 함수 5개: search_path 고정 (경고 'Function Search Path Mutable')
alter function public.qb_block_reason(text) set search_path = public;
alter function public.qb_int(text) set search_path = public;
alter function public.qb_num(text) set search_path = public;
alter function public.qb_rep_key(text) set search_path = public;
alter function public.qb_role_group(text) set search_path = public;

-- ② 트리거 전용 함수는 /rest/v1/rpc 로 직접 부를 일이 없음 → 직접 실행 권한 회수
--    (트리거는 실행 권한과 상관없이 그대로 동작함 — 042의 profiles_guard_self로 확인)
revoke execute on function public.ai_logs_gate() from public, anon, authenticated;
revoke execute on function public.ai_logs_on_record_delete() from public, anon, authenticated;
revoke execute on function public.profiles_guard_roles() from public, anon, authenticated;

-- ③ 색인이 없는 외래 키 15개: 본인 기록 조회·계정 삭제(cascade)가 행이 늘수록 느려짐
create index if not exists feedback_user_id_idx on public.feedback (user_id);
create index if not exists activity_log_user_id_idx on public.activity_log (user_id);
create index if not exists notices_created_by_idx on public.notices (created_by);
create index if not exists notice_reads_user_id_idx on public.notice_reads (user_id);
create index if not exists role_log_changed_by_idx on public.role_log (changed_by);
create index if not exists role_log_user_id_idx on public.role_log (user_id);
create index if not exists staff_notes_author_id_idx on public.staff_notes (author_id);
create index if not exists interviewer_voices_updated_by_idx on public.interviewer_voices (updated_by);
create index if not exists interviewer_voice_log_changed_by_idx on public.interviewer_voice_log (changed_by);
create index if not exists answer_retries_record_id_idx on public.answer_retries (record_id);
create index if not exists study_sessions_user_id_idx on public.study_sessions (user_id);
create index if not exists study_feedback_session_id_idx on public.study_feedback (session_id);
create index if not exists interview_reports_user_id_idx on public.interview_reports (user_id);
create index if not exists approval_requests_user_id_idx on public.approval_requests (user_id);
create index if not exists practice_visits_user_id_idx on public.practice_visits (user_id);
