-- 2026-12-02 DEV-02: 학생이 자기 profiles 행에서 이용 기간·AI 횟수·상태 같은 관리용 열을 스스로 바꾸지 못하게 막음
-- 문제: "profiles: 본인 고치기" 정책은 행 전체 수정을 허용하고, profiles_guard_roles는 role·scope_depts·is_admin·is_staff만 막았음
--       → 브라우저 콘솔에서 update({ access_until:'2099-12-31', ai_bonus:99999, status:'준비 중' })가 그대로 저장됐음
--       (서버 함수가 이 값을 믿고 기간 만료·AI 한도·이용 중지를 판단하므로 우회가 됨)
-- 방법: SECURITY INVOKER 트리거 → 학생이 직접 고칠 때만(current_user = 'authenticated') 막음
--       관리자(is_admin), 보안 정의 RPC(password_changed·set_user_role 등, 소유자 postgres로 실행), 서버 함수(service_role)는 그대로 통과
-- 가입할 때(INSERT)는 관리용 열을 기본값으로 되돌려 저장 (allowed_fields는 DEMO_AUTO_APPROVE 가입 흐름이 넣으므로 그대로 둠)

create or replace function public.profiles_guard_self() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if current_user <> 'authenticated' or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := '준비 중'; new.access_until := null; new.ai_override := null; new.ai_bonus := 0;
    new.tts_cap := null; new.tts_bonus := 0; new.tts_bonus_month := null;
    new.must_change_password := false; new.temp_password_at := null; new.password_changed_at := null;
    new.is_test := false;
    return new;
  end if;
  if (new.allowed_fields, new.status, new.access_until, new.ai_override, new.ai_bonus,
      new.tts_cap, new.tts_bonus, new.tts_bonus_month,
      new.must_change_password, new.temp_password_at, new.password_changed_at, new.is_test)
     is distinct from
     (old.allowed_fields, old.status, old.access_until, old.ai_override, old.ai_bonus,
      old.tts_cap, old.tts_bonus, old.tts_bonus_month,
      old.must_change_password, old.temp_password_at, old.password_changed_at, old.is_test) then
    raise exception '이용 기간·횟수·상태는 관리자만 바꿀 수 있어요' using errcode = '42501';
  end if;
  return new;
end $$;

revoke all on function public.profiles_guard_self() from public, anon, authenticated;

drop trigger if exists profiles_guard_self on public.profiles;
create trigger profiles_guard_self before insert or update on public.profiles
  for each row execute function public.profiles_guard_self();
