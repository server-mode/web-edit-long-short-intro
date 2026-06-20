import React, { useLayoutEffect, useRef } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import gsap from "gsap";
import T from "./giaideTimings2.json";
import EQM from "./giaideEqMeta.json";

/* ===========================================================================
   SolveDe3 — heavy-GSAP, asset-rich upgrade. Animated background (moving glow
   orbs + drifting Iconify icons + rising particles), many icons, number
   count-ups, confetti bursts, 3D flips, shine sweeps. Static structural grid
   stays for readability; the *motion* lives in the orb/particle/icon layers.
   All four skills: LaTeX (eq SVGs) + Manim (bar, screen-blend) + Remotion/GSAP
   + edge-tts voice + SFX. Single layout authority → no text overlap.
   =========================================================================== */

const FPS = 30;
const SEC = (s: number) => Math.round(s * FPS);
type Beat = { id: string; text: string; dur: number; start: number; pad: number };
const BEATS = (T as any).beats as Beat[];
const B: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));
export const SOLVE3_FRAMES = SEC((T as any).total + 0.6);
const EQ = EQM as Record<string, { w: number; h: number }>;

const FONT = "'Segoe UI', Arial, sans-serif";
const A_COL = "#4ea8ff";
const B_COL = "#ff9f43";
const GOLD = "#ffc83d";
const GREEN = "#4ade80";
const PURPLE = "#a78bfa";

const at = (id: string) => SEC(B[id].start);
const durf = (id: string) => SEC(B[id].dur + B[id].pad);
const dsec = (id: string) => B[id].dur + B[id].pad;
const ic = (n: string) => staticFile(`giaide/ic/${n}.svg`);
const hash = (i: number, s = 12.9898) => {
  const x = Math.sin(i * s) * 43758.5453;
  return x - Math.floor(x);
};

function useGsap(build: (tl: gsap.core.Timeline) => void) {
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ paused: true });
      build(t);
      tl.current = t;
    }, root);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    tl.current?.seek(frame / fps, false);
  }, [frame, fps]);
  return root;
}

function eqDims(id: string, h: number, maxW = 980) {
  const m = EQ[id] ?? { w: 100, h: 20 };
  let w = h * (m.w / m.h);
  if (w > maxW) {
    w = maxW;
    h = w * (m.h / m.w);
  }
  return { w, h };
}
const Eq: React.FC<{ id: string; h: number; cls: string; maxW?: number }> = ({ id, h, cls, maxW }) => {
  const d = eqDims(id, h, maxW);
  return <Img className={cls} src={staticFile(`giaide/eq/${id}.svg`)} style={{ width: d.w, height: d.h, opacity: 0 }} />;
};
const Ic: React.FC<{ n: string; s: number; cls?: string; style?: React.CSSProperties }> = ({ n, s, cls, style }) => (
  <Img className={cls} src={ic(n)} style={{ width: s, height: s, objectFit: "contain", ...style }} />
);
const Row: React.FC<{ top: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ top, children, style }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", alignItems: "center", gap: 16, ...style }}>
    {children}
  </div>
);

/* ===================== animated background (NEW) ===================== */
const ORBS = [
  { c: A_COL, x: 180, y: 460, r: 520, dx: 120, dy: 90, t: 9 },
  { c: B_COL, x: 880, y: 760, r: 480, dx: -110, dy: 120, t: 11 },
  { c: GOLD, x: 300, y: 1320, r: 560, dx: 140, dy: -100, t: 13 },
  { c: PURPLE, x: 820, y: 1560, r: 500, dx: -90, dy: -120, t: 10 },
];
const BG_ICONS = ["coin", "percent", "banknote", "chart", "hundred", "moneywings", "star", "coin", "percent", "banknote"];

