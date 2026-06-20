import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  Easing,
  spring,
  Audio,
  staticFile,
} from "remotion";

/* ----------------------------- geometry (exact) ----------------------------- */
const CX = 410, CY = 410, R = 250;
type P = { x: number; y: number };
const onCircle = (deg: number): P => ({
  x: CX + R * Math.cos((deg * Math.PI) / 180),
  y: CY - R * Math.sin((deg * Math.PI) / 180),
});
const O: P = { x: CX, y: CY };
const A = onCircle(110); // upper-left
const B = onCircle(210); // lower-left
const C = onCircle(330); // lower-right
const foot = (Pt: P, Q: P, Rp: P): P => {
  const dx = Rp.x - Q.x, dy = Rp.y - Q.y;
  const t = ((Pt.x - Q.x) * dx + (Pt.y - Q.y) * dy) / (dx * dx + dy * dy);
  return { x: Q.x + t * dx, y: Q.y + t * dy };
};
const E = foot(B, A, C); // foot of altitude from B onto AC
const F = foot(C, A, B); // foot of altitude from C onto AB
const H: P = { x: A.x + B.x + C.x - 2 * O.x, y: A.y + B.y + C.y - 2 * O.y }; // orthocenter
const lbl = (p: P, d = 26): P => {
  const vx = p.x - O.x, vy = p.y - O.y, m = Math.hypot(vx, vy) || 1;
  return { x: p.x + (vx / m) * d, y: p.y + (vy / m) * d };
};

