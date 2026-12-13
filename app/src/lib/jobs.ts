import { useSyncExternalStore } from "react";
import { LinkedError } from "./cams";
import type { Comparison } from "./pvgis";

export type Kind = "pv" | "weather" | "prices" | "dataset";

const LANES: Record<Kind, string> = { pv: "cams", dataset: "cams", weather: "open-meteo", prices: "smard" };

export interface StepPlan {
  id: string;
  label: string;
  source: string;
  total: number;
  unit: string; // plural, "" when there is nothing to count
}

export interface Step extends StepPlan {
  done: number;
  state: "waiting" | "active" | "done" | "problem";
  note: string;
  since: number; // ms, when the note was written
}

/** A step begins with its first report and ends when `done` reaches its total. */
export type StepReport = (change: { done?: number; total?: number; note?: string; problem?: boolean }) => void;
export type Report = (step: string) => StepReport;

export interface Result {
  name: string;
  content: string | Uint8Array;
  type: string;
  summary: string;
  comparison?: Comparison;
  pv?: string; // `samePv` of the compared PV
}

export interface JobPlan {
  kind: Kind;
  place: string;
  period: string;
  detail?: string; // tells apart two jobs for one place
  same: string; // equal for two downloads of the same data
  steps: StepPlan[];
  requests?: number; // to Open-Meteo
  run: (report: Report, signal: AbortSignal) => Promise<Result>;
}

export interface Job extends Omit<JobPlan, "steps" | "requests"> {
  id: number;
  state: "queued" | "running" | "done" | "failed" | "stopped";
  steps: Step[];
  error: string;
  started: number; // ms, 0 before
  ended: number;
  link?: LinkedError["link"];
  result?: Result;
}

export const isActive = (job: Job) => job.state === "queued" || job.state === "running";

/**
 * Jobs that use CAMS run one at a time, because it refuses several requests of one key. Weather and
 * prices have other sources, so they do not wait for them.
 */
export class JobQueue {
  private jobs: Job[] = []; // the newest last
  private controls = new Map<number, AbortController>();
  private listeners = new Set<() => void>();
  private next = 1;

  constructor(private onDone: (result: Result) => void) {}

  list = () => this.jobs;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  add(plan: JobPlan) {
    if (this.jobs.some((job) => isActive(job) && job.kind === plan.kind && job.same === plan.same)) return;
    this.set([...this.jobs, this.fresh(plan, this.next++)]);
    this.startNext();
  }

  /** At the end of the queue again. What CAMS already gave is kept, so only the rest is downloaded. */
  retry(id: number) {
    const job = this.jobs.find((j) => j.id === id);
    if (!job || isActive(job)) return;
    this.set(this.jobs.filter((j) => j.id !== id));
    this.add(job);
  }

  stop(id: number) {
    this.change(id, (job) => (isActive(job) ? { state: "stopped", ended: Date.now() } : {}));
    this.controls.get(id)?.abort();
    this.startNext();
  }

  remove(id: number) {
    this.set(this.jobs.filter((job) => job.id !== id || isActive(job)));
  }

  private fresh = (plan: JobPlan, id: number): Job => ({
    kind: plan.kind, place: plan.place, period: plan.period, detail: plan.detail, same: plan.same, run: plan.run, id, state: "queued", error: "", started: 0, ended: 0,
    steps: plan.steps.map(({ id: step, label, source, total, unit }) =>
      ({ id: step, label, source, total, unit, done: 0, state: "waiting", note: "", since: 0 })),
  });

  private set(jobs: Job[]) {
    this.jobs = jobs;
    for (const listener of this.listeners) listener();
  }

  private change(id: number, how: (job: Job) => Partial<Job>) {
    this.set(this.jobs.map((job) => (job.id === id ? { ...job, ...how(job) } : job)));
  }

  private startNext() {
    for (const job of this.jobs) {
      const busy = this.jobs.some((other) => LANES[other.kind] === LANES[job.kind] && this.controls.has(other.id));
      if (job.state === "queued" && !busy) void this.start(job);
    }
  }

  private async start(job: Job) {
    const control = new AbortController();
    this.controls.set(job.id, control);
    this.change(job.id, () => ({ state: "running", started: Date.now() }));
    const report: Report = (step) => ({ note, problem, ...counts }) => {
      if (control.signal.aborted) return;
      this.change(job.id, ({ steps }) => ({ steps: steps.map((old) => {
        if (old.id !== step) return old;
        const now = { ...old, ...counts };
        const state = problem ? "problem" : now.done >= now.total ? "done" : "active";
        const text = note ?? (state === "done" ? "" : old.note);
        return { ...now, state, note: text, since: text === old.note && old.since ? old.since : Date.now() };
      }) }));
    };
    try {
      const result = await job.run(report, control.signal);
      if (!control.signal.aborted) {
        this.change(job.id, () => ({ state: "done", result, ended: Date.now() }));
        this.onDone(result);
      }
    } catch (error) {
      if (!control.signal.aborted) {
        this.change(job.id, ({ steps }) => ({
          state: "failed", ended: Date.now(), error: error instanceof Error ? error.message : "The download failed.",
          link: error instanceof LinkedError ? error.link : undefined,
          steps: steps.map((step) => (step.state === "active" ? { ...step, state: "problem", note: "" } : step)),
        }));
      }
    } finally {
      control.abort(); // when one source fails, the others of the job stop too
      this.controls.delete(job.id);
      this.startNext();
    }
  }
}

export function save(name: string, content: string | Uint8Array, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content as BlobPart], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export const queue = new JobQueue(({ name, content, type }) => save(name, content, type));
export const useJobs = () => useSyncExternalStore(queue.subscribe, queue.list);
