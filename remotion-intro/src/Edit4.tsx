import React, { useLayoutEffect, useMemo, useRef } from "react";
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
import words4 from "./words4.json";

/* ------------------------------- timing core ------------------------------- */
const FPS = 30000 / 1001;
const SEC = (s: number) => Math.round(s * FPS);

// Keep-list learned from the studied edit of the same lesson (cuts silences,
// the repeated "đúng không / Đúng không nhỉ", and the 4.3s dead opening).
const SEGS: [number, number][] = [
  [4.30, 8.95],
  [9.30, 12.30],
  [12.70, 17.03],
  [17.34, 18.86],
  [21.76, 23.72],
  [24.08, 30.40],
];
const SEG_FRAMES = SEGS.map(([s, e]) => Math.round((e - s) * FPS));
const OUT_START = SEG_FRAMES.reduce<number[]>((acc, f, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + SEG_FRAMES[i - 1]);
  return acc;
}, []);
export const TOTAL_FRAMES_4 = SEG_FRAMES.reduce((a, b) => a + b, 0);

const srcToOut = (t: number): number => {
  for (let i = 0; i < SEGS.length; i++) {
    const [s, e] = SEGS[i];
    if (t <= e + 1e-6 && t >= s - 1e-6) return OUT_START[i] / FPS + (t - s);
  }
  return 0;
};
const outToSrc = (tOut: number): number => {
  for (let i = 0; i < SEGS.length; i++) {
    const o0 = OUT_START[i] / FPS;
    const len = SEG_FRAMES[i] / FPS;
    if (tOut >= o0 - 1e-6 && tOut <= o0 + len + 1e-6) return SEGS[i][0] + (tOut - o0);
  }
  return -1;
};

const GOLD = "#ffc83d";
const RED = "#e8401c";
const FONT = "'Segoe UI', Arial, sans-serif";

type Word = { w: string; s: number; e: number };
const WORDS: Word[] = words4 as Word[];

/* ------------------- GSAP: timeline seeked by Remotion time ------------------ */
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

/* ------------------------------ jump-cut video ------------------------------ */
const TWIST_SEG = 4; // "À nếu không phải như vậy thì thôi" — punch-in twist

const SegVideo: React.FC<{ idx: number }> = ({ idx }) => {
  const frame = useCurrentFrame();
  const [s] = SEGS[idx];
  const baseZoom = idx % 2 === 0 ? 1.0 : 1.08;
  const k = Math.exp(-frame / 3.2);
  const shake = idx === 0 ? 0 : k * 13 * Math.sin(frame * 2.4);
  const kick = idx === 0 ? 0 : k * (idx === TWIST_SEG ? 0.16 : 0.035);
  return (
    <AbsoluteFill style={{ transform: `translateX(${shake}px) scale(${baseZoom + kick})` }}>
      <OffthreadVideo
        src={staticFile("vid4.mp4")}
        trimBefore={Math.round(s * FPS)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
};

const JumpCutVideo: React.FC = () => (
  <>
    {SEGS.map((_, i) => (
      <Sequence key={i} from={OUT_START[i]} durationInFrames={SEG_FRAMES[i]}>
        <SegVideo idx={i} />
      </Sequence>
    ))}
  </>
);

/* ------------------------------- glitch opening ------------------------------ */
const GlitchOpen: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".gf", { opacity: 1 }, { opacity: 0, duration: 0.16, ease: "power1.out" }, 0);
    t.to(".gf", { opacity: 0.7, duration: 0.05 }, 0.2);
    t.to(".gf", { opacity: 0, duration: 0.1 }, 0.25);
    t.fromTo(".gb1", { x: -1200 }, { x: 1300, duration: 0.3, ease: "power2.in" }, 0.02);
    t.fromTo(".gb2", { x: 1200 }, { x: -1300, duration: 0.34, ease: "power2.in" }, 0.06);
    t.fromTo(".gb3", { x: -1200 }, { x: 1300, duration: 0.26, ease: "power2.in" }, 0.12);
  });
  const bar = (cls: string, top: number, h: number, o: number) => (
    <div className={cls} style={{
      position: "absolute", left: 0, top, width: "100%", height: h,
      background: `rgba(255,255,255,${o})`, mixBlendMode: "overlay",
    }} />
  );
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      {bar("gb1", 420, 90, 0.5)}
      {bar("gb2", 880, 130, 0.4)}
      {bar("gb3", 1380, 70, 0.55)}
      <AbsoluteFill className="gf" style={{ background: "#fff" }} />
    </AbsoluteFill>
  );
};

