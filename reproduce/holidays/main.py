"""
Polish public holidays for every year of the dataset, from https://date.nager.at. One year more at the
end, because the last hour in UTC already belongs to the next day in Poland.
"""
import sys
from pathlib import Path

import pandas as pd
import requests

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from common.period import END, START

rows = []
for year in range(int(START[:4]), int(END[:4]) + 2):
    answer = requests.get(f"https://date.nager.at/api/v3/PublicHolidays/{year}/PL", timeout=60)
    answer.raise_for_status()
    rows += [(day["date"], day["name"], day["localName"]) for day in answer.json()]

holidays = pd.DataFrame(rows, columns=["date", "holiday_name_en", "holiday_name_pl"])
assert holidays["date"].is_unique
holidays.to_csv(HERE / "holidays.csv", index=False)
print(f"{len(holidays)} holidays, {holidays['date'].iloc[0]} to {holidays['date'].iloc[-1]}")
