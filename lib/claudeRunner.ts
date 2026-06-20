import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  PROJECT_ROOT,
  PIPELINE_DIR,
  jobOutputDir,
  jobWorkDir,
  resolveClaudeBin,
  resolveGitBash,
} from "./paths";
import {
  emit,
  setClips,
  markStarted,
  updateUsage,
  getJob,
  DEFAULT_CONFIG,
  type JobPhase,
  type ClipInfo,
} from "./jobStore";

function buildPrompt(id: string, videoPath: string): string {
  const tmpl = fs.readFileSync(path.join(PIPELINE_DIR, "INSTRUCTIONS.md"), "utf8");
  const cfg = getJob(id)?.config ?? DEFAULT_CONFIG;
  const lengthRule = cfg.autoLength
    ? "AUTO / flexible — do NOT force a fixed length. Choose whatever length each highlight needs so its content is COMPLETE (a whole self-contained idea/argument/demonstration, never cut mid-topic). Clips may be short or long as needed; prioritize content completeness over duration."
    : `about ${cfg.clipMin}–${cfg.clipMax} minutes each (you may deviate to keep one topic complete)`;
  return tmpl
    .replaceAll("{{VIDEO}}", videoPath.replaceAll("\\", "/"))
    .replaceAll("{{WORK_DIR}}", jobWorkDir(id).replaceAll("\\", "/"))
    .replaceAll("{{OUTPUT_DIR}}", jobOutputDir(id).replaceAll("\\", "/"))
    .replaceAll("{{PROJECT_ROOT}}", PROJECT_ROOT.replaceAll("\\", "/"))
    .replaceAll("{{LANGUAGE}}", cfg.language)
    .replaceAll("{{LENGTH_RULE}}", lengthRule)
    .replaceAll("{{CLIP_MIN}}", String(cfg.clipMin))
    .replaceAll("{{CLIP_MAX}}", String(cfg.clipMax))
    .replaceAll("{{TARGET_CLIPS}}", cfg.targetClips > 0 ? String(cfg.targetClips) : "tự quyết định")
    .replaceAll("{{WANT_SRT}}", cfg.srt ? "có" : "không")
    .replaceAll("{{SRT_FLAG}}", cfg.srt ? " --srt" : "")
    .replaceAll("{{WANT_EFFECT}}", cfg.effect && !cfg.timelineEdit ? "có" : "không")
    .replaceAll("{{WANT_TIMELINE}}", cfg.timelineEdit ? "có" : "không")
    .replaceAll("{{VOICE}}", cfg.voiceGender === "male" ? "vi-VN-NamMinhNeural" : "vi-VN-HoaiMyNeural");
}

const PHASE_MAP: Record<string, JobPhase> = {
  transcribe: "transcribe",
  analyze: "analyze",
  cut: "cut",
  effect: "effect",
  done: "done",
};

/** Spawn a headless Claude Code agent that runs the highlight pipeline. */
export function startJob(id: string, videoPath: string) {
  const workDir = jobWorkDir(id);
  const outDir = jobOutputDir(id);
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });

  const prompt = buildPrompt(id, videoPath);
  const bin = resolveClaudeBin();
  const args = [
    "-p",
    "--output-format", "stream-json",
    "--verbose",
    "--permission-mode", "bypassPermissions",
    "--allowedTools", "Bash Read Write Edit",
    "--add-dir", PROJECT_ROOT,
    "--max-turns", "120",
  ];
  args.push("--model", process.env.CLAUDE_MODEL || "claude-opus-4-8");

  markStarted(id);
  emit(id, { kind: "phase", phase: "transcribe", percent: 1, message: "Khởi động Claude Code…" });

  const gitBash = resolveGitBash();
  const env = { ...process.env };
  if (gitBash) env.CLAUDE_CODE_GIT_BASH_PATH = gitBash;

  const child = spawn(bin, args, { cwd: PROJECT_ROOT, env, windowsHide: true });
  child.stdin.write(prompt);
  child.stdin.end();

  const logStream = fs.createWriteStream(path.join(workDir, "claude.log"), { flags: "a" });

  // ---- parse stream-json stdout ----
  let buf = "";
  child.stdout.on("data", (chunk: Buffer) => {
    logStream.write(chunk);
    buf += chunk.toString("utf8");
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) handleEvent(id, line);
    }
  });
  child.stderr.on("data", (chunk: Buffer) => logStream.write(chunk));

  // ---- poll status.json for reliable phase/percent ----
  let lastStatus = "";
  const poll = setInterval(() => {
    try {
      const raw = fs.readFileSync(path.join(workDir, "status.json"), "utf8");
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
    } catch {
      /* not written yet */
    }
  }, 1000);

  child.on("error", (err) => {
    clearInterval(poll);
    logStream.end();
    emit(id, { kind: "error", message: `Không khởi chạy được Claude Code: ${err.message}` });
  });

  child.on("close", (code) => {
    clearInterval(poll);
    logStream.end();
    finalize(id, code ?? -1);
  });

  return child;
}

