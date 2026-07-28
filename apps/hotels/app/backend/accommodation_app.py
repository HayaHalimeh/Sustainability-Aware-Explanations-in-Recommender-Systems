import sys
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
sys.path.insert(0, PROJECT_ROOT)

import logging
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
import sqlite3, json, uuid
from datetime import datetime, timezone

from kb_recommender import KnowledgeBasedRecommender, recommend_cohesive_2v2
from explanations_generator import ExplanationGenerator

# -----------------------
# Logging setup
# -----------------------
from logging.handlers import RotatingFileHandler
LOG_FILE = os.path.abspath("backend/accommodation.log")

file_handler = RotatingFileHandler(
    LOG_FILE,
    maxBytes=5_000_000,
    backupCount=3,
)

logging.basicConfig(
    level=logging.DEBUG,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    handlers=[file_handler],
)

logger = logging.getLogger("recommender-api")
logger.propagate = False

# -----------------------
# DB
# -----------------------
DB_PATH = os.path.abspath(f"backend/{os.getenv('CONDITION', 'runs')}_runs.sqlite")


# print paths at startup to debug
print(f"BASE_DIR     = {BASE_DIR}")
print(f"PROJECT_ROOT = {PROJECT_ROOT}")
print(f"Looking for  = {os.path.join(PROJECT_ROOT, 'data', 'sustainable_accomodations.csv')}")
def init_db():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("""
    CREATE TABLE IF NOT EXISTS study_runs (
      run_id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      time_to_submit_ms INTEGER,
      preferences TEXT,
      ranked_features TEXT,
      overlap_signature TEXT,
      recommendations TEXT,
      recommendation_order TEXT,
      selected_recommendation TEXT,
      shown_sustainability_order TEXT,
      selected_is_sustainable INTEGER,
      time_per_step TEXT,
      survey_responses TEXT,
      demographics TEXT,
      open_feedback TEXT,
      consent TEXT,
      display_assignments TEXT,
      selected_hotel_name TEXT,
      selected_image TEXT
    )
    """)
    conn.commit()
    for col, col_type in [("open_feedback", "TEXT"), ("consent", "TEXT"), ("time_to_submit_ms", "INTEGER"), ("display_assignments", "TEXT"), ("selected_hotel_name", "TEXT"), ("selected_image", "TEXT")]:
        try:
            cur.execute(f"ALTER TABLE study_runs ADD COLUMN {col} {col_type}")
            conn.commit()
        except sqlite3.OperationalError:
            pass
    conn.close()

def insert_run(row: dict) -> dict:
    run_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    columns = [
        "run_id", "created_at", "time_to_submit_ms",
        "preferences", "ranked_features", "overlap_signature",
        "recommendations", "recommendation_order", "selected_recommendation",
        "shown_sustainability_order", "selected_is_sustainable",
        "time_per_step", "survey_responses", "demographics",
        "open_feedback", "consent", "display_assignments",
        "selected_hotel_name", "selected_image",
    ]

    values = (
        run_id,
        created_at,
        row.get("timeToSubmitMs"),
        json.dumps(row.get("preferences", {})),
        json.dumps(row.get("rankedFeatures", [])),
        row.get("overlapSignature"),
        json.dumps(row.get("recommendations", [])),
        json.dumps(row.get("recommendationOrder", [])),
        None if row.get("selectedRecommendation") is None else str(row.get("selectedRecommendation")),
        json.dumps(row.get("shownSustainabilityOrder", [])),
        None if row.get("selectedIsSustainable") is None else int(bool(row.get("selectedIsSustainable"))),
        json.dumps(row.get("timePerStep", {})),
        json.dumps(row.get("surveyResponses", {})),
        json.dumps(row.get("demographics", {})),
        row.get("openFeedback") or "",
        json.dumps(row.get("consent", {})),
        json.dumps(row.get("displayAssignments", {})),
        row.get("selectedHotelName"),
        row.get("selectedImage"),
    )

    placeholders = ",".join(["?"] * len(columns))
    sql = f"INSERT INTO study_runs ({','.join(columns)}) VALUES ({placeholders})"

    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute(sql, values)
    conn.commit()
    conn.close()

    return {"run_id": run_id, "created_at": created_at}

