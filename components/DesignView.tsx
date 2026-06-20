"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { IconBrush, IconSave, IconPlayCircle, IconFilm } from "./Icons";

type Tpl = { name: string; label: string; desc: string; kind: string; content: string };

const SAMPLE: Record<string, string> = {
  TITLE: "Tứ giác nội tiếp BCEF",
  CAPTION: "Nắm chắc phương pháp, tự tin ăn điểm 9, 10 nhé!",
  DUR: "6",
  HEADER: "THẦY HỮU LONG • ÔN LUYỆN THI TOÁN 9 VÀO 10",
  BRAND: "THẦY HỮU LONG",
  SUBTITLE: "ĐẰNG SAU NHỮNG THỦ KHOA, Á KHOA CHUYÊN TOÁN",
};

function applySamples(html: string): string {
  return html.replace(/\{\{(\w+)\}\}/g, (_, k) => SAMPLE[k] ?? `{{${k}}}`);
}

export default function DesignView() {
  const [tpls, setTpls] = useState<Tpl[] | null>(null);
  const [active, setActive] = useState(0);
  const [code, setCode] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [srcDoc, setSrcDoc] = useState("");
  const [dur, setDur] = useState(6);
  const [t, setT] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const rafRef = useRef<number | null>(null);
  const debRef = useRef<any>(null);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => r.json())
      .then((j) => {
        setTpls(j.templates);
        if (j.templates?.[0]) {
          setCode(j.templates[0].content);
          setSrcDoc(applySamples(j.templates[0].content));
        }
      });
  }, []);

  const cur = tpls?.[active];
  const isScene = cur?.kind === "scene";

  const selectTab = (i: number) => {
    if (!tpls) return;
    stop();
    setActive(i);
    setCode(tpls[i].content);
    setSrcDoc(applySamples(tpls[i].content));
    setDirty(false);
    setSavedMsg("");
    setT(0);
  };

  // debounce code -> preview
  const onCode = (v: string) => {
    setCode(v);
    setDirty(true);
    clearTimeout(debRef.current);
    debRef.current = setTimeout(() => setSrcDoc(applySamples(v)), 500);
  };

  const onIframeLoad = () => {
    try {
      const w = iframeRef.current?.contentWindow as any;
      const d = typeof w?.DURATION === "number" ? w.DURATION : 6;
      setDur(d);
      if (typeof w?.seek === "function") {
        // show a representative frame immediately (not the empty t=0 fade-in)
        const tt = rafRef.current ? t : Math.min(d * 0.7, d - 0.2);
        setT(tt);
        w.seek(tt);
      }
    } catch {}
  };

  const seek = (tt: number) => {
    setT(tt);
    try {
      (iframeRef.current?.contentWindow as any)?.seek?.(tt);
    } catch {}
  };

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const play = () => {
    stop();
    const start = performance.now();
    const loop = (now: number) => {
      const tt = (now - start) / 1000;
      if (tt >= dur) {
        seek(dur);
        rafRef.current = null;
        return;
      }
      seek(tt);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => () => stop(), [stop]);

  const save = async () => {
    if (!cur) return;
    setSaving(true);
    setSavedMsg("");
    try {
      const r = await fetch(`/api/templates/${cur.name}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: code }),
      });
      if (r.ok) {
        setDirty(false);
        setSavedMsg("Đã lưu ✓ — áp dụng cho các video tạo sau");
        setTpls((p) => p?.map((x, i) => (i === active ? { ...x, content: code } : x)) ?? p);
      } else {
        setSavedMsg("Lưu lỗi");
      }
    } catch {
      setSavedMsg("Lưu lỗi");
    }
    setSaving(false);
  };

  const reset = () => {
    if (!cur) return;
    setCode(cur.content);
    setSrcDoc(applySamples(cur.content));
    setDirty(false);
  };

  return (
    <div>
      <h1 className="page-title">Thiết kế hiệu ứng</h1>
      <p className="page-sub">
        Chỉnh HTML/CSS cho các phần sẽ xuất hiện trong video (intro, khung video, outro) và xem trước
        trực tiếp. Mẫu này được dùng khi bật “Thêm hiệu ứng” lúc tạo video.
      </p>

      <div className="dz-tabs">
        {tpls?.map((tp, i) => (
          <button key={tp.name} className={`dz-tab${i === active ? " active" : ""}`} onClick={() => selectTab(i)}>
            {tp.kind === "frame" ? <IconFilm size={15} /> : <IconBrush size={15} />}
            <span>{tp.label}</span>
          </button>
        ))}
      </div>

      <div className="dz-grid">
        <div className="dz-editor card">
          <div className="card-h" style={{ justifyContent: "space-between" }}>
            <span><IconBrush size={15} style={{ verticalAlign: -2, marginRight: 6 }} /> Mã nguồn — {cur?.name}</span>
            <span style={{ display: "flex", gap: 8 }}>
              <button className="btn" onClick={reset} disabled={!dirty}>Hoàn tác</button>
              <button className="btn primary" onClick={save} disabled={!dirty || saving}>
                <IconSave size={15} /> {saving ? "Đang lưu…" : "Lưu"}
              </button>
            </span>
          </div>
          <p className="muted" style={{ margin: "0 0 8px" }}>{cur?.desc}</p>
          <textarea className="codearea" value={code} onChange={(e) => onCode(e.target.value)} spellCheck={false} />
          <div className="dz-hint">
            Biến động: <code>{"{{TITLE}}"}</code> <code>{"{{CAPTION}}"}</code> <code>{"{{HEADER}}"}</code>{" "}
            <code>{"{{BRAND}}"}</code> <code>{"{{SUBTITLE}}"}</code> <code>{"{{DUR}}"}</code> — sẽ được thay tự động theo nội dung clip.
            {savedMsg && <span className="saved"> · {savedMsg}</span>}
          </div>
        </div>

        <div className="dz-preview card">
          <div className="card-h">Xem trước {isScene ? "(bấm ▶ để chạy animation)" : "(khung video)"}</div>
          <div className="dz-stage">
            {cur?.kind === "frame" && (
              <div className="vidplaceholder">
                <IconFilm size={40} />
                <div>VIDEO ĐÃ CẮT GHÉP<br /><b>sẽ hiển thị ở đây</b></div>
              </div>
            )}
            <iframe
              ref={iframeRef}
              className="dz-iframe"
              srcDoc={srcDoc}
              onLoad={onIframeLoad}
              sandbox="allow-scripts allow-same-origin"
              title="preview"
            />
          </div>
          {isScene && (
            <div className="dz-controls">
              <button className="btn" onClick={play}><IconPlayCircle size={16} /> Chạy</button>
              <input
                type="range" min={0} max={dur} step={0.05} value={t}
                onChange={(e) => { stop(); seek(+e.target.value); }}
              />
              <span className="pct">{t.toFixed(1)}s / {dur}s</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
