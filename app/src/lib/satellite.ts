/**
 * How the satellites behind CAMS see a place. CAMS gives cloudy skies only inside the view of
 * Meteosat, from 2004, and Himawari, from 2016. The limits are those of `get_cams` in pvlib,
 * https://pvlib-python.readthedocs.io, latitude -66 to 66 and longitude -66 to 180.
 */
export interface Satellite {
  name: string;
  lon: number;
  from: string;
  pixel: number; // km, straight below the satellite
}

export const SATELLITES: Satellite[] = [
  { name: "Meteosat", lon: 0, from: "2004-02-01", pixel: 3 },
  { name: "Himawari", lon: 140.7, from: "2016-01-01", pixel: 2 },
];

export const VIEW_LIMIT = 66; // degrees
export const LOW_VIEW = 65; // degrees from overhead, above it clouds are seen from the side

const RADIUS = 6378 / 42164; // of the Earth, in units of the orbit
const rad = Math.PI / 180;

const lonGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Angle between the satellite and the point overhead, in degrees. */
export function viewAngle(satellite: Satellite, lat: number, lon: number): number {
  const centre = Math.acos(Math.cos(lat * rad) * Math.cos(lonGap(lon, satellite.lon) * rad));
  return Math.atan2(Math.sin(centre), Math.cos(centre) - RADIUS) / rad;
}

/** Radius of the circle on the ground inside which the view angle is smaller, in degrees of arc. */
export const viewRadius = (angle: number) => angle - Math.asin(RADIUS * Math.sin(angle * rad)) / rad;

export interface View {
  satellite: Satellite;
  angle: number;
  pixel: number; // km, along the direction of the view, the longer side
}

export function bestView(lat: number, lon: number): View | null {
  if (Math.abs(lat) > VIEW_LIMIT || lon < -VIEW_LIMIT) return null;
  const views = SATELLITES.map((satellite) => {
    const angle = viewAngle(satellite, lat, lon);
    const distance = Math.sin(viewRadius(angle) * rad) / Math.sin(angle * rad) || 1 - RADIUS;
    return { satellite, angle, pixel: (satellite.pixel * distance) / (1 - RADIUS) / Math.cos(angle * rad) };
  });
  return views.sort((a, b) => a.angle - b.angle)[0];
}
