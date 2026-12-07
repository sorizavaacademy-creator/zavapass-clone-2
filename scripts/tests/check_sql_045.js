// 실행: node scripts/tests/check_sql_045.js
// 2026-12-07 supabase/clone/045_rls_initplan.sql(정책 성능 정리)과 되돌리는 파일이 짝이 맞는지
//   - 바꾸는 줄과 되돌리는 줄이 45개씩, 같은 정책을 같은 차례로
//   - 되돌리는 줄 = 바꾸는 줄에서 (select auth.uid())를 auth.uid()로 푼 것 (그 밖에 다른 글자가 없음)
//   - 바꾸는 줄에는 감싸지 않은 auth.uid()가 남지 않음, 되돌리는 줄에는 감싼 것이 없음
//   - 둘 다 begin~commit 한 묶음, 지우거나 새로 만드는 문장 없음(alter policy만)
const fs = require('fs'), path = require('path');
const { checker } = require('./lib/app');
const { ok, done } = checker();
const dir = path.join(__dirname, '..', '..', 'supabase', 'clone');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const fwdSql = read('045_rls_initplan.sql'), backSql = read('045_rls_initplan_rollback.sql');
const stmts = s => s.split('\n').filter(l => /^alter policy /.test(l));
const fwd = stmts(fwdSql), back = stmts(backSql);
const body = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');

ok(fwd.length === 45 && back.length === 45, `바꾸는 줄·되돌리는 줄 45개씩 (${fwd.length} · ${back.length})`);
ok(fwd.every((l, i) => l.split('(select auth.uid())').join('auth.uid()') === back[i]), '되돌리는 줄 = 바꾸는 줄에서 감싼 것만 푼 것 (같은 정책, 같은 차례, 다른 글자 없음)');
ok(fwd.every(l => !/auth\.uid\(\)/.test(l.split('(select auth.uid())').join(''))), '바꾸는 줄에 감싸지 않은 auth.uid()가 남지 않음');
ok(back.every(l => !/select auth\.uid\(\)/i.test(l)), '되돌리는 줄에 감싼 것이 없음');
ok(new Set(fwd.map(l => l.match(/^alter policy ("[^"]+") on (public\.\w+)/).slice(1).join(' '))).size === 45, '정책 45개가 서로 다름 (같은 정책을 두 번 고치지 않음)');
for (const [name, s] of [['045', fwdSql], ['045 되돌리기', backSql]]) {
  const b = body(s);
  ok(/^begin;$/m.test(b) && /^commit;$/m.test(b) && b.indexOf('begin;') < b.indexOf('alter policy') && b.lastIndexOf('alter policy') < b.indexOf('commit;'), `${name}: begin~commit 한 묶음`);
  ok(!/\b(drop|create|delete|truncate|insert|update)\b/i.test(b.replace(/'[^']*'/g, '')), `${name}: 지우거나 만드는 문장 없음 (alter policy와 확인용 select만)`);
}
ok(!/aqkukxcjcbfxqfesmuva/.test(fwdSql.replace(/^--.*$/gm, '')) && /dofmvcvulvxzeclvvfoi/.test(fwdSql), '클론2 전용이라고 적혀 있고 운영 주소를 쓰지 않음');
done();
