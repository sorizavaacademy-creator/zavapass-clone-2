-- 047 연습 과제 권한 시험 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에서만 · 047을 실행한 뒤 · 아무것도 남기지 않음)
-- 무엇: 지금 있는 계정 중 관리자 1명·학생 4명을 골라, 시험하는 동안만 학생 둘을 '시험학과A'·'시험학과B' 학생으로,
--       한 명을 '시험학과A' 학과 담당으로, 한 명을 교직원으로 바꾼 뒤 시험 과제 5개를 만들고
--       그 계정으로 로그인한 것처럼 읽기·쓰기·고치기·지우기를 해 봄 → 기대와 같은지 한 줄로 돌려줌
-- 남는 것 없음: 모든 것을 한 안쪽 묶음에서 하고 끝에 일부러 실패시켜 그 자리에서 취소함(계정 바꾼 것·시험 과제 모두 되돌아감).
--   임시 함수는 이 접속이 끝나면 사라짐. 표는 만들지 않음(SQL Editor가 끝에 문장을 덧붙이는 문제)
-- 결과: result 칸이 'OK · …'면 모두 기대대로, 'X · …'면 다른 곳이 적혀 있음. detail 칸에 모든 확인이 있음

create or replace function pg_temp.zv_as(u uuid, q text) returns text language plpgsql as $f$
declare n bigint; r text;
begin
  perform set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true);
  execute 'set local role ' || case when u is null then 'anon' else 'authenticated' end;
  begin
    if q ilike 'select%' then execute q into n; else execute q; get diagnostics n = row_count; end if;
    r := n::text;
    raise exception using errcode = 'ZVRB1';
  exception when sqlstate 'ZVRB1' then null; when others then r := 'E' || sqlstate;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return r;
end $f$;

create or replace function pg_temp.zv_task_test() returns text language plpgsql as $f$
declare ad uuid; ids uuid[]; s1 uuid; s2 uuid; dp uuid; st uuid;
  t_all bigint; t_a bigint; t_b bigint; t_off bigint; t_dp bigint; tl text;
  chk text[]; c text[]; got text; done text[] := '{}'; bad text[] := '{}';
  ins text := 'insert into public.practice_tasks (title, kind, need, starts_on, due_on, depts%s) values (''시험 과제'', ''any'', 1, current_date, current_date + 3, %s%s)';
