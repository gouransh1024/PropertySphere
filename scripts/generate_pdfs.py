from __future__ import annotations

import os
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.graphics.shapes import Drawing, Line, Polygon, Rect, String, Circle

OUT_DIR = Path(__file__).resolve().parent.parent / "docs"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Brand Palette: Gray / Neon / Lavender
C_OBSIDIAN = colors.HexColor("#0F1117")
C_SLATE = colors.HexColor("#1B1F2E")
C_GRAPHITE = colors.HexColor("#2A3045")
C_BORDER = colors.HexColor("#3D4563")
C_LIGHT_BG = colors.HexColor("#F4F3FA")
C_GRAY_TEXT = colors.HexColor("#4B5563")
C_DARK_TEXT = colors.HexColor("#111827")
C_NEON = colors.HexColor("#00F5D4")
C_NEON_DARK = colors.HexColor("#009E88")
C_LAVENDER = colors.HexColor("#A78BFA")
C_LAVENDER_SOFT = colors.HexColor("#EDE9FE")
C_LAVENDER_DEEP = colors.HexColor("#6D28D9")


def build_styles():
    base = getSampleStyleSheet()
    return {
        "kicker": ParagraphStyle(
            "kicker", parent=base["Normal"], fontSize=9, leading=12,
            textColor=C_NEON_DARK, fontName="Helvetica-Bold", spaceAfter=6
        ),
        "title": ParagraphStyle(
            "title", parent=base["Title"], fontSize=24, leading=30,
            textColor=colors.white, fontName="Helvetica-Bold", alignment=0, spaceAfter=8
        ),
        "subtitle": ParagraphStyle(
            "subtitle", parent=base["Normal"], fontSize=11, leading=16,
            textColor=colors.HexColor("#D8CCF8"), spaceAfter=12
        ),
        "h1": ParagraphStyle(
            "h1", parent=base["Heading1"], fontSize=15, leading=20,
            textColor=C_OBSIDIAN, fontName="Helvetica-Bold", spaceBefore=14, spaceAfter=6
        ),
        "h2": ParagraphStyle(
            "h2", parent=base["Heading2"], fontSize=11.5, leading=15,
            textColor=C_LAVENDER_DEEP, fontName="Helvetica-Bold", spaceBefore=10, spaceAfter=4
        ),
        "body": ParagraphStyle(
            "body", parent=base["Normal"], fontSize=9.2, leading=13.5,
            textColor=C_GRAY_TEXT, spaceAfter=6
        ),
        "cell": ParagraphStyle(
            "cell", parent=base["Normal"], fontSize=8.0, leading=10.5,
            textColor=C_DARK_TEXT
        ),
        "cell_hdr": ParagraphStyle(
            "cell_hdr", parent=base["Normal"], fontSize=8.0, leading=10.5,
            textColor=colors.white, fontName="Helvetica-Bold"
        ),
    }


def draw_page_chrome(canvas, doc):
    w, h = A4
    canvas.saveState()
    # Top accent ribbon
    canvas.setFillColor(C_OBSIDIAN)
    canvas.rect(0, h - 18 * mm, w, 18 * mm, fill=1, stroke=0)
    canvas.setFillColor(C_NEON)
    canvas.rect(0, h - 19 * mm, w * 0.55, 1.2 * mm, fill=1, stroke=0)
    canvas.setFillColor(C_LAVENDER)
    canvas.rect(w * 0.55, h - 19 * mm, w * 0.45, 1.2 * mm, fill=1, stroke=0)

    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 8.5)
    canvas.drawString(16 * mm, h - 11.5 * mm, "PROPERTYSPHERE  •  ORION LMS PROJECT 13")
    canvas.setFillColor(C_NEON)
    canvas.setFont("Helvetica", 8)
    canvas.drawRightString(w - 16 * mm, h - 11.5 * mm, f"Page {doc.page}")

    # Footer
    canvas.setStrokeColor(C_LAVENDER)
    canvas.setLineWidth(0.5)
    canvas.line(16 * mm, 13 * mm, w - 16 * mm, 13 * mm)
    canvas.setFillColor(C_GRAY_TEXT)
    canvas.setFont("Helvetica", 7.5)
    canvas.drawString(16 * mm, 8.5 * mm, "Synthetic Sandbox Environment • Gray / Neon / Lavender Design System")
    canvas.drawRightString(w - 16 * mm, 8.5 * mm, "PropertySphere Engineering Handbook v1.0")
    canvas.restoreState()


