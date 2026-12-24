from __future__ import annotations

import math
import statistics
import time
from collections import Counter
from app.schemas import (
    AreaAnalytics,
    GeoSearchRequest,
    GeoSearchResponse,
    GeoSearchResultItem,
)

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two WGS-84 coordinates in kilometers."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2.0) ** 2
    return 2.0 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


def perform_geo_search(req: GeoSearchRequest) -> GeoSearchResponse:
    t0 = time.perf_counter()

    # Fast bounding-box pre-filter before exact Haversine distance
    lat_delta = req.radius_km / 111.0
    cos_lat = max(math.cos(math.radians(req.center_lat)), 0.01)
    lon_delta = req.radius_km / (111.0 * cos_lat)

    matches: list[GeoSearchResultItem] = []
    for item in req.items:
        if item.status != "active":
            continue
        if abs(item.latitude - req.center_lat) > lat_delta:
            continue
        if abs(item.longitude - req.center_lon) > lon_delta and req.radius_km < 1000:
            continue
        if req.min_rent is not None and item.asking_rent < req.min_rent:
            continue
        if req.max_rent is not None and item.asking_rent > req.max_rent:
            continue
        if req.min_bedrooms is not None and item.bedrooms < req.min_bedrooms:
            continue
        if req.furnished is not None and item.furnished != req.furnished:
            continue
        if req.property_type is not None and item.property_type.lower() != req.property_type.lower():
            continue

        dist = haversine_km(req.center_lat, req.center_lon, item.latitude, item.longitude)
        if dist <= req.radius_km:
            band = "Core (<3 km)" if dist < 3 else "Inner (3-8 km)" if dist < 8 else "Outer (>8 km)"
            matches.append(
                GeoSearchResultItem(
                    **item.model_dump(),
                    distance_km=round(dist, 2),
                    rent_per_sqft=round(item.asking_rent / max(item.area_sqft, 1), 2),
                    area_band=band,
                )
            )

    matches.sort(key=lambda x: (x.distance_km, x.asking_rent))

    if matches:
        rents = [m.asking_rent for m in matches]
        analytics = AreaAnalytics(
            total_matched=len(matches),
            avg_rent=round(sum(rents) / len(rents), 2),
            median_rent=round(float(statistics.median(rents)), 2),
            min_rent=round(min(rents), 2),
            max_rent=round(max(rents), 2),
            avg_rent_per_sqft=round(sum(m.rent_per_sqft for m in matches) / len(matches), 2),
            avg_distance_km=round(sum(m.distance_km for m in matches) / len(matches), 2),
            city_distribution=dict(Counter(m.city for m in matches)),
        )
    else:
        analytics = AreaAnalytics(
            total_matched=0,
            avg_rent=0.0,
            median_rent=0.0,
            min_rent=0.0,
            max_rent=0.0,
            avg_rent_per_sqft=0.0,
            avg_distance_km=0.0,
            city_distribution={},
        )

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return GeoSearchResponse(
        center={"lat": req.center_lat, "lon": req.center_lon},
        radius_km=req.radius_km,
        method="Bounding-box prefilter + Haversine great-circle distance (WGS-84)",
        results=matches,
        area_analytics=analytics,
        processing_time_ms=round(elapsed_ms, 3),
    )
