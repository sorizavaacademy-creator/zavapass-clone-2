-- ============================================================================
-- 04 원래대로 되돌리기 (02_apply를 적용한 뒤 로그인·가입·신청 등에 문제가 생겼을 때만 실행)
-- 02_apply가 만든 것만 지웁니다. 다른 표·데이터는 건드리지 않습니다.
-- 전체가 DO 블록 하나라 중간에 실패하면 아무것도 바뀌지 않습니다.
-- ============================================================================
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
$rollback$;

select '되돌림 완료' as "결과",
       (select count(*) from pg_trigger where tgname in ('aa_profiles_guard_self','user_presence_now','approval_requests_guard'))
         as "남은 트리거(0이어야 함)";