def hero_banner(title: str, subtitle: str, badge: str) -> Table:
    styles = build_styles()
    content = [
        Paragraph(f"<font color='#00F5D4'><b>{badge}</b></font>", styles["subtitle"]),
        Paragraph(title, styles["title"]),
        Paragraph(subtitle, styles["subtitle"]),
    ]
    tbl = Table([[content]], colWidths=[176 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), C_OBSIDIAN),
        ("BOX", (0, 0), (-1, -1), 1.2, C_LAVENDER),
        ("LEFTPADDING", (0, 0), (-1, -1), 18),
        ("RIGHTPADDING", (0, 0), (-1, -1), 18),
        ("TOPPADDING", (0, 0), (-1, -1), 18),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 18),
        ("ROUNDEDCORNERS", [10, 10, 10, 10]),
    ]))
    return tbl


def make_architecture_diagram() -> Drawing:
    d = Drawing(500, 195)
    # Background panel
    d.add(Rect(0, 0, 500, 195, rx=10, ry=10, fillColor=C_OBSIDIAN, strokeColor=C_LAVENDER, strokeWidth=1))

    def box(x, y, w, h, title, sub, stroke_col, title_col=colors.white):
        d.add(Rect(x, y, w, h, rx=8, ry=8, fillColor=C_SLATE, strokeColor=stroke_col, strokeWidth=1.4))
        d.add(String(x + w / 2, y + h - 18, title, fontName="Helvetica-Bold", fontSize=8.5, fillColor=title_col, textAnchor="middle"))
        d.add(String(x + w / 2, y + h - 32, sub, fontName="Helvetica", fontSize=6.8, fillColor=colors.HexColor("#CBD5E1"), textAnchor="middle"))

    def arrow(x1, y1, x2, y2, col=C_NEON):
        d.add(Line(x1, y1, x2, y2, strokeColor=col, strokeWidth=1.3))
        if x2 > x1:
            d.add(Polygon([x2, y2, x2 - 5, y2 + 3, x2 - 5, y2 - 3], fillColor=col, strokeColor=col))
        elif y2 < y1:
            d.add(Polygon([x2, y2, x2 - 3, y2 + 5, x2 + 3, y2 + 5], fillColor=col, strokeColor=col))

    d.add(String(250, 177, "THREE-TIER MODULAR ARCHITECTURE & SERVICE BOUNDARIES", fontName="Helvetica-Bold", fontSize=8.5, fillColor=C_NEON, textAnchor="middle"))

    box(20, 105, 115, 52, "Next.js 15 UI", "App Router + Tailwind\n6 RBAC Role Portals", C_LAVENDER, C_LAVENDER)
    box(185, 105, 130, 52, "Express REST API", "Node.js + TS + JWT\nRBAC & Domain Guards", C_NEON, C_NEON)
    box(365, 105, 115, 52, "FastAPI Service", "Python 3 + Pydantic\nAnalytics & Geo Search", C_LAVENDER, C_LAVENDER)

    box(65, 22, 125, 50, "PostgreSQL 16", "System of Record\nGiST No-Overlap Lease", C_NEON, colors.white)
    box(225, 22, 110, 50, "Redis 7 Cache", "Sessions, Rate Limit\n& Async Job Queue", C_LAVENDER, colors.white)
    box(365, 22, 115, 50, "Sandbox Adapters", "E-Sign (Non-Binding)\nIdempotent Pay + Docs", colors.HexColor("#94A3B8"), colors.white)

    arrow(135, 131, 185, 131, C_NEON)
    arrow(315, 131, 365, 131, C_LAVENDER)
    arrow(225, 105, 145, 72, C_NEON)
    arrow(255, 105, 275, 72, C_LAVENDER)
    arrow(295, 105, 410, 72, colors.HexColor("#94A3B8"))

    return d


