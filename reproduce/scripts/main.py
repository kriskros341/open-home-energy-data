"""
Builds `hourly_data.csv`, `quarterly_data.csv` and the files of `data/gliwice/hourly/weather`.

Run the notebooks in `weather_pipeline_openmeteo`, `eur-pln_ecb` and `day-ahead_energy-charts` first. PV is read from `data/gliwice/quarterly/household_pv`,
where the output of `pv_pipeline_CAMS` is kept.

In all files `time` is the start of the slot, in UTC.
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

REPRODUCE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPRODUCE.parent))
from common.period import END, START

DATA = REPRODUCE.parent / "data/gliwice"
WEATHER = REPRODUCE / "weather_pipeline_openmeteo/data"

HOURS = pd.date_range(START, f"{END} 23:00", freq="h", tz="UTC", name="time")
CRISIS = (pd.Timestamp("2021-11-01", tz="UTC"), pd.Timestamp("2023-02-01", tz="UTC"))

MAX_RATE_AGE = pd.Timedelta("7D")  # weekends and Easter without a new rate

NAMES = {"temperature_2m": "temperature", "wind_speed_10m": "wind_speed"}
RADIATION = ["shortwave_radiation", "direct_radiation", "diffuse_radiation"]


def read(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, index_col=0)
    df.index = pd.to_datetime(df.index, utc=True).rename("time")
    return df


def weather(name: str) -> pd.DataFrame:
    """
    Open-Meteo stamps the mean radiation of an hour with its end. It is moved to the start.
    """
    df = read(WEATHER / name).rename(columns=NAMES)
    df[RADIATION] = df[RADIATION].shift(-1)
    return df.iloc[:-1]


def calendar(index: pd.DatetimeIndex) -> pd.DataFrame:
    """
    Weekdays, weekends and holidays follow the date in Poland. The other columns follow UTC.
    """
    holidays = pd.read_csv(REPRODUCE / "holidays/holidays.csv", index_col=0, parse_dates=True).index
    local = index.tz_convert("Europe/Warsaw").tz_localize(None)
    missing = set(local.year) - set(holidays.year)
    assert not missing, f"holidays.csv has no {missing}, run holidays/main.py"
    angle = 2 * np.pi * index.hour / 24
    return pd.DataFrame({
        "hour": index.hour, "day_of_week": local.day_of_week, "month": index.month, "year": index.year,
        "is_weekend": (local.day_of_week >= 5).astype(int),
        "is_holiday": local.normalize().isin(holidays).astype(int),
        "hour_sin": np.sin(angle), "hour_cos": np.cos(angle),
        "is_crisis": ((index >= CRISIS[0]) & (index <= CRISIS[1])).astype(int)}, index)


def prices(index: pd.DatetimeIndex) -> pd.DataFrame:
    """
    Per kWh. A day uses the last exchange rate published before it, so that the price in PLN is known
    the day before, as the price in EUR is. `index` has hours or quarters, and the price of an hour is
    the mean of its quarters.
    """
    quarters = read(REPRODUCE / "day-ahead_energy-charts/day_ahead_pl.csv")["eur_per_mwh"] / 1000
    eur = quarters.resample(index[1] - index[0]).mean().reindex(index)
    rate = pd.read_csv(DATA / "eur_pln_ecb.csv", index_col=0, parse_dates=True)["eur_pln"]
    day_before = index.tz_convert("Europe/Warsaw").tz_localize(None).normalize() - pd.Timedelta("1D")
    used = pd.Series(rate.index, rate.index).reindex(day_before, method="ffill")
    assert (day_before - used.to_numpy()).max() <= MAX_RATE_AGE, "the exchange rate ends too early, run eur-pln_ecb"
    return pd.DataFrame({"price_day_ahead_eur": eur,
                         "price_day_ahead_pln": eur * rate.reindex(day_before, method="ffill").to_numpy()})


def g12w_low(days: pd.DataFrame) -> pd.Series:
    """
    The cheap zone of the G12w tariff, 22-6 and 13-15 on working days and all day on the others, by
    the clock in Poland.
    """
    hour = days.index.tz_convert("Europe/Warsaw").hour
    night = (hour >= 22) | (hour < 6) | ((hour >= 13) & (hour < 15))
    free = (days["is_weekend"] == 1) | (days["is_holiday"] == 1)
    return (free | night).astype(int).rename("G12w_low")


def main() -> None:
    came, forecast = weather("weather.csv"), weather("weather_day_ahead.csv")
    came.to_csv(DATA / "hourly/weather/weather.csv", float_format="%.10g")
    forecast.to_csv(DATA / "hourly/weather/weather_day_ahead.csv", float_format="%.10g")

    flag = forecast["synthetic"].rename("is_forecast_synthetic")
    hourly = pd.concat([came, forecast.drop(columns="synthetic").add_suffix("_forecast"), flag], axis=1)
    hourly = hourly.loc[HOURS].join(calendar(HOURS))
    pv = read(DATA / "quarterly/household_pv/pv_cams_q15.csv")
    quarters = pd.date_range(HOURS[0], HOURS[-1] + pd.Timedelta("45min"), freq="15min", name="time")
    low = g12w_low(hourly)
    quarterly = hourly.join(low).reindex(quarters, method="ffill")
    quarterly = quarterly.drop(columns=low.name).join(prices(quarters)).join(quarterly[low.name])
    hourly = hourly.join(prices(HOURS)).join(low)

    hourly.insert(0, "pv_generation", pv["pv_kw"].reindex(HOURS))
    quarterly.insert(0, "pv_generation", pv["pv_kwh"].reindex(quarters))
    for name, df in (("hourly/hourly_data.csv", hourly), ("quarterly/quarterly_data.csv", quarterly)):
        assert df.notna().all().all()
        df.to_csv(DATA / name, float_format="%.10g")
        print(f"{name}: {len(df)} rows, {len(df.columns)} columns")


if __name__ == "__main__":
    main()
