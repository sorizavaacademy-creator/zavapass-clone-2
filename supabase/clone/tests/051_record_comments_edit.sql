-- 051 한마디 고치기 권한 시험 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에서만 · 051을 실행한 뒤 · 아무것도 남기지 않음)
-- 무엇: tests/050과 같은 방법 — 관리자 1명·학생 4명을 골라 시험하는 동안만 학생A(시험학과A)·학생B(시험학과B)·학과 담당A(시험학과A)·교직원으로 바꾸고
--       시험 기록 2개와 한마디 4개(관리자→A, 관리자→B, 학과 담당→A, 교직원→B)를 만든 뒤 고치기를 해 봄 → 기대와 같은지 한 줄로 돌려줌
-- 남는 것 없음: 한 안쪽 묶음에서 하고 끝에 일부러 실패시켜 그 자리에서 취소함. 표는 만들지 않음(SQL Editor가 끝에 문장을 덧붙이는 문제)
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

-- 고친 뒤 결과를 그 자리에서 셈(고치기 + 확인을 한 문장으로 — zv_as가 끝에 취소하므로)
create or replace function pg_temp.zv_as2(u uuid, q text, after text) returns text language plpgsql as $f$
declare n bigint; r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    execute q; execute after into n;
    r := n::text;
    raise exception using errcode = 'ZVRB1';
  exception when sqlstate 'ZVRB1' then null; when others then r := 'E' || sqlstate;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return r;
end $f$;

create or replace function pg_temp.zv_rc_edit_test() returns text language plpgsql as $f$
declare ad uuid; ids uuid[]; s1 uuid; s2 uuid; dp uuid; st uuid; r1 uuid; r2 uuid;
  c1 bigint; c2 bigint; c3 bigint; c4 bigint; c5 bigint;
  chk text[]; c text[]; got text; done text[] := '{}'; bad text[] := '{}'; who uuid;
  up text := 'update public.record_comments set body = ''고친 한마디'' where id = %s';
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'record_comments' and column_name = 'edited_at') then return 'X · 051을 먼저 실행해 주세요 (edited_at 칸이 없어요)'; end if;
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
    insert into public.record_comments (record_id, student_id, author_id, body) values (r2, s2, st, '교직원이 B에게') returning id into c4;
    -- 새로 쓸 때 고친 때를 적어 넣어도 트리거가 비움
    insert into public.record_comments (record_id, student_id, author_id, body, edited_at) values (r2, s2, st, '고친 척', now()) returning id into c5;
    done := done || format('새로 쓴 글 고친 때 비움 = %s', (select edited_at is null from public.record_comments where id = c5));
    if not (select edited_at is null from public.record_comments where id = c5) then bad := bad || '새로 쓸 때 고친 때가 남음'::text; end if;
    -- [계정, 무엇, 문장, 기대('|'는 '또는')]
    chk := array[
      ['학생A', '고치기 내 기록에 달린 것', format(up, c1), '0'],
      ['학생B', '고치기 내 기록에 달린 것', format(up, c2), '0'],
      ['학과 담당A', '고치기 내가 쓴 것', format(up, c3), '1'],
      ['학과 담당A', '고치기 남이 쓴 것(같은 학과)', format(up, c1), '0'],
      ['학과 담당A', '고치기 남이 쓴 것(다른 학과)', format(up, c4), '0'],
      ['교직원', '고치기 내가 쓴 것', format(up, c4), '1'],
      ['교직원', '고치기 남이 쓴 것', format(up, c1), '0'],
      ['교직원', '고치기 기록을 바꿈', format('update public.record_comments set record_id = %L::uuid where id = %s', r1, c4), 'E42501'],
      ['교직원', '고치기 학생을 바꿈', format('update public.record_comments set student_id = %L::uuid where id = %s', s1, c4), 'E42501'],
      ['교직원', '고치기 쓴 사람을 바꿈', format('update public.record_comments set author_id = %L::uuid where id = %s', ad, c4), 'E42501'],
      ['교직원', '고치기 질문 번호를 바꿈', format('update public.record_comments set answer_index = 2 where id = %s', c4), 'E42501'],
      ['교직원', '고치기 고친 때를 바꿈', format('update public.record_comments set edited_at = null where id = %s', c4), 'E42501'],
      ['교직원', '고치기 쓴 때를 바꿈', format('update public.record_comments set created_at = now() where id = %s', c4), 'E42501'],
      ['관리자', '고치기 내가 쓴 것', format(up, c1), '1'],
      ['관리자', '고치기 남이 쓴 것', format(up, c3), '0'],
      ['로그인 안 함', '고치기', format(up, c1), '0|E42501']];
    for i in 1 .. array_length(chk, 1) loop
      c := chk[i:i][1:4];
      got := pg_temp.zv_as(case c[1][1] when '학생A' then s1 when '학생B' then s2 when '학과 담당A' then dp when '교직원' then st when '관리자' then ad else null end, c[1][3]);
      done := done || format('%s %s = %s', c[1][1], c[1][2], got);
      if not (got = any(string_to_array(c[1][4], '|'))) then bad := bad || format('%s %s: %s (기대 %s)', c[1][1], c[1][2], got, c[1][4]); end if;
    end loop;
    -- 고치면 글이 바뀌고 고친 때가 채워짐 (같은 글로 고치면 고친 때 그대로)
    got := pg_temp.zv_as2(st, format(up, c4), format('select count(*) from public.record_comments where id = %s and body = ''고친 한마디'' and edited_at is not null', c4));
    done := done || format('교직원 고친 뒤 글·고친 때 = %s', got);
    if got <> '1' then bad := bad || format('고친 뒤 글·고친 때: %s (기대 1)', got); end if;
    got := pg_temp.zv_as2(st, format('update public.record_comments set body = body where id = %s', c4), format('select count(*) from public.record_comments where id = %s and edited_at is null', c4));
    done := done || format('교직원 같은 글로 고침 → 고친 때 비어 있음 = %s', got);
    if got <> '1' then bad := bad || format('같은 글로 고침: %s (기대 1)', got); end if;
    -- 맡은 학과에서 빠진 학과 담당은 예전 글을 못 고침
    update public.profiles set scope_depts = array['시험학과B'] where id = dp;
    got := pg_temp.zv_as(dp, format(up, c3));
    done := done || format('학과 담당A 맡은 학과에서 빠진 뒤 내가 쓴 것 고치기 = %s', got);
    if not (got = any(array['0', 'E42501'])) then bad := bad || format('맡은 학과에서 빠진 뒤 고치기: %s (기대 0|E42501)', got); end if;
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
from (select pg_temp.zv_rc_edit_test() r) x;
