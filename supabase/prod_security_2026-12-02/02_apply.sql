-- ============================================================================
-- 02 보안 조치 적용 (운영 ZAVAPASS 프로젝트 SQL Editor에서 사용자가 직접 실행)
-- 클론2에 넣은 042·043·044와 같은 조치를 운영 표 구성에 맞춰 넣습니다.
--  ① profiles: 학생 본인이 이용 기간·AI 횟수·상태·권한 칸을 스스로 바꾸지 못하게
--  ② user_presence: '지금 접속' 시각을 서버 시각으로
--  ③ approval_requests: 학생이 신청할 때 상태를 '승인'으로 넣거나 나중에 바꾸지 못하게
--  ④ approval-proof 저장소: 비공개 + 본인 폴더만 올리기
--  ⑤ 보안 정의 함수 search_path 고정 · 트리거 전용 함수 직접 실행 막기 · 외래 키 색인
--
-- 안전장치
--  - 전체가 DO 블록 하나라 중간에 하나라도 실패하면 아무것도 바뀌지 않습니다.
--  - 표·칸·함수가 있는지 먼저 확인하고, 없는 것은 건너뜁니다.
--  - 관리자(is_admin), 보안 정의 함수(소유자 postgres), 서버 함수(service_role)는 그대로 통과합니다.
--    학생이 브라우저에서 직접 고칠 때(current_user = 'authenticated')만 막습니다.
--  - 되돌리려면 04_rollback.sql 을 실행합니다.
-- ============================================================================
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
$apply$;

-- 적용 결과 (이 표가 보이면 성공)
select '트리거' as "구분", c.relname || ' · ' || t.tgname as "이름", '있음' as "상태"
from pg_trigger t join pg_class c on c.oid = t.tgrelid
where c.relnamespace = 'public'::regnamespace and not t.tgisinternal
  and t.tgname in ('aa_profiles_guard_self','user_presence_now','approval_requests_guard')
union all
select '저장소', id, case when public then '공개 (확인 필요)' else '비공개' end
from storage.buckets where id = 'approval-proof'
union all
select '저장소 정책', policyname, cmd
from pg_policies where schemaname = 'storage' and tablename = 'objects'
  and (coalesce(qual, '') || coalesce(with_check, '')) like '%approval-proof%'
union all
select '만든 색인', count(*)::text || '개', '이름 끝 _fkidx'
from pg_indexes where schemaname = 'public' and indexname like '%\_fkidx'
union all
select '남은 경고', 'search_path 고정 안 된 보안 정의 함수', count(*)::text || '개'
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.proconfig is null
  and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');
