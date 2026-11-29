/* =====================================================================
   과학허브_반연결.gs — 우리 학교 연결 키트 뒷단(구글 시트 + Apps Script) 한 파일본
   ▸ 쓰는 법: 시트 → 확장 프로그램 → Apps Script → 처음 보이는 Code.gs 의 내용을 모두 지우고
     이 파일 내용 전체를 붙여 넣은 뒤 저장(Ctrl+S). 다른 파일은 만들지 않아도 됩니다.
   ▸ 안에 든 것(차례대로): Code.gs · links.gs · precheck.gs · accounts.gs · community.gs · newterm.gs
   ▸ 이 파일은 배포판 빌드가 만듭니다. 고칠 때는 같은 폴더의 나눌 파일을 보면 읽기 쉽습니다(clasp 는 나눌 파일을 올림).
   ===================================================================== */

/* ════════════════════ Code.gs ════════════════════ */
/** @OnlyCurrentDoc */   /* 권한을 '이 스프레드시트만'으로 좁힌다(코드를 붙여 넣어 설치할 때도 appsscript.json 과 같게) */
/** 우리 반 공유 뒷단 — 구글 시트에 붙여 쓰는 Apps Script. (배포판 science-hub-open 의 '우리 학교 연결 키트')
 *
 *  선생님마다 자기 구글 계정의 빈 시트에 이 코드를 붙여 넣고 메뉴 '우리 반 공유 → 준비하기' 를 한 번 누르면 필요한 탭이 모두 생기고,
 *  교사 열쇠·관리 열쇠·로그인 비밀 열쇠가 시트마다 새로 무작위로 만들어진다. 학생 자료는 그 시트에만 남는다.
 *  학년이 바뀌면 메뉴 '새 학기 정리'(newterm.gs)로 지난 기록을 보관하고 비운다.
 *  '설정' 탭의 학교 이름·선생님 이름·학생 로그인(예/아니요) 칸과 '반목록' 탭은 열쇠 없이 info 로 보인다
 *  (GET ?action=info 또는 POST {action:'info'} → { ok, app:'science-hub-open', school, teacher, classes:[[코드, 이름]…], login }).
 *
 *  시트 'share'  : 시각 | 반 | 별명 | 단원 | 단원이름 | 성과(JSON) | 한 문장 | 숨김
 *                  학생 한 명의 한 단원에 한 줄. 다시 올리면 그 줄을 덮어쓴다(지금 상태).
 *  시트 '활동'   : 시각 | 반 | 별명 | 단원 | 단원이름 | 올린 칸 수 | 처음/다시
 *                  올릴 때마다 한 줄씩 쌓기만 한다(반별 활동 기록). 덮어쓰지 않는다.
 *  시트 '설정'   : A1 '교사 열쇠' / B1 에 아무도 모르는 글자. 선생님 화면에서 이 열쇠를 넣어야
 *                  모든 반을 한눈에 볼 수 있다. 시트를 처음 쓸 때 저절로 만들어진다.
 *  시트 '반목록'(선택) : A열에 허용할 반 코드를 적으면 그 반만 받는다. 없으면 모두 받는다.
 *  시트 '투표'   : 시각 | 반 | 별명 | 단원 | 첫 추리 열쇠 | 처음 고른 보기 | 다시 고른 보기 | 숨김
 *                  첫 추리에서 학생이 ‘우리 반 투표에 보내기’를 누르면 쌓인다(같은 반·별명·단원·열쇠는 덮어쓴다).
 *  시트 '측정값' : 시각 | 반 | 별명 | 단원 | 측정 | 값(JSON {v:[숫자 1~3개], g:잰 자리}) | 숨김
 *                  단원의 ‘우리 반 측정값’(선택 활동, assets/measure.js)이 올린다. 같은 반·별명·단원·측정은 덮어쓴다.
 *
 *  'share' 의 '숨김' 칸에 아무 글자나 적으면 그 줄은 학생 화면에 나오지 않는다.
 *  한 반을 통째로 지우려면 POST {action:'wipe', key, cls, confirm:'지움'} (되돌릴 수 없다).
 *  교사 화면도 POST {action:'teacher', key} 로 받는다 — 열쇠가 주소에 남지 않게.
 */
var SHEET = 'share';
var LOG = '활동';
var CONF = '설정';
var MEASURE = '측정값';
var VOTE = '투표';

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(['시각', '반', '별명', '단원', '단원이름', '성과(JSON)', '한 문장', '숨김']);
  }
  return sh;
}
function voteSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(VOTE);
  if (!sh) {
    sh = ss.insertSheet(VOTE);
    sh.appendRow(['시각', '반', '별명', '단원', '첫 추리 열쇠', '처음 고른 보기', '다시 고른 보기', '숨김']);
  }
  return sh;
}
function measureSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(MEASURE);
  if (!sh) {
    sh = ss.insertSheet(MEASURE);
    sh.appendRow(['시각', '반', '별명', '단원', '측정', '값(JSON)', '숨김']);
  }
  return sh;
}
function logSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(LOG);
  if (!sh) {
    sh = ss.insertSheet(LOG);
    sh.appendRow(['시각', '반', '별명', '단원', '단원이름', '올린 칸 수', '처음/다시']);
  }
  return sh;
}
/** 교사 열쇠. 없으면 만들어 둔다. */
function teacherKey_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(CONF);
  if (!sh) {
    sh = ss.insertSheet(CONF, 0);
    var made = 'sth-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);   /* 사본마다 새로 무작위 */
    sh.getRange('A1').setValue('교사 열쇠');
    sh.getRange('B1').setValue(made);
    sh.getRange('C1').setValue('이 열쇠를 선생님 화면(반별 활동·학생 기록)에 넣으면 모든 반을 볼 수 있습니다. 남에게 알려 주지 마세요. 바꾸고 싶으면 B1 을 고치세요.');
    sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 300); sh.setColumnWidth(3, 520);
    confFields_(sh);
    return made;
  }
  return String(sh.getRange('B1').getValue()).trim();
}

/* ---- 설정 탭의 '선생님이 적는 칸' — 학교 이름 · 선생님 이름 · 학생 로그인 · 사이트 주소 ----
   열쇠 칸(B1·B3·B5·B6)과 겹치지 않게 8줄부터 둔다. 읽을 때는 A열 글자(이름표)로 찾으므로 줄을 옮겨도 된다. */
var CONF_SCHOOL = '학교 이름', CONF_TEACHER = '선생님 이름', CONF_LOGIN = '학생 로그인', CONF_SITE = '사이트 주소';
var CONF_FIELDS_ = [
  [CONF_SCHOOL, '', '예: ○○고등학교 — 학생이 연결 링크·QR 을 열면 "○○고등학교 ○○○ 선생님 반에 연결할까요?" 로 보입니다.'],
  [CONF_TEACHER, '', '예: 홍길동 — 이름만 적으세요("선생님" 은 화면이 붙입니다).'],
  [CONF_LOGIN, '아니요', '"예" 로 바꾸면 학생이 학번·이름·PIN 6자리로 로그인합니다(명단 탭에 학생을 먼저 넣어야 합니다). "아니요" 면 별명만 씁니다.'],
  [CONF_SITE, '', '(선택) 내 사이트 주소. 예: https://내계정.github.io/science-hub-open/ — 바로가기 탭의 링크에 씁니다.']
];
/** 설정 탭에 '선생님이 적는 칸' 이 없으면 더한다(이미 있는 칸·적어 둔 값은 그대로). */
function confFields_(sh) {
  var v = sh.getRange(1, 1, 40, 1).getValues().map(function (r) { return String(r[0]).trim(); });
  if (v.indexOf('▼ 선생님이 적는 칸') < 0 && !String(v[7])) {
    sh.getRange('A8').setValue('▼ 선생님이 적는 칸').setFontWeight('bold');
    sh.getRange('C8').setValue('B열에 적으세요. 반 목록은 "반목록" 탭에 적습니다. 다 적은 뒤 Apps Script 에서 배포 → 새 배포(웹 앱) 를 하면 됩니다.');
  }
  CONF_FIELDS_.forEach(function (f) {
    if (v.indexOf(f[0]) >= 0) return;
    var at = 9; while (at < 40 && String(v[at - 1])) at++;    /* 9줄부터 빈 줄에 */
    sh.getRange(at, 1, 1, 3).setValues([[f[0], f[1], f[2]]]);
    sh.getRange(at, 1).setFontWeight('bold');
    v[at - 1] = f[0];
    if (f[0] === CONF_LOGIN) {
      try { sh.getRange(at, 2).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['예', '아니요'], true).build()); } catch (e) {}
    }
  });
  return sh;
}
/** 설정 탭에서 이름표(A열)로 값(B열)을 읽는다. 탭이 없거나 칸이 없으면 ''. 읽기만 한다(탭을 만들지 않음). */
function confGet_(label) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONF); if (!sh) return '';
  var v = sh.getRange(1, 1, 40, 2).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim() === label) return v[i][1];
  return '';
}
function yes_(x) { return x === true || /^(예|네|y|yes|true|o|on|켬|켜기|사용|사용함)$/i.test(String(x == null ? '' : x).trim()); }
/** 반목록 탭 → [[코드, 이름], …] (A열 코드가 빈 줄은 뺀다). 탭이 없으면 []. */
function classList_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('반목록');
  if (!sh || sh.getLastRow() < 1) return [];
  heal_(sh);
  return sh.getRange(1, 1, Math.min(sh.getLastRow(), 200), 2).getValues()
    .map(function (r) { return [cut_(clsv_(r[0]), 16), cut_(r[1], 60)]; })
    .filter(function (r) { return r[0]; });
}
/** info — 학생 연결 화면·허브 '우리 반 연결하기' 의 연결 시험이 부른다. 열쇠 없이 공개되는 것만:
 *  학교 이름 · 선생님 이름 · 반 목록(코드·이름) · 학생 로그인 여부. 열쇠·PIN·명단·학생 글은 절대 넣지 않는다. */
function info_() {
  return { ok: true, app: 'science-hub-open', school: cut_(confGet_(CONF_SCHOOL), 40), teacher: cut_(confGet_(CONF_TEACHER), 20),
           classes: classList_(), login: yes_(confGet_(CONF_LOGIN)) };
}
/** 관리 열쇠(설정 탭 B5) — 반 지우기·옛 기록 옮기기·명단 넣기·PIN 초기화처럼 되돌리기 어려운 일에만 쓴다.
 *  교사 열쇠(B1)와 따로 두어, 교사 열쇠가 새어도 자료를 지우거나 남의 계정을 풀 수는 없게 한다. 화면에는 저장하지 않는다. */
function adminKey_() {
  teacherKey_();                                           /* 설정 탭이 없으면 먼저 만든다 */
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONF);
  var v = String(sh.getRange('B5').getValue()).trim();
  if (!v) {
    v = 'adm-' + Utilities.getUuid().replace(/-/g, '').slice(0, 14);
    sh.getRange('A5').setValue('관리 열쇠');
    sh.getRange('B5').setValue(v);
    sh.getRange('C5').setValue('반 지우기·명단 넣기·PIN 초기화에만 씁니다. 화면에 저장되지 않으니 그때마다 넣으세요. 바꾸려면 B5 를 고치세요.');
  }
  return v;
}
/** 열쇠 비교 — 앞에서 틀려도 끝까지 비교하고(걸린 시간으로 열쇠를 짐작하지 못하게), 빈 열쇠는 늘 거절한다. */
function keyEq_(a, b) {
  a = String(a == null ? '' : a); b = String(b == null ? '' : b);
  var x = a.length ^ b.length, n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) x |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return x === 0 && b.length > 0;
}
/** 열쇠 확인 — 맞으면 통과, 틀리면 바로 거절한다. 늦추거나 잠그는 장치는 두지 않는다
 *  (실행 시간·동시 실행 자리를 잡아먹거나 선생님을 막을 수 있어서). 열쇠는 무작위 10~14자리라 짐작할 수 없다. */
function keyOk_(given, which) {
  return keyEq_(cut_(given, 40), which === 'admin' ? adminKey_() : teacherKey_());
}
function isTeacher_(d) { return keyOk_(d && d.key, 't'); }
/** 관리 일 — 교사 열쇠(key)와 관리 열쇠(admin)가 둘 다 맞아야 한다. */
function isAdmin_(d) { return isTeacher_(d) && keyOk_(d && d.admin, 'admin'); }
var ADMIN_ERR = '관리 열쇠가 맞지 않습니다 (시트 설정 탭 B5)';
/** 공개 목록에 나가는 이름 — 로그인한 학생의 '@학번' 은 '친구 xxxx' 로 가린다(같은 학생은 늘 같은 글자, 학번은 알 수 없음).
 *  선생님 화면(교사 열쇠)에는 그대로 간다. 학생 화면은 me.pub 과 견주어 '(나)' 를 찾는다. */
function pubNick_(sid) { return '친구 ' + hmac_('pub|' + sid).replace(/[^A-Za-z0-9]/g, '').slice(0, 4); }
function nickOut_(nick) { nick = String(nick == null ? '' : nick); return nick.charAt(0) === '@' ? pubNick_(nick.slice(1)) : nick; }
/** 짧게 담아 두는 공개 목록(반 전체가 한꺼번에 새로 고칠 때 시트를 매번 읽지 않게). 올리면 그 칸은 바로 지운다. */
function cacheGet_(k) { var v = CacheService.getScriptCache().get(k); if (!v) return null; try { return JSON.parse(v); } catch (e) { return null; } }
/** UTF-8 바이트 수 — 캐시 한 칸은 100KB(바이트)까지라 한글은 글자 수의 3배로 센다. */
function utf8Len_(s) {
  var n = 0;
  for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c < 0x80) n++; else if (c < 0x800) n += 2; else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; } else n += 3; }
  return n;
}
/** 캐시에 넣기 — 100KB 가 넘으면 넣지 않고, 캐시가 실패해도 응답에는 영향이 없게 한다. */
function cacheSet_(k, s, sec) { try { if (utf8Len_(String(s)) <= 100000) CacheService.getScriptCache().put(k, String(s), sec); } catch (e) {} }
function cachePut_(k, o, sec) { cacheSet_(k, JSON.stringify(o), sec); return o; }
/** 반별 캐시 세대 — 올리면 세대를 바꾼다. 목록은 '읽기 시작할 때의 세대' 이름으로만 담기므로,
 *  읽는 사이에 누가 올려도 옛 목록이 새 세대에 담기지 않는다(방금 쓴 글이 20초 동안 안 보이는 일 막기).
 *  세대 값이 캐시에서 사라지면 새 무작위 값으로 시작해 옛 칸과 겹치지 않는다. */
function genNew_() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function gen_(cls) {
  var c = CacheService.getScriptCache(), k = 'G|' + cls, g = null;
  try { g = c.get(k); } catch (e) {}
  if (!g) { g = genNew_(); try { c.put(k, g, 21600); } catch (e) {} }
  return g;
}
function bump_(cls) { try { CacheService.getScriptCache().put('G|' + cls, genNew_(), 21600); } catch (e) {} }
/** 별명 사칭 판별용 값(검사에만 쓴다, 저장·표시·글 식별에는 안 씀) — 유니코드를 맞추고(전각 ＠ → @),
 *  숨은 글자(Cf 등)는 모두 지우고, 앞쪽 공백·따옴표와 뒤쪽 공백을 떼어 낸다. 저장값은 손대지 않는다.
 *  시트는 앞의 ' 를 먹으므로 "'@10301" 은 저장될 때 @10301 이 된다 — 그래서 이 값으로 '@' 를 본다. */
var NICK_INV_ = '\\u0000-\\u001F\\u007F-\\u009F\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180E\\u200B-\\u200F\\u2028-\\u202E\\u2060-\\u206F\\u3164\\uFEFF\\uFFA0\\s';
var NICK_HEAD_ = new RegExp('^[' + NICK_INV_ + '\'"`\\u2018-\\u201F\\u2032-\\u2037]+'), NICK_TAIL_ = new RegExp('[' + NICK_INV_ + ']+$');
function nickCheck_(s) {
  s = String(s == null ? '' : s);
  try { s = s.normalize('NFKC'); } catch (e) {}
  /* 검사용에서는 숨은 글자를 가운데까지 모두 지운다(ZWSP·ZWNJ·ZWJ·WJ·BOM·소프트하이픈 등 Cf 범주, 제어 문자, 한글 채움 문자) —
     '친구 a\u200Bbcd' 로 가린 이름 검사를 빠져나가지 못하게. 저장·표시용 별명(이모지의 ZWJ)은 그대로 둔다. */
  try { s = s.replace(new RegExp('[\\p{Cf}\\p{Cc}\\u034F\\u115F\\u1160\\u17B4\\u17B5\\u3164\\uFFA0]', 'gu'), ''); } catch (e) { s = s.replace(new RegExp('[' + NICK_INV_ + ']', 'g'), function (m) { return /\s/.test(m) ? m : ''; }); }
  return s.replace(NICK_HEAD_, '').replace(NICK_TAIL_, '').replace(/\s+/g, ' ');
}
/** '@학번' 이나 가린 이름('친구 xxxx')처럼 보이는 별명은 로그인(토큰)한 그 학생만 쓴다 */
function nickNeedsToken_(c) { return c.charAt(0) === '@' || /^친구 [A-Za-z0-9]{4}$/.test(c); }
/** 요청의 별명 → { nick: 저장할 별명, ok }. 평범한 별명은 보낸 그대로(cut_ 만) 저장해 글 식별·'(나)' 가 예전과 같다.
 *  토큰이 필요한 별명은 본인일 때만 받고, 저장은 '@학번' 한 가지 모양으로(공개 목록에서 늘 가려지게). */
function nickIn_(raw, t) {
  var n = cut_(raw, 12), c = nickCheck_(raw);   /* 검사는 cut_ 전의 원래 값으로(cut_ 가 BOM 등을 공백으로 바꾸기 전) */
  if (!nickNeedsToken_(c)) return { nick: n, ok: true };
  var w = whoAmI_(t);
  return w && c === '@' + w.sid ? { nick: c, ok: true } : { nick: n, ok: false };
}
/** 탭에서 고른 줄만 꺼낸다 — 앞쪽 짧은 칸(반·별명·단원…, B 열부터 keyCols 칸)과 숨김 칸만 먼저 읽고,
 *  긴 칸(성과 JSON)이 든 줄 전체(1~ncol 칸)는 고른 줄만 읽는다. test(앞쪽 칸 배열, 숨김 글자) */
function pickRows_(sh, ncol, keyCols, hidCol, test) {
  var n = sh.getLastRow() - 1; if (n < 1) return [];
  var k = sh.getRange(2, 2, n, keyCols).getValues(), h = sh.getRange(2, hidCol, n, 1).getValues(), pick = [];
  for (var i = 0; i < n; i++) { k[i][0] = clsv_(k[i][0]); if (test(k[i], String(h[i][0]).trim())) pick.push(i); }
  if (!pick.length) return [];
  var lo = pick[0], hi = pick[pick.length - 1];
  if (pick.length > 12 || hi - lo < 40) {                   /* 많거나 붙어 있으면 한 덩어리로 */
    var blk = sh.getRange(lo + 2, 1, hi - lo + 1, ncol).getValues();
    return pick.map(function (i) { return blk[i - lo]; });
  }
  return pick.map(function (i) { return sh.getRange(i + 2, 1, 1, ncol).getValues()[0]; });
}
/** 덮어쓸 줄 찾기 — 앞쪽 짧은 칸만 읽는다. match(앞쪽 칸 배열) 가 참인 첫 줄 번호(시트 줄, 없으면 0) */
function findKeyRow_(sh, keyCols, match) {
  var n = sh.getLastRow() - 1; if (n < 1) return 0;
  var k = sh.getRange(2, 2, n, keyCols).getValues();
  for (var i = 0; i < n; i++) { k[i][0] = clsv_(k[i][0]); if (match(k[i])) return i + 2; }
  return 0;
}
/** 시트의 표준시를 스크립트와 맞춘다. 다르면 시각이 몇 시간씩 어긋나 기록된다. */
function ensureTz_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSpreadsheetTimeZone() !== 'Asia/Seoul') ss.setSpreadsheetTimeZone('Asia/Seoul');
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function cut_(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
/** 학생이 보낸 글이 = + - @ 로 시작하면 시트가 수식으로 실행한다(=IMPORTXML 로 자료를 빼돌릴 수도 있다).
 *  앞에 ' 를 붙여 글자로만 저장한다. 시트에서 읽으면 ' 는 빠진 채로 돌아온다. */
function safe_(s) { s = String(s == null ? '' : s); return /^[\s'"\u2018\u2019]*[=+\-@]/.test(s) ? "'" + s : s; }   /* 앞 공백·따옴표 뒤의 = 도 막는다 */
/** 반 코드·별명처럼 글자 그대로 남아야 하는 값. 시트는 '1-1' 을 날짜(1월 1일)로, '0101' 을 숫자(101)로 바꿔 버리므로
 *  숫자·날짜처럼 보이면 앞에 ' 를 붙여 글자로 저장한다(읽으면 ' 는 빠진다). 그러지 않으면 1학년 반(1-1~1-7)의 기록이 제 반을 찾지 못한다. */
function txt_(s) { s = safe_(s); return /^[\d\s.,\/:-]*\d[\d\s.,\/:-]*$/.test(s) ? "'" + s : s; }
/** 시트에서 읽은 반 코드 — 이미 날짜로 바뀐 것은 '월-일' 로 되돌린다(heal_ 과 같은 규칙). */
function clsv_(x) { return x instanceof Date ? (x.getMonth() + 1) + '-' + x.getDate() : String(x == null ? '' : x).trim().replace(/^'/, ''); }
function ms_(v) { var t = v instanceof Date ? v.getTime() : Date.parse(v); return isNaN(t) ? null : t; }
/** 반목록 기본값 — 예시 한 줄뿐. 준비하기가 '반목록' 탭이 없을 때 만든다. 선생님이 시트의 탭을 고친다(A열 코드, B열 이름).
 *  코드는 학생 주소(?cls=)와 기록에 쓰이므로 짧게: 1-1, 2-3, 2-물리A … (12자 안, 띄어쓰기 없이) */
var CLASSES = [['1-1', '1학년 1반 (예시 — 지우고 우리 반을 적으세요)']];
function classSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('반목록');
  if (!sh) {
    sh = ss.insertSheet('반목록');
    sh.getRange(1, 1, 200, 1).setNumberFormat('@');                    /* '1-1' 이 날짜(1월 1일)로 바뀌지 않게 A열을 글자 칸으로 */
    sh.getRange(1, 1, CLASSES.length, 2).setValues(CLASSES);
    sh.getRange('D1').setValue('A열: 반 코드 (예: 1-3, 2-물리A — 12자 안, 띄어쓰기 없이)   B열: 반 이름 (예: 1학년 3반)');
    sh.getRange('D2').setValue('한 줄에 한 반. 첫 줄부터 적고 제목 줄은 두지 마세요. 여기 적은 반만 학생 올리기를 받습니다. 예시 줄은 지우세요.');
    sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 320); sh.setColumnWidth(4, 640);
  }
  return heal_(sh);
}
/** 반목록 A열에 날짜로 바뀐 반 코드(예: 2026-01-01 ← '1-1')가 있으면 '월-일' 글자로 되돌린다. */
function heal_(sh) {
  var n = sh.getLastRow(); if (n < 1) return sh;
  var rg = sh.getRange(1, 1, n, 1), v = rg.getValues(), bad = false;
  v = v.map(function (r) { var x = r[0]; if (x instanceof Date) { bad = true; return [(x.getMonth() + 1) + '-' + x.getDate()]; } return [x]; });
  if (bad) { rg.setNumberFormat('@'); rg.setValues(v); }
  return sh;
}
/** 반 코드 칸에 날짜로 바뀌어 들어간 값('1-1' → 1월 1일)을 모든 기록 탭에서 '월-일' 글자로 되돌린다.
 *  txt_ 를 쓰기 전에 쌓인 기록을 고치는 것 — 시트를 열 때와, 요청이 올 때 6시간에 한 번 저절로 돈다. */
function healCls_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), fixed = 0;
  [[SHEET, [2]], [LOG, [2]], [VOTE, [2]], [MEASURE, [2]], ['돌려읽기', [2]], ['동료평가', [2]], ['질문', [2]], ['명단', [4, 5]]].forEach(function (t) {
    var sh = ss.getSheetByName(t[0]), n = sh ? sh.getLastRow() - 1 : 0; if (n < 1) return;
    t[1].forEach(function (col) {
      var rg = sh.getRange(2, col, n, 1), v = rg.getValues(), bad = false;
      /* 다시 쓸 때 글자는 모두 txt_ 로 — 그대로 쓰면 이미 글자로 있던 '1-2' 도 날짜로 바뀐다 */
      v = v.map(function (r) { if (r[0] instanceof Date) { bad = true; fixed++; return [txt_(clsv_(r[0]))]; } return [typeof r[0] === 'string' ? txt_(r[0]) : r[0]]; });
      if (bad) rg.setValues(v);
    });
  });
  return fixed;
}
function healClsOnce_() {
  var c = CacheService.getScriptCache(); if (c.get('clsHeal')) return;
  var lk = LockService.getScriptLock(); if (!lk.tryLock(5000)) return;
  try { healCls_(); c.put('clsHeal', '1', 21600); } catch (e) {} finally { lk.releaseLock(); }
}
function allowed_(cls) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('반목록');
  if (!sh || sh.getLastRow() < 1) return true;
  heal_(sh);
  var list = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(function (r) { return String(r[0]).trim(); }).filter(String);
  return list.length === 0 || list.indexOf(cls) !== -1;
}

