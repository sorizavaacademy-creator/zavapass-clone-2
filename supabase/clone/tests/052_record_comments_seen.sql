-- 052 한마디 '읽음' 시험 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에서만 · 052를 실행한 뒤 · 아무것도 남기지 않음)
-- 무엇: tests/050·051과 같은 방법 — 관리자 1명·학생 4명을 골라 시험하는 동안만 학생A(시험학과A)·학생B(시험학과B)·학과 담당A(시험학과A)·교직원으로 바꾸고
--       시험 기록 2개와 한마디 4개(관리자→A, 관리자→B, 학과 담당→A, 교직원→B)를 만든 뒤 읽음 표시를 해 봄 → 기대와 같은지 한 줄로 돌려줌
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

-- 한 계정으로 q를 한 뒤 after로 그 자리에서 셈 (zv_as가 끝에 취소하므로 한 번에)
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

create or replace function pg_temp.zv_rc_seen_test() returns text language plpgsql as $f$
declare ad uuid; ids uuid[]; s1 uuid; s2 uuid; dp uuid; st uuid; r1 uuid; r2 uuid;
  c1 bigint; c2 bigint; c3 bigint; c4 bigint; c5 bigint;
  chk text[]; c text[]; got text; done text[] := '{}'; bad text[] := '{}';
  sn text := 'select public.record_comments_seen(array[%s]::bigint[])';
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'record_comments' and column_name = 'seen_at') then return 'X · 052를 먼저 실행해 주세요 (seen_at 칸이 없어요)'; end if;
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
    -- 새로 쓸 때 읽은 때를 적어 넣어도 트리거가 비움
    insert into public.record_comments (record_id, student_id, author_id, body, seen_at) values (r2, s2, st, '읽은 척', now()) returning id into c5;
    done := done || format('새로 쓴 글 읽은 때 비움 = %s', (select seen_at is null from public.record_comments where id = c5));
    if not (select seen_at is null from public.record_comments where id = c5) then bad := bad || '새로 쓸 때 읽은 때가 남음'::text; end if;
    -- [계정, 무엇, 문장, 기대('|'는 '또는')]
    chk := array[
      ['학생A', '읽음 표시 내 한마디 2개', format(sn, c1 || ',' || c3), '2'],
      ['학생A', '읽음 표시 남의 한마디', format(sn, c2), '0'],
      ['학생A', '읽음 표시 섞어서(내 것만 셈)', format(sn, c1 || ',' || c2 || ',' || c4), '1'],
      ['학생A', '읽음 표시 빈 목록', 'select public.record_comments_seen(array[]::bigint[])', '0'],
      ['학생A', '읽음 표시 300개 넘으면 뒤는 무시', format('select public.record_comments_seen(array_cat(array_fill(0::bigint, array[300]), array[%s]::bigint[]))', c1), '0'],
      ['학생A', '읽은 때 직접 고치기', format('update public.record_comments set seen_at = now() where id = %s', c1), 'E42501'],
      ['학생B', '읽음 표시 내 한마디', format(sn, c2 || ',' || c4), '2'],
      ['학과 담당A', '읽음 표시 (학생 아님)', format(sn, c1 || ',' || c3), '0'],
      ['학과 담당A', '읽은 때 직접 고치기 내가 쓴 것', format('update public.record_comments set seen_at = now() where id = %s', c3), 'E42501'],
      ['교직원', '읽음 표시 (학생 아님)', format(sn, c4), '0'],
      ['교직원', '읽은 때 직접 고치기 내가 쓴 것', format('update public.record_comments set seen_at = null where id = %s', c4), 'E42501'],
      ['관리자', '읽음 표시 (학생 아님)', format(sn, c1 || ',' || c2), '0'],
      ['로그인 안 함', '읽음 표시', format(sn, c1), 'E42501']];
    for i in 1 .. array_length(chk, 1) loop
      c := chk[i:i][1:4];
      got := pg_temp.zv_as(case c[1][1] when '학생A' then s1 when '학생B' then s2 when '학과 담당A' then dp when '교직원' then st when '관리자' then ad else null end, c[1][3]);
      done := done || format('%s %s = %s', c[1][1], c[1][2], got);
      if not (got = any(string_to_array(c[1][4], '|'))) then bad := bad || format('%s %s: %s (기대 %s)', c[1][1], c[1][2], got, c[1][4]); end if;
    end loop;
    -- 표시하면 읽은 때가 채워지고 고친 때·글은 그대로 · 두 번째 표시는 0 (처음 읽은 때 그대로)
    got := pg_temp.zv_as2(s1, format(sn, c1), format('select count(*) from public.record_comments where id = %s and seen_at is not null and edited_at is null and body = ''관리자가 A에게''', c1));
    done := done || format('학생A 표시 뒤 읽은 때·고친 때·글 = %s', got);
    if got <> '1' then bad := bad || format('표시 뒤 읽은 때: %s (기대 1)', got); end if;
    got := pg_temp.zv_as2(s1, format(sn, c1), format(sn, c1));
    done := done || format('학생A 두 번째 표시 = %s', got);
    if got <> '0' then bad := bad || format('두 번째 표시: %s (기대 0)', got); end if;
    -- 읽은 뒤 교직원이 고쳐도 읽은 때는 그대로
    update public.record_comments set seen_at = now() - interval '1 hour' where id = c4;
    got := pg_temp.zv_as2(st, format('update public.record_comments set body = ''고친 한마디'' where id = %s', c4), format('select count(*) from public.record_comments where id = %s and seen_at < now() - interval ''59 minutes'' and edited_at is not null', c4));
    done := done || format('교직원 읽힌 뒤 고침 → 읽은 때 그대로·고친 때 채움 = %s', got);
    if got <> '1' then bad := bad || format('읽힌 뒤 고침: %s (기대 1)', got); end if;
    -- 교직원은 읽은 때를 볼 수 있음 (기록 창 '읽음')
    got := pg_temp.zv_as(st, format('select count(*) from public.record_comments where id = %s and seen_at is not null', c4));
    done := done || format('교직원 읽은 때 보기 = %s', got);
    if got <> '1' then bad := bad || format('교직원 읽은 때 보기: %s (기대 1)', got); end if;
    raise exception using errcode = 'ZVRB1';
  exception when sqlstate 'ZVRB1' then null;
  end;
  return case when cardinality(bad) = 0 then format('OK · 확인 %s건 모두 기대대로', cardinality(done)) else format('X · %s건 다름: %s', cardinality(bad), array_to_string(bad, ' / ')) end
    || E'\n' || array_to_string(done, E'\n');
end $f$;

select split_part(r, E'\n', 1) result,
  (select count(*) from public.record_comments where seen_at is not null) seen_now,
  (select count(*) from public.record_comments) comments_now,
  substr(r, strpos(r, E'\n') + 1) detail
from (select pg_temp.zv_rc_seen_test() r) x;
