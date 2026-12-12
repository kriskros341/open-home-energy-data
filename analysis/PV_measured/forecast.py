"""
Every forecaster of `reproduce/forecasters` trained on the measured PV of Utrecht and, with the same
inputs and slots, on the PV of our pipeline. The errors go to `errors.csv`.

Run it with the environment of the forecasters. A system and resolution is kept while it
is newer than its data and the code of the forecasters.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from itertools import product
from pathlib import Path

import numpy as np
import pandas as pd

DATASET = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(DATASET / "reproduce/forecasters"))
import day_offset
import lstm
import prepare
import random_forest
import rtpnn

FOLDER = DATASET / "analysis/raw/utrecht"
RESULTS = FOLDER / "forecasts"
FORECASTERS = {"rTPNN": rtpnn, "LSTM": lstm, "RF": random_forest, "1day-offset": day_offset}
SLOTS = {"hourly": pd.Timedelta("1h"), "quarterly": pd.Timedelta("15min")}
HOLDOUT_START = pd.Timestamp("2017-01-01", tz="UTC")
INSTANT = ["temperature_2m", "cloud_cover"]
HOURLY_MEAN = ["shortwave_radiation", "diffuse_radiation"]
PROCESSES = 4
INPUTS = [FOLDER / "measured_q15.csv", FOLDER / "calculated_q15.csv", FOLDER / "era5.csv",
          *(DATASET / "reproduce/forecasters").glob("*.py")]
prepare.LATITUDE, prepare.LONGITUDE = 52.09, 5.10


def read(name: str) -> pd.DataFrame:
    df = pd.read_csv(FOLDER / name, index_col=0)
    df.index = pd.to_datetime(df.index, utc=True)
    return df


def weather_of(index: pd.DatetimeIndex) -> pd.DataFrame:
    """
    The weather that came stands in for its forecast, which does not exist for these years.
    Open-Meteo stamps the mean radiation of an hour with its end.
    """
    era5 = read("era5.csv")
    seconds = (index - index[0]).total_seconds().to_numpy()
    hours = (era5.index - index[0]).total_seconds().to_numpy()
    if index[1] - index[0] == pd.Timedelta("1h"):
        return pd.concat([era5[INSTANT], era5[HOURLY_MEAN].shift(-1)], axis=1).reindex(index).ffill()
    return pd.DataFrame({**{n: np.interp(seconds, hours, era5[n]) for n in INSTANT},
                         **{n: np.interp(seconds + 450, hours - 1800, era5[n]) for n in HOURLY_MEAN}}, index=index)


def samples(pv: pd.Series, weather: pd.DataFrame, usable: np.ndarray, slot: pd.Timedelta):
    """
    The same inputs as `prepare.prepare`. `usable` drops the slots without a measurement.
    """
    table = weather.assign(pv=pv)
    training = table[table.index < HOLDOUT_START]
    low, high = training.min(), training.max()
    scaled = (table - low) / (high - low)
    day = int(pd.Timedelta("1D") / slot)
    latest = np.column_stack([scaled["pv"].shift(day), scaled[weather.columns]])
    earlier = np.column_stack([scaled["pv"].shift(2 * day), scaled[weather.columns].shift(1)])
    every = prepare.Samples(np.stack([latest, earlier], axis=1).astype(np.float32),
                            scaled["pv"].to_numpy(np.float32), prepare.daylight(table.index, slot), table.index)
    holdout = table.index >= HOLDOUT_START
    return every[usable & ~holdout], every[usable & holdout], (low["pv"], high["pv"])


def run(system: str, resolution: str) -> None:
    target = RESULTS / f"{system}_{resolution}.csv"
    if target.exists() and target.stat().st_mtime > max(path.stat().st_mtime for path in INPUTS):
        return
    slot = SLOTS[resolution]
    pv = pd.DataFrame({"measured": read("measured_q15.csv")[system],
                       "calculated": read("calculated_q15.csv")[system]})
    if resolution == "hourly":
        pv = pv[pv.index.minute == 0]  # the first quarter stands for the hour, as in the dataset
    pv *= 1000 * slot / pd.Timedelta("1h")  # Wh per slot and kWp
    day = int(pd.Timedelta("1D") / slot)
    known = pv.notna().all(axis=1)
    usable = (known & known.shift(day, fill_value=False) & known.shift(2 * day, fill_value=False)).to_numpy()
    weather = weather_of(pv.index)

    result = None
    for source in pv:
        train, test, (low, high) = samples(pv[source], weather, usable, slot)
        if result is None:
            result = pv.loc[test.times].assign(is_day=test.is_day)
        for name, forecaster in FORECASTERS.items():
            result[f"{name} on {source}"] = forecaster.forecast(train, test, 0) * (high - low) + low
    partial = target.with_suffix(".part")
    result.to_csv(partial, float_format="%.3f")
    partial.rename(target)
    print(system, resolution, f"{usable.mean():.3f} of the slots used", flush=True)


def errors(systems: pd.Series) -> pd.DataFrame:
    """
    Daylight slots. "trained on" and "compared with" are the same, except for the forecasters trained
    on our PV and used for the real panels.
    """
    rows = []
    for system, resolution in product(systems, SLOTS):
        table = pd.read_csv(RESULTS / f"{system}_{resolution}.csv", index_col=0)
        table = table[table["is_day"] == 1]
        for name in FORECASTERS:
            for trained, truth in (("measured", "measured"), ("calculated", "calculated"), ("calculated", "measured")):
                gap = table[f"{name} on {trained}"] - table[truth]
                rows.append({"system": system, "resolution": resolution, "forecaster": name, "trained on": trained,
                             "compared with": truth, "MAE": gap.abs().mean(), "RMSE": (gap ** 2).mean() ** 0.5,
                             "bias": gap.mean(), "mean PV": table[truth].mean()})
    return pd.DataFrame(rows)


if __name__ == "__main__":
    RESULTS.mkdir(exist_ok=True)
    systems = pd.read_csv(FOLDER / "systems.csv")["ID"]
    with ProcessPoolExecutor(PROCESSES) as pool:
        for job in [pool.submit(run, s, r) for r in SLOTS for s in systems]:
            job.result()
    errors(systems).to_csv(FOLDER / "errors.csv", index=False)
