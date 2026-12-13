import { encode } from "fast-png";
import { afterEach, expect, test, vi } from "vitest";
import { fetchTerrain } from "./terrain";

/** Tiles where every pixel has the height given for its zoom. */
function flat(heights: Record<string, number>) {
  const fetched = vi.fn(async (url: string) => {
    const value = heights[url.match(/terrarium\/(\d+)\//)![1]] + 32768;
    const data = new Uint8Array(256 * 256 * 3);
    for (let i = 0; i < data.length; i += 3) data.set([value >> 8, value & 255, 0], i);
    return new Response(encode({ width: 256, height: 256, data, channels: 3, depth: 8 }) as Uint8Array<ArrayBuffer>);
  });
  vi.stubGlobal("fetch", fetched);
  return fetched;
}

afterEach(() => vi.unstubAllGlobals());
const at = (lat: number, lon: number) => fetchTerrain(lat, lon, new AbortController().signal);

test("the height of a place and few tiles for it", async () => {
  const fetched = flat({ 12: 223, 9: 220 });
  expect(await at(50.292, 18.663)).toEqual({ elevation: 223, spread9km: 0, spread25km: 0 });
  expect(fetched.mock.calls.length).toBeLessThanOrEqual(5);
});

test("the sea is at 0 m and land can be lower", async () => {
  flat({ 12: -60, 9: -60 });
  expect((await at(56, 3)).elevation).toBe(0); // North Sea
  flat({ 12: -4, 9: -4 });
  expect((await at(52.4, 4.8)).elevation).toBe(-4); // Amsterdam
});