function doGet(e) {
  var p = (e && e.parameter) || {};

  /* 학교·선생님 이름·반 목록·로그인 여부 — 열쇠 없음(연결 시험·학생 연결 확인 창) */
  if (p.action === 'info') return out_(info_());

  /* 한 반의 한 단원 — 친구들이 올린 것 */
  if (p.action === 'list') {
    var cls = cut_(p.cls, 12), unit = cut_(p.unit, 24), lk0 = 'L|' + cls + '|' + unit + '|' + gen_(cls), hit0 = cacheGet_(lk0);
    if (hit0) return out_(hit0);
    var items = [];
    pickRows_(sheet_(), 8, 3, 8, function (k, hid) { return k[0] === cls && String(k[2]) === unit && !hid; }).forEach(function (r) {
      var res = {};
      try { res = JSON.parse(r[5] || '{}'); } catch (err) {}
      delete res._ev;                                           // 수업 효과 기록은 선생님 화면에서만
      items.push({ nick: nickOut_(r[2]), results: res, line: String(r[6] || ''), t: r[0] });   // '@학번' 은 가린다
    });
    return out_(cachePut_(lk0, { ok: true, items: items }, 20));
  }

  /* 한 반의 활동 기록 — 어느 단원에서 몇 명이, 마지막이 언제인지 */
  if (p.action === 'classlog') {
    var c2 = cut_(p.cls, 12), ck2 = 'C|' + c2 + '|' + gen_(c2), hit2 = cacheGet_(ck2);
    if (hit2) return out_(hit2);
    var sh2 = sheet_(), n2 = sh2.getLastRow() - 1, by = {};
    var rs = n2 > 0 ? sh2.getRange(2, 1, n2, 5).getValues() : [], hs = n2 > 0 ? sh2.getRange(2, 8, n2, 1).getValues() : [];   /* 긴 성과 칸은 읽지 않는다 */
    for (var k = 0; k < rs.length; k++) {
      var w = rs[k];
      if (clsv_(w[1]) !== c2 || String(hs[k][0]).trim()) continue;
      var u = String(w[3]);
      if (!by[u]) by[u] = { unit: u, label: String(w[4] || ''), n: 0, last: null };
      by[u].n++;
      if (String(w[4] || '')) by[u].label = String(w[4]);
      var t = ms_(w[0]);
      if (t !== null && (by[u].last === null || t > by[u].last)) by[u].last = t;
    }
    var units = Object.keys(by).map(function (u) { return by[u]; });
    units.sort(function (a, b) { return (b.last || 0) - (a.last || 0); });
    return out_(cachePut_(ck2, { ok: true, units: units }, 30));
  }

  /* 한 반의 한 단원 · 한 측정 — 친구들이 올린 측정값 (숨김 칸에 글자가 있으면 빼고) */
  if (p.action === 'measures') {
    var mc = cut_(p.cls, 12), mu = cut_(p.unit, 24), mk = cut_(p.key, 12), mitems = [], mck = 'M|' + mc + '|' + mu + '|' + mk + '|' + gen_(mc), mhit = cacheGet_(mck);
    if (mhit) return out_(mhit);
    var msh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MEASURE);
    (msh ? pickRows_(msh, 7, 4, 7, function (k, hid) { return k[0] === mc && String(k[2]) === mu && String(k[3]) === mk && !hid; }) : []).forEach(function (mr) {
      var mo = {}; try { mo = JSON.parse(mr[5] || '{}'); } catch (err4) {}
      if (mo instanceof Array) mo = { v: mo };
      mitems.push({ nick: nickOut_(mr[2]), v: mo.v || [], g: String(mo.g || ''), t: ms_(mr[0]) });
    });
    return out_(cachePut_(mck, { ok: true, items: mitems }, 20));
  }

  /* 한 반의 한 단원에서 처음에 많이 틀린 문항 — 별명 없이 문항별 인원만(학생 화면의 ‘다시 풀기’가 쓴다) */
  if (p.action === 'classmiss') {
    var xc = cut_(p.cls, 12), xu = cut_(p.unit, 24), cnt = {}, ns = 0, xck = 'X|' + xc + '|' + xu + '|' + gen_(xc), xhit = cacheGet_(xck);
    if (xhit) return out_(xhit);
    var xr = pickRows_(sheet_(), 8, 3, 8, function (k, hid) { return k[0] === xc && String(k[2]) === xu && !hid; });
    for (var xi = 0; xi < xr.length; xi++) {
      var xw = xr[xi];
      var xres = {}; try { xres = JSON.parse(xw[5] || '{}'); } catch (err5) {}
      var xe = String(xres._ev || ''); if (!xe) continue; ns++;
      xe.split('|').forEach(function (part) {
        if (part.slice(0, 2) !== 'x:') return;
        part.slice(2).split(',').forEach(function (id) { if (/^[\w-]{1,8}$/.test(id)) cnt[id] = (cnt[id] || 0) + 1; });
      });
    }
    var top = Object.keys(cnt).map(function (id) { return { id: id, n: cnt[id] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10);
    return out_(cachePut_(xck, { ok: true, students: ns, items: top }, 60));
  }

  /* 바로가기 탭 만들기 — 내용은 코드에 박힌 공개 링크뿐이라 열쇠 없이도 된다(이미 최신이면 아무것도 안 한다). */
  if (p.action === 'links') { ensureLinks_(false); return out_({ ok: true, ver: LINKS_VER, n: LINKS.length }); }

  /* 받는 반 코드 목록(반목록 탭 A열) — 코드는 학생 화면 소스에도 있는 공개 정보다. 비어 있으면 모든 반을 받는다. */
  if (p.action === 'classes') {
    var csh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('반목록');
    if (csh) heal_(csh);
    var codes = csh && csh.getLastRow() ? csh.getRange(1, 1, csh.getLastRow(), 1).getValues().map(function (r) { return String(r[0]).trim(); }).filter(String) : [];
    return out_({ ok: true, sheet: !!csh, classes: codes });
  }

  return out_({ ok: true, hello: 'sth-share', tz: SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(),
                now: new Date(), nowMs: Date.now() });
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: '형식 오류' }); }
  if (!d || typeof d !== 'object') return out_({ ok: false, error: '형식 오류' });
  if (d.action === 'info') return out_(info_());              /* 열쇠 없음 — GET 과 같은 답 */
  healClsOnce_();
  /* 학생 로그인·학습 기록(accounts.gs) — action 이 acc 로 시작하는 요청 */
  if (/^acc[A-Z]/.test(String(d.action || ''))) return out_(accounts_(d));
  /* 익명 돌려 읽기·동료 평가·궁금한 것 게시판(community.gs) — action 이 peer·q 로 시작하는 요청 */
  if (/^(peer|q)[A-Z]/.test(String(d.action || ''))) return out_(community_(d));
  /* '@학번' 이름은 로그인한 학생만 쓴다(투표·올리기·측정값) — 토큰이 그 학번과 맞아야 받는다 */
  /* 판별용 값(nickCheck_)으로 본다 — "'@10301"·"＠10301"·앞 공백 같은 우회를 막는다. 저장은 NK.nick */
  var NK = /^(vote|post|measure)$/.test(String(d.action || '')) ? nickIn_(d.nick, d.t) : null;
  if (NK && !NK.ok) return out_({ ok: false, error: '다시 로그인해 주세요' });
  /* 교사 열쇠가 드는 요청은 주소창·방문 기록에 남지 않도록 POST 로만 받는다 */
  /* 선생님 화면 — 모든 반을 한눈에. 교사 열쇠가 맞아야 한다. */
  if (d.action === 'teacher') {
    if (!isTeacher_(d)) return out_({ ok: false, error: '열쇠가 맞지 않습니다' });
    var rs2 = sheet_().getDataRange().getValues();
    var cls_ = {}, cell = {}, units2 = {}, cs = {}, UI = unitInfo_();
    for (var a = 1; a < rs2.length; a++) {
      var v = rs2[a];
      if (String(v[7]).trim()) continue;
      var c = String(v[1]), un = String(v[3]), lb = String(v[4] || ''), nk = String(v[2]), tt = ms_(v[0]);
      if (!c || !un) continue;
      if (!cls_[c]) cls_[c] = { cls: c, nicks: {}, units: {}, last: null };
      cls_[c].nicks[nk] = 1; cls_[c].units[un] = 1;
      if (tt !== null && (cls_[c].last === null || tt > cls_[c].last)) cls_[c].last = tt;
      /* 과목별 — 반마다 그 과목을 올린 학생 수 */
      var sj = (UI.by[un] || {}).subj || '기타', sk = c + '\u0000' + sj;
      if (!cs[sk]) cs[sk] = { cls: c, subj: sj, nicks: {}, units: {}, last: null };
      cs[sk].nicks[nk] = 1; cs[sk].units[un] = 1;
      if (tt !== null && (cs[sk].last === null || tt > cs[sk].last)) cs[sk].last = tt;
      var ck = c + '\u0000' + un;
      if (!cell[ck]) cell[ck] = { cls: c, unit: un, n: 0, last: null };
      cell[ck].n++;
      if (tt !== null && (cell[ck].last === null || tt > cell[ck].last)) cell[ck].last = tt;
      if (lb) units2[un] = lb;
      else if (!units2[un]) units2[un] = un;
    }
    var classes = Object.keys(cls_).map(function (c) {
      return { cls: c, students: Object.keys(cls_[c].nicks).length, units: Object.keys(cls_[c].units).length, last: cls_[c].last };
    });
    classes.sort(function (x, y) { return x.cls < y.cls ? -1 : (x.cls > y.cls ? 1 : 0); });

    /* 최근 활동 — '활동' 시트의 끝에서부터 */
    var lg = logSheet_(), recent = [];
    var lastRow = lg.getLastRow();
    if (lastRow > 1) {
      var from = Math.max(2, lastRow - 59);
      var block = lg.getRange(from, 1, lastRow - from + 1, 7).getValues();
      for (var b = block.length - 1; b >= 0; b--) {
        var g = block[b];
        recent.push({ t: ms_(g[0]), cls: String(g[1]), nick: String(g[2]), unit: String(g[3]), label: String(g[4] || ''), n: g[5], kind: String(g[6] || '') });
      }
    }
    var bySubj = Object.keys(cs).map(function (k4) { var x = cs[k4]; return { cls: x.cls, subj: x.subj, students: Object.keys(x.nicks).length, units: Object.keys(x.units).length, last: x.last }; });
    return out_({ ok: true, classes: classes, cells: Object.keys(cell).map(function (k2) { return cell[k2]; }), units: units2, recent: recent, bySubj: bySubj });
  }

  /* 수업 효과 — 단원 × 반 마다 완료율·첫 추리 정답률·한 번에 맞힌 비율·막힌 장면. 교사 열쇠가 맞아야 한다.
     학생 화면이 올린 results._ev ( g:키=1/0,… | e:이야기=푼/전체@막힌 장면,… | q:한 번에/손댄 | x:처음에 틀린 문항,… ) 를 모은다. */
  if (d.action === 'evidence') {
    if (!isTeacher_(d)) return out_({ ok: false, error: '열쇠가 맞지 않습니다' });
    var ev = sheet_().getDataRange().getValues(), agg = {};
    for (var x = 1; x < ev.length; x++) {
      var q = ev[x];
      if (String(q[7]).trim()) continue;
      var ec = String(q[1]), eu = String(q[3]);
      if (!ec || !eu) continue;
      var rr = {}; try { rr = JSON.parse(q[5] || '{}'); } catch (err2) {}
      var ak = eu + '\u0000' + ec;
      if (!agg[ak]) agg[ak] = { unit: eu, label: String(q[4] || ''), cls: ec, n: 0, withEv: 0, g1: 0, gn: 0, gates: {}, eps: {}, q1: 0, qt: 0, lab: 0, pc: {}, miss: {}, over: {} };
      var A = agg[ak]; A.n++;
      if (/응용 \d+\/\d+ 해결/.test(String(rr.rLab || '')) && !/응용 0\//.test(String(rr.rLab))) A.lab++;
      var s0 = String(rr._ev || '');
      if (!s0) continue;
      A.withEv++;
      s0.split('|').forEach(function (part) {
        var tag = part.slice(0, 2), body = part.slice(2);
        if (!body) return;
        body.split(',').forEach(function (it) {
          if (tag === 'g:') {
            var kv = it.split('='); if (kv.length < 2) return;
            var gg = A.gates[kv[0]] || (A.gates[kv[0]] = { k: kv[0], n: 0, ok: 0 });
            gg.n++; A.gn++; if (kv[1].charAt(0) === '1') { gg.ok++; A.g1++; }
          } else if (tag === 'e:') {
            var m = /^([^=]+)=(\d+)\/(\d+)(?:@(\d+))?$/.exec(it); if (!m) return;
            var ee = A.eps[m[1]] || (A.eps[m[1]] = { k: m[1], tot: +m[3], n: 0, done: 0, stuck: {} });
            ee.n++; if (+m[2] >= +m[3]) ee.done++; else if (m[4]) ee.stuck[m[4]] = (ee.stuck[m[4]] || 0) + 1;
          } else if (tag === 'q:') {
            var qm = /^(\d+)\/(\d+)$/.exec(it); if (qm) { A.q1 += +qm[1]; A.qt += +qm[2]; }
          } else if (tag === 'h:') {
            var hm = /^(\d+)\/(\d+)\/(\d+)$/.exec(it); if (hm) { A.ls = (A.ls || 0) + +hm[1]; A.lt = (A.lt || 0) + +hm[2]; A.hs = (A.hs || 0) + +hm[3]; }
          } else if (tag === 'p:') {
            pcAdd_(A.pc, it);
          } else if (tag === 'x:') {
            if (/^[\w-]{1,8}$/.test(it)) A.miss[it] = (A.miss[it] || 0) + 1;    // 처음에 틀린 문항
          } else if (tag === 'o:') {
            if (/^[\w-]{1,8}$/.test(it)) A.over[it] = (A.over[it] || 0) + 1;    // 확실하다고 했는데 틀린 문항
          }
        });
      });
    }
    var list = Object.keys(agg).map(function (k3) {
      var A = agg[k3];
      A.gates = Object.keys(A.gates).map(function (g2) { return A.gates[g2]; });
      A.eps = Object.keys(A.eps).map(function (e2) { return A.eps[e2]; });
      A.pc = Object.keys(A.pc).sort().map(function (p2) { return A.pc[p2]; });
      return A;
    });
    list.sort(function (a1, b1) { return a1.unit < b1.unit ? -1 : (a1.unit > b1.unit ? 1 : (a1.cls < b1.cls ? -1 : 1)); });
    return out_({ ok: true, rows: list });
  }

  /* 한 반 · 한 단원의 학생별 기록 — 모둠 편성과 '먼저 가 볼 학생'에 쓴다. 교사 열쇠가 맞아야 한다.
     학생 글(한 줄)은 보내지 않는다. 별명·첫 추리(맞음 여부·고른 보기)·이야기 진행·문항·실험실만. */
  if (d.action === 'students') {
    if (!isTeacher_(d)) return out_({ ok: false, error: '열쇠가 맞지 않습니다' });
    var wc = cut_(d.cls, 12), wu = cut_(d.unit, 24), sv = sheet_().getDataRange().getValues(), st = [];
    for (var y = 1; y < sv.length; y++) {
      var w = sv[y];
      if (String(w[7]).trim() || String(w[1]) !== wc || String(w[3]) !== wu) continue;
      var wr = {}; try { wr = JSON.parse(w[5] || '{}'); } catch (err3) {}
      var one = { nick: String(w[2]), t: ms_(w[0]), g: {}, e: {}, q: null, h: null, p: {}, x: [], o: [], r: null };
      String(wr._ev || '').split('|').forEach(function (part) {
        var tag = part.slice(0, 2), body = part.slice(2);
        if (!body) return;
        body.split(',').forEach(function (it) {
          if (tag === 'g:') { var kv = it.split('='); if (kv.length < 2) return; var gv = kv[1].split('~'); one.g[kv[0]] = [+gv[0], gv.length > 1 ? +gv[1] : null]; }
          else if (tag === 'e:') { var m = /^([^=]+)=(\d+)\/(\d+)(?:@(\d+))?$/.exec(it); if (m) one.e[m[1]] = [+m[2], +m[3], m[4] ? +m[4] : 0]; }
          else if (tag === 'q:') { var qm = /^(\d+)\/(\d+)$/.exec(it); if (qm) one.q = [+qm[1], +qm[2]]; }
          else if (tag === 'h:') { var hm = /^(\d+)\/(\d+)\/(\d+)$/.exec(it); if (hm) one.h = [+hm[1], +hm[2], +hm[3]]; }
          else if (tag === 'p:') { var pm = PC_RE.exec(it); if (pm) one.p[pm[1]] = [pm[2], pm[3] == null ? null : +pm[3]]; }
          else if (tag === 'x:') { if (/^[\w-]{1,8}$/.test(it)) one.x.push(it); }
          else if (tag === 'o:') { if (/^[\w-]{1,8}$/.test(it)) one.o.push(it); }
          else if (tag === 'r:') { var rm = /^(\d+)\/(\d+)$/.exec(it); if (rm) one.r = [+rm[1], +rm[2]]; }
        });
      });
      st.push(one);
    }
    return out_({ ok: true, cls: wc, unit: wu, students: st });
  }

  /* 옛 시트의 기록을 옮겨 붙인다 — 교사 열쇠와 confirm:'옮김' 이 있어야 한다. rows: share 줄들, logs: 활동 줄들(첫 칸은 시각 숫자). */
  if (d.action === 'import') {
    if (!isTeacher_(d) || d.confirm !== '옮김') return out_({ ok: false, error: '열쇠 또는 확인이 맞지 않습니다' });
    if (!isAdmin_(d)) return out_({ ok: false, error: ADMIN_ERR });
    ensureTz_();
    var ilk = LockService.getScriptLock(); if (!ilk.tryLock(20000)) return out_({ ok: false, error: '잠시 뒤 다시' });
    try {
      var fix = function (r, n) { var o = []; for (var c = 0; c < n; c++) { var v = r[c]; o.push(c === 0 ? new Date(+v || Date.parse(v) || Date.now()) : (c <= 2 ? txt_ : safe_)(v == null ? '' : v)); } return o; };
      var A1 = (d.rows || []).slice(0, 5000).map(function (r) { return fix(r, 8); });
      var A2 = (d.logs || []).slice(0, 20000).map(function (r) { return fix(r, 7); });
      if (A1.length) { var s1 = sheet_(); s1.getRange(s1.getLastRow() + 1, 1, A1.length, 8).setValues(A1); }
      if (A2.length) { var s2 = logSheet_(); s2.getRange(s2.getLastRow() + 1, 1, A2.length, 7).setValues(A2); }
    } finally { ilk.releaseLock(); }
    return out_({ ok: true, rows: A1.length, logs: A2.length });
  }

  /* 한 반의 자료를 지운다 — 교사 열쇠가 맞고 confirm 을 붙였을 때만.
     시험 자료를 치우거나 지난 학년도 반을 정리할 때 쓴다. 되돌릴 수 없다. */
  if (d.action === 'wipe') {
    if (!isTeacher_(d)) return out_({ ok: false, error: '열쇠가 맞지 않습니다' });
    if (!isAdmin_(d)) return out_({ ok: false, error: ADMIN_ERR });     /* 지우기는 관리 열쇠까지 */
    var wc = cut_(d.cls, 12);
    if (!wc) return out_({ ok: false, error: '지울 반을 적어 주세요' });
    if (cut_(d.confirm, 10) !== '지움') return out_({ ok: false, error: 'confirm=지움 이 필요합니다' });
    var gone = 0;
    var lk = LockService.getScriptLock(); if (!lk.tryLock(20000)) return out_({ ok: false, error: '잠시 뒤 다시 시도해 주세요' });
    try {
      [sheet_(), logSheet_(), measureSheet_(), voteSheet_()].forEach(function (sh) {
        var vs = sh.getDataRange().getValues();
        for (var r = vs.length - 1; r >= 1; r--) {
          if (String(vs[r][1]) === wc) { sh.deleteRow(r + 1); gone++; }
        }
      });
    } finally { lk.releaseLock(); }
    bump_(wc);
    return out_({ ok: true, removed: gone });
  }

  /* 첫 추리 투표 — 처음 고른 보기와 (짝과 이야기한 뒤) 다시 고른 보기의 번호만 받는다. 같은 반·별명·단원·열쇠는 덮어쓴다. */
  if (d.action === 'vote') {
    var vc = cut_(d.cls, 12), vn = NK.nick, vu = cut_(d.unit, 24), vk = cut_(d.key, 12);
    if (!vc || !vn || !vu || !vk) return out_({ ok: false, error: '반·별명·단원이 필요합니다' });
    if (!allowed_(vc)) return out_({ ok: false, error: '등록되지 않은 반 코드입니다' });
    var va = parseInt(d.a, 10), vb = d.b == null || d.b === '' ? '' : parseInt(d.b, 10);
    if (!(va >= 0 && va < 8) || (vb !== '' && !(vb >= 0 && vb < 8))) return out_({ ok: false, error: '보기 번호가 맞지 않습니다' });
    var vrow = [new Date(), txt_(vc), txt_(vn), safe_(vu), safe_(vk), va, vb, ''], vdone = false;
    ensureTz_();
    var vl = LockService.getScriptLock();
    if (!vl.tryLock(20000)) return out_({ ok: false, error: '지금 올리는 친구가 많습니다. 잠시 뒤 다시 눌러 주세요' });
    try {
      var vsh = voteSheet_(), vat = findKeyRow_(vsh, 4, function (k) { return k[0] === vc && String(k[1]) === vn && String(k[2]) === vu && String(k[3]) === vk; });
      if (vat) { vrow[7] = vsh.getRange(vat, 8).getValue(); vsh.getRange(vat, 1, 1, vrow.length).setValues([vrow]); vdone = true; }
      else vsh.appendRow(vrow);
    } finally { vl.releaseLock(); }
    return out_({ ok: true, updated: vdone });
  }

  /* 첫 추리 투표 모아 보기 — 교사 열쇠가 맞아야 한다. 보기마다 처음·다시 인원(별명은 보내지 않는다). */
  if (d.action === 'votes') {
    if (!isTeacher_(d)) return out_({ ok: false, error: '열쇠가 맞지 않습니다' });
    var wc2 = cut_(d.cls, 12), wu2 = cut_(d.unit, 24), gs = {};
    var vs2 = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VOTE), vv = vs2 ? vs2.getDataRange().getValues() : [];
    for (var vj = 1; vj < vv.length; vj++) {
      var q2 = vv[vj];
      if (String(q2[1]) !== wc2 || String(q2[3]) !== wu2 || String(q2[7]).trim()) continue;
      var gk = String(q2[4]), G = gs[gk] || (gs[gk] = { k: gk, n: 0, a: [], b: [], nb: 0, moved: 0, last: null });
      var a1 = +q2[5], b1 = q2[6] === '' ? null : +q2[6];
      G.n++; G.a[a1] = (G.a[a1] || 0) + 1;
      if (b1 !== null) { G.nb++; G.b[b1] = (G.b[b1] || 0) + 1; if (b1 !== a1) G.moved++; }
      var tq = ms_(q2[0]); if (tq !== null && (G.last === null || tq > G.last)) G.last = tq;
    }
    return out_({ ok: true, gates: Object.keys(gs).map(function (k5) { var G2 = gs[k5]; for (var z = 0; z < 8; z++) { G2.a[z] = G2.a[z] || 0; G2.b[z] = G2.b[z] || 0; } return G2; }) });
  }

  /* 우리 반 측정값(선택 활동) — 숫자 1~3개만 받는다. 같은 반·별명·단원·측정은 덮어쓴다. */
  if (d.action === 'measure') {
    var qc = cut_(d.cls, 12), qn = NK.nick, qu = cut_(d.unit, 24), qk = cut_(d.key, 12);
    if (!qc || !qn || !qu || !qk) return out_({ ok: false, error: '반·별명·단원이 필요합니다' });
    if (!allowed_(qc)) return out_({ ok: false, error: '등록되지 않은 반 코드입니다' });
    var qv = (d.v instanceof Array ? d.v : []).slice(0, 3).map(Number).filter(function (x) { return isFinite(x) && Math.abs(x) < 1e7; })
      .map(function (x) { return Math.round(x * 1000) / 1000; });
    if (!qv.length) return out_({ ok: false, error: '측정값이 없습니다' });
    var qg = cut_(d.g, 10).replace(/[<>&"]/g, '');                 // (선택) 잰 자리 같은 무리 이름
    var qrow = [new Date(), txt_(qc), txt_(qn), safe_(qu), safe_(qk), JSON.stringify(qg ? { v: qv, g: qg } : { v: qv }), ''], qa = false;
    ensureTz_();
    var ql = LockService.getScriptLock();
    if (!ql.tryLock(20000)) return out_({ ok: false, error: '지금 올리는 친구가 많습니다. 잠시 뒤 다시 눌러 주세요' });
    try {
      var qsh = measureSheet_(), qat = findKeyRow_(qsh, 4, function (k) { return k[0] === qc && String(k[1]) === qn && String(k[2]) === qu && String(k[3]) === qk; });
      if (qat) { qrow[6] = qsh.getRange(qat, 7).getValue(); qsh.getRange(qat, 1, 1, qrow.length).setValues([qrow]); qa = true; }
      else qsh.appendRow(qrow);
    } finally { ql.releaseLock(); }
    bump_(qc);
    return out_({ ok: true, updated: qa });
  }

  if (d.action !== 'post') return out_({ ok: false, error: '알 수 없는 요청' });
  var cls = cut_(d.cls, 12), nick = NK.nick, unit = cut_(d.unit, 24);
  if (!cls || !nick || !unit) return out_({ ok: false, error: '반·별명·단원이 필요합니다' });
  if (!allowed_(cls)) return out_({ ok: false, error: '등록되지 않은 반 코드입니다' });
  var res = {}, keys = Object.keys(d.results || {}).slice(0, 12);
  keys.forEach(function (k) { res[cut_(k, 8)] = cut_(d.results[k], 300); });
  var label = cut_(d.unitLabel, 60);
  var row = [new Date(), txt_(cls), txt_(nick), safe_(unit), safe_(label), JSON.stringify(res), safe_(cut_(d.line, 300)), ''];
  var again = false;

  ensureTz_();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return out_({ ok: false, error: '지금 올리는 친구가 많습니다. 잠시 뒤 다시 눌러 주세요' });
  try {
    var sh = sheet_(), at = findKeyRow_(sh, 3, function (k) { return k[0] === cls && String(k[1]) === nick && String(k[2]) === unit; });   /* 반·별명·단원 세 칸만 읽는다 */
    if (at) {
      row[7] = sh.getRange(at, 8).getValue();                  // 숨김 표시는 유지
      sh.getRange(at, 1, 1, row.length).setValues([row]);
      again = true;
    } else sh.appendRow(row);
    /* 활동 기록은 덮어쓰지 않고 쌓는다 */
    logSheet_().appendRow([new Date(), txt_(cls), txt_(nick), safe_(unit), safe_(label), keys.filter(function (k) { return k !== '_ev'; }).length, again ? '다시' : '처음']);
  } finally { lock.releaseLock(); }
  bump_(cls);                                                  /* 친구 목록이 바로 새로 보이게(세대를 바꾼다) */
  return out_({ ok: true, updated: again });
}

/** 준비하기에서 만드는 탭 — 빈 시트에서 이 순서로 모두 생긴다(이미 있는 탭은 그대로 둔다). */
var SETUP_TABS = ['설정', '반목록', '바로가기', 'share', '활동', '투표', '측정값', '명단', '기기', '학습', '학습기록', '돌려읽기', '동료평가', '질문'];
/** 빈 시트를 쓸 수 있게 만든다 — 탭·열쇠·설정 칸·반목록 예시. 여러 번 눌러도 적어 둔 값과 기록은 그대로다. */
function setup_() {
  ensureTz_();
  var key = teacherKey_(), adm = adminKey_();
  accSecretRead_();                                        /* 로그인 비밀 열쇠(설정 B3)도 사본마다 새로 */
  var ss = SpreadsheetApp.getActiveSpreadsheet(), conf = ss.getSheetByName(CONF);
  confFields_(conf);
  guide_(conf);                                            /* 설정 탭 16줄부터 '쓰는 법' */
  pinWinWrite_(pinWinRead_(true));                         /* 설정 6줄 'PIN 정하기 열림' 칸 */
  classSheet_();
  sheet_(); logSheet_(); voteSheet_(); measureSheet_();
  rosterSheet_(); deviceSheet_(); learnSheet_(); learnLogSheet_();
  peerSheet_(); rateSheet_(); qSheet_();
  ensureLinks_(true);
  /* 새 스프레드시트에 처음부터 있던 빈 탭(시트1 / Sheet1)은 치운다 */
  try {
    ['시트1', 'Sheet1'].forEach(function (n) { var b = ss.getSheetByName(n); if (b && b.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(b); });
  } catch (e) {}
  try { ss.setActiveSheet(conf); } catch (e) {}
  return { key: key, admin: adm, tabs: SETUP_TABS.filter(function (n) { return !!ss.getSheetByName(n); }) };
}
/** 시트 메뉴 '준비하기' — 권한을 승인하고, 탭을 만들고, 열쇠를 보여 준다. */
function 준비하기() {
  var r = setup_();
  SpreadsheetApp.getUi().alert('준비되었습니다.\n\n' +
    '1) 설정 탭: 학교 이름 · 선생님 이름 · 학생 로그인(예/아니요)을 B열에 적으세요.\n' +
    '2) 반목록 탭: 예시 줄을 지우고 A열에 반 코드, B열에 반 이름을 적으세요.\n' +
    '3) (로그인을 쓰면) 명단 탭 2줄부터 학번 · 이름 · 학년 · 반 · 수업 반을 적으세요.\n' +
    '4) 확장 프로그램 → Apps Script → 배포 → 새 배포 → 웹 앱 (실행: 나, 액세스: 모든 사용자) → 웹 앱 주소(…/exec)를 복사해 사이트의 class-config.js 에 넣으세요.\n' +
    '자세한 순서는 설정 탭 아래쪽 "쓰는 법" 에 있습니다.\n\n' +
    '교사 열쇠: ' + r.key + '\n선생님 화면(반별 활동·학생 기록)에 넣으면 모든 반이 보입니다(브라우저를 닫으면 잊습니다).\n\n' +
    '관리 열쇠: ' + r.admin + '\nPIN 초기화·명단 넣기·반 지우기 때만 한 번씩 넣습니다.\n\n두 열쇠는 설정 탭 B1·B5 에도 있습니다. 남에게 알려 주지 마세요.');
}
/** 시트 메뉴 — 한 반(또는 * = 모든 반)의 'PIN 정하기'를 20분 연다. 선생님 화면(학습 기록 → 명단 · 로그인)에서도 된다. */
function PIN정하기열기() {
  var ui = SpreadsheetApp.getUi(), r = ui.prompt('PIN 정하기 열기', '반 코드를 적으세요(예: 1-3). 모든 반은 * . 20분 동안 이 반이 열린 것으로 표시됩니다.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var c = cut_(r.getResponseText(), 16); if (!c) return;
  var o = pinWinRead_(true); o[c] = Date.now() + 20 * 60e3; pinWinWrite_(o);
  ui.alert(c + ' 반 PIN 정하기를 20분 열었습니다.');
}
/** 시트 메뉴 — 한 학생의 PIN · 잠금을 풀고 그 학생의 로그인을 모두 끊는다(학습 기록은 그대로).
 *  선생님 화면의 'PIN 초기화'(accPinReset)와 같다. 시트 주인만 메뉴를 누를 수 있으므로 열쇠는 묻지 않는다. */
function PIN초기화메뉴() {
  var ui = SpreadsheetApp.getUi(), r = ui.prompt('PIN 초기화', 'PIN 을 잊었거나 잠긴 학생의 학번을 적으세요. 그 학생은 다음 로그인 때 PIN 6자리를 새로 정합니다(학습 기록은 그대로).', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var sid = sid_(r.getResponseText()); if (!sid) { ui.alert('학번을 숫자로 적어 주세요.'); return; }
  var res = accounts_({ action: 'accPinReset', key: teacherKey_(), admin: adminKey_(), sid: sid });
  ui.alert(res.ok ? sid + ' 학생의 PIN 을 초기화했습니다. 다음 로그인 때 새 PIN 을 정합니다.' : (res.error || '초기화하지 못했습니다.'));
}
/** 설정 탭의 '쓰는 법' — 16줄부터 A열에 적는다. 다른 글이 있으면 건드리지 않는다(준비하기를 다시 눌러도 같은 글로 덮어씁). */
var GUIDE_AT_ = 16, GUIDE_TITLE_ = '▼ 쓰는 법 (짧게)';
var GUIDE_ = [
  GUIDE_TITLE_,
  '1) 반목록 탭: A열에 반 코드(예: 1-3, 2-물리A — 12자 안, 띄어쓰기 없이), B열에 반 이름. 예시 줄은 지웁니다. 여기 적힌 반만 학생 기록을 받습니다.',
  '2) 학생 로그인을 쓰려면 위 "학생 로그인" 칸을 예 로, 명단 탭 2줄부터 학번 · 이름 · 학년 · 반 · 수업 반(여러 개면 쉼표)을 적습니다. PIN 칸은 비워 둡니다.',
  '3) 확장 프로그램 › Apps Script › 배포 › 새 배포 › 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 → 배포 → 웹 앱 주소(…/exec)를 사이트의 class-config.js 에 넣습니다.',
  '4) 코드를 고친 뒤에는 새 배포가 아니라 배포 › 배포 관리 › 연필 › 버전: 새 버전 › 배포. 그래야 주소가 그대로입니다.',
  '5) 학생은 처음 로그인 때 명단의 학번 · 이름이 맞으면 PIN 6자리를 정합니다. 수업 시간에 다 함께 처음 로그인하게 하세요.',
  '6) PIN 을 잊었거나 잠기면 메뉴 우리 반 공유 › PIN 초기화 에 학번을 넣습니다(5번 틀리면 10분, 10번째부터 6시간 잠김).',
  '7) 학년 · 학기가 바뀌면 메뉴 우리 반 공유 › 새 학기 정리. 기록은 "보관 날짜" 탭으로 복사되고 원래 탭은 비워집니다. 되돌리는 법은 그 보관 안내 탭에 있습니다.',
  '8) 교사 열쇠(B1) · 관리 열쇠(B5) · 로그인 비밀 열쇠(B3)는 남에게 알려 주지 마세요. 이 시트의 공유는 "제한됨"으로 둡니다. 학생 자료는 이 시트에만 남습니다.'
];
function guide_(sh) {
  var top = String(sh.getRange(GUIDE_AT_, 1).getValue()).trim();
  if (top && top !== GUIDE_TITLE_) return sh;
  sh.getRange(GUIDE_AT_, 1, GUIDE_.length, 1).setValues(GUIDE_.map(function (s) { return [s]; }));
  try { sh.getRange(GUIDE_AT_, 1).setFontWeight('bold'); } catch (e) {}
  return sh;
}
function onOpen() {
  SpreadsheetApp.getUi().createMenu('우리 반 공유').addItem('준비하기 / 교사 열쇠 보기', '준비하기').addItem('바로가기 다시 만들기', '바로가기')
    .addItem('PIN 정하기 열기 (20분)', 'PIN정하기열기').addItem('PIN 초기화 (학생 한 명)', 'PIN초기화메뉴')
    .addItem('생각 점검 표 새로 만들기', '생각점검').addItem('과목별 보기 새로 만들기 (반별 명단 · 과목 탭)', '과목별보기메뉴')
    .addSeparator().addItem('새 학기 정리 (지난 기록 보관 후 비우기)', '새학기정리').addToUi();   /* newterm.gs */
  try { ensureLinks_(false); } catch (e) {}
  try { healCls_(); } catch (e) {}
  try { 과목별보기(true); } catch (e) {}                          /* 열 때마다 반별 명단·과목 탭을 최신으로 */
}
function 바로가기() { ensureLinks_(true); SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('바로가기')); }
/** 설정 탭 '사이트 주소' — https:// 로 시작하는 주소만, 끝에 / 를 붙여 돌려준다. 없거나 이상하면 ''. */
function siteBase_() {
  var b = cut_(confGet_(CONF_SITE), 200);
  if (!/^https:\/\/[^\s"<>]+$/.test(b)) return '';
  return b.replace(/[?#].*$/, '').replace(/\/*$/, '/');
}
/** '바로가기' 탭 — 내 사이트의 허브와 전 과목·전 단원 링크(links.gs 의 LINKS 는 사이트 안 상대 주소).
 *  앞 주소는 설정 탭 '사이트 주소' 칸. 목록·주소가 바뀌었거나 force 이면 다시 쓴다. */
function ensureLinks_(force) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('바로가기'), fresh = !sh;
  var base = siteBase_(), ver = LINKS_VER + '|' + base;
  if (!sh) sh = ss.insertSheet('바로가기', ss.getSheetByName('반목록') ? 2 : 1);
  if (!force && !fresh && String(sh.getRange('H1').getValue()) === ver) return sh;
  sh.clear();
  if (!base) {
    sh.getRange('A1').setValue('바로가기 — 설정 탭의 "사이트 주소" 칸에 내 사이트 주소(예: https://내계정.github.io/science-hub-open/)를 적은 뒤, 메뉴 우리 반 공유 → 바로가기 다시 만들기 를 누르면 모든 과목·단원 링크가 여기에 생깁니다.');
    sh.getRange('H1').setValue(ver).setFontColor('#bbbbbb');
    sh.setColumnWidth(1, 900);
    return sh;
  }
  var head = [['구분', '학년', '과목', '단원', '학생 화면', '교사 미리 보기(모든 장면 열림)']];
  var body = LINKS.map(function (r) {
    var u = base + r[4], q = function (s) { return String(s).replace(/"/g, '""'); };
    return [r[0], r[1], r[2], r[3], '=HYPERLINK("' + q(u) + '","' + q(r[3] && r[0] === '단원' ? '열기' : '열기 ↗') + '")',
            r[0] === '단원' ? '=HYPERLINK("' + q(u + '?open=1') + '","미리 보기")' : ''];
  });
  sh.getRange(1, 1, 1, 6).setValues(head).setFontWeight('bold').setBackground('#e8f0fe');
  sh.getRange(2, 1, body.length, 6).setValues(body);
  sh.getRange('H1').setValue(ver).setFontColor('#bbbbbb');
  sh.setFrozenRows(1);
  [70, 60, 150, 300, 90, 170].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  for (var i = 0; i < LINKS.length; i++) if (LINKS[i][0] !== '단원') sh.getRange(i + 2, 1, 1, 6).setBackground(LINKS[i][0] === '교사' ? '#fff4d6' : '#f3f6fb').setFontWeight('bold');
  return sh;
}

/* =========================================================================
   내 생각 점검(사전·사후 오개념 진단) — 학생 화면 assets/precheck.js 가 올리는 _ev 의 p: 조각
     p:문장=처음>나중,…   처음: 2 맞음·확실, 1 맞음·반반, 0 모름, -1 틀림·반반, -2 틀림·확실, n 답 없음 / 나중: 1 맞음, 0 틀림
   ========================================================================= */
var PC_RE = /^([a-z0-9]+)=(-?\d|n)(?:>(-?\d))?$/;
/** 한 문장의 처음·나중 기록을 더한다. 나중 값은 2·1(맞음)·-1·-2(틀림), 예전 기록의 0 은 틀림으로 본다.
 *  짝(처음·나중 모두 있는 것)으로 사전·사후 정답, 확신 오답(굳은 오개념), 변화 유형을 센다. */
function pcAdd_(store, it) {
  var m = PC_RE.exec(it); if (!m) return;
  var x = store[m[1]] || (store[m[1]] = { k: m[1], n: 0, ok: 0, sure: 0, wrong: 0, sureWrong: 0, unk: 0, an: 0, aok: 0, fix: 0,
                                           pn: 0, pre: 0, post: 0, preSW: 0, postSW: 0, keep: 0, slip: 0, stay: 0 });
  var f = m[2] === 'n' ? null : +m[2], a = m[3] == null ? null : +m[3];
  if (f !== null) {
    x.n++;
    if (f > 0) x.ok++; else if (f < 0) x.wrong++; else x.unk++;
    if (f === -2) x.sureWrong++;
    if (f === 2 || f === -2) x.sure++;
  }
  if (a !== null) {
    x.an++; if (a > 0) x.aok++;
    if (a > 0 && (f === null || f <= 0)) x.fix++;
    if (f !== null) {
      var p0 = f > 0, p1 = a > 0;
      x.pn++; if (p0) x.pre++; if (p1) x.post++;
      if (f === -2) x.preSW++; if (a === -2) x.postSW++;
      if (p0 && p1) x.keep++; else if (p0 && !p1) x.slip++; else if (!p0 && !p1) x.stay++;
    }
  }
}
/** 짝 기록 묶음의 정규화 향상도 g = (사후 정답 − 사전 정답) / (짝 수 − 사전 정답) */
function pcGain_(x) { return x.pn - x.pre > 0 ? Math.round((x.post - x.pre) / (x.pn - x.pre) * 100) / 100 : null; }
/** 단원의 생각 점검 문장 { p1: { s: '문장', a: true }, … } — precheck.gs 의 PC_ITEMS(도구가 만든 파일)에서 읽는다. */
function pcItems_(u) { return (typeof PC_ITEMS !== 'undefined' && PC_ITEMS[u]) || {}; }
function pct_(a, b) { return b ? Math.round(a / b * 100) + '%' : '–'; }
/** '생각 점검' 탭 — 단원 · 반 · 문장마다 처음 생각과 이야기 뒤 생각을 모은 표. 메뉴에서 누를 때마다 새로 쓴다. */
function 생각점검() {
  ensureTz_();
  var rs = sheet_().getDataRange().getValues(), agg = {}, labels = {};
  for (var i = 1; i < rs.length; i++) {
    var q = rs[i];
    if (String(q[7]).trim()) continue;
    var c = String(q[1]), u = String(q[3]); if (!c || !u) continue;
    var rr = {}; try { rr = JSON.parse(q[5] || '{}'); } catch (e) {}
    String(rr._ev || '').split('|').forEach(function (part) {
      if (part.slice(0, 2) !== 'p:' || !part.slice(2)) return;
      var key = u + '\u0000' + c;
      if (!agg[key]) agg[key] = { unit: u, cls: c, pc: {} };
      part.slice(2).split(',').forEach(function (it) { pcAdd_(agg[key].pc, it); });
    });
    if (String(q[4] || '')) labels[u] = String(q[4]);
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('생각 점검');
  if (!sh) sh = ss.insertSheet('생각 점검');
  sh.clear();
  var head = ['단원', '반', '번호', '문장', '정답', '처음에 답한 학생', '처음 맞음', '처음 확신 오답', '잘 모르겠다',
              '두 번 답한 학생', '사전 정답', '사후 정답', '사후 확신 오답', '오개념→바른 개념', '맞았다가 틀림', '남은 오개념', '정규화 향상도 g'];
  var body = [], cache = {}, sum = [];
  Object.keys(agg).sort().forEach(function (key) {
    var A = agg[key], items = cache[A.unit] || (cache[A.unit] = pcItems_(A.unit));
    var T = { pn: 0, pre: 0, post: 0, preSW: 0, postSW: 0, fix: 0, slip: 0, stay: 0 };
    Object.keys(A.pc).sort().forEach(function (k) {
      var x = A.pc[k], it = items[k] || {}, gx = pcGain_(x);
      Object.keys(T).forEach(function (t) { T[t] += x[t] || 0; });
      body.push([labels[A.unit] || A.unit, A.cls, k, it.s || '(문장 목록에 없음)', it.a == null ? '' : (it.a ? '맞다' : '틀리다'), x.n,
        pct_(x.ok, x.n), x.sureWrong + '명 (' + pct_(x.sureWrong, x.n) + ')', x.unk,
        x.pn, pct_(x.pre, x.pn), pct_(x.post, x.pn), x.postSW + '명', x.fix, x.slip, x.stay, gx === null ? '–' : gx]);
    });
    var gT = pcGain_(T);
    sum.push([labels[A.unit] || A.unit, A.cls, T.pn, pct_(T.pre, T.pn), pct_(T.post, T.pn), T.preSW + ' → ' + T.postSW, T.fix, T.slip, T.stay, gT === null ? '–' : gT]);
  });
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8f0fe');
  if (body.length) sh.getRange(2, 1, body.length, head.length).setValues(body.map(function (r) { return r.map(safe_); }));
  else sh.getRange(2, 1).setValue('아직 올라온 생각 점검 기록이 없습니다. 학생이 단원 첫머리의 생각 점검에 답하고 우리 반 탭에서 올리면 여기에 쌓입니다.');
  sh.setFrozenRows(1);
  [200, 100, 45, 380, 55, 80, 70, 100, 70, 80, 70, 70, 85, 95, 60, 75, 85].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.getRange(2, 4, Math.max(1, body.length), 1).setWrap(true);
  /* 아래쪽: 단원 × 반 요약 — 오개념이 바뀌었는지 한 줄로 */
  var top = body.length + 4;
  sh.getRange(top - 1, 1).setValue('단원 × 반 요약 — 처음과 이야기 뒤에 모두 답한 문장만 셉니다. g 0.7 이상 크게 바뀜 · 0.3~0.7 어느 정도 바뀜 · 0~0.3 조금 바뀜 · 0 이하 바뀌지 않음').setFontWeight('bold');
  var sh2 = [['단원', '반', '두 번 답한 응답 수', '사전 정답', '사후 정답', '확신 오답 사전 → 사후', '오개념→바른 개념', '맞았다가 틀림', '남은 오개념', '정규화 향상도 g']];
  sh.getRange(top, 1, 1, sh2[0].length).setValues(sh2).setFontWeight('bold').setBackground('#e6f4ea');
  if (sum.length) sh.getRange(top + 1, 1, sum.length, sh2[0].length).setValues(sum.map(function (r) { return r.map(safe_); }));
  sh.getRange('R1').setValue('만든 시각 ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm')).setFontColor('#999999');
  ss.setActiveSheet(sh);
}


/* =========================================================================
   과목별 보기 — 시트를 열 때와 메뉴 '과목별 보기 새로 만들기'에서 다시 쓴다.
   · '반별 명단' 탭 : 반 · 별명 마다 한 줄 — 어느 과목·몇 단원을 했는지, 처음·마지막 활동, 올린 횟수
   · '과목·○○' 탭 : 과목마다 하나. 위는 반 요약(반마다 학생 수, 단원마다 올린 학생 수),
                     아래는 반별 명단(학생 한 줄 × 단원 한 칸: 이야기 · 문제 · 생각 점검), 칸 색으로 진행 정도
   단원 순서·이름·이야기 수는 precheck.gs 의 UNIT_LIST(도구가 만든 파일)에서 읽는다.
   ========================================================================= */
var VIEW_PREFIX = '과목·';
var COLOR_DONE = '#d9f2e1', COLOR_PART = '#fff4c2', COLOR_TOUCH = '#eef1f5';
function unitInfo_() {
  var by = {}, order = [], subjects = [];
  (typeof UNIT_LIST !== 'undefined' ? UNIT_LIST : []).forEach(function (r, i) {
    by[r[0]] = { id: r[0], subj: r[1], name: r[2], grade: r[3], eps: r[4] || 0, i: i };
    order.push(r[0]);
    if (subjects.indexOf(r[1]) < 0) subjects.push(r[1]);
  });
  return { by: by, order: order, subjects: subjects };
}
/** 한 학생 · 한 단원의 _ev 를 읽어 짧은 요약으로 — 이야기 끝낸 수, 문제 한 번에 맞힘/손댄, 생각 점검 처음→나중 맞힌 수 */
function evSum_(ev, eps) {
  var o = { done: 0, started: 0, q1: 0, qt: 0, pn: 0, pre: 0, post: 0, f: 0, fok: 0 };
  String(ev || '').split('|').forEach(function (part) {
    var tag = part.slice(0, 2), body = part.slice(2);
    if (!body) return;
    body.split(',').forEach(function (it) {
      if (tag === 'e:') { var m = /^([^=]+)=(\d+)\/(\d+)/.exec(it); if (m) { o.started++; if (+m[2] >= +m[3]) o.done++; } }
      else if (tag === 'q:') { var qm = /^(\d+)\/(\d+)$/.exec(it); if (qm) { o.q1 = +qm[1]; o.qt = +qm[2]; } }
      else if (tag === 'p:') {
        var pm = PC_RE.exec(it); if (!pm) return;
        var f = pm[2] === 'n' ? null : +pm[2], a = pm[3] == null ? null : +pm[3];
        if (f !== null) { o.f++; if (f > 0) o.fok++; }
        if (f !== null && a !== null) { o.pn++; if (f > 0) o.pre++; if (a > 0) o.post++; }
      }
    });
  });
  o.eps = eps || o.started;
  var bits = [];
  if (o.eps) bits.push('이야기 ' + o.done + '/' + o.eps);
  if (o.qt) bits.push('문제 ' + o.q1 + '/' + o.qt);
  if (o.pn) bits.push('생각 ' + o.pre + '→' + o.post + '/' + o.pn);
  else if (o.f) bits.push('생각 처음 ' + o.fok + '/' + o.f);
  o.text = bits.join(' · ') || '올림';
  o.color = o.eps && o.done >= o.eps ? COLOR_DONE : (o.done || o.started ? COLOR_PART : COLOR_TOUCH);
  return o;
}
function day_(t) { return t == null ? '' : Utilities.formatDate(new Date(t), 'Asia/Seoul', 'M/d HH:mm'); }
function classOrder_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('반목록'), list = [];
  if (sh && sh.getLastRow()) { heal_(sh); list = sh.getRange(1, 1, sh.getLastRow(), 2).getValues().map(function (r) { return [String(r[0]).trim(), String(r[1] || '')]; }).filter(function (r) { return r[0]; }); }
  if (!list.length) list = CLASSES;
  var pos = {}, names = {};
  list.forEach(function (r, i) { pos[r[0]] = i; names[r[0]] = r[1]; });
  return { cmp: function (a, b) { var x = pos[a] == null ? 1e4 : pos[a], y = pos[b] == null ? 1e4 : pos[b]; return x !== y ? x - y : (a < b ? -1 : (a > b ? 1 : 0)); }, names: names };
}
function nickCmp_(a, b) { return a.localeCompare(b, 'ko', { numeric: true }); }
function freshTab_(name, after) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name, after == null ? ss.getNumSheets() : after);
  var f = sh.getFilter(); if (f) f.remove();
  sh.clear(); sh.setFrozenRows(0); sh.setFrozenColumns(0);
  return sh;
}
/** quiet: 시트를 열 때 저절로 부를 때는 탭을 옮겨 다니지 않는다 */
function 과목별보기(quiet) {
  ensureTz_();
  var U = unitInfo_(), CO = classOrder_();
  var rs = sheet_().getDataRange().getValues();
  var stu = {}, subjCls = {}, unitLabel = {};
  for (var i = 1; i < rs.length; i++) {
    var r = rs[i];
    if (String(r[7]).trim()) continue;
    var c = String(r[1]), nk = String(r[2]), u = String(r[3]); if (!c || !nk || !u) continue;
    var ui = U.by[u], subj = ui ? ui.subj : '기타';
    if (!ui && String(r[4] || '')) unitLabel[u] = String(r[4]);
    var rr = {}; try { rr = JSON.parse(r[5] || '{}'); } catch (e) {}
    var k = c + '\u0000' + nk, t = ms_(r[0]);
    var S = stu[k] || (stu[k] = { cls: c, nick: nk, units: {}, subj: {}, first: null, last: null, posts: 0, done: 0 });
    var sm = evSum_(rr._ev, ui ? ui.eps : 0); sm.t = t;
    S.units[u] = sm; S.subj[subj] = 1;
    if (sm.eps && sm.done >= sm.eps) S.done++;
    if (t !== null && (S.last === null || t > S.last)) S.last = t;
    (subjCls[subj] || (subjCls[subj] = {}))[c] = 1;
  }
  /* 활동 탭 — 올린 횟수와 처음 올린 시각 */
  var lg = logSheet_(), ln = lg.getLastRow();
  if (ln > 1) lg.getRange(2, 1, ln - 1, 3).getValues().forEach(function (g) {
    var S = stu[String(g[1]) + '\u0000' + String(g[2])]; if (!S) return;
    S.posts++; var t = ms_(g[0]); if (t !== null && (S.first === null || t < S.first)) S.first = t;
  });
  var keys = Object.keys(stu).sort(function (a, b) { var A = stu[a], B = stu[b]; return CO.cmp(A.cls, B.cls) || nickCmp_(A.nick, B.nick); });
  var stamp = '만든 시각 ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') + ' · 시트를 열 때마다 새로 씁니다 (메뉴: 우리 반 공유 → 과목별 보기 새로 만들기)';

  /* ---- 반별 명단 ---- */
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var base = ss.getSheetByName('바로가기') ? ss.getSheetByName('바로가기').getIndex() : 0;
  var rl = freshTab_('반별 명단', base);
  var head = ['반', '반 이름', '별명', '과목', '올린 단원 수', '이야기를 다 마친 단원', '처음 올림', '마지막 활동', '올린 횟수'];
  var body = keys.map(function (k) {
    var S = stu[k], subs = U.subjects.filter(function (s) { return S.subj[s]; }).concat(S.subj['기타'] ? ['기타'] : []);
    return [S.cls, CO.names[S.cls] || '', S.nick, subs.join(', '), Object.keys(S.units).length, S.done, day_(S.first), day_(S.last), S.posts];
  });
  rl.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8f0fe');
  if (body.length) {
    rl.getRange(2, 1, body.length, head.length).setNumberFormat('@').setValues(body.map(function (r) { return r.map(function (v) { return typeof v === 'number' ? v : safe_(v); }); }));
    rl.getRange(2, 5, body.length, 2).setNumberFormat('0'); rl.getRange(2, 9, body.length, 1).setNumberFormat('0');
    /* 반이 바뀌는 줄에 옅은 띠 */
    var band = [], on = false, prev = null;
    body.forEach(function (r) { if (r[0] !== prev) { on = !on; prev = r[0]; } band.push(new Array(head.length).fill(on ? '#ffffff' : '#f6f8fb')); });
    rl.getRange(2, 1, body.length, head.length).setBackgrounds(band);
    rl.getRange(1, 1, body.length + 1, head.length).createFilter();
  } else rl.getRange(2, 1).setValue('아직 올린 학생이 없습니다.');
  rl.setFrozenRows(1);
  [60, 210, 100, 220, 85, 130, 90, 90, 70].forEach(function (w, j) { rl.setColumnWidth(j + 1, w); });
  rl.getRange('K1').setValue(stamp).setFontColor('#999999');

  /* ---- 과목·○○ 탭 ---- */
  var made = [];
  U.subjects.concat(subjCls['기타'] ? ['기타'] : []).forEach(function (subj) {
    var name = VIEW_PREFIX + subj, sh = ss.getSheetByName(name);
    if (!subjCls[subj]) { if (sh) { freshTab_(name).getRange(1, 1).setValue(subj + ' — 아직 올린 학생이 없습니다.'); } return; }
    made.push(name);
    sh = freshTab_(name);
    var units = subj === '기타' ? Object.keys(unitLabel) : U.order.filter(function (u) { return U.by[u].subj === subj; });
    var uname = function (u) { return U.by[u] ? U.by[u].name : (unitLabel[u] || u); };
    var classes = Object.keys(subjCls[subj]).sort(CO.cmp);
    var W = 3 + units.length, rows = [], colors = [], bold = [], heads = [];
    var push = function (r, col, b) { while (r.length < W) r.push(''); rows.push(r); colors.push(col || new Array(W).fill('#ffffff')); if (b) bold.push(rows.length); };
    push([subj + ' — 반별 활동', '', stamp], null, true);
    push([]);
    /* 위: 반 요약 */
    push(['반 요약', '학생 수', '다 마친 단원 수 (학생 합계)'].concat(units.map(uname)), new Array(W).fill('#e8f0fe'), true); heads.push(rows.length);
    classes.forEach(function (c) {
      var mine = keys.filter(function (k) { return stu[k].cls === c && stu[k].subj[subj]; });
      var doneCells = 0, cells = units.map(function (u) {
        var n = 0, d = 0; mine.forEach(function (k) { var x = stu[k].units[u]; if (x) { n++; if (x.eps && x.done >= x.eps) d++; } });
        doneCells += d; return n ? n + '명 올림 · ' + d + '명 다 마침' : '';
      });
      push([c + (CO.names[c] ? ' ' + CO.names[c] : ''), mine.length, doneCells].concat(cells));
    });
    push([]);
    push(['칸 읽는 법 — 이야기: 마친 수/전체 · 문제: 한 번에 맞힌 문항/풀어 본 문항 · 생각: 처음 맞힌 수→이야기 뒤 맞힌 수/두 번 답한 문장 수. 초록은 이야기를 다 마침, 노랑은 하는 중, 회색은 올렸지만 이야기 기록이 없음'], null, false);
    /* 아래: 반별 명단 */
    classes.forEach(function (c) {
      push([]);
      var mine = keys.filter(function (k) { return stu[k].cls === c && stu[k].subj[subj]; });
      push([c + (CO.names[c] ? ' ' + CO.names[c] : '') + ' — ' + mine.length + '명', '마지막 활동', '다 마친 단원'].concat(units.map(uname)), new Array(W).fill('#e6f4ea'), true); heads.push(rows.length);
      mine.forEach(function (k) {
        var S = stu[k], last = null, done = 0, col = ['#ffffff', '#ffffff', '#ffffff'];
        var cells = units.map(function (u) {
          var x = S.units[u]; if (!x) { col.push('#ffffff'); return ''; }
          if (x.t !== null && (last === null || x.t > last)) last = x.t;
          if (x.eps && x.done >= x.eps) done++;
          col.push(x.color); return x.text;
        });
        push([S.nick, day_(last), done + '/' + units.length].concat(cells), col);
      });
    });
    var rg = sh.getRange(1, 1, rows.length, W);
    rg.setNumberFormat('@');
    rg.setValues(rows.map(function (r) { return r.map(function (v) { return typeof v === 'number' ? String(v) : safe_(v); }); }));
    rg.setBackgrounds(colors).setVerticalAlignment('middle');
    sh.getRange(3, 4, rows.length - 2, Math.max(1, units.length)).setWrap(true);
    bold.forEach(function (n) { sh.getRange(n, 1, 1, W).setFontWeight('bold'); });
    sh.getRange(1, 1).setFontSize(13);
    sh.getRange(1, 3).setFontColor('#999999');
    sh.setFrozenColumns(1);
    sh.setColumnWidth(1, 190); sh.setColumnWidth(2, 85); sh.setColumnWidth(3, 95);
    for (var j = 0; j < units.length; j++) sh.setColumnWidth(4 + j, 165);
  });
  if (!quiet) {
    ss.setActiveSheet(rl);
    SpreadsheetApp.getActiveSpreadsheet().toast('반별 명단과 과목 탭 ' + made.length + '개를 새로 만들었습니다: ' + (made.join(', ') || '없음'), '과목별 보기', 6);
  }
  return made;
}
function 과목별보기메뉴() { 과목별보기(false); }

/* ════════════════════ links.gs ════════════════════ */
/** '바로가기' 탭 목록 — 배포판(science-hub-open) 사이트 안의 상대 주소.
 *  앞에 붙는 사이트 주소는 시트 '설정' 탭의 '사이트 주소' 칸에서 읽는다(Code.gs 의 ensureLinks_).
 *  주소 끝 '' 은 사이트 첫 화면이다. */
var LINKS_VER = 'open-1';
var LINKS = [["교사","","교사용 허브(전 과목)","",""],
  ["교사","","반별 활동 · 수업 효과 · 모둠 편성","","class/"],
  ["과목","1학년","통합과학1","(단원 목록)","integrated-science-1/"],
  ["단원","1학년","통합과학1","1-1 과학의 기본량","integrated-science-1/1-1/"],
  ["단원","1학년","통합과학1","1-2 과학의 측정과 우리 사회","integrated-science-1/1-2/"],
  ["단원","1학년","통합과학1","2-1 자연의 구성 원소","integrated-science-1/2-1/"],
  ["단원","1학년","통합과학1","2-2 물질의 규칙성과 성질","integrated-science-1/2-2/"],
  ["단원","1학년","통합과학1","3-1 지구시스템","integrated-science-1/3-1/"],
  ["단원","1학년","통합과학1","3-2 역학 시스템","integrated-science-1/3-2/"],
  ["단원","1학년","통합과학1","3-3 생명 시스템","integrated-science-1/3-3/"],
  ["과목","1학년","통합과학2","(단원 목록)","integrated-science-2/"],
  ["단원","1학년","통합과학2","1-1 지구 환경 변화와 생물다양성","integrated-science-2/1-1/"],
  ["단원","1학년","통합과학2","1-2 화학 변화","integrated-science-2/1-2/"],
  ["단원","1학년","통합과학2","2-1 생태계와 환경 변화","integrated-science-2/2-1/"],
  ["단원","1학년","통합과학2","2-2 에너지 전환과 활용","integrated-science-2/2-2/"],
  ["단원","1학년","통합과학2","3-1 과학 기술의 활용","integrated-science-2/3-1/"],
  ["단원","1학년","통합과학2","3-2 과학 기술의 발전과 쟁점","integrated-science-2/3-2/"],
  ["과목","1학년","과학탐구실험1","(단원 목록)","science-inquiry-1/"],
  ["단원","1학년","과학탐구실험1","1-1 과학의 본성과 역사 속의 과학 탐구","science-inquiry-1/1-1/"],
  ["단원","1학년","과학탐구실험1","1-2 과학 탐구의 과정과 절차","science-inquiry-1/1-2/"],
  ["단원","1학년","과학탐구실험1","1-3 과학의 본성과 역사 속의 과학 탐구","science-inquiry-1/1-3/"],
  ["단원","1학년","과학탐구실험1","1-4 과학 탐구의 과정과 절차","science-inquiry-1/1-4/"],
  ["과목","1학년","과학탐구실험2","(단원 목록)","science-inquiry-2/"],
  ["단원","1학년","과학탐구실험2","2-1 생활 속의 과학 탐구","science-inquiry-2/2-1/"],
  ["단원","1학년","과학탐구실험2","2-2 미래 사회와 첨단 과학 탐구","science-inquiry-2/2-2/"],
  ["단원","1학년","과학탐구실험2","2-3 생활 속의 과학 탐구","science-inquiry-2/2-3/"],
  ["단원","1학년","과학탐구실험2","2-4 미래 사회와 첨단 과학 탐구","science-inquiry-2/2-4/"],
  ["과목","2학년","지구과학","(단원 목록)","earth-science-2/"],
  ["단원","2학년","지구과학","1-1 해수의 순환과 대기의 변화","earth-science-2/1-1/"],
  ["단원","2학년","지구과학","1-2 대기와 해양의 상호작용과 기후 변화","earth-science-2/1-2/"],
  ["단원","2학년","지구과학","2-1 지구의 역사","earth-science-2/2-1/"],
  ["단원","2학년","지구과학","2-2 한반도의 암석","earth-science-2/2-2/"],
  ["단원","2학년","지구과학","3-1 태양계 행성의 겉보기 운동","earth-science-2/3-1/"],
  ["단원","2학년","지구과학","3-2 별과 우주의 진화","earth-science-2/3-2/"],
  ["과목","2학년","지구시스템과학1","(단원 목록)","earth-system-1/"],
  ["단원","2학년","지구시스템과학1","1-1 지구의 탄생과 진화","earth-system-1/1-1/"],
  ["단원","2학년","지구시스템과학1","1-2 판 구조 운동과 지구 내부 구조","earth-system-1/1-2/"],
  ["과목","2학년","지구시스템과학2","(단원 목록)","earth-system-2/"],
  ["단원","2학년","지구시스템과학2","2-1 해수의 운동","earth-system-2/2-1/"],
  ["단원","2학년","지구시스템과학2","2-2 강수 과정과 대기의 운동","earth-system-2/2-2/"],
  ["과목","2학년","행성우주과학1","(단원 목록)","planet-space-1/"],
  ["단원","2학년","행성우주과학1","1-1 우주 탐사와 태양 활동","planet-space-1/1-1/"],
  ["단원","2학년","행성우주과학1","1-2 태양계 천체와 외계 행성","planet-space-1/1-2/"],
  ["과목","2학년","행성우주과학2","(단원 목록)","planet-space-2/"],
  ["단원","2학년","행성우주과학2","2-1 태양과 별의 관측","planet-space-2/2-1/"],
  ["단원","2학년","행성우주과학2","2-2 은하와 우주","planet-space-2/2-2/"],
  ["과목","2학년","기후변화와 환경생태","(단원 목록)","climate-change-ecology/"],
  ["단원","2학년","기후변화와 환경생태","1 기후와 환경생태의 특성","climate-change-ecology/1/"],
  ["단원","2학년","기후변화와 환경생태","2 기후위기와 환경생태 변화","climate-change-ecology/2/"],
  ["단원","2학년","기후변화와 환경생태","3 기후위기에 대응하는 우리의 노력","climate-change-ecology/3/"],
  ["과목","2학년","융합과학 탐구","(단원 목록)","convergence-science-inquiry/"],
  ["단원","2학년","융합과학 탐구","1 융합과학 탐구의 이해","convergence-science-inquiry/1/"],
  ["단원","2학년","융합과학 탐구","2 융합과학 탐구의 과정","convergence-science-inquiry/2/"],
  ["단원","2학년","융합과학 탐구","3 융합과학 탐구의 전망","convergence-science-inquiry/3/"],
  ["과목","2학년","과학의 역사와 문화","(단원 목록)","science-history-culture/"],
  ["단원","2학년","과학의 역사와 문화","1 과학과 문명의 탄생과 통합","science-history-culture/1/"],
  ["단원","2학년","과학의 역사와 문화","2 변화하는 과학과 세계","science-history-culture/2/"],
  ["단원","2학년","과학의 역사와 문화","3 과학과 인류의 미래","science-history-culture/3/"]];

/* ════════════════════ precheck.gs ════════════════════ */
/** 내 생각 점검 문장 — _tools/make_precheck_gs.js 가 만든 파일(배포판: UNIT_LIST 6번째 칸을 사이트 안 상대 주소 '<과목 폴더>/<단원>' 으로 바꿈). */
var PC_ITEMS = {
 "is1-1-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "숫자만 맞으면 단위가 조금 달라도 계산 결과에는 큰 문제가 없다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "오늘날 1 m와 1 kg 같은 기본단위는 금속 원기 같은 물건이 아니라 변하지 않는 자연 상수로 정한다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "손톱 크기(10⁻² m)에서 관측 가능한 우주(10²⁶ m)까지 10배씩 넓혀 가려면 수백만 번은 넓혀야 한다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "1 광년은 시간이 아니라 거리의 단위이다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "37,000,000,000,000처럼 0을 모두 적은 값이 3.7×10¹³보다 더 정확한 측정값이다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "3.7×10¹³과 6.7×10²⁴ 가운데 어느 쪽이 큰지는 지수만 보아도 알 수 있다."
  }
 },
 "is1-1-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "같은 측정을 여러 번 되풀이해 평균을 내면 어떤 오차든 줄어든다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "자국이 한곳에 빽빽이 모였지만 과녁 중심에서 벗어난 사격은 정밀도는 높고 정확도는 낮다."
  },
  "p3": {
   "sec": "01",
   "a": false,
   "s": "자로 길이를 잴 때는 숫자를 되도록 많은 자리까지 적을수록 좋다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "금속으로 만든 미터원기는 단단해서 온도가 변해도 길이가 바뀌지 않는다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "GPS 위성의 시계가 100만분의 1초만 틀려도 위치는 수백 m 어긋난다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "만드는 부품이 아무리 작아져도 허용되는 측정 오차는 그대로이다."
  }
 },
 "is1-2-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "햇빛을 프리즘으로 나누면 색이 끊김 없이 이어진 연속 스펙트럼만 나타난다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "우주의 수소와 헬륨은 대부분 빅뱅 직후 몇 분 안에 만들어졌다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "내 몸의 탄소와 산소는 빅뱅 때 만들어졌다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "별은 핵융합으로 철보다 무거운 금과 우라늄까지 계속 만들어 낸다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "우주에서 수소가 가장 많으므로 지각에서도 수소가 가장 많다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "지각에 흔한 규소가 사람의 몸에는 거의 없다."
  }
 },
 "is1-2-2": {
  "p1": {
   "sec": "01",
   "a": true,
   "s": "같은 족 원소들의 화학적 성질이 비슷한 것은 원자가 전자 수가 같기 때문이다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "소금(염화 나트륨)은 이온으로 이루어져 있으므로 고체 상태에서도 전기가 잘 통한다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "설탕이 물에 녹아 있으므로 설탕물에는 전기가 통한다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "감람석·운모·석영은 서로 다른 부품(기본 단위)으로 만들어져서 성질이 다르다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "단백질의 종류가 엄청나게 많은 것은 아미노산이 이어진 순서가 다양하기 때문이다."
  },
  "p6": {
   "sec": "04",
   "a": false,
   "s": "반도체는 금속처럼 온도가 높아질수록 전기가 더 안 통한다."
  }
 },
 "is1-3-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "모래 한 알은 지권의 물질이므로 다른 권역과는 관계가 없다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "지구시스템의 한 권역에서 일어난 변화는 다른 권역에도 영향을 준다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "지구에 들어오는 에너지는 대부분 태양 에너지이므로 화산과 지진도 태양 에너지로 일어난다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "밀물과 썰물은 바람이 바닷물을 밀어서 생긴다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "베게너의 대륙 이동설이 받아들여지지 않은 것은 증거가 하나도 없었기 때문이다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "판의 경계에서 멀리 떨어진 우리나라에서는 지진이 일어나지 않는다."
  }
 },
 "is1-3-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "공기 저항이 없으면 무거운 쇠공이 가벼운 깃털보다 먼저 떨어진다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "같은 높이에서 수평으로 세게 던진 공은 그냥 떨어뜨린 공보다 땅에 늦게 닿는다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "엘리베이터가 빠르게 올라가는 동안에는 속도가 일정해도 체중계 눈금이 커진다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "빠르게 달리는 물체일수록 관성이 크다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "트럭과 승용차가 충돌하면 가벼운 승용차가 더 큰 충격량을 받는다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "에어백은 멈추는 데 걸리는 시간을 늘려 몸이 받는 평균 힘을 줄인다."
  }
 },
 "is1-3-3": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "효소는 반응에 쓰여 없어지므로 계속 새로 넣어 주어야 한다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "효소가 없으면 그 반응은 전혀 일어나지 않는다."
  },
  "p3": {
   "sec": "01",
   "a": true,
   "s": "높은 온도에서 모양이 바뀐(변성된) 효소는 온도를 다시 낮춰도 원래대로 돌아오지 않는다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "다이어트로 빠진 지방은 대부분 땀과 대소변으로 몸 밖에 나간다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "DNA의 염기 한 글자만 바뀌어도 단백질과 몸의 특성이 달라질 수 있다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "전사가 일어날 때는 DNA 전체가 통째로 RNA로 옮겨진다."
  }
 },
 "is2-1-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "박물관의 공룡 뼈 화석은 공룡의 뼈가 원래 성분 그대로 남은 것이다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "중생대 하늘을 날던 익룡도 공룡의 한 종류이다."
  },
  "p3": {
   "sec": "01",
   "a": true,
   "s": "대멸종으로 생물다양성이 크게 줄었지만, 그 뒤 살아남은 생물이 퍼지며 새로운 무리가 번성했다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "가뭄이 들자 핀치 한 마리 한 마리가 단단한 씨를 먹으려고 부리를 키웠다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "같은 품종 하나만 넓게 심으면 관리가 쉬워서 병에도 강하다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "유전적 다양성이 높은 집단은 환경이 갑자기 변해도 살아남는 개체가 있을 가능성이 크다."
  }
 },
 "is2-1-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "철광석은 아주 뜨겁게 달구기만 하면 철이 된다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "어떤 물질이 산화될 때는 반드시 다른 물질이 환원된다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "화학식에 OH가 들어 있는 물질은 모두 염기이다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "산과 염기가 중화될 때 열이 나온다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "냉찜질 팩은 안에서 만들어진 냉기를 내보내 발목을 식힌다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "화학 반응이 일어나면 에너지가 새로 생기거나 사라진다."
  }
 },
 "is2-2-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "양엽과 음엽은 서로 다른 종류의 나무에서만 볼 수 있다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "빛·온도 같은 비생물적 요인은 생물의 생김새에도 영향을 준다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "포식자가 사라지면 먹이 동물이 늘어날 뿐 식물에는 영향이 없다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "생태계는 아무리 크게 망가져도 시간이 지나면 언제나 스스로 원래대로 돌아온다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "온실 효과는 사람이 만든 현상이므로 없을수록 지구에 좋다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "사람이 내보낸 온실 기체가 온실 효과를 강화해 지구 평균 기온을 올린다."
  }
 },
 "is2-2-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "태양은 거대한 불덩이처럼 연료를 태워(연소해) 빛을 낸다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "석탄과 석유에 저장된 에너지도 거슬러 올라가면 태양에서 온 것이다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "센 자석을 코일 옆에 가만히 두기만 해도 코일에 전류가 계속 흐른다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "화력·원자력 발전은 열원만 다를 뿐 모두 물을 끓인 증기로 터빈을 돌린다."
  },
  "p5": {
   "sec": "02",
   "a": false,
   "s": "지구의 자연적인 온실 효과에 가장 크게 기여하는 기체는 이산화 탄소이다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "전구에 들어간 에너지 가운데 빛이 되지 못한 에너지는 사라진다."
  }
 },
 "is2-3-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "병을 일으키는 세균을 직접 보지 못하면 감염병이 어디서 퍼지는지 알아낼 수 없다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "콜레라는 오염된 물을 통해 퍼질 수 있다."
  },
  "p3": {
   "sec": "01",
   "a": false,
   "s": "감염병 검사 결과가 양성이면 그 사람은 반드시 감염된 것이다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "데이터를 아주 많이 모으면 어떤 편향이든 저절로 사라진다."
  },
  "p5": {
   "sec": "02",
   "a": true,
   "s": "특정 기술을 쓰는 사람만 조사하면 사회 전체의 생각과 다른 결과가 나올 수 있다."
  }
 },
 "is2-3-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "인공지능은 학습하지 않은 상황에서도 늘 정확하게 판단한다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "학습 데이터가 한쪽으로 치우치면 인공지능의 판단도 치우친다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "과학 기술과 관련된 사회적 쟁점은 과학적 사실만 확인하면 결론이 저절로 정해진다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "연구 자료를 조작하지 않는 것은 사회가 과학을 믿고 토론하기 위한 바탕이다."
  }
 },
 "eshs-1-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "북반구에서 바람이 꾸준히 불면 표층 바닷물 전체도 바람과 같은 방향으로 흘러간다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "수온약층은 위아래 바닷물이 섞이는 것을 막는 덮개 구실을 한다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "바닷물은 컨베이어 벨트처럼 어디서나 같은 빠르기로 지구를 돈다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "바닷물이 얼면 남은 바닷물은 더 싱거워진다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "일기도에서 등압선 간격이 좁을수록 바람이 약하다."
  },
  "p6": {
   "sec": "04",
   "a": false,
   "s": "태풍은 진행 방향의 왼쪽과 오른쪽에서 바람의 세기가 같다."
  }
 },
 "eshs-1-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "바닷물이 따뜻해지면 플랑크톤과 물고기가 늘어 어획량이 많아진다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "엘니뇨는 무역풍이 약해질 때 나타난다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "공기 중의 에어로졸은 언제나 지구를 식힌다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "최근 100년의 기온 상승은 태양 활동과 화산 같은 자연적 요인만으로 설명된다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "기온 상승은 해마다의 배출량보다 지금까지 배출한 양을 모두 더한 누적 배출량에 거의 비례한다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "온실 기체 배출을 줄이기만 하면 방조제 같은 적응 대책은 필요 없다."
  }
 },
 "eshs-2-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "지층은 언제나 아래층이 먼저 쌓인 것이다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "다른 암석을 가로질러 자른 암맥은 잘린 암석보다 나중에 생겼다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "탄소-14를 쓰면 공룡 화석의 나이도 잴 수 있다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "온도나 압력이 높아지면 방사성 원소의 반감기가 짧아진다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "지구 역사상 가장 큰 대멸종은 공룡이 사라진 백악기 말 대멸종이다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "좋은 표준 화석은 오랜 기간 좁은 지역에서 살았던 생물의 화석이다."
  }
 },
 "eshs-2-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "섭입대에서는 두 판이 비벼지며 생긴 마찰열로 암석이 녹아 마그마가 생긴다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "성분이 같은 마그마라도 식은 깊이에 따라 화강암이 되기도 하고 유문암이 되기도 한다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "편마암의 줄무늬는 퇴적물이 층층이 쌓여서 생긴 것이다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "변성암은 암석이 녹았다가 다시 굳어서 만들어진다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "결정이 눈에 보이지 않을 만큼 작은 암석은 모두 지표로 흘러나온 화산암이다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "지질공원은 지질 유산을 보전하면서 교육과 관광에 활용하는 곳이다."
  }
 },
 "eshs-3-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "남쪽 하늘을 바라볼 때 오른쪽이 동쪽이다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "화성이 역행하는 동안 화성은 실제로 궤도를 거꾸로 돈다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "금성은 아주 밝아서 한밤중 남쪽 하늘에서도 볼 수 있다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "갈릴레이가 본 보름달에 가까운 금성의 모양은 지구 중심설(천동설)로는 설명할 수 없다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "삭은 한 달에 한 번 오므로 일식도 한 달에 한 번 일어난다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "같은 일식이라도 달이 지구에서 멀리 있으면 태양 가장자리가 고리처럼 남는 금환 일식이 된다."
  }
 },
 "eshs-3-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "별의 흡수선이 진한 것은 그 원소가 별에 특히 많이 들어 있기 때문이다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "별은 뜨거운 성운에서 잘 태어난다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "무거운 별일수록 연료가 많아 더 오래 산다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "허블의 소리굽쇠 분류는 은하가 타원 은하에서 나선 은하로 진화하는 순서를 나타낸다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "모든 은하가 우리에게서 멀어지므로 우리은하가 우주의 중심이다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "우주 배경 복사는 우주가 팽창하며 파장이 늘어나 지금은 약 2.7 K의 복사로 관측된다."
  }
 },
 "esys-1-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "금성이 지구보다 뜨거운 것은 태양에 더 가까워 햇빛을 더 많이 받기 때문일 뿐이다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "지구는 처음 생길 때부터 지금처럼 핵·맨틀·지각으로 나뉘어 있었다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "남세균이 광합성으로 만든 산소는 곧바로 대기에 쌓였다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "생물은 대기에 오존층이 생긴 뒤에야 육지로 올라올 수 있었다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "지구가 더워지면 암석의 풍화가 빨라져 대기의 이산화 탄소가 줄어들고, 그러면 다시 식는 쪽으로 움직인다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "지구 전체가 얼음으로 덮이면 햇빛을 거의 다 반사하므로 다시는 녹을 수 없다."
  }
 },
 "esys-1-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "대륙은 바다 밑바닥(해양 지각)을 헤치고 밀어 나아가며 움직인다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "해령에서 멀어질수록 해양 지각의 나이가 많다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "화산은 판과 판이 만나는 경계에서만 생긴다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "화산이 완만한지 가파른지는 주로 그 화산이 얼마나 오래되었는지로 정해진다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "지구 중심으로 갈수록 뜨거우므로 지구의 가장 안쪽(내핵)은 녹은 액체이다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "지진의 S파가 지나가지 못하는 층이 있다면, 그 층은 액체일 가능성이 크다."
  }
 },
 "esys-2-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "북반구 바다에서 바람이 북쪽으로 계속 불면, 표층 바닷물 전체도 북쪽으로 흘러간다."
  },
  "p2": {
   "sec": "02",
   "a": true,
   "s": "바람 한 점 없는 해변에도 큰 파도가 밀려올 수 있다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "파도가 칠 때 바닷물은 파도와 함께 해안 쪽으로 계속 실려 온다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "지진 해일은 먼바다에서도 이미 높이가 수십 m 인 거대한 파도이다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "태양이 달보다 훨씬 무거우므로, 밀물과 썰물을 일으키는 힘(기조력)은 태양이 더 크다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "밀물과 썰물은 대개 하루에 두 번씩 오고, 그 시각은 날마다 조금씩 늦어진다."
  }
 },
 "esys-2-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "대기는 햇빛과 지구가 내보내는 적외선을 똑같이 잘 통과시킨다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "대기의 온실 효과가 없다면 지구는 지금보다 훨씬 추웠을 것이다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "공기가 산을 넘어 원래 높이로 내려오면 처음과 같은 기온으로 돌아온다."
  },
  "p4": {
   "sec": "03",
   "a": true,
   "s": "공기에도 무게가 있어, 어떤 높이의 기압은 그 위에 쌓인 공기 기둥이 단위 면적을 누르는 무게와 같다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "높이 올라갈수록 기압은 같은 높이마다 같은 양씩 일정하게 줄어든다."
  },
  "p6": {
   "sec": "04",
   "a": false,
   "s": "상공의 바람은 기압이 높은 곳에서 낮은 곳으로 곧장 분다."
  }
 },
 "psp-1-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "화성 로버는 지구에서 조이스틱으로 실시간 조종한다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "전파는 빛의 속력으로 가지만 화성까지 가는 데 몇 분에서 20분 넘게 걸린다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "태양에서 큰 폭발이 일어나면 X선·고에너지 입자·코로나 질량 방출이 모두 같은 순간에 지구에 닿는다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "태양과 지구 사이 L1 지점의 감시 위성은 태양 폭풍이 지구에 닿기 전에 미리 알려 줄 수 있다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "지구로 다가오는 소행성의 궤도를 사람이 바꿀 방법은 없다."
  },
  "p6": {
   "sec": "03",
   "a": false,
   "s": "소행성의 궤도를 바꿀 때는 얼마나 일찍 미는지보다 얼마나 세게 미는지가 훨씬 중요하다."
  }
 },
 "psp-1-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "행성은 태양을 중심으로 완전한 원을 그리며 돈다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "행성은 태양에 가까울 때 더 빠르게 움직인다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "명왕성이 행성에서 빠진 가장 큰 까닭은 크기가 너무 작아서이다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "혜성의 꼬리는 언제나 혜성이 나아가는 방향의 뒤쪽으로 뻗는다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "생명 가능 지대 안에 있는 행성에는 생명체가 있다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "외계 행성은 대개 직접 보이지 않아, 별의 흔들림이나 밝기 변화로 찾아낸다."
  }
 },
 "psp-2-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "태양의 흑점은 태양 앞을 지나가는 작은 천체의 그림자이다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "태양은 단단한 공처럼 적도와 극 부근이 같은 빠르기로 자전한다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "연주 시차를 쓰면 아무리 먼 별의 거리도 잴 수 있다."
  },
  "p4": {
   "sec": "03",
   "a": true,
   "s": "쌍성의 궤도 크기와 공전 주기로 별의 질량을 직접 구할 수 있다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "변광성은 모두 같은 까닭으로 밝기가 변한다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "Ia형 초신성은 최대 밝기가 거의 일정해 먼 은하까지의 거리를 재는 데 쓴다."
  }
 },
 "psp-2-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "태양계는 우리은하의 중심 근처에 있다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "별과 별 사이의 공간은 완전히 비어 있다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "성간 티끌을 지나온 별빛은 원래보다 파랗게 보인다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "은하의 바깥쪽 별들은 태양계의 바깥 행성처럼 중심에서 멀수록 느리게 돈다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "은하들은 우주에 고르게 흩어져 있다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "은하의 스펙트럼에서 적색 편이를 재면 그 은하까지의 거리를 알 수 있다."
  }
 },
 "cce-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "위도가 비슷한 곳은 기후도 비슷하다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "올겨울이 유난히 추웠다면 지구 온난화는 사실이 아니다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "북극 바다의 얼음이 녹으면 햇빛을 더 많이 반사해 온난화가 느려진다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "어떤 결과가 처음 원인을 다시 키우는 것을 양의 되먹임이라고 한다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "기온이 오르면 생물이 살 수 있는 경계(서식 한계선)는 남쪽으로 내려간다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "높은 산 위에 사는 생물은 기온이 오를 때 옮겨 갈 곳이 없어 특히 위험하다."
  }
 },
 "cce-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "북극 바다에 떠 있는 얼음이 모두 녹으면 해수면이 크게 올라간다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "바닷물이 데워져 부피가 늘어나는 것도 해수면을 올린다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "지구가 더워지는데 강한 한파가 오는 것은 온난화와 아무 관계가 없다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "더위 때문에 앵무새 한 마리 한 마리가 스스로 부리를 키웠고, 그것이 자손에게 전해졌다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "겨울이 따뜻하면 꿀벌은 언제나 더 안전하게 겨울을 난다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "녹조는 수온 상승과 질소·인 같은 영양염 유입이 겹칠 때 심해진다."
  }
 },
 "cce-3": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "하얗게 변한(백화된) 산호는 그 즉시 모두 죽는다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "수온이 평소보다 1 ℃ 쯤 높은 정도로는 산호가 하얗게 변하지 않는다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "한 해 강수량이 그대로라면 가뭄과 홍수가 함께 늘어날 수는 없다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "탄소중립은 이산화 탄소를 전혀 내보내지 않는 것이다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "수소는 만드는 방법에 따라 이산화 탄소를 많이 내보낼 수도 있다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "배출 감축을 늦게 시작할수록 해마다 줄여야 하는 비율은 더 커진다."
  }
 },
 "cvg-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "DNA 이중 나선 구조는 생물학 지식만으로 밝혀졌다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "예술 창작과 과학 탐구는 공통점이 전혀 없다."
  },
  "p3": {
   "sec": "02",
   "a": true,
   "s": "설문 대상을 한 연령대에만 치우치게 고르면 마을 전체의 생각과 다른 결과가 나온다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "출산 수가 서로 다른 두 병동은 사망자 수만 비교해도 어느 쪽이 더 위험한지 알 수 있다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "측정 횟수를 늘리면 평균이 참값에서 벗어나는 정도(표준 오차)가 줄어든다."
  },
  "p6": {
   "sec": "04",
   "a": false,
   "s": "1초에 10번 흔들리는 진동은 센서로 1초에 10번만 재면 충분히 기록할 수 있다."
  }
 },
 "cvg-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "두 모형을 비교할 때는 여러 조건을 한꺼번에 바꿔야 차이가 잘 드러난다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "측정 자료에서 튀는 값을 걸러 낼 때는 평균보다 중앙값을 기준으로 삼는 것이 낫다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "어떤 자료든 같은 종류의 그래프로 그려도 전하려는 내용은 똑같이 잘 전달된다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "두 장소에서 잰 평균값이 다르면 측정 횟수와 상관없이 차이가 있다고 결론 내릴 수 있다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "측정 범위 밖을 예측할 때도 측정한 점들을 이은 직선을 그대로 늘이면 믿을 만하다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "결론은 새로운 측정과 다른 사람의 재현으로 확인될 때 더 믿을 만해진다."
  }
 },
 "cvg-3": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "미래 기술이 언제 나올지는 상상일 뿐이라 근거를 가지고 예측할 수 없다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "수소 연료 전지 차는 물만 내보내므로 수소를 어떻게 만들든 탄소 배출이 전혀 없다."
  },
  "p3": {
   "sec": "03",
   "a": false,
   "s": "실험을 여러 번 한 뒤 가장 잘 나온 결과만 보고하는 것은 거짓말이 아니므로 괜찮다."
  },
  "p4": {
   "sec": "03",
   "a": true,
   "s": "전기차는 배터리를 만들 때 이산화 탄소를 더 내보내므로 일정 거리 이상 달려야 휘발유차보다 이득이 된다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "과학 지식이 없는 시민이 모은 자료는 연구에 쓸 수 없다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "시민 조사에 참여자가 늘수록 같은 곳을 겹쳐 조사하는 일도 늘어난다."
  }
 },
 "shc-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "고대 문명의 과학은 생활과 관계없는 호기심에서만 시작되었다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "고대 사람들은 모두 땅이 평평하다고 믿었다."
  },
  "p3": {
   "sec": "02",
   "a": true,
   "s": "에라토스테네스는 막대 그림자의 각도와 두 도시 사이의 거리로 지구 둘레를 계산했다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "중세는 종교 때문에 어디에서나 과학이 멈춘 암흑시대였다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "케플러는 원 궤도에 대한 믿음 때문에 관측과 8분 어긋나는 차이를 무시했다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "과학자의 신념은 새 이론의 길잡이가 되기도 하고 걸림돌이 되기도 한다."
  }
 },
 "shc-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "1919년 한 번의 일식 관측으로 일반 상대성 이론은 완전히 증명되어 논쟁이 바로 끝났다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "휴대 전화 지도(GPS)는 상대성 이론으로 위성 시계를 보정해야 정확하다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "점묘화에서 파랑 점과 노랑 점을 나란히 찍으면 멀리서 보면 물감을 섞은 것처럼 선명한 초록으로 보인다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "1854년 런던 사람들은 콜레라가 물로 퍼진다는 것을 이미 알고 있었다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "잘 퍼지는 감염병일수록 유행을 멈추는 데 필요한 면역 비율이 높다."
  },
  "p6": {
   "sec": "04",
   "a": false,
   "s": "항생제는 증상이 나아지면 처방받은 기간보다 일찍 끊어도 괜찮다."
  }
 },
 "shc-3": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "과학에서 ‘양자 도약’은 엄청나게 큰 변화를 뜻한다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "광고에 과학 용어가 쓰였다고 그 제품의 효과가 과학적으로 검증된 것은 아니다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "같은 높이의 ‘라’ 음은 어떤 악기로 연주해도 똑같이 들린다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "가상현실 멀미는 화면이 너무 밝아서 생긴다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "과학적 사실만 정확히 알면 과학기술과 관련된 사회 문제의 결론은 하나로 정해진다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "비슷한 의견을 가진 사람들끼리만 토론하면 의견이 더 극단으로 치우칠 수 있다."
  }
 },
 "gt1-1-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "유명한 연구소가 발표한 결과는 다른 과학자의 검증 없이 사실로 받아들여도 된다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "과학 지식은 실험으로 한 번 확인되면 앞으로 절대 바뀌지 않는다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "갈릴레이가 관측한 금성의 모양 변화는 지구 중심의 우주(천동설)를 뒷받침했다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "기존 이론으로 설명할 수 없는 증거가 쌓이면 세계를 보는 틀 자체가 바뀌기도 한다."
  }
 },
 "gt1-1-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "여러 번 관찰해서 얻은 규칙은 관찰하지 않은 상황에서도 반드시 맞는다."
  },
  "p2": {
   "sec": "02",
   "a": true,
   "s": "가설을 시험할 때는 바꾸려는 조건 하나만 다르게 하고 나머지는 같게 해야 한다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "손 씻기를 시작한 뒤 사망률이 줄었다면, 같은 시기의 다른 조건(계절 등)은 따져 볼 필요가 없다."
  },
  "p4": {
   "sec": "03",
   "a": false,
   "s": "막대그래프의 세로축을 0이 아닌 값에서 시작해도 차이는 정직하게 보인다."
  },
  "p5": {
   "sec": "03",
   "a": true,
   "s": "전체 가운데 각 부분이 차지하는 비율을 보여 줄 때는 원그래프가 알맞다."
  }
 },
 "gt1-1-3": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "갈릴레이가 피사의 사탑에서 두 공을 떨어뜨려 낙하 법칙을 증명했다는 것은 확실한 역사적 사실이다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "공기 저항이 없으면 무거운 물체가 가벼운 물체보다 먼저 떨어진다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "빗물을 받는 그릇은 모양이 어떻든 고인 물의 깊이가 같다."
  },
  "p4": {
   "sec": "02",
   "a": true,
   "s": "오늘날 1 m는 빛이 진공에서 정해진 시간 동안 가는 거리로 정의한다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "멘델레예프의 주기율표가 널리 받아들여진 것은 그가 가장 먼저 표를 만들었기 때문이다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "서로 모르는 과학자들이 비슷한 때 같은 발견을 하는 일은 과학사에서 드물지 않다."
  }
 },
 "gt1-1-4": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "백조목 플라스크의 고기즙이 상하지 않은 것은 공기가 들어가지 못했기 때문이다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "프리즘이 흰빛에 색을 입혀 무지개 색을 만든다."
  },
  "p3": {
   "sec": "03",
   "a": false,
   "s": "기온이 내려간 몇 년만 골라 보아도 기후가 어떻게 변하는지 판단할 수 있다."
  },
  "p4": {
   "sec": "03",
   "a": true,
   "s": "기후 변화는 한 해의 날씨가 아니라 수십 년의 평균적인 경향으로 판단한다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "추출물의 효과를 보려면 추출물을 적신 디스크만 두면 되고, 용매만 적신 비교 디스크는 필요 없다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "숨을 불어넣으면 BTB 용액이 노랗게 변하는 것은 이산화 탄소가 물에 녹아 산성이 되기 때문이다."
  }
 },
 "gt2-2-1": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "소리에 소리를 더하면 언제나 더 커진다."
  },
  "p2": {
   "sec": "01",
   "a": true,
   "s": "노이즈 캔슬링 헤드폰은 낮은 엔진 소리를 높은 말소리보다 잘 지운다."
  },
  "p3": {
   "sec": "02",
   "a": false,
   "s": "차가운 바깥 공기를 들여와 데워도 수증기 양이 그대로이므로 상대 습도도 그대로이다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "교실 가습기는 오래 틀어 둘수록 좋다."
  },
  "p5": {
   "sec": "02",
   "a": true,
   "s": "‘건조하다’는 느낌을 습도처럼 측정한 값으로 바꾸면 해결책의 효과를 비교할 수 있다."
  }
 },
 "gt2-2-2": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "인공지능은 사람이 규칙을 하나하나 입력해 주어야만 고양이를 알아볼 수 있다."
  },
  "p2": {
   "sec": "01",
   "a": false,
   "s": "학습 사진을 10배씩 늘리면 정답률도 늘 같은 폭으로 계속 오른다."
  },
  "p3": {
   "sec": "01",
   "a": true,
   "s": "학습 데이터가 한쪽으로 치우치면 인공지능은 특정 대상을 자주 잘못 판단한다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "센서가 보여 주는 숫자는 어느 흙에서나 같은 수분을 뜻하므로 보정할 필요가 없다."
  },
  "p5": {
   "sec": "02",
   "a": true,
   "s": "펌프를 켜는 기준과 끄는 기준을 따로 두면 펌프가 짧은 시간에 수없이 켜졌다 꺼지는 것을 막을 수 있다."
  }
 },
 "gt2-2-3": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "얼음은 반드시 물로 녹은 다음에야 수증기가 될 수 있다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "자이로드롭이 떨어지는 동안 몸은 평소보다 훨씬 무겁게 눌린다."
  },
  "p3": {
   "sec": "03",
   "a": false,
   "s": "지진이 나면 높은 건물일수록 언제나 더 크게 흔들린다."
  },
  "p4": {
   "sec": "03",
   "a": true,
   "s": "내진 설계를 한 건물은 기둥과 벽을 튼튼하게 하는 것을 기본으로 한다."
  },
  "p5": {
   "sec": "04",
   "a": false,
   "s": "유명한 사람이 추천한 주장이라면 과학적인 주장이다."
  },
  "p6": {
   "sec": "04",
   "a": true,
   "s": "외래종은 천적이 거의 없어 빠르게 늘어나 토종 생물을 위협할 수 있다."
  }
 },
 "gt2-2-4": {
  "p1": {
   "sec": "01",
   "a": false,
   "s": "마이크로컨트롤러는 센서가 고장 나 틀린 값을 보내면 스스로 알아채고 바로잡는다."
  },
  "p2": {
   "sec": "02",
   "a": false,
   "s": "시험 자료 가운데 이상하게 나온 값은 아무 기록 없이 지워도 된다."
  },
  "p3": {
   "sec": "02",
   "a": true,
   "s": "인터넷에서 가져온 코드를 쓸 때는 출처와 사용 조건을 밝혀야 한다."
  },
  "p4": {
   "sec": "02",
   "a": false,
   "s": "창문을 닫은 교실의 이산화 탄소 농도는 수업 내내 거의 변하지 않는다."
  },
  "p5": {
   "sec": "03",
   "a": false,
   "s": "우주 개발은 비용이 크므로 어떤 관점에서 보아도 가치가 없다."
  },
  "p6": {
   "sec": "03",
   "a": true,
   "s": "로켓 1단을 회수해 다시 쓰면 발사 비용을 크게 줄일 수 있다."
  }
 }
};
/** 단원 목록 [단원 코드, 과목, 단원 이름, 학년, 이야기 수, 주소 경로] — 시트의 과목별 보기가 단원 순서·이름을 여기서 읽는다. */
var UNIT_LIST = [["is1-1-1","통합과학1","1-1 과학의 기본량","1학년",3,"integrated-science-1/1-1"],
 ["is1-1-2","통합과학1","1-2 과학의 측정과 우리 사회","1학년",3,"integrated-science-1/1-2"],
 ["is1-2-1","통합과학1","2-1 자연의 구성 원소","1학년",3,"integrated-science-1/2-1"],
 ["is1-2-2","통합과학1","2-2 물질의 규칙성과 성질","1학년",4,"integrated-science-1/2-2"],
 ["is1-3-1","통합과학1","3-1 지구시스템","1학년",3,"integrated-science-1/3-1"],
 ["is1-3-2","통합과학1","3-2 역학 시스템","1학년",3,"integrated-science-1/3-2"],
 ["is1-3-3","통합과학1","3-3 생명 시스템","1학년",3,"integrated-science-1/3-3"],
 ["is2-1-1","통합과학2","1-1 지구 환경 변화와 생물다양성","1학년",3,"integrated-science-2/1-1"],
 ["is2-1-2","통합과학2","1-2 화학 변화","1학년",3,"integrated-science-2/1-2"],
 ["is2-2-1","통합과학2","2-1 생태계와 환경 변화","1학년",3,"integrated-science-2/2-1"],
 ["is2-2-2","통합과학2","2-2 에너지 전환과 활용","1학년",3,"integrated-science-2/2-2"],
 ["is2-3-1","통합과학2","3-1 과학 기술의 활용","1학년",2,"integrated-science-2/3-1"],
 ["is2-3-2","통합과학2","3-2 과학 기술의 발전과 쟁점","1학년",2,"integrated-science-2/3-2"],
 ["eshs-1-1","지구과학","1-1 해수의 순환과 대기의 변화","2학년",4,"earth-science-2/1-1"],
 ["eshs-1-2","지구과학","1-2 대기와 해양의 상호작용과 기후 변화","2학년",3,"earth-science-2/1-2"],
 ["eshs-2-1","지구과학","2-1 지구의 역사","2학년",3,"earth-science-2/2-1"],
 ["eshs-2-2","지구과학","2-2 한반도의 암석","2학년",3,"earth-science-2/2-2"],
 ["eshs-3-1","지구과학","3-1 태양계 행성의 겉보기 운동","2학년",3,"earth-science-2/3-1"],
 ["eshs-3-2","지구과학","3-2 별과 우주의 진화","2학년",4,"earth-science-2/3-2"],
 ["esys-1-1","지구시스템과학1","1-1 지구의 탄생과 진화","2학년",3,"earth-system-1/1-1"],
 ["esys-1-2","지구시스템과학1","1-2 판 구조 운동과 지구 내부 구조","2학년",4,"earth-system-1/1-2"],
 ["esys-2-1","지구시스템과학2","2-1 해수의 운동","2학년",4,"earth-system-2/2-1"],
 ["esys-2-2","지구시스템과학2","2-2 강수 과정과 대기의 운동","2학년",4,"earth-system-2/2-2"],
 ["psp-1-1","행성우주과학1","1-1 우주 탐사와 태양 활동","2학년",3,"planet-space-1/1-1"],
 ["psp-1-2","행성우주과학1","1-2 태양계 천체와 외계 행성","2학년",3,"planet-space-1/1-2"],
 ["psp-2-1","행성우주과학2","2-1 태양과 별의 관측","2학년",4,"planet-space-2/2-1"],
 ["psp-2-2","행성우주과학2","2-2 은하와 우주","2학년",4,"planet-space-2/2-2"],
 ["cce-1","기후변화와 환경생태","1 기후와 환경생태의 특성","2학년",3,"climate-change-ecology/1"],
 ["cce-2","기후변화와 환경생태","2 기후위기와 환경생태 변화","2학년",4,"climate-change-ecology/2"],
 ["cce-3","기후변화와 환경생태","3 기후위기에 대응하는 우리의 노력","2학년",4,"climate-change-ecology/3"],
 ["cvg-1","융합과학 탐구","1 융합과학 탐구의 이해","2학년",4,"convergence-science-inquiry/1"],
 ["cvg-2","융합과학 탐구","2 융합과학 탐구의 과정","2학년",4,"convergence-science-inquiry/2"],
 ["cvg-3","융합과학 탐구","3 융합과학 탐구의 전망","2학년",4,"convergence-science-inquiry/3"],
 ["shc-1","과학의 역사와 문화","1 과학과 문명의 탄생과 통합","2학년",4,"science-history-culture/1"],
 ["shc-2","과학의 역사와 문화","2 변화하는 과학과 세계","2학년",4,"science-history-culture/2"],
 ["shc-3","과학의 역사와 문화","3 과학과 인류의 미래","2학년",4,"science-history-culture/3"],
 ["gt1-1-1","과학탐구실험1","1-1 과학의 본성과 역사 속의 과학 탐구","1학년",2,"science-inquiry-1/1-1"],
 ["gt1-1-2","과학탐구실험1","1-2 과학 탐구의 과정과 절차","1학년",3,"science-inquiry-1/1-2"],
 ["gt1-1-3","과학탐구실험1","1-3 과학의 본성과 역사 속의 과학 탐구","1학년",3,"science-inquiry-1/1-3"],
 ["gt1-1-4","과학탐구실험1","1-4 과학 탐구의 과정과 절차","1학년",4,"science-inquiry-1/1-4"],
 ["gt2-2-1","과학탐구실험2","2-1 생활 속의 과학 탐구","1학년",2,"science-inquiry-2/2-1"],
 ["gt2-2-2","과학탐구실험2","2-2 미래 사회와 첨단 과학 탐구","1학년",2,"science-inquiry-2/2-2"],
 ["gt2-2-3","과학탐구실험2","2-3 생활 속의 과학 탐구","1학년",4,"science-inquiry-2/2-3"],
 ["gt2-2-4","과학탐구실험2","2-4 미래 사회와 첨단 과학 탐구","1학년",3,"science-inquiry-2/2-4"]];

