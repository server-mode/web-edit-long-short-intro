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
   SolveDe2 — all four skills woven into ONE Remotion timeline (single layout
   authority → no overlap). Static white grid (never moves). LaTeX equations
   (real latex→svg) animated HARD with GSAP. Manim bar-model clips composited
   INSIDE via mix-blend-mode:screen (pure-black bg → transparent). edge-tts
   voice + sound effects. Opens by previewing the original problem image.
   =========================================================================== */

const FPS = 30;
const SEC = (s: number) => Math.round(s * FPS);
type Beat = { id: string; text: string; dur: number; start: number; pad: number };
const BEATS = (T as any).beats as Beat[];
const B: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));
export const SOLVE2_FRAMES = SEC((T as any).total + 0.6);
const EQ = EQM as Record<string, { w: number; h: number }>;

const FONT = "'Segoe UI', Arial, sans-serif";
const A_COL = "#4ea8ff";
const B_COL = "#ff9f43";
const GOLD = "#ffc83d";
const GREEN = "#4ade80";

const at = (id: string) => SEC(B[id].start);
const durf = (id: string) => SEC(B[id].dur + B[id].pad);

/* ---- GSAP timeline seeked by Remotion local frame ---- */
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

/* ---- equation sizing (cap width) ---- */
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

/* row container that horizontally centers an animated child */
const Row: React.FC<{ top: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ top, children, style }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", alignItems: "center", gap: 18, ...style }}>
    {children}
  </div>
);

/* ---- static grid (NEVER animates) ---- */
const StaticGrid: React.FC = () => (
  <AbsoluteFill style={{ background: "#05060a" }}>
    <AbsoluteFill
      style={{
        backgroundImage:
          "repeating-linear-gradient(0deg, rgba(255,255,255,.14) 0 1.4px, transparent 1.4px 96px)," +
          "repeating-linear-gradient(90deg, rgba(255,255,255,.14) 0 1.4px, transparent 1.4px 96px)",
      }}
    />
    <AbsoluteFill style={{ background: "radial-gradient(70% 50% at 50% 42%, transparent 50%, rgba(0,0,0,.55) 100%)" }} />
  </AbsoluteFill>
);

const StepLabel: React.FC<{ text: string }> = ({ text }) => (
  <div
    className="step"
    style={{
      position: "absolute", left: "50%", top: 110, transform: "translateX(-50%)", opacity: 0,
      background: `linear-gradient(135deg, ${GOLD}, #e69a12)`, color: "#1a1405", fontFamily: FONT,
      fontWeight: 900, fontSize: 44, padding: "12px 34px", borderRadius: 14, whiteSpace: "nowrap",
      boxShadow: "0 10px 30px rgba(0,0,0,.5)",
    }}
  >
    {text}
  </div>
);

/* glow box that wraps a focal equation */
const Box: React.FC<{ cls: string; top: number; w: number; h: number; color?: string }> = ({ cls, top, w, h, color = GOLD }) => (
  <div
    className={cls}
    style={{
      position: "absolute", left: "50%", top, width: w, height: h, transform: "translateX(-50%)",
      border: `3px solid ${color}`, borderRadius: 16, opacity: 0,
      boxShadow: `0 0 30px ${color}66`, pointerEvents: "none",
    }}
  />
);

