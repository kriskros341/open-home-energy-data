"""
Builds `hourly_data.csv`, `quarterly_data.csv` and the files of `data/hourly/weather`.

Run the notebook in `weather_pipeline_openmeteo` first. PV is read from `data/quarterly/household_pv`,
where the output of `pv_pipeline_CAMS` is kept.

In all files `time` is the start of the slot, in UTC.
"""
from pathlib import Path

import numpy as np
import pandas as pd

REPRODUCE = Path(__file__).resolve().parents[1]
DATA = REPRODUCE.parent / "data"
WEATHER = REPRODUCE / "weather_pipeline_openmeteo/data"

HOURS = pd.date_range("2020-01-02", "2024-12-31 23:00", freq="h", tz="UTC", name="time")
CRISIS = (pd.Timestamp("2021-11-01", tz="UTC"), pd.Timestamp("2023-02-01", tz="UTC"))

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
    angle = 2 * np.pi * index.hour / 24
    return pd.DataFrame({
        "hour": index.hour, "day_of_week": local.day_of_week, "month": index.month, "year": index.year,
        "is_weekend": (local.day_of_week >= 5).astype(int),
        "is_holiday": local.normalize().isin(holidays).astype(int),
        "hour_sin": np.sin(angle), "hour_cos": np.cos(angle),
        "is_crisis": ((index >= CRISIS[0]) & (index <= CRISIS[1])).astype(int)}, index)


def main() -> None:
    came, forecast = weather("weather.csv"), weather("weather_day_ahead.csv")
    came.to_csv(DATA / "hourly/weather/weather.csv", float_format="%.10g")
    forecast.to_csv(DATA / "hourly/weather/weather_day_ahead.csv", float_format="%.10g")

    flag = forecast["synthetic"].rename("is_forecast_synthetic")
    hourly = pd.concat([came, forecast.drop(columns="synthetic").add_suffix("_forecast"), flag,
                        calendar(came.index)], axis=1).loc[HOURS]
    pv = read(DATA / "quarterly/household_pv/pv_cams_GROUND_q15.csv")
    quarters = pd.date_range(HOURS[0], HOURS[-1] + pd.Timedelta("45min"), freq="15min", name="time")
    quarterly = hourly.reindex(quarters, method="ffill")

    hourly.insert(0, "pv_generation", pv["pv_kw"].reindex(HOURS))
    quarterly.insert(0, "pv_generation", pv["pv_kwh"].reindex(quarters))
    for name, df in (("hourly/hourly_data.csv", hourly), ("quarterly/quarterly_data.csv", quarterly)):
        assert df.notna().all().all()
        df.to_csv(DATA / name, float_format="%.10g")
        print(f"{name}: {len(df)} rows, {len(df.columns)} columns")


if __name__ == "__main__":
    main()
