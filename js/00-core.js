// ZAVAPASS 앱 코드 00/17 — 기본: Supabase 연결 · 외부 AI로 보내기 전 가리기 · 영어판 · 화면 설정 · AI 채점 설정 · 예시 데이터 · state
// (2026-12-02 index.html에서 나눔. index.html이 js/00 → js/17 순서로 읽으며 모두 같은 전역을 씀 — 순서를 바꾸지 마세요)
/* ---------------- Supabase 백엔드 연결 ---------------- */
/* 2026-11-02a 클론: 주소·키를 코드에 박지 않고 config.js(window.ZAVAPASS_ENV)에서 읽음.
   운영 DB(ZAVAPASS) 주소나 키가 들어오면 연결하지 않고 멈춤 → 클론에서 무엇을 해도 운영 DB는 건드리지 않음 */
const ZAVAPASS_ENV = window.ZAVAPASS_ENV || {};
const SUPABASE_URL = String(ZAVAPASS_ENV.VITE_SUPABASE_URL || '').trim();
/* 문의 창구: 카카오톡 채널 주소 (예: https://pf.kakao.com/_xxxxx/chat). 비워 두면 문의 버튼이 숨겨짐 */
const KAKAO_CHANNEL_URL = '';   // 2026-11-02b 대학 데모: 협회 카카오톡 채널을 쓰지 않음 (문의는 '의견 보내기'로)
const SUPABASE_ANON_KEY = String(ZAVAPASS_ENV.VITE_SUPABASE_ANON_KEY || '').trim();
const PROD_SUPABASE_REFS = ['aqkukxcjcbfxqfesmuva'];   // 운영 ZAVAPASS 프로젝트: 클론에서는 절대 연결 금지
(function(){
  let keyRef = '';
  try{ keyRef = JSON.parse(atob(SUPABASE_ANON_KEY.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).ref || ''; }catch(_){}
  const why = !SUPABASE_URL || !SUPABASE_ANON_KEY ? 'DB 연결 정보(config.js)가 없어요.'
    : PROD_SUPABASE_REFS.some(r => SUPABASE_URL.includes(r) || keyRef === r) ? '운영 DB 주소가 들어 있어 연결을 막았어요.'
    : !/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(SUPABASE_URL) ? 'DB 주소(VITE_SUPABASE_URL) 형식이 달라요.'
    : !/^[A-Za-z0-9._-]+$/.test(SUPABASE_ANON_KEY) ? 'DB 키(VITE_SUPABASE_ANON_KEY) 안에 쓸 수 없는 글자가 섞여 있어요.'   // 2026-11-02f 잘못된 값이면 '인터넷 연결' 오류 대신 바로 알림
    : !/^sb_publishable_/.test(SUPABASE_ANON_KEY) && (!keyRef || !SUPABASE_URL.includes(keyRef)) ? 'DB 키(VITE_SUPABASE_ANON_KEY)가 주소와 같은 프로젝트 것이 아니에요.' : '';
  if(!why) return;
  try{ const d = document.createElement('div'); d.setAttribute('role','alert'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:16px/1.6 system-ui,sans-serif;color:#1c1c1e';
    d.innerHTML = '<div><b>클론 사이트를 시작하지 않았어요.</b><br>' + why + '<br>VITE_SUPABASE_URL·VITE_SUPABASE_ANON_KEY를 클론 프로젝트 값으로 맞춰 주세요.</div>';
    (document.documentElement).appendChild(d); }catch(_){}
  window.__ZV_HALT = why;   /* 2026-12-02 파일을 나눠서: js/01~17도 첫 줄에서 이것을 보고 멈춤 (예전처럼 앱 코드 전체가 멈춤) */
  throw new Error('[clone] ' + why);
})();
if(typeof window.supabase === 'undefined'){   // 2026-10-22v 부품을 세 곳 모두에서 못 받은 경우: 멈춘 화면 대신 안내
  try{ const d = document.createElement('div'); d.setAttribute('role','alert'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:16px/1.6 system-ui,sans-serif;color:#1c1c1e';
    d.innerHTML = '<div><b>화면에 필요한 파일을 받지 못했어요.</b><br>인터넷 연결을 확인한 뒤 새로고침해 주세요. 회사·학교 와이파이라면 휴대폰 데이터로 바꿔 보세요.<br><br><button type="button" onclick="location.reload()" style="padding:10px 20px;border-radius:10px;border:0;background:#2F6FE0;color:#fff;font-size:15px">새로고침</button></div>';
    (document.body || document.documentElement).appendChild(d); }catch(_){}
}
/** 2026-12-09 반쯤 끊긴 와이파이에서 요청이 끝나지도 실패하지도 않으면 '로그인 중…'·'저장 중'·'불러오는 중…'에 계속 갇히던 것 → DB·로그인 요청은 30초, 그 밖(서버 함수·파일)은 150초가 지나면 끊고 '응답이 늦어요'로 알림 (부르는 쪽이 따로 끊는 신호를 주면 그것도 같이 들음. AbortError로 끊어야 supabase-js가 읽기를 30초씩 세 번 더 다시 하지 않음) */
const zvFetch = (input, init)=>{ init = init || {}; const url = String((input && input.url) || input || ''), ms = /\/(rest|auth)\/v1\//.test(url) ? 30000 : 150000; if(typeof AbortController === 'undefined') return fetch(input, init); const ac = new AbortController(), up = init.signal, stop = why=>{ try{ ac.abort(why); }catch(_){ try{ ac.abort(); }catch(__){} } }; if(up){ if(up.aborted) stop(up.reason); else up.addEventListener('abort', ()=>stop(up.reason), { once:true }); } const t = setTimeout(()=>{ let e; try{ e = new DOMException('요청 시간 초과(timeout)', 'AbortError'); }catch(_){ e = new Error('요청 시간 초과(timeout)'); } stop(e); }, ms); return fetch(input, Object.assign({}, init, { signal: ac.signal })).finally(()=>clearTimeout(t)); };
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { fetch: zvFetch } });
/* ---------------- 2026-11-17 외부 AI로 보내기 전 학번·이름 가리기 (AiMask) ----------------
 * AI 서버 함수로 보내는 글(답변·서류·질문)에서 본인 이름·학번·전화·이메일·주민번호를 표시([이름]·[학번]…)로 바꿔 보내고,
 * 돌아온 결과에서는 다시 원래 글자로 되돌려 화면에 보여 줌. 서버가 DB에서 직접 읽는 서류(note-check)는 서버에서 가림. */
const AiMask = {
  FN: new Set(['grade-answer','followup-question','rewrite-answer','intro-coach','debate-coach','real-review','set-review','pick-questions','note-check','inbody-read']),
  count: 0, last: null,
  /** 글 하나를 가림. map: 표시 → 원래 글자 (되돌릴 때 씀) */
  text(t, map){
    if(typeof t !== 'string' || t.length < 2) return t;
    const u = (typeof state !== 'undefined' && state.currentUser) || {}; let out = t;
    const put = (orig, tag)=>{ if(tag === '[이름]' || tag === '[학번]'){ if(!map.has(tag)) map.set(tag, orig); return tag; }
      for(const [k, v] of map) if(v === orig && k.startsWith(tag.slice(0, -1))) return k;
      let i = 1; while(map.has(tag.slice(0, -1) + i + ']')) i++; const key = tag.slice(0, -1) + i + ']'; map.set(key, orig); return key; };
    const nm = String(u.name || '').replace(/\s/g, '');
    if(/^[가-힣]{3,5}$/.test(nm)) out = out.replace(new RegExp(nm.split('').join('\\s?'), 'g'), ()=>put(u.name, '[이름]'));
    else if(/^[가-힣]{2}$/.test(nm)) out = out.replace(new RegExp('(?<![가-힣])' + nm + '(?=(입니다|이라고|라고|이에요|예요|이고|이며|입니|\\s|[.,!?]|$))', 'g'), ()=>put(u.name, '[이름]'));   // 두 글자 이름은 낱말과 겹칠 수 있어 앞뒤를 봄
    const sid = String(u.email || '').split('@')[0];
    if(/^[A-Za-z]?\d{6,12}$/.test(sid)) out = out.replace(new RegExp('(?<!\\d)' + sid + '(?!\\d)', 'g'), ()=>put(sid, '[학번]'));
    out = out.replace(/\b\d{6}\s?-\s?[1-4]\d{6}\b/g, m=>put(m, '[주민번호]'));
    out = out.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, m=>put(m, '[이메일]'));
    out = out.replace(/\b01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}\b/g, m=>put(m, '[전화]'));
    out = out.replace(/((?:성\s*명|학생\s*명|성함|(?<![가-힣] ?)이\s*름)\s*[:：]\s*)([가-힣](?: ?[가-힣]){1,3}(?![가-힣]))/g, (m, a, v)=>a + put(v, '[성명]'));
    out = out.replace(/((?:학\s*번|학생\s*번호|수험\s*번호)\s*[:：]?\s*)([A-Za-z]?\d[\d-]{5,14})/g, (m, a, v)=>a + put(v, '[번호]'));
    return out;
  },
  deep(v, map){
    if(typeof v === 'string') return this.text(v, map);
    if(Array.isArray(v)) return v.map(x=>this.deep(x, map));
    if(v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype){ const o = {}; for(const k in v) o[k] = this.deep(v[k], map); return o; }
    return v;
  },
  undo(v, map){
    if(typeof v === 'string'){ if(v.indexOf('[') < 0) return v; let out = v; for(const [k, orig] of map) out = out.split(k).join(orig); return out; }
    if(Array.isArray(v)) return v.map(x=>this.undo(x, map));
    if(v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype){ const o = {}; for(const k in v) o[k] = this.undo(v[k], map); return o; }
    return v;
  },
  install(){
    try{
      const FP = Object.getPrototypeOf(sb.functions), orig = FP.invoke; if(!orig || FP._aiMask) return; FP._aiMask = true;
      FP.invoke = async function(name, opt){
        const b = opt && opt.body;
        if(!AiMask.FN.has(name) || !b || typeof b !== 'object' || Object.getPrototypeOf(b) !== Object.prototype) return orig.call(this, name, opt);
        let map = new Map(), body = b; try{ body = AiMask.deep(b, map); }catch(e){ console.warn('[가리기]', e); map = new Map(); body = b; }
        if(map.size){ AiMask.count += map.size; AiMask.last = { fn: name, n: map.size, tags: [...map.keys()], at: Date.now() }; }
        const r = await orig.call(this, name, map.size ? Object.assign({}, opt, { body }) : opt);
        if(map.size && r && r.data && typeof r.data === 'object'){ try{ r.data = AiMask.undo(r.data, map); }catch(e){ console.warn('[가린 글 되돌리기]', e); } }
        return r;
      };
    }catch(e){ console.warn('[AiMask 설치 실패]', e); }
  }
};
AiMask.install();
/* ---------------- 2026-11-17 화면 영어판 (I18n) ----------------
 * 화면 글자는 한국어로 그려진 뒤, 언어가 English면 i18n-en.js의 표(한국어 → 영어)로 바꿔 보여 줌.
 *  - 숫자는 #로 바꿔서 찾음: "질문 2 / 5" → 표의 "질문 # / #" → "Question 2 / 5"
 *  - ' · '로 이어진 글은 조각마다 따로 바꿈 (회사 이름처럼 표에 없는 조각은 그대로)
 *  - 면접 질문·답변·AI 피드백 같은 내용 글은 표에 없으므로 한국어 그대로 (1단계: 화면 글자만)
 *  언어를 바꾸면 새로 고침. 이 기기에 기억(zp_lang). */
