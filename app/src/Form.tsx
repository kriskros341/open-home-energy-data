import { useEffect, useState, type ReactNode } from "react";
import { DateField } from "./DateField";
import { MAX_YEARS, type KeyState } from "./lib/cams";
import type { Country } from "./lib/countries";
import { addDays, daysAgo, earlierOf, laterOf, longDate } from "./lib/dates";
import { WEATHER_VARIABLES, type WeatherVariable } from "./lib/download";
import { isActive, queue, save, useJobs, type JobPlan, type Kind } from "./lib/jobs";
import { datasetPlan, pricePlan, pvPlan, samePv, weatherPlan } from "./lib/plans";
import type { Comparison } from "./lib/pvgis";
import type { Quality } from "./lib/quality";
import { DAILY, nextDay, useRequestsLeft } from "./lib/quota";
import { bestView } from "./lib/satellite";
import { DAY_AHEAD_START, DEFAULT_PANEL, DEFAULT_PERIOD, settingsZip, WEATHER_START, type Panel, type Period } from "./lib/settings";
import type { Terrain } from "./lib/terrain";
import { isOpen, rateCurrency } from "./lib/zones";
import type { Place } from "./PlaceBar";

const TABS: { id: Kind; label: string }[] = [
  { id: "dataset", label: "All" }, { id: "pv", label: "PV" }, { id: "weather", label: "Weather" },
  { id: "prices", label: "Prices" }];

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

