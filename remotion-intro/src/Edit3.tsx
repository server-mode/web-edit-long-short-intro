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
import words3 from "./words3.json";

/* ------------------------------- timing core ------------------------------- */
const FPS = 30000 / 1001; // exactly half of the 59.94fps source — judder-free
const SEC = (s: number) => Math.round(s * FPS);

// Jump-cut keep-list (source seconds): silences, long "À", breaths removed.
const SEGS: [number, number][] = [
  [8.40, 21.95],
  [22.30, 25.10],
  [25.50, 27.35],
  [27.66, 29.16],
  [29.74, 36.74],
  [37.30, 38.50],
];
const SEG_FRAMES = SEGS.map(([s, e]) => Math.round((e - s) * FPS));
const OUT_START = SEG_FRAMES.reduce<number[]>((acc, f, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + SEG_FRAMES[i - 1]);
  return acc;
}, []);
export const TOTAL_FRAMES = SEG_FRAMES.reduce((a, b) => a + b, 0);

const srcToOut = (t: number): number => {
  for (let i = 0; i < SEGS.length; i++) {
    const [s, e] = SEGS[i];
    if (t <= e + 1e-6 && t >= s - 1e-6) return OUT_START[i] / FPS + (t - s);
  }
  return 0;
};

const GOLD = "#ffc83d";
const CYAN = "#3fd8ff";
const PINK = "#ff4d7d";
const DARK = "#0c0a24";
const FONT = "'Segoe UI', Arial, sans-serif";

type Word = { w: string; s: number; e: number };
const WORDS: Word[] = words3 as Word[];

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
const FOCUS_SEG = 1; // src 22.30–25.10: camera-focus moment

const SegVideo: React.FC<{ idx: number }> = ({ idx }) => {
  const frame = useCurrentFrame(); // local
  const [s] = SEGS[idx];
  const baseZoom = idx % 2 === 0 ? 1.0 : 1.085;
  const k = Math.exp(-frame / 3.2);
  const shake = idx === 0 ? 0 : k * 14 * Math.sin(frame * 2.4);
  const zoomKick = idx === 0 ? 0 : k * 0.035;
  // slow push-in during the focus segment
  const push = idx === FOCUS_SEG ? (frame / SEG_FRAMES[idx]) * 0.055 : 0;
  return (
    <AbsoluteFill style={{ transform: `translateX(${shake}px) scale(${baseZoom + zoomKick + push})` }}>
      <OffthreadVideo
        src={staticFile("vid3.mp4")}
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

/* --------------------------- focus vignette overlay -------------------------- */
const FOCUS_SRC: [number, number] = [22.45, 25.05];

const FocusVignette: React.FC = () => {
  const durS = FOCUS_SRC[1] - FOCUS_SRC[0];
  const root = useGsap((t) => {
    t.fromTo(".vig", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0);
    t.to(".vig", { opacity: 0, duration: 0.45, ease: "power2.in" }, durS - 0.45);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      <AbsoluteFill className="vig" style={{
        opacity: 0,
        background: "radial-gradient(62% 50% at 50% 42%, transparent 55%, rgba(0,0,0,.62) 100%)",
      }} />
    </AbsoluteFill>
  );
};

/* ------------------------------ hook intro card ------------------------------ */
const HookIntro: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".hflash", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "power2.out" }, 0);
    t.fromTo(".hdim", { opacity: 0.55 }, { opacity: 0.55, duration: 0.9 }, 0);
    t.to(".hdim", { opacity: 0, duration: 0.35, ease: "power2.in" }, 0.9);
    t.fromTo(".hclock", { scale: 0, rotation: -160 }, { scale: 1, rotation: -8, duration: 0.5, ease: "back.out(2.2)" }, 0.06);
    t.to(".hclock", { rotation: 8, duration: 0.12, yoyo: true, repeat: 5, ease: "sine.inOut" }, 0.56);
    t.to(".hclock", { scale: 0, opacity: 0, duration: 0.25, ease: "back.in(2)" }, 1.0);
    t.fromTo(".htext", { scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.32, ease: "power4.in" }, 0.12);
    t.to(".htext", { x: 6, duration: 0.05, yoyo: true, repeat: 7, ease: "none" }, 0.44);
    t.to(".htext", { scale: 0.6, opacity: 0, duration: 0.25, ease: "back.in(2)" }, 1.0);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none", fontFamily: FONT }}>
      <AbsoluteFill className="hdim" style={{ background: "rgba(2,4,16,.55)", opacity: 0 }} />
      <Img className="hclock" src={staticFile("assets/clock.png")}
        style={{ position: "absolute", left: 330, top: 360, width: 420, height: 420, opacity: 1 }} />
      <div className="htext" style={{
        position: "absolute", left: 0, right: 0, top: 800, textAlign: "center",
        fontSize: 104, fontWeight: 900, color: "#fff", lineHeight: 1.05,
        textShadow: "0 6px 26px rgba(0,0,0,.7)", opacity: 0,
      }}>
        CHỈ CÒN<br />
        <span style={{
          background: `linear-gradient(180deg,#fff3c8,${GOLD} 55%,#e8930c)`,
          WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        }}>VÀI TUẦN!</span>
      </div>
      <AbsoluteFill className="hflash" style={{ background: "#fff" }} />
    </AbsoluteFill>
  );
};

