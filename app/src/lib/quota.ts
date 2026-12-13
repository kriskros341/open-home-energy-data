import { useSyncExternalStore } from "react";
import { DAY, earlierOf, isoDay, laterOf } from "./dates";

/**
 * Open-Meteo gives every IP address 10 000 free requests a day, counted from midnight UTC. A long download
 * counts as many requests. Its answers tell what they cost, but not what is left of the day, so this is
 * counted here. Other devices and programs with the same address are not included.
 * https://open-meteo.com/en/pricing
 */
export const DAILY = 10_000;

const STORED = "open-meteo-used";
const inBrowser = typeof document !== "undefined"; // not in `scripts/dataset.mjs`
const listeners = new Set<() => void>();

function used(): number {
  const [day, requests] = (inBrowser && localStorage.getItem(STORED) || "").split(" ");
  return day === isoDay(Date.now()) ? Number(requests) : 0;
}

const left = () => Math.max(0, DAILY - used());

export function count(answer: Response) {
  if (!inBrowser) return;
  const dayIsOver = answer.status === 429 && Number(answer.headers.get("X-RateLimit-Window")) === DAY / 1000;
  const requests = dayIsOver ? DAILY : used() + Number(answer.headers.get("X-RateLimit-Cost") ?? 0);
  localStorage.setItem(STORED, `${isoDay(Date.now())} ${requests}`);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener); // other tabs
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

/** When the day of Open-Meteo starts again, on the clock of the user. */
export const nextDay = () =>
  new Date(Date.parse(isoDay(Date.now())) + DAY).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export const useRequestsLeft = () => useSyncExternalStore(subscribe, left);

/** Every 10 variables and 14 days are one request. The app asks for each calendar year separately. */
export function requestsFor(variables: number, from: string, to: string): number {
  if (from > to) return 0;
  let sum = 0;
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
    const days = (Date.parse(earlierOf(to, `${year}-12-31`)) - Date.parse(laterOf(from, `${year}-01-01`))) / DAY + 1;
    sum += Math.max(1, (variables / 10) * (days / 14));
  }
  return sum;
}
