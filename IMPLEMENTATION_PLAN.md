# WikiScope Implementation Plan

## Overview
WikiScope is a Wikimedia knowledge gap discovery tool with a modern React frontend and FastAPI backend. This document tracks all remaining implementation work grouped into 3 phases.

---

## Phase 1: Core Functionality & Data Layer
*Foundation - Must have for production*

### Backend
- [ ] **Database Layer** - Replace in-memory storage with SQLite/PostgreSQL
  - SQLAlchemy models for Report, GapItem, User, Project
  - Alembic migrations
  - Repository pattern implementation (implements `ReportRepository` protocol)
- [ ] **Caching Layer** - Redis integration
  - Cache Wikipedia search results (TTL: 1h)
  - Cache Wikidata entities (TTL: 24h)
  - Cache SPARQL results (TTL: 6h)
  - Implement `CacheBackend` protocol
- [ ] **Background Jobs** - RQ/Celery queue
  - Move report creation to background worker
  - Job status polling endpoint
  - Implement `JobQueue` protocol
- [ ] **Reference Counting** - Quality gap detection
  - Extract reference count from Wikipedia articles
  - Parse `<ref>` tags and citation templates
  - Enable quality gap scoring (+10 when < 2 refs)
- [ ] **Authentication** - User accounts & projects
  - JWT auth (register/login)
  - Wikimedia OAuth integration
  - User-owned projects (save reports, share links)
  - Project collaboration

### Frontend
- [ ] **Phabricator Integration** - Task discovery
  - Search good-first-task tagged tasks
  - Filter by difficulty, project, tags
  - Estimated time & priority badges
  - Direct links to Phabricator tasks
- [ ] **Report Persistence** - Saved reports
  - User dashboard with saved reports
  - Report sharing (read-only links)
  - Export reports (CSV, JSON, Excel)
- [ ] **Real-time Updates** - WebSocket/SSE
  - Live report generation progress
  - Notification system

---

## Phase 2: Enhanced Features & UX
*Differentiation - Makes it compelling*

### Gap Analysis
- [ ] **Additional Gap Types**
  - Image gap (missing P18) → suggest Commons upload
  - Category gap (missing categories on source)
  - Notability gap (heuristic: few sitelinks/claims)
  - Stub expansion (source article < 500 chars)
  - Gender gap (missing P21 on people)
- [ ] **Expanded Location Queries**
  - Places (wdt:P31 wd:Q618123)
  - Events (wd:Q1656682)
  - Organizations
  - Entity type selector in UI
- [ ] **Article Quality Metrics**
  - Readability scores
  - Section completeness
  - Citation density
  - Media richness

### Frontend Enhancements
- [ ] **Interactive Tour/Onboarding**
  - Step-by-step guided tour (Shepherd.js or custom)
  - First-time user walkthrough
  - Feature highlights with tooltips
  - Skip/replay options
- [ ] **Advanced Filtering & Views**
  - Saved filter presets
  - Kanban board view for tasks
  - Calendar view for deadlines
  - Bulk actions (export, share, delete)
- [ ] **Collaboration Features**
  - Comments on gap items
  - Assign items to team members
  - Progress tracking per item
  - Activity feed

### Backend Enhancements
- [ ] **Rate Limiting & Resilience**
  - Request rate limiting (slowapi)
  - Retry policies with backoff (tenacity)
  - Circuit breaker for Wikimedia APIs
  - Structured logging (structlog)
- [ ] **Monitoring & Observability**
  - OpenTelemetry tracing
  - Health checks with dependency status
  - Metrics endpoint (Prometheus)
  - Error tracking (Sentry)

---

## Phase 3: Scale & Production Ready
*Enterprise - For broader adoption*

### Infrastructure
- [ ] **Deployment**
  - Docker multi-stage build (✅ done)
  - Kubernetes manifests / Docker Compose
  - CI/CD pipeline (GitHub Actions)
  - Staging & production environments
- [ ] **Database Operations**
  - Connection pooling
  - Read replicas
  - Backup/restore strategy
  - Migration safety checks