function handleEvent(id: string, line: string) {
  let obj: any;
  try {
    obj = JSON.parse(line);
  } catch {
    return;
  }
  const type = obj.type;

  if (type === "system" && obj.subtype === "init") {
    updateUsage(id, { model: obj.model });
    return;
  }

  if (type === "assistant" && obj.message?.content) {
    const job = getJob(id);
    const u = job?.usage;
    const mu = obj.message.usage;
    if (u && mu) {
      updateUsage(id, {
        model: obj.message.model || u.model,
        inputTokens: mu.input_tokens ?? u.inputTokens,
        outputTokens: u.outputTokens + (mu.output_tokens ?? 0),
        cacheReadTokens: Math.max(u.cacheReadTokens, mu.cache_read_input_tokens ?? 0),
        cacheCreationTokens: u.cacheCreationTokens + (mu.cache_creation_input_tokens ?? 0),
        turns: u.turns + 1,
      });
    }
    for (const block of obj.message.content) {
      if (block.type === "text" && block.text?.trim()) {
        emit(id, { kind: "assistant", message: oneLine(block.text, 240) });
      } else if (block.type === "tool_use") {
        updateUsage(id, { currentTool: block.name });
        emit(id, { kind: "tool", message: summarizeTool(block.name, block.input) });
      }
    }
    return;
  }

  if (type === "result") {
    const ru = obj.usage || {};
    updateUsage(id, {
      costUsd: typeof obj.total_cost_usd === "number" ? obj.total_cost_usd : undefined,
      durationMs: obj.duration_ms,
      turns: obj.num_turns ?? getJob(id)?.usage.turns ?? 0,
      currentTool: undefined,
    });
    if (obj.is_error) {
      emit(id, { kind: "log", message: `agent result: ${oneLine(obj.result || obj.subtype, 200)}` });
    }
  }
}

function summarizeTool(name: string, input: any): string {
  if (name === "Bash" && input?.command) return `$ ${oneLine(input.command, 160)}`;
  if ((name === "Write" || name === "Edit" || name === "Read") && input?.file_path) {
    return `${name} ${path.basename(String(input.file_path))}`;
  }
  return name;
}

function oneLine(s: string, max: number): string {
  const t = String(s).replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max) + "…" : t;
}

function finalize(id: string, code: number) {
  const manifestPath = path.join(jobOutputDir(id), "manifest.json");
  if (fs.existsSync(manifestPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      const clips: ClipInfo[] = m.clips ?? [];
      setClips(id, clips);
      emit(id, { kind: "done", percent: 100, message: `Hoàn tất — ${clips.length} clip highlight` });
      return;
    } catch (e: any) {
      emit(id, { kind: "error", message: `Lỗi đọc manifest: ${e.message}` });
      return;
    }
  }
  emit(id, {
    kind: "error",
    message: `Agent kết thúc (mã ${code}) nhưng chưa tạo clip. Xem work/jobs/${id}/claude.log`,
  });
}
