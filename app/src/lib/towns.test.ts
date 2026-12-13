import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { findTowns, parseTowns } from "./towns";

const lines = parseTowns(readFileSync(new URL("./towns.bin", import.meta.url)));
const first = (query: string) => {
  const town = findTowns(lines, query)[0];
  return town && `${town.name}, ${town.country}`;
};

test("towns by their name, without marks and in other languages", () => {
  expect(first("Gliwice")).toBe("Gliwice, Poland");
  expect(first(" krakow ")).toBe("Kraków, Poland");
  expect(first("lodz")).toBe("Łódź, Poland");
  expect(first("Warszawa")).toBe("Warsaw, Poland");
  expect(first("Wien")).toBe("Vienna, Austria");
  expect(first("København")).toBe("Copenhagen, Denmark");
  expect(first("Bielsko-Biała")).toBe("Bielsko-Biala, Poland");
});

test("the larger town first, and the beginning of a name", () => {
  expect(findTowns(lines, "Vienna").map((town) => town.country).slice(0, 2)).toEqual(["Austria", "United States"]);
  expect(first("Glasg")).toBe("Glasgow, United Kingdom");
  expect(findTowns(lines, "qwertyuiop")).toEqual([]);
  expect(findTowns(lines, " | ")).toEqual([]);
});
