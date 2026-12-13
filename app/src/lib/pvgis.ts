import type { Irradiance } from "./cams";
import { earlierOf, laterOf } from "./dates";
import type { StepReport } from "./jobs";
import type { Panel, Period } from "./settings";

/** PVGIS 6, the public beta, with the settings of `reproduce/pv_pipeline_CAMS`. */
const URL_PVGIS = "https://photovoltaic-geographic-information-system.ec.europa.eu/api/v6/power/broadband";
const PVGIS_FROM = "2014-01-01";
const PVGIS_TO = "2025-12-31";
const HOUR = 3_600_000;
const FEWEST_DAYS = 14; // a correlation of fewer days says little

export interface Comparison {
  from: string;
  to: string;
  energy: number; // %, CAMS2PV against PVGIS 6
  days: number | null; // correlation of the daily energy
}

/** W, the moment HH:10 of each hour. An hour without a satellite image is NaN. */
async function year(lat: number, lon: number, panel: Panel, from: string, to: string, signal: AbortSignal): Promise<number[]> {
  const query = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), surface_tilt: String(panel.tilt), surface_orientation: String(panel.azimuth),
    albedo: String(panel.albedo), "peak-power": "1", system_efficiency: String(1 - panel.loss / 100),
    photovoltaic_module: "cSi:Free standing", irradiance_source: "SARAH-3", timezone: "UTC", frequency: "Hourly",
    start_time: `${from}T00:00:00`, end_time: `${to}T23:59:59`,
  });
  const answer = await fetch(`${URL_PVGIS}?${query}`, { signal });
  if (!answer.ok) throw new Error(`PVGIS answered ${answer.status}`);
  // PVGIS writes empty hours as NaN, which is not JSON.
  const { power } = JSON.parse((await answer.text()).replace(/\bNaN\b/g, "null")) as { power: (number | null)[] };
  return power.map((p) => (p === null ? NaN : Math.max(0, p) * panel.peakPower));
}

export function compare(light: Irradiance, watts: number[], reference: Map<number, number>): Pick<Comparison, "energy" | "days"> | null {
  let [ours, theirs] = [0, 0];
  const days = new Map<number, { ours: number; theirs: number; hours: number }>();
  light.time.forEach((time, i) => {
    const p = reference.get(time); // only full hours, so the quarter HH:00-HH:15
    if (p === undefined || Number.isNaN(p) || Number.isNaN(watts[i])) return;
    ours += watts[i];
    theirs += p;
    const day = Math.floor(time / (24 * HOUR));
    const sum = days.get(day) ?? { ours: 0, theirs: 0, hours: 0 };
    days.set(day, { ours: sum.ours + watts[i], theirs: sum.theirs + p, hours: sum.hours + 1 });
  });
  if (!theirs) return null;
  const full = [...days.values()].filter((d) => d.hours === 24);
  const mean = (pick: "ours" | "theirs") => full.reduce((s, d) => s + d[pick], 0) / full.length;
  const [a, b] = [mean("ours"), mean("theirs")];
  const sum = (f: (d: { ours: number; theirs: number }) => number) => full.reduce((s, d) => s + f(d), 0);
  const correlation = sum((d) => (d.ours - a) * (d.theirs - b)) / Math.sqrt(sum((d) => (d.ours - a) ** 2) * sum((d) => (d.theirs - b) ** 2));
  return { energy: 100 * (ours / theirs - 1), days: full.length >= FEWEST_DAYS ? correlation : null };
}

/** The part of the period that PVGIS has, or null. */
export function pvgisPeriod(period: Period): Period | null {
  const part = { start: laterOf(period.start, PVGIS_FROM), end: earlierOf(period.end, PVGIS_TO) };
  return part.start > part.end ? null : part;
}

/** `period` comes from `pvgisPeriod`. Null when PVGIS has no data for the place. */
export async function compareWithPvgis(place: { lat: number; lon: number }, panel: Panel, period: Period, light: Irradiance, watts: number[], report: StepReport, signal: AbortSignal): Promise<Comparison | null> {
  const { start: from, end: to } = period;
  let done = 0;
  const reference = new Map<number, number>();
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
    report({ done: done++, note: `Downloading ${y}` });
    const start = laterOf(from, `${y}-01-01`);
    const power = await year(place.lat, place.lon, panel, start, earlierOf(to, `${y}-12-31`), signal);
    power.forEach((p, i) => reference.set(Date.parse(start) + i * HOUR, p));
  }
  report({ done });
  const result = compare(light, watts, reference);
  return result && { from, to, ...result };
}
