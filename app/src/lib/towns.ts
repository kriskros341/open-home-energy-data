import { gunzipSync, strFromU8 } from "fflate";
import file from "./towns.bin?url";

export interface Town {
  name: string;
  country: string;
  region: string;
  lat: number;
  lon: number;
}

const COUNT = 6;
const countries = new Intl.DisplayNames(["en"], { type: "region" });

// Letters that are not a plain letter with a mark.
const LETTERS: Record<string, string> = { ł: "l", ø: "o", đ: "d", ð: "d", ı: "i", ß: "ss", æ: "ae", œ: "oe", þ: "th" };
const plain = (text: string) =>
  text.toLowerCase().normalize("NFD").replaceAll(/\p{M}/gu, "").replaceAll(/[łøđðıßæœþ]/g, (letter) => LETTERS[letter])
    .replaceAll(/[^\p{L}\p{N}|]+/gu, " ").trim();

interface Line { text: string; names: string[] }

/** The list is ordered by the number of people, made by `scripts/towns.mjs`. */
export const parseTowns = (packed: Uint8Array): Line[] =>
  strFromU8(gunzipSync(packed)).split("\n").map((text) => {
    const [name, , , , , others] = text.split("\t");
    return { text, names: plain(others ? `${name}|${others}` : name).split("|") };
  });

/** Whole names before beginnings of names, and larger towns first. */
export function findTowns(lines: Line[], query: string): Town[] {
  const wanted = plain(query);
  if (!wanted) return [];
  const whole: Line[] = [], begun: Line[] = [];
  for (const line of lines) {
    if (line.names.includes(wanted)) whole.push(line);
    else if (begun.length < COUNT && line.names.some((name) => name.startsWith(wanted))) begun.push(line);
    if (whole.length === COUNT) break;
  }
  return [...whole, ...begun].slice(0, COUNT).map(({ text }) => {
    const [name, code, region, lat, lon] = text.split("\t");
    return { name, country: countries.of(code) ?? code, region, lat: Number(lat), lon: Number(lon) };
  });
}

let towns: Promise<Line[]> | null = null;

/** The list is downloaded with the first search. */
export async function searchTowns(query: string): Promise<Town[]> {
  towns ??= fetch(file).then(async (answer) => {
    if (!answer.ok) throw new Error(`The list of towns answered ${answer.status}`);
    return parseTowns(new Uint8Array(await answer.arrayBuffer()));
  });
  towns.catch(() => { towns = null; });
  return findTowns(await towns, query);
}
