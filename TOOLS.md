# Công cụ sử dụng trong Highlight Studio

Tài liệu này liệt kê **mọi công cụ** mà tool dùng để biến một video dài thành các clip
highlight, đúng quy trình mà Claude đã làm thủ công lúc đầu (bóc băng → phân tích →
cắt → kiểm tra), nay được tự động hoá.

> Kiến trúc tổng quát: **người dùng kéo–thả video trên web (Next.js)** → backend lưu file
> rồi **khởi chạy Claude Code ở chế độ headless làm "bộ não"** → Claude Code gọi các
> script trong `pipeline/` (Whisper + ffmpeg) và tự quyết định đoạn nào là highlight →
> clip xuất ra `output/<job>/` và hiển thị lại trên web.

---

## 1. Bộ não điều phối

| Công cụ | Vai trò | Cách dùng trong tool |
|---|---|---|
| **Claude Code** (`claude.exe`, headless) | "Bộ não": đọc transcript, **phân biệt nội dung giá trị vs. filler/quảng cáo**, chia thành các clip, kiểm tra kết quả. | `lib/claudeRunner.ts` spawn `claude -p --output-format stream-json --permission-mode bypassPermissions --allowedTools "Bash Read Write Edit"`. Prompt là `pipeline/INSTRUCTIONS.md`. |
| **Claude Agent SDK / stream-json** | Giao thức sự kiện realtime của Claude Code (assistant text, tool_use, result). | Backend parse từng dòng JSON để hiển thị tiến trình trực tiếp lên web (SSE). |

## 2. Bóc băng (speech-to-text)

| Công cụ | Vai trò | Ghi chú |
|---|---|---|
| **faster-whisper** (model `large-v3`) | Chuyển âm thanh → text kèm timestamp theo từng câu. | `pip install faster-whisper`. Dùng trong `pipeline/transcribe.py`. |
| **CTranslate2** | Engine inference tốc độ cao cho faster-whisper. | Cài kèm faster-whisper. Build CUDA 12 + cuDNN 9. |
| **PyTorch (cu121)** | Không dùng để chạy Whisper, mà để **mượn DLL CUDA/cuDNN** đi kèm. | `transcribe.py` gọi `os.add_dll_directory(<site-packages>/torch/lib)` để CTranslate2 thấy `cudnn64_9.dll`, `cublas64_12.dll` — khỏi cài CUDA Toolkit riêng. |
| **NVIDIA GPU + CUDA + cuDNN** | Tăng tốc bóc băng (≈ 8–9 phút cho video 75 phút trên RTX 3060). | Tự fallback sang **CPU (model `medium`, int8)** nếu không có GPU. |
| **VAD (Silero, tích hợp trong faster-whisper)** | Lọc khoảng lặng để timestamp chính xác hơn. | `vad_filter=True`. |

## 3. Xử lý & cắt video

| Công cụ | Vai trò | Ghi chú |
|---|---|---|
| **ffmpeg** | Trích audio 16 kHz mono để bóc băng; **re-encode cắt clip chính xác từng frame**; ghép bỏ đoạn filler ở giữa bằng `filter_complex` (trim + concat). | Codec xuất: H.264 (`libx264`, `-crf 21`, preset `medium`) + AAC 128k, `+faststart`. |
| **ffprobe** | Đọc thời lượng/độ phân giải để kiểm tra clip. | Dùng khi Claude verify kết quả. |
| **Snap theo khoảng lặng** | `pipeline/cut.py` tự "nắn" mốc start/end (và các đoạn cần bỏ) về **ranh giới câu gần nhất** dựa trên transcript → không cắt giữa câu. | Cửa sổ ±6s, gap ≥ 0.35s, lead-in 0.25s. |

## 4. Web app

| Công cụ | Vai trò |
|---|---|
| **Next.js 14** (App Router) | Khung web: trang UI + API route handlers. |
| **React 18 + TypeScript** | Giao diện kéo–thả, thanh tiến trình, log realtime, lưới preview clip. |
| **Node.js** | Runtime của Next.js; spawn `claude.exe`, stream file upload xuống đĩa. |
| **Server-Sent Events (SSE)** | Đẩy tiến trình (phase, %, log) từ backend → trình duyệt theo thời gian thực. |
| **HTTP Range requests** | `app/api/output/[...path]` hỗ trợ tua/preview video ngay trong trình duyệt. |

## 5. Ngôn ngữ & môi trường

- **Python 3.11** — chạy các script pipeline.
- **PowerShell / Bash** — Claude Code dùng để gọi `python`/`ffmpeg`.
- **Windows 11 + NVIDIA RTX 3060 (12 GB)** — môi trường tham chiếu đã kiểm thử.

---

## Các script pipeline (Claude Code gọi)

| File | Việc |
|---|---|
| `pipeline/INSTRUCTIONS.md` | Prompt/“bộ quy trình” cấp cho Claude Code mỗi job. |
| `pipeline/transcribe.py` | ffmpeg trích audio → faster-whisper (GPU) → `transcript.json` + `.srt`. |
| `pipeline/digest.py` | Gộp transcript thành bản tóm tắt theo từng phút để Claude đọc nhanh. |
| `pipeline/cut.py` | Nhận `clips.json` Claude chọn → snap mốc → ffmpeg cắt/ghép → `manifest.json`. |
| `pipeline/_common.py` | Tiện ích chung: bật DLL CUDA, ghi `status.json` tiến trình, UTF-8. |

## Luồng dữ liệu

```
input/video/<job>/source.mp4
        │  transcribe.py (ffmpeg + faster-whisper GPU)
        ▼
work/jobs/<job>/transcript.json ─ digest.py ─► digest.txt
        │  Claude Code đọc digest, viết clips.json
        ▼
work/jobs/<job>/clips.json
        │  cut.py (ffmpeg re-encode + snap silence)
        ▼
output/<job>/*.mp4 + manifest.json  ──► hiển thị trên web
```
