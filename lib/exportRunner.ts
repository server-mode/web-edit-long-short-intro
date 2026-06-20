import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  PROJECT_ROOT,
  PIPELINE_DIR,
  jobOutputDir,
  jobWorkDir,
  findSource,
  resolvePythonBin,
} from "./paths";
import { emit, setClips, setExported, getJob, type JobConfig, type ClipInfo } from "./jobStore";

const PHASE_MAP: Record<string, any> = { cut: "cut", effect: "effect", done: "done" };

/** Re-cut (honouring user-adjusted boundaries, no silence-snap) then optional effect pass. */
export function startExport(id: string, config: JobConfig) {
  const out = jobOutputDir(id);
  const work = jobWorkDir(id);
  const src = findSource(id);
  if (!src) {
    emit(id, { kind: "error", message: "Không tìm thấy video gốc để xuất." });
    return;
  }
  const clipsJson = path.join(work, "clips.json"); // written by the route before calling
  const job = getJob(id);
  if (job) {
    job.finished = false;
    job.error = undefined;
  }
  emit(id, { kind: "phase", phase: "cut", percent: 2, message: "Cắt lại theo timeline đã chỉnh…" });

  const py = resolvePythonBin();
  const voice = config.voiceGender === "male" ? "vi-VN-NamMinhNeural" : "vi-VN-HoaiMyNeural";
  const cutArgs = [path.join(PIPELINE_DIR, "cut.py"), src, out, clipsJson, work, "--nosnap"];
  if (config.srt) cutArgs.push("--srt");
  const steps: string[][] = [cutArgs];
  if (config.effect) steps.push([path.join(PIPELINE_DIR, "effect.py"), out, work, "--voice", voice]);

  const logStream = fs.createWriteStream(path.join(work, "export.log"), { flags: "a" });
  let lastStatus = "";
  const poll = setInterval(() => {
    try {
      const raw = fs.readFileSync(path.join(work, "status.json"), "utf8");
      if (raw && raw !== lastStatus) {
        lastStatus = raw;
        const s = JSON.parse(raw);
        emit(id, {
          kind: "phase",
          phase: PHASE_MAP[s.phase] ?? undefined,
          percent: typeof s.percent === "number" ? s.percent : undefined,
          message: s.message ?? "",
        });
      }
    } catch {}
  }, 800);

  const runStep = (i: number) => {
    if (i >= steps.length) {
      clearInterval(poll);
      logStream.end();
      finalize(id);
      return;
    }
    const [bin, ...args] = [py, ...steps[i]];
    const child = spawn(bin, args, { cwd: PROJECT_ROOT, env: process.env, windowsHide: true });
    child.stdout.on("data", (d) => logStream.write(d));
    child.stderr.on("data", (d) => logStream.write(d));
    child.on("error", (e) => {
      clearInterval(poll);
      logStream.end();
      emit(id, { kind: "error", message: `Xuất video lỗi: ${e.message}` });
    });
    child.on("close", (code) => {
      if (code !== 0) {
        clearInterval(poll);
        logStream.end();
        emit(id, { kind: "error", message: `Bước xuất kết thúc với mã ${code}. Xem work/jobs/${id}/export.log` });
        return;
      }
      runStep(i + 1);
    });
  };
  runStep(0);
}

function finalize(id: string) {
  const out = jobOutputDir(id);
  try {
    const m = JSON.parse(fs.readFileSync(path.join(out, "manifest.json"), "utf8"));
    const clips: ClipInfo[] = m.clips ?? [];
    setClips(id, clips);
    setExported(id, true);
    // persist exported flag in job.json
    const jp = path.join(out, "job.json");
    try {
      const j = fs.existsSync(jp) ? JSON.parse(fs.readFileSync(jp, "utf8")) : {};
      j.exported = true;
      fs.writeFileSync(jp, JSON.stringify(j, null, 2));
    } catch {}
    emit(id, { kind: "done", percent: 100, message: `Đã xuất ${clips.length} video` });
  } catch (e: any) {
    emit(id, { kind: "error", message: `Lỗi đọc manifest sau xuất: ${e.message}` });
  }
}
