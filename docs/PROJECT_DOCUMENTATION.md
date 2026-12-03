# WikiScope Project Documentation

3 December 2026

## 1. Overview

WikiScope is a web tool that helps people find and fill knowledge gaps on Wikipedia and Wikidata, starting from a place they know. A contributor picks a Nigerian state or city, a kind of subject (people, places, organizations or events) and a target language such as Yorùbá, Hausa or Igbo. WikiScope then shows which subjects have a Wikipedia article in English but not in the target language, ranks them, and helps the contributor start a draft.

**Who it is for**

- New and experienced Wikipedia editors who write in Nigerian languages.
- Organisers of editathons and campaigns who need a ready worklist.
- Wikidata contributors who add labels in local languages.

**The problem it solves**

Nigerian languages have far fewer articles than English, but contributors rarely know which missing articles matter most or where to start. WikiScope turns open Wikimedia data into a ranked, evidence-backed worklist, and then shortens the path from "this is missing" to "here is a draft to review".

**What it does not do**

WikiScope never edits Wikipedia or Wikidata by itself. Every draft and every batch of labels is handed to a person, who checks it and publishes it with their own account.

## 2. User guide

The sidebar links to every page: Home, Create report, Reports, Draft, Labels, Coverage, Phabricator tasks, Learn, Documentation and Settings. The Documentation page shows this guide inside the app.

### 2.1 Create a gap report

1. Open **Create report**.
2. Choose a place. Type its name (for example "Lagos") and pick the right result, or click a preset such as Lagos State, Kano State or Enugu State. WikiScope stores the place's Wikidata ID, such as Q815913 for Lagos State.
3. Choose a subject type: People, Places, Organizations or Events & festivals.
4. Choose the source language (usually English) and the target language (for example Yorùbá).
5. Choose how many results you want, then click **Create report**.

Large places can take 25 to 40 seconds, because WikiScope queries Wikidata live. Results are cached for 15 minutes, so a repeat is fast.

### 2.2 Read a report

The report opens with a summary, such as "27 of 115 organizations have a Yorùbá article", and a ranked worklist. Each row shows:

- the subject's name and a priority score;
- a reason in plain words, such as "Has an English article but no Yorùbá article" or "Missing key facts: date of birth, occupation";
- the number of references in the source article;
- links to the source article, the Wikidata item and Content Translation.

You can filter the rows by gap type, and delete a report you no longer need.

### 2.3 Export a report

From the report page you can:

- **Download CSV** to open the list in a spreadsheet;
- **Copy as wikitable** (or **Download wikitable**) to paste the list onto a Wikipedia event or WikiProject page, so participants can claim rows.

### 2.4 Start a draft

1. Click **Draft** on a row, or open the Draft page and type an English article title.
2. Choose the target language and how many paragraphs to translate.
3. WikiScope fetches the lead of the English article and translates it with MinT, Wikimedia's machine translation service.
4. You get wikitext with a references heading in the target language (for example "Àwọn ìtọ́kasí" in Yorùbá) and a suggested edit summary that credits the English source.
5. Check and correct the text, then copy it into Wikipedia, or open the same article in Content Translation.

If MinT is not available for that language or is down, the draft uses the English text so you can translate it yourself.

### 2.5 Type tone marks and special letters

Text boxes in WikiScope support smart typing and an on-screen key row:

