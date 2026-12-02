// 실행: node scripts/tests/run_all.js            (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 커밋 전에 모든 시험을 한 번에 돌리고 한 줄씩 결과를 모아 보여 줌. 하나라도 실패하면 종료 코드 1.
// scripts/tests/ 안의 test_*.js · check_*.js · check_*.mjs 를 저절로 찾음 → 새 시험 파일은 이름만 맞추면 여기 따로 적지 않아도 됨
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const APP = path.join(ROOT, 'index.html');

// 파일마다 따로 줄 인자·통과 기준 (적지 않으면 인자 index.html, 기준은 아래 기본)
const SPECIAL = {
  'check_qcheck.mjs': { args: [path.join(ROOT, 'supabase/functions/_shared/qcheck.ts')] },
  // 직군 질문 비슷한 문장 3건은 2026-11 이전부터 있던 경고 (질문 품질 과제 종료 때 그대로 두기로 함). 늘면 실패
  'check_roleq.js': { allow: out => { const k = +((out.match(/문제 (\d+)건/) || [])[1] || 0); return k <= 3 ? null : `경고 ${k}건 (기준 3건 이하)`; } },
};
const BAD = /\bFAIL\b|SYNTAX ERROR|MISSING FILE|DUPLICATE TOP-LEVEL|실패 \d+|문제 \d+건|Error:/;

// 시험 폴더 밖의 점검: 색약용 CSS가 지금 CSS와 맞는지 (CSS를 고치고 gen_cvd를 안 돌리면 실패)
SPECIAL['../gen_cvd.js'] = { args: ['--check'] };
const files = ['syntax_check.js', ...fs.readdirSync(__dirname).filter(f => /^(test|check)_.+\.(js|mjs)$/.test(f)).sort(), '../gen_cvd.js'];
let failed = 0; const t0 = Date.now();
for (const f of files) {
  const sp = SPECIAL[f] || {};
  const t = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, f), ...(sp.args || [APP])],
    { cwd: ROOT, encoding: 'utf8', env: process.env, timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  const last = out.trim().split('\n').pop() || '';
  let why = null;
  if (r.error) why = String(r.error.message || r.error);
  else if (r.status !== 0) why = `종료 코드 ${r.status}`;
  else if (sp.allow) why = sp.allow(out);
  else if (BAD.test(out)) why = (out.split('\n').find(l => BAD.test(l)) || '').trim();
  if (why) { failed++; console.log(`✗ ${f}  — ${why}`); console.log(out.split('\n').filter(l => BAD.test(l)).slice(0, 8).map(l => '    ' + l.trim()).join('\n')); }
  else console.log(`✓ ${f}  (${((Date.now() - t) / 1000).toFixed(1)}초) ${last.slice(0, 80)}`);
}
console.log(`\n${files.length}개 중 ${files.length - failed}개 통과 · ${((Date.now() - t0) / 1000).toFixed(1)}초`);
process.exitCode = failed ? 1 : 0;
