"""
cut.py <video_path> <output_dir> <clips_json> <work_dir>

Reads a clips spec chosen by Claude Code and renders the highlight clips.

clips_json: a JSON list of objects:
  {
    "name":  "01_intro",            # file stem (sanitized); optional, auto-numbered
    "title": "Câu b – phân tích",   # human label for the manifest/UI
    "start": 370.5,                  # seconds (approximate; snapped to nearest silence)
    "end":   833.9,                  # seconds
    "drop":  [[1861.8, 1910.5]]      # optional inner spans to remove (ads/overlays)
  }

Each clip's start/end (and any drop boundaries) are snapped to the nearest sentence
gap (silence) found in transcript.json, then re-encoded with ffmpeg (frame-accurate).
Writes <output_dir>/manifest.json describing the rendered clips.
"""
import os, sys, json, re, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import write_status, mmss

WINDOW = 6.0      # snap search radius (s)
MIN_GAP = 0.35    # silence gap to consider a sentence boundary (s)
LEAD_IN = 0.25    # start a hair early so the first word isn't clipped


def load_gaps(work):
    try:
        data = json.load(open(os.path.join(work, "transcript.json"), encoding="utf-8"))
    except Exception:
        return [], []
    segs = data["segments"]
    starts = [s["start"] for s in segs]          # speech resumes
    ends = []                                     # speech pauses
    for i in range(len(segs) - 1):
        if segs[i + 1]["start"] - segs[i]["end"] >= MIN_GAP:
            ends.append(segs[i]["end"])
    # also allow snapping starts only to points that follow a real gap
    gap_starts = [segs[i + 1]["start"] for i in range(len(segs) - 1)
                  if segs[i + 1]["start"] - segs[i]["end"] >= MIN_GAP]
    gap_starts = [segs[0]["start"]] + gap_starts if segs else gap_starts
    return gap_starts, ends


def nearest(cands, t):
    cands = [c for c in cands if abs(c - t) <= WINDOW]
    return min(cands, key=lambda c: abs(c - t)) if cands else t


def sanitize(name, i):
    name = (name or f"clip{i:02d}").strip()
    name = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip("-")
    return name or f"clip{i:02d}"


def build_keep_intervals(start, end, drops, gap_starts, gap_ends, snap=True):
    if snap:
        s = max(0.0, nearest(gap_starts, start) - LEAD_IN)
        e = nearest(gap_ends, end)
    else:
        s = max(0.0, float(start) - 0.05)        # honour user's exact boundaries
        e = float(end)
    if e <= s:
        e = end
    keep = [(s, e)]
    for d in drops or []:
        ds = nearest(gap_ends, float(d[0])) if snap else float(d[0])      # cut out
        de = nearest(gap_starts, float(d[1])) if snap else float(d[1])    # resume
        nxt = []
        for (a, b) in keep:
            if de <= a or ds >= b:               # no overlap
                nxt.append((a, b))
            else:
                if a < ds:
                    nxt.append((a, min(ds, b)))
                if de < b:
                    nxt.append((max(de, a), b))
        keep = [(a, b) for (a, b) in nxt if b - a > 0.5]
    return keep


def _srt_ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = int(t % 60); ms = int(round((t - int(t)) * 1000))
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def make_srt(srt_path, keep, segs):
    """Build a .srt for a clip by re-timing transcript segments into the clip timeline."""
    lines = []
    idx = 0
    offset = 0.0
    for (a, b) in keep:
        for s in segs:
            cs, ce = max(s["start"], a), min(s["end"], b)
            if ce <= cs:
                continue
            os_ = offset + (cs - a)
            oe_ = offset + (ce - a)
            idx += 1
            lines.append(f"{idx}\n{_srt_ts(os_)} --> {_srt_ts(oe_)}\n{s['text'].strip()}\n")
        offset += (b - a)
    if not lines:
        return None
    with open(srt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    return os.path.basename(srt_path)


def make_poster(video, poster_path, keep):
    """Grab a representative frame (~25% into the first kept span) as a thumbnail."""
    a, b = keep[0]
    t = a + min((b - a) * 0.25, 20.0)
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
             "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1",
             "-vf", "scale=640:-1", poster_path],
            check=True,
        )
        return os.path.basename(poster_path)
    except Exception:
        return None


def render(video, out_path, keep):
    common_v = ["-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p"]
    common_a = ["-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart"]
    if len(keep) == 1:
        a, b = keep[0]
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
               "-ss", f"{a:.3f}", "-i", video, "-t", f"{b - a:.3f}",
               *common_v, *common_a, out_path]
    else:
        parts, labels = [], []
        for i, (a, b) in enumerate(keep):
            parts.append(f"[0:v]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS[v{i}];")
            parts.append(f"[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[a{i}];")
            labels.append(f"[v{i}][a{i}]")
        fc = "".join(parts) + "".join(labels) + f"concat=n={len(keep)}:v=1:a=1[v][a]"
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", video,
               "-filter_complex", fc, "-map", "[v]", "-map", "[a]",
               *common_v, *common_a, out_path]
    subprocess.run(cmd, check=True)


def main():
    if len(sys.argv) < 5:
        print("usage: cut.py <video> <output_dir> <clips_json> <work_dir>", file=sys.stderr)
        sys.exit(2)
    video, out_dir, clips_json, work = sys.argv[1:5]
    want_srt = "--srt" in sys.argv[5:]
    want_nosnap = "--nosnap" in sys.argv[5:]
    os.makedirs(out_dir, exist_ok=True)
    clips = json.load(open(clips_json, encoding="utf-8"))
    if isinstance(clips, dict) and "clips" in clips:
        clips = clips["clips"]
    gap_starts, gap_ends = load_gaps(work)
    segs = []
    try:
        segs = json.load(open(os.path.join(work, "transcript.json"), encoding="utf-8"))["segments"]
    except Exception:
        pass

    manifest = []
    n = len(clips)
    for i, c in enumerate(clips, 1):
        name = sanitize(c.get("name"), i)
        if not name[:2].isdigit():
            name = f"{i:02d}_{name}"
        out_path = os.path.join(out_dir, name + ".mp4")
        keep = build_keep_intervals(float(c["start"]), float(c["end"]),
                                    c.get("drop"), gap_starts, gap_ends, snap=not want_nosnap)
        write_status(work, "cut",
                     f"Rendering clip {i}/{n}: {c.get('title', name)}",
                     65 + 33 * (i - 1) / max(1, n))
        render(video, out_path, keep)
        poster = make_poster(video, os.path.join(out_dir, name + ".jpg"), keep)
        srt = make_srt(os.path.join(out_dir, name + ".srt"), keep, segs) if (want_srt and segs) else None
        dur = sum(b - a for (a, b) in keep)
        manifest.append({
            "name": name, "title": c.get("title", name), "file": name + ".mp4",
            "poster": poster, "srt": srt,
            "start": round(keep[0][0], 2), "end": round(keep[-1][1], 2),
            "duration": round(dur, 1), "duration_mmss": mmss(dur),
            "segments": [[round(a, 2), round(b, 2)] for (a, b) in keep],
        })
        print(f"CLIP_DONE {i}/{n} {name}.mp4 dur={mmss(dur)}", flush=True)

    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump({"clips": manifest}, f, ensure_ascii=False, indent=2)
    write_status(work, "done", f"Finished — {len(manifest)} highlight clips", 100)
    print(f"CUT_DONE clips={len(manifest)} -> {os.path.join(out_dir, 'manifest.json')}", flush=True)


if __name__ == "__main__":
    main()
