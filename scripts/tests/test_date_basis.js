// 실행: node scripts/tests/test_date_basis.js index.html   (Node가 없으면 Cursor·VS Code 실행 파일을 ELECTRON_RUN_AS_NODE=1로)
// 2026-12-03 날짜 기준 정리 (docs/cleanup-2026-12-03.md)
//   · 화면에 보이는 날짜·하루 구분·파일 이름 날짜 = 기기 날짜 (formatYmd 등)
//   · 서버 하루·한 달 횟수와 맞춰야 하는 곳 = 한국 시간 (+9시간 뒤 toISOString / getUTC…)
//   · 그냥 UTC 날짜(toISOString().slice(0,10))는 날짜로 쓰지 않음 — 한국에서 아침 9시 전엔 어제 날짜가 됨
// 예전에 UTC 날짜를 쓰던 4곳: 연습 기록 CSV 이름, PDF 이름, 오늘의 질문 조회 시작일, 면접 영상 내려받기 이름
process.env.TZ = 'Asia/Seoul';   // 한국 기기처럼 (Date를 쓰기 전에 정해야 함)
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const APP = readApp(process.argv[2]), L = APP.split('\n');
const { fnSrc } = finders(L);
const { ok, done } = checker();

console.log('[1] 그냥 UTC 날짜를 쓰는 곳이 없는지');
{ const utc = /toISOString\(\)\s*\.\s*(slice|substring)\(\s*0\s*,\s*10\s*\)|toISOString\(\)\.split\('T'\)\[0\]/;
  const kst = /9\s*\*\s*3600000|9\s*\*\s*3600\s*\*\s*1000|9\s*\*\s*36e5/;
  const bad = L.map((l, i) => [i + 1, l]).filter(([, l]) => utc.test(l) && !kst.test(l));
  ok(bad.length === 0, `toISOString().slice(0,10)은 +9시간 보정한 곳에서만 씀 (${bad.length}곳${bad.length ? ': ' + bad.map(([n, l]) => n + '줄 ' + l.trim().slice(0, 60)).join(' / ') : ''})`);
  ok(/download="모의면접_\$\{formatYmd\(new Date\(state\.startTime \|\| Date\.now\(\)\)\)\}/.test(APP), '면접 영상 이름: 시작 시각이 없어도 오류 없이 오늘 날짜');
  ok(/연습기록_\$\{formatYmd\(new Date\(\)\)\}\.csv/.test(APP), '연습 기록 CSV 이름: 기기 날짜');
  ok(/const since = formatYmd\(new Date\(Date\.now\(\) - 70 \* 86400000\)\)/.test(APP), '오늘의 질문 조회 시작일: 저장할 때(today())와 같은 기기 날짜'); }

console.log('[2] 한국 기기, 아침 9시 전 (UTC로는 아직 어제)');
const ctx = vm.createContext({ Date, String });
vm.runInContext(fnSrc('function formatYmd(d)') + '\nthis.formatYmd = formatYmd;', ctx);
const { formatYmd } = ctx;
const tzOk = new Date('2026-12-02T15:30:00Z').getHours() === 0;   // 한국 0시 30분
if (!tzOk) console.log('  (이 실행 파일은 TZ를 바꿀 수 없어 [2]의 날짜 비교는 건너뜀)');
else {
  const t = new Date('2026-12-02T15:30:00Z');
  ok(t.toISOString().slice(0, 10) === '2026-12-02', '예전 방식(UTC)은 어제 날짜 2026-12-02 — 고치기 전 문제');
  ok(formatYmd(t) === '2026-12-03', `formatYmd는 한국 날짜 2026-12-03 (${formatYmd(t)})`);
  ok(formatYmd(new Date('2026-12-03T14:59:00Z')) === '2026-12-03' && formatYmd(new Date('2026-12-03T15:00:00Z')) === '2026-12-04', '하루가 바뀌는 때 = 한국 자정');
  // 서버와 맞추는 한국 시간 계산과 같은 날인지 (한국 기기에서는 두 기준이 같아야 함)
  const kstKey = d => new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 10);
  ok([0, 1, 8.99, 9, 15, 23.99].every(h => { const d = new Date(Date.UTC(2026, 11, 2, 15) + h * 3600000); return formatYmd(d) === kstKey(d); }), '한국 기기에서는 기기 날짜 = 서버 한국 날짜 (하루 중 어느 때든)');
}

console.log('[3] 실패 상황');
{ let threw = false, s = ''; try{ s = formatYmd(new Date(undefined)); }catch(_){ threw = true; }
  ok(!threw, `시각이 없을 때 formatYmd는 오류를 내지 않음 (예전 toISOString은 RangeError) → '${s}'`);
  let threw2 = false; try{ new Date(undefined).toISOString(); }catch(_){ threw2 = true; }
  ok(threw2, '참고: 예전 방식은 시각이 없으면 오류 (그래서 영상 이름은 || Date.now()를 둠)'); }

done();
