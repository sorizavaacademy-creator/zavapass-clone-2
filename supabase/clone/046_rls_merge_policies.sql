-- 2026-12-07 보안 정책(RLS) 합치기: 같은 표·같은 명령에 정책이 여러 개면 하나로 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- 왜: Supabase 점검(advisors) 'multiple_permissive_policies' 경고 32건(표 25개). 같은 명령에 허용 정책이 여러 개면
--     DB가 행마다 정책을 모두 따져 봄 → 기록이 많아질수록 목록·조회가 느려짐. 하나로 합치면 한 번만 따짐
--     → Supabase 안내: https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies
-- 무엇: 표마다 원래 정책을 지우고, 명령(읽기·쓰기·고치기·지우기)마다 하나씩 다시 만듦.
--       새 정책의 조건 = 원래 정책 조건을 글자 그대로 OR로 이은 것 → 누가 무엇을 보고·쓰고·고치고·지울 수 있는지는 그대로.
--       '전체(ALL)' 정책은 읽기·쓰기·고치기·지우기 네 개로 나눔(ALL과 똑같이 동작). 조건은 DB가 지금 정책에서 직접 만들어 준 글 그대로(줄바꿈만 한 칸으로).
--       한 가지만 다름: interview_records '본인 지우기'는 대상이 public(로그인 안 한 사람 포함)이었는데 authenticated로 합침
--       — 로그인 안 한 사람은 auth.uid()가 비어 있어 원래도 지울 수 있는 행이 0개라 결과는 같음.
--       한 묶음(begin~commit)이라 하나라도 실패하면 아무것도 안 바뀌고, 그사이 정책이 비는 순간도 없음(다른 접속에는 commit 때 한꺼번에 보임).
-- 그대로 두는 정책: 각 표의 다른 정책(예: activity_log 본인 쓰기, profiles 본인 만들기, user_presence 본인 쓰기·고치기 등)은 손대지 않음
-- 되돌리기: 046_rls_merge_policies_rollback.sql (원래 이름·대상·조건 그대로 다시 만듦)
-- 시험(이 파일 안에 있음): 바꾸기 전에 계정마다(관리자·교직원·학생) 25개 표에서 읽을 수 있는 행·고쳐지는 행·지워지는 행 수를 적고,
--       바꾼 뒤 다시 적어 하나라도 다르거나 겹친 정책이 남으면 오류를 내고 전체를 취소함(아무것도 안 바뀜). 고치기·지우기는 해 보고 바로 취소함
--       + scripts/tests/check_sql_046.js — 새 정책 조건이 원래 조건을 하나도 빼거나 더하지 않고 OR로 이은 것인지 글자로 확인(쓰기 포함)
--       + tests/046_rls_same_access.sql — 아무 때나 지금 상태(겹친 정책 수·접근 지문)를 볼 때
-- 실행 기록: 2026-12-07 사용자가 클론2 SQL Editor에서 실행 → 성공(안쪽 확인 통과·저장, 겹친 정책 0·정책 130, Supabase 경고 32→0).
--   그때 Editor가 끝(commit 뒤)에 'ALTER TABLE zv_acc ENABLE ROW LEVEL SECURITY'를 덧붙여, 이미 사라진 시험용 임시 표라 오류 글이 떴음(바뀐 것과 무관).
--   그 뒤 시험 도구를 표 없이 글로 돌려주게 바꿈(정책 문장은 그대로) — 다시 돌릴 일이 생겨도 그 오류는 나지 않음
-- 운영(ZAVAPASS)에는 실행하지 않음. 운영 정책은 다를 수 있어, 옮길 때는 운영 정책에서 같은 방법으로 새로 만들어야 함

begin;

