import { useEffect, useRef, useState } from "react";
import { isActive, queue, save, useJobs, type Job, type Kind, type Step } from "./lib/jobs";

const KINDS: Record<Kind, string> = { pv: "PV", weather: "Weather", prices: "Prices", dataset: "Whole dataset" };
const STATES: Record<Job["state"], string> = {
  queued: "In the queue", running: "Running", done: "Saved", failed: "Failed", stopped: "Stopped" };

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

function StepRow({ step, now, over }: { step: Step; now: number; over: boolean }) {
  const { label, source, done, total, unit, state, note, since } = step;
  const count = state === "waiting" ? (over ? "Not started" : "Waiting") : unit ? `${done} of ${total} ${unit}` : state === "done" ? "Ready" : "";
  return (
    <li className={`step ${state}${over ? " over" : ""}`}>
      <span className="step-name">{label} <em>{source}</em></span>
      <span className="step-count">{count}</span>
      <div className="bar" role="progressbar" aria-label={`${label}, ${source}`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <i style={{ width: `${(100 * done) / total}%` }} />
        {state === "active" && !over && <i className="now" style={{ width: `${100 / total}%` }} />}
      </div>
      {note && !(over && state === "active") && <span className="step-note">{note}{state === "active" && <span className="time"> {clock(now - since)}</span>}</span>}
    </li>
  );
}

function JobCard({ job, now }: { job: Job; now: number }) {
  const active = isActive(job);
  const { comparison } = job.result ?? {};
  const steps = job.state === "done" ? job.steps.filter((step) => step.state === "problem") : job.steps;
  return (
    <li className={`job ${job.state}`}>
      <header>
        <div>
          <h3>{KINDS[job.kind]}, {job.place}</h3>
          <p>{job.period}</p>
          {job.detail && <p>{job.detail}</p>}
        </div>
        <span className="job-state" role="status">{STATES[job.state]}</span>
      </header>
      {job.state === "queued" && <p>It starts after the job before it.</p>}
      {job.state !== "queued" && steps.length > 0 && <ul>{steps.map((step) => <StepRow key={step.id} step={step} now={now} over={!active} />)}</ul>}
      {job.started > 0 && <p className="total">{active ? "Total time" : "It took"} <span className="time">{clock((active ? now : job.ended) - job.started)}</span></p>}
      {job.result && <p>{job.result.summary}</p>}
      {comparison && <p>
        Energy {Math.abs(comparison.energy).toFixed(1)} % {comparison.energy < 0 ? "lower" : "higher"} than in PVGIS 6
        {comparison.days !== null && `, correlation of days ${comparison.days.toFixed(2)}`}.
      </p>}
      {job.error && <p className="problem">{job.error} {job.link && <a href={job.link.href} target="_blank" rel="noreferrer">{job.link.text}</a>}</p>}
      <div className="job-buttons">
        {active && <button type="button" className="secondary" onClick={() => queue.stop(job.id)}>Stop</button>}
        {job.result && <button type="button" className="secondary" onClick={() => save(job.result!.name, job.result!.content, job.result!.type)}>Save again</button>}
        {(job.state === "failed" || job.state === "stopped") && <button type="button" className="secondary" onClick={() => queue.retry(job.id)}>Try again</button>}
        {!active && <button type="button" className="secondary" onClick={() => queue.remove(job.id)}>Remove</button>}
      </div>
    </li>
  );
}

/** What runs, then what waits in the order it will start, then the newest results. */
const inOrder = (jobs: Job[]) => [
  ...jobs.filter((job) => job.state === "running"), ...jobs.filter((job) => job.state === "queued"),
  ...jobs.filter((job) => !isActive(job)).toReversed()];

export function Jobs() {
  const jobs = useJobs();
  const box = useRef<HTMLElement>(null);
  const [now, setNow] = useState(Date.now);
  const working = jobs.some(isActive);
  const newest = jobs.at(-1)?.id;

  useEffect(() => {
    if (!working) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    // The jobs live only in this page.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => { clearInterval(tick); removeEventListener("beforeunload", warn); };
  }, [working]);

  useEffect(() => {
    if (newest) box.current?.scrollIntoView({ block: "nearest" });
  }, [newest]);

  if (!jobs.length) return null;
  return (
    <section ref={box} className="jobs" aria-label="Jobs">
      <h2>Jobs</h2>
      {working && <p className="hint">Keep this page open. You can choose another place in the meantime.</p>}
      <ul>{inOrder(jobs).map((job) => <JobCard key={job.id} job={job} now={now} />)}</ul>
    </section>
  );
}
