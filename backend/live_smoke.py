"""Live check of WikiScope against the real Wikimedia APIs. Run from the backend folder
with the backend running on port 8000:  python live_smoke.py"""
import json, sys, time
import httpx

B = "http://127.0.0.1:8000"
c = httpx.Client(timeout=120)
ok = True

def step(name, fn):
    global ok
    t = time.time()
    try:
        out = fn()
        print(f"PASS {name} ({time.time()-t:.1f}s): {out}")
    except Exception as e:
        ok = False
        print(f"FAIL {name} ({time.time()-t:.1f}s): {type(e).__name__}: {e}")

def get(path, **params):
    r = c.get(B + path, params=params); r.raise_for_status(); return r.json()

def post(path, body):
    r = c.post(B + path, json=body)
    if r.status_code >= 400: raise RuntimeError(f"{r.status_code} {r.text[:300]}")
    return r.json()

state = {}
step("health", lambda: get("/health"))
def places():
    res = get("/api/v1/places/search", q="Lagos State")
    state["lagos"] = next((p for p in res if "nigeria" in p["description"].lower()), res[0])
    state["kano"] = get("/api/v1/places/search", q="Kano State")[0]
    return state["lagos"], state["kano"]
step("place search", places)
for et in ["people", "places", "organizations", "events"]:
    step(f"coverage {et} Lagos", lambda et=et: get("/api/v1/coverage", location_qid=state["lagos"]["id"], entity_type=et, languages="en,yo,ha,ig"))
step("label gaps people Lagos", lambda: [(i["label"], i["missing"]) for i in get("/api/v1/label-gaps", location_qid=state["lagos"]["id"], entity_type="people", languages="yo,ha,ig", limit=5)["items"]])
def report_place():
    r = post("/api/v1/gap-reports", {"topic": "People from Lagos State", "location_qid": state["lagos"]["id"], "entity_type": "people", "source_language": "en", "target_language": "yo", "limit": 5})
    state["item"] = next((i for i in r["items"] if i["evidence"].get("source_title")), None)
    return r["counts"], [(i["title"], i["score"], i["evidence"]["source_reference_count"]) for i in r["items"]]
step("report by place (people, yo)", report_place)
step("report by place (places, Kano, ha)", lambda: post("/api/v1/gap-reports", {"topic": "Places in Kano", "location_qid": state["kano"]["id"], "entity_type": "places", "source_language": "en", "target_language": "ha", "limit": 5})["counts"])
step("report by topic", lambda: post("/api/v1/gap-reports", {"topic": "Nigerian musicians", "wiki": "enwiki", "source_language": "en", "target_language": "ig", "limit": 5})["counts"])
def draft():
    d = post("/api/v1/drafts", {"title": state["item"]["evidence"]["source_title"] if state.get("item") else "Fela Kuti", "source_language": "en", "target_language": "yo", "qid": (state.get("item") or {}).get("qid")})
    return {"machine_translated": d["machine_translated"], "warnings": d["warnings"], "first_paragraph": d["translated_paragraphs"][0][:200]}
step("draft with MinT (yo)", draft)
step("draft with MinT (ha)", lambda: post("/api/v1/drafts", {"title": "Kano", "target_language": "ha"})["translated_paragraphs"][0][:200])
print("ALL PASSED" if ok else "SOME CHECKS FAILED")
