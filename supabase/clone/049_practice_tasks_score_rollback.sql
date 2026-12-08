-- 049 되돌리기 (클론2 `dofmvcvulvxzeclvvfoi`에만): 점수 기준 칸과 049가 만든 색인을 뺌. 과제는 그대로(점수 기준만 사라짐)
begin;
drop index if exists public.practice_tasks_created_by_idx;
alter table public.practice_tasks drop constraint if exists practice_tasks_min_score;
alter table public.practice_tasks drop column if exists min_score;
commit;
