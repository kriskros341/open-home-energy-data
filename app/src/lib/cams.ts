import { earlierOf, laterOf } from "./dates";
import type { StepReport } from "./jobs";
import type { Period } from "./settings";

/**
 * The Atmosphere Data Store accepts requests straight from a web page, so the key goes from the browser
 * only there and never through the server of the app.
 * https://ads.atmosphere.copernicus.eu/how-to-api
 */
const API = "https://ads.atmosphere.copernicus.eu/api/retrieve/v1";
const DATASET = "cams-solar-radiation-timeseries";
export const ADS = "https://ads.atmosphere.copernicus.eu";
export const ADS_PROFILE = `${ADS}/profile`;
export const ADS_TERMS = `${ADS}/datasets/${DATASET}?tab=download`;

/** Each calendar year is one request that waits in a queue. */
export const MAX_YEARS = 7;

const POLL = 4000; // ms
const PAUSE = 30_000; // ms, before a refused request is sent again
const TRIES = 20;

export class LinkedError extends Error {
  constructor(message: string, readonly link: { href: string; text: string }) {
    super(message);
  }
}

export type KeyState = "none" | "checking" | "valid" | "rejected" | "unreachable";

const STORED = "cams-key";
export const storedKey = () => sessionStorage.getItem(STORED) ?? localStorage.getItem(STORED);

export function storeKey(key: string | null, remember: boolean) {
  sessionStorage.removeItem(STORED);
  localStorage.removeItem(STORED);
  if (key) (remember ? localStorage : sessionStorage).setItem(STORED, key);
}

