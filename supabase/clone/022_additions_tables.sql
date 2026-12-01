-- 022 추가 질문·기관 후기 요약을 담을 빈 표와 함수 (2026-12-01)
-- 예전 022·025 파일에서 표 구조와 함수만 남기고, 특정 학교 자료(질문·기관·후기)는 모두 뺌.
-- 뒤 파일(023 qb_pick_candidates, 026 후기 질문 연습, 039 AI 관련 질문)이 이 표를 쓰므로 순서대로 실행해야 함.
--
-- 1) qb_additions: 추가 질문 원본 보관. 엑셀 질문은행 열 + 추가 6열(원래 유형·질문 의도·평가 포인트·예상 꼬리질문·근거·원본 ID)
-- 2) qb_addition_companies: 엑셀 질문은행에 없는 기관을 따로 둘 때 씀
-- 3) qb_apply_additions(판): 사용 중인 판의 qb_questions에 추가 질문을 넣음 (ADD·HLQ·HLR 번호)
-- 4) qb_import_activate: 엑셀을 다시 넣어 새 판으로 바꿀 때 추가 질문도 함께 넣음
-- 5) company_review_stats: 기관별 면접 후기 요약(숫자만) → get_company_pack의 'reviews'
-- 추가 질문 넣기 함수 qb_additions_import는 039에서 만듦

create table if not exists public.qb_additions (
  id text primary key,
  company_key text not null, company text, grp text, priority integer,
  job text, job_detail text, rank text, year integer, recency text, weight numeric,
  difficulty text, result text, stage text, qtype text not null,
  question text not null, rep text, has_followup boolean not null default false,
  orig_type text, intent text, eval_points text, followups text, basis text, orig_id text, src text,
  active boolean not null default true, updated_at timestamptz not null default now()
);
create table if not exists public.qb_addition_companies (
  key text primary key, name text not null, grp text, priority integer, talent_id text, note text
);
alter table public.qb_additions enable row level security;
alter table public.qb_addition_companies enable row level security;
drop policy if exists "관리자 읽기" on public.qb_additions;           create policy "관리자 읽기" on public.qb_additions for select to authenticated using (public.is_admin());
drop policy if exists "관리자 읽기" on public.qb_addition_companies;  create policy "관리자 읽기" on public.qb_addition_companies for select to authenticated using (public.is_admin());

