"""
The PV pipeline of `reproduce/pv_pipeline_CAMS` for any place, tilt and direction. The constants of
the models are the same, from `common/pv.py`.
"""
import time
from dataclasses import dataclass
from pathlib import Path

import cdsapi
import pandas as pd
import requests
from pvlib import iam, pvarray
from pvlib.location import Location
from pvlib.modelchain import ModelChain
from pvlib.pvsystem import PVSystem

from common import pv as c


@dataclass(frozen=True)
class Place:
    latitude: float
    longitude: float
    elevation: float


def download_cams(place: Place, years, folder: Path) -> None:
    """
    A year that is already in `folder` is kept.
    """
    client = cdsapi.Client(quiet=True, progress=False)
    for year in years:
        target = folder / f"cams_{year}.csv"
        if target.exists():
            continue
        partial = target.with_suffix(".part")
        client.retrieve("cams-solar-radiation-timeseries", {
            "sky_type": "observed_cloud",
            "location": {"latitude": place.latitude, "longitude": place.longitude},
            "altitude": ["-999"], "date": [f"{year}-01-01/{year}-12-31"], "time_step": "15minute",
            "time_reference": "universal_time", "data_format": "csv"}).download(str(partial))
        partial.rename(target)


def read_cams(path: Path) -> pd.DataFrame:
    """
    Mean irradiance of each quarter in W/m2, indexed by the start of the quarter.
    """
    with open(path) as file:
        header = [line for line in iter(file.readline, "") if line.startswith("#")]
    names = [name.strip() for name in header[-1].lstrip("# ").split(";")]
    df = pd.read_csv(path, sep=";", comment="#", names=names)
    df.index = pd.to_datetime(df["Observation period"].str.split("/").str[0], utc=True)
    return 4 * df[["GHI", "BNI", "DHI"]].set_axis(["ghi", "dni", "dhi"], axis=1).rename_axis("time")


def download_era5(place: Place, years, path: Path) -> None:
    if path.exists():
        return
    answer = requests.get("https://archive-api.open-meteo.com/v1/archive", timeout=300, params={
        "latitude": place.latitude, "longitude": place.longitude,
        "start_date": f"{years[0]}-01-01", "end_date": f"{years[-1]}-12-31", "models": "era5",
        "hourly": "temperature_2m,wind_speed_10m,cloud_cover,shortwave_radiation,diffuse_radiation",
        "wind_speed_unit": "ms", "timezone": "UTC"})
    answer.raise_for_status()
    weather = pd.DataFrame(answer.json()["hourly"]).set_index("time")
    weather.index = pd.to_datetime(weather.index, utc=True)
    weather.to_csv(path)


def pv_power(irradiance: pd.DataFrame, weather: pd.DataFrame, place: Place, tilt: float,
             azimuth: float) -> pd.Series:
    """
    Mean power of each quarter in W/kWp, after 14 % losses.
    """
    def huld_dc(mc):
        mc.results.dc = pvarray.huld(mc.results.effective_irradiance, mc.results.cell_temperature,
                                     pdc0=1000, cell_type="csi", k_version="pvgis5")

    def system_losses(mc):
        mc.results.ac = mc.results.dc * (1 - c.LOSS / 100)

    chain = ModelChain(
        PVSystem(surface_tilt=tilt, surface_azimuth=azimuth, albedo=c.ALBEDO,
                 module_parameters={"a_r": c.IAM_A_R},
                 temperature_model_parameters={"u0": c.FAIMAN_U0, "u1": c.FAIMAN_U1}),
        Location(place.latitude, place.longitude, tz="UTC", altitude=place.elevation),
        transposition_model="perez", aoi_model="martin_ruiz", spectral_model="no_loss",
        temperature_model="faiman", dc_model=huld_dc, ac_model=system_losses, losses_model="no_loss")

    middle = irradiance.index + pd.Timedelta(minutes=7.5)
    met = weather.reindex(weather.index.union(middle)).interpolate("time").reindex(middle)
    chain.prepare_inputs(irradiance.set_axis(middle))
    panel = chain.results.total_irrad
    kept = iam.martin_ruiz_diffuse(tilt, a_r=c.IAM_A_R)
    chain.run_model_from_poa(pd.DataFrame({
        "poa_global": panel["poa_direct"] + panel["poa_sky_diffuse"] + panel["poa_ground_diffuse"],
        "poa_direct": panel["poa_direct"],
        "poa_diffuse": float(kept["sky"]) * panel["poa_sky_diffuse"]
                       + float(kept["ground"]) * panel["poa_ground_diffuse"],
        "temp_air": met["temperature_2m"], "wind_speed": met["wind_speed_10m"]}))
    return chain.results.ac.clip(lower=0).set_axis(irradiance.index)


def download_pvgis(place: Place, tilt: float, azimuth: float, years, path: Path) -> None:
    """
    Power of PVGIS 6 in W/kWp with the settings of the pipeline notebook, the moment HH:10 of each
    hour. An hour without a satellite image stays empty.
    """
    if path.exists():
        return
    parts = []
    for year in years:
        answer = requests.get(c.PVGIS_URL, timeout=300, params={
            "latitude": place.latitude, "longitude": place.longitude, "surface_tilt": tilt,
            "surface_orientation": azimuth, "albedo": c.ALBEDO, "peak-power": 1,
            "system_efficiency": 1 - c.LOSS / 100, "photovoltaic_module": c.PVGIS_MODULE,
            "irradiance_source": c.PVGIS_DB, "timezone": "UTC", "frequency": "Hourly", "verbose": 9,
            "start_time": f"{year}-01-01T00:00:00", "end_time": f"{year}-12-31T23:59:59"})
        answer.raise_for_status()
        answer = answer.json()
        hours = pd.date_range(f"{year}-01-01", f"{year + 1}-01-01", freq="h", inclusive="left", tz="UTC")
        parts.append(pd.DataFrame({"P": answer["power"], "spectral_factor": answer["spectral_factor"]}, index=hours))
        time.sleep(2)
    data = pd.concat(parts).rename_axis("time")
    data["P"] = data["P"].clip(lower=0)
    data.to_csv(path)
