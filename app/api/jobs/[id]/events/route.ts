import { NextRequest } from "next/server";
import { getJob, subscribe, type JobEvent } from "@/lib/jobStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Server-Sent Events: replays the job's event backlog, then streams live updates.
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const job = getJob(params.id);
  if (!job) return new Response("job not found", { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (e: JobEvent) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
      };
      // backlog
      for (const e of job.events) send(e);
      if (job.finished) {
        controller.enqueue(encoder.encode("event: end\ndata: {}\n\n"));
        controller.close();
        return;
      }
      const unsub = subscribe(params.id, (e) => {
        send(e);
        if (e.kind === "done" || e.kind === "error") {
          controller.enqueue(encoder.encode("event: end\ndata: {}\n\n"));
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      });
      // keep-alive comments so proxies don't drop the connection
      const ka = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          /* closed */
        }
      }, 15000);
      const cleanup = () => {
        clearInterval(ka);
        unsub();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      req.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
