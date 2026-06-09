/* ============================================================
   REEL FINANZA — canvas renderer (v3)
   - numero verde = hook immediato (frame 0)
   - timeline configurabile via Tweaks
   - sfondo pre-renderizzato offscreen (export fluido)
   - sparkline AUTO o manuale, export video MP4/WEBM
   ============================================================ */
(function () {
  "use strict";

  const LS_KEY = "reelfinanza.data.v2";
  const LS_LOGO = "reelfinanza.logo.v2";
  const W = 1080, H = 1920, PAD = 84;

  const UP = "#00E58A", DOWN = "#FF4D52";
  const BG = "#070a0c", BG2 = "#06120c", INK = "#f4f7f6", MUTED = "#79828d", LINE = "#1c2128";
  const MONTHS = ["GEN","FEB","MAR","APR","MAG","GIU","LUG","AGO","SET","OTT","NOV","DIC"];

  // ---- tweak defaults (mirror reel-tweaks.jsx) ----
  const TW = window.__reelTweaks = window.__reelTweaks || {
    hook: "numero", countSec: 1.5, accentUp: "#00E58A", bg: "nero",
    numSize: 212, grid: true, badge: true,
  };

  const DEFAULTS = {
    handle: "@reelfinanza", ticker: "NVDA", company: "NVIDIA Corporation",
    changePct: 4.54, price: "141.22", currency: "$", date: "",
    description: "Leader nei chip GPU per l'intelligenza artificiale. Oggi corre dopo trimestrali sopra le attese e una domanda record per i data center.",
    chartMode: "auto", prices: [], duration: 8,
  };

  let D = load();
  let logoImg = null;

  // ---------- utils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeInOut = (t) => (t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2);

  function load() {
    try { const r = localStorage.getItem(LS_KEY); if (r) return Object.assign({}, DEFAULTS, JSON.parse(r)); } catch(e){}
    return Object.assign({}, DEFAULTS);
  }
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(D)); } catch(e){} }

  function fmtDate(d) { return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }
  function lastCloseLabel() {
    const d = new Date(); d.setDate(d.getDate() - 1);
    const wd = d.getDay(); if (wd === 0) d.setDate(d.getDate() - 2); if (wd === 6) d.setDate(d.getDate() - 1);
    return fmtDate(d);
  }
  function dateText() { return (D.date && D.date.trim()) ? D.date.trim() : lastCloseLabel(); }
  const positive = () => D.changePct >= 0;
  const accent = () => (positive() ? (TW.accentUp || UP) : DOWN);

  // ---------- sparkline series ----------
  function hashStr(s) { let h = 2166136261 >>> 0; for (let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function genSeries(seedStr, changePct, n = 26) {
    let seed = hashStr(seedStr || "x") || 1;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const up = changePct >= 0, drift = Math.max(0.012, Math.abs(changePct) / 100), pts = [];
    for (let i = 0; i < n; i++) {
      const trend = (i / (n - 1)) * drift * (up ? 1 : -1);
      const noise = (rnd() - 0.5) * drift * 0.55;
      pts.push(1 + trend + noise);
    }
    pts[0] = 1; pts[n - 1] = 1 + drift * (up ? 1 : -1) + (up ? 0.015 : -0.015);
    return pts;
  }
  function series() {
    if (D.chartMode === "manual" && D.prices && D.prices.length >= 2) return D.prices;
    return genSeries(D.ticker + "|" + D.changePct, D.changePct);
  }

  // ---------- canvas ----------
  const canvas = $("#cv");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  function fit() {
    const stage = $("#stage");
    const s = Math.min(stage.clientWidth / W, stage.clientHeight / H);
    canvas.style.width = W * s + "px"; canvas.style.height = H * s + "px";
  }
  window.addEventListener("resize", fit);

  // ---------- offscreen background (perf) ----------
  let bgCanvas, bgCtx, bgKey = "";
  function renderBg() {
    if (!bgCanvas) { bgCanvas = document.createElement("canvas"); bgCanvas.width = W; bgCanvas.height = H; bgCtx = bgCanvas.getContext("2d"); }
    const ac = accent(), b = bgCtx;
    b.clearRect(0, 0, W, H);
    b.fillStyle = TW.bg === "verde" ? BG2 : BG; b.fillRect(0, 0, W, H);
    const g = b.createRadialGradient(W/2, 560, 60, W/2, 560, 780);
    g.addColorStop(0, hexA(ac, positive() ? 0.17 : 0.18)); g.addColorStop(1, "rgba(0,0,0,0)");
    b.fillStyle = g; b.fillRect(0, 0, W, 1220);
    if (TW.grid) {
      b.strokeStyle = "rgba(120,130,140,0.06)"; b.lineWidth = 1;
      for (let x = 0; x <= W; x += 120) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x, 1100); b.stroke(); }
      for (let y = 0; y <= 1100; y += 120) { b.beginPath(); b.moveTo(0, y); b.lineTo(W, y); b.stroke(); }
    }
    bgKey = bgKeyNow();
  }
  function bgKeyNow() { return [TW.bg, TW.grid, accent(), positive()].join("|"); }

  // ---------- timeline (hook-driven) ----------
  let SEQ = buildSeq();
  function buildSeq() {
    const cMs = clamp((TW.countSec || 1.5) * 1000, 700, 3200);
    const afterCount = (lead) => lead + cMs;
    const P = {
      // [start, dur]; spark=[reveal, drawStart, drawDur]; through=[start, dur]
      numero: () => ({
        number:[120,420], count:[180,cMs], through:[Math.max(760,180+cMs*0.55),820],
        badge:[560,480], top:[680,420], ticker:[800,560], comp:[1100,460],
        price:[afterCount(180)+240,460], spark:[1040,1140,2200], card:[afterCount(180)+760,640],
      }),
      ticker: () => ({
        number:[820,420], count:[880,cMs], through:[Math.max(1420,880+cMs*0.55),820],
        badge:[560,460], top:[80,400], ticker:[150,600], comp:[560,460],
        price:[afterCount(880)+240,460], spark:[1260,1360,2200], card:[afterCount(880)+760,640],
      }),
      badge: () => ({
        number:[1020,420], count:[1080,cMs], through:[Math.max(1620,1080+cMs*0.55),820],
        badge:[80,520], top:[380,420], ticker:[660,560], comp:[960,460],
        price:[afterCount(1080)+240,460], spark:[1420,1520,2100], card:[afterCount(1080)+760,640],
      }),
    };
    return (P[TW.hook] || P.numero)();
  }

  // ---------- draw helpers ----------
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function text(str, x, y, font, color, align = "left", ls = "0px") {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic";
    ctx.letterSpacing = ls; ctx.fillText(str, x, y); ctx.letterSpacing = "0px";
  }
  function block(t, seg, fn) {
    const p = clamp((t - seg[0]) / seg[1], 0, 1), e = easeOutCubic(p);
    ctx.save(); ctx.globalAlpha = e; ctx.translate(0, (1 - e) * 38); fn(e); ctx.restore();
  }
  function partialPolyline(pts, f, stroke, width, glow) {
    if (f <= 0) return pts[0];
    const segN = pts.length - 1, pos = f * segN, last = Math.min(segN, Math.floor(pos)), frac = pos - last;
    const drawn = pts.slice(0, last + 1).map(p => p.slice());
    let endPt = pts[last];
    if (last < segN) { const a = pts[last], b = pts[last + 1]; endPt = [a[0]+(b[0]-a[0])*frac, a[1]+(b[1]-a[1])*frac]; drawn.push(endPt); }
    ctx.save();
    if (glow) { ctx.shadowColor = stroke; ctx.shadowBlur = 22; }
    ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath(); drawn.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.restore();
    return endPt;
  }

  // ---------- main draw ----------
  function draw(t) {
    if (bgKey !== bgKeyNow()) renderBg();
    ctx.drawImage(bgCanvas, 0, 0);

    // top bar
    block(t, SEQ.top, () => {
      ctx.font = "700 30px 'Space Mono'";
      const hw = ctx.measureText(D.handle).width + 44;
      ctx.fillStyle = "#11161b"; rrect(PAD, 44, hw, 60, 30); ctx.fill();
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; rrect(PAD, 44, hw, 60, 30); ctx.stroke();
      text(D.handle, PAD + 22, 84, "700 30px 'Space Mono'", INK);
      text("NASDAQ · NYSE", W - PAD, 84, "700 26px 'Space Mono'", MUTED, "right", "2px");
    });

    // badge
    if (TW.badge) block(t, SEQ.badge, () => {
      const ac = accent(), label = "TOP PERFORMER", label2 = "WALL STREET";
      ctx.font = "800 40px Archivo"; ctx.letterSpacing = "1px";
      const w1 = ctx.measureText(label).width, w2 = ctx.measureText(label2).width;
      const dot = 54, padx = 30, bw = w1 + w2 + dot + padx * 2, by = 156, bh = 92;
      ctx.fillStyle = ac; rrect(PAD, by, bw, bh, 16); ctx.fill();
      ctx.letterSpacing = "1px";
      text(label, PAD + padx, by + 60, "800 40px Archivo", "#04130c");
      ctx.fillStyle = "rgba(4,19,12,0.55)"; ctx.beginPath(); ctx.arc(PAD + padx + w1 + dot/2, by + bh/2, 7, 0, 7); ctx.fill();
      text(label2, PAD + padx + w1 + dot, by + 60, "800 40px Archivo", "#04130c");
      ctx.letterSpacing = "0px";
      text("CHIUSURA · " + dateText(), PAD + 4, by + bh + 56, "700 30px 'Space Mono'", MUTED, "left", "2px");
    }); else block(t, SEQ.badge, () => {
      text("CHIUSURA · " + dateText(), PAD + 4, 210, "700 30px 'Space Mono'", MUTED, "left", "2px");
    });

    // ticker
    block(t, SEQ.ticker, () => {
      ctx.save();
      const grad = ctx.createLinearGradient(0, 360, 0, 540);
      grad.addColorStop(0, "#ffffff"); grad.addColorStop(1, "#cdd4db");
      text((D.ticker||"").toUpperCase(), PAD, 540, "900 198px Archivo", "#fff", "left", "-7px");
      ctx.fillStyle = grad; ctx.globalCompositeOperation = "source-atop";
      text((D.ticker||"").toUpperCase(), PAD, 540, "900 198px Archivo", "#fff", "left", "-7px");
      ctx.restore();
    });
    block(t, SEQ.comp, () => {
      text((D.company||"").toUpperCase(), PAD + 4, 600, "700 32px 'Space Mono'", MUTED, "left", "9px");
    });

    drawHero(t);

    // price
    block(t, SEQ.price, () => {
      ctx.font = "700 46px 'Space Mono'";
      const cur = (D.currency||"$") + " ", full = cur + (D.price||"");
      const tw = ctx.measureText(full).width, bx = PAD, by = 1010, bh = 78, bw = tw + 56;
      ctx.fillStyle = "#11161b"; rrect(bx, by, bw, bh, 18); ctx.fill();
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; rrect(bx, by, bw, bh, 18); ctx.stroke();
      text(cur, bx + 28, by + 53, "700 46px 'Space Mono'", MUTED);
      const cw = ctx.measureText(cur).width;
      text(D.price||"", bx + 28 + cw, by + 53, "700 46px 'Space Mono'", INK);
      text("PREZZO · CHIUSURA", bx + bw + 26, by + 53, "700 26px 'Space Mono'", MUTED, "left", "2px");
    });

    drawSpark(t);
    drawCard(t);
  }

  function drawHero(t) {
    const ac = accent(), pos = positive();
    const target = Math.abs(D.changePct);
    const p = clamp((t - SEQ.count[0]) / SEQ.count[1], 0, 1);
    const val = easeOutExpo(p) * target;
    const sign = pos ? "+" : "−", str = sign + val.toFixed(2) + "%";
    const baseY = 880, numFont = clamp(TW.numSize || 212, 150, 260);

    block(t, SEQ.number, () => {
      const tx = PAD, tcy = baseY - 70, ts = 52;
      ctx.save(); ctx.fillStyle = ac; ctx.shadowColor = ac; ctx.shadowBlur = 30;
      ctx.beginPath();
      if (pos) { ctx.moveTo(tx, tcy + ts); ctx.lineTo(tx + ts, tcy + ts); ctx.lineTo(tx + ts/2, tcy - ts*0.2); }
      else { ctx.moveTo(tx, tcy - ts*0.2); ctx.lineTo(tx + ts, tcy - ts*0.2); ctx.lineTo(tx + ts/2, tcy + ts); }
      ctx.closePath(); ctx.fill(); ctx.restore();

      const numX = PAD + 110;
      ctx.font = "900 " + numFont + "px Archivo"; ctx.letterSpacing = "-7px";
      const numW = ctx.measureText(str).width;
      ctx.save(); ctx.shadowColor = hexA(ac, 0.6); ctx.shadowBlur = 55;
      text(str, numX, baseY, "900 " + numFont + "px Archivo", ac, "left", "-7px");
      ctx.restore();

      const lf = clamp((t - SEQ.through[0]) / SEQ.through[1], 0, 1);
      const x0 = numX - 16, x1 = numX + numW + 26, mid = baseY - 66;
      const pts = [
        [x0, mid + 78], [x0 + (x1-x0)*0.30, mid + 46],
        [x0 + (x1-x0)*0.56, mid + 4], [x0 + (x1-x0)*0.80, mid - 8], [x1, mid - 70],
      ];
      const end = partialPolyline(pts, easeInOut(lf), "#ffffff", 7, true);
      if (lf > 0.82) {
        const af = clamp((lf - 0.82) / 0.18, 0, 1);
        ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.shadowColor = "#fff"; ctx.shadowBlur = 10;
        const aL = 44 * af;
        ctx.beginPath(); ctx.moveTo(end[0] - aL*0.2, end[1] + aL); ctx.lineTo(end[0], end[1]); ctx.lineTo(end[0] - aL, end[1] + aL*0.3); ctx.stroke();
        ctx.restore();
      }
    });
  }

  function drawSpark(t) {
    const ac = accent();
    const data = series();
    const bx = PAD, by = 1130, bw = W - PAD*2, bh = 320, n = data.length;
    const min = Math.min(...data), max = Math.max(...data), range = (max - min) || 1;
    const px = (i) => bx + (i/(n-1)) * bw, py = (v) => by + bh - 26 - ((v - min)/range) * (bh - 52);
    const pts = data.map((v, i) => [px(i), py(v)]);

    block(t, [SEQ.spark[0], 560], (e) => {
      const f = easeInOut(clamp((t - SEQ.spark[1]) / SEQ.spark[2], 0, 1));
      if (f > 0.02) {
        const segN = n - 1, pos2 = f*segN, last = Math.min(segN, Math.floor(pos2)), frac = pos2 - last;
        const drawn = pts.slice(0, last + 1).map(p => p.slice());
        let endPt = pts[last];
        if (last < segN) { const a = pts[last], b = pts[last+1]; endPt = [a[0]+(b[0]-a[0])*frac, a[1]+(b[1]-a[1])*frac]; drawn.push(endPt); }
        const grad = ctx.createLinearGradient(0, by, 0, by + bh);
        grad.addColorStop(0, hexA(ac, 0.34)); grad.addColorStop(1, hexA(ac, 0));
        ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(drawn[0][0], by + bh);
        drawn.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(endPt[0], by + bh); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      const end = partialPolyline(pts, f, ac, 5, true);
      if (f >= 0.999) {
        const pulseT = ((t - SEQ.spark[1] - SEQ.spark[2]) % 1800) / 1800;
        if (pulseT >= 0) { ctx.save(); ctx.globalAlpha = (1 - pulseT) * 0.8; ctx.strokeStyle = ac; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(end[0], end[1], 11 + pulseT * 34, 0, 7); ctx.stroke(); ctx.restore(); }
        ctx.save(); ctx.fillStyle = ac; ctx.shadowColor = ac; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.arc(end[0], end[1], 11, 0, 7); ctx.fill(); ctx.restore();
      }
    });
  }

  function drawCard(t) {
    const bx = PAD, by = 1560, bw = W - PAD*2, bh = 300;
    block(t, SEQ.card, () => {
      ctx.save();
      text("CHI SONO · PERCHÉ SALE", bx, by - 28, "700 24px 'Space Mono'", MUTED, "left", "5px");
      ctx.strokeStyle = LINE; ctx.lineWidth = 1;
      const lx = bx + ctx.measureText("CHI SONO · PERCHE SALE").width + 320;
      ctx.beginPath(); ctx.moveTo(lx, by - 36); ctx.lineTo(bx + bw, by - 36); ctx.stroke();
      ctx.restore();
      const cg = ctx.createLinearGradient(0, by, 0, by + bh);
      cg.addColorStop(0, "#0f1318"); cg.addColorStop(1, "#0b0e12");
      ctx.fillStyle = cg; rrect(bx, by, bw, bh, 28); ctx.fill();
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; rrect(bx, by, bw, bh, 28); ctx.stroke();
      drawLogo(bx + 44 + 66, by + bh/2, 66);
      const tx = bx + 44 + 132 + 36, tw = bw - (tx - bx) - 44;
      text(D.company || "", tx, by + 78, "800 50px Archivo", INK, "left", "-1px");
      wrapText(D.description || "", tx, by + 124, tw, 44, "400 31px Archivo", "#c2c9d0");
    });
  }

  function drawLogo(cx, cy, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.closePath();
    ctx.fillStyle = "#11161b"; ctx.fill(); ctx.clip();
    if (logoImg) {
      const s = Math.max(2*r/logoImg.width, 2*r/logoImg.height), w = logoImg.width*s, h = logoImg.height*s;
      ctx.drawImage(logoImg, cx - w/2, cy - h/2, w, h);
    } else {
      ctx.fillStyle = accent(); ctx.font = "800 " + Math.floor(r*0.78) + "px Archivo";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText((D.ticker||"").slice(0, 4), cx, cy + 2);
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
  }

  function wrapText(str, x, y, maxW, lh, font, color) {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const words = str.split(/\s+/); let line = "", yy = y;
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lh; }
      else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }
  function hexA(hex, a) {
    const h = hex.replace("#",""); const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
    return `rgba(${r},${g},${b},${a})`;
  }

  // ---------- clock / loop ----------
  let baseTime = performance.now();
  let loopEnabled = true;
  let paused = false;
  const HOLD = 1600;
  function durationMs() { return Math.max(7, D.duration || 8) * 1000; }
  function replay() { baseTime = performance.now(); paused = false; }
  function frame() {
    if (!paused) {
      let t = performance.now() - baseTime;
      const total = durationMs() + HOLD;
      if (loopEnabled && t > total) { baseTime = performance.now(); t = 0; }
      draw(Math.min(t, total));
    }
    requestAnimationFrame(frame);
  }
  window.__reel = { drawAt: (t) => draw(t), pause: () => { paused = true; }, resume: replay };

  // ---------- export video (60fps, deterministico) ----------
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  async function exportVideo() {
    const btn = $("#btn-export");
    const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    let mime = "";
    for (const ty of types) { try { if (MediaRecorder.isTypeSupported(ty)) { mime = ty; break; } } catch(e){} }

    const FPS = 60, frameDur = 1000 / FPS;
    let stream; try { stream = canvas.captureStream(0); } catch (e) { toast("Export non supportato qui. Usa Chrome aggiornato."); return; }
    let track = stream.getVideoTracks()[0];
    let manual = !!(track && track.requestFrame);
    if (!manual) { try { stream = canvas.captureStream(FPS); } catch(e){} }
    const opts = { videoBitsPerSecond: 20000000 }; if (mime) opts.mimeType = mime;
    let rec; try { rec = new MediaRecorder(stream, opts); } catch (e) { try { rec = new MediaRecorder(stream); } catch(e2){ toast("Registrazione non disponibile."); return; } }
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(res => rec.onstop = res);

    btn.disabled = true; paused = true;                 // ferma il loop automatico
    const dur = durationMs(), frames = Math.round(dur / 1000 * FPS);
    rec.start();
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) {
      draw(Math.min(i * frameDur, dur));                // passo fisso = nessuno scatto
      if (manual && track.requestFrame) track.requestFrame();
      const target = t0 + (i + 1) * frameDur;
      const now = performance.now();
      if (now < target) await sleep(target - now);      // ritmo a tempo reale
      if (i % 12 === 0) btn.textContent = "● REC " + Math.ceil((dur - i * frameDur) / 1000) + "s";
    }
    rec.stop(); await stopped;
    paused = false; replay(); btn.disabled = false; btn.textContent = "⬇ ESPORTA VIDEO";

    const isMp4 = (mime || "").indexOf("mp4") >= 0;
    const blob = new Blob(chunks, { type: isMp4 ? "video/mp4" : "video/webm" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `reel-${(D.ticker||"stock")}-${dateText().replace(/\s+/g,"-")}.${isMp4 ? "mp4" : "webm"}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(isMp4 ? "Video MP4 60fps scaricato ✓" : "Video WEBM 60fps scaricato ✓");
  }

  function toast(msg) {
    const el = $("#toast"); el.textContent = msg; el.classList.add("show");
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 3500);
  }

  // ---------- logo ----------
  function setLogoFromFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const fr = new FileReader();
    fr.onload = () => { try { localStorage.setItem(LS_LOGO, fr.result); } catch(e){} loadLogo(fr.result); };
    fr.readAsDataURL(file);
  }
  function loadLogo(dataUrl) { if (!dataUrl) return; const img = new Image(); img.onload = () => { logoImg = img; }; img.src = dataUrl; }

  // ---------- data form ----------
  function openPanel(on) { $("#panel").classList.toggle("open", on); if (on) fillForm(); }
  function fillForm() {
    $("#f-handle").value = D.handle || ""; $("#f-ticker").value = D.ticker || "";
    $("#f-company").value = D.company || ""; $("#f-change").value = D.changePct;
    $("#f-price").value = D.price || ""; $("#f-currency").value = D.currency || "$";
    $("#f-date").value = D.date || ""; $("#f-desc").value = D.description || "";
    $("#f-duration").value = D.duration || 8; $("#f-prices").value = (D.prices || []).join(", ");
    setChartMode(D.chartMode);
  }
  function setChartMode(mode) {
    D.chartMode = mode;
    $("#cm-auto").classList.toggle("on", mode === "auto");
    $("#cm-manual").classList.toggle("on", mode === "manual");
    $("#manual-wrap").style.display = mode === "manual" ? "flex" : "none";
  }
  function applyForm() {
    const prices = $("#f-prices").value.split(/[\s,]+/).map(Number).filter(x => !isNaN(x));
    D.handle = $("#f-handle").value.trim(); D.ticker = $("#f-ticker").value.trim();
    D.company = $("#f-company").value.trim(); D.changePct = parseFloat($("#f-change").value) || 0;
    D.price = $("#f-price").value.trim(); D.currency = $("#f-currency").value.trim() || "$";
    D.date = $("#f-date").value.trim(); D.description = $("#f-desc").value.trim();
    D.duration = clamp(parseFloat($("#f-duration").value) || 8, 7, 20); D.prices = prices;
    save(); renderBg(); replay();
  }

  // ---------- tweaks bridge ----------
  window.addEventListener("reeltweaks", (e) => {
    Object.assign(TW, e.detail || {});
    SEQ = buildSeq();
    renderBg();
    if (e.detail && e.detail.__replay !== false) replay();
  });

  // ---------- init ----------
  function init() {
    fit(); renderBg();
    try { loadLogo(localStorage.getItem(LS_LOGO)); } catch(e){}

    $("#btn-replay").addEventListener("click", replay);
    $("#btn-data").addEventListener("click", () => openPanel(!$("#panel").classList.contains("open")));
    $("#btn-export").addEventListener("click", exportVideo);
    $("#panel-close").addEventListener("click", () => openPanel(false));
    $("#f-apply").addEventListener("click", applyForm);
    $("#cm-auto").addEventListener("click", () => setChartMode("auto"));
    $("#cm-manual").addEventListener("click", () => setChartMode("manual"));
    $("#btn-logo").addEventListener("click", () => $("#logo-input").click());
    $("#logo-input").addEventListener("change", (e) => setLogoFromFile(e.target.files[0]));

    const stage = $("#stage");
    ["dragover","dragenter"].forEach(ev => stage.addEventListener(ev, (e) => { e.preventDefault(); stage.classList.add("drag"); }));
    ["dragleave","drop"].forEach(ev => stage.addEventListener(ev, (e) => { e.preventDefault(); stage.classList.remove("drag"); }));
    stage.addEventListener("drop", (e) => setLogoFromFile(e.dataTransfer.files[0]));

    requestAnimationFrame(frame);
  }

  if (document.fonts && document.fonts.ready) {
    Promise.all([
      document.fonts.load("900 200px Archivo"), document.fonts.load("800 40px Archivo"),
      document.fonts.load("700 30px 'Space Mono'"), document.fonts.load("400 31px Archivo"),
    ]).then(() => document.fonts.ready).then(init).catch(init);
  } else { init(); }
})();
