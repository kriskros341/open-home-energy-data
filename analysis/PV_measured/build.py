"""
Tables of measured PV, the PV of CAMS2PV and the PV of PVGIS 6 for rooftop systems in Utrecht, read by the
notebook and by the comparison of the forecasters in forecast-embedded-feasible-scheduling
(`shared/forecaster/pv/utrecht.py`). They go to `analysis/raw/utrecht`, next to the downloads, and are not published.

Measured power: L. Visser et al., https://doi.org/10.5281/zenodo.10953360, CC BY 4.0. Download
`metadata.csv` and `filtered_pv_power_measurements_ac.csv` to the same folder first.
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from pvlib.solarposition import get_solarposition

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from common.place import DATASET
from pipeline import Place, download_cams, download_era5, download_pvgis, pv_power, read_cams

FOLDER = DATASET / "analysis/raw/utrecht"
MEASURED = FOLDER / "filtered_pv_power_measurements_ac.csv"
UTRECHT = Place(52.09, 5.10, 5)
YEARS = range(2014, 2018)
RADIUS = 5  # km, CAMS is taken at one point for all systems
MINUTES = 12  # a quarter needs this many measured minutes
HIGH_SUN = 10  # degrees, the quality filter of the source drops many quarters below it
COMPLETE_DAY = 0.9  # share of the quarters with high sun that have to be measured
COMPLETE = 0.7  # share of complete days a system needs, many have long gaps in 2016


def candidates() -> pd.DataFrame:
    """
    Systems close to the city centre that face south like ours, were recorded from the first to the
    last month, and whose inverter is not much smaller than the panels.
    """
    meta = pd.read_csv(FOLDER / "metadata.csv", sep=";", index_col="ID").dropna(axis=1, how="all")
    north = (meta[["north", "south"]].mean(axis=1) - UTRECHT.latitude) * 111.2
    east = (meta[["west", "east"]].mean(axis=1) - UTRECHT.longitude) * 111.2 * np.cos(np.radians(UTRECHT.latitude))
    meta["km"] = np.hypot(north, east)
    return meta[(meta["km"] <= RADIUS) & meta["azimuth"].between(160, 200) & meta["tilt"].between(25, 45)
                & (meta["begin_ts"] < "2014-02") & (meta["end_ts"] > "2017-12")
                & (meta["estimated_ac_capacity"] >= 0.9 * meta["estimated_dc_capacity"])]


def measured_quarters(systems: list[str]) -> pd.DataFrame:
    """
    Mean power of each quarter in W. A quarter with fewer than MINUTES values stays empty.
    """
    sums, counts = [], []
    for part in pd.read_csv(MEASURED, usecols=["DateTime", *systems], chunksize=200_000):
        quarter = pd.to_datetime(part.pop("DateTime"), utc=True).dt.floor("15min")
        groups = part.groupby(quarter)
        sums.append(groups.sum())
        counts.append(groups.count())
    total, count = (pd.concat(x).groupby(level=0).sum() for x in (sums, counts))
    return (total / count).where(count >= MINUTES)[systems].rename_axis("time")


def main() -> None:
    download_era5(UTRECHT, YEARS, FOLDER / "era5.csv")
    download_cams(UTRECHT, YEARS, FOLDER)
    weather = pd.read_csv(FOLDER / "era5.csv", index_col=0)
    weather.index = pd.to_datetime(weather.index, utc=True)
    irradiance = pd.concat([read_cams(FOLDER / f"cams_{year}.csv") for year in YEARS])

    meta = candidates()
    measured = measured_quarters(list(meta.index)).reindex(irradiance.index)
    sun = get_solarposition(irradiance.index + pd.Timedelta("7.5min"), UTRECHT.latitude, UTRECHT.longitude)
    known = measured[sun["elevation"].to_numpy() > HIGH_SUN].notna()
    meta["complete"] = (known.groupby(known.index.normalize()).mean() >= COMPLETE_DAY).mean()
    print(meta[["estimated_dc_capacity", "estimated_ac_capacity", "tilt", "azimuth", "annual_yield", "km", "complete"]].round(3).to_string())
    meta = meta[meta["complete"] >= COMPLETE]
    print(f"{len(meta)} systems kept")

    measured = measured[meta.index] / meta["estimated_dc_capacity"]
    calculated = pd.DataFrame({name: pv_power(irradiance, weather, UTRECHT, row["tilt"], row["azimuth"]) / 1000
                               for name, row in meta.iterrows()})
    (FOLDER / "pvgis").mkdir(exist_ok=True)
    pvgis = {}
    for name, row in meta.iterrows():
        file = FOLDER / f"pvgis/{name}.csv"
        download_pvgis(UTRECHT, row["tilt"], row["azimuth"], YEARS, file)
        pvgis[name] = pd.read_csv(file, index_col=0)["P"] / 1000
    pd.DataFrame(pvgis).to_csv(FOLDER / "pvgis_1h.csv")

    meta.to_csv(FOLDER / "systems.csv")
    measured.to_csv(FOLDER / "measured_q15.csv")
    calculated.to_csv(FOLDER / "calculated_q15.csv")


if __name__ == "__main__":
    main()