const AnimatedBg: React.FC = () => {
  const root = useGsap((t) => {
    ORBS.forEach((o, i) => {
      t.to(`.orb-${i}`, { x: o.dx, y: o.dy, duration: o.t, ease: "sine.inOut", yoyo: true, repeat: -1 }, 0);
      t.to(`.orb-${i}`, { scale: 1.25, duration: o.t * 0.6, ease: "sine.inOut", yoyo: true, repeat: -1 }, i);
    });
    // drifting icons
    BG_ICONS.forEach((_, i) => {
      const dur = 14 + hash(i + 1) * 12;
      t.to(`.bgi-${i}`, { y: `-=${120 + hash(i + 3) * 160}`, duration: dur, ease: "sine.inOut", yoyo: true, repeat: -1 }, hash(i) * 5);
      t.to(`.bgi-${i}`, { rotation: i % 2 ? 40 : -40, duration: dur * 0.8, ease: "sine.inOut", yoyo: true, repeat: -1 }, 0);
    });
    // rising particles
    for (let i = 0; i < 26; i++) {
      t.fromTo(`.pt-${i}`, { y: 0, opacity: 0 }, { y: -260 - hash(i) * 200, opacity: 0.7, duration: 4 + hash(i + 7) * 4, ease: "none", yoyo: true, repeat: -1 }, hash(i + 2) * 5);
    }
    // gentle grid breathe (NOT a drift)
    t.to(".grid-breathe", { opacity: 0.22, duration: 3.5, ease: "sine.inOut", yoyo: true, repeat: -1 }, 0);
  });
  return (
    <AbsoluteFill ref={root} style={{ background: "#05060a", overflow: "hidden" }}>
      {ORBS.map((o, i) => (
        <div key={i} className={`orb-${i}`} style={{
          position: "absolute", left: o.x - o.r / 2, top: o.y - o.r / 2, width: o.r, height: o.r, borderRadius: "50%",
          background: `radial-gradient(circle, ${o.c}55 0%, ${o.c}00 70%)`, mixBlendMode: "screen", filter: "blur(8px)",
        }} />
      ))}
      <AbsoluteFill className="grid-breathe" style={{
        opacity: 0.14,
        backgroundImage:
          "repeating-linear-gradient(0deg, rgba(255,255,255,.9) 0 1.4px, transparent 1.4px 96px)," +
          "repeating-linear-gradient(90deg, rgba(255,255,255,.9) 0 1.4px, transparent 1.4px 96px)",
      }} />
      {BG_ICONS.map((n, i) => (
        <Img key={i} className={`bgi-${i}`} src={ic(n)} style={{
          position: "absolute", left: 40 + hash(i) * 980, top: 120 + hash(i + 5) * 1600,
          width: 70 + hash(i + 9) * 70, height: 70 + hash(i + 9) * 70, opacity: 0.13,
        }} />
      ))}
      {Array.from({ length: 26 }, (_, i) => (
        <div key={i} className={`pt-${i}`} style={{
          position: "absolute", left: hash(i + 11) * 1080, top: 400 + hash(i + 13) * 1500,
          width: 5 + hash(i) * 7, height: 5 + hash(i) * 7, borderRadius: "50%",
          background: [GOLD, A_COL, B_COL, "#fff"][i % 4], opacity: 0,
        }} />
      ))}
      <AbsoluteFill style={{ background: "radial-gradient(75% 55% at 50% 44%, transparent 42%, rgba(2,3,8,.78) 100%)" }} />
    </AbsoluteFill>
  );
};

/* ===================== confetti burst (reusable) ===================== */
const Confetti: React.FC<{ n?: number; colors?: string[] }> = ({ n = 28, colors = [GOLD, A_COL, B_COL, GREEN, "#fff"] }) => {
  const root = useGsap((t) => {
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const dist = 240 + hash(i) * 260;
      t.fromTo(`.cf-${i}`,
        { x: 0, y: 0, opacity: 1, scale: 0.4 + hash(i + 1) * 0.8 },
        { x: Math.cos(ang) * dist, y: Math.sin(ang) * dist + 120, rotation: hash(i) * 720, opacity: 0, duration: 1.1 + hash(i + 2) * 0.6, ease: "power2.out" }, 0);
    }
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: "50%", top: "46%" }}>
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className={`cf-${i}`} style={{
            position: "absolute", width: 16 + hash(i) * 14, height: 8 + hash(i + 1) * 10,
            background: colors[i % colors.length], borderRadius: 3,
          }} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ===================== count-up number ===================== */
