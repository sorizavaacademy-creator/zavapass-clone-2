// 실행: node scripts/tests/check_sql_052.js
// 2026-12-08 supabase/clone/052(한마디 읽음)와 되돌리기·시험 SQL이 정한 대로인지 글자로 확인 (DB에 보내지 않음)
//   - 읽은 때 칸 하나 · 표 권한·정책은 그대로(학생에게 고치기 권한을 주지 않음) · 함수 record_comments_seen만 채움(내 것·안 읽은 것만·300개까지)
//   - 트리거 함수는 새로 쓸 때 읽은 때도 비움(051 동작은 그대로) · 표를 만들지 않음 · 되돌리기는 052가 넣은 것만
const fs = require('fs'), path = require('path');
const { checker } = require('./lib/app');
const { ok, done } = checker();
const dir = path.join(__dirname, '..', '..', 'supabase', 'clone');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const code = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const files = { f: '052_record_comments_seen.sql', b: '052_record_comments_seen_rollback.sql', t: 'tests/052_record_comments_seen.sql' };
const S = {}, C = {}; for (const [k, f] of Object.entries(files)) { S[k] = read(f); C[k] = code(S[k]); }
const f51 = code(read('051_record_comments_edit.sql'));

for (const [k, f] of Object.entries(files)) ok(!/aqkukxcjcbfxqfesmuva|yiuraowvnadqdrnysdce/.test(S[k]) && /dofmvcvulvxzeclvvfoi/.test(S[k]), `${f}: 클론2 전용이라고 적혀 있고 운영·예전 클론 주소 없음`);
for (const k of ['f', 'b']) ok(/^\s*begin;/m.test(C[k]) && /^\s*commit;/m.test(C[k]) && C[k].indexOf('begin;') < C[k].lastIndexOf('commit;'), `${files[k]}: begin~commit 한 묶음`);
for (const k of ['f', 'b', 't']) ok(!/\bcreate\s+(temp(orary)?\s+)?table\b/i.test(C[k]) && !/\r/.test(S[k]), `${files[k]}: 표를 만들지 않음 · 줄 끝 LF`);

console.log('[052] 한마디 읽음');
{ const F = C.f;
  ok(/alter table public\.record_comments add column if not exists seen_at timestamptz;/.test(F) && (F.match(/\balter table\b/gi) || []).length === 1 && !/drop (table|column)/i.test(F), '052: 읽은 때(seen_at) 칸 하나 · 다른 칸·표는 그대로');
  ok(!/\b(grant update|revoke update|create policy|drop policy|alter policy)\b/i.test(F), '052: 표 권한·정책은 그대로 (학생에게 고치기 권한을 주면 글 칸까지 열림)');
  const fn = (F.match(/create or replace function public\.record_comments_seen\(p_ids bigint\[\]\)[\s\S]*?\$f\$;/) || [''])[0];
  ok(/returns integer language sql security definer set search_path = ''/.test(fn), '052 함수: 개수를 돌려줌 · search_path 고정');
  ok(/update public\.record_comments set seen_at = now\(\)/.test(fn) && /where id = any\(p_ids\[1:300\]\) and student_id = \(select auth\.uid\(\)\) and seen_at is null/.test(fn), '052 함수: 내 한마디만 · 아직 안 읽은 것만(처음 읽은 때 그대로) · 300개까지');
  ok(!/\b(body|edited_at|author_id|record_id|delete|insert)\b/i.test(fn.replace(/record_comments_seen/g, '')), '052 함수: 읽은 때 말고는 바꾸지 않음');
  ok(/revoke all on function public\.record_comments_seen\(bigint\[\]\) from public, anon;/.test(F) && /grant execute on function public\.record_comments_seen\(bigint\[\]\) to authenticated;/.test(F), '052 함수: 로그인한 사람만 부를 수 있음');
  const tg = (F.match(/create or replace function public\.record_comments_touch\(\)[\s\S]*?end \$f\$;/) || [''])[0], tg51 = (f51.match(/create or replace function public\.record_comments_touch\(\)[\s\S]*?end \$f\$;/) || [''])[0];
  ok(/if tg_op = 'INSERT' then new\.edited_at := null; new\.seen_at := null;/.test(tg) && /elsif new\.body is distinct from old\.body then new\.edited_at := now\(\); end if;/.test(tg) && /security invoker set search_path = ''/.test(tg), '052 트리거 함수: 새로 쓸 때 읽은 때도 비움 · 고치면 고친 때 (051 동작 그대로) · 고쳐도 읽은 때는 그대로');
  ok(tg.replace(/ new\.seen_at := null;/, '').replace(/\s+--.*$/gm, '') === tg51.replace(/\s+--.*$/gm, ''), '052 트리거 함수: 051과 다른 곳은 읽은 때 비우기 한 줄뿐');
  ok(/revoke execute on function public\.record_comments_touch\(\) from public, anon, authenticated;/.test(F) && !/create trigger|drop trigger/i.test(F), '052: 트리거는 051 것 그대로 · 트리거 함수는 앱에서 못 부름');
  ok((F.match(/create or replace function/gi) || []).length === 2 && !/\b(insert into|delete from|truncate|update public\.(?!record_comments set seen_at))/i.test(F), '052: 함수 둘(읽음·트리거) 말고 데이터·다른 것은 건드리지 않음');
}