/* ════════════════════ accounts.gs ════════════════════ */
/** 학생 로그인(학번 · 이름 · PIN 6자리)과 학습 기록 — Code.gs 의 doPost 가 action 이 'acc' 로 시작하면 accounts_(d) 로 넘긴다.
 *
 *  시트 '명단'     : 학번 | 이름 | 학년 | 반 | 수업 반(쉼표) | PIN(해시) | 실패 | 잠금까지 | 등록일 | 최근 접속 | 비고
 *                    선생님이 accImport 로 한 번 넣는다(명렬 + 수강생명렬). PIN 은 hmac 해시로만 둔다(되돌릴 수 없음).
 *  시트 '기기'     : 열쇠(토큰 해시) | 학번 | 만든 시각 | 마지막 | 기기
 *                    로그인한 기기마다 한 줄. 로그아웃하거나 선생님이 PIN 을 초기화하면 지운다.
 *  시트 '학습'     : 열쇠(학번|단원) | 학번 | 단원 | 마지막 | 상태(JSON {s,w}) | 보낸 횟수
 *                    학생 한 명 · 한 단원에 한 줄, 늘 지금 상태로 덮어쓴다(다른 기기에서 이어 하기·선생님 화면).
 *  시트 '학습기록' : 시각 | 학번 | 단원 | 항목 | 값
 *                    바뀐 항목마다 한 줄씩 쌓기만 한다 — 처음 답·고친 답·걸린 시간을 나중에 분석할 수 있게.
 *
 *  PIN: 6자리 숫자, 같은 숫자 반복·연속 숫자·학번이 든 번호는 받지 않는다. 5번 틀리면 10분, 10번째부터는 6시간 잠근다.
 *  처음 로그인: 명단의 학번·이름이 맞고 PIN 칸이 비어 있으면 그 자리에서 PIN 을 정한다('PIN 정하기' 창은 열지 않아도 된다 —
 *  설정 B6 의 창은 선생님 화면 표시용으로만 남아 있다). 학번·이름만 아는 친구가 먼저 정하지 않도록 수업 시간에 함께 처음 로그인하게 한다.
 *  실패 답은 명단에 있는지, PIN 을 정했는지를 알려 주지 않는다(늘 같은 답).
 *  틀린 횟수는 학번마다(명단에 없는 학번도) 캐시에 센다. 열린 반은 '설정' 탭 B6 에 { 반: 닫히는 시각 } 으로 남는다.
 *  비밀 열쇠(hmac)는 '설정' 탭 B3 에 저절로 만들어진다 — 바꾸면 모든 PIN·로그인이 풀린다.
 */