const NAVY = "#071233";
const BLUE = "#4cc2ff";
const GOLD = "#ffd24d";

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const A2 = (frame: number, a: number, b: number, from: number, to: number) =>
  interpolate(frame, [a, b], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

/* ------------------------------- background --------------------------------- */
const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const dots = Array.from({ length: 30 }, (_, i) => {
    const x = (i * 137.5) % 100;
    const y = (i * 71.3) % 100;
    const size = 2 + (i % 4);
    const drift = Math.sin(frame * 0.02 + i) * 16;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(frame * 0.03 + i * 1.7));
    return { x, y, size, drift, tw, i };
  });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(80% 70% at 30% 10%, #11306b 0%, #0a1d44 45%, ${NAVY} 100%)` }}>
      <AbsoluteFill style={{ background: "radial-gradient(28% 36% at 78% 32%, rgba(76,194,255,.28), transparent 70%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(26% 34% at 16% 86%, rgba(255,210,77,.16), transparent 70%)" }} />
      <svg width="1920" height="1080" style={{ position: "absolute", opacity: 0.1 }}>
        <defs>
          <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M64 0H0V64" fill="none" stroke="#9cc4ff" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1920" height="1080" fill="url(#grid)" />
      </svg>
      <svg width="1920" height="1080" style={{ position: "absolute" }}>
        {dots.map((d) => (
          <circle key={d.i} cx={(d.x / 100) * 1920} cy={(d.y / 100) * 1080 + d.drift} r={d.size}
            fill={d.i % 3 === 0 ? GOLD : BLUE} opacity={d.tw} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/* ------------------------------- geometry ----------------------------------- */
const GeoFigure: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const circleP = A2(frame, 70, 125, 0, 1);
  const triP = A2(frame, 92, 168, 0, 1);
  const beP = A2(frame, 162, 205, 0, 1);
  const cfP = A2(frame, 178, 220, 0, 1);
  const pop = (start: number) => Math.max(0, spring({ frame: frame - start, fps, config: { damping: 11, mass: 0.5 } }));
  const fade = (a: number, b: number) => A2(frame, a, b, 0, 1);

  const quadFill = A2(frame, 222, 258, 0, 0.32);
  const pulse = 0.5 + 0.5 * Math.sin((frame - 222) * 0.18);
  const quadStroke = A2(frame, 222, 258, 0, 1);

  const Dot: React.FC<{ p: P; s: number; color?: string }> = ({ p, s, color = "#fff" }) => (
    <circle cx={p.x} cy={p.y} r={6.5 * Math.max(0, s)} fill={color} stroke={NAVY} strokeWidth={2} />
  );
  const Label: React.FC<{ p: P; t: string; o: number; color?: string; size?: number }> = ({ p, t, o, color = "#fff", size = 30 }) => {
    const q = lbl(p);
    return (
      <text x={q.x} y={q.y} fill={color} opacity={o} fontSize={size} fontWeight={800}
        textAnchor="middle" dominantBaseline="middle"
        style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: "italic" }}>
        {t}
      </text>
    );
  };

  return (
    <svg viewBox="0 0 820 820" width={760} height={760}
      style={{ position: "absolute", right: 120, top: 160, filter: "drop-shadow(0 12px 40px rgba(0,0,0,.45))" }}>
      <circle cx={CX} cy={CY} r={R} fill="none" stroke={BLUE} strokeWidth={4}
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - circleP} />
      <polygon points={`${B.x},${B.y} ${C.x},${C.y} ${E.x},${E.y} ${F.x},${F.y}`}
        fill={GOLD} fillOpacity={quadFill * (0.7 + 0.3 * pulse)} stroke={GOLD} strokeWidth={4}
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - quadStroke} />
      <path d={`M${A.x},${A.y} L${B.x},${B.y} L${C.x},${C.y} Z`} fill="none" stroke="#ffffff" strokeWidth={4}
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - triP} />
      <line x1={B.x} y1={B.y} x2={E.x} y2={E.y} stroke={GOLD} strokeWidth={3.5}
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - beP} />
      <line x1={C.x} y1={C.y} x2={F.x} y2={F.y} stroke={GOLD} strokeWidth={3.5}
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - cfP} />

      <Dot p={O} s={pop(78)} color={BLUE} />
      <Dot p={A} s={pop(112)} /><Dot p={B} s={pop(120)} /><Dot p={C} s={pop(128)} />
      <Dot p={E} s={pop(196)} color={GOLD} /><Dot p={F} s={pop(206)} color={GOLD} />
      <Dot p={H} s={pop(210)} color="#ff6b6b" />

      <Label p={O} t="O" o={fade(80, 110)} color={BLUE} size={26} />
      <Label p={A} t="A" o={fade(120, 150)} /><Label p={B} t="B" o={fade(126, 156)} /><Label p={C} t="C" o={fade(132, 162)} />
      <Label p={E} t="E" o={fade(198, 226)} color={GOLD} /><Label p={F} t="F" o={fade(206, 234)} color={GOLD} />
      <Label p={H} t="H" o={fade(212, 240)} color="#ff8b8b" />
    </svg>
  );
};

