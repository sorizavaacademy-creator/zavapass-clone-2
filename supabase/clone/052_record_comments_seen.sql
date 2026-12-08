-- 2026-12-08 교직원 한마디 '읽음' (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만) — 050·051 record_comments에 이어서
-- 왜: 지금은 학생이 한마디를 읽었는지 학생 기기에만 기억돼서(zp_rc_seen) 교직원은 알 수 없고, 다른 기기로 로그인하면 알림이 다시 뜸 (사용자 "2번 진행해")
-- 무엇:
--   ① 칸 하나 seen_at(학생이 처음 읽은 때) — 비어 있으면 아직 안 읽음. 교직원 기록 창에 '읽음 · 날짜' / '아직 안 읽음'
--   ② DB 함수 record_comments_seen(번호들): 학생 본인 한마디 중 아직 안 읽은 것만 지금 시각으로 표시하고, 표시한 개수를 돌려줌
--      표 권한·정책은 그대로(학생에게 고치기 권한을 주면 글 칸까지 열리므로 함수로만) — 답장 읽음 feedback_reply_seen(005)과 같은 방법
--      SECURITY DEFINER지만 할 수 있는 일은 '내 한마디의 읽은 때를 한 번 채우기'뿐. 번호는 한 번에 300개까지. 로그인한 사람만 부를 수 있음
--      (보안 점검의 '로그인한 사람이 부를 수 있는 SECURITY DEFINER' 안내가 1건 늘어남 — 본인 행만 고치므로 문제 아님)
--   ③ 051 트리거 함수를 고쳐 새로 쓸 때 읽은 때도 비움(교직원이 '읽음'으로 꾸밀 수 없게). 교직원은 읽은 때 칸에 고치기 권한이 없음(051: body만)
--      한마디를 고쳐도 읽은 때는 그대로 둠
-- 한 묶음(begin~commit). 표를 새로 만들지 않으므로 SQL Editor가 ALTER TABLE을 덧붙이지 않음
-- 되돌리기: 052_record_comments_seen_rollback.sql (함수·칸을 빼고 트리거 함수를 051 때로)
-- 시험: tests/052_record_comments_seen.sql — 학생·남의 학생·교직원·로그인 안 함으로 읽음 표시를 해 보고 바로 취소(남는 것 없음)
-- 운영(ZAVAPASS)에는 실행하지 않음

begin;

alter table public.record_comments add column if not exists seen_at timestamptz;
comment on column public.record_comments.seen_at is '2026-12-08 학생이 처음 읽은 때 (비면 아직 안 읽음). record_comments_seen 함수만 채움';

create or replace function public.record_comments_touch() returns trigger language plpgsql security invoker set search_path = '' as $f$
begin
  if tg_op = 'INSERT' then new.edited_at := null; new.seen_at := null;   -- 새로 쓸 때 고친 때·읽은 때를 미리 적어 둘 수 없게 (052)
  elsif new.body is distinct from old.body then new.edited_at := now(); end if;
  return new;
end $f$;
revoke execute on function public.record_comments_touch() from public, anon, authenticated;

create or replace function public.record_comments_seen(p_ids bigint[]) returns integer language sql security definer set search_path = '' as $f$
  with u as (
    update public.record_comments set seen_at = now()
    where id = any(p_ids[1:300]) and student_id = (select auth.uid()) and seen_at is null
    returning 1)
  select count(*)::int from u;
$f$;
revoke all on function public.record_comments_seen(bigint[]) from public, anon;
grant execute on function public.record_comments_seen(bigint[]) to authenticated;

commit;

-- 확인 (실행 뒤):
--   select column_name from information_schema.columns where table_name = 'record_comments' and column_name = 'seen_at';  → seen_at
--   select has_function_privilege('anon', 'public.record_comments_seen(bigint[])', 'execute'), has_function_privilege('authenticated', 'public.record_comments_seen(bigint[])', 'execute');  → false · true
