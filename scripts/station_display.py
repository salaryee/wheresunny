#!/usr/bin/env python3
"""WMO station identifiers as a reader should see them.

`data/normals/station_normals_246.json` keeps the WMO station names as they come
from the published normals: some are CamelCase run together
(`StasiunMeteorologiBanyuwangi`, `BangkokMetropolis`, `ChiangMai`). They are fine as
lookup keys but read badly inside the city `<details>` line
("... weekly normals for Bali · Seminyak (StasiunMeteorologiBanyuwangi, 103.9 km)").

`station_display()` maps every CamelCase identifier that appears in the generated
Phase 2 content (cities + protected compares) to its spaced proper name and leaves
every other identifier exactly as it is. Both build_phase2_cities.py and
build_phase2_compares.py call it, so a rebuild keeps the same display strings.
"""
from __future__ import annotations

STATION_DISPLAY = {
    # phase2-cities.json
    "AmsterdamSchipholAp": "Amsterdam Schiphol Airport",
    "ArcherfieldAirport": "Archerfield Airport",
    "BangkokMetropolis": "Bangkok Metropolis",
    "BayanLepas": "Bayan Lepas",
    "ChiangMai": "Chiang Mai",
    "DubaiIntlAirport": "Dubai International Airport",
    "GoldCoastSeaway": "Gold Coast Seaway",
    "MactanInternationalAirportCebu": "Mactan International Airport Cebu",
    "PerthMetro": "Perth Metro",
    "StasiunGeofisikaMalang": "Stasiun Geofisika Malang",
    "StasiunMeteorologiBanyuwangi": "Stasiun Meteorologi Banyuwangi",
    "StasiunMeteorologiKemayoran": "Stasiun Meteorologi Kemayoran",
    # phase2-compares.json (additional)
    "CoronPalawan": "Coron Palawan",
    "HongKongObservatory": "Hong Kong Observatory",
    "PhillipGoldsonAirport": "Phillip Goldson Airport",
    "SurigaoCitySurigaoDelNorte": "Surigao City Surigao Del Norte",
}


def station_display(station: str) -> str:
    """Return the spaced display name for a WMO station identifier (unchanged if unknown)."""
    return STATION_DISPLAY.get(station, station)
