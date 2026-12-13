import { expect, test } from "vitest";
import { requestsFor } from "./quota";

test("the requests that Open-Meteo counts for a download", () => {
  // X-RateLimit-Cost of its answers on 13 December 2026.
  expect(requestsFor(2, "2025-01-01", "2025-12-31")).toBeCloseTo(5.214, 3);
  expect(requestsFor(7, "2025-01-01", "2025-12-31")).toBeCloseTo(18.25, 3);
  expect(requestsFor(6, "2025-12-31", "2026-01-01")).toBe(2); // two years, at least one each
  expect(requestsFor(6, "2026-01-02", "2026-01-01")).toBe(0);
});
