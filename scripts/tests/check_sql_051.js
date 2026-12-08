// 실행: node scripts/tests/check_sql_051.js
// 2026-12-08 supabase/clone/051(한마디 고치기)과 되돌리기·시험 SQL이 정한 대로인지 글자로 확인 (DB에 보내지 않음)
//   - 고친 때 칸 하나 · 표 전체 UPDATE를 거두고 글(body)만 authenticated에 · 트리거가 고친 때를 채움(새로 쓸 때는 비움)
//   - 고치기 정책 하나: 쓴 사람만 · 고친 뒤에도 볼 수 있는 학생 · (SELECT auth.uid()) · 표를 만들지 않음(SQL Editor 덧붙임 문제)
//   - 되돌리기는 051이 넣은 것만 · 시험 SQL은 표를 만들지 않고 그 자리에서 취소
const fs = require('fs'), path = require('path');
const { checker } = require('./lib/app');
const { ok, done } = checker();
const dir = path.join(__dirname, '..', '..', 'supabase', 'clone');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const code = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const files = { f: '051_record_comments_edit.sql', b: '051_record_comments_edit_rollback.sql', t: 'tests/051_record_comments_edit.sql' };
const S = {}, C = {}; for (const [k, f] of Object.entries(files)) { S[k] = read(f); C[k] = code(S[k]); }

for (const [k, f] of Object.entries(files)) ok(!/aqkukxcjcbfxqfesmuva|yiuraowvnadqdrnysdce/.test(S[k]) && /dofmvcvulvxzeclvvfoi/.test(S[k]), `${f}: 클론2 전용이라고 적혀 있고 운영·예전 클론 주소 없음`);
for (const k of ['f', 'b']) ok(/^\s*begin;/m.test(C[k]) && /^\s*commit;/m.test(C[k]) && C[k].indexOf('begin;') < C[k].lastIndexOf('commit;'), `${files[k]}: begin~commit 한 묶음`);
for (const k of ['f', 'b', 't']) ok(!/\bcreate\s+(temp(orary)?\s+)?table\b/i.test(C[k]), `${files[k]}: 표를 만들지 않음 (SQL Editor가 ALTER TABLE을 덧붙이는 문제)`);
for (const k of ['f', 'b', 't']) ok(!/\r/.test(S[k]), `${files[k]}: 줄 끝 LF`);

console.log('[051] 한마디 고치기');
{ const F = C.f, pol = F.split('\n').filter(l => l.startsWith('create policy '));
  ok(/alter table public\.record_comments add column if not exists edited_at timestamptz;/.test(F), '051: 고친 때(edited_at) 칸 하나 (있으면 건너뜀)');
  ok((F.match(/\balter table\b/gi) || []).length === 1 && !/drop (table|column)/i.test(F), '051: 다른 칸·표는 그대로');
  ok(/revoke update on public\.record_comments from anon, authenticated;/.test(F) && /grant update \(body\) on public\.record_comments to authenticated;/.test(F)
    && (F.match(/\bgrant\b/gi) || []).length === 1 && !/grant[^;]*\banon\b/i.test(F), '051: 표 전체 고치기 권한을 거두고 글(body)만 · 로그인한 사람만 (기록·학생·질문 번호·쓴 사람·쓴 때·고친 때는 못 고침)');
  ok(pol.length === 1 && / on public\.record_comments as permissive for update to authenticated /.test(pol[0]), '051: 정책은 고치기 하나 · authenticated만');
  ok(/using \(\(author_id = \(SELECT auth\.uid\(\)\)\)\) with check \(\(author_id = \(SELECT auth\.uid\(\)\)\) AND \(is_admin\(\) OR \(is_school_staff\(\) AND can_see_user\(student_id\)\)\)\);$/.test(pol[0] || ''),
    '051 고치기: 쓴 사람만(관리자도 남의 글은 못 고침) · 고친 뒤에도 관리자이거나 볼 수 있는 학생의 교직원');
  ok(!/auth\.uid\(\)/.test((pol[0] || '').replace(/\(SELECT auth\.uid\(\)\)/g, '')) && !/\btrue\b/i.test(pol[0] || ''), '051: auth.uid()는 (SELECT auth.uid())로 감쌈 · true 조건 없음');
  ok(/drop policy if exists "record_comments: 고치기 \(쓴 사람\)" on public\.record_comments;/.test(F) && /drop trigger if exists record_comments_touch on public\.record_comments;/.test(F), '051: 다시 실행해도 됨 (정책·트리거를 먼저 지움)');
  const fn = (F.match(/create or replace function public\.record_comments_touch\(\)[\s\S]*?end \$f\$;/) || [''])[0];
  ok(/returns trigger language plpgsql security invoker set search_path = ''/.test(fn), '051 트리거 함수: SECURITY INVOKER · search_path 고정');
  ok(/if tg_op = 'INSERT' then new\.edited_at := null;/.test(fn) && /elsif new\.body is distinct from old\.body then new\.edited_at := now\(\); end if;/.test(fn) && /return new;/.test(fn), '051 트리거: 새로 쓸 때는 고친 때를 비움 · 글이 바뀌었을 때만 지금 시각');
  ok(/revoke execute on function public\.record_comments_touch\(\) from public, anon, authenticated;/.test(F), '051: 트리거 함수는 앱에서 부를 수 없음');
  ok(/create trigger record_comments_touch before insert or update on public\.record_comments for each row execute function public\.record_comments_touch\(\);/.test(F), '051: 넣기·고치기 전에 트리거');
  ok(!/\b(insert into|update public|delete from|truncate|security definer|alter policy)\b/i.test(F) && (F.match(/create or replace function/gi) || []).length === 1, '051: 데이터·다른 정책·다른 함수는 건드리지 않음 · 남긴 한마디는 그대로');
}