# -----------------------
# FastAPI app
# -----------------------
app = FastAPI(title="Hotel Recommender API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount(
    "/images",
    StaticFiles(directory=os.path.join(PROJECT_ROOT, "data", "images")),
    name="images",
)

# -----------------------
# Pydantic request models
# -----------------------
class RecommendRequest(BaseModel):
    user_preferences: Dict[str, Any] = Field(..., description="Selected facilities keyed by facility name, value=True")
    ranked_features: List[str] = Field(..., description="Up to 6 facilities ranked most important first")
    candidate_pool_size: int = 30
    min_score: float = 1.0


class RecommendWithExplanationsRequest(RecommendRequest):
    product_features: List[str] = Field(..., description="Which item columns to include in the explanation")
    item_domain: str = "hotel"
    sustainable_prompt_style: str = "generic"  # "generic" | "neutral" | "mechanism"
    mechanism: Optional[str] = None
    mechanism_description: Optional[str] = None
    max_explanations: int = 6


class StudyRunPayload(BaseModel):
    timeToSubmitMs: Optional[int] = None
    preferences: Dict[str, Any] = {}
    rankedFeatures: List[str] = []
    overlapSignature: Optional[str] = None
    recommendations: List[Dict[str, Any]] = []
    recommendationOrder: List[Any] = []
    selectedRecommendation: Optional[Any] = None
    shownSustainabilityOrder: List[Any] = []
    selectedIsSustainable: Optional[bool] = None
    timePerStep: Dict[str, Any] = {}
    surveyResponses: Dict[str, Any] = {}
    demographics: Dict[str, Any] = {}
    openFeedback: Optional[str] = None
    consent: Dict[str, Any] = {}
    displayAssignments: Dict[str, Any] = {}
    selectedHotelName: Optional[str] = None
    selectedImage: Optional[str] = None

# -----------------------
# Hotel facility features
# -----------------------
ATTR_COLS = [
    'distance_label',
    'Air conditioning', 'Bar',
    'Course or trainer offers in the area of fitness',
    'Elevator', 'Fully wheelchair accessible', 'Garage/parking lot',
    'Garden', 'Jacuzzi', 'Massage', 'Pool',
    'Minibar/refrigerator',
    'Pets allowed', 'Restaurant', 'Co working space',
    'Sauna', 'Smart TV (streaming)', 'Wi-Fi',
]

# Weights: rank 1→1.0, rank 2→0.8, rank 3→0.6, rank 4→0.4, rank 5→0.2, rank 6→0.2
# Any feature beyond ranked ones → 0.1 (always lower than ranked)
def build_rank_to_weight(ranked_features: List[str]) -> Dict[int, float]:
    rank_to_weight = {
        i: max(0.2, 1.0 - (i * 0.2))
        for i in range(len(ranked_features))
    }
    for i in range(len(ranked_features), len(ATTR_COLS)):
        rank_to_weight[i] = 0.1
    return rank_to_weight

# -----------------------
# Load data once
# -----------------------
sus_df = pd.read_csv(
    os.path.join(PROJECT_ROOT, "data", "sustainable_accommodations.csv")
)
nonsus_df = pd.read_csv(
    os.path.join(PROJECT_ROOT, "data", "regular_accommodations.csv")
)

sus_recommender:    Optional[KnowledgeBasedRecommender] = None
nonsus_recommender: Optional[KnowledgeBasedRecommender] = None
explainer:          Optional[ExplanationGenerator]      = None


