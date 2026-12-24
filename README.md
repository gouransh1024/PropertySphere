# 🏙️ PropertySphere

**Property Listings, Rental Lifecycle & Facility Management Platform**  
*Orion LMS · Project 13 · Full-Stack Microservices Architecture*

![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20TypeScript-00F5D4?style=for-the-badge&logo=nextdotjs&logoColor=black)
![Express](https://img.shields.io/badge/Core%20API-Node.js%20%7C%20Express-B49CFF?style=for-the-badge&logo=express&logoColor=black)
![FastAPI](https://img.shields.io/badge/Analytics-Python%20%7C%20FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2016-336791?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/DevOps-Docker%20%7C%20GitHub%20Actions-2496ED?style=for-the-badge&logo=docker&logoColor=white)

PropertySphere is a modern, role-isolated real estate platform designed for **administrators, property owners, brokers, prospective tenants, active tenants, and facility managers**. It unifies property discovery, geospatial search, inquiries, site visits, rental applications, non-overlapping leases, sandbox e-signatures, idempotent rent payments, deposit escrow ledgers, protected documents, facility maintenance workflows, and portfolio analytics inside a sleek **Gray / Neon / Lavender** interface featuring tactile bubble-style controls.

---

## 📘 Architecture & Workflow PDFs

| Document | Contents |
|---|---|
| **[ARCHITECTURE_AND_DESIGN.pdf](docs/ARCHITECTURE_AND_DESIGN.pdf)** | System architecture diagram, Gray / Neon / Lavender design system, 6-role RBAC matrix, PostgreSQL schema & integrity constraints |
| **[WORKFLOWS_AND_ASSESSMENT_GUIDE.pdf](docs/WORKFLOWS_AND_ASSESSMENT_GUIDE.pdf)** | End-to-end rental lifecycle state machine, payment idempotency & HMAC webhook flow, incident simulation playbook, and 15-assessment traceability matrix |

Regenerate both PDFs at any time:
```bash
python scripts/generate_pdfs.py
```

---

## 🧱 Architecture & Service Boundaries

```text
Next.js 15 App Router (Frontend :3000)
        │  JWT Bearer + TanStack Query
        ▼
Node.js / Express REST API (Core API :4000)
        ├── Auth, RBAC, Ownership & Lease Guards
        ├── Properties, Units, Listings, Inquiries, Visits
        ├── Applications, Leases, Rent, Deposits, Payments
        ├── Maintenance, Protected Documents, Audit Logs
        ├── Resilient Proxy ──▶ FastAPI Analytics & Geo Service (:8000)
        ├── PostgreSQL 16 (System of Record — GiST No-Overlap Constraint)
        └── Redis 7 (Caching & Async Jobs via Docker Compose)
```

---

## 🔐 Role-Based Access Control (RBAC)

Server-side JWT authentication, refresh-token rotation/revocation, and resource-level authorization ensure every user can access **only their own role and resources**:

| Role | Demo Email | Password | Portal | Access Scope |
|---|---|---|---|---|
| **Administrator** | `admin@propertysphere.io` | `Admin@1234` | `/admin` | Full system access, user directory, audit logs, Incident Simulator |
| **Property Owner** | `owner@propertysphere.io` | `Owner@1234` | `/owner` | Own properties, units, application approvals, leases, FastAPI analytics |
| **Broker** | `broker@propertysphere.io` | `Broker@1234` | `/broker` | Assigned listings, inquiry CRM pipeline, site visits |
| **Active Tenant** | `tenant@propertysphere.io` | `Tenant@1234` | `/tenant` | Active lease, rent schedule, idempotent payments, deposits, maintenance |
| **Prospective Tenant** | `prospect@propertysphere.io` | `Tenant@1234` | `/tenant` | Public search, inquiries, site visits, applications |
| **Facility Manager** | `facility@propertysphere.io` | `Facility@1234` | `/facility` | Assigned maintenance work orders, statuses & repair cost logging |

---

## 🛡️ Key Domain & Security Guarantees

- **No Overlapping Active Leases** — Enforced by both PostgreSQL `EXCLUDE USING gist` (`no_overlapping_active_leases`) in `backend/sql/migrations/001_initial_schema.sql` and server-side overlap checks (`HTTP 409 OVERLAPPING_LEASE`).
- **No Duplicate Active Applications** — Enforced by a partial unique index (`uq_active_application_per_tenant_listing`) and API guard (`HTTP 409 DUPLICATE_APPLICATION`).
- **Idempotent Sandbox Payments** — Unique `idempotencyKey` prevents double billing on retries (`idempotentReplay: true`).
- **HMAC-SHA256 Webhook Verification** — Tampered payment webhook payloads are rejected with `HTTP 401`.
- **Protected Document Vault** — Every download checks ownership, lease membership, or role and audits denials (`HTTP 403`).
- **Sandbox Safety** — All e-signatures, payments, notifications, and storage adapters run in **sandbox mode with synthetic data only**. E-signatures are **not legally binding**.

---

## 📁 Project Structure

```text
PropertySphere/
├── frontend/                  # Next.js 15 App Router, TypeScript, Tailwind CSS
│   └── src/app/               # Explore, Listings/[id], Login, Register, Dashboard,
│                              # Owner, Broker, Tenant, Facility, Leases, Maintenance,
│                              # Documents & Admin Incident Lab
├── backend/                   # Node.js, Express, TypeScript REST API
│   ├── sql/migrations/        # PostgreSQL 16 schema with GiST & partial unique indexes
│   └── src/                   # Modular routes, RBAC middleware, seed store & Vitest tests
├── analytics-service/         # Python 3, FastAPI, Pydantic v2 & pytest
│   └── app/                   # Portfolio analytics & Haversine geospatial search
├── docs/                      # Two PDFs, OpenAPI 3.1, Postman v2.1, Master Plan
├── nginx/                     # Production HTTPS TLS reverse proxy configuration
├── scripts/generate_pdfs.py   # ReportLab PDF handbook generator
├── .github/workflows/ci-cd.yml# GitHub Actions CI/CD pipeline
├── docker-compose.yml         # Full multi-container stack (web, api, analytics, postgres, redis)
└── .env.example               # Safe placeholder environment variables
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Node.js** `20+` (tested on `v22.12.0`)
- **Python** `3.11+` (tested on `3.13.1`)
- *(Optional)* **Docker Desktop** for running the full PostgreSQL + Redis containerized stack

### 1. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
pip install -r analytics-service/requirements.txt
```

### 2. Run All Three Services
```bash
# Terminal 1 — FastAPI Analytics & Geospatial Service (http://localhost:8000/docs)
python -m uvicorn app.main:app --app-dir analytics-service --host 127.0.0.1 --port 8000

# Terminal 2 — Express Backend REST API (http://localhost:4000/health)
npm --prefix backend run dev

# Terminal 3 — Next.js Frontend (http://localhost:3000)
npm --prefix frontend run dev
```

### 3. Run with Docker Compose (Optional)
```bash
cp .env.example .env
docker compose up --build
```

---

## 🧪 Automated Testing & Verification

```bash
# Backend API, RBAC, Lifecycle & Incident Guards (Vitest + Supertest)
npm --prefix backend run build && npm --prefix backend test

# FastAPI Portfolio Analytics & Geospatial Benchmark (pytest + HTTPX)
cd analytics-service && python -m pytest -v

# Frontend Production Build & Type Check
npm --prefix frontend run build
```

**Latest Verified Results:**
- FastAPI `pytest`: **5/5 passed**
- Express Backend `tsc` + Vitest/Supertest: **Build clean, 9/9 passed**
- Next.js Frontend `next build`: **15/15 routes compiled cleanly**

---

## 📖 API Documentation & Collections

- **OpenAPI 3.1 Spec**: [`docs/openapi.yaml`](docs/openapi.yaml)
- **Postman v2.1 Collection**: [`docs/postman_collection.json`](docs/postman_collection.json)
- **FastAPI Interactive Swagger UI**: `http://localhost:8000/docs`
- **Master Plan & 15 Assessments**: [`docs/MASTER_IMPLEMENTATION_PLAN.md`](docs/MASTER_IMPLEMENTATION_PLAN.md)

---

## ⚠️ Known Limitations & Disclaimer

This repository is an educational engineering assessment built with **synthetic data and sandbox integrations**. Local development uses an atomic JSON persistence store matching the PostgreSQL schema when `psql` is unavailable; production deployments should use PostgreSQL 16 and Redis via `docker-compose.yml` with real TLS certificates and managed secrets. Do **not** submit real payment credentials, legal documents, or personal data.