var ROSTER = '명단', DEVICE = '기기', LEARN = '학습', LEARNLOG = '학습기록';

function accSheet_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(head);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1000, 2).setNumberFormat('@');            /* 학번·열쇠가 숫자·날짜로 바뀌지 않게 */
  }
  return sh;
}
function rosterSheet_() { return accSheet_(ROSTER, ['학번', '이름', '학년', '반', '수업 반', 'PIN', '실패', '잠금까지', '등록일', '최근 접속', '비고']); }
function deviceSheet_() { return accSheet_(DEVICE, ['열쇠', '학번', '만든 시각', '마지막', '기기']); }
function learnSheet_() { return accSheet_(LEARN, ['열쇠', '학번', '단원', '마지막', '상태(JSON)', '보낸 횟수']); }
function learnLogSheet_() { return accSheet_(LEARNLOG, ['시각', '학번', '단원', '항목', '값']); }

function accSecret_() {
  var c = CacheService.getScriptCache(), hit = c.get('accSecret'); if (hit) return hit;
  var v0 = accSecretRead_(); c.put('accSecret', v0, 21600); return v0;
}
function accSecretRead_() {
  teacherKey_();                                           /* 설정 탭이 없으면 먼저 만든다 */
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONF);
  var v = String(sh.getRange('B3').getValue()).trim();
  if (!v) {
    v = Utilities.getUuid() + Utilities.getUuid();
    sh.getRange('A3').setValue('로그인 비밀 열쇠');
    sh.getRange('B3').setValue(v);
    sh.getRange('C3').setValue('학생 PIN·로그인을 지키는 값입니다. 바꾸면 모든 학생이 PIN 을 다시 정해야 합니다.');
  }
  return v;
}
function hmac_(x) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(x), accSecret_())).replace(/=+$/, ''); }
function nm_(s) { return String(s == null ? '' : s).replace(/\s+/g, '').trim(); }
function sid_(s) { return String(s == null ? '' : s).replace(/\D/g, '').slice(0, 6); }
function findRow_(sh, col, val) {   /* col 칸이 val 과 똑같은 줄 번호(없으면 0) */
  if (!val || sh.getLastRow() < 2) return 0;
  var f = sh.getRange(2, col, sh.getLastRow() - 1, 1).createTextFinder(String(val)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
function badPin_(pin, sid) {
  if (!/^\d{6}$/.test(pin)) return 'PIN 은 숫자 6자리입니다';
  if (/^(\d)\1{5}$/.test(pin)) return '같은 숫자만 반복하는 PIN 은 쓸 수 없습니다';
  if ('0123456789012'.indexOf(pin) >= 0 || '9876543210987'.indexOf(pin) >= 0) return '연속된 숫자는 쓸 수 없습니다';
  if (sid && pin.indexOf(sid) >= 0) return '학번이 들어간 PIN 은 쓸 수 없습니다';
  return '';
}
/* ---- 처음 로그인 지키기 ---- */
var BAD_LOGIN = '학번·이름·PIN 중 맞지 않는 것이 있습니다. 처음 로그인이라 PIN 이 아직 없다면, 선생님이 수업 시간에 ‘PIN 정하기’를 열어 주실 때 정할 수 있습니다.';
function lockMsg_(until, now) { return 'PIN 을 여러 번 틀려 잠겼습니다. ' + Math.ceil((until - now) / 60000) + '분 뒤에 다시 하거나 선생님께 초기화를 부탁하세요.'; }
/** 틀린 횟수와 잠금 — 두 갈래로 나눈다. 5번째 10분, 10번째부터 6시간.
 *  · 진짜 학생(학번과 이름이 명단과 맞음): 그 학생 줄의 '실패'·'잠금까지' 칸만 본다(캐시는 안 봄).
 *  · 그 밖의 조합(명단에 없는 학번, 학번은 있지만 이름이 다름): '학번 + 넣은 이름' 마다 캐시에 센다.
 *  그래서 친구가 학번만 알고 아무 이름으로 틀려도 본인(맞는 이름·PIN)은 잠기지 않는다.
 *  두 갈래 모두 같은 규칙·같은 문구라, 답만 보고는 명단에 있는지 알 수 없다. */
function lockFor_(n) { return n >= 10 ? 6 * 3600e3 : (n % 5 === 0 ? 10 * 60e3 : 0); }
function failKey_(sid, name) { return 'af:' + sid + '|' + String(name).slice(0, 30); }
function failGet_(k) { var v = null; try { v = CacheService.getScriptCache().get(k); } catch (e) {} try { return v ? JSON.parse(v) : { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } }
function failAdd_(k, now) {
  var n = (+failGet_(k).n || 0) + 1, lockMs = lockFor_(n), until = lockMs ? now + lockMs : 0;
  try { CacheService.getScriptCache().put(k, JSON.stringify({ n: n, until: until }), 21600); } catch (e) {}
  return { n: n, lockMs: lockMs, until: until };
}
/** 짧은 시간 횟수 제한 — key 로 max 번까지(ttl 초 동안) */
function hit_(key, max, ttl) { var c = CacheService.getScriptCache(), n = (+c.get(key) || 0) + 1; c.put(key, String(n), ttl); return n <= max; }
/** 'PIN 정하기' 창 — 설정 탭 B6 의 { 반 코드(또는 *): 닫히는 시각(ms) }. fresh 면 캐시를 건너뛴다. */
function pinWinRead_(fresh) {
  var c = CacheService.getScriptCache(), hit = fresh ? null : c.get('pinWin');
  if (hit) { try { return JSON.parse(hit) || {}; } catch (e) {} }
  teacherKey_();
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONF), o = {};
  try { o = JSON.parse(String(sh.getRange('B6').getValue() || '{}')) || {}; } catch (e) { o = {}; }
  c.put('pinWin', JSON.stringify(o), 60);
  return o;
}
function pinWinLive_(o) { var now = Date.now(), live = {}; Object.keys(o || {}).forEach(function (k) { if ((+o[k] || 0) > now) live[k] = +o[k]; }); return live; }
function pinWinWrite_(o) {
  var live = pinWinLive_(o), sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONF);
  sh.getRange('A6').setValue('PIN 정하기 열림');
  sh.getRange('B6').setNumberFormat('@').setValue(JSON.stringify(live));
  sh.getRange('C6').setValue('선생님 화면이 씁니다. 열린 반의 PIN 없는 학생만 처음 PIN 을 정할 수 있습니다. 비우면 모두 닫힙니다.');
  CacheService.getScriptCache().put('pinWin', JSON.stringify(live), 60);
  return live;
}
function pinOpen_(prof) {
  var o = pinWinRead_(), now = Date.now();
  if ((+o['*'] || 0) > now) return true;
  return [prof.cls].concat(prof.classes || []).some(function (c) { return c && (+o[c] || 0) > now; });
}
function profile_(r) { return { sid: String(r[0]), name: String(r[1]), grade: String(r[2] || ''), cls: clsv_(r[3] || ''), classes: (r[4] instanceof Date ? clsv_(r[4]) : String(r[4] || '')).split(/[,\s]+/).filter(String) }; }
/** 토큰 → 학번 (기기 시트). 마지막 시각을 고친다. */
function whoAmI_(t) {
  t = String(t || ''); if (t.length < 20) return null;
  var h = hmac_('tok|' + t), c = CacheService.getScriptCache(), hit = c.get('tok:' + h);
  if (hit) { try { var mc = JSON.parse(hit); if (mc && mc.sid && !mc.pub) mc.pub = pubNick_(mc.sid); return mc; } catch (e) {} }   /* 예전 캐시에는 pub 이 없다 */
  var dv = deviceSheet_(), row = findRow_(dv, 1, h);
  if (!row) return null;
  var sid = String(dv.getRange(row, 2).getValue());
  dv.getRange(row, 4).setValue(new Date());             /* 마지막 — 캐시가 비었을 때(1시간에 한 번쯤)만 쓴다 */
  var rs = rosterSheet_(), rr = findRow_(rs, 1, sid);
  if (!rr) return null;
  var me = profile_(rs.getRange(rr, 1, 1, 11).getValues()[0]); me.pub = pubNick_(sid);   /* 공개 목록에서 보이는 내 이름 */
  cacheSet_('tok:' + h, JSON.stringify(me), 3600);
  return me;
}

function accounts_(d) {
  var a = String(d.action || ''), now = new Date(), CC = CacheService.getScriptCache();
  if (!CC.get('accTz')) { ensureTz_(); CC.put('accTz', '1', 21600); }
  /* ---- 학생 ---- */
  if (a === 'accLogin') {
    var sid = sid_(d.sid), name = nm_(d.name);
    if (!sid || !name) return { ok: false, error: '학번과 이름을 적어 주세요' };
    var lk = LockService.getScriptLock(); if (!lk.tryLock(15000)) return { ok: false, error: '잠시 뒤 다시 눌러 주세요' };
    try {
      var rs = rosterSheet_(), row = findRow_(rs, 1, sid);
      var r = row ? rs.getRange(row, 1, 1, 11).getValues()[0] : null;
      var real = !!r && nm_(r[1]) === name, pinIn = String(d.pin || ''), newIn = String(d.newPin || '');
      var fk = failKey_(sid, name), until = real ? ms_(r[7]) : failGet_(fk).until;   /* 진짜 학생은 명단 칸, 아니면 '학번+이름' 캐시 */
      if (until && until > now.getTime()) return { ok: false, need: 'pin', error: lockMsg_(until, now.getTime()) };
      if (real && !String(r[5])) {  /* 처음 로그인 — 명단의 학번·이름이 맞고 PIN 이 비어 있으면 바로 PIN 을 정하고 로그인('PIN 정하기' 창 없이) */
        if (!newIn) return { ok: false, need: 'newpin' };
        var why = badPin_(newIn, sid); if (why) return { ok: false, need: 'newpin', error: why };
        rs.getRange(row, 6, 1, 4).setValues([[safe_(hmac_('pin|' + sid + '|' + newIn)), 0, '', now]]);   /* 해시가 - 로 시작하면 시트가 수식으로 보므로 safe_ */
      } else if (!pinIn) {
        return { ok: false, need: 'pin' };                     /* 명단에 있든 없든, PIN 을 정했든 안 정했든 같은 답 */
      } else if (!real || !String(r[5]) || hmac_('pin|' + sid + '|' + pinIn) !== String(r[5])) {
        var fa;
        if (real) {                                          /* 진짜 학생: 명단 줄에만 적는다 */
          var fn = (+r[6] || 0) + 1, fl = lockFor_(fn), fu = fl ? now.getTime() + fl : 0;
          rs.getRange(row, 7, 1, 2).setValues([[fn, fu ? new Date(fu) : '']]);
          fa = { n: fn, lockMs: fl, until: fu };
        } else fa = failAdd_(fk, now.getTime());
        return { ok: false, need: 'pin', error: fa.lockMs ? lockMsg_(fa.until, now.getTime()) : BAD_LOGIN + ' (' + fa.n + '번째)' };
      } else if ((+r[6] || 0) || String(r[7])) rs.getRange(row, 7, 1, 2).setValues([[0, '']]);   /* 틀린 적이 있을 때만 지운다 */
      var tok = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      deviceSheet_().appendRow([safe_(hmac_('tok|' + tok)), sid, now, now, safe_(cut_(d.ua, 60))]);
      rs.getRange(row, 10).setValue(now);
      var me1 = profile_(r); me1.pub = pubNick_(sid);
      return { ok: true, t: tok, me: me1 };
    } finally { lk.releaseLock(); }
  }
  if (a === 'accCheck') {   /* 학번·이름만으로 — 지금 PIN 을 정할 수 있는지(newpin) 묻는다. 그 밖에는 늘 'pin' (명단에 있는지 알려 주지 않는다) */
    var sid0 = sid_(d.sid);
    if (!sid0 || !nm_(d.name)) return { ok: false, error: '학번과 이름을 적어 주세요' };
    if (!hit_('ck:' + sid0, 40, 600)) return { ok: false, error: '잠시 뒤 다시 해 보세요' };
    var rs0 = rosterSheet_(), row0 = findRow_(rs0, 1, sid0), r0 = row0 ? rs0.getRange(row0, 1, 1, 11).getValues()[0] : null;
    var first = !!r0 && nm_(r0[1]) === nm_(d.name) && !String(r0[5]);
    return { ok: true, need: first ? 'newpin' : 'pin' };
  }
  if (a === 'accMe') { var me = whoAmI_(d.t);   /* me.pub 도 함께 */ return me ? { ok: true, me: me } : { ok: false, error: '다시 로그인해 주세요', relogin: 1 }; }
  if (a === 'accLogout') {
    CC.remove('tok:' + hmac_('tok|' + String(d.t || '')));
    var dv = deviceSheet_(), rw = findRow_(dv, 1, hmac_('tok|' + String(d.t || '')));
    if (rw) dv.deleteRow(rw);
    return { ok: true };
  }
  if (a === 'accSync') {    /* 한 단원의 지금 상태 + 바뀐 항목들 */
    var who = whoAmI_(d.t); if (!who) return { ok: false, error: '다시 로그인해 주세요', relogin: 1 };
    var unit = cut_(d.unit, 24); if (!/^[\w-]{2,24}$/.test(unit)) return { ok: false, error: '단원 이름이 이상합니다' };
    var s0 = d.s && typeof d.s === 'object' && !(d.s instanceof Array) ? d.s : {};
    ['lab', 'real'].forEach(function (lk) { if (lk in s0) s0[lk] = labClean_(s0[lk]); });   /* 실험실 기록은 정해진 모양만 */
    var snap = JSON.stringify({ s: s0, w: d.w || {} });
    if (snap.length > 45000) return { ok: false, error: '기록이 너무 큽니다' };
    /* 학습·학습기록 탭은 이 요청만 쓴다 — '우리 반' 올리기(스크립트 잠금)와 줄을 따로 서도록 문서 잠금을 쓴다 */
    var lk2 = LockService.getDocumentLock() || LockService.getScriptLock(); if (!lk2.tryLock(15000)) return { ok: false, error: '잠시 뒤', retry: 1 };
    try {
      var ls = learnSheet_(), key = who.sid + '|' + unit, lr = findRow_(ls, 1, key);
      if (lr) { var n0 = +ls.getRange(lr, 6).getValue() || 0; ls.getRange(lr, 4, 1, 3).setValues([[now, snap, n0 + 1]]); }
      else ls.appendRow([key, who.sid, unit, now, snap, 1]);
      var ch = (d.ch || []).slice(0, 300).map(function (c) {
        var t0 = +c[2]; var tt = t0 && Math.abs(t0 - now.getTime()) < 7 * 24 * 3600e3 ? new Date(t0) : now;
        return [tt, who.sid, unit, cut_(c[0], 60), safe_(cut_(JSON.stringify(c[1] === undefined ? null : c[1]), 1000))];
      });
      if (ch.length) { var ll = learnLogSheet_(); ll.getRange(ll.getLastRow() + 1, 1, ch.length, 5).setValues(ch); }
    } finally { lk2.releaseLock(); }
    return { ok: true, at: now.getTime() };
  }
  if (a === 'accPull') {    /* 내 기록(다른 기기에서 이어 하기). units 를 주면 그 단원만 */
    var who2 = whoAmI_(d.t); if (!who2) return { ok: false, error: '다시 로그인해 주세요', relogin: 1 };
    var want = (d.units || []).map(String), out = {};
    learnPick_(function (sid, u) { return sid === who2.sid && (!want.length || want.indexOf(u) >= 0); }).forEach(function (r) {
      try { out[r.unit] = { at: ms_(r.at), d: JSON.parse(r.json || '{}') }; } catch (e) {}
    });
    return { ok: true, me: who2, units: out };
  }

  if (a === 'accClass') {   /* 우리 반 모으기 — 같은 반 로그인 학생들의 이 단원 기록을 이름 없이 센다(3명 이상일 때만) */
    var who3 = whoAmI_(d.t); if (!who3) return { ok: false, error: '다시 로그인해 주세요', relogin: 1 };
    var u3 = cut_(d.unit, 24), cls3 = classOfUnit_(who3, u3);
    if (!cls3) return { ok: false, error: '이 단원을 함께 듣는 반을 찾지 못했습니다' };
    var ck = 'cls:' + cls3 + '|' + u3, ch3 = CC.get(ck); if (ch3) { try { return JSON.parse(ch3); } catch (e) {} }
    var mem = {}, total = 0, mk = CC.get('mem:' + cls3);
    if (mk) { mem = JSON.parse(mk); total = Object.keys(mem).length; }
    else {
      var rv3 = rosterSheet_().getDataRange().getValues();
      for (var i3 = 1; i3 < rv3.length; i3++) { var p3 = profile_(rv3[i3]); if (p3.sid && (p3.cls === cls3 || p3.classes.indexOf(cls3) >= 0)) { mem[p3.sid] = 1; total++; } }
      cacheSet_('mem:' + cls3, JSON.stringify(mem), 600);
    }
    var agg = { gates: {}, quiz: {}, eps: {}, labs: {}, wrote: 0, n: 0 };
    learnPick_(function (sid, u) { return u === u3 && mem[sid]; }).forEach(function (r) {
      var dd3 = {}; try { dd3 = JSON.parse(r.json || '{}'); } catch (e) { return; }
      classAdd_(agg, dd3.s || {}, dd3.w || {});
    });
    var res3 = agg.n < 3 ? { ok: true, cls: cls3, total: total, n: agg.n, few: 1 } : { ok: true, cls: cls3, total: total, n: agg.n, agg: agg };
    cacheSet_(ck, JSON.stringify(res3), 30);                  /* 100KB(바이트) 넘으면 안 담고, 실패해도 답은 그대로 */
    return res3;
  }

  if (a === 'accImportOnce') return accImportOnce_(d);

  /* ---- 선생님 (교사 열쇠) ---- */
  if (!isTeacher_(d)) return { ok: false, error: '열쇠가 맞지 않습니다' };
  /* 되돌리기 어려운 일(명단 넣기·PIN 초기화)은 관리 열쇠(admin)까지 */
  if ((a === 'accImport' || a === 'accPinReset') && !isAdmin_(d)) return { ok: false, error: ADMIN_ERR };
  if (a === 'accPinWindow') {  /* 한 반(또는 *)의 'PIN 정하기'를 minutes 분 연다(기본 20, 최대 60, 0 이면 닫기) */
    var pc = cut_(d.cls, 16); if (!pc) return { ok: false, error: '반을 골라 주세요' };
    var mins = d.minutes == null || d.minutes === '' ? 20 : Math.max(0, Math.min(60, parseInt(d.minutes, 10) || 0));
    var lkw = LockService.getScriptLock(); if (!lkw.tryLock(10000)) return { ok: false, error: '잠시 뒤' };
    try {
      var wo = pinWinRead_(true);
      if (mins) wo[pc] = now.getTime() + mins * 60e3; else delete wo[pc];
      return { ok: true, open: pinWinWrite_(wo) };
    } finally { lkw.releaseLock(); }
  }
  if (a === 'accRoster') {   /* 명단 + 로그인 상태 (PIN 해시는 보내지 않는다) */
    var rv = rosterSheet_().getDataRange().getValues(), dvs = deviceSheet_().getDataRange().getValues(), nd = {}, list = [];
    for (var j = 1; j < dvs.length; j++) nd[String(dvs[j][1])] = (nd[String(dvs[j][1])] || 0) + 1;
    for (var k = 1; k < rv.length; k++) {
      var p = profile_(rv[k]); if (!p.sid) continue;
      p.pin = !!String(rv[k][5]); p.fails = +rv[k][6] || 0; p.locked = (ms_(rv[k][7]) || 0) > now.getTime(); p.last = ms_(rv[k][9]); p.devices = nd[p.sid] || 0;
      list.push(p);
    }
    return { ok: true, students: list, pinOpen: pinWinLive_(pinWinRead_()) };
  }
  if (a === 'accImport') {   /* 명단 넣기 — rows: [[학번, 이름, 학년, 반, 수업 반], …]. 이미 있는 학번의 PIN·기록은 그대로 둔다 */
    if (d.confirm !== '명단') return { ok: false, error: 'confirm=명단 이 필요합니다' };
    var lk3 = LockService.getScriptLock(); if (!lk3.tryLock(20000)) return { ok: false, error: '잠시 뒤' };
    try {
      var rs3 = rosterSheet_(), old = rs3.getDataRange().getValues(), keep = {};
      for (var m = 1; m < old.length; m++) keep[String(old[m][0])] = old[m];
      var rows = (d.rows || []).slice(0, 3000).map(function (x) {
        var s3 = sid_(x[0]), o = keep[s3] || [];
        return [s3, safe_(cut_(x[1], 20)), txt_(cut_(x[2], 4)), txt_(cut_(x[3], 12)), txt_(cut_(x[4], 200)), safe_(o[5] || ''), o[6] || 0, o[7] || '', o[8] || '', o[9] || '', safe_(cut_(x[5] || o[10] || '', 60))];
      }).filter(function (x) { return x[0] && x[1]; });
      if (!rows.length) return { ok: false, error: '넣을 줄이 없습니다' };
      if (d.append) {   /* 덧붙이기 — 이미 있는 학번은 건너뛴다 */
        rows = rows.filter(function (x) { return !keep[x[0]]; }); if (!rows.length) return { ok: true, n: 0 };
        var at = rs3.getLastRow() + 1; rs3.getRange(at, 1, rows.length, 1).setNumberFormat('@'); rs3.getRange(at, 1, rows.length, 11).setValues(rows);
        return { ok: true, n: rows.length, append: 1 };
      }
      var cset = {}; rows.forEach(function (x) { cset[clsv_(x[3])] = 1; clsv_(x[4]).split(/[,\s]+/).forEach(function (c) { if (c) cset[c] = 1; }); }); CacheService.getScriptCache().removeAll(Object.keys(cset).map(function (c) { return 'mem:' + c; }));
      if (rs3.getLastRow() > 1) rs3.getRange(2, 1, rs3.getLastRow() - 1, 11).clearContent();
      rs3.getRange(2, 1, rows.length, 1).setNumberFormat('@');
      rs3.getRange(2, 1, rows.length, 11).setValues(rows);
      return { ok: true, n: rows.length };
    } finally { lk3.releaseLock(); }
  }
  if (a === 'accPinReset') { /* PIN·잠금을 풀고 그 학생의 기기 로그인을 모두 끊는다(기록은 그대로) */
    var rs4 = rosterSheet_(), r4 = findRow_(rs4, 1, sid_(d.sid)); if (!r4) return { ok: false, error: '그 학번이 없습니다' };
    rs4.getRange(r4, 6, 1, 3).setValues([['', 0, '']]);
    var dv4 = deviceSheet_(), dvv = dv4.getDataRange().getValues();
    for (var q = dvv.length - 1; q >= 1; q--) if (String(dvv[q][1]) === sid_(d.sid)) { CC.remove('tok:' + String(dvv[q][0])); dv4.deleteRow(q + 1); }
    return { ok: true };
  }
  if (a === 'accRecords') {  /* 한 반의 학생들 · 한 단원(또는 모든 단원)의 상태 — 선생님 화면이 풀어서 보여 준다 */
    var wc = cut_(d.cls, 16), wu = cut_(d.unit, 24), rv5 = rosterSheet_().getDataRange().getValues(), who5 = {};
    for (var g = 1; g < rv5.length; g++) { var p5 = profile_(rv5[g]); if (p5.sid && (p5.cls === wc || p5.classes.indexOf(wc) >= 0)) who5[p5.sid] = p5; }
    var recs = [];
    learnPick_(function (sid, u) { return who5[sid] && (!wu || u === wu); }).forEach(function (r) {
      var dd = {}; try { dd = JSON.parse(r.json || '{}'); } catch (e) {}
      recs.push({ sid: r.sid, unit: r.unit, at: ms_(r.at), n: +r.n || 0, d: dd });
    });
    return { ok: true, students: Object.keys(who5).map(function (x) { return who5[x]; }), records: recs };
  }
  if (a === 'accLog') {      /* 한 학생 · 한 단원의 바뀐 항목 기록(시간순) */
    var ws = sid_(d.sid), wu6 = cut_(d.unit, 24), lg = learnLogSheet_().getDataRange().getValues(), rows6 = [];
    for (var z = 1; z < lg.length; z++) if (String(lg[z][1]) === ws && (!wu6 || String(lg[z][2]) === wu6)) rows6.push([ms_(lg[z][0]), String(lg[z][2]), String(lg[z][3]), String(lg[z][4])]);
    rows6.sort(function (x, y) { return (x[0] || 0) - (y[0] || 0); });
    return { ok: true, rows: rows6.slice(-2000) };
  }
  return { ok: false, error: '모르는 요청' };
}

/** 단원 → 그 학생이 그 단원을 듣는 반. 학교마다 반 코드가 다르므로 정해진 코드 모양을 기대하지 않는다.
 *  학생의 반(명단 D열)과 수업 반(E열)을 합쳐 하나뿐이면 그 반. 여럿이면 그 단원의 과목 이름(precheck.gs 의 UNIT_LIST)이
 *  반 코드나 반목록의 반 이름에 들어 있는 반을 고르고(예: 수업 반 '2-물리B' · 이름 '2학년 물리 B반'), 못 찾으면 본반. */
function classOfUnit_(who, unit) {
  var mine = [];
  [who.cls].concat(who.classes || []).forEach(function (c) { c = String(c || '').trim(); if (c && mine.indexOf(c) < 0) mine.push(c); });
  if (mine.length < 2) return mine[0] || '';
  var ui = unitInfo_().by[String(unit || '')], subj = ui ? String(ui.subj || '').replace(/\s+/g, '') : '';
  if (subj) {
    var names = {}, short = subj.replace(/[0-9]+$/, '');
    classList_().forEach(function (r) { names[r[0]] = r[1]; });
    var hit = mine.filter(function (c) { var s = (c + (names[c] || '')).replace(/\s+/g, ''); return s.indexOf(subj) >= 0 || (short.length >= 2 && s.indexOf(short) >= 0); });
    if (hit.length) return hit[0];
  }
  return who.cls || mine[0];
}
/** 한 학생의 단원 상태를 반 합계에 더한다 — 첫 추리(처음·다시 고른 보기), 문항(한 번에·나중에 맞힘), 장면, 실험실, 글을 쓴 사람 수 */
/** 반 통계·실험실 기록의 이름(키) — 영문·숫자·하이픈·밑줄 40자까지만. 학생 기기가 보낸 키가 친구 화면에 그대로 나가므로
 *  (저장형 XSS 막기) 모양이 다른 키는 저장할 때도, 이미 저장된 것을 모을 때도 버린다. 실제 키는 c1·r2·ep1·g1 같은 모양이다. */
var STAT_KEY_ = /^[A-Za-z0-9_-]{1,40}$/;
/** 실험실(lab)·실제 자료(real) 기록 — { 사례: { p: 고른 보기(숫자), ok: 1/0, n: 본 힌트 수, a·line: 적은 답(글자, 선생님 화면은 textContent) } } 만 남긴다 */
function labClean_(L) {
  var out = {}; if (!L || typeof L !== 'object' || L instanceof Array) return out;
  Object.keys(L).slice(0, 40).forEach(function (c) {
    var x = L[c]; if (!STAT_KEY_.test(c) || !x || typeof x !== 'object') return;
    var o = {};
    if (typeof x.p === 'number' && isFinite(x.p)) o.p = x.p;
    if (typeof x.ok === 'boolean' || typeof x.ok === 'number') o.ok = x.ok ? 1 : 0;
    if (typeof x.n === 'number' && isFinite(x.n)) o.n = Math.max(0, Math.min(99, Math.round(x.n)));
    if (typeof x.a === 'string') o.a = cut_(x.a, 300);
    if (typeof x.line === 'string') o.line = cut_(x.line, 300);
    out[c] = o;
  });
  return out;
}
function classAdd_(A, s, w) {
  A.n++;
  Object.keys(s).forEach(function (k) {
    var v = s[k];
    if (/I$/.test(k) && typeof v === 'number' && !/_2I$/.test(k)) {
      if (!STAT_KEY_.test(k.slice(0, -1))) return;
      var g = k.slice(0, -1), G = A.gates[g] || (A.gates[g] = { a: {}, b: {}, ok: 0, n: 0 });
      G.n++; G.a[v] = (G.a[v] || 0) + 1;
      if (typeof s[g + '_2I'] === 'number') G.b[s[g + '_2I']] = (G.b[s[g + '_2I']] || 0) + 1;
      if (s[g + 'OK'] === '맞음') G.ok++;
    } else if (v && typeof v === 'object' && v.c instanceof Array && STAT_KEY_.test(k)) {
      var E = A.eps[k] || (A.eps[k] = { n: 0, done: 0, sc: [] }), m = 0;
      E.n++; if (v.done) E.done++;
      v.c.forEach(function (x, i) { E.sc[i] = (E.sc[i] || 0) + (x ? 1 : 0); if (x) m++; });
    }
  });
  var Q = s.quiz || {};
  Object.keys(Q).forEach(function (id) {
    var x = Q[id] || {}; if (!STAT_KEY_.test(id) || !(x.r === 1 || x.n || x.sh)) return;
    var q = A.quiz[id] || (A.quiz[id] = { n: 0, first: 0, later: 0, ov: 0 });
    q.n++; if (x.r === 1 && !x.n && !x.sh) q.first++; else { if (x.r === 1) q.later++; if (x.cf === 2) q.ov = (q.ov || 0) + 1; }
  });
  ['lab', 'real'].forEach(function (lk) {
    var L = s[lk] || {};
    Object.keys(L).forEach(function (c) { var x = L[c] || {}; if (!STAT_KEY_.test(c) || x.p == null) return;   /* 이미 저장된 나쁜 키도 여기서 걸러진다 */ var key = lk + ':' + c, B = A.labs[key] || (A.labs[key] = { n: 0, ok: 0 }); B.n++; if (x.ok) B.ok++; });
  });
  if (Object.keys(w).some(function (k) { return String(w[k] || '').trim(); })) A.wrote++;
}

/* ---- 명단 처음 넣기: 일회용 열쇠(아래 해시와 맞는 값)로 한 번 쓰고, 쓴 뒤에는 이 줄을 코드에서 지우고 다시 배포한다 ---- */
var ACC_IMPORT_ONCE = '';
function accImportOnce_(d) {
  if (!ACC_IMPORT_ONCE) return { ok: false, error: '닫혀 있습니다' };
  var h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(d.once || ''), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  if (h !== ACC_IMPORT_ONCE) return { ok: false, error: '열쇠가 맞지 않습니다' };
  d.key = teacherKey_(); d.admin = adminKey_(); d.action = 'accImport'; d.confirm = '명단';
  var res = accounts_(d);
  if (res.ok && d.classes && d.classes.length) {   /* 반목록 탭에 없는 반 코드를 덧붙인다(우리 반 올리기가 받게) */
    var cs = classSheet_(), have = cs.getLastRow() ? cs.getRange(1, 1, cs.getLastRow(), 1).getValues().map(function (r) { return String(r[0]).trim(); }) : [];
    var add = d.classes.filter(function (c) { return c && c[0] && have.indexOf(String(c[0])) < 0; }).map(function (c) { return [cut_(c[0], 16), cut_(c[1], 40)]; });
    if (add.length) { var at = cs.getLastRow() + 1; cs.getRange(at, 1, add.length, 1).setNumberFormat('@'); cs.getRange(at, 1, add.length, 2).setValues(add); }
    res.classesAdded = add.length;
  }
  return res;
}

/** '학습' 탭에서 test(학번, 단원) 이 참인 줄만 꺼낸다 — 학번·단원 두 칸만 먼저 읽고, 상태(JSON)는 고른 줄만 읽는다.
 *  고른 줄이 많으면(선생님이 한 반의 모든 단원을 볼 때) 한 번에 읽는 편이 빠르다. */
function learnPick_(test) {
  var sh = learnSheet_(), n = sh.getLastRow() - 1; if (n < 1) return [];
  var keys = sh.getRange(2, 2, n, 2).getValues(), pick = [];
  for (var i = 0; i < n; i++) if (test(String(keys[i][0]), String(keys[i][1]))) pick.push(i);
  if (!pick.length) return [];
  if (pick.length > 60) {
    var all = sh.getRange(2, 2, n, 5).getValues();
    return pick.map(function (i) { return { sid: String(all[i][0]), unit: String(all[i][1]), at: all[i][2], json: all[i][3], n: all[i][4] }; });
  }
  return pick.map(function (i) { var v = sh.getRange(i + 2, 4, 1, 3).getValues()[0]; return { sid: String(keys[i][0]), unit: String(keys[i][1]), at: v[0], json: v[1], n: v[2] }; });
}

/* ════════════════════ community.gs ════════════════════ */
/** 함께 배우기 — 익명 돌려 읽기(동료 평가)와 궁금한 것 게시판. Code.gs 의 doPost 가 action 이 peer·q 로 시작하면 community_(d) 로 넘긴다.
 *
 *  시트 '돌려읽기' : 시각 | 반 | 단원 | 글쓴이 | 글 | 숨김
 *                    정리하기의 한 문장을 학생이 ‘돌려 읽기에 내기’를 눌렀을 때만 받는다. 같은 반·단원·글쓴이는 덮어쓴다.
 *  시트 '동료평가' : 시각 | 반 | 단원 | 글쓴이 | 평가자 | 점검(JSON [1/0 …]) | 좋은 점 | 고칠 점 | 숨김
 *                    같은 글쓴이·평가자는 덮어쓴다. 학생 화면에는 글쓴이·평가자 이름이 나가지 않는다.
 *  시트 '질문'     : 시각 | 반 | 단원 | 글쓴이 | 질문 | 나도(JSON 별명들) | 풀림(JSON 별명들) | 숨김 | 번호
 *
 *  누구인지: 별명(sth-me) 또는 로그인 학생('@학번' + 로그인 토큰 t). '@' 로 시작하는 이름은 토큰이 맞아야 받는다.
 *  선생님(교사 열쇠): peerAll · peerHide · qAll · qHide.  숨김 칸에 글자가 있으면 학생 화면에 나오지 않는다.
 */
var PEER = '돌려읽기', PEER_RATE = '동료평가', QBOARD = '질문';
var PEER_RUBRIC_N = 3;

function cSheet_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); }
  return sh;
}
function peerSheet_() { return cSheet_(PEER, ['시각', '반', '단원', '글쓴이', '글', '숨김']); }
function rateSheet_() { return cSheet_(PEER_RATE, ['시각', '반', '단원', '글쓴이', '평가자', '점검(JSON)', '좋은 점', '고칠 점', '숨김']); }
function qSheet_() { return cSheet_(QBOARD, ['시각', '반', '단원', '글쓴이', '질문', '나도(JSON)', '풀림(JSON)', '숨김', '번호']); }

