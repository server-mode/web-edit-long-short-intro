import os from "node:os";
import path from "node:path";
import fs from "node:fs";

export const PROJECT_ROOT = process.cwd();
export const INPUT_DIR = path.join(PROJECT_ROOT, "input", "video");
export const OUTPUT_DIR = path.join(PROJECT_ROOT, "output");
export const WORK_DIR = path.join(PROJECT_ROOT, "work", "jobs");
export const PIPELINE_DIR = path.join(PROJECT_ROOT, "pipeline");
export const TEMPLATES_DIR = path.join(PROJECT_ROOT, "templates");
export const REMOTION_DIR = path.join(PROJECT_ROOT, "remotion-intro");

export function jobInputDir(id: string) {
  return path.join(INPUT_DIR, id);
}
export function jobOutputDir(id: string) {
  return path.join(OUTPUT_DIR, id);
}
export function jobWorkDir(id: string) {
  return path.join(WORK_DIR, id);
}

/** Find the uploaded source video for a job (input/video/<id>/source.<ext>). */
export function findSource(id: string): string | null {
  const dir = jobInputDir(id);
  try {
    const f = fs.readdirSync(dir).find((n) => n.startsWith("source."));
    return f ? path.join(dir, f) : null;
  } catch {
    return null;
  }
}

/** Locate the Claude Code executable for spawning a headless agent. */
export function resolveClaudeBin(): string {
  if (process.env.CLAUDE_BIN && fs.existsSync(process.env.CLAUDE_BIN)) {
    return process.env.CLAUDE_BIN;
  }
  const candidates = [
    path.join(os.homedir(), ".local", "bin", "claude.exe"),
    path.join(os.homedir(), ".local", "bin", "claude"),
    path.join(os.homedir(), "AppData", "Local", "Programs", "claude", "claude.exe"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return process.platform === "win32" ? "claude.exe" : "claude"; // hope it's on PATH
}

export function resolvePythonBin(): string {
  return process.env.PYTHON_BIN || "python";
}

/** Claude Code on Windows needs a git-bash for its Bash tool. Locate bash.exe. */
export function resolveGitBash(): string | undefined {
  if (process.platform !== "win32") return undefined;
  if (process.env.CLAUDE_CODE_GIT_BASH_PATH && fs.existsSync(process.env.CLAUDE_CODE_GIT_BASH_PATH)) {
    return process.env.CLAUDE_CODE_GIT_BASH_PATH;
  }
  const candidates = [
    "C:\\Program Files\\Git\\bin\\bash.exe",
    "D:\\Git\\bin\\bash.exe",
    "C:\\Program Files (x86)\\Git\\bin\\bash.exe",
    "C:\\msys64\\usr\\bin\\bash.exe",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

export function ensureDirs() {
  for (const d of [INPUT_DIR, OUTPUT_DIR, WORK_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

/** Generate the next job id of the form job-DDMM-N (N = Nth job of the day). */
export function nextJobId(now: Date = new Date()): string {
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const prefix = `job-${dd}${mm}`;
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;
  for (const base of [OUTPUT_DIR, INPUT_DIR]) {
    try {
      for (const name of fs.readdirSync(base)) {
        const m = name.match(re);
        if (m) max = Math.max(max, parseInt(m[1], 10));
      }
    } catch {
      /* dir may not exist yet */
    }
  }
  return `${prefix}-${max + 1}`;
}
