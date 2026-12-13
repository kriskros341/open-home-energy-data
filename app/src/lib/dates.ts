export const DAY = 86_400_000;

export const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

export const addDays = (day: string, days: number) => isoDay(Date.parse(day) + days * DAY);

export const daysAgo = (days: number) => isoDay(Date.now() - days * DAY);

export const laterOf = (a: string, b: string) => (a > b ? a : b);

export const earlierOf = (a: string, b: string) => (a < b ? a : b);

const inWords = (month: "long" | "short") => (day: string) =>
  new Date(day).toLocaleDateString("en-GB", { day: "numeric", month, year: "numeric", timeZone: "UTC" });
export const longDate = inWords("long");
export const shortDate = inWords("short");

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** 2024-06-01, 1 Jun 2024 or 1.6.2024, the day first. Null for anything else. */
export function parseDay(text: string): string | null {
  const iso = text.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const words = text.trim().match(/^(\d{1,2})[\s./]+([a-z]{3,9}|\d{1,2})[\s./]+(\d{4})$/i);
  const [year, month, day] = iso ? iso.slice(1).map(Number)
    : words ? [Number(words[3]), Number(words[2]) || MONTHS.indexOf(words[2].slice(0, 3).toLowerCase()) + 1, Number(words[1])] : [0, 0, 0];
  const date = new Date(Date.UTC(year, month - 1, day));
  return year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? isoDay(date.getTime()) : null;
}
