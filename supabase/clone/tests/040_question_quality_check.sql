-- 040 질문 품질 점검 테스트 (읽기 전용 · 클론2 ZAVAPASS-clone-2에서만 실행)
-- supabase/functions/_shared/qcheck.ts 의 정규식을 그대로 옮겨, AI가 다듬어 보관해 둔 문장(qb_polished)에 돌려 봄
-- qcheck.ts를 고치면 이 파일도 같이 고칠 것. 결과 정리: docs/ai-question-quality-2026-12-01.md
--
-- [1] 문장 하나씩 점검 → 걸린 문장과 이유
-- [2] 한 면접에 함께 나올 수 있는 두 칸 문장이 같은 주제인지 (예전 서버는 글자가 똑같을 때만 걸렀음)
-- [3] 직무·전공지식 후보 직무 일치율 (qb_pick_candidates, 040 이후)

-- ---------- [1] 문장 점검 ----------
with rx as (select
  '(지원(하신|한|하게\s?된|하시게\s?된)\s?(이유|동기|계기)|선택(하신|한)\s?(이유|계기)|입사(하고\s?싶은|하려는)\s?이유|지원\s?동기|why (did )?you (apply|applied)|why do you want to (join|work))'::text motive,
  -- 2026-12-02 hard에 '특정 학문 + your major', soft에 포트폴리오·대학원 대신·서포터즈 지원, vague(묻는 내용 없음) 추가. PostgreSQL에서 낱말 경계는 \m \M (qcheck.ts의 \b)
  '((이과|문과|비전공|공대|상경계?)\s?(전공자|출신)|(성적|학점)(이|은)?\s?(낮|안\s?좋|나쁜)|\m(economics|accounting|marketing|finance|physics|chemistry|biology)\M[^.?]{0,30}\myour major\M)'::text hard,
  '(휴학|공백\s?기|(직장|조직)\s?생활\s?(중|하면서|에서|을\s?하며)|상사|상급자|해외\s?(경험|생활|연수|봉사)|교환\s?학생|overseas|abroad|internship|previous (job|company)|포트폴리오(에|에서|의)\s?(기재|담긴|적은|넣은|정리한)|대학원\s?대신|(서포터즈|기자단|홍보대사)(에|로|으로)?\s?(지원|활동))'::text soft,
  '((answer|respond to) the interview questions|explain a specific situation|\myour (algorithm|code|solution)\M)'::text vague,
  '(있다면|있으면|있었다면|있었으면|경우|if you|if any|any )'::text cond,
  '(the email|this email|that email|the (picture|photo|image|graph|chart|article|document|video)|이\s?(사진|그림|자료|그래프|기사|문서|영상)(을|를|에|의)|위\s?(자료|그래프)|방금\s?(본|보신|들은|들으신))'::text ctx,
  '(이를|그것을|그\s?방법을|기술을|방법을|도구를|언어를|프레임워크를|알고리즘을|주제를|모델을|자료구조를)\s?선택'::text choice),   -- 기술·방법을 고른 이유는 지원 이유가 아님 (점검 전에 지움)
tok as (  -- 회사 이름 → 찾을 낱말 (qcheck.ts companyTokens와 같은 규칙)
  select key, t from (
    select c.key, btrim(regexp_replace(regexp_replace(x, '^구\s+', ''), '\s?등$', '')) t
      from qb_companies c,
           unnest(array[btrim(regexp_replace(regexp_replace(c.name, '\(.*?\)', ' ', 'g'), '\(주\)', '', 'g'))]
                  || coalesce(string_to_array(array_to_string(array(select (regexp_matches(c.name, '\(([^)]*)\)', 'g'))[1]), '·'), '·'), '{}')
                  || coalesce(string_to_array(array_to_string(array(select (regexp_matches(c.name, '\(([^)]*)\)', 'g'))[1]), ','), ','), '{}')) x
     where c.ver = 1) a
  where length(t) >= 2 and t <> '주' and t !~ '[·,]'
  union select c.key, regexp_replace(btrim(regexp_replace(c.name, '\(.*?\)', ' ', 'g')), '\s?그룹$', '') from qb_companies c where c.ver = 1 and btrim(regexp_replace(c.name, '\(.*?\)', ' ', 'g')) ~ '그룹$'),
p as (select p.*, case when p.target like 'grp:%' or p.target = 'all' then null else p.target end own from qb_polished p),
chk as (
  select p.target, p.qtype, p.text,
    case
      when p.qtype in ('경험·역량','인성·가치관','직무·전공지식','기업·산업','상황대처') and regexp_replace(p.text, rx.choice, '', 'gi') ~* rx.motive then '유형(지원 이유)'
      when p.text ~* rx.hard then '단정'
      when p.text ~* rx.soft and p.text !~* rx.cond then '단정'
      when p.text ~* rx.ctx then '맥락없음'
      when p.text ~* rx.vague then '내용없음'
      when exists (select 1 from tok o where o.key is distinct from p.own and strpos(p.text, o.t) > 0
                     and not exists (select 1 from tok m where m.key = p.own and strpos(m.t, o.t) > 0))
           and (p.own is null or not exists (select 1 from tok m where m.key = p.own and strpos(p.text, m.t) > 0)) then '다른회사'
      when p.target = 'grp:병원' and qb_role_group(p.text) <> '' then '세부직무(다른 직무 학생에게는 거름)'
    end issue
  from p, rx)
