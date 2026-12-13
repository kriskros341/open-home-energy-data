import { fetchIrradiance } from "./cams";
import { addDays, DAY, earlierOf, laterOf } from "./dates";
import type { Report, StepReport } from "./jobs";
import { pvPower } from "./pv";
import { count } from "./quota";
import { DAY_AHEAD_MODEL, DAY_AHEAD_START, WEATHER_MODEL, WEATHER_START, type Panel, type Period } from "./settings";
import { clockOf, rateCurrency, smardSeries } from "./zones";

/** The columns are named as in `data/gliwice/hourly/hourly_data.csv`. */
export const WEATHER_VARIABLES = [
  { api: "temperature_2m", column: "temperature", label: "Temperature", unit: "°C" },
  { api: "cloud_cover", column: "cloud_cover", label: "Cloud cover", unit: "%" },
  { api: "wind_speed_10m", column: "wind_speed", label: "Wind speed at 10 m", unit: "m/s" },
  { api: "shortwave_radiation", column: "shortwave_radiation", label: "Shortwave radiation", unit: "W/m²" },
  { api: "direct_radiation", column: "direct_radiation", label: "Direct radiation", unit: "W/m²" },
  { api: "diffuse_radiation", column: "diffuse_radiation", label: "Diffuse radiation", unit: "W/m²" },
] as const;

export type WeatherVariable = (typeof WEATHER_VARIABLES)[number]["column"];

/** Calendar years that the period touches when it is longer by `days`. */
export function yearsIn(period: Period, days = 0): number[] {
  const [first, last] = [period.start, addDays(period.end, days)].map((day) => Number(day.slice(0, 4)));
  return Array.from({ length: Math.max(1, last - first + 1) }, (_, i) => first + i);
}

export const HOUR = 3_600_000;
export const QUARTER = HOUR / 4;

export async function get(url: string, source: string, signal: AbortSignal, inspect?: (answer: Response) => void): Promise<Response> {
  const answer = await fetch(url, { signal }).catch(() => null);
  signal.throwIfAborted();
  if (!answer) throw new Error(`${source} did not answer. Check your connection and try again.`);
  inspect?.(answer);
  if (answer.status === 429) {
    const minutes = Math.ceil(Number(answer.headers.get("Retry-After") ?? 60) / 60);
    const wait = minutes > 90 ? `${Math.ceil(minutes / 60)} hours` : minutes > 1 ? `${minutes} minutes` : "a minute";
    throw new Error(`${source} limits how often it can be asked. Try again in ${wait}.`);
  }
  if (!answer.ok) throw new Error(`${source} has no data for this request (${answer.status}).`);
  return answer;
}

export const stamp = (time: number) => `${new Date(time).toISOString().slice(0, 19).replace("T", " ")}+00:00`;
export const cell = (value: number | null | undefined) => (value == null || Number.isNaN(value) ? "" : String(Number(value.toPrecision(10))));

export type Series = Map<number, number | null>;

async function openMeteo(url: string, model: string, lat: number, lon: number, height: number | null, from: string, to: string,
  names: string[], suffix: string, report: StepReport, signal: AbortSignal): Promise<Record<string, Series>> {
  const series: Record<string, Series> = Object.fromEntries(names.map((name) => [name, new Map()]));
  const years = yearsIn({ start: from, end: to });
  for (const [done, year] of years.entries()) {
    report({ done, total: years.length, note: `Downloading ${year}` });
    const query = new URLSearchParams({
      latitude: String(lat), longitude: String(lon), models: model,
      start_date: laterOf(from, `${year}-01-01`), end_date: earlierOf(to, `${year}-12-31`),
      hourly: names.map((name) => name + suffix).join(), wind_speed_unit: "ms", timezone: "UTC",
    });
    // Without it Open-Meteo finds the height itself. It corrects the temperature to the height and
    // takes the grid cell with the closest one.
    if (height !== null) query.set("elevation", String(height));
    const { hourly } = await (await get(`${url}?${query}`, "Open-Meteo", signal, count)).json();
    hourly.time.forEach((time: string, i: number) => {
      for (const name of names) series[name].set(Date.parse(`${time}Z`), hourly[name + suffix][i]);
    });
  }
  report({ done: years.length });
  return series;
}

