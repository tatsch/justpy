"""
Daily job scheduler: fetch news for all companies with tickers,
analyze sentiment, and store results.
"""
import logging
import duckdb
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from database import DB_PATH
from services.news_fetcher import fetch_news_batch
from services.sentiment import analyze_news

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def run_daily_news_sync():
    logger.info("Starting daily news sync...")
    conn = duckdb.connect(DB_PATH)
    try:
        companies = conn.execute("""
            SELECT cnpj, name, ticker FROM companies
            WHERE ticker IS NOT NULL
            ORDER BY name
        """).fetchall()

        if not companies:
            logger.warning("No companies with tickers found. Skipping news sync.")
            return

        company_list = [{"cnpj": r[0], "name": r[1], "ticker": r[2]} for r in companies]
        items = await fetch_news_batch(company_list, max_per_company=10)

        if not items:
            logger.info("No news items fetched.")
            return

        items = await analyze_news(items)

        inserted = 0
        for item in items:
            try:
                conn.execute("""
                    INSERT INTO news_items
                        (id, company_cnpj, company_ticker, company_name, title, link,
                         published_at, source, sentiment, sentiment_score, summary)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (id) DO NOTHING
                """, [
                    item["id"], item["company_cnpj"], item["company_ticker"],
                    item["company_name"], item["title"], item["link"],
                    item["published_at"], item["source"],
                    item["sentiment"], item["sentiment_score"], item["summary"],
                ])
                inserted += 1
            except Exception as e:
                logger.error("Failed to insert news item: %s", e)

        logger.info("Daily news sync complete. Inserted %d items.", inserted)
    finally:
        conn.close()


def start_scheduler():
    scheduler.add_job(
        run_daily_news_sync,
        CronTrigger(hour=8, minute=0),
        id="daily_news",
        replace_existing=True,
    )
    scheduler.start()
    logger.info("Scheduler started. Daily news sync at 08:00.")
