// 실행: node scripts/tests/check_sql_047.js
// 2026-12-07 DEV-04 supabase/clone/047_practice_tasks.sql(연습 과제 표)·되돌리기·시험 SQL이 정한 대로인지 글자로 확인
//   - 047: 한 묶음(begin~commit) · 표 practice_tasks 하나 · 보안 정책(RLS) 켬 · 정책은 읽기·쓰기·고치기·지우기 하나씩(authenticated만) · 다른 것은 바꾸지 않음
//   - 정책 내용: 쓰기는 낸 사람 = 나 · 학과 담당은 대상 학과를 비울 수 없고 맡은 학과 안 · 고치기·지우기는 학과 담당이면 내가 낸 것만 · 학생 읽기는 켜진 과제만
//   - auth.uid()는 모두 (select auth.uid())로 감쌈(045 경고가 새로 생기지 않게) · 클론2 전용 · 운영 주소 없음
//   - 되돌리기는 이 표만 지움 · 시험 SQL은 표를 만들지 않고(SQL Editor가 끝에 문장을 덧붙이는 문제) 바꾼 것을 그 자리에서 취소함
const fs = require('fs'), path = require('path');
const { checker } = require('./lib/app');
const { ok, done } = checker();
const dir = path.join(__dirname, '..', '..', 'supabase', 'clone');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const code = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const fwd = read('047_practice_tasks.sql'), back = read('047_practice_tasks_rollback.sql'), test = read('tests/047_practice_tasks.sql');
const F = code(fwd), B = code(back), T = code(test);

