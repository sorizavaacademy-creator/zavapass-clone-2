-- 040 AI 면접 질문 품질 (클론2 ZAVAPASS-clone-2 dofmvcvulvxzeclvvfoi 전용 · 운영·예전 클론 DB에는 실행하지 않음) — 2026-12-01
-- 클론2 데이터 점검 결과(docs/ai-question-quality-2026-12-01.md)에 따라 두 가지를 고침
--
-- ① 직무 맞춤 질문: 직무·전공지식 칸 후보를 고르는 순서
--    예전: 기업+직무 → 기업(모든 직무) → 같은 구분+직무 → 같은 구분 → 전체
--    → 회사×직무 2,540개 조합 중 62.7%는 그 회사에 그 직무 질문이 2개도 없어서, '같은 회사의 다른 직무' 질문이 나갔음
--      (예: 크래프톤·인사/총무 지원자에게 '퀵소트 시간 복잡도', 삼성전자·개발 지원자에게 '설비 업무가 무엇인지')
--    이제(직무·전공지식 + 직무를 골랐을 때만): 기업+직무 → 같은 구분+직무 → 전체 회사의 같은 직무(새 단계 6) → 기업 → 같은 구분 → 전체
--    다른 유형(자기소개·경험·역량 …)은 예전 순서 그대로
--
-- ② 금지 질문 낱말 보강 (qb_block_reason): 기존 분류에 빠져 있던 표현 4가지 → 원문 65건이 새로 걸림 (데이터로 모두 확인)
--    연애·결혼: "결혼하고 나서도 다닐 수 있는지", "배우자를 고른다면"
--    가족: "부모님이 반대하지 않으셨는지", "아버지 고민이 무엇인지", "부모님이 하시는 일"
--    정치: "존경하는 대통령"
--    병역: "군생활 중 힘들었던 점" (예전엔 '군대·군 복무'만 걸렸음)
--    질문은행을 엑셀에서 다시 넣어도 같은 기준으로 걸림. 서버 함수의 같은 규칙(_shared/qbank.ts BLOCK)도 함께 고침
--    ※ qb_polished(AI가 다듬어 둔 문장)는 지우지 않음 — 서버가 꺼낼 때마다 점검해서 걸리는 문장은 쓰지 않음(_shared/qcheck.ts)

create or replace function public.qb_block_reason(q text) returns text language sql immutable as $$
  select case
    when q ~ '(여자\s?친구|남자\s?친구|이성\s?친구|(^|[^장])애인|연애\s?(경험|하|중)|결혼\s?(계획|했|하셨|여부|하면|할\s?생각|은\s?언제|할\s?건)|결혼\s?(하고\s?(싶|나서|도|직장|계속)|한\s?뒤|후에?\s?(도|계속|일|근무))|어떤\s?사람과\s?결혼|배우자|기혼|미혼|출산\s?(계획|하면)|아이는\s?언제|자녀\s?(계획|가\s?있))' then '연애·결혼·출산'
    when q ~ '(부모님\s?(의\s?)?(직업|뭐\s?하|무슨\s?일)|(아버지|아버님|어머니|어머님)(는|께서|의)?\s?(직업|뭐\s?하|무슨\s?일)|(부모님|아버지|아버님|어머니|어머님|가족)(의|께서|이|은|들은)?\s?(걱정|고민|반대|직장|생각하는|어떻게\s?생각|하시는\s?일)|가족\s?(관계|소개|구성)|집안\s?(형편|환경|사정)|형제\s?관계|재산(?!권)|자가(인가|예요|야|에\s?사)|집이\s?자가|호구\s?조사)' then '가족 배경·재산'
    when q ~ '(몸무게|체중(이|은|이\s?얼마|\s?관리)|키(가|는|와)\s?(몇|어떻게|얼마)|외모\s?관리|화장(은|을)?\s?평소|문신|살\s?(좀\s?)?빼)' then '외모·신체'
    when q ~ '(종교(가|는|를|\s?있)|교회\s?다니|성당\s?다니|절에\s?다니|지지(하는)?\s?정당|정치\s?(성향|적\s?성향)|어느\s?정당|(존경하는|좋아하는|지지하는|싫어하는)\s?(대통령|정치인|정당))' then '종교·정치'
    when q ~ '(고향|어디\s?(사세요|살아|사시|살고)|집이\s?어디|사는\s?곳|거주지|출신\s?지역|지방대(라서|인데)|연고지)' then '출신지역·거주지·학벌'
    when q ~ '(몇\s?살|나이가\s?많은데|늦은\s?나이|나이가\s?어떻게|나이는\s?어떻게)' then '나이'
    when q ~ '(아픈\s?곳|아픈곳|건강\s?상태|건강은\s?괜찮|건강한지|질병이\s?있|지병|병력|장애가\s?있|장애\s?여부|정신과)' then '건강·장애'
    when q ~ '(주량|(^|[\s(,/])술(을|은)?\s?(잘|좋아|얼마|자주|마시|드시)|음주|흡연\s?(을|은|이|하|여부|자|시간|가능|구역)|담배\s?(는|를)?\s?(피우|피워|피세|피시|피는|피느|피냐|피나|끊|태우))' then '음주·흡연'
    when q ~ '((여자|여성)(인데|라서|이라서|로서\s?이\s?일)|(남자|남성)(인데|라서|이라서)|군대|병역|군\s?복무|전역|군필|미필|군\s?제대|제대\s?(후|했|하고|하셨|한)|군\s?생활|군\s?시절|군\s?경험|복무\s?(중|시절|경험))' then '성별·병역'
    when q ~ '((앞에|책상\s?위에?|눈앞에?)\s?(있는|놓인|놓여진|보이는)|(사진|그림|이미지)(을|를)?\s?(보고|보며|보여|묘사|설명|영어로)|영어로\s?(사진|그림)|지금\s?이\s?방|이\s?방(의|에|안)\s|면접장\s?(안|상황|풍경)|화이트보드|칠판|종이에\s|손\s?코딩|(이|그)\s?(펜|볼펜|물건|컵)(을|를)\s?(팔|판매|소개|설명|홍보))' then '온라인 진행불가'
    else null end;
