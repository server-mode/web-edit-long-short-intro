import React, { useLayoutEffect, useRef } from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import gsap from "gsap";
import T from "./giaideTimings.json";

/* ===========================================================================
   SolveDe — Remotion+GSAP packaging layer around the Manim solution render.
   Manim provides the black-grid math animation (LaTeX); Remotion adds the
   TikTok intro hook, short Vietnamese step-captions (GSAP), a CTA, and plays
   the edge-tts AI voice synced to the same beat timeline.
   =========================================================================== */

const FPS = 30;
const INTRO = 2.0; // hook before the math starts
const SEC = (s: number) => Math.round(s * FPS);

type Beat = { id: string; text: string; dur: number; start: number; pad: number };
const BEATS = (T as any).beats as Beat[];
const MANIM_DUR = (T as any).total + 0.4;
export const SOLVE_FRAMES = SEC(INTRO + MANIM_DUR + 0.3);

const GOLD = "#ffc83d";
const FONT = "'Segoe UI', Arial, sans-serif";

// short, clean captions per beat (reinforce the voice for sound-off viewers)
const CAPS: Record<string, string> = {
  hook: "Bác Phong gửi 8 tỷ vào 2 ngân hàng",
  andat: "Đặt ẩn x, y (tỷ)  →  x + y = 8",
  ptlai: "Tiền lãi:  0,06x + 0,05y = 0,45",
  the: "Rút y = 8 − x rồi thế vào (2)",
  giai: "Giải phương trình  →  x = 5",
  ketqua: "NH A = 5 tỷ   •   NH B = 3 tỷ",
  thulai: "Thử lại đúng 0,45 tỷ = 450 triệu ✓",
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

/* faint white grid (matches the Manim background during the intro) */
const Grid: React.FC = () => (
  <AbsoluteFill style={{ background: "#05060a" }}>
    <AbsoluteFill
      style={{
        backgroundImage:
          "repeating-linear-gradient(0deg, rgba(255,255,255,.16) 0 1.2px, transparent 1.2px 120px)," +
          "repeating-linear-gradient(90deg, rgba(255,255,255,.16) 0 1.2px, transparent 1.2px 120px)",
        backgroundPosition: "center",
      }}
    />
  </AbsoluteFill>
);

/* intro hook */
const Hook: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".hk-tag", { scale: 0, opacity: 0, rotation: -8 }, { scale: 1, opacity: 1, rotation: -3, duration: 0.5, ease: "back.out(2.4)" }, 0.1);
    t.fromTo(".hk-t1", { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.35);
    t.fromTo(".hk-t2", { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.55);
    t.fromTo(".hk-q", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2)" }, 0.85);
    // whoosh out as the math begins
    t.to(".hk-all", { opacity: 0, scale: 1.15, duration: 0.35, ease: "power2.in" }, INTRO - 0.4);
  });
  return (
    <AbsoluteFill ref={root} style={{ fontFamily: FONT }}>
      <div className="hk-all">
        <div
          className="hk-tag"
          style={{
            position: "absolute", left: "50%", top: 470, transform: "translateX(-50%)",
            background: `linear-gradient(135deg, ${GOLD}, #e69a12)`, color: "#1a1405",
            fontWeight: 900, fontSize: 40, padding: "10px 30px", borderRadius: 14, whiteSpace: "nowrap",
          }}
        >
          GIẢI ĐỀ • TOÁN THỰC TẾ
        </div>
        <div className="hk-t1" style={{ position: "absolute", left: 0, right: 0, top: 620, textAlign: "center", color: "#fff", fontWeight: 900, fontSize: 96 }}>
          LÃI SUẤT
        </div>
        <div className="hk-t2" style={{ position: "absolute", left: 0, right: 0, top: 740, textAlign: "center", color: GOLD, fontWeight: 900, fontSize: 96 }}>
          2 NGÂN HÀNG
        </div>
        <div className="hk-q" style={{ position: "absolute", left: 90, right: 90, top: 980, textAlign: "center", color: "#cfe0f7", fontWeight: 700, fontSize: 46, lineHeight: 1.3 }}>
          Gửi 8 tỷ — lãi 450 triệu.<br />Mỗi nơi bao nhiêu?
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* per-beat caption pill at the bottom band (Manim leaves it empty) */
const Caption: React.FC<{ text: string }> = ({ text }) => {
  const root = useGsap((t) => {
    t.fromTo(".cap", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: "power3.out" }, 0);
  });
  return (
    <AbsoluteFill ref={root} style={{ fontFamily: FONT, pointerEvents: "none" }}>
      <div
        className="cap"
        style={{
          position: "absolute", left: 50, right: 50, top: 1640, textAlign: "center",
          background: "rgba(8,10,22,.82)", border: `2px solid rgba(255,200,61,.5)`,
          borderRadius: 18, padding: "18px 26px", color: "#fff", fontWeight: 800, fontSize: 42,
          lineHeight: 1.25, boxShadow: "0 10px 30px rgba(0,0,0,.5)",
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

/* closing CTA */
const Cta: React.FC = () => {
  const root = useGsap((t) => {
    t.fromTo(".cta", { scale: 0, opacity: 0, rotation: 6 }, { scale: 1, opacity: 1, rotation: -2, duration: 0.5, ease: "back.out(2.4)" }, 0.05);
    t.to(".cta", { scale: 1.06, duration: 0.4, yoyo: true, repeat: 3, ease: "sine.inOut" }, 0.55);
  });
  return (
    <AbsoluteFill ref={root} style={{ fontFamily: FONT, pointerEvents: "none" }}>
      <div
        className="cta"
        style={{
          position: "absolute", left: "50%", top: 250, transform: "translateX(-50%)",
          background: "linear-gradient(135deg,#1f86e8,#0c5fb6)", color: "#fff", border: "4px solid #fff",
          borderRadius: 999, padding: "16px 40px", fontWeight: 900, fontSize: 46, whiteSpace: "nowrap",
          boxShadow: "0 16px 44px rgba(0,0,0,.5)",
        }}
      >
        ❤️ Theo dõi để xem thêm!
      </div>
    </AbsoluteFill>
  );
};

export const SolveDe: React.FC = () => {
  const ctaStart = SEC(INTRO + (T as any).total - 2.0);
  return (
    <AbsoluteFill style={{ background: "#05060a" }}>
      <Grid />

      {/* Manim math solution */}
      <Sequence from={SEC(INTRO)}>
        <OffthreadVideo src={staticFile("giaide/solve.mp4")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </Sequence>

      {/* AI voice — one clip per beat, aligned to the Manim beat timeline */}
      {BEATS.map((b) => (
        <Sequence key={`v-${b.id}`} from={SEC(INTRO + b.start)} durationInFrames={SEC(b.dur) + 8}>
          <Audio src={staticFile(`giaide/voice/${b.id}.mp3`)} />
        </Sequence>
      ))}

      {/* short step captions */}
      {BEATS.map((b) => (
        <Sequence key={`c-${b.id}`} from={SEC(INTRO + b.start)} durationInFrames={SEC(b.dur + b.pad)}>
          <Caption text={CAPS[b.id] ?? ""} />
        </Sequence>
      ))}

      {/* intro hook */}
      <Sequence from={0} durationInFrames={SEC(INTRO + 0.3)}>
        <Hook />
      </Sequence>

      {/* closing CTA */}
      <Sequence from={ctaStart}>
        <Cta />
      </Sequence>
    </AbsoluteFill>
  );
};
