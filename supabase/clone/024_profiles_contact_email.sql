-- 2026-11-09b 연락용 이메일 칸 (2026-12-01부터 로그인도 이메일로 하므로 로그인 이메일과 같은 값을 넣음)
alter table public.profiles add column if not exists contact_email text;
alter table public.profiles drop constraint if exists profiles_contact_email_chk;
alter table public.profiles add constraint profiles_contact_email_chk
  check (contact_email is null or (length(contact_email) <= 120 and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'));
comment on column public.profiles.contact_email is '비밀번호 찾기용 이메일 (로그인 아이디 아님)';
