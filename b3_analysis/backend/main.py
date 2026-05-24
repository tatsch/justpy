"""
B3 Financial Analysis System - FastAPI backend.
"""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, BackgroundTasks, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import duckdb

from database import init_db, get_db
from routers import companies, financials, news
from scheduler import start_scheduler, run_daily_news_sync
from services.cvm_downloader import download_years
from services.cvm_parser import upsert_rows

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    start_scheduler()
    yield


app = FastAPI(
    title="B3 Financial Analysis API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(companies.router)
app.include_router(financials.router)
app.include_router(news.router)


# ── Sync endpoints ──────────────────────────────────────────────────────────


class SyncRequest(BaseModel):
    years: list[int] = [2022, 2023, 2024]
    report_type: str = "DFP"  # DFP or ITR


@app.post("/sync/cvm")
async def sync_cvm(req: SyncRequest, background_tasks: BackgroundTasks):
    """Trigger CVM data download in the background."""
    background_tasks.add_task(_run_cvm_sync, req.years, req.report_type)
    return {"status": "started", "years": req.years, "report_type": req.report_type}


async def _run_cvm_sync(years: list[int], report_type: str):
    from database import DB_PATH
    logger.info("CVM sync started: %s %s", report_type, years)
    rows = await download_years(years, report_type)
    conn = duckdb.connect(DB_PATH)
    try:
        n = upsert_rows(conn, rows)
        logger.info("CVM sync complete: %d rows upserted", n)
    finally:
        conn.close()


@app.post("/sync/news")
async def sync_news(background_tasks: BackgroundTasks):
    """Trigger news sync manually."""
    background_tasks.add_task(run_daily_news_sync)
    return {"status": "started"}


@app.get("/health")
def health():
    return {"status": "ok"}
