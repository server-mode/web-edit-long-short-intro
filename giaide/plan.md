# Giải đề TikTok — Bài toán lãi suất hai ngân hàng

## Overview
- **Topic**: Giải bài toán thực tế bằng hệ phương trình (lãi suất gửi 2 ngân hàng)
- **Đề**: Bác Phong bán nhà 8 tỷ, gửi NH A (6%/năm) và NH B (5%/năm); tổng lãi 1 năm = 450 triệu. Hỏi gửi mỗi nơi bao nhiêu?
- **Đáp số**: A = 5 tỷ, B = 3 tỷ
- **Resolution**: 1080×1920 (9:16), 30fps
- **Background**: đen, lưới trắng mờ (NumberPlane)
- **Length**: ~80s (khớp voice edge-tts vi-VN-NamMinhNeural)

## Tools (dùng triệt để)
- **Manim** + **LaTeX (MathTex)**: toàn bộ animation toán + phương trình typeset đẹp.
- **edge-tts**: voice AI tiếng Việt hướng dẫn từng bước (7 beat → timings.json).
- **Remotion + GSAP**: lớp đóng gói TikTok — intro hook, caption Việt theo beat, CTA, ghép voice → final.

## Color palette
- Nền: đen (#05060a); lưới: trắng opacity .16
- NH A: xanh dương #4ea8ff; NH B: cam #ff9f43
- Phương trình: trắng; nhấn/đáp số: vàng #ffc83d; đúng: xanh lá #4ade80

## Beats (1 Scene `SolveDe`, pace theo voice timings.json)
1. **hook** (~10s): tiêu đề + sơ đồ 8 tỷ → NH A 6% / NH B 5%, tổng lãi 450tr, "Gửi mỗi nơi bao nhiêu?"
2. **andat** (~11s): đặt ẩn x,y (tỷ); bar model 8 = x + y; PT(1) x+y=8.
3. **ptlai** (~16s): 450tr = 0.45 tỷ; PT(2) 0.06x+0.05y=0.45.
4. **the** (~6s): rút y = 8 − x, thế vào (2).
5. **giai** (~12s): khai triển → 0.01x+0.4=0.45 → 0.01x=0.05 → x=5.
6. **ketqua** (~8s): A=5 tỷ, B=3 tỷ; cập nhật bar model.
7. **thulai** (~13s): thử lại 6%·5+5%·3=0.45 ✓; banner đáp số + CTA.

Pacing: helper `wait_until(t)` dùng `self.renderer.time` để mỗi beat kết thúc đúng mốc voice.
