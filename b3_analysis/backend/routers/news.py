from fastapi import APIRouter, Depends, Query, HTTPException
from pydantic import BaseModel
from datetime import datetime
import duckdb

from database import get_db
from services.news_fetcher import fetch_news
from services.sentiment import analyze_news

router = APIRouter(prefix="/news", tags=["news"])


class NewsItem(BaseModel):
    id: str
    company_cnpj: str | None
    company_ticker: str | None
    company_name: str
    title: str
    link: str
    published_at: datetime | None
    source: str | None
    sentiment: str | None
    sentiment_score: float | None
    summary: str | None
    fetched_at: datetime | None


@router.get("", response_model=list[NewsItem])
def list_news(
    cnpj: str | None = None,
    ticker: str | None = None,
    sentiment: str | None = Query(None, regex="^(positive|negative|neutral)$"),
    limit: int = Query(50, le=200),
    conn: duckdb.DuckDBPyConnection = Depends(get_db),
):
    filters = ["1=1"]
    params = []

    if cnpj:
        filters.append("company_cnpj = ?")
        params.append(cnpj)
    if ticker:
        filters.append("lower(company_ticker) = lower(?)")
        params.append(ticker)
    if sentiment:
        filters.append("sentiment = ?")
        params.append(sentiment)

    params.append(limit)
    rows = conn.execute(f"""
        SELECT id, company_cnpj, company_ticker, company_name, title, link,
               published_at, source, sentiment, sentiment_score, summary, fetched_at
        FROM news_items
        WHERE {' AND '.join(filters)}
        ORDER BY published_at DESC NULLS LAST
        LIMIT ?
    """, params).fetchall()

    return [
        NewsItem(
            id=r[0], company_cnpj=r[1], company_ticker=r[2], company_name=r[3],
            title=r[4], link=r[5], published_at=r[6], source=r[7],
            sentiment=r[8], sentiment_score=r[9], summary=r[10], fetched_at=r[11],
        )
        for r in rows
    ]


@router.post("/fetch/{cnpj}")
async def fetch_company_news(
    cnpj: str,
    conn: duckdb.DuckDBPyConnection = Depends(get_db),
):
    """Fetch and analyze news for a specific company on demand."""
    row = conn.execute("SELECT name, ticker FROM companies WHERE cnpj = ?", [cnpj]).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Company not found")

    name, ticker = row
    items = await fetch_news(name, ticker, max_items=20)
    if not items:
        return {"fetched": 0}

    items = await analyze_news(items)

    for item in items:
        item["company_cnpj"] = cnpj
        conn.execute("""
            INSERT INTO news_items
                (id, company_cnpj, company_ticker, company_name, title, link,
                 published_at, source, sentiment, sentiment_score, summary)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
                sentiment = excluded.sentiment,
                sentiment_score = excluded.sentiment_score,
                summary = excluded.summary
        """, [
            item["id"], item["company_cnpj"], item["company_ticker"],
            item["company_name"], item["title"], item["link"],
            item["published_at"], item["source"],
            item["sentiment"], item["sentiment_score"], item["summary"],
        ])

    return {"fetched": len(items)}


@router.get("/stats")
def news_stats(conn: duckdb.DuckDBPyConnection = Depends(get_db)):
    row = conn.execute("""
        SELECT
            count(*) as total,
            count_if(sentiment = 'positive') as positive,
            count_if(sentiment = 'negative') as negative,
            count_if(sentiment = 'neutral') as neutral
        FROM news_items
    """).fetchone()
    return {"total": row[0], "positive": row[1], "negative": row[2], "neutral": row[3]}
