"""
The sources, dates and paths of the weather, for `reproduce/weather_pipeline_openmeteo` and `analysis`.
"""
from common.place import DATASET, ELEVATION, LATITUDE, LONGITUDE

# Written by the pipeline notebook, which replaces every file.
DATA = DATASET / "reproduce/weather_pipeline_openmeteo/data"
WEATHER = DATA / "weather.csv"
DAY_AHEAD_REAL = DATA / "weather_day_ahead_real.csv"
DAY_AHEAD = DATA / "weather_day_ahead.csv"

WEATHER_URL = "https://archive-api.open-meteo.com/v1/archive"
WEATHER_MODEL = "ecmwf_ifs"
DAY_AHEAD_URL = "https://previous-runs-api.open-meteo.com/v1/forecast"
DAY_AHEAD_MODEL = "ecmwf_ifs025"

VARIABLES = ["temperature_2m", "cloud_cover", "wind_speed_10m", "shortwave_radiation",
             "direct_radiation", "diffuse_radiation"]

# The first full day that Open-Meteo has for each series. Move END to extend both.
WEATHER_START = "2017-01-01"
DAY_AHEAD_START = "2024-03-07"
END = "2026-11-30"

SEED = 1
