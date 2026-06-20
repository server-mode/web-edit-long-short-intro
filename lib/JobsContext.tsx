"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  type ClientJob,
  type Config,
  type SystemStats,
  type Ev,
  DEFAULT_CONFIG,
  EMPTY_USAGE,
} from "./types";

type Ctx = {
  jobs: ClientJob[];
  settings: Config;
  setSettings: (c: Config) => void;
  enqueueFiles: (files: File[]) => void;
  removeJob: (localId: string) => void;
  retryJob: (localId: string) => void;
  exportJob: (localId: string, clips: { name: string; title: string; start: number; end: number }[]) => void;
  system: SystemStats | null;
  activeCount: number;
};

const JobsCtx = createContext<Ctx | null>(null);
export const useJobs = () => {
  const v = useContext(JobsCtx);
  if (!v) throw new Error("useJobs must be used within JobsProvider");
  return v;
};

const rid = () =>
  (globalThis.crypto?.randomUUID?.() ?? "j" + Math.random().toString(36).slice(2, 10));

export function JobsProvider({ children }: { children: React.ReactNode }) {
  const jobsRef = useRef<ClientJob[]>([]);
  const [, setTick] = useState(0);
  const [settings, setSettingsState] = useState<Config>(DEFAULT_CONFIG);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [system, setSystem] = useState<SystemStats | null>(null);

  const filesRef = useRef<Map<string, File>>(new Map());
  const esMap = useRef<Map<string, EventSource>>(new Map());

  const persist = () => {
    try {
      localStorage.setItem(
        "hs-jobs",
        JSON.stringify(jobsRef.current.map((j) => ({ ...j, events: j.events.slice(-60) }))),
      );
    } catch {
      /* ignore quota */
    }
  };
  const commit = useCallback(() => {
    setTick((t) => t + 1);
    persist();
  }, []);

  const getJob = (localId: string) => jobsRef.current.find((j) => j.localId === localId);
  const setJob = (localId: string, patch: Partial<ClientJob>) => {
    jobsRef.current = jobsRef.current.map((j) => (j.localId === localId ? { ...j, ...patch } : j));
    commit();
  };

  const openES = useCallback((localId: string, jobId: string) => {
    const es = new EventSource(`/api/jobs/${jobId}/events`);
    esMap.current.set(localId, es);
    es.onmessage = (e) => {
      let ev: Ev;
      try {
        ev = JSON.parse(e.data);
      } catch {
        return;
      }
      if (ev.kind === "usage" && ev.usage) {
        setJob(localId, { usage: ev.usage });
        return;
      }
      const job = getJob(localId);
      const events = [...(job?.events ?? []).slice(-400), ev];
      const patch: Partial<ClientJob> = { events };
      if (ev.phase) patch.phase = ev.phase;
      if (typeof ev.percent === "number") patch.percent = ev.percent;
      if (ev.message) patch.message = ev.message;
      if (ev.kind === "error") {
        patch.stage = "error";
        patch.error = ev.message;
        patch.finishedAt = Date.now();
      }
      setJob(localId, patch);
    };
    es.addEventListener("end", async () => {
      es.close();
      esMap.current.delete(localId);
      try {
        const r = await fetch(`/api/jobs/${jobId}`);
        const j = await r.json();
        const patch: Partial<ClientJob> = { finishedAt: Date.now() };
        if (j.usage) patch.usage = j.usage;
        if (j.clips?.length) {
          patch.clips = j.clips;
          patch.stage = "done";
          patch.percent = 100;
          patch.exported = !!j.exported;
        } else {
          patch.stage = "error";
          patch.error = j.error || "Không tạo được clip";
        }
        setJob(localId, patch);
      } catch (err) {
        setJob(localId, { stage: "error", error: String(err), finishedAt: Date.now() });
      }
      pump();
    });
  }, []);

  const startUpload = useCallback((localId: string) => {
    const job = getJob(localId);
    const file = filesRef.current.get(localId);
    if (!job || !file) {
      setJob(localId, { stage: "error", error: "Mất file nguồn" });
      return;
    }
    setJob(localId, { stage: "uploading", uploadPct: 0, message: "Đang tải lên…" });
    const form = new FormData();
    form.append("file", file);
    form.append("config", JSON.stringify(job.config));
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setJob(localId, { uploadPct: (e.loaded / e.total) * 100 });
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const res = JSON.parse(xhr.responseText);
        filesRef.current.delete(localId);
        setJob(localId, {
          jobId: res.jobId,
          stage: "processing",
          uploadPct: 100,
          startedAt: Date.now(),
          message: "Khởi động Claude Code…",
        });
        openES(localId, res.jobId);
      } else {
        let m = "Tải lên thất bại";
        try {
          m = JSON.parse(xhr.responseText).error || m;
        } catch {}
        setJob(localId, { stage: "error", error: m, finishedAt: Date.now() });
        pump();
      }
    };
    xhr.onerror = () => {
      setJob(localId, { stage: "error", error: "Lỗi mạng khi tải lên", finishedAt: Date.now() });
      pump();
    };
    xhr.open("POST", "/api/upload");
    xhr.send(form);
  }, [openES]);

  const pump = useCallback(() => {
    const active = jobsRef.current.filter(
      (j) => j.stage === "uploading" || j.stage === "processing",
    ).length;
    let slots = settingsRef.current.concurrency - active;
    if (slots <= 0) return;
    for (const j of jobsRef.current) {
      if (slots <= 0) break;
      if (j.stage === "queued") {
        slots--;
        startUpload(j.localId);
      }
    }
  }, [startUpload]);

  const enqueueFiles = useCallback(
    (files: File[]) => {
      const cfg = settingsRef.current;
      const created: ClientJob[] = files.map((f) => ({
        localId: rid(),
        fileName: f.name,
        stage: "queued",
        uploadPct: 0,
        phase: "transcribe",
        percent: 0,
        message: "Trong hàng đợi…",
        events: [],
        clips: [],
        usage: { ...EMPTY_USAGE },
        config: cfg,
      }));
      created.forEach((j, i) => filesRef.current.set(j.localId, files[i]));
      jobsRef.current = [...jobsRef.current, ...created];
      commit();
      pump();
    },
    [commit, pump],
  );

  const removeJob = useCallback((localId: string) => {
    const es = esMap.current.get(localId);
    if (es) {
      es.close();
      esMap.current.delete(localId);
    }
    filesRef.current.delete(localId);
    jobsRef.current = jobsRef.current.filter((j) => j.localId !== localId);
    commit();
  }, [commit]);

  const retryJob = useCallback(() => {}, []); // reserved for future

  const exportJob = useCallback(
    async (localId: string, clips: { name: string; title: string; start: number; end: number }[]) => {
      const job = getJob(localId);
      if (!job?.jobId) return;
      const jobId = job.jobId;
      setJob(localId, { stage: "processing", phase: "cut", percent: 1, message: "Bắt đầu xuất video…", error: undefined });
      try {
        const r = await fetch(`/api/jobs/${jobId}/export`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ clips }),
        });
        if (!r.ok) {
          const e = await r.json().catch(() => ({}));
          setJob(localId, { stage: "error", error: e.error || "Xuất video lỗi" });
          return;
        }
      } catch (e) {
        setJob(localId, { stage: "error", error: String(e) });
        return;
      }
      const t0 = Date.now();
      const poll = async () => {
        try {
          const r = await fetch(`/api/jobs/${jobId}`);
          const j = await r.json();
          const patch: Partial<ClientJob> = {};
          if (j.phase) patch.phase = j.phase;
          if (typeof j.percent === "number") patch.percent = j.percent;
          if (j.message) patch.message = j.message;
          if (j.finished) {
            if (j.error && !j.clips?.length) {
              setJob(localId, { ...patch, stage: "error", error: j.error });
            } else {
              setJob(localId, { ...patch, stage: "done", clips: j.clips || [], exported: true, percent: 100, finishedAt: Date.now() });
            }
            return;
          }
          setJob(localId, { ...patch, stage: "processing" });
        } catch {}
        if (Date.now() - t0 < 60 * 60 * 1000) setTimeout(poll, 1200);
      };
      setTimeout(poll, 1200);
    },
    [],
  );

  const setSettings = useCallback((c: Config) => {
    setSettingsState(c);
    settingsRef.current = c;
    try {
      localStorage.setItem("hs-settings", JSON.stringify(c));
    } catch {}
  }, []);

  // hydrate settings + jobs once
  useEffect(() => {
    try {
      const s = localStorage.getItem("hs-settings");
      if (s) setSettings({ ...DEFAULT_CONFIG, ...JSON.parse(s) });
      const j = localStorage.getItem("hs-jobs");
      if (j) {
        const arr: ClientJob[] = JSON.parse(j);
        // queued/uploading jobs can't resume (file is gone); keep the rest
        const restored = arr
          .filter((x) => x.stage !== "queued" && x.stage !== "uploading")
          .map((x) => ({ ...x, events: x.events ?? [] }));
        jobsRef.current = restored;
        commit();
        restored.forEach((x) => {
          if (x.stage === "processing" && x.jobId) openES(x.localId, x.jobId);
        });
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // hardware monitor (always while app open)
  useEffect(() => {
    let alive = true;
    let timer: any;
    const tick = async () => {
      try {
        const r = await fetch("/api/stats");
        const j = await r.json();
        if (alive) setSystem(j);
      } catch {}
      if (alive) timer = setTimeout(tick, 2000);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const activeCount = jobsRef.current.filter(
    (j) => j.stage === "uploading" || j.stage === "processing" || j.stage === "queued",
  ).length;

  return (
    <JobsCtx.Provider
      value={{
        jobs: jobsRef.current,
        settings,
        setSettings,
        enqueueFiles,
        removeJob,
        retryJob,
        exportJob,
        system,
        activeCount,
      }}
    >
      {children}
    </JobsCtx.Provider>
  );
}
