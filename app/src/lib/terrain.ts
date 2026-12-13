export interface Terrain {
  elevation: number; // m
  spread9km: number; // m, highest minus lowest point of the grid cell
  spread25km: number;
}

const STEPS = [-0.5, -0.25, 0, 0.25, 0.5];

const around = (lat: number, lon: number, km: number) =>
  STEPS.flatMap((y) => STEPS.map((x) => [
    Math.max(-90, Math.min(90, lat + (y * km) / 111)),
    lon + (x * km) / (111 * Math.max(0.05, Math.cos((lat * Math.PI) / 180))),
  ]));

const spread = (heights: number[]) => Math.round(Math.max(...heights) - Math.min(...heights));

/** Heights of the Copernicus DEM, 90 m, through Open-Meteo. */
export async function fetchTerrain(lat: number, lon: number, signal: AbortSignal): Promise<Terrain> {
  const points = [[lat, lon], ...around(lat, lon, 9), ...around(lat, lon, 25)];
  const answer = await fetch("https://api.open-meteo.com/v1/elevation"
    + `?latitude=${points.map((p) => p[0].toFixed(4)).join()}`
    + `&longitude=${points.map((p) => (((p[1] + 540) % 360) - 180).toFixed(4)).join()}`, { signal });
  if (!answer.ok) throw new Error(`Open-Meteo answered ${answer.status}`);
  const heights: number[] = (await answer.json()).elevation;
  return { elevation: Math.round(heights[0]), spread9km: spread(heights.slice(1, 26)), spread25km: spread(heights.slice(26)) };
}
