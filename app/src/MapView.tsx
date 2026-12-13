import { IconMapPinFilled, IconMinus, IconPlus, IconStack2 } from "@tabler/icons-react";
import { geoArea, geoCentroid, geoCircle } from "d3-geo";
import L from "leaflet";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { POLAR_CIRCLE } from "./lib/quality";
import { LOW_VIEW, SATELLITES, VIEW_LIMIT, viewRadius } from "./lib/satellite";
import { forecastAgrees, forecastGaps, pvAgrees, type TestedPlace } from "./lib/tests";
import { cells } from "./lib/voronoi";
import { ZONE_SHAPES, type ZoneShape } from "./lib/zoneShapes";
import type { Place } from "./PlaceBar";

const GREEN = "#009E73";
const ORANGE = "#E69F00";
const BLUE = "#0072B2";
const GREY = "#6b7176";

type Overlay = "none" | "sunlight" | "weather" | "prices";

const LEGENDS: Record<Overlay, { colour: string; text: string }[]> = {
  none: [],
  sunlight: [
    { colour: GREEN, text: "Clear view from the satellite" },
    { colour: ORANGE, text: "Clouds seen from the side" },
    { colour: "transparent", text: "No PV" },
  ],
  weather: [
    { colour: GREEN, text: "Weather and day-ahead forecast" },
    { colour: ORANGE, text: "No radiation forecast in the polar night" },
  ],
  prices: [
    { colour: GREEN, text: "Available" },
    { colour: GREY, text: "Private use only, so not in the app" },
    { colour: "transparent", text: "No prices" },
  ],
};

const svg = (icon: ReactElement) => renderToStaticMarkup(icon);

const pin = L.divIcon({
  className: "pin", iconSize: [38, 38], iconAnchor: [19, 35], html: svg(<IconMapPinFilled size={38} />),
});

function sunlight(): L.LayerGroup {
  const style = (colour: string) => ({ stroke: false, fillColor: colour, fillOpacity: 0.28, smoothFactor: 0.2, interactive: false });
  const circles = SATELLITES.map((s) => {
    const ring = geoCircle().center([s.lon, 0]).radius(viewRadius(LOW_VIEW)).precision(1)().coordinates[0];
    // Longitudes stay on one side of the date line, so that the circle is not cut.
    return ring.map(([x, y]) => [y, x < s.lon - 180 ? x + 360 : x] as [number, number]);
  });
  const box: [number, number][] = [[-VIEW_LIMIT, -VIEW_LIMIT], [VIEW_LIMIT, -VIEW_LIMIT], [VIEW_LIMIT, 180], [-VIEW_LIMIT, 180]];
  const inside = circles.map((ring) => ring.map(([y, x]) => [y, Math.min(x, 180)] as [number, number]));
  return L.layerGroup([L.polygon([box, ...inside], style(ORANGE)), ...inside.map((ring) => L.polygon(ring, style(GREEN)))]);
}

/** ECMWF covers the whole world. */
function weather(): L.LayerGroup {
  const band = (south: number, north: number, colour: string) => L.rectangle([[south, -540], [north, 540]], {
    stroke: false, fillColor: colour, fillOpacity: 0.28, interactive: false });
  return L.layerGroup([band(-POLAR_CIRCLE, POLAR_CIRCLE, GREEN), band(POLAR_CIRCLE, 85.05, ORANGE), band(-85.05, -POLAR_CIRCLE, ORANGE)]);
}

const areaName = (text: string) => L.divIcon({ className: "area-label", iconSize: [0, 0], html: `<span>${text}</span>` });

/** The middle of the largest part, so that the name is not in the sea between islands. */
function middle({ geometry }: ZoneShape): [number, number] {
  const parts = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const polygons = parts.map((coordinates) => ({ type: "Polygon" as const, coordinates }));
  const [lon, lat] = geoCentroid(polygons.sort((a, b) => geoArea(b) - geoArea(a))[0]);
  return [lat, lon];
}

