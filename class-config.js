/* =====================================================================
   우리 학교 연결 설정(선택) — 반 연결을 켤 때 고치는 파일은 이것 하나뿐입니다.
   =====================================================================
   ▸ 지금은 "꺼짐"입니다. 꺼져 있어도 수업 내용은 모두 되고, 학생 기록은 학생 기기에만 남습니다.
   ▸ 켜려면: 내 구글 계정에 뒷단(시트 + Apps Script 웹 앱)을 만든 뒤, 아래 세 값을 채워 저장(commit)합니다.
     만드는 차례는 저장소 뿌리의 KIT.md(우리 학교 연결 키트 안내)에 있습니다.
     GitHub 저장소 화면에서 이 파일을 열고 연필(✏) 단추 → 고치기 → Commit changes. 몇 분 뒤 사이트에 반영됩니다.
   ▸ 끄려면: STH_SHARE_URL 을 다시 "" 로 비우고 저장합니다.
   ▸ 주의: 따옴표(" ")·쉼표·대괄호를 지우지 마세요. 이 파일은 누구나 볼 수 있으므로
     교사 열쇠·관리 열쇠·학생 이름 같은 비밀은 절대 적지 마세요(웹 앱 주소와 반 이름만).
   ===================================================================== */

/* ① 내 뒷단 웹 앱 주소 — Apps Script '배포 → 웹 앱'에서 받은 주소(https://script.google.com/macros/s/…/exec)를
     따옴표 안에 붙여 넣습니다. 비워 두면("") 연결 없음. */
window.STH_SHARE_URL = "";

/* ② 반 목록 — 학생이 고를 반. v 는 반 코드(시트 '반목록' 탭 A열과 똑같이), t 는 화면에 보일 이름.
     예: window.STH_CLASSES = [{ v: "1-1", t: "1학년 1반" }, { v: "1-2", t: "1학년 2반" }];
     비워 두면 학생이 반 코드를 직접 입력합니다. */
window.STH_CLASSES = [];

/* ③ 학생 로그인(학번·이름·PIN 6자리) — 시트에 명단을 넣은 뒤 true 로 바꿉니다.
     켜면 문제 풀이 탭은 로그인해야 열리고, 교사 화면 records/(학생 기록)가 열립니다. 명단 없이 켜지 마세요. */
window.STH_LOGIN = false;

/* ───────── 여기부터는 고치지 마세요 ─────────
   위 ① 주소가 비어 있으면, 사이트의 '우리 반 연결하기'(connect/)에서 이 기기에 저장한 연결을 씁니다.
   ① 에 주소를 넣으면 그 주소가 늘 먼저입니다(모든 기기). */
(function () {
  if (window.STH_CONN_FROM) return;
  window.STH_CONN_FROM = window.STH_SHARE_URL ? "config" : "";
  if (window.STH_SHARE_URL) return;
  try {
    var c = JSON.parse(localStorage.getItem("sth-class-conn") || "null");
    if (!c || !/^https:\/\/script\.google\.com\/macros\/s\/AKfy[0-9A-Za-z_-]{20,200}\/exec$/.test(c.url || "")) return;
    window.STH_SHARE_URL = c.url;
    window.STH_CLASSES = (c.classes || []).filter(function (k) { return k && k.v; }).map(function (k) { return { v: String(k.v), t: String(k.t || k.v) }; });
    window.STH_LOGIN = c.login === true;
    window.STH_CONN_FROM = "device";
  } catch (e) {}
})();
