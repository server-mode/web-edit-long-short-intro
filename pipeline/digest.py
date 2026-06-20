"""
digest.py <work_dir>

Reads <work_dir>/transcript.json and writes <work_dir>/digest.txt — a minute-by-minute
condensed transcript ([mm:ss] text) that Claude Code reads to decide which spans are
real highlights vs. filler (ads, chit-chat, setup glitches).
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import write_status, mmss


def main():
    if len(sys.argv) < 2:
        print("usage: digest.py <work_dir>", file=sys.stderr)
        sys.exit(2)
    work = sys.argv[1]
    data = json.load(open(os.path.join(work, "transcript.json"), encoding="utf-8"))
    segs = data["segments"]

    bucket, cur, buf, out = 60, -1, [], []
    for s in segs:
        b = int(s["start"] // bucket)
        if b != cur:
            if buf:
                out.append((cur * bucket, " ".join(buf)))
            buf, cur = [], b
        buf.append(s["text"])
    if buf:
        out.append((cur * bucket, " ".join(buf)))

    with open(os.path.join(work, "digest.txt"), "w", encoding="utf-8") as f:
        f.write(f"# Minute-by-minute digest — total {mmss(data.get('duration', 0))}, "
                f"{len(segs)} segments, language={data.get('language')}\n\n")
        for start, txt in out:
            f.write(f"[{mmss(start)}] {txt}\n")

    write_status(work, "analyze", f"Digest ready ({len(out)} minutes) — selecting highlights…", 62)
    print(f"DIGEST_DONE minutes={len(out)} -> {os.path.join(work, 'digest.txt')}", flush=True)


if __name__ == "__main__":
    main()
