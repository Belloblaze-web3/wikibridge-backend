# WikiScope

**Find what's missing in Yoruba, Hausa and Igbo on Wikipedia, and help people write it.**

WikiScope (code name *WikiBridge*) was built for the WikiTech Builder Group Nigeria Hackathon 2026, theme *Promoting Local Context*. It turns "there is a knowledge gap" into a finished contribution in a local language:

1. **Measure** how much of a place's notable knowledge exists in Nigerian languages (Language Coverage).
2. **Find** the exact articles that exist in English but not in the target language, ranked and explained (Find Missing Articles).
3. **Write** a first draft with Wikimedia's own MinT machine translation, correct it with a Yoruba/Igbo/Hausa typing helper, and publish under your own account (Write a Draft).
4. **Name** people, places and organisations in local languages on Wikidata, one at a time or as a QuickStatements batch (Add Local Names).
5. **Organise** an edit-a-thon: export any report as a wikitable for an event page, or as CSV (worklist export).

WikiScope never edits Wikimedia projects by itself. Every edit is reviewed and saved by a person.

## Features and how they map to the brief

| Feature | Brief direction |
|---------|-----------------|
| Gap-to-draft assistant with MinT (Wikimedia machine translation for yo / ha / ig) and Content Translation links | A. Language & translation, B. Editing tools |
| Smart typing (`e;` → ẹ, `o;` → ọ, `s;` → ṣ, `i;` → ị, `u;` → ụ, `n;` → ṅ, `b;` → ɓ, `d;` → ɗ, `k;` → ƙ, `y;` → ƴ, `a/` → á, `a\` → à) and an on-screen keyboard | C. Alternative input & accessibility |
| Nigeria-first discovery: pick a state, city or LGA; look for people, places, organisations or events & festivals | D. Local knowledge & context |
| Missing local-language names on Wikidata + QuickStatements batch | D. Local knowledge, E. Infrastructure |
| Language coverage dashboard | E. Analytics & contribution insights |
| Edit-a-thon worklist (wikitable / CSV / print) | E. Community activities |
| Review checklist, licence-compliant edit summary, no automated edits | Rules 11.3 (responsible development) |

## Architecture

```text
React + Vite frontend  ──HTTP/JSON──►  FastAPI backend  ──►  Wikidata Query Service (SPARQL)
 Coverage · Find gaps · Draft          routes (main.py)       Wikidata API + EntityData
 Local names · Reports                 services/report.py     MediaWiki Action + REST APIs
 Smart typing (lib/localInput.ts)      sparql.py, scoring.py  MinT via cxserver (translation)
 Exports (lib/exporters.ts)            clients/*.py
                                       storage: PostgreSQL or in-memory fallback
```

```
backend/app/
  main.py            API routes, small cache, serves the built frontend
  services/report.py gap reports and draft creation
  sparql.py          Wikidata queries for places, labels and coverage
  scoring.py         explainable gap scoring
  clients/           mediawiki.py, wikidata.py, mint.py
  di.py              wiring; picks PostgreSQL or in-memory storage
  database.py, repositories.py, models.py
backend/tests/       pytest suite (fake Wikimedia clients, no network needed)
frontend/src/
  App.tsx            dashboard, find gaps, reports
  pages/             DraftPage, LabelsPage, CoveragePage
  components/        LocalText (typing helper), PlacePicker, UI kit
  lib/               localInput.ts, exporters.ts (+ vitest tests)
docs/                TOOLFORGE.md (hosting), DEMO_SCRIPT.md (presentation)
```

## Quick start

Requirements: Python 3.10+ (3.12 recommended), Node.js 18+, internet access. **No database or API key is needed.**

```bash
# Backend (terminal 1)
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
python -m uvicorn app.main:app --reload --port 8000

# Frontend (terminal 2)
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The API docs are at <http://localhost:8000/docs>, and <http://localhost:8000/health> tells you whether reports are stored in a database or in memory.

To keep reports across restarts, copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` to a PostgreSQL URL (see [RUN_LOCAL.md](RUN_LOCAL.md)). Without it, WikiScope keeps reports in memory.

### Production / hosting

`npm run build` builds the frontend; the backend then serves it, so one process serves everything:

```bash
cd backend && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

- **Toolforge (recommended for the hackathon):** see [docs/TOOLFORGE.md](docs/TOOLFORGE.md).
- **Docker:** `docker compose up --build`.

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Status and storage mode |
| GET | `/api/v1/places/search?q=Ibadan` | Place autocomplete (Wikidata) |
| GET | `/api/v1/entity-types` | people, places, organizations, events |
| POST | `/api/v1/gap-reports` | Create a report (by `location_qid` + `entity_type`, or by `topic`) |
| GET | `/api/v1/gap-reports` | List reports |
| GET / DELETE | `/api/v1/gap-reports/{id}` | Get or delete a report |
| GET | `/api/v1/gap-reports/{id}/items?type=article_gap` | Report items |
| POST | `/api/v1/drafts` | Machine-translated draft for human review |
| GET | `/api/v1/label-gaps?location_qid=Q…&languages=yo,ha,ig` | Items missing local-language names |
| GET | `/api/v1/coverage?location_qid=Q…&languages=en,yo,ha,ig` | Article and name coverage per language |
| GET | `/api/v1/wikis`, `/api/v1/search/suggestions` | Supporting endpoints |

Example (get a place id from `/api/v1/places/search` first; Q8673 is Lagos):

```bash
curl -X POST http://127.0.0.1:8000/api/v1/gap-reports -H "Content-Type: application/json" \
  -d '{"topic":"People from Lagos","location_qid":"Q8673","entity_type":"people","source_language":"en","target_language":"yo","limit":20}'
```

## Scoring

Rule-based and explainable; each item lists its reasons.

| Condition | Points | Gap type |
|-----------|--------|----------|
| No article in the target language | +40 | `article_gap` |
| No target-language sitelink on Wikidata (including an article that exists but is not linked) | +25 | `translation_gap` |
| Missing key Wikidata facts (people: image, occupation, place/date of birth, citizenship, education; other items: image, country, location, coordinates, inception) | +4 each, max +20 | `wikidata_gap` |
| Source article has fewer than 2 references (counted from its wikitext) | +10 | `quality_gap` |
| Matches the chosen place | +10 | — |

Maximum 100.

## Tests

```bash
npm test          # backend (pytest) and frontend (vitest)
npm run lint      # ruff + TypeScript type check
```

The backend tests use fake Wikimedia clients, so they run offline.

## Credits, licences and disclosure

- Data and services: Wikidata, Wikipedia (MediaWiki APIs), MinT machine translation, Content Translation and QuickStatements, all operated by the Wikimedia Foundation and community. Content is CC BY-SA / CC0 as published by Wikimedia.
- Libraries: FastAPI, SQLAlchemy, httpx, React, Vite, Recharts, axios.
- Built during the hackathon with AI coding assistance (Claude by Anthropic), reviewed and tested by the team.
- Licence: GNU GPL v2 or later (same as MediaWiki). See [LICENSE](LICENSE).
