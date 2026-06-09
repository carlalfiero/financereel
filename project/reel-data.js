/* ============================================================
   REEL FINANZA — generatore "DATO DEL GIORNO" (custom)
   - etichetta in alto variabile + valore grande animato
   - prefisso/suffisso liberi (%, €, mld, pt...)
   - grafico OPZIONALE (on/off)
   - colori adattabili (verde/oro/blu/rosso)
   - export 60fps deterministico (MP4/WEBM)
   ============================================================ */
(function () {
  "use strict";

  const LS_KEY = "reelfinanza.dato.v1";
  const LS_LOGO = "reelfinanza.dato.logo.v1";
  const W = 1080, H = 1920, PAD = 84;
  const INK = "#f4f7f6", MUTED = "#79828d", LINE = "#1c2128";
  const BG = "#070a0c";
  const MONTHS = ["GEN","FEB","MAR","APR","MAG","GIU","LUG","AGO","SET","OTT","NOV","DIC"];

  const TW = window.__reelTweaks = window.__reelTweaks || {
    hook: "valore", countSec: 1.5, accent: "#00E58A", bg: "nero",
    valSize: 210, grid: true, badge: true,
  };

  const DEFAULTS = {
    handle: "@reelfinanza",
    kicker: "DATO DEL GIORNO",
    topright: "MERCATI · ITALIA",
    value: 38, decimals: 0, decimalsAuto: true, prefix: "+", suffix: "%", thousands: false,
    title: "Investimenti globali in oro",
    description: "Nel 2025 la domanda di oro come bene rifugio tocca nuovi massimi: banche centrali ed investitori privati aumentano le posizioni in cerca di protezione dall'inflazione.",
    direction: "up",      // up | down | neutral
    autoNeg: true,        // tema rosso quando direzione = down / valore negativo
    source: "Fonte: World Gold Council",
    showChart: true, chartMode: "auto", prices: [], date: "", duration: 8,
  };

  // ---- preset rapidi (riempiono il form con un click) ----
  const PRESETS = [
    { g:"AI & Big Tech", name:"Capex AI Big Tech — 300 mld $", topright:"AI · BIG TECH",
      title:"Big Tech, 300 miliardi sull'AI", value:300, decimals:0, suffix:" mld $", direction:"up", showChart:true,
      description:"Microsoft, Google, Meta e Amazon hanno annunciato circa 300 miliardi di capex per il 2025, quasi tutti legati a infrastrutture AI e data center: la più grande ondata di investimenti tech mai vista.",
      source:"Fonte: report aziendali 2025" },
    { g:"AI & Big Tech", name:"Microsoft data center — 80 mld $", topright:"AI · CLOUD",
      title:"Microsoft, maxi-piano sui data center", value:80, decimals:0, suffix:" mld $", direction:"up", showChart:true,
      description:"Microsoft prevede circa 80 miliardi di investimenti in data center abilitati all'AI nel solo anno fiscale 2025, più della metà negli Stati Uniti. Un cambio di scala che pesa su energia e politiche industriali.",
      source:"Fonte: Microsoft" },
    { g:"AI & Big Tech", name:"Meta AI entro il 2028 — 600 mld $", topright:"AI · INFRASTRUTTURE",
      title:"Meta punta 600 miliardi sull'AI", value:600, decimals:0, suffix:" mld $", direction:"up", showChart:true,
      description:"Meta stima fino a 600 miliardi di spesa cumulata in infrastrutture AI, inclusi mega data center, entro il 2028. Una cifra che da sola vale più del PIL di molti Paesi.",
      source:"Fonte: Meta" },
    { g:"AI & Big Tech", name:"Capex AI 2026 — 125 mld $", topright:"AI · CAPEX",
      title:"Capex AI ancora in aumento", value:125, decimals:0, suffix:" mld $", direction:"up", showChart:true,
      description:"Gli analisti stimano che il capex AI delle big tech possa superare i 125 miliardi di dollari nel 2026, sopra i già enormi livelli del 2025. Più potere di mercato concentrato e più pressione antitrust.",
      source:"Fonte: stime analisti" },
    { g:"Chip & industria", name:"European Chips Act — 43 mld €", topright:"CHIP · UE",
      title:"L'Europa mette 43 miliardi sui chip", value:43, decimals:0, suffix:" mld €", direction:"up", showChart:true,
      description:"Il Chips Act europeo prevede oltre 43 miliardi di investimenti pubblici per rafforzare i semiconduttori e raddoppiare la quota UE al 20% entro il 2030. La risposta alla dipendenza da Asia e USA.",
      source:"Fonte: Commissione UE" },
    { g:"Chip & industria", name:"Chips Act in Italia — 2 mld €", topright:"CHIP · ITALIA",
      title:"2 miliardi per i chip in Italia", value:2, decimals:0, suffix:" mld €", direction:"up", showChart:true,
      description:"La Commissione ha approvato 2 miliardi di aiuti di Stato italiani per un nuovo impianto STMicroelectronics nel quadro del Chips Act: politica industriale UE che diventa fabbriche e lavoro.",
      source:"Fonte: Commissione UE" },
    { g:"Difesa & geopolitica", name:"Spesa militare Italia — 1,61% PIL", topright:"DIFESA · ITALIA",
      title:"Il costo della sicurezza", value:1.61, decimals:2, suffix:"% del PIL", direction:"neutral", showChart:false,
      description:"Nel 2024 l'Italia spende circa l'1,61% del PIL in difesa, quasi 38 miliardi di dollari. Ancora sotto l'obiettivo NATO del 2%, ma la tendenza è in aumento.",
      source:"Fonte: NATO / Difesa" },
    { g:"Difesa & geopolitica", name:"Verso il 2% NATO — +8,7 mld €", topright:"DIFESA · NATO",
      title:"Per arrivare al 2% servono 8,7 miliardi", value:8.7, decimals:1, prefix:"+", suffix:" mld €", direction:"up", showChart:false,
      description:"Per portare la spesa militare al 2% del PIL l'Italia dovrebbe trovare circa 8,7 miliardi in più, salendo a quasi 37,9 miliardi totali. Ogni decimo in più in difesa è un decimo in meno per welfare e scuola.",
      source:"Fonte: stime di bilancio" },
    { g:"Difesa & geopolitica", name:"Programma F-35 — 7 mld €", topright:"DIFESA · ITALIA",
      title:"7 miliardi per 25 F-35", value:7, decimals:0, suffix:" mld €", direction:"neutral", showChart:false,
      description:"Nel 2024 l'Italia ha impegnato circa 7 miliardi di euro per l'acquisto di 25 caccia F-35. Un singolo programma vale quanto diverse manovre di bilancio.",
      source:"Fonte: Difesa" },
    { g:"Recovery, PNRR & green", name:"NextGenerationEU — 800 mld €", topright:"UE · RECOVERY",
      title:"Il piano europeo da 800 miliardi", value:800, decimals:0, suffix:" mld €", direction:"up", showChart:true,
      description:"NextGenerationEU può mobilitare fino a circa 800 miliardi di euro complessivi tra prestiti e sovvenzioni per la ripresa post-Covid: il più grande piano comune mai varato dall'Unione.",
      source:"Fonte: Commissione UE" },
    { g:"Recovery, PNRR & green", name:"Debito comune UE — 637 mld €", topright:"UE · DEBITO",
      title:"Fino a 637 miliardi raccolti sui mercati", value:637, decimals:0, suffix:" mld €", direction:"up", showChart:true,
      description:"La Commissione prevede di raccogliere fino a 637 miliardi di euro di debito comune per finanziare NextGenerationEU entro il 2026: debito sovranazionale da ripagare fino al 2058.",
      source:"Fonte: Commissione UE" },
    { g:"Recovery, PNRR & green", name:"PNRR Italia — 191,5 mld €", topright:"PNRR · ITALIA",
      title:"PNRR italiano da 191,5 miliardi", value:191.5, decimals:1, suffix:" mld €", direction:"up", showChart:true,
      description:"Il Piano italiano vale 191,5 miliardi di euro (68,9 di sovvenzioni e 122,6 di prestiti), circa un terzo dell'intero NextGenerationEU. La leva principale di politica industriale fino al 2026.",
      source:"Fonte: Governo italiano" },
    { g:"Recovery, PNRR & green", name:"Piano complementare — 30,6 mld €", topright:"PNRR · ITALIA",
      title:"Altri 30,6 miliardi nazionali", value:30.6, decimals:1, suffix:" mld €", direction:"up", showChart:true,
      description:"Accanto ai fondi europei, l'Italia ha messo un Piano complementare da 30,6 miliardi di risorse nazionali. Amplia il PNRR ma aumenta il fabbisogno di finanziamento del Tesoro.",
      source:"Fonte: Governo italiano" },
    { g:"Recovery, PNRR & green", name:"Green Deal industriale — 250 mld €", topright:"GREEN · UE",
      title:"250 miliardi per l'industria verde", value:250, decimals:0, suffix:" mld €", direction:"up", showChart:true,
      description:"Il Green Deal Industrial Plan prevede il reindirizzamento di circa 250 miliardi di euro da fondi UE esistenti verso tecnologie verdi e industrie a zero emissioni: la risposta all'IRA americano.",
      source:"Fonte: Commissione UE" },
    { g:"Recovery, PNRR & green", name:"Finanza BEI green — 45 mld €", topright:"GREEN · BEI",
      title:"45 miliardi extra dalla BEI", value:45, decimals:0, suffix:" mld €", direction:"up", showChart:true,
      description:"La BEI ha annunciato fino a 45 miliardi di nuova finanza dedicata a progetti legati al Green Deal Industrial Plan: credito che si aggiunge ai bilanci nazionali.",
      source:"Fonte: BEI" },
  ];

  let D = load();
  let logoImg = null;

  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeInOut = (t) => (t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2);

  function load() { try { const r = localStorage.getItem(LS_KEY); if (r) return Object.assign({}, DEFAULTS, JSON.parse(r)); } catch(e){} return Object.assign({}, DEFAULTS); }
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(D)); } catch(e){} }

  function fmtDate(d) { return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }
  function lastCloseLabel() { const d = new Date(); d.setDate(d.getDate()-1); const wd=d.getDay(); if(wd===0)d.setDate(d.getDate()-2); if(wd===6)d.setDate(d.getDate()-1); return fmtDate(d); }
  function dateText() { return (D.date && D.date.trim()) ? D.date.trim() : lastCloseLabel(); }

  const accent = () => TW.accent || "#00E58A";
  const NEG = "#FF4D52";
  // colore tematico effettivo: rosso automatico su direzione "down" (se attivo)
  const effAccent = () => (D.autoNeg !== false && D.direction === "down") ? NEG : accent();

  function fmtVal(v, dp) {
    if (dp === undefined) dp = clamp(parseInt(D.decimals) || 0, 0, 3);
    const neg = v < -1e-9;
    let s = Math.abs(v).toFixed(dp);
    if (D.thousands) {
      const parts = s.split("."); parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      s = parts.join(",");
    } else if (dp > 0) { s = s.replace(".", ","); }
    return (neg ? "\u2212" : "") + s;   // \u2212 = segno meno tipografico
  }
  // decimali da mostrare: "auto" = quelli che digiti tu (51240 → 0, 1,61 → 2)
  function decFor(v) {
    if (D.decimalsAuto === false) return clamp(parseInt(D.decimals) || 0, 0, 3);
    const s = String(Math.abs(v)); const i = s.indexOf(".");
    return i < 0 ? 0 : Math.min(3, s.length - i - 1);
  }

  // ---- sparkline series ----
  function hashStr(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
  function genSeries(seed, dirUp, n=26){
    let s=hashStr(seed||"x")||1; const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
    const drift=0.12, pts=[];
    for(let i=0;i<n;i++){ const trend=(i/(n-1))*drift*(dirUp?1:-1); const noise=(rnd()-0.5)*drift*0.5; pts.push(1+trend+noise); }
    pts[0]=1; pts[n-1]=1+drift*(dirUp?1:-1)+(dirUp?0.02:-0.02); return pts;
  }
  function series(){ if(D.chartMode==="manual"&&D.prices&&D.prices.length>=2) return D.prices; return genSeries(D.title+"|"+D.value, D.direction!=="down"); }

  // ---- canvas ----
  const canvas = $("#cv"); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  function fit(){ const st=$("#stage"); const s=Math.min(st.clientWidth/W, st.clientHeight/H); canvas.style.width=W*s+"px"; canvas.style.height=H*s+"px"; }
  window.addEventListener("resize", fit);

  // ---- offscreen bg ----
  let bgCanvas, bgCtx, bgKey="";
  function bgKeyNow(){ return [TW.bg, TW.grid, effAccent(), D.direction].join("|"); }
  function renderBg(){
    if(!bgCanvas){ bgCanvas=document.createElement("canvas"); bgCanvas.width=W; bgCanvas.height=H; bgCtx=bgCanvas.getContext("2d"); }
    const ac=effAccent(), b=bgCtx;
    b.clearRect(0,0,W,H);
    b.fillStyle = TW.bg==="tinta" ? mix(BG, ac, 0.06) : BG; b.fillRect(0,0,W,H);
    const g=b.createRadialGradient(W/2,560,60,W/2,560,780); g.addColorStop(0,hexA(ac,0.17)); g.addColorStop(1,"rgba(0,0,0,0)");
    b.fillStyle=g; b.fillRect(0,0,W,1220);
    if(TW.grid){ b.strokeStyle="rgba(120,130,140,0.06)"; b.lineWidth=1;
      for(let x=0;x<=W;x+=120){b.beginPath();b.moveTo(x,0);b.lineTo(x,1100);b.stroke();}
      for(let y=0;y<=1100;y+=120){b.beginPath();b.moveTo(0,y);b.lineTo(W,y);b.stroke();}
    }
    bgKey=bgKeyNow();
  }

  // ---- layout ----
  function layout(){
    return D.showChart ? {
      titleY: 430, titleLh: 64, valueY: 800, chart: [920, 1220], cardTop: 1330, cardH: 510, descFont: 31, descLh: 44
    } : {
      titleY: 470, titleLh: 70, valueY: 880, chart: null, cardTop: 1030, cardH: 810, descFont: 40, descLh: 56
    };
  }

  // ---- timeline ----
  let SEQ = buildSeq();
  function buildSeq(){
    const cMs = clamp((TW.countSec||1.5)*1000, 700, 3200);
    const after = (l)=>l+cMs;
    const P = {
      valore: ()=>({
        value:[120,420], count:[180,cMs], through:[Math.max(760,180+cMs*0.55),820],
        badge:[560,480], top:[680,420], title:[820,560],
        chart:[1040,1140,2200], card:[after(180)+560,640],
      }),
      etichetta: ()=>({
        value:[880,420], count:[940,cMs], through:[Math.max(1480,940+cMs*0.55),820],
        badge:[80,480], top:[300,420], title:[150,600],
        chart:[1240,1340,2200], card:[after(940)+560,640],
      }),
    };
    return (P[TW.hook]||P.valore)();
  }

  // ---- draw helpers ----
  function rrect(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
  function text(str,x,y,font,color,align="left",ls="0px"){ ctx.font=font; ctx.fillStyle=color; ctx.textAlign=align; ctx.textBaseline="alphabetic"; ctx.letterSpacing=ls; ctx.fillText(str,x,y); ctx.letterSpacing="0px"; }
  function block(t,seg,fn){ const p=clamp((t-seg[0])/seg[1],0,1), e=easeOutCubic(p); ctx.save(); ctx.globalAlpha=e; ctx.translate(0,(1-e)*38); fn(e); ctx.restore(); }
  function partialPolyline(pts,f,stroke,width,glow){
    if(f<=0) return pts[0];
    const segN=pts.length-1, pos=f*segN, last=Math.min(segN,Math.floor(pos)), frac=pos-last;
    const drawn=pts.slice(0,last+1).map(p=>p.slice()); let endPt=pts[last];
    if(last<segN){const a=pts[last],b=pts[last+1];endPt=[a[0]+(b[0]-a[0])*frac,a[1]+(b[1]-a[1])*frac];drawn.push(endPt);}
    ctx.save(); if(glow){ctx.shadowColor=stroke;ctx.shadowBlur=22;}
    ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.lineJoin="round"; ctx.lineCap="round";
    ctx.beginPath(); drawn.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.stroke(); ctx.restore();
    return endPt;
  }
  function wrapLines(str, maxW, font){
    ctx.font=font; const words=(str||"").split(/\s+/); const lines=[]; let line="";
    for(const w of words){ const test=line?line+" "+w:w; if(ctx.measureText(test).width>maxW && line){lines.push(line);line=w;} else line=test; }
    if(line) lines.push(line); return lines;
  }

  // ---- main draw ----
  function draw(t){
    if(bgKey!==bgKeyNow()) renderBg();
    ctx.drawImage(bgCanvas,0,0);
    const L = layout();

    // top bar
    block(t, SEQ.top, ()=>{
      ctx.font="700 30px 'Space Mono'"; const hw=ctx.measureText(D.handle).width+44;
      ctx.fillStyle="#11161b"; rrect(PAD,44,hw,60,30); ctx.fill();
      ctx.strokeStyle=LINE; ctx.lineWidth=1.5; rrect(PAD,44,hw,60,30); ctx.stroke();
      text(D.handle, PAD+22, 84, "700 30px 'Space Mono'", INK);
      text((D.topright||"").toUpperCase(), W-PAD, 84, "700 26px 'Space Mono'", MUTED, "right", "2px");
    });

    // kicker badge
    if(TW.badge && (D.kicker||"").trim()) block(t, SEQ.badge, ()=>{
      const ac=effAccent(); ctx.font="800 40px Archivo"; ctx.letterSpacing="1px";
      const label=(D.kicker||"").toUpperCase(); const w1=ctx.measureText(label).width;
      const padx=30, bw=w1+padx*2, by=156, bh=92;
      ctx.fillStyle=ac; rrect(PAD,by,bw,bh,16); ctx.fill();
      ctx.letterSpacing="1px"; text(label, PAD+padx, by+60, "800 40px Archivo", "#04130c"); ctx.letterSpacing="0px";
      text("AGGIORNATO · "+dateText(), PAD+4, by+bh+56, "700 30px 'Space Mono'", MUTED, "left", "2px");
    }); else block(t, SEQ.badge, ()=>{ text("AGGIORNATO · "+dateText(), PAD+4, 210, "700 30px 'Space Mono'", MUTED, "left", "2px"); });

    // title (subject)
    block(t, SEQ.title, ()=>{
      const font="800 56px Archivo"; const lines=wrapLines(D.title, W-PAD*2, font).slice(0,2);
      lines.forEach((ln,i)=> text(ln, PAD, L.titleY+i*L.titleLh, font, INK, "left", "-1px"));
    });

    drawHero(t, L);

    if(L.chart) drawSpark(t, L);
    drawCard(t, L);
  }

  function drawHero(t, L){
    const ac=effAccent(), dir=D.direction;
    const target=(D.value||0);
    const dp=decFor(target);                          // decimali = quelli digitati (auto)
    const p=clamp((t-SEQ.count[0])/SEQ.count[1],0,1);
    const cur=easeOutExpo(p)*target;
    const str=(D.prefix||"")+fmtVal(cur,dp)+(D.suffix||"");
    const finalStr=(D.prefix||"")+fmtVal(target,dp)+(D.suffix||"");
    const baseY=L.valueY;
    const hasTri=(dir==="up"||dir==="down"), TS=50, GAP=30;
    const triBlock=hasTri?(TS+GAP):0;

    block(t, SEQ.value, ()=>{
      // auto-fit sul valore FINALE così la dimensione non cambia mentre conta;
      // tiene conto di triangolo + numero + suffisso e resta SEMPRE dentro i margini
      let vf=clamp(TW.valSize||210,150,250);
      const avail=W-PAD*2-triBlock;
      ctx.font="900 "+vf+"px Archivo"; ctx.letterSpacing="-6px";
      const finW0=ctx.measureText(finalStr).width;
      if(finW0>avail) vf=Math.max(64,Math.floor(vf*avail/finW0));
      ctx.font="900 "+vf+"px Archivo"; ctx.letterSpacing="-6px";
      const numWfin=ctx.measureText(finalStr).width;     // larghezza finale (stabile)

      // centra l'intero gruppo (triangolo + numero finale) nel frame 9:16
      const groupW=triBlock+numWfin;
      const startX=Math.max(PAD,(W-groupW)/2);
      let numX=startX;

      if(hasTri){
        const tx=startX, tcy=baseY-66, ts=TS;
        ctx.save(); ctx.fillStyle=ac; ctx.shadowColor=ac; ctx.shadowBlur=30; ctx.beginPath();
        if(dir==="up"){ctx.moveTo(tx,tcy+ts);ctx.lineTo(tx+ts,tcy+ts);ctx.lineTo(tx+ts/2,tcy-ts*0.2);}
        else{ctx.moveTo(tx,tcy-ts*0.2);ctx.lineTo(tx+ts,tcy-ts*0.2);ctx.lineTo(tx+ts/2,tcy+ts);}
        ctx.closePath(); ctx.fill(); ctx.restore();
        numX=startX+triBlock;
      }

      ctx.save(); ctx.shadowColor=hexA(ac,0.6); ctx.shadowBlur=55;
      text(str, numX, baseY, "900 "+vf+"px Archivo", ac, "left", "-6px"); ctx.restore();

      // linea/trend bianca: spazia sul box finale del numero (stabile, centrato)
      const lf=clamp((t-SEQ.through[0])/SEQ.through[1],0,1);
      const x0=numX-16, x1=numX+numWfin+26, mid=baseY-64;
      const pts=[[x0,mid+76],[x0+(x1-x0)*0.30,mid+44],[x0+(x1-x0)*0.56,mid+4],[x0+(x1-x0)*0.80,mid-8],[x1,mid-66]];
      const end=partialPolyline(pts, easeInOut(lf), "#ffffff", 7, true);
      if(lf>0.82){ const af=clamp((lf-0.82)/0.18,0,1); ctx.save(); ctx.strokeStyle="#fff"; ctx.lineWidth=7; ctx.lineCap="round"; ctx.lineJoin="round"; ctx.shadowColor="#fff"; ctx.shadowBlur=10; const aL=44*af;
        ctx.beginPath(); ctx.moveTo(end[0]-aL*0.2,end[1]+aL); ctx.lineTo(end[0],end[1]); ctx.lineTo(end[0]-aL,end[1]+aL*0.3); ctx.stroke(); ctx.restore(); }
    });
  }

  function drawSpark(t, L){
    const ac=effAccent(), data=series();
    const bx=PAD, by=L.chart[0], bw=W-PAD*2, bh=L.chart[1]-L.chart[0], n=data.length;
    const min=Math.min(...data), max=Math.max(...data), range=(max-min)||1;
    const px=(i)=>bx+(i/(n-1))*bw, py=(v)=>by+bh-26-((v-min)/range)*(bh-52);
    const pts=data.map((v,i)=>[px(i),py(v)]);
    block(t, [SEQ.chart[0],560], (e)=>{
      const f=easeInOut(clamp((t-SEQ.chart[1])/SEQ.chart[2],0,1));
      if(f>0.02){ const segN=n-1,pos2=f*segN,last=Math.min(segN,Math.floor(pos2)),frac=pos2-last; const drawn=pts.slice(0,last+1).map(p=>p.slice()); let endPt=pts[last];
        if(last<segN){const a=pts[last],b=pts[last+1];endPt=[a[0]+(b[0]-a[0])*frac,a[1]+(b[1]-a[1])*frac];drawn.push(endPt);}
        const grad=ctx.createLinearGradient(0,by,0,by+bh); grad.addColorStop(0,hexA(ac,0.34)); grad.addColorStop(1,hexA(ac,0));
        ctx.save(); ctx.globalAlpha=e; ctx.fillStyle=grad; ctx.beginPath(); ctx.moveTo(drawn[0][0],by+bh); drawn.forEach(p=>ctx.lineTo(p[0],p[1])); ctx.lineTo(endPt[0],by+bh); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      const end=partialPolyline(pts,f,ac,5,true);
      if(f>=0.999){ const pulseT=((t-SEQ.chart[1]-SEQ.chart[2])%1800)/1800; if(pulseT>=0){ctx.save();ctx.globalAlpha=(1-pulseT)*0.8;ctx.strokeStyle=ac;ctx.lineWidth=3;ctx.beginPath();ctx.arc(end[0],end[1],11+pulseT*34,0,7);ctx.stroke();ctx.restore();}
        ctx.save();ctx.fillStyle=ac;ctx.shadowColor=ac;ctx.shadowBlur=18;ctx.beginPath();ctx.arc(end[0],end[1],11,0,7);ctx.fill();ctx.restore(); }
    });
  }

  function drawCard(t, L){
    const bx=PAD, bw=W-PAD*2, tx=bx+44, tw=bw-88;
    const f="400 "+L.descFont+"px Archivo";
    const ll=wrapLines(D.description, tw, f);
    const hasSrc=(D.source||"").trim();
    // altezza dinamica: si adatta al testo (niente card mezza vuota)
    const textH=ll.length*L.descLh;
    const bh=clamp(106+textH+(hasSrc?78:44), 230, 1858-L.cardTop);
    const by=L.cardTop;
    block(t, SEQ.card, ()=>{
      const cg=ctx.createLinearGradient(0,by,0,by+bh); cg.addColorStop(0,"#0f1318"); cg.addColorStop(1,"#0b0e12");
      ctx.fillStyle=cg; rrect(bx,by,bw,bh,28); ctx.fill();
      ctx.strokeStyle=LINE; ctx.lineWidth=1.5; rrect(bx,by,bw,bh,28); ctx.stroke();
      ctx.fillStyle=effAccent(); rrect(bx,by+34,8,bh-68,4); ctx.fill();
      text("COSA SIGNIFICA", tx, by+56, "700 24px 'Space Mono'", MUTED, "left", "5px");
      ctx.font=f; ctx.fillStyle="#dfe4ea"; ctx.textAlign="left"; ctx.textBaseline="alphabetic";
      ll.forEach((ln,i)=> ctx.fillText(ln, tx, by+56+52+i*L.descLh));
      if(hasSrc) text(D.source, tx, by+bh-34, "700 24px 'Space Mono'", MUTED, "left", "1px");
    });
  }

  function hexA(hex,a){ const h=hex.replace("#",""); const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16); return `rgba(${r},${g},${b},${a})`; }
  function mix(a,b,w){ const pa=a.replace("#",""),pb=b.replace("#",""); const ar=parseInt(pa.slice(0,2),16),ag=parseInt(pa.slice(2,4),16),ab=parseInt(pa.slice(4,6),16); const br=parseInt(pb.slice(0,2),16),bg=parseInt(pb.slice(2,4),16),bb=parseInt(pb.slice(4,6),16); const r=Math.round(ar+(br-ar)*w),g=Math.round(ag+(bg-ag)*w),bl=Math.round(ab+(bb-ab)*w); return `rgb(${r},${g},${bl})`; }

  // ---- clock / loop ----
  let baseTime=performance.now(), paused=false; const HOLD=1600;
  function durationMs(){ return Math.max(7, D.duration||8)*1000; }
  function replay(){ baseTime=performance.now(); paused=false; syncPauseBtn(); }
  function togglePause(){
    if(paused){ baseTime=performance.now()-(pausedAt||0); paused=false; }
    else { pausedAt=performance.now()-baseTime; paused=true; }
    syncPauseBtn();
  }
  function syncPauseBtn(){ const b=$("#btn-pause"); if(b) b.innerHTML = paused ? "▶ RIPRENDI" : "❚❚ PAUSA"; }
  let pausedAt=0;
  function frame(){ if(!paused){ let t=performance.now()-baseTime; const total=durationMs()+HOLD; if(t>total){baseTime=performance.now();t=0;} draw(Math.min(t,total)); } requestAnimationFrame(frame); }
  window.__reel = { drawAt:(t)=>draw(t), pause:()=>{paused=true;syncPauseBtn();}, resume:replay };

  // ---- export 60fps (motore condiviso: WebCodecs MP4 veloce + fallback) ----
  async function exportVideo(){
    const btn=$("#btn-export");
    paused=true;
    const fname="dato-"+(D.title||"reel").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40);
    try{
      await window.ReelExport.run({ canvas, draw, fps:60, durMs:durationMs(), holdMs:HOLD, bitrate:26000000, filename:fname, btn, toast });
    }catch(e){ console.error(e); toast("Errore export."); }
    paused=false; replay();
  }
  function toast(msg){ const el=$("#toast"); el.textContent=msg; el.classList.add("show"); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove("show"),3500); }

  // ---- data form ----
  function openPanel(on){ $("#panel").classList.toggle("open",on); if(on) fillForm(); }
  function applyPreset(i){
    const p=PRESETS[i]; if(!p) return;
    Object.assign(D, {
      topright:p.topright||D.topright, title:p.title||"",
      value:p.value, decimals:p.decimals||0, prefix:p.prefix||"", suffix:p.suffix||"",
      thousands:!!p.thousands, direction:p.direction||"up", description:p.description||"",
      source:p.source||"", showChart:p.showChart!==false, chartMode:"auto", prices:[],
    });
    save(); fillForm(); renderBg(); replay();
  }
  function populatePresets(){
    const sel=$("#f-preset"); if(!sel) return;
    let html='<option value="">— carica un esempio —</option>'; let g="";
    PRESETS.forEach((p,i)=>{ if(p.g!==g){ if(g) html+="</optgroup>"; html+='<optgroup label="'+p.g+'">'; g=p.g; } html+='<option value="'+i+'">'+p.name+"</option>"; });
    if(g) html+="</optgroup>"; sel.innerHTML=html;
    sel.addEventListener("change",()=>{ if(sel.value!=="") applyPreset(parseInt(sel.value)); });
  }
  function fillForm(){
    const ps=$("#f-preset"); if(ps) ps.value="";
    $("#f-handle").value=D.handle||""; $("#f-kicker").value=D.kicker||""; $("#f-topright").value=D.topright||"";
    $("#f-value").value=D.value; $("#f-prefix").value=D.prefix||""; $("#f-suffix").value=D.suffix||"";
    $("#f-decimals").value=D.decimals||0; $("#f-thousands").checked=!!D.thousands;
    $("#f-decauto").checked=D.decimalsAuto!==false; $("#f-decimals").disabled=D.decimalsAuto!==false;
    $("#f-autoneg").checked=D.autoNeg!==false;
    $("#f-title").value=D.title||""; $("#f-desc").value=D.description||""; $("#f-source").value=D.source||"";
    $("#f-date").value=D.date||""; $("#f-duration").value=D.duration||8; $("#f-prices").value=(D.prices||[]).join(", ");
    setDir(D.direction); setChart(D.showChart); setChartMode(D.chartMode);
  }
  function setDir(d){ D.direction=d; ["up","neutral","down"].forEach(k=>$("#dir-"+k).classList.toggle("on",k===d)); }
  function setChart(on){ D.showChart=!!on; $("#ch-on").classList.toggle("on",!!on); $("#ch-off").classList.toggle("on",!on); $("#chartmode-wrap").style.display=on?"flex":"none"; }
  function setChartMode(m){ D.chartMode=m; $("#cm-auto").classList.toggle("on",m==="auto"); $("#cm-manual").classList.toggle("on",m==="manual"); $("#manual-wrap").style.display=(m==="manual"&&D.showChart)?"flex":"none"; }
  function applyForm(){
    const prices=$("#f-prices").value.split(/[\s,]+/).map(Number).filter(x=>!isNaN(x));
    D.handle=$("#f-handle").value.trim(); D.kicker=$("#f-kicker").value.trim(); D.topright=$("#f-topright").value.trim();
    D.value=parseFloat($("#f-value").value)||0; D.prefix=$("#f-prefix").value; D.suffix=$("#f-suffix").value;
    D.decimals=clamp(parseInt($("#f-decimals").value)||0,0,3); D.thousands=$("#f-thousands").checked;
    D.decimalsAuto=$("#f-decauto").checked;
    D.title=$("#f-title").value.trim(); D.description=$("#f-desc").value.trim(); D.source=$("#f-source").value.trim();
    D.date=$("#f-date").value.trim(); D.duration=clamp(parseFloat($("#f-duration").value)||8,7,20); D.prices=prices;
    D.autoNeg=$("#f-autoneg").checked;
    save(); renderBg(); replay();
  }

  // ---- tweaks bridge ----
  window.addEventListener("reeltweaks",(e)=>{ Object.assign(TW,e.detail||{}); SEQ=buildSeq(); renderBg(); if(e.detail&&e.detail.__replay!==false) replay(); });

  function init(){
    fit(); renderBg();
    populatePresets();
    $("#btn-replay").addEventListener("click",replay);
    $("#btn-pause").addEventListener("click",togglePause);
    $("#btn-data").addEventListener("click",()=>openPanel(!$("#panel").classList.contains("open")));
    $("#btn-export").addEventListener("click",exportVideo);
    $("#panel-close").addEventListener("click",()=>openPanel(false));
    $("#f-apply").addEventListener("click",applyForm);
    $("#dir-up").addEventListener("click",()=>setDir("up"));
    $("#dir-neutral").addEventListener("click",()=>setDir("neutral"));
    $("#dir-down").addEventListener("click",()=>setDir("down"));
    $("#ch-on").addEventListener("click",()=>setChart(true));
    $("#ch-off").addEventListener("click",()=>setChart(false));
    $("#cm-auto").addEventListener("click",()=>setChartMode("auto"));
    $("#cm-manual").addEventListener("click",()=>setChartMode("manual"));
    $("#f-decauto").addEventListener("change",()=>{ $("#f-decimals").disabled=$("#f-decauto").checked; });
    requestAnimationFrame(frame);
  }

  if(document.fonts&&document.fonts.ready){
    Promise.all([document.fonts.load("900 200px Archivo"),document.fonts.load("800 40px Archivo"),document.fonts.load("700 30px 'Space Mono'"),document.fonts.load("400 31px Archivo")]).then(()=>document.fonts.ready).then(init).catch(init);
  } else init();
})();