/** 글을 가리키는 번호 — 글쓴이 이름 대신 쓴다(학생 화면에 이름이 나가지 않게). */
function peerId_(cls, unit, nick) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, 'peer|' + teacherKey_() + '|' + cls + '|' + unit + '|' + nick);
  return b.slice(0, 6).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function jarr_(s) { try { var a = JSON.parse(s || '[]'); return a instanceof Array ? a : []; } catch (e) { return []; } }

/** 보낸 사람 확인 — 반·별명·단원. 로그인 이름('@학번')은 토큰으로 확인한다. */
function who_(d) {
  var NK = nickIn_(d.nick, d.t), cls = cut_(d.cls, 16), nick = NK.nick, unit = cut_(d.unit, 24);   /* 저장·식별은 보낸 별명 그대로 */
  if (!cls || !nick || !/^[\w-]{2,24}$/.test(unit)) return { err: '반·이름·단원이 필요합니다' };
  if (!NK.ok) return { err: '다시 로그인해 주세요', relogin: 1 };   /* '@학번'·'친구 xxxx' 는 토큰이 맞는 본인만 (Code.gs) */
  if (cls !== '0-시험' && !allowed_(cls)) return { err: '등록되지 않은 반 코드입니다' };     /* 0-시험: 선생님 시험용 반(명단의 9901~9903) */
  return { cls: cls, nick: nick, unit: unit };
}