const CountUp: React.FC<{ to: number; dur: number; cls?: string; style?: React.CSSProperties; suffix?: string }> = ({ to, dur, cls, style, suffix = "" }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const root = useGsap((t) => {
    const o = { v: 0 };
    t.to(o, { v: to, duration: dur, ease: "power2.out", onUpdate: () => { if (ref.current) ref.current.textContent = Math.round(o.v) + suffix; } }, 0);
  });
  return <span ref={root}><span ref={ref} className={cls} style={style}>0{suffix}</span></span>;
};

const StepLabel: React.FC<{ text: string; icon: string }> = ({ text, icon }) => (
  <div className="step" style={{
    position: "absolute", left: "50%", top: 110, transform: "translateX(-50%)", opacity: 0,
    background: `linear-gradient(135deg, ${GOLD}, #e69a12)`, color: "#1a1405", fontFamily: FONT,
    fontWeight: 900, fontSize: 44, padding: "12px 30px 12px 22px", borderRadius: 16, whiteSpace: "nowrap",
    boxShadow: "0 10px 30px rgba(0,0,0,.5)", display: "flex", alignItems: "center", gap: 12,
  }}>
    <Img src={ic(icon)} style={{ width: 50, height: 50 }} /> {text}
  </div>
);
const Box: React.FC<{ cls: string; top: number; w: number; h: number; color?: string }> = ({ cls, top, w, h, color = GOLD }) => (
  <div className={cls} style={{
    position: "absolute", left: "50%", top, width: w, height: h, transform: "translateX(-50%)",
    border: `3px solid ${color}`, borderRadius: 16, opacity: 0, boxShadow: `0 0 30px ${color}66`, pointerEvents: "none",
  }} />
);
/* shine sweep overlay for a box region */
const Shine: React.FC<{ cls: string; top: number; w: number; h: number }> = ({ cls, top, w, h }) => (
  <div className={cls} style={{
    position: "absolute", left: "50%", top, width: w, height: h, transform: "translateX(-50%)", opacity: 0,
    borderRadius: 16, overflow: "hidden", pointerEvents: "none",
  }}>
    <div className={`${cls}-bar`} style={{ position: "absolute", top: -10, left: -160, width: 120, height: h + 20, background: "linear-gradient(100deg, transparent, rgba(255,255,255,.55), transparent)", transform: "skewX(-18deg)" }} />
  </div>
);

