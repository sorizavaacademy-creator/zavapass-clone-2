-- 2026-12-07 046_rls_merge_policies.sql 되돌리기 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- 046이 만든 합친 정책을 지우고, 실행 전 정책 64개를 원래 이름·명령·대상·조건 그대로 다시 만듦
-- 조건 글은 046 실행 전 클론2 pg_policies에서 그대로 옮긴 것(줄바꿈만 한 칸으로). 한 묶음(begin~commit)
-- 046과 같은 시험을 안에 품고 있음: 되돌리기 전·뒤 계정마다 읽기·고치기·지우기 결과가 같고 겹친 정책이 32곳이 아니면 전체 취소
-- 운영(ZAVAPASS)에는 실행하지 않음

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

-- activity_log
drop policy "activity_log: 읽기 (관리자·교직원)" on public.activity_log;
create policy "activity_log: 관리자 읽기" on public.activity_log as permissive for select to authenticated using (is_admin());
create policy "activity_log: 교직원 읽기" on public.activity_log as permissive for select to authenticated using (can_see_user(user_id));

-- ai_coach_usage
drop policy "ai_coach_usage: 읽기 (본인·관리자)" on public.ai_coach_usage;
create policy "ai_coach_usage: 관리자 읽기" on public.ai_coach_usage as permissive for select to authenticated using (is_admin());
create policy "ai_coach_usage: 본인 읽기" on public.ai_coach_usage as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- ai_usage
drop policy "ai_usage: 읽기 (본인·관리자)" on public.ai_usage;
create policy "ai_usage: 관리자 읽기" on public.ai_usage as permissive for select to authenticated using (is_admin());
create policy "ai_usage: 본인 읽기" on public.ai_usage as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- answer_notes
drop policy "answer_notes: 읽기 (본인·교직원)" on public.answer_notes;
drop policy "answer_notes: 쓰기 (본인)" on public.answer_notes;
drop policy "answer_notes: 고치기 (본인)" on public.answer_notes;
drop policy "answer_notes: 지우기 (본인)" on public.answer_notes;
create policy "answer_notes: 교직원 읽기" on public.answer_notes as permissive for select to authenticated using (can_see_user(user_id));
create policy "answer_notes: 본인" on public.answer_notes as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- answer_retries
drop policy "answer_retries: 읽기 (본인·교직원)" on public.answer_retries;
drop policy "answer_retries: 쓰기 (본인)" on public.answer_retries;
drop policy "answer_retries: 고치기 (본인)" on public.answer_retries;
drop policy "answer_retries: 지우기 (본인)" on public.answer_retries;
create policy "answer_retries: 교직원 읽기" on public.answer_retries as permissive for select to authenticated using (can_see_user(user_id));
create policy "answer_retries: 본인" on public.answer_retries as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- answer_rewrites
drop policy "answer_rewrites: 읽기 (본인·교직원)" on public.answer_rewrites;
drop policy "answer_rewrites: 쓰기 (본인)" on public.answer_rewrites;
drop policy "answer_rewrites: 고치기 (본인)" on public.answer_rewrites;
drop policy "answer_rewrites: 지우기 (본인)" on public.answer_rewrites;
create policy "answer_rewrites: 교직원 읽기" on public.answer_rewrites as permissive for select to authenticated using (can_see_user(user_id));
create policy "answer_rewrites: 본인" on public.answer_rewrites as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- app_settings
drop policy "app_settings: 읽기 (로그인·관리자)" on public.app_settings;
drop policy "app_settings: 쓰기 (관리자)" on public.app_settings;
drop policy "app_settings: 고치기 (관리자)" on public.app_settings;
drop policy "app_settings: 지우기 (관리자)" on public.app_settings;
create policy "app_settings: 관리자 쓰기" on public.app_settings as permissive for all to authenticated using (is_admin()) with check (is_admin());
create policy "app_settings: 로그인하면 읽기" on public.app_settings as permissive for select to authenticated using (true);