console.log('[052] 되돌리기');
{ const B = C.b, tg = (B.match(/create or replace function public\.record_comments_touch\(\)[\s\S]*?end \$f\$;/) || [''])[0], tg51 = (f51.match(/create or replace function public\.record_comments_touch\(\)[\s\S]*?end \$f\$;/) || [''])[0];
  ok(/drop function if exists public\.record_comments_seen\(bigint\[\]\);/.test(B) && /alter table public\.record_comments drop column if exists seen_at;/.test(B), '되돌리기: 함수·읽은 때 칸을 뺌');
  ok(tg.replace(/\s+--.*$/gm, '') === tg51.replace(/\s+--.*$/gm, ''), '되돌리기: 트리거 함수를 051 때와 같게');
  ok(B.indexOf('create or replace function public.record_comments_touch') < B.indexOf('drop column if exists seen_at') && !/drop table|delete from|truncate|drop trigger|drop policy|grant|revoke update/i.test(B), '되돌리기: 트리거 함수를 먼저 바꾼 뒤 칸을 뺌 · 한마디·정책·권한은 그대로');
}

console.log('[052] 시험 SQL');
{ const T = C.t;
  ok(/raise exception using errcode = 'ZVRB1';/.test(T) && /exception when sqlstate 'ZVRB1' then null;/.test(T) && !/^\s*commit;/m.test(T), '시험: 끝에 일부러 실패시켜 그 자리에서 취소 · commit 없음');
  ok(/column_name = 'seen_at'\) then return 'X · 052를 먼저 실행해 주세요/.test(T), '시험: 052 전이면 먼저 실행하라고 알림');
  const rows = T.split('\n').filter(l => /^\s*\['(학생A|학생B|학과 담당A|교직원|관리자|로그인 안 함)', '(읽음|읽은)/.test(l));
  const exp = (who, what) => ((rows.find(l => l.includes(`['${who}', '${what}'`)) || '').match(/, '([^']+)'\],?\]?;?$/) || [])[1];
  ok(rows.length >= 13, `시험: 읽음 확인 ${rows.length}줄`);
  ok(exp('학생A', '읽음 표시 내 한마디 2개') === '2' && exp('학생B', '읽음 표시 내 한마디') === '2' && exp('학생A', '읽음 표시 섞어서(내 것만 셈)') === '1', '시험: 학생은 내 한마디만 표시');
  ok(exp('학생A', '읽음 표시 남의 한마디') === '0' && exp('학과 담당A', '읽음 표시 (학생 아님)') === '0' && exp('교직원', '읽음 표시 (학생 아님)') === '0' && exp('관리자', '읽음 표시 (학생 아님)') === '0', '시험: 남의 한마디·교직원·관리자는 0');
  ok(['학생A|읽은 때 직접 고치기', '학과 담당A|읽은 때 직접 고치기 내가 쓴 것', '교직원|읽은 때 직접 고치기 내가 쓴 것'].every(x => exp(...x.split('|')) === 'E42501') && exp('로그인 안 함', '읽음 표시') === 'E42501', '시험: 읽은 때를 직접 고치면 권한 없음 · 로그인 안 함은 못 부름');
  ok(exp('학생A', '읽음 표시 300개 넘으면 뒤는 무시') === '0' && exp('학생A', '읽음 표시 빈 목록') === '0', '시험: 300개 넘는 뒤·빈 목록은 0');
  ok(/새로 쓴 글 읽은 때 비움/.test(T) && /두 번째 표시/.test(T) && /읽힌 뒤 고침/.test(T) && /교직원 읽은 때 보기/.test(T), '시험: 새로 쓸 때 비움·두 번째 표시 0·읽힌 뒤 고쳐도 그대로·교직원이 볼 수 있음');
}
done();
