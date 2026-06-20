"use client";

import React, { useEffect, useState } from "react";
import ClipGrid from "./ClipGrid";
import ContextMenu, { type MenuItem } from "./ContextMenu";
import {
  IconLibrary,
  IconFolder,
  IconFilm,
  IconBack,
  IconCopy,
  IconMove,
  IconPaste,
  IconTrash,
  IconMore,
  IconSparkle,
} from "./Icons";
import { timeAgo } from "@/lib/format";
import type { Clip } from "@/lib/types";

type Job = { id: string; fileName: string; createdAt: number; kind?: string; clips: Clip[] };
type Ctx = { x: number; y: number; kind: "job" | "clip" | "bg"; job?: string; clip?: Clip };
type Clipboard = { mode: "copy" | "move"; job: string; file: string; title: string };
type Cat = "all" | "highlight" | "intro";

export default function LibraryView() {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [clip, setClip] = useState<Clipboard | null>(null);
  const [cat, setCat] = useState<Cat>("all");

  const load = async () => {
    try {
      const r = await fetch("/api/library");
      const j = await r.json();
      setJobs(j.jobs ?? []);
    } catch {
      setJobs([]);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const op = async (body: any) => {
    await fetch("/api/library/op", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    await load();
  };

  const deleteJob = async (id: string) => {
    if (!confirm(`Xoá toàn bộ job "${id}" và các clip bên trong?`)) return;
    await op({ action: "delete", src: { job: id } });
    if (openId === id) setOpenId(null);
  };
  const deleteClip = async (job: string, c: Clip) => {
    if (!confirm(`Xoá clip "${c.title}"?`)) return;
    await op({ action: "delete", src: { job, file: c.file } });
  };
  const doPaste = async (targetJob: string) => {
    if (!clip) return;
    await op({ action: clip.mode, src: { job: clip.job, file: clip.file }, dst: { job: targetJob } });
    if (clip.mode === "move") setClip(null);
  };

  const open = jobs?.find((j) => j.id === openId) || null;
  const isIntro = (j: Job) => j.kind === "intro";
  const counts = {
    all: jobs?.length ?? 0,
    highlight: (jobs ?? []).filter((j) => !isIntro(j)).length,
    intro: (jobs ?? []).filter(isIntro).length,
  };
  const shown = (jobs ?? []).filter((j) =>
    cat === "all" ? true : cat === "intro" ? isIntro(j) : !isIntro(j),
  );

  const menuItems = (): MenuItem[] => {
    if (!ctx) return [];
    if (ctx.kind === "clip" && ctx.job && ctx.clip) {
      const j = ctx.job,
        c = ctx.clip;
      return [
        { label: "Copy", icon: <IconCopy size={15} />, onClick: () => setClip({ mode: "copy", job: j, file: c.file, title: c.title }) },
        { label: "Move (Cut)", icon: <IconMove size={15} />, onClick: () => setClip({ mode: "move", job: j, file: c.file, title: c.title }) },
        { label: clip ? `Paste "${clip.title}"` : "Paste", icon: <IconPaste size={15} />, disabled: !clip, onClick: () => doPaste(j) },
        { separator: true, label: "" },
        { label: "Delete", icon: <IconTrash size={15} />, danger: true, onClick: () => deleteClip(j, c) },
        { label: "More… (sắp có)", icon: <IconMore size={15} />, disabled: true },
      ];
    }
    if (ctx.kind === "job" && ctx.job) {
      const j = ctx.job;
      return [
        { label: "Mở", icon: <IconFolder size={15} />, onClick: () => setOpenId(j) },
        { label: clip ? `Paste "${clip.title}"` : "Paste", icon: <IconPaste size={15} />, disabled: !clip, onClick: () => doPaste(j) },
        { label: "Copy (sắp có)", icon: <IconCopy size={15} />, disabled: true },
        { label: "Move (sắp có)", icon: <IconMove size={15} />, disabled: true },
        { separator: true, label: "" },
        { label: "Delete", icon: <IconTrash size={15} />, danger: true, onClick: () => deleteJob(j) },
        { label: "More… (sắp có)", icon: <IconMore size={15} />, disabled: true },
      ];
    }
    // background inside an open folder
    return [
      { label: clip ? `Paste "${clip.title}"` : "Paste", icon: <IconPaste size={15} />, disabled: !clip || !openId, onClick: () => openId && doPaste(openId) },
      { label: "More… (sắp có)", icon: <IconMore size={15} />, disabled: true },
    ];
  };

  return (
    <div>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div>
          <h1 className="page-title">Kho khoá học</h1>
          <p className="page-sub">
            {open
              ? "Các video trong thư mục. Bấm để xem; chuột phải để Copy/Move/Delete."
              : "Highlight bài giảng và video intro đã dựng xong. Bấm để mở; chuột phải để thao tác."}
          </p>
        </div>
      </div>

      {!open && (
        <div className="lib-cats">
          {([
            ["all", "Tất cả", counts.all],
            ["highlight", "Highlight", counts.highlight],
            ["intro", "Video intro", counts.intro],
          ] as [Cat, string, number][]).map(([k, label, n]) => (
            <button
              key={k}
              className={`lib-cat${cat === k ? " active" : ""}`}
              onClick={() => setCat(k)}
            >
              {k === "intro" ? <IconSparkle size={15} /> : k === "highlight" ? <IconFilm size={15} /> : <IconLibrary size={15} />}
              <span>{label}</span>
              <span className="n">{n}</span>
            </button>
          ))}
        </div>
      )}

      {clip && (
        <div className="clipboard-bar">
          📋 Đang {clip.mode === "copy" ? "copy" : "di chuyển"}: <b>{clip.title}</b> — chuột phải vào thư mục/clip rồi chọn <b>Paste</b>.
          <button className="iconbtn" onClick={() => setClip(null)} title="Bỏ">
            ✕
          </button>
        </div>
      )}

      {/* breadcrumb */}
      {open && (
        <div className="crumbs">
          <button className="btn" onClick={() => setOpenId(null)}>
            <IconBack size={16} /> Kho video
          </button>
          <span className="sep">/</span>
          <span className="cur">
            <IconFolder size={16} /> {open.id}
          </span>
          <span className="muted" style={{ marginLeft: 8 }}>
            ({open.clips.length} clip · {open.fileName})
          </span>
        </div>
      )}

      {jobs === null && <p className="muted">Đang tải…</p>}

      {/* folder grid */}
      {!open && jobs !== null && shown.length === 0 && (
        <div className="card empty">
          {cat === "intro" ? <IconSparkle size={40} className="ic" /> : <IconLibrary size={40} className="ic" />}
          <div>
            {cat === "intro"
              ? "Chưa có video intro nào. Sang trang “Tạo video intro” để dựng."
              : "Chưa có video nào được xuất."}
          </div>
        </div>
      )}

      {!open && jobs !== null && shown.length > 0 && (
        <div className="foldergrid">
          {shown.map((j) => (
            <div
              key={j.id}
              className={`folder${isIntro(j) ? " intro" : ""}`}
              onClick={() => setOpenId(j.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                setCtx({ x: e.clientX, y: e.clientY, kind: "job", job: j.id });
              }}
              title={j.fileName}
            >
              <div className="ficon">
                {isIntro(j) ? <IconSparkle size={48} /> : <IconFolder size={52} />}
                <span className="fcount">{j.clips.length}</span>
              </div>
              <div className="fname">{isIntro(j) ? j.fileName : j.id}</div>
              <div className="fsub">
                {isIntro(j) ? "Video intro" : j.fileName} · {timeAgo(j.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* open folder: clips */}
      {open && (
        <div
          className="card"
          onContextMenu={(e) => {
            if ((e.target as HTMLElement).closest(".fileitem")) return;
            e.preventDefault();
            setCtx({ x: e.clientX, y: e.clientY, kind: "bg" });
          }}
        >
          {open.clips.length === 0 ? (
            <div className="empty">
              <IconFilm size={36} className="ic" /> <div>Thư mục trống.</div>
            </div>
          ) : (
            <ClipGrid
              jobId={open.id}
              clips={open.clips}
              onClipContext={(e, c) => {
                e.preventDefault();
                setCtx({ x: e.clientX, y: e.clientY, kind: "clip", job: open.id, clip: c });
              }}
            />
          )}
        </div>
      )}

      {ctx && <ContextMenu x={ctx.x} y={ctx.y} items={menuItems()} onClose={() => setCtx(null)} />}
    </div>
  );
}
