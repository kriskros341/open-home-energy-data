import { storedKey } from "./cams";
import { datasetZip, type DatasetRequest } from "./dataset";
import { PRICE_LICENCE, priceCsv, pvCsv, weatherCsv, yearsIn, type PriceRequest, type PvRequest, type WeatherRequest } from "./download";
import { addDays, laterOf, shortDate } from "./dates";
import type { JobPlan, Report, Result, StepPlan } from "./jobs";
import { compareWithPvgis, pvgisPeriod } from "./pvgis";
import { requestsFor } from "./quota";
import { DAY_AHEAD_START, WEATHER_END, WEATHER_START, type Panel, type Period } from "./settings";
import { HOURLY } from "./synthetic";
import { rateCurrency } from "./zones";

interface Named {
  name: string; // of the place
  file: string; // the same, fit for a file name
}

const shortPeriod = ({ start, end }: Period) => `${shortDate(start)} to ${shortDate(end)}`;
const fileDates = (period: Period) => `${period.start}_${period.end}`;
const years = (id: string, label: string, source: string, total: number): StepPlan => ({ id, label, source, total, unit: "years" });

/** The same PV gives the same text, so that a comparison is shown only next to the form it belongs to. */
export const samePv = ({ place, height, period, panel }: Omit<PvRequest, "key">) =>
  JSON.stringify([place.lat, place.lon, height, period.start, period.end, panel]);

const CSV = "text/csv";
const describe = (panel: Panel) => `${panel.peakPower} kWp, tilt ${panel.tilt}°, direction ${panel.azimuth}°, losses ${panel.loss} %`;

function userKey(): string {
  const key = storedKey();
  if (!key) throw new Error("CAMS needs your key. Add it and try again.");
  return key;
}

const pvSteps = (period: Period): StepPlan[] => [
  years("sunlight", "Sunlight", "CAMS", yearsIn(period).length),
  years("air", "Temperature and wind for PV", "ERA5", yearsIn(period, 1).length),
  { id: "model", label: "PV calculation", source: "in your browser", total: 1, unit: "" },
];
const pvgisSteps = (period: Period): StepPlan[] => {
  const compared = pvgisPeriod(period);
  return compared ? [years("pvgis", "Comparison", "PVGIS 6", yearsIn(compared).length)] : [];
};

const pvRequests = ({ start, end }: Period) => requestsFor(2, start, addDays(end, 1));
const weatherRequests = (variables: number, { start, end }: Period) => requestsFor(variables, laterOf(start, WEATHER_START), addDays(end, 1));
const forecastRequests = (variables: number, { start, end }: Period) => requestsFor(variables, laterOf(start, DAY_AHEAD_START), addDays(end, 1));

type Pv = Awaited<ReturnType<typeof pvCsv>>;

/** The PV is ready also when PVGIS does not answer. */
async function compared(request: Omit<PvRequest, "key">, { light, watts }: Pv, report: Report, signal: AbortSignal): Promise<Pick<Result, "comparison" | "pv">> {
  const period = pvgisPeriod(request.period);
  if (!period) return {};
  const step = report("pvgis");
  try {
    const comparison = await compareWithPvgis(request.place, request.panel, period, light, watts, step, signal);
    if (comparison) return { comparison, pv: samePv(request) };
    step({ problem: true, note: "No data for this place" });
  } catch {
    step({ problem: true, note: "No answer, so the PV was not compared" });
  }
  return {};
}

function pvSummary({ energy, empty, slots }: Pv, period: Period): string {
  if (empty === slots) throw new Error("CAMS has no sunlight for this place and period.");
  return `${Math.round(energy).toLocaleString("en-GB")} kWh in the whole period${empty ? `, with ${empty} of ${slots} quarters empty` : ""}.`
    + (pvgisPeriod(period) ? "" : " PVGIS 6 has only 2014-2025, so there is nothing to compare with.");
}

export function pvPlan({ name, file }: Named, request: Omit<PvRequest, "key">): JobPlan {
  const { period, panel } = request;
  return {
    kind: "pv", place: name, period: shortPeriod(period), detail: describe(panel), same: samePv(request),
    steps: [...pvSteps(period), ...pvgisSteps(period)], requests: pvRequests(period),
    async run(report, signal) {
      const pv = await pvCsv({ key: userKey(), ...request }, report, signal);
      const summary = pvSummary(pv, period);
      return { name: `${file}_pv_${fileDates(period)}.csv`, content: pv.csv, type: CSV, summary, ...await compared(request, pv, report, signal) };
    },
  };
}

