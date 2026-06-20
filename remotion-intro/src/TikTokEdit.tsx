import React, { useLayoutEffect, useMemo, useRef } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Video,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import gsap from "gsap";
import words from "./words.json";

const FPS = 25; // source is 50fps — exact halving, no judder
const SEC = (s: number) => Math.round(s * FPS);
const DUR_S = 118.56;

const GOLD = "#ffc83d";
const CYAN = "#3fd8ff";
const PINK = "#ff4d7d";
const DARK = "#0c0a24";

type Word = { w: string; s: number; e: number };
const WORDS = words as Word[];

/* ------------ GSAP hook: timeline seeked by (local) Remotion time ------------ */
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

/* ----------------------------- base video layer ----------------------------- */
const CUT_BOUNDS = [
  [24.2, 31.54],
  [58.4, 64.58],
  [110.7, 117.0],
];

const BaseVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  // subtle breathing zoom + punch-in right before each overlay
  let scale = 1.04 + 0.015 * Math.sin(t * 0.7);
  for (const [a, b] of CUT_BOUNDS) {
    // punch in just before the overlay, settle back right after it
    scale += interpolate(t, [a - 0.3, a], [0, 0.14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    scale -= interpolate(t, [b, b + 0.35], [0, 0.14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  }
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})` }}>
      <Video
        src={staticFile("vid2.mp4")}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
};

/* ------------------------------- keyword pops ------------------------------- */
type Pop = { t0: number; t1: number; text: string; x: number; y: number; rot: number; color: string };
const POPS: Pop[] = [
  { t0: 0.35, t1: 3.3, text: "😱 MẤT GỐC?", x: 540, y: 295, rot: -4, color: PINK },
  { t0: 5.7, t1: 7.7, text: "📚 NGỮ PHÁP QUÁ NHIỀU", x: 430, y: 300, rot: -5, color: CYAN },
  { t0: 12.5, t1: 15.2, text: "🤯 HỌC SAO CHO TỐI ƯU?", x: 600, y: 295, rot: 4, color: GOLD },
  { t0: 18.7, t1: 22.0, text: "🎯 MONG MUỐN LỚN NHẤT", x: 540, y: 290, rot: -3, color: GOLD },
  { t0: 44.5, t1: 47.9, text: "🎯 CHỈ CẦN 6 ĐIỂM", x: 460, y: 300, rot: -5, color: GOLD },
  { t0: 49.8, t1: 53.6, text: "🚫 KHÔNG HỌC LAN MAN", x: 600, y: 295, rot: 4, color: PINK },
  { t0: 66.8, t1: 71.2, text: "📅 LỚP THỨ 5 – THỨ 7", x: 470, y: 300, rot: -4, color: CYAN },
  { t0: 77.0, t1: 80.9, text: "💬 INBOX THẦY NGAY", x: 540, y: 292, rot: 3, color: PINK },
  { t0: 86.9, t1: 90.3, text: "✅ VĂN, TOÁN CAO RỒI?", x: 470, y: 298, rot: -4, color: CYAN },
  { t0: 100.4, t1: 104.5, text: "⚖️ YẾU ĐỀU CÁC MÔN?", x: 580, y: 295, rot: 4, color: GOLD },
  { t0: 55.2, t1: 58.2, text: "🔥 LỚP MỚI – MIỄN PHÍ 💯", x: 540, y: 292, rot: -3, color: PINK },
  { t0: 117.15, t1: 118.4, text: "👇 THAM GIA NGAY", x: 540, y: 292, rot: 2, color: GOLD },
];

const Pops: React.FC = () => {
  const root = useGsap((t) => {
    POPS.forEach((p, i) => {
      const el = `.pop-${i}`;
      t.fromTo(el, { scale: 0, rotation: p.rot - 14, opacity: 0 },
        { scale: 1, rotation: p.rot, opacity: 1, duration: 0.55, ease: "back.out(2.4)" }, p.t0);
      t.to(el, { rotation: p.rot + 3, duration: 0.7, yoyo: true, repeat: 3, ease: "sine.inOut" }, p.t0 + 0.6);
      t.to(el, { scale: 0, opacity: 0, duration: 0.3, ease: "back.in(1.8)" }, p.t1 - 0.3);
    });
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      {POPS.map((p, i) => (
        <div key={i} className={`pop-${i}`} style={{
          position: "absolute", left: p.x, top: p.y, transform: "translate(-50%,-50%)",
          background: "rgba(8,8,30,.88)", border: `4px solid ${p.color}`, borderRadius: 22,
          padding: "16px 30px", fontSize: 44, fontWeight: 900, color: "#fff",
          fontFamily: "'Segoe UI', Arial, sans-serif", whiteSpace: "nowrap",
          boxShadow: `0 10px 36px rgba(0,0,0,.5), 0 0 26px ${p.color}55`, opacity: 0,
        }}>{p.text}</div>
      ))}
    </AbsoluteFill>
  );
};

/* ------------------------------ karaoke caption ------------------------------ */
const Karaoke: React.FC<{ from: number; to: number; bottom?: number }> = ({ from, to, bottom = 170 }) => {
  const frame = useCurrentFrame(); // local within Sequence
  const t = from + frame / FPS;
  const chunks = useMemo(() => {
    const ws = WORDS.filter((w) => w.s >= from - 0.2 && w.s < to);
    const out: Word[][] = [];
    for (let i = 0; i < ws.length; i += 4) out.push(ws.slice(i, i + 4));
    return out;
  }, [from, to]);
  const chunk = chunks.find((c) => t >= c[0].s && t <= c[c.length - 1].e + 0.35) ?? null;
  if (!chunk) return null;
  return (
    <div style={{
      position: "absolute", left: 60, right: 60, bottom, textAlign: "center",
      fontFamily: "'Segoe UI', Arial, sans-serif", fontWeight: 900, fontSize: 56,
      textShadow: "0 4px 14px rgba(0,0,0,.8)", lineHeight: 1.25,
    }}>
      {chunk.map((w, i) => {
        const active = t >= w.s && t <= w.e + 0.12;
        return (
          <span key={i} style={{
            color: active ? GOLD : "#fff",
            display: "inline-block", margin: "0 10px",
            transform: active ? "scale(1.16)" : "scale(1)",
          }}>{w.w}</span>
        );
      })}
    </div>
  );
};

/* ------------------------------ cutaway shell ------------------------------- */
const CutShell: React.FC<{ children: React.ReactNode; durS: number; bg: string }> = ({ children, durS, bg }) => {
  const root = useGsap((t) => {
    t.fromTo(".cflash", { opacity: 1 }, { opacity: 0, duration: 0.45, ease: "power2.out" }, 0);
    t.fromTo(".cwrap", { scale: 1.16 }, { scale: 1, duration: 0.6, ease: "power3.out" }, 0);
    t.fromTo(".cflash", { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "power2.in" }, durS - 0.22);
    t.fromTo(".cbgrot", { rotation: 0 }, { rotation: 40, duration: durS, ease: "none" }, 0);
  });
  return (
    <AbsoluteFill ref={root} style={{ overflow: "hidden", fontFamily: "'Segoe UI', Arial, sans-serif" }}>
      <AbsoluteFill style={{ background: bg }} />
      <div className="cbgrot" style={{
        position: "absolute", left: -560, top: -560, width: 2200, height: 2200, opacity: 0.16,
        background: "conic-gradient(from 0deg, transparent 0 24deg, #ffffff 24deg 28deg, transparent 28deg 60deg, #ffffff 60deg 64deg, transparent 64deg 130deg, #ffffff 130deg 134deg, transparent 134deg 360deg)",
        borderRadius: "50%",
      }} />
      <div className="cwrap" style={{ position: "absolute", inset: 0 }}>{children}</div>
      <AbsoluteFill className="cflash" style={{ background: "#fff", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/* --------------------------------- cutaway 1 -------------------------------- */
const Cut1: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".t1", { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "back.out(1.8)" }, 0.15);
    t.fromTo(".no89", { x: -90, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.6);
    t.fromTo(".strike", { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: "power2.inOut", transformOrigin: "left center" }, 1.1);
    t.fromTo(".xmark", { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(3)" }, 1.25);
    t.fromTo(".six", { scale: 0.2, opacity: 0, rotation: -14 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.8, ease: "elastic.out(1, 0.45)" }, 1.75);
    t.fromTo(".gfill", { scaleX: 0 }, { scaleX: 0.6, duration: 1.0, ease: "power2.inOut", transformOrigin: "left center" }, 2.1);
    t.fromTo(".plus", { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "back.out(2)" }, 3.1);
    t.fromTo(".stamp", { scale: 2.4, opacity: 0, rotation: 10 }, { scale: 1, opacity: 1, rotation: -5, duration: 0.45, ease: "power4.in" }, 3.8);
    t.to(".sparkle", {
      keyframes: [
        { opacity: 1, scale: 0.9, duration: 0.001 },
        {
          x: (i: number) => Math.cos((i * 30 * Math.PI) / 180) * (170 + (i % 4) * 50),
          y: (i: number) => Math.sin((i * 30 * Math.PI) / 180) * (140 + (i % 3) * 45),
          scale: 0, opacity: 0, duration: 0.9, ease: "power2.out",
        },
      ],
      stagger: 0.014,
    }, 4.22);
  });
  return (
    <CutShell durS={31.54 - 24.2} bg={`radial-gradient(90% 70% at 50% 18%, #18307a 0%, ${DARK} 70%)`}>
      <div ref={root} style={{ position: "absolute", inset: 0, color: "#fff", textAlign: "center" }}>
        <div className="t1" style={{ marginTop: 200, fontSize: 64, fontWeight: 900, letterSpacing: 2, color: CYAN }}>
          MỤC TIÊU THỰC TẾ
        </div>
        <div className="no89" style={{ position: "relative", marginTop: 90, fontSize: 92, fontWeight: 900, color: "#9fb0d8" }}>
          8 – 9 ĐIỂM?
          <div className="strike" style={{ position: "absolute", left: "22%", right: "22%", top: "52%", height: 12, background: PINK, borderRadius: 6 }} />
          <span className="xmark" style={{ position: "absolute", right: 120, top: -18, fontSize: 110 }}>❌</span>
        </div>
        <div style={{ marginTop: 70, position: "relative" }}>
          <div className="six" style={{
            fontSize: 360, fontWeight: 900, lineHeight: 0.95,
            background: `linear-gradient(180deg,#fff3c8,${GOLD} 55%,#e8930c)`,
            WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
            filter: "drop-shadow(0 14px 34px rgba(0,0,0,.6))",
          }}>6 <span style={{ fontSize: 120 }}>ĐIỂM</span></div>
          <div style={{ margin: "40px auto 0", width: 640, height: 34, borderRadius: 17, background: "rgba(255,255,255,.12)", overflow: "hidden", border: "2px solid rgba(255,255,255,.25)" }}>
            <div className="gfill" style={{ width: "100%", height: "100%", background: `linear-gradient(90deg,${GOLD},#ff9d2e)` }} />
          </div>
          <div style={{ marginTop: 12, fontSize: 30, color: "#cdd9ff", fontWeight: 700 }}>6 / 10 — vừa đủ, không lan man</div>
        </div>
        <div className="plus" style={{ marginTop: 64, fontSize: 56, fontWeight: 900, color: "#fff" }}>+ VĂN & TOÁN</div>
        <div style={{ position: "relative", display: "inline-block", marginTop: 40 }}>
          <div className="stamp" style={{
            display: "inline-block", padding: "20px 46px", border: `8px solid #58e07e`, color: "#58e07e",
            fontSize: 74, fontWeight: 900, borderRadius: 22, background: "rgba(20,60,30,.35)",
          }}>ĐỖ CẤP 3 ✅</div>
          {Array.from({ length: 12 }).map((_, i) => (
            <div className="sparkle" key={i} style={{
              position: "absolute", left: "50%", top: "50%", width: 14, height: 14,
              borderRadius: i % 3 === 0 ? 3 : 999, background: i % 2 === 0 ? GOLD : "#58e07e", opacity: 0,
            }} />
          ))}
        </div>
        <Karaoke from={24.2} to={31.54} />
      </div>
    </CutShell>
  );
};

/* --------------------------------- cutaway 2 -------------------------------- */
const Cut2: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".t2", { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "back.out(1.8)" }, 0.15);
    t.fromTo(".free", { scale: 0, rotation: 14 }, { scale: 1, rotation: -6, duration: 0.6, ease: "back.out(2.2)" }, 0.5);
    t.fromTo(".cardA", { x: -440, opacity: 0, rotation: -6 }, { x: 0, opacity: 1, rotation: 0, duration: 0.65, ease: "back.out(1.6)" }, 0.9);
    t.fromTo(".cardB", { x: 440, opacity: 0, rotation: 6 }, { x: 0, opacity: 1, rotation: 0, duration: 0.65, ease: "back.out(1.6)" }, 1.5);
    t.fromTo(".chipv", { y: 46, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "back.out(2)" }, 2.5);
    t.to(".free", { scale: 1.07, duration: 0.55, yoyo: true, repeat: 7, ease: "sine.inOut" }, 1.2);
  });
  const card = (cls: string, color: string, day: string, sub: string, icon: string) => (
    <div className={cls} style={{
      width: 760, margin: "0 auto", padding: "34px 40px", borderRadius: 26,
      background: "rgba(255,255,255,.07)", border: `3px solid ${color}`,
      boxShadow: `0 18px 50px rgba(0,0,0,.45), 0 0 30px ${color}33`, textAlign: "left",
      display: "flex", alignItems: "center", gap: 28,
    }}>
      <div style={{ fontSize: 84 }}>{icon}</div>
      <div>
        <div style={{ fontSize: 50, fontWeight: 900, color, whiteSpace: "nowrap" }}>{day}</div>
        <div style={{ fontSize: 32, color: "#dbe6ff", fontWeight: 600, marginTop: 6 }}>{sub}</div>
      </div>
    </div>
  );
  return (
    <CutShell durS={64.58 - 58.4} bg={`radial-gradient(90% 70% at 50% 16%, #3c1058 0%, ${DARK} 72%)`}>
      <div ref={root} style={{ position: "absolute", inset: 0, color: "#fff", textAlign: "center" }}>
        <div className="t2" style={{ marginTop: 210, fontSize: 70, fontWeight: 900 }}>LỚP TIẾNG ANH MỚI</div>
        <div className="free" style={{
          display: "inline-block", marginTop: 30, padding: "18px 44px", borderRadius: 999,
          background: `linear-gradient(135deg,${PINK},#c2256b)`, fontSize: 76, fontWeight: 900,
          boxShadow: `0 16px 48px ${PINK}66`,
        }}>MIỄN PHÍ 💯</div>
        <div style={{ marginTop: 90, display: "flex", flexDirection: "column", gap: 44 }}>
          {card("cardA", GOLD, "CHỦ NHẬT + THỨ 3", "khai giảng: cuối tháng 3 → đầu tháng 4", "🌟")}
          {card("cardB", CYAN, "THỨ 5 + THỨ 7", "đang học xuyên suốt tháng 3", "📖")}
        </div>
        <div className="chipv" style={{
          display: "inline-block", marginTop: 70, padding: "16px 36px", borderRadius: 999,
          background: "rgba(255,255,255,.08)", border: "2px solid rgba(255,255,255,.3)",
          fontSize: 34, fontWeight: 800,
        }}>🎬 Video bài giảng + bài tập có sẵn</div>
        <Karaoke from={58.4} to={64.58} />
      </div>
    </CutShell>
  );
};

