# PropertySphere — Master Implementation Plan & Assessment Mapping

## 1. Architecture Summary
PropertySphere uses a modular three-service architecture:
- **Frontend (`frontend/`)**: Next.js 15 App Router, TypeScript, Tailwind CSS (Gray / Neon / Lavender theme with bubble-type buttons), TanStack Query.
- **Core API (`backend/`)**: Node.js, Express, TypeScript, Zod validation, JWT access + refresh rotation/revocation, RBAC & resource-level ownership guards, structured JSON logging, request IDs, and HMAC-SHA256 webhook verification.
- **Analytics & Geo Service (`analytics-service/`)**: Python 3, FastAPI, Pydantic v2, Haversine geospatial search, bounding-box prefiltering, occupancy/yield/arrears/valuation calculations, pytest.
- **Data Layer (`backend/sql/migrations/001_initial_schema.sql`)**: PostgreSQL schema with `btree_gist` exclusion constraint (`no_overlapping_active_leases`), partial unique index (`uq_active_application_per_tenant_listing`), immutable audit logs, and deposit ledger. Local zero-config demo mode uses atomic JSON persistence.

## 2. Design System — Gray / Neon / Lavender
- **Backgrounds**: Obsidian `#0f1117`, Slate `#171a23`, Graphite `#222634`
- **Primary Neon Accent**: `#00f5d4` (actions, live status, verified metrics)
- **Secondary Lavender Accent**: `#b49cff` (role badges, gradients, highlights)
- **Controls**: Tactile glossy bubble-type pill buttons (`.bubble-neon`, `.bubble-lavender`, `.bubble-ghost`, `.bubble-danger`).

## 3. RBAC & Data Isolation Matrix
| Capability | Admin | Owner | Broker | Prospective Tenant | Active Tenant | Facility Mgr |
|---|---|---|---|---|---|---|
| Browse public listings | Yes | Yes | Yes | Yes | Yes | Yes |
| Create properties & units | Yes | Own | No | No | No | No |
| Manage listings & inquiries | Yes | Own | Assigned | Own | Own | No |
| Approve applications & leases | Yes | Own | No | No | No | No |
| Sign sandbox lease / pay rent | Yes | View | No | Pending | Own | No |
| Maintenance work orders | Yes | Own | No | No | Own | Assigned |
| Protected documents | All | Own | Uploaded | Own | Own | Property/Maint |
| Admin center & incident lab | Yes | No | No | No | No | No |

## 4. Assessment Coverage (1–15)
- **01 Frontend**: All role portals + public search + listing details in `frontend/src/app/`.
- **02 Backend APIs**: Modular Express REST APIs in `backend/src/routes/`.
- **03 Relational DB**: PostgreSQL migration with exclusion & partial unique constraints in `backend/sql/migrations/001_initial_schema.sql`.
- **04 Authorization**: Server-side RBAC + resource ownership in `backend/src/middleware/auth.ts` & route handlers.
- **05 Python Analytics**: `analytics-service/app/analytics.py`.
- **06 FastAPI Geo Search**: `analytics-service/app/geo.py`.
- **07 Rental Lifecycle**: Inquiries → Visits → Applications → Lease Draft → Sandbox E-Sign → Rent Schedules → Renewal.
- **08 Integrations**: Sandbox e-sign (explicitly non-legally-binding), idempotent payments, HMAC-SHA256 webhooks, in-app notifications.
- **09 Docker Stack**: `docker-compose.yml`, `Dockerfile`s for all 3 services, `nginx/nginx.conf`.
- **10 Git Collaboration**: Branching strategy, PR template & migration discipline documented below.
- **11 CI/CD**: `.github/workflows/ci-cd.yml`.
- **12 Workflow Testing**: `backend/src/tests/api.test.ts` (Vitest/Supertest) & `analytics-service/tests/test_api.py` (pytest/HTTPX).
- **13 API Documentation**: `docs/openapi.yaml` & `docs/postman_collection.json`.
- **14 Deployment**: `nginx/nginx.conf` HTTPS reverse proxy, private internal Docker network, healthchecks.
- **15 Incident Simulation**: Interactive Admin Lab (`/admin`) + automated regression tests.

## 5. Known Limitations & Educational Scope
- All payments, e-signatures, notifications, and document storage operate in **sandbox mode** with **synthetic data only**.
- Docker is not installed on this local machine, so containers are validated structurally via compose/Dockerfiles rather than run locally via Docker Desktop.
- Local development uses an embedded atomic JSON store matching the PostgreSQL schema when `psql` is unavailable; production deployments run PostgreSQL 16 via `docker-compose.yml`.