/* ===================== PREVIEW ===================== */
const Preview: React.FC<{ dur: number }> = ({ dur }) => {
  const root = useGsap((t) => {
    t.fromTo(".pv-ic", { scale: 0, rotation: -40, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, ease: "back.out(2.6)" }, 0.0);
    t.fromTo(".pv-title", { y: -50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "back.out(2)" }, 0.15);
    t.fromTo(".pv-card", { scale: 0.55, opacity: 0, rotationY: 40 }, { scale: 1, opacity: 1, rotationY: 0, duration: 0.6, ease: "back.out(1.6)" }, 0.3);
    t.fromTo(".pv-chip", { scale: 0, opacity: 0, y: 30, rotationX: -60 }, { scale: 1, opacity: 1, y: 0, rotationX: 0, duration: 0.45, ease: "back.out(2.4)", stagger: 0.32 }, 1.7);
    t.fromTo(".pv-q", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.2)" }, 3.3);
    t.to(".pv-card", { scale: 1.02, duration: 0.9, yoyo: true, repeat: 99, ease: "sine.inOut" }, 3.6);
  });
  const chips: [string, string, string][] = [
    ["moneybag", "Vốn: 8 tỷ", GOLD],
    ["homeA", "NH A: 6%/năm", A_COL],
    ["bankB", "NH B: 5%/năm", B_COL],
    ["chart", "Lãi: 450 triệu", GREEN],
  ];
  return (
    <AbsoluteFill ref={root} style={{ fontFamily: FONT }}>
      <div className="pv-ic" style={{ position: "absolute", left: "50%", top: 120, transform: "translateX(-50%)", opacity: 0 }}>
        <Ic n="thinking" s={84} />
      </div>
      <div className="pv-title" style={{ position: "absolute", left: 0, right: 0, top: 232, textAlign: "center", color: GOLD, fontWeight: 900, fontSize: 60, opacity: 0 }}>ĐỀ BÀI</div>
      <div className="pv-card" style={{ position: "absolute", left: 70, right: 70, top: 360, background: "#fbfbf6", borderRadius: 18, padding: "28px 26px", opacity: 0, border: `5px solid ${GOLD}` }}>
        <Img src={staticFile("giaide/de1.png")} style={{ width: "100%", display: "block", borderRadius: 6 }} />
      </div>
      <div style={{ position: "absolute", left: 56, right: 56, top: 1070, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
        {chips.map(([icn, txt, col], i) => (
          <div key={i} className="pv-chip" style={{ opacity: 0, background: "rgba(10,12,24,.92)", border: `2.5px solid ${col}`, color: "#fff", borderRadius: 16, padding: "16px 14px", display: "flex", alignItems: "center", justifyContent: "center", gap: 12, fontWeight: 800, fontSize: 36 }}>
            <Ic n={icn} s={54} /> {txt}
          </div>
        ))}
      </div>
      <div className="pv-q" style={{ position: "absolute", left: 50, right: 50, top: 1440, textAlign: "center", color: GOLD, fontWeight: 900, fontSize: 46, opacity: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <Ic n="thinking" s={56} /> Gửi mỗi ngân hàng bao nhiêu?
      </div>
    </AbsoluteFill>
  );
};

/* ===================== ① ĐẶT ẨN ===================== */
const Andat: React.FC<{ dur: number }> = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".dxic", { scale: 0, rotation: -180, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, ease: "back.out(2.2)" }, 0.4);
    t.fromTo(".dx", { x: -480, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.5);
    t.fromTo(".dyic", { scale: 0, rotation: 180, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, ease: "back.out(2.2)" }, 0.7);
    t.fromTo(".dy", { x: 480, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.8);
    t.fromTo(".sum", { scale: 0, opacity: 0, rotation: -10 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.55, ease: "back.out(2.8)" }, 1.5);
    t.fromTo(".sumbox", { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35 }, 1.75);
    t.fromTo(".sumshine", { opacity: 1 }, { opacity: 1, duration: 0.01 }, 2.0);
    t.fromTo(".sumshine-bar", { x: 0 }, { x: 1000, duration: 0.7, ease: "power2.inOut" }, 2.0);
    t.to(".sumbox", { boxShadow: `0 0 46px ${GOLD}`, duration: 0.7, yoyo: true, repeat: 99, ease: "sine.inOut" }, 2.3);
  });
  const d = eqDims("sum", 110);
  const def = (cls: string, icn: string, txt: string, col: string, top: number) => (
    <div style={{ position: "absolute", left: 60, right: 60, top, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, color: col, fontFamily: FONT, fontWeight: 800, fontSize: 36 }}>
      <Ic n={icn} s={52} cls={cls + "ic"} style={{ opacity: 0 }} />
      <span className={cls} style={{ opacity: 0 }}>{txt}</span>
    </div>
  );
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="① ĐẶT ẨN" icon="pin" />
      {def("dx", "homeA", "x = tiền gửi NH A (tỷ)", A_COL, 300)}
      {def("dy", "bankB", "y = tiền gửi NH B (tỷ)", B_COL, 378)}
      <Box cls="sumbox" top={560 - 22} w={d.w + 80} h={d.h + 44} />
      <Shine cls="sumshine" top={560 - 22} w={d.w + 80} h={d.h + 44} />
      <Row top={560}><Eq id="sum" h={110} cls="sum" /></Row>
      <div style={{ position: "absolute", left: 0, right: 0, top: 700, textAlign: "center", color: "#cfe0f7", fontFamily: FONT, fontSize: 30 }}>phương trình (1)</div>
    </AbsoluteFill>
  );
};

/* ===================== ② PHƯƠNG TRÌNH LÃI ===================== */
const Ptlai: React.FC<{ dur: number }> = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".conv", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(2.2)" }, 0.4);
    t.fromTo(".laiA", { x: -440, opacity: 0, rotationY: -50 }, { x: 0, opacity: 1, rotationY: 0, duration: 0.5, ease: "power3.out" }, 0.85);
    t.fromTo(".laiB", { x: 440, opacity: 0, rotationY: 50 }, { x: 0, opacity: 1, rotationY: 0, duration: 0.5, ease: "power3.out" }, 1.1);
    t.fromTo(".int", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.35 }, 1.9);
    t.fromTo(".int", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.7, ease: "power1.inOut" }, 1.9);
    t.fromTo(".intbox", { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35 }, 2.5);
    t.fromTo(".intshine-bar", { x: 0 }, { x: 1050, duration: 0.7, ease: "power2.inOut" }, 2.7);
    t.to(".intbox", { boxShadow: `0 0 46px ${GOLD}`, duration: 0.7, yoyo: true, repeat: 99, ease: "sine.inOut" }, 2.9);
    t.fromTo(".pic", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(2.4)", stagger: 0.15 }, 0.6);
  });
  const di = eqDims("int", 104);
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="② PHƯƠNG TRÌNH LÃI" icon="percent" />
      <div className="conv" style={{ position: "absolute", left: "50%", top: 278, transform: "translateX(-50%)", opacity: 0, color: GREEN, fontFamily: FONT, fontWeight: 800, fontSize: 36, display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap" }}>
        <Ic n="banknote" s={48} cls="pic" style={{ opacity: 0 }} /> 450 triệu = 0,45 tỷ
      </div>
      <Row top={418}><Ic n="homeA" s={44} cls="pic" style={{ opacity: 0 }} /><Eq id="laiA" h={62} cls="laiA" /></Row>
      <Row top={512}><Ic n="bankB" s={44} cls="pic" style={{ opacity: 0 }} /><Eq id="laiB" h={62} cls="laiB" /></Row>
      <Box cls="intbox" top={700 - 24} w={di.w + 90} h={di.h + 48} />
      <Shine cls="intshine" top={700 - 24} w={di.w + 90} h={di.h + 48} />
      <Row top={700}><Eq id="int" h={104} cls="int" /></Row>
      <div style={{ position: "absolute", left: 0, right: 0, top: 838, textAlign: "center", color: "#cfe0f7", fontFamily: FONT, fontSize: 30 }}>phương trình (2)</div>
    </AbsoluteFill>
  );
};

