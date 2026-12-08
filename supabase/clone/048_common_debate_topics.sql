-- 2026-12-08 공통 토론·토의·발표 주제 24개 (클론2 ZAVAPASS-clone-2 `dofmvcvulvxzeclvvfoi`에만)
-- 왜: 클론2에는 토론 주제(qtype 'PT·토론')가 0개라 토론 연습이 빈 목록과 안내 글만 보였음 (docs/pc-check-2026-12-07.md 2절)
--     운영의 주제는 실제 기관 면접 후기에서 다시 쓴 것인데, 그 원본은 이 레포에 없음 → 실제 기관 이름을 붙여 지어내지 않고
--     '공통 토론 주제(예시)'라는 기관 하나에 직접 쓴 연습용 주제를 넣음 (basis에 '실제 후기 아님'을 적어 둠)
-- 무엇: 데이터만 넣음 (표·칸·정책·함수는 바꾸지 않음)
--   qb_addition_companies 1줄 (key 'DBT0', talent_id 'DBT-COMMON' — 실제 기관 번호가 아니라 면접 질문 고르기에는 연결되지 않음)
--   qb_additions 24줄 (HLR-9001~9024: 토론 10 · 토의 7 · 발표 7) — HLR 번호라 질문은행을 다시 넣어도(qb_additions_import) 지워지지 않음
--   qb_questions 24줄 (지금 쓰는 판에만) — 토론 목록 함수(list_review_questions·list_review_orgs)가 이 판에 있는 것만 보여 주므로
--   새 판으로 바꿀 때(qb_import_activate → qb_apply_additions)는 qb_additions에서 다시 넣어 주므로 그대로 이어짐
-- 면접 질문에 섞이지 않음: qtype 'PT·토론'은 면접 질문 고르기에서 쓰지 않고(09 skip), 기관 연결(qb_company_links)도 만들지 않음
-- 같은 파일을 두 번 실행해도 됨 (먼저 같은 번호를 지우고 넣음). 한 묶음(begin~commit)이라 하나라도 실패하면 아무것도 안 바뀜
-- 표를 새로 만들지 않으므로 SQL Editor가 ALTER TABLE을 덧붙이지 않음
-- 되돌리기: 048_common_debate_topics_rollback.sql
-- 운영(ZAVAPASS)에는 실행하지 않음

begin;

delete from public.qb_questions where id ~ '^HLR-90(0[1-9]|1[0-9]|2[0-4])$';
delete from public.qb_additions where company_key = 'DBT0';
delete from public.qb_addition_companies where key = 'DBT0';

insert into public.qb_addition_companies (key, name, grp, priority, talent_id, note)
values ('DBT0', '공통 토론 주제(예시)', '공통', 1, 'DBT-COMMON', '2026-12-08 직접 쓴 연습용 주제 (실제 기관 면접 후기 아님)');

