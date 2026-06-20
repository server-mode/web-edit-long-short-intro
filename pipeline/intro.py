"""
intro.py  <video> <image|none> <work_dir> <output_dir> <config_json> <remotion_dir> <job_id>

Turns a raw talking-head lesson clip into a TikTok-style INTRO video in the
studied style (jump-cuts, word captions, red/gold keyword pops, a "đề bài"
problem scene, glitch open, SFX), rendered by the parameterised Remotion
composition `IntroEdit`.

Phases (written to <work_dir>/status.json for the web backend to poll):
  transcribe -> cut -> render -> done
"""
import os, sys, json, subprocess, shutil, re, base64, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import enable_torch_cuda_dlls, write_status, mmss


def ffprobe_video(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=r_frame_rate:format=duration",
         "-of", "default=noprint_wrappers=1:nokey=0", path],
        capture_output=True, text=True,
    ).stdout
    fps, dur = 30.0, 0.0
    for line in out.splitlines():
        if line.startswith("r_frame_rate="):
            v = line.split("=", 1)[1].strip()
            if "/" in v:
                a, b = v.split("/")
                fps = float(a) / float(b) if float(b) else 30.0
            elif v:
                fps = float(v)
        elif line.startswith("duration="):
            try:
                dur = float(line.split("=", 1)[1])
            except ValueError:
                pass
    return fps, dur


def detect_segments(wav, duration):
    """Keep-list of speech spans (source seconds) by inverting silencedetect."""
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", wav,
         "-af", "silencedetect=noise=-32dB:d=0.35", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    log = proc.stderr
    sil = []
    cur = None
    for m in re.finditer(r"silence_(start|end):\s*([0-9.]+)", log):
        kind, val = m.group(1), float(m.group(2))
        if kind == "start":
            cur = val
        elif kind == "end" and cur is not None:
            sil.append((cur, val))
            cur = None
    if cur is not None:
        sil.append((cur, duration))

    # speech = complement of silence within [0, duration]
    spans = []
    t = 0.0
    for s, e in sil:
        if s - t > 0.05:
            spans.append([t, s])
        t = max(t, e)
    if duration - t > 0.05:
        spans.append([t, duration])
    if not spans:
        return [[0.0, duration]]

    # pad, clamp, merge near gaps, drop tiny
    PAD, MERGE, MIN = 0.12, 0.28, 0.5
    spans = [[max(0.0, s - PAD), min(duration, e + PAD)] for s, e in spans]
    merged = [spans[0]]
    for s, e in spans[1:]:
        if s - merged[-1][1] < MERGE:
            merged[-1][1] = e
        else:
            merged.append([s, e])
    out = [[round(s, 3), round(e, 3)] for s, e in merged if e - s >= MIN]
    return out or [[0.0, duration]]


def frac_to_src(frac, segs):
    """Map a 0..1 fraction of the KEPT content to a source-time inside a span."""
    frac = max(0.0, min(1.0, float(frac)))
    total = sum(e - s for s, e in segs)
    target = frac * total
    acc = 0.0
    for s, e in segs:
        if acc + (e - s) >= target:
            return round(s + (target - acc), 3)
        acc += e - s
    return segs[-1][1]


