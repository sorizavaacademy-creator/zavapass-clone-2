-- ============================================================================
-- 01 미리 해 보기 (실제로는 아무것도 바뀌지 않음)
-- 02_apply → 03_verify → 04_rollback 을 차례로 해 본 뒤, 마지막에 일부러 오류를 내서 전부 취소합니다.
-- 운영 DB에 02를 넣기 전에, 운영 표 구성에서 오류 없이 들어가는지와 시험 결과를 먼저 봅니다.
-- 결과는 빨간 '오류' 칸에 나옵니다. 빨간색이 정상이고, 그 글을 그대로 복사해 Claude에게 붙여 주세요.
--   첫 줄 'WRAP' 뒤: 적용 직후 상태 (만들 색인 수 · 고칠 함수 · 트리거) / 되돌리기 뒤 상태
--   그 아래: 03_verify의 시험 결과 ([통과] / [문제] / [건너뜀])
--   '적용 실패:' 로 시작하면 02_apply가 운영 구조에서 실패한 것 → 그 글을 알려 주세요
-- 이 파일은 make_dry_run.sh 가 02·03·04의 DO 블록을 그대로 묶어 만든 것입니다. 직접 고치지 마세요.
-- ============================================================================
do $wrap$
declare msg text; extra text;
begin
  begin
    execute $A1$
do $apply$
declare
  want text[] := array['allowed_fields','status','access_until','ai_override','ai_bonus','tts_cap','tts_bonus',
                       'tts_bonus_month','must_change_password','temp_password_at','password_changed_at','is_test',
                       'is_admin','is_staff','role','scope_depts'];
  pw   text[] := array['must_change_password','temp_password_at','password_changed_at'];
  cols text[] := '{}';
  ins  text := '';
  c record;
  r record;
  body text;
  newl text; oldl text;
  ar_cols text[] := '{}';
  ar_ins text := '';
begin
  -- 0. 꼭 있어야 하는 것
  if to_regclass('public.profiles') is null then
    raise exception '멈춤: public.profiles 표가 없어요. 아무것도 바꾸지 않았습니다.';
  end if;
  if to_regprocedure('public.is_admin()') is null then
    raise exception '멈춤: public.is_admin() 함수가 없어요. 아무것도 바꾸지 않았습니다.';
  end if;

  -- password_changed()가 보안 정의가 아니면 학생 본인 권한으로 비밀번호 칸을 바꾸므로 그 칸은 막지 않음
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'password_changed' and not p.prosecdef) then
    want := array(select x from unnest(want) x where x <> all (pw));
    raise notice 'password_changed()가 보안 정의가 아니라서 비밀번호 칸 3개는 보호하지 않습니다.';
  end if;

  -- ① profiles 보호 ---------------------------------------------------------
  for c in
    select a.attname::text as name, pg_get_expr(d.adbin, d.adrelid) as def, a.attnotnull as nn
    from pg_attribute a
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid = 'public.profiles'::regclass and a.attnum > 0 and not a.attisdropped
      and a.attgenerated = '' and a.attname::text = any (want)
    order by array_position(want, a.attname::text)
  loop
    cols := cols || c.name;
    -- 가입(INSERT)할 때는 기본값으로 되돌림 (기본값이 없고 비울 수 없는 칸은 그대로 둠)
    if c.def is not null then
      ins := ins || format('new.%I := %s; ', c.name, c.def);
    elsif not c.nn then
      ins := ins || format('new.%I := null; ', c.name);
    end if;
  end loop;

  if array_length(cols, 1) is null then
    raise notice '① profiles에 보호할 칸이 하나도 없어 건너뜁니다.';
  else
    select string_agg(format('new.%I', x), ', '), string_agg(format('old.%I', x), ', ')
      into newl, oldl from unnest(cols) x;
    body := format($f$
create or replace function public.profiles_guard_self() returns trigger
language plpgsql security invoker set search_path = public as $g$
begin
  if current_user <> 'authenticated' or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    %s
    return new;
  end if;
  if row(%s) is distinct from row(%s) then
    raise exception '이용 기간·횟수·상태·권한은 관리자만 바꿀 수 있어요' using errcode = '42501';
  end if;
  return new;
end $g$;$f$, ins, newl, oldl);
    execute body;
    execute 'revoke all on function public.profiles_guard_self() from public, anon, authenticated';
    -- 이름이 aa_ 로 시작 → 다른 BEFORE 트리거보다 먼저 실행 (학생이 보낸 값 그대로 검사)
    execute 'drop trigger if exists aa_profiles_guard_self on public.profiles';
    execute 'create trigger aa_profiles_guard_self before insert or update on public.profiles
             for each row execute function public.profiles_guard_self()';
    raise notice '① profiles 보호 칸: %', array_to_string(cols, ', ');
  end if;

  -- ② user_presence 시각 = 서버 시각 -----------------------------------------
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_presence'
             and column_name = 'updated_at' and data_type in ('timestamp with time zone','timestamp without time zone')) then
    execute $f$
