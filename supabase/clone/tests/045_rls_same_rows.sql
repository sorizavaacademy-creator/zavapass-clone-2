-- 045 정책 성능 정리 시험 (읽기 전용 · 클론2 ZAVAPASS-clone-2에서만 · 끝에 rollback이라 아무것도 남지 않음)
-- 045_rls_initplan.sql 실행 **전과 뒤에** 한 번씩 돌려 결과를 견줌
--   [1] 정책 모양: auth.uid() 쓰는 곳 수, 감싼 것을 다시 풀었을 때 원래 정책과 지문(md5)이 같은지
--       실행 전 → unwrapped 45 · wrapped 0 · same_as_before true
--       실행 뒤 → unwrapped 0 · wrapped 45 · same_as_before true   (감싼 것 말고 바뀐 것이 없다는 뜻)
--   [2] 계정마다(관리자·학생) 30개 표에서 보이는 행 수 → 실행 전·뒤 지문(seen_md5)이 같아야 함
begin;

create temp table zv_seen(who text, tbl text, n bigint) on commit drop;
grant all on zv_seen to authenticated;

-- [2] 계정마다 그 계정으로 로그인한 것처럼(authenticated + jwt sub) 보이는 행 수
do $$
declare u record; t text;
  tbls text[] := array['active_sessions','activity_log','ai_coach_usage','ai_usage','answer_notes','answer_retries','answer_rewrites','approval_requests',
    'career_inbody','daily_q','debate_practice','feedback','interview_answers','interview_plans','interview_records','interview_reports','notice_reads',
    'practice_notes','practice_visits','prep_state','profiles','qb_served','question_bookmarks','real_reviews','staff_notes','study_feedback',
    'study_sessions','tts_usage','user_presence','user_resumes'];
begin
  for u in select id, case when is_admin then 'admin' when is_staff then 'staff' else 'student' end r from public.profiles order by id loop
    perform set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    foreach t in array tbls loop
      execute format('insert into zv_seen select %L, %L, count(*) from public.%I', u.r || ':' || left(u.id::text, 8), t, t);
    end loop;
    execute 'reset role';
  end loop;
end $$;

with pol as (select tablename t, policyname n, qual q, with_check w from pg_policies where schemaname = 'public'),
-- [1] 감싼 (SELECT auth.uid() AS uid)를 다시 auth.uid()로 풀어 원래 모양으로 만든 뒤 지문
back as (select t, n, format('alter policy %I on public.%I', n, t)
    || coalesce(' using (' || regexp_replace(q, '\( SELECT auth\.uid\(\) AS uid\)', 'auth.uid()', 'g') || ')', '')
    || coalesce(' with check (' || regexp_replace(w, '\( SELECT auth\.uid\(\) AS uid\)', 'auth.uid()', 'g') || ')', '') || ';' s
  from pol where (coalesce(q, '') || coalesce(w, '')) ~ 'auth\.uid\(\)')
select
  (select count(*) from pol) policies,
  (select count(*) from pol where (coalesce(q, '') || coalesce(w, '')) ~ 'auth\.uid\(\)' and (coalesce(q, '') || coalesce(w, '')) !~ 'SELECT auth\.uid\(\) AS uid') unwrapped,
  (select count(*) from pol where (coalesce(q, '') || coalesce(w, '')) ~ 'SELECT auth\.uid\(\) AS uid') wrapped,
  (select md5(string_agg(replace(s, E'\n', ' '), E'\n' order by t, n)) from back) = 'bb430233b4b88c0c0b7f769375858a65' same_as_before,
  (select count(distinct who) from zv_seen) accounts,
  (select sum(n) from zv_seen) seen_rows,
  (select md5(string_agg(who || '/' || tbl || '=' || n, ',' order by who, tbl)) from zv_seen) seen_md5,
  (select string_agg(who || ' ' || s, ' | ' order by who) from (select who, sum(n)::text s from zv_seen group by who) x) per_account;

rollback;
