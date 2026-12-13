import { strToU8, zip } from "fflate";
import { addDays } from "./dates";
import {
  cell, forecastSeries, g12wLow, get, HOUR, localClock, priceInputs, publicHolidays, pvCsv, QUARTER, stamp, weatherSeries,
  WEATHER_VARIABLES, type PvRequest, type Series } from "./download";
import type { Report } from "./jobs";
import { DAY_AHEAD_START, DEFAULT_PANEL, SEED, settingsFiles, WEATHER_END } from "./settings";
import { generator, HOURLY, synthesise, type Hours } from "./synthetic";
import { clockOf } from "./zones";

export interface DatasetRequest extends Omit<PvRequest, "key"> {
  name: string;
  country: { code: string; name: string } | null;
  zone: string | null; // null where the prices can not be shared
  holidays: boolean;
}

/** As in `reproduce/scripts/main.py`, where it is described. */
const CRISIS = [Date.UTC(2021, 10, 1), Date.UTC(2023, 1, 1)];
const COLUMN = Object.fromEntries(WEATHER_VARIABLES.map((v) => [v.api, v.column]));

const hours = (series: Record<string, Series>, from: string, to: string): Hours => {
  const start = Date.parse(from);
  const length = (Date.parse(addDays(to, 1)) - start) / HOUR;
  const values = Object.fromEntries(HOURLY.map((name) =>
    [name, Array.from({ length }, (_, i) => series[name].get(start + i * HOUR) ?? NaN)]));
  return { start, values: values as Hours["values"] };
};

const pause = () => new Promise((resolve) => setTimeout(resolve, 50)); // lets the page draw the progress

/** Open-Meteo knows the time zone of places that have no price zone. */
async function timeZone(lat: number, lon: number, signal: AbortSignal): Promise<string> {
  const query = new URLSearchParams({ latitude: String(lat), longitude: String(lon), daily: "sunrise", forecast_days: "1", timezone: "auto" });
  return (await (await get(`https://api.open-meteo.com/v1/forecast?${query}`, "Open-Meteo", signal)).json()).timezone;
}

/** The files of `data/gliwice` for another place, without the PV forecasts. */
export async function datasetZip(request: DatasetRequest & { key: string }, report: Report, signal: AbortSignal) {
  const { name, place, height, period, panel, country, zone } = request;
  const last = addDays(period.end, 1);
  const synthetic = period.start < DAY_AHEAD_START;
  // The errors of all the days with a real forecast are the donors, also when the period ends earlier.
  const until = synthetic && last < WEATHER_END ? WEATHER_END : last;
  const where = { lat: place.lat, lon: place.lon, height };
  const names = [...HOURLY];

  const openMeteo = async () => {
    const came = await weatherSeries(where, names, period.start, until, report("weather"), signal);
    return { came, forecast: await forecastSeries(where, names, synthetic ? DAY_AHEAD_START : period.start, until, report("forecast"), signal) };
  };
  const market = async () => {
    if (zone) return priceInputs({ country: country!.code, zone, period, localCurrency: true, calendar: request.holidays }, report, signal);
    if (!request.holidays) return null;
    report("holidays")({ note: "Downloading" });
    const holidays = await publicHolidays(country!.code, period, signal);
    report("holidays")({ done: 1 });
    return { at: null, currency: null, rate: null, holidays };
  };
  const [pv, { came, forecast }, prices, clock] = await Promise.all([
    pvCsv(request, report, signal), openMeteo(), market(), zone ? clockOf(country!.code) : timeZone(place.lat, place.lon, signal)]);

  const step = report("tables");
  if (synthetic) {
    step({ note: "Making the synthetic forecasts" });
    await pause();
    const made = synthesise(hours(came, period.start, until), hours(forecast, DAY_AHEAD_START, until), place, generator(SEED));
    for (const variable of HOURLY) {
      made[variable].forEach((value, i) => forecast[variable].set(Date.parse(period.start) + i * HOUR, Number(value.toFixed(2))));
    }
  }
  step({ note: "Writing the tables" });
  await pause();

  const watts = new Map(pv.light.time.map((time, i) => [time, pv.watts[i]]));
  const local = localClock(clock);
  const polish = country?.code === "PL";
  // Open-Meteo stamps the mean radiation of an hour with its end.
  const weatherAt = (series: Record<string, Series>, hour: number) =>
    HOURLY.map((variable) => cell(series[variable].get(variable.endsWith("_radiation") ? hour + HOUR : hour)));
  const isSynthetic = (hour: number) => (hour < Date.parse(DAY_AHEAD_START) ? "1" : "0");
  const weatherNames = HOURLY.map((variable) => COLUMN[variable]);

  const table = (length: number) => {
    const rows = [["time", "pv_generation", ...weatherNames, ...weatherNames.map((column) => `${column}_forecast`),
      "is_forecast_synthetic", "hour", "day_of_week", "month", "year", "is_weekend", ...(prices?.holidays ? ["is_holiday"] : []),
      "hour_sin", "hour_cos", ...(polish ? ["is_crisis"] : []),
      ...(prices?.at ? ["price_day_ahead_eur", ...(prices.currency ? [`price_day_ahead_${prices.currency.toLowerCase()}`] : [])] : []),
      ...(polish ? ["G12w_low"] : [])].join()];
    let [known, shared] = [NaN, [] as string[]];
    for (let time = Date.parse(period.start); time < Date.parse(last); time += length) {
      const hour = Math.floor(time / HOUR) * HOUR;
      if (hour !== known) [known, shared] = [hour, [...weatherAt(came, hour), ...weatherAt(forecast, hour), isSynthetic(hour)]];
      const date = new Date(time);
      const { day, hour: localHour } = local(time);
      const weekday = (new Date(day).getUTCDay() + 6) % 7; // Monday is 0
      const holiday = prices?.holidays?.has(day) ?? false;
      const angle = (2 * Math.PI * date.getUTCHours()) / 24;
      const eur = prices?.at?.(time, length) ?? null;
      const power = watts.get(time);
      rows.push([stamp(time), cell(power === undefined ? null : power / (length === HOUR ? 1000 : 4000)), ...shared,
        date.getUTCHours(), weekday, date.getUTCMonth() + 1, date.getUTCFullYear(), Number(weekday >= 5),
        ...(prices?.holidays ? [Number(holiday)] : []), cell(Math.sin(angle)), cell(Math.cos(angle)),
        ...(polish ? [Number(hour >= CRISIS[0] && hour <= CRISIS[1])] : []),
        ...(prices?.at ? [cell(eur), ...(prices.rate ? [cell(eur === null ? null : eur * prices.rate(day))] : [])] : []),
        ...(polish ? [Number(g12wLow(weekday >= 5 || holiday, localHour))] : [])].join());
    }
    return `${rows.join("\n")}\n`;
  };

  const files: Record<string, string> = {
    "hourly/hourly_data.csv": table(HOUR),
    "quarterly/quarterly_data.csv": table(QUARTER),
    "quarterly/household_pv/pv_cams_q15.csv": pv.csv,
    "README.md": readme(request, prices?.currency ?? null, synthetic, pv),
    ...Object.fromEntries(Object.entries(settingsFiles({ name, ...place, period, panel })).map(([path, text]) => [`settings/${path}`, text])),
  };
  step({ note: "Compressing" });
  const content = await new Promise<Uint8Array>((resolve, reject) =>
    zip(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])), (error, data) => (error ? reject(error) : resolve(data))));
  step({ done: 1 });
  return { content, pv };
}

