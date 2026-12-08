-- 051 되돌리기 (클론2 `dofmvcvulvxzeclvvfoi`에만): 한마디 고치기를 빼고 050 때로
-- 고친 때(edited_at) 칸이 사라짐 — 고친 글 자체는 그대로 남음. 남긴 한마디·학생 기록은 그대로
-- 권한도 050 때(Supabase 기본값: anon·authenticated 표 전체 UPDATE, 정책이 없어 실제로는 못 고침)로 돌려놓음
begin;
drop policy if exists "record_comments: 고치기 (쓴 사람)" on public.record_comments;
drop trigger if exists record_comments_touch on public.record_comments;
drop function if exists public.record_comments_touch();
revoke update (body) on public.record_comments from authenticated;
grant update on public.record_comments to anon, authenticated;
alter table public.record_comments drop column if exists edited_at;
commit;
-- 확인: select count(*) from pg_policies where tablename = 'record_comments';  → 3