/** The key in `#cams_key=...`, and what is left of the address without it. */
export function splitKey(hash: string): { key: string | null; rest: string } {
  const parts = new URLSearchParams(hash.replace(/^#/, ""));
  const key = parts.get("cams_key")?.trim() || null;
  parts.delete("cams_key");
  return { key, rest: parts.size ? `#${parts}` : "" };
}

/**
 * A browser never sends the part of the address after # to the server, unlike the part after ?, so the key
 * still goes only to the Atmosphere Data Store. It is kept for this tab and taken out of the address, so
 * that the address can be copied. A key remembered in the browser stays there.
 */
export function takeKeyFromAddress(): boolean {
  if (!location.hash.includes("cams_key=")) return false;
  const { key, rest } = splitKey(location.hash);
  if (key) sessionStorage.setItem(STORED, key);
  history.replaceState(null, "", location.pathname + location.search + rest);
  return key !== null;
}

export async function checkKey(key: string): Promise<KeyState> {
  try {
    const answer = await fetch(`${API}/jobs?limit=1`, { headers: { "PRIVATE-TOKEN": key } });
    return answer.ok ? "valid" : answer.status === 401 || answer.status === 403 ? "rejected" : "unreachable";
  } catch {
    return "unreachable";
  }
}

async function ask(url: string, key: string, signal: AbortSignal, body?: object) {
  const answer = await fetch(url, {
    signal, method: body ? "POST" : "GET", body: body && JSON.stringify(body),
    headers: { "PRIVATE-TOKEN": key, ...(body && { "Content-Type": "application/json" }) },
  }).catch((error) => {
    if (signal.aborted) throw error;
    throw new Error("CAMS did not answer. Check your connection and try again.");
  });
  const json = await answer.json().catch(() => ({}));
  if (answer.ok) return json;
  const detail = `${json.title ?? ""} ${json.detail ?? ""}`;
  if (/licen/i.test(detail)) {
    throw new LinkedError("CAMS needs you to accept its terms of use first, at the bottom of the download page.", { href: ADS_TERMS, text: "Open the terms" });
  }
  if (answer.status === 401) throw new Error("CAMS did not accept the key. Add it again.");
  throw new Error(`CAMS refused the request (${answer.status}). ${String(json.detail ?? json.title ?? "").slice(0, 200)}`);
}

const wait = (signal: AbortSignal, time = POLL) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, time);
  signal.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

/** Mean irradiance of each quarter in W/m2. `time` is the start of the quarter. */
export interface Irradiance {
  time: number[];
  ghi: number[];
  dni: number[];
  dhi: number[];
}

/** CAMS gives energies of a quarter in Wh/m2. A value that is missing becomes NaN. */
export function readCams(text: string): Irradiance {
  const lines = text.split("\n");
  const head = lines.findLast((line) => line.startsWith("#"))!.replace(/^#\s*/, "").split(";").map((name) => name.trim());
  const [ghi, dni, dhi] = ["GHI", "BNI", "DHI"].map((name) => head.indexOf(name));
  if (Math.min(ghi, dni, dhi) < 0) throw new Error("The file from CAMS has another format than expected.");
  const power = (cell: string) => (cell.trim() ? 4 * Number(cell) : NaN);
  const result: Irradiance = { time: [], ghi: [], dni: [], dhi: [] };
  for (const line of lines) {
    if (!line.trim() || line.startsWith("#")) continue;
    const cells = line.split(";");
    result.time.push(Date.parse(`${cells[0].slice(0, 19)}Z`));
    result.ghi.push(power(cells[ghi]));
    result.dni.push(power(cells[dni]));
    result.dhi.push(power(cells[dhi]));
  }
  return result;
}

/** Kept until the page is closed, so that another tilt does not wait in the queue again. */
const downloaded = new Map<string, Irradiance>();

async function year(key: string, lat: number, lon: number, height: number | null, from: string, to: string, report: StepReport, signal: AbortSignal): Promise<Irradiance> {
  const name = [lat, lon, height, from, to].join();
  const known = downloaded.get(name);
  if (known) return known;
  for (let attempt = 1; ; attempt++) {
    const job = await finished(key, lat, lon, height, from, to, report, signal);
    if (job.status === "successful") {
      const data = await result(job.url, key, from.slice(0, 4), report, signal);
      downloaded.set(name, data);
      return data;
    }
    if (job.status !== "rejected") throw new Error(`CAMS could not prepare ${from} to ${to}.`);
    if (attempt === TRIES) throw new Error("CAMS refused the request, because others with your key are still waiting. Try again later.");
    report({ note: "CAMS is busy with another request of your key. Trying again soon" });
    await wait(signal, PAUSE);
  }
}

async function finished(key: string, lat: number, lon: number, height: number | null, from: string, to: string, report: StepReport, signal: AbortSignal): Promise<{ status: string; url: string }> {
  const year = from.slice(0, 4);
  // The same request as in `reproduce/pv_pipeline_CAMS`.
  let job = await ask(`${API}/processes/${DATASET}/execution`, key, signal, { inputs: {
    sky_type: "observed_cloud", location: { latitude: lat, longitude: lon }, altitude: [String(height ?? -999)], // -999 lets CAMS find it
    date: [`${from}/${to}`], time_step: "15minute", time_reference: "universal_time", data_format: "csv",
  } });
  const url = `${API}/jobs/${job.jobID}`;
  try {
    while (job.status === "accepted" || job.status === "running") {
      report({ note: job.status === "accepted" ? `${year} is waiting in the queue of CAMS` : `CAMS is preparing ${year}` });
      await wait(signal);
      job = await ask(url, key, signal);
    }
  } catch (error) {
    if (signal.aborted) void fetch(url, { method: "DELETE", headers: { "PRIVATE-TOKEN": key } }).catch(() => {});
    throw error;
  }
  return { status: job.status, url };
}

async function result(url: string, key: string, year: string, report: StepReport, signal: AbortSignal): Promise<Irradiance> {
  report({ note: `Downloading ${year}` });
  const file = new URL((await ask(`${url}/results`, key, signal)).asset.value.href);
  // The finished file is public and needs no key. Its server answers only the pages of some domains,
  // github.io among them, so elsewhere it goes through `vite.config.ts`.
  const direct = typeof location === "undefined" || location.hostname.endsWith(".github.io"); // no page in `scripts/dataset.mjs`
  const answer = await fetch(direct ? file : `/cams-files${file.pathname}${file.search}`, { signal })
    .catch((error) => {
      if (signal.aborted) throw error;
      throw new Error("The file from CAMS could not be downloaded. Check your connection and try again.");
    });
  if (!answer.ok) throw new Error(`The file from CAMS could not be downloaded (${answer.status}).`);
  return readCams(await answer.text());
}

export async function fetchIrradiance(key: string, lat: number, lon: number, height: number | null, period: Period, report: StepReport, signal: AbortSignal): Promise<Irradiance> {
  const years: number[] = [];
  for (let y = Number(period.start.slice(0, 4)); y <= Number(period.end.slice(0, 4)); y++) years.push(y);
  const parts: Irradiance[] = [];
  // CAMS refuses several requests at once.
  for (const y of years) {
    report({ done: parts.length, total: years.length, note: `Asking CAMS for ${y}` });
    parts.push(await year(key, lat, lon, height, laterOf(period.start, `${y}-01-01`), earlierOf(period.end, `${y}-12-31`), report, signal));
  }
  report({ done: parts.length });
  return {
    time: parts.flatMap((p) => p.time), ghi: parts.flatMap((p) => p.ghi),
    dni: parts.flatMap((p) => p.dni), dhi: parts.flatMap((p) => p.dhi),
  };
}
