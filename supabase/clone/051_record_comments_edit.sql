-- 2026-12-08 교직원 한마디 고치기 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만) — 050 record_comments에 이어서
-- 왜: 050은 고치기 정책이 없어 오타 하나도 지우고 다시 써야 했음 (사용자 요청 "한마디 고치기 넣어")
-- 무엇:
--   ① 칸 하나 edited_at(고친 때) — 비어 있으면 안 고친 것. 앱이 '(고침)'으로 보여 줌
--   ② 고칠 수 있는 칸을 글(body) 하나로 좁힘
--      지금은 Supabase 기본값으로 anon·authenticated에 모든 칸 UPDATE 권한이 열려 있음(정책이 없어 실제로는 아무도 못 고쳤음)
--      → 표 전체 UPDATE를 거두고 authenticated에만 글 칸을 줌. 기록·학생·질문 번호·쓴 사람·쓴 때·고친 때는 누구도 고칠 수 없음
--   ③ 고치면 DB가 edited_at을 지금 시각으로 채움, 새로 쓸 때는 비움 (트리거 record_comments_touch — 앱이 시각을 속일 수 없음)
--   ④ 고치기 정책 하나: 쓴 사람만 (관리자도 남이 쓴 글은 못 고침 — 지우기는 050대로 관리자도 됨)
--      고친 뒤에도 그 학생을 볼 수 있어야 함 (맡은 학과에서 빠진 학과 담당은 예전 글을 못 고침)
--   새 DB 함수는 트리거 함수 하나뿐(SECURITY INVOKER, search_path 고정, 앱에서 부를 수 없음). auth.uid()는 (select auth.uid())로 감쌈(045)
-- 한 묶음(begin~commit). 표를 새로 만들지 않으므로 SQL Editor가 ALTER TABLE을 덧붙이지 않음
-- 되돌리기: 051_record_comments_edit_rollback.sql (고친 때 칸·트리거·정책을 빼고 권한을 050 때로)
-- 시험: tests/051_record_comments_edit.sql — 쓴 사람·남·학생·관리자·로그인 안 함으로 고쳐 보고 바로 취소(남는 것 없음)
-- 운영(ZAVAPASS)에는 실행하지 않음

begin;

alter table public.record_comments add column if not exists edited_at timestamptz;
comment on column public.record_comments.edited_at is '2026-12-08 고친 때 (비면 안 고침). 트리거가 채움';

revoke update on public.record_comments from anon, authenticated;
grant update (body) on public.record_comments to authenticated;

create or replace function public.record_comments_touch() returns trigger language plpgsql security invoker set search_path = '' as $f$
begin
  if tg_op = 'INSERT' then new.edited_at := null;   -- 새로 쓸 때 고친 때를 미리 적어 둘 수 없게
  elsif new.body is distinct from old.body then new.edited_at := now(); end if;
  return new;
end $f$;
revoke execute on function public.record_comments_touch() from public, anon, authenticated;

drop trigger if exists record_comments_touch on public.record_comments;
create trigger record_comments_touch before insert or update on public.record_comments for each row execute function public.record_comments_touch();

drop policy if exists "record_comments: 고치기 (쓴 사람)" on public.record_comments;
create policy "record_comments: 고치기 (쓴 사람)" on public.record_comments as permissive for update to authenticated using ((author_id = (SELECT auth.uid()))) with check ((author_id = (SELECT auth.uid())) AND (is_admin() OR (is_school_staff() AND can_see_user(student_id))));

commit;

-- 확인 (실행 뒤):
--   select cmd from pg_policies where tablename = 'record_comments' order by cmd;  → DELETE · INSERT · SELECT · UPDATE
--   select column_name from information_schema.column_privileges where table_name = 'record_comments' and grantee = 'authenticated' and privilege_type = 'UPDATE' order by 1;  → body
