import { geoContains } from "d3-geo";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { COUNTRIES } from "./countries";
import { isOpen, zonesAt } from "./zones";
import shapes from "./zones.topo.json";

/**
 * Borders of the zones in the countries that have several, simplified from entsoe-py,
 * https://github.com/EnergieID/entsoe-py, MIT licence. It took them from NVE, Svenska kraftnät and GME.
 */
const topology = shapes as unknown as Topology<{ zones: GeometryCollection<{ zone: string }> }>;

export type ZoneShape = Feature<Polygon | MultiPolygon, { zone: string; open: boolean }>;

const PARTS: ZoneShape[] = (feature(topology, topology.objects.zones) as FeatureCollection<Polygon | MultiPolygon, { zone: string }>)
  .features.map((shape) => ({ ...shape, properties: { zone: shape.properties.zone, open: isOpen(shape.properties.zone) } }));

/** The parts of a country far from Europe belong to no zone, so they are left out. */
const WHOLE: ZoneShape[] = COUNTRIES.flatMap((country) => {
  const { code } = country.properties;
  const zones = zonesAt(code, 50, 10);
  if (zones.length !== 1) return [];
  const all = country.geometry.type === "Polygon" ? [country.geometry.coordinates] : country.geometry.coordinates;
  const coordinates = all.filter(([[[lon, lat]]]) => zonesAt(code, lat, lon).length);
  return [{ type: "Feature", properties: { zone: zones[0], open: isOpen(zones[0]) }, geometry: { type: "MultiPolygon", coordinates } }];
});

export const ZONE_SHAPES = [...WHOLE, ...PARTS];

/** The one of `zones` at the place. Null near a border or a coast that the simple shapes miss. */
export function zoneAt(zones: string[], lat: number, lon: number): string | null {
  if (zones.length < 2) return zones[0] ?? null;
  return PARTS.find((shape) => zones.includes(shape.properties.zone) && geoContains(shape, [lon, lat]))?.properties.zone ?? null;
}
