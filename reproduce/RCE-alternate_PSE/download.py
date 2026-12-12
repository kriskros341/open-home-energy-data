import requests
import pandas as pd
import time
import os

#20210601
START_DATE = "2020-01-01"
# 20240101
END_DATE = "2024-07-31"  # End date for legacy endpoint
OUTPUT_FILE = "RCE_PSE_Legacy_Stream.csv"

BASE_URL = "https://www.pse.pl/getcsv/-/export/csv/PL_CENY_RYN_EN/data_od/#FROM#/data_do/#TO#/"

import re

regex = re.compile(r'\d+')

def stream_rce_data():
    if os.path.exists(OUTPUT_FILE):
        os.remove(OUTPUT_FILE)
        print(f"Old file deleted: {OUTPUT_FILE}")

    date_range = pd.date_range(start=START_DATE, end=END_DATE, freq='MS')
    
    total_records = 0
    print(f"Starting data streaming to: {OUTPUT_FILE}")
    print("-" * 60)

    for i, date in enumerate(date_range):
        first_day = date.strftime('%Y%m%d')
        last_day = (date + pd.DateOffset(months=1) - pd.DateOffset(days=1)).strftime('%Y%m%d')
        
        headers = {
            "Accept": "application/json"
        }
        
        try:
            print(BASE_URL.replace("#FROM#", first_day).replace("#TO#", last_day))
            response = requests.get(BASE_URL.replace("#FROM#", first_day).replace("#TO#", last_day), headers=headers, timeout=20)
            response.raise_for_status()
            data = response.text.splitlines()[1:]  # skip the CSV header
            df = pd.DataFrame([x.split(';') for x in data], columns=['date', 'time', 'rce_pln'])

            df['time_clean'] = df['time'].astype(str).str.replace('A', '', regex=False).astype(int)

            df['date'] = pd.to_datetime(df["date"], format='%Y%m%d')
            df['time'] = pd.to_timedelta(df["time_clean"], unit='h')
            
            df['dtime'] = (df['date'] + df['time']).dt.tz_localize(
                'CET', 
                ambiguous='infer', 
                nonexistent='shift_forward'
            ).dt.tz_convert('UTC').dt.tz_localize(None)
            df['rce_pln'] = pd.to_numeric(df['rce_pln'].apply(lambda x: int("".join(regex.findall(str(x)))) / 100 if pd.notnull(x) else None), errors='coerce')
            
            write_header = (i == 0)
            df[['dtime', 'rce_pln']].to_csv(OUTPUT_FILE, mode='a', header=write_header, index=False)
            print(df.head())

        except Exception as e:
            print(f"ERROR while fetching {first_day}: {e}")
            break
        time.sleep(5)

    print("-" * 60)
    print(f"Finished. Total records downloaded: {total_records}")

if __name__ == "__main__":
    stream_rce_data()