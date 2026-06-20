import React from "react";
import { IconCheck } from "./Icons";

const DEFAULT_STEPS = [
  { key: "transcribe", label: "Bóc băng" },
  { key: "analyze", label: "Claude chọn highlight" },
  { key: "cut", label: "Cắt & xuất clip" },
  { key: "done", label: "Hoàn tất" },
];

const EFFECT_STEPS = [
  { key: "transcribe", label: "Bóc băng" },
  { key: "analyze", label: "Claude chọn highlight" },
  { key: "cut", label: "Cắt & xuất clip" },
  { key: "effect", label: "Dựng hiệu ứng" },
  { key: "done", label: "Hoàn tất" },
];

export default function PhaseStepper({
  phase,
  finished,
  error,
  withEffect,
  steps,
}: {
  phase: string;
  finished: boolean;
  error: boolean;
  withEffect?: boolean;
  steps?: { key: string; label: string }[];
}) {
  const STEPS = steps ?? (withEffect ? EFFECT_STEPS : DEFAULT_STEPS);
  const order = STEPS.map((s) => s.key);
  let cur = order.indexOf(phase);
  if (cur < 0) cur = 0;
  if (finished && !error) cur = order.length; // all done

  return (
    <div className="stepper">
      {STEPS.map((s, i) => {
        const done = i < cur;
        const active = i === cur && !finished;
        const isErr = error && i === cur;
        return (
          <React.Fragment key={s.key}>
            <div className={`step ${done ? "done" : active ? "active" : ""}`}>
              {done ? (
                <div className="dot done">
                  <IconCheck size={18} />
                </div>
              ) : isErr ? (
                <div className="dot pending" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
                  !
                </div>
              ) : active ? (
                <div className="ring" />
              ) : (
                <div className="dot pending">{i + 1}</div>
              )}
              <div className="lbl">{s.label}</div>
            </div>
            {i < STEPS.length - 1 && <div className={`connector ${i < cur ? "filled" : ""}`} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}
