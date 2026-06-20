"""Generate Vietnamese AI voice per narration beat + measure durations.
Writes voice/<id>.mp3 and timings.json [{id,text,dur,start}]."""
import os, sys, json, asyncio, subprocess
sys.stdout.reconfigure(encoding="utf-8")
import edge_tts

VOICE = "vi-VN-NamMinhNeural"  # male teacher
HERE = os.path.dirname(os.path.abspath(__file__))
NARR = sys.argv[1] if len(sys.argv) > 1 else "narration.json"
VOICE_SUB = sys.argv[2] if len(sys.argv) > 2 else "voice"
TIMINGS = sys.argv[3] if len(sys.argv) > 3 else "timings.json"
VOICE_DIR = os.path.join(HERE, VOICE_SUB)
os.makedirs(VOICE_DIR, exist_ok=True)


async def synth(text, out):
    for attempt in range(5):
        try:
            c = edge_tts.Communicate(text, VOICE, rate="+12%")
            await c.save(out)
            if os.path.getsize(out) > 800:
                return
        except Exception as e:
            print(f"  retry {attempt}: {e}")
        await asyncio.sleep(1.5)
    raise RuntimeError(f"TTS failed: {out}")


def dur(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nokey=1:noprint_wrappers=1", path],
        capture_output=True, text=True).stdout.strip()
    return round(float(out), 3)


async def main():
    beats = json.load(open(os.path.join(HERE, NARR), encoding="utf-8"))
    t = 0.0
    timings = []
    PAD = 0.28  # gap after each beat (snappier pacing)
    for b in beats:
        mp3 = os.path.join(VOICE_DIR, f"{b['id']}.mp3")
        await synth(b["text"], mp3)
        d = dur(mp3)
        timings.append({"id": b["id"], "text": b["text"], "dur": d, "start": round(t, 3), "pad": PAD})
        print(f"  {b['id']:8s} {d:5.2f}s  start={t:5.2f}")
        t += d + PAD
    json.dump({"beats": timings, "total": round(t, 3), "voice": VOICE},
              open(os.path.join(HERE, TIMINGS), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"TOTAL {t:.2f}s")


asyncio.run(main())
