import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ensureDirs, jobInputDir, jobOutputDir, nextJobId } from "@/lib/paths";
import { createJob, DEFAULT_CONFIG, type JobConfig } from "@/lib/jobStore";
import { startJob } from "@/lib/claudeRunner";

function parseConfig(raw: unknown): JobConfig {
  let c: any = {};
  if (typeof raw === "string") {
    try {
      c = JSON.parse(raw);
    } catch {
      /* ignore */
    }
  }
  const clamp = (n: any, lo: number, hi: number, d: number) =>
    Number.isFinite(+n) ? Math.min(hi, Math.max(lo, +n)) : d;
  return {
    language: typeof c.language === "string" ? c.language : DEFAULT_CONFIG.language,
    autoLength: !!c.autoLength,
    clipMin: clamp(c.clipMin, 1, 30, DEFAULT_CONFIG.clipMin),
    clipMax: clamp(c.clipMax, 1, 40, DEFAULT_CONFIG.clipMax),
    targetClips: clamp(c.targetClips, 0, 30, DEFAULT_CONFIG.targetClips),
    srt: !!c.srt,
    concurrency: clamp(c.concurrency, 1, 4, DEFAULT_CONFIG.concurrency),
    effect: !!c.effect,
    voiceGender: c.voiceGender === "male" ? "male" : "female",
    timelineEdit: !!c.timelineEdit,
  };
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VIDEO_EXT = new Set([".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".flv", ".ts"]);

export async function POST(req: NextRequest) {
  ensureDirs();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded (field 'file')." }, { status: 400 });
  }

  const ext = (path.extname(file.name) || ".mp4").toLowerCase();
  if (!VIDEO_EXT.has(ext)) {
    return NextResponse.json(
      { error: `Unsupported file type '${ext}'. Upload a video file.` },
      { status: 400 },
    );
  }

  const config = parseConfig(form.get("config"));
  const id = nextJobId();
  const inDir = jobInputDir(id);
  fs.mkdirSync(inDir, { recursive: true });
  const dest = path.join(inDir, `source${ext}`);

  // Stream the upload straight to disk (handles large videos without buffering).
  const nodeStream = Readable.fromWeb(file.stream() as any);
  await pipeline(nodeStream, fs.createWriteStream(dest));

  const job = createJob(id, file.name, config);

  // Persist a tiny meta file so the Library can show jobs after a server restart.
  const outDir = jobOutputDir(id);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "job.json"),
    JSON.stringify({ id, fileName: file.name, createdAt: job.createdAt, config }, null, 2),
  );

  startJob(id, dest);

  return NextResponse.json({ jobId: id, fileName: file.name, config });
}
