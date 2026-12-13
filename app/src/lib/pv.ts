import type { Irradiance } from "./cams";
import { PANEL_MODEL, type Panel } from "./settings";

/**
 * CAMS2PV in the browser. The steps and the numbers are those of
 * `reproduce/pv_pipeline_CAMS/pv_pipeline_CAMS.ipynb`, where they are explained and cited, and of
 * pvlib 0.16. `pv.test.ts` compares the result with the published series.
 */
const rad = Math.PI / 180;
const sin = (degrees: number) => Math.sin(degrees * rad);
const cos = (degrees: number) => Math.cos(degrees * rad);

interface Sun {
  zenith: number; // degrees, with refraction
  geometric: number; // the same without it
  azimuth: number; // degrees clockwise from north
}

/** Low accuracy position of J. Meeus, Astronomical Algorithms, chapter 25, good to 0.01 degrees. */
export function sunAt(time: number, lat: number, lon: number, elevation: number): Sun {
  const days = time / 86_400_000 - 10957.5; // since J2000
  const t = days / 36525;
  const anomaly = 357.52911 + 35999.05029 * t;
  const centre = (1.914602 - 0.004817 * t) * sin(anomaly) + 0.019993 * sin(2 * anomaly) + 0.000289 * sin(3 * anomaly);
  const node = 125.04 - 1934.136 * t;
  const longitude = 280.46646 + 36000.76983 * t + centre - 0.00569 - 0.00478 * sin(node);
  const tilt = 23.439291 - 0.0130042 * t + 0.00256 * cos(node);
  const ascension = Math.atan2(cos(tilt) * sin(longitude), cos(longitude)) / rad;
  const declination = Math.asin(sin(tilt) * sin(longitude)) / rad;
  const hourAngle = 280.46061837 + 360.98564736629 * days + lon - ascension;
  const height = Math.asin(sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hourAngle)) / rad;
  const azimuth = 180 + Math.atan2(sin(hourAngle), cos(hourAngle) * sin(lat) - Math.tan(declination * rad) * cos(lat)) / rad;
  const pressure = ((44331.514 - elevation) / 11880.516) ** (1 / 0.1902632); // hPa
  const refraction = height < -0.83337 ? 0
    : ((pressure / 1010) * (283 / (273 + 12)) * 1.02) / (60 * Math.tan((height + 10.3 / (height + 5.11)) * rad));
  return { zenith: 90 - height - refraction, geometric: 90 - height, azimuth };
}

/** Light above the atmosphere on a surface that faces the sun, W/m2, Spencer. */
export function extraterrestrial(time: number): number {
  const first = Date.UTC(new Date(time).getUTCFullYear(), 0, 1);
  const angle = (2 * Math.PI * Math.floor((time - first) / 86_400_000)) / 365;
  return 1366.1 * (1.00011 + 0.034221 * Math.cos(angle) + 0.00128 * Math.sin(angle) + 0.000719 * Math.cos(2 * angle) + 0.000077 * Math.sin(2 * angle));
}

const PEREZ_BINS = [1.065, 1.23, 1.5, 1.95, 2.8, 4.5, 6.2];
const PEREZ = [
  [-0.008, 0.588, -0.062, -0.06, 0.072, -0.022],
  [0.13, 0.683, -0.151, -0.019, 0.066, -0.029],
  [0.33, 0.487, -0.221, 0.055, -0.064, -0.026],
  [0.568, 0.187, -0.295, 0.109, -0.152, -0.014],
  [0.873, -0.392, -0.362, 0.226, -0.462, 0.001],
  [1.132, -1.237, -0.412, 0.288, -0.823, 0.056],
  [1.06, -1.6, -0.359, 0.264, -1.127, 0.131],
  [0.678, -0.327, -0.25, 0.156, -1.377, 0.251],
];

