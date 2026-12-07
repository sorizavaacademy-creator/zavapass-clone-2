-- 2026-12-07 047_practice_tasks.sql 되돌리기 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- practice_tasks 표와 그 정책·색인을 지움. 교직원이 낸 과제 기록은 사라지고, 학생 면접 기록(interview_records)은 그대로
-- 지우기 전에 과제가 있으면 먼저 백업: select * from public.practice_tasks order by id;  (결과를 backups/에 저장)
-- 앱은 표가 없으면 '연습 과제' 칸에 "아직 준비 중이에요"를 보이고, 학생 홈은 과제 카드 없이 예전과 같음
-- 운영(ZAVAPASS)에는 실행하지 않음

begin;
drop table if exists public.practice_tasks;
commit;

-- 확인: select to_regclass('public.practice_tasks');  → null
