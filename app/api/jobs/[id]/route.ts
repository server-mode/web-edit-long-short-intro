import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/jobStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const job = getJob(params.id);
  if (!job) return NextResponse.json({ error: "job not found" }, { status: 404 });
  return NextResponse.json({
    id: job.id,
    fileName: job.fileName,
    phase: job.phase,
    percent: job.percent,
    message: job.message,
    finished: job.finished,
    error: job.error ?? null,
    clips: job.clips,
    usage: job.usage,
    startedAt: job.startedAt ?? null,
    finishedAt: job.finishedAt ?? null,
    exported: job.exported ?? false,
    events: job.events.slice(-200),
  });
}
