from __future__ import annotations

import logging
import time
import uuid
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.analytics import calculate_portfolio_analytics
from app.geo import perform_geo_search
from app.schemas import (
    GeoSearchRequest,
    GeoSearchResponse,
    PortfolioAnalyticsRequest,
    PortfolioAnalyticsResponse,
)

logging.basicConfig(level=logging.INFO, format='{"ts":"%(asctime)s","level":"%(levelname)s","msg":"%(message)s"}')
logger = logging.getLogger("propertysphere-analytics")

app = FastAPI(
    title="PropertySphere Analytics & Geospatial Service",
    version="1.0.0",
    description=(
        "FastAPI microservice implementing Assessments 05 (Portfolio Analytics) "
        "and 06 (Geospatial Search & Area Analytics) for PropertySphere."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_request_id_and_timing(request: Request, call_next):
    request_id = request.headers.get("X-Request-Id", str(uuid.uuid4()))
    t0 = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    response.headers["X-Request-Id"] = request_id
    response.headers["X-Response-Time-Ms"] = str(elapsed_ms)
    logger.info(f"request_id={request_id} method={request.method} path={request.url.path} status={response.status_code} ms={elapsed_ms}")
    return response


@app.exception_handler(Exception)
async def safe_exception_handler(request: Request, exc: Exception):
    logger.error(f"unhandled_error path={request.url.path} error={type(exc).__name__}")
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "INTERNAL_ERROR", "message": "An unexpected analytics error occurred."}},
    )


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok", "service": "propertysphere-analytics", "version": "1.0.0"}


@app.get("/ready", tags=["Health"])
def ready():
    return {"status": "ready", "capabilities": ["portfolio_analytics", "geo_search", "area_analytics"]}


@app.post("/api/v1/analytics/portfolio", response_model=PortfolioAnalyticsResponse, tags=["Analytics"])
def portfolio_analytics(payload: PortfolioAnalyticsRequest):
    """Calculate occupancy, gross/net rental yield, arrears, maintenance cost, and implied cap valuation."""
    return calculate_portfolio_analytics(payload)


@app.post("/api/v1/geo/search", response_model=GeoSearchResponse, tags=["Geospatial"])
def geo_search(payload: GeoSearchRequest):
    """Location-aware property search with Haversine distance, filters, and area rent analytics."""
    return perform_geo_search(payload)
