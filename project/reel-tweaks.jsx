/* reel-tweaks.jsx — Tweaks panel bridged to the vanilla canvas renderer.
   Pushes values to window.__reelTweaks and dispatches a 'reeltweaks' event
   that reel-canvas.js listens for. */
const { useEffect, useRef } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "hook": "Numero",
  "countSec": 1.5,
  "accentUp": "#00E58A",
  "bg": "Nero",
  "numSize": 212,
  "grid": true,
  "badge": true
}/*EDITMODE-END*/;

const HOOK_MAP = { Numero: "numero", Ticker: "ticker", Badge: "badge" };
const BG_MAP = { Nero: "nero", Verde: "verde" };

function ReelTweaks() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const prev = useRef({ hook: t.hook, countSec: t.countSec });

  useEffect(() => {
    const replay = prev.current.hook !== t.hook || prev.current.countSec !== t.countSec;
    prev.current = { hook: t.hook, countSec: t.countSec };
    const detail = {
      hook: HOOK_MAP[t.hook] || "numero",
      countSec: t.countSec,
      accentUp: t.accentUp,
      bg: BG_MAP[t.bg] || "nero",
      numSize: t.numSize,
      grid: t.grid,
      badge: t.badge,
      __replay: replay,
    };
    window.__reelTweaks = detail;
    window.dispatchEvent(new CustomEvent("reeltweaks", { detail }));
  }, [t]);

  return (
    <TweaksPanel>
      <TweakSection label="Animazione" />
      <TweakRadio label="Cosa appare per primo" value={t.hook}
        options={["Numero", "Ticker", "Badge"]}
        onChange={(v) => setTweak("hook", v)} />
      <TweakSlider label="Durata conteggio" value={t.countSec} min={0.8} max={3} step={0.1} unit="s"
        onChange={(v) => setTweak("countSec", v)} />

      <TweakSection label="Aspetto" />
      <TweakColor label="Verde rialzo" value={t.accentUp}
        options={["#00E58A", "#19F08A", "#37FF9E", "#00C2A8"]}
        onChange={(v) => setTweak("accentUp", v)} />
      <TweakRadio label="Sfondo" value={t.bg}
        options={["Nero", "Verde"]}
        onChange={(v) => setTweak("bg", v)} />
      <TweakSlider label="Dimensione numero" value={t.numSize} min={170} max={260} step={2} unit="px"
        onChange={(v) => setTweak("numSize", v)} />
      <TweakToggle label="Griglia di sfondo" value={t.grid}
        onChange={(v) => setTweak("grid", v)} />
      <TweakToggle label="Badge Top Performer" value={t.badge}
        onChange={(v) => setTweak("badge", v)} />
    </TweaksPanel>
  );
}

ReactDOM.createRoot(document.getElementById("tweaks-root")).render(<ReelTweaks />);
