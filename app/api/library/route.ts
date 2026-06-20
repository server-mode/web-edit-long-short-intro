import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { OUTPUT_DIR } from "@/lib/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const jobs: any[] = [];
  let entries: string[] = [];
  try {
    entries = fs.readdirSync(OUTPUT_DIR);
  } catch {
    return NextResponse.json({ jobs: [] });
  }

  for (const id of entries) {
    const dir = path.join(OUTPUT_DIR, id);
    let stat;
    try {
      stat = fs.statSync(dir);
    } catch {
      continue;
    }
    if (!stat.isDirectory()) continue;
    const manifestPath = path.join(dir, "manifest.json");
    if (!fs.existsSync(manifestPath)) continue;
    let manifest: any = {};
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    } catch {
      continue;
    }
    let meta: any = {};
    const metaPath = path.join(dir, "job.json");
    if (fs.existsSync(metaPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      } catch {
        /* ignore */
      }
    }
    jobs.push({
      id,
      fileName: meta.fileName ?? id,
      createdAt: meta.createdAt ?? stat.mtimeMs,
      kind: meta.kind ?? manifest.kind ?? "highlight",
      clips: manifest.clips ?? [],
    });
  }

  jobs.sort((a, b) => b.createdAt - a.createdAt);
  return NextResponse.json({ jobs });
}
