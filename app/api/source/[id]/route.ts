import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { execFile } from "node:child_process";
import { findSource } from "@/lib/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function probeDuration(file: string): Promise<number> {
  return new Promise((resolve) => {
    execFile(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
      { timeout: 8000, windowsHide: true },
      (err, stdout) => resolve(err ? 0 : parseFloat((stdout || "").trim()) || 0),
    );
  });
}

const MIME: Record<string, string> = {
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".mkv": "video/x-matroska",
  ".webm": "video/webm", ".avi": "video/x-msvideo", ".m4v": "video/mp4", ".ts": "video/mp2t",
};

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const abs = findSource(params.id);
  if (!abs || !fs.existsSync(abs)) return new Response("not found", { status: 404 });

  // ?info=1 → return duration (ffprobe), so the timeline can position correctly
  // even when the browser hasn't loaded (non-faststart) video metadata yet.
  if (req.nextUrl.searchParams.has("info")) {
    const duration = await probeDuration(abs);
    return Response.json({ duration });
  }

  const stat = fs.statSync(abs);
  const type = MIME[path.extname(abs).toLowerCase()] || "video/mp4";
  const range = req.headers.get("range");

  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    let start = m && m[1] ? parseInt(m[1], 10) : 0;
    let end = m && m[2] ? parseInt(m[2], 10) : stat.size - 1;
    if (isNaN(start) || start < 0) start = 0;
    if (isNaN(end) || end >= stat.size) end = stat.size - 1;
    if (start > end) start = 0;
    const s = fs.createReadStream(abs, { start, end });
    return new Response(Readable.toWeb(s) as any, {
      status: 206,
      headers: {
        "Content-Type": type,
        "Content-Length": String(end - start + 1),
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
      },
    });
  }
  const s = fs.createReadStream(abs);
  return new Response(Readable.toWeb(s) as any, {
    status: 200,
    headers: { "Content-Type": type, "Content-Length": String(stat.size), "Accept-Ranges": "bytes", "Cache-Control": "no-store" },
  });
}