/* --------------------------- word captions (style copy) ---------------------- */
// 2-4 word white captions with heavy black outline, bottom-centred, like the references.
const KW_RANGES: [number, number][] = [
  [10.30, 12.20],
  [17.40, 18.86],
  [28.40, 29.22],
];

const WordsCaption: React.FC = () => {
  const frame = useCurrentFrame();
  const tSrc = outToSrc(frame / FPS);
  const chunks = useMemo(() => {
    const inKept = (w: Word) => SEGS.some(([s, e]) => w.s >= s - 0.05 && w.s <= e);
    const ws = WORDS.filter(inKept);
    const out: Word[][] = [];
    for (let i = 0; i < ws.length; i += 3) out.push(ws.slice(i, i + 3));
    return out;
  }, []);
  if (tSrc < 0) return null;
  if (KW_RANGES.some(([a, b]) => tSrc >= a && tSrc <= b)) return null; // keyword box replaces caption
  const chunk = chunks.find((c) => tSrc >= c[0].s && tSrc <= c[c.length - 1].e + 0.3) ?? null;
  if (!chunk) return null;
  const age = tSrc - chunk[0].s;
  const pop = Math.min(1, age / 0.13);
  const scale = 0.86 + 0.14 * (1 - Math.pow(1 - pop, 3));
  const SHADOW = Array.from({ length: 8 }, (_, i) => {
    const a = (i * 45 * Math.PI) / 180;
    return `${Math.cos(a) * 5}px ${Math.sin(a) * 5}px 0 #000`;
  }).join(",");
  return (
    <div style={{
      position: "absolute", left: 40, right: 40, top: 1450, textAlign: "center",
      fontFamily: FONT, fontWeight: 900, fontSize: 64, color: "#fff",
      textShadow: SHADOW + ", 0 10px 26px rgba(0,0,0,.6)",
      transform: `scale(${scale})`, lineHeight: 1.2,
    }}>
      {chunk.map((w) => w.w).join(" ")}
    </div>
  );
};

