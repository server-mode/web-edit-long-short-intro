import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { OUTPUT_DIR, jobInputDir, jobOutputDir, jobWorkDir } from "@/lib/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeJobDir(job: string): string | null {
  const dir = path.normalize(jobOutputDir(job));
  if (!dir.startsWith(path.normalize(OUTPUT_DIR + path.sep))) return null;
  return dir;
}

function readManifest(dir: string): any {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  } catch {
    return { clips: [] };
  }
}
function writeManifest(dir: string, m: any) {
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m, null, 2));
}

// sibling files of a clip (poster + srt) derived from its mp4 stem
function clipFiles(entry: any): string[] {
  const out = [entry.file];
  if (entry.poster) out.push(entry.poster);
  if (entry.srt) out.push(entry.srt);
  return out.filter(Boolean);
}

function uniqueName(dir: string, base: string, ext: string): string {
  let name = base;
  let i = 1;
  while (fs.existsSync(path.join(dir, name + ext))) {
    name = `${base}-${i++}`;
  }
  return name;
}

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const { action, src, dst } = body || {};

  try {
    if (action === "delete") {
      const dir = safeJobDir(src?.job);
      if (!dir) return NextResponse.json({ error: "invalid job" }, { status: 400 });

      if (!src.file) {
        // delete the whole job everywhere
        fs.rmSync(dir, { recursive: true, force: true });
        fs.rmSync(jobInputDir(src.job), { recursive: true, force: true });
        fs.rmSync(jobWorkDir(src.job), { recursive: true, force: true });
        return NextResponse.json({ ok: true });
      }
      // delete one clip
      const m = readManifest(dir);
      const entry = (m.clips || []).find((c: any) => c.file === src.file);
      if (entry) {
        for (const f of clipFiles(entry)) fs.rmSync(path.join(dir, f), { force: true });
        m.clips = m.clips.filter((c: any) => c.file !== src.file);
        writeManifest(dir, m);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "copy" || action === "move") {
      const sdir = safeJobDir(src?.job);
      const ddir = safeJobDir(dst?.job);
      if (!sdir || !ddir) return NextResponse.json({ error: "invalid job" }, { status: 400 });
      if (src.job === dst.job) return NextResponse.json({ ok: true }); // no-op
      const sm = readManifest(sdir);
      const entry = (sm.clips || []).find((c: any) => c.file === src.file);
      if (!entry) return NextResponse.json({ error: "clip not found" }, { status: 404 });

      const ext = path.extname(entry.file);
      const stem = uniqueName(ddir, path.basename(entry.file, ext), ext);
      const newEntry: any = { ...entry, name: stem, file: stem + ext };
      // copy mp4
      fs.copyFileSync(path.join(sdir, entry.file), path.join(ddir, newEntry.file));
      // copy poster/srt with matching stem
      if (entry.poster) {
        const pext = path.extname(entry.poster);
        newEntry.poster = stem + pext;
        fs.copyFileSync(path.join(sdir, entry.poster), path.join(ddir, newEntry.poster));
      }
      if (entry.srt) {
        newEntry.srt = stem + ".srt";
        fs.copyFileSync(path.join(sdir, entry.srt), path.join(ddir, newEntry.srt));
      }
      const dm = readManifest(ddir);
      dm.clips = [...(dm.clips || []), newEntry];
      writeManifest(ddir, dm);

      if (action === "move") {
        for (const f of clipFiles(entry)) fs.rmSync(path.join(sdir, f), { force: true });
        sm.clips = (sm.clips || []).filter((c: any) => c.file !== src.file);
        writeManifest(sdir, sm);
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "unknown action" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
