"""
The PV installation, its sources and paths, for `reproduce/pv_pipeline_CAMS` and `analysis`.
"""
from common.period import END, START
from common.place import DATASET, ELEVATION, LATITUDE, LONGITUDE

# Written by the pipeline notebook. The downloaded CAMS years are kept between runs.
DATA = DATASET / "reproduce/pv_pipeline_CAMS/data"
RAW_PVGIS = DATA / "raw/pvgis"
RAW_CAMS = DATA / "raw/cams"
RAW_ERA5 = DATA / "raw/era5"
DERIVED = DATA / "derived"

PVGIS_5 = DATASET / "reproduce/pv_PVGIS/PV_Generation.csv"  # exported from the web page
PVGIS_6 = RAW_PVGIS / "pvgis.csv"
PVGIS_6_HORIZONTAL = RAW_PVGIS / "pvgis_horizontal.csv"
ERA5 = RAW_ERA5 / "era5.csv"
QUARTERS = DERIVED / "pv_cams_quarters.csv"

CAMS_LATITUDE = LATITUDE
CAMS_LONGITUDE = LONGITUDE

SURFACE_TILT = 35  # degrees
SURFACE_AZIMUTH = 180  # pvlib convention, south.
PEAK_POWER = 1  # kWp
LOSS = 14  # %, all system losses in one number, the PVGIS default
ALBEDO = 0.2
IAM_A_R = 0.16  # Martin-Ruiz coefficient of silicon modules
FAIMAN_U0 = 26.9  # W/(m2 K), free-standing modules
FAIMAN_U1 = 6.2  # W s/(m3 K)

PVGIS_URL = "https://photovoltaic-geographic-information-system.ec.europa.eu/api/v6/power/broadband"
PVGIS_DB = "SARAH-3"
PVGIS_MODULE = "cSi:Free standing"
PVGIS_YEARS = range(2014, 2026)  # all the years of PVGIS 6
PUBLISHED_YEARS = range(int(START[:4]), int(END[:4]) + 1)
COMPARISON_YEARS = range(PVGIS_YEARS[0], PUBLISHED_YEARS[-1] + 1)
CAMS_YEARS = PUBLISHED_YEARS  # COMPARISON_YEARS adds 2014-2019 for the long comparison in `analysis`

PUBLISHED_Q15 = DATASET / "data/gliwice/quarterly/household_pv/pv_cams_q15.csv"
PUBLISHED_HOURLY = DATASET / "data/gliwice/hourly/hourly_data.csv"
