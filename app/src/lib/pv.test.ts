import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { readCams } from "./cams";
import { pvPower } from "./pv";
import { DEFAULT_PANEL, DEFAULT_PLACE } from "./settings";

const DATA = "../reproduce/pv_pipeline_CAMS/data";
const CAMS = `${DATA}/raw/cams/cams_2023.csv`;

const rows = (path: string) => readFileSync(path, "utf8").trim().split("\n").slice(1).map((line) => line.split(","));
const at = (time: string) => Date.parse(time.replace(" ", "T"));

test.skipIf(!existsSync(CAMS))("2023 in Gliwice is the same as from the pipeline", () => {
  const era5 = rows(`${DATA}/raw/era5/era5.csv`);
  const met = { start: at(era5[0][0]), temperature: era5.map((r) => Number(r[1])), wind: era5.map((r) => Number(r[2])) };
  const published = new Map(rows("../data/gliwice/quarterly/household_pv/pv_cams_q15.csv").map((r) => [at(r[0]), 1000 * Number(r[1])]));
  const light = readCams(readFileSync(CAMS, "utf8"));
  const power = pvPower(light, met, { ...DEFAULT_PLACE, elevation: 223 }, DEFAULT_PANEL);
  const expected = light.time.map((time) => published.get(time)!);
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  expect(power.length).toBe(35040);
  expect(Math.abs(sum(power) / sum(expected) - 1)).toBeLessThan(1e-4);
  expect(Math.max(...power.map((p, i) => Math.abs(p - expected[i])))).toBeLessThan(2); // W/kWp
});
