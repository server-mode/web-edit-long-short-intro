"""
effect.py <output_dir> <work_dir> [--voice V] [--header H] [--brand B] [--subtitle S]

Turns each cut clip listed in <output_dir>/manifest.json into a styled video
(intro typewriter + framed body + outro) with an AI Vietnamese voiceover, using the
editable HTML/CSS templates in templates/. Writes <name>_fx.mp4 per clip and adds an
"fx" field to the manifest. This is the automated version of the manual HTML/CSS edit.
"""
import os, sys, json, subprocess, asyncio, argparse, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import write_status, mmss

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TPL = os.path.join(ROOT, "templates")
RENDER = os.path.join(TPL, "render.js")
W, H, FPS = 1024, 768, 30
# video window inside the frame (must match templates/frame.html mask hole)
VX, VY, VW, VH = 32, 103, 960, 540


def sh(cmd):
    subprocess.run(cmd, check=True, cwd=ROOT)


def ffprobe_dur(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        capture_output=True, text=True, cwd=ROOT,
    )
    try:
        return float(out.stdout.strip())
    except Exception:
        return 0.0


def clean(s):
    return str(s).replace('"', "'").replace("<", "(").replace(">", ")").replace("&", "và")


def fill(tpl_name, repl, out_path):
    txt = open(os.path.join(TPL, tpl_name), encoding="utf-8").read()
    for k, v in repl.items():
        txt = txt.replace("{{" + k + "}}", str(v))
    open(out_path, "w", encoding="utf-8").write(txt)
    return out_path


async def _tts(text, out, voice, rate):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate).save(out)


def tts(text, out, voice, rate="+8%"):
    for attempt in range(4):
        try:
            asyncio.run(_tts(text, out, voice, rate))
            if ffprobe_dur(out) > 0.2:
                return
        except Exception as e:
            print("tts retry", attempt, e, file=sys.stderr)
    raise RuntimeError("TTS failed for: " + text[:40])


