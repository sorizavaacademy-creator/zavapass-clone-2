-- 041 다듬은 질문 보관함(qb_polished) 문장 1개 바로잡기 (클론2 ZAVAPASS-clone-2 dofmvcvulvxzeclvvfoi 전용 · 2026-12-02)
--
-- 문제: 질문은행 원문 Q001585(삼성전자 · 영어)
--         "회사에 고객사가 오셨다면 차를 주차하고 들어오는 과정을 영어로 이야기 해보세요"
--       = 찾아온 손님을 주차장에서 사무실까지 영어로 안내해 보라는 역할극 질문인데,
--       예전에 AI가 다듬으면서 "손님의 차를 주차하는 과정을 설명하라"로 뜻이 바뀌어 보관함에 남았음.
--       키가 없는 동안에는 보관함 문장을 그대로 쓰므로 삼성전자 영어 칸에 이 어색한 문장이 나갈 수 있었음.
-- 수정: 원문 뜻대로 다시 씀 (질문 자체는 정상이라 막지 않음). 서버 질문 점검(qcheck.ts questionIssue) 통과 확인.
--
-- 백업 (고치기 전 행 그대로)
--   key     = '회사에고객사가오셨다면차를주차하고들어오는과정을영어로이야기해보세요|SS01'
--   rep_key = '회사에고객사가오셨다면차를주차하고들어오는과정을영어로이야기해보세요'
--   target  = 'SS01', qtype = '영어', lang = 'en'
--   text    = 'In English, please describe the process from parking a visiting client''s car to entering the office.'

update qb_polished
   set text = 'Imagine a client is visiting our office. In English, how would you guide them from the parking lot to the meeting room?'
 where key = '회사에고객사가오셨다면차를주차하고들어오는과정을영어로이야기해보세요|SS01'
   and text = 'In English, please describe the process from parking a visiting client''s car to entering the office.';

-- 되돌리기
-- update qb_polished
--    set text = 'In English, please describe the process from parking a visiting client''s car to entering the office.'
--  where key = '회사에고객사가오셨다면차를주차하고들어오는과정을영어로이야기해보세요|SS01';