create or replace function public.user_presence_now() returns trigger
language plpgsql set search_path = public as $g$
begin
  new.updated_at := now();
  return new;
end $g$;$f$;
    execute 'revoke all on function public.user_presence_now() from public, anon, authenticated';
    execute 'drop trigger if exists user_presence_now on public.user_presence';
    execute 'create trigger user_presence_now before insert or update on public.user_presence
             for each row execute function public.user_presence_now()';
    raise notice '② user_presence 시각 고정: 적용';
  else
    raise notice '② user_presence.updated_at(시각 칸)이 없어 건너뜁니다.';
  end if;

  -- ③ approval_requests: 학생은 '제출됨'으로만 넣고, 상태·처리 칸은 못 바꿈 -----------
  if to_regclass('public.approval_requests') is not null then
    for c in
      select a.attname::text as name, pg_get_expr(d.adbin, d.adrelid) as def, a.attnotnull as nn
      from pg_attribute a
      left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where a.attrelid = 'public.approval_requests'::regclass and a.attnum > 0 and not a.attisdropped
        and a.attgenerated = ''
        and a.attname::text in ('status','admin_note','reviewed_at','reviewed_by','proof_deleted_at')
      order by a.attnum
    loop
      ar_cols := ar_cols || c.name;
      if c.name = 'status' then
        ar_ins := ar_ins || format('new.status := %s; ', coalesce(c.def, quote_literal('submitted')));
      elsif not c.nn then
        ar_ins := ar_ins || format('new.%I := null; ', c.name);
      end if;
    end loop;
    if array_length(ar_cols, 1) is null then
      raise notice '③ approval_requests에 상태·처리 칸이 없어 건너뜁니다.';
    else
      select string_agg(format('new.%I', x), ', '), string_agg(format('old.%I', x), ', ')
        into newl, oldl from unnest(ar_cols) x;
      body := format($f$
create or replace function public.approval_requests_guard() returns trigger
language plpgsql security invoker set search_path = public as $g$
begin
  if current_user <> 'authenticated' or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    %s
    return new;
  end if;
  if row(%s) is distinct from row(%s) then
    raise exception '신청 상태는 관리자만 바꿀 수 있어요' using errcode = '42501';
  end if;
  return new;
end $g$;$f$, ar_ins, newl, oldl);
      execute body;
      execute 'revoke all on function public.approval_requests_guard() from public, anon, authenticated';
      execute 'drop trigger if exists approval_requests_guard on public.approval_requests';
      execute 'create trigger approval_requests_guard before insert or update on public.approval_requests
               for each row execute function public.approval_requests_guard()';
      raise notice '③ approval_requests 보호 칸: %', array_to_string(ar_cols, ', ');
    end if;
  else
    raise notice '③ approval_requests 표가 없어 건너뜁니다.';
  end if;

  -- ④ approval-proof 저장소 --------------------------------------------------
  if not exists (select 1 from storage.buckets where id = 'approval-proof') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('approval-proof', 'approval-proof', false, 10485760);
    raise notice '④ approval-proof 저장소를 비공개로 만들었습니다.';
  elsif exists (select 1 from storage.buckets where id = 'approval-proof' and public) then
    -- 운영 코드는 서명 주소(createSignedUrls)로만 보여 주므로 비공개로 바꿔도 화면은 그대로
    update storage.buckets set public = false where id = 'approval-proof';
    raise notice '④ approval-proof 저장소가 공개였어서 비공개로 바꿨습니다.';
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and (coalesce(qual, '') || coalesce(with_check, '')) like '%approval-proof%') then
    execute $p$create policy "approval-proof: 본인 올리기" on storage.objects for insert to authenticated
      with check (bucket_id = 'approval-proof' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "approval-proof: 본인·관리자 읽기" on storage.objects for select to authenticated
      using (bucket_id = 'approval-proof' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))$p$;
    execute $p$create policy "approval-proof: 관리자 지우기" on storage.objects for delete to authenticated
      using (bucket_id = 'approval-proof' and public.is_admin())$p$;
    raise notice '④ approval-proof 정책 3개를 만들었습니다.';
  else
    raise notice '④ approval-proof 정책이 이미 있어 그대로 둡니다 (00 점검표 1단계 참고).';
  end if;

  -- ⑤-1 보안 정의 함수의 search_path 고정 -----------------------------------
  --   지금 브라우저 요청이 쓰는 경로(public, extensions)와 같게 고정 → 동작은 그대로
  for r in
    select p.oid::regprocedure as f
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.proconfig is null
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      and pg_has_role(current_user, p.proowner, 'MEMBER')  -- 내가 바꿀 수 있는 함수만
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', r.f);
    raise notice '⑤ search_path 고정: %', r.f;
  end loop;

  -- ⑤-2 트리거 전용 함수는 /rest/v1/rpc 로 직접 부를 일이 없음 → 직접 실행 권한만 회수
  --     (트리거는 실행 권한과 상관없이 그대로 동작)
  for r in
    select p.oid::regprocedure as f
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prorettype = 'trigger'::regtype
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      and pg_has_role(current_user, p.proowner, 'MEMBER')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.f);
  end loop;

  -- ⑤-3 색인 없는 외래 키 → 색인 만들기 (이름 끝이 _fkidx, 04_rollback이 이것만 지움)
  for r in
    select cl.relname as tbl, a.attname as col
    from pg_constraint con   -- 별칭을 c로 쓰면 위의 변수 c(record)와 겹침
    join pg_class cl on cl.oid = con.conrelid
    join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
    where con.contype = 'f' and array_length(con.conkey, 1) = 1
      and con.connamespace = 'public'::regnamespace
      and pg_has_role(current_user, cl.relowner, 'MEMBER')  -- 내가 바꿀 수 있는 표만
      and not exists (select 1 from pg_index i where i.indrelid = con.conrelid and i.indkey[0] = con.conkey[1])
  loop
    execute format('create index if not exists %I on public.%I (%I)',
                   left(r.tbl || '_' || r.col, 57) || '_fkidx', r.tbl, r.col);
    raise notice '⑤ 색인: %.%', r.tbl, r.col;
  end loop;