-- career_inbody
drop policy "career_inbody: 읽기 (본인·교직원)" on public.career_inbody;
drop policy "career_inbody: 쓰기 (본인)" on public.career_inbody;
drop policy "career_inbody: 고치기 (본인)" on public.career_inbody;
drop policy "career_inbody: 지우기 (본인)" on public.career_inbody;
create policy "career_inbody: 교직원 읽기" on public.career_inbody as permissive for select to authenticated using (can_see_user(user_id));
create policy "career_inbody: 본인 전체" on public.career_inbody as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- daily_q
drop policy "daily_q: 읽기 (본인·교직원)" on public.daily_q;
drop policy "daily_q: 쓰기 (본인)" on public.daily_q;
drop policy "daily_q: 고치기 (본인)" on public.daily_q;
drop policy "daily_q: 지우기 (본인)" on public.daily_q;
create policy "daily_q: 교직원 읽기" on public.daily_q as permissive for select to authenticated using (can_see_user(user_id));
create policy "daily_q: 본인" on public.daily_q as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- debate_practice
drop policy "debate_practice: 읽기 (본인·관리자·교직원)" on public.debate_practice;
create policy "debate_practice: 교직원 읽기" on public.debate_practice as permissive for select to authenticated using (can_see_user(user_id));
create policy "본인·관리자 읽기" on public.debate_practice as permissive for select to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()));

-- feedback
drop policy "feedback: 읽기 (본인·관리자·교직원)" on public.feedback;
drop policy "feedback: 쓰기 (본인·관리자)" on public.feedback;
drop policy "feedback: 고치기 (관리자)" on public.feedback;
drop policy "feedback: 지우기 (관리자)" on public.feedback;
create policy "feedback: 관리자 전체" on public.feedback as permissive for all to authenticated using (is_admin()) with check (is_admin());
create policy "feedback: 교직원 읽기" on public.feedback as permissive for select to authenticated using (is_manager());
create policy "feedback: 본인 쓰기" on public.feedback as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "feedback: 본인 읽기" on public.feedback as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- interview_answers
drop policy "interview_answers: 읽기 (본인·관리자·교직원)" on public.interview_answers;
drop policy "interview_answers: 쓰기 (본인·관리자)" on public.interview_answers;
drop policy "interview_answers: 고치기 (관리자)" on public.interview_answers;
drop policy "interview_answers: 지우기 (관리자)" on public.interview_answers;
create policy "interview_answers: 관리자 읽기·고치기" on public.interview_answers as permissive for all to authenticated using (is_admin()) with check (is_admin());
create policy "interview_answers: 교직원 읽기" on public.interview_answers as permissive for select to authenticated using ((EXISTS ( SELECT 1 FROM interview_records r WHERE ((r.id = interview_answers.record_id) AND can_see_user(r.user_id)))));
create policy "interview_answers: 본인 기록에 넣기" on public.interview_answers as permissive for insert to authenticated with check ((EXISTS ( SELECT 1 FROM interview_records r WHERE ((r.id = interview_answers.record_id) AND (r.user_id = ( SELECT auth.uid() AS uid))))));
create policy "interview_answers: 본인 읽기" on public.interview_answers as permissive for select to authenticated using ((EXISTS ( SELECT 1 FROM interview_records r WHERE ((r.id = interview_answers.record_id) AND (r.user_id = ( SELECT auth.uid() AS uid))))));

-- interview_plans
drop policy "interview_plans: 읽기 (본인·교직원)" on public.interview_plans;
drop policy "interview_plans: 쓰기 (본인)" on public.interview_plans;
drop policy "interview_plans: 고치기 (본인)" on public.interview_plans;
drop policy "interview_plans: 지우기 (본인)" on public.interview_plans;
create policy "interview_plans: 교직원 읽기" on public.interview_plans as permissive for select to authenticated using (can_see_user(user_id));
create policy "interview_plans: 본인" on public.interview_plans as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- interview_records
drop policy "interview_records: 읽기 (본인·관리자·교직원)" on public.interview_records;
drop policy "interview_records: 지우기 (본인·관리자)" on public.interview_records;
create policy "interview_records: 관리자 읽기" on public.interview_records as permissive for select to authenticated using (is_admin());
create policy "interview_records: 관리자 지우기" on public.interview_records as permissive for delete to authenticated using (is_admin());
create policy "interview_records: 교직원 읽기" on public.interview_records as permissive for select to authenticated using (can_see_user(user_id));
create policy "interview_records: 본인 읽기" on public.interview_records as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "interview_records: 본인 지우기" on public.interview_records as permissive for delete to public using ((user_id = ( SELECT auth.uid() AS uid)));

