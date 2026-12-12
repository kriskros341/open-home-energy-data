"""
The place, the dates and the paths, shared by the pipeline and by `dataset/analysis/weather_day_ahead`.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# Written by the pipeline notebook, which empties DATA at the start of every run.
DATA = ROOT / "data"
WEATHER = DATA / "weather.csv"
DAY_AHEAD_REAL = DATA / "weather_day_ahead_real.csv"
DAY_AHEAD = DATA / "weather_day_ahead.csv"

# Gliwice, the same point as in pv_pipeline_CAMS.
LATITUDE = 50.292
LONGITUDE = 18.663
ELEVATION = 223  # m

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
