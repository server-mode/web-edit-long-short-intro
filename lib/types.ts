export type Config = {
  language: string;
  autoLength: boolean;
  clipMin: number;
  clipMax: number;
  targetClips: number;
  srt: boolean;
  concurrency: number;
  effect: boolean; // add intro/outro/frame + AI voice effect pass
  voiceGender: "female" | "male";
  timelineEdit: boolean; // review & adjust boundaries on a timeline before exporting
};

export const DEFAULT_CONFIG: Config = {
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

export const LANGUAGES: { value: string; label: string }[] = [
  { value: "vi", label: "Tiếng Việt" },
  { value: "en", label: "English" },
  { value: "auto", label: "Tự động nhận diện" },
  { value: "ja", label: "日本語" },
  { value: "ko", label: "한국어" },
  { value: "zh", label: "中文" },
  { value: "fr", label: "Français" },
];

export type Clip = {
  name: string;
  title: string;
  file: string;
  fx?: string | null; // styled (effect) version, if rendered
  poster?: string | null;
  srt?: string | null;
  duration?: number;
  duration_mmss?: string;
  start?: number; // source-time in/out (for timeline editing)
  end?: number;
};

export type Usage = {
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

export const EMPTY_USAGE: Usage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
  turns: 0,
};

export type SystemStats = {
  cpu: { usage: number; cores: number };
  ram: { usedGB: number; totalGB: number; usage: number };
  gpus: { name: string; utilGpu: number; memUsed: number; memTotal: number; temp: number; power?: number }[];
};

export type Ev = {
  t: number;
  kind: string;
  message: string;
  phase?: string;
  percent?: number;
  usage?: Usage;
};

export type Stage = "queued" | "uploading" | "processing" | "done" | "error";

export type ClientJob = {
  localId: string;
  jobId?: string;
  fileName: string;
  stage: Stage;
  uploadPct: number;
  phase: string;
  percent: number;
  message: string;
  events: Ev[];
  clips: Clip[];
  usage: Usage;
  error?: string;
  startedAt?: number;
  finishedAt?: number;
  config: Config;
  exported?: boolean; // timeline-edit: final export done
};