begin
  select id into ad from public.profiles where role = 'admin' and status is distinct from '이용 중지' order by created_at limit 1;
  select array_agg(id) into ids from (select id from public.profiles where role = 'student' and status is distinct from '이용 중지' order by created_at limit 4) x;
  if ad is null or coalesce(array_length(ids, 1), 0) < 4 then return 'X · 시험 못 함: 관리자 1명·학생 4명 이상이 필요해요'; end if;
  s1 := ids[1]; s2 := ids[2]; dp := ids[3]; st := ids[4];
  begin
    perform set_config('request.jwt.claims', '', true);
    update public.profiles set dept = '시험학과A' where id = s1;
    update public.profiles set dept = '시험학과B' where id = s2;
    update public.profiles set role = 'dept', scope_depts = array['시험학과A'], dept = null where id = dp;
    update public.profiles set role = 'staff', dept = null where id = st;
    insert into public.practice_tasks (title, kind, need, starts_on, due_on, depts, created_by) values ('시험 모든 학생', 'any', 1, current_date, current_date + 7, null, ad) returning id into t_all;
    insert into public.practice_tasks (title, kind, need, starts_on, due_on, depts, created_by) values ('시험 A', 'major', 2, current_date, current_date + 7, array['시험학과A'], ad) returning id into t_a;
    insert into public.practice_tasks (title, kind, need, starts_on, due_on, depts, created_by) values ('시험 B', 'job', 3, current_date, current_date + 7, array['시험학과B'], ad) returning id into t_b;
    insert into public.practice_tasks (title, kind, need, starts_on, due_on, depts, created_by, active) values ('시험 A 닫음', 'any', 1, current_date, current_date + 7, array['시험학과A'], ad, false) returning id into t_off;
    insert into public.practice_tasks (title, kind, need, starts_on, due_on, depts, created_by) values ('시험 A 담당이 냄', 'any', 1, current_date, current_date + 7, array['시험학과A'], dp) returning id into t_dp;
    tl := format('select count(*) from public.practice_tasks where id = any(array[%s,%s,%s,%s,%s]::bigint[])', t_all, t_a, t_b, t_off, t_dp);
    -- [계정, 무엇, 문장, 기대('|'는 '또는')]
    chk := array[
      ['학생A', '읽기(모든 학생·A·A 담당이 냄)', tl, '3'],
      ['학생A', '쓰기', format(ins, '', 'null', ''), 'E42501'],
      ['학생A', '고치기', format('update public.practice_tasks set title = ''x'' where id = %s', t_a), '0'],
      ['학생A', '지우기', format('delete from public.practice_tasks where id = %s', t_a), '0'],
      ['학생B', '읽기(모든 학생·B)', tl, '2'],
      ['학과 담당A', '읽기(모든 학생·A·A 닫음·A 담당이 냄)', tl, '4'],
      ['학과 담당A', '쓰기 맡은 학과', format(ins, '', 'array[''시험학과A'']', ''), '1'],
      ['학과 담당A', '쓰기 다른 학과', format(ins, '', 'array[''시험학과B'']', ''), 'E42501'],
      ['학과 담당A', '쓰기 맡은+다른 학과', format(ins, '', 'array[''시험학과A'',''시험학과B'']', ''), 'E42501'],
      ['학과 담당A', '쓰기 모든 학생', format(ins, '', 'null', ''), 'E42501'],
      ['학과 담당A', '쓰기 낸 사람을 남으로', format(ins, ', created_by', 'array[''시험학과A'']', format(', %L::uuid', ad)), 'E42501'],
      ['학과 담당A', '고치기 내가 낸 것', format('update public.practice_tasks set title = ''x'' where id = %s', t_dp), '1'],
      ['학과 담당A', '고치기 내가 낸 것을 다른 학과로', format('update public.practice_tasks set depts = array[''시험학과B''] where id = %s', t_dp), 'E42501'],
      ['학과 담당A', '고치기 남이 낸 것', format('update public.practice_tasks set title = ''x'' where id = %s', t_a), '0'],
      ['학과 담당A', '지우기 내가 낸 것', format('delete from public.practice_tasks where id = %s', t_dp), '1'],
      ['학과 담당A', '지우기 남이 낸 것', format('delete from public.practice_tasks where id = %s', t_a), '0'],
      ['교직원', '읽기(모두)', tl, '5'],
      ['교직원', '쓰기 모든 학생', format(ins, '', 'null', ''), '1'],
      ['교직원', '쓰기 낸 사람을 남으로', format(ins, ', created_by', 'null', format(', %L::uuid', ad)), 'E42501'],
      ['교직원', '고치기 남이 낸 것', format('update public.practice_tasks set active = false where id = %s', t_a), '1'],
      ['교직원', '지우기 남이 낸 것', format('delete from public.practice_tasks where id = %s', t_b), '1'],
      ['관리자', '읽기(모두)', tl, '5'],
      ['관리자', '쓰기', format(ins, '', 'array[''시험학과B'']', ''), '1'],
      ['관리자', '지우기', format('delete from public.practice_tasks where id = %s', t_off), '1'],
      ['로그인 안 함', '읽기', tl, '0|E42501'],
      ['로그인 안 함', '쓰기', format(ins, '', 'null', ''), 'E42501']];
    for i in 1 .. array_length(chk, 1) loop
      c := chk[i:i][1:4];
      got := pg_temp.zv_as(case c[1][1] when '학생A' then s1 when '학생B' then s2 when '학과 담당A' then dp when '교직원' then st when '관리자' then ad else null end, c[1][3]);
      done := done || format('%s %s = %s', c[1][1], c[1][2], got);
      if not (got = any(string_to_array(c[1][4], '|'))) then bad := bad || format('%s %s: %s (기대 %s)', c[1][1], c[1][2], got, c[1][4]); end if;
    end loop;
    raise exception using errcode = 'ZVRB1';
  exception when sqlstate 'ZVRB1' then null;
  end;
  return case when cardinality(bad) = 0 then format('OK · 확인 %s건 모두 기대대로', cardinality(done)) else format('X · %s건 다름: %s', cardinality(bad), array_to_string(bad, ' / ')) end
    || E'\n' || array_to_string(done, E'\n');
end $f$;

select split_part(r, E'\n', 1) result,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'practice_tasks') policies,
  (select count(*) from public.practice_tasks) tasks_now,
  substr(r, strpos(r, E'\n') + 1) detail
from (select pg_temp.zv_task_test() r) x;
