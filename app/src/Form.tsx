import { IconDownload, IconKey, IconSettingsDown, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LinkedError, MAX_YEARS, type KeyState } from "./lib/cams";
import type { Country } from "./lib/countries";
import { daysAgo, laterOf, longDate } from "./lib/dates";
import { fileDates, PRICE_LICENCE, priceCsv, pvCsv, save, WEATHER_VARIABLES, weatherCsv, type Progress, type WeatherVariable } from "./lib/download";
import { compareWithPvgis, PVGIS_FROM, PVGIS_TO, type Comparison } from "./lib/pvgis";
import type { Quality } from "./lib/quality";
import { bestView } from "./lib/satellite";
import { DAY_AHEAD_START, DEFAULT_PANEL, settingsZip, WEATHER_START, type Panel, type Period } from "./lib/settings";
import type { Terrain } from "./lib/terrain";
import { isOpen, rateCurrency } from "./lib/zones";
import type { Place } from "./PlaceBar";

type Tab = "pv" | "weather" | "prices";
const TABS: { id: Tab; label: string }[] = [
  { id: "pv", label: "PV" }, { id: "weather", label: "Weather" }, { id: "prices", label: "Prices" }];

interface Props {
  place: Place;
  country: Country | null;
  terrain: Terrain | null;
  period: Period;
  onPeriod: (period: Period) => void;
  zones: string[];
  zone: string | null;
  onZone: (zone: string | null) => void;
  qualities: Quality[];
  height: number | null;
  onHeight: (height: number | null) => void;
  onComparison: (comparison: Comparison | null) => void;
  camsKey: string | null;
  keyState: KeyState;
  onKey: () => void;
}

const NUMBERS: Record<keyof Panel, { label: string; unit: string; min: number; max: number; step: number }> = {
  peakPower: { label: "Peak power", unit: "kWp", min: 0.1, max: 10000, step: 0.1 },
  loss: { label: "System losses", unit: "%", min: 0, max: 99, step: 1 },
  tilt: { label: "Tilt", unit: "°", min: 0, max: 90, step: 1 },
  azimuth: { label: "Direction, 180 is south", unit: "°", min: 0, max: 359, step: 1 },
  albedo: { label: "Ground albedo", unit: "", min: 0, max: 1, step: 0.05 },
};

const LOWEST = -430; // m, the shore of the Dead Sea
const HIGHEST = 8850;

