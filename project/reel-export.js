/* ============================================================
   REEL FINANZA — export video veloce & fluido
   Strategia:
   1) WebCodecs (VideoEncoder) + mp4-muxer  →  preferita
      - codifica OGNI fotogramma in modo deterministico (zero scatti)
      - va alla massima velocità dell'encoder (spesso PIÙ veloce del realtime)
      - produce sempre un vero file .mp4 H.264
   2) MediaRecorder (realtime)  →  fallback se WebCodecs/muxer mancano
   API:  await ReelExport.run({ canvas, draw, fps, durMs, holdMs, bitrate, filename, btn, toast })
   ============================================================ */
window.ReelExport = (function () {
  "use strict";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // sceglie il profilo/livello H.264 supportato dall'hardware
  async function pickCodec(W, H, fps, bitrate) {
    const cands = ["avc1.640034", "avc1.640033", "avc1.640032", "avc1.4D0034", "avc1.42E034", "avc1.42001F"];
    for (const c of cands) {
      try {
        const r = await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H, bitrate, framerate: fps });
        if (r && r.supported) return c;
      } catch (e) {}
    }
    return null;
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  // ---- percorso veloce: WebCodecs + mp4-muxer ----
  async function encodeWC(o) {
    const { canvas, draw, fps, durMs, holdMs, bitrate, filename, btn, toast } = o;
    const W = canvas.width, H = canvas.height;
    const codec = await pickCodec(W, H, fps, bitrate);
    if (!codec) throw new Error("nessun codec AVC supportato");

    const totalMs = durMs + (holdMs || 0);
    const frames = Math.max(1, Math.round((totalMs / 1000) * fps));
    const stepMs = 1000 / fps, stepUs = 1e6 / fps;

    const muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: "avc", width: W, height: H, frameRate: fps },
      fastStart: "in-memory",
    });
    let encErr = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => { try { muxer.addVideoChunk(chunk, meta); } catch (e) { encErr = e; } },
      error: (e) => { encErr = e; },
    });
    encoder.configure({
      codec, width: W, height: H, bitrate, framerate: fps,
      latencyMode: "quality", hardwareAcceleration: "prefer-hardware",
    });

    if (btn) btn.disabled = true;
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) {
      if (encErr) throw encErr;
      draw(Math.min(i * stepMs, durMs));               // passo fisso = nessuno scatto
      const vf = new VideoFrame(canvas, { timestamp: Math.round(i * stepUs), duration: Math.round(stepUs) });
      encoder.encode(vf, { keyFrame: i % (fps * 2) === 0 });
      vf.close();
      // backpressure: non lasciar gonfiare la coda
      while (encoder.encodeQueueSize > 24) { await sleep(2); if (encErr) throw encErr; }
      if (btn && i % 4 === 0) { btn.textContent = "● " + Math.round((i / frames) * 100) + "%"; await sleep(0); }
    }
    await encoder.flush();
    if (encErr) throw encErr;
    muxer.finalize();
    encoder.close();

    const secs = ((performance.now() - t0) / 1000);
    download(new Blob([muxer.target.buffer], { type: "video/mp4" }), filename + ".mp4");
    if (toast) toast("MP4 " + fps + "fps pronto · " + (totalMs / 1000).toFixed(0) + "s resi in " + secs.toFixed(1) + "s ✓");
  }

  // ---- fallback: MediaRecorder realtime ----
  async function recordMR(o) {
    const { canvas, draw, fps, durMs, holdMs, bitrate, filename, btn, toast } = o;
    const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    let mime = ""; for (const ty of types) { try { if (MediaRecorder.isTypeSupported(ty)) { mime = ty; break; } } catch (e) {} }
    const stepMs = 1000 / fps;
    let stream; try { stream = canvas.captureStream(0); } catch (e) { if (toast) toast("Export non supportato qui."); return; }
    let track = stream.getVideoTracks()[0];
    let manual = !!(track && track.requestFrame);
    if (!manual) { try { stream = canvas.captureStream(fps); } catch (e) {} }
    const opts = { videoBitsPerSecond: bitrate }; if (mime) opts.mimeType = mime;
    let rec; try { rec = new MediaRecorder(stream, opts); } catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { if (toast) toast("Registrazione non disponibile."); return; } }
    const chunks = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((res) => (rec.onstop = res));

    if (btn) btn.disabled = true;
    const totalMs = durMs + (holdMs || 0), frames = Math.round((totalMs / 1000) * fps);
    rec.start(); const t0 = performance.now();
    for (let i = 0; i < frames; i++) {
      draw(Math.min(i * stepMs, durMs));
      if (manual && track.requestFrame) track.requestFrame();
      const target = t0 + (i + 1) * stepMs, now = performance.now();
      if (now < target) await sleep(target - now);
      if (btn && i % 12 === 0) btn.textContent = "● REC " + Math.ceil((totalMs - i * stepMs) / 1000) + "s";
    }
    rec.stop(); await stopped;

    const isMp4 = (mime || "").indexOf("mp4") >= 0;
    download(new Blob(chunks, { type: isMp4 ? "video/mp4" : "video/webm" }), filename + (isMp4 ? ".mp4" : ".webm"));
    if (toast) toast(isMp4 ? "Video MP4 scaricato ✓" : "Video WEBM scaricato ✓");
  }

  async function run(o) {
    const opts = Object.assign({ fps: 60, holdMs: 0, bitrate: 26000000 }, o);
    const btn = opts.btn;
    const prevLabel = btn ? btn.textContent : "";
    const wc = typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined" && window.Mp4Muxer;
    try {
      if (wc) {
        try { await encodeWC(opts); }
        catch (e) { console.warn("WebCodecs export fallito, uso fallback:", e); await recordMR(opts); }
      } else {
        await recordMR(opts);
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = prevLabel || "⬇ ESPORTA VIDEO"; }
    }
  }

  return { run, _pickCodec: pickCodec };
})();