export interface WeatherRequest {
  lat: number;
  lon: number;
  height: number | null; // m, null to find it
  period: Period;
  variables: WeatherVariable[];
  measured: boolean;
  forecast: boolean;
}

type Where = Pick<WeatherRequest, "lat" | "lon" | "height">;

export const weatherSeries = ({ lat, lon, height }: Where, names: string[], from: string, to: string, report: StepReport, signal: AbortSignal) =>
  openMeteo("https://archive-api.open-meteo.com/v1/archive", WEATHER_MODEL, lat, lon, height, laterOf(from, WEATHER_START), to, names, "", report, signal);

export const forecastSeries = ({ lat, lon, height }: Where, names: string[], from: string, to: string, report: StepReport, signal: AbortSignal) =>
  openMeteo("https://previous-runs-api.open-meteo.com/v1/forecast", DAY_AHEAD_MODEL, lat, lon, height, laterOf(from, DAY_AHEAD_START), to, names, "_previous_day1", report, signal);

/**
 * `time` is the start of the hour, in UTC. Open-Meteo stamps the mean radiation of an hour with its
 * end, so it is moved, as in `reproduce/scripts/main.py`.
 */
export async function weatherCsv({ period, variables, measured, forecast, ...where }: WeatherRequest, report: Report, signal: AbortSignal): Promise<string> {
  const chosen = WEATHER_VARIABLES.filter((v) => variables.includes(v.column));
  const names = chosen.map((v) => v.api as string);
  const last = addDays(period.end, 1);
  const columns: { name: string; at: (time: number) => number | null | undefined }[] = [];
  const add = (series: Record<string, Series>, suffix: string) => chosen.forEach((v) => {
    const shift = v.api.endsWith("_radiation") ? HOUR : 0;
    columns.push({ name: v.column + suffix, at: (time) => series[v.api].get(time + shift) });
  });
  if (measured) add(await weatherSeries(where, names, period.start, last, report("weather"), signal), "");
  if (forecast) add(await forecastSeries(where, names, period.start, last, report("forecast"), signal), "_forecast");
  const rows = [["time", ...columns.map((c) => c.name)].join()];
  for (let time = Date.parse(period.start); time < Date.parse(last); time += HOUR) {
    rows.push([stamp(time), ...columns.map((c) => cell(c.at(time)))].join());
  }
  return `${rows.join("\n")}\n`;
}

export interface PvRequest {
  key: string;
  place: { lat: number; lon: number; elevation: number };
  height: number | null;
  period: Period;
  panel: Panel;
}

/** `pv_kw` and `pv_kwh` as in `data/gliwice/quarterly/household_pv`, for the chosen peak power. */
export async function pvCsv({ key, place, height, period, panel }: PvRequest, report: Report, signal: AbortSignal) {
  const [light, era5] = await Promise.all([
    fetchIrradiance(key, place.lat, place.lon, height, period, report("sunlight"), signal),
    // One day more, so that the last quarters are between two hours.
    openMeteo("https://archive-api.open-meteo.com/v1/archive", "era5", place.lat, place.lon, height,
      period.start, addDays(period.end, 1), ["temperature_2m", "wind_speed_10m"], "", report("air"), signal),
  ]);
  report("model")({ note: "Calculating" });
  await new Promise((resolve) => setTimeout(resolve, 50)); // the calculation blocks the page, so the note has to be drawn first
  const met = { start: Date.parse(period.start), temperature: [] as number[], wind: [] as number[] };
  for (let time = met.start; time < Date.parse(period.end) + DAY + HOUR; time += HOUR) {
    met.temperature.push(era5.temperature_2m.get(time) ?? NaN);
    met.wind.push(era5.wind_speed_10m.get(time) ?? NaN);
  }
  const watts = pvPower(light, met, place, panel);
  const rows = ["time,pv_kw,pv_kwh,ghi,dni,dhi", ...light.time.map((time, i) =>
    [stamp(time), cell(watts[i] / 1000), cell(watts[i] / 4000), cell(light.ghi[i]), cell(light.dni[i]), cell(light.dhi[i])].join())];
  report("model")({ done: 1 });
  return {
    csv: `${rows.join("\n")}\n`, empty: watts.filter(Number.isNaN).length, slots: watts.length,
    energy: watts.reduce((sum, w) => sum + (w || 0), 0) / 4000, light, watts,
  };
}

