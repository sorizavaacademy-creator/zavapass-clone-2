-- ============================================================================
-- 03 적용 뒤 시험 (모두 되돌림 · 실제 데이터는 바뀌지 않음)
-- 02_apply.sql을 실행한 뒤 실행합니다.
-- 실제 학생 1명·관리자 1명으로 로그인한 것처럼 바꿔서 해 보고, 마지막에 일부러 오류를 내서 전부 되돌립니다.
-- → 결과는 빨간 '오류' 칸에 나옵니다. 빨간색이 정상입니다. 그 글을 그대로 복사해 Claude에게 붙여 주세요.
--   [통과]  기대한 대로 동작
--   [문제]  막혀야 할 것이 통과했거나, 되어야 할 것이 막힘 → 알려 주세요
--   [건너뜀] 표·칸·계정이 없어 시험하지 않음
-- ============================================================================
do $verify$
declare
  sid uuid;        -- 시험할 학생
  aid uuid;        -- 시험할 관리자
  out text := '';
  n int;
  c record;
  setv text;
  v text;
  t timestamptz;
begin
  -- 학생: 관리자가 아닌 계정 아무나 1명 (로그인 계정이 있는 사람)
  select p.id into sid from public.profiles p
  where not coalesce((to_jsonb(p) ->> 'is_admin')::boolean, false)
    and exists (select 1 from auth.users u where u.id = p.id)
  limit 1;
  -- 관리자: is_admin()이 실제로 참이 되는 계정 1명
  for c in select p.id from public.profiles p where (to_jsonb(p) ->> 'is_admin')::boolean loop
    perform set_config('request.jwt.claims', json_build_object('sub', c.id, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', c.id::text, true);
    if public.is_admin() then aid := c.id; exit; end if;
  end loop;
  out := out || E'\n학생 ' || coalesce(sid::text, '없음') || E' · 관리자 ' || coalesce(aid::text, '없음');
  if sid is null then raise exception '시험할 학생 계정이 없어요'; end if;

  if to_regprocedure('public.profiles_guard_self()') is null then
    out := out || E'\n[문제] ① 보호 함수 profiles_guard_self가 없어요 (02_apply를 먼저 실행)';
  end if;

  -- ① 학생이 보호 칸을 하나씩 바꿔 보기 → 모두 막혀야 함
  for c in
    select column_name as col, data_type as dt
    from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name in ('allowed_fields','status','access_until','ai_override','ai_bonus','tts_cap','tts_bonus',
                          'tts_bonus_month','must_change_password','temp_password_at','password_changed_at','is_test',
                          'is_admin','is_staff','role','scope_depts')
    order by column_name
  loop
    setv := case
      when c.dt = 'boolean' then format('not coalesce(%I, false)', c.col)
      when c.dt in ('integer','bigint','smallint','numeric','real','double precision') then format('coalesce(%I, 0) + 1', c.col)
      when c.dt like 'timestamp%' then format('coalesce(%I, now()) + interval ''400 days''', c.col)
      when c.dt = 'date' then format('coalesce(%I, current_date) + 400', c.col)
      when c.dt in ('text','character varying') then format('coalesce(%I, '''') || ''x''', c.col)
      when c.dt = 'ARRAY' then format('array_append(coalesce(%I, ''{}''), ''x'')', c.col)
      when c.dt in ('jsonb','json') then '''{"zv_test":1}'''
      else null end;
    if setv is null then
      out := out || format(E'\n[건너뜀] ① 학생이 %s 바꾸기 (칸 종류 %s)', c.col, c.dt);
      continue;
    end if;
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', sid::text, true);
      execute 'set local role authenticated';
      execute format('update public.profiles set %I = %s where id = $1', c.col, setv) using sid;
      get diagnostics n = row_count;
      -- 바뀌었더라도 다음 시험에 영향이 없도록 이 칸만 바로 되돌림
      raise exception using errcode = 'ZV001', message = n::text;
    exception
    when sqlstate 'ZV001' then
      if sqlerrm = '0' then
        out := out || format(E'\n[통과] ① 학생이 %s 바꾸기 → 본인 수정 정책이 없어 0건', c.col);
      else
        out := out || format(E'\n[문제] ① 학생이 %s 를 바꿀 수 있어요', c.col);
      end if;
    when others then
      if sqlstate = '42501' then
        out := out || format(E'\n[통과] ① 학생이 %s 바꾸기 → 막힘', c.col);
      else
        out := out || format(E'\n[통과] ① 학생이 %s 바꾸기 → 다른 이유로 막힘 (%s %s)', c.col, sqlstate, sqlerrm);
      end if;
    end;
  end loop;

  -- ① 학생이 보호하지 않는 칸(이름)을 그대로 저장 → 되어야 함
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='name') then
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', sid::text, true);
      execute 'set local role authenticated';
      update public.profiles set name = name where id = sid;
      get diagnostics n = row_count;
      execute 'reset role';
      out := out || format(E'\n[통과] ① 학생이 이름 저장 → 됨 (%s건)', n);
    exception when others then
      out := out || format(E'\n[문제] ① 학생이 이름 저장이 막힘 (%s %s)', sqlstate, sqlerrm);
    end;
  end if;

  -- ① 관리자가 학생 이용 기간 바꾸기 → 되어야 함
  if aid is null then
    out := out || E'\n[건너뜀] ① 관리자 시험 (is_admin()이 참인 관리자가 없음)';
  elsif exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='access_until') then
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', aid, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', aid::text, true);
      execute 'set local role authenticated';
      execute 'update public.profiles set access_until = now() + interval ''30 days'' where id = $1' using sid;
      get diagnostics n = row_count;
      execute 'reset role';
      if n = 1 then out := out || E'\n[통과] ① 관리자가 학생 이용 기간 바꾸기 → 됨';
      else out := out || format(E'\n[문제] ① 관리자가 학생 이용 기간 바꾸기 → %s건 (관리자 수정 정책 확인)', n); end if;
    exception when others then
      out := out || format(E'\n[문제] ① 관리자가 학생 이용 기간 바꾸기가 막힘 (%s %s)', sqlstate, sqlerrm);
    end;
  end if;

  -- ① 학생이 password_changed() 부르기 → 되어야 함 (임시 비밀번호 바꾼 뒤 부르는 함수)
  if to_regprocedure('public.password_changed()') is not null then
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', sid::text, true);
      execute 'set local role authenticated';
      perform public.password_changed();
      execute 'reset role';
      out := out || E'\n[통과] ① 학생이 password_changed() 부르기 → 됨';
    exception when others then
      out := out || format(E'\n[문제] ① 학생이 password_changed() 부르기가 막힘 (%s %s)', sqlstate, sqlerrm);
    end;
  else
    out := out || E'\n[건너뜀] ① password_changed() 없음';
  end if;

  -- ② 학생이 접속 시각을 2000년으로 보내기 → 서버 시각으로 저장돼야 함
  if to_regclass('public.user_presence') is not null then
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', sid::text, true);
      execute 'set local role authenticated';
      execute 'insert into public.user_presence (user_id, updated_at) values ($1, ''2000-01-01'')
               on conflict (user_id) do update set updated_at = excluded.updated_at' using sid;
      execute 'reset role';
      execute 'select updated_at from public.user_presence where user_id = $1' into t using sid;
      if t > now() - interval '1 minute' then out := out || E'\n[통과] ② 접속 시각 → 서버 시각으로 저장';
      else out := out || format(E'\n[문제] ② 접속 시각이 %s 로 저장됨', t); end if;
    exception when others then
      out := out || format(E'\n[건너뜀] ② 접속 시각 시험 못 함 (%s %s)', sqlstate, sqlerrm);
    end;
  else
    out := out || E'\n[건너뜀] ② user_presence 표 없음';
  end if;

  -- ③ 학생이 신청을 '승인'으로 넣기 → '제출됨'으로 저장 / 그 뒤 '승인'으로 바꾸기 → 막혀야 함
  if to_regclass('public.approval_requests') is not null then
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', sid::text, true);
      execute 'set local role authenticated';
      execute 'insert into public.approval_requests (user_id, field_id, org, status) values ($1, ''zv-test'', ''zv-test'', ''approved'')' using sid;
      execute 'reset role';
      execute 'select status from public.approval_requests where user_id = $1 and org = ''zv-test''' into v using sid;
      if v is distinct from 'approved' then out := out || format(E'\n[통과] ③ 학생이 승인 상태로 신청 → %s 로 저장', v);
      else out := out || E'\n[문제] ③ 학생이 승인 상태로 바로 신청할 수 있어요'; end if;
    exception when others then
      out := out || format(E'\n[건너뜀] ③ 신청 넣기 시험 못 함 (%s %s)', sqlstate, sqlerrm);
    end;
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', sid::text, true);
      execute 'set local role authenticated';
      execute 'update public.approval_requests set status = ''approved'' where user_id = $1 and org = ''zv-test''' using sid;
      get diagnostics n = row_count;
      execute 'reset role';
      if n = 0 then out := out || E'\n[통과] ③ 학생이 신청을 승인으로 바꾸기 → 0건 (수정 정책 없음)';
      else out := out || E'\n[문제] ③ 학생이 신청을 승인으로 바꿀 수 있어요'; end if;
    exception when others then
      out := out || format(E'\n[통과] ③ 학생이 신청을 승인으로 바꾸기 → 막힘 (%s)', sqlstate);
    end;
  else
    out := out || E'\n[건너뜀] ③ approval_requests 표 없음';
  end if;

  -- ④ 저장소: 본인 폴더 올리기 → 됨 / 남의 폴더 → 막힘
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', sid::text, true);
    execute 'set local role authenticated';
    insert into storage.objects (bucket_id, name, owner) values ('approval-proof', sid::text || '/zv-test.png', sid);
    execute 'reset role';
    out := out || E'\n[통과] ④ 학생이 본인 폴더에 증빙 올리기 → 됨';
  exception when others then
    out := out || format(E'\n[문제] ④ 학생이 본인 폴더에 올리기가 막힘 (%s %s)', sqlstate, sqlerrm);
  end;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', sid, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', sid::text, true);
    execute 'set local role authenticated';
    insert into storage.objects (bucket_id, name, owner)
      values ('approval-proof', '00000000-0000-0000-0000-000000000000/zv-test.png', sid);
    execute 'reset role';
    out := out || E'\n[문제] ④ 학생이 남의 폴더에 올릴 수 있어요';
  exception when others then
    out := out || E'\n[통과] ④ 학생이 남의 폴더에 올리기 → 막힘';
  end;
  if exists (select 1 from storage.buckets where id = 'approval-proof' and public) then
    out := out || E'\n[문제] ④ approval-proof 저장소가 공개예요';
  end if;

  raise exception E'시험 결과 (모두 되돌림 · 빨간 오류가 정상입니다)%', out;
end
$verify$;
