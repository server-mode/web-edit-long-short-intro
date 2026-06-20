"use client";

import React, { useEffect, useRef } from "react";
import PhaseStepper from "./PhaseStepper";
import StatsPanel from "./StatsPanel";
import ClipGrid from "./ClipGrid";
import TimelineReview from "./TimelineReview";
import { IconFilm } from "./Icons";
import type { ClientJob, SystemStats } from "@/lib/types";

export default function JobDetail({ job, system }: { job: ClientJob; system: SystemStats | null }) {
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [job.events.length]);

  const finished = job.stage === "done" || job.stage === "error";

  if (job.stage === "uploading") {
    return (
      <div className="card">
        <div className="card-h">
          <IconFilm size={16} /> {job.fileName}
        </div>
        <div className="pbar">
          <div className="fill" style={{ width: `${job.uploadPct}%` }} />
        </div>
        <div className="pbar-row">
          <span className="muted">Đang tải lên máy chủ…</span>
          <span className="pct">{job.uploadPct.toFixed(0)}%</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="card">
        <div className="card-h">
          <IconFilm size={16} /> {job.fileName}{" "}
          <span className="muted" style={{ fontWeight: 400 }}>· {job.jobId ?? job.localId}</span>
        </div>
        <PhaseStepper phase={job.phase} finished={finished} error={job.stage === "error"} withEffect={job.config?.effect} />
        <div className={`pbar${finished ? " idle" : ""}`}>
          <div className="fill" style={{ width: `${job.stage === "done" ? 100 : job.percent}%` }} />
        </div>
        <div className="pbar-row">
          <span className="muted">{job.message}</span>
          <span className="pct">{job.stage === "done" ? 100 : Math.round(job.percent)}%</span>
        </div>
      </div>

      <StatsPanel
        usage={job.usage}
        system={system}
        startedAt={job.startedAt ?? null}
        finished={finished}
        finishedAt={job.finishedAt ?? null}
      />

      <div className="card">
        <div className="card-h">Nhật ký xử lý</div>
        <div className="log" ref={logRef}>
          {job.events
            .filter((e) => e.kind !== "usage")
            .map((e, i) => (
              <div key={i} className={`l-${e.kind}`}>
                <span className="ts">{new Date(e.t).toLocaleTimeString()}</span>
                {e.message}
              </div>
            ))}
        </div>
      </div>

      {job.stage === "error" && (
        <div className="card">
          <div className="banner-err">⚠ {job.error}</div>
        </div>
      )}

      {job.stage === "done" && job.clips.length > 0 && job.jobId && (
        job.config?.timelineEdit && !job.exported ? (
          <TimelineReview localId={job.localId} jobId={job.jobId} clips={job.clips} />
        ) : (
          <div className="card">
            <div className="card-h">
              <IconFilm size={16} /> {job.clips.length} {job.exported ? "video đã xuất" : "clip highlight"}
            </div>
            <ClipGrid jobId={job.jobId} clips={job.clips} />
          </div>
        )
      )}
    </>
  );
}