const thisYear = Number(daysAgo(0).slice(0, 4));
const yearPeriod = (year: number): Period => ({ start: `${year}-01-01`, end: `${year}-12-31` });
const QUICK: { label: string; period: Period }[] = [
  ...[thisYear - 2, thisYear - 1].map((year) => ({ label: String(year), period: yearPeriod(year) })),
  { label: "Last 12 months", period: { start: addDays(daysAgo(7), -364), end: daysAgo(7) } },
  { label: "2020 to now", period: { start: DEFAULT_PERIOD.start, end: daysAgo(7) } },
];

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
  const [tab, setTab] = useState<Kind>("dataset");
  const [panel, setPanel] = useState(() =>
    Object.fromEntries(Object.entries(DEFAULT_PANEL).map(([k, v]) => [k, String(v)])) as Record<keyof Panel, string>);
  const [variables, setVariables] = useState<WeatherVariable[]>(WEATHER_VARIABLES.map((v) => v.column));
  const [measured, setMeasured] = useState(true);
  const [forecast, setForecast] = useState(true);
  const [step, setStep] = useState<"hourly" | "quarterly">("quarterly");
  const [localCurrency, setLocalCurrency] = useState(true);
  const [calendar, setCalendar] = useState(true);
  const [status, setStatus] = useState("");
  const jobs = useJobs();

  const years = Number(period.end.slice(0, 4)) - Number(period.start.slice(0, 4)) + 1;

  useEffect(() => setStatus(""), [tab, place, period, zone, height]);
  const priced = zones.some(isOpen);

  useEffect(() => {
    if (tab === "prices" && !priced) setTab("dataset");
  }, [tab, priced]);

  const currency = rateCurrency(country?.code);
  const hasHolidays = qualities.find((q) => q.id === "calendar")?.reason.startsWith("Public holidays") ?? false;
  const satellite = bestView(place.lat, place.lon)?.satellite;
  const invalid = (Object.keys(NUMBERS) as (keyof Panel)[]).find((key) => {
    const value = Number(panel[key]);
    return !panel[key].trim() || !(value >= NUMBERS[key].min && value <= NUMBERS[key].max);
  });

  const solar = tab === "pv" || tab === "dataset";

  // ERA5 is about 5 days behind, and the weather needs a day more than the period.
  const latest = solar ? daysAgo(7) : tab === "weather" ? daysAgo(3) : daysAgo(1);
  const earliest = tab === "dataset" ? laterOf(WEATHER_START, satellite?.from ?? "") : tab === "pv" ? satellite?.from ?? "2004-02-01" : tab === "weather" ? (measured ? WEATHER_START : DAY_AHEAD_START) : "2015-01-01";
  const tooLong = `The app calculates up to ${MAX_YEARS} calendar years at once. Use the settings for a longer period.`;
  const problem = !period.start || !period.end ? "Choose both dates."
    : period.start > period.end ? "The period has to start before it ends."
    : period.end > latest ? `The newest data here is from ${longDate(latest)}.`
    : tab !== "weather" && period.start < earliest ? `The data starts on ${longDate(earliest)}.`
    : tab === "weather" && period.end < earliest ? `The data starts on ${longDate(earliest)}.`
    : solar && !satellite ? "PV can not be calculated for this place."
    : solar && invalid ? `${NUMBERS[invalid].label.split(",")[0]} has to be between ${NUMBERS[invalid].min} and ${NUMBERS[invalid].max}.`
    : tab !== "prices" && height !== null && !(height >= LOWEST && height <= HIGHEST) ? `Height has to be between ${LOWEST} and ${HIGHEST} m.`
    : solar && !terrain && height === null ? "The height of the place is not known yet."
    : solar && years > MAX_YEARS ? tooLong
    : tab === "weather" && !measured && !forecast ? "Choose the weather, the forecast or both."
    : tab === "weather" && !variables.length ? "Choose at least one variable."
    : tab === "prices" && !zone ? "Choose a price zone."
    : tab === "prices" && !isOpen(zone!) ? `The prices of ${zone} are for private use only, so the app can not share them.`
    : null;

  const needsKey = solar && satellite !== undefined && !camsKey;

  const fileName = (place.name ?? `${place.lat}_${place.lon}`).toLowerCase().replaceAll(/[^\p{L}\p{N}._-]+/gu, "-");

  const numbers = Object.fromEntries(Object.entries(panel).map(([k, v]) => [k, Number(v)])) as unknown as Panel;
  const pv = { place: { lat: place.lat, lon: place.lon, elevation: height ?? terrain?.elevation ?? 0 }, height, period, panel: numbers };

  // A comparison belongs to the PV that was downloaded, so it is shown only while the form asks for the same.
  const same = samePv(pv);
  const comparison = jobs.findLast((job) => job.result?.pv === same)?.result?.comparison ?? null;
  useEffect(() => onComparison(comparison), [comparison, onComparison]);

  function downloadSettings() {
    save(`${fileName}_settings.zip`, settingsZip({
      name: place.name ?? `${place.lat}, ${place.lon}`, lat: place.lat, lon: place.lon,
      elevation: height ?? terrain!.elevation, period, panel: numbers,
    }), "application/zip");
    setStatus("Saved. Unpack it in the main folder of the repository and run the PV pipeline."
      + (height === null ? "" : " The pipeline uses your height only for the sun, and finds the height of the weather itself."));
  }

  function plan(): JobPlan {
    const named = { name: place.name ?? `${place.lat}, ${place.lon}`, file: fileName };
    if (tab === "pv") return pvPlan(named, pv);
    if (tab === "weather") return weatherPlan(named, { lat: place.lat, lon: place.lon, height, period, variables, measured, forecast });
    if (tab === "dataset") return datasetPlan(named, { ...pv, country, zone: zone && isOpen(zone) ? zone : null, holidays: hasHolidays });
    return pricePlan(named, { country: country!.code, zone: zone!, period, step, localCurrency, calendar: calendar && hasHolidays });
  }
  const ready = !problem && !needsKey;
  const next = ready ? plan() : null;
  const requests = Math.ceil(next?.requests ?? 0);
  const left = Math.floor(useRequestsLeft());
  const waiting = next !== null && jobs.some((job) => isActive(job) && job.kind === next.kind && job.same === next.same);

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

  const zoneField = (
    <label className="field"><span>Price zone</span>
      <select value={zone ?? ""} disabled={zones.length < 2} onChange={(e) => onZone(e.target.value || null)}>
        {!zones.length && <option value="">None here</option>}
        {zones.length > 1 && <option value="">Choose</option>}
        {zones.map((z) => <option key={z}>{z}</option>)}
      </select>
    </label>
  );

  return (
    <form className="form" aria-label="Options" onSubmit={(e) => { e.preventDefault(); if (next) queue.add(next); }} noValidate>
      <div className="tabs" role="tablist">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="options"
            disabled={id === "prices" && !priced} title={id === "prices" && !priced ? "There are no prices for this place" : undefined} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div id="options" role="tabpanel" aria-labelledby={`tab-${tab}`} className="options">
        <div className="pair">
          <DateField label="First day" value={period.start} min={earliest} max={latest} range={period}
            onChange={(start) => onPeriod({ start, end: laterOf(start, period.end) })} />
          <DateField label="Last day" value={period.end} min={earliest} max={latest} range={period}
            onChange={(end) => onPeriod({ start: earlierOf(period.start, end), end })} />
        </div>
        <div className="quick" role="group" aria-label="Common periods">
          {QUICK.map(({ label, period: { start, end } }) => {
            const chosen = { start: laterOf(start, earliest), end: earlierOf(end, latest) };
            return (
              <button key={label} type="button" aria-pressed={period.start === chosen.start && period.end === chosen.end} onClick={() => onPeriod(chosen)}>{label}</button>
            );
          })}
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

        {tab === "dataset" && (
          <p className="hint">
            One zip with PV, weather, forecasts{zone && isOpen(zone) ? ", prices" : ""} and the calendar in hourly and 15-minute tables, as in
            the <a href="https://github.com/kriskros341/open-home-energy-data/tree/main/data/gliwice" target="_blank" rel="noreferrer">dataset of Gliwice</a>.
            {period.start < DAY_AHEAD_START && ` Forecasts before ${longDate(DAY_AHEAD_START)} are synthetic.`}
            {!(zone && isOpen(zone)) && (zones.some(isOpen) && !zone ? " Choose a price zone to add prices." : " Prices can not be shared for this place.")}
          </p>
        )}

        {solar && <>
          <div className="pair">{number("peakPower")}{number("loss")}</div>
          <div className="pair">{number("tilt")}{number("azimuth")}</div>
          {number("albedo")}
          <p className="hint">
            The panel is crystalline silicon with free air behind it. How it reflects light and heats up
            follows <a href="https://doi.org/10.1016/j.solener.2021.12.044" target="_blank" rel="noreferrer">Kenny and Fiedler (2022)</a>.
          </p>
          {tab === "dataset" && zones.length > 1 && zoneField}
          {camsKey && <button type="button" className="secondary" onClick={onKey}>Change the CAMS key</button>}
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
          {zoneField}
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
        {needsKey && !problem && <p className="action" role="status">Action required. CAMS needs your own free key.</p>}
        {needsKey ? (
          <button type="button" className="primary" disabled={keyState === "checking"} onClick={onKey}>
            {keyState === "checking" ? "Checking your CAMS key" : "Add your key or get one"}
          </button>
        ) : (
          <button type="submit" className="primary" disabled={waiting || problem !== null}>
            {waiting ? "This is in the jobs" : { pv: "Download PV CSV", weather: "Download weather CSV", prices: "Download prices CSV", dataset: "Download the whole dataset" }[tab]}
          </button>
        )}
        {requests > 0 && (requests <= left
          ? <p className="hint">It takes about {requests.toLocaleString("en-GB")} of your {DAILY.toLocaleString("en-GB")} free requests a day to Open-Meteo. About {left.toLocaleString("en-GB")} are left, as counted in this browser.</p>
          : <p className="problem" role="status">{left === 0 ? "Your free requests to Open-Meteo are used up for today." : `It takes about ${requests.toLocaleString("en-GB")} requests to Open-Meteo, and you have about ${left.toLocaleString("en-GB")} left today.`} You get new ones at {nextDay()}.</p>)}
        {solar && <button type="button" className="secondary" disabled={problem !== null && problem !== tooLong} onClick={downloadSettings}>
          Settings for the pipeline</button>}
        {status && <p role="status">{status}</p>}
      </div>
    </form>
  );
}