def frames_to_mp4(frames_dir, voice_mp3, dur, out_mp4):
    sh(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-framerate", str(FPS), "-i", os.path.join(frames_dir, "f_%04d.png"),
        "-i", voice_mp3,
        "-filter_complex", "[0:v]format=yuv420p[v];[1:a]aresample=44100,apad[a]",
        "-map", "[v]", "-map", "[a]", "-t", f"{dur:.3f}", "-r", str(FPS),
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2", out_mp4])


def render_body(clip_path, chrome_png, out_mp4):
    fc = (f"[0:v]scale={VW}:{VH},fps={FPS}[v];"
          f"color=black:{W}x{H}:r={FPS}[base];"
          f"[base][v]overlay={VX}:{VY}:shortest=1[b];"
          f"[1:v]scale={W}:{H}[ov];[b][ov]overlay=0:0,format=yuv420p[out]")
    sh(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", clip_path, "-i", chrome_png, "-filter_complex", fc,
        "-map", "[out]", "-map", "0:a", "-r", str(FPS),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2", out_mp4])


def assemble(intro, body, outro, intro_dur, body_dur, out_mp4):
    td = 0.5
    off1 = intro_dur - td
    off2 = intro_dur + body_dur - td - td
    fc = (f"[0:v][1:v]xfade=transition=slideup:duration={td}:offset={off1:.3f}[v01];"
          f"[v01][2:v]xfade=transition=fade:duration={td}:offset={off2:.3f}[v];"
          f"[0:a][1:a]acrossfade=d={td}:c1=tri:c2=tri[a01];"
          f"[a01][2:a]acrossfade=d={td}:c1=tri:c2=tri[a]")
    sh(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", intro, "-i", body, "-i", outro, "-filter_complex", fc,
        "-map", "[v]", "-map", "[a]", "-r", str(FPS),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2", out_mp4])


def short_title(t):
    t = str(t)
    for sep in ["–", " - ", ":", "—"]:
        if sep in t:
            t = t.split(sep)[0].strip()
            break
    return t


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("output_dir")
    ap.add_argument("work_dir")
    ap.add_argument("--voice", default="vi-VN-HoaiMyNeural")
    ap.add_argument("--header", default="THẦY HỮU LONG • ÔN LUYỆN THI TOÁN 9 VÀO 10")
    ap.add_argument("--brand", default="THẦY HỮU LONG")
    ap.add_argument("--subtitle", default="ĐẰNG SAU NHỮNG THỦ KHOA, Á KHOA CHUYÊN TOÁN")
    ap.add_argument("--caption", default="Nắm chắc phương pháp, tự tin ăn điểm 9, 10 nhé!")
    ap.add_argument("--cta", default="Đăng ký khoá học, nhắn tin Fanpage Toán Thầy Hữu Long nhé!")
    a = ap.parse_args()

    man_path = os.path.join(a.output_dir, "manifest.json")
    manifest = json.load(open(man_path, encoding="utf-8"))
    clips = manifest.get("clips", [])
    fxdir = os.path.join(a.work_dir, "fx")
    os.makedirs(fxdir, exist_ok=True)

    write_status(a.work_dir, "effect", "Tạo giọng đọc & dựng outro…", 80)
    # ----- outro rendered once (shared) -----
    outro_voice = os.path.join(fxdir, "outro.mp3")
    tts(a.cta, outro_voice, a.voice, "+6%")
    outro_dur = round(ffprobe_dur(outro_voice) + 0.5, 2)
    fill("outro.html", {"BRAND": clean(a.brand), "SUBTITLE": clean(a.subtitle), "DUR": outro_dur},
         os.path.join(fxdir, "outro.html"))
    of = os.path.join(fxdir, "of"); os.makedirs(of, exist_ok=True)
    sh(["node", RENDER, "frames", os.path.join(fxdir, "outro.html"), of, str(W), str(H), str(FPS), str(outro_dur)])
    outro_mp4 = os.path.join(fxdir, "outro.mp4")
    frames_to_mp4(of, outro_voice, outro_dur, outro_mp4)

    n = len(clips)
    for i, c in enumerate(clips):
        name = c["name"]
        title = short_title(c.get("title", name))
        base = 82 + 16 * i / max(1, n)
        write_status(a.work_dir, "effect", f"Dựng hiệu ứng clip {i+1}/{n}: {title}", base)

        cdir = os.path.join(fxdir, name); os.makedirs(cdir, exist_ok=True)
        # intro voice + frames
        intro_voice = os.path.join(cdir, "intro.mp3")
        tts(f"{title}. {a.caption}", intro_voice, a.voice, "+12%")
        intro_dur = round(ffprobe_dur(intro_voice) + 0.4, 2)
        fill("intro.html", {"TITLE": clean(title), "CAPTION": clean(a.caption), "DUR": intro_dur},
             os.path.join(cdir, "intro.html"))
        intf = os.path.join(cdir, "if"); os.makedirs(intf, exist_ok=True)
        sh(["node", RENDER, "frames", os.path.join(cdir, "intro.html"), intf, str(W), str(H), str(FPS), str(intro_dur)])
        intro_mp4 = os.path.join(cdir, "intro.mp4")
        frames_to_mp4(intf, intro_voice, intro_dur, intro_mp4)

        # frame chrome (per clip title)
        chrome_png = os.path.join(cdir, "chrome.png")
        fill("frame.html", {"HEADER": clean(a.header), "TITLE": clean(title)}, os.path.join(cdir, "frame.html"))
        sh(["node", RENDER, "shot", os.path.join(cdir, "frame.html"), chrome_png, str(W), str(H)])

        # body
        clip_path = os.path.join(a.output_dir, c["file"])
        body_mp4 = os.path.join(cdir, "body.mp4")
        render_body(clip_path, chrome_png, body_mp4)
        body_dur = ffprobe_dur(body_mp4)

        # assemble
        fx_name = name + "_fx.mp4"
        assemble(intro_mp4, body_mp4, outro_mp4, intro_dur, body_dur, os.path.join(a.output_dir, fx_name))
        c["fx"] = fx_name
        print(f"FX_DONE {i+1}/{n} {fx_name}", flush=True)

    json.dump(manifest, open(man_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    write_status(a.work_dir, "done", f"Hoàn tất hiệu ứng — {n} clip", 100)
    print(f"EFFECT_DONE clips={n}", flush=True)


if __name__ == "__main__":
    main()