-- (안에서 쓰는 시험 도구 — 이 접속에만 있는 임시 함수. 표는 만들지 않음)
-- 2026-12-07 처음엔 임시 표(zv_acc)에 적었는데, Supabase SQL Editor가 새 표를 보면 스크립트 끝(commit 뒤)에
--   'ALTER TABLE zv_acc ENABLE ROW LEVEL SECURITY'를 덧붙여, 이미 사라진 표라 오류가 났음(046은 그 전에 성공·저장됨) → 표 없이 결과를 글로 돌려줌
-- 계정마다(관리자·교직원·학생) 그 계정으로 로그인한 것처럼 25개 표에서 읽을 수 있는 행·고쳐지는 행·지워지는 행 수를 적어 '지문 · 합계'로 돌려줌
-- 고치기(첫 칸 = 첫 칸, 바뀌는 것 없음)·지우기는 한 번 해 보고 그 자리에서 바로 취소함(안쪽 묶음을 일부러 실패시킴)
create or replace function pg_temp.zv_capture() returns text language plpgsql as $f$
declare u record; t text; c text; n bigint; v_sel text; v_up text; v_del text; who text; acc text[] := '{}'; s_sel bigint := 0; s_up bigint := 0; s_del bigint := 0; e int := 0; nacc int := 0;
  tbls text[] := array['activity_log','ai_coach_usage','ai_usage','answer_notes','answer_retries','answer_rewrites','app_settings','career_inbody',
    'daily_q','debate_practice','feedback','interview_answers','interview_plans','interview_records','notices','practice_notes','prep_state','profiles',
    'question_bookmarks','questions','real_reviews','tts_usage','user_presence','user_resumes','voice_lines'];
begin
  for u in select id, case when is_admin then 'admin' when is_staff then 'staff' else 'student' end r from public.profiles order by id loop
    who := u.r || ':' || left(u.id::text, 8); nacc := nacc + 1;
    perform set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    foreach t in array tbls loop
      execute format('select count(*) from public.%I', t) into n; s_sel := s_sel + n; v_sel := n::text;
      select a.attname into c from pg_attribute a where a.attrelid = ('public.' || t)::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1;
      v_up := null; v_del := null;
      begin
        execute format('update public.%I set %I = %I', t, c, c);
        get diagnostics n = row_count; v_up := n::text;
        raise exception using errcode = 'ZVRB1';
      exception when sqlstate 'ZVRB1' then null; when others then v_up := 'E' || sqlstate;
      end;
      begin
        execute format('delete from public.%I', t);
        get diagnostics n = row_count; v_del := n::text;
        raise exception using errcode = 'ZVRB1';
      exception when sqlstate 'ZVRB1' then null; when others then v_del := 'E' || sqlstate;
      end;
      if v_up ~ '^\d+$' then s_up := s_up + v_up::bigint; else e := e + 1; end if;
      if v_del ~ '^\d+$' then s_del := s_del + v_del::bigint; else e := e + 1; end if;
      acc := acc || (who || '/' || t || '/s=' || v_sel || '/u=' || coalesce(v_up, '-') || '/d=' || coalesce(v_del, '-'));
    end loop;
    execute 'reset role';
  end loop;
  return md5(array_to_string(acc, ',')) || ' · 계정 ' || nacc || ' · 읽기 ' || s_sel || ' · 고치기 ' || s_up || ' · 지우기 ' || s_del || ' · 막힘 ' || e;
end $f$;
create or replace function pg_temp.zv_multi() returns bigint language sql as $f$
  select count(*) from (select p.tablename, c from pg_policies p
      cross join lateral unnest(case when p.cmd = 'ALL' then array['SELECT','INSERT','UPDATE','DELETE'] else array[p.cmd] end) c
     where p.schemaname = 'public' and p.permissive = 'PERMISSIVE' and (p.roles && array['authenticated','public']::name[])
     group by 1, 2 having count(*) > 1) x $f$;

-- 바꾸기 전 시험 결과를 이 묶음 안에서만 쓰는 설정값에 적어 둠
select set_config('zv.before', pg_temp.zv_capture(), true);

-- activity_log: activity_log: 관리자 읽기 · activity_log: 교직원 읽기
drop policy "activity_log: 관리자 읽기" on public.activity_log;
drop policy "activity_log: 교직원 읽기" on public.activity_log;
create policy "activity_log: 읽기 (관리자·교직원)" on public.activity_log as permissive for select to authenticated using ((is_admin()) OR (can_see_user(user_id)));

-- ai_coach_usage: ai_coach_usage: 관리자 읽기 · ai_coach_usage: 본인 읽기
drop policy "ai_coach_usage: 관리자 읽기" on public.ai_coach_usage;
drop policy "ai_coach_usage: 본인 읽기" on public.ai_coach_usage;
create policy "ai_coach_usage: 읽기 (본인·관리자)" on public.ai_coach_usage as permissive for select to authenticated using ((is_admin()) OR ((user_id = ( SELECT auth.uid() AS uid))));

