# PharmaSync — Offline-First Inventory and Point of Sale for Pharmacy Chains

**Course**: CSE 444 — Software Architecture and Design Patterns  
**Tagline**: *Connected Pharmacy Management. Even When Offline.*

## Architecture Overview
PharmaSync is a distributed, offline-first pharmacy chain platform with two Spring Boot 4.x application types:
1. **Head Office (`head-office/`)**: Central catalogue, regional pricing, batch recalls, stock transfers, reorder recommendations, deterministic conflict resolution, and consolidated dashboards backed by **PostgreSQL**.
2. **Branch POS (`branch-pos/`)**: Independent branch counter nodes (3 instances: `BR-001`, `BR-002`, `BR-003`) backed by **embedded file-based H2** databases, local FEFO checkout, prescription enforcement, durable synchronization outbox, and exponential retry backoff.
3. **Shared Domain (`shared-domain/`)**: Shared operation envelopes, packaging composite (`Box -> Strip -> Tablet`), FEFO picking strategy, batch/transfer state machines, and prescription validation rules.
4. **React + TypeScript SPA (`src/`)**: MVVM-structured Head Office Portal (16 pages), Branch POS Portal (15 pages), and Academic QA Matrix.

## Local Execution in VS Code / Docker Compose (Full Java 21 + PostgreSQL + 3 H2 Branches)
```bash
# 1. Copy environment template
cp .env.example .env

# 2. Run all services (PostgreSQL + Head Office + 3 Branches + Frontend) in one command (8 GB RAM)
docker compose up --build

# Or run Maven unit & ArchUnit tests locally (requires JDK 21 + Maven 3.9+)
./mvnw test
```

## AI Studio Preview Mode (Node.js + Express + React)
Inside Google AI Studio (where JDK/Maven are not installed), `server.ts` serves the React SPA on port `3000` with a persistent preview backend (`./data/preview-runtime-state.json`) that faithfully executes FEFO allocation, offline outbox queuing, network partition simulation, and deterministic conflict resolution. Preview mode is explicitly labeled in the UI.

## Documentation Index
- [Master Specification](docs/MASTER-SPECIFICATION.md)
- [Requirement Traceability Matrix](docs/TRACEABILITY-MATRIX.md)
- [Architecture Diagrams (C4, ER, Sequence, Deployment)](docs/diagrams/ARCHITECTURE-DIAGRAMS.md)
- [Architecture Decision Records (ADR 01–04)](docs/adr/ADRS.md)
- [Quality Attributes Utility Tree & Mini-ATAM](docs/quality-attributes/UTILITY-TREE-AND-ATAM.md)
- [Design Patterns Documentation Table](docs/design-patterns/DESIGN-PATTERNS.md)
- [Quality Attribute Evidence Report](docs/evidence/EVIDENCE-REPORT.md)
- [Live Defense Guide (15-Minute Walkthrough)](docs/LIVE-DEFENSE-GUIDE.md)
- [Project Status](PROJECT-STATUS.md)
- [AI Usage Log](AI-USAGE-LOG.md)
## Live Cheak
https://pharmasync-aovinondon-1231.ai.studio