function community_(d) {
  var a = String(d.action || '');
  var T = function () { return isTeacher_(d); };

  /* ---------- 선생님 ---------- */
  if (a === 'peerAll' || a === 'qAll' || a === 'peerHide' || a === 'qHide') {
    if (!T()) return { ok: false, error: '열쇠가 맞지 않습니다' };
    var tc = cut_(d.cls, 16), tu = cut_(d.unit, 24);
    if (a === 'peerAll') {
      var pv = peerSheet_().getDataRange().getValues(), rv = rateSheet_().getDataRange().getValues(), by = {}, list = [];
      for (var i = 1; i < pv.length; i++) {
        if (String(pv[i][1]) !== tc || String(pv[i][2]) !== tu) continue;
        var o = { id: peerId_(tc, tu, String(pv[i][3])), nick: String(pv[i][3]), text: String(pv[i][4]), t: ms_(pv[i][0]), hide: !!String(pv[i][5]).trim(), n: 0, sum: [0, 0, 0], good: [], fix: [] };
        by[o.nick] = o; list.push(o);
      }
      for (var j = 1; j < rv.length; j++) {
        if (String(rv[j][1]) !== tc || String(rv[j][2]) !== tu || String(rv[j][8]).trim()) continue;
        var tg = by[String(rv[j][3])]; if (!tg) continue;
        tg.n++; jarr_(rv[j][5]).forEach(function (v, k) { if (k < 3) tg.sum[k] += v ? 1 : 0; });
        if (String(rv[j][6]).trim()) tg.good.push(String(rv[j][6])); if (String(rv[j][7]).trim()) tg.fix.push(String(rv[j][7]));
      }
      return { ok: true, items: list };
    }
    if (a === 'qAll') {
      var qv = qSheet_().getDataRange().getValues(), qs = [];
      for (var q = 1; q < qv.length; q++) {
        if (String(qv[q][1]) !== tc || String(qv[q][2]) !== tu) continue;
        qs.push({ id: String(qv[q][8]), text: String(qv[q][4]), nick: String(qv[q][3]), same: jarr_(qv[q][5]).length, solved: jarr_(qv[q][6]).length, hide: !!String(qv[q][7]).trim(), t: ms_(qv[q][0]) });
      }
      return { ok: true, items: qs };
    }
    /* 숨기기 / 다시 보이기 */
    var hsh = a === 'peerHide' ? peerSheet_() : qSheet_(), hv = hsh.getDataRange().getValues(), hid = cut_(d.id, 20), done = 0;
    for (var h = 1; h < hv.length; h++) {
      if (String(hv[h][1]) !== tc || String(hv[h][2]) !== tu) continue;
      var match = a === 'peerHide' ? peerId_(tc, tu, String(hv[h][3])) === hid : String(hv[h][8]) === hid;
      if (match) { hsh.getRange(h + 1, a === 'peerHide' ? 6 : 8).setValue(d.hide ? '선생님' : ''); done++; }
    }
    return { ok: true, n: done };
  }

  /* ---------- 학생 ---------- */
  var W = who_(d); if (W.err) return { ok: false, error: W.err, relogin: W.relogin };
  ensureTz_();

  /* 돌려 읽기에 내 글 내기 */
  if (a === 'peerPut') {
    var text = cut_(d.text, 400);
    if (text.length < 10) return { ok: false, error: '10자 이상 써 주세요' };
    var lk = LockService.getScriptLock(); if (!lk.tryLock(20000)) return { ok: false, error: '지금 올리는 친구가 많습니다. 잠시 뒤 다시 눌러 주세요' };
    try {
      var sh = peerSheet_(), v = sh.getDataRange().getValues(), row = [new Date(), txt_(W.cls), safe_(W.unit), txt_(W.nick), safe_(text), ''], upd = false;
      for (var r = 1; r < v.length; r++) if (String(v[r][1]) === W.cls && String(v[r][2]) === W.unit && String(v[r][3]) === W.nick) { row[5] = v[r][5]; sh.getRange(r + 1, 1, 1, 6).setValues([row]); upd = true; break; }
      if (!upd) sh.appendRow(row);
    } finally { lk.releaseLock(); }
    return { ok: true, updated: upd };
  }

  /* 읽을 글 두 편(평가를 적게 받은 글부터, 내 글·이미 평가한 글은 빼고) + 내 글이 받은 평가 */
  if (a === 'peerGet') {
    var pv2 = peerSheet_().getDataRange().getValues(), rv2 = rateSheet_().getDataRange().getValues();
    var cnt = {}, mineDone = {}, got = [], myText = '';
    for (var m = 1; m < rv2.length; m++) {
      if (String(rv2[m][1]) !== W.cls || String(rv2[m][2]) !== W.unit || String(rv2[m][8]).trim()) continue;
      var wr = String(rv2[m][3]), rt = String(rv2[m][4]);
      cnt[wr] = (cnt[wr] || 0) + 1;
      if (rt === W.nick) mineDone[wr] = 1;
      if (wr === W.nick) got.push({ c: jarr_(rv2[m][5]), good: String(rv2[m][6]), fix: String(rv2[m][7]) });
    }
    var pool = [];
    for (var p = 1; p < pv2.length; p++) {
      if (String(pv2[p][1]) !== W.cls || String(pv2[p][2]) !== W.unit) continue;
      var wn = String(pv2[p][3]);
      if (wn === W.nick) { myText = String(pv2[p][4]); continue; }
      if (String(pv2[p][5]).trim() || mineDone[wn]) continue;
      pool.push({ id: peerId_(W.cls, W.unit, wn), text: String(pv2[p][4]), n: cnt[wn] || 0, r: Math.random() });
    }
    pool.sort(function (x, y) { return x.n - y.n || x.r - y.r; });
    var want = Math.max(1, Math.min(3, +d.n || 2));
    return { ok: true, items: pool.slice(0, want).map(function (x) { return { id: x.id, text: x.text }; }), left: Math.max(0, pool.length - want),
             rated: Object.keys(mineDone).length, mine: myText ? { text: myText, got: got } : null };
  }

  /* 친구 글 평가 — 점검 세 칸(1/0)과 좋은 점·고칠 점 한 줄씩 */
  if (a === 'peerRate') {
    var id = cut_(d.id, 20), c = (d.c instanceof Array ? d.c : []).slice(0, PEER_RUBRIC_N).map(function (x) { return x ? 1 : 0; });
    var good = cut_(d.good, 120), fix = cut_(d.fix, 120);
    if (!good && !fix) return { ok: false, error: '좋은 점이나 고칠 점을 한 줄 써 주세요' };
    var pv3 = peerSheet_().getDataRange().getValues(), writer = null;
    for (var x = 1; x < pv3.length; x++) if (String(pv3[x][1]) === W.cls && String(pv3[x][2]) === W.unit && peerId_(W.cls, W.unit, String(pv3[x][3])) === id) { writer = String(pv3[x][3]); break; }
    if (!writer) return { ok: false, error: '그 글을 찾지 못했습니다' };
    if (writer === W.nick) return { ok: false, error: '내 글은 평가할 수 없습니다' };
    var lk3 = LockService.getScriptLock(); if (!lk3.tryLock(20000)) return { ok: false, error: '잠시 뒤 다시 눌러 주세요' };
    try {
      var rs = rateSheet_(), rvv = rs.getDataRange().getValues(), rrow = [new Date(), txt_(W.cls), safe_(W.unit), txt_(writer), txt_(W.nick), JSON.stringify(c), safe_(good), safe_(fix), ''], up3 = false;
      for (var y = 1; y < rvv.length; y++) if (String(rvv[y][1]) === W.cls && String(rvv[y][2]) === W.unit && String(rvv[y][3]) === writer && String(rvv[y][4]) === W.nick) { rrow[8] = rvv[y][8]; rs.getRange(y + 1, 1, 1, 9).setValues([rrow]); up3 = true; break; }
      if (!up3) rs.appendRow(rrow);
    } finally { lk3.releaseLock(); }
    return { ok: true };
  }

  /* 궁금한 것 게시판 */
  if (a === 'qAdd' || a === 'qList' || a === 'qMark') {
    var qsh = qSheet_();
    if (a === 'qAdd') {
      var qt = cut_(d.text, 160);
      if (qt.length < 5) return { ok: false, error: '5자 이상 써 주세요' };
      var lk4 = LockService.getScriptLock(); if (!lk4.tryLock(20000)) return { ok: false, error: '잠시 뒤 다시 눌러 주세요' };
      try {
        var all = qsh.getDataRange().getValues(), mineN = 0;
        for (var z = 1; z < all.length; z++) if (String(all[z][1]) === W.cls && String(all[z][2]) === W.unit && String(all[z][3]) === W.nick) mineN++;
        if (mineN >= 5) return { ok: false, error: '한 단원에 질문은 다섯 개까지 남길 수 있습니다' };
        qsh.appendRow([new Date(), txt_(W.cls), safe_(W.unit), txt_(W.nick), safe_(qt), '[]', '[]', '', Utilities.getUuid().replace(/-/g, '').slice(0, 10)]);
      } finally { lk4.releaseLock(); }
    }
    if (a === 'qMark') {
      var mid = cut_(d.id, 20), col = d.kind === 'solved' ? 7 : 6;
      var lk5 = LockService.getScriptLock(); if (!lk5.tryLock(20000)) return { ok: false, error: '잠시 뒤 다시 눌러 주세요' };
      try {
        var mv = qsh.getDataRange().getValues();
        for (var u = 1; u < mv.length; u++) {
          if (String(mv[u][1]) !== W.cls || String(mv[u][2]) !== W.unit || String(mv[u][8]) !== mid) continue;
          var arr = jarr_(mv[u][col - 1]).filter(function (n) { return n !== W.nick; });
          if (d.on) arr.push(W.nick);
          qsh.getRange(u + 1, col).setValue(JSON.stringify(arr.slice(0, 200)));
          break;
        }
      } finally { lk5.releaseLock(); }
    }
    var lv = qsh.getDataRange().getValues(), out = [];
    for (var l = 1; l < lv.length; l++) {
      if (String(lv[l][1]) !== W.cls || String(lv[l][2]) !== W.unit || String(lv[l][7]).trim()) continue;
      var sa = jarr_(lv[l][5]), so = jarr_(lv[l][6]);
      out.push({ id: String(lv[l][8]), text: String(lv[l][4]), same: sa.length, solved: so.length, meSame: sa.indexOf(W.nick) >= 0, meSolved: so.indexOf(W.nick) >= 0, mine: String(lv[l][3]) === W.nick, t: ms_(lv[l][0]) });
    }
    return { ok: true, items: out };
  }

  return { ok: false, error: '알 수 없는 요청' };
}

