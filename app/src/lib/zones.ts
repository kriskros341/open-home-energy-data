/**
 * Bidding zones that SMARD.de shares under CC BY 4.0, with the numbers of their series there. Each was
 * compared with the same zone of Energy-Charts on 13 December 2026. The prices of the other zones are
 * for private use only, so the app does not give them.
 */
const SMARD: Record<string, number> = {
  AT: 4170, BE: 4996, CH: 259, CZ: 261, "DE-LU": 4169, DK1: 252, DK2: 253, FR: 254, HU: 262, "IT-North": 255,
  NL: 256, NO2: 4997, PL: 257, SE4: 258, SI: 260,
};

export const smardSeries = (zone: string) => SMARD[zone];
export const isOpen = (zone: string) => zone in SMARD;

const ZONES: Record<string, string[]> = {
  AT: ["AT"], BE: ["BE"], BG: ["BG"], CH: ["CH"], CZ: ["CZ"], DE: ["DE-LU"], LU: ["DE-LU"],
  DK: ["DK1", "DK2"], EE: ["EE"], ES: ["ES"], FI: ["FI"], FR: ["FR"], GR: ["GR"], HR: ["HR"], HU: ["HU"],
  IE: ["IE(SEM)"], LT: ["LT"], LV: ["LV"], ME: ["ME"], NL: ["NL"], PL: ["PL"], PT: ["PT"], RO: ["RO"],
  RS: ["RS"], SI: ["SI"], SK: ["SK"],
  IT: ["IT-North", "IT-Centre-North", "IT-Centre-South", "IT-South", "IT-Calabria", "IT-Sicily", "IT-Sardinia"],
  NO: ["NO1", "NO2", "NO3", "NO4", "NO5"],
  SE: ["SE1", "SE2", "SE3", "SE4"],
};

/** Islands and territories far from the mainland have other markets or none. */
export const zonesAt = (country: string | undefined, lat: number, lon: number): string[] =>
  lat > 34 && lat < 72 && lon > -12 && lon < 42 ? ZONES[country ?? ""] ?? [] : [];

/** Currencies other than EUR for which the ECB publishes a rate. */
const CURRENCIES: Record<string, string> = {
  CH: "CHF", CZ: "CZK", DK: "DKK", HU: "HUF", NO: "NOK", PL: "PLN", RO: "RON", SE: "SEK",
};
const NO_RATE: Record<string, string> = { RS: "RSD" };

export const rateCurrency = (country: string | undefined) => CURRENCIES[country ?? ""] ?? null;
export const currencyWithoutRate = (country: string | undefined) => NO_RATE[country ?? ""] ?? null;

const CLOCKS: Record<string, string> = {
  AT: "Vienna", BE: "Brussels", BG: "Sofia", CH: "Zurich", CZ: "Prague", DE: "Berlin", DK: "Copenhagen",
  EE: "Tallinn", ES: "Madrid", FI: "Helsinki", FR: "Paris", GR: "Athens", HR: "Zagreb", HU: "Budapest",
  IE: "Dublin", IT: "Rome", LT: "Vilnius", LU: "Luxembourg", LV: "Riga", ME: "Podgorica", NL: "Amsterdam",
  NO: "Oslo", PL: "Warsaw", PT: "Lisbon", RO: "Bucharest", RS: "Belgrade", SE: "Stockholm", SI: "Ljubljana",
  SK: "Bratislava",
};

export const clockOf = (country: string) => `Europe/${CLOCKS[country]}`;
