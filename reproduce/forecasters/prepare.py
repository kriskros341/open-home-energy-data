"""
The inputs and the split, the same for every forecaster.
"""
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd
from pvlib.solarposition import sun_rise_set_transit_spa

DATA = Path(__file__).resolve().parents[2] / "data/gliwice"
LATITUDE, LONGITUDE = 50.292, 18.663

HOLDOUT_START = pd.Timestamp("2022-11-01", tz="UTC")
INSTANT = ["temperature_forecast", "cloud_cover_forecast"]
HOURLY_MEAN = ["shortwave_radiation_forecast", "diffuse_radiation_forecast"]
WEATHER = INSTANT + HOURLY_MEAN


@dataclass
class Samples:
    """
    `x` has the shape (slots, 2, inputs). Step 0 is the PV of the day before with the weather
    forecast of the slot, step 1 the PV of two days before with the forecast of the previous slot.
    Everything is scaled to 0-1 with the range of the training slots.
    """
    x: np.ndarray
    y: np.ndarray
    is_day: np.ndarray
    times: pd.DatetimeIndex

    def __getitem__(self, rows):
        return Samples(self.x[rows], self.y[rows], self.is_day[rows], self.times[rows])


def daylight(index: pd.DatetimeIndex, slot: pd.Timedelta) -> np.ndarray:
    """
    1 for slots that start between sunrise and sunset.
    """
    days = pd.date_range(index[0].normalize(), index[-1].normalize(), freq="D")
    sun = sun_rise_set_transit_spa(days, LATITUDE, LONGITUDE).reindex(index.normalize())
    sunrise = pd.DatetimeIndex(sun["sunrise"]).ceil(slot)
    return ((index >= sunrise) & (index <= pd.DatetimeIndex(sun["sunset"]))).astype(np.float32)


def load(resolution: str) -> tuple[pd.DataFrame, pd.Timedelta]:
    """
    PV in Wh per slot and the weather forecast. In 15-minute slots the hourly forecast is
    interpolated, instant values from the full hour and means from the middle of the hour.
    """
    table = pd.read_csv(DATA / resolution / f"{resolution}_data.csv", index_col="time",
                        usecols=["time", "pv_generation", *WEATHER])
    table.index = pd.to_datetime(table.index, utc=True)
    slot = table.index[1] - table.index[0]
    if resolution == "quarterly":
        hours = table[table.index.minute == 0]
        seconds = (table.index - table.index[0]).total_seconds().to_numpy()
        full_hours = (hours.index - table.index[0]).total_seconds().to_numpy()
        for name in INSTANT:
            table[name] = np.interp(seconds, full_hours, hours[name])
        for name in HOURLY_MEAN:
            table[name] = np.interp(seconds + 450, full_hours + 1800, hours[name])
    table["pv_generation"] *= 1000
    return table, slot


def prepare(resolution: str) -> tuple[Samples, Samples, tuple[float, float]]:
    """
    Training samples, holdout samples, and the lowest and highest PV used for the scaling.
    """
    table, slot = load(resolution)
    training = table[table.index < HOLDOUT_START]
    low, high = training.min(), training.max()
    scaled = (table - low) / (high - low)
    day = int(pd.Timedelta("1D") / slot)

    pv, weather = scaled["pv_generation"], scaled[WEATHER]
    latest = np.column_stack([pv.shift(day), weather])
    earlier = np.column_stack([pv.shift(2 * day), weather.shift(1)])
    samples = Samples(np.stack([latest, earlier], axis=1).astype(np.float32),
                      pv.to_numpy(np.float32), daylight(table.index, slot), table.index)[2 * day:]
    holdout = samples.times >= HOLDOUT_START
    return samples[~holdout], samples[holdout], (low["pv_generation"], high["pv_generation"])