/* ════════════════════ newterm.gs ════════════════════ */
/** 새 학기 정리 — 지난 기록을 '보관 YYYY-MM-DD' 탭으로 복사해 두고, 원래 탭은 제목 줄만 남긴다.
 *  원본(share-backend)과 배포 키트(share-backend-open)에 똑같은 파일로 들어간다. 메뉴: 우리 반 공유 → 새 학기 정리.
 *
 *  · 기록 탭(보관 → 제목 줄만 남김): share · 활동 · 투표 · 측정값 · 돌려읽기 · 동료평가 · 질문 · 학습 · 학습기록
 *  · 보기 탭(보관 → 비움. 시트를 열거나 메뉴 '과목별 보기 새로 만들기'로 다시 생김): 생각 점검 · 반별 명단 · 과목·○○
 *  · 명단: PIN 칸을 비운 사본을 보관 → PIN · 틀린 횟수 · 잠금까지 · 등록일 · 최근 접속을 지운다(학번 · 이름 · 반은 남김).
 *          clearRoster 면 명단도 제목 줄만 남긴다.
 *  · 기기(로그인 토큰 해시): 보관하지 않고 비운다 → 모든 학생이 다시 로그인한다.
 *  · 그대로: 반목록 · 설정(열쇠) · 바로가기. newKeys 면 교사 · 관리 · 로그인 비밀 열쇠(설정 B1 · B5 · B3)를 새로 만든다.
 *  · 캐시: 반마다 목록 세대(G|반)를 바꾸고, 로그인 토큰(tok:) · 반 명단(mem:) · 비밀 열쇠 캐시를 지우고, PIN 정하기 창을 닫는다.
 *  보관 탭은 숨겨 두고, '보관 YYYY-MM-DD' 안내 탭에 무엇을 어디로 옮겼는지와 되돌리는 법을 적는다.
 *  복사한 줄 수가 원래와 다르면(칸 한도 등) 만든 사본을 치우고 아무것도 지우지 않은 채 멈춘다.
 *  학생 요청과 겹치지 않게 스크립트 잠금 · 문서 잠금을 모두 잡고 한다.
 */
