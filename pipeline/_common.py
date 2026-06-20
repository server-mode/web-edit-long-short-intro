"""Shared helpers for the highlight pipeline scripts."""
import os, sys, json, io, time, site

# Force UTF-8 stdout/stderr (Windows console defaults to cp1252 and chokes on Vietnamese).
try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass


def enable_torch_cuda_dlls():
    """Make torch's bundled CUDA/cuDNN DLLs visible so ctranslate2 (faster-whisper)
    can use the GPU without a separate CUDA Toolkit install."""
    for base in site.getsitepackages() + [site.getusersitepackages()]:
        libdir = os.path.join(base, "torch", "lib")
        if os.path.isdir(libdir):
            try:
                os.add_dll_directory(libdir)
            except Exception:
                pass


def write_status(work_dir, phase, message, percent):
    """Write a small status.json the web backend polls for reliable progress."""
    try:
        path = os.path.join(work_dir, "status.json")
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(
                {"phase": phase, "message": message, "percent": round(percent, 1)},
                f, ensure_ascii=False,
            )
        os.replace(tmp, path)
    except Exception:
        pass
    print(f"[{phase}] {percent:.0f}% {message}", flush=True)


def mmss(t):
    t = max(0, float(t))
    return f"{int(t // 60):02d}:{int(t % 60):02d}"