insert into public.qb_additions (id, company_key, company, grp, priority, job, job_detail, rank, weight, qtype, question, rep, has_followup, orig_type, intent, eval_points, followups, basis, orig_id, src) values
('HLR-9001','DBT0','공통 토론 주제(예시)','공통',1,'공통','일하는 방식','신입',1.0,'PT·토론','토론 주제: 공공기관에 주 4일 근무제를 도입해야 한다',null,false,'토론','근무 제도 변화에 대한 균형 잡힌 판단','입장과 근거 | 국민 서비스에 주는 영향 | 반대 측 의견 존중',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-01','common_debate_topics_20261208'),
('HLR-9002','DBT0','공통 토론 주제(예시)','공통',1,'공통','채용·인사','신입',1.0,'PT·토론','토론 주제: 공공기관 블라인드 채용을 계속 유지해야 한다',null,false,'토론','공정성과 직무 적합성 사이의 판단','공정성 근거 | 직무 역량 확인 방법 | 보완책',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-02','common_debate_topics_20261208'),
('HLR-9003','DBT0','공통 토론 주제(예시)','공통',1,'공통','디지털 행정','신입',1.0,'PT·토론','토론 주제: 민원 상담을 AI 상담원으로 모두 바꿔야 한다',null,false,'토론','효율과 이용자 편의를 함께 보는 시각','효율 근거 | 디지털 취약계층 고려 | 단계적 도입 같은 대안',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-03','common_debate_topics_20261208'),
('HLR-9004','DBT0','공통 토론 주제(예시)','공통',1,'공통','지역 균형','신입',1.0,'PT·토론','토론 주제: 공공기관 지방 이전을 더 늘려야 한다',null,false,'토론','지역 균형 발전과 업무 효율의 판단','지역 효과 근거 | 업무 효율·인력 문제 | 현실적 대안',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-04','common_debate_topics_20261208'),
('HLR-9005','DBT0','공통 토론 주제(예시)','공통',1,'공통','교통·복지','신입',1.0,'PT·토론','토론 주제: 지역 대중교통 요금을 모두 무료로 해야 한다',null,false,'토론','복지 효과와 재정 부담의 판단','이용자 효과 | 재정 부담과 재원 | 대상 한정 같은 대안',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-05','common_debate_topics_20261208'),
('HLR-9006','DBT0','공통 토론 주제(예시)','공통',1,'공통','데이터·정보','신입',1.0,'PT·토론','토론 주제: 공공 데이터는 개인정보를 가린 뒤 모두 공개해야 한다',null,false,'토론','데이터 활용과 정보 보호의 판단','활용 가치 | 개인정보 위험 | 공개 기준과 절차',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-06','common_debate_topics_20261208'),
('HLR-9007','DBT0','공통 토론 주제(예시)','공통',1,'공통','일하는 방식','신입',1.0,'PT·토론','토론 주제: 재택근무를 상시 제도로 두어야 한다',null,false,'토론','업무 성과와 협업의 판단','업무 성과 근거 | 협업·소통 문제 | 업무별 기준',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-07','common_debate_topics_20261208'),
('HLR-9008','DBT0','공통 토론 주제(예시)','공통',1,'공통','채용·인사','신입',1.0,'PT·토론','토론 주제: 공공기관 성과연봉제를 확대해야 한다',null,false,'토론','동기 부여와 공정한 평가의 판단','동기 부여 효과 | 평가의 공정성 | 협업에 주는 영향',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-08','common_debate_topics_20261208'),
('HLR-9009','DBT0','공통 토론 주제(예시)','공통',1,'공통','환경','신입',1.0,'PT·토론','토론 주제: 일회용 컵 보증금제를 전국으로 넓혀야 한다',null,false,'토론','환경 효과와 소상공인 부담의 판단','환경 효과 근거 | 매장·소비자 부담 | 지원책',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-09','common_debate_topics_20261208'),
('HLR-9010','DBT0','공통 토론 주제(예시)','공통',1,'공통','사회','신입',1.0,'PT·토론','토론 주제: 청소년의 학교 안 휴대전화 사용을 법으로 제한해야 한다',null,false,'토론','규제와 자율의 판단','학습권·건강 근거 | 자율성과 기본권 | 학교 자율 규칙 같은 대안',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-10','common_debate_topics_20261208'),
('HLR-9011','DBT0','공통 토론 주제(예시)','공통',1,'공통','지역 균형','신입',1.0,'PT·토론','토의 주제: 지역 청년이 수도권으로 떠나는 것을 줄이기 위한 방안을 함께 정해 주세요',null,false,'토의','문제 원인을 나누고 실행 가능한 방안을 모으는 협업','원인 분석 | 실행 가능성 | 다른 의견 수용과 정리',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-11','common_debate_topics_20261208'),
('HLR-9012','DBT0','공통 토론 주제(예시)','공통',1,'공통','디지털 행정','신입',1.0,'PT·토론','토의 주제: 어르신들이 키오스크·앱 같은 디지털 서비스를 쉽게 쓰도록 돕는 방안을 함께 정해 주세요',null,false,'토의','이용자 입장에서 해결책을 찾는 태도','이용자 불편 이해 | 구체적 방안 | 비용과 실행 주체',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-12','common_debate_topics_20261208'),
('HLR-9013','DBT0','공통 토론 주제(예시)','공통',1,'공통','행정 서비스','신입',1.0,'PT·토론','토의 주제: 공공기관 민원 처리 기간을 줄이기 위한 방안을 함께 정해 주세요',null,false,'토의','업무 과정 개선 아이디어와 우선순위 판단','지연 원인 | 개선 방안의 우선순위 | 효과 측정',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-13','common_debate_topics_20261208'),
('HLR-9014','DBT0','공통 토론 주제(예시)','공통',1,'공통','조직 문화','신입',1.0,'PT·토론','토의 주제: 신입 직원이 조직에 빨리 적응하도록 돕는 방안을 함께 정해 주세요',null,false,'토의','조직 적응과 소통에 대한 이해','신입 입장의 어려움 | 선배·조직의 역할 | 바로 해 볼 수 있는 방안',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-14','common_debate_topics_20261208'),
('HLR-9015','DBT0','공통 토론 주제(예시)','공통',1,'공통','지역 행사','신입',1.0,'PT·토론','토의 주제: 지역 축제 방문객을 늘리면서 주민 불편은 줄이는 방안을 함께 정해 주세요',null,false,'토의','서로 다른 이해관계를 함께 고려하는 판단','방문객·주민 양쪽 입장 | 구체적 방안 | 의견 조율',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-15','common_debate_topics_20261208'),
('HLR-9016','DBT0','공통 토론 주제(예시)','공통',1,'공통','환경','신입',1.0,'PT·토론','토의 주제: 우리 기관에서 종이와 일회용품 사용을 줄이는 방안을 함께 정해 주세요',null,false,'토의','작은 실천을 조직 전체로 넓히는 방법','현재 쓰임 파악 | 실천 방안 | 구성원 참여 방법',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-16','common_debate_topics_20261208'),
('HLR-9017','DBT0','공통 토론 주제(예시)','공통',1,'공통','복지·안전','신입',1.0,'PT·토론','토의 주제: 폭염 때 홀로 사는 어르신 같은 취약계층을 보호하는 방안을 함께 정해 주세요',null,false,'토의','취약계층 보호를 위한 현실적 협력 방안','대상 파악 방법 | 기관·지역 협력 | 비상 연락 체계',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-17','common_debate_topics_20261208'),
('HLR-9018','DBT0','공통 토론 주제(예시)','공통',1,'공통','홍보','신입',1.0,'PT·토론','발표 주제: 지원한 기관을 알리기 위한 SNS 운영 전략을 발표해 주세요',null,false,'발표','기관 이해와 홍보 기획 능력','목표 대상 | 콘텐츠 방향 | 성과 측정',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-18','common_debate_topics_20261208'),
('HLR-9019','DBT0','공통 토론 주제(예시)','공통',1,'공통','행정 서비스','신입',1.0,'PT·토론','발표 주제: 1인 가구가 늘어나는 흐름에 맞춘 공공서비스 개선안을 발표해 주세요',null,false,'발표','사회 변화를 서비스로 연결하는 기획력','현황 근거 | 구체적 개선안 | 기대 효과',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-19','common_debate_topics_20261208'),
('HLR-9020','DBT0','공통 토론 주제(예시)','공통',1,'공통','지역 경제','신입',1.0,'PT·토론','발표 주제: 전통시장을 살리기 위한 방안을 발표해 주세요',null,false,'발표','지역 경제 문제를 구조적으로 보는 능력','문제 → 원인 → 해결 방안 → 기대 효과 | 실행 가능성',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-20','common_debate_topics_20261208'),
('HLR-9021','DBT0','공통 토론 주제(예시)','공통',1,'공통','디지털 행정','신입',1.0,'PT·토론','발표 주제: 기관 업무에 생성형 AI를 들여오는 계획을 발표해 주세요',null,false,'발표','새 기술 도입의 효과와 위험을 함께 보는 기획력','적용 업무 | 정보 보안·검증 | 단계별 계획',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-21','common_debate_topics_20261208'),
('HLR-9022','DBT0','공통 토론 주제(예시)','공통',1,'공통','환경','신입',1.0,'PT·토론','발표 주제: 탄소중립을 위해 기관이 할 수 있는 일을 발표해 주세요',null,false,'발표','환경 정책을 기관 업무로 연결하는 능력','현황 | 기관 차원의 실천안 | 성과 지표',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-22','common_debate_topics_20261208'),
('HLR-9023','DBT0','공통 토론 주제(예시)','공통',1,'공통','복지·안전','신입',1.0,'PT·토론','발표 주제: 저출생에 대응하는 지역 맞춤 정책을 발표해 주세요',null,false,'발표','사회 문제를 지역 상황에 맞게 푸는 기획력','지역 상황 분석 | 정책 내용 | 재원과 기대 효과',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-23','common_debate_topics_20261208'),
('HLR-9024','DBT0','공통 토론 주제(예시)','공통',1,'공통','보건의료','신입',1.0,'PT·토론','발표 주제: 병원이 멀리 있는 지역 주민의 의료 이용을 돕는 방안을 발표해 주세요',null,false,'발표','의료 접근성 문제에 대한 이해와 해결 방안','문제 현황 | 해결 방안(이동·원격 등) | 실행 주체와 비용',null,'직접 작성 (실제 면접 후기 아님 — 연습용 예시)','DBT-24','common_debate_topics_20261208');

-- 지금 쓰는 판의 질문은행에 넣기 (qb_apply_additions와 같은 칸 규칙, 이 24개만)
insert into public.qb_questions (ver, id, company_key, company, grp, priority, job, rank, year, recency, weight, difficulty, result, stage, qtype,
                                 question, rep, has_followup, freq_company, freq_total, rep_key, blocked)
select public.qb_active_ver(), a.id, a.company_key, a.company, a.grp, a.priority, a.job, a.rank, a.year, a.recency, a.weight, a.difficulty, a.result, a.stage, a.qtype,
       a.question, coalesce(a.rep, a.question), a.has_followup, 1, 1, public.qb_rep_key(coalesce(a.rep, a.question)),
       public.qb_block_reason(a.question || ' / ' || coalesce(a.rep, ''))
  from public.qb_additions a where a.company_key = 'DBT0' and public.qb_active_ver() is not null;

do $$ begin
  if public.qb_active_ver() is null then raise exception '사용 중인 질문은행 판이 없어 넣지 않았어요'; end if;
  if (select count(*) from public.qb_questions q where q.ver = public.qb_active_ver() and q.id ~ '^HLR-90' and q.blocked is null) <> 24 then
    raise exception '질문은행에 24개가 다 들어가지 않았어요(금지 낱말 검사에 걸림) — 아무것도 바꾸지 않고 취소';
  end if;
end $$;

commit;

-- 확인 (실행 뒤, 로그인한 화면에서만 보이는 함수라 여기서는 표로 셈):
--   select count(*) from public.qb_additions where company_key = 'DBT0';   → 24
--   select count(*) from public.qb_questions where ver = public.qb_active_ver() and id ~ '^HLR-90' and blocked is null;   → 24
