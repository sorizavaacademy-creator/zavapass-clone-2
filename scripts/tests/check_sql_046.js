// 실행: node scripts/tests/check_sql_046.js
// 2026-12-07 supabase/clone/046_rls_merge_policies.sql(같은 명령의 정책 여러 개를 하나로)과 되돌리는 파일이 맞는지 글자로 확인
//   - 되돌리는 파일이 다시 만드는 정책 = 046 실행 전 정책(64개). 046이 지우는 것도 이 64개, 046이 만드는 것 = 되돌리는 파일이 지우는 것
//   - 표·명령(읽기·쓰기·고치기·지우기)마다 새 정책은 하나이고, 그 조건 = 원래 그 명령에 걸리던 조건들('전체(ALL)' 포함)을 빠짐없이·더하지 않고 OR로 이은 것
//     (쓰기·고치기의 확인 조건은 with check가 없으면 using을 씀 — PostgreSQL 규칙 그대로)
//   - 대상은 모두 authenticated. 원래 public이던 것은 interview_records '본인 지우기' 하나뿐(로그인 안 하면 auth.uid()가 비어 원래도 0행)
//   - 두 파일 모두 begin~commit 한 묶음, 스스로 확인(전·뒤 접근 지문 같음, 겹친 정책 0 / 32)이 commit 앞에 있음
//   - 정책 말고 다른 것을 바꾸는 문장 없음(임시 표·임시 함수만), 운영 주소 없음
const fs = require('fs'), path = require('path');
const { checker } = require('./lib/app');
const { ok, done } = checker();
const dir = path.join(__dirname, '..', '..', 'supabase', 'clone');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const fwdSql = read('046_rls_merge_policies.sql'), backSql = read('046_rls_merge_policies_rollback.sql');

/** 여는 괄호 위치에서 짝이 맞는 닫는 괄호까지 (안쪽 글) */
function inner(s, at) { let d = 0; for (let i = at; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')') { d--; if (d === 0) return s.slice(at + 1, i); } } throw new Error('괄호 짝 없음: ' + s.slice(at, at + 60)); }
function parseCreate(l) {
  const m = l.match(/^create policy "((?:[^"]|"")+)" on public\.(\w+) as permissive for (\w+) to (\w+)/); if (!m) return null;
  const rest = l.slice(m[0].length); let using = null, check = null;
  if (rest.startsWith(' using (')) using = inner(rest, ' using '.length);
  const w = rest.indexOf(' with check (', using == null ? 0 : ' using ('.length + using.length + 1);
  if (w >= 0) check = inner(rest, w + ' with check '.length);
  return { name: m[1].replace(/""/g, '"'), t: m[2], cmd: m[3].toUpperCase(), role: m[4], using, check };
}
const creates = s => s.split('\n').filter(l => l.startsWith('create policy ')).map(parseCreate);
const drops = s => s.split('\n').map(l => l.match(/^drop policy "((?:[^"]|"")+)" on public\.(\w+);$/)).filter(Boolean).map(m => m[2] + '|' + m[1].replace(/""/g, '"'));
/** 맨 바깥에서 ' OR '로 나눔. 여러 개면 각 조각의 바깥 괄호 한 겹을 벗김(새 정책이 원래 조건을 (…) OR (…)로 이었으므로) */
function disj(e) { const parts = []; let d = 0, st = 0;
  for (let i = 0; i < e.length; i++) { if (e[i] === '(') d++; else if (e[i] === ')') d--; else if (d === 0 && e.startsWith(' OR ', i)) { parts.push(e.slice(st, i)); st = i + 4; } }
  parts.push(e.slice(st));
  return parts.length > 1 ? parts.map(p => { if (!(p[0] === '(' && inner(p, 0).length === p.length - 2)) throw new Error('괄호로 감싸지 않은 조각: ' + p); return inner(p, 0); }) : parts; }
const same = (a, b) => { const A = [...new Set(a)].sort(), B = [...new Set(b)].sort(); return A.length === B.length && A.every((x, i) => x === B[i]); };

const orig = creates(backSql), made = creates(fwdSql);
ok(orig.length === 64 && orig.every(Boolean), `되돌리는 파일이 다시 만드는 원래 정책 64개 (${orig.length})`);
ok(made.length === 78 && made.every(Boolean), `046이 새로 만드는 정책 78개 (${made.length})`);
const key = p => p.t + '|' + p.name;
ok(same(drops(fwdSql), orig.map(key)) && drops(fwdSql).length === 64, '046이 지우는 정책 = 되돌리는 파일이 다시 만드는 원래 정책 (64개 그대로)');
ok(same(drops(backSql), made.map(key)) && drops(backSql).length === 78, '되돌리는 파일이 지우는 정책 = 046이 만든 정책 (78개 그대로)');
ok(new Set(made.map(key)).size === 78 && made.every(m => !orig.some(o => key(o) === key(m))), '새 정책 이름이 서로 다르고 원래 이름과 겹치지 않음');

