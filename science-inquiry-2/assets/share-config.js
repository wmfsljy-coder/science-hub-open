/* 우리 반 공유·학생 로그인 설정 — 배포판은 모두 꺼 둡니다(개인정보를 모으지 않음).
   꺼져 있어도 수업 내용(이야기·문제·실험실·실제 자료·칠판모드·학습지·형성평가·게임)은 모두 되고, 학생 기록은 학생 기기에만 남습니다.
   반별 결과 모으기·학생 로그인이 필요한 선생님은 직접 만든 뒷단(예: 내 Google Apps Script 웹 앱)을 붙여 아래 값을 채우면 됩니다.
   12과목 <과목>/assets/share-config.js 와 뿌리 assets/share-config.js 는 같은 파일입니다(README.md '반 연결은 선택' 참고). */
window.STH_SHARE_URL = "";     /* 내 뒷단 웹 앱 주소(…/exec). 비우면 공유 없음 */
window.STH_CLASSES = [];       /* 반 목록. 예: [{ v: "1-1", t: "1학년 1반" }] */
window.STH_SHARE_HOSTS = [];   /* 공유를 켤 내 사이트 호스트. 예: ["<내 계정>.github.io"] */
window.STH_MAPS_KEY = "";      /* Google Maps Embed API 키. 비우면 지도는 새 창으로 열림 */
window.STH_LOGIN = false;      /* 학생 로그인(학번·이름·PIN). 뒷단이 있어야 켤 수 있음 */
window.STH_ROOT = window.STH_ROOT || (function (s) { try { return new URL("../../", s.src).href; } catch (e) { return "/"; } })(document.currentScript || {});