def transcribe_words(wav, lang="vi"):
    enable_torch_cuda_dlls()
    from faster_whisper import WhisperModel
    try:
        model = WhisperModel("large-v3", device="cuda", compute_type="float16")
    except Exception as e:
        print(f"GPU load failed ({e}); CPU/medium", file=sys.stderr)
        model = WhisperModel("medium", device="cpu", compute_type="int8")
    lang = None if (not lang or lang.lower() == "auto") else lang
    segs, _ = model.transcribe(wav, language=lang, vad_filter=True,
                               word_timestamps=True,
                               vad_parameters=dict(min_silence_duration_ms=250))
    words = []
    for s in segs:
        for w in (s.words or []):
            words.append({"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)})
    return words


def gen_icon(prompt, out_path, key, base):
    body = json.dumps({
        "model": "gpt-image-2", "prompt": prompt, "size": "1024x1024",
        "n": 1, "background": "transparent", "output_format": "png",
    }).encode()
    req = urllib.request.Request(base.rstrip("/") + "/images/generations", data=body,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        method="POST")
    with urllib.request.urlopen(req, timeout=300) as r:
        d = json.load(r)
    item = d["data"][0]
    raw = base64.b64decode(item["b64_json"]) if item.get("b64_json") else \
        urllib.request.urlopen(item["url"], timeout=120).read()
    with open(out_path, "wb") as f:
        f.write(raw)


def main():
    if len(sys.argv) < 8:
        print("usage: intro.py <video> <image|none> <work> <out> <config.json> <remotion> <job_id>",
              file=sys.stderr)
        sys.exit(2)
    video, image, work, out_dir, cfg_path, remotion, job_id = sys.argv[1:8]
    os.makedirs(work, exist_ok=True)
    os.makedirs(out_dir, exist_ok=True)
    cfg = json.load(open(cfg_path, encoding="utf-8")) if os.path.exists(cfg_path) else {}

    has_image = image and image.lower() != "none" and os.path.exists(image)

    # ---- 1. probe + transcribe -------------------------------------------------
    write_status(work, "transcribe", "Đọc thông tin video…", 2)
    src_fps, duration = ffprobe_video(video)
    wav = os.path.join(work, "intro16k.wav")
    subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                    "-i", video, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav],
                   check=True)
    write_status(work, "transcribe", "Bóc băng (Whisper GPU)…", 8)
    words = transcribe_words(wav, cfg.get("language", "vi"))
    json.dump(words, open(os.path.join(work, "words.json"), "w", encoding="utf-8"),
              ensure_ascii=False)
    write_status(work, "transcribe", f"Bóc băng xong — {len(words)} từ", 38)

    # ---- 2. jump-cut -----------------------------------------------------------
    write_status(work, "cut", "Phát hiện khoảng lặng & cắt cảnh…", 42)
    segs = detect_segments(wav, duration or (words[-1]["e"] if words else 10.0))
    kept = sum(e - s for s, e in segs)
    write_status(work, "cut", f"Giữ {len(segs)} đoạn ({kept:.1f}s)…", 50)

    # ---- 3. build props + assets ----------------------------------------------
    pub = os.path.join(remotion, "public", "jobs", job_id)
    if os.path.exists(pub):
        shutil.rmtree(pub, ignore_errors=True)
    os.makedirs(pub, exist_ok=True)
    shutil.copy(video, os.path.join(pub, "source.mp4"))
    video_src = f"jobs/{job_id}/source.mp4"

    problem_image = None
    if has_image:
        ext = os.path.splitext(image)[1].lower() or ".png"
        shutil.copy(image, os.path.join(pub, f"de{ext}"))
        problem_image = f"jobs/{job_id}/de{ext}"

    # optional AI icons for the problem scene
    icons = []
    key = os.environ.get("IMAGE_API_KEY", "").strip()
    base = os.environ.get("IMAGE_API_BASE", "https://api.shopaikey.com/v1").strip()
    prompts = cfg.get("iconPrompts") or []
    if cfg.get("genIcons") and key and prompts:
        write_status(work, "cut", "Tạo icon minh hoạ bằng AI…", 54)
        for i, pr in enumerate(prompts[:2]):
            dst = os.path.join(pub, f"icon{i}.png")
            try:
                gen_icon(pr, dst, key, base)
                icons.append(f"jobs/{job_id}/icon{i}.png")
            except Exception as e:
                print(f"icon gen failed: {e}", file=sys.stderr)

    # keyword placement (atFrac -> source time)
    keywords = []
    for k in (cfg.get("keywords") or []):
        if not (k.get("text") or "").strip():
            continue
        at = frac_to_src(k.get("atFrac", 0.5), segs)
        keywords.append({"text": k["text"], "hot": k.get("hot") or "",
                         "at": at, "dur": float(k.get("dur", 1.6)),
                         "rot": float(k.get("rot", 0))})

    problem_at = frac_to_src(cfg.get("problemAtFrac", 0.12), segs) if problem_image else 0
    twist_at = frac_to_src(cfg["twistFrac"], segs) if cfg.get("twistFrac") is not None else None

    props = {
        "videoSrc": video_src,
        "srcFps": src_fps,
        "segs": segs,
        "words": words,
        "problemImage": problem_image,
        "problemAt": problem_at,
        "problemDur": float(cfg.get("problemDur", 2.8)),
        "title": cfg.get("title") or None,
        "subtitle": cfg.get("subtitle") or None,
        "icons": icons,
        "keywords": keywords,
        "twistAt": twist_at,
        "cta": cfg.get("cta") or None,
        "accent": cfg.get("accent") or "#e8401c",
        "gold": cfg.get("gold") or "#ffc83d",
        "glitch": cfg.get("glitch", True),
        "sfx": cfg.get("sfx", True),
        "captions": cfg.get("captions", True),
    }
    props_path = os.path.join(work, "props.json")
    json.dump(props, open(props_path, "w", encoding="utf-8"), ensure_ascii=False)
    # Remotion needs an absolute path with forward slashes for --props on Windows.
    props_arg = os.path.abspath(props_path).replace("\\", "/")
    out_mp4 = os.path.abspath(os.path.join(out_dir, "intro.mp4")).replace("\\", "/")

    # ---- 4. render -------------------------------------------------------------
    write_status(work, "render", "Khởi động Remotion…", 60)
    npx = "npx.cmd" if os.name == "nt" else "npx"
    cmd = [npx, "remotion", "render", "IntroEdit", out_mp4,
           f"--props={props_arg}", "--log=info", "--concurrency=2"]
    proc = subprocess.Popen(cmd, cwd=remotion, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, bufsize=1)
    last = 0
    for line in proc.stdout:
        line = line.rstrip()
        if line:
            print(line, flush=True)
        m = re.search(r"Rendered\s+(\d+)\s*/\s*(\d+)", line)
        if m:
            done, tot = int(m.group(1)), int(m.group(2))
            if tot:
                pct = 60 + 36 * (done / tot)
                if pct - last >= 1:
                    last = pct
                    write_status(work, "render", f"Kết xuất khung hình {done}/{tot}…", pct)
        elif "Encoding" in line or "Stitching" in line or "Muxing" in line:
            write_status(work, "render", "Ghép & mã hoá video…", 97)
    code = proc.wait()
    if code != 0 or not os.path.exists(out_mp4):
        write_status(work, "error", f"Remotion lỗi (mã {code})", last or 60)
        shutil.rmtree(pub, ignore_errors=True)
        sys.exit(1)

    # ---- 5. poster + manifest --------------------------------------------------
    write_status(work, "render", "Tạo ảnh đại diện…", 98)
    poster = "intro.jpg"
    subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                    "-ss", "1.4", "-i", out_mp4, "-frames:v", "1",
                    "-vf", "scale=-2:720", os.path.join(out_dir, poster)], check=False)

    final_fps, final_dur = ffprobe_video(out_mp4)
    title = cfg.get("displayTitle") or cfg.get("title") or "Video intro"
    manifest = {"kind": "intro", "clips": [{
        "name": "intro", "title": title, "file": "intro.mp4", "poster": poster,
        "start": 0, "end": round(final_dur, 2), "duration": round(final_dur, 2),
        "duration_mmss": mmss(final_dur),
    }]}
    json.dump(manifest, open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)

    # keep job.json's kind = intro (route writes the base; ensure kind present)
    jp = os.path.join(out_dir, "job.json")
    try:
        j = json.load(open(jp, encoding="utf-8")) if os.path.exists(jp) else {}
    except Exception:
        j = {}
    j["kind"] = "intro"
    json.dump(j, open(jp, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    # clean the big per-job public assets (Remotion already bundled them)
    shutil.rmtree(pub, ignore_errors=True)
    write_status(work, "done", f"Hoàn tất intro ({mmss(final_dur)})", 100)
    print(f"INTRO_DONE file={out_mp4} dur={final_dur:.1f}s", flush=True)


if __name__ == "__main__":
    main()
