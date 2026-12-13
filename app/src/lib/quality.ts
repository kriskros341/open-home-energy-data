import type { KeyState } from "./cams";
import type { Country } from "./countries";
import { addDays, DAY, laterOf, longDate } from "./dates";
import type { Comparison } from "./pvgis";
import { bestView, LOW_VIEW } from "./satellite";
import { DAY_AHEAD_START, WEATHER_START, type Period } from "./settings";
import type { Terrain } from "./terrain";
import { forecastAgrees, forecastGaps, NEAR, nearestTest, pvAgrees } from "./tests";
import { currencyWithoutRate, isOpen, rateCurrency } from "./zones";

export type Grade = "good" | "limited" | "action" | "none" | "waiting";
export type SourceId = "irradiance" | "temperature" | "weather" | "forecast" | "price" | "calendar" | "checks";

export interface Quality {
  id: SourceId;
  title: string;
  source: string;
  grade: Grade;
  reason: string;
  facts: string[];
}

export interface Site {
  lat: number;
  lon: number;
  country: Country | null;
  terrain: Terrain | null;
  terrainFailed: boolean;
  period: Period;
  zones: string[];
  zone: string | null;
  camsKey: KeyState;
  height: number | null; // m, chosen in the form
  comparison: Comparison | null; // of the PV downloaded for this place
}

/** Heights inside one grid cell, in m, above which one value for the cell says little about the place. */
export const ROUGH_9KM = 300;
export const ROUGH_25KM = 500;
/** Beyond it Open-Meteo gives no radiation in the forecast for days without sun. */
export const POLAR_CIRCLE = 66.5;

const KEY_PROBLEMS = {
  none: "CAMS needs your own free key.",
  rejected: "CAMS does not accept the saved key.",
  unreachable: "CAMS did not answer, so your key could not be checked.",
};

const list = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]);

function irradiance({ lat, lon, terrain, period, camsKey }: Site): Quality {
  const base = { id: "irradiance" as const, title: "Sunlight for PV", source: "CAMS" };
  const view = bestView(lat, lon);
  if (!view) {
    return { ...base, grade: "none", reason: "The satellites behind CAMS do not see clouds here, so PV can not be calculated.", facts: [] };
  }
  const { satellite, angle, pixel } = view;
  const problems = [
    ...(angle > LOW_VIEW ? ["the satellite sees clouds from the side"] : []),
    ...(terrain && terrain.spread9km > ROUGH_9KM ? ["mountains nearby can hide the sun, which is not modelled"] : []),
    ...(period.start < satellite.from ? [`data starts on ${longDate(satellite.from)}`] : []),
  ];
  const quality = problems.length ? `Usable, but ${list(problems)}.` : "The satellite has a clear view of the clouds here.";
  return {
    ...base,
    ...(camsKey === "checking" ? { grade: "waiting", reason: "Checking your CAMS key." }
      : camsKey !== "valid" ? { grade: "action", reason: `${KEY_PROBLEMS[camsKey]} ${quality}` }
      : { grade: problems.length ? "limited" : "good", reason: quality }),
    facts: ["15 minutes", `from ${satellite.from.slice(0, 4)}`, `${satellite.name}, ${angle.toFixed(0)}° from overhead`, `about ${pixel.toFixed(0)} km per pixel`],
  };
}

function gridded(site: Site, cell: "spread9km" | "spread25km", limit: number, whole: string): Pick<Quality, "grade" | "reason"> {
  if (site.terrainFailed) return { grade: "limited", reason: "Available, but the terrain could not be checked. Select the place again to retry." };
  if (!site.terrain) return { grade: "waiting", reason: "Checking the terrain." };
  const spread = site.terrain[cell];
  return spread > limit
    ? { grade: "limited", reason: `Temperature is corrected to ${site.height ?? site.terrain.elevation} m. ${whole} of the whole grid cell, where heights differ by ${spread} m.` }
    : { grade: "good", reason: `The terrain is even enough. Heights differ by ${spread} m within one grid cell.` };
}

const temperature = (site: Site): Quality => ({
  id: "temperature", title: "Temperature and wind for PV", source: "ERA5",
  ...gridded(site, "spread25km", ROUGH_25KM, "Wind is that"),
  facts: ["hourly", "25 km grid", "about 5 days behind"],
});

function weather(site: Site): Quality {
  const quality: Quality = {
    id: "weather", title: "Weather", source: "ECMWF IFS",
    ...gridded(site, "spread9km", ROUGH_9KM, "Wind, clouds and sunlight are those"),
    facts: ["hourly", "9 km grid", `from ${WEATHER_START.slice(0, 4)}`],
  };
  return site.period.start < WEATHER_START && quality.grade !== "waiting"
    ? { ...quality, grade: "limited", reason: `Data starts on ${longDate(WEATHER_START)}, later than the chosen period.` } : quality;
}

const tested = (km: number) => (km < 5 ? "Tested here" : `Tested ${Math.round(km)} km away`);
/** For example "2.6 % lower", or `same` when the difference rounds to zero. */
const compared = (gap: number, below: string, above: string, same: string) => {
  const size = Math.abs(gap).toFixed(1);
  return size === "0.0" ? same : `${size}\u00a0% ${gap < 0 ? below : above}`;
};

