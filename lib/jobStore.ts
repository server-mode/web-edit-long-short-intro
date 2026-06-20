// In-memory job store. Survives Next.js dev HMR by living on globalThis.
// Single-process model (next dev / next start) — fine for a local tool.

export type JobPhase =
  | "queued"
  | "transcribe"
  | "analyze"
  | "cut"
  | "effect"
  | "render"
  | "done"
  | "error";

export type JobConfig = {
  language: string; // 'vi' | 'en' | 'auto' | ...
  autoLength: boolean; // flexible length to keep content complete
  clipMin: number; // minutes
  clipMax: number; // minutes
  targetClips: number; // 0 = auto
  srt: boolean; // export .srt per clip
  concurrency: number; // client-side queue width
  effect: boolean; // intro/outro/frame + AI voice effect pass
  voiceGender: "female" | "male";
  timelineEdit: boolean; // review/adjust on a timeline before exporting
};

export const DEFAULT_CONFIG: JobConfig = {
  language: "vi",
  autoLength: false,
  clipMin: 4,
  clipMax: 6,
  targetClips: 0,
  srt: false,
  concurrency: 1,
  effect: false,
  voiceGender: "female",
  timelineEdit: false,
};

export type ClaudeUsage = {
  model?: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  turns: number;
  costUsd?: number;
  currentTool?: string;
  durationMs?: number;
};

export type JobEvent = {
  t: number; // epoch ms
  kind: "log" | "phase" | "tool" | "assistant" | "error" | "done" | "usage";
  message: string;
  phase?: JobPhase;
  percent?: number;
  usage?: ClaudeUsage;
};

export type ClipInfo = {
  name: string;
  title: string;
  file: string;
  poster?: string;
  start: number;
  end: number;
  duration: number;
  duration_mmss: string;
};

export type Job = {
  id: string;
  fileName: string;
  kind?: "highlight" | "intro";
  config: JobConfig;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  phase: JobPhase;
  percent: number;
  message: string;
  events: JobEvent[];
  clips: ClipInfo[];
  usage: ClaudeUsage;
  error?: string;
  finished: boolean;
  exported?: boolean; // timeline-edit jobs: true once user-triggered export finished
};

type Store = {
  jobs: Map<string, Job>;
  subs: Map<string, Set<(e: JobEvent) => void>>;
};

const g = globalThis as unknown as { __HIGHLIGHT_STORE__?: Store };
const store: Store =
  g.__HIGHLIGHT_STORE__ ?? (g.__HIGHLIGHT_STORE__ = { jobs: new Map(), subs: new Map() });

function emptyUsage(): ClaudeUsage {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    turns: 0,
  };
}

export function createJob(
  id: string,
  fileName: string,
  config: JobConfig = DEFAULT_CONFIG,
  kind: "highlight" | "intro" = "highlight",
): Job {
  const job: Job = {
    id,
    fileName,
    kind,
    config,
    createdAt: Date.now(),
    phase: "queued",
    percent: 0,
    message: "Queued",
    events: [],
    clips: [],
    usage: emptyUsage(),
    finished: false,
  };
  store.jobs.set(id, job);
  store.subs.set(id, new Set());
  return job;
}

export function getJob(id: string): Job | undefined {
  return store.jobs.get(id);
}

export function listJobs(): Job[] {
  return [...store.jobs.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export function markStarted(id: string) {
  const job = store.jobs.get(id);
  if (job && !job.startedAt) job.startedAt = Date.now();
}

export function updateUsage(id: string, patch: Partial<ClaudeUsage>) {
  const job = store.jobs.get(id);
  if (!job) return;
  job.usage = { ...job.usage, ...patch };
  emit(id, { kind: "usage", message: "", usage: job.usage });
}

export function emit(id: string, e: Omit<JobEvent, "t">) {
  const job = store.jobs.get(id);
  if (!job) return;
  const ev: JobEvent = { t: Date.now(), ...e };
  job.events.push(ev);
  if (job.events.length > 2000) job.events.splice(0, job.events.length - 2000);
  if (ev.phase) job.phase = ev.phase;
  if (typeof ev.percent === "number") job.percent = ev.percent;
  if (ev.message) job.message = ev.message;
  if (ev.kind === "error") {
    job.error = ev.message;
    job.phase = "error";
    job.finished = true;
    job.finishedAt = Date.now();
  }
  if (ev.kind === "done") {
    job.phase = "done";
    job.percent = 100;
    job.finished = true;
    job.finishedAt = Date.now();
  }
  for (const fn of store.subs.get(id) ?? []) {
    try {
      fn(ev);
    } catch {
      /* ignore */
    }
  }
}

export function setClips(id: string, clips: ClipInfo[]) {
  const job = store.jobs.get(id);
  if (job) job.clips = clips;
}

export function setExported(id: string, v: boolean) {
  const job = store.jobs.get(id);
  if (job) job.exported = v;
}

export function ensureJob(id: string, fileName: string, config: JobConfig): Job {
  return store.jobs.get(id) ?? createJob(id, fileName, config);
}

export function subscribe(id: string, fn: (e: JobEvent) => void): () => void {
  const set = store.subs.get(id) ?? new Set();
  store.subs.set(id, set);
  set.add(fn);
  return () => set.delete(fn);
}
