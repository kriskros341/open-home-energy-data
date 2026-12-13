import { strToU8, zipSync } from "fflate";
import periodPy from "../../../common/period.py?raw";
import placePy from "../../../common/place.py?raw";
import pvPy from "../../../common/pv.py?raw";
import weatherPy from "../../../common/weather.py?raw";
import { addDays } from "./dates";

/**
 * The files of `common` are the only place where the defaults live. The form starts from them, and
 * the download is the same files with the values changed.
 */
function read(source: string, name: string): string {
  const found = source.match(new RegExp(`^${name} = ([^#\\n]*?)\\s*(?:#.*)?$`, "m"));
  if (!found) throw new Error(`common has no constant ${name}`);
  return found[1].replaceAll('"', "");
}

function write(source: string, values: Record<string, string | number>): string {
  let text = source;
  for (const [name, value] of Object.entries(values)) {
    read(text, name);
    const literal = typeof value === "string" ? `"${value}"` : String(value);
    text = text.replace(new RegExp(`^${name} = [^#\\n]*?(\\s*#.*)?$`, "m"), (_, comment = "") => `${name} = ${literal}${comment}`);
  }
  return text;
}

export interface Period {
  start: string;
  end: string;
}

export interface Panel {
  tilt: number;
  azimuth: number;
  peakPower: number;
  loss: number;
  albedo: number;
}

export const DEFAULT_PLACE = {
  lat: Number(read(placePy, "LATITUDE")),
  lon: Number(read(placePy, "LONGITUDE")),
};

export const DEFAULT_PERIOD: Period = { start: read(periodPy, "START"), end: read(periodPy, "END") };

export const DEFAULT_PANEL: Panel = {
  tilt: Number(read(pvPy, "SURFACE_TILT")),
  azimuth: Number(read(pvPy, "SURFACE_AZIMUTH")),
  peakPower: Number(read(pvPy, "PEAK_POWER")),
  loss: Number(read(pvPy, "LOSS")),
  albedo: Number(read(pvPy, "ALBEDO")),
};

/** Not in the form. They are the values of Kenny and Fiedler, doi:10.1016/j.solener.2021.12.044. */
export const PANEL_MODEL = {
  iamAr: Number(read(pvPy, "IAM_A_R")),
  faimanU0: Number(read(pvPy, "FAIMAN_U0")),
  faimanU1: Number(read(pvPy, "FAIMAN_U1")),
};

export const WEATHER_MODEL = read(weatherPy, "WEATHER_MODEL");
export const WEATHER_START = read(weatherPy, "WEATHER_START");
export const DAY_AHEAD_MODEL = read(weatherPy, "DAY_AHEAD_MODEL");
export const DAY_AHEAD_START = read(weatherPy, "DAY_AHEAD_START");
export const WEATHER_END = read(weatherPy, "END");
export const SEED = Number(read(weatherPy, "SEED"));

export interface Settings {
  name: string;
  lat: number;
  lon: number;
  elevation: number;
  period: Period;
  panel: Panel;
}

export function settingsFiles({ name, lat, lon, elevation, period, panel }: Settings): Record<string, string> {
  return {
    "common/place.py": write(placePy, { LATITUDE: lat, LONGITUDE: lon, ELEVATION: elevation })
      .replace(/^"""\n.*?\. The same point/s, () => `"""\n${name.replaceAll(/["\\]/g, "")}. The same point`)
      .replace("  # m, as PVGIS reports it", "  # m"),
    "common/period.py": write(periodPy, { START: period.start, END: period.end }),
    "common/pv.py": write(pvPy, {
      SURFACE_TILT: panel.tilt, SURFACE_AZIMUTH: panel.azimuth, PEAK_POWER: panel.peakPower,
      LOSS: panel.loss, ALBEDO: panel.albedo,
    }),
    // The radiation of the last hour is stamped with the next day, so the weather ends a day later.
    "common/weather.py": write(weatherPy, { END: addDays(period.end, 1) }),
  };
}

export function settingsZip(settings: Settings): Uint8Array {
  return zipSync(Object.fromEntries(
    Object.entries(settingsFiles(settings)).map(([path, text]) => [path, strToU8(text)])));
}
