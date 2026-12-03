from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.di import create_report_service
from app.models import GapReportRequest, GapReportResponse, GapItem

app = FastAPI(title="WikiBridge API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

service = create_report_service()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/v1/wikis")
def supported_wikis() -> list[dict[str, str]]:
    return [
        {"id": "enwiki", "language": "en", "name": "English Wikipedia"},
        {"id": "ha", "language": "ha", "name": "Hausa Wikipedia"},
        {"id": "ig", "language": "ig", "name": "Igbo Wikipedia"},
        {"id": "yo", "language": "yo", "name": "Yoruba Wikipedia"},
    ]


@app.get("/api/v1/search/suggestions")
async def search_suggestions(
    q: str = Query(min_length=2), wiki: str = "enwiki"
) -> dict:
    return {"wiki": wiki, "query": q, "pages": await service.suggest(q, wiki)}


@app.post("/api/v1/gap-reports", response_model=GapReportResponse)
async def create_gap_report(request: GapReportRequest) -> GapReportResponse:
    try:
        return await service.create_report(request)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/v1/gap-reports/{report_id}")
async def get_gap_report(report_id: str) -> GapReportResponse:
    report = await service.get_report(report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@app.get("/api/v1/gap-reports/{report_id}/items", response_model=list[GapItem])
async def get_gap_items(
    report_id: str,
    gap_type: str | None = Query(default=None, alias="type"),
) -> list[GapItem]:
    if await service.get_report(report_id) is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return await service.list_items(report_id, gap_type=gap_type)


@app.get("/api/v1/gap-items/{item_id}", response_model=GapItem)
async def get_gap_item(item_id: str) -> GapItem:
    item = await service.get_item(item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Gap item not found")
    return item