/* =========================== PREVIEW (đề bài) =========================== */
const Preview: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".pv-title", { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "back.out(2)" }, 0.1);
    t.fromTo(".pv-card", { scale: 0.6, opacity: 0, rotation: -3 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.7, ease: "back.out(1.7)" }, 0.3);
    t.fromTo(".pv-card", { boxShadow: "0 0 0px rgba(255,200,61,0)" }, { boxShadow: "0 22px 60px rgba(0,0,0,.7)", duration: 0.5 }, 0.6);
    // callout chips stagger in
    t.fromTo(".pv-chip", { scale: 0, opacity: 0, y: 30 }, { scale: 1, opacity: 1, y: 0, duration: 0.5, ease: "back.out(2.4)", stagger: 0.55 }, 2.4);
    // gentle emphasis pulse on the card while the problem is read
    t.to(".pv-card", { scale: 1.02, duration: 1.0, yoyo: true, repeat: 6, ease: "sine.inOut" }, 4.5);
  });
  const chips: [string, string][] = [
    ["💰 Vốn: 8 tỷ", GOLD],
    ["🏦 NH A: 6%/năm", A_COL],
    ["🏦 NH B: 5%/năm", B_COL],
    ["📈 Tổng lãi: 450 triệu", GREEN],
  ];
  return (
    <AbsoluteFill ref={root} style={{ fontFamily: FONT }}>
      <div className="pv-title" style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", color: GOLD, fontWeight: 900, fontSize: 64, opacity: 0 }}>
        ĐỀ BÀI
      </div>
      <div
        className="pv-card"
        style={{
          position: "absolute", left: 70, right: 70, top: 360, background: "#fbfbf6", borderRadius: 18,
          padding: "30px 28px", opacity: 0, border: `5px solid ${GOLD}`,
        }}
      >
        <Img src={staticFile("giaide/de1.png")} style={{ width: "100%", display: "block", borderRadius: 6 }} />
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 1080, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {chips.map(([txt, col], i) => (
          <div
            key={i}
            className="pv-chip"
            style={{
              opacity: 0, background: "rgba(10,12,24,.9)", border: `2.5px solid ${col}`, color: "#fff",
              borderRadius: 16, padding: "20px 16px", textAlign: "center", fontWeight: 800, fontSize: 38,
            }}
          >
            {txt}
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 1430, textAlign: "center", color: GOLD, fontWeight: 900, fontSize: 46 }}>
        ❓ Gửi mỗi ngân hàng bao nhiêu?
      </div>
    </AbsoluteFill>
  );
};

/* =========================== ① ĐẶT ẨN =========================== */
const Andat: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".dx", { x: -500, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: "power3.out" }, 0.4);
    t.fromTo(".dy", { x: 500, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: "power3.out" }, 0.6);
    t.fromTo(".sum", { scale: 0, opacity: 0, rotation: -10 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.6, ease: "back.out(2.6)" }, 1.4);
    t.fromTo(".sumbox", { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4 }, 1.7);
    t.to(".sumbox", { boxShadow: `0 0 46px ${GOLD}`, duration: 0.7, yoyo: true, repeat: -1, ease: "sine.inOut" }, 2.1);
  });
  const def = (cls: string, txt: string, col: string, top: number) => (
    <div className={cls} style={{ position: "absolute", left: 70, right: 70, top, opacity: 0, color: col, fontFamily: FONT, fontWeight: 800, fontSize: 38, textAlign: "center" }}>{txt}</div>
  );
  const d = eqDims("sum", 110);
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="① ĐẶT ẨN" />
      {def("dx", "x = tiền gửi Ngân hàng A  (tỷ)", A_COL, 300)}
      {def("dy", "y = tiền gửi Ngân hàng B  (tỷ)", B_COL, 380)}
      <Box cls="sumbox" top={560 - 22} w={d.w + 80} h={d.h + 44} />
      <Row top={560}><Eq id="sum" h={110} cls="sum" /></Row>
      <div style={{ position: "absolute", left: 0, right: 0, top: 560 + 130, textAlign: "center", color: "#cfe0f7", fontFamily: FONT, fontSize: 30 }}>phương trình (1)</div>
    </AbsoluteFill>
  );
};