-- notices
drop policy "notices: 읽기 (로그인·관리자·교직원)" on public.notices;
drop policy "notices: 쓰기 (관리자·교직원)" on public.notices;
drop policy "notices: 고치기 (관리자·교직원)" on public.notices;
drop policy "notices: 지우기 (관리자·교직원)" on public.notices;
create policy "notices: 관리자 쓰기" on public.notices as permissive for all to authenticated using (is_admin()) with check (is_admin());
create policy "notices: 교직원 쓰기" on public.notices as permissive for all to authenticated using (is_manager()) with check (is_manager());
create policy "notices: 로그인하면 읽기" on public.notices as permissive for select to authenticated using (true);

-- practice_notes
drop policy "practice_notes: 읽기 (본인·관리자)" on public.practice_notes;
drop policy "practice_notes: 쓰기 (본인)" on public.practice_notes;
drop policy "practice_notes: 고치기 (본인)" on public.practice_notes;
drop policy "practice_notes: 지우기 (본인)" on public.practice_notes;
create policy "practice_notes: 관리자 읽기" on public.practice_notes as permissive for select to authenticated using (is_admin());
create policy "practice_notes: 본인 전체" on public.practice_notes as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- prep_state
drop policy "prep_state: 읽기 (본인·관리자·교직원)" on public.prep_state;
drop policy "prep_state: 쓰기 (본인)" on public.prep_state;
drop policy "prep_state: 고치기 (본인)" on public.prep_state;
drop policy "prep_state: 지우기 (본인)" on public.prep_state;
create policy "prep_state: 관리자 읽기" on public.prep_state as permissive for select to authenticated using (is_admin());
create policy "prep_state: 교직원 읽기" on public.prep_state as permissive for select to authenticated using (can_see_user(user_id));
create policy "prep_state: 본인 전체" on public.prep_state as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- profiles
drop policy "profiles: 읽기 (본인·관리자·교직원)" on public.profiles;
drop policy "profiles: 고치기 (본인·관리자)" on public.profiles;
create policy "profiles: 관리자 고치기" on public.profiles as permissive for update to authenticated using (is_admin()) with check (is_admin());
create policy "profiles: 관리자 읽기" on public.profiles as permissive for select to authenticated using (is_admin());
create policy "profiles: 교직원 읽기" on public.profiles as permissive for select to authenticated using (can_see_user(id));
create policy "profiles: 본인 고치기" on public.profiles as permissive for update to authenticated using ((id = ( SELECT auth.uid() AS uid))) with check ((id = ( SELECT auth.uid() AS uid)));
create policy "profiles: 본인 읽기" on public.profiles as permissive for select to authenticated using ((id = ( SELECT auth.uid() AS uid)));

-- question_bookmarks
drop policy "question_bookmarks: 읽기 (본인·교직원)" on public.question_bookmarks;
drop policy "question_bookmarks: 쓰기 (본인)" on public.question_bookmarks;
drop policy "question_bookmarks: 고치기 (본인)" on public.question_bookmarks;
drop policy "question_bookmarks: 지우기 (본인)" on public.question_bookmarks;
create policy "question_bookmarks: 교직원 읽기" on public.question_bookmarks as permissive for select to authenticated using (can_see_user(user_id));
create policy "question_bookmarks: 본인" on public.question_bookmarks as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- questions
drop policy "questions: 읽기 (로그인·켜진 것·관리자)" on public.questions;
drop policy "questions: 쓰기 (관리자)" on public.questions;
drop policy "questions: 고치기 (관리자)" on public.questions;
drop policy "questions: 지우기 (관리자)" on public.questions;
create policy "questions: 관리자 쓰기" on public.questions as permissive for all to authenticated using (is_admin()) with check (is_admin());
create policy "questions: 로그인하면 읽기" on public.questions as permissive for select to authenticated using ((is_active OR is_admin()));

