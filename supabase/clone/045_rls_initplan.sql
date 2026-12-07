-- 2026-12-07 보안 정책(RLS) 성능 정리: auth.uid() → (select auth.uid()) (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- 왜: Supabase 점검(advisors) 'auth_rls_initplan' 경고 45건. 정책 안의 auth.uid()를 그냥 쓰면 행마다 다시 계산해
--     기록이 많아질수록 본인 기록 조회·관리자 목록이 느려짐. (select auth.uid())로 감싸면 질의마다 한 번만 계산함
--     → Supabase 안내: https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select
-- 무엇: 정책 45개의 식에서 auth.uid()를 (select auth.uid())로 감싸기만 함. 정책 이름·대상 표·명령·역할·나머지 조건은 그대로.
--       새로 만들거나 지우지 않고 alter policy로 식만 바꿈(그사이 정책이 비는 순간 없음). 한 묶음(begin~commit)이라 하나라도 실패하면 아무것도 안 바뀜
-- 이 글은 클론2의 지금 정책에서 DB가 직접 만들어 준 글이고, 지문(md5)으로 옮겨 적은 것이 같은지 확인함
-- 되돌리기: 045_rls_initplan_rollback.sql
-- 시험: tests/045_rls_same_rows.sql — 실행 전·뒤 결과를 견줌(감싼 것 말고 바뀐 것 없음 · 계정마다 보이는 행 같음)
-- 운영(ZAVAPASS)에는 실행하지 않음. 운영 정책은 다를 수 있어, 옮길 때는 운영 정책에서 같은 방법으로 새로 만들어야 함
-- 같은 동작의 정책 여러 개(multiple_permissive_policies) 경고는 정책을 합쳐야 해서 이 파일에서 다루지 않음

begin;

alter policy "active_sessions: 본인·관리자 읽기" on public.active_sessions using (((user_id = (select auth.uid())) OR is_admin()));
alter policy "activity_log: 본인 쓰기" on public.activity_log with check ((user_id = (select auth.uid())));
alter policy "ai_coach_usage: 본인 읽기" on public.ai_coach_usage using ((user_id = (select auth.uid())));
alter policy "ai_usage: 본인 읽기" on public.ai_usage using ((user_id = (select auth.uid())));
alter policy "answer_notes: 본인" on public.answer_notes using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "answer_retries: 본인" on public.answer_retries using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "answer_rewrites: 본인" on public.answer_rewrites using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "approval_requests: 본인" on public.approval_requests using (((user_id = (select auth.uid())) OR is_admin()));
alter policy "approval_requests: 본인 신청" on public.approval_requests with check ((user_id = (select auth.uid())));
alter policy "career_inbody: 본인 전체" on public.career_inbody using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "daily_q: 본인" on public.daily_q using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "본인 쓰기" on public.debate_practice with check ((user_id = (select auth.uid())));
alter policy "본인 지우기" on public.debate_practice using ((user_id = (select auth.uid())));
alter policy "본인·관리자 읽기" on public.debate_practice using (((user_id = (select auth.uid())) OR is_admin()));
alter policy "feedback: 본인 쓰기" on public.feedback with check ((user_id = (select auth.uid())));
alter policy "feedback: 본인 읽기" on public.feedback using ((user_id = (select auth.uid())));
alter policy "interview_answers: 본인 기록에 넣기" on public.interview_answers with check ((EXISTS ( SELECT 1    FROM interview_records r   WHERE ((r.id = interview_answers.record_id) AND (r.user_id = (select auth.uid()))))));
alter policy "interview_answers: 본인 읽기" on public.interview_answers using ((EXISTS ( SELECT 1    FROM interview_records r   WHERE ((r.id = interview_answers.record_id) AND (r.user_id = (select auth.uid()))))));
alter policy "interview_plans: 본인" on public.interview_plans using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "interview_records: 본인 만들기" on public.interview_records with check ((user_id = (select auth.uid())));
alter policy "interview_records: 본인 읽기" on public.interview_records using ((user_id = (select auth.uid())));
alter policy "interview_records: 본인 지우기" on public.interview_records using ((user_id = (select auth.uid())));
alter policy "interview_reports: 본인 읽기" on public.interview_reports using (((user_id = (select auth.uid())) OR (created_by = (select auth.uid())) OR is_admin()));
alter policy "notice_reads: 본인 전체" on public.notice_reads using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "practice_notes: 본인 전체" on public.practice_notes using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "practice_visits: 본인 고치기" on public.practice_visits using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "practice_visits: 본인 쓰기" on public.practice_visits with check ((user_id = (select auth.uid())));
alter policy "practice_visits: 본인·관리자 읽기" on public.practice_visits using (((user_id = (select auth.uid())) OR is_admin()));
alter policy "prep_state: 본인 전체" on public.prep_state using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "profiles: 본인 고치기" on public.profiles using ((id = (select auth.uid()))) with check ((id = (select auth.uid())));
alter policy "profiles: 본인 만들기" on public.profiles with check (((id = (select auth.uid())) AND (role = 'student'::text) AND (is_admin = false) AND (is_staff = false) AND (scope_depts = '{}'::text[])));
alter policy "profiles: 본인 읽기" on public.profiles using ((id = (select auth.uid())));
alter policy "본인·관리자 읽기" on public.qb_served using (((user_id = (select auth.uid())) OR is_admin()));
alter policy "question_bookmarks: 본인" on public.question_bookmarks using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "real_reviews: 본인" on public.real_reviews using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "staff_notes: 볼 수 있는 학생에게 쓰기" on public.staff_notes with check (((author_id = (select auth.uid())) AND is_school_staff() AND can_see_user(student_id)));
alter policy "staff_notes: 쓴 사람·관리자 지우기" on public.staff_notes using (((author_id = (select auth.uid())) OR is_admin()));
alter policy "study_feedback: 세션 주인 읽기" on public.study_feedback using ((EXISTS ( SELECT 1    FROM study_sessions s   WHERE ((s.id = study_feedback.session_id) AND ((s.user_id = (select auth.uid())) OR can_see_user(s.user_id))))));
alter policy "study_feedback: 세션 주인 지우기" on public.study_feedback using ((EXISTS ( SELECT 1    FROM study_sessions s   WHERE ((s.id = study_feedback.session_id) AND (s.user_id = (select auth.uid()))))));
alter policy "study_sessions: 본인" on public.study_sessions using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "tts_usage: 본인 읽기" on public.tts_usage using ((user_id = (select auth.uid())));
alter policy "user_presence: 본인 고치기" on public.user_presence using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "user_presence: 본인 쓰기" on public.user_presence with check ((user_id = (select auth.uid())));
alter policy "user_presence: 본인 읽기" on public.user_presence using ((user_id = (select auth.uid())));
alter policy "user_resumes: 본인 전체" on public.user_resumes using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));

commit;

-- 확인: unwrapped 0 · wrapped 45 이면 끝 (tests/045_rls_same_rows.sql 로 자세히)
select count(*) filter (where (coalesce(qual,'') || coalesce(with_check,'')) ~ 'auth\.uid\(\)' and (coalesce(qual,'') || coalesce(with_check,'')) !~ 'SELECT auth\.uid\(\) AS uid') unwrapped,
       count(*) filter (where (coalesce(qual,'') || coalesce(with_check,'')) ~ 'SELECT auth\.uid\(\) AS uid') wrapped
  from pg_policies where schemaname = 'public';
