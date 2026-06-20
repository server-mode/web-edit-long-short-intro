import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { jobOutputDir, jobWorkDir } from "@/lib/paths";
import { ensureJob, DEFAULT_CONFIG, type JobConfig } from "@/lib/jobStore";
import { startExport } from "@/lib/exportRunner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const id = params.id;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const inClips = Array.isArray(body.clips) ? body.clips : [];
  if (!inClips.length) return NextResponse.json({ error: "no clips" }, { status: 400 });

  // load job meta/config from job.json (robust across restarts)
  let meta: any = {};
  try {
    meta = JSON.parse(fs.readFileSync(path.join(jobOutputDir(id), "job.json"), "utf8"));
  } catch {}
  const config: JobConfig = { ...DEFAULT_CONFIG, ...(meta.config || {}) };
  const fileName = meta.fileName || id;

  // build clips.json from user-adjusted boundaries
  const clips = inClips
    .map((c: any) => ({
      name: String(c.name),
      title: String(c.title ?? c.name),
      start: Math.max(0, Number(c.start) || 0),
      end: Number(c.end) || 0,
    }))
    .filter((c: any) => c.end > c.start + 1);
  if (!clips.length) return NextResponse.json({ error: "invalid clip ranges" }, { status: 400 });

  const work = jobWorkDir(id);
  fs.mkdirSync(work, { recursive: true });
  fs.writeFileSync(path.join(work, "clips.json"), JSON.stringify({ clips }, null, 2));

  // make sure an in-memory job exists so progress + /api/jobs/[id] work
  ensureJob(id, fileName, config);
  startExport(id, config);

  return NextResponse.json({ ok: true, clips: clips.length });
}
