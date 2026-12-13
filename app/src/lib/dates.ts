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