| Shortcut | Result | Language |
| --- | --- | --- |
| `e;` `o;` `s;` | ẹ ọ ṣ | Yorùbá |
| `i;` `o;` `u;` `n;` | ị ọ ụ ṅ | Igbo |
| `b;` `d;` `k;` `y;` | ɓ ɗ ƙ ƴ | Hausa |
| vowel + `/` | high tone, for example á or ẹ́ | all three |
| vowel + `\` | low tone, for example à or ọ̀ | all three |

For example, `Ile; I\fe;/` becomes "Ilẹ Ìfẹ́". The key row also has Hausa letters such as ɓ, ɗ and ƙ and Igbo letters such as ị and ụ.

### 2.6 Add missing Wikidata labels

1. Open **Labels**, choose a place and a language.
2. WikiScope lists items about that place with no label in that language.
3. Type a label for any rows you know.
4. Click **Copy & open QuickStatements**. You get lines such as `Q815913|Lyo|"Ìpínlẹ̀ Èkó"`.
5. Paste them into QuickStatements, review them and run the batch with your own account.

### 2.7 Compare coverage

Open **Coverage**, choose a place and subject type. WikiScope samples subjects from that place and shows a chart of how many have articles in English, Yorùbá, Hausa, Igbo and other languages. Organisers can use this to pick the language and topic where an event will help most.

## 3. Architecture

WikiScope is one web app with two parts. In production the backend also serves the built frontend, so only one service runs.

| Part | Technology | Folder |
| --- | --- | --- |
| Backend API | Python 3.10+, FastAPI, httpx, Pydantic, SQLAlchemy 2, Alembic | `backend/` |
| Frontend | React 18, TypeScript, Vite, React Router, Recharts, axios | `frontend/` |
| Storage (optional) | PostgreSQL through psycopg 3 | set by `DATABASE_URL` |

### 3.1 How a report is made

1. The frontend sends the place, subject type and languages to `POST /api/v1/gap-reports`.
2. The backend builds a SPARQL query and asks the Wikidata Query Service for subjects in that place that have an article in the source language, ordered by how many Wikipedias link to them.
3. It keeps the ones with no article in the target language, or an article that exists but is not linked on Wikidata.
4. For each candidate it reads the source article through the MediaWiki API to count references, and reads the Wikidata item to find missing key facts.
5. The scorer gives each subject a priority and a reason, and the report is saved and returned.

### 3.2 Backend layout

| File | Role |
| --- | --- |
| `app/main.py` | API routes, CORS, caching, error handling, serving the frontend |
| `app/di.py` | Wires the clients, service and storage together |
| `app/sparql.py` | SPARQL queries for gaps, labels and coverage, with input checks |
| `app/scoring.py` | Priority scores and plain-language reasons |
| `app/services/report.py` | Builds reports and drafts |
| `app/clients/wikidata.py` | Wikidata search, entity data and SPARQL |
| `app/clients/mediawiki.py` | Article text, leads, references, page checks |
| `app/clients/mint.py` | MinT machine translation through cxserver |
| `app/repositories.py`, `app/database.py` | PostgreSQL and in-memory storage |
| `app/models.py` | Request and response models |

### 3.3 Frontend layout

| File | Role |
| --- | --- |
| `src/App.tsx` | Routes, Home, Create report, Reports, report view, Settings |
| `src/pages/DraftPage.tsx` | Draft with MinT |
| `src/pages/LabelsPage.tsx` | Missing labels and QuickStatements |
| `src/pages/CoveragePage.tsx` | Coverage chart |
| `src/components/PlacePicker.tsx` | Place search and Nigerian presets |
| `src/components/LocalText.tsx` | Text box with smart typing and key row |
| `src/lib/localInput.ts` | Smart typing rules |
| `src/lib/exporters.ts` | CSV, wikitable and QuickStatements output |
| `src/api.ts` | Calls to the backend |

### 3.4 Storage

If `DATABASE_URL` points to a working PostgreSQL database, reports are kept there. Otherwise WikiScope keeps them in memory, and they are lost on restart. The `/health` endpoint says which one is in use. The frontend also keeps a copy of recent reports in the browser.

## 4. Installation and running locally

### 4.1 What you need

- Python 3.11 or newer (3.13 works)
- Node.js 20 or newer
- PostgreSQL 15 or newer, only if you want reports kept after a restart
- Internet access to wikidata.org, wikipedia.org and cxserver.wikimedia.org

### 4.2 Backend (terminal 1)

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS or Linux
pip install -r requirements-dev.txt
copy .env.example .env          # Windows (cp on macOS or Linux)
python -m uvicorn app.main:app --reload --port 8000
```

If you set `DATABASE_URL`, run `python -m alembic upgrade head` once before starting.

### 4.3 Frontend (terminal 2)

```bash
cd frontend
npm install
npm run dev
```

### 4.4 Open the app

| What | Address |
| --- | --- |
| App | http://localhost:5173 |
| API | http://localhost:8000 |
| Interactive API docs | http://localhost:8000/docs |
| Health check | http://localhost:8000/health |

### 4.5 One-command shortcuts

From the project root, after `npm install`:

| Command | What it does |
| --- | --- |
| `npm run install:all` | Installs backend and frontend packages |
| `npm run dev` | Starts backend and frontend together |
| `npm run build` | Builds the frontend into `frontend/dist` |
| `npm start` | Runs the backend, which also serves the built frontend |
| `npm test` | Runs all backend and frontend tests |
| `npm run lint` | Runs ruff and the TypeScript check |