end
$apply$
$A1$;
  exception when others then
    raise exception E'적용 실패: % (%)', sqlerrm, sqlstate;
  end;
  select 'WRAP 만든 색인 ' || (select count(*) from pg_indexes where schemaname = 'public' and indexname like '%\_fkidx') || '개'
      || ' / search_path 고친 함수: ' || coalesce((select string_agg(p.proname, ', ') from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proconfig = array['search_path=public, extensions, pg_temp']), '없음')
      || ' / 트리거: ' || coalesce((select string_agg(tgname, ', ') from pg_trigger
           where tgname in ('aa_profiles_guard_self','user_presence_now','approval_requests_guard')), '없음')
    into extra;
  begin
    execute $V1$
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
$verify$
$V1$;
  exception when others then msg := sqlerrm;
  end;
  begin
    execute $R1$
do $rollback$
declare
  r record;
begin
  -- ① profiles 보호
  if to_regclass('public.profiles') is not null then
    execute 'drop trigger if exists aa_profiles_guard_self on public.profiles';
  end if;
  -- 다른 트리거가 이 함수를 쓰고 있으면 지우지 않고 멈춤 (cascade 쓰지 않음)
  execute 'drop function if exists public.profiles_guard_self()';

  -- ② 접속 시각
  if to_regclass('public.user_presence') is not null then
    execute 'drop trigger if exists user_presence_now on public.user_presence';
  end if;
  execute 'drop function if exists public.user_presence_now()';

  -- ③ 권한 신청
  if to_regclass('public.approval_requests') is not null then
    execute 'drop trigger if exists approval_requests_guard on public.approval_requests';
  end if;
  execute 'drop function if exists public.approval_requests_guard()';

  -- ④ 저장소 정책 3개 (02_apply가 만든 이름만). 저장소(버킷)와 올라간 파일은 지우지 않음
  execute 'drop policy if exists "approval-proof: 본인 올리기" on storage.objects';
  execute 'drop policy if exists "approval-proof: 본인·관리자 읽기" on storage.objects';
  execute 'drop policy if exists "approval-proof: 관리자 지우기" on storage.objects';
  -- 02_apply 전에 저장소가 '공개'였고 다시 공개로 돌려야 할 때만 아래 줄 앞의 -- 를 지우고 실행
  -- update storage.buckets set public = true where id = 'approval-proof';

  -- ⑤-1 02_apply가 고정한 search_path 풀기 (02_apply가 넣은 값과 똑같은 것만)
  for r in
    select p.oid::regprocedure as f from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proconfig = array['search_path=public, extensions, pg_temp']
  loop
    execute format('alter function %s reset search_path', r.f);
  end loop;

  -- ⑤-3 02_apply가 만든 색인 (이름 끝 _fkidx)
  for r in select indexname from pg_indexes where schemaname = 'public' and indexname like '%\_fkidx' loop
    execute format('drop index if exists public.%I', r.indexname);
  end loop;

  -- ⑤-2 트리거 함수 직접 실행 권한은 되돌리지 않음 (트리거는 권한과 상관없이 동작하고, 직접 부를 곳이 없음)
end
$rollback$
$R1$;
    extra := extra || ' / 되돌리기 뒤 남은 트리거: ' || coalesce((select string_agg(tgname, ', ') from pg_trigger
           where tgname in ('aa_profiles_guard_self','user_presence_now','approval_requests_guard')), '없음');
  exception when others then
    extra := extra || ' / 되돌리기 시험 실패: ' || sqlerrm;
  end;
  raise exception E'%\n%', extra, msg;
end
$wrap$;