def make_palette_diagram() -> Drawing:
    d = Drawing(500, 92)
    swatches = [
        (10, "#0F1117", "Obsidian Gray", "Primary Canvas"),
        (108, "#222634", "Graphite Slate", "Cards & Panels"),
        (206, "#94A3B8", "Silver Gray", "Secondary Text"),
        (304, "#00F5D4", "Electric Neon", "CTAs & Live Status"),
        (402, "#B49CFF", "Soft Lavender", "Roles & Gradients"),
    ]
    for x, hex_c, name, role in swatches:
        d.add(Rect(x, 26, 86, 56, rx=10, ry=10, fillColor=colors.HexColor(hex_c), strokeColor=C_BORDER, strokeWidth=0.8))
        d.add(String(x + 43, 14, name, fontName="Helvetica-Bold", fontSize=7.2, fillColor=C_OBSIDIAN, textAnchor="middle"))
        d.add(String(x + 43, 4, f"{hex_c} • {role}", fontName="Helvetica", fontSize=5.8, fillColor=C_GRAY_TEXT, textAnchor="middle"))
    return d


def make_lifecycle_diagram() -> Drawing:
    d = Drawing(500, 128)
    d.add(Rect(0, 0, 500, 128, rx=10, ry=10, fillColor=C_OBSIDIAN, strokeColor=C_NEON, strokeWidth=1))
    d.add(String(250, 110, "RENTAL LIFECYCLE STATE MACHINE  (INQUIRY  →  ACTIVE LEASE  →  RENEWAL)", fontName="Helvetica-Bold", fontSize=8, fillColor=C_LAVENDER, textAnchor="middle"))

    steps = [
        (16, "1. Listing", "Active & Searchable", C_LAVENDER),
        (112, "2. Inquiry", "Broker Assigned", C_NEON),
        (208, "3. Visit", "Scheduled / Done", C_LAVENDER),
        (304, "4. Application", "Unique Guard (409)", C_NEON),
        (400, "5. Lease Active", "No-Overlap + E-Sign", C_NEON),
    ]
    for i, (x, title, sub, col) in enumerate(steps):
        d.add(Rect(x, 42, 84, 52, rx=12, ry=12, fillColor=C_SLATE, strokeColor=col, strokeWidth=1.3))
        d.add(String(x + 42, 72, title, fontName="Helvetica-Bold", fontSize=7.8, fillColor=col, textAnchor="middle"))
        d.add(String(x + 42, 56, sub, fontName="Helvetica", fontSize=6.2, fillColor=colors.HexColor("#CBD5E1"), textAnchor="middle"))
        if i < len(steps) - 1:
            d.add(Line(x + 84, 68, x + 96, 68, strokeColor=C_NEON, strokeWidth=1.2))
            d.add(Polygon([x + 96, 68, x + 91, 71, x + 91, 65], fillColor=C_NEON, strokeColor=C_NEON))

    d.add(String(250, 18, "Post-Activation Loop: Monthly Rent Schedules  →  Idempotent Sandbox Payments  →  Deposit Ledger  →  Maintenance SLAs  →  Renewal", fontName="Helvetica", fontSize=6.8, fillColor=colors.HexColor("#94A3B8"), textAnchor="middle"))
    return d