/* ===================== ③ RÚT THẾ ===================== */
const The: React.FC<{ dur: number }> = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".from1", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.25);
    t.fromTo(".sumref", { x: -300, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "power3.out" }, 0.45);
    t.fromTo(".swapic", { scale: 0, rotation: -180, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.9);
    t.fromTo(".subst", { scale: 0, opacity: 0, rotation: 8 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.6, ease: "back.out(2.6)" }, 1.1);
    t.to(".subst", { scale: 1.1, duration: 0.45, yoyo: true, repeat: 3, ease: "sine.inOut" }, 1.8);
    t.fromTo(".arrow", { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "bounce.out" }, 2.3);
    t.fromTo(".arrowic", { x: -40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "back.out(2)" }, 2.5);
  });
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="③ RÚT THẾ" icon="swap" />
      <div className="from1" style={{ position: "absolute", left: 0, right: 0, top: 320, textAlign: "center", color: "#cfe0f7", fontFamily: FONT, fontSize: 34, fontWeight: 700, opacity: 0 }}>Từ phương trình (1):</div>
      <Row top={400}><Eq id="sum" h={62} cls="sumref" /></Row>
      <div className="swapic" style={{ position: "absolute", left: "50%", top: 500, transform: "translateX(-50%)", opacity: 0 }}><Ic n="swap" s={70} /></div>
      <Row top={600}><Eq id="subst" h={124} cls="subst" /></Row>
      <div className="arrow" style={{ position: "absolute", left: 0, right: 0, top: 790, textAlign: "center", color: GOLD, fontFamily: FONT, fontSize: 40, fontWeight: 900, opacity: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 12 }}>
        <Ic n="arrow" s={48} cls="arrowic" style={{ opacity: 0 }} /> thế vào phương trình (2)
      </div>
    </AbsoluteFill>
  );
};