/* ------------------------- keyword boxes (red/gold pops) --------------------- */
const Keywords: React.FC = () => {
  const KWS = [
    { range: KW_RANGES[0], rot: -3, parts: [["TRƯỢT", "#fff"], ["CẤP 3 😱", GOLD]] },
    { range: KW_RANGES[1], rot: 2.5, parts: [["GIỎI CÂU NÀY", "#fff"], ["RỒI?", GOLD]] },
    { range: KW_RANGES[2], rot: -2.5, parts: [["THÀNH THẠO", "#fff"], ["BÀI NÀY 💪", GOLD]] },
  ];
  const root = useGsap((t) => {
    KWS.forEach((k, i) => {
      const t0 = srcToOut(k.range[0]);
      const t1 = srcToOut(k.range[1]);
      const el = `.kw-${i}`;
      t.fromTo(el, { scale: 0, rotation: k.rot - 18, opacity: 0 },
        { scale: 1, rotation: k.rot, opacity: 1, duration: 0.42, ease: "back.out(2.6)" }, t0);
      t.to(el, { scale: 1.06, duration: 0.4, yoyo: true, repeat: 2, ease: "sine.inOut" }, t0 + 0.45);
      t.to(el, { scale: 0, opacity: 0, duration: 0.24, ease: "back.in(1.8)" }, t1 - 0.24);
    });
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none", fontFamily: FONT }}>
      {KWS.map((k, i) => (
        <div key={i} className={`kw-${i}`} style={{
          position: "absolute", left: "50%", top: 1455, transform: "translateX(-50%)",
          background: `linear-gradient(135deg, ${RED}, #b8231f)`,
          border: "4px solid #fff", borderRadius: 18, padding: "16px 34px",
          fontSize: 62, fontWeight: 900, whiteSpace: "nowrap", opacity: 0,
          boxShadow: "0 14px 40px rgba(0,0,0,.55)",
        }}>
          {k.parts.map(([txt, col], j) => (
            <span key={j} style={{ color: col as string, marginRight: j === 0 ? 16 : 0 }}>{txt}</span>
          ))}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/* --------------------- problem scene (đề bài, like Bài 5/9) ------------------ */
const PROBLEM_SRC: [number, number] = [6.05, 8.95];

const ProblemScene: React.FC = () => {
  const durS = PROBLEM_SRC[1] - PROBLEM_SRC[0];
  const root = useGsap((t) => {
    t.fromTo(".pflash", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "power2.out" }, 0);
    t.fromTo(".pgrid", { backgroundPosition: "0px 0px" },
      { backgroundPosition: "160px 160px", duration: durS, ease: "none" }, 0);
    t.fromTo(".de", { scale: 1.2, y: 40, opacity: 0 },
      { scale: 1, y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.08);
    t.to(".de", { y: -10, duration: 1.1, yoyo: true, repeat: Math.ceil(durS / 1.1), ease: "sine.inOut" }, 0.6);
    t.fromTo(".tl1", { x: -420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "back.out(1.9)" }, 0.3);
    t.fromTo(".tl2", { x: 420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "back.out(1.9)" }, 0.45);
    t.fromTo(".icMoney", { scale: 0, rotation: -120, opacity: 0 }, { scale: 1, rotation: -10, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.55);
    t.to(".icMoney", { y: -14, duration: 0.55, yoyo: true, repeat: Math.ceil(durS / 0.55), ease: "sine.inOut" }, 1.0);
    t.fromTo(".icBank", { scale: 0, rotation: 110, opacity: 0 }, { scale: 1, rotation: 8, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.7);
    t.to(".icBank", { y: 12, duration: 0.62, yoyo: true, repeat: Math.ceil(durS / 0.62), ease: "sine.inOut" }, 1.1);
    t.fromTo(".pflash", { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "power2.in" }, durS - 0.18);
  });
  return (
    <AbsoluteFill ref={root} style={{ overflow: "hidden", fontFamily: FONT }}>
      <AbsoluteFill style={{ background: "#0a0a12" }} />
      <AbsoluteFill className="pgrid" style={{
        backgroundImage:
          "repeating-linear-gradient(0deg, rgba(255,255,255,.13) 0 2px, transparent 2px 80px)," +
          "repeating-linear-gradient(90deg, rgba(255,255,255,.13) 0 2px, transparent 2px 80px)",
        backgroundSize: "80px 80px",
      }} />
      <AbsoluteFill style={{ background: "radial-gradient(75% 55% at 50% 42%, transparent 45%, rgba(0,0,0,.5) 100%)" }} />

      {/* title — two slanted lines like the studied edit */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 360, textAlign: "center" }}>
        <div className="tl1" style={{
          display: "inline-block", transform: "rotate(-2.5deg)",
          background: "rgba(8,8,30,.92)", border: "3px solid #fff", borderRadius: 14,
          padding: "12px 30px", fontSize: 58, fontWeight: 900, color: "#fff", opacity: 0,
        }}>TOÁN THỰC TẾ</div>
        <br />
        <div className="tl2" style={{
          display: "inline-block", transform: "rotate(-2.5deg)", marginTop: 14,
          background: `linear-gradient(135deg, ${RED}, #c93b18)`,
          border: "3px solid #fff", borderRadius: 14, padding: "14px 34px",
          fontSize: 66, fontWeight: 900, color: GOLD, opacity: 0,
          boxShadow: "0 14px 44px rgba(0,0,0,.6)",
        }}>PHẦN TRĂM – LÃI SUẤT</div>
      </div>

      {/* problem image */}
      <Img className="de" src={staticFile("assets/de1.png")} style={{
        position: "absolute", left: 60, right: 60, top: 720, width: 960,
        borderRadius: 16, boxShadow: "0 26px 70px rgba(0,0,0,.7)", opacity: 0,
        border: "5px solid #fff",
      }} />

      {/* AI icons */}
      <Img className="icMoney" src={staticFile("assets/gen/gen_money.png")}
        style={{ position: "absolute", right: 30, top: 620, width: 240, height: 240, opacity: 0 }} />
      <Img className="icBank" src={staticFile("assets/gen/gen_bank.png")}
        style={{ position: "absolute", left: 26, top: 1080, width: 230, height: 230, opacity: 0 }} />

      <AbsoluteFill className="pflash" style={{ background: "#fff", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/* ------------------------------- twist vignette ------------------------------ */
const TWIST_SRC: [number, number] = [21.76, 22.7];
const TwistFx: React.FC = () => {
  const durS = TWIST_SRC[1] - TWIST_SRC[0];
  const root = useGsap((t) => {
    t.fromTo(".tv", { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "power1.in" }, 0);
    t.to(".tv", { opacity: 0, duration: durS - 0.2, ease: "power2.out" }, 0.15);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      <AbsoluteFill className="tv" style={{
        opacity: 0,
        background: "radial-gradient(60% 48% at 50% 42%, transparent 50%, rgba(0,0,0,.7) 100%)",
      }} />
    </AbsoluteFill>
  );
};

/* --------------------------------- CTA badge --------------------------------- */
const CTA_SRC: [number, number] = [29.22, 30.40];
const CtaBadge: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".cta4", { scale: 0, rotation: 8, opacity: 0 },
      { scale: 1, rotation: -3, opacity: 1, duration: 0.45, ease: "back.out(2.4)" }, 0.05);
    t.to(".cta4", { scale: 1.07, duration: 0.35, yoyo: true, repeat: 2, ease: "sine.inOut" }, 0.5);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none", fontFamily: FONT }}>
      <div className="cta4" style={{
        position: "absolute", left: "50%", top: 1180, transform: "translateX(-50%)",
        background: `linear-gradient(135deg, #1f86e8, #0c5fb6)`,
        border: "4px solid #fff", borderRadius: 999, padding: "18px 42px",
        fontSize: 56, fontWeight: 900, color: "#fff", whiteSpace: "nowrap", opacity: 0,
        boxShadow: "0 16px 48px rgba(0,0,0,.55)",
      }}>📚 ÔN VỚI THẦY!</div>
    </AbsoluteFill>
  );
};

/* ------------------------------- sound effects ------------------------------- */
const SfxAt: React.FC<{ f: number; src: string; volume?: number }> = ({ f, src, volume = 0.7 }) => (
  <Sequence from={f} durationInFrames={SEC(2)}>
    <Audio src={staticFile(src)} volume={volume} />
  </Sequence>
);

const Sfx: React.FC = () => (
  <>
    <SfxAt f={1} src="sfx/switch.wav" volume={1.3} />
    <SfxAt f={Math.max(0, SEC(srcToOut(PROBLEM_SRC[0])) - 3)} src="sfx/whoosh.wav" volume={2.4} />
    <SfxAt f={SEC(srcToOut(PROBLEM_SRC[1])) - 5} src="sfx/whoosh.wav" volume={2.4} />
    {KW_RANGES.map((r, i) => <SfxAt key={i} f={SEC(srcToOut(r[0]))} src="sfx/whip.wav" volume={2.0} />)}
    <SfxAt f={SEC(srcToOut(TWIST_SRC[0]))} src="sfx/vine-boom.wav" volume={0.9} />
    <SfxAt f={SEC(srcToOut(CTA_SRC[0]))} src="sfx/ding.wav" volume={0.8} />
    {OUT_START.slice(1).map((f, i) => <SfxAt key={`c${i}`} f={f} src="sfx/switch.wav" volume={1.0} />)}
  </>
);

/* ----------------------------------- main ------------------------------------ */
export const Edit4: React.FC = () => {
  const outOf = (r: [number, number]) => ({
    from: SEC(srcToOut(r[0])),
    dur: SEC(srcToOut(r[1])) - SEC(srcToOut(r[0])),
  });
  const prob = outOf(PROBLEM_SRC);
  const twist = outOf(TWIST_SRC);
  const cta = outOf(CTA_SRC);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <JumpCutVideo />
      <Sequence from={twist.from} durationInFrames={twist.dur}><TwistFx /></Sequence>
      <Sequence from={prob.from} durationInFrames={prob.dur}><ProblemScene /></Sequence>
      <WordsCaption />
      <Keywords />
      <Sequence from={cta.from} durationInFrames={cta.dur}><CtaBadge /></Sequence>
      <Sequence from={0} durationInFrames={SEC(0.5)}><GlitchOpen /></Sequence>
      <Sfx />
    </AbsoluteFill>
  );
};
