import React, { useEffect, useState } from "react";
import { IconClock, IconChip, IconGpu, IconMemory, IconSparkle, IconBolt } from "./Icons";
import { compact, usd } from "@/lib/format";
import type { SystemStats, Usage } from "@/lib/types";

export type { SystemStats, Usage };

function barClass(p: number) {
  return p >= 90 ? "hot" : p >= 70 ? "warm" : "";
}

export default function StatsPanel({
  usage,
  system,
  startedAt,
  finished,
  finishedAt,
}: {
  usage: Usage;
  system: SystemStats | null;
  startedAt: number | null;
  finished: boolean;
  finishedAt: number | null;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [finished]);

  const elapsedSec = startedAt
    ? ((finished && finishedAt ? finishedAt : now) - startedAt) / 1000
    : 0;

  const gpu = system?.gpus?.[0];
  const vramPct = gpu && gpu.memTotal ? (gpu.memUsed / gpu.memTotal) * 100 : 0;

  return (
    <div className="card">
      <div className="card-h">
        <IconBolt size={17} /> Thông số thời gian thực
      </div>

      <div className="stats-grid">
        <div className="stat">
          <div className="k">
            <IconClock size={13} /> Thời gian render
          </div>
          <div className="v">
            {elapsedSec.toFixed(elapsedSec < 100 && !finished ? 1 : 0)}
            <small> s</small>
          </div>
        </div>

        <div className="stat">
          <div className="k">
            <IconGpu size={13} /> GPU{gpu ? "" : " (n/a)"}
          </div>
          <div className="v">
            {gpu ? gpu.utilGpu : 0}
            <small> %{gpu ? ` · ${gpu.temp}°C` : ""}</small>
          </div>
          <div className="mini">
            <i className={barClass(gpu?.utilGpu ?? 0)} style={{ width: `${gpu?.utilGpu ?? 0}%` }} />
          </div>
        </div>

        <div className="stat">
          <div className="k">
            <IconMemory size={13} /> VRAM
          </div>
          <div className="v">
            {gpu ? (gpu.memUsed / 1024).toFixed(1) : "0"}
            <small> / {gpu ? (gpu.memTotal / 1024).toFixed(0) : "0"} GB</small>
          </div>
          <div className="mini">
            <i className={barClass(vramPct)} style={{ width: `${vramPct}%` }} />
          </div>
        </div>

        <div className="stat">
          <div className="k">
            <IconChip size={13} /> CPU · RAM
          </div>
          <div className="v">
            {system?.cpu.usage ?? 0}
            <small> % · {system?.ram.usedGB ?? 0}/{system?.ram.totalGB ?? 0} GB</small>
          </div>
          <div className="mini">
            <i className={barClass(system?.cpu.usage ?? 0)} style={{ width: `${system?.cpu.usage ?? 0}%` }} />
          </div>
        </div>
      </div>

      <div className="card-h" style={{ margin: "18px 0 10px" }}>
        <IconSparkle size={16} /> Claude Code
        {usage.model && <span className="chip" style={{ marginLeft: 6 }}>{usage.model}</span>}
        {usage.currentTool && !finished && (
          <span className="chip" style={{ marginLeft: 4 }}>⚙ {usage.currentTool}</span>
        )}
      </div>
      <div className="claude-line">
        <div className="kv">
          <span className="k">Token vào / ra</span>
          <span className="v">{compact(usage.inputTokens)} / {compact(usage.outputTokens)}</span>
        </div>
        <div className="kv">
          <span className="k">Cache đọc</span>
          <span className="v">{compact(usage.cacheReadTokens)}</span>
        </div>
        <div className="kv">
          <span className="k">Lượt (turns)</span>
          <span className="v">{usage.turns}</span>
        </div>
        <div className="kv">
          <span className="k">Chi phí</span>
          <span className="v">{usd(usage.costUsd)}</span>
        </div>
        <div className="kv">
          <span className="k">Cache tạo</span>
          <span className="v">{compact(usage.cacheCreationTokens)}</span>
        </div>
        <div className="kv">
          <span className="k">Thời lượng API</span>
          <span className="v">{usage.durationMs ? (usage.durationMs / 1000).toFixed(0) + "s" : "—"}</span>
        </div>
      </div>
    </div>
  );
}