/* ===================== ④ GIẢI TÌM x ===================== */
const Giai: React.FC<{ dur: number }> = ({ dur }) => {
  const ids = ["g1", "g2", "g3", "g4", "g5"];
  const tops = [360, 508, 656, 804, 960];
  const step = Math.min(1.5, Math.max(0.7, (dur - 2.2) / 5));
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    ids.forEach((id, i) => {
      t.fromTo(`.${id}`, { x: i % 2 ? 340 : -340, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.4 + i * step);
    });
    const last = 0.4 + 4 * step;
    t.fromTo(".g5box", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2.4)" }, last + 0.2);
    t.to(".g5", { scale: 1.3, duration: 0.45, ease: "back.out(2)" }, last + 0.2);
    t.fromTo(".g5ic", { scale: 0, rotation: -90, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, ease: "back.out(2.6)" }, last + 0.3);
    t.to(".g5box", { boxShadow: `0 0 50px ${GOLD}`, duration: 0.6, yoyo: true, repeat: 99, ease: "sine.inOut" }, last + 0.6);
  });
  const d5 = eqDims("g5", 100);
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="④ GIẢI TÌM x" icon="calc" />
      {ids.map((id, i) => (
        <Row key={id} top={tops[i]}><Eq id={id} h={i === 4 ? 100 : 70} cls={id} maxW={920} /></Row>
      ))}
      <Box cls="g5box" top={960 - 28} w={d5.w + 150} h={d5.h + 56} />
      <div className="g5ic" style={{ position: "absolute", left: "50%", top: 960 - 6, transform: `translateX(${d5.w / 2 + 70}px)`, opacity: 0 }}><Ic n="star" s={64} /></div>
    </AbsoluteFill>
  );
};

/* ===================== ⑤ KẾT QUẢ ===================== */
const Ketqua: React.FC<{ dur: number }> = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".g5b", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2.4)" }, 0.35);
    t.fromTo(".yval", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2.4)" }, 0.8);
    t.fromTo(".ansA", { scale: 0, opacity: 0, rotationX: -70 }, { scale: 1, opacity: 1, rotationX: 0, duration: 0.55, ease: "back.out(2.6)" }, 2.6);
    t.fromTo(".ansB", { scale: 0, opacity: 0, rotationX: -70 }, { scale: 1, opacity: 1, rotationX: 0, duration: 0.55, ease: "back.out(2.6)" }, 2.9);
    t.to([".ansA", ".ansB"], { scale: 1.05, duration: 0.45, yoyo: true, repeat: 5, ease: "sine.inOut" }, 3.6);
  });
  const chip = (cls: string, icn: string, label: string, to: number, col: string, top: number) => (
    <div className={cls} style={{ position: "absolute", left: "50%", top, transform: "translateX(-50%)", opacity: 0, background: "rgba(10,12,24,.94)", border: `3px solid ${col}`, color: col, fontFamily: FONT, fontWeight: 900, fontSize: 42, padding: "14px 30px", borderRadius: 16, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 14 }}>
      <Ic n={icn} s={56} /> {label} <CountUp to={to} dur={0.9} /> tỷ
    </div>
  );
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="⑤ KẾT QUẢ" icon="trophy" />
      <Row top={320}><Eq id="g5" h={84} cls="g5b" /></Row>
      <Row top={458}><Eq id="yval" h={74} cls="yval" /></Row>
      {chip("ansA", "homeA", "NH A =", 5, A_COL, 1270)}
      {chip("ansB", "bankB", "NH B =", 3, B_COL, 1372)}
    </AbsoluteFill>
  );
};

