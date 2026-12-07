-- 046 정책 합치기 시험 (클론2 ZAVAPASS-clone-2에서만 · 아무것도 바꾸지 않음)
-- 046_rls_merge_policies.sql·되돌리기 파일은 이 확인을 안에 품고 있어(바꾸기 전·뒤를 견줘 다르면 스스로 취소) 따로 돌리지 않아도 됨.
-- 이 파일은 아무 때나 지금 상태를 볼 때 씀:
--   multi: 같은 표·같은 명령에 허용 정책이 둘 이상인 곳 수 (Supabase 경고 multiple_permissive_policies) — 046 전 32 · 뒤 0
--   access: 계정마다(관리자·교직원·학생) 25개 표에서 읽을 수 있는 행·고쳐지는 행·지워지는 행 수의 지문과 합계 — 046 전·뒤 같아야 함
--   고치기·지우기는 시험 함수 안에서 해 보고 바로 취소함(안쪽 묶음을 일부러 실패시킴) → 남는 것 없음. 임시 함수는 이 접속이 끝나면 사라짐
--   2026-12-07 임시 표를 쓰지 않음: Supabase SQL Editor가 새 표를 보면 끝에 'ALTER TABLE … ENABLE ROW LEVEL SECURITY'를 덧붙여 오류가 났기 때문
-- 쓰기(insert)는 행을 새로 만들어야 해서 여기서 하지 않고, scripts/tests/check_sql_046.js가 조건 글로 확인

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

select pg_temp.zv_multi() multi,
  (select count(*) from pg_policies where schemaname = 'public') policies,
  pg_temp.zv_capture() access;
