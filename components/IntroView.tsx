"use client";

import React, { useEffect, useRef, useState } from "react";
import PhaseStepper from "./PhaseStepper";
import {
  IconImport,
  IconSparkle,
  IconFilm,
  IconX,
  IconPlus,
  IconTrash,
  IconDownload,
  IconPlayCircle,
} from "./Icons";

type Phase = "idle" | "transcribe" | "cut" | "render" | "done" | "error";
type Keyword = { id: string; text: string; hot: string; atFrac: number; dur: number };

const STEPS = [
  { key: "transcribe", label: "Bóc băng (Whisper)" },
  { key: "cut", label: "Cắt cảnh & dựng" },
  { key: "render", label: "Kết xuất hiệu ứng" },
  { key: "done", label: "Hoàn tất" },
];

const ACCENTS = ["#e8401c", "#d61f69", "#7c3aed", "#0f7b3f", "#0c5fb6", "#c2410c"];

const rid = () => "k" + Math.random().toString(36).slice(2, 8);

export default function IntroView() {
  // inputs
  const [video, setVideo] = useState<File | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [drag, setDrag] = useState<"v" | "i" | null>(null);

  // config
  const [displayTitle, setDisplayTitle] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [cta, setCta] = useState("📚 ÔN VỚI THẦY!");
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [problemAtFrac, setProblemAtFrac] = useState(0.12);
  const [problemDur, setProblemDur] = useState(2.8);
  const [twistOn, setTwistOn] = useState(false);
  const [twistFrac, setTwistFrac] = useState(0.7);
  const [glitch, setGlitch] = useState(true);
  const [sfx, setSfx] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [keywords, setKeywords] = useState<Keyword[]>([
    { id: rid(), text: "TRƯỢT", hot: "CẤP 3 😱", atFrac: 0.4, dur: 1.6 },
  ]);

  // run state
  const [phase, setPhase] = useState<Phase>("idle");
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState("");
  const [uploadPct, setUploadPct] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [poster, setPoster] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      esRef.current?.close();
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  useEffect(() => {
    logRef.current?.scrollTo(0, logRef.current.scrollHeight);
  }, [log]);

  const running = phase === "transcribe" || phase === "cut" || phase === "render";
  const pickImage = (f: File | null) => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImage(f);
    setImageUrl(f ? URL.createObjectURL(f) : "");
  };

  const onDrop = (which: "v" | "i") => (e: React.DragEvent) => {
    e.preventDefault();
    setDrag(null);
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (which === "v") setVideo(f);
    else pickImage(f);
  };

  const addKw = () =>
    setKeywords((k) => (k.length >= 6 ? k : [...k, { id: rid(), text: "", hot: "", atFrac: 0.6, dur: 1.5 }]));
  const delKw = (id: string) => setKeywords((k) => k.filter((x) => x.id !== id));
  const setKw = (id: string, patch: Partial<Keyword>) =>
    setKeywords((k) => k.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const reset = () => {
    esRef.current?.close();
    setPhase("idle");
    setPct(0);
    setUploadPct(0);
    setMsg("");
    setLog([]);
    setJobId(null);
    setResultUrl(null);
    setPoster(null);
    setErr(null);
  };

  const start = () => {
    if (!video || running) return;
    setPhase("transcribe");
    setErr(null);
    setLog([]);
    setPct(0);
    setMsg("Đang tải lên…");

    const config = {
      displayTitle: displayTitle || title || video.name,
      title,
      subtitle,
      cta,
      accent,
      problemAtFrac: image ? problemAtFrac : 0,
      problemDur,
      twistFrac: twistOn ? twistFrac : null,
      glitch,
      sfx,
      captions,
      keywords: keywords
        .filter((k) => k.text.trim())
        .map((k) => ({ text: k.text, hot: k.hot, atFrac: k.atFrac, dur: k.dur })),
    };

    const form = new FormData();
    form.append("file", video);
    if (image) form.append("image", image);
    form.append("config", JSON.stringify(config));

    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setUploadPct((e.loaded / e.total) * 100);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const res = JSON.parse(xhr.responseText);
        setJobId(res.jobId);
        setUploadPct(100);
        openStream(res.jobId);
      } else {
        let m = "Tải lên thất bại";
        try {
          m = JSON.parse(xhr.responseText).error || m;
        } catch {}
        setErr(m);
        setPhase("error");
      }
    };
    xhr.onerror = () => {
      setErr("Lỗi mạng khi tải lên");
      setPhase("error");
    };
    xhr.open("POST", "/api/intro");
    xhr.send(form);
  };

  const openStream = (id: string) => {
    const es = new EventSource(`/api/jobs/${id}/events`);
    esRef.current = es;
    es.onmessage = (e) => {
      let ev: any;
      try {
        ev = JSON.parse(e.data);
      } catch {
        return;
      }
      if (ev.kind === "usage") return;
      if (ev.phase) setPhase(ev.phase as Phase);
      if (typeof ev.percent === "number") setPct(ev.percent);
      if (ev.message) {
        setMsg(ev.message);
        const ts = new Date(ev.t || Date.now()).toLocaleTimeString();
        setLog((l) => [...l.slice(-200), `${ts}  ${ev.message}`]);
      }
      if (ev.kind === "error") {
        setErr(ev.message);
        setPhase("error");
      }
    };
    es.addEventListener("end", async () => {
      es.close();
      try {
        const r = await fetch(`/api/jobs/${id}`);
        const j = await r.json();
        if (j.clips?.length) {
          const c = j.clips[0];
          setResultUrl(`/api/output/${id}/${encodeURIComponent(c.file)}`);
          if (c.poster) setPoster(`/api/output/${id}/${encodeURIComponent(c.poster)}`);
          setPhase("done");
          setPct(100);
        } else if (j.error) {
          setErr(j.error);
          setPhase("error");
        }
      } catch (e) {
        setErr(String(e));
        setPhase("error");
      }
    });
  };

  return (
    <div>
      <h1 className="page-title">Tạo video intro</h1>
      <p className="page-sub">
        Dựng intro TikTok cho bài giảng theo phong cách jump-cut + caption + cảnh đề bài, bằng Remotion
        &amp; GSAP. Tải video gốc, thêm ảnh đề, tuỳ chỉnh rồi bấm tạo — video xong sẽ nằm trong mục
        “Video intro” ở Kho khoá học.
      </p>

      <div className="intro-grid">
        {/* ---------------- left: inputs + config ---------------- */}
        <div className="intro-col">
          {/* uploads */}
          <div className="card">
            <div className="card-h"><IconImport size={15} /> Nguồn</div>
            <div className="intro-drops">
              <label
                className={`idrop${drag === "v" ? " drag" : ""}${video ? " has" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setDrag("v"); }}
                onDragLeave={() => setDrag(null)}
                onDrop={onDrop("v")}
              >
                <input type="file" accept="video/*" hidden onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
                <IconFilm size={26} />
                <b>Video gốc</b>
                <span>{video ? video.name : "Kéo thả / bấm chọn (.mp4, .mov…)"}</span>
              </label>

              <label
                className={`idrop${drag === "i" ? " drag" : ""}${image ? " has" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setDrag("i"); }}
                onDragLeave={() => setDrag(null)}
                onDrop={onDrop("i")}
              >
                <input type="file" accept="image/*" hidden onChange={(e) => pickImage(e.target.files?.[0] ?? null)} />
                {imageUrl ? <img src={imageUrl} alt="đề" className="ithumb" /> : <IconSparkle size={26} />}
                <b>Ảnh đề bài <span className="opt">(tuỳ chọn)</span></b>
                <span>{image ? image.name : "Hiện trong cảnh “đề bài”"}</span>
              </label>
            </div>
          </div>

          {/* texts */}
          <div className="card">
            <div className="card-h"><IconSparkle size={15} /> Nội dung chữ</div>
            <div className="ifields">
              <div className="field">
                <span className="fl">Tên hiển thị trong kho</span>
                <input value={displayTitle} onChange={(e) => setDisplayTitle(e.target.value)} placeholder="VD: Bài 9 — Lãi suất" />
              </div>
              <div className="frow">
                <div className="field">
                  <span className="fl">Tiêu đề cảnh đề (dòng 1)</span>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="TOÁN THỰC TẾ" />
                </div>
                <div className="field">
                  <span className="fl">Dòng nhấn (dòng 2)</span>
                  <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="PHẦN TRĂM – LÃI SUẤT" />
                </div>
              </div>
              <div className="field">
                <span className="fl">Nút kêu gọi (CTA) — để trống nếu không cần</span>
                <input value={cta} onChange={(e) => setCta(e.target.value)} placeholder="📚 ÔN VỚI THẦY!" />
              </div>
              <div className="field">
                <span className="fl">Màu nhấn</span>
                <div className="swatches">
                  {ACCENTS.map((c) => (
                    <button
                      key={c}
                      className={`swatch${accent === c ? " on" : ""}`}
                      style={{ background: c }}
                      onClick={() => setAccent(c)}
                      title={c}
                    />
                  ))}
                  <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="cpick" />
                </div>
              </div>
            </div>
          </div>

          {/* keywords */}
          <div className="card">
            <div className="card-h" style={{ justifyContent: "space-between" }}>
              <span><IconSparkle size={15} /> Chữ nhấn (keyword pop)</span>
              <button className="btn" onClick={addKw} disabled={keywords.length >= 6}>
                <IconPlus size={14} /> Thêm
              </button>
            </div>
            {keywords.length === 0 && <p className="muted">Chưa có. Bấm “Thêm” để chèn các hộp chữ đỏ/vàng bật lên.</p>}
            <div className="kw-list">
              {keywords.map((k) => (
                <div className="kw-row" key={k.id}>
                  <input className="kw-t" value={k.text} onChange={(e) => setKw(k.id, { text: e.target.value })} placeholder="Chữ chính (trắng)" />
                  <input className="kw-h" value={k.hot} onChange={(e) => setKw(k.id, { hot: e.target.value })} placeholder="Chữ nhấn (vàng)" />
                  <label className="kw-pos" title="Vị trí trong video">
                    <input type="range" min={0} max={1} step={0.02} value={k.atFrac} onChange={(e) => setKw(k.id, { atFrac: +e.target.value })} />
                    <span>{Math.round(k.atFrac * 100)}%</span>
                  </label>
                  <button className="iconbtn sm" onClick={() => delKw(k.id)} title="Xoá"><IconTrash size={14} /></button>
                </div>
              ))}
            </div>
          </div>

          {/* timing & toggles */}
          <div className="card">
            <div className="card-h"><IconPlayCircle size={15} /> Cảnh &amp; hiệu ứng</div>
            <div className="ifields">
              {image && (
                <>
                  <label className="srow">
                    <span className="fl">Thời điểm hiện đề bài</span>
                    <input type="range" min={0} max={1} step={0.02} value={problemAtFrac} onChange={(e) => setProblemAtFrac(+e.target.value)} />
                    <span className="sv">{Math.round(problemAtFrac * 100)}%</span>
                  </label>
                  <label className="srow">
                    <span className="fl">Thời lượng cảnh đề</span>
                    <input type="range" min={1.5} max={5} step={0.1} value={problemDur} onChange={(e) => setProblemDur(+e.target.value)} />
                    <span className="sv">{problemDur.toFixed(1)}s</span>
                  </label>
                </>
              )}
              <label className="check"><input type="checkbox" checked={twistOn} onChange={(e) => setTwistOn(e.target.checked)} /> Điểm nhấn “twist” (zoom + tối viền)</label>
              {twistOn && (
                <label className="srow">
                  <span className="fl">Vị trí twist</span>
                  <input type="range" min={0} max={1} step={0.02} value={twistFrac} onChange={(e) => setTwistFrac(+e.target.value)} />
                  <span className="sv">{Math.round(twistFrac * 100)}%</span>
                </label>
              )}
              <div className="frow togs">
                <label className="check"><input type="checkbox" checked={glitch} onChange={(e) => setGlitch(e.target.checked)} /> Glitch mở màn</label>
                <label className="check"><input type="checkbox" checked={sfx} onChange={(e) => setSfx(e.target.checked)} /> Âm thanh hiệu ứng</label>
                <label className="check"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> Phụ đề tự động</label>
              </div>
            </div>
          </div>
        </div>

        {/* ---------------- right: action + progress + result ---------------- */}
        <div className="intro-col">
          <div className="card intro-action">
            {!running && phase !== "done" && (
              <>
                <button className="btn primary big" onClick={start} disabled={!video}>
                  <IconSparkle size={18} /> Tạo video intro
                </button>
                {!video && <p className="muted" style={{ marginTop: 10 }}>Hãy chọn video gốc trước.</p>}
                {err && <div className="banner-err">{err}</div>}
              </>
            )}

            {(running || phase === "done" || (phase === "error" && jobId)) && (
              <>
                <PhaseStepper phase={phase} finished={phase === "done"} error={phase === "error"} steps={STEPS} />
                {uploadPct < 100 && running && (
                  <div className="pbar-row"><span className="muted">Tải lên</span><span className="pct">{Math.round(uploadPct)}%</span></div>
                )}
                <div className={`pbar${running ? "" : " idle"}`} style={{ marginTop: 6 }}>
                  <div className="fill" style={{ width: `${phase === "done" ? 100 : Math.max(pct, uploadPct < 100 ? uploadPct * 0.4 : pct)}%` }} />
                </div>
                <div className="pbar-row"><span className="muted">{msg}</span><span className="pct">{Math.round(phase === "done" ? 100 : pct)}%</span></div>
                {err && <div className="banner-err">{err}</div>}
                {(phase === "done" || phase === "error") && (
                  <button className="btn" style={{ marginTop: 12 }} onClick={reset}>Tạo video khác</button>
                )}
              </>
            )}
          </div>

          {/* live preview / result */}
          <div className="card">
            <div className="card-h"><IconFilm size={15} /> {phase === "done" ? "Kết quả" : "Xem trước (9:16)"}</div>
            <div className="intro-stage">
              {resultUrl ? (
                <video src={resultUrl} controls autoPlay poster={poster ?? undefined} />
              ) : imageUrl && phase === "idle" ? (
                <div className="stage-ph">
                  <img src={imageUrl} alt="đề" />
                  <span>Ảnh đề sẽ xuất hiện trong cảnh “đề bài”</span>
                </div>
              ) : (
                <div className="stage-ph empty">
                  <IconSparkle size={40} />
                  <span>{running ? "Đang dựng video…" : "Video intro sẽ hiển thị ở đây"}</span>
                </div>
              )}
            </div>
            {resultUrl && (
              <div className="row" style={{ marginTop: 12 }}>
                <span className="muted">Đã lưu vào Kho khoá học → Video intro</span>
                <a className="btn primary" href={resultUrl} download="intro.mp4"><IconDownload size={16} /> Tải xuống</a>
              </div>
            )}
          </div>

          {log.length > 0 && (
            <div className="card">
              <div className="card-h">Nhật ký</div>
              <div className="log" ref={logRef}>
                {log.map((l, i) => (<div key={i} className="l-log"><span className="ts">{l.slice(0, 8)}</span>{l.slice(10)}</div>))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
