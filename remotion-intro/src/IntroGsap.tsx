import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import gsap from "gsap";

/* ----------------------------- palette ----------------------------- */
const BG1 = "#0b0926";
const BG2 = "#1a1140";
const GOLD = "#ffc83d";
const CYAN = "#4cd9ff";
const PINK = "#ff5d8f";

/* --------------------------- geometry ------------------------------ */
const OX = 420, OY = 470, RAY = 300;
const pt = (deg: number, r: number) => ({
  x: OX + r * Math.cos((deg * Math.PI) / 180),
  y: OY - r * Math.sin((deg * Math.PI) / 180),
});
const arcPath = (a1: number, a2: number, r: number) => {
  const p1 = pt(a1, r), p2 = pt(a2, r);
  return `M ${p1.x} ${p1.y} A ${r} ${r} 0 0 0 ${p2.x} ${p2.y}`;
};
const C_END = pt(120, RAY);
const LBL_B = pt(60, 165);
const LBL_A = pt(150, 205);

/* ------------------------- helper: chars --------------------------- */
const Chars: React.FC<{ text: string; className: string }> = ({ text, className }) => (
  <>
    {Array.from(text).map((c, i) => (
      <span key={i} className={className} style={{ display: "inline-block", whiteSpace: "pre", transformStyle: "preserve-3d" }}>
        {c === " " ? " " : c}
      </span>
    ))}
  </>
);

