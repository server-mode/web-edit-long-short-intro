"""
transcribe.py <video_path> <work_dir>

Extracts 16 kHz mono audio from the video and transcribes it with faster-whisper
(large-v3 on GPU, falling back to a smaller CPU model). Writes:
  <work_dir>/transcript.json   {language, duration, segments:[{id,start,end,text}]}
  <work_dir>/transcript.srt
"""
import os, sys, json, subprocess, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import enable_torch_cuda_dlls, write_status, mmss


def main():
    if len(sys.argv) < 3:
        print("usage: transcribe.py <video_path> <work_dir> [language]", file=sys.stderr)
        sys.exit(2)
    video, work = sys.argv[1], sys.argv[2]
    lang = sys.argv[3] if len(sys.argv) > 3 else "vi"
    lang = None if (not lang or lang.lower() == "auto") else lang
    os.makedirs(work, exist_ok=True)
    wav = os.path.join(work, "audio16k.wav")

    write_status(work, "transcribe", "Extracting audio (16 kHz mono)…", 2)
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
         "-i", video, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav],
        check=True,
    )

    enable_torch_cuda_dlls()
    from faster_whisper import WhisperModel

    device, compute, model_name = "cuda", "float16", "large-v3"
    write_status(work, "transcribe", "Loading Whisper large-v3 on GPU…", 5)
    try:
        model = WhisperModel(model_name, device=device, compute_type=compute)
    except Exception as e:
        print(f"GPU load failed ({e}); falling back to CPU/medium", file=sys.stderr)
        device, compute, model_name = "cpu", "int8", "medium"
        write_status(work, "transcribe", "GPU unavailable — using CPU (medium)…", 5)
        model = WhisperModel(model_name, device=device, compute_type=compute)

    write_status(work, "transcribe", f"Transcribing audio with {model_name}…", 8)
    segments, info = model.transcribe(
        wav, language=lang, vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=500), beam_size=5,
    )
    total = max(1.0, float(info.duration))

    segs, srt = [], []
    t0 = time.time()
    for i, s in enumerate(segments, 1):
        txt = s.text.strip()
        segs.append({"id": i, "start": round(s.start, 3), "end": round(s.end, 3), "text": txt})
        srt.append(f"{i}\n{_ts(s.start)} --> {_ts(s.end)}\n{txt}\n")
        if i % 25 == 0:
            pct = 8 + 52 * min(1.0, s.end / total)   # transcription spans 8%..60%
            write_status(work, "transcribe",
                         f"Transcribed up to {mmss(s.end)} / {mmss(total)}", pct)

    with open(os.path.join(work, "transcript.json"), "w", encoding="utf-8") as f:
        json.dump({"language": info.language, "duration": info.duration, "segments": segs},
                  f, ensure_ascii=False, indent=1)
    with open(os.path.join(work, "transcript.srt"), "w", encoding="utf-8") as f:
        f.write("\n".join(srt))

    write_status(work, "transcribe", f"Done: {len(segs)} segments, {mmss(total)}", 60)
    print(f"TRANSCRIBE_DONE segments={len(segs)} duration={info.duration:.1f}s "
          f"device={device} model={model_name} elapsed={time.time()-t0:.0f}s", flush=True)


def _ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = int(t % 60); ms = int((t - int(t)) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


if __name__ == "__main__":
    main()
