"""
Two checks of the dataset away from Gliwice: CAMS2PV against PVGIS 6, and the synthetic day-ahead
weather against the real one. The measures are those of `analysis/PVGIS_from_CAMS` and
`analysis/weather_day_ahead`.

The places are the points of a regular grid where every source of the dataset has data, so on land, in
a bidding zone of Energy-Charts and seen by the satellites of CAMS. Gliwice is added for reference, and
five places fill gaps that the grid leaves on the coasts.

    .venv/bin/python analysis/grid_of_places/main.py

It writes `data/tested_places/places.csv`. CAMS requests wait in a queue, so the first run takes hours. Downloads are kept
in `data`, and a run that was stopped can be started again.
"""
import sys
import time
from collections.abc import Callable
from pathlib import Path

import numpy as np
import pandas as pd
import requests

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[1]), str(HERE.parent / "PV_measured")]
from common import place as gliwice
from common import pv, synthetic
from common import weather as w
from pipeline import Place, download_cams, download_era5, download_pvgis, pv_power, read_cams

DATA = HERE / "data"
RESULTS = HERE.parents[1] / "data/tested_places/places.csv"
YEARS = [2024, 2025]  # the last two years of PVGIS 6
SEEDS = range(10)
TRIES = 20

GRID = """
38,-7.5,PT 38,-2.5,ES 38,12.5,IT 38,22.5,GR 42,-7.5,ES 42,-2.5,ES 42,2.5,ES 42,12.5,IT 42,27.5,BG
46,2.5,FR 46,7.5,CH 46,12.5,IT 46,17.5,HU 46,22.5,RO 46,27.5,RO 50,2.5,FR 50,7.5,DE 50,12.5,CZ
50,17.5,CZ 50,22.5,PL 54,-7.5,IE 54,12.5,DE 54,17.5,PL 54,22.5,PL 58,7.5,NO 58,12.5,SE 58,27.5,EE
62,7.5,NO 62,12.5,SE 62,17.5,SE 62,22.5,FI 62,27.5,FI 66,12.5,NO 66,17.5,SE 66,22.5,SE 66,27.5,FI
"""
COASTS = {"stockholm": (59.33, 18.07, "SE"), "gotland": (57.5, 18.5, "SE"), "brittany": (48.2, -3.0, "FR"),
          "salento": (40.4, 18.0, "IT"), "groningen": (53.2, 6.6, "NL")}


def get(url: str, params: dict) -> dict:
    """
    Waits when Open-Meteo says that its limit for a minute, an hour or a day is reached.
    """
    while True:
        answer = requests.get(url, params=params, timeout=300)
        if answer.status_code != 429:
            answer.raise_for_status()
            return answer.json()
        time.sleep(120)


def patiently(download: Callable[[], None], what: str) -> None:
    """
    Tries again when the limit of the source is reached or CAMS has another request waiting.
    """
    for _ in range(TRIES):
        try:
            download()
            print(what, flush=True)
            return
        except Exception as error:
            print(what, "failed,", str(error)[-160:], flush=True)
            if isinstance(error, requests.HTTPError) and "PVGIS" in what and error.response.status_code == 400:
                return  # outside its satellite images or its terrain
            time.sleep(120)


def read(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, index_col=0)
    df.index = pd.to_datetime(df.index, utc=True)
    return df


def places() -> dict[str, tuple[str, Place]]:
    grid = [(float(lat), float(lon), code) for lat, lon, code in (p.split(",") for p in GRID.split())]
    points = {f"{lat:g}_{lon:g}": (lat, lon, code) for lat, lon, code in grid} | COASTS
    path = DATA / "elevation.csv"
    if not path.exists():
        heights = get("https://api.open-meteo.com/v1/elevation", {
            "latitude": ",".join(str(p[0]) for p in points.values()),
            "longitude": ",".join(str(p[1]) for p in points.values())})
        pd.Series(heights["elevation"], index=list(points), name="elevation").to_csv(path)
    heights = pd.read_csv(path, index_col=0)["elevation"]
    found = {name: (code, Place(lat, lon, heights[name])) for name, (lat, lon, code) in points.items()}
    return {"gliwice": ("PL", Place(gliwice.LATITUDE, gliwice.LONGITUDE, gliwice.ELEVATION)), **found}


def download_weather(place: Place, folder: Path) -> None:
    """
    The weather and its real day-ahead forecast, as in `reproduce/weather_pipeline_openmeteo`.
    """
    for name, url, model, suffix in [("weather", w.WEATHER_URL, w.WEATHER_MODEL, ""),
                                     ("real", w.DAY_AHEAD_URL, w.DAY_AHEAD_MODEL, "_previous_day1")]:
        path = folder / f"{name}.csv"
        if path.exists():
            continue
        hourly = get(url, {
            "latitude": place.latitude, "longitude": place.longitude, "models": model,
            "start_date": w.DAY_AHEAD_START, "end_date": w.END, "wind_speed_unit": "ms", "timezone": "UTC",
            "hourly": ",".join(variable + suffix for variable in w.VARIABLES)})["hourly"]
        df = pd.DataFrame(hourly).set_index("time")
        df.rename(columns=lambda column: column.removesuffix(suffix)).to_csv(path)