/* =========================== ② PHƯƠNG TRÌNH LÃI =========================== */
const Ptlai: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".conv", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2.2)" }, 0.4);
    t.fromTo(".laiA", { x: -450, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.9);
    t.fromTo(".laiB", { x: 450, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 1.2);
    // big interest equation: write-on wipe + pop
    t.fromTo(".int", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" }, 2.0);
    t.fromTo(".int", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.8, ease: "power1.inOut" }, 2.0);
    t.fromTo(".intbox", { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4 }, 2.6);
    t.to(".intbox", { boxShadow: `0 0 46px ${GOLD}`, duration: 0.7, yoyo: true, repeat: -1, ease: "sine.inOut" }, 3.0);
  });
  const di = eqDims("int", 104);
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="② PHƯƠNG TRÌNH LÃI" />
      <div className="conv" style={{ position: "absolute", left: "50%", top: 280, transform: "translateX(-50%)", opacity: 0, color: GREEN, fontFamily: FONT, fontWeight: 800, fontSize: 38, whiteSpace: "nowrap" }}>
        450 triệu = 0,45 tỷ
      </div>
      <Row top={420}><Eq id="laiA" h={66} cls="laiA" /></Row>
      <Row top={520}><Eq id="laiB" h={66} cls="laiB" /></Row>
      <Box cls="intbox" top={700 - 24} w={di.w + 90} h={di.h + 48} />
      <Row top={700}><Eq id="int" h={104} cls="int" /></Row>
      <div style={{ position: "absolute", left: 0, right: 0, top: 700 + 128, textAlign: "center", color: "#cfe0f7", fontFamily: FONT, fontSize: 30 }}>phương trình (2)</div>
    </AbsoluteFill>
  );
};

/* =========================== ③ RÚT THẾ =========================== */
const The: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".from1", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3);
    t.fromTo(".sumref", { x: -300, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.5);
    t.fromTo(".subst", { scale: 0, opacity: 0, rotation: 8 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.7, ease: "back.out(2.4)" }, 1.2);
    t.to(".subst", { scale: 1.08, duration: 0.5, yoyo: true, repeat: 3, ease: "sine.inOut" }, 2.0);
    t.fromTo(".arrow", { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "bounce.out" }, 2.6);
  });
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="③ RÚT THẾ" />
      <div className="from1" style={{ position: "absolute", left: 0, right: 0, top: 320, textAlign: "center", color: "#cfe0f7", fontFamily: FONT, fontSize: 34, fontWeight: 700, opacity: 0 }}>Từ phương trình (1):</div>
      <Row top={400}><Eq id="sum" h={64} cls="sumref" /></Row>
      <Row top={560}><Eq id="subst" h={124} cls="subst" /></Row>
      <div className="arrow" style={{ position: "absolute", left: 0, right: 0, top: 760, textAlign: "center", color: GOLD, fontFamily: FONT, fontSize: 40, fontWeight: 900, opacity: 0 }}>⟶ thế vào phương trình (2)</div>
    </AbsoluteFill>
  );
};

/* =========================== ④ GIẢI TÌM x =========================== */
const Giai: React.FC = () => {
  const ids = ["g1", "g2", "g3", "g4", "g5"];
  const tops = [360, 510, 660, 810, 970];
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    ids.forEach((id, i) => {
      const start = 0.5 + i * 1.7;
      t.fromTo(`.${id}`, { x: i % 2 ? 360 : -360, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: "power3.out" }, start);
    });
    // highlight final x = 5
    t.fromTo(".g5box", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.5 + 4 * 1.7 + 0.3);
    t.to(".g5", { scale: 1.25, duration: 0.5, ease: "back.out(2)" }, 0.5 + 4 * 1.7 + 0.3);
    t.to(".g5box", { boxShadow: `0 0 50px ${GOLD}`, duration: 0.6, yoyo: true, repeat: -1, ease: "sine.inOut" }, 0.5 + 4 * 1.7 + 0.8);
  });
  const d5 = eqDims("g5", 96);
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="④ GIẢI TÌM x" />
      {ids.map((id, i) => (
        <Row key={id} top={tops[i]}>
          <Eq id={id} h={i === 4 ? 96 : 72} cls={id} maxW={940} />
        </Row>
      ))}
      <Box cls="g5box" top={970 - 26} w={d5.w + 90} h={d5.h + 52} />
    </AbsoluteFill>
  );
};

