# Hosting WikiScope on Toolforge

[Toolforge](https://wikitech.wikimedia.org/wiki/Portal:Toolforge) is Wikimedia's free hosting for community tools. A public `https://wikiscope.toolforge.org` link is the best demo for judges, and it shows the tool can live inside the Wikimedia ecosystem.

The repository is already prepared for the Toolforge **Build Service**:

| File | Purpose |
|------|---------|
| `Procfile` | Starts the FastAPI app with uvicorn on Toolforge's `$PORT` |
| `requirements.txt` (repo root) | Points the Python buildpack at `backend/requirements.txt` |
| `.python-version` | Asks the buildpack for Python 3.12 |
| `frontend/dist/` | The built React app. The backend serves it, so only one web service is needed |

No database is needed: without `DATABASE_URL` WikiScope keeps reports in memory (they reset when the tool restarts, which is fine for a demo).

> Commands below follow the Toolforge documentation at the time of writing. If a command is rejected, check
> [Help:Toolforge/Building container images](https://wikitech.wikimedia.org/wiki/Help:Toolforge/Building_container_images)
> and `toolforge build start --help`.

## Things only you can do (accounts)

1. Create a **Wikimedia developer account** at <https://idm.wikimedia.org/> (this is separate from your Wikipedia account).
2. Add an **SSH key** to that account.
3. Request **Toolforge membership** at <https://toolsadmin.wikimedia.org/> and wait for approval (usually within a day or two, so do this now).
4. Create a tool named `wikiscope` in Toolsadmin (Tools → Create new tool).
5. Push this project to a **public GitHub repository** (the hackathon requires one anyway).

## One-time: publish a branch that includes the built frontend

The Python buildpack does not build the React app, so deploy from a `toolforge` branch that contains `frontend/dist`:

```bash
npm run build                      # builds frontend/dist
git checkout -B toolforge
git add -f frontend/dist           # dist/ is normally git-ignored
git commit -m "Toolforge build"
git push -f origin toolforge
git checkout main
```

Repeat these steps whenever you want to deploy a new version.

## Deploy

```bash
ssh <your-shell-name>@login.toolforge.org
become wikiscope

# Wikimedia asks tools to identify themselves with contact details
toolforge envvars create WIKIBRIDGE_USER_AGENT "WikiScope/0.2 (https://wikiscope.toolforge.org; <your email>)"

toolforge build start https://github.com/<you>/<repo> --ref toolforge
toolforge build logs -f            # wait for "Build succeeded"

toolforge webservice buildservice start --mount=none
```

Open <https://wikiscope.toolforge.org/health>. It should answer `{"status":"ok","storage":"memory"}`.
Then open <https://wikiscope.toolforge.org/> for the app and `/docs` for the API.

### Updating later

```bash
# on your computer: rebuild and push the toolforge branch (see above), then:
ssh <your-shell-name>@login.toolforge.org
become wikiscope
toolforge build start https://github.com/<you>/<repo> --ref toolforge
toolforge webservice buildservice restart
```

### Troubleshooting

- `toolforge webservice logs` shows the app's output.
- A blank page usually means `frontend/dist` was not in the branch you built.
- Wikidata timeouts on very large places (all of Nigeria): pick a state, or try again because answers are cached for 15 minutes.
