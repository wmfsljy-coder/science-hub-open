/* 기후변화와 환경생태 Ⅰ 기후와 환경생태의 특성 — 실제 자료
   r1 같은 위도인데 왜 이렇게 다를까 — 영국 콘월과 캐나다 세인트존스의 1월 기온
   r2 우리 동네는 얼마나 따뜻해졌나 — 부산 연평균 기온 44년의 추세
   r3 예시 지역 계절 — 창원의 여름은 며칠 길어졌나(기상청 창원 155)
   자료: data/climate-points.js (NASA POWER), data/cw155.js (기상청 창원 155) */
(function () {
"use strict";
var C = window.REAL_CLIM || { points: [], busan: [] };
var CO = C.points[0] || { name: "콘월", t: [], tmin: [], lat: 50.15, lng: -5.1 }, SJ = C.points[1] || { name: "세인트존스", t: [], tmin: [], lat: 47.56, lng: -52.71 };
var DJ = CO.t[0] - SJ.t[0];
var B = C.busan;
function mean(a) { return a.reduce(function (s, x) { return s + x; }, 0) / (a.length || 1); }
var FIT = (function () { var x = B.map(function (r) { return r[0]; }), y = B.map(function (r) { return r[1]; }), mx = mean(x), my = mean(y), b = 0, q = 0; x.forEach(function (v, i) { b += (v - mx) * (y[i] - my); q += (v - mx) * (v - mx); }); return { b: q ? b / q : 0, mx: mx, my: my }; })();
var DEC = FIT.b * 10;
var M = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
var SRC1 = "<small>출처: NASA 랭글리 연구소 POWER 프로젝트 기후값(2001~2020, MERRA-2 재분석) — 콘월(북위 " + CO.lat + "°, 서경 " + Math.abs(CO.lng) + "°)과 세인트존스(북위 " + SJ.lat + "°, 서경 " + Math.abs(SJ.lng) + "°) 격자의 월평균 기온. 사본은 data/climate-points.js.</small>";
var SRC2 = "<small>출처: NASA POWER 월별 자료, 부산 격자(북위 35.18°, 동경 129.04°)의 연평균 기온 1981~2024. 격자(약 50 km) 평균이라 도시 관측소 값과 조금 다릅니다. 사본은 data/climate-points.js.</small>";
var CWS = ((window.REAL_CW155 || {}).summer || []);      /* [연도, 여름 시작 "월-일", 여름 끝, 일수] */
function cwDoy(s) { return Math.round((Date.UTC(2001, +s.slice(0, 2) - 1, +s.slice(3)) - Date.UTC(2001, 0, 1)) / 864e5); }
function cwDate(d) { var t = new Date(Date.UTC(2001, 0, 1) + Math.round(d) * 864e5); return (t.getUTCMonth() + 1) + "월 " + t.getUTCDate() + "일"; }
function cwAvgS(a, f) { var s = 0; a.forEach(function (r) { s += f(r); }); return a.length ? s / a.length : 0; }
var CWA = CWS.slice(0, 10), CWB = CWS.slice(-10);
var CW_ST0 = cwAvgS(CWA, function (r) { return cwDoy(r[1]); }), CW_ST1 = cwAvgS(CWB, function (r) { return cwDoy(r[1]); });
var CW_EN0 = cwAvgS(CWA, function (r) { return cwDoy(r[2]); }), CW_EN1 = cwAvgS(CWB, function (r) { return cwDoy(r[2]); });
var CW_L0 = cwAvgS(CWA, function (r) { return r[3]; }), CW_L1 = cwAvgS(CWB, function (r) { return r[3]; }), CW_DL = CW_L1 - CW_L0;
var CW_Y0 = CWS.length ? CWS[0][0] : 1986, CW_YL = CWS.length ? CWS[CWS.length - 1][0] : 2025;
var SRC_CW = "<small>예시로 쓴 관측소: 기상청 창원(155). 우리 지역 관측소로 바꿔 써 보세요(날씨누리에서 지점만 바꾸면 됩니다). 출처: 기상청 날씨누리 과거 관측 일별 자료, 창원(155) 일평균 기온(" + CW_Y0 + " ~ " + CW_YL + "). 기상청이 계절을 나눌 때 쓰는 기준(일평균 20 °C, 9일 이동 평균)을 본떠, 9일 이동 평균이 처음 20 °C에 이른 날부터 마지막으로 20 °C 이상인 날까지를 여름으로 셌습니다. 사본은 data/cw155.js.</small>";

var K = window.sthKit, LT = K.LT;
function rcard(ctx, x, w, h, title, rows, big) {
  K.card(ctx, x, 0, w, h, title);
  var x0 = x + 16, x1 = x + w - 16, y = h - 26 * rows.length - 6;
  if (big) K.t(ctx, big[0], x1, y - 30, { s: 24, w: "900", a: "right", c: big[1] });
  rows.forEach(function (r) { K.row(ctx, r[0], r[1], x0, x1, y, r[2]); y += 26; });
}
/* 카드 위 작은 해안 블록: warm 이면 푸른 바다·초록 땅, 아니면 얼음 떠다니는 바다·눈 땅 */
function coast(ctx, ox, oy, s, warm) {
  var I = K.iso({ ox: ox, oy: oy, s: s, L: 120, D: 80 });
  ["front", "right"].forEach(function (sd, k) { I.face(ctx, sd, function (Lw) { ctx.fillStyle = k ? "#5e4530" : "#6e5238"; ctx.fillRect(0, 0, Lw, 10); ctx.fillStyle = k ? "#1f6fb0" : "#2a84c6"; ctx.fillRect(sd === "front" ? 0 : 0, 10, sd === "front" ? 60 : Lw, 8); }); });
  I.plane(ctx, 18, warm ? "#4dabf7" : "#4a7aa6", null, 0, 60, 0, 80);
  I.box(ctx, 60, 0, 10, 120, 80, 24, warm ? "#8cc46a" : "#f1f3f5", warm ? "#6e5238" : "#ced4da", warm ? "#5e4530" : "#adb5bd");
  if (warm) { I.tree(ctx, 90, 30, 24, 1); I.tree(ctx, 104, 56, 24, .9); I.house(ctx, 70, 44, 24, 12, 10, 9, "#e8590c"); }
  else { [[20, 20], [36, 52], [12, 64]].forEach(function (q) { I.box(ctx, q[0], q[1], 18, q[0] + 12, q[1] + 9, 21, "#ffffff", "#dbe4ee", "#c3cfdc"); }); I.house(ctx, 78, 40, 24, 12, 10, 9, "#495057"); }
}

window.sthLab({
  mount: "real", key: "real", result: "rReal", label: "실제 자료",
  doneNote: "정리하기 탭에서 실제 자료로 기후를 정하는 요인과 기후 변화를 설명해 보세요.",
  cases: [
  {
    id: "r1", sec: "01", tag: "실제 자료 · 기후를 정하는 요인", title: "같은 위도인데 왜 이렇게 다를까", short: "콘월과 세인트존스",
    kindPos: "tr",
    who: "🌴", name: "기후 여행가",
    say: "“영국 남서쪽 끝 콘월에는 야자수가 자라요. 그런데 대서양 건너 비슷한 위도의 캐나다 세인트존스는 늦겨울엔 북쪽에서 떠내려온 바다 얼음이 해안에 닿을 만큼 춥습니다. NASA 자료로 두 곳의 <b>월평균 기온</b>을 비교해, <b>1월 기온이 몇 °C 차이</b> 나는지 구해 주세요.”",
    predict: {
      q: "같은 위도의 두 곳이 겨울 기온이 크게 다른 까닭으로 가장 알맞은 것은?",
      options: ["㉠ 해발 고도가 달라서", "㉡ 따뜻한 해류(멕시코 만류·북대서양 해류)와 차가운 해류(래브라도 해류), 그리고 편서풍 때문에", "㉢ 해가 뜨는 시간이 달라서"],
      answer: 1
    },
    task: "두 곳의 1월 평균 기온 차이를 슬라이더로 맞추세요(± 0.5 °C).",
    build: function (stage, api) {
      var H = api.h, cv = api.canvas(300), ctx = cv.ctx, W = cv.W, g = 0;
      function draw() {
        H.paper(ctx, W, cv.H);
        K.studio(ctx, 0, 0, 620, cv.H, null);
        K.bigText(ctx, "1월 " + CO.t[0].toFixed(1) + " ℃ vs " + SJ.t[0].toFixed(1) + " ℃", 16, 34, 20, "#ffffff");
        var gr = K.chart(ctx, { x: 4, y: 44, w: 612, h: cv.H - 48, pl: 46, pb: 28, pt: 10, pr: 14, x0: 0, x1: 12, y0: -5, y1: 20, xt: 12, yt: 5, light: true, xf: function (q) { return q < 12 ? (Math.round(q) + 1) + "월" : ""; }, yf: function (q) { return Math.round(q) + "℃"; } });
        K.line(ctx, { x: gr.L, y: gr.Y(0) }, { x: gr.R, y: gr.Y(0) }, LT.line, 1.2, [4, 4]);
        K.plot(ctx, gr, CO.t.map(function (t, i) { return [i + .5, t]; }), LT.red, { w: 2.8, light: true, dots: 3.5 });
        K.plot(ctx, gr, SJ.t.map(function (t, i) { return [i + .5, t]; }), LT.blue, { w: 2.8, light: true, dots: 3.5 });
        K.t(ctx, "● " + CO.name + " (따뜻한 해류 옆)", 360, 24, { s: 11.5, w: "900", c: LT.red });
        K.t(ctx, "● " + SJ.name + " (차가운 해류 옆)", 360, 40, { s: 11.5, w: "900", c: LT.blue });
        K.line(ctx, { x: gr.X(.5), y: gr.Y(CO.t[0]) }, { x: gr.X(.5), y: gr.Y(SJ.t[0]) }, LT.orange, 2.4);
        rcard(ctx, 632, W - 632, cv.H, "같은 위도, 다른 바다", [["콘월 1월", CO.t[0].toFixed(1) + " °C", LT.red], ["세인트존스 1월", SJ.t[0].toFixed(1) + " °C", LT.blue], ["내 답 (차이)", g.toFixed(1) + " °C", LT.orange]]);
        coast(ctx, 706, 74, 0.5, true); coast(ctx, 830, 74, 0.5, false);
        K.t(ctx, "콘월", 706, 160, { s: 11, w: "900", a: "center", c: LT.red }); K.t(ctx, "세인트존스", 830, 160, { s: 11, w: "900", a: "center", c: LT.blue });
      }
      cv.canvas._redraw = draw;
      api.slider({ label: "1월 기온 차이", min: 0, max: 20, step: 0.1, value: 0, fmt: function (x) { return x.toFixed(1) + " °C"; }, onInput: function (x) { g = x; api.changed(); draw(); } });
      api.info("두 곳은 위도가 2~3° 밖에 차이 나지 않습니다. " + SRC1
        + "<div data-map='{\"id\":\"cornwall\",\"name\":\"영국 콘월 남쪽 해안\",\"lat\":50.15,\"lng\":-5.07,\"zoom\":12,\"ask\":\"이 해안은 어느 바다(대서양·영국 해협)를 향하고 있나요? 마을이 바다에서 몇 km 안에 있는지 재어 보고, 바다가 겨울 기온에 주는 영향과 연결해 적어 보세요.\"}'></div>");
      draw();
      return {
        judge: function () {
          if (Math.abs(g - DJ) <= 0.5 + 1e-9) return { ok: true, msg: CO.t[0].toFixed(1) + " − (" + SJ.t[0].toFixed(1) + ") ≈ " + DJ.toFixed(1) + " °C — 같은 위도라도 1월 기온이 10 °C 넘게 다릅니다." };
          return { ok: false, msg: g.toFixed(1) + " °C는 " + (g < DJ ? "작습니다" : "큽니다") + ". 음수를 빼면 더하기가 돼요." };
        }
      };
    },
    hints: ["세인트존스의 1월 기온은 0 °C 아래입니다.", CO.t[0].toFixed(1) + " − (" + SJ.t[0].toFixed(1) + ") = ?"],
    solution: "약 <b>" + DJ.toFixed(1) + " °C</b>.",
    why: "기후는 위도만으로 정해지지 않습니다. 콘월은 멕시코 만류에서 이어지는 따뜻한 <b>북대서양 해류</b>가 지나는 바다 옆에 있고, 1년 내내 부는 <b>편서풍</b>이 그 바다의 따뜻한 공기를 육지로 실어 옵니다. 세인트존스 앞바다에는 북극에서 내려오는 차가운 <b>래브라도 해류</b>가 흐르고, 편서풍이 차가운 대륙의 공기를 몰고 옵니다.<br>"
      + "이렇게 해류·바람·바다와 육지의 분포·지형이 함께 기후를 만듭니다. 기후가 다르면 그곳에 사는 생물도 달라져, 같은 위도에서도 야자수와 얼음 바다가 나뉩니다."
  },
  {
    id: "r2", sec: "03", tag: "실제 자료 · 우리 동네의 기후 변화", title: "부산은 얼마나 따뜻해졌나", short: "부산의 온난화",
    kind: "obs calc",
    kindPos: "tr",
    who: "🌡️", name: "지역 기후 연구소",
    say: "“부산 격자의 1981~2024년 <b>연평균 기온</b>이에요. 해마다 오르내리지만 긴 흐름이 보이나요? 직선을 맞춰 <b>10년마다 몇 °C 올랐는지</b> 구해 주세요.”",
    predict: {
      q: "지난 40여 년 동안 부산의 연평균 기온은?",
      options: ["㉠ 거의 변하지 않았다", "㉡ 해마다 오르내리지만 긴 흐름으로는 꾸준히 올랐다", "㉢ 10년에 3 °C씩 올랐다"],
      answer: 1
    },
    task: "직선의 기울기(10년마다 기온 변화)를 맞추세요(± 0.05 °C).",
    build: function (stage, api) {
      var H = api.h, cv = api.canvas(300), ctx = cv.ctx, W = cv.W, sl = 0;
      function draw() {
        H.paper(ctx, W, cv.H);
        K.studio(ctx, 0, 0, 620, cv.H, null);
        K.bigText(ctx, (sl >= 0 ? "+" : "") + sl.toFixed(2) + " ℃ / 10년", 16, 34, 22, "#ffffff");
        K.t(ctx, "부산 격자 연평균 기온 1981~2024", 604, 28, { s: 11.5, w: "800", a: "right", c: LT.mute });
        var gr = K.chart(ctx, { x: 4, y: 44, w: 612, h: cv.H - 48, pl: 46, pb: 28, pt: 10, pr: 14, x0: 1980, x1: 2026, y0: 12.5, y1: 16.5, xt: 5, yt: 4, light: true, xf: function (q) { return String(Math.round(q)); }, yf: function (q) { return q.toFixed(0) + "℃"; } });
        B.forEach(function (r) { K.planet(ctx, gr.X(r[0]), gr.Y(r[1]), 3.8, "#74c0fc", "#1864ab"); });
        K.plot(ctx, gr, [[1981, FIT.my + sl / 10 * (1981 - FIT.mx)], [2024, FIT.my + sl / 10 * (2024 - FIT.mx)]], LT.orange, { w: 3, light: true });
        rcard(ctx, 632, W - 632, cv.H, "바닷가 도시 부산", [["내 기울기", (sl >= 0 ? "+" : "") + sl.toFixed(2) + " °C/10년", LT.orange], ["1981 → 2024 (43년)", (sl * 4.3 >= 0 ? "+" : "") + (sl * 4.3).toFixed(1) + " °C", LT.ink]]);
        coast(ctx, 766, 80, 0.75, true);
        K.t(ctx, "점 하나 = 한 해의 평균", 650, 200, { s: 11, w: "800", c: LT.mute });
      }
      cv.canvas._redraw = draw;
      api.slider({ label: "10년마다 기온 변화", min: -0.5, max: 1, step: 0.01, value: 0, fmt: function (x) { return (x >= 0 ? "+" : "") + x.toFixed(2) + " °C"; }, onInput: function (x) { sl = x; api.changed(); draw(); } });
      api.info("점들 한가운데를 지나는 직선을 찾으세요. " + SRC2);
      draw();
      return {
        judge: function () {
          if (Math.abs(sl - DEC) <= 0.05 + 1e-9) return { ok: true, msg: "가장 잘 맞는 기울기는 약 +" + DEC.toFixed(2) + " °C / 10년 — 1981~2024년 43년 동안 약 " + (DEC * 4.3).toFixed(1) + " °C 올랐습니다." };
          return { ok: false, msg: (sl >= 0 ? "+" : "") + sl.toFixed(2) + " 는 " + (sl < DEC ? "너무 완만합니다" : "너무 가파릅니다") + "." };
        }
      };
    },
    hints: ["가장 잘 맞는 직선은 1981년 약 13.4 °C, 2024년 약 14.6 °C 근처를 지납니다. 맨 끝 2023~2024년의 높은 점에만 맞추지 마세요.", "약 1.2 °C ÷ 4.3(십 년 단위) ≈ ?"],
    solution: "약 <b>+" + DEC.toFixed(2) + " °C / 10년</b>.",
    why: "부산의 기온은 해마다 날씨에 따라 오르내리지만, 40여 년의 추세는 10년에 약 0.3 °C씩 올라 전 지구 평균(10년에 약 0.2 °C)보다 조금 빠릅니다. 기온이 오르면 봄꽃이 일찍 피고, 남쪽에 살던 생물이 북쪽으로 올라오며, 겨울잠·번식 시기가 달라지는 등 생태계가 바뀝니다.<br>"
      + "남방노랑나비·연분홍실잠자리처럼 남쪽에 살던 곤충이 우리나라에서 점점 북쪽으로 발견되는 것도 이런 기온 변화와 관련이 있습니다. ※ 격자 평균값이라 도시의 열섬 효과는 거의 들어 있지 않습니다."
  },
  {
    id: "r3", sec: "03", tag: "실제 자료 · 예시 지역 계절", title: "창원의 여름은 며칠 길어졌나", short: "여름 길이",
    kind: "obs calc",
    kindPos: "br",
    who: "📍", name: "창원기상대(기상청)",
    say: "“기상청은 하루 평균 기온이 <b>20 °C 이상</b>인 때를 여름으로 봅니다. 하루하루는 들쭉날쭉하니 앞뒤 나흘씩 아홉 날을 평균(9일 이동 평균)해서 따져요. 아래 점 하나가 한 해이고, 아래 칸은 <b>여름이 시작한 날</b>, 위 칸은 <b>끝난 날</b>이에요. 검은 막대는 10년 평균입니다. 예시로 고른 <b>창원기상대</b>(기상청 155)의 처음 10년과 마지막 10년을 비교해, 여름이 며칠 길어졌는지 구해 주세요.”",
    predict: {
      q: "여름이 길어졌다면, 어느 쪽에서 길어졌을까요?",
      options: ["㉠ 시작은 그대로이고 끝만 늦어졌다", "㉡ 시작이 당겨지고 끝도 늦어졌는데, 시작 쪽이 더 많이 당겨졌다", "㉢ 끝은 그대로이고 시작만 당겨졌다"],
      answer: 1
    },
    task: "오른쪽 평균 시작일·끝난 날을 읽고 <b>마지막 10년의 여름이 처음 10년보다 며칠 긴지</b> 슬라이더로 맞추세요(± 1일).",
    build: function (stage, api) {
      var H = api.h, cv = api.canvas(300), ctx = cv.ctx, W = cv.W, dd = 0;
      var x0 = 70, x1 = 640, y0 = 20, y1 = 262, n = CWS.length || 1, bw = (x1 - x0) / n;
      function YE(d) { return y0 + 8 + (292 - d) / 37 * 100; }      /* 위 칸: 여름이 끝난 날(늦을수록 위) */
      function YS(d) { return y1 - 4 - (d - 130) / 33 * 100; }      /* 아래 칸: 여름이 시작한 날(이를수록 아래) */
      function draw() {
        H.paper(ctx, W, cv.H); K.studio(ctx, 0, 0, 664, cv.H, null);
        ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); H.axes(ctx, x0, y0, x1, y1);
        [["9월 15일", 257], ["10월 1일", 273], ["10월 15일", 287]].forEach(function (m) { H.text(ctx, m[0], x0 - 8, YE(m[1]) + 4, { s: 10, a: "right", c: H.v("--mist") }); H.dash(ctx, x0, YE(m[1]), x1, YE(m[1]), H.v("--line"), 0.5); });
        [["5월 15일", 134], ["6월 1일", 151], ["6월 10일", 160]].forEach(function (m) { H.text(ctx, m[0], x0 - 8, YS(m[1]) + 4, { s: 10, a: "right", c: H.v("--mist") }); H.dash(ctx, x0, YS(m[1]), x1, YS(m[1]), H.v("--line"), 0.5); });
        H.text(ctx, "여름이 끝난 날 ↑ 늦어짐", x0 + 6, y0 + 4, { s: 11, w: "800", c: H.v("--mist") });
        H.text(ctx, "여름이 시작한 날 ↓ 일러짐", x0 + 6, YS(163) - 4, { s: 11, w: "800", c: H.v("--mist") });
        function X(i) { return x0 + i * bw + bw / 2; }
        H.line(ctx, CWS.map(function (r, i) { return [X(i), YE(cwDoy(r[2]))]; }), H.v("--line"), 1);
        H.line(ctx, CWS.map(function (r, i) { return [X(i), YS(cwDoy(r[1]))]; }), H.v("--line"), 1);
        CWS.forEach(function (r, i) {
          var first = i < 10, last = i >= n - 10, col = first ? H.v("--brand") : last ? H.v("--coral-700") : H.v("--mist");
          H.dot(ctx, X(i), YE(cwDoy(r[2])), 3.2, col); H.dot(ctx, X(i), YS(cwDoy(r[1])), 3.2, col);
          if (r[0] % 5 === 0) H.text(ctx, r[0], X(i), y1 + 15, { s: 10, a: "center", c: H.v("--mist") });
        });
        [[0, CW_ST0, CW_EN0], [n - 10, CW_ST1, CW_EN1]].forEach(function (p) {
          H.line(ctx, [[X(p[0]) - 4, YE(p[2])], [X(p[0] + 9) + 4, YE(p[2])]], H.v("--ink"), 3);
          H.line(ctx, [[X(p[0]) - 4, YS(p[1])], [X(p[0] + 9) + 4, YS(p[1])]], H.v("--ink"), 3);
        });
        K.card(ctx, 674, 0, W - 674, cv.H, "창원의 여름 달력");
        var mx = CWS.reduce(function (p, r) { return r[3] > p[3] ? r : p; }, [0, "", "", 0]);
        [["처음 10년 평균", cwDate(CW_ST0) + " ~ " + cwDate(CW_EN0), LT.blue], ["마지막 10년 평균", cwDate(CW_ST1) + " ~ " + cwDate(CW_EN1), LT.red], ["가장 긴 여름", mx[0] + "년 " + mx[3] + "일", LT.ink]].forEach(function (r, k) { K.t(ctx, r[0], 690, 156 + k * 40, { s: 11.5, w: "700", c: LT.mute }); K.t(ctx, r[1], 690, 174 + k * 40, { s: 13, w: "900", c: r[2] }); });
        K.t(ctx, "+" + dd + "일", W - 18, 110, { s: 26, w: "900", a: "right", c: LT.orange }); K.t(ctx, "내 답", 690, 110, { s: 12, w: "800", c: LT.mute });
        /* 달력 미니어처: 두 기간의 여름 띠 */
        var bx0 = 690, bx1 = W - 18; function BX(d) { return bx0 + (d - 120) / 180 * (bx1 - bx0); }
        [[CW_ST0, CW_EN0, LT.blue, 52], [CW_ST1, CW_EN1, LT.red, 70]].forEach(function (b) { ctx.fillStyle = "#e3e9f1"; ctx.beginPath(); ctx.roundRect(bx0, b[3], bx1 - bx0, 10, 5); ctx.fill(); ctx.fillStyle = b[2]; ctx.beginPath(); ctx.roundRect(BX(b[0]), b[3], BX(b[1]) - BX(b[0]), 10, 5); ctx.fill(); });
      }
      cv.canvas._redraw = draw;
      api.slider({ label: "여름이 길어진 날 수", min: 0, max: 25, step: 1, value: 0, fmt: function (x) { return "+" + x + "일"; }, onInput: function (x) { dd = x; api.changed(); draw(); } });
      api.info("시작이 며칠 당겨졌는지와 끝이 며칠 늦어졌는지를 따로 구해 더하세요. 해마다 길이가 크게 달라서(가장 짧은 해와 긴 해가 한 달 넘게 차이) 10년씩 묶어 평균을 냅니다. " + SRC_CW
        + "<div data-link='{\"id\":\"kma-cw155\",\"title\":\"(예시 지점) 창원 과거 관측 일별 자료\",\"src\":\"기상청 날씨누리\",\"url\":\"https://www.weather.go.kr/w/weather/land/past-obs/obs-by-day.do?stn=155&obs=1\",\"ask\":\"올해 5월 말과 10월 초를 골라, 하루 평균 기온이 20 °C를 넘은 날이 며칠인지 세어 오세요. 올해 여름은 아직 이어지고 있을까요?\"}'></div>");
      draw();
      return {
        judge: function () {
          if (Math.abs(dd - CW_DL) <= 1) return { ok: true, msg: "시작이 " + Math.round(CW_ST0 - CW_ST1) + "일쯤 당겨지고 끝이 " + Math.round(CW_EN1 - CW_EN0) + "일쯤 늦어져, 여름이 " + CW_L0.toFixed(0) + "일 → " + CW_L1.toFixed(0) + "일로 약 " + CW_DL.toFixed(0) + "일 길어졌습니다." };
          if (Math.abs(dd - (CW_ST0 - CW_ST1)) <= 1 || Math.abs(dd - (CW_EN1 - CW_EN0)) <= 1) return { ok: false, msg: "한쪽만 셌습니다. 시작이 당겨진 날과 끝이 늦어진 날을 더하세요." };
          return { ok: false, msg: "+" + dd + "일은 " + (dd < CW_DL ? "적습니다" : "많습니다") + ". 두 기간의 시작일 차이와 끝난 날 차이를 각각 구해 보세요." };
        }
      };
    },
    hints: ["시작: " + cwDate(CW_ST0) + " → " + cwDate(CW_ST1) + "은 며칠 당겨진 것인가요?", "끝: " + cwDate(CW_EN0) + " → " + cwDate(CW_EN1) + "은 며칠 늦어진 것인가요? 둘을 더하세요."],
    solution: "처음 10년 평균 " + CW_L0.toFixed(0) + "일, 마지막 10년 평균 " + CW_L1.toFixed(0) + "일 → <b>약 " + CW_DL.toFixed(0) + "일</b> 길어졌습니다.",
    why: "40년 사이에 창원의 여름은 일주일 넘게 길어졌고, 주로 <b>봄 쪽에서 일찍 시작</b>하는 방식으로 늘었습니다. 여름이 길어지면 벚꽃이 일찍 피는 것처럼 생물의 달력(꽃 피는 때, 곤충이 깨어나는 때, 철새가 오가는 때)이 함께 움직이고, 서로 때가 어긋나는 일이 생길 수 있습니다.<br>"
      + "※ 같은 자료에서 연평균 기온은 거의 그대로였습니다. 여름은 길고 더워졌지만 겨울이 오히려 조금 추워졌기 때문입니다. 평균 하나만 보지 말고 계절과 극단을 함께 보아야 하는 까닭입니다. 관측소 한 곳의 기록이므로 위의 부산 자료처럼 다른 곳과 견주어 보세요."
  }
  ]
});
})();
