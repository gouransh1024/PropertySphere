from __future__ import annotations

from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class UnitSnapshot(BaseModel):
    id: str
    property_id: str
    status: str = Field(..., description="vacant | listed | reserved | occupied | maintenance")
    monthly_rent: float = Field(..., gt=0)
    area_sqft: int = Field(..., gt=0)


class RentScheduleItem(BaseModel):
    lease_id: str
    amount_due: float = Field(..., ge=0)
    amount_paid: float = Field(..., ge=0)
    status: str


class MaintenanceCostItem(BaseModel):
    property_id: str
    estimated_cost: float = Field(0, ge=0)
    actual_cost: Optional[float] = Field(None, ge=0)
    status: str


class PropertyValuationInput(BaseModel):
    id: str
    name: str
    city: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    estimated_value: float = Field(..., ge=0)
    monthly_rent_potential: float = Field(..., ge=0)


class PortfolioAnalyticsRequest(BaseModel):
    properties: List[PropertyValuationInput] = Field(..., min_length=1)
    units: List[UnitSnapshot] = Field(default_factory=list)
    rent_schedules: List[RentScheduleItem] = Field(default_factory=list)
    maintenance_requests: List[MaintenanceCostItem] = Field(default_factory=list)
    cap_rate_assumption: float = Field(0.055, gt=0.01, le=0.20, description="Annualized capitalization rate assumption")
    annual_operating_expense_ratio: float = Field(0.22, ge=0.0, le=0.75)


class PropertyBreakdown(BaseModel):
    property_id: str
    name: str
    city: str
    total_units: int
    occupied_units: int
    occupancy_rate_pct: float
    annual_gross_rent: float
    annual_net_operating_income: float
    gross_rental_yield_pct: float
    net_rental_yield_pct: float
    estimated_valuation: float
    implied_cap_valuation: float
    maintenance_spend: float


class PortfolioAnalyticsResponse(BaseModel):
    assumptions: dict
    total_properties: int
    total_units: int
    occupied_units: int
    occupancy_rate_pct: float
    portfolio_value: float
    implied_portfolio_valuation: float
    total_rent_billed: float
    total_rent_collected: float
    total_arrears: float
    arrears_rate_pct: float
    total_maintenance_cost: float
    avg_gross_rental_yield_pct: float
    avg_net_rental_yield_pct: float
    property_breakdown: List[PropertyBreakdown]
    processing_time_ms: float


class GeoPropertyItem(BaseModel):
    id: str
    name: str
    city: str
    property_type: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    asking_rent: float = Field(..., ge=0)
    bedrooms: int = Field(0, ge=0)
    area_sqft: int = Field(1, gt=0)
    furnished: bool = False
    pets_allowed: bool = False
    status: str = "active"


class GeoSearchRequest(BaseModel):
    center_lat: float = Field(..., ge=-90, le=90)
    center_lon: float = Field(..., ge=-180, le=180)
    radius_km: float = Field(15.0, gt=0, le=5000)
    min_rent: Optional[float] = Field(None, ge=0)
    max_rent: Optional[float] = Field(None, ge=0)
    min_bedrooms: Optional[int] = Field(None, ge=0)
    furnished: Optional[bool] = None
    property_type: Optional[str] = None
    items: List[GeoPropertyItem] = Field(default_factory=list)

    @field_validator("max_rent")
    @classmethod
    def check_rent_range(cls, v, info):
        min_r = info.data.get("min_rent")
        if v is not None and min_r is not None and v < min_r:
            raise ValueError("max_rent must be greater than or equal to min_rent")
        return v


class GeoSearchResultItem(GeoPropertyItem):
    distance_km: float
    rent_per_sqft: float
    area_band: str


class AreaAnalytics(BaseModel):
    total_matched: int
    avg_rent: float
    median_rent: float
    min_rent: float
    max_rent: float
    avg_rent_per_sqft: float
    avg_distance_km: float
    city_distribution: dict


class GeoSearchResponse(BaseModel):
    center: dict
    radius_km: float
    method: str
    results: List[GeoSearchResultItem]
    area_analytics: AreaAnalytics
    processing_time_ms: float
