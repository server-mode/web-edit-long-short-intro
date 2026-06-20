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

/* ===========================================================================
   IntroEdit — the production-grade, fully parameterised version of Edit4.
   Every visual is driven by inputProps so the web tool can render any lesson
   in the studied TikTok style. Composition fps + duration come from
   calculateMetadata (see Root.tsx) using srcFps + segs.
   =========================================================================== */

export type KeywordProp = {
  text: string; // main (white) text
  hot?: string; // highlighted tail (accent/gold), optional
  at: number; // source-time start (s)
  dur: number; // shown for this many source seconds
  rot?: number; // tilt
};

export type IntroProps = {
  videoSrc: string; // staticFile path, e.g. "jobs/<id>/source.mp4"
  srcFps: number; // source video fps (used to pick a judder-free comp fps)
  segs: [number, number][]; // keep-list in source seconds (jump-cut)
  words: { w: string; s: number; e: number }[];
  // problem ("đề bài") scene — omit problemImage to skip the scene entirely
  problemImage?: string | null;
  problemAt?: number; // source-time the scene appears
  problemDur?: number; // seconds
  title?: string; // problem-scene title line 1
  subtitle?: string; // problem-scene title line 2 (accent colour)
  icons?: string[]; // up to 2 staticFile icon paths for the problem scene
  keywords?: KeywordProp[]; // red/gold keyword pop boxes (source-time)
  twistAt?: number | null; // source-time of a punch-in + vignette "twist" beat
  cta?: string | null; // closing call-to-action badge text
  accent?: string; // theme colour (default red)
  gold?: string; // accent text colour (default gold)
  glitch?: boolean; // white glitch-flash opening
  sfx?: boolean; // sound effects
  captions?: boolean; // word captions
};

export const INTRO_DEFAULTS: IntroProps = {
  videoSrc: "vid4.mp4",
  srcFps: 59.94,
  segs: [
    [4.3, 8.95],
    [9.3, 12.3],
    [12.7, 17.03],
    [17.34, 18.86],
    [21.76, 23.72],
    [24.08, 30.4],
  ],
  words: [],
  problemImage: "assets/de1.png",
  problemAt: 6.05,
  problemDur: 2.9,
  title: "TOÁN THỰC TẾ",
  subtitle: "PHẦN TRĂM – LÃI SUẤT",
  icons: ["assets/gen/gen_money.png", "assets/gen/gen_bank.png"],
  keywords: [
    { text: "TRƯỢT", hot: "CẤP 3 😱", at: 10.3, dur: 1.9, rot: -3 },
    { text: "GIỎI CÂU NÀY", hot: "RỒI?", at: 17.4, dur: 1.46, rot: 2.5 },
    { text: "THÀNH THẠO", hot: "BÀI NÀY 💪", at: 28.4, dur: 0.82, rot: -2.5 },
  ],
  twistAt: 21.76,
  cta: "📚 ÔN VỚI THẦY!",
  accent: "#e8401c",
  gold: "#ffc83d",
  glitch: true,
  sfx: true,
  captions: true,
};

const FONT = "'Segoe UI', Arial, sans-serif";

/* Pick a comp fps that resamples the source by an integer ratio (no judder):
   1:1 for <=31fps sources, 2:1 for high-fps (50/60) sources. */
export function compFpsFor(srcFps: number): number {
  if (!srcFps || !isFinite(srcFps)) return 30;
  return srcFps > 31 ? srcFps / 2 : srcFps;
}

type Timeline = {
  fps: number;
  segs: [number, number][];
  segFrames: number[];
  outStart: number[];
  total: number;
  srcToOut: (t: number) => number;
  outToSrc: (t: number) => number;
};

