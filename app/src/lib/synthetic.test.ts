import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_PLACE, SEED } from "./settings";
import { generator, HOURLY, synthesise, type Hours } from "./synthetic";

const HOUR = 3_600_000;
const COLUMNS = ["temperature", "cloud_cover", "wind_speed", "shortwave_radiation", "direct_radiation", "diffuse_radiation"];

/** The published radiation is stamped with the start of the hour, so it is moved back to the end. */
function published(name: string): Hours {
  const [head, ...rows] = readFileSync(`../data/gliwice/hourly/weather/${name}`, "utf8").trim().split("\n").map((line) => line.split(","));
  const column = (at: number) => rows.map((row) => Number(row[head.indexOf(COLUMNS[at])]));
  return { start: Date.parse(rows[0][0].replace(" ", "T")), values: Object.fromEntries(HOURLY.map((variable, i) =>
    [variable, variable.endsWith("_radiation") ? [0, ...column(i).slice(0, -1)] : column(i)])) as Hours["values"] };
}

test("synthetic forecasts are as wrong as the published ones", () => {
  const weather = published("weather.csv");
  const forecast = published("weather_day_ahead.csv");
  const before = (Date.parse("2024-03-07") - weather.start) / HOUR;
  const real: Hours = { start: Date.parse("2024-03-07"), values: Object.fromEntries(HOURLY.map((v) => [v, forecast.values[v].slice(before)])) as Hours["values"] };
  const made = synthesise(weather, real, { ...DEFAULT_PLACE, elevation: 223 }, generator(SEED));

  const rmse = (values: number[], variable: (typeof HOURLY)[number], step: number) => {
    let sum = 0;
    for (let i = 0; i < before; i += step) {
      let gap = 0;
      for (let j = i; j < i + step; j++) gap += values[j] - weather.values[variable][j];
      sum += gap ** 2;
    }
    return Math.sqrt(sum / (before / step));
  };
  expect(made.temperature_2m.length).toBe(before);
  for (const variable of HOURLY) {
    expect(made[variable].some(Number.isNaN)).toBe(false);
    for (const step of [1, 24]) {
      expect(Math.abs(rmse(made[variable], variable, step) / rmse(forecast.values[variable].slice(0, before), variable, step) - 1)).toBeLessThan(0.05);
    }
  }
}, 60_000);
