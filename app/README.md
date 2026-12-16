# App

Pick a place on the map, see how good each source is there, and download the data for it.

```bash
npm install
npm run dev
```

It needs [Node.js](https://nodejs.org) 22.12 or newer.

| Tab | What you get |
|---|---|
| All | the whole dataset of your place in one zip, with the hourly and the 15-minute table of [`data/gliwice`](../data/gliwice/README.md). Days before 7 March 2024 get synthetic weather forecasts. PV forecasts are not included, the [notebooks](../reproduce/forecasters/README.md) make them |
| PV | CAMS2PV for your panel every 15 minutes, as CSV. It needs your own free key to CAMS, and the app explains how to get it |
| Weather | hourly weather and real day-ahead forecasts, as CSV |
| Prices | day-ahead prices with the exchange rate and holidays, as CSV |

The columns have the same names and meaning as in [`data/gliwice`](../data/gliwice/README.md).

Every download is a job with its own progress for each source. Jobs with PV run one after another, because CAMS takes one request at a time, and weather and prices do not wait for them. A job that failed or was stopped can be tried again, and the years that CAMS already gave are kept. Jobs end when the page is closed.

*Settings for the pipeline* saves the files of [`common`](../common) with your place, period and panel. Unpack them in the main folder to run the [notebooks](../reproduce/README.md) for your place.

## Hosting it

[`app.yml`](../.github/workflows/app.yml) builds the app and publishes it on GitHub Pages after every push to `main` that changes it. `npm run build` makes a static site in `dist`. On GitHub Pages it needs no server of its own. The file server of CAMS answers only the pages of some domains, `github.io` among them, so another host has to pass on `/cams-files` as [`vite.config.ts`](vite.config.ts) does.

## Datasets of many places

[`datasets.yml`](../.github/workflows/datasets.yml) makes the dataset of every place in [`data/places.json`](../data/places.json) with the code of the app. There is one place for each price zone with open prices, apart from Poland, which has [Gliwice](../data/gliwice/README.md).

1. Add your CAMS key as the secret `CAMS_KEY` in the settings of the repository.
2. Open *Actions*, choose *Make datasets* and run it for all the places or for some of them.

The zips are artifacts of the run and GitHub deletes them after 90 days. Choose the release to keep them. One place takes about 12 minutes, and longer when CAMS has a queue. The places are made one after another.

On your own computer the same is done by `CAMS_KEY=... node scripts/dataset.mjs Berlin out`.

## Your key

The key stays in your browser. It is sent only to the Atmosphere Data Store, which gave it to you, and never to the server of the app.

The app can also be opened with the key in the address, for example from a bookmark:

```
https://kriskros341.github.io/open-home-energy-data/#cams_key=YOUR_KEY
```

Write `#` and not `?`, because a browser does not send the part after `#` to the server. The app keeps the key until the tab is closed and removes it from the address. Do not share such a link, because it holds your key.

## How the quality is graded

| Source | Limited when |
|---|---|
| Sunlight, CAMS | the satellite is more than $65^\circ$ from overhead, heights within 9 km differ by more than 300 m, or the period starts before the data |
| Temperature and wind, ERA5 | heights within 25 km differ by more than 500 m |
| Weather, ECMWF | heights within 9 km differ by more than 300 m, or the period starts before 2017 |
| Day-ahead forecast, ECMWF | heights within 25 km differ by more than 500 m. When a part of the period is synthetic, also when the synthetic errors at the nearest tested place differ from the real ones by more than 10 % |
| Day-ahead price | the country has several price zones and the app can not tell which one the place is in |
| Holidays and exchange rate | one of them is missing |
| PV against PVGIS 6 | at the nearest tested place the energy differs by more than 5 %, or the correlation of days is below 0.95 |

The tested places are in [`data/tested_places`](../data/tested_places/README.md) and drawn on the map. A place more than 300 km from all of them counts as not tested. These limits are our own choice.

## Limits

- Prices are only for the 15 zones that SMARD.de shares under CC BY 4.0.
- Borders of the price zones are simplified, so check the zone when your place is close to one. They come from [entsoe-py](https://github.com/EnergieID/entsoe-py), MIT licence.
- *Settings for the pipeline* replaces `place.py`, `period.py`, `pv.py` and `weather.py`. Prices and the main tables in `reproduce` are made for Poland only.
- Open-Meteo is free for non-commercial use and limits the number of requests. The app asks it only for downloads, so moving around the map does not use the limit. The limit is 10 000 requests a day for your IP address, and the form shows how many a download takes and how many are left. It counts only the downloads of the same browser, so other programs and devices at your address are not included.
- The search knows towns with more than 1000 people. The list comes from [GeoNames](https://www.geonames.org), CC BY 4.0.
- Heights come from [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) of Mapzen on AWS, and can differ by tens of metres in the mountains. You can type your own height in the form.