-- ai_usage: ai_usage: 관리자 읽기 · ai_usage: 본인 읽기
drop policy "ai_usage: 관리자 읽기" on public.ai_usage;
drop policy "ai_usage: 본인 읽기" on public.ai_usage;
create policy "ai_usage: 읽기 (본인·관리자)" on public.ai_usage as permissive for select to authenticated using ((is_admin()) OR ((user_id = ( SELECT auth.uid() AS uid))));

-- answer_notes: answer_notes: 교직원 읽기 · answer_notes: 본인
drop policy "answer_notes: 교직원 읽기" on public.answer_notes;
drop policy "answer_notes: 본인" on public.answer_notes;
create policy "answer_notes: 읽기 (본인·교직원)" on public.answer_notes as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "answer_notes: 쓰기 (본인)" on public.answer_notes as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "answer_notes: 고치기 (본인)" on public.answer_notes as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "answer_notes: 지우기 (본인)" on public.answer_notes as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- answer_retries: answer_retries: 교직원 읽기 · answer_retries: 본인
drop policy "answer_retries: 교직원 읽기" on public.answer_retries;
drop policy "answer_retries: 본인" on public.answer_retries;
create policy "answer_retries: 읽기 (본인·교직원)" on public.answer_retries as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "answer_retries: 쓰기 (본인)" on public.answer_retries as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "answer_retries: 고치기 (본인)" on public.answer_retries as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "answer_retries: 지우기 (본인)" on public.answer_retries as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- answer_rewrites: answer_rewrites: 교직원 읽기 · answer_rewrites: 본인
drop policy "answer_rewrites: 교직원 읽기" on public.answer_rewrites;
drop policy "answer_rewrites: 본인" on public.answer_rewrites;
create policy "answer_rewrites: 읽기 (본인·교직원)" on public.answer_rewrites as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "answer_rewrites: 쓰기 (본인)" on public.answer_rewrites as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "answer_rewrites: 고치기 (본인)" on public.answer_rewrites as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "answer_rewrites: 지우기 (본인)" on public.answer_rewrites as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- app_settings: app_settings: 관리자 쓰기 · app_settings: 로그인하면 읽기
drop policy "app_settings: 관리자 쓰기" on public.app_settings;
drop policy "app_settings: 로그인하면 읽기" on public.app_settings;
create policy "app_settings: 읽기 (로그인·관리자)" on public.app_settings as permissive for select to authenticated using ((is_admin()) OR (true));
create policy "app_settings: 쓰기 (관리자)" on public.app_settings as permissive for insert to authenticated with check (is_admin());
create policy "app_settings: 고치기 (관리자)" on public.app_settings as permissive for update to authenticated using (is_admin()) with check (is_admin());
create policy "app_settings: 지우기 (관리자)" on public.app_settings as permissive for delete to authenticated using (is_admin());

-- career_inbody: career_inbody: 교직원 읽기 · career_inbody: 본인 전체
drop policy "career_inbody: 교직원 읽기" on public.career_inbody;
drop policy "career_inbody: 본인 전체" on public.career_inbody;
create policy "career_inbody: 읽기 (본인·교직원)" on public.career_inbody as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "career_inbody: 쓰기 (본인)" on public.career_inbody as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "career_inbody: 고치기 (본인)" on public.career_inbody as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "career_inbody: 지우기 (본인)" on public.career_inbody as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- daily_q: daily_q: 교직원 읽기 · daily_q: 본인
drop policy "daily_q: 교직원 읽기" on public.daily_q;
drop policy "daily_q: 본인" on public.daily_q;
create policy "daily_q: 읽기 (본인·교직원)" on public.daily_q as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "daily_q: 쓰기 (본인)" on public.daily_q as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "daily_q: 고치기 (본인)" on public.daily_q as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "daily_q: 지우기 (본인)" on public.daily_q as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- debate_practice: debate_practice: 교직원 읽기 · 본인·관리자 읽기
drop policy "debate_practice: 교직원 읽기" on public.debate_practice;
drop policy "본인·관리자 읽기" on public.debate_practice;
create policy "debate_practice: 읽기 (본인·관리자·교직원)" on public.debate_practice as permissive for select to authenticated using ((can_see_user(user_id)) OR (((user_id = ( SELECT auth.uid() AS uid)) OR is_admin())));

