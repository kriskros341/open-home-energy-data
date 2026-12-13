import { VIEW_LIMIT } from "./satellite";
import { NEAR, TESTED, type Result, type TestedPlace } from "./tests";

type Vector = [number, number, number];
const rad = Math.PI / 180;
const CORNERS = 72; // of the circle around a place, every 5 degrees

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const vector = (lat: number, lon: number): Vector =>
  [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];

const latLon = ([x, y, z]: Vector): [number, number] => [Math.atan2(z, Math.hypot(x, y)) / rad, Math.atan2(y, x) / rad];

function circle({ lat, lon }: TestedPlace, km: number): Vector[] {
  const centre = vector(lat, lon);
  const north = vector(lat + 90, lon);
  const east = vector(0, lon + 90);
  const size = km / 6371;
  return Array.from({ length: CORNERS }, (_, i) => {
    const turn = (2 * Math.PI * i) / CORNERS;
    return centre.map((c, k) =>
      Math.cos(size) * c + Math.sin(size) * (Math.cos(turn) * north[k] + Math.sin(turn) * east[k])) as Vector;
  });
}

/** Sutherland-Hodgman: the part of a convex shape where `inside`, linear in the coordinates, is not negative. */
function cut<P extends number[]>(shape: P[], inside: (point: P) => number): P[] {
  return shape.flatMap((point, i) => {
    const before = shape[(i + shape.length - 1) % shape.length];
    const [a, b] = [inside(before), inside(point)];
    const edge = before.map((v, k) => v + (a / (a - b)) * (point[k] - v)) as P;
    return [...(a >= 0 !== b >= 0 ? [edge] : []), ...(b >= 0 ? [point] : [])];
  });
}

export interface Cell {
  place: TestedPlace;
  ring: [number, number][]; // latitude, longitude
}

/**
 * Voronoi cells of the places with a result in `value`, so a cell holds the points for which
 * `nearestTest` gives its place. They end `NEAR` km from the place. `pv` ends them also where CAMS does.
 */
export function cells(value: Result, pv: boolean, places = TESTED): Cell[] {
  const found = places.filter((place) => !Number.isNaN(place[value]));
  return found.map((place) => {
    const here = vector(place.lat, place.lon);
    let shape = circle(place, NEAR);
    for (const other of found) {
      if (other === place) continue;
      const there = vector(other.lat, other.lon);
      shape = cut(shape, (point) => dot(point, here) - dot(point, there));
    }
    const ring = shape.map(latLon);
    return { place, ring: pv ? cut(ring, ([lat]) => VIEW_LIMIT - lat) : ring };
  }).filter((cell) => cell.ring.length);
}
