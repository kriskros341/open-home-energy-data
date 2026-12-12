"""
Historical EUR/PLN daily reference rate (NBP table A), with a local cache.

ENTSO-E day-ahead prices (used for RCE in 2020-2024) are quoted in EUR/MWh, while
the rest of the pipeline assumes PLN. This module supplies the daily EUR->PLN rate
needed to convert them.

NBP publishes day averages, and only for business days. The series is forward-filled
on weekdays and holidays and back-filled on the very first day.

The exchange rate varied quite a bit within the horizon, so a a constant rate would distort
cross-year comparisons.

Source: http://api.nbp.pl/  (free, official, no API key).
"""

from __future__ import annotations

import json
import os
import urllib.request

import pandas as pd

CACHE = os.path.join(os.path.dirname(__file__), "eur_pln_nbp.csv")
NBP_URL = "http://api.nbp.pl/api/exchangerates/rates/a/eur/{start}/{end}/?format=json"


def _fetch(start: str, end: str) -> pd.Series:
    rows: list[dict] = []
    # NBP caps a single query at 367 days, so fetch year by year.
    for year in range(int(start[:4]), int(end[:4]) + 1):
        lo = max(f"{year}-01-01", start)
        hi = min(f"{year}-12-31", end)
        with urllib.request.urlopen(NBP_URL.format(start=lo, end=hi), timeout=15) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        rows += payload["rates"]
    series = pd.Series({r["effectiveDate"]: r["mid"] for r in rows}, name="mid")
    series.index = pd.to_datetime(series.index)
    return series.sort_index()


def eur_pln_daily(
    start: str = "2020-01-01",
    end: str = "2023-12-31",
    cache: str = CACHE,
    refresh: bool = False,
) -> pd.Series:
    """Daily EUR/PLN rate for [start, end], indexed by date, gap-filled.

    Reads the local cache when present; otherwise fetches from NBP and caches.
    """
    if not refresh and os.path.exists(cache):
        series = pd.read_csv(cache, index_col=0, parse_dates=True).iloc[:, 0]
    else:
        series = _fetch(start, end)
        series.to_csv(cache)
    full = pd.date_range(start, end, freq="D")
    return series.reindex(full).ffill().bfill()


if __name__ == "__main__":
    fx = eur_pln_daily()
    print(
        f"EUR/PLN {fx.index.min().date()}..{fx.index.max().date()}: "
        f"min={fx.min():.4f}  mean={fx.mean():.4f}  max={fx.max():.4f}\n"
        f"cached at: {CACHE}"
    )