/** Date, hour and weekday by the clock of the zone. */
export function localClock(timeZone: string) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
  const cache = new Map<number, { day: string; hour: number }>();
  return (time: number) => {
    const hour = Math.floor(time / HOUR);
    let local = cache.get(hour);
    if (!local) {
      const part = Object.fromEntries(format.formatToParts(hour * HOUR).map((p) => [p.type, p.value]));
      local = { day: `${part.year}-${part.month}-${part.day}`, hour: Number(part.hour) };
      cache.set(hour, local);
    }
    return local;
  };
}

async function exchangeRate(currency: string, period: Period, signal: AbortSignal): Promise<(day: string) => number> {
  const query = `startPeriod=${addDays(period.start, -14)}&endPeriod=${addDays(period.end, 1)}&format=csvdata&detail=dataonly`;
  const text = await (await get(`https://data-api.ecb.europa.eu/service/data/EXR/D.${currency}.EUR.SP00.A?${query}`, "The European Central Bank", signal)).text();
  const [head, ...lines] = text.trim().split(/\r?\n/).map((line) => line.split(","));
  const [day, value] = [head.indexOf("TIME_PERIOD"), head.indexOf("OBS_VALUE")];
  const rates = lines.filter((line) => line[value]).map((line) => ({ day: line[day], rate: Number(line[value]) }));
  const cache = new Map<string, number>();
  return (local) => {
    if (!cache.has(local)) {
      const last = rates.findLast((r) => r.day < local);
      if (!last) throw new Error(`The European Central Bank has no ${currency} rate before ${local}.`);
      cache.set(local, last.rate);
    }
    return cache.get(local)!;
  };
}

export async function publicHolidays(country: string, period: Period, signal: AbortSignal): Promise<Set<string>> {
  const answers = await Promise.all(yearsIn(period, 1).map(async (year) =>
    (await get(`https://date.nager.at/api/v3/PublicHolidays/${year}/${country}`, "Nager.Date", signal)).json()));
  // Holidays of single regions are left out.
  return new Set(answers.flat().filter((day) => day.global && day.types.includes("Public")).map((day) => day.date));
}

const SMARD = "https://www.smard.de/app/chart_data";
export const PRICE_LICENCE = "CC BY 4.0, Bundesnetzagentur | SMARD.de";
const AT_ONCE = 6;

/** EUR/MWh by the start of the quarter. SMARD keeps every week in a file of its own. */
async function smardPrices(series: number, period: Period, report: StepReport, signal: AbortSignal): Promise<Map<number, number | null>> {
  const { timestamps } = await (await get(`${SMARD}/${series}/DE/index_quarterhour.json`, "SMARD.de", signal)).json() as { timestamps: number[] };
  const [from, to] = [Date.parse(period.start), Date.parse(period.end) + DAY];
  // A week with a change of the clock has an hour more or less.
  const weeks = timestamps.filter((week) => week < to && week + 7 * DAY + HOUR > from);
  const prices = new Map<number, number | null>();
  for (let i = 0; i < weeks.length; i += AT_ONCE) {
    report({ done: i, total: weeks.length, note: "Downloading" });
    const files = await Promise.all(weeks.slice(i, i + AT_ONCE).map(async (week) =>
      (await get(`${SMARD}/${series}/DE/${series}_DE_quarterhour_${week}.json`, "SMARD.de", signal)).json() as Promise<{ series: [number, number | null][] }>));
    for (const file of files) for (const [time, price] of file.series) prices.set(time, price);
  }
  report({ done: weeks.length, total: weeks.length });
  return prices;
}

