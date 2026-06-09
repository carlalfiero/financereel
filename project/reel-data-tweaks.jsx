/* reel-data-tweaks.jsx — Tweaks per il generatore "Dato del giorno". */
const { useEffect, useRef } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "hook": "Valore",
  "countSec": 1.5,
  "accent": "#00E58A",
  "bg": "Nero",
  "valSize": 210,
  "grid": true,
  "badge": true
}/*EDITMODE-END*/;

const HOOK_MAP = { Valore: "valore", Etichetta: "etichetta" };
const BG_MAP = { Nero: "nero", Tinta: "tinta" };

function DataTweaks() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const prev = useRef({ hook: t.hook, countSec: t.countSec });
  useEffect(() => {
    const replay = prev.current.hook !== t.hook || prev.current.countSec !== t.countSec;
    prev.current = { hook: t.hook, countSec: t.countSec };
    const detail = {
      hook: HOOK_MAP[t.hook] || "valore",
      countSec: t.countSec, accent: t.accent,
      bg: BG_MAP[t.bg] || "nero", valSize: t.valSize,
      grid: t.grid, badge: t.badge, __replay: replay,
    };
    window.__reelTweaks = detail;
    window.dispatchEvent(new CustomEvent("reeltweaks", { detail }));
  }, [t]);

  return (
    <TweaksPanel>
      <TweakSection label="Animazione" />
      <TweakRadio label="Cosa appare per primo" value={t.hook}
        options={["Valore", "Etichetta"]} onChange={(v) => setTweak("hook", v)} />
      <TweakSlider label="Durata conteggio" value={t.countSec} min={0.8} max={3} step={0.1} unit="s"
        onChange={(v) => setTweak("countSec", v)} />

      <TweakSection label="Aspetto" />
      <TweakColor label="Colore tema" value={t.accent}
        options={["#00E58A", "#F5B73C", "#3B82F6", "#FF4D52"]}
        onChange={(v) => setTweak("accent", v)} />
      <TweakRadio label="Sfondo" value={t.bg}
        options={["Nero", "Tinta"]} onChange={(v) => setTweak("bg", v)} />
      <TweakSlider label="Dimensione valore" value={t.valSize} min={170} max={250} step={2} unit="px"
        onChange={(v) => setTweak("valSize", v)} />
      <TweakToggle label="Griglia di sfondo" value={t.grid} onChange={(v) => setTweak("grid", v)} />
      <TweakToggle label="Etichetta in alto" value={t.badge} onChange={(v) => setTweak("badge", v)} />
    </TweaksPanel>
  );
}

ReactDOM.createRoot(document.getElementById("tweaks-root")).render(<DataTweaks />);