export function datasetPlan({ name, file }: Named, request: Omit<DatasetRequest, "name">): JobPlan {
  const { period, panel, zone, country, holidays } = request;
  const synthetic = period.start < DAY_AHEAD_START;
  const end = synthetic && addDays(period.end, 1) < WEATHER_END ? addDays(WEATHER_END, -1) : period.end;
  return {
    kind: "dataset", place: name, period: shortPeriod(period), detail: describe(panel), same: JSON.stringify(request),
    steps: [
      ...pvSteps(period),
      years("weather", "Weather", "ECMWF", yearsIn({ start: period.start, end }, 1).length),
      years("forecast", "Day-ahead forecast", "ECMWF", yearsIn({ start: synthetic ? DAY_AHEAD_START : period.start, end }, 1).length),
      ...(zone ? priceSteps(rateCurrency(country!.code)) : []),
      ...(holidays ? [HOLIDAYS] : []),
      { id: "tables", label: "Tables", source: "in your browser", total: 1, unit: "" },
      ...pvgisSteps(period),
    ],
    requests: pvRequests(period) + weatherRequests(HOURLY.length, { start: period.start, end }) + forecastRequests(HOURLY.length, { start: period.start, end }),
    async run(report, signal) {
      const { content, pv } = await datasetZip({ key: userKey(), name, ...request }, report, signal);
      return {
        name: `${file}_dataset_${fileDates(period)}.zip`, content, type: "application/zip",
        summary: `${pvSummary(pv, period)} The README inside lists the sources to cite.`, ...await compared(request, pv, report, signal),
      };
    },
  };
}

export function weatherPlan({ name, file }: Named, request: WeatherRequest): JobPlan {
  const { period, measured, forecast } = request;
  const from = (start: string) => yearsIn({ start: period.start > start ? period.start : start, end: period.end }, 1).length;
  return {
    kind: "weather", place: name, period: shortPeriod(period), same: JSON.stringify(request),
    steps: [
      ...(measured ? [years("weather", "Weather", "ECMWF", from(WEATHER_START))] : []),
      ...(forecast ? [years("forecast", "Day-ahead forecast", "ECMWF", from(DAY_AHEAD_START))] : []),
    ],
    requests: (measured ? weatherRequests(request.variables.length, period) : 0) + (forecast ? forecastRequests(request.variables.length, period) : 0),
    run: async (report, signal) => ({
      name: `${file}_weather_${fileDates(period)}.csv`, content: await weatherCsv(request, report, signal), type: CSV,
      summary: "The time is the start of the hour, in UTC.",
    }),
  };
}

const HOLIDAYS: StepPlan = { id: "holidays", label: "Public holidays", source: "Nager.Date", total: 1, unit: "" };
const priceSteps = (currency: string | null): StepPlan[] => [
  { id: "prices", label: "Day-ahead prices", source: "SMARD.de", total: 1, unit: "weeks" },
  ...(currency ? [{ id: "rate", label: `EUR to ${currency}`, source: "European Central Bank", total: 1, unit: "" }] : []),
];

export function pricePlan({ name, file }: Named, request: PriceRequest): JobPlan {
  const { period, zone, country, localCurrency, calendar } = request;
  const currency = localCurrency ? rateCurrency(country) : null;
  return {
    kind: "prices", place: `${name}, zone ${zone}`, period: shortPeriod(period), same: JSON.stringify(request),
    steps: [...priceSteps(currency), ...(calendar ? [HOLIDAYS] : [])],
    async run(report, signal) {
      const { csv, empty, slots } = await priceCsv(request, report, signal);
      if (empty === slots) throw new Error(`SMARD.de has no prices of ${zone} in this period.`);
      return {
        name: `${file}_prices_${fileDates(period)}.csv`, content: csv, type: CSV,
        summary: `${empty ? `${empty} of ${slots} slots are empty. ` : ""}The licence is ${PRICE_LICENCE}.`,
      };
    },
  };
}
