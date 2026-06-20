"use client";

import React, { useEffect, useRef, useState } from "react";
import { useJobs } from "@/lib/JobsContext";
import JobDetail from "./JobDetail";
import SettingsModal from "./SettingsModal";
import { IconImport, IconSettings, IconTrash, IconCheck, IconX } from "./Icons";
import { LANGUAGES, type ClientJob } from "@/lib/types";

function StatusBadge({ job }: { job: ClientJob }) {
  if (job.stage === "queued") return <span className="st queued">Hàng đợi</span>;
  if (job.stage === "uploading") return <span className="st up">{job.uploadPct.toFixed(0)}%</span>;
  if (job.stage === "processing") return <span className="st run">{Math.round(job.percent)}%</span>;
  if (job.stage === "done") return <span className="st ok">✓ {job.clips.length}</span>;
  return <span className="st err">Lỗi</span>;
}

export default function EditView() {
  const { jobs, settings, setSettings, enqueueFiles, removeJob, system } = useJobs();
  const [drag, setDrag] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (jobs.length === 0) {
      if (selected) setSelected(null);
      return;
    }
    if (!selected || !jobs.find((j) => j.localId === selected)) {
      setSelected(jobs[jobs.length - 1].localId);
    }
  }, [jobs, selected]);

  const add = (files: FileList | null) => {
    if (files && files.length) enqueueFiles(Array.from(files));
  };

  const sel = jobs.find((j) => j.localId === selected) || null;
  const langLabel = LANGUAGES.find((l) => l.value === settings.language)?.label ?? settings.language;

  return (
    <div className="edit-layout">
      {/* dedicated drafts column (always visible) */}
      <aside className="drafts-col">
        <div className="drafts-col-h">
          Bản nháp &amp; hàng đợi <span className="cnt">{jobs.length}</span>
        </div>
        <div className="drafts-col-list">
          {jobs.length === 0 && (
            <div className="drafts-empty">
              Chưa có bản nháp.<br />Thả video sang bên phải để bắt đầu.
            </div>
          )}
          {jobs.map((j) => (
            <div
              key={j.localId}
              className={`draft${selected === j.localId ? " sel" : ""}`}
              onClick={() => setSelected(j.localId)}
            >
              <span className={`sdot ${j.stage}`}>
                {j.stage === "done" ? <IconCheck size={12} /> : j.stage === "error" ? <IconX size={11} /> : null}
              </span>
              <div className="dmeta">
                <div className="dname">{j.fileName}</div>
                <div className="dbar">
                  <div
                    className={`dfill${j.stage === "processing" || j.stage === "uploading" ? " anim" : ""}${j.stage === "error" ? " err" : ""}`}
                    style={{ width: `${j.stage === "done" ? 100 : j.stage === "uploading" ? j.uploadPct : j.percent}%` }}
                  />
                </div>
              </div>
              <StatusBadge job={j} />
              <button
                className="iconbtn sm"
                title="Xoá khỏi danh sách"
                onClick={(e) => { e.stopPropagation(); removeJob(j.localId); }}
              >
                <IconTrash size={14} />
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* main editing area */}
      <div className="edit-main">
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div>
            <h1 className="page-title">Nhập &amp; chỉnh sửa video</h1>
            <p className="page-sub">Kéo–thả một hoặc nhiều video. Claude Code tự bóc băng, chọn highlight và cắt clip.</p>
          </div>
          <button className="btn" onClick={() => setShowSettings(true)}>
            <IconSettings size={16} /> Cấu hình
          </button>
        </div>

        <div className="config-chips">
          <span className="chip">🌐 {langLabel}</span>
          <span className="chip">⏱ {settings.autoLength ? "Tự quyết định" : `${settings.clipMin}–${settings.clipMax} phút`}</span>
          <span className="chip">🎯 {settings.targetClips > 0 ? `${settings.targetClips} clip` : "Tự động"}</span>
          <span className="chip">{settings.srt ? "📝 .srt: bật" : "📝 .srt: tắt"}</span>
          <span className="chip">{settings.effect ? `✨ Hiệu ứng: bật (${settings.voiceGender === "male" ? "giọng nam" : "giọng nữ"})` : "✂ Cắt ghép thường"}</span>
          {settings.timelineEdit && <span className="chip">🎞 Timeline edit</span>}
          <span className="chip">⚙ Hàng đợi: {settings.concurrency}</span>
        </div>

        <div
          className={`dropzone${drag ? " drag" : ""}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        >
          <IconImport size={40} className="dz-ic" />
          <h2>Thả video vào đây</h2>
          <p>hoặc bấm để chọn · có thể chọn nhiều file · mp4, mov, mkv, webm, avi…</p>
          <input ref={inputRef} type="file" accept="video/*" multiple hidden onChange={(e) => add(e.target.files)} />
        </div>

        {sel && <JobDetail job={sel} system={system} />}

        {showSettings && (
          <SettingsModal settings={settings} onSave={setSettings} onClose={() => setShowSettings(false)} />
        )}
      </div>
    </div>
  );
}
