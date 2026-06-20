"use client";

import React, { useEffect, useRef, useState } from "react";
import { IconX, IconPlayCircle, IconFilm } from "./Icons";
import { mmss } from "@/lib/format";
import type { Clip } from "@/lib/types";

type Drag = null | "in" | "out" | "body";

export default function TimelineModal({
  jobId,
  clip,
  initIn,
  initOut,
  onApply,
  onExport,
  onClose,
}: {
  jobId: string;
  clip: Clip;
  initIn: number;
  initOut: number;
  onApply: (start: number, end: number) => void;
  onExport: (start: number, end: number) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [dur, setDur] = useState(0);
  const [inT, setInT] = useState(initIn);
  const [outT, setOutT] = useState(Math.max(initOut, initIn + 1));
  const [cursor, setCursor] = useState(initIn);
  const [playing, setPlaying] = useState(false);
  const drag = useRef<Drag>(null);
  const dragStart = useRef({ x: 0, in: 0, out: 0 });

  const src = `/api/source/${jobId}`;

  // Get duration from the backend (ffprobe) so the track positions correctly even
  // before the (possibly non-faststart) video element reports metadata.
  useEffect(() => {
    let alive = true;
    fetch(`/api/source/${jobId}?info=1`)
      .then((r) => r.json())
      .then((j) => { if (alive && j.duration > 0) setDur((d) => d || j.duration); })
      .catch(() => {});
    return () => { alive = false; };
  }, [jobId]);

  const onMeta = () => {
    const d = videoRef.current?.duration || 0;
    if (d > 0) {
      setDur(d);
      if (outT > d) setOutT(d);
    }
    if (videoRef.current) videoRef.current.currentTime = inT;
  };

  // playback loop within [in,out]
  const onTime = () => {
    const v = videoRef.current;
    if (!v) return;
    setCursor(v.currentTime);
    if (playing && (v.currentTime >= outT || v.currentTime < inT - 0.05)) {
      v.currentTime = inT;
    }
  };
  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (playing) { v.pause(); setPlaying(false); }
    else { if (v.currentTime < inT || v.currentTime >= outT) v.currentTime = inT; v.play(); setPlaying(true); }
  };

  const pxToTime = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(dur, ((clientX - r.left) / r.width) * dur));
  };

  const startDrag = (kind: Drag, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    drag.current = kind;
    dragStart.current = { x: e.clientX, in: inT, out: outT };
    if (videoRef.current && playing) { videoRef.current.pause(); setPlaying(false); }
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!drag.current || !dur) return;
      const MIN = 1;
      if (drag.current === "in") {
        const t = Math.min(pxToTime(e.clientX), outT - MIN);
        setInT(Math.max(0, t));
        if (videoRef.current) { videoRef.current.currentTime = Math.max(0, t); setCursor(Math.max(0, t)); }
      } else if (drag.current === "out") {
        const t = Math.max(pxToTime(e.clientX), inT + MIN);
        setOutT(Math.min(dur, t));
        if (videoRef.current) { videoRef.current.currentTime = Math.min(dur, t); setCursor(Math.min(dur, t)); }
      } else if (drag.current === "body") {
        const r = trackRef.current!.getBoundingClientRect();
        const dt = ((e.clientX - dragStart.current.x) / r.width) * dur;
        const len = dragStart.current.out - dragStart.current.in;
        let ns = dragStart.current.in + dt;
        ns = Math.max(0, Math.min(dur - len, ns));
        setInT(ns); setOutT(ns + len);
      }
    };
    const up = () => { drag.current = null; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [dur, inT, outT]);

  const seekClick = (e: React.MouseEvent) => {
    if (drag.current) return;
    const t = pxToTime(e.clientX);
    if (videoRef.current) videoRef.current.currentTime = t;
    setCursor(t);
  };

  const pct = (t: number) => (dur ? (t / dur) * 100 : 0);
  const ticks = dur ? Array.from({ length: 11 }, (_, i) => (dur * i) / 10) : [];

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal tl-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mh">
          <b><IconFilm size={16} style={{ verticalAlign: -3, marginRight: 6 }} /> Chỉnh timeline — {clip.title}</b>
          <button className="x" onClick={onClose} aria-label="Đóng"><IconX size={18} /></button>
        </div>

        <div className="tl-preview">
          <video ref={videoRef} src={src} onLoadedMetadata={onMeta} onTimeUpdate={onTime} onEnded={() => setPlaying(false)} preload="metadata" />
          <button className="tl-play" onClick={togglePlay} title={playing ? "Tạm dừng" : "Phát đoạn đã chọn"}>
            <IconPlayCircle size={22} /> {playing ? "Dừng" : "Phát đoạn"}
          </button>
        </div>

        <div className="tl-readout">
          <span>Vào: <b>{mmss(inT)}</b></span>
          <span>Ra: <b>{mmss(outT)}</b></span>
          <span>Độ dài đoạn: <b>{mmss(outT - inT)}</b></span>
          <span className="muted">/ Video gốc {mmss(dur)}</span>
        </div>

        <div className="tl-track" ref={trackRef} onClick={seekClick}>
          {/* dimmed original film track */}
          <div className="tl-film" />
          <div className="tl-dim" />
          {/* bright floating selection (the highlight that will be in the video) */}
          <div className="tl-sel" style={{ left: `${pct(inT)}%`, width: `${pct(outT - inT)}%` }}
               onPointerDown={(e) => startDrag("body", e)}>
            <div className="tl-handle l" onPointerDown={(e) => startDrag("in", e)} />
            <div className="tl-sel-label">HIGHLIGHT</div>
            <div className="tl-handle r" onPointerDown={(e) => startDrag("out", e)} />
          </div>
          {/* playhead */}
          <div className="tl-playhead" style={{ left: `${pct(cursor)}%` }} />
          {/* ruler */}
          <div className="tl-ruler">
            {ticks.map((t, i) => (<span key={i} style={{ left: `${pct(t)}%` }}>{mmss(t)}</span>))}
          </div>
        </div>
        <p className="tl-hint">Kéo 2 đầu <b>khung sáng</b> để mở rộng / thu hẹp đoạn highlight; kéo giữa để dịch chuyển. Phần mờ là video gốc.</p>

        <div className="mf">
          <button className="btn" onClick={() => { onApply(inT, outT); onClose(); }}>Áp dụng chỉnh sửa</button>
          <button className="btn primary big" onClick={() => { onApply(inT, outT); onExport(inT, outT); }}>
            🎬 Xuất video
          </button>
        </div>
      </div>
    </div>
  );
}
