import { geoContains } from "d3-geo";
import { decode } from "fast-png";
import { COUNTRIES } from "./countries";

export interface Terrain {
  elevation: number; // m
  spread9km: number; // m, highest minus lowest point of the grid cell
  spread25km: number;
}

const TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const SIZE = 256;
const LIMIT = 85.05; // degrees, the edge of the Web Mercator map
const FINE = 12; // zoom, a pixel of about 25 m in Europe
const COARSE = 9; // about 200 m, so a grid cell needs four tiles at most

const STEPS = [-0.5, -0.25, 0, 0.25, 0.5];

const around = (lat: number, lon: number, km: number) =>
  STEPS.flatMap((y) => STEPS.map((x) => [
    lat + (y * km) / 111,
    lon + (x * km) / (111 * Math.max(0.05, Math.cos((lat * Math.PI) / 180))),
  ]));

function pixel(lat: number, lon: number, zoom: number) {
  const phi = (Math.max(-LIMIT, Math.min(LIMIT, lat)) * Math.PI) / 180;
  const side = 2 ** zoom * SIZE;
  const x = Math.floor(((((lon + 180) % 360) + 360) % 360) / 360 * side);
  const y = Math.min(side - 1, Math.max(0, Math.floor(((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) * side)));
  return { tile: `${zoom}/${Math.floor(x / SIZE)}/${Math.floor(y / SIZE)}`, at: (y % SIZE) * SIZE + (x % SIZE) };
}

async function heights(points: number[][], zoom: number, signal: AbortSignal): Promise<number[]> {
  const pixels = points.map(([lat, lon]) => pixel(lat, lon, zoom));
  const tiles = new Map(await Promise.all([...new Set(pixels.map((p) => p.tile))].map(async (tile) => {
    const answer = await fetch(`${TILES}/${tile}.png`, { signal });
    if (!answer.ok) throw new Error(`The terrain tiles answered ${answer.status}`);
    return [tile, decode(await answer.arrayBuffer())] as const;
  })));
  return pixels.map(({ tile, at }) => {
    const { data, channels } = tiles.get(tile)!;
    const [red, green, blue] = [0, 1, 2].map((i) => data[at * channels + i]);
    return red * 256 + green + blue / 256 - 32768;
  });
}

/**
 * Terrain Tiles of Mapzen on AWS, which have no limit of requests.
 * https://github.com/tilezen/joerd/blob/master/docs/formats.md#terrarium
 */
export async function fetchTerrain(lat: number, lon: number, signal: AbortSignal): Promise<Terrain> {
  const [[centre], near] = await Promise.all([
    heights([[lat, lon]], FINE, signal), heights([...around(lat, lon, 9), ...around(lat, lon, 25)], COARSE, signal)]);
  // The tiles hold the bottom of the sea too, but some land is really below its level.
  const sea = centre < 0 && !COUNTRIES.some((country) => geoContains(country, [lon, lat]));
  const elevation = sea ? 0 : centre;
  const spread = (cell: number[]) => {
    const land = cell.map((height) => Math.max(height, Math.min(0, elevation)));
    return Math.round(Math.max(...land) - Math.min(...land));
  };
  return { elevation: Math.round(elevation), spread9km: spread(near.slice(0, 25)), spread25km: spread(near.slice(25)) };
}