// 표·명령마다 원래 걸리던 조건 → 새 정책 하나의 조건과 같은지
let pairs = 0, bad = [];
const tables = [...new Set(orig.map(p => p.t))];
for (const t of tables) for (const c of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
  const src = orig.filter(p => p.t === t && (p.cmd === c || p.cmd === 'ALL'));
  const now = made.filter(p => p.t === t && p.cmd === c);
  if (!src.length) { if (now.length) bad.push(`${t} ${c}: 원래 없던 명령에 새 정책`); continue; }
  pairs++;
  if (now.length !== 1) { bad.push(`${t} ${c}: 새 정책 ${now.length}개`); continue; }
  const n = now[0];
  const wantUsing = c === 'INSERT' ? null : src.map(p => p.using);
  const wantCheck = (c === 'INSERT' || c === 'UPDATE') ? src.map(p => p.check != null ? p.check : p.using) : null;
  if (wantUsing ? !(n.using != null && same(disj(n.using), wantUsing)) : n.using != null) bad.push(`${t} ${c}: using 다름`);
  if (wantCheck ? !(n.check != null && same(disj(n.check), wantCheck)) : n.check != null) bad.push(`${t} ${c}: with check 다름`);
}
ok(tables.length === 25, `표 25개 (${tables.length})`);
ok(pairs === 78 && bad.length === 0, `표·명령 ${pairs}곳 모두 새 정책 하나 = 원래 조건들을 빠짐없이·더하지 않고 OR로 이은 것` + (bad.length ? ' — ' + bad.join(' / ') : ''));
ok(made.every(p => p.role === 'authenticated'), '새 정책은 모두 authenticated 대상');
const pub = orig.filter(p => p.role !== 'authenticated');
ok(pub.length === 1 && pub[0].t === 'interview_records' && pub[0].cmd === 'DELETE' && /auth\.uid\(\)/.test(pub[0].using) && !/is_admin|true/.test(pub[0].using),
  '원래 public이던 것은 interview_records 본인 지우기 하나뿐 (auth.uid()로만 거르므로 로그인 안 한 사람은 원래도 0행)');

for (const [name, s, want] of [['046', fwdSql, 0], ['046 되돌리기', backSql, 32]]) {
  const b = s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
  const iB = b.indexOf('\nbegin;'), iC = b.indexOf('\ncommit;');
  ok(iB >= 0 && iC > iB &&b.indexOf('drop policy') > iB && b.lastIndexOf('create policy') < iC, `${name}: begin~commit 한 묶음`);
  const pre = b.indexOf("select set_config('zv.before', pg_temp.zv_capture(), true);"), g = b.lastIndexOf("a text := pg_temp.zv_capture(); begin");
  ok(pre > iB && pre < b.indexOf('drop policy') && g > b.lastIndexOf('create policy') && g < iC
    && new RegExp(`pg_temp\\.zv_multi\\(\\) <> ${want} then raise exception`).test(b) && /if a is distinct from b then raise exception/.test(b) && /if coalesce\(b, ''\) = '' then raise exception/.test(b),
    `${name}: 바꾸기 전 지문 → 바꿈 → 뒤 지문, 다르거나 겹친 정책이 ${want}곳이 아니면 commit 전에 오류로 전체 취소`);
  const outside = b.replace(/\$f\$[\s\S]*?\$f\$/g, '');   // 임시 함수 몸(시험용 고치기·지우기는 해 보고 바로 취소함)은 빼고 봄
  ok(!/\b(alter table|drop table|truncate|insert into public|update public|delete from public|create (or replace )?function public|grant .* on public)\b/i.test(outside)
    && (b.match(/create (or replace )?function (\S+)\(/g) || []).every(f => /function pg_temp\./.test(f)),
    `${name}: 정책 말고 바꾸는 문장 없음 (pg_temp 임시 함수만)`);
  // 2026-12-07 Supabase SQL Editor는 새 표를 보면 스크립트 끝(commit 뒤)에 'ALTER TABLE … ENABLE ROW LEVEL SECURITY'를 덧붙임 → 임시 표도 만들지 않음
  ok(!/\bcreate\s+(temp|temporary|unlogged\s+)?\s*table\b/i.test(b), `${name}: 표를 만들지 않음 (Editor가 끝에 문장을 덧붙여 오류가 나던 것)`);
  ok(!/aqkukxcjcbfxqfesmuva/.test(s) && /dofmvcvulvxzeclvvfoi/.test(s), `${name}: 클론2 전용이라고 적혀 있고 운영 주소 없음`);
}
const cap = fwdSql.slice(fwdSql.indexOf('create or replace function pg_temp.zv_capture'), fwdSql.indexOf('end $f$;'));
ok(/update public\.%I set %I = %I/.test(cap) && /delete from public\.%I/.test(cap) && (cap.match(/raise exception using errcode = 'ZVRB1'/g) || []).length === 2
  && (cap.match(/exception when sqlstate 'ZVRB1' then null;/g) || []).length === 2, '시험용 고치기·지우기는 안쪽 묶음을 일부러 실패시켜 그 자리에서 취소 (2곳 모두)');
{ const tb = read('tests/046_rls_same_access.sql').split('\n').filter(l => !/^\s*--/.test(l)).join('\n'), outside = tb.replace(/\$f\$[\s\S]*?\$f\$/g, '');
  ok(!/\b(create|drop|alter) policy\b|\bcommit;|\bcreate\s+(temp|temporary)?\s*table\b|\b(update|delete from|insert into) public\b/i.test(outside) && /pg_temp\.zv_capture\(\) access;\s*$/.test(tb),
    'tests/046_rls_same_access.sql은 바꾸는 문장 없이 지금 상태만 보여 줌 (고치기·지우기는 시험 함수 안에서 바로 취소, 표 만들지 않음)'); }
done();
