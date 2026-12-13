/**
 * Makes `src/lib/towns.bin`, the list for the search of a town, from the towns of GeoNames with more than
 * 1000 people. https://download.geonames.org/export/dump/readme.txt
 *
 *     node scripts/towns.mjs
 */
import { writeFile } from "node:fs/promises";
import { gzipSync, strFromU8, strToU8, unzipSync } from "fflate";

const SOURCE = "https://download.geonames.org/export/dump";
const MANY = 50_000; // people, from here also the names in other languages, such as Warszawa for Warsaw
const LATIN = /^[\p{Script=Latin}' .-]+$/u;

const get = async (file) => {
  const answer = await fetch(`${SOURCE}/${file}`);
  if (!answer.ok) throw new Error(`GeoNames answered ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
};
const lines = (bytes) => strFromU8(bytes).trim().split("\n").map((line) => line.split("\t"));

const regions = new Map(lines(await get("admin1CodesASCII.txt")).map(([code, name]) => [code, name]));
const towns = lines(unzipSync(await get("cities1000.zip"))["cities1000.txt"])
  .sort((a, b) => b[14] - a[14])
  .map(([, name, , others, lat, lon, , , country, , region, , , , people]) => [
    name, country, regions.get(`${country}.${region}`) ?? "", Number(lat).toFixed(3), Number(lon).toFixed(3),
    people >= MANY ? [...new Set(others.split(","))].filter((other) => other !== name && LATIN.test(other)).join("|") : "",
  ].join("\t"));
const packed = gzipSync(strToU8(towns.join("\n")), { level: 9, mtime: 0 });
await writeFile(new URL("../src/lib/towns.bin", import.meta.url), packed);
console.log(`${towns.length} towns, ${(packed.length / 1e6).toFixed(1)} MB`);
