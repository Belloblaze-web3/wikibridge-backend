# WikiBridge Backend

WikiBridge is a FastAPI backend for discovering Wikimedia knowledge gaps. It searches Wikipedia and Wikidata, enriches candidate entities, applies explainable gap-scoring rules, and returns a ranked task list for human contributors.

The project is an initial hackathon MVP for the Wiki Builders Programme. It intentionally links contributors to Wikimedia editing pages instead of publishing edits automatically.

## Features

- FastAPI HTTP API with interactive OpenAPI documentation.
- MediaWiki REST API integration for page search and title suggestions.
- MediaWiki Action API integration for language-link and metadata queries.
- Wikidata EntityData and `wbsearchentities` integration.
- Bounded Wikidata SPARQL queries for location-based discovery.
- Explainable scoring for article, translation, Wikidata, and quality gaps.
- Direct edit links for human follow-up.
- Unit tests for the scoring rules.

## Architecture

```text
Client or frontend
        |
        v
FastAPI application
  |-- API routes             app/main.py
  |-- Pydantic models        app/models.py
  |-- Report orchestration   app/services/report.py
  |-- Gap scoring             app/scoring.py
  |-- MediaWiki client        app/clients/mediawiki.py
  |-- Wikidata client         app/clients/wikidata.py
        |
        +--> Wikipedia REST and Action APIs
        +--> Wikidata Query Service and EntityData
```

Reports are currently stored in memory. The next production step is to add a database repository layer backed by SQLite or PostgreSQL.

## Requirements

- Python 3.10 or newer
- Internet access for Wikimedia API calls
- `pip` and `venv`

No Wikimedia API key is required for the read-only MVP. The clients send a descriptive `User-Agent` header as recommended for API consumers.

## Installation

Clone the repository and enter the project directory:

```bash
git clone https://github.com/Belloblaze-web3/wikibridge-backend.git
cd wikibridge-backend
```

Create and activate a virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

On Windows PowerShell, activate it with:

```powershell
.venv\Scripts\Activate.ps1
```

Install the dependencies:

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Optionally copy the environment template:

```bash
cp .env.example .env
```

The current MVP does not require values in `.env`; the file documents settings planned for database and cache integration.

## Run the API

Start the development server from the repository root:

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API is available at:

- Health check: <http://127.0.0.1:8000/health>
- Swagger UI: <http://127.0.0.1:8000/docs>
- ReDoc: <http://127.0.0.1:8000/redoc>

To expose the server to another device on your local network, use `--host 0.0.0.0`. Do not expose an unconfigured development server directly to the public internet.

## API usage

### Check service health

```bash
curl http://127.0.0.1:8000/health
```

Expected response:

```json
{"status":"ok"}
```

### List supported Wikimedia projects

```bash
curl http://127.0.0.1:8000/api/v1/wikis
```

### Get topic suggestions

```bash
curl "http://127.0.0.1:8000/api/v1/search/suggestions?q=women%20scientists&wiki=enwiki"
```

### Create a location-based gap report

The current location query finds people associated with a selected Wikidata location. Replace `Q12345` with a real location QID.

```bash
curl -X POST http://127.0.0.1:8000/api/v1/gap-reports \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "women scientists",
    "location_qid": "Q12345",
    "wiki": "enwiki",
    "source_language": "en",
    "target_language": "yo",
    "limit": 10
  }'
```

The response contains a report ID, status, ranked gap items, evidence, score reasons, and an edit URL for each item.

### Retrieve a report

```bash
curl http://127.0.0.1:8000/api/v1/gap-reports/REPORT_ID
```

### Retrieve report items

```bash
curl http://127.0.0.1:8000/api/v1/gap-reports/REPORT_ID/items
```

Filter by gap type when needed:

```bash
curl "http://127.0.0.1:8000/api/v1/gap-reports/REPORT_ID/items?type=translation_gap"
```

### Retrieve one gap item

```bash
curl http://127.0.0.1:8000/api/v1/gap-items/ITEM_ID
```

## Scoring model

The score is intentionally rule-based and explainable:

- **+40** when no target-language article is found.
- **+25** when the Wikidata item has no target-language sitelink.
- **Up to +15** for missing key properties such as image, occupation, location, or date of birth.
- **+10** when the source article has fewer than two references, once reference counting is implemented.
- **+10** when the candidate matches the selected location.

The API returns both the numeric score and the reasons behind it. A high score is a prioritization signal, not proof that a topic should be created or edited. Contributors must verify sources, notability, duplication, and community policies before editing.

## Run tests

Install the development dependencies from `requirements.txt`, then run:

```bash
pytest -q
```

Run Python syntax checks without pytest:

```bash
python -m compileall -q app tests
```

## Project layout

```text
.
├── app/
│   ├── clients/
│   │   ├── mediawiki.py       # Wikipedia REST and Action API client
│   │   └── wikidata.py        # Wikidata API and SPARQL client
│   ├── services/
│   │   └── report.py          # Report orchestration and in-memory storage
│   ├── main.py                # FastAPI routes
│   ├── models.py              # Request and response schemas
│   └── scoring.py             # Explainable gap-scoring rules
├── tests/
│   └── test_scoring.py
├── .env.example
├── requirements.txt
└── README.md
```

## Development notes

Keep Wikimedia requests server-side so the application can centralize timeouts, descriptive user-agent headers, caching, retries, and error handling. Keep SPARQL queries narrow and bounded; do not use WDQS as a general fuzzy-text search engine.

The current report service performs synchronous orchestration inside the request. For larger reports, move report creation to a background worker and expose a `running` status while the job is processing.

Before production use, add persistent storage, request caching, structured logging, retry policies, pagination, rate-limit handling, authentication for saved projects, and monitoring. Any future edit-submission feature must use Wikimedia OAuth, request minimal permissions, show the proposed change to the user, and require explicit human review.

## Current limitations

- Reports and gap items are stored in memory and disappear when the server restarts.
- The location query currently targets people associated with the selected location.
- Article reference counts and full article-quality checks are not implemented yet.
- OAuth, automatic editing, projects, exports, Redis caching, and background jobs are not enabled.
- A real frontend is not included in this repository.

## Contributing

1. Create a feature branch.
2. Make a focused change with tests where practical.
3. Run `python -m compileall -q app tests` and `pytest -q`.
4. Check that no credentials or personal data are included.
5. Open a pull request describing the Wikimedia use case and API behavior.

Please follow Wikimedia project policies and respect API usage guidance when developing integrations.

## License

No license file has been added yet. Add an explicit open-source license before accepting external contributions or distributing the project beyond the hackathon.