/* ------------------------------ main ------------------------------- */
export const IntroGsap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const degText = useRef<HTMLSpanElement>(null);

  // Build the GSAP timeline once (paused) — Remotion will seek it per frame.
  useLayoutEffect(() => {
    const counter = { v: 0 };
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });

      // ambient
      t.fromTo(".stage", { scale: 1 }, { scale: 1.055, duration: 12.8, ease: "none" }, 0);
      t.fromTo(".sweep", { x: -2100 }, { x: 2500, duration: 1.05, ease: "power2.inOut" }, 0.05);

      // badge + eyebrow
      t.fromTo(".badge", { y: -46, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "back.out(1.8)" }, 0.15);
      t.fromTo(".eyebrow", { opacity: 0, letterSpacing: "18px" }, { opacity: 1, letterSpacing: "7px", duration: 0.8 }, 0.35);

      // title chars — 3D flip stagger
      t.fromTo(".ch", { y: 110, opacity: 0, rotateX: -95 },
        { y: 0, opacity: 1, rotateX: 0, duration: 0.72, ease: "back.out(1.6)", stagger: 0.045 }, 0.5);

      // big 180° — flip in + float
      t.fromTo(".deg", { scale: 0.25, opacity: 0, rotateY: 80 },
        { scale: 1, opacity: 1, rotateY: 0, duration: 0.85, ease: "back.out(2)" }, 1.2);
      t.to(".deg", { y: -10, duration: 1.6, yoyo: true, repeat: 7, ease: "sine.inOut" }, 2.2);
      t.fromTo(".degGlow", { opacity: 0.25 }, { opacity: 0.8, duration: 0.9, yoyo: true, repeat: 12, ease: "sine.inOut" }, 1.6);

      // subtitle
      t.fromTo(".sub", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.75, ease: "power2.inOut" }, 1.8);

      // ---- diagram ----
      t.fromTo(".baseline", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6, ease: "power2.inOut" }, 2.0);
      t.fromTo(".dotO", { scale: 0 }, { scale: 1, duration: 0.45, ease: "back.out(3)", transformOrigin: "center" }, 2.15);
      t.fromTo(".dotA", { scale: 0 }, { scale: 1, duration: 0.45, ease: "back.out(3)", transformOrigin: "center" }, 2.28);
      t.fromTo(".dotB", { scale: 0 }, { scale: 1, duration: 0.45, ease: "back.out(3)", transformOrigin: "center" }, 2.4);
      t.fromTo(".lblO", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 2.3);
      t.fromTo(".lblA", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 2.42);
      t.fromTo(".lblB", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 2.52);

      // ray sweep + β arc + counter (synced)
      t.fromTo(".rayGrp", { rotation: 0, svgOrigin: `${OX} ${OY}` },
        { rotation: -120, duration: 2.2, ease: "power2.inOut" }, 2.7);
      t.fromTo(".dotC", { scale: 0 }, { scale: 1, duration: 0.4, ease: "back.out(3)", transformOrigin: "center" }, 2.7);
      t.fromTo(".arcB", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.2, ease: "power2.inOut" }, 2.7);
      t.fromTo(".lblBeta", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2)" }, 4.1);

      // α arc completes the 180°
      t.fromTo(".arcA", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.55, ease: "power2.out" }, 4.95);
      t.fromTo(".lblAlpha", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2)" }, 5.2);

      // live counter 0 → 180
      t.to(counter, {
        v: 180, duration: 2.95, ease: "power2.inOut",
        onUpdate: () => { if (degText.current) degText.current.textContent = `${Math.round(counter.v)}°`; },
      }, 2.7);
      t.fromTo(".counterBox", { opacity: 0, y: -18 }, { opacity: 1, y: 0, duration: 0.5 }, 2.55);

      // equation + flash + particles
      t.fromTo(".flash", { opacity: 0 }, { opacity: 0.85, duration: 0.12, ease: "power1.in" }, 5.65);
      t.to(".flash", { opacity: 0, duration: 0.5, ease: "power2.out" }, 5.78);
      t.fromTo(".eq", { y: 30, opacity: 0, scale: 0.85 }, { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: "back.out(2)" }, 5.66);
      t.fromTo(".pt", { x: 0, y: 0, scale: 0.95, opacity: 1 }, {
        x: (i: number) => Math.cos((i * 24 * Math.PI) / 180) * (130 + (i % 5) * 38),
        y: (i: number) => Math.sin((i * 24 * Math.PI) / 180) * (90 + (i % 4) * 34),
        scale: 0, opacity: 0, duration: 0.95, ease: "power2.out", stagger: 0.012,
      }, 5.66);

      // chips
      t.fromTo(".chip", { x: -28, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, stagger: 0.14, ease: "back.out(1.7)" }, 6.5);

      // brand + CTA
      t.fromTo(".brand", { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "back.out(1.8)" }, 7.4);
      t.fromTo(".cta", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(2.2)" }, 9.1);
      t.fromTo(".ctaShine", { x: -180 }, { x: 320, duration: 0.8, ease: "power2.inOut", repeat: 2, repeatDelay: 0.7 }, 9.5);

      tl.current = t;
    }, root);
    return () => ctx.revert();
  }, []);

  // Drive GSAP deterministically from Remotion's clock.
  useLayoutEffect(() => {
    tl.current?.seek(frame / fps, false);
  }, [frame, fps]);

  const sans = "'Segoe UI', Arial, sans-serif";

  return (
    <AbsoluteFill ref={root} style={{ fontFamily: sans, color: "#fff", overflow: "hidden" }}>
      <Audio src={staticFile("voice2.mp3")} />

      <div className="stage" style={{ position: "absolute", inset: 0 }}>
        {/* background */}
        <AbsoluteFill style={{ background: `radial-gradient(85% 75% at 28% 12%, ${BG2} 0%, ${BG1} 62%, #06051a 100%)` }} />
        <AbsoluteFill style={{ background: "radial-gradient(30% 38% at 80% 28%, rgba(76,217,255,.20), transparent 70%)" }} />
        <AbsoluteFill style={{ background: "radial-gradient(26% 32% at 12% 88%, rgba(255,93,143,.14), transparent 70%)" }} />
        <svg width="1920" height="1080" style={{ position: "absolute", opacity: 0.09 }}>
          <defs>
            <pattern id="gg" width="72" height="72" patternUnits="userSpaceOnUse">
              <path d="M72 0H0V72" fill="none" stroke="#9aa8ff" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="1920" height="1080" fill="url(#gg)" />
        </svg>

        {/* light sweep */}
        <div className="sweep" style={{
          position: "absolute", top: -180, left: 0, width: 420, height: 1440,
          transform: "rotate(18deg)",
          background: "linear-gradient(90deg, transparent, rgba(255,255,255,.14), rgba(76,217,255,.22), transparent)",
          filter: "blur(6px)",
        }} />

        {/* ------------- left column ------------- */}
        <div style={{ position: "absolute", left: 100, top: 120, width: 880, perspective: 900 }}>
          <div className="badge" style={{
            display: "inline-flex", alignItems: "center", gap: 12, padding: "10px 22px", borderRadius: 999,
            background: "rgba(255,93,143,.14)", border: `1.5px solid ${PINK}`,
          }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: PINK }} />
            <span style={{ color: PINK, fontWeight: 800, fontSize: 23, letterSpacing: 1 }}>TUYỆT CHIÊU CÂU B HÌNH</span>
          </div>

          <div className="eyebrow" style={{ marginTop: 30, color: "#aebcff", fontWeight: 800, fontSize: 26 }}>
            BÀI HỌC HÔM NAY
          </div>

          <h1 style={{ margin: "6px 0 0", fontSize: 116, lineHeight: 1.02, fontWeight: 900, letterSpacing: -2, perspective: 800 }}>
            <Chars text="CỘNG GÓC" className="ch" />
          </h1>

          <div style={{ position: "relative", marginTop: 4, height: 230 }}>
            <div className="degGlow" style={{
              position: "absolute", left: 0, top: 8, width: 560, height: 210, borderRadius: 40,
              background: `radial-gradient(60% 60% at 40% 50%, ${GOLD}44, transparent 75%)`, filter: "blur(18px)",
            }} />
            <div className="deg" style={{
              position: "relative", fontSize: 210, fontWeight: 900, letterSpacing: -4, lineHeight: 1,
              background: `linear-gradient(180deg, #fff3c8, ${GOLD} 52%, #e8930c)`,
              WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
              filter: "drop-shadow(0 10px 26px rgba(0,0,0,.55))",
            }}>180°</div>
          </div>

          <div className="sub" style={{ marginTop: 6, fontSize: 35, fontWeight: 700, color: "#eaf1ff" }}>
            Hai góc kề bù — chìa khoá chứng minh <span style={{ color: GOLD }}>hai góc bằng nhau</span>
          </div>

          <div style={{ marginTop: 34, display: "flex", flexDirection: "column", gap: 14 }}>
            {["Kề bù → tổng đúng 180°", "Bắc cầu: cùng bù một góc thì bằng nhau", "Áp dụng cho tứ giác nội tiếp BCEF"].map((s, i) => (
              <div className="chip" key={i} style={{
                display: "inline-flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 700,
                background: "rgba(255,255,255,.06)", border: "1px solid rgba(160,180,255,.25)",
                borderRadius: 14, padding: "12px 18px", width: "fit-content",
              }}>
                <span style={{ width: 13, height: 13, borderRadius: 4, background: i === 1 ? CYAN : GOLD, transform: "rotate(45deg)" }} />
                {s}
              </div>
            ))}
          </div>

          <div className="brand" style={{ marginTop: 36, display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{
              width: 58, height: 58, borderRadius: 999, background: "linear-gradient(135deg,#1e8bff,#0a3f86)",
              display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 22,
              border: `2px solid ${GOLD}`,
            }}>HL</div>
            <div>
              <div style={{ fontSize: 27, fontWeight: 900 }}>Thầy Hữu Long</div>
              <div style={{ fontSize: 19, color: "#aebcff" }}>Luyện thi Toán 9 vào 10 · học đến đâu, chắc đến đó</div>
            </div>
          </div>
        </div>

        {/* ------------- right: animated figure ------------- */}
        <div style={{ position: "absolute", right: 70, top: 120, width: 840 }}>
          <div className="counterBox" style={{
            position: "absolute", right: 36, top: 6, padding: "10px 22px", borderRadius: 14,
            background: "rgba(76,217,255,.10)", border: `1.5px solid ${CYAN}`,
            fontSize: 40, fontWeight: 900, color: CYAN, fontVariantNumeric: "tabular-nums",
          }}>
            <span ref={degText}>0°</span>
          </div>

          <svg viewBox="0 0 840 760" width={840} height={760} style={{ filter: "drop-shadow(0 14px 44px rgba(0,0,0,.5))" }}>
            {/* baseline A——O——B */}
            <line className="baseline" x1={90} y1={OY} x2={750} y2={OY} stroke="#ffffff" strokeWidth={5}
              pathLength={1} strokeDasharray={1} strokeDashoffset={1} strokeLinecap="round" />

            {/* β arc (between OB and ray) */}
            <path className="arcB" d={arcPath(0, 120, 120)} fill="none" stroke={CYAN} strokeWidth={7}
              pathLength={1} strokeDasharray={1} strokeDashoffset={1} strokeLinecap="round" />
            {/* α arc (between ray and OA) */}
            <path className="arcA" d={arcPath(120, 180, 158)} fill="none" stroke={GOLD} strokeWidth={7}
              pathLength={1} strokeDasharray={1} strokeDashoffset={1} strokeLinecap="round" />

            {/* rotating ray */}
            <g className="rayGrp">
              <line x1={OX} y1={OY} x2={OX + RAY} y2={OY} stroke={PINK} strokeWidth={6} strokeLinecap="round" />
              <circle className="dotC" cx={OX + RAY} cy={OY} r={11} fill={PINK} stroke="#fff" strokeWidth={3} />
            </g>

            {/* dots */}
            <circle className="dotA" cx={120} cy={OY} r={10} fill="#fff" />
            <circle className="dotB" cx={720} cy={OY} r={10} fill="#fff" />
            <circle className="dotO" cx={OX} cy={OY} r={12} fill={GOLD} stroke="#fff" strokeWidth={3} />

            {/* labels */}
            <text className="lblA" x={108} y={OY + 46} fill="#fff" fontSize={34} fontWeight={800} fontStyle="italic" fontFamily="Georgia, serif">A</text>
            <text className="lblB" x={712} y={OY + 46} fill="#fff" fontSize={34} fontWeight={800} fontStyle="italic" fontFamily="Georgia, serif">B</text>
            <text className="lblO" x={OX - 12} y={OY + 48} fill={GOLD} fontSize={34} fontWeight={800} fontStyle="italic" fontFamily="Georgia, serif">O</text>
            <text className="lblBeta" x={LBL_B.x} y={LBL_B.y} fill={CYAN} fontSize={42} fontWeight={800} fontStyle="italic" fontFamily="Georgia, serif" textAnchor="middle">β</text>
            <text className="lblAlpha" x={LBL_A.x} y={LBL_A.y} fill={GOLD} fontSize={42} fontWeight={800} fontStyle="italic" fontFamily="Georgia, serif" textAnchor="middle">α</text>
          </svg>

          {/* equation + particles */}
          <div style={{ position: "relative", height: 0 }}>
            <div className="eq" style={{
              position: "absolute", left: "50%", top: -120, transform: "translateX(-50%)",
              fontSize: 58, fontWeight: 900, padding: "14px 36px", borderRadius: 18,
              background: "rgba(8,10,34,.72)", border: `2px solid ${GOLD}`,
              boxShadow: "0 12px 40px rgba(0,0,0,.5)", whiteSpace: "nowrap",
            }}>
              <span style={{ color: GOLD }}>α</span>
              <span style={{ color: "#fff" }}> + </span>
              <span style={{ color: CYAN }}>β</span>
              <span style={{ color: "#fff" }}> = </span>
              <span style={{
                background: `linear-gradient(180deg,#fff3c8,${GOLD} 55%,#e8930c)`,
                WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
              }}>180°</span>
            </div>
            {Array.from({ length: 16 }).map((_, i) => (
              <div className="pt" key={i} style={{
                position: "absolute", left: "50%", top: -86, width: 12, height: 12, borderRadius: i % 3 === 0 ? 3 : 999,
                background: i % 2 === 0 ? GOLD : CYAN,
              }} />
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="cta" style={{
          position: "absolute", right: 96, bottom: 78, overflow: "hidden",
          display: "flex", alignItems: "center", gap: 12, padding: "16px 30px", borderRadius: 999,
          background: `linear-gradient(135deg, ${PINK}, #c2256b)`, fontSize: 30, fontWeight: 900,
          boxShadow: "0 14px 40px rgba(255,93,143,.4)",
        }}>
          <span style={{ position: "relative", zIndex: 1 }}>▶ Vào bài ngay</span>
          <div className="ctaShine" style={{
            position: "absolute", top: 0, left: 0, width: 90, height: "100%",
            background: "linear-gradient(90deg, transparent, rgba(255,255,255,.5), transparent)", transform: "skewX(-18deg)",
          }} />
        </div>

        {/* flash overlay */}
        <AbsoluteFill className="flash" style={{ background: "radial-gradient(40% 40% at 72% 45%, rgba(255,244,200,.9), transparent 75%)", opacity: 0, pointerEvents: "none" }} />
        {/* vignette */}
        <AbsoluteFill style={{ boxShadow: "inset 0 0 260px rgba(0,0,0,.6)", pointerEvents: "none" }} />
      </div>
    </AbsoluteFill>
  );
};
