import { NextResponse } from "next/server";
import os from "node:os";
import { execFile } from "node:child_process";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Gpu = {
  name: string;
  utilGpu: number; // %
  memUsed: number; // MiB
  memTotal: number; // MiB
  temp: number; // °C
  power?: number; // W
};

function cpuSnapshot() {
  let idle = 0;
  let total = 0;
  for (const c of os.cpus()) {
    for (const k of Object.keys(c.times) as (keyof typeof c.times)[]) {
      total += c.times[k];
    }
    idle += c.times.idle;
  }
  return { idle, total };
}

function cpuUsage(): Promise<number> {
  return new Promise((resolve) => {
    const a = cpuSnapshot();
    setTimeout(() => {
      const b = cpuSnapshot();
      const idle = b.idle - a.idle;
      const total = b.total - a.total;
      resolve(total > 0 ? Math.max(0, Math.min(100, (1 - idle / total) * 100)) : 0);
    }, 180);
  });
}

function nvidiaSmi(): Promise<Gpu[]> {
  return new Promise((resolve) => {
    execFile(
      "nvidia-smi",
      [
        "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw",
        "--format=csv,noheader,nounits",
      ],
      { timeout: 4000, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) return resolve([]);
        const gpus: Gpu[] = [];
        for (const line of stdout.trim().split("\n")) {
          const p = line.split(",").map((s) => s.trim());
          if (p.length < 5) continue;
          gpus.push({
            name: p[0],
            utilGpu: parseFloat(p[1]) || 0,
            memUsed: parseFloat(p[2]) || 0,
            memTotal: parseFloat(p[3]) || 0,
            temp: parseFloat(p[4]) || 0,
            power: p[5] ? parseFloat(p[5]) : undefined,
          });
        }
        resolve(gpus);
      },
    );
  });
}

export async function GET() {
  const [cpu, gpus] = await Promise.all([cpuUsage(), nvidiaSmi()]);
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  return NextResponse.json({
    cpu: { usage: Math.round(cpu), cores: os.cpus().length },
    ram: {
      usedGB: +((totalMem - freeMem) / 1e9).toFixed(1),
      totalGB: +(totalMem / 1e9).toFixed(1),
      usage: Math.round(((totalMem - freeMem) / totalMem) * 100),
    },
    gpus,
    t: Date.now(),
  });
}