const I18n = {
  lang: (()=>{ try{ return localStorage.getItem('zp_lang') === 'en' ? 'en' : 'ko'; }catch(_){ return 'ko'; } })(),
  D: null, collect: false, miss: new Set(),
  set(l){ try{ localStorage.setItem('zp_lang', l === 'en' ? 'en' : 'ko'); }catch(_){} location.reload(); },
  one(k){ const D = this.D; if(!D) return null;
    if(D[k] != null) return D[k];
    const nums = []; const tk = k.replace(/\d+(?:[.,:]\d+)*/g, m=>{ nums.push(m); return '#'; });
    const tv = D[tk]; if(tv == null) return null;
    let i = 0; return tv.replace(/#(\d)?/g, (m, d)=>d ? (nums[+d - 1] != null ? nums[+d - 1] : '') : (nums[i] != null ? nums[i++] : '')); },
  t(raw, tag){ if(!raw || !/[가-힣]/.test(raw)) return null;
    const k = raw.replace(/\s+/g, ' ').trim(); if(!k) return null;
    let v = tag ? this.one(k + '@' + tag) : null;   /* 같은 낱말이 자리에 따라 뜻이 다르면 "시간@i"처럼 태그를 붙인 줄을 먼저 씀 */
    if(v == null) v = this.one(k);
    if(v == null && k.indexOf(' · ') > 0){ let hit = false; const parts = k.split(' · ').map(x=>{ if(!/[가-힣]/.test(x)) return x; const y = this.one(x.trim()); if(y != null){ hit = true; return y; } if(this.collect) this.miss.add(x.trim()); return x; }); if(hit) v = parts.join(' · '); else return null; }
    if(v == null){ if(this.collect && k.length <= 160) this.miss.add(k); return null; }
    return raw.match(/^\s*/)[0] + v + raw.match(/\s*$/)[0]; },
  node(n){
    if(n.nodeType === 3){ const p = n.parentNode; if(!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; const v = this.t(n.nodeValue, p.nodeName.toLowerCase()); if(v != null && v !== n.nodeValue) n.nodeValue = v; return; }
    if(n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.nodeName)) return;
    if(n.id && /^(setup-cam-msg|resume-drop-label|rec-log|au-pw-code|lg-lang)$/.test(n.id)) return;   /* 화면 글자를 다시 읽어 판단하는 칸은 바꾸지 않음 */
    for(const a of ['placeholder','title','aria-label','alt']){ const x = n.getAttribute(a); if(x && /[가-힣]/.test(x)){ const v = this.t(x); if(v != null && v !== x) n.setAttribute(a, v); } }
    if(n.nodeName === 'TEXTAREA') return;   /* 입력 칸: 안내 글자(placeholder)만 바꾸고, 사용자가 쓴 글은 건드리지 않음 */
    for(let c = n.firstChild; c; c = c.nextSibling) this.node(c); },
  watch(){
    this.node(document.body);
    new MutationObserver(ms=>{ for(const m of ms){ try{ if(m.type === 'characterData') this.node(m.target); else if(m.type === 'attributes') this.node(m.target); else m.addedNodes.forEach(x=>this.node(x)); }catch(_){} } })
      .observe(document.body, { childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['placeholder','title','aria-label'] });
    const tr = m=>{ const s = String(m == null ? '' : m); const whole = this.t(s); if(whole != null) return whole; return s.split('\n').map(x=>{ const y = this.t(x); return y != null ? y : x; }).join('\n'); };
    const oc = window.confirm.bind(window), oa = window.alert.bind(window); window.confirm = m=>oc(tr(m)); window.alert = m=>oa(tr(m)); },
  start(){
    try{ const lb = document.getElementById('lg-lang'); if(lb) lb.textContent = this.lang === 'en' ? '한국어' : 'English'; }catch(_){}
    try{ if(/[?&]i18ncollect=1/.test(location.search)){ this.collect = true; this.lang = 'en'; this.D = {}; } }catch(_){}
    if(this.lang !== 'en') return;
    document.documentElement.lang = 'en'; document.documentElement.classList.add('lang-en');
    const go = ()=>{ if(document.body) this.watch(); else document.addEventListener('DOMContentLoaded', ()=>this.watch()); };
    if(this.collect) return go();
    const s = document.createElement('script'); s.src = 'i18n-en.js?v=' + encodeURIComponent(typeof APP_VERSION !== 'undefined' ? APP_VERSION : ''); s.onload = ()=>{ this.D = window.ZP_EN || {}; go(); }; s.onerror = ()=>{ console.warn('[영어판] 번역 표를 불러오지 못했어요'); };
    document.head.appendChild(s); }
};
I18n.start();
/* ---------------- 2026-11-17 화면 설정 (UiPref): 색약용 화면 — 이 기기에 기억 ---------------- */
const UiPref = {
  cvd(){ try{ return localStorage.getItem('zp_cvd') === '1'; }catch(_){ return false; } },
  setCvd(on){ try{ localStorage.setItem('zp_cvd', on ? '1' : '0'); }catch(_){} document.documentElement.classList.toggle('cvd', !!on); this.render();
    try{ showToast(on ? '색약용 화면을 켰어요.' : '색약용 화면을 껐어요.', 'ok'); }catch(_){} try{ Activity.log('ui_pref', { cvd: !!on }); }catch(_){} },
  render(){ const b = document.getElementById('ui-pref'); if(!b) return; const on = this.cvd();
    b.innerHTML = `<div class="ui-pref-row"><div><b>색약용 화면</b><small>초록색으로 보여 주던 표시를 파란색으로 바꾸고, 색으로만 구분하던 곳에 ✓ · ! · × 기호를 붙여요. 이 기기에 기억해요.</small></div><button type="button" class="ui-sw" role="switch" aria-checked="${on}" aria-label="색약용 화면" onclick="UiPref.setCvd(${!on})"></button></div>
      <div class="ui-pref-row"><div><b>언어 · Language</b><small>화면 글자를 영어로 바꿔요. 면접 질문과 피드백 내용은 한국어로 나와요. 바꾸면 화면을 새로 불러와요.</small></div><div class="ui-seg" role="group" aria-label="언어"><button type="button" aria-pressed="${I18n.lang !== 'en'}" onclick="I18n.set('ko')">한국어</button><button type="button" aria-pressed="${I18n.lang === 'en'}" onclick="I18n.set('en')">English</button></div></div>`; }
};

/* ---------------- AI 채점 설정 ----------------
 * true  : Supabase Edge Function 'grade-answer'(OpenAI)로 채점 시도. 실패하면 로컬 채점으로 자동 대체.
 * false : Edge Function을 아예 호출하지 않고 로컬 채점만 사용 (배포 전/비용 절감 시).
 */
const AI_GRADING_ENABLED = true;    // grade-answer 배포 완료(2026-09-22) → 켬. 끄려면 false
const AI_GRADING_TIMEOUT_MS = 35000;   // 2026-11-05 A~E 채점(엑셀 기준)은 11~14초 걸려 넉넉히

function formatDateFull(iso){
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
}
function formatDateShort(iso){
  const d = new Date(iso);
  return `${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
}

/* ---------------- mock data ---------------- */
const ICONS = {
  /* 듀오톤(면 + 선) 아이콘 — class="dt"는 연한 면 채움 (2026-09-28 교체) */
  dome: '<path class="dt" d="M5 11.5a7 6.5 0 0 1 14 0z"/><path d="M5 11.5a7 6.5 0 0 1 14 0"/><path d="M12 5V3.2"/><path class="dt" d="M4.5 11.5h15V20h-15z"/><path d="M4.5 11.5h15V20h-15z"/><path d="M8.5 11.5V20M12 11.5V20M15.5 11.5V20"/><path d="M2.5 20h19"/>',
  columns: '<path class="dt" d="M3 9.2L12 4.5l9 4.7z"/><path d="M3 9.2L12 4.5l9 4.7z"/><path class="dt" d="M5.5 9.2h13V19h-13z"/><path d="M5.5 9.2h13V19h-13z"/><path d="M9 9.2V19M12 9.2V19M15 9.2V19"/><path d="M3 19h18"/>',
  scale: '<path d="M12 4.6V19"/><circle class="dt" cx="12" cy="3.6" r="1.3"/><circle cx="12" cy="3.6" r="1.3"/><path d="M4.5 7h15"/><path d="M6 7l-3.2 6.5M6 7l3.2 6.5"/><path d="M18 7l-3.2 6.5M18 7l3.2 6.5"/><path class="dt" d="M2.6 13.5h6.8a3.4 3.4 0 0 1-6.8 0z"/><path d="M2.6 13.5h6.8a3.4 3.4 0 0 1-6.8 0z"/><path class="dt" d="M14.6 13.5h6.8a3.4 3.4 0 0 1-6.8 0z"/><path d="M14.6 13.5h6.8a3.4 3.4 0 0 1-6.8 0z"/><path class="dt" d="M8 19h8a1.5 1.5 0 0 1 1.5 1.5V21h-11v-.5A1.5 1.5 0 0 1 8 19z"/><path d="M8 19h8a1.5 1.5 0 0 1 1.5 1.5V21h-11v-.5A1.5 1.5 0 0 1 8 19z"/>',
  shield: '<path class="dt" d="M12 3l7 2.8v6.1c0 4.4-3 7.4-7 8.9-4-1.5-7-4.5-7-8.9V5.8z"/><path d="M12 3l7 2.8v6.1c0 4.4-3 7.4-7 8.9-4-1.5-7-4.5-7-8.9V5.8z"/><path d="M9 12.2l2.1 2.1 4-4.3"/>',
  sun: '<ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(0 12 8)"/><ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(45 12 8)"/><ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(90 12 8)"/><ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(135 12 8)"/><ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(180 12 8)"/><ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(225 12 8)"/><ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(270 12 8)"/><ellipse class="dt" cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(315 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(0 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(45 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(90 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(135 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(180 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(225 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(270 12 8)"/><ellipse cx="12" cy="2.9" rx="1.4" ry="2.15" transform="rotate(315 12 8)"/><circle class="dt" cx="12" cy="8" r="2.4"/><circle cx="12" cy="8" r="2.4"/><path d="M12 13.2v9.3"/><path class="dt" d="M12 20.6c-.5-2.5-2.3-3.9-5-3.9.2 2.6 2.1 4.2 5 3.9z"/><path d="M12 20.6c-.5-2.5-2.3-3.9-5-3.9.2 2.6 2.1 4.2 5 3.9z"/>',
  cap: '<path class="dt" d="M2.2 9.6L12 5l9.8 4.6L12 14.2z"/><path d="M2.2 9.6L12 5l9.8 4.6L12 14.2z"/><path class="dt" d="M6.2 11.6v4.2c0 1.7 2.6 3.1 5.8 3.1s5.8-1.4 5.8-3.1v-4.2L12 14.2z"/><path d="M6.2 11.6v4.2c0 1.7 2.6 3.1 5.8 3.1s5.8-1.4 5.8-3.1v-4.2"/><path d="M21.8 9.6v5.6"/>',
  briefcase: '<rect class="dt" x="4.5" y="3" width="11" height="18" rx="1.6"/><rect x="4.5" y="3" width="11" height="18" rx="1.6"/><path class="dt" d="M15.5 9h3.2a1.3 1.3 0 0 1 1.3 1.3V21h-4.5z"/><path d="M15.5 9h3.2a1.3 1.3 0 0 1 1.3 1.3V21"/><path d="M7.8 7h1.6M10.6 7h1.6M7.8 10.4h1.6M10.6 10.4h1.6M7.8 13.8h1.6M10.6 13.8h1.6M17.2 12.5h1M17.2 15.5h1"/><path d="M8.9 21v-3.2h2.2V21"/><path d="M2.5 21h19"/>',
  laptop: '<rect class="dt" x="4" y="4.5" width="16" height="11" rx="1.6"/><rect x="4" y="4.5" width="16" height="11" rx="1.6"/><path class="dt" d="M2.5 19l1.8-3.5h15.4l1.8 3.5z"/><path d="M2.5 19l1.8-3.5h15.4l1.8 3.5z"/><path d="M8.5 10l2 2 4-4"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  /* 2026-11-09 병원·의료 분야 */
  medic: '<rect class="dt" x="3.5" y="3.5" width="17" height="17" rx="3"/><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M12 7.5v9M7.5 12h9"/>'
};
const GROUPS = {
  '공공기관': {bg:'var(--blue-100)', dark:'var(--blue-600)', bar:'var(--blue-500)'},
  '지원기관': {bg:'var(--teal-100)', dark:'var(--teal-600)', bar:'var(--teal-600)'},
  '교육기관': {bg:'var(--teal-100)', dark:'var(--teal-600)', bar:'var(--teal-600)'},
  '민간':     {bg:'var(--amber-100)', dark:'var(--amber-600)', bar:'var(--amber-600)'},
  '의료':     {bg:'var(--teal-100)', dark:'var(--teal-600)', bar:'var(--teal-600)'}
};
const STENO_FIELDS = [
  {id:'assembly', name:'국회 속기사', group:'공공기관', icon:'dome',
    desc:'본회의·상임위원회 회의록 속기 실무를 준비합니다.',
    examples:['국회 상임위원회 회의 중 발언자가 겹칠 경우, 어떤 방식으로 속기 순서를 정리하시겠습니까?','속기록의 공정성과 정확성을 동시에 지키기 위해 본인이 세운 원칙이 있다면 말씀해 주세요.']},
  {id:'council', name:'의회 속기사', group:'공공기관', icon:'columns',
    desc:'지방의회 회의 및 위원회 속기 실무를 다룹니다.',
    examples:['지방의회 회의에서 방언이나 사투리가 섞인 발언을 속기할 때의 처리 기준을 설명해 주세요.']},
  {id:'court', name:'법원 속기사', group:'공공기관', icon:'scale',
    desc:'법정 심리 및 조서 작성 관련 질의로 구성됩니다.',
    examples:['법정 속기 중 증인의 진술이 빠르게 진행될 때, 정확도를 유지하는 본인만의 방법은 무엇인가요?']},
  {id:'prosecution', name:'검찰 속기사', group:'공공기관', icon:'shield',
    desc:'수사 조서 속기와 보안 의식을 점검하는 질문입니다.',
    examples:['수사 기록의 보안 유지를 위해 반드시 지켜야 한다고 생각하는 원칙은 무엇인가요?']},
  {id:'sunflower', name:'해바라기센터 속기사', group:'지원기관', icon:'sun',
    desc:'피해자 진술 속기와 상담 윤리 관련 질문입니다.',
    examples:['피해자 진술을 속기할 때, 심리적 안정을 해치지 않기 위해 주의하는 태도는 무엇인가요?']},
  {id:'education', name:'교육 속기사', group:'교육기관', icon:'cap',
    desc:'강의 자막 및 교육 콘텐츠 속기 역량을 확인합니다.',
    examples:['전문 용어가 많은 강의를 속기할 때, 사전 준비는 어떻게 하시나요?']},
  {id:'corporate', name:'사기업 속기사', group:'민간', icon:'briefcase',
    desc:'회의록 작성 및 보고서 요약 능력을 평가합니다.',
    examples:['임원 회의록 작성 시 발언 내용을 요약할지 전문(全文) 그대로 기록할지 판단하는 기준은 무엇인가요?']},
  {id:'freelance', name:'프리랜서 속기사', group:'민간', icon:'laptop',
    desc:'다양한 클라이언트 대응과 자기관리 역량을 묻습니다.',
    examples:['여러 클라이언트의 마감을 동시에 관리해야 할 때 본인만의 우선순위 기준을 말씀해 주세요.']},
];
/* 2026-11-02k 대학 데모: 속기사 8개 분야(STENO_FIELDS)는 지우지 않고 숨기고, 기관 유형으로 묶은 5개 분야를 씀.
   roles·org·ex·post는 '면접 준비' 흐름(StartFlow)의 기업·직무 단계에서 씀. ZAVAPASS(속기사) 화면으로 되돌리려면 DEMO_UNIV_FIELDS = false */
const UNIV_FIELDS = [
  {id:'gov', name:'공무원', group:'공공기관', icon:'scale', from:'국회·의회·법원·검찰',
    desc:'국가·지방직 행정과 법원·검찰 직렬 면접을 준비해요.',
    roles:['국가직 행정','지방직 행정','법원직','검찰직'], org:'목표 기관', ex:'○○시청 (예시)',
    post:'· 공직가치(공정·책임) 관련 경험\n· 민원 응대·상황 판단 능력\n· 지역 현안에 대한 이해',
    examples:['공무원으로서 가장 중요하다고 생각하는 공직가치와 그 이유를 말씀해 주세요.']},
  {id:'pubcorp', name:'공공기관·공기업', group:'공공기관', icon:'columns', from:'새 분야',
    desc:'행정·사무·기술직 공공기관 면접을 준비해요.',
    roles:['행정','사무','기술'], org:'목표 기관', ex:'○○공사 (예시)',
    post:'· NCS 직업기초능력(의사소통·문제해결)\n· 공공성과 고객 만족에 대한 이해\n· 관련 자격증 우대',
    examples:['공공기관 직원에게 필요한 공공성이란 무엇이라고 생각하나요?']},
  /* 2026-11-09 병원·의료: 보건계열(간호·언어청각·사회복지 등) 학생용. 대학병원·국립대병원·건강보험 기관 */
  {id:'medical', name:'병원·의료', group:'의료', icon:'medic', from:'새 분야',
    desc:'간호사·보건의료기사·병원 행정 면접을 준비해요.',
    roles:['간호사','보건의료기사','병원 행정'], org:'목표 병원·기관', ex:'○○대학교병원 (예시)',
    post:'· 해당 면허(취득 예정) 소지자\n· 교대 근무 가능자\n· 임상 실습·봉사 경험 우대',
    examples:['환자 안전을 위해 신규 간호사가 꼭 지켜야 할 것은 무엇이라고 생각하나요?']},
  {id:'corp', name:'대기업·중견기업', group:'민간', icon:'briefcase', from:'사기업',
    desc:'영업·마케팅·인사·재무 직무 면접을 준비해요.',
    roles:['영업','마케팅','인사','재무·회계'], org:'목표 기업', ex:'한빛전자 (예시)',
    post:'· 고객 응대·거래처 관리 경험 우대\n· 엑셀로 매출 자료를 정리·분석할 수 있는 분\n· 운전면허 1종 보통',
    examples:['우리 회사에 지원한 이유와 입사 후 이루고 싶은 목표를 말씀해 주세요.']},
  {id:'startup', name:'스타트업·중소기업', group:'민간', icon:'laptop', from:'사기업·프리랜서',
    desc:'기획·운영·개발 직무 면접을 준비해요.',
    roles:['서비스 기획','운영','IT 개발'], org:'목표 기업', ex:'스텝업랩 (예시)',
    post:'· 빠르게 배우고 주도적으로 일한 경험\n· 데이터로 문제를 찾고 개선한 경험\n· 협업 도구(노션·슬랙) 사용 경험',
    examples:['정해진 답이 없는 일을 스스로 찾아서 해결해 본 경험을 말씀해 주세요.']},
  {id:'welfare', name:'교육·복지·비영리', group:'교육기관', icon:'cap', from:'교육·해바라기센터',
    desc:'교육 행정·상담·복지 분야 면접을 준비해요.',
    roles:['교육 행정','상담·복지','비영리 사업'], org:'목표 기관', ex:'○○종합사회복지관 (예시)',
    post:'· 대상자 상담·돌봄 봉사 경험\n· 사회복지사 자격 취득(예정)자 우대\n· 프로그램 기획·운영 경험',
    examples:['도움이 필요한 사람을 대할 때 가장 중요하게 생각하는 태도는 무엇인가요?']},
];
const DEMO_UNIV_FIELDS = true;
/* 2026-11-09c 대학 모드: 원래 유료 서비스용 '이용 기간' 설정 칸과 국회 베타 프리셋을 숨김 (학교는 재학 기간 동안 씀) */
try{ if(DEMO_UNIV_FIELDS){ document.documentElement.classList.add('univ'); document.head.insertAdjacentHTML('beforeend', '<style id="univ-hide">html.univ #modal-permission .until-block, html.univ #perm-bulk-preset, html.univ .au-edit-row:has(#au-until), html.univ .mp-info:has(#mp-until){display:none !important;} #screen-admin .admin-menu-btn.amb-ops{opacity:.72;} #screen-admin .admin-menu-btn.amb-ops.active{opacity:1;}</style>'); } }catch(_){}
const FIELDS = DEMO_UNIV_FIELDS ? UNIV_FIELDS : STENO_FIELDS;
/* 면접자 계정 및 기관별 권한은 이제 Supabase profiles 테이블에 저장됩니다.
   state.adminUsers 에 관리자 화면에서 불러온 목록을 캐싱해 둡니다. */

/* 분야별 공통 질문 & 답변 예시 (연습 화면용 문제은행) */
/* 문제은행 데이터 헬퍼 — 각 문항은 화면에 보이는 hint(참고용 문장), 채점 전용 ref(정답 데이터),
   그리고 난이도 필터링에 쓰이는 diff(하/중/상)를 함께 가집니다. */
function qaCategory(category, diff, items){
  items.forEach(it=>{ it.diff = diff; });
  return { category, diff, items };
}

/* 2026-10-22v: 질문·모범답안을 화면 파일에 넣어 두지 않음.
   예전에는 여기 문제은행이 통째로 들어 있어서 로그인하지 않아도 페이지 소스로 볼 수 있었음.
   이제는 로그인 후 '이용 중인 사람'만 DB에서 받아 QuestionBank.rebuild()가 아래 세 칸을 채움. */
const COMMON_QA = {};
const PUBLIC_COMMON_QA = [];
const EXAM_QA = {};
/* 2026-11-02r 대학 데모 기본 질문 은행: 클론에는 직무 질문 DB가 없어서, 문제은행이 비면 이 질문들로 면접을 진행함.
   '질문 미리 연습' 화면에도 같은 질문을 보여 줘서 미리 연습한 질문이 본 면접에 나오게 함 (모범답안 없음 → 답변 구성 기준으로 평가) */
const UNIV_QA = {
  // 2026-11-02t 늘림: 첫·마지막 질문 + 공통 14 + 분야별 10 + 전공·경험 면접 10
  first: { q:'1분 동안 자기소개를 해 주세요.', diff:'하' },
  last: { q:'마지막으로 하고 싶은 말이 있나요?', diff:'하' },
  common: [
    { q:'이 분야에 지원한 이유는 무엇인가요?', diff:'하' },
    { q:'본인의 강점과 그 강점이 드러난 경험을 말씀해 주세요.', diff:'중' },
    { q:'본인의 단점은 무엇이고, 그것을 보완하기 위해 어떤 노력을 했나요?', diff:'중' },
    { q:'다른 지원자와 구별되는 나만의 경쟁력은 무엇인가요?', diff:'중' },
    { q:'가장 성취감을 느꼈던 경험을 말씀해 주세요.', diff:'하' },
    { q:'팀 프로젝트에서 의견이 맞지 않았던 경험과 어떻게 해결했는지 말씀해 주세요.', diff:'중' },
    { q:'리더 역할을 맡아 팀을 이끈 경험이 있나요?', diff:'중' },
    { q:'계획대로 되지 않았던 경험과 그 뒤에 무엇을 했는지 말씀해 주세요.', diff:'중' },
    { q:'스트레스를 받을 때 어떻게 관리하나요?', diff:'하' },
    { q:'입사 후 5년 뒤 자신의 모습은 어떨 것 같나요?', diff:'하' },
    { q:'함께 일하는 동료가 규칙을 어기는 것을 봤다면 어떻게 하겠습니까?', diff:'상' },
    { q:'상사가 본인의 의견과 다른 지시를 내리면 어떻게 하겠습니까?', diff:'상' },
    { q:'준비한 일에 마감 직전 문제가 생겼다면 어떻게 대처하겠습니까?', diff:'상' },
    { q:'최근에 관심 있게 본 사회 이슈와 그에 대한 생각을 말씀해 주세요.', diff:'상' } ],
  gov: [
    { q:'공무원으로서 가장 중요하다고 생각하는 공직가치와 그 이유를 말씀해 주세요.', diff:'중' },
    { q:'공무원에게 필요한 덕목 중 본인이 가장 자신 있는 것은 무엇인가요?', diff:'하' },
    { q:'공무원이 된 뒤 이루고 싶은 목표는 무엇인가요?', diff:'하' },
    { q:'민원인이 규정에 맞지 않는 요구를 계속할 때 어떻게 대응하겠습니까?', diff:'상' },
    { q:'국민의 입장에서 불편했던 행정 서비스가 있다면 어떻게 바꾸고 싶나요?', diff:'중' },
    { q:'공정하게 일을 처리하기 위해 노력했던 경험이 있나요?', diff:'중' },
    { q:'왜 공무원이 되려고 하며, 왜 이 지역에서 일하고 싶은지 말씀해 주세요.', diff:'하' },   /* 2026-11-09 대학 추가 데이터(강원 지방공무원 후기) */
    { q:'직무 전문성을 키우기 위해 평소 꾸준히 노력한 경험을 말씀해 주세요.', diff:'중' },
    { q:'의견이 다른 사람들 사이에서 조율해 공동 목표를 이룬 경험이 있나요?', diff:'중' },
    { q:'기존 방식을 바꿔 더 나은 결과를 낸 경험을 말씀해 주세요.', diff:'중' },
    { q:'정책을 만들 때 주민 참여가 왜 필요한지 사례를 들어 말씀해 주세요.', diff:'상' },
    { q:'강원특별자치도(또는 지원 시군)의 현안 하나를 골라 개선 방안을 말씀해 주세요.', diff:'상' },
    { q:'업무가 몰려 야근이 계속된다면 어떻게 하겠습니까?', diff:'중' },
    { q:'정책을 알릴 때 주민 참여를 높이는 방법은 무엇이라고 생각하나요?', diff:'중' },
    { q:'상급자가 부당한 지시를 한다면 어떻게 대응하겠습니까?', diff:'상' },
    { q:'우리 지역의 현안 하나를 고르고 해결 방안을 말씀해 주세요.', diff:'상' } ],
  pubcorp: [
    { q:'공공기관 직원에게 필요한 공공성이란 무엇이라고 생각하나요?', diff:'중' },
    { q:'공공기관과 민간기업의 차이는 무엇이라고 생각하나요?', diff:'하' },
    { q:'입사 후 지원한 직무에서 어떤 전문성을 키우고 싶나요?', diff:'하' },
    { q:'정해진 원칙을 지키기 위해 손해를 감수했던 경험이 있나요?', diff:'중' },
    { q:'규정과 고객의 요구 사이에서 갈등했던 경험이 있나요?', diff:'중' },
    { q:'처음 해 보는 업무를 맡았을 때 어떻게 익혔는지 말씀해 주세요.', diff:'중' },
    { q:'지원한 기관이 사회적 가치를 실현한 사례 하나를 말씀해 주세요.', diff:'중' },
    { q:'청렴하지 못한 관행을 발견했다면 어떻게 하겠습니까?', diff:'상' },
    { q:'공공기관에서 디지털 전환이 가장 필요한 업무는 무엇이라고 생각하나요?', diff:'상' },
    { q:'지원한 기관의 주요 사업 하나를 설명하고 개선 아이디어를 말씀해 주세요.', diff:'상' } ],
  corp: [
    { q:'우리 회사에 지원한 이유와 입사 후 이루고 싶은 목표를 말씀해 주세요.', diff:'하' },
    { q:'10년 뒤 이 회사에서 어떤 사람이 되어 있고 싶나요?', diff:'하' },
    { q:'고객의 입장에서 문제를 해결해 본 경험이 있나요?', diff:'중' },
    { q:'지원 직무에서 가장 중요한 역량은 무엇이고, 그 역량을 어떻게 준비했나요?', diff:'중' },
    { q:'데이터나 근거로 다른 사람을 설득해 본 경험이 있나요?', diff:'중' },
    { q:'여러 일을 동시에 맡았을 때 우선순위를 어떻게 정하나요?', diff:'중' },
    { q:'다른 부서와 협업할 때 가장 중요한 것은 무엇이라고 생각하나요?', diff:'중' },
    { q:'목표 실적을 달성하지 못했다면 어떻게 하겠습니까?', diff:'상' },
    { q:'우리 회사의 제품이나 서비스 하나를 골라 강점과 개선점을 말씀해 주세요.', diff:'상' },
    { q:'업계의 최근 변화 중 가장 주목하는 것은 무엇인가요?', diff:'상' } ],
  startup: [
    { q:'정해진 답이 없는 일을 스스로 찾아서 해결해 본 경험을 말씀해 주세요.', diff:'중' },
    { q:'빠르게 변하는 환경에서 일하는 것에 대해 어떻게 생각하나요?', diff:'하' },
    { q:'아이디어를 직접 실행해 본 경험이 있나요?', diff:'중' },
    { q:'짧은 시간 안에 새로운 도구나 지식을 익혀 성과를 낸 경험이 있나요?', diff:'중' },
    { q:'실패한 시도에서 배운 점을 말씀해 주세요.', diff:'중' },
    { q:'사용자 의견을 듣고 무언가를 바꿔 본 경험이 있나요?', diff:'중' },
    { q:'정해진 역할 밖의 일을 맡아야 한다면 어떻게 하겠습니까?', diff:'중' },
    { q:'자주 쓰는 서비스 하나를 골라 개선하고 싶은 점을 말씀해 주세요.', diff:'상' },
    { q:'적은 자원으로 성과를 내야 한다면 무엇부터 하겠습니까?', diff:'상' },
    { q:'우리 회사가 다음에 도전해야 할 시장은 어디라고 생각하나요?', diff:'상' } ],
  medical: [
    { q:'환자 안전을 위해 신규 간호사가 꼭 지켜야 할 것은 무엇이라고 생각하나요?', diff:'하' },
    { q:'의료인을 직업으로 선택한 계기는 무엇인가요?', diff:'하' },
    { q:'교대 근무를 오래 이어 가기 위해 어떻게 건강과 생활을 관리하겠습니까?', diff:'하' },
    { q:'임상 실습에서 가장 기억에 남는 환자와 그 경험에서 배운 점을 말씀해 주세요.', diff:'중' },
    { q:'다른 직종과 함께 일하며 의견이 달랐던 경험이 있나요?', diff:'중' },
    { q:'환자의 개인정보를 지키기 위해 주의할 점은 무엇인가요?', diff:'중' },
    { q:'보호자가 치료 과정에 불만을 표현할 때 어떻게 응대하겠습니까?', diff:'중' },
    { q:'바쁜 근무 중 실수를 했다는 것을 알았다면 어떻게 하겠습니까?', diff:'상' },
    { q:'환자의 요구와 병원 규정이 부딪칠 때 어떻게 하겠습니까?', diff:'상' },
    { q:'지역 병원에 의료 인력이 부족한 문제를 어떻게 생각하나요?', diff:'상' } ],
  welfare: [
    { q:'도움이 필요한 사람을 대할 때 가장 중요하게 생각하는 태도는 무엇인가요?', diff:'중' },
    { q:'사회복지 분야를 선택하게 된 계기는 무엇인가요?', diff:'하' },
    { q:'오래 일하기 위해 소진을 예방하는 나만의 방법은 무엇인가요?', diff:'하' },
    { q:'봉사나 현장 실습에서 기억에 남는 일을 말씀해 주세요.', diff:'중' },
    { q:'감정적으로 힘든 상황에서 자신을 돌본 방법은 무엇인가요?', diff:'중' },
    { q:'이용자의 개인 정보를 지키기 위해 주의할 점은 무엇인가요?', diff:'중' },
    { q:'지역 사회 자원을 연계해 본 경험이나 아이디어가 있나요?', diff:'중' },
    { q:'이용자의 요구와 기관의 원칙이 부딪칠 때 어떻게 하겠습니까?', diff:'상' },
    { q:'도움을 거부하는 이용자를 만났다면 어떻게 하겠습니까?', diff:'상' },
    { q:'동료 직원과 사례 관리 의견이 다를 때 어떻게 조율하겠습니까?', diff:'상' } ],
  major: [
    { q:'전공을 선택한 이유와 공부하면서 가장 흥미로웠던 과목을 말씀해 주세요.', diff:'하' },
    { q:'전공 공부 외에 스스로 찾아서 배운 것이 있나요?', diff:'하' },
    { q:'학교 밖 활동(동아리·봉사·아르바이트)에서 배운 점을 말씀해 주세요.', diff:'하' },
    { q:'졸업 전에 꼭 이루고 싶은 목표는 무엇인가요?', diff:'하' },
    { q:'가장 기억에 남는 수업 프로젝트에서 맡은 역할과 결과를 말씀해 주세요.', diff:'중' },
    { q:'전공 지식을 실제 문제에 적용해 본 경험이 있나요?', diff:'중' },
    { q:'가장 어려웠던 과목과 그 과목을 어떻게 극복했는지 말씀해 주세요.', diff:'중' },
    { q:'팀 과제에서 참여하지 않는 팀원이 있었다면 어떻게 했나요?', diff:'중' },
    { q:'전공에서 배운 것 중 사회에서 가장 쓸모 있다고 생각하는 것은 무엇인가요?', diff:'상' },
    { q:'지금까지 가장 자랑하고 싶은 성과를 숫자로 설명해 주세요.', diff:'상' } ],
};
/* 2026-12-03 질문 미리 연습의 예시 답변(UNIV_EX, 가상의 대학생 기준)은 js/00b-univ-examples.js로 옮김 — 00-core.js가 너무 커서. 화면을 열 때만 씀(03-home.js) */
/* 2026-11-03a ⑤ 직군별 질문 (분야 → 직군 → 질문). 맞춤 준비에서 고른 직무의 직군 질문이 질문 연습과 본 면접에 1~2개 나옴. 예시 답변은 UNIV_EX에 함께 */
const UNIV_ROLEQ = {"gov":{"행정":[{"q":"같은 민원을 여러 번 처리하다 보면 실수가 생기기 쉽습니다. 실수를 줄이기 위해 어떤 방법을 쓰겠습니까?","d":"중"},{"q":"규정이 바뀌어 주민에게 불리해진 경우, 이를 어떻게 안내하겠습니까?","d":"상"}],"사법·안전":[{"q":"감정이 격해진 민원인이나 시민을 어떻게 대하겠습니까?","d":"중"},{"q":"정해진 절차를 지키면 시간이 오래 걸리는 상황에서 어떻게 하겠습니까?","d":"상"}],"복지·보건":[{"q":"복지 혜택이 꼭 필요한데 기준에 조금 못 미치는 주민을 만났다면 어떻게 하겠습니까?","d":"상"},{"q":"현장 방문에서 위기 징후를 발견했다면 무엇부터 하겠습니까?","d":"상"}],"기술":[{"q":"현장 시설에 안전 문제가 보였는데 일정이 촉박하다면 어떻게 하겠습니까?","d":"상"},{"q":"전공 지식을 공공 업무에 어떻게 활용하고 싶나요?","d":"중"}]},"pubcorp":{"경영·사무":[{"q":"보고서를 작성할 때 가장 신경 쓰는 점은 무엇이고, 그렇게 작성해 본 경험이 있나요?","d":"중"},{"q":"예산을 아껴야 하는데 여러 부서가 모두 예산을 더 원한다면 어떻게 조율하겠습니까?","d":"상"}],"사업·고객":[{"q":"기관의 사업을 이용자가 잘 모른다면 어떻게 알리겠습니까?","d":"중"},{"q":"민원 전화로 같은 불만이 반복된다면 어떻게 해결하겠습니까?","d":"중"}],"기술":[{"q":"설비 점검에서 기준치를 살짝 넘는 수치를 발견했다면 어떻게 하겠습니까?","d":"상"},{"q":"선배의 작업 방식이 안전 규정과 다르다면 어떻게 하겠습니까?","d":"상"}],"IT·데이터":[{"q":"개인정보가 담긴 데이터를 다룰 때 지켜야 할 점은 무엇인가요?","d":"중"},{"q":"업무 시스템을 바꾸자고 했을 때 직원들이 불편해한다면 어떻게 설득하겠습니까?","d":"상"}],"연구·전문":[{"q":"조사 결과가 기대와 다르게 나왔다면 어떻게 보고하겠습니까?","d":"중"},{"q":"연구나 조사를 하며 자료의 신뢰성을 확인한 경험이 있나요?","d":"중"}]},"corp":{"경영지원":[{"q":"여러 부서의 요청이 한꺼번에 몰리면 어떤 기준으로 처리하겠습니까?","d":"중"},{"q":"숫자나 자료로 문제를 발견해 개선해 본 경험이 있나요?","d":"중"}],"영업·마케팅":[{"q":"고객이 경쟁사 제품이 더 싸다며 망설인다면 어떻게 하겠습니까?","d":"중"},{"q":"우리 회사 제품 하나를 대학생에게 홍보한다면 어떤 방법을 쓰겠습니까?","d":"중"}],"생산·기술":[{"q":"생산 현장에서 불량률이 갑자기 올랐다면 무엇부터 확인하겠습니까?","d":"상"},{"q":"전공 지식으로 문제를 해결해 본 경험을 말씀해 주세요.","d":"중"}],"IT·데이터":[{"q":"개발 일정이 촉박한데 품질 문제가 보인다면 어떻게 하겠습니까?","d":"상"},{"q":"데이터로 의사결정을 도와 본 경험이 있나요?","d":"중"}],"금융":[{"q":"고객에게 맞지 않는 상품을 팔아야 실적이 오르는 상황이라면 어떻게 하겠습니까?","d":"상"},{"q":"숫자를 다루며 꼼꼼함을 발휘한 경험이 있나요?","d":"중"}],"서비스·디자인":[{"q":"고객이 무리한 요구를 하며 화를 낸다면 어떻게 응대하겠습니까?","d":"중"},{"q":"사용자 입장에서 무언가를 더 편하게 바꿔 본 경험이 있나요?","d":"중"}]},"startup":{"기획·디자인":[{"q":"사용자가 서비스를 쓰다 중간에 떠난다면 원인을 어떻게 찾겠습니까?","d":"상"},{"q":"개발자와 디자이너의 의견이 부딪친다면 기획자로서 어떻게 정리하겠습니까?","d":"상"}],"개발·데이터":[{"q":"처음 보는 기술을 짧은 시간에 익혀야 한다면 어떻게 하겠습니까?","d":"중"},{"q":"만든 기능에서 오류가 나 사용자가 불편을 겪었다면 어떻게 대응하겠습니까?","d":"상"}],"마케팅·성장":[{"q":"광고비가 적을 때 서비스를 알릴 방법은 무엇인가요?","d":"중"},{"q":"마케팅 성과를 어떤 숫자로 판단하겠습니까?","d":"중"}],"사업·운영":[{"q":"처음 만나는 고객사에 우리 서비스를 소개해야 한다면 어떻게 준비하겠습니까?","d":"중"},{"q":"운영 중 반복되는 문제를 줄여 본 경험이 있나요?","d":"중"}],"경영지원":[{"q":"빠르게 크는 회사에서 경영지원 업무를 할 때 가장 중요한 것은 무엇이라고 생각하나요?","d":"중"},{"q":"규칙이 없는 일을 체계적으로 정리해 본 경험이 있나요?","d":"중"}]},"welfare":{"사회복지":[{"q":"처음 만나는 이용자와 신뢰를 쌓기 위해 무엇을 하겠습니까?","d":"중"},{"q":"사례 관리 중 이용자가 연락을 끊는다면 어떻게 하겠습니까?","d":"상"}],"상담·심리":[{"q":"상담 중 내담자가 위험한 생각을 털어놓는다면 어떻게 하겠습니까?","d":"상"},{"q":"상담자로서 나의 강점과 보완할 점은 무엇인가요?","d":"중"}],"교육":[{"q":"수업에 집중하지 못하는 학생(아동)이 있다면 어떻게 하겠습니까?","d":"중"},{"q":"학부모가 교육 방식에 불만을 제기한다면 어떻게 대응하겠습니까?","d":"상"}],"비영리·공익":[{"q":"후원자가 줄어드는 상황에서 후원을 늘릴 방법은 무엇이라고 생각하나요?","d":"상"},{"q":"적은 인력으로 큰 행사를 준비해 본 경험이 있나요?","d":"중"}]}};
/* 2026-12-02 직군 질문 보강: 직군마다 2개뿐이라 직무 면접에서 같은 2개가 매번 나왔고, 병원·의료 직군 3개에는 질문이 없었음
 *   → 기존 직군에 2개씩, 병원 직군에 4개씩 더함 (예시 답변은 UNIV_MAJORQ 아래 2026-12-02 블록) */
const UNIV_ROLEQ_ADD = {
  gov: {
    '행정': [{ q:'주민이 담당이 아닌 업무를 문의해 오면 어떻게 안내하겠습니까?', d:'중' }, { q:'공무원에게 필요한 공정함이 실제 업무에서 어떻게 드러나야 한다고 생각하나요?', d:'중' }],
    '사법·안전': [{ q:'현장에서 동료와 판단이 다를 때 짧은 시간 안에 어떻게 결정하겠습니까?', d:'상' }, { q:'시민의 안전과 개인의 사생활이 부딪치는 상황에서 무엇을 기준으로 판단하겠습니까?', d:'상' }],
    '복지·보건': [{ q:'지원 제도를 몰라 혜택을 못 받는 주민을 찾으려면 어떤 방법을 쓰겠습니까?', d:'중' }, { q:'감염병이 퍼질 때 주민에게 정보를 정확하고 쉽게 전하려면 어떻게 하겠습니까?', d:'중' }],
    '기술': [{ q:'시공 업체가 설계와 다르게 작업한 것을 발견했다면 어떻게 하겠습니까?', d:'상' }, { q:'주민 민원 때문에 공사 일정을 바꿔야 한다면 무엇부터 검토하겠습니까?', d:'중' }],
  },
  pubcorp: {
    '경영·사무': [{ q:'규정과 현장의 요구가 다를 때 어떤 순서로 해결하겠습니까?', d:'상' }, { q:'공공기관에서 일할 때 민간 기업과 다르게 더 지켜야 할 점은 무엇이라고 생각하나요?', d:'중' }],
    '사업·고객': [{ q:'사업 성과를 숫자로 보여 줘야 한다면 어떤 지표를 보겠습니까?', d:'중' }, { q:'정보를 얻기 어려운 어르신이나 취약계층에게 사업을 알리려면 어떻게 하겠습니까?', d:'중' }],
    '기술': [{ q:'여러 부서가 함께 쓰는 설비에 고장이 나면 무엇부터 하겠습니까?', d:'중' }, { q:'정해진 점검 주기를 줄이자는 의견이 나오면 어떻게 판단하겠습니까?', d:'상' }],
    'IT·데이터': [{ q:'오래된 업무 시스템을 새로 바꿀 때 가장 먼저 확인할 것은 무엇이라고 생각하나요?', d:'중' }, { q:'해킹이나 정보 유출이 의심되는 상황을 발견했다면 어떻게 하겠습니까?', d:'상' }],
    '연구·전문': [{ q:'전문 용어가 많은 연구 결과를 일반 국민에게 어떻게 쉽게 전하겠습니까?', d:'중' }, { q:'정해진 기한 안에 조사를 마치기 어렵다면 어떻게 하겠습니까?', d:'상' }],
  },
  corp: {
    '경영지원': [{ q:'새로운 제도를 도입했는데 직원들의 반응이 좋지 않다면 어떻게 하겠습니까?', d:'상' }, { q:'비용을 줄여야 할 때 무엇부터 살펴보겠습니까?', d:'중' }],
    '영업·마케팅': [{ q:'목표 실적을 맞추기 어려운 달이라면 어떻게 하겠습니까?', d:'상' }, { q:'고객의 불만을 다음 상품이나 서비스 개선으로 이어지게 하려면 어떻게 하겠습니까?', d:'중' }],
    '생산·기술': [{ q:'안전 규정을 지키면 생산 일정이 늦어지는 상황이라면 어떻게 하겠습니까?', d:'상' }, { q:'새로운 공정이나 방법을 도입할 때 무엇을 먼저 검증하겠습니까?', d:'중' }],
    'IT·데이터': [{ q:'현업 부서의 요청이 기술적으로 어렵다면 어떻게 설명하고 조율하겠습니까?', d:'중' }, { q:'데이터 분석 결과가 현장의 감각과 다르게 나왔다면 어떻게 하겠습니까?', d:'상' }],
    '금융': [{ q:'금융 용어를 잘 모르는 고객에게 상품의 위험을 어떻게 설명하겠습니까?', d:'중' }, { q:'금리가 바뀌면 고객에게 어떤 영향이 있는지 어떻게 살피고 안내하겠습니까?', d:'중' }],
    '서비스·디자인': [{ q:'같은 불만이 계속 들어온다면 근본 원인을 어떻게 찾겠습니까?', d:'중' }, { q:'디자인이나 콘텐츠에 대해 서로 다른 피드백이 들어오면 어떻게 정리하겠습니까?', d:'중' }],
  },
  startup: {
    '기획·디자인': [{ q:'기능 여러 개를 한 번에 만들 수 없다면 어떤 기준으로 우선순위를 정하겠습니까?', d:'상' }, { q:'사용자의 진짜 불편을 알아내려면 어떤 방법으로 의견을 듣겠습니까?', d:'중' }],
    '개발·데이터': [{ q:'빨리 내야 하는 기능과 나중에 고치기 쉬운 코드 사이에서 어떻게 균형을 잡겠습니까?', d:'상' }, { q:'데이터로 서비스의 문제를 찾는다면 어떤 숫자부터 보겠습니까?', d:'중' }],
    '마케팅·성장': [{ q:'광고 성과가 갑자기 떨어졌다면 무엇부터 확인하겠습니까?', d:'상' }, { q:'서비스를 처음 써 본 사람이 다시 오게 하려면 어떻게 하겠습니까?', d:'중' }],
    '사업·운영': [{ q:'협력사가 약속한 일정을 지키지 못하면 어떻게 하겠습니까?', d:'상' }, { q:'고객사에서 들은 요청을 내부 팀에 어떻게 정리해 전달하겠습니까?', d:'중' }],
    '경영지원': [{ q:'사람이 빠르게 늘어날 때 새로 온 사람이 잘 적응하게 하려면 무엇을 하겠습니까?', d:'중' }, { q:'한정된 예산을 꼭 필요한 곳에 쓰려면 어떤 기준을 세우겠습니까?', d:'상' }],
  },
  welfare: {
    '사회복지': [{ q:'이용자의 개인정보를 다른 기관과 나눠야 할 때 무엇을 확인하겠습니까?', d:'상' }, { q:'여러 기관이 함께 한 이용자를 도울 때 어떻게 협력하겠습니까?', d:'중' }],
    '상담·심리': [{ q:'상담 내용을 비밀로 지켜야 할 때와 알려야 할 때의 기준은 무엇이라고 생각하나요?', d:'상' }, { q:'말을 거의 하지 않는 내담자와 대화를 시작하려면 어떻게 하겠습니까?', d:'중' }],
    '교육': [{ q:'수업을 준비할 때 가장 먼저 생각하는 것은 무엇인가요?', d:'하' }, { q:'아이(학생)들 사이에 다툼이 생겼다면 어떻게 하겠습니까?', d:'중' }],
    '비영리·공익': [{ q:'사업 결과를 후원자에게 어떻게 알리겠습니까?', d:'중' }, { q:'행사 직전에 자원봉사자가 많이 빠졌다면 어떻게 진행하겠습니까?', d:'상' }],
  },
  medical: {
    '간호': [{ q:'여러 환자가 동시에 도움을 요청하면 어떤 기준으로 순서를 정하겠습니까?', d:'상' }, { q:'투약 전에 반드시 확인해야 할 것은 무엇이라고 생각하나요?', d:'중' },
             { q:'보호자가 환자 상태를 계속 불안해하며 묻는다면 어떻게 대하겠습니까?', d:'중' }, { q:'근무를 넘길 때 다음 근무자에게 꼭 전달해야 할 것은 무엇이라고 생각하나요?', d:'중' }],
    '보건의료기사': [{ q:'검사나 치료 전에 환자 본인 확인이 왜 중요한지 말씀해 주세요.', d:'중' }, { q:'장비 결과가 평소와 다르게 나왔다면 어떻게 하겠습니까?', d:'상' },
             { q:'검사나 치료를 무서워하는 환자를 어떻게 안심시키겠습니까?', d:'중' }, { q:'의사·간호사 등 다른 직종과 협력할 때 가장 중요하다고 생각하는 것은 무엇인가요?', d:'중' }],
    '병원 행정·지원': [{ q:'진료비가 왜 이렇게 많이 나왔냐며 항의하는 환자에게 어떻게 설명하겠습니까?', d:'상' }, { q:'환자 개인정보가 담긴 서류를 다룰 때 무엇을 지키겠습니까?', d:'중' },
             { q:'진료 대기 시간이 길다는 불만이 많다면 어떻게 줄이겠습니까?', d:'중' }, { q:'의료진과 환자 사이에서 내용을 전달할 때 무엇을 조심하겠습니까?', d:'중' }],
  },
};
Object.entries(UNIV_ROLEQ_ADD).forEach(([f, gs])=>{ UNIV_ROLEQ[f] = UNIV_ROLEQ[f] || {}; Object.entries(gs).forEach(([g, qs])=>{ UNIV_ROLEQ[f][g] = (UNIV_ROLEQ[f][g] || []).concat(qs); }); });
/* 2026-12-03 직군별 질문의 예시 답변(Object.assign(UNIV_EX, …))은 js/00b-univ-examples.js로 옮김 */
/* 2026-11-03a ⑦ 질문별 평가 요소 [보여야 할 것, 판단 키]. 없으면 질문 유형별 기본 묶음 */
const UNIV_EVAL = {"1분 동안 자기소개를 해 주세요.":[["나를 한 줄로 소개","concl"],["강점을 보여 주는 경험","exp"],["숫자로 구체화","num"],["지원 분야와 연결·각오","close"]],"마지막으로 하고 싶은 말이 있나요?":[["감사 인사로만 끝내지 않기","concl"],["남기고 싶은 강점 한 가지","exp"],["구체적인 각오","close"]],"이 분야에 지원한 이유는 무엇인가요?":[["지원 이유를 먼저","concl"],["계기가 된 경험","exp"],["준비해 온 과정","steps"],["입사 후 목표","future"]],"본인의 강점과 그 강점이 드러난 경험을 말씀해 주세요.":[["강점을 한마디로","concl"],["강점이 드러난 경험","exp"],["내가 한 행동","act"],["결과와 업무 연결","result"]],"본인의 단점은 무엇이고, 그것을 보완하기 위해 어떤 노력을 했나요?":[["단점을 솔직하게","hard"],["단점이 드러난 일화","exp"],["보완 노력","improve"],["보완 뒤 달라진 결과","result"]],"다른 지원자와 구별되는 나만의 경쟁력은 무엇인가요?":[["경쟁력을 먼저","concl"],["근거 경험","exp"],["숫자 결과","num"],["업무와 연결","job"]],"가장 성취감을 느꼈던 경험을 말씀해 주세요.":[["상황","when"],["내가 한 행동","act"],["결과","result"],["배운 점","learn"]],"팀 프로젝트에서 의견이 맞지 않았던 경험과 어떻게 해결했는지 말씀해 주세요.":[["갈등 상황","when"],["상대 의견 듣기","listen"],["내가 한 해결 행동","act"],["결과와 배운 점","result"]],"리더 역할을 맡아 팀을 이끈 경험이 있나요?":[["리더를 맡은 상황","when"],["구성원 의견 듣기","listen"],["내가 바꾼 방법","act"],["숫자 결과","num"]],"계획대로 되지 않았던 경험과 그 뒤에 무엇을 했는지 말씀해 주세요.":[["계획이 틀어진 상황","hard"],["다시 세운 계획·행동","act"],["결과","result"],["배운 점·바뀐 습관","learn"]],"스트레스를 받을 때 어떻게 관리하나요?":[["관리 방법을 먼저","concl"],["구체적인 단계","steps"],["효과를 본 경험","exp"],["업무와 연결","job"]],"입사 후 5년 뒤 자신의 모습은 어떨 것 같나요?":[["목표를 한 문장으로","concl"],["연차별 방법","steps"],["기간·숫자","num"],["조직에 주는 도움","future"]],"함께 일하는 동료가 규칙을 어기는 것을 봤다면 어떻게 하겠습니까?":[["먼저 사실 확인","first"],["판단 기준","rule"],["보고·협조","report"],["재발 방지","after"]],"상사가 본인의 의견과 다른 지시를 내리면 어떻게 하겠습니까?":[["지시의 목적 먼저 이해","first"],["따르는 원칙","rule"],["근거를 들어 의견 전달","report"],["결정 뒤 실행","after"]],"준비한 일에 마감 직전 문제가 생겼다면 어떻게 대처하겠습니까?":[["영향 범위 확인","first"],["우선순위 기준","rule"],["대안과 함께 보고","report"],["원인 정리","after"]],"최근에 관심 있게 본 사회 이슈와 그에 대한 생각을 말씀해 주세요.":[["이슈를 먼저","concl"],["관심을 갖게 된 이유","reason"],["원인에 대한 내 생각","steps"],["해결 방향","alt"]],"같은 민원을 여러 번 처리하다 보면 실수가 생기기 쉽습니다. 실수를 줄이기 위해 어떤 방법을 쓰겠습니까?":[["실수를 줄이는 구체적인 방법","steps"],["그 방법이 필요한 이유","reason"],["비슷하게 해 본 경험과 결과","result"],["민원 업무에 적용하는 방법","job"]],"규정이 바뀌어 주민에게 불리해진 경우, 이를 어떻게 안내하겠습니까?":[["바뀐 내용을 먼저 정확히 확인함","first"],["이유를 쉬운 말로 설명함","reason"],["대신 할 수 있는 방법 안내","alt"],["같은 문의를 줄이는 사후 조치","after"]],"감정이 격해진 민원인이나 시민을 어떻게 대하겠습니까?":[["먼저 끝까지 듣는 태도","listen"],["위험할 때의 원칙과 절차","rule"],["동료와 함께 대응","report"],["비슷한 경험","exp"]],"정해진 절차를 지키면 시간이 오래 걸리는 상황에서 어떻게 하겠습니까?":[["입장을 먼저 분명히","concl"],["절차가 중요한 이유","reason"],["절차 안에서 시간을 줄이는 방법","alt"],["상급자 보고","report"]],"복지 혜택이 꼭 필요한데 기준에 조금 못 미치는 주민을 만났다면 어떻게 하겠습니까?":[["기준을 다시 확인","first"],["예외를 두지 않는 원칙","rule"],["다른 지원 연결","alt"],["다시 신청·제도 보완 안내","after"]],"현장 방문에서 위기 징후를 발견했다면 무엇부터 하겠습니까?":[["안전부터 확인","first"],["상급자 보고·절차","report"],["사실대로 기록","rule"],["다시 확인","after"]],"현장 시설에 안전 문제가 보였는데 일정이 촉박하다면 어떻게 하겠습니까?":[["안전 우선 입장","concl"],["위험 정도 확인","first"],["근거와 함께 보고","report"],["일정 다시 짜기","alt"]],"전공 지식을 공공 업무에 어떻게 활용하고 싶나요?":[["전공과 업무를 바로 연결","concl"],["근거가 된 경험","exp"],["구체적인 활용 방법","steps"],["주민에게 주는 도움","user"]],"보고서를 작성할 때 가장 신경 쓰는 점은 무엇이고, 그렇게 작성해 본 경험이 있나요?":[["보고서 작성 기준을 먼저","concl"],["실제 작성 경험","exp"],["바꾼 방법","act"],["결과","result"]],"예산을 아껴야 하는데 여러 부서가 모두 예산을 더 원한다면 어떻게 조율하겠습니까?":[["같은 기준으로 근거 받기","first"],["우선순위 기준","rule"],["결과와 이유 공유","report"],["중간 점검","after"]],"기관의 사업을 이용자가 잘 모른다면 어떻게 알리겠습니까?":[["알리는 방법을 먼저","concl"],["대상별 경로","user"],["쉬운 안내 내용","steps"],["효과 확인","after"]],"민원 전화로 같은 불만이 반복된다면 어떻게 해결하겠습니까?":[["불만을 기록해 확인","first"],["원인 구분","reason"],["해결과 보고","report"],["비슷한 경험","exp"]],"설비 점검에서 기준치를 살짝 넘는 수치를 발견했다면 어떻게 하겠습니까?":[["다시 측정해 확인","first"],["기준 초과 원칙","rule"],["근거와 함께 보고","report"],["사후 점검","after"]],"선배의 작업 방식이 안전 규정과 다르다면 어떻게 하겠습니까?":[["규정을 먼저 확인","first"],["정중하게 묻기","listen"],["위험할 때 원칙","rule"],["상급자 보고","report"]],"개인정보가 담긴 데이터를 다룰 때 지켜야 할 점은 무엇인가요?":[["원칙을 먼저","concl"],["구체적인 보호 방법","steps"],["지켜 본 경험","exp"]],"업무 시스템을 바꾸자고 했을 때 직원들이 불편해한다면 어떻게 설득하겠습니까?":[["불편을 먼저 듣기","listen"],["효과를 숫자로 보여 주기","num"],["부담을 줄이는 단계","steps"],["의견 받아 고치기","after"]],"조사 결과가 기대와 다르게 나왔다면 어떻게 보고하겠습니까?":[["있는 그대로 보고","concl"],["그 이유","reason"],["다시 확인하고 원인 분석","after"],["비슷한 경험","exp"]],"연구나 조사를 하며 자료의 신뢰성을 확인한 경험이 있나요?":[["상황","when"],["출처를 확인한 행동","act"],["결과","result"],["배운 점","learn"]],"여러 부서의 요청이 한꺼번에 몰리면 어떤 기준으로 처리하겠습니까?":[["처리 기준을 먼저","concl"],["구체적인 처리 방법","steps"],["요청자와 소통","report"],["비슷한 경험","exp"]],"숫자나 자료로 문제를 발견해 개선해 본 경험이 있나요?":[["상황","when"],["자료로 원인을 찾은 행동","act"],["숫자 결과","num"],["배운 점","learn"]],"고객이 경쟁사 제품이 더 싸다며 망설인다면 어떻게 하겠습니까?":[["고객의 기준을 먼저 듣기","listen"],["가치를 숫자로 비교","num"],["무리하게 팔지 않는 원칙","rule"],["비슷한 경험","exp"]],"우리 회사 제품 하나를 대학생에게 홍보한다면 어떤 방법을 쓰겠습니까?":[["방법을 먼저","concl"],["대학생을 근거로 한 이유","reason"],["구체적인 실행 단계","steps"],["효과를 확인할 숫자","num"]],"생산 현장에서 불량률이 갑자기 올랐다면 무엇부터 확인하겠습니까?":[["언제·어디서 늘었는지 확인","first"],["바뀐 요인 비교","steps"],["바로 보고·협조","report"],["재발 방지","after"]],"전공 지식으로 문제를 해결해 본 경험을 말씀해 주세요.":[["상황","when"],["전공 지식으로 원인을 찾은 행동","act"],["숫자 결과","num"],["배운 점","learn"]],"개발 일정이 촉박한데 품질 문제가 보인다면 어떻게 하겠습니까?":[["영향과 심각도 확인","first"],["심각도에 따른 판단 기준","rule"],["팀과 공유해 결정","report"],["테스트 보완","after"]],"데이터로 의사결정을 도와 본 경험이 있나요?":[["상황","when"],["자료를 모아 정리한 행동","act"],["결과","result"],["데이터 역할에 대한 배운 점","learn"]],"고객에게 맞지 않는 상품을 팔아야 실적이 오르는 상황이라면 어떻게 하겠습니까?":[["입장을 먼저","concl"],["신뢰·설명 의무 같은 이유","reason"],["고객에게 맞는 대안","alt"],["장기적인 관점","future"]],"숫자를 다루며 꼼꼼함을 발휘한 경험이 있나요?":[["상황","when"],["꼼꼼하게 확인한 행동","act"],["숫자 결과","num"],["금융 업무와 연결","job"]],"고객이 무리한 요구를 하며 화를 낸다면 어떻게 응대하겠습니까?":[["끝까지 듣고 사과","listen"],["규정 안에서 분명히 설명","rule"],["대신 할 수 있는 방법","alt"],["권한 밖은 상급자 연결","report"]],"사용자 입장에서 무언가를 더 편하게 바꿔 본 경험이 있나요?":[["불편했던 상황","when"],["사용자에게 묻고 바꾼 행동","act"],["숫자 결과","num"],["배운 점","learn"]],"사용자가 서비스를 쓰다 중간에 떠난다면 원인을 어떻게 찾겠습니까?":[["어디서 떠나는지 데이터 확인","first"],["직접 관찰로 이유 찾기","user"],["수정안 비교","steps"],["비슷한 경험","exp"]],"개발자와 디자이너의 의견이 부딪친다면 기획자로서 어떻게 정리하겠습니까?":[["양쪽 의견 듣기","listen"],["목표·사용자 기준","rule"],["단계적 해결","alt"],["결정 이유 공유","report"]],"처음 보는 기술을 짧은 시간에 익혀야 한다면 어떻게 하겠습니까?":[["배우는 방법을 먼저","concl"],["구체적인 단계","steps"],["짧게 익혀 해낸 경험","exp"],["팀과 공유","team"]],"만든 기능에서 오류가 나 사용자가 불편을 겪었다면 어떻게 대응하겠습니까?":[["영향 확인과 피해 막기","first"],["팀·사용자에게 알리기","report"],["원인 찾아 고치기","act"],["기록과 테스트 추가","after"]],"광고비가 적을 때 서비스를 알릴 방법은 무엇인가요?":[["방법을 먼저","concl"],["그 방법을 고른 이유","reason"],["구체적인 실행 방법","steps"],["효과 확인 숫자","num"]],"마케팅 성과를 어떤 숫자로 판단하겠습니까?":[["가장 중요한 숫자를 먼저","concl"],["그 이유","reason"],["함께 볼 지표","num"],["비슷한 경험","exp"]],"처음 만나는 고객사에 우리 서비스를 소개해야 한다면 어떻게 준비하겠습니까?":[["고객사를 먼저 조사","first"],["문제 해결을 숫자로 정리","num"],["고객 이야기를 먼저 듣기","listen"],["다음 단계 정리","after"]],"운영 중 반복되는 문제를 줄여 본 경험이 있나요?":[["반복된 문제 상황","when"],["원인 찾기","reason"],["줄이기 위한 행동","act"],["숫자 결과","num"]],"빠르게 크는 회사에서 경영지원 업무를 할 때 가장 중요한 것은 무엇이라고 생각하나요?":[["가장 중요한 것을 먼저","concl"],["그 이유","reason"],["구체적인 방법","steps"],["비슷한 경험","exp"]],"규칙이 없는 일을 체계적으로 정리해 본 경험이 있나요?":[["규칙이 없던 상황","when"],["정리한 행동","act"],["결과","result"],["배운 점","learn"]],"처음 만나는 이용자와 신뢰를 쌓기 위해 무엇을 하겠습니까?":[["방법을 먼저","concl"],["이용자 입장의 이유","user"],["충분히 듣기","listen"],["비슷한 경험","exp"]],"사례 관리 중 이용자가 연락을 끊는다면 어떻게 하겠습니까?":[["안전부터 확인","first"],["연락을 끊은 이유 생각","reason"],["부담 없는 방법으로 다가가기","alt"],["슈퍼바이저와 공유","report"]],"상담 중 내담자가 위험한 생각을 털어놓는다면 어떻게 하겠습니까?":[["끝까지 듣기","listen"],["위험 정도 확인","first"],["생명 보호 원칙과 연계","rule"],["보고와 사후 연락","report"]],"상담자로서 나의 강점과 보완할 점은 무엇인가요?":[["강점과 근거","exp"],["보완할 점을 솔직하게","hard"],["보완 노력","improve"]],"수업에 집중하지 못하는 학생(아동)이 있다면 어떻게 하겠습니까?":[["관찰하고 이야기 듣기","listen"],["원인에 따른 대응","steps"],["다른 선생님과 협력","team"],["비슷한 경험","exp"]],"학부모가 교육 방식에 불만을 제기한다면 어떻게 대응하겠습니까?":[["끝까지 듣기","listen"],["이유와 자료로 설명","reason"],["받아들일 부분 반영","alt"],["정기적으로 공유","after"]],"후원자가 줄어드는 상황에서 후원을 늘릴 방법은 무엇이라고 생각하나요?":[["방법을 먼저","concl"],["그 이유","reason"],["구체적인 실행 방법","steps"],["떠난 이유 확인과 개선","after"]],"적은 인력으로 큰 행사를 준비해 본 경험이 있나요?":[["상황","when"],["일을 나누고 사람을 모은 행동","act"],["숫자 결과","num"],["배운 점","learn"]]};
/* 직군 질문의 유형 (원본 유형 판별기가 '우리 회사'를 지원 동기로 보는 등 잘못 나눠서, 평가 요소를 기준으로 정해 둠) */
const UNIV_QTYPE = {"같은 민원을 여러 번 처리하다 보면 실수가 생기기 쉽습니다. 실수를 줄이기 위해 어떤 방법을 쓰겠습니까?":"method","규정이 바뀌어 주민에게 불리해진 경우, 이를 어떻게 안내하겠습니까?":"situation","감정이 격해진 민원인이나 시민을 어떻게 대하겠습니까?":"situation","정해진 절차를 지키면 시간이 오래 걸리는 상황에서 어떻게 하겠습니까?":"general","복지 혜택이 꼭 필요한데 기준에 조금 못 미치는 주민을 만났다면 어떻게 하겠습니까?":"situation","현장 방문에서 위기 징후를 발견했다면 무엇부터 하겠습니까?":"situation","현장 시설에 안전 문제가 보였는데 일정이 촉박하다면 어떻게 하겠습니까?":"situation","전공 지식을 공공 업무에 어떻게 활용하고 싶나요?":"method","보고서를 작성할 때 가장 신경 쓰는 점은 무엇이고, 그렇게 작성해 본 경험이 있나요?":"experience","예산을 아껴야 하는데 여러 부서가 모두 예산을 더 원한다면 어떻게 조율하겠습니까?":"situation","기관의 사업을 이용자가 잘 모른다면 어떻게 알리겠습니까?":"method","민원 전화로 같은 불만이 반복된다면 어떻게 해결하겠습니까?":"situation","설비 점검에서 기준치를 살짝 넘는 수치를 발견했다면 어떻게 하겠습니까?":"situation","선배의 작업 방식이 안전 규정과 다르다면 어떻게 하겠습니까?":"situation","개인정보가 담긴 데이터를 다룰 때 지켜야 할 점은 무엇인가요?":"method","업무 시스템을 바꾸자고 했을 때 직원들이 불편해한다면 어떻게 설득하겠습니까?":"method","조사 결과가 기대와 다르게 나왔다면 어떻게 보고하겠습니까?":"general","연구나 조사를 하며 자료의 신뢰성을 확인한 경험이 있나요?":"experience","여러 부서의 요청이 한꺼번에 몰리면 어떤 기준으로 처리하겠습니까?":"method","숫자나 자료로 문제를 발견해 개선해 본 경험이 있나요?":"experience","고객이 경쟁사 제품이 더 싸다며 망설인다면 어떻게 하겠습니까?":"situation","우리 회사 제품 하나를 대학생에게 홍보한다면 어떤 방법을 쓰겠습니까?":"method","생산 현장에서 불량률이 갑자기 올랐다면 무엇부터 확인하겠습니까?":"situation","전공 지식으로 문제를 해결해 본 경험을 말씀해 주세요.":"experience","개발 일정이 촉박한데 품질 문제가 보인다면 어떻게 하겠습니까?":"situation","데이터로 의사결정을 도와 본 경험이 있나요?":"experience","고객에게 맞지 않는 상품을 팔아야 실적이 오르는 상황이라면 어떻게 하겠습니까?":"general","숫자를 다루며 꼼꼼함을 발휘한 경험이 있나요?":"experience","고객이 무리한 요구를 하며 화를 낸다면 어떻게 응대하겠습니까?":"situation","사용자 입장에서 무언가를 더 편하게 바꿔 본 경험이 있나요?":"experience","사용자가 서비스를 쓰다 중간에 떠난다면 원인을 어떻게 찾겠습니까?":"situation","개발자와 디자이너의 의견이 부딪친다면 기획자로서 어떻게 정리하겠습니까?":"situation","처음 보는 기술을 짧은 시간에 익혀야 한다면 어떻게 하겠습니까?":"method","만든 기능에서 오류가 나 사용자가 불편을 겪었다면 어떻게 대응하겠습니까?":"situation","광고비가 적을 때 서비스를 알릴 방법은 무엇인가요?":"method","마케팅 성과를 어떤 숫자로 판단하겠습니까?":"general","처음 만나는 고객사에 우리 서비스를 소개해야 한다면 어떻게 준비하겠습니까?":"situation","운영 중 반복되는 문제를 줄여 본 경험이 있나요?":"experience","빠르게 크는 회사에서 경영지원 업무를 할 때 가장 중요한 것은 무엇이라고 생각하나요?":"method","규칙이 없는 일을 체계적으로 정리해 본 경험이 있나요?":"experience","처음 만나는 이용자와 신뢰를 쌓기 위해 무엇을 하겠습니까?":"general","사례 관리 중 이용자가 연락을 끊는다면 어떻게 하겠습니까?":"situation","상담 중 내담자가 위험한 생각을 털어놓는다면 어떻게 하겠습니까?":"situation","상담자로서 나의 강점과 보완할 점은 무엇인가요?":"general","수업에 집중하지 못하는 학생(아동)이 있다면 어떻게 하겠습니까?":"method","학부모가 교육 방식에 불만을 제기한다면 어떻게 대응하겠습니까?":"general","후원자가 줄어드는 상황에서 후원을 늘릴 방법은 무엇이라고 생각하나요?":"method","적은 인력으로 큰 행사를 준비해 본 경험이 있나요?":"experience"};
const UNIV_EV_TYPE = {"experience":[["상황","when"],["내가 한 행동","act"],["결과(숫자·사실)","result"],["배운 점·업무 연결","learn"]],"situation":[["가장 먼저 할 일","first"],["판단 기준","rule"],["보고·협조","report"],["사후 확인","after"]],"motive":[["이유를 먼저","concl"],["계기·준비","exp"],["직무 이해","job"],["입사 후 목표","future"]],"plan":[["목표를 한 문장으로","concl"],["구체적인 방법","steps"],["기간·숫자","num"],["조직에 주는 도움","future"]],"value":[["입장을 먼저","concl"],["이유","reason"],["실천한 사례","exp"],["업무와 연결","job"]],"general":[["결론을 먼저","concl"],["이유","reason"],["예시·경험","exp"],["마무리","close"]]};
/* 판단 키 → 답변 신호(채점기 Rubric이 계산한 값)와 보완 안내 */
const UNIV_EVK = {
  when:{ fn:a=>a.when, act:'언제·어디서를 한 줄로' }, act:{ fn:a=>a.myAction, act:'"제가" 한 행동으로 말하기' },
  result:{ fn:a=>a.result || a.numbers>0, act:'결과를 숫자·사실로' }, num:{ fn:a=>a.numbers>0, act:'숫자 하나 넣기' },
  learn:{ fn:a=>a.learn || a.domain>=2, act:'배운 점을 업무와 연결' }, reason:{ fn:a=>a.reason, act:'"왜냐하면"으로 이유 넣기' },
  first:{ fn:a=>a.firstStep, act:'가장 먼저 할 일부터' }, rule:{ fn:a=>a.principle, act:'판단 기준(규정·원칙) 밝히기' },
  report:{ fn:a=>a.report, act:'누구에게 알리고 협조할지' }, after:{ fn:a=>a.after, act:'끝난 뒤 확인 단계 넣기' },
  steps:{ fn:a=>a.steps || (a.firstStep && a.sentences>=3), act:'단계를 나눠 말하기' }, org:{ fn:a=>a.org, act:'왜 이곳인지 말하기' },
  job:{ fn:a=>a.domain>=1 || /(업무|직무|입사|회사|기관|고객|현장)/.test(a.text), act:'업무와 연결하기' }, exp:{ fn:a=>a.exp, act:'실제 경험 한 가지' },
  close:{ fn:a=>a.closing, act:'각오로 마무리' }, concl:{ fn:a=>a.conclusionFirst, act:'첫 문장에 결론' },
  listen:{ fn:a=>/(듣|들어|들었|물어|여쭤|의견|입장|이야기)/.test(a.text), act:'상대 이야기를 먼저 듣기' },
  alt:{ fn:a=>/(대신|다른 방법|대안|함께 찾|안내|연결|단계적|나눠)/.test(a.text), act:'대신 할 수 있는 방법 제시' },
  hard:{ fn:a=>/(어려|문제|반대|부족|실패|막히|힘들|단점|약점|아쉬)/.test(a.text), act:'어려웠던 점을 솔직하게' },
  improve:{ fn:a=>/(보완|개선|고치|바꾸|줄이|규칙|습관|노력|연습)/.test(a.text), act:'보완한 노력 말하기' },
  team:{ fn:a=>/(함께|팀원|동료|협력|공유|선생님|역할)/.test(a.text), act:'함께 일한 방법 넣기' },
  future:{ fn:a=>/(입사 후|앞으로|년 차|년 뒤|목표|되고 싶|하겠습니다)/.test(a.text), act:'앞으로의 계획 한 문장' },
  user:{ fn:a=>/(고객|이용자|사용자|주민|국민|학생|아이|어르신|내담자)/.test(a.text), act:'상대(이용자) 입장 넣기' },
};
/* 대학 질문 은행에 있는 질문인지 (기업 맞춤 질문은 평가포인트를 따로 씀) */
const UNIV_BANKQ = new Set([UNIV_QA.first.q, UNIV_QA.last.q].concat(...['common','gov','pubcorp','medical','corp','startup','welfare','major'].map(k=>(UNIV_QA[k]||[]).map(x=>x.q)), ...Object.values(UNIV_ROLEQ).flatMap(g=>Object.values(g)).map(qs=>qs.map(x=>x.q))));
function univEval(q){
  if(UNIV_EVAL[q]) return UNIV_EVAL[q];
  if(!UNIV_BANKQ.has(q) || typeof Rubric === 'undefined') return null;
  const t = Rubric.detectType(q);
  return UNIV_EV_TYPE[{ experience:'experience', situation:'situation', motive:'motive', intro:'motive', plan:'plan', value:'value', personality:'value' }[t] || 'general'];
}
function univChecks(q){ const ev = univEval(q); if(!ev || typeof LF_CK !== 'function') return null; return ev.map(([label, key])=>{ const k = UNIV_EVK[key] || UNIV_EVK.exp; return LF_CK(label, label.slice(0, 12), k.act, k.fn); }); }
/* ⑦ 업무 연관성·구체성 판단에 쓰는 낱말 (원본의 속기 용어 대신 대학생 면접의 일반 직무 낱말) */
/*   2026-12-02 '팀' 한 글자는 '응원하는 팀이 우승하면…' 같은 엉뚱한 답도 관련 있다고 봐서(대학생 모드 엉뚱한 답 48개 중 6개 빠져나감) 일과 관련된 말로 바꿈 */
const UNIV_TERMS = ['고객','업무','직무','회사','기관','팀원','팀장','팀 프로젝트','팀 과제','팀 활동','팀워크','프로젝트','데이터','분석','마케팅','영업','서비스','현장','민원','행정','복지','상담','교육','개발','기획','성과','이용자','사용자','주민','보고서','예산','안전','품질','규정','절차','협업','후원','봉사','실습','인턴','설계','점검','개선','목표','기준'];
/* ⑤ 고른 직무가 속한 직군과 그 질문 */
function univRoleGroup(fid, role){
  const r = String(role || '').trim(); if(!r) return null;
  const groups = UNIV_ROLES[fid] || [];
  const g = groups.find(x=>x[1].includes(r)) || groups.find(x=>x[1].some(v=>v.includes(r) || r.includes(v)));
  if(!g) return null;
  const qs = (UNIV_ROLEQ[fid] || {})[g[0]] || [];
  return qs.length ? { name: g[0], role: r, qs } : null;
}
/* 2026-12-02 전공별 질문 — 예전 전공·경험 면접은 어느 학과든 같은 일반 질문 10개(UNIV_QA.major)만 냈음
 *   학생이 입력한 전공(학과)을 묶음으로 나눠, 그 전공의 개념을 설명하거나 일·현장에 적용해 보게 하는 질문을 냄
 *   · 위에서부터 먼저 맞는 묶음 (예: '정보통신공학과'는 컴퓨터보다 전자·통신 묶음이 먼저) · 맞는 묶음이 없으면 예전처럼 일반 질문만
 *   · w:1 = 전공을 일에 쓰는 질문 (기관·직무 면접에는 이것만 1개)
 *   · 학생이 해 보지 않았을 수 있는 경험(인턴·연구실 등)은 전제하지 않음. 수업·실습·과제처럼 전공이면 누구나 거치는 것만 씀 */
const UNIV_MAJORQ = [
  { name:'국어국문', re:/국어|국문|문예창작|한국어/, qs:[
    { q:'국어국문학을 공부하며 글을 읽고 쓰는 방식이 어떻게 달라졌는지 말씀해 주세요.', d:'하' },
    { q:'가장 인상 깊게 공부한 작품이나 주제 하나를 골라, 전공이 아닌 사람에게 쉽게 설명해 주세요.', d:'중' },
    { q:'전공에서 기른 글을 분석하고 쓰는 능력을 일에서 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'같은 내용을 전문가와 일반인에게 각각 전해야 한다면 무엇을 다르게 하시겠습니까?', d:'상' } ] },
  { name:'외국어·어문', re:/영어|영문|외국어|어문|통번역|중어|중문|일어|일문|독어|독문|불어|불문|노어|스페인|아랍/, qs:[
    { q:'전공 언어를 공부하며 가장 어려웠던 점과 그것을 넘긴 방법을 말씀해 주세요.', d:'하' },
    { q:'번역할 때 원문에 충실한 것과 자연스럽게 옮기는 것 가운데 무엇을 더 중요하게 보시는지 말씀해 주세요.', d:'중' },
    { q:'전공에서 배운 언어 능력과 문화 이해를 일에서 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'문화 차이 때문에 오해가 생길 수 있는 상황을 하나 들고, 어떻게 풀어 갈지 말씀해 주세요.', d:'상' } ] },
  { name:'사학', re:/사학|역사|고고/, qs:[
    { q:'관심 있는 시대나 사건 하나를 골라, 그것이 오늘날에 주는 의미를 말씀해 주세요.', d:'하' },
    { q:'사료를 읽을 때 가장 조심해야 할 점은 무엇이라고 생각하시는지 말씀해 주세요.', d:'중' },
    { q:'사학을 공부하며 기른 자료를 찾고 검증하는 능력을 일에서 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'같은 사건을 두 기록이 서로 다르게 전한다면 어떻게 판단하시겠습니까?', d:'상' } ] },
  { name:'철학', re:/철학|윤리/, qs:[
    { q:'철학을 공부하며 생각하는 방식이 어떻게 달라졌는지 말씀해 주세요.', d:'하' },
    { q:'가장 공감하는 사상 하나를 골라, 전공이 아닌 사람에게 쉽게 설명해 주세요.', d:'중' },
    { q:'논증을 세우고 반론을 검토하는 능력이 일에서 어떻게 쓰일지 말씀해 주세요.', d:'중', w:1 },
    { q:'옳다고 믿는 원칙과 조직의 결정이 부딪친다면 어떤 기준으로 판단하시겠습니까?', d:'상' } ] },
  { name:'심리', re:/심리|상담/, qs:[
    { q:'심리학을 공부하며 다른 사람을 이해하는 방식이 어떻게 달라졌는지 말씀해 주세요.', d:'하' },
    { q:'심리학에서 배운 개념 하나를 골라 일상이나 조직 생활에 적용해 설명해 주세요.', d:'중', w:1 },
    { q:'설문으로 사람의 생각을 잴 때 조심해야 할 점은 무엇인지 말씀해 주세요.', d:'중' },
    { q:'상관관계를 인과관계로 착각하면 어떤 잘못된 판단이 나올 수 있는지 예를 들어 설명해 주세요.', d:'상' } ] },
  { name:'사회학', re:/사회학|인류학|지리/, qs:[
    { q:'사회학을 공부하며 세상을 보는 눈이 어떻게 달라졌는지 말씀해 주세요.', d:'하' },
    { q:'사회학에서 배운 관점 하나로 최근 우리 생활에서 볼 수 있는 변화를 설명해 주세요.', d:'중' },
    { q:'전공에서 배운 조사·분석 방법을 일에서 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'조사 결과를 해석할 때 표본이나 질문 방식 때문에 생길 수 있는 문제를 말씀해 주세요.', d:'상' } ] },
  { name:'미디어·커뮤니케이션', re:/미디어|커뮤니케이션|언론|신문|방송|광고|홍보|저널/, qs:[
    { q:'최근 인상 깊었던 콘텐츠나 캠페인 하나를 골라, 왜 효과적이었는지 설명해 주세요.', d:'하' },
    { q:'같은 메시지를 연령대가 다른 사람들에게 전할 때 무엇을 다르게 하시겠습니까?', d:'중' },
    { q:'전공에서 배운 콘텐츠 기획이나 메시지 전달 방법을 일에서 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'잘못된 정보가 퍼지고 있을 때 미디어를 공부한 사람으로서 무엇부터 확인하시겠습니까?', d:'상' } ] },
  { name:'법학', re:/법학|법률|법무/, qs:[
    { q:'법학을 공부하며 가장 흥미로웠던 법 분야와 그 이유를 말씀해 주세요.', d:'하' },
    { q:'법을 잘 모르는 사람에게 계약서의 중요한 조항을 쉽게 설명한다면 어떻게 하시겠습니까?', d:'중' },
    { q:'법학을 공부하며 기른 생각하는 방식이 일에서 어떻게 도움이 될지 말씀해 주세요.', d:'중', w:1 },
    { q:'규정을 그대로 적용하는 것과 구체적인 사정을 고려하는 것이 부딪칠 때 어떻게 판단하시겠습니까?', d:'상' } ] },
  { name:'행정·정치', re:/행정|정치|외교|경찰|공공/, qs:[
    { q:'행정이나 정치학을 공부하며 가장 흥미로웠던 주제를 말씀해 주세요.', d:'하' },
    { q:'자주 이용하는 공공 서비스 하나를 골라, 더 나아질 점을 전공에서 배운 관점으로 말씀해 주세요.', d:'중' },
    { q:'전공에서 배운 것을 공공 업무나 조직 운영에 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'공공의 이익과 개인의 이익이 부딪칠 때 어떤 기준으로 판단하시겠습니까?', d:'상' } ] },
  { name:'사회복지', re:/사회복지|복지|아동|청소년/, qs:[
    { q:'사회복지를 공부하며 가장 중요하다고 느낀 가치는 무엇인지 말씀해 주세요.', d:'하' },
    { q:'이용자의 자기결정권을 존중한다는 것이 무슨 뜻인지 예를 들어 설명해 주세요.', d:'중' },
    { q:'전공에서 배운 지역 자원 연계를 실제 업무에서 어떻게 해 볼 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'도움이 꼭 필요한데 지원 기준에 조금 못 미치는 사람을 만난다면 어떻게 하시겠습니까?', d:'상' } ] },
  { name:'회계·세무', re:/회계|세무/, qs:[
    { q:'회계를 공부하며 가장 흥미로웠던 개념 하나를 골라 쉽게 설명해 주세요.', d:'하' },
    { q:'재무제표를 처음 보는 사람에게 손익계산서와 재무상태표의 차이를 쉽게 설명해 주세요.', d:'중' },
    { q:'회계 정보가 정확해야 하는 이유를 실제 업무 장면을 들어 말씀해 주세요.', d:'중', w:1 },
    { q:'숫자가 맞지 않는 장부를 발견했다면 어떤 순서로 원인을 찾으시겠습니까?', d:'상' } ] },
  { name:'경제·금융', re:/경제|금융|재무|보험|부동산/, qs:[
    { q:'경제학을 공부하며 세상을 보는 눈이 어떻게 달라졌는지 말씀해 주세요.', d:'하' },
    { q:'기회비용이라는 개념을 일상의 선택 하나에 적용해 설명해 주세요.', d:'중' },
    { q:'전공에서 배운 경제적으로 생각하는 방식을 일에서 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'금리가 오르면 가계와 기업에 어떤 영향이 있는지 배운 개념으로 설명해 주세요.', d:'상' } ] },
  { name:'경영', re:/경영|마케팅|통상|무역|유통|물류|호텔|관광|외식/, qs:[
    { q:'경영학 과목 가운데 가장 흥미로웠던 과목과 그 이유를 말씀해 주세요.', d:'하' },
    { q:'마케팅이나 조직관리에서 배운 개념 하나를 골라 실제 사례에 적용해 설명해 주세요.', d:'중' },
    { q:'숫자나 자료를 근거로 결정해야 할 때 무엇부터 확인하시겠습니까?', d:'중', w:1 },
    { q:'관심 있는 기업 하나를 골라, 그 기업의 강점과 약점을 전공에서 배운 틀로 설명해 주세요.', d:'상' } ] },
  { name:'간호·보건', re:/간호|보건|임상병리|방사선|물리치료|작업치료|언어치료|언어재활|언어병리|청각|재활|치위생|응급구조|약학/, qs:[
    { q:'전공을 공부하며 환자 안전을 위해 가장 중요하다고 배운 원칙을 말씀해 주세요.', d:'하' },
    { q:'감염 관리가 왜 중요한지 병원 업무 장면을 들어 설명해 주세요.', d:'중' },
    { q:'실습에서 배운 것을 환자나 보호자를 대할 때 어떻게 쓰실지 말씀해 주세요.', d:'중', w:1 },
    { q:'바쁜 상황에서 확인 절차를 건너뛰자는 말을 듣는다면 어떻게 하시겠습니까?', d:'상' } ] },
  { name:'의학', re:/의예|의학|한의|치의|수의/, qs:[
    { q:'의학을 공부하며 의료인에게 가장 필요하다고 느낀 자질은 무엇인지 말씀해 주세요.', d:'하' },
    { q:'어려운 의학 정보를 환자에게 쉽게 설명해야 한다면 어떻게 하시겠습니까?', d:'중', w:1 },
    { q:'근거 중심 의학이 왜 중요한지 예를 들어 설명해 주세요.', d:'중' },
    { q:'환자의 뜻과 의학적 판단이 다를 때 어떤 기준으로 대화하시겠습니까?', d:'상' } ] },
  { name:'전자·통신', re:/전자|전기|정보통신|통신|반도체|제어/, qs:[
    { q:'전공 과목 가운데 가장 흥미로웠던 과목과 그 핵심 개념을 쉽게 설명해 주세요.', d:'하' },
    { q:'회로나 장비가 예상대로 동작하지 않을 때 어떤 순서로 원인을 찾으시겠습니까?', d:'중' },
    { q:'전공 지식이 스마트폰이나 통신망 같은 실제 제품에 어떻게 쓰이는지 말씀해 주세요.', d:'중', w:1 },
    { q:'안전 기준과 일정이 부딪친다면 엔지니어로서 어떻게 판단하시겠습니까?', d:'상' } ] },
  { name:'컴퓨터·소프트웨어', re:/컴퓨터|소프트웨어|SW|정보(보호|보안|시스템|과학|공학)|데이터|인공지능|AI|통계/i, qs:[
    { q:'전공 과목 가운데 가장 흥미로웠던 과목과 그 과목의 핵심 개념을 말씀해 주세요.', d:'하' },
    { q:'자료구조나 알고리즘을 고를 때 무엇을 기준으로 판단하는지 예를 들어 설명해 주세요.', d:'중' },
    { q:'과제로 만든 프로그램에서 오류가 났을 때 어떤 순서로 원인을 찾는지 말씀해 주세요.', d:'중', w:1 },
    { q:'개인정보가 담긴 데이터를 다루는 프로그램을 만든다면 무엇을 지키시겠습니까?', d:'상' } ] },
  { name:'화학·소재', re:/화학|화공|신소재|재료|고분자/, qs:[
    { q:'화학을 공부하며 가장 흥미로웠던 개념이나 반응을 쉽게 설명해 주세요.', d:'하' },
    { q:'실험 결과가 예상과 다르게 나왔을 때 어떤 순서로 원인을 찾으시겠습니까?', d:'중' },
    { q:'실험실에서 안전을 위해 반드시 지켜야 할 원칙은 무엇인지 말씀해 주세요.', d:'중' },
    { q:'전공에서 배운 화학 지식이 산업 현장에서 어떻게 쓰이는지 예를 들어 말씀해 주세요.', d:'상', w:1 } ] },
  { name:'생명과학', re:/생명|생물|바이오|미생물|유전|식품/, qs:[
    { q:'생명과학을 공부하며 가장 흥미로웠던 주제를 쉽게 설명해 주세요.', d:'하' },
    { q:'실험에서 대조군을 두는 이유를 예를 들어 설명해 주세요.', d:'중' },
    { q:'전공 지식이 의료나 식품 같은 산업에서 어떻게 쓰이는지 말씀해 주세요.', d:'중', w:1 },
    { q:'생명과학 연구에서 윤리적으로 조심해야 할 점은 무엇인지 말씀해 주세요.', d:'상' } ] },
  { name:'수리·물리', re:/물리|천문|수학|수리/, qs:[
    { q:'전공에서 배운 원리 하나를 골라 전공이 아닌 사람에게 쉽게 설명해 주세요.', d:'하' },
    { q:'측정값이나 계산 결과에 오차가 생겼을 때 어떻게 다루시겠습니까?', d:'중' },
    { q:'전공을 공부하며 길러진 문제를 푸는 방식이 일에서 어떻게 쓰일지 말씀해 주세요.', d:'중', w:1 },
    { q:'복잡한 현상을 단순한 모형으로 설명할 때의 장점과 한계를 말씀해 주세요.', d:'상' } ] },
  { name:'교육', re:/교육|유아|초등|특수/, qs:[
    { q:'좋은 수업이란 무엇이라고 생각하시는지 말씀해 주세요.', d:'하' },
    { q:'교육학에서 배운 이론 하나를 골라 실제 수업 장면에 적용해 설명해 주세요.', d:'중' },
    { q:'전공에서 배운 가르치고 설명하는 능력을 일에서 어떻게 쓸 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'배우는 속도가 서로 다른 학생들을 함께 가르쳐야 한다면 어떻게 하시겠습니까?', d:'상' } ] },
  { name:'디자인·예술', re:/디자인|미술|예술|음악|무용|영상|연극|패션|공예|체육/, qs:[
    { q:'전공 수업에서 만든 작업 하나를 골라 기획 의도와 과정을 말씀해 주세요.', d:'하' },
    { q:'다른 사람의 작품에서 영감을 받는 것과 베끼는 것의 차이를 어떻게 보시는지 말씀해 주세요.', d:'중' },
    { q:'전공에서 배운 표현 방식이 일에서 어떻게 쓰일 수 있을지 말씀해 주세요.', d:'중', w:1 },
    { q:'내가 좋다고 생각한 결과물과 사용자의 반응이 다를 때 어떻게 하시겠습니까?', d:'상' } ] },
  { name:'공학', re:/공학|기계|자동차|건축|토목|산업|환경|에너지|조선|항공|원자력/, qs:[
    { q:'전공 과목 가운데 가장 흥미로웠던 과목과 그 과목에서 배운 원리를 쉽게 설명해 주세요.', d:'하' },   // 전자·통신 묶음과 문장이 같아 예시 답변이 섞이지 않게 바꿈
    { q:'전공 지식이 실제 현장에서 어떻게 쓰이는지 예를 하나 들어 말씀해 주세요.', d:'중', w:1 },
    { q:'설계 과제에서 정해진 조건을 모두 맞추기 어려울 때 무엇을 먼저 지키시겠습니까?', d:'상' },
    { q:'안전 기준과 비용이 부딪친다면 어떤 기준으로 판단하시겠습니까?', d:'상' } ] },
];
/* 2026-12-03 전공 질문·직군 추가 질문의 예시 답변 168개는 js/00b-univ-examples.js로 옮김 */
/** 전공(학과) → 전공 질문 묶음. 맞는 묶음이 없으면 null (예전처럼 일반 전공 질문만) */
function univMajorGroup(dept){
  const raw = String(dept || '').trim(), d = raw.replace(/\s/g, '');
  if(!d) return null;
  const g = UNIV_MAJORQ.find(x=>x.re.test(d));
  return g ? { name: g.name, dept: raw, qs: g.qs } : null;
}
/** 본 면접·질문 연습에 쓰는 가운데 질문 (분야별 + 공통). 전공·경험 면접이면 전공 질문 + 공통 */
function univMidQuestions(fieldId){ const fc = state.flowCtx; const set = fc && fc.purpose === 'major' ? UNIV_QA.major : (UNIV_QA[fieldId] || []);
  const rg = fc && fc.purpose === 'job' && fc.job ? univRoleGroup(fc.job.field || fieldId, fc.job.role) : null;   // 2026-11-03a 고른 직무의 직군 질문
  // 2026-12-02 전공별 질문: 전공·경험 면접은 그 전공 묶음 4개 모두 후보, 기관·직무 면접은 전공을 일에 쓰는 질문(w) 1개만 후보
  const mg = fc && fc.major && fc.major.dept ? univMajorGroup(fc.major.dept) : null;
  const mq = mg ? mg.qs.filter(x=>fc.purpose === 'major' || x.w).map(x=>({ q:x.q, diff:x.d, mj:true })) : [];
  // 전공 질문과 같은 내용의 일반 전공 질문(흥미로웠던 과목·쓸모 있는 것·실제 문제에 적용)은 빼서 한 면접에 겹치지 않게 (점검 SQL에서 유사도 0.41~0.78)
  const set2 = mg && fc.purpose === 'major' ? set.filter(x=>!UNIV_MAJOR_DUP.test(x.q)) : set;
  return (rg ? rg.qs.map(x=>({ q:x.q, diff:x.d, role:true })) : []).concat(mq, set2, UNIV_QA.common); }
const UNIV_MAJOR_DUP = /(흥미로웠던 과목|쓸모 있다고|전공 지식을 실제 문제에 적용)/;

/* ---------------- state ---------------- */
let state = {
  username:'',
  currentUser:null,
  editingUserId:null,
  selectedField:null,
  questionCount:5,
  difficulty:'중',
  micOn:true,
  camOn:true,
  currentQ:1,
  answered:false,
  startTime:null,
  viewedQA:new Set(),
  customQuestions:[],
  recognition:null,
  recognitionShouldRun:false,
  speechSupported:false,
  ttsSupported:false,
  finalTranscript:'',
  cameraStream:null,
  lastAverageScore:0,
  interviewMode:'live',
  followupInserted:false,
  interviewQuestions:[],
  answerScores:[],
  answerFeedback:[],
  answerTexts:[],
  answerDelivery:[],
  qTiming:null,
  pendingGrades:[],
  interviewStyle:'classic',    // 'classic' 기본 연습 | 'dialog' AI 대화 면접
  dialogPressure:'normal',
  timedMode:'free',   // 'real' = 실전 모드(자기소개 60초·답변 90초, 10초 침묵 시 다음 질문)
  realSet:false,      // 국회 실전 면접 세트 (2026-10-08): 국회 면접 순서 7문항 · 전체 15분 · 실전 시간 제한 자동
  dialogFollowups:3,   // 면접 전체 꼬리질문 최대 개수 (랜덤한 질문에 1개씩 배치, 2026-10-01)
  dialogTranscript:[],
  historyRecords:[],
  recordBackFn:null,
  adminRecords:[],
  adminRecordsByUser:{},
  reviewCandidates:[],
  reviewQuestions:null,
  adminView:'overview',
  selectedUserIds: new Set(),
  adminUsers: [],
  bulkPermissionMode: false,
};
let waveInterval=null, micLevelInterval=null;