/* --------------------------------- cutaway 3 -------------------------------- */
const Cut3: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".t3", { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "back.out(1.8)" }, 0.15);
    t.fromTo(".rowA", { x: -420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.6, ease: "back.out(1.7)" }, 0.5);
    t.fromTo(".rowB", { x: 420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.6, ease: "back.out(1.7)" }, 1.15);
    t.fromTo(".clock", { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: "elastic.out(1,.5)" }, 2.1);
    t.fromTo(".fstamp", { scale: 2.6, opacity: 0, rotation: 12 }, { scale: 1, opacity: 1, rotation: -6, duration: 0.45, ease: "power4.in" }, 3.7);
    t.to(".burst", {
      keyframes: [
        { opacity: 1, scale: 0.9, duration: 0.001 },
        {
          x: (i: number) => Math.cos((i * 24 * Math.PI) / 180) * (180 + (i % 5) * 44),
          y: (i: number) => Math.sin((i * 24 * Math.PI) / 180) * (150 + (i % 4) * 40),
          scale: 0, opacity: 0, duration: 1.0, ease: "power2.out",
        },
      ],
      stagger: 0.013,
    }, 4.12);
  });
  const row = (cls: string, color: string, name: string, days: string) => (
    <div className={cls} style={{
      width: 800, margin: "0 auto", padding: "30px 42px", borderRadius: 24,
      background: "rgba(255,255,255,.07)", border: `3px solid ${color}`,
      display: "flex", justifyContent: "space-between", alignItems: "center",
      boxShadow: `0 14px 44px rgba(0,0,0,.4)`,
    }}>
      <span style={{ fontSize: 40, fontWeight: 800, color: "#dbe6ff" }}>{name}</span>
      <span style={{ fontSize: 48, fontWeight: 900, color }}>{days}</span>
    </div>
  );
  return (
    <CutShell durS={117.0 - 110.7} bg={`radial-gradient(90% 70% at 50% 16%, #0b3a55 0%, ${DARK} 72%)`}>
      <div ref={root} style={{ position: "absolute", inset: 0, color: "#fff", textAlign: "center" }}>
        <div className="t3" style={{ marginTop: 210, fontSize: 76, fontWeight: 900 }}>LỊCH HỌC 📅</div>
        <div style={{ marginTop: 90, display: "flex", flexDirection: "column", gap: 40 }}>
          {row("rowA", CYAN, "LỚP 1", "THỨ 5 + THỨ 7")}
          {row("rowB", GOLD, "LỚP 2", "CHỦ NHẬT + THỨ 3")}
        </div>
        <div className="clock" style={{ marginTop: 86 }}>
          <div style={{ fontSize: 44, color: "#9fc6e8", fontWeight: 800 }}>🕗 BUỔI TỐI</div>
          <div style={{
            fontSize: 130, fontWeight: 900, marginTop: 6,
            background: `linear-gradient(180deg,#d9f4ff,${CYAN} 55%,#0e86c0)`,
            WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
          }}>20:00 → 21:30</div>
        </div>
        <div style={{ position: "relative", display: "inline-block", marginTop: 70 }}>
          <div className="fstamp" style={{
            display: "inline-block", padding: "20px 52px", border: `8px solid ${GOLD}`, color: GOLD,
            fontSize: 78, fontWeight: 900, borderRadius: 24, background: "rgba(70,50,8,.3)",
          }}>MIỄN PHÍ 100%</div>
          {Array.from({ length: 15 }).map((_, i) => (
            <div className="burst" key={i} style={{
              position: "absolute", left: "50%", top: "50%", width: 14, height: 14,
              borderRadius: i % 3 === 0 ? 3 : 999, background: i % 2 === 0 ? GOLD : CYAN, opacity: 0,
            }} />
          ))}
        </div>
        <Karaoke from={110.7} to={117.0} />
      </div>
    </CutShell>
  );
};

