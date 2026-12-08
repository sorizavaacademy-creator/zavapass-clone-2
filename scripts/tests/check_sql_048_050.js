// 실행: node scripts/tests/check_sql_048_050.js
// 2026-12-08 supabase/clone/048·049·050과 되돌리기·시험 SQL이 정한 대로인지 글자로 확인 (DB에 보내지 않음)
//   - 048 공통 토론 주제: 데이터만 · 한 묶음 · HLR-9001~9024 24개(토론 10·토의 7·발표 7) · 'PT·토론' · '실제 후기 아님' · 다시 실행해도 됨 · 24개가 다 안 들어가면 취소
//   - 049 점수 기준: practice_tasks에 칸 하나(1~100 또는 비움) + created_by 색인 · 정책·다른 표 그대로
//   - 050 교직원 한마디: 새 표 하나 · RLS 켬 · 정책 3개(읽기·쓰기·지우기, 고치기 없음) · 학생은 못 씀 · 볼 수 있는 학생만 · 기록 주인 확인 · (select auth.uid())
//   - 모두 클론2 전용 · 운영·예전 클론 주소 없음 · 되돌리기는 그것만 · 시험 SQL은 표를 만들지 않고 그 자리에서 취소
const fs = require('fs'), path = require('path');
const { checker } = require('./lib/app');
const { ok, done } = checker();
const dir = path.join(__dirname, '..', '..', 'supabase', 'clone');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const code = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const files = { f48: '048_common_debate_topics.sql', b48: '048_common_debate_topics_rollback.sql', f49: '049_practice_tasks_score.sql', b49: '049_practice_tasks_score_rollback.sql', f50: '050_record_comments.sql', b50: '050_record_comments_rollback.sql', t50: 'tests/050_record_comments.sql' };
const S = {}, C = {}; for (const [k, f] of Object.entries(files)) { S[k] = read(f); C[k] = code(S[k]); }

for (const [k, f] of Object.entries(files)) ok(!/aqkukxcjcbfxqfesmuva|yiuraowvnadqdrnysdce/.test(S[k]) && /dofmvcvulvxzeclvvfoi/.test(S[k]), `${f}: 클론2 전용이라고 적혀 있고 운영·예전 클론 주소 없음`);
for (const k of ['f48', 'b48', 'f49', 'b49', 'f50', 'b50']) ok(/^\s*begin;/m.test(C[k]) && /^\s*commit;/m.test(C[k]) && C[k].indexOf('begin;') < C[k].lastIndexOf('commit;'), `${files[k]}: begin~commit 한 묶음`);