/** Germany and Luxembourg are one zone, so its name is written once. */
function prices(): L.LayerGroup {
  const layers = ZONE_SHAPES.map((shape) => {
    const { zone, open } = shape.properties;
    return L.geoJSON(shape, {
      style: { color: "#fff", weight: 1.5, fillOpacity: open ? 0.45 : 0.35, fillColor: open ? GREEN : GREY, className: "area" },
    }).bindTooltip(`<b>${zone}</b><br>${open ? "Prices available" : "Private use only, so not in the app"}`, { sticky: true });
  });
  const bySize = ZONE_SHAPES.toSorted((a, b) => geoArea(b) - geoArea(a));
  const named = bySize.filter((shape, i) => bySize.findIndex((other) => other.properties.zone === shape.properties.zone) === i);
  return L.layerGroup([...layers, ...named.map((shape) =>
    L.marker(middle(shape), { interactive: false, keyboard: false, icon: areaName(shape.properties.zone) }))]);
}

const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)} %`;

/** The places of `data/tested_places`, each with the area for which the app quotes its result. */
function testedPlaces(overlay: "sunlight" | "weather"): L.LayerGroup {
  const pv = overlay === "sunlight";
  const result = (place: TestedPlace) => {
    const [day, temperature] = forecastGaps(place);
    return pv
      ? { good: pvAgrees(place.energy, place.days), label: signed(place.energy),
          text: `PV against PVGIS 6, 2024-2025<br>Energy ${signed(place.energy)}<br>Correlation of days ${place.days.toFixed(2)}` }
      : { good: forecastAgrees(place), label: signed(day),
          text: `Typical error of a day-ahead forecast (RMSE)<table><tr><th></th><th>real</th><th>synthetic</th><th></th></tr>`
            + `<tr><td>Sunlight of a day, kWh/m²</td><td>${place.realDay.toFixed(2)}</td><td>${place.syntheticDay.toFixed(2)}</td><td>${signed(day)}</td></tr>`
            + `<tr><td>Temperature, °C</td><td>${place.realTemperature.toFixed(2)}</td><td>${place.syntheticTemperature.toFixed(2)}</td><td>${signed(temperature)}</td></tr></table>` };
  };
  return L.layerGroup(cells(pv ? "energy" : "syntheticDay", pv).flatMap(({ place, ring }) => {
    const { good, label, text } = result(place);
    const name = /^[a-z]/.test(place.name) ? place.name[0].toUpperCase() + place.name.slice(1) : `${place.lat}, ${place.lon}`;
    const area = L.polygon(ring, { color: BLUE, weight: 1.5, fillColor: good ? BLUE : ORANGE, fillOpacity: good ? 0.04 : 0.45, className: "area" })
      .bindTooltip(`<b>${name}</b><br>${text}${good ? "" : "<br><b>Outside our limits</b>"}`, { sticky: true });
    const number = L.marker([place.lat, place.lon], {
      interactive: false, keyboard: false,
      icon: L.divIcon({ className: "area-label", iconSize: [0, 0], html: `<span>${label}</span>` }),
    });
    return [area, number];
  }));
}

/** The grid cells behind the weather and the forecast, around the place. */
const cellAround = ({ lat, lon }: Place, km: number): L.LatLngBoundsLiteral => {
  const [y, x] = [km / 222, km / 222 / Math.max(0.05, Math.cos((lat * Math.PI) / 180))];
  return [[lat - y, lon - x], [lat + y, lon + x]];
};

const TestedLegend = ({ text }: { text: string }) => (
  <>
    <li><i className="tested-key" /><span>{text}, at the nearest tested place</span></li>
    <li><i className="tested-key outside" />The same, outside our limits</li>
  </>
);

interface Props {
  place: Place;
  onSelect: (place: Place) => void;
}

export function MapView({ place, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const selection = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [cursor, setCursor] = useState<L.LatLng | null>(null);

  useEffect(() => {
    const view = L.map(box.current!, { zoomControl: false, minZoom: 2, maxBounds: [[-85, -200], [85, 200]], maxBoundsViscosity: 0.8 });
    map.current = view;
    view.attributionControl.setPrefix("Leaflet");
    const street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(view);
    const terrain = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
      maxZoom: 17, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM, © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
    });
    L.control.zoom({ zoomInText: svg(<IconPlus size={18} />), zoomOutText: svg(<IconMinus size={18} />) }).addTo(view);
    const layers = L.control.layers({ Streets: street, Terrain: terrain }).addTo(view);
    layers.getContainer()!.querySelector(".leaflet-control-layers-toggle")!.innerHTML = svg(<IconStack2 size={22} />);
    L.control.scale({ imperial: false }).addTo(view);
    selection.current = L.layerGroup().addTo(view);
    const choose = (at: L.LatLng) => {
      const point = at.wrap();
      select.current({ lat: Number(point.lat.toFixed(3)), lon: Number(point.lng.toFixed(3)), name: null });
    };
    view.on("click", (e) => choose(e.latlng));
    view.on("mousemove", (e) => setCursor(e.latlng.wrap()));
    view.on("mouseout", () => setCursor(null));
    // Labels of the grid make sense only where the cells are visible.
    view.on("zoomend", () => box.current?.classList.toggle("far", view.getZoom() < 8));
    view.on("zoomend", () => box.current?.classList.toggle("world", view.getZoom() < 4));
    const resize = new ResizeObserver(() => view.invalidateSize());
    resize.observe(box.current!);
    return () => {
      resize.disconnect();
      view.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const view = map.current!;
    const at: [number, number] = [place.lat, place.lon];
    const cell = (km: number, dash?: string) => L.rectangle(cellAround(place, km), {
      color: BLUE, weight: 1.5, dashArray: dash, fillOpacity: 0.05, interactive: false,
    });
    const label = (km: number) => L.marker(cellAround(place, km)[0] as L.LatLngTuple, {
      interactive: false, keyboard: false,
      icon: L.divIcon({ className: "cell-label", iconSize: [0, 0], html: `<span>${km} km grid</span>` }),
    });
    const marker = L.marker(at, { icon: pin, draggable: true, keyboard: false, title: "Drag to move" });
    marker.on("dragend", () => {
      const point = marker.getLatLng().wrap();
      select.current({ lat: Number(point.lat.toFixed(3)), lon: Number(point.lng.toFixed(3)), name: null });
    });
    selection.current!.clearLayers();
    selection.current!.addLayer(cell(25, "5 4")).addLayer(cell(9)).addLayer(label(25)).addLayer(marker);
    let placed = true;
    try { view.getCenter(); } catch { placed = false; }
    if (!placed) view.setView(at, 9);
    else if (!view.getBounds().pad(-0.1).contains(at)) view.setView(at, Math.max(view.getZoom(), 9));
  }, [place]);

  useEffect(() => {
    if (overlay === "none") return;
    const layer = { sunlight, weather, prices }[overlay]().addTo(map.current!);
    if (overlay === "prices") map.current!.setView([54, 14], 4);
    else map.current!.setView(map.current!.getSize().x < 520 ? [45, 20] : [20, 40], 2); // Europe on a phone
    const tests = overlay === "prices" ? null : testedPlaces(overlay).addTo(map.current!);
    return () => { layer.remove(); tests?.remove(); };
  }, [overlay]);

  return (
    <section aria-label="Map">
      <div className="map-tools">
        <fieldset className="switch">
          <legend>Show on the map</legend>
          {([["none", "Place"], ["sunlight", "PV"], ["weather", "Weather"], ["prices", "Prices"]] as const).map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="overlay" checked={overlay === value} onChange={() => {
                setOverlay(value);
                if (value === "none") map.current!.setView([place.lat, place.lon], 9);
              }} />
              <span>{label}{value !== "none" && <i className="wide"> available</i>}</span>
            </label>
          ))}
        </fieldset>
        <span className="cursor">{cursor ? `${cursor.lat.toFixed(3)}, ${cursor.lng.toFixed(3)}` : "Click the map to choose a place"}</span>
      </div>
      <div className="map-frame">
        <div ref={box} className="map" />
        {overlay !== "none" && (
          <ul className="legend">
            {LEGENDS[overlay].map(({ colour, text }) => <li key={text}><i style={{ background: colour }} />{text}</li>)}
            {overlay === "sunlight" && cells("energy", true).length > 0 && <TestedLegend text="Energy against PVGIS 6" />}
            {overlay === "weather" && <TestedLegend text="How much larger the error of the synthetic forecast is than of the real one" />}
          </ul>
        )}
      </div>
    </section>
  );
}
