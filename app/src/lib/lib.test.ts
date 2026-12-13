import { expect, test } from "vitest";
import { countryAt } from "./countries";
import { parseDay } from "./dates";
import { bestView, viewRadius } from "./satellite";
import { assess, type Site } from "./quality";
import { DEFAULT_PANEL, DEFAULT_PERIOD, DEFAULT_PLACE, settingsFiles } from "./settings";
import { NEAR, nearestTest, TESTED } from "./tests";
import { cells } from "./voronoi";
import { zoneAt } from "./zoneShapes";
import { zonesAt } from "./zones";

const site = (lat: number, lon: number, more: Partial<Site> = {}): Site => {
  const country = countryAt(lat, lon);
  const zones = zonesAt(country?.code, lat, lon);
  return {
    lat, lon, country, zones, zone: zones.length === 1 ? zones[0] : null, period: DEFAULT_PERIOD,
    terrain: { elevation: 200, spread9km: 50, spread25km: 100 }, terrainFailed: false, camsKey: "valid", height: null, comparison: null, ...more };
};
const grades = (at: Site) =>
  Object.fromEntries(assess(at, new Set(["PL", "IT", "CH", "US"])).map((q) => [q.id, q.grade]));

test("the settings change only the chosen values", () => {
  const files = settingsFiles({
    name: "Kraków", lat: 50.06, lon: 19.94, elevation: 210, period: { start: "2024-01-01", end: "2024-12-31" },
    panel: { ...DEFAULT_PANEL, tilt: 20, azimuth: 90 } });
  expect(files["common/place.py"]).toContain("Kraków. The same point");
  expect(files["common/place.py"]).toMatch(/^LATITUDE = 50.06$/m);
  expect(files["common/pv.py"]).toMatch(/^SURFACE_TILT = 20 {2}# degrees$/m);
  expect(files["common/pv.py"]).toMatch(/^LOSS = 14 {2}# %/m);
  expect(files["common/weather.py"]).toMatch(/^END = "2025-01-01"$/m);
});

test("countries, also on the coast and overseas", () => {
  expect(countryAt(DEFAULT_PLACE.lat, DEFAULT_PLACE.lon)?.code).toBe("PL");
  expect(countryAt(54.52, 18.54)?.code).toBe("PL"); // Gdynia
  expect(countryAt(30, -40)).toBeNull();
  expect(zonesAt("FR", -21.1, 55.5)).toEqual([]); // Réunion
});

test("the view of the satellite", () => {
  expect(bestView(0, 0)!.pixel).toBeCloseTo(3);
  expect(bestView(0, viewRadius(50))!.angle).toBeCloseTo(50);
  expect(bestView(-33.87, 151.2)!.satellite.name).toBe("Himawari");
  expect(bestView(40.7, -74)).toBeNull();
});

test("grades", () => {
  expect(grades(site(DEFAULT_PLACE.lat, DEFAULT_PLACE.lon))).toMatchObject({
    irradiance: "good", temperature: "good", weather: "good", price: "good", calendar: "good" });
  expect(grades(site(DEFAULT_PLACE.lat, DEFAULT_PLACE.lon, { camsKey: "none" })).irradiance).toBe("action");
  expect(grades(site(40.7, -74, { camsKey: "none" })).irradiance).toBe("none"); // a key would not help
  expect(grades(site(40.7, -74))).toMatchObject({ irradiance: "none", price: "none", checks: "none", weather: "good" });
  expect(grades(site(41.9, 12.5)).price).toBe("limited"); // Rome, when the zone is not known
  expect(grades(site(46.0, 7.7, { terrain: { elevation: 1600, spread9km: 2500, spread25km: 3500 } }))).toMatchObject({
    irradiance: "limited", temperature: "limited", weather: "limited" });
});

test("a cell on the map holds the points nearest to its tested place", () => {
  const found = cells("syntheticDay", false);
  expect(found.length).toBe(TESTED.length);
  for (const { place, ring } of found) {
    for (const [lat, lon] of ring) {
      // A step from the corner to the place, so that the corner is not shared with another cell.
      const inside = { lat: lat + 0.02 * (place.lat - lat), lon: lon + 0.02 * (place.lon - lon) };
      const near = nearestTest(inside, "syntheticDay");
      expect(near.place).toBe(place);
      expect(near.km).toBeLessThan(NEAR);
    }
  }
  expect(Math.max(...cells("syntheticDay", true).flatMap(({ ring }) => ring.map(([lat]) => lat)))).toBeCloseTo(66, 5);
});

test("the zone of a place", () => {
  const at = (code: string, lat: number, lon: number) => zoneAt(zonesAt(code, lat, lon), lat, lon);
  expect(at("PL", 50.29, 18.66)).toBe("PL");
  expect(at("SE", 59.33, 18.07)).toBe("SE3"); // Stockholm
  expect(at("SE", 55.6, 13.0)).toBe("SE4"); // Malmö
  expect(at("NO", 58.15, 8.0)).toBe("NO2"); // Kristiansand
  expect(at("DK", 56.16, 10.0)).toBe("DK1"); // Aarhus
  expect(at("DK", 55.68, 12.4)).toBe("DK2"); // Copenhagen
  expect(at("IT", 45.46, 9.19)).toBe("IT-North"); // Milan
  expect(at("IT", 41.9, 12.5)).toBe("IT-Centre-South"); // Rome
  expect(at("US", 40.7, -74)).toBeNull();
});

test("days as people type them", () => {
  for (const text of ["2024-06-01", "1 Jun 2024", "1 june 2024", "01.06.2024", "1/6/2024"]) expect(parseDay(text)).toBe("2024-06-01");
  for (const text of ["", "2024", "31 Feb 2024", "1 foo 2024", "2024-13-01"]) expect(parseDay(text)).toBeNull();
});
