import { expect, test } from "vitest";
import { JobQueue, type JobPlan, type Kind, type Report, type Result } from "./jobs";

const result: Result = { name: "a.csv", content: "time\n", type: "text/csv", summary: "" };
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup() {
  const saved: Result[] = [];
  const queue = new JobQueue((done) => saved.push(done));
  const runs: { report: Report; signal: AbortSignal; finish: (r: Result) => void; fail: (e: Error) => void }[] = [];
  const plan = (kind: Kind, same: string): JobPlan => ({
    kind, same, place: "", period: "", steps: [{ id: "s", label: "", source: "", total: 2, unit: "years" }],
    run: (report, signal) => new Promise((finish, fail) => {
      runs.push({ report, signal, finish, fail });
      signal.addEventListener("abort", () => fail(new Error("aborted")));
    }),
  });
  const states = () => queue.list().map((job) => job.state).join();
  return { queue, runs, saved, plan, states };
}

test("one PV job at a time, and prices do not wait for it", async () => {
  const { queue, runs, saved, plan, states } = setup();
  queue.add(plan("pv", "a"));
  queue.add(plan("pv", "a")); // the same download again is ignored
  queue.add(plan("pv", "b"));
  queue.add(plan("prices", "a"));
  queue.add(plan("dataset", "a")); // needs CAMS too
  expect(states()).toBe("running,queued,running,queued");
  runs[0].finish(result);
  await settled();
  expect(states()).toBe("done,running,running,queued");
  expect(saved).toEqual([result]);
});

test("a stopped or failed job lets the next one start and can be tried again", async () => {
  const { queue, runs, saved, plan, states } = setup();
  for (const same of ["a", "b", "c"]) queue.add(plan("pv", same));
  queue.stop(1);
  expect(runs[0].signal.aborted).toBe(true);
  await settled();
  expect(states()).toBe("stopped,running,queued");
  queue.stop(3); // before it started
  runs[1].report("s")({ done: 1, note: "x" });
  runs[1].fail(new Error("CAMS did not answer."));
  await settled();
  expect(states()).toBe("stopped,failed,stopped");
  expect(queue.list()[1]).toMatchObject({ error: "CAMS did not answer.", steps: [{ state: "problem", done: 1 }] });
  queue.retry(2);
  expect(states()).toBe("stopped,stopped,running");
  expect(queue.list()[2]).toMatchObject({ error: "", steps: [{ state: "waiting", done: 0 }] });
  expect(saved).toEqual([]);
});

test("a step follows its reports", () => {
  const { queue, runs, plan } = setup();
  queue.add(plan("weather", "a"));
  const step = () => queue.list()[0].steps[0];
  runs[0].report("s")({ done: 0, note: "Downloading 2024" });
  expect(step()).toMatchObject({ state: "active", note: "Downloading 2024" });
  runs[0].report("s")({ done: 2 });
  expect(step()).toMatchObject({ state: "done", note: "" });
});