Docker is also supported with `docker compose up --build`.

## 5. Configuration

Copy `backend/.env.example` to `backend/.env` and change what you need. Every setting has a working default.

| Variable | Default | Purpose |
| --- | --- | --- |
| `WIKIBRIDGE_USER_AGENT` | WikiScope/0.2 (…) | Identifies the tool to Wikimedia. Put your contact details here, as Wikimedia asks. |
| `DATABASE_URL` | empty | PostgreSQL address. Empty or unreachable means memory storage. |
| `CORS_ORIGINS` | localhost:5173 and :3000 | Web addresses allowed to call the API |
| `CACHE_TTL_SECONDS` | 900 | How long Wikidata results are cached |
| `WIKIDATA_TIMEOUT_SECONDS` | 25 | Timeout for Wikidata API calls |
| `WIKIDATA_SPARQL_TIMEOUT_SECONDS` | 65 | Timeout for SPARQL queries |
| `MEDIAWIKI_TIMEOUT_SECONDS` | 15 | Timeout for Wikipedia API calls |
| `MINT_TIMEOUT_SECONDS` | 30 | Timeout for MinT translation |
| `WIKIDATA_SPARQL_ENDPOINT` | query.wikidata.org/sparql | Query service address |
| `WIKIDATA_API_URL` | wikidata.org/w/api.php | Wikidata API address |
| `MINT_CXSERVER_URL` | cxserver.wikimedia.org/v2/translate | MinT address |
| `FRONTEND_DIST_DIR` | ../frontend/dist | Built frontend that the backend serves |

The frontend can use `VITE_API_BASE_URL` (default `/api/v1`) and `VITE_DEV_PROXY_TARGET` (default `http://127.0.0.1:8000`) in `frontend/.env`.

## 6. API reference