/* =========================== ⑤ KẾT QUẢ =========================== */
const Ketqua: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".g5b", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.4);
    t.fromTo(".yval", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.9);
    // answer chips burst (below the Manim bar)
    t.fromTo(".ansA", { scale: 0, opacity: 0, rotation: -8 }, { scale: 1, opacity: 1, rotation: -2, duration: 0.55, ease: "back.out(2.6)" }, 3.0);
    t.fromTo(".ansB", { scale: 0, opacity: 0, rotation: 8 }, { scale: 1, opacity: 1, rotation: 2, duration: 0.55, ease: "back.out(2.6)" }, 3.3);
    t.to([".ansA", ".ansB"], { scale: 1.06, duration: 0.5, yoyo: true, repeat: 4, ease: "sine.inOut" }, 3.9);
  });
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="⑤ KẾT QUẢ" />
      <Row top={320}><Eq id="g5" h={84} cls="g5b" /></Row>
      <Row top={460}><Eq id="yval" h={76} cls="yval" /></Row>
      {/* answer chips sit BELOW the Manim bar band (840–1180) */}
      <div className="ansA" style={{ position: "absolute", left: "50%", top: 1270, transform: "translateX(-50%)", opacity: 0, background: "rgba(10,12,24,.92)", border: `3px solid ${A_COL}`, color: A_COL, fontFamily: FONT, fontWeight: 900, fontSize: 44, padding: "14px 34px", borderRadius: 16, whiteSpace: "nowrap" }}>
        Ngân hàng A = 5 tỷ
      </div>
      <div className="ansB" style={{ position: "absolute", left: "50%", top: 1370, transform: "translateX(-50%)", opacity: 0, background: "rgba(10,12,24,.92)", border: `3px solid ${B_COL}`, color: B_COL, fontFamily: FONT, fontWeight: 900, fontSize: 44, padding: "14px 34px", borderRadius: 16, whiteSpace: "nowrap" }}>
        Ngân hàng B = 3 tỷ
      </div>
    </AbsoluteFill>
  );
};

/* =========================== ⑥ THỬ LẠI + CTA =========================== */
const Thulai: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".step", { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, 0);
    t.fromTo(".check", { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.4 }, 0.5);
    t.fromTo(".check", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 1.0, ease: "power1.inOut" }, 0.5);
    t.fromTo(".ok", { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(2.6)" }, 1.9);
    t.fromTo(".banner", { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "back.out(1.9)" }, 2.5);
    t.fromTo(".cta", { scale: 0, opacity: 0, rotation: 6 }, { scale: 1, opacity: 1, rotation: -2, duration: 0.6, ease: "back.out(2.4)" }, 3.2);
    t.to(".cta", { scale: 1.07, duration: 0.45, yoyo: true, repeat: -1, ease: "sine.inOut" }, 3.9);
  });
  return (
    <AbsoluteFill ref={root}>
      <StepLabel text="⑥ THỬ LẠI" />
      <Row top={430}><Eq id="check" h={84} cls="check" maxW={1000} /></Row>
      <div className="ok" style={{ position: "absolute", left: 0, right: 0, top: 600, textAlign: "center", color: GREEN, fontFamily: FONT, fontWeight: 900, fontSize: 48, opacity: 0 }}>
        ✓ ĐÚNG = 450 triệu
      </div>
      <div className="banner" style={{ position: "absolute", left: "50%", top: 770, transform: "translateX(-50%)", opacity: 0, background: "#1a1405", border: `3px solid ${GOLD}`, color: GOLD, fontFamily: FONT, fontWeight: 900, fontSize: 46, padding: "20px 40px", borderRadius: 18, whiteSpace: "nowrap", boxShadow: "0 16px 44px rgba(0,0,0,.6)" }}>
        NH A: 5 tỷ&nbsp;&nbsp;•&nbsp;&nbsp;NH B: 3 tỷ
      </div>
      <div className="cta" style={{ position: "absolute", left: "50%", top: 980, transform: "translateX(-50%)", opacity: 0, background: "linear-gradient(135deg,#1f86e8,#0c5fb6)", color: "#fff", border: "4px solid #fff", fontFamily: FONT, fontWeight: 900, fontSize: 44, padding: "16px 40px", borderRadius: 999, whiteSpace: "nowrap", boxShadow: "0 16px 44px rgba(0,0,0,.5)" }}>
        ❤️ Theo dõi để xem thêm!
      </div>
    </AbsoluteFill>
  );
};