$$;

-- 질문은행에서 새로 걸리는 질문 표시 (이미 표시된 것은 그대로)
update public.qb_questions
   set blocked = public.qb_block_reason(coalesce(question, '') || ' / ' || coalesce(rep, ''))
 where blocked is null
   and public.qb_block_reason(coalesce(question, '') || ' / ' || coalesce(rep, '')) is not null;

create or replace function public.qb_pick_candidates(p_ver integer, p_qtype text, p_company text, p_grp text, p_job text, p_exclude text[], p_n integer, p_role text default null::text)
 returns table(id text, company_key text, company text, rep text, question text, rep_key text, tier integer)
 language plpgsql stable security definer set search_path to 'public'
as $function$
declare picked text[] := coalesce(p_exclude, '{}'); t integer; r record; got integer := 0; rg text := public.qb_role_group(p_role);
        -- 단계: 1 기업+직종 · 2 기업 · 3 같은 구분+직종 · 4 같은 구분 · 5 전체 · 6 전체 회사의 같은 직종 (040)
        tiers integer[] := case when p_qtype = '직무·전공지식' and p_job is not null then array[1, 3, 6, 2, 4, 5] else array[1, 2, 3, 4, 5] end;
begin
  foreach t in array tiers loop
    exit when got >= p_n;
    continue when t in (1, 2) and p_company is null;
    continue when t in (1, 3, 6) and p_job is null;
    continue when t in (3, 4) and p_grp is null;
    for r in
      select x.* from (
        select distinct on (q.rep_key) q.id, q.company_key, q.company, q.rep, q.question, q.rep_key,
               -ln(greatest(random(), 1e-9)) / greatest(coalesce(q.weight, 0.15), 0.01) as s
          from public.qb_questions q
         where q.ver = p_ver and q.qtype = p_qtype and q.blocked is null and q.rep_key is not null
           and coalesce(q.rank, '') !~ '^(대리|과장|차장|부장|이사|주임/계장)'
           and (coalesce(q.question, '') || ' ' || coalesce(q.rep, '')) !~ '(이직|전\s?직장|이전\s?직장|직전\s?(회사|직장)|퇴사|현\s?직장|현재\s?(회사|직장)|전\s?회사|경력\s?(기술|사항)|경력사항|재직\s?중)'
           and not (q.rep_key = any(picked))
           and (t in (1, 2) or q.id !~ '^(ADD|HLQ)-' or q.company_key = 'HL00')
           and (rg = '' or q.grp is distinct from '병원' or q.id !~ '^(ADD|HLQ)-'
                -- 자기소개·지원동기처럼 모든 직무에 맞는 유형은 질문 문장에 다른 직무 이름이 있을 때만 빼고,
                -- 나머지 유형은 추가 질문의 세부 직무(qb_additions.job_detail)로 판단
                or (case when p_qtype in ('자기소개', '지원동기', '마무리', '입사후포부', '근무조건')
                         then public.qb_role_group(q.question)
                         else coalesce((select public.qb_role_group(a.job_detail) from public.qb_additions a where a.id = q.id), '') end)
                   in ('', rg)
                or ((case when p_qtype in ('자기소개', '지원동기', '마무리', '입사후포부', '근무조건')
                          then public.qb_role_group(q.question)
                          else coalesce((select public.qb_role_group(a.job_detail) from public.qb_additions a where a.id = q.id), '') end) = '기사공통'
                    and rg in ('방사선', '임상병리', '물리치료', '작업치료')))
           and case t when 1 then q.company_key = p_company and q.job = p_job
                      when 2 then q.company_key = p_company
                      when 3 then q.grp = p_grp and q.job = p_job
                      when 4 then q.grp = p_grp
                      when 6 then q.job = p_job
                      else true end
         order by q.rep_key, s) x
      order by x.s limit (p_n - got)
    loop
      id := r.id; company_key := r.company_key; company := r.company; rep := r.rep; question := r.question; rep_key := r.rep_key; tier := t;
      picked := picked || r.rep_key; got := got + 1;
      return next;
    end loop;
  end loop;
end $function$;
