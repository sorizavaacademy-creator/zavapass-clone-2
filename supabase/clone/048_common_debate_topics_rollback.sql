-- 048 되돌리기 (클론2 `dofmvcvulvxzeclvvfoi`에만): 048이 넣은 공통 토론 주제 24개와 기관 1줄을 뺌
-- 다른 질문·기관·학생의 토론 연습 기록(debate_practice)은 그대로 (연습 기록에는 주제 글만 남아 있음)
begin;
delete from public.qb_questions where id ~ '^HLR-90(0[1-9]|1[0-9]|2[0-4])$';
delete from public.qb_additions where company_key = 'DBT0';
delete from public.qb_addition_companies where key = 'DBT0';
commit;
-- 확인: select count(*) from public.qb_additions where company_key = 'DBT0';  → 0
