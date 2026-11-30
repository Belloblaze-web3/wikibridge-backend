# WikiBridge backend skeleton

A small FastAPI backend for discovering Wikimedia knowledge gaps. It currently uses in-memory report storage so the hackathon team can replace it with PostgreSQL or SQLite after validating the flow.

## Run locally

```bash
cd /home/ubuntu/wikibridge-backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open the interactive API docs at <http://localhost:8000/docs>.

## Example requests

Create a report based on a Wikidata location:

```bash
curl -X POST http://localhost:8000/api/v1/gap-reports \
  -H 'Content-Type: application/json' \
  -d '{
    "topic": "women entrepreneurs",
    "location_qid": "Q NigerianLocation",
    "wiki": "enwiki",
    "source_language": "en",
    "target_language": "yo",
    "limit": 10
  }'
```

Replace `Q NigerianLocation` with a real location QID such as `Q NigerianCity` before running. The placeholder is intentional because location selection should be resolved in the UI or a future location-search endpoint.

Run tests:

```bash
pytest -q
```

## Current limitations

- Reports and gap items are stored in memory and disappear on restart.
- The location query is intentionally narrow and currently targets people (`P31/P279* Q5`) born in a selected location.
- Reference counts and full article quality checks are TODO.
- OAuth, edit submission, projects, exports, caching, and background jobs are not enabled.
- Human review is required before editing Wikimedia content.
