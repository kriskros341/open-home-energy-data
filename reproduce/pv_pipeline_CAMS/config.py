"""
The installation and the paths, shared by the pipeline and by `dataset/analysis/PVGIS_from_CAMS`.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATASET = ROOT.parents[1]

# Written by the pipeline notebook, which empties DATA at the start of every run.
DATA = ROOT / "data"
RAW_PVGIS = DATA / "raw/pvgis"
RAW_CAMS = DATA / "raw/cams"
RAW_ERA5 = DATA / "raw/era5"
DERIVED = DATA / "derived"

PVGIS_PANEL = RAW_PVGIS / "pvgis.csv"
PVGIS_HORIZONTAL = RAW_PVGIS / "pvgis_horizontal.csv"
ERA5 = RAW_ERA5 / "era5.csv"
QUARTERS = DERIVED / "pv_cams_quarters.csv"

# Gliwice, the installation. The same point is used for PVGIS, CAMS and ERA5.
LATITUDE = 50.292
LONGITUDE = 18.663
ELEVATION = 223  # m, as PVGIS reports it

CAMS_LATITUDE = LATITUDE
CAMS_LONGITUDE = LONGITUDE

SURFACE_TILT = 35  # degrees
SURFACE_AZIMUTH = 180  # pvlib convention, south. PVGIS writes the same direction as aspect=0
PEAK_POWER = 1  # kWp
LOSS = 14  # %, all system losses in one number, the PVGIS default
ALBEDO = 0.2
IAM_A_R = 0.16  # Martin-Ruiz coefficient of silicon modules
FAIMAN_U0 = 26.9  # W/(m2 K), free-standing modules
FAIMAN_U1 = 6.2  # W s/(m3 K)

PVGIS_URL = "https://re.jrc.ec.europa.eu/api/v5_3/"
PVGIS_DB = "PVGIS-SARAH3"
PVGIS_YEARS = range(2005, 2024)
CAMS_YEARS = range(2005, 2026)  # 2025 is not published, analysis/PVGIS_6 uses it
CALIBRATION_YEARS = range(2014, 2020)
PUBLISHED_YEARS = range(2020, 2025)

PVGIS_REFERENCE = DATASET / "reproduce/pv_PVGIS/PV_Generation.csv"
PUBLISHED_Q15 = DATASET / "data/quarterly/household_pv/pv_cams_GROUND_q15.csv"
PUBLISHED_HOURLY = DATASET / "data/hourly/hourly_data.csv"
