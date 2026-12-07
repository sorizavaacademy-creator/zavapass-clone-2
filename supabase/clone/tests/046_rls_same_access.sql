-- 046 정책 합치기 시험 (클론2 ZAVAPASS-clone-2에서만 · 끝에 rollback이라 아무것도 남지 않음)
-- 046_rls_merge_policies.sql·되돌리기 파일은 이 확인을 안에 품고 있어(바꾸기 전·뒤를 견줘 다르면 스스로 취소) 따로 돌리지 않아도 됨.
-- 이 파일은 아무 때나 지금 상태를 볼 때 씀:
--   multi: 같은 표·같은 명령에 허용 정책이 둘 이상인 곳 수 (Supabase 경고 multiple_permissive_policies) — 046 전 32 · 뒤 0
--   access_md5: 계정마다(관리자·교직원·학생) 25개 표에서 읽을 수 있는 행·고쳐지는 행·지워지는 행 수의 지문 — 046 전·뒤 같아야 함
--   per_kind: 종류별 합계와 막힌 수(권한 없음 등)
-- 쓰기(insert)는 행을 새로 만들어야 해서 여기서 하지 않고, scripts/tests/check_sql_046.js가 조건 글로 확인
begin;

-- (안에서 쓰는 시험 도구 — 이 접속에만 있는 임시 표·임시 함수, commit 때 저절로 사라짐)
-- 계정마다(관리자·교직원·학생) 그 계정으로 로그인한 것처럼 25개 표에서 읽을 수 있는 행·고쳐지는 행·지워지는 행 수를 적음
-- 고치기(첫 칸 = 첫 칸, 바뀌는 것 없음)·지우기는 한 번 해 보고 그 자리에서 바로 취소함(안쪽 묶음을 일부러 실패시킴)
create temp table zv_acc(tag text, who text, tbl text, kind text, v text) on commit drop;
grant all on zv_acc to authenticated;
create function pg_temp.zv_capture(p_tag text) returns void language plpgsql as $f$
declare u record; t text; c text; n bigint; v_up text; v_del text; who text;
  tbls text[] := array['activity_log','ai_coach_usage','ai_usage','answer_notes','answer_retries','answer_rewrites','app_settings','career_inbody',
    'daily_q','debate_practice','feedback','interview_answers','interview_plans','interview_records','notices','practice_notes','prep_state','profiles',
    'question_bookmarks','questions','real_reviews','tts_usage','user_presence','user_resumes','voice_lines'];
begin
  for u in select id, case when is_admin then 'admin' when is_staff then 'staff' else 'student' end r from public.profiles order by id loop
    who := u.r || ':' || left(u.id::text, 8);
    perform set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    foreach t in array tbls loop
      execute format('insert into pg_temp.zv_acc select %L, %L, %L, %L, count(*)::text from public.%I', p_tag, who, t, 'select', t);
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
      insert into pg_temp.zv_acc values (p_tag, who, t, 'update', v_up), (p_tag, who, t, 'delete', v_del);
    end loop;
    execute 'reset role';
  end loop;
end $f$;
create function pg_temp.zv_md5(p_tag text) returns text language sql as $f$
  select md5(string_agg(who || '/' || tbl || '/' || kind || '=' || coalesce(v, '-'), ',' order by who, tbl, kind)) from pg_temp.zv_acc where tag = p_tag $f$;
create function pg_temp.zv_multi() returns bigint language sql as $f$
  select count(*) from (select p.tablename, c from pg_policies p
      cross join lateral unnest(case when p.cmd = 'ALL' then array['SELECT','INSERT','UPDATE','DELETE'] else array[p.cmd] end) c
     where p.schemaname = 'public' and p.permissive = 'PERMISSIVE' and (p.roles && array['authenticated','public']::name[])
     group by 1, 2 having count(*) > 1) x $f$;

select pg_temp.zv_capture('now');

select pg_temp.zv_multi() multi,
  (select count(*) from pg_policies where schemaname = 'public') policies,
  (select count(distinct who) from pg_temp.zv_acc) accounts,
  pg_temp.zv_md5('now') access_md5,
  (select string_agg(kind || ' ' || s, ' | ' order by kind) from (select kind, sum(case when v ~ '^\d+$' then v::bigint else 0 end)::text
       || ' (막힘 ' || count(*) filter (where v like 'E%') || ')' s from pg_temp.zv_acc group by kind) x) per_kind;

rollback;
