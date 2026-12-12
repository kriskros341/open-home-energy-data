# PV from PVGIS 5.3

Hourly PV of 1 kWp in Gliwice from the [PVGIS web page](https://re.jrc.ec.europa.eu/pvg_tools/en/tools.html). It is not part of the dataset. The PV of the dataset is compared with it in [`analysis/PVGIS_from_CAMS`](../../analysis/PVGIS_from_CAMS/PVGIS_from_CAMS.ipynb).

| File | Content |
|---|---|
| `PV_Generation.csv` | 2005-2023, exported by hand |
| `PVGIS/pvgis_data.csv` | 2020-2023, with irradiance split into direct, diffuse and reflected |
| `PVGIS/download.sh` | the request behind `pvgis_data.csv` |

## Settings on the web page

| Setting | Value |
|---|---|
| Place | 50.292 N, 18.663 E |
| Radiation database | PVGIS-SARAH3 |
| Mounting | fixed, free-standing |
| Slope, azimuth | $35^\circ$, $0^\circ$ (south) |
| Technology | crystalline silicon |
| Peak power | 1 kWp |
| System loss | 14 % |

## Columns

`time` is in UTC. Power and irradiance are values at that moment, not means of the hour.

| Column | Meaning | Unit |
|---|---|---|
| `P` | PV power | W |
| `G(i)` | irradiance on the panel | $W/m^2$ |
| `Gb(i)`, `Gd(i)`, `Gr(i)` | its direct, diffuse and reflected part | $W/m^2$ |
| `H_sun` | height of the sun | $^\circ$ |
| `T2m` | air temperature | $^\circ C$ |
| `WS10m` | wind speed | m/s |
| `Int` | 1 if the irradiance was filled in by PVGIS | |
