import { geoContains, geoDistance } from "d3-geo";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { whereNumeric } from "iso-3166-1";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlas from "world-atlas/countries-50m.json";

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name: string;
}

export type CountryFeature = Feature<Polygon | MultiPolygon, Country>;

const topology = atlas as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;

export const COUNTRIES: CountryFeature[] = (feature(topology, topology.objects.countries) as
  FeatureCollection<Polygon | MultiPolygon, { name: string }>).features.map((shape) => ({
  ...shape,
  properties: { name: shape.properties.name, code: shape.id ? whereNumeric(String(shape.id))?.alpha2 ?? "" : "" },
}));

const COAST = 0.15; // degrees, about the error of a coastline at 1:50 000 000

function at(lon: number, lat: number): Country | null {
  // Natural Earth draws Crimea by who controls it.
  const crimea = lat > 44.3 && lat < 46.2 && lon > 32.4 && lon < 36.6;
  const found = COUNTRIES.find((country) => geoContains(country, [lon, lat]))?.properties ?? null;
  return crimea && found?.code === "RU" ? { code: "UA", name: "Ukraine" } : found;
}

export function countryAt(lat: number, lon: number): Country | null {
  const here = at(lon, lat);
  if (here) return here;
  for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 4) {
    const near = at(lon + (COAST * Math.sin(angle)) / Math.cos((lat * Math.PI) / 180), lat + COAST * Math.cos(angle));
    if (near) return near;
  }
  return null;
}

export const distanceKm = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  6371 * geoDistance([a.lon, a.lat], [b.lon, b.lat]);
