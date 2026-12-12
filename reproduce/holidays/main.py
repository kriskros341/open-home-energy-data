
import datetime
import pandas as pd

# User prompt: create me a list of polish holidays from 2020 to 2025, with both english and polish names
holidays = {
    datetime.date(2020, 1, 1): ("New Year's Day", "Nowy Rok"),
    datetime.date(2020, 1, 6): ("Epiphany", "Trzech Króli"),
    datetime.date(2020, 4, 12): ("Easter Sunday", "Wielkanoc"),
    datetime.date(2020, 4, 13): ("Easter Monday", "Poniedziałek Wielkanocny"),
    datetime.date(2020, 5, 1): ("Labor Day", "Święto Pracy"),
    datetime.date(2020, 5, 3): ("Constitution Day", "Święto Konstytucji"),
    datetime.date(2020, 5, 31): ("Pentecost", "Zielone Świątki"),
    datetime.date(2020, 6, 11): ("Corpus Christi", "Boże Ciało"),
    datetime.date(2020, 8, 15): ("Assumption of Mary", "Wniebowzięcie Najświętszej Maryi Panny"),
    datetime.date(2020, 11, 1): ("All Saints' Day", "Wszystkich Świętych"),
    datetime.date(2020, 11, 11): ("Independence Day", "Święto Niepodległości"),
    datetime.date(2020, 12, 25): ("Christmas Day", "Boże Narodzenie"),
    datetime.date(2020, 12, 26): ("Second Day of Christmas", "Drugi Dzień Bożego Narodzenia"),

    datetime.date(2021, 1, 1): ("New Year's Day", "Nowy Rok"),
    datetime.date(2021, 1, 6): ("Epiphany", "Trzech Króli"),
    datetime.date(2021, 4, 4): ("Easter Sunday", "Wielkanoc"),
    datetime.date(2021, 4, 5): ("Easter Monday", "Poniedziałek Wielkanocny"),
    datetime.date(2021, 5, 1): ("Labor Day", "Święto Pracy"),
    datetime.date(2021, 5, 3): ("Constitution Day", "Święto Konstytucji"),
    datetime.date(2021, 5, 23): ("Pentecost", "Zielone Świątki"),
    datetime.date(2021, 6, 3): ("Corpus Christi", "Boże Ciało"),
    datetime.date(2021, 8, 15): ("Assumption of Mary", "Wniebowzięcie Najświętszej Maryi Panny"),
    datetime.date(2021, 11, 1): ("All Saints' Day", "Wszystkich Świętych"),
    datetime.date(2021, 11, 11): ("Independence Day", "Święto Niepodległości"),
    datetime.date(2021, 12, 25): ("Christmas Day", "Boże Narodzenie"),
    datetime.date(2021, 12, 26): ("Second Day of Christmas", "Drugi Dzień Bożego Narodzenia"),

    datetime.date(2022, 1, 1): ("New Year's Day", "Nowy Rok"),
    datetime.date(2022, 1, 6): ("Epiphany", "Trzech Króli"),
    datetime.date(2022, 4, 17): ("Easter Sunday", "Wielkanoc"),
    datetime.date(2022, 4, 18): ("Easter Monday", "Poniedziałek Wielkanocny"),
    datetime.date(2022, 5, 1): ("Labor Day", "Święto Pracy"),
    datetime.date(2022, 5, 3): ("Constitution Day", "Święto Konstytucji"),
    datetime.date(2022, 6, 5): ("Pentecost", "Zielone Świątki"),
    datetime.date(2022, 6, 16): ("Corpus Christi", "Boże Ciało"),
    datetime.date(2022, 8, 15): ("Assumption of Mary", "Wniebowzięcie Najświętszej Maryi Panny"),
    datetime.date(2022, 11, 1): ("All Saints' Day", "Wszystkich Świętych"),
    datetime.date(2022, 11, 11): ("Independence Day", "Święto Niepodległości"),
    datetime.date(2022, 12, 25): ("Christmas Day", "Boże Narodzenie"),
    datetime.date(2022, 12, 26): ("Second Day of Christmas", "Drugi Dzień Bożego Narodzenia"),

    datetime.date(2023, 1, 1): ("New Year's Day", "Nowy Rok"),
    datetime.date(2023, 1, 6): ("Epiphany", "Trzech Króli"),
    datetime.date(2023, 4, 9): ("Easter Sunday", "Wielkanoc"),
    datetime.date(2023, 4, 10): ("Easter Monday", "Poniedziałek Wielkanocny"),
    datetime.date(2023, 5, 1): ("Labor Day", "Święto Pracy"),
    datetime.date(2023, 5, 3): ("Constitution Day", "Święto Konstytucji"),
    datetime.date(2023, 5, 28): ("Pentecost", "Zielone Świątki"),
    datetime.date(2023, 6, 8): ("Corpus Christi", "Boże Ciało"),
    datetime.date(2023, 8, 15): ("Assumption of Mary", "Wniebowzięcie Najświętszej Maryi Panny"),
    datetime.date(2023, 11, 1): ("All Saints' Day", "Wszystkich Świętych"),
    datetime.date(2023, 11, 11): ("Independence Day", "Święto Niepodległości"),
    datetime.date(2023, 12, 25): ("Christmas Day", "Boże Narodzenie"),
    datetime.date(2023, 12, 26): ("Second Day of Christmas", "Drugi Dzień Bożego Narodzenia"),

    datetime.date(2024, 1, 1): ("New Year's Day", "Nowy Rok"),
    datetime.date(2024, 1, 6): ("Epiphany", "Trzech Króli"),
    datetime.date(2024, 3, 31): ("Easter Sunday", "Wielkanoc"),
    datetime.date(2024, 4, 1): ("Easter Monday", "Poniedziałek Wielkanocny"),
    datetime.date(2024, 5, 1): ("Labor Day", "Święto Pracy"),
    datetime.date(2024, 5, 3): ("Constitution Day", "Święto Konstytucji"),
    datetime.date(2024, 5, 19): ("Pentecost", "Zielone Świątki"),
    datetime.date(2024, 5, 30): ("Corpus Christi", "Boże Ciało"),
    datetime.date(2024, 8, 15): ("Assumption of Mary", "Wniebowzięcie Najświętszej Maryi Panny"),
    datetime.date(2024, 11, 1): ("All Saints' Day", "Wszystkich Świętych"),
    datetime.date(2024, 11, 11): ("Independence Day", "Święto Niepodległości"),
    datetime.date(2024, 12, 25): ("Christmas Day", "Boże Narodzenie"),
    datetime.date(2024, 12, 26): ("Second Day of Christmas", "Drugi Dzień Bożego Narodzenia"),

    datetime.date(2025, 1, 1): ("New Year's Day", "Nowy Rok"),
    datetime.date(2025, 1, 6): ("Epiphany", "Trzech Króli"),
    datetime.date(2025, 4, 20): ("Easter Sunday", "Wielkanoc"),
    datetime.date(2025, 4, 21): ("Easter Monday", "Poniedziałek Wielkanocny"),
    datetime.date(2025, 5, 1): ("Labor Day", "Święto Pracy"),
    datetime.date(2025, 5, 3): ("Constitution Day", "Święto Konstytucji"),
    datetime.date(2025, 6, 8): ("Pentecost", "Zielone Świątki"),
    datetime.date(2025, 6, 19): ("Corpus Christi", "Boże Ciało"),
    datetime.date(2025, 8, 15): ("Assumption of Mary", "Wniebowzięcie Najświętszej Maryi Panny"),
    datetime.date(2025, 11, 1): ("All Saints' Day", "Wszystkich Świętych"),
    datetime.date(2025, 11, 11): ("Independence Day", "Święto Niepodległości"),
    # A public holiday since 2025.
    datetime.date(2025, 12, 24): ("Christmas Eve", "Wigilia Bożego Narodzenia"),
    datetime.date(2025, 12, 25): ("Christmas Day", "Boże Narodzenie"),
    datetime.date(2025, 12, 26): ("Second Day of Christmas", "Drugi Dzień Bożego Narodzenia"),
}

# save these to holidays csv
holidays_csv = pd.DataFrame({
    'date': list(holidays.keys()),
    'holiday_name_en': [name[0] for name in holidays.values()],
    'holiday_name_pl': [name[1] for name in holidays.values()],
})

holidays_csv.set_index('date', inplace=True)

holidays_csv.to_csv('holidays.csv')