def styled_table(headers, rows, col_widths):
    styles = build_styles()
    data = [[Paragraph(h, styles["cell_hdr"]) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), styles["cell"]) for c in row])
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), C_OBSIDIAN),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, C_LIGHT_BG]),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("LINEBELOW", (0, 0), (-1, 0), 1.4, C_NEON),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def build_pdf_1():
    styles = build_styles()
    out = OUT_DIR / "ARCHITECTURE_AND_DESIGN.pdf"
    doc = SimpleDocTemplate(str(out), pagesize=A4, leftMargin=17 * mm, rightMargin=17 * mm, topMargin=26 * mm, bottomMargin=20 * mm)
    story = [
        hero_banner(
            "System Architecture & Design System",
            "PropertySphere: Property Listings, Rental Lifecycle, RBAC Security & Facility Management Platform.",
            "DOCUMENT 01  •  ARCHITECTURE, DATABASE & UI/UX",
        ),
        Spacer(1, 14),
        Paragraph("1. High-Level Modular Architecture", styles["h1"]),
        Paragraph(
            "PropertySphere separates responsibilities across three independent services so business rules, geospatial/financial analytics, "
            "and user interfaces scale cleanly without duplicating authoritative data. Express enforces authentication, RBAC, and domain "
            "invariants server-side; FastAPI executes portfolio analytics and Haversine geospatial queries; PostgreSQL serves as the system of record.",
            styles["body"],
        ),
        Spacer(1, 6),
        make_architecture_diagram(),
        Spacer(1, 12),
        Paragraph("2. Gray, Neon & Lavender Design System", styles["h1"]),
        Paragraph(
            "The interface blends obsidian and slate grays for low eye fatigue with electric neon (#00F5D4) for primary calls-to-action "
            "and live telemetry, paired with soft lavender (#B49CFF) for role badges, borders, and subtle glassmorphism gradients. "
            "All interactive controls use smooth, full-pill glossy bubble buttons with spring hover feedback.",
            styles["body"],
        ),
        Spacer(1, 6),
        make_palette_diagram(),
        PageBreak(),
        Paragraph("3. Role-Based Access Control (RBAC) & Resource Isolation Matrix", styles["h1"]),
        Paragraph(
            "Every sensitive REST endpoint verifies JWT authenticity, role membership, and resource-level ownership/lease relationships. "
            "Unauthorized cross-user requests return HTTP 403 FORBIDDEN and generate an immutable audit log entry.",
            styles["body"],
        ),
        styled_table(
            ["Module / Resource", "Admin", "Owner", "Broker", "Prospect", "Active Tenant", "Facility Mgr"],
            [
                ["Public Listing Search", "Full", "Full", "Full", "Full", "Full", "Full"],
                ["Properties & Units", "All CRUD", "Own Only", "Assigned View", "Denied (403)", "Denied (403)", "Assigned View"],
                ["Inquiries & Site Visits", "All", "Own Props", "Assigned", "Own Only", "Own Only", "Denied"],
                ["Rental Applications", "All", "Approve Own", "Assigned View", "Own Submit", "Own View", "Denied"],
                ["Leases & E-Sign", "All", "Own Create/Renew", "Assigned View", "Sign Pending", "Own Lease", "Assigned View"],
                ["Rent & Payments", "All", "Own Ledger", "Denied", "Denied", "Own Pay (Idemp.)", "Denied"],
                ["Maintenance Tickets", "All", "Own Props", "Denied", "Denied", "Own Unit", "Assigned Ops"],
                ["Protected Documents", "All", "Own Props", "Uploaded", "Own Only", "Own Only", "Prop / Maint"],
                ["Audit Log & Incident Lab", "Full Access", "Denied (403)", "Denied (403)", "Denied (403)", "Denied (403)", "Denied (403)"],
            ],
            [38 * mm, 20 * mm, 24 * mm, 23 * mm, 23 * mm, 25 * mm, 23 * mm],
        ),
        Spacer(1, 14),
        Paragraph("4. PostgreSQL Relational Schema & Integrity Constraints", styles["h1"]),
        Paragraph(
            "Key database invariants defined in backend/sql/migrations/001_initial_schema.sql prevent race conditions and invalid states "
            "even under concurrent traffic:",
            styles["body"],
        ),
        styled_table(
            ["Constraint / Index", "Table", "Purpose & Guarantee"],
            [
                ["no_overlapping_active_leases", "leases", "GiST EXCLUDE constraint on (unit_id, daterange(start_date, end_date, '[]')) preventing overlapping active/pending leases."],
                ["uq_active_application_per_tenant_listing", "applications", "Partial UNIQUE index blocking duplicate submitted/under_review/approved applications per tenant & listing."],
                ["idempotency_key UNIQUE", "payments", "Guarantees safe payment retries without double-charging tenants."],
                ["refresh_tokens.token_hash UNIQUE", "refresh_tokens", "Supports rotation and immediate revocation of refresh tokens."],
                ["idx_properties_geo", "properties", "Composite (latitude, longitude) index supporting bounding-box geospatial pre-filtering."],
                ["audit_logs (append-only)", "audit_logs", "Immutable JSONB trail of logins, lease activations, overlap blocks, and RBAC denials."],
            ],
            [52 * mm, 28 * mm, 96 * mm],
        ),
        Spacer(1, 10),
        Paragraph("5. Service Ownership & Resilience Notes", styles["h2"]),
        Paragraph(
            "When the FastAPI service is reachable, the Express API proxies owner/admin portfolio analytics to "
            "POST /api/v1/analytics/portfolio with an X-Request-Id header and 3.5s AbortController timeout. "
            "If FastAPI is temporarily unavailable, Express computes a consistent fallback summary so the portal never crashes.",
            styles["body"],
        ),
    ]
    doc.build(story, onFirstPage=draw_page_chrome, onLaterPages=draw_page_chrome)
    print(f"Generated {out}")


