import { useCallback, useEffect, useMemo, useState } from "react";
import { Form } from "./Form";
import { Jobs } from "./Jobs";
import { KeyDialog } from "./KeyDialog";
import { checkKey, storedKey, storeKey, type KeyState } from "./lib/cams";
import { countryAt } from "./lib/countries";
import type { Comparison } from "./lib/pvgis";
import { assess } from "./lib/quality";
import { DEFAULT_PERIOD, DEFAULT_PLACE } from "./lib/settings";
import { fetchTerrain, type Terrain } from "./lib/terrain";
import { zoneAt } from "./lib/zoneShapes";
import { zonesAt } from "./lib/zones";
import { MapView } from "./MapView";
import { PlaceBar, type Place } from "./PlaceBar";
import { SourceQuality } from "./SourceQuality";
import { startTour, tourSeen } from "./tour";

export function App() {
  const [place, setPlace] = useState<Place>({ ...DEFAULT_PLACE, name: "Gliwice" });
  const [terrain, setTerrain] = useState<Terrain | null>(null);
  const [terrainFailed, setTerrainFailed] = useState(false);
  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const [zoneChoice, setZoneChoice] = useState<string | null>(null);
  const [holidayCountries, setHolidayCountries] = useState<Set<string> | null>(null);

  const [height, setHeight] = useState<number | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [camsKey, setCamsKey] = useState(storedKey);
  const [keyState, setKeyState] = useState<KeyState>(camsKey ? "checking" : "none");
  const [keyOpen, setKeyOpen] = useState(false);

  useEffect(() => {
    if (!tourSeen()) startTour();
  }, []);

  useEffect(() => {
    const key = storedKey();
    if (key) void checkKey(key).then(setKeyState);
  }, []);

  async function saveKey(key: string, remember: boolean) {
    const before = keyState;
    setKeyState("checking");
    const state = await checkKey(key);
    if (state === "valid") {
      storeKey(key, remember);
      setCamsKey(key);
    }
    // A wrong key does not replace one that works.
    setKeyState(state === "valid" ? state : before);
    return state;
  }

  function removeKey() {
    storeKey(null, false);
    setCamsKey(null);
    setKeyState("none");
  }

  const openKey = useCallback(() => setKeyOpen(true), []);
  const closeKey = useCallback(() => setKeyOpen(false), []);

  useEffect(() => {
    fetch("https://date.nager.at/api/v3/AvailableCountries")
      .then((answer) => answer.json())
      .then((countries: { countryCode: string }[]) => setHolidayCountries(new Set(countries.map((c) => c.countryCode))))
      .catch(() => setHolidayCountries(new Set()));
  }, []);

  useEffect(() => {
    const control = new AbortController();
    setTerrain(null);
    setTerrainFailed(false);
    setHeight(null);
    setZoneChoice(null);
    fetchTerrain(place.lat, place.lon, control.signal).then(setTerrain)
      .catch(() => control.signal.aborted || setTerrainFailed(true));
    return () => control.abort();
  }, [place]);

  const country = useMemo(() => countryAt(place.lat, place.lon), [place]);
  const zones = zonesAt(country?.code, place.lat, place.lon);
  const zoneHere = useMemo(() => zoneAt(zonesAt(country?.code, place.lat, place.lon), place.lat, place.lon), [country, place]);
  const zone = zones.find((z) => z === zoneChoice) ?? zoneHere;
  const qualities = assess({ ...place, country, terrain, terrainFailed, period, zones, zone, camsKey: keyState, height, comparison }, holidayCountries);

  return (
    <div className="page">
      <header className="top">
        <h1>Open home energy data</h1>
        <p>PV, weather and prices for a home anywhere on the map</p>
        <button type="button" className="secondary" onClick={startTour}>Show me around</button>
      </header>
      <main className="layout">
        <div className="left">
          <PlaceBar place={place} country={country} elevation={terrain?.elevation ?? null} onSelect={setPlace} />
          <MapView place={place} onSelect={setPlace} />
          <SourceQuality qualities={qualities} onKey={openKey} />
        </div>
        <div className="right">
          <Form place={place} country={country} terrain={terrain} period={period} onPeriod={setPeriod}
            zones={zones} zone={zone} onZone={setZoneChoice} qualities={qualities}
            height={height} onHeight={setHeight} onComparison={setComparison}
            camsKey={keyState === "valid" ? camsKey : null} keyState={keyState} onKey={openKey} />
          <Jobs />
        </div>
      </main>
      {keyOpen && <KeyDialog state={keyState} onSave={saveKey} onRemove={removeKey} onClose={closeKey} />}
      <footer className="foot">
        Data: CAMS and ERA5 (Copernicus), ECMWF through <a href="https://open-meteo.com/">Open-Meteo</a>,
        Bundesnetzagentur | <a href="https://www.smard.de/en">SMARD.de</a>, PVGIS 6 (European Commission), European Central
        Bank, <a href="https://date.nager.at">Nager.Date</a>. Borders: Natural Earth. Heights: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a> of Mapzen. Towns: <a href="https://www.geonames.org">GeoNames</a>.
      </footer>
    </div>
  );
}
