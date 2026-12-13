import { IconMapPin, IconSearch } from "@tabler/icons-react";
import { useEffect, useState, type FormEvent } from "react";
import type { Country } from "./lib/countries";

export interface Place {
  lat: number;
  lon: number;
  name: string | null;
}

interface Found {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

interface Props {
  place: Place;
  country: Country | null;
  elevation: number | null;
  onSelect: (place: Place) => void;
}

export function PlaceBar({ place, country, elevation, onSelect }: Props) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [message, setMessage] = useState("");
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");

  useEffect(() => {
    setLat(String(place.lat));
    setLon(String(place.lon));
    setMessage("");
  }, [place]);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setMessage("");
    try {
      const answer = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&name=${encodeURIComponent(text.trim())}`);
      if (!answer.ok) throw new Error();
      const results: Found[] = (await answer.json()).results ?? [];
      setFound(results);
      if (!results.length) setMessage(`No place called “${text.trim()}”. Click the map instead.`);
    } catch {
      setMessage("The search did not answer. Click the map instead.");
    }
  }

  function go(event: FormEvent) {
    event.preventDefault();
    const [y, x] = [Number(lat.replace(",", ".")), Number(lon.replace(",", "."))];
    if (!lat.trim() || !lon.trim() || !(Math.abs(y) <= 90) || !(Math.abs(x) <= 180)) {
      setMessage("Latitude goes from -90 to 90 and longitude from -180 to 180.");
      return;
    }
    onSelect({ lat: y, lon: x, name: null });
  }

  const choose = (f: Found) => {
    setFound(null);
    setText("");
    onSelect({ lat: Number(f.latitude.toFixed(3)), lon: Number(f.longitude.toFixed(3)), name: f.name });
  };

  return (
    <section className="place" aria-label="Place">
      <p className="selected">
        <IconMapPin size={18} aria-hidden />
        <strong>{place.name ?? "Selected point"}</strong>
        <span>{[country && country.name !== place.name ? country.name : null, elevation === null ? null : `${elevation} m above sea level`].filter(Boolean).join(", ")}</span>
      </p>
      <form className="search" onSubmit={search}
        onKeyDown={(e) => e.key === "Escape" && setFound(null)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFound(null)}>
        <input type="search" aria-label="Town" placeholder="Search a town" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" aria-label="Search"><IconSearch size={16} aria-hidden /></button>
        {found && found.length > 0 && (
          <ul className="found">
            {found.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => choose(f)}>
                  <strong>{f.name}</strong> {[f.admin1, f.country].filter(Boolean).join(", ")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>
      <form className="coordinates" onSubmit={go}>
        <label>Lat <input inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
        <label>Lon <input inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} /></label>
        <button type="submit">Go</button>
      </form>
      {message && <p className="message" role="status">{message}</p>}
    </section>
  );
}