function Check({ checked, onChange, disabled, children }: { checked: boolean; onChange: (on: boolean) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export function Form({ place, country, terrain, period, onPeriod, zones, zone, onZone, qualities, height, onHeight, onComparison, camsKey, keyState, onKey }: Props) {
  const [tab, setTab] = useState<Tab>("pv");
  const [panel, setPanel] = useState(() =>
    Object.fromEntries(Object.entries(DEFAULT_PANEL).map(([k, v]) => [k, String(v)])) as Record<keyof Panel, string>);
  const [variables, setVariables] = useState<WeatherVariable[]>(WEATHER_VARIABLES.map((v) => v.column));
  const [measured, setMeasured] = useState(true);
  const [forecast, setForecast] = useState(true);
  const [step, setStep] = useState<"hourly" | "quarterly">("quarterly");
  const [localCurrency, setLocalCurrency] = useState(true);
  const [calendar, setCalendar] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; error: boolean; link?: LinkedError["link"] } | null>(null);
  const control = useRef<AbortController | null>(null);

  const years = Number(period.end.slice(0, 4)) - Number(period.start.slice(0, 4)) + 1;

  useEffect(() => setStatus(null), [tab, place, period, zone, height]);
  const priced = zones.some(isOpen);

  // A comparison belongs to the PV that was downloaded, not to later changes in the form.
  useEffect(() => onComparison(null), [panel, period, height, onComparison]);
  useEffect(() => {
    if (tab === "prices" && !priced) setTab("pv");
  }, [tab, priced]);

  const currency = rateCurrency(country?.code);
  const hasHolidays = qualities.find((q) => q.id === "calendar")?.reason.startsWith("Public holidays") ?? false;
  const satellite = bestView(place.lat, place.lon)?.satellite;
  const invalid = (Object.keys(NUMBERS) as (keyof Panel)[]).find((key) => {
    const value = Number(panel[key]);
    return !panel[key].trim() || !(value >= NUMBERS[key].min && value <= NUMBERS[key].max);
  });

  // ERA5 is about 5 days behind, and the weather needs a day more than the period.
  const latest = tab === "pv" ? daysAgo(7) : tab === "weather" ? daysAgo(3) : daysAgo(1);
  const earliest = tab === "pv" ? satellite?.from ?? "2004-02-01" : tab === "weather" ? (measured ? WEATHER_START : DAY_AHEAD_START) : "2015-01-01";
  const tooLong = `The app calculates up to ${MAX_YEARS} calendar years at once. Use the settings for a longer period.`;
  const problem = !period.start || !period.end ? "Choose both dates."
    : period.start > period.end ? "The period has to start before it ends."
    : period.end > latest ? `The newest data here is from ${longDate(latest)}.`
    : tab !== "weather" && period.start < earliest ? `The data starts on ${longDate(earliest)}.`
    : tab === "weather" && period.end < earliest ? `The data starts on ${longDate(earliest)}.`
    : tab === "pv" && !satellite ? "PV can not be calculated for this place."
    : tab === "pv" && invalid ? `${NUMBERS[invalid].label.split(",")[0]} has to be between ${NUMBERS[invalid].min} and ${NUMBERS[invalid].max}.`
    : tab !== "prices" && height !== null && !(height >= LOWEST && height <= HIGHEST) ? `Height has to be between ${LOWEST} and ${HIGHEST} m.`
    : tab === "pv" && !terrain && height === null ? "The height of the place is not known yet."
    : tab === "pv" && years > MAX_YEARS ? tooLong
    : tab === "weather" && !measured && !forecast ? "Choose the weather, the forecast or both."
    : tab === "weather" && !variables.length ? "Choose at least one variable."
    : tab === "prices" && !zone ? "Choose a price zone."
    : tab === "prices" && !isOpen(zone!) ? `The prices of ${zone} are for private use only, so the app can not share them.`
    : null;

  const needsKey = tab === "pv" && satellite !== undefined && !camsKey;

  const fileName = (place.name ?? `${place.lat}_${place.lon}`).toLowerCase().replaceAll(/[^\p{L}\p{N}._-]+/gu, "-");

  async function run(task: (progress: Progress, signal: AbortSignal) => Promise<string>) {
    const { signal } = (control.current = new AbortController());
    setBusy(true);
    setStatus(null);
    try {
      setStatus({ text: await task((text) => setStatus({ text: `Downloading. ${text}`, error: false }), signal), error: false });
    } catch (error) {
      setStatus(signal.aborted ? { text: "Stopped.", error: false } : {
        text: error instanceof Error ? error.message : "The download failed.", error: true,
        link: error instanceof LinkedError ? error.link : undefined });
    } finally {
      setBusy(false);
    }
  }

  const numbers = Object.fromEntries(Object.entries(panel).map(([k, v]) => [k, Number(v)])) as unknown as Panel;

  const downloadSettings = () => run(async () => {
      save(`${fileName}_settings.zip`, settingsZip({
        name: place.name ?? `${place.lat}, ${place.lon}`, lat: place.lat, lon: place.lon,
        elevation: height ?? terrain!.elevation, period, panel: numbers,
      }), "application/zip");
      return "Saved. Unpack it in the main folder of the repository and run the PV pipeline."
        + (height === null ? "" : " The pipeline uses your height only for the sun, and finds the height of the weather itself.");
  });

  const downloads: Record<Tab, () => Promise<void>> = {
    pv: () => run(async (progress, signal) => {
      const { csv, energy, empty, slots, light, watts } = await pvCsv({
        key: camsKey!, place: { lat: place.lat, lon: place.lon, elevation: height ?? terrain!.elevation }, height, period, panel: numbers }, progress, signal);
      if (empty === slots) throw new Error("CAMS has no sunlight for this place and period.");
      save(`${fileName}_pv_${fileDates(period)}.csv`, csv, "text/csv");
      const saved = `Saved, ${Math.round(energy).toLocaleString("en-GB")} kWh in the whole period${empty ? `, with ${empty} of ${slots} quarters empty` : ""}.`;
      if (period.end < PVGIS_FROM || period.start > PVGIS_TO) return `${saved} PVGIS 6 has only 2014-2025, so there is nothing to compare with.`;
      progress("Comparing with PVGIS 6");
      const comparison = await compareWithPvgis(place, numbers, period, light, watts, signal).catch(() => undefined);
      if (signal.aborted || comparison === undefined) return `${saved} PVGIS 6 did not answer, so the PV was not compared.`;
      if (!comparison) return `${saved} PVGIS 6 has no data for this place.`;
      onComparison(comparison);
      return `${saved} It was compared with PVGIS 6, the result is under the map.`;
    }),
    weather: () => run(async (progress) => {
      const csv = await weatherCsv({ lat: place.lat, lon: place.lon, height, period, variables, measured, forecast }, progress);
      save(`${fileName}_weather_${fileDates(period)}.csv`, csv, "text/csv");
      return "Saved. The time is the start of the hour, in UTC.";
    }),
    prices: () => run(async (progress) => {
      const { csv, empty, slots } = await priceCsv({
        country: country!.code, zone: zone!, period, step, localCurrency, calendar: calendar && hasHolidays }, progress);
      if (empty === slots) throw new Error(`SMARD.de has no prices of ${zone} in this period.`);
      save(`${fileName}_prices_${fileDates(period)}.csv`, csv, "text/csv");
      return `Saved${empty ? `, with ${empty} of ${slots} slots empty` : ""}. The licence is ${PRICE_LICENCE}.`;
    }),
  };

  const number = (key: keyof Panel) => (
    <label className="field" key={key}>
      <span>{NUMBERS[key].label}</span>
      <span className="with-unit">
        <input type="number" min={NUMBERS[key].min} max={NUMBERS[key].max} step={NUMBERS[key].step} value={panel[key]}
          aria-invalid={invalid === key} onChange={(e) => setPanel({ ...panel, [key]: e.target.value })} />
        {NUMBERS[key].unit && <em>{NUMBERS[key].unit}</em>}
      </span>
    </label>
  );

  return (
    <form className="form" aria-label="Options" onSubmit={(e) => { e.preventDefault(); if (!problem && !busy && !needsKey) void downloads[tab](); }} noValidate>
      <div className="tabs" role="tablist">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="options"
            disabled={busy || (id === "prices" && !priced)} title={id === "prices" && !priced ? "There are no prices for this place" : undefined} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div id="options" role="tabpanel" aria-labelledby={`tab-${tab}`} className="options">
        <div className="pair">
          <label className="field"><span>First day</span>
            <input type="date" value={period.start} min={earliest} max={latest} onChange={(e) => onPeriod({ ...period, start: e.target.value })} /></label>
          <label className="field"><span>Last day</span>
            <input type="date" value={period.end} min={laterOf(earliest, period.start)} max={latest} onChange={(e) => onPeriod({ ...period, end: e.target.value })} /></label>
        </div>

        {tab !== "prices" && (
          <label className="field">
            <span>Height above sea level</span>
            <span className="with-unit">
              <input type="number" min={LOWEST} max={HIGHEST} step={1} value={height ?? ""} placeholder={terrain ? `${terrain.elevation}, from the map` : ""}
                onChange={(e) => onHeight(e.target.value === "" ? null : Number(e.target.value))} />
              <em>m</em>
            </span>
          </label>
        )}

        {tab === "pv" && <>
          <div className="pair">{number("peakPower")}{number("loss")}</div>
          <div className="pair">{number("tilt")}{number("azimuth")}</div>
          {number("albedo")}
          <p className="hint">
            The panel is crystalline silicon with free air behind it. How it reflects light and heats up
            follows <a href="https://doi.org/10.1016/j.solener.2021.12.044" target="_blank" rel="noreferrer">Kenny and Fiedler (2022)</a>.
          </p>
          {camsKey && <button type="button" className="secondary" onClick={onKey}><IconKey size={18} aria-hidden />Change the CAMS key</button>}
        </>}

        {tab === "weather" && <>
          <fieldset>
            <legend>Series</legend>
            <Check checked={measured} onChange={setMeasured}>Weather that came</Check>
            <Check checked={forecast} onChange={setForecast}>Forecast from the day before</Check>
          </fieldset>
          <fieldset>
            <legend>Variables</legend>
            {WEATHER_VARIABLES.map(({ column, label, unit }) => (
              <Check key={column} checked={variables.includes(column)}
                onChange={(on) => setVariables(on ? [...variables, column] : variables.filter((v) => v !== column))}>
                {label} <em>{unit}</em>
              </Check>
            ))}
          </fieldset>
          {forecast && period.start < DAY_AHEAD_START && (
            <p className="hint">This file has only real forecasts, so they are empty before {longDate(DAY_AHEAD_START)}. The weather pipeline makes the synthetic ones.</p>
          )}
        </>}

        {tab === "prices" && <>
          <label className="field"><span>Price zone</span>
            <select value={zone ?? ""} disabled={zones.length < 2} onChange={(e) => onZone(e.target.value || null)}>
              {!zones.length && <option value="">None here</option>}
              {zones.length > 1 && <option value="">Choose</option>}
              {zones.map((z) => <option key={z}>{z}</option>)}
            </select>
          </label>
          <label className="field"><span>Time step</span>
            <select value={step} onChange={(e) => setStep(e.target.value as typeof step)}>
              <option value="quarterly">15 minutes</option>
              <option value="hourly">1 hour</option>
            </select>
          </label>
          <fieldset>
            <legend>Columns</legend>
            <Check checked disabled onChange={() => {}}>Price in EUR</Check>
            {currency && <Check checked={localCurrency} onChange={setLocalCurrency}>Price in {currency}</Check>}
            {hasHolidays && zones.length > 0 && (
              <Check checked={calendar} onChange={setCalendar}>Weekends and holidays{country?.code === "PL" && ", G12w zones"}</Check>
            )}
          </fieldset>
        </>}
      </div>

      <div className="submit">
        {problem && <p className="problem" role="status">{problem}</p>}
        {needsKey && !problem && <p className="action" role="status"><IconKey size={18} aria-hidden />Action required. CAMS needs your own free key.</p>}
        {needsKey ? (
          <button type="button" className="primary" disabled={keyState === "checking"} onClick={onKey}>
            <IconKey size={18} aria-hidden />{keyState === "checking" ? "Checking your CAMS key" : "Add your key or get one"}
          </button>
        ) : (
          <button type="submit" className="primary" disabled={busy || problem !== null}>
            <IconDownload size={18} aria-hidden />{{ pv: "Download PV CSV", weather: "Download weather CSV", prices: "Download prices CSV" }[tab]}
          </button>
        )}
        {tab === "pv" && (busy
          ? <button type="button" className="secondary" onClick={() => control.current?.abort()}><IconX size={18} aria-hidden />Stop</button>
          : <button type="button" className="secondary" disabled={problem !== null && problem !== tooLong} onClick={() => void downloadSettings()}><IconSettingsDown size={18} aria-hidden />Settings for the pipeline</button>)}
        {status && <p className={status.error ? "problem" : "done"} role="status">
          {status.text} {status.link && <a href={status.link.href} target="_blank" rel="noreferrer">{status.link.text}</a>}
        </p>}
      </div>
    </form>
  );
}