/* ------------------------------- 99% live counter ---------------------------- */
const C99_SRC: [number, number] = [12.55, 14.9];

const Counter99: React.FC = () => {
  const durS = C99_SRC[1] - C99_SRC[0];
  const numRef = useRef<HTMLSpanElement>(null);
  const root = useGsap((t) => {
    const o = { v: 0 };
    t.fromTo(".c99", { scale: 0, rotation: -10, opacity: 0 },
      { scale: 1, rotation: -4, opacity: 1, duration: 0.4, ease: "back.out(2.4)" }, 0);
    t.to(o, {
      v: 99, duration: 1.1, ease: "power2.out",
      onUpdate: () => { if (numRef.current) numRef.current.textContent = String(Math.round(o.v)); },
    }, 0.25);
    t.to(".c99", { scale: 1.14, duration: 0.16, yoyo: true, repeat: 1, ease: "power2.inOut" }, 1.4);
    t.to(".spk", {
      keyframes: [
        { opacity: 1, scale: 1, duration: 0.001 },
        {
          x: (i: number) => Math.cos((i * 36 * Math.PI) / 180) * 150,
          y: (i: number) => Math.sin((i * 36 * Math.PI) / 180) * 120,
          opacity: 0, scale: 0, duration: 0.7, ease: "power2.out",
        },
      ], stagger: 0.012,
    }, 1.42);
    t.to(".c99", { scale: 0, opacity: 0, duration: 0.28, ease: "back.in(1.8)" }, durS - 0.28);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none", fontFamily: FONT }}>
      <div className="c99" style={{
        position: "absolute", left: "50%", top: 330, transform: "translateX(-50%)",
        background: "rgba(8,8,30,.9)", border: `5px solid ${GOLD}`, borderRadius: 28,
        padding: "18px 44px", textAlign: "center", opacity: 0,
        boxShadow: `0 14px 44px rgba(0,0,0,.55), 0 0 34px ${GOLD}66`,
      }}>
        <span style={{
          fontSize: 130, fontWeight: 900, lineHeight: 1,
          background: `linear-gradient(180deg,#fff3c8,${GOLD} 55%,#e8930c)`,
          WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        }}>
          <span ref={numRef}>0</span>%
        </span>
        <div style={{ fontSize: 34, fontWeight: 900, color: "#fff", marginTop: 2 }}>2K11 TỰ TIN RỒI!</div>
      </div>
      {Array.from({ length: 10 }).map((_, i) => (
        <div className="spk" key={i} style={{
          position: "absolute", left: "50%", top: 430, width: 14, height: 14,
          borderRadius: i % 2 ? 999 : 3, background: i % 2 ? GOLD : CYAN, opacity: 0,
        }} />
      ))}
    </AbsoluteFill>
  );
};

/* --------------------------------- asset rain -------------------------------- */
const RAIN_SRC: [number, number] = [15.0, 16.6];
const RAIN_ICONS = ["book", "target", "fire", "book", "target", "fire"];

const AssetRain: React.FC = () => {
  const root = useGsap((t) => {
    t.to(".drop", {
      keyframes: [
        { opacity: 1, duration: 0.001 },
        { y: 2150, rotation: (i: number) => 200 + i * 40, duration: 1.45, ease: "power1.in" },
      ],
      stagger: 0.1,
    }, 0.02);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      {RAIN_ICONS.map((ic, i) => (
        <Img key={i} className="drop" src={staticFile(`assets/${ic}.png`)} style={{
          position: "absolute", top: -240, left: 40 + i * 170, width: 170, height: 170,
          opacity: 0, transform: `rotate(${i * 25}deg)`,
        }} />
      ))}
    </AbsoluteFill>
  );
};

/* ------------------------------- keyword pops ------------------------------- */
type Pop = { t0: number; t1: number; text: string; icon: string; x: number; y: number; rot: number; color: string };
const POPS_SRC: Pop[] = [
  { t0: 9.8, t1: 11.7, text: "THI CẤP 3 TỚI NƠI!", icon: "clock", x: 540, y: 300, rot: -4, color: PINK },
  { t0: 20.6, t1: 21.9, text: "AI CHẢ BIẾT LÀM!", icon: "target", x: 560, y: 300, rot: 3, color: CYAN },
  { t0: 22.6, t1: 24.9, text: "THÀNH THẠO HẾT RỒI?", icon: "book", x: 520, y: 295, rot: -3, color: GOLD },
  { t0: 25.8, t1: 27.2, text: "KHÔNG AI THIẾU TỰ TIN?", icon: "fire", x: 540, y: 300, rot: 4, color: PINK },
  { t0: 27.9, t1: 29.1, text: "PHẢI 99% RỒI!", icon: "trophy", x: 560, y: 295, rot: -3, color: CYAN },
  { t0: 30.0, t1: 32.3, text: "VẪN CÒN SÓT EM?", icon: "target", x: 520, y: 295, rot: 3, color: GOLD },
  { t0: 34.5, t1: 35.9, text: "CHƯA TỰ TIN? ÔN LẠI!", icon: "book", x: 540, y: 298, rot: -3, color: PINK },
];
const POPS = POPS_SRC.map((p) => ({ ...p, t0: srcToOut(p.t0), t1: srcToOut(p.t1) }));

const Pops: React.FC = () => {
  const root = useGsap((t) => {
    POPS.forEach((p, i) => {
      const el = `.pop-${i}`;
      const ic = `.popic-${i}`;
      // varied entrances per pop (GSAP variety)
      switch (i % 4) {
        case 0:
          t.fromTo(el, { scale: 0.3, rotateX: -100, opacity: 0 },
            { scale: 1, rotateX: 0, opacity: 1, duration: 0.55, ease: "back.out(2.2)" }, p.t0);
          break;
        case 1:
          t.fromTo(el, { x: -260, opacity: 0, filter: "blur(14px)" },
            { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.5, ease: "power3.out" }, p.t0);
          break;
        case 2:
          t.fromTo(el, { y: 220, opacity: 0, scale: 0.7 },
            { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: "elastic.out(1,.55)" }, p.t0);
          break;
        default:
          t.fromTo(el, { scale: 0, rotation: p.rot + 70, opacity: 0 },
            { scale: 1, rotation: p.rot, opacity: 1, duration: 0.55, ease: "back.out(2.6)" }, p.t0);
      }
      t.fromTo(ic, { scale: 0, rotation: -70 },
        { scale: 1, rotation: 0, duration: 0.45, ease: "back.out(2.6)" }, p.t0 + 0.12);
      t.to(ic, { y: -10, duration: 0.5, yoyo: true, repeat: 2, ease: "sine.inOut" }, p.t0 + 0.6);
      t.to(el, { rotation: p.rot + 3, duration: 0.6, yoyo: true, repeat: 2, ease: "sine.inOut" }, p.t0 + 0.5);
      t.to(el, { scale: 0, opacity: 0, duration: 0.28, ease: "back.in(1.8)" }, p.t1 - 0.28);
    });
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none", perspective: 900 }}>
      {POPS.map((p, i) => (
        <div key={i} className={`pop-${i}`} style={{
          position: "absolute", left: p.x, top: p.y, transform: "translate(-50%,-50%)",
          background: "rgba(8,8,30,.88)", border: `4px solid ${p.color}`, borderRadius: 22,
          padding: "14px 26px", fontSize: 42, fontWeight: 900, color: "#fff",
          fontFamily: FONT, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 14,
          boxShadow: `0 10px 36px rgba(0,0,0,.5), 0 0 26px ${p.color}55`, opacity: 0,
        }}>
          <Img className={`popic-${i}`} src={staticFile(`assets/${p.icon}.png`)} style={{ width: 76, height: 76 }} />
          {p.text}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/* ------------------------------ karaoke caption ------------------------------ */
const Karaoke: React.FC<{ fromSrc: number; toSrc: number; bottom?: number }> = ({ fromSrc, toSrc, bottom = 190 }) => {
  const frame = useCurrentFrame();
  const t = fromSrc + frame / FPS;
  const chunks = useMemo(() => {
    const ws = WORDS.filter((w) => w.s >= fromSrc - 0.2 && w.s < toSrc);
    const out: Word[][] = [];
    for (let i = 0; i < ws.length; i += 4) out.push(ws.slice(i, i + 4));
    return out;
  }, [fromSrc, toSrc]);
  const chunk = chunks.find((c) => t >= c[0].s && t <= c[c.length - 1].e + 0.35) ?? null;
  if (!chunk) return null;
  return (
    <div style={{
      position: "absolute", left: 50, right: 50, bottom, textAlign: "center",
      fontFamily: FONT, fontWeight: 900, fontSize: 54,
      textShadow: "0 4px 14px rgba(0,0,0,.8)", lineHeight: 1.25, color: "#fff",
    }}>
      {chunk.map((w, i) => {
        const active = t >= w.s && t <= w.e + 0.12;
        return (
          <span key={i} style={{
            color: active ? GOLD : "#fff", display: "inline-block", margin: "0 9px",
            transform: active ? "scale(1.16)" : "scale(1)",
          }}>{w.w}</span>
        );
      })}
    </div>
  );
};

/* ----------------------- cutaway: TOÁN CHUYỂN ĐỘNG -------------------------- */
const CUT_A_SRC: [number, number] = [16.60, 20.45];

const CutMotion: React.FC = () => {
  const durS = CUT_A_SRC[1] - CUT_A_SRC[0];
  const root = useGsap((t) => {
    t.fromTo(".cflash", { opacity: 1 }, { opacity: 0, duration: 0.4, ease: "power2.out" }, 0);
    t.fromTo(".cwrap", { scale: 1.18 }, { scale: 1, duration: 0.55, ease: "power3.out" }, 0);
    // cinematic backdrop drift (generated image)
    t.fromTo(".cbg", { scale: 1.18, y: -20 }, { scale: 1.06, y: 12, duration: durS, ease: "none" }, 0);
    // gentle handheld camera sway
    t.to(".cwrap", { x: 8, duration: 1.4, yoyo: true, repeat: Math.ceil(durS / 1.4), ease: "sine.inOut" }, 0.4);
    // title chars stagger
    t.fromTo(".mch", { y: 80, opacity: 0, rotateX: -90 },
      { y: 0, opacity: 1, rotateX: 0, duration: 0.5, ease: "back.out(1.8)", stagger: 0.028 }, 0.1);
    // boat (generated image) crossing: bob + tilt, with spray + speed lines inside
    t.fromTo(".boatWrap", { x: -520 }, { x: 1340, duration: durS - 0.4, ease: "none" }, 0.3);
    t.to(".boatImg", { y: -16, duration: 0.45, yoyo: true, repeat: Math.ceil(durS / 0.45), ease: "sine.inOut" }, 0.3);
    t.to(".boatImg", { rotation: 4, duration: 0.7, yoyo: true, repeat: Math.ceil(durS / 0.7), ease: "sine.inOut" }, 0.3);
    // spray droplets burst behind the stern, looping
    t.to(".spray", {
      keyframes: [
        { opacity: 0.95, x: 0, y: 0, scale: 1, duration: 0.001 },
        { x: (i: number) => -90 - (i % 3) * 55, y: (i: number) => -40 - (i % 4) * 26, opacity: 0, scale: 0.3, duration: 0.55, ease: "power1.out" },
      ],
      stagger: { each: 0.07, repeat: Math.ceil(durS / 0.42) },
    }, 0.45);
    // speed lines flicker
    t.to(".sline", { opacity: 0.85, duration: 0.16, yoyo: true, repeat: Math.ceil(durS / 0.16), ease: "none", stagger: 0.05 }, 0.4);
    // water layers (generated image) — parallax drift with yoyo swell
    t.to(".wImg1", { x: -210, duration: 1.4, yoyo: true, repeat: Math.ceil(durS / 1.4), ease: "sine.inOut" }, 0);
    t.to(".wImg2", { x: 160, duration: 1.9, yoyo: true, repeat: Math.ceil(durS / 1.9), ease: "sine.inOut" }, 0);
    t.to(".wImg1", { y: 8, duration: 0.8, yoyo: true, repeat: Math.ceil(durS / 0.8), ease: "sine.inOut" }, 0);
    t.to(".wImg2", { y: -6, duration: 1.1, yoyo: true, repeat: Math.ceil(durS / 1.1), ease: "sine.inOut" }, 0);
    // formula rows: 3D flip-in
    t.fromTo(".rowX", { rotateY: 95, opacity: 0 }, { rotateY: 0, opacity: 1, duration: 0.55, ease: "back.out(1.7)" }, 0.95);
    t.fromTo(".rowN", { rotateY: -95, opacity: 0 }, { rotateY: 0, opacity: 1, duration: 0.55, ease: "back.out(1.7)" }, 1.5);
    t.to(".vchip", {
      keyframes: [{ opacity: 1, scale: 1, duration: 0.001 }, { scale: 1.12, duration: 0.45, yoyo: true, repeat: 3, ease: "sine.inOut" }],
    }, 2.0);
    t.fromTo(".cflash", { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power2.in" }, durS - 0.2);
  });
  const title = "TOÁN CHUYỂN ĐỘNG";
  return (
    <AbsoluteFill ref={root} style={{ overflow: "hidden", fontFamily: FONT }}>
      <Img className="cbg" src={staticFile("assets/gen/gen_bg.png")}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <AbsoluteFill style={{ background: "rgba(5,8,26,.30)" }} />
      <div className="cwrap" style={{ position: "absolute", inset: 0, color: "#fff", textAlign: "center" }}>
        <div style={{ marginTop: 230, fontSize: 78, fontWeight: 900, perspective: 700, textShadow: "0 6px 22px rgba(0,0,0,.65)" }}>
          {Array.from(title).map((c, i) => (
            <span key={i} className="mch" style={{ display: "inline-block", whiteSpace: "pre", opacity: 0 }}>
              {c}
            </span>
          ))}
        </div>
        <div style={{ marginTop: 8, fontSize: 34, color: "#9fc6e8", fontWeight: 800 }}>cano · xuôi dòng · ngược dòng</div>

        <div style={{ position: "absolute", left: 0, right: 0, top: 470, height: 420, overflow: "hidden" }}>
          {/* far water layer (image is 2/3 transparent on top — pull it up so waves show) */}
          <Img className="wImg2" src={staticFile("assets/gen/gen_water.png")}
            style={{ position: "absolute", left: -180, top: -145, width: 1300, opacity: 0.5, filter: "brightness(.7)" }} />
          {/* boat group: speed lines + boat + spray */}
          <div className="boatWrap" style={{ position: "absolute", left: 0, top: 30, width: 320, height: 320 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="sline" style={{
                position: "absolute", left: -150 - i * 30, top: 120 + i * 42, width: 130 - i * 24, height: 10,
                borderRadius: 6, background: "rgba(255,255,255,.75)", opacity: 0,
              }} />
            ))}
            <Img className="boatImg" src={staticFile("assets/gen/gen_boat.png")}
              style={{ position: "absolute", inset: 0, width: 320, height: 320 }} />
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="spray" style={{
                position: "absolute", left: 30, top: 200 + (i % 3) * 16, width: 14 - (i % 3) * 3, height: 14 - (i % 3) * 3,
                borderRadius: 999, background: "#eaf7ff", opacity: 0,
              }} />
            ))}
          </div>
          {/* near water layer — covers the boat's lower hull so it rides the waves */}
          <Img className="wImg1" src={staticFile("assets/gen/gen_water.png")}
            style={{ position: "absolute", left: -160, top: -160, width: 1400, opacity: 0.98 }} />
        </div>

        <div style={{ marginTop: 660, display: "flex", flexDirection: "column", gap: 36, alignItems: "center", perspective: 800 }}>
          <div className="rowX" style={{
            display: "flex", alignItems: "center", gap: 20, padding: "24px 40px", borderRadius: 22,
            background: "rgba(63,216,255,.10)", border: `3px solid ${CYAN}`, fontSize: 50, fontWeight: 900, opacity: 0,
          }}>
            <span>XUÔI DÒNG ➜</span>
            <span className="vchip" style={{ color: CYAN, opacity: 0 }}>v + dòng</span>
          </div>
          <div className="rowN" style={{
            display: "flex", alignItems: "center", gap: 20, padding: "24px 40px", borderRadius: 22,
            background: "rgba(255,77,125,.10)", border: `3px solid ${PINK}`, fontSize: 50, fontWeight: 900, opacity: 0,
          }}>
            <span>⬅ NGƯỢC DÒNG</span>
            <span className="vchip" style={{ color: PINK, opacity: 0 }}>v − dòng</span>
          </div>
        </div>
        <Karaoke fromSrc={CUT_A_SRC[0]} toSrc={CUT_A_SRC[1]} />
      </div>
      <AbsoluteFill className="cflash" style={{ background: "#fff", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/* --------------- sticker scenes: person + moving grid, TEXT ON TOP ----------- */
const AlphaSeq: React.FC<{ dir: string; count: number }> = ({ dir, count }) => {
  const frame = useCurrentFrame();
  const idx = Math.min(frame, count - 1);
  return (
    <Img
      src={staticFile(`${dir}/${String(idx).padStart(4, "0")}.png`)}
      style={{
        position: "absolute", inset: 0, width: "100%", height: "100%",
        filter: "drop-shadow(0 0 3px #fff) drop-shadow(0 0 3px #fff) drop-shadow(0 18px 44px rgba(0,0,0,.5))",
      }}
    />
  );
};

const Sticker: React.FC<{
  dir: string; count: number; durS: number; hue1: string; hue2: string;
  word1: string; word2: string; icon: string;
}> = ({ dir, count, durS, hue1, hue2, word1, word2, icon }) => {
  const root = useGsap((t) => {
    t.fromTo(".sflash", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "power2.out" }, 0);
    t.fromTo(".grid", { backgroundPosition: "0px 0px" },
      { backgroundPosition: "192px 192px", duration: durS, ease: "none" }, 0);
    t.fromTo(".person", { y: 80, scale: 0.93, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.9)" }, 0.06);
    t.to(".person", { scale: 1.035, duration: 0.55, yoyo: true, repeat: Math.ceil(durS / 0.55), ease: "sine.inOut" }, 0.55);
    // text ON TOP of the person
    t.fromTo(".bigword", { scale: 2.6, opacity: 0, rotation: -6 },
      { scale: 1, opacity: 1, rotation: -3, duration: 0.38, ease: "power4.in" }, 0.1);
    t.to(".bigword", { scale: 1.06, duration: 0.5, yoyo: true, repeat: 3, ease: "sine.inOut" }, 0.5);
    t.fromTo(".sicon", { scale: 0, rotation: -120 }, { scale: 1, rotation: -12, duration: 0.5, ease: "back.out(2.4)" }, 0.3);
    t.to(".sicon", { y: -16, duration: 0.5, yoyo: true, repeat: Math.ceil(durS / 0.5), ease: "sine.inOut" }, 0.8);
    t.to(".conf", {
      keyframes: [
        { opacity: 1, duration: 0.001 },
        { y: 2050, rotation: 360, duration: Math.max(1.4, durS), ease: "none" },
      ],
      stagger: 0.05,
    }, 0.12);
    t.fromTo(".sflash", { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "power2.in" }, durS - 0.18);
  });
  return (
    <AbsoluteFill ref={root} style={{ overflow: "hidden", fontFamily: FONT }}>
      <AbsoluteFill style={{ background: `radial-gradient(100% 80% at 50% 30%, ${hue1} 0%, ${hue2} 78%)` }} />
      <AbsoluteFill className="grid" style={{
        backgroundImage:
          "repeating-linear-gradient(0deg, rgba(255,255,255,.22) 0 2px, transparent 2px 96px)," +
          "repeating-linear-gradient(90deg, rgba(255,255,255,.22) 0 2px, transparent 2px 96px)",
        backgroundSize: "96px 96px",
      }} />
      <AbsoluteFill style={{ background: "radial-gradient(80% 60% at 50% 45%, transparent 40%, rgba(0,0,0,.35) 100%)" }} />
      {Array.from({ length: 12 }).map((_, i) => (
        <div className="conf" key={i} style={{
          position: "absolute", top: -50, left: 50 + ((i * 89) % 980), width: 18, height: 26,
          background: [GOLD, CYAN, PINK, "#58e07e"][i % 4], borderRadius: 4,
          transform: `rotate(${(i * 47) % 360}deg)`, opacity: 0,
        }} />
      ))}
      {/* person UNDER the text */}
      <div className="person" style={{ position: "absolute", inset: 0 }}>
        <AlphaSeq dir={dir} count={count} />
      </div>
      {/* big word ON TOP of person */}
      <div className="bigword" style={{
        position: "absolute", left: 0, right: 0, top: 1080, textAlign: "center",
        fontSize: 150, fontWeight: 900, letterSpacing: -2, lineHeight: 1.0, opacity: 0,
        background: `linear-gradient(180deg,#fff6cf,${GOLD} 55%,#e8930c)`,
        WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        filter: `drop-shadow(0 4px 0 rgba(0,0,0,.85)) drop-shadow(0 14px 34px rgba(0,0,0,.6))`,
      }}>{word1}<br /><span style={{ fontSize: 190 }}>{word2}</span></div>
      <Img className="sicon" src={staticFile(`assets/${icon}.png`)}
        style={{ position: "absolute", right: 50, top: 990, width: 260, height: 260, opacity: 0 }} />
      <AbsoluteFill className="sflash" style={{ background: "#fff", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

const STICKER_A_SRC: [number, number] = [33.0, 34.3];
const STICKER_B_SRC: [number, number] = [37.3, 38.5];

/* ------------------------------- sound effects ------------------------------- */
const SfxAt: React.FC<{ f: number; src: string; volume?: number }> = ({ f, src, volume = 0.7 }) => (
  <Sequence from={f} durationInFrames={SEC(2)}>
    <Audio src={staticFile(src)} volume={volume} />
  </Sequence>
);

const Sfx: React.FC = () => {
  const ins = [srcToOut(CUT_A_SRC[0]), srcToOut(STICKER_A_SRC[0]), srcToOut(STICKER_B_SRC[0])];
  const outs = [srcToOut(CUT_A_SRC[1]), srcToOut(STICKER_A_SRC[1])];
  return (
    <>
      <SfxAt f={1} src="sfx/vine-boom.wav" volume={1.0} />
      {ins.map((t, i) => <SfxAt key={`i${i}`} f={Math.max(0, SEC(t) - 3)} src="sfx/whoosh.wav" volume={2.4} />)}
      {outs.map((t, i) => <SfxAt key={`o${i}`} f={SEC(t) - 5} src="sfx/whoosh.wav" volume={2.4} />)}
      {POPS.map((p, i) => <SfxAt key={`p${i}`} f={SEC(p.t0)} src="sfx/whip.wav" volume={2.0} />)}
      {OUT_START.slice(1).map((f, i) => <SfxAt key={`c${i}`} f={f} src="sfx/switch.wav" volume={1.1} />)}
      <SfxAt f={SEC(srcToOut(C99_SRC[0]) + 1.42)} src="sfx/ding.wav" volume={0.8} />
      <SfxAt f={SEC(srcToOut(STICKER_A_SRC[0]) + 0.3)} src="sfx/ding.wav" volume={0.7} />
    </>
  );
};

/* ----------------------------------- main ------------------------------------ */
export const Edit3: React.FC = () => {
  const outOf = (r: [number, number]) => ({
    from: SEC(srcToOut(r[0])),
    dur: SEC(srcToOut(r[1])) - SEC(srcToOut(r[0])),
  });
  const cutA = outOf(CUT_A_SRC);
  const stA = outOf(STICKER_A_SRC);
  const stB = outOf(STICKER_B_SRC);
  const c99 = outOf(C99_SRC);
  const rain = outOf(RAIN_SRC);
  const foc = outOf(FOCUS_SRC);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <JumpCutVideo />
      <Sequence from={foc.from} durationInFrames={foc.dur}><FocusVignette /></Sequence>
      <Pops />
      <Sequence from={0} durationInFrames={SEC(1.35)}><HookIntro /></Sequence>
      <Sequence from={c99.from} durationInFrames={c99.dur}><Counter99 /></Sequence>
      <Sequence from={rain.from} durationInFrames={rain.dur + SEC(0.6)}><AssetRain /></Sequence>
      <Sequence from={cutA.from} durationInFrames={cutA.dur}><CutMotion /></Sequence>
      <Sequence from={stA.from} durationInFrames={stA.dur}>
        <Sticker dir="e3a" count={39} durS={STICKER_A_SRC[1] - STICKER_A_SRC[0]}
          hue1="#0e4a7a" hue2="#091c3a" word1="ÔN VỚI" word2="THẦY 📚" icon="book" />
      </Sequence>
      <Sequence from={stB.from} durationInFrames={stB.dur}>
        <Sticker dir="e3b" count={36} durS={STICKER_B_SRC[1] - STICKER_B_SRC[0]}
          hue1="#7a1238" hue2="#1c0716" word1="VÀO VIỆC" word2="LUÔN 🔥" icon="fire" />
      </Sequence>
      <Sfx />
    </AbsoluteFill>
  );
};