All endpoints return JSON. The full, clickable reference is at `/docs` when the backend is running.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/health` | Status and storage type (`memory` or `database`) |
| GET | `/api/v1/wikis` | Supported Wikipedias |
| GET | `/api/v1/search/suggestions?q=&wiki=` | Article title suggestions |
| GET | `/api/v1/entity-types` | Subject types: people, places, organizations, events |
| GET | `/api/v1/places/search?q=&language=` | Finds places on Wikidata |
| POST | `/api/v1/gap-reports` | Creates a gap report |
| GET | `/api/v1/gap-reports?limit=` | Lists saved reports |
| GET | `/api/v1/gap-reports/{id}` | One report |
| DELETE | `/api/v1/gap-reports/{id}` | Deletes a report |
| GET | `/api/v1/gap-reports/{id}/items?type=` | A report's rows, optionally by gap type |
| GET | `/api/v1/gap-items/{id}` | One row |
| POST | `/api/v1/drafts` | Makes a MinT draft |
| GET | `/api/v1/label-gaps?location_qid=&entity_type=&languages=yo,ha,ig&limit=` | Items missing labels |
| GET | `/api/v1/coverage?location_qid=&entity_type=&languages=en,yo,ha,ig&sample=` | Article counts by language |

### 6.1 Create a report

```json
POST /api/v1/gap-reports
{
  "topic": "Organizations in Lagos State",
  "location_qid": "Q815913",
  "entity_type": "organizations",
  "source_language": "en",
  "target_language": "yo",
  "limit": 20
}
```

`entity_type` is one of `people`, `places`, `organizations` or `events`. `limit` is 1 to 100.

### 6.2 Make a draft

```json
POST /api/v1/drafts
{
  "title": "Fela Kuti",
  "source_language": "en",
  "target_language": "yo",
  "max_paragraphs": 3
}
```

The answer includes the target title, the translated wikitext, the suggested edit summary and a Content Translation link. `max_paragraphs` is 1 to 8.

### 6.3 Errors

| Code | Meaning |
| --- | --- |
| 400 | Bad input, such as an unknown subject type or too many languages (the limit is 8) |
| 404 | Report or row not found |
| 422 | A field failed validation, such as a QID not shaped like Q123 |
| 502 | A Wikimedia service returned an error or could not be reached |
| 504 | A Wikimedia service took too long. Try again or pick a smaller place. |

## 7. Testing and quality checks

| Check | Command | Result on 3 Dec 2026 |
| --- | --- | --- |
| Backend tests (pytest) | `cd backend && python -m pytest -q` | 27 passed |
| Frontend tests (vitest) | `cd frontend && npm test` | 11 passed |
| Type check and build | `cd frontend && npm run build` | Clean |
| Python lint (ruff) | `cd backend && python -m ruff check app tests` | Clean |
| Live check against Wikimedia | `python live_smoke.py` from the backend folder, with the backend running | 12 of 12 steps passed |

The backend tests use fake Wikidata, Wikipedia and MinT clients, so they run without internet. They cover scoring, SPARQL building and input checks, the clients' parsing, and every API route. The frontend tests cover smart typing, the CSV, wikitable and QuickStatements exporters, and the documentation page parser.

The live check calls the real services. It covers place search, a gap report, missing labels, coverage and a MinT draft.

## 8. Deployment to Toolforge

Toolforge is Wikimedia's free hosting for community tools. The project is ready for the Toolforge Build Service: a `Procfile` starts the app, the root `requirements.txt` points to the backend's packages, and `.python-version` asks for Python 3.12. The backend serves the built frontend, so one web service is enough, and no database is needed.

### 8.1 Accounts you need first

1. A Wikimedia developer account at idm.wikimedia.org, with an SSH key.
2. Toolforge membership, requested at toolsadmin.wikimedia.org. Approval can take a day or two, so request it early.
3. A tool named `wikiscope`, created in Toolsadmin.
4. A public GitHub repository for the project, which the hackathon also requires.

### 8.2 Prepare a branch with the built frontend

```bash
npm run build
git checkout -B toolforge
git add -f frontend/dist
git commit -m "Toolforge build"
git push -f origin toolforge
git checkout main
```

### 8.3 Deploy

```bash
ssh <shell-name>@login.toolforge.org
become wikiscope
toolforge envvars create WIKIBRIDGE_USER_AGENT "WikiScope/0.2 (https://wikiscope.toolforge.org; <your email>)"
toolforge build start https://github.com/<you>/<repo> --ref toolforge
toolforge build logs -f
toolforge webservice buildservice start --mount=none
```

Then open https://wikiscope.toolforge.org/health. It should answer `{"status":"ok","storage":"memory"}`. To update, rebuild the branch, run `toolforge build start` again and restart the web service. The full steps are in `docs/TOOLFORGE.md`.

## 9. Responsible use, limits and roadmap

### 9.1 Responsible use

- **People publish, not the tool.** WikiScope never logs in to or edits Wikipedia or Wikidata. Drafts and QuickStatements batches run under the contributor's own account, after they review them.
- **Machine translation is a starting point.** MinT drafts must be checked and corrected by someone who speaks the language before publishing.
- **Attribution.** Each draft's edit summary credits the English source article, as the CC BY-SA licence requires.
- **Polite use of Wikimedia servers.** WikiScope sends a User-Agent with contact details, caches results for 15 minutes and limits query sizes.
- **Hackathon disclosure.** The submission states where AI helped write code and documents, and what existed before the hackathon.

### 9.2 Known limits

- Large places can take 25 to 40 seconds for a report. For demos, create reports in advance.
- Results depend on Wikidata. A subject with no place data on Wikidata will not appear.
- MinT does not support every language, and its quality varies.
- Without a database, saved reports reset when the server restarts.
- Some layouts are still cramped on phones, and dark mode has a few colour issues.

### 9.3 Troubleshooting

| Problem | What to do |
| --- | --- |
| "Wikimedia took too long to answer" | Try again, pick a smaller place, or ask for fewer results |
| "Could not reach the Wikimedia APIs" | Check the internet connection and any proxy |
| `/health` shows `memory` but you set a database | Check `DATABASE_URL` and run `python -m alembic upgrade head` |
| The app page is blank in production | Run `npm run build` so `frontend/dist` exists |
| The draft is still in English | MinT failed or does not support that language. Translate by hand or try later. |

### 9.4 Roadmap

- **Your impact:** pageviews for the articles each contributor created.
- **Five quick tasks a day:** a short daily list of small edits.
- **More languages:** Nigerian Pidgin, Tiv, Kanuri, Efik and others, and more place presets.
- **Better phone layouts** and dark mode fixes.
- **Hosting on Toolforge** for a public link that Wikimedia communities can use.
