-- ============================================================================
-- 00 사전 점검 (읽기만 함 · 아무것도 바꾸지 않음)
-- 운영 ZAVAPASS 프로젝트의 SQL Editor에서 실행 → 나온 표를 그대로 복사해 Claude에게 붙여 주세요.
-- SQL Editor는 마지막 결과 하나만 보여 주므로, 모든 점검을 표 하나로 모았습니다.
--   단계 | 항목 | 결과 | 설명
-- '위험' 이 붙은 줄이 있으면 02_apply.sql을 실행하기 전에 먼저 알려 주세요.
-- ============================================================================
with
-- 필요한 함수가 보안 정의(security definer)인지, search_path가 고정됐는지
fn as (
  select p.oid, p.proname, p.prosecdef, p.proconfig,
         pg_get_function_identity_arguments(p.oid) as args,
         pg_get_function_result(p.oid) as res,
         p.prosrc
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
),
col as (
  select table_name, column_name, data_type, column_default, is_nullable
  from information_schema.columns where table_schema = 'public'
),
fk as (  -- 색인이 없는 외래 키
  select c.conrelid::regclass::text as tbl, a.attname as colname
  from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
  where c.contype = 'f' and array_length(c.conkey, 1) = 1
    and c.connamespace = 'public'::regnamespace
    and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])
),
rows as (
  -- ── 1. 꼭 있어야 하는 것 ──
  select 1 as o, '1 기본' as step, 'profiles 표' as item,
         case when to_regclass('public.profiles') is null then '없음 (위험: 멈춤)' else '있음' end as result,
         '없으면 02_apply가 아무것도 하지 않고 멈춤' as note
  union all
  select 1, '1 기본', 'is_admin() 함수',
         coalesce((select case when prosecdef then '있음 · 보안 정의' else '있음 · 보안 정의 아님 (확인 필요)' end
                   from fn where proname = 'is_admin' and args = '' limit 1), '없음 (위험: 멈춤)'),
         '관리자 판단에 씀. 없으면 02_apply가 멈춤'
  union all
  select 1, '1 기본', 'password_changed() 함수',
         coalesce((select case when prosecdef then '있음 · 보안 정의' else '있음 · 보안 정의 아님 → 비밀번호 칸은 보호하지 않음' end
                   from fn where proname = 'password_changed' limit 1), '없음'),
         '임시 비밀번호를 바꾼 뒤 부르는 함수. 보안 정의가 아니면 학생 본인 권한으로 칸을 바꾸므로 그 칸들은 막지 않음'
  union all
  select 1, '1 기본', 'user_presence.updated_at',
         case when exists (select 1 from col where table_name='user_presence' and column_name='updated_at') then '있음' else '없음 (②는 건너뜀)' end,
         '지금 접속 시각을 서버 시각으로'
  union all
  select 1, '1 기본', 'approval_requests 표',
         case when to_regclass('public.approval_requests') is null then '없음 (③은 건너뜀)' else
           '있음 · 칸: ' || (select string_agg(column_name, ', ' order by column_name) from col where table_name='approval_requests') end,
         '권한 신청 표'
  union all
  select 1, '1 기본', 'approval-proof 저장소',
         coalesce((select case when public then '있음 · 공개 (위험: 02_apply가 비공개로 바꿈)' else '있음 · 비공개' end
                   from storage.buckets where id = 'approval-proof'), '없음 → 02_apply가 비공개로 만듦'),
         '합격 증빙 캡처. 운영 코드는 서명 주소(createSignedUrls)만 씀'
  union all
  select 1, '1 기본', 'approval-proof 저장소 정책',
         coalesce((select string_agg(policyname || ' [' || cmd || ']', ' / ')
                   from pg_policies where schemaname='storage' and tablename='objects'
                     and (coalesce(qual,'') || coalesce(with_check,'')) like '%approval-proof%'), '없음 → 02_apply가 3개 만듦'),
         '본인 폴더 올리기 · 본인/관리자 읽기 · 관리자 지우기'

  -- ── 2. profiles 칸 (보호할 칸이 실제로 있는지) ──
  union all
  select 2, '2 profiles 칸', column_name,
         data_type || case when is_nullable='NO' then ' · 비울 수 없음' else '' end
           || ' · 기본값: ' || coalesce(column_default, '없음'),
         case when column_name in ('allowed_fields','status','access_until','ai_override','ai_bonus','tts_cap','tts_bonus',
                                   'tts_bonus_month','must_change_password','temp_password_at','password_changed_at','is_test',
                                   'is_admin','is_staff','role','scope_depts')
              then '보호할 칸 (학생 본인은 못 바꿈)' else '' end
  from col where table_name = 'profiles'

  -- ── 3. 표별 보안 정책 ──
  union all
  select 3, '3 정책', tablename || ' · ' || policyname,
         cmd || ' · ' || array_to_string(roles, ','),
         'using: ' || coalesce(qual, '-') || ' | check: ' || coalesce(with_check, '-')
  from pg_policies where schemaname = 'public' and tablename in ('profiles','user_presence','approval_requests')

  -- ── 4. 이미 있는 트리거 ──
  union all
  select 4, '4 트리거', c.relname || ' · ' || t.tgname,
         pg_get_triggerdef(t.oid),
         case when pr.prosecdef then '함수: 보안 정의' else '함수: 보안 정의 아님' end
  from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
  join pg_proc pr on pr.oid = t.tgfoid
  where n.nspname = 'public' and not t.tgisinternal and c.relname in ('profiles','user_presence','approval_requests')

  -- ── 5. profiles를 고치는 함수 (보안 정의가 아니면 학생 권한으로 실행됨 → 02 적용 뒤 막힐 수 있음) ──
  union all
  select 5, '5 profiles 고치는 함수', proname || '(' || args || ')',
         case when prosecdef then '보안 정의 (영향 없음)' else '보안 정의 아님 (확인 필요)' end,
         case when proconfig is null then 'search_path 고정 안 됨' else array_to_string(proconfig, ',') end
  from fn
  where prosrc ~* '(update|insert\s+into)\s+(public\.)?profiles' and res <> 'trigger'

  -- ── 6. 보안 위험 ──
  union all
  select 6, '6 위험', 'RLS가 꺼진 표: ' || c.relname, '위험', '로그인 안 한 사람도 읽고 쓸 수 있을 수 있음 → 알려 주세요'
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  union all
  select 6, '6 위험', '누구나 쓰기 가능한 정책: ' || tablename || ' · ' || policyname, cmd || ' · ' || array_to_string(roles, ','),
         'using: ' || coalesce(qual, '-') || ' | check: ' || coalesce(with_check, '-')
  from pg_policies
  where schemaname = 'public' and cmd in ('INSERT','UPDATE','DELETE','ALL')
    and (roles && array['anon','public']::name[]) and (coalesce(qual,'true') = 'true' and coalesce(with_check,'true') = 'true')
  union all
  select 6, '6 위험', '보안 정의 함수 search_path 고정 안 됨: ' || proname || '(' || args || ')', '02_apply가 고정함', ''
  from fn where prosecdef and proconfig is null

  -- ── 7. 이미 이상한 값이 들어가 있는지 (학생이 스스로 바꿨을 가능성) ──
  union all
  select 7, '7 데이터', '전체 계정 수', count(*)::text, '' from public.profiles
  union all
  select 7, '7 데이터', '관리자 수', count(*)::text, '관리자 목록에 모르는 사람이 있는지 확인'
  from public.profiles p where (to_jsonb(p) ->> 'is_admin')::boolean
  union all
  select 7, '7 데이터', '관리자: ' || coalesce(to_jsonb(p) ->> 'name', '(이름 없음)'), p.id::text, ''
  from public.profiles p where (to_jsonb(p) ->> 'is_admin')::boolean
  union all
  select 7, '7 데이터', '이용 기간이 2년 넘게 남은 학생', count(*)::text, '관리자가 준 기간이 아니면 학생이 스스로 늘렸을 수 있음'
  from public.profiles p where not coalesce((to_jsonb(p) ->> 'is_admin')::boolean, false)
    and (to_jsonb(p) ->> 'access_until')::timestamptz > now() + interval '2 years'
  union all
  select 7, '7 데이터', 'AI 추가 횟수 100 이상 학생', count(*)::text, '관리자가 준 값인지 확인'
  from public.profiles p where not coalesce((to_jsonb(p) ->> 'is_admin')::boolean, false)
    and coalesce((to_jsonb(p) ->> 'ai_bonus')::numeric, 0) >= 100

  -- ── 8. 색인 없는 외래 키 (02_apply가 만듦) ──
  union all
  select 8, '8 색인', tbl || '.' || colname, '색인 없음 → 02_apply가 만듦', '계정 삭제·본인 기록 조회가 행이 늘수록 느려짐'
  from fk
)
select step as "단계", item as "항목", result as "결과", note as "설명"
from rows order by o, step, item;
