COORDS_LAT=50.292
COORDS_LON=18.663
START_YEAR=2020
END_YEAR=2023
SLOPE=35
AZIMUTH=0
LOSS=14
POWER_SCALE=1

# Copied from https://re.jrc.ec.europa.eu/pvg_tools/en/tools.html

RUBBISH_START_LINES=11
RUBBISH_END_LINES=13

curl "https://re.jrc.ec.europa.eu/api/v5_3/seriescalc?lat=${COORDS_LAT}&lon=${COORDS_LON}&raddatabase=PVGIS-SARAH3&browser=1&outputformat=csv&userhorizon=&usehorizon=1&angle=${SLOPE}&aspect=${AZIMUTH}&startyear=${START_YEAR}&endyear=${END_YEAR}&mountingplace=free&optimalinclination=0&optimalangles=0&js=1&select_database_hourly=PVGIS-SARAH3&hstartyear=${START_YEAR}&hendyear=${END_YEAR}&trackingtype=0&hourlyangle=${SLOPE}&hourlyaspect=${AZIMUTH}&pvcalculation=1&pvtechchoice=crystSi&peakpower=${POWER_SCALE}&loss=${LOSS}&components=1" \
  -H 'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8' \
  -H 'Accept-Language: en-US,en;q=0.5' \
  -H 'Connection: keep-alive' \
  -H 'Referer: https://re.jrc.ec.europa.eu/pvg_tools/en/tools.html' \
  -H 'Sec-Fetch-Dest: document' \
  -H 'Sec-Fetch-Mode: navigate' \
  -H 'Sec-Fetch-Site: same-origin' \
  -H 'Sec-Fetch-User: ?1' \
  -H 'Sec-GPC: 1' \
  -H 'Upgrade-Insecure-Requests: 1' \
  -H 'User-Agent: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36' \
  -H 'sec-ch-ua: "Chromium";v="148", "Brave";v="148", "Not/A)Brand";v="99"' \
  -H 'sec-ch-ua-mobile: ?0' \
  -H 'sec-ch-ua-platform: "Linux"' | tail -n +${RUBBISH_START_LINES} | head -n -${RUBBISH_END_LINES} > pvgis_data.csv