-- feedback: feedback: 관리자 전체 · feedback: 교직원 읽기 · feedback: 본인 쓰기 · feedback: 본인 읽기
drop policy "feedback: 관리자 전체" on public.feedback;
drop policy "feedback: 교직원 읽기" on public.feedback;
drop policy "feedback: 본인 쓰기" on public.feedback;
drop policy "feedback: 본인 읽기" on public.feedback;
create policy "feedback: 읽기 (본인·관리자·교직원)" on public.feedback as permissive for select to authenticated using ((is_admin()) OR (is_manager()) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "feedback: 쓰기 (본인·관리자)" on public.feedback as permissive for insert to authenticated with check ((is_admin()) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "feedback: 고치기 (관리자)" on public.feedback as permissive for update to authenticated using (is_admin()) with check (is_admin());
create policy "feedback: 지우기 (관리자)" on public.feedback as permissive for delete to authenticated using (is_admin());

-- interview_answers: interview_answers: 관리자 읽기·고치기 · interview_answers: 교직원 읽기 · interview_answers: 본인 기록에 넣기 · interview_answers: 본인 읽기
drop policy "interview_answers: 관리자 읽기·고치기" on public.interview_answers;
drop policy "interview_answers: 교직원 읽기" on public.interview_answers;
drop policy "interview_answers: 본인 기록에 넣기" on public.interview_answers;
drop policy "interview_answers: 본인 읽기" on public.interview_answers;
create policy "interview_answers: 읽기 (본인·관리자·교직원)" on public.interview_answers as permissive for select to authenticated using ((is_admin()) OR ((EXISTS ( SELECT 1 FROM interview_records r WHERE ((r.id = interview_answers.record_id) AND can_see_user(r.user_id))))) OR ((EXISTS ( SELECT 1 FROM interview_records r WHERE ((r.id = interview_answers.record_id) AND (r.user_id = ( SELECT auth.uid() AS uid)))))));
create policy "interview_answers: 쓰기 (본인·관리자)" on public.interview_answers as permissive for insert to authenticated with check ((is_admin()) OR ((EXISTS ( SELECT 1 FROM interview_records r WHERE ((r.id = interview_answers.record_id) AND (r.user_id = ( SELECT auth.uid() AS uid)))))));
create policy "interview_answers: 고치기 (관리자)" on public.interview_answers as permissive for update to authenticated using (is_admin()) with check (is_admin());
create policy "interview_answers: 지우기 (관리자)" on public.interview_answers as permissive for delete to authenticated using (is_admin());

-- interview_plans: interview_plans: 교직원 읽기 · interview_plans: 본인
drop policy "interview_plans: 교직원 읽기" on public.interview_plans;
drop policy "interview_plans: 본인" on public.interview_plans;
create policy "interview_plans: 읽기 (본인·교직원)" on public.interview_plans as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "interview_plans: 쓰기 (본인)" on public.interview_plans as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "interview_plans: 고치기 (본인)" on public.interview_plans as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "interview_plans: 지우기 (본인)" on public.interview_plans as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- interview_records: interview_records: 관리자 읽기 · interview_records: 관리자 지우기 · interview_records: 교직원 읽기 · interview_records: 본인 읽기 · interview_records: 본인 지우기
drop policy "interview_records: 관리자 읽기" on public.interview_records;
drop policy "interview_records: 관리자 지우기" on public.interview_records;
drop policy "interview_records: 교직원 읽기" on public.interview_records;
drop policy "interview_records: 본인 읽기" on public.interview_records;
drop policy "interview_records: 본인 지우기" on public.interview_records;
create policy "interview_records: 읽기 (본인·관리자·교직원)" on public.interview_records as permissive for select to authenticated using ((is_admin()) OR (can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "interview_records: 지우기 (본인·관리자)" on public.interview_records as permissive for delete to authenticated using ((is_admin()) OR ((user_id = ( SELECT auth.uid() AS uid))));

-- notices: notices: 관리자 쓰기 · notices: 교직원 쓰기 · notices: 로그인하면 읽기
drop policy "notices: 관리자 쓰기" on public.notices;
drop policy "notices: 교직원 쓰기" on public.notices;
drop policy "notices: 로그인하면 읽기" on public.notices;
create policy "notices: 읽기 (로그인·관리자·교직원)" on public.notices as permissive for select to authenticated using ((is_admin()) OR (is_manager()) OR (true));
create policy "notices: 쓰기 (관리자·교직원)" on public.notices as permissive for insert to authenticated with check ((is_admin()) OR (is_manager()));
create policy "notices: 고치기 (관리자·교직원)" on public.notices as permissive for update to authenticated using ((is_admin()) OR (is_manager())) with check ((is_admin()) OR (is_manager()));
create policy "notices: 지우기 (관리자·교직원)" on public.notices as permissive for delete to authenticated using ((is_admin()) OR (is_manager()));

-- practice_notes: practice_notes: 관리자 읽기 · practice_notes: 본인 전체
drop policy "practice_notes: 관리자 읽기" on public.practice_notes;
drop policy "practice_notes: 본인 전체" on public.practice_notes;
create policy "practice_notes: 읽기 (본인·관리자)" on public.practice_notes as permissive for select to authenticated using ((is_admin()) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "practice_notes: 쓰기 (본인)" on public.practice_notes as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "practice_notes: 고치기 (본인)" on public.practice_notes as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "practice_notes: 지우기 (본인)" on public.practice_notes as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- prep_state: prep_state: 관리자 읽기 · prep_state: 교직원 읽기 · prep_state: 본인 전체
drop policy "prep_state: 관리자 읽기" on public.prep_state;
drop policy "prep_state: 교직원 읽기" on public.prep_state;
drop policy "prep_state: 본인 전체" on public.prep_state;
create policy "prep_state: 읽기 (본인·관리자·교직원)" on public.prep_state as permissive for select to authenticated using ((is_admin()) OR (can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "prep_state: 쓰기 (본인)" on public.prep_state as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "prep_state: 고치기 (본인)" on public.prep_state as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "prep_state: 지우기 (본인)" on public.prep_state as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- profiles: profiles: 관리자 고치기 · profiles: 관리자 읽기 · profiles: 교직원 읽기 · profiles: 본인 고치기 · profiles: 본인 읽기
drop policy "profiles: 관리자 고치기" on public.profiles;
drop policy "profiles: 관리자 읽기" on public.profiles;
drop policy "profiles: 교직원 읽기" on public.profiles;
drop policy "profiles: 본인 고치기" on public.profiles;
drop policy "profiles: 본인 읽기" on public.profiles;
create policy "profiles: 읽기 (본인·관리자·교직원)" on public.profiles as permissive for select to authenticated using ((is_admin()) OR (can_see_user(id)) OR ((id = ( SELECT auth.uid() AS uid))));
create policy "profiles: 고치기 (본인·관리자)" on public.profiles as permissive for update to authenticated using ((is_admin()) OR ((id = ( SELECT auth.uid() AS uid)))) with check ((is_admin()) OR ((id = ( SELECT auth.uid() AS uid))));

-- question_bookmarks: question_bookmarks: 교직원 읽기 · question_bookmarks: 본인
drop policy "question_bookmarks: 교직원 읽기" on public.question_bookmarks;
drop policy "question_bookmarks: 본인" on public.question_bookmarks;
create policy "question_bookmarks: 읽기 (본인·교직원)" on public.question_bookmarks as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "question_bookmarks: 쓰기 (본인)" on public.question_bookmarks as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "question_bookmarks: 고치기 (본인)" on public.question_bookmarks as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "question_bookmarks: 지우기 (본인)" on public.question_bookmarks as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- questions: questions: 관리자 쓰기 · questions: 로그인하면 읽기
drop policy "questions: 관리자 쓰기" on public.questions;
drop policy "questions: 로그인하면 읽기" on public.questions;
create policy "questions: 읽기 (로그인·켜진 것·관리자)" on public.questions as permissive for select to authenticated using ((is_admin()) OR ((is_active OR is_admin())));
create policy "questions: 쓰기 (관리자)" on public.questions as permissive for insert to authenticated with check (is_admin());
create policy "questions: 고치기 (관리자)" on public.questions as permissive for update to authenticated using (is_admin()) with check (is_admin());
create policy "questions: 지우기 (관리자)" on public.questions as permissive for delete to authenticated using (is_admin());

-- real_reviews: real_reviews: 교직원 읽기 · real_reviews: 본인
drop policy "real_reviews: 교직원 읽기" on public.real_reviews;
drop policy "real_reviews: 본인" on public.real_reviews;
create policy "real_reviews: 읽기 (본인·교직원)" on public.real_reviews as permissive for select to authenticated using ((can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "real_reviews: 쓰기 (본인)" on public.real_reviews as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "real_reviews: 고치기 (본인)" on public.real_reviews as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "real_reviews: 지우기 (본인)" on public.real_reviews as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- tts_usage: tts_usage: 관리자 읽기 · tts_usage: 본인 읽기
drop policy "tts_usage: 관리자 읽기" on public.tts_usage;
drop policy "tts_usage: 본인 읽기" on public.tts_usage;
create policy "tts_usage: 읽기 (본인·관리자)" on public.tts_usage as permissive for select to authenticated using ((is_admin()) OR ((user_id = ( SELECT auth.uid() AS uid))));

-- user_presence: user_presence: 관리자 읽기 · user_presence: 교직원 읽기 · user_presence: 본인 읽기
drop policy "user_presence: 관리자 읽기" on public.user_presence;
drop policy "user_presence: 교직원 읽기" on public.user_presence;
drop policy "user_presence: 본인 읽기" on public.user_presence;
create policy "user_presence: 읽기 (본인·관리자·교직원)" on public.user_presence as permissive for select to authenticated using ((is_admin()) OR (can_see_user(user_id)) OR ((user_id = ( SELECT auth.uid() AS uid))));

-- user_resumes: user_resumes: 관리자 읽기 · user_resumes: 교직원 읽기 (학생 동의) · user_resumes: 본인 전체
drop policy "user_resumes: 관리자 읽기" on public.user_resumes;
drop policy "user_resumes: 교직원 읽기 (학생 동의)" on public.user_resumes;
drop policy "user_resumes: 본인 전체" on public.user_resumes;
create policy "user_resumes: 읽기 (본인·관리자·교직원)" on public.user_resumes as permissive for select to authenticated using ((is_admin()) OR ((share_staff AND is_school_staff() AND can_see_user(user_id))) OR ((user_id = ( SELECT auth.uid() AS uid))));
create policy "user_resumes: 쓰기 (본인)" on public.user_resumes as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "user_resumes: 고치기 (본인)" on public.user_resumes as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "user_resumes: 지우기 (본인)" on public.user_resumes as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- voice_lines: voice_lines: 관리자 쓰기 · voice_lines: 로그인하면 읽기
drop policy "voice_lines: 관리자 쓰기" on public.voice_lines;
drop policy "voice_lines: 로그인하면 읽기" on public.voice_lines;
create policy "voice_lines: 읽기 (로그인·켜진 것·관리자)" on public.voice_lines as permissive for select to authenticated using ((is_admin()) OR ((is_active OR is_admin())));
create policy "voice_lines: 쓰기 (관리자)" on public.voice_lines as permissive for insert to authenticated with check (is_admin());
create policy "voice_lines: 고치기 (관리자)" on public.voice_lines as permissive for update to authenticated using (is_admin()) with check (is_admin());
create policy "voice_lines: 지우기 (관리자)" on public.voice_lines as permissive for delete to authenticated using (is_admin());

-- 스스로 확인: 바꾸기 전·뒤 계정마다 읽기·고치기·지우기 결과가 하나라도 다르면, 또는 겹친 정책이 0곳이 아니면 오류를 내고 전체를 취소함(아무것도 안 바뀜)
do $$ declare b text := current_setting('zv.before', true); a text := pg_temp.zv_capture(); begin
  if coalesce(b, '') = '' then raise exception '바꾸기 전 시험 결과가 없음 — 전체 취소함'; end if;
  if a is distinct from b then raise exception '계정마다 읽기·고치기·지우기 결과가 달라짐 (전 % / 뒤 %) — 전체 취소함', b, a; end if;
  if pg_temp.zv_multi() <> 0 then raise exception '겹친 정책 %곳 (0이어야 함) — 전체 취소함', pg_temp.zv_multi(); end if;
  raise notice '같음: %', a;
end $$;

commit;

-- 확인: multi 0 · policies 130 이면 끝 (위에서 오류가 났다면 아무것도 바뀌지 않음)
select (select count(*) from (select p.tablename, c from pg_policies p
          cross join lateral unnest(case when p.cmd = 'ALL' then array['SELECT','INSERT','UPDATE','DELETE'] else array[p.cmd] end) c
         where p.schemaname = 'public' and p.permissive = 'PERMISSIVE' and (p.roles && array['authenticated','public']::name[])
         group by 1, 2 having count(*) > 1) x) multi,
       (select count(*) from pg_policies where schemaname = 'public') policies;