function forecast(site: Site): Quality {
  const { lat, period } = site;
  const base = {
    id: "forecast" as const, title: "Day-ahead weather forecast", source: "ECMWF IFS",
    facts: ["hourly", "25 km grid", `real from ${longDate(DAY_AHEAD_START)}`,
      ...(Math.abs(lat) > POLAR_CIRCLE ? ["no radiation in the polar night"] : [])],
  };
  const terrain = gridded(site, "spread25km", ROUGH_25KM, "Wind, clouds and sunlight are those");
  if (period.start >= DAY_AHEAD_START) {
    return { ...base, ...terrain, ...(terrain.grade === "good" && { reason: "Real forecasts cover the whole period." }) };
  }
  const days = (from: string) => Math.max(0, (Date.parse(addDays(period.end, 1)) - Date.parse(from)) / DAY);
  const real = Math.round((100 * days(laterOf(period.start, DAY_AHEAD_START))) / days(period.start));
  const cover = `Real forecasts cover ${real} % of the period. The rest is synthetic.`;
  const test = nearestTest(site, "syntheticDay");
  if (!test || test.km > NEAR) return { ...base, grade: "limited", reason: `${cover} It was not tested near this place.` };
  const gaps = forecastGaps(test.place);
  const good = forecastAgrees(test.place);
  const size = (gap: number) => compared(gap, "smaller", "larger", "the same");
  return {
    ...base, grade: good && terrain.grade === "good" ? "good" : terrain.grade === "waiting" ? "waiting" : "limited",
    reason: `${cover} ${tested(test.km)}, its errors against the real ones are ${size(gaps[0])} for the sunlight of a day and ${size(gaps[1])} for temperature.`,
  };
}

function price({ country, zones, zone }: Site): Quality {
  const base = { id: "price" as const, title: "Day-ahead price", source: "SMARD.de", facts: [] };
  const open = zones.filter(isOpen);
  if (!open.length) {
    const reason = !country ? "This place is outside any country."
      : zones.length ? `The prices of ${country.name} are for private use only, so the app can not share them.`
      : `SMARD.de has no prices for this part of ${country.name}.`;
    return { ...base, grade: "none", reason };
  }
  if (!zone) {
    return { ...base, grade: "limited", reason: `${country!.name} has ${zones.length} price zones. Choose yours in the form. ${open.length === zones.length ? "All are available." : `Only ${list(open)} can be shared.`}` };
  }
  return isOpen(zone)
    ? { ...base, grade: "good", reason: "The licence lets you share the prices.", facts: [`zone ${zone}`, "15 minutes from October 2025, hourly before", "CC BY 4.0"] }
    : { ...base, grade: "none", reason: `The prices of ${zone} are for private use only, so the app can not share them.`, facts: [`zone ${zone}`] };
}

function calendar({ country, zones }: Site, holidayCountries: Set<string> | null): Quality {
  const base = { id: "calendar" as const, title: "Holidays and exchange rate", source: "Nager.Date, ECB" };
  if (!country) return { ...base, grade: "none", reason: "This place is outside any country.", facts: [] };
  if (!holidayCountries) return { ...base, grade: "waiting", reason: "Checking the list of countries.", facts: [] };
  const holidays = holidayCountries.has(country.code);
  const currency = rateCurrency(country.code);
  const missing = zones.length ? currencyWithoutRate(country.code) : null;
  const rate = !zones.length ? [] : [currency ? `EUR to ${currency}` : missing ? `no rate for ${missing}` : "prices in EUR"];
  return {
    ...base,
    grade: !holidays && !currency ? "none" : holidays && !missing ? "good" : "limited",
    reason: holidays ? `Public holidays of ${country.name} are available.` : `There is no list of public holidays for ${country.name}.`,
    facts: [...rate, country.code === "PL" ? "G12w zones" : "no tariff zones"],
  };
}

function checks(site: Site): Quality {
  const base = { id: "checks" as const, title: "PV against PVGIS 6", source: "CAMS2PV", facts: [] };
  if (!bestView(site.lat, site.lon)) return { ...base, grade: "none", reason: "There is no PV to check here." };
  if (site.comparison) {
    const { energy, days, from, to } = site.comparison;
    return {
      ...base, grade: pvAgrees(energy, days) ? "good" : "limited", facts: [`${longDate(from)} to ${longDate(to)}`],
      reason: `The energy of your PV is ${compared(energy, "lower", "higher", "the same")}${days === null ? "" : ` and the correlation of days is ${days.toFixed(2)}`}.`,
    };
  }
  const test = nearestTest(site, "energy");
  if (!test || test.km > NEAR) return { ...base, grade: "limited", reason: "Not compared near this place yet. The app compares your PV when you download it." };
  const { energy, days } = test.place;
  return {
    ...base, grade: pvAgrees(energy, days) ? "good" : "limited",
    reason: `${tested(test.km)}, the energy of 2024-2025 is ${compared(energy, "lower", "higher", "the same")} and the correlation of days is ${days.toFixed(2)}.`,
  };
}

export const assess = (site: Site, holidayCountries: Set<string> | null): Quality[] =>
  [irradiance(site), temperature(site), weather(site), forecast(site), price(site), calendar(site, holidayCountries), checks(site)];
