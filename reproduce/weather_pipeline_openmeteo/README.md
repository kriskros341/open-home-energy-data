# Weather pipeline

Downloads the weather for Gliwice and its day-ahead forecast from Open-Meteo, and makes synthetic forecasts for the years without real ones.

| File | Content |
|---|---|
| [`weather_pipeline_openmeteo.ipynb`](weather_pipeline_openmeteo.ipynb) | the whole pipeline and how to run it |
| [`common/weather.py`](../../common/weather.py) | the place, the models and the dates |
| [`common/synthetic.py`](../../common/synthetic.py) | the method of the synthetic forecasts |

The result goes to [`data/gliwice/hourly/weather`](../../data/gliwice/hourly/weather), where the columns, the test and the limits are described. Open-Meteo stamps the mean radiation of an hour with its end, and the published files move it to the start.