/* --------------------------------- intro ----------------------------------- */
export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleSpring = spring({ frame: frame - 22, fps, config: { damping: 13, mass: 0.7 } });
  const cardSpring = spring({ frame: frame - 96, fps, config: { damping: 14, mass: 0.8 } });
  const brandSpring = spring({ frame: frame - 282, fps, config: { damping: 14 } });
  const fontSans = "'Segoe UI', Arial, sans-serif";

  return (
    <AbsoluteFill style={{ fontFamily: fontSans, color: "#fff" }}>
      <Background />
      <Audio src={staticFile("voice.mp3")} />
      <GeoFigure />

      <div style={{ position: "absolute", left: 96, top: 150, width: 770 }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 10, padding: "9px 18px", borderRadius: 999,
          background: "rgba(255,210,77,.16)", border: `1.5px solid ${GOLD}`,
          opacity: A2(frame, 6, 24, 0, 1), transform: `translateX(${A2(frame, 6, 24, -30, 0)}px)`,
        }}>
          <span style={{ width: 10, height: 10, borderRadius: 999, background: GOLD }} />
          <span style={{ color: GOLD, fontWeight: 800, fontSize: 22, letterSpacing: 1 }}>ÔN THI VÀO 10 · HÌNH HỌC</span>
        </div>

        <div style={{
          marginTop: 26, color: "#bcd6ff", fontWeight: 800, fontSize: 26, letterSpacing: 6,
          opacity: A2(frame, 12, 30, 0, 1),
        }}>BÀI HỌC HÔM NAY</div>

        <div style={{
          marginTop: 8, fontSize: 104, lineHeight: 1.02, fontWeight: 900, letterSpacing: -1,
          background: "linear-gradient(180deg,#fff6cf,#ffd24d 55%,#f0a200)",
          WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
          transform: `scale(${0.7 + 0.3 * titleSpring})`, transformOrigin: "left center",
          opacity: titleSpring, filter: "drop-shadow(0 6px 14px rgba(0,0,0,.4))",
        }}>TỨ GIÁC<br />NỘI TIẾP</div>

        <div style={{
          marginTop: 14, fontSize: 34, color: "#e8f1ff", fontWeight: 600,
          opacity: A2(frame, 46, 72, 0, 1), transform: `translateY(${A2(frame, 46, 72, 16, 0)}px)`,
        }}>Chứng minh 4 điểm cùng thuộc một đường tròn</div>

        <div style={{
          marginTop: 30, padding: "20px 24px", borderRadius: 16, width: 720,
          background: "rgba(255,255,255,.07)", border: "1px solid rgba(160,200,255,.28)",
          opacity: cardSpring, transform: `translateY(${(1 - cardSpring) * 24}px)`,
        }}>
          <div style={{ fontSize: 25, color: "#dce8ff", lineHeight: 1.45 }}>
            Cho <b style={{ color: "#fff" }}>△ABC</b> nhọn (AB&lt;AC) nội tiếp (O). Đường cao{" "}
            <b style={{ color: GOLD }}>BE</b>, <b style={{ color: GOLD }}>CF</b> cắt nhau tại <b style={{ color: "#ff9b9b" }}>H</b>.
          </div>
          {[
            { t: "a) Chứng minh BCEF nội tiếp", at: 132 },
            { t: "b) Chứng minh ∠AEF = ∠ABC", at: 152 },
          ].map((b, i) => (
            <div key={i} style={{
              marginTop: 12, display: "flex", alignItems: "center", gap: 12, fontSize: 24, fontWeight: 700,
              opacity: A2(frame, b.at, b.at + 24, 0, 1), transform: `translateX(${A2(frame, b.at, b.at + 24, -16, 0)}px)`,
            }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: BLUE, transform: "rotate(45deg)" }} />
              <span style={{ color: "#fff" }}>{b.t}</span>
            </div>
          ))}
        </div>

        <div style={{
          marginTop: 30, display: "flex", alignItems: "center", gap: 14,
          opacity: brandSpring, transform: `translateY(${(1 - brandSpring) * 18}px)`,
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: 999, background: "linear-gradient(135deg,#1e8bff,#0a3f86)",
            display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 22,
            border: `2px solid ${GOLD}`,
          }}>HL</div>
          <div>
            <div style={{ fontSize: 26, fontWeight: 900 }}>Thầy Hữu Long</div>
            <div style={{ fontSize: 18, color: "#bcd6ff" }}>Luyện thi Toán 9 vào 10 · học đến đâu, chắc đến đó</div>
          </div>
        </div>
      </div>

      <div style={{
        position: "absolute", right: 150, top: 905, fontSize: 30, fontWeight: 900, color: NAVY,
        background: GOLD, padding: "8px 18px", borderRadius: 12,
        opacity: A2(frame, 236, 268, 0, 1), transform: `scale(${0.8 + 0.2 * A2(frame, 236, 268, 0, 1)})`,
        boxShadow: "0 8px 24px rgba(0,0,0,.4)",
      }}>Tứ giác BCEF nội tiếp ✦</div>

      <AbsoluteFill style={{ boxShadow: "inset 0 0 240px rgba(0,0,0,.55)", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};
