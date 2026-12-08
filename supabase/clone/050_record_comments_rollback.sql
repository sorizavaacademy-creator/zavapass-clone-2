-- 050 되돌리기 (클론2 `dofmvcvulvxzeclvvfoi`에만): record_comments 표를 지움 — 교직원이 남긴 한마디가 모두 사라짐 (학생 면접 기록·계정은 그대로)
-- 지우기 전에 남은 한마디를 백업하려면 먼저: select * from public.record_comments;  → 결과를 backups/에 저장
begin;
drop table if exists public.record_comments;
commit;
