"use client";

import React, { useState } from "react";
import { IconPlay, IconDownload, IconFilm, IconX, IconCaption } from "./Icons";
import type { Clip } from "@/lib/types";

export default function ClipGrid({
  jobId,
  clips,
  onClipContext,
}: {
  jobId: string;
  clips: Clip[];
  onClipContext?: (e: React.MouseEvent, clip: Clip) => void;
}) {
  const [active, setActive] = useState<Clip | null>(null);
  const url = (f: string) => `/api/output/${jobId}/${encodeURIComponent(f)}`;
  const playOf = (c: Clip) => c.fx || c.file; // prefer the styled (effect) version

  return (
    <>
      <div className="filegrid">
        {clips.map((c) => (
          <div
            className="fileitem"
            key={c.name}
            onClick={() => setActive(c)}
            onContextMenu={onClipContext ? (e) => onClipContext(e, c) : undefined}
            title={c.title}
          >
            <div className="thumb">
              {c.poster ? (
                <img src={url(c.poster)} alt="" loading="lazy" />
              ) : (
                <IconFilm size={40} className="muted" />
              )}
              <div className="play">
                <IconPlay size={34} />
              </div>
              {c.duration_mmss && <span className="badge">{c.duration_mmss}</span>}
              {c.fx && <span className="badge fx" title="Có hiệu ứng (intro/outro/khung + giọng đọc)">✨</span>}
              {c.srt && <span className="badge cc" title="Có phụ đề .srt"><IconCaption size={13} /></span>}
            </div>
            <div className="nm">{c.title || c.file}</div>
            <a className="dl" href={url(playOf(c))} download={playOf(c)} onClick={(e) => e.stopPropagation()}>
              <IconDownload size={12} style={{ verticalAlign: -2, marginRight: 3 }} /> Tải {c.fx ? "(hiệu ứng)" : "xuống"}
            </a>
          </div>
        ))}
      </div>

      {active && (
        <div className="modal-bg" onClick={() => setActive(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="mh">
              <b>{active.title || active.file}</b>
              <button className="x" onClick={() => setActive(null)} aria-label="Đóng">
                <IconX size={18} />
              </button>
            </div>
            <video src={url(playOf(active))} controls autoPlay poster={active.poster ? url(active.poster) : undefined} />
            <div className="mf">
              <span className="muted">
                {active.file}
                {active.duration_mmss ? ` · ${active.duration_mmss}` : ""}
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                {active.srt && (
                  <a className="btn" href={url(active.srt)} download={active.srt}>
                    <IconCaption size={16} /> .srt
                  </a>
                )}
                {active.fx && (
                  <a className="btn" href={url(active.file)} download={active.file} title="Bản chưa hiệu ứng">
                    Bản gốc
                  </a>
                )}
                <a className="btn primary" href={url(playOf(active))} download={playOf(active)}>
                  <IconDownload size={16} /> Tải {active.fx ? "(hiệu ứng)" : "xuống"}
                </a>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