@app.on_event("startup")
def _startup() -> None:
    global sus_recommender, nonsus_recommender, explainer
    init_db()

    logger.info("Initializing hotel recommenders...")

    sus_recommender = KnowledgeBasedRecommender(
        items_df=sus_df,
        elicited_features=ATTR_COLS,   # ← hotel facilities
    )
    nonsus_recommender = KnowledgeBasedRecommender(
        items_df=nonsus_df,
        elicited_features=ATTR_COLS,   # ← hotel facilities
    )
    explainer = ExplanationGenerator(model="claude-sonnet-4-6", max_tokens=100)

    logger.info("Startup complete. %d sustainable | %d regular hotels loaded.",
                len(sus_df), len(nonsus_df))


# -----------------------
# Helpers
# -----------------------
def df_to_records(df: pd.DataFrame) -> List[Dict[str, Any]]:
    return df.where(pd.notnull(df), None).to_dict(orient="records")


# -----------------------
# Endpoints
# -----------------------
@app.get("/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.post("/recommend")
def recommend(req: RecommendRequest) -> Dict[str, Any]:
    assert sus_recommender and nonsus_recommender

    logger.info("Received /recommend request")
    logger.debug(f"user_preferences={req.user_preferences}")
    logger.debug(f"ranked_features={req.ranked_features}")

    rank_to_weight = build_rank_to_weight(req.ranked_features)

    final4 = recommend_cohesive_2v2(
        sus_recommender    = sus_recommender,
        nonsus_recommender = nonsus_recommender,
        user_preferences   = req.user_preferences,
        ranked_features    = req.ranked_features,
        rank_to_weight     = rank_to_weight,
        candidate_pool_size = req.candidate_pool_size,
        min_score          = req.min_score,
        constraint_topN_ladder = [6, 5, 4, 3, 2, 1],  # ← try largest signature first
        overlapping_col    = "overlapping_features",
    )

    logger.info("Generated %d recommendations", len(final4))
    logger.debug("Final4 preview:\n%s", final4.head().to_string())

    return {
        "count": int(len(final4)),
        "items": df_to_records(final4),
    }


@app.post("/recommend-with-explanations")
def recommend_with_explanations(req: RecommendWithExplanationsRequest) -> Dict[str, Any]:
    assert sus_recommender and nonsus_recommender and explainer

    logger.info("Received /recommend-with-explanations request")
    logger.debug(f"user_preferences={req.user_preferences}")
    logger.debug(f"ranked_features={req.ranked_features}")
    logger.debug(f"mechanism={req.mechanism}")

    rank_to_weight = build_rank_to_weight(req.ranked_features)

    final4 = recommend_cohesive_2v2(
        sus_recommender    = sus_recommender,
        nonsus_recommender = nonsus_recommender,
        user_preferences   = req.user_preferences,
        ranked_features    = req.ranked_features,
        rank_to_weight     = rank_to_weight,
        candidate_pool_size = req.candidate_pool_size,
        min_score          = req.min_score,
        constraint_topN_ladder = [6, 5, 4, 3, 2, 1],  # ← try largest signature first
        overlapping_col    = "overlapping_features",
    )

    final4 = final4.head(req.max_explanations)

    logger.info("Generating explanations for %d items", len(final4))

    final4_expl = explainer.explain_recommendations(
        final4,
        user_preferences       = req.user_preferences,
        product_features       = req.product_features,
        item_domain            = req.item_domain,
        sustainability_attribute_key= "sustainability_certification",
        sustainable_prompt_style = req.sustainable_prompt_style,
        mechanism              = req.mechanism,
        mechanism_description  = req.mechanism_description,
    )

    for idx, row in final4_expl.iterrows():
        logger.debug("---- ITEM %s PROMPT ----\n%s", idx, row.get("prompt"))
        logger.debug("---- ITEM %s EXPLANATION ----\n%s", idx, row.get("explanation"))

    return {
        "count": int(len(final4_expl)),
        "items": df_to_records(final4_expl),
    }


@app.post("/study-runs")
def save_study_run(payload: StudyRunPayload) -> Dict[str, Any]:
    logger.info("Received /study-runs submission")
    saved = insert_run(payload.model_dump())
    return saved