console.log('[048] 공통 토론 주제');
{ const F = C.f48, rows = F.split('\n').filter(l => /^\('HLR-9\d{3}',/.test(l));
  ok(!/\b(create|alter|drop|grant|revoke|truncate)\b/i.test(F), '048: 표·칸·정책·함수는 바꾸지 않음 (데이터만)');
  ok(rows.length === 24 && rows.every((l, i) => l.startsWith(`('HLR-${9001 + i}','DBT0',`)), '048: HLR-9001~9024 24줄 · 기관 DBT0');
  ok(rows.every(l => /,'PT·토론','(토론|토의|발표) 주제: /.test(l)), "048: 모두 qtype 'PT·토론' · '토론/토의/발표 주제:'로 시작 (화면이 앞말을 떼고 발표를 알아봄)");
  const n = w => rows.filter(l => l.includes(`'${w} 주제: `)).length; ok(n('토론') === 10 && n('토의') === 7 && n('발표') === 7, `048: 토론 10 · 토의 7 · 발표 7 (${n('토론')}·${n('토의')}·${n('발표')})`);
  ok(rows.every(l => /'직접 작성 \(실제 면접 후기 아님 — 연습용 예시\)'/.test(l) && /'common_debate_topics_20261208'\)/.test(l)), "048: 근거에 '실제 면접 후기 아님' · 출처 표시");
  const qs = rows.map(l => (l.match(/'(?:토론|토의|발표) 주제: ([^']+)'/) || [])[1]); ok(new Set(qs).size === 24 && qs.every(q => q && q.length >= 8 && q.length <= 80), '048: 주제 24개 모두 다르고 길이 적당');
  ok(!qs.some(q => /(낮은|없는|부족한|짧은|긴|많은|적은|늦은)\s?(이유|까닭)|공백기|해당\s?프로젝트|자소서에|자기소개서에/.test(q)), '048: 목록 함수(list_review_questions)가 빼는 말이 없음 (넣어도 안 보이는 주제 없음)');
  ok(!/(한국전력|건강보험|국민연금|코레일|LH|수자원|도로공사|공단|공사\b)/.test(rows.join('')), '048: 실제 기관 이름을 붙이지 않음');
  ok(/delete from public\.qb_questions where id ~ '\^HLR-90\(0\[1-9\]\|1\[0-9\]\|2\[0-4\]\)\$';/.test(F) && /delete from public\.qb_additions where company_key = 'DBT0';/.test(F) && /delete from public\.qb_addition_companies where key = 'DBT0';/.test(F), '048: 넣기 전에 같은 번호만 지움 (두 번 실행해도 됨)');
  ok((F.match(/\bdelete from\b/gi) || []).length === 3 && (F.match(/\binsert into\b/gi) || []).length === 3 && !/\bupdate\s+public\b/i.test(F), '048: 지우기 3(자기 것만)·넣기 3 · 다른 행은 고치지 않음');
  ok(/'DBT0', '공통 토론 주제\(예시\)', '공통', 1, 'DBT-COMMON'/.test(F), "048: 기관 이름에 '(예시)' · talent_id는 실제 기관 번호가 아님");
  ok(/select public\.qb_active_ver\(\), a\.id/.test(F) && /public\.qb_rep_key\(/.test(F) && /public\.qb_block_reason\(/.test(F) && /where a\.company_key = 'DBT0' and public\.qb_active_ver\(\) is not null/.test(F), '048: 지금 쓰는 판에만 · 대표 키·금지 낱말 검사는 DB 함수로 (qb_apply_additions와 같은 규칙)');
  ok(/raise exception '사용 중인 질문은행 판이 없어/.test(F) && /<> 24 then\s+raise exception/.test(F), '048: 판이 없거나 24개가 다 안 들어가면(금지 낱말) 전체 취소');
  ok(!/qb_company_links/.test(F), '048: 기관 연결(qb_company_links)은 만들지 않음 → 면접 질문 고르기에 섞이지 않음');
  const B = C.b48; ok((B.match(/\bdelete from\b/gi) || []).length === 3 && !/\b(drop|alter|insert|update|create)\b/i.test(B) && B.includes("where company_key = 'DBT0'"), '048 되돌리기: 048이 넣은 것만 지움');
}

console.log('[049] 점수 기준');
{ const F = C.f49;
  ok(/alter table public\.practice_tasks add column if not exists min_score int;/.test(F), '049: practice_tasks에 min_score 칸 (있으면 건너뜀)');
  ok(/add constraint practice_tasks_min_score check \(min_score is null or min_score between 1 and 100\);/.test(F) && /drop constraint if exists practice_tasks_min_score;/.test(F), '049: 1~100 또는 비움 (다시 실행해도 됨)');
  ok(/create index if not exists practice_tasks_created_by_idx on public\.practice_tasks \(created_by\);/.test(F), '049: 낸 사람 색인 (성능 점검 INFO)');
  ok(!/\b(policy|function|trigger|grant|revoke|insert into|update public|delete from|default)\b/i.test(F) && !/drop (table|column)/i.test(F) && (F.match(/\balter table\b/gi) || []).every(() => true) && (F.match(/alter table (\S+)/gi) || []).every(x => /public\.practice_tasks$/.test(x)), '049: 정책·함수·데이터·다른 표는 그대로 · 있는 과제는 비움(null)으로 남음');
  const B = C.b49; ok(/drop index if exists public\.practice_tasks_created_by_idx;/.test(B) && /drop column if exists min_score;/.test(B) && !/drop table/i.test(B), '049 되돌리기: 칸·색인만 뺌 (과제는 그대로)');
}

console.log('[050] 교직원 한마디');
{ const F = C.f50, pol = F.split('\n').filter(l => l.startsWith('create policy ')), cmd = pol.map(l => (l.match(/ for (\w+) to /) || [])[1]), P = c => pol[cmd.indexOf(c)] || '';
  ok((F.match(/\bcreate table\b/gi) || []).length === 1 && /create table public\.record_comments \(/.test(F), '050: 새 표는 record_comments 하나');
  ok(/alter table public\.record_comments enable row level security;/.test(F), '050: 보안 정책(RLS) 켬');
  ok(!/\b(drop|truncate|grant|revoke|create (or replace )?function|create trigger|alter policy|insert into|update public|delete from)\b/i.test(F) && !/\balter table (?!public\.record_comments enable row level security)/i.test(F), '050: 다른 표·함수·정책·데이터는 건드리지 않음');
  ok(pol.length === 3 && ['select', 'insert', 'delete'].every(c => cmd.filter(x => x === c).length === 1) && !cmd.includes('update'), `050: 정책 3개 · 읽기·쓰기·지우기 · 고치기 없음 (${cmd.join(',')})`);
  ok(pol.every(l => / on public\.record_comments as permissive for \w+ to authenticated /.test(l)) && !pol.some(l => /\btrue\b/i.test(l)), '050: 모두 authenticated만 · true 조건 없음 (로그인 안 하면 아무것도 못 함)');
  ok(pol.every(l => !/auth\.uid\(\)/.test(l.replace(/\(SELECT auth\.uid\(\)\)/g, ''))), '050: auth.uid()는 모두 (SELECT auth.uid())로 감쌈 (045 경고 없음)');
  ok(/using \(\(student_id = \(SELECT auth\.uid\(\)\)\) OR is_admin\(\) OR \(is_school_staff\(\) AND can_see_user\(student_id\)\)\);$/.test(P('select')), '050 읽기: 학생 본인 · 관리자 · 볼 수 있는 학생의 교직원/학과 담당');
  ok(/with check \(\(author_id = \(SELECT auth\.uid\(\)\)\) AND \(is_admin\(\) OR \(is_school_staff\(\) AND can_see_user\(student_id\)\)\) AND \(EXISTS \(SELECT 1 FROM public\.interview_records r WHERE r\.id = record_comments\.record_id AND r\.user_id = record_comments\.student_id\)\)\);$/.test(P('insert')) && !/ using /.test(P('insert')),
    '050 쓰기: 쓴 사람 = 나 · 관리자나 볼 수 있는 학생의 교직원만(학생은 못 씀) · 기록이 정말 그 학생 것');
  ok(/using \(\(author_id = \(SELECT auth\.uid\(\)\)\) OR is_admin\(\)\);$/.test(P('delete')), '050 지우기: 쓴 사람·관리자만');
  ok(/record_id\s+uuid not null references public\.interview_records\(id\) on delete cascade/.test(F) && /student_id\s+uuid not null references auth\.users\(id\) on delete cascade/.test(F) && /author_id\s+uuid default auth\.uid\(\) references auth\.users\(id\) on delete set null/.test(F),
    '050: 기록·학생을 지우면 한마디도 같이 · 교직원 계정을 지우면 쓴 사람만 비움');
  ok(/check \(char_length\(btrim\(body\)\) between 1 and 500\)/.test(F) && /answer_index between 0 and 200/.test(F) && /char_length\(author_name\) <= 40/.test(F), '050: 값 확인 (글 1~500자 · 질문 번호 0~200 · 이름 40자)');
  ok(/create index record_comments_student_idx on public\.record_comments \(student_id, created_at desc\);/.test(F) && /record_comments_record_idx/.test(F) && /record_comments_author_idx/.test(F), '050: 색인 셋 (학생 홈 알림·기록 창·쓴 사람 — 외래 키 색인 INFO가 새로 생기지 않게)');
  ok(/begin;\s*drop table if exists public\.record_comments;\s*commit;/.test(C.b50) && (C.b50.match(/\b(drop|alter|create|delete|update|insert)\b/gi) || []).length === 1 && /백업/.test(S.b50), '050 되돌리기: 이 표만 지움 · 지우기 전에 백업하라고 적혀 있음');
  const T = C.t50, outside = T.replace(/\$f\$[\s\S]*?\$f\$/g, '');
  ok(!/\bcreate\s+(temp|temporary|unlogged)?\s*table\b/i.test(T) && !/\bcommit;|\bbegin;/i.test(T), '시험: 표를 만들지 않음 · 저장(commit)하지 않음');
  ok(!/\b(insert into|update public|delete from|alter|drop|grant)\b/i.test(outside) && (T.match(/create or replace function (\S+)\(/g) || []).every(f => /function pg_temp\./.test(f)), '시험: 바꾸는 문장은 모두 임시 함수 안 (pg_temp만)');
  ok((T.match(/raise exception using errcode = 'ZVRB1'/g) || []).length === 2 && (T.match(/exception when sqlstate 'ZVRB1' then null;/g) || []).length === 2, '시험: 해 본 것은 일부러 실패시켜 그 자리에서 취소 (남는 것 없음)');
  const rows = T.match(/^\s*\['[^']+', '[^']+', /gm) || []; ok(['학생A', '학생B', '학과 담당A', '교직원', '관리자', '로그인 안 함'].every(w => T.includes(`['${w}',`)) && rows.length >= 20, `시험: 학생·학과 담당·교직원·관리자·로그인 안 함 (${rows.length}건)`);
  ok(/학생A', '쓰기 내 기록'[^\n]*'E42501'/.test(T) && /학과 담당A', '쓰기 다른 학과 학생'[^\n]*'E42501'/.test(T) && /학과 담당A', '쓰기 기록과 학생이 다름'[^\n]*'E42501'/.test(T) && /학과 담당A', '쓰기 쓴 사람을 남으로'[^\n]*'E42501'/.test(T), '시험: 막혀야 하는 쓰기(학생·다른 학과·기록 주인 다름·쓴 사람 속이기)를 확인');
}
done();