def compare_pv(place: Place, folder: Path) -> dict:
    """
    The quarter HH:00-HH:15 of CAMS2PV against the moment HH:10 of PVGIS. Days with a missing hour are
    left out of the daily numbers.
    """
    light = pd.concat([read_cams(folder / f"cams_{year}.csv") for year in YEARS])
    power = pv_power(light, read(folder / "era5.csv"), place, pv.SURFACE_TILT, pv.SURFACE_AZIMUTH)
    both = pd.DataFrame({"cams": power[power.index.minute == 0], "pvgis": read(folder / "pvgis.csv")["P"]}) / 1000
    missing = both.isna().any(axis=1).mean()
    both[both.isna().any(axis=1)] = np.nan
    days = both.resample("D").sum(min_count=24).dropna()
    both = both.dropna()
    if both.empty:
        return {"pv_missing_share": missing}
    years = both.groupby(both.index.year).sum()
    return {"pv_missing_share": missing, "pv_energy_difference": 100 * (both["cams"].sum() / both["pvgis"].sum() - 1),
            "pv_largest_year_difference": (100 * (years["cams"] / years["pvgis"] - 1)).abs().max(),
            "pv_day_nmae": 100 * (days["cams"] - days["pvgis"]).abs().mean() / days["pvgis"].mean(),
            "pv_day_correlation": days["cams"].corr(days["pvgis"])}


def compare_forecasts(place: Place, folder: Path) -> dict:
    """
    RMSE of the real and the synthetic forecast. Each year gets errors only from the other years.
    """
    weather, real = read(folder / "weather.csv").astype(float), read(folder / "real.csv").astype(float)
    # `common.synthetic` reads the place from the settings of the weather.
    w.LATITUDE, w.LONGITUDE, w.ELEVATION = place.latitude, place.longitude, place.elevation
    sun = synthetic.top_of_atmosphere(real.index) > 20
    share = real.isna().any(axis=1).mean()
    # Open-Meteo has no radiation forecast in the polar night.
    dark = real.isna().any(axis=1) & ~sun
    radiation = [name for name in w.VARIABLES if name.endswith("radiation")]
    real.loc[dark, radiation] = real.loc[dark, radiation].fillna(0)
    assert real.notna().all().all() and weather.notna().all().all()

    def held_out(seed: int) -> pd.DataFrame:
        years = real.index.year
        return pd.concat([synthetic.synthesise(weather, real[years != year], seed)[years == year]
                          for year in years.unique()])

    def rmse(forecast: pd.DataFrame) -> pd.Series:
        gap = forecast[w.VARIABLES] - weather[w.VARIABLES]
        day = gap["shortwave_radiation"].resample("D").sum() / 1000
        root = lambda x: (x ** 2).mean() ** 0.5
        return pd.Series({"temperature": root(gap["temperature_2m"]), "cloud_cover": root(gap["cloud_cover"]),
                          "shortwave": root(gap["shortwave_radiation"][sun]), "shortwave_day": root(day)})

    runs = [rmse(held_out(seed)) for seed in SEEDS]
    return {**rmse(real).add_prefix("real_"), **(sum(runs) / len(runs)).add_prefix("synthetic_"),
            "forecast_missing_share": share}


def main() -> None:
    DATA.mkdir(exist_ok=True)
    grid = places()
    for name in grid:
        (DATA / name).mkdir(exist_ok=True)

    for name, (_, place) in grid.items():
        download_weather(place, DATA / name)
        patiently(lambda: download_era5(place, YEARS, DATA / name / "era5.csv"), f"ERA5 {name}")
        patiently(lambda: download_pvgis(place, pv.SURFACE_TILT, pv.SURFACE_AZIMUTH, YEARS, DATA / name / "pvgis.csv"),
                  f"PVGIS {name}")

    # CAMS asks for one request at a time. It is left out where PVGIS has nothing to compare with.
    for year in YEARS:
        for name, (_, place) in grid.items():
            if (DATA / name / "pvgis.csv").exists():
                patiently(lambda: download_cams(place, [year], DATA / name), f"CAMS {name} {year}")

    rows = []
    for name, (code, place) in grid.items():
        row = {"place": name, "country": code, "latitude": place.latitude, "longitude": place.longitude,
               "elevation": place.elevation}
        for compare in (compare_pv, compare_forecasts):
            try:
                row |= compare(place, DATA / name)
            except FileNotFoundError as missing:
                print(name, "left out,", missing.filename, flush=True)
        rows.append(row)
    table = pd.DataFrame(rows)
    table.to_csv(RESULTS, index=False, float_format="%.4g")
    print(table.drop(columns="place").describe().round(3).to_string())


if __name__ == "__main__":
    main()