-- 추가 질문을 한 판에 넣기 (같은 번호는 새로 고침, 추가분에서 빠진 번호는 지움)
create or replace function public.qb_apply_additions(p_ver integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_q integer; n_co integer; n_ln integer;
begin
  if p_ver is null then return jsonb_build_object('판', null); end if;
  insert into public.qb_companies (ver, key, name, grp, priority, review_count, q_count, recent_count)
  select p_ver, c.key, c.name, c.grp, c.priority, 0, (select count(*) from public.qb_additions a where a.company_key = c.key and a.active), 0
    from public.qb_addition_companies c
  on conflict (ver, key) do update set q_count = excluded.q_count;
  get diagnostics n_co = row_count;
  insert into public.qb_company_links (talent_id, company_key, how)
  select c.talent_id, c.key, 'manual' from public.qb_addition_companies c where c.talent_id is not null
  on conflict do nothing;
  get diagnostics n_ln = row_count;
  delete from public.qb_questions q where q.ver = p_ver and (q.id like 'ADD-%' or q.id like 'HLQ-%' or q.id like 'HLR-%');
  insert into public.qb_questions (ver, id, company_key, company, grp, priority, job, rank, year, recency, weight, difficulty, result, stage, qtype,
                                   question, rep, has_followup, freq_company, freq_total, rep_key, blocked)
  select p_ver, a.id, a.company_key, a.company, a.grp, a.priority, a.job, a.rank, a.year, a.recency, a.weight, a.difficulty, a.result, a.stage, a.qtype,
         a.question, coalesce(a.rep, a.question), a.has_followup, 1, 1, public.qb_rep_key(coalesce(a.rep, a.question)),
         public.qb_block_reason(a.question || ' / ' || coalesce(a.rep, ''))
    from public.qb_additions a where a.active;
  get diagnostics n_q = row_count;
  return jsonb_build_object('판', p_ver, '넣은_질문', n_q, '새_기업', n_co, '새_연결', n_ln);
end $$;
revoke all on function public.qb_apply_additions(integer) from public, anon, authenticated;

-- 엑셀을 다시 넣어 새 판으로 바꿀 때도 추가 질문을 함께 넣음 (015의 함수에 한 줄 더함)
create or replace function public.qb_import_activate(p_ver integer, p_token text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cur integer := public.qb_active_ver(); n_ex integer; n_lo integer; n_add jsonb;
begin
  if not public.qb_can_import(p_token) then raise exception '관리자만 할 수 있어요' using errcode = '42501'; end if;
  if not exists (select 1 from public.qb_imports where ver = p_ver and status in ('checked', 'old', 'active')) then raise exception '검사를 통과한 판만 바꿀 수 있어요'; end if;
  n_add := public.qb_apply_additions(p_ver);
  insert into public.app_settings (key, value, updated_at) values ('qbank', jsonb_build_object('active', p_ver, 'prev', case when cur = p_ver then null else cur end, 'at', now()), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  update public.qb_imports set status = 'old' where status = 'active' and ver <> p_ver;
  update public.qb_imports set status = 'active', activated_at = now() where ver = p_ver;
  delete from public.qb_company_links where how in ('exact', 'loose');
  insert into public.qb_company_links (talent_id, company_key, how)
  select t.id, c.key, 'exact' from public.qb_companies c join public.company_talent t on t.name = c.name where c.ver = p_ver
  on conflict do nothing;
  get diagnostics n_ex = row_count;
  insert into public.qb_company_links (talent_id, company_key, how)
  select t.id, c.key, 'loose' from public.qb_companies c join public.company_talent t
      on replace(t.name, ' ', '') = replace(regexp_replace(c.name, '\s*\(.*\)$', ''), ' ', '')
      or replace(regexp_replace(t.name, '\s*\(.*\)$', ''), ' ', '') = replace(regexp_replace(c.name, '\s*\(.*\)$', ''), ' ', '')
   where c.ver = p_ver and not exists (select 1 from public.qb_company_links l where l.company_key = c.key)
  on conflict do nothing;
  get diagnostics n_lo = row_count;
  return jsonb_build_object('사용_중', p_ver, '바로_전', cur, '이름_같은_연결', n_ex, '비슷한_이름_연결', n_lo, '추가분', n_add,
    '연결_없는_기업', (select coalesce(jsonb_agg(c.name), '[]'::jsonb) from public.qb_companies c where c.ver = p_ver and not exists (select 1 from public.qb_company_links l where l.company_key = c.key)));
end $$;

-- 기관별 면접 후기 요약
create table if not exists public.company_review_stats (
  company_id text primary key, stats jsonb not null, source text, data_date date not null default current_date, updated_at timestamptz not null default now()
);
alter table public.company_review_stats enable row level security;
drop policy if exists "관리자 읽기" on public.company_review_stats;
create policy "관리자 읽기" on public.company_review_stats for select to authenticated using (public.is_admin());

-- get_company_pack에 기관별 후기 요약 (019의 needs_review·collection은 그대로 둠)
create or replace function public.get_company_pack(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'talent', jsonb_build_object('id', t.id, 'name', t.name, 'category', t.category, 'talent_type', t.talent_type,
               'keywords', t.keywords, 'keyword_meanings', t.keyword_meanings, 'summary', t.summary, 'themes', t.themes,
               'verify_status', t.verify_status, 'reference_only', t.reference_only, 'merge_planned', t.merge_planned,
               'needs_review', t.needs_review),
    'process', (select jsonb_build_object('provide_level', p.provide_level, 'stages', p.stages, 'interview_types', p.interview_types,
               'detail', p.detail, 'base_posting', p.base_posting, 'posted_month', p.posted_month,
               'group_common', p.group_common, 'secondary_source', p.secondary_source)
               from public.company_interview_process p where p.company_id = t.id),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('seq', q.seq, 'question', q.question, 'linked_talent', q.linked_talent,
                                                              'eval_point', q.eval_point, 'basis', q.basis) order by q.seq)
                           from public.company_interview_question q where q.company_id = t.id), '[]'::jsonb),
    'collection', (select public.ic_target_json(l.target_key) from public.interview_target_talent l where l.talent_id = t.id),   -- 019 면접 자료 수집 그대로
    'reviews', (select r.stats || jsonb_build_object('data_date', r.data_date) from public.company_review_stats r where r.company_id = t.id))
  from public.company_talent t
  where t.id = p_id and auth.uid() is not null;
$$;
revoke all on function public.get_company_pack(text) from public, anon;
grant execute on function public.get_company_pack(text) to authenticated;
