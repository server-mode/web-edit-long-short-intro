# 🎬 Highlight Studio — Claude Code

Web app **kéo–thả**: đưa một video dài (bài giảng, talk, livestream) vào, nhận lại các
**clip highlight ngắn** chỉ gồm phần giá trị. **Bộ não biên tập là Claude Code** chạy
headless — nó tự bóc băng, phân tích, chọn highlight và cắt clip; người dùng không thao
tác gì thêm.

Xem [`TOOLS.md`](./TOOLS.md) để biết đầy đủ công cụ được dùng.

## Yêu cầu

- **Node.js ≥ 18** và **Python 3.11**
- **ffmpeg / ffprobe** trong PATH
- **Claude Code** đã cài & đăng nhập (`claude` chạy được trên máy)
- Python packages: `pip install faster-whisper torch` *(torch bản CUDA `cu121` để chạy GPU; nếu chỉ có CPU vẫn chạy được, chậm hơn)*
- (Khuyến nghị) GPU NVIDIA cho tốc độ bóc băng

## Chạy

```bash
npm install
npm run dev        # http://localhost:3000
```

Mở trình duyệt → kéo video vào ô → theo dõi tiến trình (bóc băng → Claude chọn highlight →
cắt) → xem/tải clip.

### Biến môi trường (tuỳ chọn)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `CLAUDE_BIN` | tự dò `~/.local/bin/claude.exe` | Đường dẫn tới Claude Code. |
| `CLAUDE_MODEL` | model mặc định của Claude Code | Ép model cho agent (vd. `claude-sonnet-4-6`). |
| `PYTHON_BIN` | `python` | Lệnh Python. |

## Giao diện (phong cách Windows 11 / Fluent)

- **Light & dark mode** (nút đổi trên title bar, lưu vào localStorage; tự theo system).
- **Sidebar trái** 3 mục có icon: *Nhập & chỉnh sửa video*, *Thiết kế hiệu ứng*, *Kho video đã xuất* (kèm badge số job đang chạy).
- **Cột “Bản nháp & hàng đợi” riêng** luôn hiển thị ở trang Nhập (không cần thả video mới thấy).
- **Trang “Thiết kế hiệu ứng”**: editor HTML/CSS + xem trước trực tiếp các phần sẽ xuất hiện trong video — **intro**, **khung video** (ô giữa đánh dấu “VIDEO ĐÃ CẮT GHÉP sẽ hiển thị ở đây”), **outro**. Sửa & Lưu → áp dụng cho các video tạo sau. Mẫu nằm ở `templates/`.
- **Checkbox “Thêm hiệu ứng”** trong Cấu hình: sau khi cắt ghép highlight, dựng thêm intro + khung + outro + **giọng đọc AI** (nữ/nam) bằng HTML/CSS (`pipeline/effect.py`) rồi xuất `<clip>_fx.mp4`. Tắt = chỉ cắt ghép thường.
- **Checkbox “Hiển thị timeline edit”**: sau khi cắt, video vào trạng thái **xem lại**. Bấm clip → cửa sổ preview + **timeline chuyên nghiệp**: video gốc làm mờ (filmstrip), **đoạn highlight nổi khung sáng** với 2 tay kéo + kéo giữa để dịch chuyển (mở rộng/thu hẹp đoạn). Bấm nút lớn **🎬 Xuất video** mới render bản cuối (cắt đúng mốc đã chỉnh, không snap; kèm hiệu ứng nếu bật).
- **Nút “Cấu hình”** mở hộp thoại tuỳ chọn trước khi tạo: ngôn ngữ, độ dài clip (phút) **hoặc “Tự quyết định”** (linh hoạt — Claude tự chọn độ dài để giữ trọn nội dung mỗi highlight), số clip mong muốn, **số video xử lý song song (hàng đợi)**, và **xuất kèm `.srt`** mỗi clip.
- Bộ não là **Claude Code Opus 4.8** (đổi qua `CLAUDE_MODEL` nếu cần).
- **Hàng đợi & bản nháp**: kéo–thả **nhiều video** một lúc → tự xếp hàng; danh sách *Bản nháp & hàng đợi* hiển thị tiến độ từng video và **không mất khi chuyển tab** (state giữ trong React Context).
- Trang edit: **stepper vòng tròn xoay → tích xanh**, **thanh tiến trình vằn xám động**, **bảng thông số thời gian thực** (giây render, GPU/VRAM/nhiệt độ, CPU/RAM, tham số Claude Code), nhật ký realtime, và **lưới large-icon** clip (bấm để xem thử trong modal).
- **Kho video = thư mục**: mỗi job là một **folder** (đặt tên `job-DDMM-N`), bấm để mở xem các clip bên trong (có breadcrumb quay lại). **Chuột phải** trong Kho: **Copy · Move · Paste · Delete · More** (xoá job/clip, copy/di chuyển clip giữa các job).

## Cấu trúc

```
app/
  page.tsx               # app shell: title bar + sidebar + đổi theme
  globals.css            # design tokens Fluent (light/dark)
  api/upload             # nhận video, tạo job, spawn Claude Code
  api/jobs/[id]          # trạng thái job (kèm usage Claude, thời gian)
  api/jobs/[id]/events   # SSE tiến trình realtime (phase, %, log, usage)
  api/stats              # GPU/VRAM/nhiệt + CPU/RAM (nvidia-smi + os)
  api/library            # liệt kê các video đã xuất
  api/output/[...path]   # phục vụ clip & poster (HTTP Range để tua)
components/              # EditView, LibraryView, StatsPanel, PhaseStepper,
                         #   ClipGrid (+modal), Icons (SVG Fluent)
lib/
  claudeRunner.ts        # spawn Claude Code headless, parse stream-json + usage
  jobStore.ts            # job + sự kiện + usage trong RAM
  paths.ts               # dò claude/python/git-bash
  format.ts              # tiện ích hiển thị
pipeline/                # "bộ não" + script Claude Code gọi
  INSTRUCTIONS.md        #   quy trình cấp cho Claude Code mỗi job
  transcribe.py          #   ffmpeg + faster-whisper (GPU)
  digest.py              #   tóm tắt transcript theo phút
  cut.py                 #   cắt/ghép clip + snap khoảng lặng + poster
input/ output/ work/     # dữ liệu (được .gitignore)
```

## Cách hoạt động (tóm tắt)

1. Upload → lưu `input/video/<job>/source.mp4`, tạo job, spawn `claude -p` (headless).
2. Claude Code chạy `transcribe.py` (Whisper GPU) → `digest.py` → **đọc digest, tự chọn
   highlight** → ghi `clips.json` → chạy `cut.py` → kiểm tra bằng `ffprobe`.
3. `cut.py` xuất `output/<job>/*.mp4` + `manifest.json`; web hiển thị preview + nút tải.

> Tiến trình được đẩy realtime qua SSE; các script ghi `work/jobs/<job>/status.json` để
> thanh % luôn chính xác kể cả khi log thưa.
