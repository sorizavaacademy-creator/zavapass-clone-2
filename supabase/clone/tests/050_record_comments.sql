-- 050 교직원 한마디 권한 시험 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에서만 · 050을 실행한 뒤 · 아무것도 남기지 않음)
-- 무엇: 지금 있는 계정 중 관리자 1명·학생 4명을 골라, 시험하는 동안만 학생 둘을 '시험학과A'·'시험학과B' 학생으로,
--       한 명을 '시험학과A' 학과 담당으로, 한 명을 교직원으로 바꾼 뒤 시험 면접 기록 2개와 한마디 3개를 만들고
--       그 계정으로 로그인한 것처럼 읽기·쓰기·고치기·지우기를 해 봄 → 기대와 같은지 한 줄로 돌려줌
-- 남는 것 없음: 모든 것을 한 안쪽 묶음에서 하고 끝에 일부러 실패시켜 그 자리에서 취소함(계정 바꾼 것·시험 기록·한마디 모두 되돌아감).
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

create or replace function pg_temp.zv_rc_test() returns text language plpgsql as $f$
declare ad uuid; ids uuid[]; s1 uuid; s2 uuid; dp uuid; st uuid; r1 uuid; r2 uuid;
  c1 bigint; c2 bigint; c3 bigint; cl text;
  chk text[]; c text[]; got text; done text[] := '{}'; bad text[] := '{}';
  ins text := 'insert into public.record_comments (record_id, student_id, body%s) values (%L::uuid, %L::uuid, ''시험 한마디''%s)';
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
    insert into public.interview_records (user_id, field_id, field_name) values (s1, 'zv-test', '시험 기록 A') returning id into r1;
    insert into public.interview_records (user_id, field_id, field_name) values (s2, 'zv-test', '시험 기록 B') returning id into r2;
    insert into public.record_comments (record_id, student_id, author_id, body) values (r1, s1, ad, '관리자가 A에게') returning id into c1;
    insert into public.record_comments (record_id, student_id, author_id, body) values (r2, s2, ad, '관리자가 B에게') returning id into c2;
    insert into public.record_comments (record_id, student_id, author_id, body) values (r1, s1, dp, '학과 담당이 A에게') returning id into c3;
    cl := format('select count(*) from public.record_comments where id = any(array[%s,%s,%s]::bigint[])', c1, c2, c3);
    -- [계정, 무엇, 문장, 기대('|'는 '또는')]
    chk := array[
      ['학생A', '읽기(내 기록 2개)', cl, '2'],
      ['학생A', '쓰기 내 기록', format(ins, '', r1, s1, ''), 'E42501'],
      ['학생A', '고치기', format('update public.record_comments set body = ''x'' where id = %s', c1), '0'],
      ['학생A', '지우기', format('delete from public.record_comments where id = %s', c1), '0'],
      ['학생B', '읽기(내 기록 1개)', cl, '1'],
      ['학생B', '쓰기 남의 기록', format(ins, '', r1, s1, ''), 'E42501'],
      ['학과 담당A', '읽기(맡은 학과 학생 것 2개)', cl, '2'],
      ['학과 담당A', '쓰기 맡은 학과 학생', format(ins, '', r1, s1, ''), '1'],
      ['학과 담당A', '쓰기 다른 학과 학생', format(ins, '', r2, s2, ''), 'E42501'],
      ['학과 담당A', '쓰기 기록과 학생이 다름', format(ins, '', r2, s1, ''), 'E42501'],
      ['학과 담당A', '쓰기 쓴 사람을 남으로', format(ins, ', author_id', r1, s1, format(', %L::uuid', ad)), 'E42501'],
      ['학과 담당A', '지우기 내가 쓴 것', format('delete from public.record_comments where id = %s', c3), '1'],
      ['학과 담당A', '지우기 남이 쓴 것', format('delete from public.record_comments where id = %s', c1), '0'],
      ['교직원', '읽기(모두)', cl, '3'],
      ['교직원', '쓰기', format(ins, '', r2, s2, ''), '1'],
      ['교직원', '고치기', format('update public.record_comments set body = ''x'' where id = %s', c1), '0'],
      ['교직원', '지우기 남이 쓴 것', format('delete from public.record_comments where id = %s', c1), '0'],
      ['관리자', '읽기(모두)', cl, '3'],
      ['관리자', '쓰기', format(ins, '', r1, s1, ''), '1'],
      ['관리자', '지우기 남이 쓴 것', format('delete from public.record_comments where id = %s', c3), '1'],
      ['로그인 안 함', '읽기', cl, '0|E42501'],
      ['로그인 안 함', '쓰기', format(ins, '', r1, s1, ''), 'E42501']];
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
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'record_comments') policies,
  (select count(*) from public.record_comments) comments_now,
  substr(r, strpos(r, E'\n') + 1) detail
from (select pg_temp.zv_rc_test() r) x;
