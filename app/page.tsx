"use client";

import React, { useEffect, useState } from "react";
import EditView from "@/components/EditView";
import LibraryView from "@/components/LibraryView";
import DesignView from "@/components/DesignView";
import IntroView from "@/components/IntroView";
import { JobsProvider, useJobs } from "@/lib/JobsContext";
import { IconImport, IconLibrary, IconSun, IconMoon, IconSparkle, IconBrush, IconPlayCircle } from "@/components/Icons";

type View = "edit" | "design" | "intro" | "library";

export default function Home() {
  return (
    <JobsProvider>
      <Shell />
    </JobsProvider>
  );
}

function Shell() {
  const [view, setView] = useState<View>("edit");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const { activeCount } = useJobs();

  useEffect(() => {
    const t = (document.documentElement.dataset.theme as "light" | "dark") || "light";
    setTheme(t);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("hs-theme", next);
    } catch {}
  };

  return (
    <div className="app">
      {/* Title bar — evokes a native Windows app window */}
      <div className="titlebar">
        <span className="appicon">
          <IconSparkle size={16} />
        </span>
        <span className="apptitle">Highlight Studio</span>
        <span className="spacer" />
        <button className="theme-toggle" onClick={toggleTheme} title="Đổi giao diện sáng/tối">
          {theme === "dark" ? <IconSun size={15} /> : <IconMoon size={15} />}
          {theme === "dark" ? "Sáng" : "Tối"}
        </button>
        <div className="caption-btns" aria-hidden>
          <button title="Thu nhỏ">
            <svg width="10" height="10" viewBox="0 0 10 10">
              <rect x="0" y="4.5" width="10" height="1" fill="currentColor" />
            </svg>
          </button>
          <button title="Phóng to">
            <svg width="10" height="10" viewBox="0 0 10 10">
              <rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="currentColor" />
            </svg>
          </button>
          <button className="close" title="Đóng">
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M0 0l10 10M10 0L0 10" stroke="currentColor" strokeWidth="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Navigation rail */}
      <nav className="nav">
        <div className="brand">
          <span className="logo">
            <IconSparkle size={18} />
          </span>
          <span>
            <b>Highlight Studio</b>
            <small>do Claude Code biên tập</small>
          </span>
        </div>

        <button
          className={`nav-item${view === "edit" ? " active" : ""}`}
          onClick={() => setView("edit")}
        >
          <span className="ico">
            <IconImport size={18} />
          </span>
          <span>Nhập &amp; chỉnh sửa video</span>
          {activeCount > 0 && <span className="navbadge">{activeCount}</span>}
        </button>

        <button
          className={`nav-item${view === "design" ? " active" : ""}`}
          onClick={() => setView("design")}
        >
          <span className="ico">
            <IconBrush size={18} />
          </span>
          <span>Thiết kế hiệu ứng</span>
        </button>

        <button
          className={`nav-item${view === "intro" ? " active" : ""}`}
          onClick={() => setView("intro")}
        >
          <span className="ico">
            <IconPlayCircle size={18} />
          </span>
          <span>Tạo video intro</span>
        </button>

        <button
          className={`nav-item${view === "library" ? " active" : ""}`}
          onClick={() => setView("library")}
        >
          <span className="ico">
            <IconLibrary size={18} />
          </span>
          <span>Kho khoá học</span>
        </button>

        <div className="grow" />
        <div className="hint">
          Bộ não xử lý là Claude Code chạy headless: bóc băng (Whisper GPU), chọn highlight, cắt
          bằng ffmpeg. Xem TOOLS.md.
        </div>
      </nav>

      {/* Content */}
      <main className="main">
        {view === "edit" ? (
          <EditView />
        ) : view === "design" ? (
          <DesignView />
        ) : view === "intro" ? (
          <IntroView />
        ) : (
          <LibraryView />
        )}
      </main>
    </div>
  );
}
