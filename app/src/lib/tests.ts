import placesCsv from "../../../data/tested_places/places.csv?raw";
import { distanceKm } from "./countries";

/** The results of `analysis/grid_of_places`, kept in `data/tested_places`. A value is NaN where a source had no data. */
export interface TestedPlace {
  name: string;
  lat: number;
  lon: number;
  energy: number; // %, CAMS2PV against PVGIS 6
  days: number; // correlation of the daily energy
  realDay: number; // kWh/m2, RMSE of the radiation of a day
  syntheticDay: number;
  realTemperature: number; // degrees C, RMSE
  syntheticTemperature: number;
}

const [head, ...rows] = placesCsv.trim().split("\n").map((line) => line.split(","));
const column = (row: string[], name: string) => {
  const cell = row[head.indexOf(name)];
  return cell ? Number(cell) : NaN;
};

export const TESTED: TestedPlace[] = rows.map((row) => ({
  name: row[head.indexOf("place")],
  lat: column(row, "latitude"), lon: column(row, "longitude"),
  energy: column(row, "pv_energy_difference"), days: column(row, "pv_day_correlation"),
  realDay: column(row, "real_shortwave_day"), syntheticDay: column(row, "synthetic_shortwave_day"),
  realTemperature: column(row, "real_temperature"), syntheticTemperature: column(row, "synthetic_temperature"),
}));

export type Result = Exclude<keyof TestedPlace, "name">;

/** Limits chosen before the results were known. */
export const PV_ENERGY = 5; // %
export const PV_DAYS = 0.95;
export const FORECAST_ERROR = 10; // %, difference between the synthetic and the real RMSE
export const pvAgrees = (energy: number, days: number | null) => Math.abs(energy) <= PV_ENERGY && (days ?? 1) >= PV_DAYS;

/** Difference of the synthetic RMSE from the real one, %, for the sunlight of a day and for temperature. */
export const forecastGaps = (place: TestedPlace): [number, number] =>
  [100 * (place.syntheticDay / place.realDay - 1), 100 * (place.syntheticTemperature / place.realTemperature - 1)];
export const forecastAgrees = (place: TestedPlace) => forecastGaps(place).every((gap) => Math.abs(gap) <= FORECAST_ERROR);

export const NEAR = 300; // km, so that the grid leaves no gaps

/** The nearest place with a result in `value`. */
export function nearestTest(at: { lat: number; lon: number }, value: Result) {
  return TESTED.filter((place) => !Number.isNaN(place[value]))
    .map((place) => ({ place, km: distanceKm(at, place) })).sort((a, b) => a.km - b.km)[0];
}