/* ------------------------------- sound effects ------------------------------- */
const SfxAt: React.FC<{ t: number; src: string; volume?: number }> = ({ t, src, volume = 0.7 }) => (
  <Sequence from={SEC(t)} durationInFrames={SEC(2)}>
    <Audio src={staticFile(src)} volume={volume} />
  </Sequence>
);

const Sfx: React.FC = () => (
  <>
    {/* whoosh on every cutaway transition (in + out) */}
    {CUT_BOUNDS.map(([a, b], i) => (
      <React.Fragment key={i}>
        <SfxAt t={a - 0.12} src="sfx/whoosh.wav" volume={2.4} />
        <SfxAt t={b - 0.18} src="sfx/whoosh.wav" volume={2.4} />
      </React.Fragment>
    ))}
    {/* pop on each keyword pill */}
    {POPS.map((p, i) => (
      <SfxAt key={`p${i}`} t={p.t0} src="sfx/switch.wav" volume={1.8} />
    ))}
    {/* ding on the big stamps (DO CAP 3 / MIEN PHI 100%) */}
    <SfxAt t={28.0} src="sfx/ding.wav" volume={0.8} />
    <SfxAt t={114.4} src="sfx/ding.wav" volume={0.8} />
  </>
);

/* ---------------------------------- main ------------------------------------ */
export const TikTokEdit: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <BaseVideo />
      <Pops />
      <Sequence from={SEC(24.2)} durationInFrames={SEC(31.54 - 24.2)}><Cut1 /></Sequence>
      <Sequence from={SEC(58.4)} durationInFrames={SEC(64.58 - 58.4)}><Cut2 /></Sequence>
      <Sequence from={SEC(110.7)} durationInFrames={SEC(117.0 - 110.7)}><Cut3 /></Sequence>
      <Sfx />
    </AbsoluteFill>
  );
};