const DESCRIPTIONS = "https://github.com/kriskros341/open-home-energy-dataset/tree/main/data/gliwice";

function readme({ name, place, period, panel, country, zone, holidays }: DatasetRequest, currency: string | null, synthetic: boolean, pv: { empty: number; slots: number }) {
  const notes = [
    synthetic && `Weather forecasts before ${DAY_AHEAD_START} are synthetic. They have 1 in \`is_forecast_synthetic\`.`,
    !zone && "There are no prices, because no openly licensed source has them for this place.",
    !holidays && "There are no public holidays.",
    pv.empty > 0 && `CAMS has no sunlight for ${pv.empty} of ${pv.slots} quarters. They are empty.`,
    "Forecasts of the PV are not included. The notebooks of the repository make them.",
  ].filter(Boolean);
  const peak = panel.peakPower === DEFAULT_PANEL.peakPower ? "" : `, so \`pv_generation\` is for ${panel.peakPower} kWp and not for 1 kWp`;
  return `# ${name}, ${period.start} to ${period.end}

| Setting | Value |
|---|---|
| Place | ${place.lat}, ${place.lon}, ${place.elevation} m above sea level${country ? `, ${country.name}` : ""} |
| PV | ${panel.peakPower} kWp${peak}, tilt ${panel.tilt}°, direction ${panel.azimuth}°, losses ${panel.loss} %, albedo ${panel.albedo} |
| Price zone | ${zone ?? "none"}${currency ? `, also in ${currency}` : ""} |

The files are named and built as in the dataset of Gliwice, where every column is described: ${DESCRIPTIONS}
Put the files of \`settings\` in the main folder of the repository to run its notebooks for this place.

${notes.map((note) => `- ${note}`).join("\n")}

## Sources to cite

- Sunlight: CAMS solar radiation time-series, Copernicus Atmosphere Monitoring Service, https://doi.org/10.24381/5cab0912
- Temperature and wind for the PV: ERA5, Copernicus Climate Change Service, through Open-Meteo
- Weather and forecasts: ECMWF through Open-Meteo, https://open-meteo.com, CC BY 4.0
${zone ? "- Prices: Bundesnetzagentur | SMARD.de, CC BY 4.0\n" : ""}${currency ? "- Exchange rate: European Central Bank\n" : ""}${holidays ? "- Public holidays: Nager.Date, https://date.nager.at\n" : ""}`;
}
