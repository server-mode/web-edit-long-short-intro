"use client";

import React, { useState } from "react";
import { IconX, IconSettings } from "./Icons";
import { type Config, LANGUAGES } from "@/lib/types";

export default function SettingsModal({
  settings,
  onSave,
  onClose,
}: {
  settings: Config;
  onSave: (c: Config) => void;
  onClose: () => void;
}) {
  const [c, setC] = useState<Config>(settings);
  const set = (p: Partial<Config>) => setC((prev) => ({ ...prev, ...p }));

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal settings" onClick={(e) => e.stopPropagation()}>
        <div className="mh">
          <b>
            <IconSettings size={16} style={{ verticalAlign: -3, marginRight: 6 }} /> Cấu hình tạo clip
          </b>
          <button className="x" onClick={onClose} aria-label="Đóng">
            <IconX size={18} />
          </button>
        </div>

        <div className="settings-body">
          <label className="field">
            <span className="fl">Ngôn ngữ thoại</span>
            <select value={c.language} onChange={(e) => set({ language: e.target.value })}>
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>

          <div className="field">
            <span className="fl">Độ dài mỗi clip (phút)</span>
            <label className="check">
              <input
                type="checkbox"
                checked={c.autoLength}
                onChange={(e) => set({ autoLength: e.target.checked })}
              />
              <span>
                Tự quyết định <span className="hint-s">(linh hoạt — ưu tiên cắt đủ trọn nội dung mỗi highlight)</span>
              </span>
            </label>
            <div className="range2" style={{ opacity: c.autoLength ? 0.4 : 1 }}>
              <input
                type="number"
                min={1}
                max={30}
                value={c.clipMin}
                disabled={c.autoLength}
                onChange={(e) => set({ clipMin: +e.target.value })}
              />
              <span className="dash">đến</span>
              <input
                type="number"
                min={1}
                max={40}
                value={c.clipMax}
                disabled={c.autoLength}
                onChange={(e) => set({ clipMax: +e.target.value })}
              />
            </div>
          </div>

          <label className="field">
            <span className="fl">Số clip mong muốn</span>
            <input
              type="number"
              min={0}
              max={30}
              value={c.targetClips}
              onChange={(e) => set({ targetClips: +e.target.value })}
            />
            <span className="hint-s">0 = để Claude tự quyết định</span>
          </label>

          <label className="field">
            <span className="fl">Số video xử lý song song (hàng đợi)</span>
            <input
              type="number"
              min={1}
              max={4}
              value={c.concurrency}
              onChange={(e) => set({ concurrency: +e.target.value })}
            />
            <span className="hint-s">Kéo–thả nhiều video sẽ tự xếp hàng; số này là số chạy cùng lúc</span>
          </label>

          <label className="check">
            <input type="checkbox" checked={c.srt} onChange={(e) => set({ srt: e.target.checked })} />
            <span>Xuất kèm phụ đề <b>.srt</b> cho mỗi clip</span>
          </label>

          <div className="fx-block">
            <label className="check">
              <input type="checkbox" checked={c.effect} onChange={(e) => set({ effect: e.target.checked })} />
              <span><b>Thêm hiệu ứng</b> (intro + khung video + outro + giọng đọc AI) — dựng bằng HTML/CSS ở tab “Thiết kế hiệu ứng”</span>
            </label>
            {!c.effect && <span className="hint-s">Tắt = chỉ cắt ghép highlight thông thường.</span>}
            {c.effect && (
              <label className="field" style={{ marginTop: 10 }}>
                <span className="fl">Giọng đọc AI</span>
                <select value={c.voiceGender} onChange={(e) => set({ voiceGender: e.target.value as any })}>
                  <option value="female">Nữ (Hoài My)</option>
                  <option value="male">Nam (Nam Minh)</option>
                </select>
              </label>
            )}
          </div>

          <div className="fx-block">
            <label className="check">
              <input type="checkbox" checked={c.timelineEdit} onChange={(e) => set({ timelineEdit: e.target.checked })} />
              <span><b>Hiển thị timeline edit</b> — xem trước & kéo–thả chỉnh đoạn highlight trên timeline trước khi bấm <b>Xuất video</b></span>
            </label>
            {c.timelineEdit && <span className="hint-s">Sau khi cắt, video chờ bạn chỉnh timeline rồi mới render bản cuối (kèm hiệu ứng nếu bật).</span>}
          </div>
        </div>

        <div className="mf">
          <span className="muted">Cấu hình áp dụng cho các video tạo sau đây.</span>
          <span style={{ display: "flex", gap: 8 }}>
            <button className="btn" onClick={onClose}>
              Huỷ
            </button>
            <button
              className="btn primary"
              onClick={() => {
                if (c.clipMax < c.clipMin) c.clipMax = c.clipMin;
                onSave(c);
                onClose();
              }}
            >
              Lưu cấu hình
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