### Advanced Features
- [ ] **AI-Assisted Suggestions**
  - ML-based gap prioritization
  - Auto-generated article outlines
  - Translation suggestions via MT
  - Notability prediction
- [ ] **Multi-language Support**
  - i18n for UI (react-i18next)
  - RTL language support
  - Locale-specific gap types
- [ ] **API Ecosystem**
  - Public API with rate limits
  - Webhooks for report completion
  - SDKs (Python, JavaScript)
  - GraphQL endpoint

### Community & Growth
- [ ] **Contributor Features**
  - Leaderboards & gamification
  - Contribution streaks
  - Mentorship matching
  - Edit-a-thon integration
- [ ] **Analytics Dashboard**
  - Gap discovery trends
  - Language coverage maps
  - Contributor impact metrics
  - Project health scores

---

## Quick Reference: Current Status

| Component | Status |
|-----------|--------|
| FastAPI Backend | ✅ Core API complete |
| React Frontend | ✅ Dashboard, Reports, Phabricator |
| Design System | ✅ shadcn/ui-inspired |
| Theme (Light/Dark) | ✅ Persisted |
| Sidebar Navigation | ✅ Collapsible, responsive |
| Gap Scoring | ✅ Rule-based, explainable |
| Phabricator Tasks | ✅ Search & display |
| Database | ✅ PostgreSQL, automatic in-memory fallback |
| Caching | ⚠️ In-process cache for Wikidata queries (no Redis) |
| Reference counting | ✅ From source wikitext |
| Gap-to-draft (MinT) | ✅ With review checklist and attribution |
| Local typing helper (yo/ig/ha) | ✅ Smart shortcuts + on-screen keyboard |
| Nigeria-first discovery | ✅ Place picker; people, places, organisations, events |
| Local-language names | ✅ Wikidata label gaps + QuickStatements export |
| Coverage dashboard | ✅ |
| Worklist export | ✅ Wikitable, CSV, print |
| Background Jobs | ❌ Not implemented |
| Authentication | ❌ Not implemented |
| Onboarding Tour | ❌ Not implemented |
| Tests | ✅ Backend (pytest) and frontend (vitest) |
| Hosting | ⚠️ Toolforge setup prepared (docs/TOOLFORGE.md), needs a Toolforge account |

---

## Suggested Team Allocation

| Sprint | Focus | Team Size |
|--------|-------|-----------|
| 1-2 | Phase 1: Database, Cache, Jobs | 2 backend |
| 3-4 | Phase 1: Auth, Reference Counting | 1 backend, 1 frontend |
| 5-6 | Phase 2: Gap Types, Location Queries | 1 backend, 1 frontend |
| 7-8 | Phase 2: Tour, Export, Collaboration | 2 frontend |
| 9-10 | Phase 3: Deployment, Monitoring | 1 DevOps, 1 backend |
| 11-12 | Phase 3: AI, i18n, Public API | 2 fullstack |

---

## Dependencies Between Phases

```
Phase 1 (Core) ──────► Phase 2 (Features) ──────► Phase 3 (Scale)
     │                      │                        │
     ▼                      ▼                        ▼
Database ◄───── Auth ◄───── Collaboration ◄────── Multi-tenant
Cache ◄───── Real-time ◄── Notifications ◄────── Webhooks
Jobs ◄────── Export ◄───── Scheduled Reports ◄── AI Processing
```

---

## Definition of Done per Phase

**Phase 1 Complete When:**
- Reports persist across restarts
- Background jobs process large reports
- Users can register, login, save projects
- Quality gaps work with real reference counts
- Phabricator tasks load reliably

**Phase 2 Complete When:**
- 5+ gap types implemented
- Location queries support places/events
- New users complete onboarding tour
- Reports export to CSV/JSON/Excel
- Team collaboration works

**Phase 3 Complete When:**
- Deploys to Kubernetes with zero-downtime
- Public API documented & rate-limited
- Monitoring alerts on errors/latency
- AI suggestions in production
- Supports 10k+ concurrent users