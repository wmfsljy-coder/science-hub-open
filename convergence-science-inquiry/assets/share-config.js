/* 우리 반 공유·학생 로그인 설정 — 이 파일은 고치지 마세요. 선생님이 고치는 파일은 저장소 뿌리의 class-config.js 하나입니다(KIT.md).
   화면(index.html)이 class-config.js 를 이 파일보다 먼저 부르고, 여기서는 그 값을 검사해 엔진(share.js·account.js …)이 쓰는 꼴로 정리합니다.
   class-config.js 가 없거나 비어 있으면 모두 꺼짐 — 수업 내용은 모두 되고 학생 기록은 학생 기기에만 남습니다.
   12과목 <과목>/assets/share-config.js 와 뿌리 assets/share-config.js 는 같은 파일입니다. */
window.STH_SHARE_URL = typeof window.STH_SHARE_URL === "string" ? window.STH_SHARE_URL.trim() : "";
window.STH_CLASSES = Array.isArray(window.STH_CLASSES) ? window.STH_CLASSES : [];
window.STH_LOGIN = window.STH_LOGIN === true && !!window.STH_SHARE_URL;
window.STH_SHARE_HOSTS = [location.hostname];   /* 내 사이트 주소에서만(저장소를 복사해도 그 사이트의 class-config.js 를 따름) */
window.STH_MAPS_KEY = "";                      /* 지도는 새 창으로 열림 */
window.STH_ROOT = window.STH_ROOT || (function (s) { try { return new URL("../../", s.src).href; } catch (e) { return "/"; } })(document.currentScript || {});