def build_pdf_2():
    styles = build_styles()
    out = OUT_DIR / "WORKFLOWS_AND_ASSESSMENT_GUIDE.pdf"
    doc = SimpleDocTemplate(str(out), pagesize=A4, leftMargin=17 * mm, rightMargin=17 * mm, topMargin=26 * mm, bottomMargin=20 * mm)
    story = [
        hero_banner(
            "Workflows, Security & 15-Assessment Guide",
            "End-to-end rental lifecycle flows, webhook/idempotency guarantees, CI/CD, deployment & incident simulation playbooks.",
            "DOCUMENT 02  •  WORKFLOWS, DEVOPS & ASSESSMENTS",
        ),
        Spacer(1, 14),
        Paragraph("1. End-to-End Rental Lifecycle Workflow", styles["h1"]),
        Paragraph(
            "A reservation or application is never treated as a confirmed tenancy until owner approval and lease signature complete. "
            "In this educational sandbox environment, e-signatures are explicitly marked non-legally-binding.",
            styles["body"],
        ),
        Spacer(1, 6),
        make_lifecycle_diagram(),
        Spacer(1, 12),
        Paragraph("2. Payment Idempotency & Webhook Verification Flow", styles["h1"]),
        styled_table(
            ["Step", "Actor / Service", "Control Enforced", "Failure / Retry Behavior"],
            [
                ["1", "Tenant Portal", "Client generates unique idempotencyKey per due rent schedule.", "Safe to retry on timeout or double-click."],
                ["2", "Express /payments", "Looks up existing payment by idempotencyKey before charging.", "Replay returns HTTP 200 (idempotentReplay=true) — zero double charge."],
                ["3", "Sandbox Gateway", "Sends webhook signed with HMAC-SHA256 (x-sandbox-signature).", "Tampered or missing signature rejected with HTTP 401."],
                ["4", "Rent & Audit Store", "Marks schedule paid/partial and writes immutable audit log.", "Owner receives instant in-app notification."],
            ],
            [14 * mm, 36 * mm, 66 * mm, 60 * mm],
        ),
        Spacer(1, 12),
        Paragraph("3. Incident Simulation Playbook (Assessment 15)", styles["h1"]),
        styled_table(
            ["Scenario", "Risk", "Automated Defense", "Verification Path"],
            [
                ["Overlapping Active Lease", "Two tenants leased same unit concurrently.", "PostgreSQL GiST exclusion constraint + server-side datesOverlap() guard.", "POST /api/v1/leases returns HTTP 409 OVERLAPPING_LEASE."],
                ["Duplicate Application", "Double processing of same applicant.", "Partial unique index + API guard.", "POST /api/v1/applications returns HTTP 409 DUPLICATE_APPLICATION."],
                ["Payment Replay / Mismatch", "Double billing on flaky network.", "Unique idempotencyKey + HMAC-SHA256 verification.", "Admin Incident Lab + Vitest regression suite."],
                ["Document Exposure", "Cross-tenant or cross-owner leak.", "Server-side ownership/lease check + audit logging.", "GET /documents/:id/download returns HTTP 403 FORBIDDEN."],
            ],
            [36 * mm, 38 * mm, 56 * mm, 46 * mm],
        ),
        PageBreak(),
        Paragraph("4. Complete 15 Mandatory Assessments Traceability Matrix", styles["h1"]),
        styled_table(
            ["#", "Assessment", "Key Delivered Artifact(s)", "Status"],
            [
                ["01", "Property Frontend", "Next.js 15 App Router portals (Explore, Owner, Broker, Tenant, Facility, Admin, Leases, Docs, Maintenance).", "Complete"],
                ["02", "Property Backend APIs", "Modular Express REST APIs covering all 13 core modules under /api/v1.", "Complete"],
                ["03", "Relational Database", "PostgreSQL 16 schema migration with GiST & partial unique constraints (001_initial_schema.sql).", "Complete"],
                ["04", "Property Authorization", "JWT + refresh revocation, 6-role RBAC & ownership/lease checks on sensitive routes.", "Complete"],
                ["05", "Python Analytics", "FastAPI occupancy, yield, arrears, maintenance cost & cap valuation engine.", "Complete"],
                ["06", "FastAPI Geo Search", "Bounding-box prefilter + Haversine great-circle search & area analytics.", "Complete"],
                ["07", "Rental Lifecycle Engine", "Inquiry → Visit → Application → Approval → Lease Draft → Sandbox E-Sign → Rent → Renewal.", "Complete"],
                ["08", "Property Integrations", "Sandbox e-sign (non-binding), idempotent payments, HMAC webhooks, notifications.", "Complete"],
                ["09", "Docker Property Stack", "docker-compose.yml, multi-stage Dockerfiles (web/api/analytics), Postgres, Redis & Nginx.", "Complete"],
                ["10", "Git Collaboration", "Branching model, migration governance & documentation in docs/MASTER_IMPLEMENTATION_PLAN.md.", "Complete"],
                ["11", "Property CI/CD", ".github/workflows/ci-cd.yml automating build, pytest, vitest & docker compose build.", "Complete"],
                ["12", "Workflow Testing", "Vitest + Supertest (API/RBAC/Invariants) and pytest + HTTPX (analytics/geo benchmark).", "Complete"],
                ["13", "API Documentation", "docs/openapi.yaml (OpenAPI 3.1) & docs/postman_collection.json (Postman v2.1).", "Complete"],
                ["14", "Property Deployment", "nginx/nginx.conf TLS 1.2/1.3 reverse proxy, private internal network, healthchecks & .env.example.", "Complete"],
                ["15", "Incident Simulation", "Interactive Admin Incident Lab (/admin) + POST /admin/incidents/simulate + regression tests.", "Complete"],
            ],
            [10 * mm, 42 * mm, 106 * mm, 18 * mm],
        ),
        Spacer(1, 12),
        Paragraph("5. Demo Credentials & Quick Verification Commands", styles["h1"]),
        styled_table(
            ["Role", "Email", "Password", "Primary Portal"],
            [
                ["Administrator", "admin@propertysphere.io", "Admin@1234", "/admin"],
                ["Property Owner", "owner@propertysphere.io", "Owner@1234", "/owner"],
                ["Broker", "broker@propertysphere.io", "Broker@1234", "/broker"],
                ["Active Tenant", "tenant@propertysphere.io", "Tenant@1234", "/tenant"],
                ["Prospective Tenant", "prospect@propertysphere.io", "Tenant@1234", "/tenant"],
                ["Facility Manager", "facility@propertysphere.io", "Facility@1234", "/facility"],
            ],
            [38 * mm, 64 * mm, 36 * mm, 38 * mm],
        ),
        Spacer(1, 10),
        Paragraph(
            "<b>Run Tests:</b>  <font face='Courier'>npm --prefix backend test</font>   |   "
            "<font face='Courier'>python -m pytest analytics-service/tests -v</font>   |   "
            "<font face='Courier'>npm --prefix frontend run build</font>",
            styles["body"],
        ),
        Paragraph(
            "<b>Safety Notice:</b> All payments, e-signatures, storage keys, and user accounts are synthetic sandbox artifacts "
            "intended strictly for educational engineering evaluation. Do not use real credentials or personal data.",
            styles["body"],
        ),
    ]
    doc.build(story, onFirstPage=draw_page_chrome, onLaterPages=draw_page_chrome)
    print(f"Generated {out}")


if __name__ == "__main__":
    build_pdf_1()
    build_pdf_2()
