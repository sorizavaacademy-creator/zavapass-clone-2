-- 052 되돌리기 (클론2 `dofmvcvulvxzeclvvfoi`에만): 한마디 '읽음'을 빼고 051 때로
-- 읽은 때(seen_at) 칸이 사라짐 — 남긴 한마디·고친 때는 그대로. 앱은 예전처럼 학생 기기에 읽은 것을 기억함
begin;
drop function if exists public.record_comments_seen(bigint[]);
create or replace function public.record_comments_touch() returns trigger language plpgsql security invoker set search_path = '' as $f$
begin
  if tg_op = 'INSERT' then new.edited_at := null;   -- 새로 쓸 때 고친 때를 미리 적어 둘 수 없게
  elsif new.body is distinct from old.body then new.edited_at := now(); end if;
  return new;
end $f$;
revoke execute on function public.record_comments_touch() from public, anon, authenticated;
alter table public.record_comments drop column if exists seen_at;
commit;
-- 확인: select count(*) from information_schema.columns where table_name = 'record_comments' and column_name = 'seen_at';  → 0
