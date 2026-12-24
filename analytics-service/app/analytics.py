from __future__ import annotations

import time
from collections import defaultdict
from app.schemas import (
    PortfolioAnalyticsRequest,
    PortfolioAnalyticsResponse,
    PropertyBreakdown,
)


def calculate_portfolio_analytics(req: PortfolioAnalyticsRequest) -> PortfolioAnalyticsResponse:
    """
    Computes portfolio and per-property KPIs using transparent financial assumptions:
    - Occupancy Rate = occupied_units / total_units * 100
    - Gross Rental Yield = annual_gross_rent / estimated_value * 100
    - Net Operating Income (NOI) = annual_gross_rent * (1 - op_ex_ratio) - maintenance_spend
    - Implied Cap Valuation = max(NOI, 0) / cap_rate_assumption
    - Arrears = sum(max(amount_due - amount_paid, 0)) for due/partial/overdue items
    """
    t0 = time.perf_counter()

    units_by_prop = defaultdict(list)
    for u in req.units:
        units_by_prop[u.property_id].append(u)

    maint_by_prop = defaultdict(float)
    total_maint = 0.0
    for m in req.maintenance_requests:
        cost = float(m.actual_cost if m.actual_cost is not None else m.estimated_cost)
        maint_by_prop[m.property_id] += cost
        total_maint += cost

    total_billed = 0.0
    total_collected = 0.0
    total_arrears = 0.0
    for r in req.rent_schedules:
        if r.status in ("waived",):
            continue
        total_billed += r.amount_due
        total_collected += min(r.amount_paid, r.amount_due)
        if r.status in ("overdue", "partial", "due"):
            total_arrears += max(r.amount_due - r.amount_paid, 0.0)

    breakdown = []
    total_units = 0
    total_occupied = 0
    portfolio_val = 0.0
    implied_portfolio_val = 0.0
    gross_yields = []
    net_yields = []

    for prop in req.properties:
        p_units = units_by_prop[prop.id]
        n_units = len(p_units)
        n_occ = sum(1 for u in p_units if u.status == "occupied")
        occ_rate = (n_occ / n_units * 100.0) if n_units > 0 else 0.0

        annual_gross = (
            sum(u.monthly_rent for u in p_units if u.status == "occupied") * 12.0
            if n_units > 0
            else prop.monthly_rent_potential * 12.0
        )
        m_spend = maint_by_prop[prop.id]
        annual_noi = annual_gross * (1.0 - req.annual_operating_expense_ratio) - m_spend
        gross_yield = (annual_gross / prop.estimated_value * 100.0) if prop.estimated_value > 0 else 0.0
        net_yield = (annual_noi / prop.estimated_value * 100.0) if prop.estimated_value > 0 else 0.0
        implied_val = max(annual_noi, 0.0) / req.cap_rate_assumption

        total_units += n_units
        total_occupied += n_occ
        portfolio_val += prop.estimated_value
        implied_portfolio_val += implied_val
        if prop.estimated_value > 0:
            gross_yields.append(gross_yield)
            net_yields.append(net_yield)

        breakdown.append(
            PropertyBreakdown(
                property_id=prop.id,
                name=prop.name,
                city=prop.city,
                total_units=n_units,
                occupied_units=n_occ,
                occupancy_rate_pct=round(occ_rate, 2),
                annual_gross_rent=round(annual_gross, 2),
                annual_net_operating_income=round(annual_noi, 2),
                gross_rental_yield_pct=round(gross_yield, 2),
                net_rental_yield_pct=round(net_yield, 2),
                estimated_valuation=round(prop.estimated_value, 2),
                implied_cap_valuation=round(implied_val, 2),
                maintenance_spend=round(m_spend, 2),
            )
        )

    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    return PortfolioAnalyticsResponse(
        assumptions={
            "cap_rate_assumption": req.cap_rate_assumption,
            "annual_operating_expense_ratio": req.annual_operating_expense_ratio,
            "currency": "INR",
            "valuation_method": "Direct Capitalization (NOI / Cap Rate)",
        },
        total_properties=len(req.properties),
        total_units=total_units,
        occupied_units=total_occupied,
        occupancy_rate_pct=round((total_occupied / total_units * 100.0) if total_units > 0 else 0.0, 2),
        portfolio_value=round(portfolio_val, 2),
        implied_portfolio_valuation=round(implied_portfolio_val, 2),
        total_rent_billed=round(total_billed, 2),
        total_rent_collected=round(total_collected, 2),
        total_arrears=round(total_arrears, 2),
        arrears_rate_pct=round((total_arrears / total_billed * 100.0) if total_billed > 0 else 0.0, 2),
        total_maintenance_cost=round(total_maint, 2),
        avg_gross_rental_yield_pct=round(sum(gross_yields) / len(gross_yields), 2) if gross_yields else 0.0,
        avg_net_rental_yield_pct=round(sum(net_yields) / len(net_yields), 2) if net_yields else 0.0,
        property_breakdown=breakdown,
        processing_time_ms=round(elapsed_ms, 3),
    )
