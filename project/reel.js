/* ============================================================
   REEL FINANZA — logica reel 9:16
   - scaling/letterbox
   - dati + persistenza localStorage
   - sparkline da array
   - timeline animazioni (count-up, draw, reveal)
   - mini-form + record mode
   ============================================================ */
(function () {
  "use strict";

  const LS_KEY = "reelfinanza.data.v1";

  const DEFAULTS = {
    handle: "@reelfinanza",
    ticker: "NVDA",
    company: "NVIDIA Corporation",
    changePct: 4.54,
    price: "141.22",
    currency: "$",
    date: "", // vuoto = oggi
    description:
      "Leader nei chip GPU per l'intelligenza artificiale. Oggi corre dopo trimestrali sopra le attese e una domanda record per i data center.",
    prices: [
      128.4, 127.9, 129.1, 128.2, 130.0, 131.4, 130.8, 132.6, 133.1, 132.4,
      134.0, 135.7, 135.1, 136.9, 138.2, 137.6, 139.4, 140.1, 139.5, 141.22,
    ],
  };

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const MONTHS = ["GEN","FEB","MAR","APR","MAG","GIU","LUG","AGO","SET","OTT","NOV","DIC"];

  function todayLabel() {
    const d = new Date();
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }

  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
    } catch (e) {}
    return Object.assign({}, DEFAULTS);
  }
  function save(d) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch (e) {}
  }

  let data = load();

  // ---------- scaling ----------
  function fit() {
    const reel = $("#reel");
    const vw = window.innerWidth, vh = window.innerHeight;
    const s = Math.min(vw / 1080, vh / 1920);
    reel.style.transform = `translate(-50%,-50%) scale(${s})`;
  }
  window.addEventListener("resize", fit);

  // ---------- easing ----------
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  // ---------- sparkline ----------
  function buildSparkline(prices, positive) {
    const W = 940, H = 300, pad = 8;
    const min = Math.min(...prices), max = Math.max(...prices);
    const range = max - min || 1;
    const n = prices.length;
    const x = (i) => pad + (i / (n - 1)) * (W - pad * 2);
    const y = (v) => H - pad - ((v - min) / range) * (H - pad * 2 - 30) - 15;

    const pts = prices.map((v, i) => [x(i), y(v)]);
    const linePath = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const areaPath = linePath + ` L ${pts[n-1][0].toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
    const col = positive ? "var(--up)" : "var(--down)";
    const gid = positive ? "gradUp" : "gradDn";
    const last = pts[n - 1];

    return `
      <svg id="sparkSvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:100%;overflow:visible">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${col}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${col}" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path id="sparkArea" d="${areaPath}" fill="url(#${gid})" opacity="0"/>
        <path id="sparkLine" d="${linePath}" fill="none" stroke="${col}" stroke-width="5"
              stroke-linecap="round" stroke-linejoin="round"
              style="filter:drop-shadow(0 0 14px ${positive ? 'rgba(0,229,138,.55)' : 'rgba(255,77,82,.5)'})"/>
        <circle id="sparkDot" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="11" fill="${col}" opacity="0"/>
        <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="11" fill="none"
                stroke="${col}" stroke-width="3" opacity="0" id="sparkPulse"/>
      </svg>`;
  }

  // ---------- render static content ----------
  function render() {
    const positive = data.changePct >= 0;
    document.documentElement.dataset.dir = positive ? "up" : "down";

    $("#r-handle").textContent = data.handle || "";
    $("#r-date").textContent = data.date && data.date.trim() ? data.date : todayLabel();
    $("#r-ticker").textContent = (data.ticker || "").toUpperCase();
    $("#r-company").textContent = (data.company || "").toUpperCase();
    $("#r-company2").textContent = data.company || "";
    $("#r-desc").textContent = data.description || "";

    const sign = positive ? "+" : "−";
    $("#r-pricePill").innerHTML =
      `<span class="cur">${data.currency || "$"}</span>${data.price || ""}`;

    // arrow direction
    $("#r-arrow").classList.toggle("down", !positive);

    // sparkline
    $("#r-spark").innerHTML = buildSparkline(data.prices, positive);

    // store target for count-up
    $("#r-number").dataset.target = String(Math.abs(data.changePct));
    $("#r-number").dataset.sign = sign;

    // initial number text (0)
    setNumber(0, sign);

    // logo initial label
    const slot = $("#r-logoslot");
    if (slot) slot.setAttribute("placeholder", "logo");
  }

  function setNumber(val, sign) {
    const txt = sign + val.toFixed(2) + "%";
    $("#r-number").textContent = txt;
  }

  // ---------- timeline ----------
  let rafIds = [];
  let timers = [];
  function clearTimeline() {
    rafIds.forEach((id) => cancelAnimationFrame(id));
    timers.forEach((t) => clearTimeout(t));
    rafIds = []; timers = [];
  }
  const wait = (ms, fn) => timers.push(setTimeout(fn, ms));

  function animateCount(target, sign, dur) {
    const el = $("#r-number");
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const v = easeOutExpo(t) * target;
      setNumber(v, sign);
      if (t < 1) rafIds.push(requestAnimationFrame(step));
      else setNumber(target, sign);
    }
    rafIds.push(requestAnimationFrame(step));
  }

  function drawPath(pathEl, dur, ease = easeOutCubic) {
    const len = pathEl.getTotalLength();
    pathEl.style.strokeDasharray = len;
    pathEl.style.strokeDashoffset = len;
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      pathEl.style.strokeDashoffset = len * (1 - ease(t));
      if (t < 1) rafIds.push(requestAnimationFrame(step));
    }
    rafIds.push(requestAnimationFrame(step));
  }

  function play() {
    clearTimeline();
    const reel = $("#reel");
    reel.classList.remove("playing");
    // force reflow to restart CSS reveals
    void reel.offsetWidth;
    reel.classList.add("playing");

    const sign = $("#r-number").dataset.sign;
    const target = parseFloat($("#r-number").dataset.target) || 0;
    setNumber(0, sign);

    // count-up
    wait(820, () => animateCount(target, sign, 1700));

    // sparkline draw
    wait(1000, () => {
      const line = $("#sparkLine");
      if (line) drawPath(line, 1800);
    });
    wait(1700, () => {
      const area = $("#sparkArea");
      if (area) area.style.opacity = "1";
      const dot = $("#sparkDot");
      if (dot) dot.style.opacity = "1";
      const pulse = $("#sparkPulse");
      if (pulse) pulse.classList.add("pulsing");
    });

    // through-line (MARGIN style) draw
    wait(1250, () => {
      const tl = $("#throughLine");
      if (tl) drawPath(tl, 850);
      const ah = $("#throughArrow");
      if (ah) wait(0, () => drawPath(ah, 350));
    });
  }

  // ---------- record mode ----------
  function setRecord(on) {
    document.body.classList.toggle("recording", on);
    if (on) play();
  }

  // ---------- form ----------
  function openForm(on) {
    $("#panel").classList.toggle("open", on);
    if (on) fillForm();
  }
  function fillForm() {
    $("#f-handle").value = data.handle || "";
    $("#f-ticker").value = data.ticker || "";
    $("#f-company").value = data.company || "";
    $("#f-change").value = data.changePct;
    $("#f-price").value = data.price || "";
    $("#f-currency").value = data.currency || "$";
    $("#f-date").value = data.date || "";
    $("#f-desc").value = data.description || "";
    $("#f-prices").value = (data.prices || []).join(", ");
  }
  function applyForm() {
    const prices = $("#f-prices").value
      .split(/[,\s]+/).map((x) => parseFloat(x)).filter((x) => !isNaN(x));
    data = {
      handle: $("#f-handle").value.trim(),
      ticker: $("#f-ticker").value.trim(),
      company: $("#f-company").value.trim(),
      changePct: parseFloat($("#f-change").value) || 0,
      price: $("#f-price").value.trim(),
      currency: $("#f-currency").value.trim() || "$",
      date: $("#f-date").value.trim(),
      description: $("#f-desc").value.trim(),
      prices: prices.length >= 2 ? prices : DEFAULTS.prices,
    };
    save(data);
    render();
    fit();
    play();
  }

  // ---------- init ----------
  function init() {
    render();
    fit();

    $("#btn-replay").addEventListener("click", play);
    $("#btn-data").addEventListener("click", () => openForm(!$("#panel").classList.contains("open")));
    $("#btn-rec").addEventListener("click", () => setRecord(true));
    $("#panel-close").addEventListener("click", () => openForm(false));
    $("#f-apply").addEventListener("click", applyForm);

    // exit record mode
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { setRecord(false); openForm(false); }
    });
    $("#rec-exit").addEventListener("click", () => setRecord(false));

    // first play
    wait(250, play);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
