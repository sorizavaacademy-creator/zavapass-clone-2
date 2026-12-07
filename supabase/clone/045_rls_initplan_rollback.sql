-- 2026-12-07 045_rls_initplan.sql 되돌리기 (클론2에만): (select auth.uid())를 원래 auth.uid()로
-- 045를 실행하기 전 클론2 정책 그대로(DB가 만들어 준 글, 지문 bb430233…으로 확인). 한 묶음이라 하나라도 실패하면 아무것도 안 바뀜

begin;

alter policy "active_sessions: 본인·관리자 읽기" on public.active_sessions using (((user_id = auth.uid()) OR is_admin()));
alter policy "activity_log: 본인 쓰기" on public.activity_log with check ((user_id = auth.uid()));
alter policy "ai_coach_usage: 본인 읽기" on public.ai_coach_usage using ((user_id = auth.uid()));
alter policy "ai_usage: 본인 읽기" on public.ai_usage using ((user_id = auth.uid()));
alter policy "answer_notes: 본인" on public.answer_notes using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "answer_retries: 본인" on public.answer_retries using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "answer_rewrites: 본인" on public.answer_rewrites using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "approval_requests: 본인" on public.approval_requests using (((user_id = auth.uid()) OR is_admin()));
alter policy "approval_requests: 본인 신청" on public.approval_requests with check ((user_id = auth.uid()));
alter policy "career_inbody: 본인 전체" on public.career_inbody using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "daily_q: 본인" on public.daily_q using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "본인 쓰기" on public.debate_practice with check ((user_id = auth.uid()));
alter policy "본인 지우기" on public.debate_practice using ((user_id = auth.uid()));
alter policy "본인·관리자 읽기" on public.debate_practice using (((user_id = auth.uid()) OR is_admin()));
alter policy "feedback: 본인 쓰기" on public.feedback with check ((user_id = auth.uid()));
alter policy "feedback: 본인 읽기" on public.feedback using ((user_id = auth.uid()));
alter policy "interview_answers: 본인 기록에 넣기" on public.interview_answers with check ((EXISTS ( SELECT 1    FROM interview_records r   WHERE ((r.id = interview_answers.record_id) AND (r.user_id = auth.uid())))));
alter policy "interview_answers: 본인 읽기" on public.interview_answers using ((EXISTS ( SELECT 1    FROM interview_records r   WHERE ((r.id = interview_answers.record_id) AND (r.user_id = auth.uid())))));
alter policy "interview_plans: 본인" on public.interview_plans using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "interview_records: 본인 만들기" on public.interview_records with check ((user_id = auth.uid()));
alter policy "interview_records: 본인 읽기" on public.interview_records using ((user_id = auth.uid()));
alter policy "interview_records: 본인 지우기" on public.interview_records using ((user_id = auth.uid()));
alter policy "interview_reports: 본인 읽기" on public.interview_reports using (((user_id = auth.uid()) OR (created_by = auth.uid()) OR is_admin()));
alter policy "notice_reads: 본인 전체" on public.notice_reads using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "practice_notes: 본인 전체" on public.practice_notes using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "practice_visits: 본인 고치기" on public.practice_visits using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "practice_visits: 본인 쓰기" on public.practice_visits with check ((user_id = auth.uid()));
alter policy "practice_visits: 본인·관리자 읽기" on public.practice_visits using (((user_id = auth.uid()) OR is_admin()));
alter policy "prep_state: 본인 전체" on public.prep_state using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "profiles: 본인 고치기" on public.profiles using ((id = auth.uid())) with check ((id = auth.uid()));
alter policy "profiles: 본인 만들기" on public.profiles with check (((id = auth.uid()) AND (role = 'student'::text) AND (is_admin = false) AND (is_staff = false) AND (scope_depts = '{}'::text[])));
alter policy "profiles: 본인 읽기" on public.profiles using ((id = auth.uid()));
alter policy "본인·관리자 읽기" on public.qb_served using (((user_id = auth.uid()) OR is_admin()));
alter policy "question_bookmarks: 본인" on public.question_bookmarks using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "real_reviews: 본인" on public.real_reviews using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "staff_notes: 볼 수 있는 학생에게 쓰기" on public.staff_notes with check (((author_id = auth.uid()) AND is_school_staff() AND can_see_user(student_id)));
alter policy "staff_notes: 쓴 사람·관리자 지우기" on public.staff_notes using (((author_id = auth.uid()) OR is_admin()));
alter policy "study_feedback: 세션 주인 읽기" on public.study_feedback using ((EXISTS ( SELECT 1    FROM study_sessions s   WHERE ((s.id = study_feedback.session_id) AND ((s.user_id = auth.uid()) OR can_see_user(s.user_id))))));
alter policy "study_feedback: 세션 주인 지우기" on public.study_feedback using ((EXISTS ( SELECT 1    FROM study_sessions s   WHERE ((s.id = study_feedback.session_id) AND (s.user_id = auth.uid())))));
alter policy "study_sessions: 본인" on public.study_sessions using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "tts_usage: 본인 읽기" on public.tts_usage using ((user_id = auth.uid()));
alter policy "user_presence: 본인 고치기" on public.user_presence using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
alter policy "user_presence: 본인 쓰기" on public.user_presence with check ((user_id = auth.uid()));
alter policy "user_presence: 본인 읽기" on public.user_presence using ((user_id = auth.uid()));
alter policy "user_resumes: 본인 전체" on public.user_resumes using ((user_id = auth.uid())) with check ((user_id = auth.uid()));

commit;

-- 확인: unwrapped 45 · wrapped 0 이면 되돌아감
select count(*) filter (where (coalesce(qual,'') || coalesce(with_check,'')) ~ 'auth\.uid\(\)' and (coalesce(qual,'') || coalesce(with_check,'')) !~ 'SELECT auth\.uid\(\) AS uid') unwrapped,
       count(*) filter (where (coalesce(qual,'') || coalesce(with_check,'')) ~ 'SELECT auth\.uid\(\) AS uid') wrapped
  from pg_policies where schemaname = 'public';
