// 실행: node scripts/tests/test_auth_messages.js index.html
// 로그인·가입 실패 문구(authErrorMessage): Supabase 영문 오류마다 무엇을 하면 되는지 알려 주는지
// 2026-12-02 이메일 확인을 켠 클론2에서 가입 직후 로그인 → '관리자에게 문의'로만 나와 메일 확인이 필요한 줄 몰랐음
const vm = require('vm');
const { readApp, finders, checker } = require('./lib/app');
const L = readApp(process.argv[2]).split('\n');
const { fnSrc } = finders(L);
const { ok, done } = checker();
const ctx = vm.createContext({});
vm.runInContext(fnSrc('function authErrorMessage(err, ctx)') + '\nthis.f = authErrorMessage;', ctx);
const f = ctx.f;

console.log('[1] 이메일 확인 전 로그인');
ok(/확인 링크/.test(f({ message: 'Email not confirmed' })), "'Email not confirmed' → 메일의 확인 링크를 누르라고 안내");
ok(!/관리자에게 문의/.test(f({ message: 'Email not confirmed' })), '관리자에게 문의하라고만 하지 않음');
ok(/확인 링크/.test(f({ message: 'email_not_confirmed' })), '오류 코드 모양(email_not_confirmed)도 같은 안내');

console.log('[2] 다른 실패도 할 일을 알려 줌');
ok(/비밀번호가 맞지 않/.test(f({ message: 'Invalid login credentials' })), '비밀번호 틀림');
ok(/이미 가입된/.test(f({ message: 'User already registered' })), '이미 가입');
ok(/1분 뒤/.test(f({ message: 'email rate limit exceeded' })), '요청이 너무 많음');
ok(/인터넷 연결/.test(f({ message: 'Failed to fetch' })), '인터넷 끊김');
ok(/로그인에 실패/.test(f(null, 'login')), '빈 오류 → 일반 실패 문구');

done();