console.log('[051] 되돌리기');
{ const B = C.b;
  ok(/drop policy if exists "record_comments: 고치기 \(쓴 사람\)" on public\.record_comments;/.test(B) && /drop trigger if exists record_comments_touch on public\.record_comments;/.test(B) && /drop function if exists public\.record_comments_touch\(\);/.test(B), '되돌리기: 정책·트리거·함수를 뺌');
  ok(/revoke update \(body\) on public\.record_comments from authenticated;/.test(B) && /grant update on public\.record_comments to anon, authenticated;/.test(B), '되돌리기: 권한을 050 때(Supabase 기본값)로');
  ok(/alter table public\.record_comments drop column if exists edited_at;/.test(B) && !/drop table|delete from|truncate|update public/i.test(B), '되돌리기: 고친 때 칸만 뺌 · 한마디는 그대로');
  ok(B.indexOf('drop trigger') < B.indexOf('drop function') && B.indexOf('drop function') < B.indexOf('drop column'), '되돌리기: 트리거 → 함수 → 칸 순서 (걸린 것부터)');
}

console.log('[051] 시험 SQL');
{ const T = C.t;
  ok(/raise exception using errcode = 'ZVRB1';/.test(T) && /exception when sqlstate 'ZVRB1' then null;/.test(T) && !/^\s*commit;/m.test(T), '시험: 끝에 일부러 실패시켜 그 자리에서 취소 · commit 없음');
  ok(/column_name = 'edited_at'\) then return 'X · 051을 먼저 실행해 주세요/.test(T), '시험: 051 전이면 먼저 실행하라고 알림');
  const rows = T.split('\n').filter(l => /^\s*\['(학생A|학생B|학과 담당A|교직원|관리자|로그인 안 함)', '고치기/.test(l));
  const exp = (who, what) => (rows.find(l => l.includes(`['${who}', '${what}'`)) || '').match(/, '([^']+)'\],?\]?;?$/);
  ok(rows.length >= 14, `시험: 고치기 확인 ${rows.length}줄`);
  ok(exp('학과 담당A', '고치기 내가 쓴 것') && exp('학과 담당A', '고치기 내가 쓴 것')[1] === '1' && exp('교직원', '고치기 내가 쓴 것')[1] === '1' && exp('관리자', '고치기 내가 쓴 것')[1] === '1', '시험: 쓴 사람은 고칠 수 있음(학과 담당·교직원·관리자)');
  ok(['학생A', '학생B'].every(w => exp(w, '고치기 내 기록에 달린 것')[1] === '0') && exp('교직원', '고치기 남이 쓴 것')[1] === '0' && exp('관리자', '고치기 남이 쓴 것')[1] === '0' && exp('학과 담당A', '고치기 남이 쓴 것(같은 학과)')[1] === '0', '시험: 학생·남이 쓴 것은 0행 (관리자도)');
  ok(['기록을 바꿈', '학생을 바꿈', '쓴 사람을 바꿈', '질문 번호를 바꿈', '고친 때를 바꿈', '쓴 때를 바꿈'].every(w => exp('교직원', '고치기 ' + w)[1] === 'E42501'), '시험: 글 말고 다른 칸은 권한 없음(42501)');
  ok(exp('로그인 안 함', '고치기')[1] === '0|E42501', '시험: 로그인 안 함은 못 고침');
  ok(/교직원 고친 뒤 글·고친 때/.test(T) && /같은 글로 고침/.test(T) && /새로 쓴 글 고친 때 비움/.test(T) && /맡은 학과에서 빠진 뒤/.test(T), '시험: 고친 때 채움·같은 글은 그대로·새로 쓸 때 비움·맡은 학과에서 빠진 학과 담당');
}
done();