select issue, count(*) n, string_agg(target || ' [' || qtype || '] ' || text, E'\n' order by target) examples
  from chk where issue is not null group by issue order by n desc;

-- ---------- [2] 한 면접 안 주제 중복 (함께 나올 수 있는 칸끼리) ----------
with topics(k, re) as (values
  ('지원이유','(지원(하신|한|하게\s?된|하시게\s?된)\s?(이유|동기|계기)|선택(하신|한)\s?(이유|계기)|입사(하고\s?싶은|하려는)\s?이유|지원\s?동기|why (did )?you (apply|applied)|why do you want to (join|work))'),
  ('갈등','(갈등|의견\s?(충돌|차이|대립)|충돌|conflict|disagree)'),
  ('실패','(실패|좌절|fail)'),
  ('어려움','(어려웠던|어려움을|힘들었던|가장\s?힘든|극복|난관|역경|difficult)'),
  ('리더십','(리더십|리더\s?역할|leader)'),
  ('협업','(협업|협력|팀워크|teamwork|collaborat)'),
  ('장단점','((본인|자신|지원자|성격)[^.?]{0,8}(장점|단점|강점|약점|보완할\s?점)|^(장점|단점|강점|약점)|your (strength|weakness))'),
  ('가치관','(가치관|좌우명|values)'),
  ('자기계발','(자기\s?계발|자기\s?개발|역량을\s?키우)'),
  ('스트레스','(스트레스|소진|stress)'),
  ('직무이해','((직무|포지션|업무)(의|가|는|에서)?\s?(주요\s?)?(업무|역할|하는\s?일)|담당하게\s?될\s?업무)'),
  ('기업이해','(주요\s?사업|사업\s?(영역|방향|전략)|추진\s?(중인|한)\s?사업)')),
p as (select row_number() over () rid, target, qtype,
             regexp_replace(text, '(이를|그것을|그\s?방법을|기술을|방법을|도구를|언어를|프레임워크를|알고리즘을|주제를|모델을|자료구조를)\s?선택', '', 'gi') text
        from qb_polished where qtype not in ('자기소개','마무리')),
pairs as (   -- 같은 대상(회사·구분)에서 서로 다른 칸에 함께 뽑힐 수 있는 두 문장 (경험·역량·직무·전공지식은 같은 유형 두 칸도 있음)
  select a.target, a.qtype qa, a.text ta, b.qtype qb, b.text tb
    from p a join p b on a.target = b.target and a.rid < b.rid
   where a.qtype <> b.qtype or a.qtype in ('경험·역량','직무·전공지식')),
hit as (
  select pr.*, (select string_agg(k, ',') from topics t where pr.ta ~* t.re and pr.tb ~* t.re) shared,
         regexp_replace(pr.ta, '[^가-힣A-Za-z0-9]', '', 'g') = regexp_replace(pr.tb, '[^가-힣A-Za-z0-9]', '', 'g') same
    from pairs pr)
select count(*) "함께 나올 수 있는 문장 쌍",
       count(*) filter (where same) "예전 서버가 거르던 쌍(글자 같음)",
       count(*) filter (where shared is not null) "이제 거르는 쌍(같은 주제)",
       round(100.0 * count(*) filter (where shared is not null) / count(*), 1) "같은 주제 비율%"
  from hit;

-- 주제별 예시 (같은 대상·다른 칸)
with topics(k, re) as (values
  ('지원이유','(지원(하신|한|하게\s?된|하시게\s?된)\s?(이유|동기|계기)|선택(하신|한)\s?(이유|계기)|지원\s?동기)'),
  ('갈등','(갈등|의견\s?(충돌|차이|대립)|충돌)'),
  ('직무이해','((직무|포지션|업무)(의|가|는|에서)?\s?(주요\s?)?(업무|역할|하는\s?일)|담당하게\s?될\s?업무)'))
select t.k, a.target, a.qtype || ' | ' || a.text || '  ↔  ' || b.qtype || ' | ' || b.text pair
  from topics t join qb_polished a on a.text ~* t.re join qb_polished b on b.target = a.target and b.text ~* t.re and a.qtype < b.qtype
 where a.qtype not in ('자기소개','마무리') and b.qtype not in ('자기소개','마무리')
 order by t.k, a.target limit 12;

-- ---------- [3] 직무·전공지식 후보 직무 일치율 ----------
with sc as (select c.key co, c.grp, j.job from qb_companies c cross join (values ('인사/총무'),('디자인'),('금융/재무'),('데이터')) j(job) where c.ver = 1),
runs as (select sc.co, sc.job, c.* from sc cross join lateral qb_pick_candidates(1, '직무·전공지식', sc.co, sc.grp, sc.job, '{}'::text[], 7, null) c)
select count(distinct (r.co, r.job)) "상황 수", count(*) "후보 수", round(100.0 * count(*) filter (where q.job = r.job) / count(*), 1) "직무 일치%"
  from runs r join qb_questions q on q.ver = 1 and q.id = r.id;
