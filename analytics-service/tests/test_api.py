from __future__ import annotations

import time
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_and_ready():
    r1 = client.get("/health")
    assert r1.status_code == 200
    assert r1.json()["status"] == "ok"
    assert "X-Request-Id" in r1.headers

    r2 = client.get("/ready")
    assert r2.status_code == 200
    assert r2.json()["status"] == "ready"


def test_portfolio_analytics_success():
    payload = {
        "properties": [
            {
                "id": "p1",
                "name": "Lavender Heights",
                "city": "Bengaluru",
                "latitude": 12.9716,
                "longitude": 77.5946,
                "estimated_value": 10000000,
                "monthly_rent_potential": 60000,
            }
        ],
        "units": [
            {"id": "u1", "property_id": "p1", "status": "occupied", "monthly_rent": 30000, "area_sqft": 1200},
            {"id": "u2", "property_id": "p1", "status": "vacant", "monthly_rent": 30000, "area_sqft": 1200},
        ],
        "rent_schedules": [
            {"lease_id": "l1", "amount_due": 30000, "amount_paid": 30000, "status": "paid"},
            {"lease_id": "l1", "amount_due": 30000, "amount_paid": 10000, "status": "overdue"},
        ],
        "maintenance_requests": [
            {"property_id": "p1", "estimated_cost": 5000, "actual_cost": 4000, "status": "resolved"}
        ],
        "cap_rate_assumption": 0.05,
        "annual_operating_expense_ratio": 0.20,
    }
    resp = client.post("/api/v1/analytics/portfolio", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["occupancy_rate_pct"] == 50.0
    assert data["total_arrears"] == 20000.0
    assert data["total_maintenance_cost"] == 4000.0
    assert data["property_breakdown"][0]["annual_gross_rent"] == 360000.0
    assert data["property_breakdown"][0]["gross_rental_yield_pct"] == 3.6


def test_portfolio_analytics_invalid_input():
    resp = client.post("/api/v1/analytics/portfolio", json={"properties": []})
    assert resp.status_code == 422


def test_geo_search_and_performance_benchmark():
    items = [
        {
            "id": f"lst-{i}",
            "name": f"Residence {i}",
            "city": "Bengaluru",
            "property_type": "apartment",
            "latitude": 12.9716 + (i * 0.01),
            "longitude": 77.5946 + (i * 0.01),
            "asking_rent": 25000 + (i * 2000),
            "bedrooms": 2 if i % 2 == 0 else 3,
            "area_sqft": 1100 + (i * 50),
            "furnished": i % 2 == 0,
            "pets_allowed": True,
            "status": "active",
        }
        for i in range(100)
    ]
    t0 = time.perf_counter()
    resp = client.post(
        "/api/v1/geo/search",
        json={
            "center_lat": 12.9716,
            "center_lon": 77.5946,
            "radius_km": 10.0,
            "min_bedrooms": 2,
            "items": items,
        },
    )
    elapsed_ms = (time.perf_counter() - t0) * 1000
    assert resp.status_code == 200
    data = resp.json()
    assert data["area_analytics"]["total_matched"] > 0
    assert data["results"][0]["distance_km"] == 0.0
    assert elapsed_ms < 500  # Fast local benchmark


def test_geo_search_invalid_rent_range():
    resp = client.post(
        "/api/v1/geo/search",
        json={
            "center_lat": 12.9716,
            "center_lon": 77.5946,
            "radius_km": 10.0,
            "min_rent": 50000,
            "max_rent": 20000,
            "items": [],
        },
    )
    assert resp.status_code == 422
