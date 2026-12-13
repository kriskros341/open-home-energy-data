import { mkdir, writeFile } from "node:fs/promises";
import places from "../../data/places.json";
import { LinkedError } from "./lib/cams";
import { countryAt } from "./lib/countries";
import { datasetZip } from "./lib/dataset";
import { DEFAULT_PANEL, DEFAULT_PERIOD, type Period } from "./lib/settings";
import { fetchTerrain } from "./lib/terrain";
import { zoneAt } from "./lib/zoneShapes";
import { isOpen, zonesAt } from "./lib/zones";

const TRIES = 8;
const PAUSE = 10 * 60_000; // ms, Open-Meteo limits the requests of an hour

/** Years that CAMS already gave are kept between the tries. */
async function patiently<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      console.log(`Try ${attempt} failed. ${error instanceof Error ? error.message : error}`);
      const refused = error instanceof LinkedError || (error instanceof Error && error.message.includes("did not accept the key"));
      if (refused || attempt === TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, PAUSE));
    }
  }
}

export async function makeDataset([name, folder, start, end]: string[], key: string | undefined) {
  const place = places.find((p) => p.name === name);
  if (!place) throw new Error(`data/places.json has no ${name}.`);
  if (!key) throw new Error("CAMS_KEY is empty.");
  const { lat, lon } = place;
  const period: Period = start ? { start, end } : DEFAULT_PERIOD;
  const country = countryAt(lat, lon);
  const zone = zoneAt(zonesAt(country?.code, lat, lon), lat, lon);

  const { content, pv } = await patiently(async () => {
    const control = new AbortController();
    try {
      const { elevation } = await fetchTerrain(lat, lon, control.signal);
      const notes = new Map<string, string>();
      return await datasetZip({
        key, name, place: { lat, lon, elevation }, height: null, period, panel: DEFAULT_PANEL, country,
        zone: zone && isOpen(zone) ? zone : null, holidays: country !== null,
      }, (step) => ({ note, done }) => {
        const text = note ?? (done === undefined ? "" : `${done} ready`);
        if (text && notes.get(step) !== text) console.log(`${step}: ${text}`);
        notes.set(step, text);
      }, control.signal);
    } finally {
      control.abort(); // when one source fails, the others stop too
    }
  });
  if (pv.empty === pv.slots) throw new Error("CAMS has no sunlight for this place and period.");
  const file = `${folder}/${name.toLowerCase().normalize("NFD").replaceAll(/\p{M}/gu, "")}_${period.start}_${period.end}.zip`;
  await mkdir(folder, { recursive: true });
  await writeFile(file, content);
  console.log(`${file}, ${(content.length / 1e6).toFixed(1)} MB, zone ${zone}, ${Math.round(pv.energy)} kWh, ${pv.empty} of ${pv.slots} quarters empty`);
}
