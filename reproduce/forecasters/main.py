"""
Day-ahead PV forecasts for the holdout, written to `data/gliwice/<resolution>/household_pv`.

    python main.py                       all forecasters, hourly and quarterly
    python main.py quarterly LSTM RF     chosen ones
"""
import sys
import time

import numpy as np
import pandas as pd

import day_offset
import lstm
import random_forest
import rtpnn
from prepare import DATA, prepare

FORECASTERS = {"rTPNN": rtpnn, "LSTM": lstm, "RF": random_forest, "1day-offset": day_offset}
SUFFIX = {"hourly": "1h", "quarterly": "q15"}
SEED = 0

# From this day on the weather forecasts are real.
REAL_WEATHER = pd.Timestamp("2024-03-07", tz="UTC")


def scores(error: np.ndarray) -> str:
    return (f"MAE {np.abs(error).mean():6.2f}  RMSE {np.sqrt((error ** 2).mean()):6.2f}  "
            f"bias {error.mean():+6.2f}")


def main() -> None:
    unknown = set(sys.argv[1:]) - set(SUFFIX) - set(FORECASTERS)
    if unknown:
        sys.exit(f"Unknown {', '.join(sorted(unknown))}. Choose from {', '.join([*SUFFIX, *FORECASTERS])}.")
    resolutions = [a for a in sys.argv[1:] if a in SUFFIX] or list(SUFFIX)
    names = [a for a in sys.argv[1:] if a in FORECASTERS] or list(FORECASTERS)
    for resolution in resolutions:
        train, test, (low, high) = prepare(resolution)
        print(f"{resolution}: {len(train.y)} training slots, {len(test.y)} holdout slots, "
              f"errors in Wh per slot and kWp, by day", flush=True)
        pv = test.y * (high - low) + low
        day = test.is_day == 1
        for name in names:
            start = time.perf_counter()
            prediction = FORECASTERS[name].forecast(train, test, SEED) * (high - low) + low
            table = pd.DataFrame({"timestamp": test.times, "pv_cams": pv, "prediction": prediction})
            file = f"pv_{name}_FORECAST_{SUFFIX[resolution]}.csv"
            table.to_csv(DATA / resolution / "household_pv" / file, index=False, float_format="%.4f")
            error = prediction - pv
            real = day & (test.times >= REAL_WEATHER)
            print(f"  {name:12} {scores(error[day])} | real weather forecasts {scores(error[real])}"
                  f"  ({time.perf_counter() - start:.0f} s)", flush=True)


if __name__ == "__main__":
    main()
