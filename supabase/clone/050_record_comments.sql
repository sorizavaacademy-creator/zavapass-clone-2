-- 2026-12-08 DEV-04 2단계: 교직원이 학생 면접 기록에 한마디 남기기 — 새 표 record_comments (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- 왜: 교직원·학과 담당이 학생의 면접 기록(답변)을 보고 "두 번째 답에서 근거가 좋았어요" 같은 한마디를 남기면 학생이 자기 기록에서 봄
--     지금 있는 staff_notes(교직원 메모)는 교직원끼리만 보는 것이라 학생에게 보이지 않음 → 학생도 읽는 표를 따로 둠
--     검토 문서: docs/dev-04-practice-tasks-review-2026-12-07.md 9절 '② 교직원이 답변에 한마디 남기기'
-- 무엇: 표 하나(record_comments) + 색인 셋 + 보안 정책 3개(읽기·쓰기·지우기 하나씩, 고치기 없음 — 고치려면 지우고 다시 씀)
--   읽기   학생: 내 기록에 남은 것 / 관리자: 모두 / 교직원·학과 담당: 볼 수 있는 학생(can_see_user — 학과 담당은 맡은 학과 학생)
--   쓰기   관리자·교직원·학과 담당만, 쓴 사람 = 나, 볼 수 있는 학생의 기록이고 그 기록이 정말 그 학생 것일 때만 / 학생: 안 됨
--   지우기 쓴 사람 또는 관리자
--   쓰는 함수는 지금 있는 is_admin()·is_school_staff()·can_see_user()뿐(새 DB 함수 없음). auth.uid()는 (select auth.uid())로 감쌈(045)
--   학생 기록·계정을 지우면 한마디도 같이 지워짐(on delete cascade), 쓴 교직원 계정을 지우면 한마디는 남고 쓴 사람만 비움
-- 한 묶음(begin~commit)이라 하나라도 실패하면 아무것도 안 바뀜
-- Supabase SQL Editor는 새 표를 보면 끝에 'ALTER TABLE record_comments ENABLE ROW LEVEL SECURITY'를 덧붙여 실행함 — 이 파일은 이미 켜 두므로 그 줄도 오류 없이 지나감
-- 되돌리기: 050_record_comments_rollback.sql (표를 지움 — 남긴 한마디가 사라짐. 학생 면접 기록은 그대로)
-- 시험: tests/050_record_comments.sql — 학생·학과 담당·교직원·관리자로 읽기·쓰기·지우기를 해 보고 바로 취소(남는 것 없음)
-- 운영(ZAVAPASS)에는 실행하지 않음

begin;

create table public.record_comments (
  id           bigint generated always as identity primary key,
  record_id    uuid not null references public.interview_records(id) on delete cascade,
  student_id   uuid not null references auth.users(id) on delete cascade,
  author_id    uuid default auth.uid() references auth.users(id) on delete set null,
  author_name  text check (author_name is null or char_length(author_name) <= 40),
  answer_index int  check (answer_index is null or answer_index between 0 and 200),
  body         text not null check (char_length(btrim(body)) between 1 and 500),
  created_at   timestamptz not null default now()
);
comment on table public.record_comments is '2026-12-08 교직원이 학생 면접 기록에 남긴 한마디 (학생 본인도 읽음). answer_index null = 기록 전체에, 숫자 = 그 답변에';
create index record_comments_student_idx on public.record_comments (student_id, created_at desc);
create index record_comments_record_idx on public.record_comments (record_id);
create index record_comments_author_idx on public.record_comments (author_id);

alter table public.record_comments enable row level security;

create policy "record_comments: 읽기 (본인·관리자·볼 수 있는 교직원)" on public.record_comments as permissive for select to authenticated using ((student_id = (SELECT auth.uid())) OR is_admin() OR (is_school_staff() AND can_see_user(student_id)));
create policy "record_comments: 쓰기 (관리자·볼 수 있는 교직원)" on public.record_comments as permissive for insert to authenticated with check ((author_id = (SELECT auth.uid())) AND (is_admin() OR (is_school_staff() AND can_see_user(student_id))) AND (EXISTS (SELECT 1 FROM public.interview_records r WHERE r.id = record_comments.record_id AND r.user_id = record_comments.student_id)));
create policy "record_comments: 지우기 (쓴 사람·관리자)" on public.record_comments as permissive for delete to authenticated using ((author_id = (SELECT auth.uid())) OR is_admin());

commit;

-- 확인 (실행 뒤): select count(*) from pg_policies where tablename = 'record_comments';  → 3
--                select relrowsecurity from pg_class where relname = 'record_comments';  → true
