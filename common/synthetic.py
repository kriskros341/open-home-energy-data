"""
Synthetic day-ahead weather, made from the errors of real day-ahead forecasts.

It is a block bootstrap with a block of one day. The whole day is taken at once, because errors last
for hours and the errors of temperature, clouds and radiation belong together.
"""
import numpy as np
import pandas as pd
from pvlib.irradiance import get_extra_radiation
from pvlib.solarposition import get_solarposition

from common import weather as c

SEASON = 30  # days before and after the day of the year
SIMILAR = 10  # donors to draw from
LOW_SUN = 20  # W/m2 above the atmosphere, below it a ratio of two small numbers means nothing


def top_of_atmosphere(index: pd.DatetimeIndex) -> pd.Series:
    """
    Horizontal irradiance above the atmosphere in W/m2, the mean of the hour before the stamp, as
    Open-Meteo averages the radiation.
    """
    instants = pd.date_range(index[0] - pd.Timedelta("57.5min"), index[-1], freq="5min")
    zenith = get_solarposition(instants, c.LATITUDE, c.LONGITUDE, c.ELEVATION)["zenith"]
    light = get_extra_radiation(instants) * np.cos(np.radians(zenith)).clip(lower=0)
    return light.resample("h", closed="right", label="right").mean().reindex(index)


def to_ratios(weather: pd.DataFrame, toa: pd.Series) -> pd.DataFrame:
    """
    Radiation as two ratios that do not depend on the height of the sun: the share of light that gets
    through the atmosphere, and the share of it that is diffuse.
    """
    ghi = weather["shortwave_radiation"]
    return pd.DataFrame({
        "temperature_2m": weather["temperature_2m"], "cloud_cover": weather["cloud_cover"],
        "wind_speed_10m": weather["wind_speed_10m"],
        "through": (ghi / toa).where(toa > LOW_SUN),
        "diffuse": (weather["diffuse_radiation"] / ghi).where((toa > LOW_SUN) & (ghi > 0))})


def from_ratios(ratios: pd.DataFrame, weather: pd.DataFrame, toa: pd.Series) -> pd.DataFrame:
    """
    Hours with low sun keep the radiation of `weather`.
    """
    ghi = (ratios["through"] * toa).fillna(weather["shortwave_radiation"])
    diffuse = (ratios["diffuse"] * ghi).fillna(weather["diffuse_radiation"].clip(upper=ghi))
    return pd.DataFrame({
        "temperature_2m": ratios["temperature_2m"], "cloud_cover": ratios["cloud_cover"],
        "wind_speed_10m": ratios["wind_speed_10m"], "shortwave_radiation": ghi,
        "direct_radiation": ghi - diffuse, "diffuse_radiation": diffuse})


def daily_clearness(weather: pd.DataFrame, toa: pd.Series) -> pd.Series:
    days = weather.index.normalize()
    return weather["shortwave_radiation"].groupby(days).sum() / toa.groupby(days).sum()


def draw_donors(clearness: pd.Series, donors: pd.DatetimeIndex, rng: np.random.Generator) -> pd.Series:
    """
    For each day one donor day of the same season, drawn from the SIMILAR ones with the closest
    clearness. A day is never its own donor.
    """
    chosen = {}
    of_donors = clearness[donors]
    for day in clearness.index:
        apart = np.abs(donors.day_of_year - day.day_of_year)
        in_season = (np.minimum(apart, 365 - apart) <= SEASON) & (donors != day)
        distance = (of_donors[in_season] - clearness[day]).abs()
        chosen[day] = rng.choice(distance.nsmallest(SIMILAR).index)
    return pd.Series(chosen)


def synthesise(weather: pd.DataFrame, real: pd.DataFrame, seed: int) -> pd.DataFrame:
    """
    `weather` plus the errors of `real`. Every day of `real` can be a donor, so leave out the days
    the result is tested on.
    """
    toa = top_of_atmosphere(weather.index)
    ratios = to_ratios(weather, toa)
    of_real = to_ratios(real, toa.reindex(real.index))
    errors = of_real - ratios.reindex(real.index)

    days = weather.index.normalize()
    clearness = daily_clearness(weather, toa)
    donors = pd.DatetimeIndex(real.index.normalize().unique())
    donor_of = draw_donors(clearness, donors, np.random.default_rng(seed))
    source = pd.DatetimeIndex(donor_of.reindex(days)) + (weather.index - days)
    error = errors.reindex(source).set_axis(weather.index)

    # The sky lets through and scatters no more and no less than in the real forecasts.
    lowest, highest = of_real.quantile(0.001), of_real.quantile(0.999)
    limits = {"temperature_2m": (-np.inf, np.inf), "cloud_cover": (0, 100),
              "wind_speed_10m": (0, np.inf), "through": (0, highest["through"]),
              "diffuse": (lowest["diffuse"], 1)}
    result = ratios + error.fillna(0)
    for name, (low, high) in limits.items():
        result[name] = result[name].clip(low, high)
    return from_ratios(result, weather, toa)
