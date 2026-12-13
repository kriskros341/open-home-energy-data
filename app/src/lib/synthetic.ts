import { extraterrestrial, sunAt } from "./pv";

/**
 * Synthetic day-ahead weather in the browser. It is `common/synthetic.py`, where the method is
 * explained. The draws come from another generator, so the series differs from the published one, but
 * its errors are of the same size.
 */
const HOUR = 3_600_000;
const SEASON = 30; // days
const SIMILAR = 10;
const LOW_SUN = 20; // W/m2

export const HOURLY = ["temperature_2m", "cloud_cover", "wind_speed_10m", "shortwave_radiation", "direct_radiation", "diffuse_radiation"] as const;

/** Whole days of hours from `start`, stamped as by Open-Meteo. A missing value is NaN. */
export interface Hours {
  start: number;
  values: Record<(typeof HOURLY)[number], number[]>;
}

interface Ratios {
  temperature: number[];
  clouds: number[];
  wind: number[];
  through: number[];
  diffuse: number[];
}
const RATIOS = ["temperature", "clouds", "wind", "through", "diffuse"] as const;

/** Mean of the hour before the stamp, W/m2, from every fifth minute. */
export function topOfAtmosphere({ start, values }: Hours, place: { lat: number; lon: number; elevation: number }): number[] {
  return values.temperature_2m.map((_, i) => {
    let sum = 0;
    for (let minute = 2.5; minute < 60; minute += 5) {
      const time = start + i * HOUR - minute * 60_000;
      sum += extraterrestrial(time) * Math.max(0, Math.cos((sunAt(time, place.lat, place.lon, place.elevation).geometric * Math.PI) / 180));
    }
    return sum / 12;
  });
}

const toRatios = ({ values }: Hours, toa: number[]): Ratios => ({
  temperature: values.temperature_2m, clouds: values.cloud_cover, wind: values.wind_speed_10m,
  through: values.shortwave_radiation.map((ghi, i) => (toa[i] > LOW_SUN ? ghi / toa[i] : NaN)),
  diffuse: values.shortwave_radiation.map((ghi, i) => (toa[i] > LOW_SUN && ghi > 0 ? values.diffuse_radiation[i] / ghi : NaN)),
});

/** Linear between the values, as in pandas. */
function quantile(values: number[], share: number): number {
  const known = values.filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
  const at = share * (known.length - 1);
  const low = Math.floor(at);
  return known[low] + (known[Math.min(low + 1, known.length - 1)] - known[low]) * (at - low);
}

/** Mulberry32, so that the same request gives the same file. */
export function generator(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const dayOfYear = (time: number) => (time - Date.UTC(new Date(time).getUTCFullYear(), 0, 1)) / (24 * HOUR) + 1;

/** For each day, the position in `weather` of one of the donors with the closest clearness. */
function drawDonors(days: number, start: number, clearness: number[], donors: number[], random: () => number): number[] {
  const season = clearness.map((_, day) => dayOfYear(start + day * 24 * HOUR));
  return Array.from({ length: days }, (_, day) => {
    const similar = donors.filter((donor) => {
      const apart = Math.abs(season[donor] - season[day]);
      return donor !== day && Math.min(apart, 365 - apart) <= SEASON && !Number.isNaN(clearness[donor]);
    }).map((donor) => ({ donor, gap: Math.abs(clearness[donor] - clearness[day]) }))
      .sort((a, b) => a.gap - b.gap).slice(0, SIMILAR);
    return similar[Math.floor(random() * similar.length)].donor;
  });
}

/**
 * Forecasts for the days of `weather` before the first day of `real`. `weather` has to cover the days
 * of `real` too, because their errors are the donors.
 */
export function synthesise(weather: Hours, real: Hours, place: { lat: number; lon: number; elevation: number }, random: () => number,
  draw = drawDonors): Hours["values"] {
  const toa = topOfAtmosphere(weather, place);
  const shift = (real.start - weather.start) / HOUR;
  const count = Math.min(shift, weather.values.temperature_2m.length);
  const ratios = toRatios(weather, toa);
  const ofReal = toRatios(real, toa.slice(shift));

  const dailySum = (values: number[], day: number) => {
    let sum = 0;
    for (let i = 24 * day; i < 24 * day + 24; i++) sum += values[i] || 0;
    return sum;
  };
  const clearness = Array.from({ length: Math.floor(toa.length / 24) }, (_, day) =>
    dailySum(weather.values.shortwave_radiation, day) / dailySum(toa, day));
  const donors = Array.from({ length: Math.floor(real.values.temperature_2m.length / 24) }, (_, day) => shift / 24 + day)
    .filter((day) => day < clearness.length);
  const chosen = draw(count / 24, weather.start, clearness, donors, random);

  const limits: Record<(typeof RATIOS)[number], [number, number]> = {
    temperature: [-Infinity, Infinity], clouds: [0, 100], wind: [0, Infinity],
    through: [0, quantile(ofReal.through, 0.999)], diffuse: [quantile(ofReal.diffuse, 0.001), 1],
  };
  const result = Object.fromEntries(RATIOS.map((name) => [name, Array.from({ length: count }, (_, i) => {
    const donor = 24 * chosen[Math.floor(i / 24)] + (i % 24);
    const error = ofReal[name][donor - shift] - ratios[name][donor];
    const value = ratios[name][i] + (Number.isNaN(error) ? 0 : error);
    return Math.min(limits[name][1], Math.max(limits[name][0], value)); // NaN stays NaN
  })])) as Record<(typeof RATIOS)[number], number[]>;

  const known = (value: number, otherwise: number) => (Number.isNaN(value) ? otherwise : value);
  const { values } = weather;
  const ghi = result.through.map((through, i) => known(through * toa[i], values.shortwave_radiation[i]));
  const diffuse = ghi.map((g, i) => known(result.diffuse[i] * g, Math.min(g, values.diffuse_radiation[i])));
  return {
    temperature_2m: result.temperature, cloud_cover: result.clouds, wind_speed_10m: result.wind,
    shortwave_radiation: ghi, direct_radiation: ghi.map((g, i) => g - diffuse[i]), diffuse_radiation: diffuse,
  };
}
