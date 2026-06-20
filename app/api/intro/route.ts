import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ensureDirs, jobInputDir, jobOutputDir, nextJobId } from "@/lib/paths";
import { createJob, DEFAULT_CONFIG } from "@/lib/jobStore";
import { startIntro, type IntroConfig } from "@/lib/introRunner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VIDEO_EXT = new Set([".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".flv", ".ts"]);
const IMG_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function parseIntroConfig(raw: unknown): IntroConfig {
  let c: any = {};
  if (typeof raw === "string") {
    try {
      c = JSON.parse(raw);
    } catch {
      /* ignore */
    }
  }
  const str = (v: any, max = 120) => (typeof v === "string" ? v.slice(0, max) : undefined);
  const num = (v: any, lo: number, hi: number) =>
    Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : undefined;
  const keywords = Array.isArray(c.keywords)
    ? c.keywords
        .filter((k: any) => k && typeof k.text === "string" && k.text.trim())
        .slice(0, 6)
        .map((k: any) => ({
          text: String(k.text).slice(0, 40),
          hot: str(k.hot, 40),
          atFrac: num(k.atFrac, 0, 1) ?? 0.5,
          dur: num(k.dur, 0.6, 4) ?? 1.6,
          rot: num(k.rot, -10, 10) ?? 0,
        }))
    : [];
  return {
    language: str(c.language, 8) || "vi",
    title: str(c.title),
    subtitle: str(c.subtitle),
    displayTitle: str(c.displayTitle),
    cta: str(c.cta),
    accent: str(c.accent, 9),
    gold: str(c.gold, 9),
    problemAtFrac: num(c.problemAtFrac, 0, 1) ?? 0.12,
    problemDur: num(c.problemDur, 1.5, 6) ?? 2.8,
    twistFrac: c.twistFrac == null ? null : num(c.twistFrac, 0, 1) ?? null,
    keywords,
    glitch: c.glitch !== false,
    sfx: c.sfx !== false,
    captions: c.captions !== false,
    genIcons: !!c.genIcons,
    iconPrompts: Array.isArray(c.iconPrompts)
      ? c.iconPrompts.filter((s: any) => typeof s === "string").slice(0, 2)
      : [],
  };
}

export async function POST(req: NextRequest) {
  ensureDirs();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Thiếu video (field 'file')." }, { status: 400 });
  }
  const ext = (path.extname(file.name) || ".mp4").toLowerCase();
  if (!VIDEO_EXT.has(ext)) {
    return NextResponse.json({ error: `Định dạng video không hỗ trợ: ${ext}` }, { status: 400 });
  }

  const config = parseIntroConfig(form.get("config"));
  const id = nextJobId();
  const inDir = jobInputDir(id);
  fs.mkdirSync(inDir, { recursive: true });

  const videoDest = path.join(inDir, `source${ext}`);
  await pipeline(Readable.fromWeb(file.stream() as any), fs.createWriteStream(videoDest));

  // optional problem-statement image
  let imageDest: string | null = null;
  const image = form.get("image");
  if (image instanceof File && image.size > 0) {
    const iext = (path.extname(image.name) || ".png").toLowerCase();
    if (IMG_EXT.has(iext)) {
      imageDest = path.join(inDir, `de${iext}`);
      await pipeline(Readable.fromWeb(image.stream() as any), fs.createWriteStream(imageDest));
    }
  }

  const job = createJob(id, file.name, DEFAULT_CONFIG, "intro");

  const outDir = jobOutputDir(id);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "job.json"),
    JSON.stringify(
      { id, fileName: config.displayTitle || file.name, createdAt: job.createdAt, kind: "intro", introConfig: config },
      null,
      2,
    ),
  );

  startIntro(id, videoDest, imageDest, config);

  return NextResponse.json({ jobId: id, fileName: file.name });
}
