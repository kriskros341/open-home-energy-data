import { storedKey } from "./cams";
import { PRICE_LICENCE, priceCsv, pvCsv, weatherCsv, yearsIn, type PriceRequest, type PvRequest, type WeatherRequest } from "./download";
import { shortDate } from "./dates";
import type { JobPlan, StepPlan } from "./jobs";
import { compareWithPvgis, pvgisPeriod } from "./pvgis";
import { DAY_AHEAD_START, WEATHER_START, type Period } from "./settings";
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

export function pvPlan({ name, file }: Named, request: Omit<PvRequest, "key">): JobPlan {
  const { place, period, panel } = request;
  const compared = pvgisPeriod(period);
  return {
    kind: "pv", place: name, period: shortPeriod(period),
    detail: `${panel.peakPower} kWp, tilt ${panel.tilt}°, direction ${panel.azimuth}°, losses ${panel.loss} %`, same: samePv(request),
    steps: [
      years("sunlight", "Sunlight", "CAMS", yearsIn(period).length),
      years("air", "Temperature and wind", "ERA5", yearsIn(period, 1).length),
      { id: "model", label: "PV calculation", source: "in your browser", total: 1, unit: "" },
      ...(compared ? [years("pvgis", "Comparison", "PVGIS 6", yearsIn(compared).length)] : []),
    ],
    async run(report, signal) {
      const key = storedKey();
      if (!key) throw new Error("CAMS needs your key. Add it and try again.");
      const { csv, energy, empty, slots, light, watts } = await pvCsv({ key, ...request }, report, signal);
      if (empty === slots) throw new Error("CAMS has no sunlight for this place and period.");
      const result = {
        name: `${file}_pv_${fileDates(period)}.csv`, csv,
        summary: `${Math.round(energy).toLocaleString("en-GB")} kWh in the whole period${empty ? `, with ${empty} of ${slots} quarters empty` : ""}.`,
      };
      if (!compared) return { ...result, summary: `${result.summary} PVGIS 6 has only 2014-2025, so there is nothing to compare with.` };
      const step = report("pvgis");
      try {
        const comparison = await compareWithPvgis(place, panel, compared, light, watts, step, signal);
        if (comparison) return { ...result, comparison };
        step({ problem: true, note: "No data for this place" });
      } catch {
        // The PV is ready also without the comparison.
        step({ problem: true, note: "No answer, so the PV was not compared" });
      }
      return result;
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
    run: async (report, signal) => ({
      name: `${file}_weather_${fileDates(period)}.csv`, csv: await weatherCsv(request, report, signal),
      summary: "The time is the start of the hour, in UTC.",
    }),
  };
}

export function pricePlan({ name, file }: Named, request: PriceRequest): JobPlan {
  const { period, zone, country, localCurrency, calendar } = request;
  const currency = localCurrency ? rateCurrency(country) : null;
  return {
    kind: "prices", place: `${name}, zone ${zone}`, period: shortPeriod(period), same: JSON.stringify(request),
    steps: [
      { id: "prices", label: "Day-ahead prices", source: "SMARD.de", total: 1, unit: "weeks" },
      ...(currency ? [{ id: "rate", label: `EUR to ${currency}`, source: "European Central Bank", total: 1, unit: "" }] : []),
      ...(calendar ? [{ id: "holidays", label: "Public holidays", source: "Nager.Date", total: 1, unit: "" }] : []),
    ],
    async run(report, signal) {
      const { csv, empty, slots } = await priceCsv(request, report, signal);
      if (empty === slots) throw new Error(`SMARD.de has no prices of ${zone} in this period.`);
      return {
        name: `${file}_prices_${fileDates(period)}.csv`, csv,
        summary: `${empty ? `${empty} of ${slots} slots are empty. ` : ""}The licence is ${PRICE_LICENCE}.`,
      };
    },
  };
}