-- real_reviews
drop policy "real_reviews: 읽기 (본인·교직원)" on public.real_reviews;
drop policy "real_reviews: 쓰기 (본인)" on public.real_reviews;
drop policy "real_reviews: 고치기 (본인)" on public.real_reviews;
drop policy "real_reviews: 지우기 (본인)" on public.real_reviews;
create policy "real_reviews: 교직원 읽기" on public.real_reviews as permissive for select to authenticated using (can_see_user(user_id));
create policy "real_reviews: 본인" on public.real_reviews as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- tts_usage
drop policy "tts_usage: 읽기 (본인·관리자)" on public.tts_usage;
create policy "tts_usage: 관리자 읽기" on public.tts_usage as permissive for select to authenticated using (is_admin());
create policy "tts_usage: 본인 읽기" on public.tts_usage as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- user_presence
drop policy "user_presence: 읽기 (본인·관리자·교직원)" on public.user_presence;
create policy "user_presence: 관리자 읽기" on public.user_presence as permissive for select to authenticated using (is_admin());
create policy "user_presence: 교직원 읽기" on public.user_presence as permissive for select to authenticated using (can_see_user(user_id));
create policy "user_presence: 본인 읽기" on public.user_presence as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- user_resumes
drop policy "user_resumes: 읽기 (본인·관리자·교직원)" on public.user_resumes;
drop policy "user_resumes: 쓰기 (본인)" on public.user_resumes;
drop policy "user_resumes: 고치기 (본인)" on public.user_resumes;
drop policy "user_resumes: 지우기 (본인)" on public.user_resumes;
create policy "user_resumes: 관리자 읽기" on public.user_resumes as permissive for select to authenticated using (is_admin());
create policy "user_resumes: 교직원 읽기 (학생 동의)" on public.user_resumes as permissive for select to authenticated using ((share_staff AND is_school_staff() AND can_see_user(user_id)));
create policy "user_resumes: 본인 전체" on public.user_resumes as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

-- voice_lines
drop policy "voice_lines: 읽기 (로그인·켜진 것·관리자)" on public.voice_lines;
drop policy "voice_lines: 쓰기 (관리자)" on public.voice_lines;
drop policy "voice_lines: 고치기 (관리자)" on public.voice_lines;
drop policy "voice_lines: 지우기 (관리자)" on public.voice_lines;
create policy "voice_lines: 관리자 쓰기" on public.voice_lines as permissive for all to authenticated using (is_admin()) with check (is_admin());
create policy "voice_lines: 로그인하면 읽기" on public.voice_lines as permissive for select to authenticated using ((is_active OR is_admin()));

-- 스스로 확인: 바꾸기 전·뒤 계정마다 읽기·고치기·지우기 결과가 하나라도 다르면, 또는 겹친 정책이 32곳이 아니면 오류를 내고 전체를 취소함(아무것도 안 바뀜)
do $$ declare b text := current_setting('zv.before', true); a text := pg_temp.zv_capture(); begin
  if coalesce(b, '') = '' then raise exception '바꾸기 전 시험 결과가 없음 — 전체 취소함'; end if;
  if a is distinct from b then raise exception '계정마다 읽기·고치기·지우기 결과가 달라짐 (전 % / 뒤 %) — 전체 취소함', b, a; end if;
  if pg_temp.zv_multi() <> 32 then raise exception '겹친 정책 %곳 (32이어야 함) — 전체 취소함', pg_temp.zv_multi(); end if;
  raise notice '같음: %', a;
end $$;

commit;

-- 확인: multi 32 · policies 116 이면 실행 전으로 돌아감
select (select count(*) from (select p.tablename, c from pg_policies p
          cross join lateral unnest(case when p.cmd = 'ALL' then array['SELECT','INSERT','UPDATE','DELETE'] else array[p.cmd] end) c
         where p.schemaname = 'public' and p.permissive = 'PERMISSIVE' and (p.roles && array['authenticated','public']::name[])
         group by 1, 2 having count(*) > 1) x) multi,
       (select count(*) from pg_policies where schemaname = 'public') policies;