function ntDataTabs_() { return [SHEET, LOG, VOTE, MEASURE, PEER, PEER_RATE, QBOARD, LEARN, LEARNLOG]; }
var NT_VIEWS_ = ['생각 점검', '반별 명단'];
var NT_CONFIRM_ = '정리';
var NT_RESTORE_ = [
  '1) 화면 아래 탭 줄 왼쪽의 ≡(모든 시트) 또는 메뉴 보기 › 숨겨진 시트 에서 되돌릴 보관 탭(예: "보관 … · share")을 눌러 보이게 합니다.',
  '2) 새 학기 기록이 아직 없으면: 원래 탭(예: share)을 지우고, 보관 탭의 이름을 원래 이름(share)으로 바꿉니다. 그대로 돌아옵니다.',
  '3) 새 기록이 이미 쌓였으면: 보관 탭의 2번째 줄부터 끝까지 골라 복사하고, 원래 탭의 맨 아래 빈 줄 A칸에 붙여 넣습니다(제목 줄은 빼고).',
  '4) 명단의 PIN 은 보관하지 않았습니다. 되돌려도 학생은 처음 로그인 때 PIN 을 다시 정합니다. 열쇠를 새로 만들었다면 예전 열쇠는 돌아오지 않습니다.',
  '5) 되돌린 뒤 메뉴 우리 반 공유 → 과목별 보기 새로 만들기 를 누르면 보기 탭(반별 명단 · 과목·○○)이 다시 만들어집니다.',
  '6) 보관 탭이 많아지면 탭을 오른쪽 클릭 › 복사 대상 › 기존 스프레드시트 로 다른 파일에 옮긴 뒤 지워도 됩니다(한 파일은 칸 1000만 개까지).'
];
function ntDay_(d, withTime) { return Utilities.formatDate(d, 'Asia/Seoul', withTime ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd'); }
/** 제목 줄(1줄)만 남기고 내용을 지운다(서식 · 글자 칸 설정은 그대로). */
function ntClearBody_(sh) {
  var n = sh.getLastRow();
  if (n > 1) sh.getRange(2, 1, n - 1, Math.max(1, sh.getLastColumn())).clearContent();
}
/** 교사 · 관리 · 로그인 비밀 열쇠를 새로 만든다(준비하기와 같은 모양). */
function ntNewKeys_() {
  teacherKey_(); adminKey_(); accSecretRead_();              /* 칸 이름표가 없으면 먼저 만든다 */
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONF);
  var t = 'sth-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  var a = 'adm-' + Utilities.getUuid().replace(/-/g, '').slice(0, 14);
  sh.getRange('B1').setValue(t);
  sh.getRange('B5').setValue(a);
  sh.getRange('B3').setValue(Utilities.getUuid() + Utilities.getUuid());
  try { CacheService.getScriptCache().remove('accSecret'); } catch (e) {}
  return { key: t, admin: a };
}
/** 새 학기 정리 본체 — opt { confirm:'정리', clearRoster, newKeys, now }. 결과 요약을 돌려준다.
 *  confirm 이 없으면 아무것도 하지 않고 멈춘다(편집기에서 잘못 실행해도 지워지지 않게). */
function newTerm_(opt) {
  opt = opt || {};
  if (opt.confirm !== NT_CONFIRM_) throw new Error("확인 글자 '" + NT_CONFIRM_ + "' 가 없어 아무것도 하지 않았습니다");
  var ss = SpreadsheetApp.getActiveSpreadsheet(), now = opt.now || new Date();
  var lk = LockService.getScriptLock(), dl = LockService.getDocumentLock(), dlHeld = false;
  if (!lk.tryLock(30000)) throw new Error('지금 학생 기록이 올라오는 중입니다. 잠시 뒤 다시 해 주세요');
  try {
    if (dl) { if (!dl.tryLock(30000)) throw new Error('지금 학생 기록이 올라오는 중입니다. 잠시 뒤 다시 해 주세요'); dlHeld = true; }
    return ntRun_(ss, now, opt);
  } finally {
    if (dlHeld) dl.releaseLock();
    lk.releaseLock();
  }
}
function ntRun_(ss, now, opt) {
  var base = '보관 ' + ntDay_(now), k = 1;
  while (ss.getSheetByName(k === 1 ? base : base + ' (' + k + ')')) k++;
  var tag = k === 1 ? base : base + ' (' + k + ')';

  /* 1) 무엇을 보관할지 — 기록이 있는 탭만 */
  var jobs = [];
  ntDataTabs_().forEach(function (nm) { var sh = ss.getSheetByName(nm); if (sh && sh.getLastRow() > 1) jobs.push({ name: nm, sh: sh, kind: 'data' }); });
  var rs = ss.getSheetByName(ROSTER), rosterN = rs && rs.getLastRow() > 1 ? rs.getLastRow() - 1 : 0;
  if (rosterN) jobs.push({ name: ROSTER, sh: rs, kind: 'roster' });
  ss.getSheets().forEach(function (sh) {
    var nm = sh.getName();
    if ((NT_VIEWS_.indexOf(nm) >= 0 || nm.indexOf(VIEW_PREFIX) === 0) && sh.getLastRow() > 0) jobs.push({ name: nm, sh: sh, kind: 'view' });
  });

  /* 반 코드 모으기(목록 캐시 세대를 바꾸려고) — 지우기 전에 */
  var classes = {}, addC = function (v) { v = clsv_(v); if (v) classes[v] = 1; };
  var cl = ss.getSheetByName('반목록');
  if (cl && cl.getLastRow()) cl.getRange(1, 1, cl.getLastRow(), 1).getValues().forEach(function (r) { addC(r[0]); });
  jobs.forEach(function (j) {                                /* 반이 2번째 칸인 탭(학습 · 학습기록은 2번째 칸이 학번) */
    if (j.kind === 'data' && j.name !== LEARN && j.name !== LEARNLOG) j.sh.getRange(2, 2, j.sh.getLastRow() - 1, 1).getValues().forEach(function (r) { addC(r[0]); });
  });
  if (rosterN) rs.getRange(2, 4, rosterN, 2).getValues().forEach(function (r) {
    addC(r[0]); (r[1] instanceof Date ? clsv_(r[1]) : String(r[1] || '')).split(/[,\s]+/).forEach(addC);
  });

  /* 2) 복사 — 하나라도 줄 수가 다르면 만든 사본을 치우고 멈춘다(아직 아무것도 지우지 않음) */
  var made = [];
  try {
    jobs.forEach(function (j) {
      var cp = j.sh.copyTo(ss);
      made.push(cp);
      cp.setName(tag + ' · ' + j.name);
      if (cp.getLastRow() !== j.sh.getLastRow()) throw new Error(j.name + ' 탭의 사본 줄 수가 원래와 다릅니다');
      j.copy = cp; j.rows = j.kind === 'view' ? j.sh.getLastRow() : j.sh.getLastRow() - 1;
      if (j.kind === 'roster') cp.getRange(2, 6, rosterN, 1).clearContent();   /* PIN(해시)은 보관하지 않는다 */
    });
  } catch (e) {
    made.forEach(function (cp) { try { ss.deleteSheet(cp); } catch (e2) {} });
    throw new Error('보관 복사에 실패해 아무것도 지우지 않았습니다: ' + (e && e.message ? e.message : e));
  }

  /* 3) 비우기 */
  jobs.forEach(function (j) {
    if (j.kind === 'data') ntClearBody_(j.sh);
    else if (j.kind === 'view') freshTab_(j.name).getRange(1, 1).setValue('새 학기 정리(' + ntDay_(now) + ')로 비웠습니다. 지난 내용은 "' + j.copy.getName() + '" 탭에 있습니다. 메뉴 과목별 보기 새로 만들기 · 생각 점검 표 새로 만들기 로 다시 만들어집니다.');
  });
  if (rosterN) {
    if (opt.clearRoster) ntClearBody_(rs);
    else rs.getRange(2, 6, rosterN, 5).clearContent();        /* PIN | 실패 | 잠금까지 | 등록일 | 최근 접속 */
  }
  var CC = CacheService.getScriptCache(), dv = ss.getSheetByName(DEVICE), devN = dv && dv.getLastRow() > 1 ? dv.getLastRow() - 1 : 0;
  if (devN) {                                                 /* 로그인 끊기 — 토큰 캐시(tok:해시)도 지워야 바로 끊긴다 */
    var toks = dv.getRange(2, 1, devN, 1).getValues().map(function (r) { return 'tok:' + String(r[0]); });
    for (var i = 0; i < toks.length; i += 500) { try { CC.removeAll(toks.slice(i, i + 500)); } catch (e) {} }
    ntClearBody_(dv);
  }

  /* 4) 설정 — PIN 정하기 창은 닫고, 열쇠는 고른 대로 */
  teacherKey_();
  try { pinWinWrite_({}); } catch (e) {}
  var keys = opt.newKeys ? ntNewKeys_() : null;

  /* 5) 캐시 — 반마다 세대를 바꿔 옛 목록이 나가지 않게, 반 명단 캐시도 지운다 */
  var cls = Object.keys(classes);
  cls.forEach(function (c) { bump_(c); });
  try { if (cls.length) CC.removeAll(cls.map(function (c) { return 'mem:' + c; })); } catch (e) {}

  /* 6) 안내 탭 — 무엇을 어디로 옮겼는지와 되돌리는 법 */
  var rows = [['새 학기 정리 보관 — ' + ntDay_(now, true), '', ''], ['', '', ''], ['원래 탭', '보관 탭(숨김)', '보관한 줄 수(제목 줄 빼고)']];
  jobs.forEach(function (j) { rows.push([j.name, j.copy.getName(), j.kind === 'view' ? '(보기 탭 ' + j.rows + '줄)' : j.rows]); });
  if (!jobs.length) rows.push(['(보관할 기록이 없었습니다)', '', '']);
  rows.push(['', '', '']);
  rows.push(['명단', opt.clearRoster ? '명단도 비웠습니다(학번 · 이름 포함, ' + rosterN + '명). 새 명단을 넣으세요.' : '학번 · 이름 · 반은 남기고 PIN · 틀린 횟수 · 잠금 · 등록일 · 최근 접속만 지웠습니다(' + rosterN + '명).', '']);
  rows.push(['로그인(기기)', devN + '개 로그인을 끊었습니다(보관하지 않음). 학생은 다시 로그인하고 PIN 을 새로 정합니다.', '']);
  rows.push(['열쇠', keys ? '교사 · 관리 · 로그인 비밀 열쇠를 새로 만들었습니다(설정 탭 B1 · B5 · B3).' : '그대로 두었습니다(설정 탭).', '']);
  rows.push(['반목록 · 설정 · 바로가기', '그대로 두었습니다.', '']);
  rows.push(['', '', '']);
  rows.push(['되돌리는 법', '', '']);
  NT_RESTORE_.forEach(function (s) { rows.push([s, '', '']); });
  var idx = ss.insertSheet(tag);
  idx.getRange(1, 1, rows.length, 3).setValues(rows.map(function (r) { return r.map(function (v) { return typeof v === 'number' ? v : safe_(v); }); }));
  try {
    idx.getRange(1, 1).setFontWeight('bold'); idx.getRange(3, 1, 1, 3).setFontWeight('bold');
    idx.getRange(rows.length - NT_RESTORE_.length, 1).setFontWeight('bold');
    idx.setColumnWidth(1, 200); idx.setColumnWidth(2, 360); idx.setColumnWidth(3, 170);
  } catch (e) {}
  jobs.forEach(function (j) { try { j.copy.hideSheet(); } catch (e) {} });
  try { ss.setActiveSheet(idx); } catch (e) {}

  return { tag: tag, archived: jobs.map(function (j) { return { from: j.name, to: j.copy.getName(), rows: j.rows, kind: j.kind }; }),
           roster: opt.clearRoster ? 'cleared' : 'kept', rosterRows: rosterN, devices: devN, classes: cls.length, keys: keys };
}
/** 시트 메뉴 '새 학기 정리' — 묻고, 정리하고, 결과를 보여 준다. */
function 새학기정리() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('새 학기 정리',
    "지난 기록을 보관하고 비웁니다. 계속하려면 '" + NT_CONFIRM_ + "'를 입력하세요.\n\n" +
    "· 기록 탭(share · 활동 · 투표 · 측정값 · 돌려읽기 · 동료평가 · 질문 · 학습 · 학습기록)과 보기 탭은 '보관 날짜' 탭으로 복사한 뒤 제목 줄만 남깁니다.\n" +
    '· 모든 학생의 PIN · 로그인 · 잠금이 풀립니다(학생은 다음 로그인 때 PIN 을 새로 정함).\n' +
    '· 반목록과 설정은 그대로입니다. 다음 두 질문에서 명단 · 열쇠를 어떻게 할지 고릅니다.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK || String(r.getResponseText()).trim() !== NT_CONFIRM_) { ui.alert('취소했습니다. 아무것도 바뀌지 않았습니다.'); return; }
  var a = ui.alert('명단도 비울까요?',
    '예: 명단 탭의 학생을 모두 지웁니다(새 학년 명단을 새로 넣을 때).\n아니요: 학번 · 이름 · 반은 남기고 PIN · 틀린 횟수 · 잠금 · 로그인 기록만 지웁니다.', ui.ButtonSet.YES_NO_CANCEL);
  if (a !== ui.Button.YES && a !== ui.Button.NO) { ui.alert('취소했습니다. 아무것도 바뀌지 않았습니다.'); return; }
  var b = ui.alert('열쇠도 새로 만들까요?',
    '예: 교사 열쇠 · 관리 열쇠 · 로그인 비밀 열쇠를 새로 만듭니다(지난 학기 열쇠를 아는 사람이 있을 때). 선생님 화면에 새 교사 열쇠를 다시 넣어야 합니다.\n아니요: 지금 열쇠를 그대로 씁니다.', ui.ButtonSet.YES_NO_CANCEL);
  if (b !== ui.Button.YES && b !== ui.Button.NO) { ui.alert('취소했습니다. 아무것도 바뀌지 않았습니다.'); return; }
  var res;
  try { res = newTerm_({ confirm: NT_CONFIRM_, clearRoster: a === ui.Button.YES, newKeys: b === ui.Button.YES }); }
  catch (e) { ui.alert('새 학기 정리를 하지 못했습니다.\n\n' + (e && e.message ? e.message : e)); return; }
  ui.alert('새 학기 정리를 마쳤습니다.\n\n' +
    '보관: "' + res.tag + '" 탭(안내)과 숨긴 보관 탭 ' + res.archived.length + '개\n' +
    '비운 탭: ' + (res.archived.filter(function (x) { return x.kind !== 'roster'; }).map(function (x) { return x.from; }).join(', ') || '없음') + '\n' +
    '명단: ' + (res.roster === 'cleared' ? '모두 비움' : '학번 · 이름은 남기고 PIN · 잠금만 지움') + ' (' + res.rosterRows + '명)\n' +
    '로그인 끊음: ' + res.devices + '개\n' +
    (res.keys ? '\n새 교사 열쇠: ' + res.keys.key + '\n새 관리 열쇠: ' + res.keys.admin + '\n선생님 화면에 새 교사 열쇠를 다시 넣으세요.\n' : '열쇠: 그대로\n') +
    '\n되돌리는 법은 "' + res.tag + '" 탭 아래쪽에 있습니다.');
}
