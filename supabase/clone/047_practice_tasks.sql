-- 2026-12-07 DEV-04 교직원 연습 과제: 새 표 practice_tasks (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- 왜: 교직원·학과 담당이 학생에게 "기관·직무 맞춤 면접 3회" 같은 연습 과제를 내고, 누가 했는지 확인하려고.
--     진행은 이미 저장되는 interview_records(created_at·purpose·company_id)로 세므로 학생 쪽 쓰기 표는 만들지 않음
--     검토 문서: docs/dev-04-practice-tasks-review-2026-12-07.md · 시안: docs/dev-04-practice-tasks-mockup.html
-- 무엇: 표 하나(practice_tasks) + 색인 하나 + 보안 정책 4개(읽기·쓰기·고치기·지우기 하나씩). 다른 표·함수·정책은 건드리지 않음
--   읽기   관리자·교직원: 모두 / 학과 담당: 대상 학과가 모두 맡은 학과 안인 과제 / 누구나(학생): 켜진 과제 중 '모든 학생'이거나 내 학과가 든 것
--   쓰기   관리자·교직원: 낸 사람 = 나 / 학과 담당: 낸 사람 = 나 + 대상 학과를 비울 수 없고 맡은 학과 안에서만 / 학생: 안 됨
--   고치기 관리자·교직원: 모두 / 학과 담당: 내가 낸 것만, 고친 뒤에도 맡은 학과 안 / 학생: 안 됨
--   지우기 관리자·교직원: 모두 / 학과 담당: 내가 낸 것만 / 학생: 안 됨
--   쓰는 함수는 지금 있는 is_admin()·is_manager()·my_role()뿐(새 DB 함수 없음). 학과는 본인 profiles 줄(지금 정책으로 읽힘)에서 읽음
--   정책은 046처럼 표·명령마다 하나씩, auth.uid()는 (select auth.uid())로 감쌈(045) → Supabase 경고가 새로 생기지 않음
-- 한 묶음(begin~commit)이라 하나라도 실패하면 아무것도 안 바뀜
-- Supabase SQL Editor는 새 표를 보면 끝에 'ALTER TABLE practice_tasks ENABLE ROW LEVEL SECURITY'를 덧붙여 실행함 — 이 파일은 이미 켜 두므로 그 줄도 오류 없이 지나감
-- 되돌리기: 047_practice_tasks_rollback.sql (표를 지움 — 과제 기록이 사라짐. 학생 면접 기록은 그대로)
-- 시험: tests/047_practice_tasks.sql — 학생·학과 담당·교직원·관리자로 읽기·쓰기·고치기·지우기를 해 보고 바로 취소(남는 것 없음)
-- 운영(ZAVAPASS)에는 실행하지 않음

begin;

create table public.practice_tasks (
  id           bigint generated always as identity primary key,
  title        text not null check (char_length(btrim(title)) between 1 and 60),
  memo         text check (memo is null or char_length(memo) <= 300),
  kind         text not null check (kind in ('any','major','job')),
  company_id   text,
  company_name text,
  need         int  not null check (need between 1 and 10),
  starts_on    date not null,
  due_on       date not null,
  depts        text[],
  active       boolean not null default true,
  created_by   uuid default auth.uid() references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint practice_tasks_dates check (due_on >= starts_on and due_on <= starts_on + 366),
  constraint practice_tasks_company check (kind = 'job' or company_id is null),
  constraint practice_tasks_depts check (depts is null or cardinality(depts) between 1 and 200)
);
comment on table public.practice_tasks is '2026-12-07 DEV-04 교직원이 낸 연습 과제. kind: any(복습 빼고 모든 면접)·major(전공·경험)·job(기관·직무, company_id가 있으면 그 기관만). depts null = 모든 학생. 진행은 interview_records로 셈';
create index practice_tasks_due_on_idx on public.practice_tasks (due_on);

alter table public.practice_tasks enable row level security;

create policy "practice_tasks: 읽기 (관리자·교직원·학과 담당·대상 학생)" on public.practice_tasks as permissive for select to authenticated using (is_admin() OR is_manager() OR ((my_role() = 'dept') AND (depts IS NOT NULL) AND (depts <@ COALESCE((SELECT p.scope_depts FROM public.profiles p WHERE p.id = (SELECT auth.uid())), '{}'::text[]))) OR (active AND ((depts IS NULL) OR ((SELECT p.dept FROM public.profiles p WHERE p.id = (SELECT auth.uid())) = ANY (depts)))));
create policy "practice_tasks: 쓰기 (관리자·교직원·학과 담당)" on public.practice_tasks as permissive for insert to authenticated with check ((created_by = (SELECT auth.uid())) AND (is_admin() OR is_manager() OR ((my_role() = 'dept') AND (depts IS NOT NULL) AND (depts <@ COALESCE((SELECT p.scope_depts FROM public.profiles p WHERE p.id = (SELECT auth.uid())), '{}'::text[])))));
create policy "practice_tasks: 고치기 (관리자·교직원·낸 학과 담당)" on public.practice_tasks as permissive for update to authenticated using (is_admin() OR is_manager() OR ((my_role() = 'dept') AND (created_by = (SELECT auth.uid())))) with check (is_admin() OR is_manager() OR ((my_role() = 'dept') AND (created_by = (SELECT auth.uid())) AND (depts IS NOT NULL) AND (depts <@ COALESCE((SELECT p.scope_depts FROM public.profiles p WHERE p.id = (SELECT auth.uid())), '{}'::text[]))));
create policy "practice_tasks: 지우기 (관리자·교직원·낸 학과 담당)" on public.practice_tasks as permissive for delete to authenticated using (is_admin() OR is_manager() OR ((my_role() = 'dept') AND (created_by = (SELECT auth.uid()))));

commit;

-- 확인 (실행 뒤): select count(*) from pg_policies where tablename = 'practice_tasks';  → 4
--                select relrowsecurity from pg_class where relname = 'practice_tasks';  → true
