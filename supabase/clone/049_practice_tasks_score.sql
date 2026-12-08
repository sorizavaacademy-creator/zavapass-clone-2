-- 2026-12-08 DEV-04 2단계: 연습 과제에 '점수 기준' 칸 + 빠진 색인 하나 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- 왜: ① "70점 넘는 연습 3회"처럼 점수까지 넘어야 세는 과제를 내려고 (docs/dev-04-practice-tasks-review-2026-12-07.md 9절 후보)
--     ② Supabase 성능 점검 INFO: practice_tasks.created_by(낸 사람)에 색인이 없음 → 계정을 지울 때(on delete set null) 표 전체를 훑음
-- 무엇: practice_tasks에 칸 하나(min_score, 비우면 예전처럼 횟수만 셈) + 색인 하나. 정책·함수·다른 표는 그대로
--   min_score는 1~100 또는 비움. 이미 있는 과제는 모두 비움(null) → 지금 과제의 셈은 바뀌지 않음
-- 앱은 이 칸이 없을 때도 예전처럼 동작함(점수 기준 입력만 "아직 준비 중"으로 알림)
-- 한 묶음(begin~commit). 표를 새로 만들지 않으므로 SQL Editor가 ALTER TABLE을 덧붙이지 않음
-- 되돌리기: 049_practice_tasks_score_rollback.sql (점수 기준만 사라지고 과제는 그대로)
-- 운영(ZAVAPASS)에는 실행하지 않음

begin;

alter table public.practice_tasks add column if not exists min_score int;
alter table public.practice_tasks drop constraint if exists practice_tasks_min_score;
alter table public.practice_tasks add constraint practice_tasks_min_score check (min_score is null or min_score between 1 and 100);
comment on column public.practice_tasks.min_score is '2026-12-08 점수 기준: 이 점수 이상인 연습만 셈 (비우면 횟수만)';

create index if not exists practice_tasks_created_by_idx on public.practice_tasks (created_by);

commit;

-- 확인 (실행 뒤):
--   select column_name, data_type from information_schema.columns where table_name = 'practice_tasks' and column_name = 'min_score';  → min_score · integer
--   select indexname from pg_indexes where tablename = 'practice_tasks';  → practice_tasks_pkey · practice_tasks_due_on_idx · practice_tasks_created_by_idx