/* ===================== ⑥ THỬ LẠI + CTA ===================== */
const Thulai: React.FC<{ dur: number }> = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".check", { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.35 }, 0.4);
    t.fromTo(".check", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "power1.inOut" }, 0.4);
    t.fromTo(".okic", { scale: 0, rotation: -120, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, ease: "back.out(2.6)" }, 1.5);
    t.fromTo(".ok", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.6)" }, 1.6);
    t.fromTo(".banner", { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "back.out(1.9)" }, 2.2);
    t.fromTo(".trophyic", { scale: 0, rotation: -40, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 2.4);
    t.fromTo(".cta", { scale: 0, opacity: 0, rotation: 6 }, { scale: 1, opacity: 1, rotation: -2, duration: 0.55, ease: "back.out(2.4)" }, 2.9);
    t.fromTo(".ctaic", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(2.4)" }, 3.1);
    t.to(".cta", { scale: 1.07, duration: 0.45, yoyo: true, repeat: 99, ease: "sine.inOut" }, 3.4);
  });
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="⑥ THỬ LẠI" icon="check" />
      <Row top={430}><Eq id="check" h={82} cls="check" maxW={1000} /></Row>
      <div className="ok" style={{ position: "absolute", left: 0, right: 0, top: 590, textAlign: "center", color: GREEN, fontFamily: FONT, fontWeight: 900, fontSize: 48, opacity: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <Ic n="check" s={62} cls="okic" style={{ opacity: 0 }} /> ĐÚNG = 450 triệu
      </div>
      <div className="banner" style={{ position: "absolute", left: "50%", top: 760, transform: "translateX(-50%)", opacity: 0, background: "#1a1405", border: `3px solid ${GOLD}`, color: GOLD, fontFamily: FONT, fontWeight: 900, fontSize: 44, padding: "20px 36px", borderRadius: 18, whiteSpace: "nowrap", boxShadow: "0 16px 44px rgba(0,0,0,.6)", display: "flex", alignItems: "center", gap: 16 }}>
        <Ic n="trophy" s={58} cls="trophyic" style={{ opacity: 0 }} /> NH A: 5 tỷ&nbsp;•&nbsp;NH B: 3 tỷ
      </div>
      <div className="cta" style={{ position: "absolute", left: "50%", top: 980, transform: "translateX(-50%)", opacity: 0, background: "linear-gradient(135deg,#1f86e8,#0c5fb6)", color: "#fff", border: "4px solid #fff", fontFamily: FONT, fontWeight: 900, fontSize: 42, padding: "16px 36px", borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 16px 44px rgba(0,0,0,.5)", display: "flex", alignItems: "center", gap: 12 }}>
        <Ic n="teacher" s={56} cls="ctaic" style={{ opacity: 0 }} /> Theo dõi để xem thêm!
      </div>
    </AbsoluteFill>
  );
};

/* ===================== caption + sfx ===================== */
const CAPS: Record<string, string> = {
  andat: "Đặt ẩn x, y (tỷ)  →  x + y = 8",
  ptlai: "Tiền lãi:  0,06x + 0,05y = 0,45",
  the: "Rút y = 8 − x  rồi thế vào (2)",
  giai: "Giải phương trình  →  x = 5",
  ketqua: "NH A = 5 tỷ   •   NH B = 3 tỷ",
  thulai: "Thử lại đúng 0,45 tỷ = 450 triệu ✓",
};
const Caption: React.FC<{ text: string }> = ({ text }) => {
  const root = useGsap((t) => {
    t.fromTo(".cap", { y: 40, opacity: 0, scale: 0.9 }, { y: 0, opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, 0);
  });
  return (
    <AbsoluteFill ref={root} style={{ fontFamily: FONT, pointerEvents: "none" }}>
      <div className="cap" style={{ position: "absolute", left: 50, right: 50, top: 1668, textAlign: "center", background: "rgba(8,10,22,.85)", border: `2px solid ${GOLD}88`, borderRadius: 18, padding: "16px 24px", color: "#fff", fontWeight: 800, fontSize: 40, lineHeight: 1.25 }}>
        {text}
      </div>
    </AbsoluteFill>
  );
};
const SfxAt: React.FC<{ f: number; src: string; vol: number }> = ({ f, src, vol }) => (
  <Sequence from={Math.max(0, f)} durationInFrames={SEC(2.2)}><Audio src={staticFile(src)} volume={vol} /></Sequence>
);
const Sfx: React.FC = () => (
  <>
    <SfxAt f={SEC(0.2)} src="sfx/whoosh.wav" vol={2.0} />
    <SfxAt f={at("preview") + SEC(1.7)} src="sfx/switch.wav" vol={1.2} />
    {["andat", "ptlai", "the", "giai", "ketqua", "thulai"].map((id) => (
      <SfxAt key={`w-${id}`} f={at(id)} src="sfx/whoosh.wav" vol={1.7} />
    ))}
    <SfxAt f={at("andat") + SEC(1.5)} src="sfx/whip.wav" vol={1.6} />
    <SfxAt f={at("ptlai") + SEC(1.9)} src="sfx/whip.wav" vol={1.6} />
    <SfxAt f={at("the") + SEC(1.1)} src="sfx/switch.wav" vol={1.3} />
    {[0, 1, 2, 3].map((i) => {
      const step = Math.min(1.5, Math.max(0.7, (dsec("giai") - 2.2) / 5));
      return <SfxAt key={`gc-${i}`} f={at("giai") + SEC(0.4 + i * step)} src="sfx/switch.wav" vol={1.0} />;
    })}
    <SfxAt f={at("giai") + SEC(0.4 + 4 * Math.min(1.5, Math.max(0.7, (dsec("giai") - 2.2) / 5)) + 0.3)} src="sfx/ding.wav" vol={0.9} />
    <SfxAt f={at("ketqua") + SEC(2.6)} src="sfx/ding.wav" vol={0.9} />
    <SfxAt f={at("thulai") + SEC(1.6)} src="sfx/ding.wav" vol={0.85} />
    <SfxAt f={at("thulai") + SEC(2.9)} src="sfx/vine-boom.wav" vol={0.7} />
  </>
);

/* ===================== main ===================== */
const BeatSeq: React.FC<{ id: string; comp: React.FC<{ dur: number }> }> = ({ id, comp: C }) => (
  <Sequence from={at(id)} durationInFrames={durf(id)}><C dur={dsec(id)} /></Sequence>
);

export const SolveDe3: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: "#05060a" }}>
      <AnimatedBg />

      <Sequence from={0} durationInFrames={durf("preview")}><Preview dur={dsec("preview")} /></Sequence>

      {/* Manim bar clips composited inside via screen blend */}
      <Sequence from={at("andat")} durationInFrames={durf("andat")}>
        <AbsoluteFill style={{ mixBlendMode: "screen" }}>
          <OffthreadVideo src={staticFile("giaide/BarIntro.mp4")} style={{ width: "100%", height: "100%" }} />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={at("ketqua")} durationInFrames={durf("ketqua")}>
        <AbsoluteFill style={{ mixBlendMode: "screen" }}>
          <OffthreadVideo src={staticFile("giaide/BarSplit.mp4")} style={{ width: "100%", height: "100%" }} />
        </AbsoluteFill>
      </Sequence>

      <BeatSeq id="andat" comp={Andat} />
      <BeatSeq id="ptlai" comp={Ptlai} />
      <BeatSeq id="the" comp={The} />
      <BeatSeq id="giai" comp={Giai} />
      <BeatSeq id="ketqua" comp={Ketqua} />
      <BeatSeq id="thulai" comp={Thulai} />

      {/* confetti bursts on the big reveals */}
      <Sequence from={at("ketqua") + SEC(2.6)} durationInFrames={SEC(2.2)}><Confetti n={30} /></Sequence>
      <Sequence from={at("thulai") + SEC(2.2)} durationInFrames={SEC(2.4)}><Confetti n={34} /></Sequence>

      {BEATS.filter((b) => b.id !== "preview").map((b) => (
        <Sequence key={`cap-${b.id}`} from={at(b.id)} durationInFrames={durf(b.id)}><Caption text={CAPS[b.id] ?? ""} /></Sequence>
      ))}

      {BEATS.map((b) => (
        <Sequence key={`v-${b.id}`} from={at(b.id)} durationInFrames={SEC(b.dur) + 8}><Audio src={staticFile(`giaide/voice2/${b.id}.mp3`)} /></Sequence>
      ))}

      <Sfx />
    </AbsoluteFill>
  );
};