export function buildTimeline(segs: [number, number][], fps: number): Timeline {
  const segFrames = segs.map(([s, e]) => Math.round((e - s) * fps));
  const outStart: number[] = [];
  segFrames.reduce((acc, f, i) => {
    outStart[i] = i === 0 ? 0 : outStart[i - 1] + segFrames[i - 1];
    return acc;
  }, 0);
  const total = segFrames.reduce((a, b) => a + b, 0);
  const srcToOut = (t: number) => {
    for (let i = 0; i < segs.length; i++) {
      const [s, e] = segs[i];
      if (t <= e + 1e-6 && t >= s - 1e-6) return outStart[i] / fps + (t - s);
    }
    return 0;
  };
  const outToSrc = (tOut: number) => {
    for (let i = 0; i < segs.length; i++) {
      const o0 = outStart[i] / fps;
      const len = segFrames[i] / fps;
      if (tOut >= o0 - 1e-6 && tOut <= o0 + len + 1e-6) return segs[i][0] + (tOut - o0);
    }
    return -1;
  };
  return { fps, segs, segFrames, outStart, total, srcToOut, outToSrc };
}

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
const SegVideo: React.FC<{ tl: Timeline; idx: number; videoSrc: string; twistIdx: number }> = ({
  tl,
  idx,
  videoSrc,
  twistIdx,
}) => {
  const frame = useCurrentFrame();
  const [s] = tl.segs[idx];
  const baseZoom = idx % 2 === 0 ? 1.0 : 1.08;
  const k = Math.exp(-frame / 3.2);
  const shake = idx === 0 ? 0 : k * 13 * Math.sin(frame * 2.4);
  const kick = idx === 0 ? 0 : k * (idx === twistIdx ? 0.16 : 0.035);
  return (
    <AbsoluteFill style={{ transform: `translateX(${shake}px) scale(${baseZoom + kick})` }}>
      <OffthreadVideo
        src={staticFile(videoSrc)}
        trimBefore={Math.round(s * tl.fps)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
};

const JumpCutVideo: React.FC<{ tl: Timeline; videoSrc: string; twistIdx: number }> = ({
  tl,
  videoSrc,
  twistIdx,
}) => (
  <>
    {tl.segs.map((_, i) => (
      <Sequence key={i} from={tl.outStart[i]} durationInFrames={tl.segFrames[i]}>
        <SegVideo tl={tl} idx={i} videoSrc={videoSrc} twistIdx={twistIdx} />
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
    <div
      className={cls}
      style={{
        position: "absolute",
        left: 0,
        top,
        width: "100%",
        height: h,
        background: `rgba(255,255,255,${o})`,
        mixBlendMode: "overlay",
      }}
    />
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
const WordsCaption: React.FC<{ tl: Timeline; words: IntroProps["words"]; kwRanges: [number, number][] }> = ({
  tl,
  words,
  kwRanges,
}) => {
  const frame = useCurrentFrame();
  const tSrc = tl.outToSrc(frame / tl.fps);
  const chunks = useMemo(() => {
    const inKept = (w: { s: number }) => tl.segs.some(([s, e]) => w.s >= s - 0.05 && w.s <= e);
    const ws = words.filter(inKept);
    const out: typeof words[] = [];
    for (let i = 0; i < ws.length; i += 3) out.push(ws.slice(i, i + 3));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);
  if (tSrc < 0) return null;
  if (kwRanges.some(([a, b]) => tSrc >= a && tSrc <= b)) return null; // keyword box replaces caption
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
    <div
      style={{
        position: "absolute",
        left: 40,
        right: 40,
        top: 1450,
        textAlign: "center",
        fontFamily: FONT,
        fontWeight: 900,
        fontSize: 64,
        color: "#fff",
        textShadow: SHADOW + ", 0 10px 26px rgba(0,0,0,.6)",
        transform: `scale(${scale})`,
        lineHeight: 1.2,
      }}
    >
      {chunk.map((w) => w.w).join(" ")}
    </div>
  );
};

/* ------------------------- keyword boxes (red/gold pops) --------------------- */
const Keywords: React.FC<{ tl: Timeline; keywords: KeywordProp[]; accent: string; gold: string }> = ({
  tl,
  keywords,
  accent,
  gold,
}) => {
  const root = useGsap((t) => {
    keywords.forEach((k, i) => {
      const t0 = tl.srcToOut(k.at);
      const t1 = tl.srcToOut(k.at + k.dur);
      const rot = k.rot ?? 0;
      const el = `.kw-${i}`;
      t.fromTo(
        el,
        { scale: 0, rotation: rot - 18, opacity: 0 },
        { scale: 1, rotation: rot, opacity: 1, duration: 0.42, ease: "back.out(2.6)" },
        t0,
      );
      t.to(el, { scale: 1.06, duration: 0.4, yoyo: true, repeat: 2, ease: "sine.inOut" }, t0 + 0.45);
      t.to(el, { scale: 0, opacity: 0, duration: 0.24, ease: "back.in(1.8)" }, Math.max(t0 + 0.5, t1 - 0.24));
    });
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none", fontFamily: FONT }}>
      {keywords.map((k, i) => (
        <div
          key={i}
          className={`kw-${i}`}
          style={{
            position: "absolute",
            left: "50%",
            top: 1455,
            transform: "translateX(-50%)",
            background: `linear-gradient(135deg, ${accent}, #b8231f)`,
            border: "4px solid #fff",
            borderRadius: 18,
            padding: "16px 34px",
            fontSize: 62,
            fontWeight: 900,
            whiteSpace: "nowrap",
            opacity: 0,
            boxShadow: "0 14px 40px rgba(0,0,0,.55)",
          }}
        >
          <span style={{ color: "#fff", marginRight: k.hot ? 16 : 0 }}>{k.text}</span>
          {k.hot && <span style={{ color: gold }}>{k.hot}</span>}
        </div>
      ))}
    </AbsoluteFill>
  );
};

/* --------------------- problem scene (đề bài, like Bài 5/9) ------------------ */
const ProblemScene: React.FC<{
  durS: number;
  title?: string;
  subtitle?: string;
  problemImage: string;
  icons: string[];
  accent: string;
  gold: string;
}> = ({ durS, title, subtitle, problemImage, icons, accent, gold }) => {
  const root = useGsap((t) => {
    t.fromTo(".pflash", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "power2.out" }, 0);
    t.fromTo(".pgrid", { backgroundPosition: "0px 0px" }, { backgroundPosition: "160px 160px", duration: durS, ease: "none" }, 0);
    t.fromTo(".de", { scale: 1.2, y: 40, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.08);
    t.to(".de", { y: -10, duration: 1.1, yoyo: true, repeat: Math.ceil(durS / 1.1), ease: "sine.inOut" }, 0.6);
    t.fromTo(".tl1", { x: -420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "back.out(1.9)" }, 0.3);
    t.fromTo(".tl2", { x: 420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "back.out(1.9)" }, 0.45);
    t.fromTo(".icA", { scale: 0, rotation: -120, opacity: 0 }, { scale: 1, rotation: -10, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.55);
    t.to(".icA", { y: -14, duration: 0.55, yoyo: true, repeat: Math.ceil(durS / 0.55), ease: "sine.inOut" }, 1.0);
    t.fromTo(".icB", { scale: 0, rotation: 110, opacity: 0 }, { scale: 1, rotation: 8, opacity: 1, duration: 0.5, ease: "back.out(2.4)" }, 0.7);
    t.to(".icB", { y: 12, duration: 0.62, yoyo: true, repeat: Math.ceil(durS / 0.62), ease: "sine.inOut" }, 1.1);
    t.fromTo(".pflash", { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "power2.in" }, durS - 0.18);
  });
  return (
    <AbsoluteFill ref={root} style={{ overflow: "hidden", fontFamily: FONT }}>
      <AbsoluteFill style={{ background: "#0a0a12" }} />
      <AbsoluteFill
        className="pgrid"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(255,255,255,.13) 0 2px, transparent 2px 80px)," +
            "repeating-linear-gradient(90deg, rgba(255,255,255,.13) 0 2px, transparent 2px 80px)",
          backgroundSize: "80px 80px",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(75% 55% at 50% 42%, transparent 45%, rgba(0,0,0,.5) 100%)" }} />

      {(title || subtitle) && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 360, textAlign: "center" }}>
          {title && (
            <div
              className="tl1"
              style={{
                display: "inline-block",
                transform: "rotate(-2.5deg)",
                background: "rgba(8,8,30,.92)",
                border: "3px solid #fff",
                borderRadius: 14,
                padding: "12px 30px",
                fontSize: 58,
                fontWeight: 900,
                color: "#fff",
                opacity: 0,
              }}
            >
              {title}
            </div>
          )}
          {subtitle && (
            <>
              <br />
              <div
                className="tl2"
                style={{
                  display: "inline-block",
                  transform: "rotate(-2.5deg)",
                  marginTop: 14,
                  background: `linear-gradient(135deg, ${accent}, #c93b18)`,
                  border: "3px solid #fff",
                  borderRadius: 14,
                  padding: "14px 34px",
                  fontSize: 66,
                  fontWeight: 900,
                  color: gold,
                  opacity: 0,
                  boxShadow: "0 14px 44px rgba(0,0,0,.6)",
                }}
              >
                {subtitle}
              </div>
            </>
          )}
        </div>
      )}

      <Img
        className="de"
        src={staticFile(problemImage)}
        style={{
          position: "absolute",
          left: 60,
          right: 60,
          top: 720,
          width: 960,
          borderRadius: 16,
          boxShadow: "0 26px 70px rgba(0,0,0,.7)",
          opacity: 0,
          border: "5px solid #fff",
        }}
      />

      {icons[0] && (
        <Img className="icA" src={staticFile(icons[0])} style={{ position: "absolute", right: 30, top: 620, width: 240, height: 240, opacity: 0 }} />
      )}
      {icons[1] && (
        <Img className="icB" src={staticFile(icons[1])} style={{ position: "absolute", left: 26, top: 1080, width: 230, height: 230, opacity: 0 }} />
      )}

      <AbsoluteFill className="pflash" style={{ background: "#fff", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/* ------------------------------- twist vignette ------------------------------ */
const TwistFx: React.FC<{ durS: number }> = ({ durS }) => {
  const root = useGsap((t) => {
    t.fromTo(".tv", { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "power1.in" }, 0);
    t.to(".tv", { opacity: 0, duration: durS - 0.2, ease: "power2.out" }, 0.15);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none" }}>
      <AbsoluteFill className="tv" style={{ opacity: 0, background: "radial-gradient(60% 48% at 50% 42%, transparent 50%, rgba(0,0,0,.7) 100%)" }} />
    </AbsoluteFill>
  );
};

/* --------------------------------- CTA badge --------------------------------- */
const CtaBadge: React.FC<{ text: string }> = ({ text }) => {
  const root = useGsap((t) => {
    t.fromTo(".cta4", { scale: 0, rotation: 8, opacity: 0 }, { scale: 1, rotation: -3, opacity: 1, duration: 0.45, ease: "back.out(2.4)" }, 0.05);
    t.to(".cta4", { scale: 1.07, duration: 0.35, yoyo: true, repeat: 2, ease: "sine.inOut" }, 0.5);
  });
  return (
    <AbsoluteFill ref={root} style={{ pointerEvents: "none", fontFamily: FONT }}>
      <div
        className="cta4"
        style={{
          position: "absolute",
          left: "50%",
          top: 1180,
          transform: "translateX(-50%)",
          background: "linear-gradient(135deg, #1f86e8, #0c5fb6)",
          border: "4px solid #fff",
          borderRadius: 999,
          padding: "18px 42px",
          fontSize: 56,
          fontWeight: 900,
          color: "#fff",
          whiteSpace: "nowrap",
          opacity: 0,
          boxShadow: "0 16px 48px rgba(0,0,0,.55)",
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------- sound effects ------------------------------- */
const SfxAt: React.FC<{ f: number; src: string; fps: number; volume?: number }> = ({ f, src, fps, volume = 0.7 }) => (
  <Sequence from={Math.max(0, f)} durationInFrames={Math.round(2 * fps)}>
    <Audio src={staticFile(src)} volume={volume} />
  </Sequence>
);

const Sfx: React.FC<{ tl: Timeline; p: Required<Pick<IntroProps, "keywords">> & IntroProps; hasProblem: boolean; probSrc: [number, number] }> = ({
  tl,
  p,
  hasProblem,
  probSrc,
}) => {
  const SEC = (s: number) => Math.round(s * tl.fps);
  return (
    <>
      <SfxAt fps={tl.fps} f={1} src="sfx/switch.wav" volume={1.3} />
      {hasProblem && <SfxAt fps={tl.fps} f={SEC(tl.srcToOut(probSrc[0])) - 3} src="sfx/whoosh.wav" volume={2.4} />}
      {hasProblem && <SfxAt fps={tl.fps} f={SEC(tl.srcToOut(probSrc[1])) - 5} src="sfx/whoosh.wav" volume={2.4} />}
      {(p.keywords ?? []).map((k, i) => (
        <SfxAt key={i} fps={tl.fps} f={SEC(tl.srcToOut(k.at))} src="sfx/whip.wav" volume={2.0} />
      ))}
      {p.twistAt != null && <SfxAt fps={tl.fps} f={SEC(tl.srcToOut(p.twistAt))} src="sfx/vine-boom.wav" volume={0.9} />}
      {p.cta && <SfxAt fps={tl.fps} f={tl.total - SEC(1.2)} src="sfx/ding.wav" volume={0.8} />}
      {tl.outStart.slice(1).map((f, i) => (
        <SfxAt key={`c${i}`} fps={tl.fps} f={f} src="sfx/switch.wav" volume={1.0} />
      ))}
    </>
  );
};

/* ----------------------------------- main ------------------------------------ */
export const IntroEdit: React.FC<Partial<IntroProps>> = (props) => {
  const p = { ...INTRO_DEFAULTS, ...props } as IntroProps;
  const { fps } = useVideoConfig();
  const tl = useMemo(() => buildTimeline(p.segs, fps), [p.segs, fps]);
  const SEC = (s: number) => Math.round(s * fps);

  const twistIdx = useMemo(() => {
    if (p.twistAt == null) return -1;
    return p.segs.findIndex(([s, e]) => p.twistAt! >= s - 1e-6 && p.twistAt! <= e + 1e-6);
  }, [p.segs, p.twistAt]);

  const kwRanges: [number, number][] = (p.keywords ?? []).map((k) => [k.at, k.at + k.dur]);

  const hasProblem = !!p.problemImage;
  const probSrc: [number, number] = [p.problemAt ?? 0, (p.problemAt ?? 0) + (p.problemDur ?? 0)];
  const probFrom = SEC(tl.srcToOut(probSrc[0]));
  const probDurF = SEC(tl.srcToOut(probSrc[1])) - probFrom;

  const twistSrc: [number, number] = p.twistAt != null ? [p.twistAt, p.twistAt + 0.94] : [0, 0];
  const twistFrom = SEC(tl.srcToOut(twistSrc[0]));
  const twistDurF = SEC(tl.srcToOut(twistSrc[1])) - twistFrom;

  const ctaDurF = SEC(1.18);
  const ctaFrom = Math.max(0, tl.total - ctaDurF);

  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <JumpCutVideo tl={tl} videoSrc={p.videoSrc} twistIdx={twistIdx} />

      {p.twistAt != null && twistDurF > 0 && (
        <Sequence from={twistFrom} durationInFrames={twistDurF}>
          <TwistFx durS={twistSrc[1] - twistSrc[0]} />
        </Sequence>
      )}

      {hasProblem && probDurF > 0 && (
        <Sequence from={probFrom} durationInFrames={probDurF}>
          <ProblemScene
            durS={probSrc[1] - probSrc[0]}
            title={p.title}
            subtitle={p.subtitle}
            problemImage={p.problemImage!}
            icons={p.icons ?? []}
            accent={p.accent ?? INTRO_DEFAULTS.accent!}
            gold={p.gold ?? INTRO_DEFAULTS.gold!}
          />
        </Sequence>
      )}

      {p.captions !== false && <WordsCaption tl={tl} words={p.words} kwRanges={kwRanges} />}

      {(p.keywords?.length ?? 0) > 0 && (
        <Keywords tl={tl} keywords={p.keywords!} accent={p.accent ?? INTRO_DEFAULTS.accent!} gold={p.gold ?? INTRO_DEFAULTS.gold!} />
      )}

      {p.cta && (
        <Sequence from={ctaFrom} durationInFrames={ctaDurF}>
          <CtaBadge text={p.cta} />
        </Sequence>
      )}

      {p.glitch !== false && (
        <Sequence from={0} durationInFrames={SEC(0.5)}>
          <GlitchOpen />
        </Sequence>
      )}

      {p.sfx !== false && <Sfx tl={tl} p={p as any} hasProblem={hasProblem} probSrc={probSrc} />}
    </AbsoluteFill>
  );
};
