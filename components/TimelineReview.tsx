"use client";

import React, { useState } from "react";
import { useJobs } from "@/lib/JobsContext";
import TimelineModal from "./TimelineModal";
import { IconFilm, IconPlay } from "./Icons";
import { mmss } from "@/lib/format";
import type { Clip } from "@/lib/types";

type Bound = { start: number; end: number };

export default function TimelineReview({
  localId,
  jobId,
  clips,
}: {
  localId: string;
  jobId: string;
  clips: Clip[];
}) {
  const { exportJob } = useJobs();
  const [bounds, setBounds] = useState<Record<string, Bound>>(() => {
    const b: Record<string, Bound> = {};
    for (const c of clips) b[c.name] = { start: c.start ?? 0, end: c.end ?? 0 };
    return b;
  });
  const [active, setActive] = useState<Clip | null>(null);

  const url = (f?: string | null) => (f ? `/api/output/${jobId}/${encodeURIComponent(f)}` : "");
  const toClips = () =>
    clips.map((c) => ({ name: c.name, title: c.title, start: bounds[c.name].start, end: bounds[c.name].end }));
  const exportAll = () => exportJob(localId, toClips());

  return (
    <div className="card">
      <div className="card-h" style={{ justifyContent: "space-between" }}>
        <span><IconFilm size={16} style={{ verticalAlign: -3, marginRight: 6 }} /> Xem lại & chỉnh timeline ({clips.length})</span>
        <button className="btn primary big" onClick={exportAll}>🎬 Xuất video</button>
      </div>
      <p className="muted" style={{ margin: "0 0 12px" }}>
        Bấm một clip để xem trước và chỉnh đoạn trên timeline. Khi ưng, bấm <b>Xuất video</b> để render bản cuối.
      </p>

      <div className="filegrid">
        {clips.map((c) => {
          const b = bounds[c.name];
          return (
            <div className="fileitem" key={c.name} onClick={() => setActive(c)} title={c.title}>
              <div className="thumb">
                {c.poster ? <img src={url(c.poster)} alt="" loading="lazy" /> : <IconFilm size={40} className="muted" />}
                <div className="play"><IconPlay size={34} /></div>
                <span className="badge">{mmss(b.end - b.start)}</span>
                <span className="badge tledit" title="Sửa timeline">✎</span>
              </div>
              <div className="nm">{c.title || c.file}</div>
              <div className="muted" style={{ fontSize: 11.5 }}>{mmss(b.start)} → {mmss(b.end)}</div>
            </div>
          );
        })}
      </div>

      {active && (
        <TimelineModal
          jobId={jobId}
          clip={active}
          initIn={bounds[active.name].start}
          initOut={bounds[active.name].end}
          onApply={(s, e) => setBounds((p) => ({ ...p, [active.name]: { start: s, end: e } }))}
          onExport={(s, e) => {
            const next = { ...bounds, [active.name]: { start: s, end: e } };
            setBounds(next);
            setActive(null);
            exportJob(localId, clips.map((c) => ({ name: c.name, title: c.title, start: next[c.name].start, end: next[c.name].end })));
          }}
          onClose={() => setActive(null)}
        />
      )}
    </div>
  );
}