export interface PriceRequest {
  country: string;
  zone: string;
  period: Period;
  step: "hourly" | "quarterly";
  localCurrency: boolean;
  calendar: boolean;
}

/** Cheap hours of the Polish tariff G12w, by the local clock. */
export const g12wLow = (free: boolean, hour: number) => free || hour >= 22 || hour < 6 || hour === 13 || hour === 14;

type PriceInputs = Pick<PriceRequest, "country" | "zone" | "period" | "localCurrency" | "calendar">;

/** `at` gives EUR/kWh, the mean of the quarters of a longer slot. */
export async function priceInputs({ country, zone, period, localCurrency, calendar }: PriceInputs, report: Report, signal: AbortSignal) {
  const currency = localCurrency ? rateCurrency(country) : null;
  const ready = async <T>(step: string, work: Promise<T>) => {
    report(step)({ note: "Downloading" });
    const found = await work;
    report(step)({ done: 1 });
    return found;
  };
  const [published, rate, holidays] = await Promise.all([
    smardPrices(smardSeries(zone), period, report("prices"), signal),
    currency ? ready("rate", exchangeRate(currency, period, signal)) : null,
    calendar ? ready("holidays", publicHolidays(country, period, signal)) : null,
  ]);
  // Before October 2025 a price holds for the whole hour. A quarter missing later stays empty.
  const quarter = (time: number) => {
    const hour = Math.floor(time / HOUR) * HOUR;
    const whole = [1, 2, 3].every((q) => !published.has(hour + q * QUARTER));
    return published.get(whole ? hour : time);
  };
  const at = (time: number, length: number): number | null => {
    const parts = Array.from({ length: length / QUARTER }, (_, q) => quarter(time + q * QUARTER));
    return parts.every((p) => p != null) ? parts.reduce<number>((sum, p) => sum + p!, 0) / parts.length / 1000 : null;
  };
  return { at, currency, rate, holidays };
}

/**
 * Per kWh. A day uses the last exchange rate published before it, as in `reproduce/scripts/main.py`,
 * so that both prices are known the day before.
 */
export async function priceCsv(request: PriceRequest, report: Report, signal: AbortSignal) {
  const { country, period, step } = request;
  const { at, currency, rate, holidays } = await priceInputs(request, report, signal);
  const local = localClock(clockOf(country));

  const header = ["time", "price_day_ahead_eur", ...(currency ? [`price_day_ahead_${currency.toLowerCase()}`] : []),
    ...(holidays ? ["is_weekend", "is_holiday", ...(country === "PL" ? ["G12w_low"] : [])] : [])];
  const rows = [header.join()];
  let empty = 0;
  const length = step === "hourly" ? HOUR : QUARTER;
  for (let time = Date.parse(period.start); time < Date.parse(period.end) + DAY; time += length) {
    const eur = at(time, length);
    if (eur === null) empty++;
    const { day, hour } = local(time);
    const row = [stamp(time), cell(eur)];
    if (rate) row.push(cell(eur === null ? null : eur * rate(day)));
    if (holidays) {
      const weekend = [0, 6].includes(new Date(day).getUTCDay());
      const holiday = holidays.has(day);
      row.push(String(Number(weekend)), String(Number(holiday)));
      if (country === "PL") row.push(String(Number(g12wLow(weekend || holiday, hour))));
    }
    rows.push(row.join());
  }
  return { csv: `${rows.join("\n")}\n`, empty, slots: rows.length - 1 };
}