/* =========================== bottom caption band =========================== */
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
    t.fromTo(".cap", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: "power3.out" }, 0);
  });
  return (
    <AbsoluteFill ref={root} style={{ fontFamily: FONT, pointerEvents: "none" }}>
      <div className="cap" style={{ position: "absolute", left: 50, right: 50, top: 1660, textAlign: "center", background: "rgba(8,10,22,.82)", border: `2px solid ${GOLD}88`, borderRadius: 18, padding: "18px 26px", color: "#fff", fontWeight: 800, fontSize: 40, lineHeight: 1.25 }}>
        {text}
      </div>
    </AbsoluteFill>
  );
};

/* =========================== sound effects =========================== */
const SfxAt: React.FC<{ f: number; src: string; vol: number }> = ({ f, src, vol }) => (
  <Sequence from={Math.max(0, f)} durationInFrames={SEC(2.2)}>
    <Audio src={staticFile(src)} volume={vol} />
  </Sequence>
);
const Sfx: React.FC = () => (
  <>
    <SfxAt f={SEC(0.2)} src="sfx/whoosh.wav" vol={2.2} />
    {/* transition whoosh at each step start */}
    {["andat", "ptlai", "the", "giai", "ketqua", "thulai"].map((id) => (
      <SfxAt key={`w-${id}`} f={at(id)} src="sfx/whoosh.wav" vol={1.8} />
    ))}
    {/* equation pops */}
    <SfxAt f={at("andat") + SEC(1.4)} src="sfx/switch.wav" vol={1.3} />
    <SfxAt f={at("ptlai") + SEC(2.0)} src="sfx/whip.wav" vol={1.8} />
    <SfxAt f={at("the") + SEC(1.2)} src="sfx/switch.wav" vol={1.3} />
    {/* giai chain clicks */}
    {[0, 1, 2, 3].map((i) => (
      <SfxAt key={`gc-${i}`} f={at("giai") + SEC(0.5 + i * 1.7)} src="sfx/switch.wav" vol={1.0} />
    ))}
    <SfxAt f={at("giai") + SEC(0.5 + 4 * 1.7)} src="sfx/ding.wav" vol={0.85} />
    <SfxAt f={at("ketqua") + SEC(3.0)} src="sfx/ding.wav" vol={0.85} />
    <SfxAt f={at("thulai") + SEC(1.9)} src="sfx/ding.wav" vol={0.8} />
    <SfxAt f={at("thulai") + SEC(3.2)} src="sfx/vine-boom.wav" vol={0.7} />
  </>
);

/* =========================== main =========================== */
const BeatSeq: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <Sequence from={at(id)} durationInFrames={durf(id)}>
    {children}
  </Sequence>
);

export const SolveDe2: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: "#05060a" }}>
      <StaticGrid />

      {/* preview occupies the whole first beat */}
      <Sequence from={0} durationInFrames={durf("preview")}>
        <Preview />
      </Sequence>

      {/* Manim bar-model clips composited via screen blend (deep, not overlay) */}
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

      {/* solving steps */}
      <BeatSeq id="andat"><Andat /></BeatSeq>
      <BeatSeq id="ptlai"><Ptlai /></BeatSeq>
      <BeatSeq id="the"><The /></BeatSeq>
      <BeatSeq id="giai"><Giai /></BeatSeq>
      <BeatSeq id="ketqua"><Ketqua /></BeatSeq>
      <BeatSeq id="thulai"><Thulai /></BeatSeq>

      {/* captions (skip preview — it has its own copy) */}
      {BEATS.filter((b) => b.id !== "preview").map((b) => (
        <Sequence key={`cap-${b.id}`} from={at(b.id)} durationInFrames={durf(b.id)}>
          <Caption text={CAPS[b.id] ?? ""} />
        </Sequence>
      ))}

      {/* AI voice per beat */}
      {BEATS.map((b) => (
        <Sequence key={`v-${b.id}`} from={at(b.id)} durationInFrames={SEC(b.dur) + 8}>
          <Audio src={staticFile(`giaide/voice2/${b.id}.mp3`)} />
        </Sequence>
      ))}

      <Sfx />
    </AbsoluteFill>
  );
};