ok(/^\s*begin;/m.test(F) && /^\s*commit;/m.test(F) && F.indexOf('begin;') < F.indexOf('create table') && F.lastIndexOf('create policy') < F.indexOf('commit;'), '047: begin~commit 한 묶음');
ok((F.match(/\bcreate table\b/gi) || []).length === 1 && /create table public\.practice_tasks \(/.test(F), '047: 새 표는 practice_tasks 하나');
ok(/alter table public\.practice_tasks enable row level security;/.test(F), '047: 보안 정책(RLS)을 켬');
ok(!/\b(drop|truncate|grant|revoke|create (or replace )?function|create trigger|alter policy)\b/i.test(F) && !/\balter table (?!public\.practice_tasks enable row level security)/i.test(F)
  && !/\b(insert into|update public|delete from)\b/i.test(F), '047: 다른 표·함수·정책·데이터는 건드리지 않음');
const pol = F.split('\n').filter(l => l.startsWith('create policy '));
const cmds = pol.map(l => (l.match(/ for (\w+) to /) || [])[1]);
ok(pol.length === 4 && ['select', 'insert', 'update', 'delete'].every(c => cmds.filter(x => x === c).length === 1), `047: 정책 4개 · 읽기·쓰기·고치기·지우기 하나씩 (${cmds.join(',')})`);
ok(pol.every(l => / on public\.practice_tasks as permissive for \w+ to authenticated /.test(l)), '047: 모두 practice_tasks · permissive · authenticated만 (로그인 안 한 사람은 정책 없음)');
ok(pol.every(l => !/auth\.uid\(\)(?!\s+AS)/.test(l.replace(/\(SELECT auth\.uid\(\)\)/g, ''))), '047: auth.uid()는 모두 (SELECT auth.uid())로 감쌈 (initplan 경고 없음)');
const P = c => pol[cmds.indexOf(c)];
const scope = "(depts IS NOT NULL) AND (depts <@ COALESCE((SELECT p.scope_depts FROM public.profiles p WHERE p.id = (SELECT auth.uid())), '{}'::text[]))";
ok(/using \(is_admin\(\) OR is_manager\(\) OR \(\(my_role\(\) = 'dept'\) AND /.test(P('select')) && P('select').includes(scope) && /OR \(active AND \(\(depts IS NULL\) OR \(\(SELECT p\.dept FROM public\.profiles p WHERE p\.id = \(SELECT auth\.uid\(\)\)\) = ANY \(depts\)\)\)\)\);$/.test(P('select')),
  '047 읽기: 관리자·교직원 모두 · 학과 담당은 맡은 학과 안의 과제 · 학생은 켜진 과제 중 모든 학생이거나 내 학과');
ok(/with check \(\(created_by = \(SELECT auth\.uid\(\)\)\) AND \(is_admin\(\) OR is_manager\(\) OR \(\(my_role\(\) = 'dept'\) AND /.test(P('insert')) && P('insert').includes(scope) && !/ using /.test(P('insert')),
  '047 쓰기: 낸 사람 = 나 (모두) · 학과 담당은 대상 학과를 비울 수 없고 맡은 학과 안');
ok(/using \(is_admin\(\) OR is_manager\(\) OR \(\(my_role\(\) = 'dept'\) AND \(created_by = \(SELECT auth\.uid\(\)\)\)\)\) with check \(/.test(P('update')) && P('update').split('with check')[1].includes(scope) && /created_by = \(SELECT auth\.uid\(\)\)/.test(P('update').split('with check')[1]),
  '047 고치기: 학과 담당은 내가 낸 것만 · 고친 뒤에도 맡은 학과 안');
ok(/using \(is_admin\(\) OR is_manager\(\) OR \(\(my_role\(\) = 'dept'\) AND \(created_by = \(SELECT auth\.uid\(\)\)\)\)\);$/.test(P('delete')), '047 지우기: 학과 담당은 내가 낸 것만');
ok(!pol.some(l => /\btrue\b/i.test(l)), '047: 누구에게나 열어 두는 조건(true) 없음');
ok(/check \(kind in \('any','major','job'\)\)/.test(F) && /check \(need between 1 and 10\)/.test(F) && /due_on >= starts_on/.test(F) && /kind = 'job' or company_id is null/.test(F) && /cardinality\(depts\) between 1 and 200/.test(F),
  '047: 값 확인 (종류 3가지 · 횟수 1~10 · 마감일 ≥ 시작일 · 기관은 기관 맞춤일 때만 · 빈 학과 목록 없음)');
ok(/created_by\s+uuid default auth\.uid\(\) references auth\.users\(id\) on delete set null/.test(F), '047: 낸 사람은 DB가 채움 · 계정을 지워도 과제는 남음');
for (const [n, s] of [['047', fwd], ['되돌리기', back], ['시험', test]]) ok(!/aqkukxcjcbfxqfesmuva|yiuraowvnadqdrnysdce/.test(s) && /dofmvcvulvxzeclvvfoi/.test(s), `${n}: 클론2 전용이라고 적혀 있고 운영·예전 클론 주소 없음`);
ok(/begin;\s*drop table if exists public\.practice_tasks;\s*commit;/.test(B) && (B.match(/\b(drop|alter|create|delete|update|insert)\b/gi) || []).length === 1, '되돌리기: practice_tasks 표만 지움');
ok(/백업/.test(back), '되돌리기: 지우기 전에 과제를 백업하라고 적혀 있음');
const outside = T.replace(/\$f\$[\s\S]*?\$f\$/g, '');
ok(!/\bcreate\s+(temp|temporary|unlogged)?\s*table\b/i.test(T) && !/\bcommit;|\bbegin;/i.test(T), '시험: 표를 만들지 않음 · 묶음을 저장(commit)하지 않음');
ok(!/\b(insert into|update public|delete from|alter|drop|grant)\b/i.test(outside) && (T.match(/create or replace function (\S+)\(/g) || []).every(f => /function pg_temp\./.test(f)), '시험: 바꾸는 문장은 모두 임시 함수 안 (pg_temp만)');
ok((T.match(/raise exception using errcode = 'ZVRB1'/g) || []).length === 2 && (T.match(/exception when sqlstate 'ZVRB1' then null;/g) || []).length === 2, '시험: 해 본 것(계정 바꾸기·시험 과제·각 확인)은 일부러 실패시켜 그 자리에서 취소');
ok(['학생A', '학생B', '학과 담당A', '교직원', '관리자', '로그인 안 함'].every(w => T.includes(`['${w}',`)) && (T.match(/^\s*\['[^']+', '[^']+', /gm) || []).length >= 24, '시험: 학생·학과 담당·교직원·관리자·로그인 안 함 모두 확인 (24건 이상)');
done();
