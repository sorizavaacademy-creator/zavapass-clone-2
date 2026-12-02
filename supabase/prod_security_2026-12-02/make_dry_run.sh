#!/usr/bin/env bash
# 02_apply · 03_verify · 04_rollback 의 DO 블록을 묶어 01_dry_run.sql 을 다시 만듭니다.
# 02·03·04 중 하나라도 고치면 이 파일을 실행하세요:  bash make_dry_run.sh
set -euo pipefail
cd "$(dirname "$0")"
blk(){ sed -n "/^do \\\$$2\\\$/,/^\\\$$2\\\$;/p" "$1" | sed '$ s/;$//'; }
A=$(blk 02_apply.sql apply); V=$(blk 03_verify.sql verify); R=$(blk 04_rollback.sql rollback)
[ -n "$A" ] && [ -n "$V" ] && [ -n "$R" ] || { echo "DO 블록을 찾지 못했어요" >&2; exit 1; }
cat > 01_dry_run.sql <<EOF
-- ============================================================================
-- 01 미리 해 보기 (실제로는 아무것도 바뀌지 않음)
-- 02_apply → 03_verify → 04_rollback 을 차례로 해 본 뒤, 마지막에 일부러 오류를 내서 전부 취소합니다.
-- 운영 DB에 02를 넣기 전에, 운영 표 구성에서 오류 없이 들어가는지와 시험 결과를 먼저 봅니다.
-- 결과는 빨간 '오류' 칸에 나옵니다. 빨간색이 정상이고, 그 글을 그대로 복사해 Claude에게 붙여 주세요.
--   첫 줄 'WRAP' 뒤: 적용 직후 상태 (만들 색인 수 · 고칠 함수 · 트리거) / 되돌리기 뒤 상태
--   그 아래: 03_verify의 시험 결과 ([통과] / [문제] / [건너뜀])
--   '적용 실패:' 로 시작하면 02_apply가 운영 구조에서 실패한 것 → 그 글을 알려 주세요
-- 이 파일은 make_dry_run.sh 가 02·03·04의 DO 블록을 그대로 묶어 만든 것입니다. 직접 고치지 마세요.
-- ============================================================================
do \$wrap\$
declare msg text; extra text;
begin
  begin
    execute \$A1\$
$A
\$A1\$;
  exception when others then
    raise exception E'적용 실패: % (%)', sqlerrm, sqlstate;
  end;
  select 'WRAP 만든 색인 ' || (select count(*) from pg_indexes where schemaname = 'public' and indexname like '%\_fkidx') || '개'
      || ' / search_path 고친 함수: ' || coalesce((select string_agg(p.proname, ', ') from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proconfig = array['search_path=public, extensions, pg_temp']), '없음')
      || ' / 트리거: ' || coalesce((select string_agg(tgname, ', ') from pg_trigger
           where tgname in ('aa_profiles_guard_self','user_presence_now','approval_requests_guard')), '없음')
    into extra;
  begin
    execute \$V1\$
$V
\$V1\$;
  exception when others then msg := sqlerrm;
  end;
  begin
    execute \$R1\$
$R
\$R1\$;
    extra := extra || ' / 되돌리기 뒤 남은 트리거: ' || coalesce((select string_agg(tgname, ', ') from pg_trigger
           where tgname in ('aa_profiles_guard_self','user_presence_now','approval_requests_guard')), '없음');
  exception when others then
    extra := extra || ' / 되돌리기 시험 실패: ' || sqlerrm;
  end;
  raise exception E'%\n%', extra, msg;
end
\$wrap\$;
EOF
echo "01_dry_run.sql 을 다시 만들었어요 ($(wc -l < 01_dry_run.sql)줄)"