/** Scattered light of the sky on the panel, W/m2. */
function perez(dhi: number, dni: number, extra: number, zenith: number, projection: number, tilt: number): number {
  if (zenith > 90 || dhi <= 0) return 0;
  const airmass = 1 / (cos(zenith) + 0.50572 * (6.07995 + 90 - zenith) ** -1.6364);
  const z = zenith * rad;
  const brightness = (dhi * airmass) / extra;
  const clearness = ((dhi + dni) / dhi + 1.041 * z ** 3) / (1 + 1.041 * z ** 3);
  const row = PEREZ[PEREZ_BINS.filter((edge) => clearness >= edge).length];
  const circumsolar = Math.max(0, row[0] + row[1] * brightness + row[2] * z);
  const horizon = row[3] + row[4] * brightness + row[5] * z;
  return Math.max(0, dhi * (0.5 * (1 - circumsolar) * (1 + cos(tilt))
    + (circumsolar * Math.max(projection, 0)) / Math.max(cos(zenith), cos(85)) + horizon * sin(tilt)));
}

/** Shares of the light from the sky and from the ground that pass the glass, Martin and Ruiz. */
function diffuseThroughGlass(tilt: number, aR: number) {
  const beta = Math.max(tilt, 1e-6) * rad;
  const c2 = 0.5 * aR - 0.154;
  const share = (term: number) => 1 - Math.exp((-(0.4244 + c2 * term) * term) / aR);
  const s = Math.sin(beta);
  return {
    sky: share(s + (Math.PI - beta - s) / (1 + Math.cos(beta))),
    ground: share(s + (beta - s) / (1 - Math.cos(beta))),
  };
}

/** Crystalline silicon, the coefficients of PVGIS 5. */
const HULD = [-0.017237, -0.040465, -0.004702, 0.000149, 0.00017, 0.000005];

/** Hourly values from ERA5. `start` is the time of the first one. */
export interface Met {
  start: number;
  temperature: number[];
  wind: number[];
}

const HOUR = 3_600_000;

function between(values: number[], start: number, time: number): number {
  const at = (time - start) / HOUR;
  const before = Math.min(Math.floor(at), values.length - 1);
  const next = values[Math.min(before + 1, values.length - 1)];
  return values[before] + (next - values[before]) * (at - Math.floor(at));
}

/** Mean AC power of each quarter, W. */
export function pvPower(light: Irradiance, met: Met, place: { lat: number; lon: number; elevation: number }, panel: Panel): number[] {
  const kept = diffuseThroughGlass(panel.tilt, PANEL_MODEL.iamAr);
  return light.time.map((start, i) => {
    const [ghi, dni, dhi] = [light.ghi[i], light.dni[i], light.dhi[i]];
    if (Number.isNaN(ghi + dni + dhi)) return NaN;
    if (ghi <= 0) return 0;
    const middle = start + HOUR / 8;
    const sun = sunAt(middle, place.lat, place.lon, place.elevation);
    const projection = cos(panel.tilt) * cos(sun.zenith) + sin(panel.tilt) * sin(sun.zenith) * cos(sun.azimuth - panel.azimuth);
    const direct = Math.max(dni * projection, 0);
    const sky = perez(dhi, dni, extraterrestrial(middle), sun.zenith, projection, panel.tilt);
    const ground = (ghi * panel.albedo * (1 - cos(panel.tilt))) / 2;

    const passed = projection <= 0 ? 0 : (1 - Math.exp(-projection / PANEL_MODEL.iamAr)) / (1 - Math.exp(-1 / PANEL_MODEL.iamAr));
    const effective = (direct * passed + kept.sky * sky + kept.ground * ground) / 1000;
    if (effective <= 0) return 0;
    const heat = PANEL_MODEL.faimanU0 + PANEL_MODEL.faimanU1 * between(met.wind, met.start, middle);
    const t = between(met.temperature, met.start, middle) + (direct + sky + ground) / heat - 25;
    const log = Math.log(effective);
    const [k1, k2, k3, k4, k5, k6] = HULD;
    const dc = 1000 * panel.peakPower * effective
      * (1 + k1 * log + k2 * log ** 2 + k3 * t + k4 * t * log + k5 * t * log ** 2 + k6 * t ** 2);
    return Math.max(0, dc * (1 - panel.loss / 100));
  });
}
