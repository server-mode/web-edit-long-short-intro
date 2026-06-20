import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  PROJECT_ROOT,
  PIPELINE_DIR,
  REMOTION_DIR,
  jobOutputDir,
  jobWorkDir,
  resolvePythonBin,
} from "./paths";
import { emit, setClips, setExported, markStarted, type JobPhase, type ClipInfo } from "./jobStore";

export type IntroKeyword = {
  text: string;
  hot?: string;
  atFrac?: number; // 0..1 position in the kept timeline
  dur?: number;
  rot?: number;
};

export type IntroConfig = {
  language?: string;
  title?: string; // problem-scene title line 1
  subtitle?: string; // problem-scene title line 2 (accent)
  displayTitle?: string; // name shown in the library
  cta?: string;
  accent?: string;
  gold?: string;
  problemAtFrac?: number;
  problemDur?: number;
  twistFrac?: number | null;
  keywords?: IntroKeyword[];
  glitch?: boolean;
  sfx?: boolean;
  captions?: boolean;
  genIcons?: boolean;
  iconPrompts?: string[];
};

const PHASE_MAP: Record<string, JobPhase> = {
  transcribe: "transcribe",
  cut: "cut",
  render: "render",
  done: "done",
  error: "error",
};

/** Spawn the deterministic intro pipeline: transcribe -> jump-cut -> Remotion render. */
export function startIntro(id: string, videoPath: string, imagePath: string | null, config: IntroConfig) {
  const work = jobWorkDir(id);
  const out = jobOutputDir(id);
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(out, { recursive: true });

  const cfgPath = path.join(work, "intro-config.json");
  fs.writeFileSync(cfgPath, JSON.stringify(config, null, 2));

  markStarted(id);
  emit(id, { kind: "phase", phase: "transcribe", percent: 1, message: "Khởi động pipeline intro…" });

  const py = resolvePythonBin();
  const args = [
    path.join(PIPELINE_DIR, "intro.py"),
    videoPath,
    imagePath || "none",
    work,
    out,
    cfgPath,
    REMOTION_DIR,
    id,
  ];

  const env = { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
  const child = spawn(py, args, { cwd: PROJECT_ROOT, env, windowsHide: true });

  const logStream = fs.createWriteStream(path.join(work, "intro.log"), { flags: "a" });
  child.stdout.on("data", (d) => logStream.write(d));
  child.stderr.on("data", (d) => logStream.write(d));

  // poll status.json for reliable phase/percent
  let lastStatus = "";
  const poll = setInterval(() => {
    try {
      const raw = fs.readFileSync(path.join(work, "status.json"), "utf8");
      if (raw && raw !== lastStatus) {
        lastStatus = raw;
        const s = JSON.parse(raw);
        if (s.phase === "error") {
          clearInterval(poll);
          emit(id, { kind: "error", message: s.message || "Lỗi tạo intro" });
          return;
        }
        emit(id, {
          kind: "phase",
          phase: PHASE_MAP[s.phase] ?? undefined,
          percent: typeof s.percent === "number" ? s.percent : undefined,
          message: s.message ?? "",
        });
      }
    } catch {
      /* not written yet */
    }
  }, 800);

  child.on("error", (err) => {
    clearInterval(poll);
    logStream.end();
    emit(id, { kind: "error", message: `Không chạy được pipeline: ${err.message}` });
  });

  child.on("close", (code) => {
    clearInterval(poll);
    logStream.end();
    finalize(id, code ?? -1);
  });

  return child;
}

function finalize(id: string, code: number) {
  const manifestPath = path.join(jobOutputDir(id), "manifest.json");
  if (fs.existsSync(manifestPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      const clips: ClipInfo[] = m.clips ?? [];
      setClips(id, clips);
      setExported(id, true);
      emit(id, { kind: "done", percent: 100, message: `Đã tạo video intro` });
      return;
    } catch (e: any) {
      emit(id, { kind: "error", message: `Lỗi đọc manifest: ${e.message}` });
      return;
    }
  }
  emit(id, {
    kind: "error",
    message: `Pipeline kết thúc (mã ${code}) nhưng chưa tạo video. Xem work/jobs/${id}/intro.log`,
  });
}
