"""
Fetches company news from Google News RSS (free, no API key required).
Returns structured news items ready for sentiment analysis.
"""
import hashlib
import logging
import feedparser
import httpx
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

logger = logging.getLogger(__name__)

GNEWS_RSS = "https://news.google.com/rss/search?q={query}&hl=pt-BR&gl=BR&ceid=BR:pt"


def _build_id(link: str) -> str:
    return hashlib.md5(link.encode()).hexdigest()


def _parse_date(entry) -> datetime | None:
    for field in ("published", "updated"):
        val = getattr(entry, field, None)
        if val:
            try:
                return parsedate_to_datetime(val).astimezone(timezone.utc).replace(tzinfo=None)
            except Exception:
                pass
    return None


async def fetch_news(company_name: str, ticker: str | None = None, max_items: int = 20) -> list[dict]:
    query = f'"{company_name}"' if " " in company_name else company_name
    if ticker:
        query = f"{query} OR {ticker} B3"
    url = GNEWS_RSS.format(query=query.replace(" ", "+"))

    try:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            resp = await client.get(url, headers={"User-Agent": "Mozilla/5.0"})
            resp.raise_for_status()
            feed = feedparser.parse(resp.text)
    except Exception as e:
        logger.error("News fetch failed for %s: %s", company_name, e)
        return []

    items = []
    for entry in feed.entries[:max_items]:
        pub = _parse_date(entry)
        items.append({
            "id": _build_id(entry.get("link", entry.get("title", ""))),
            "company_name": company_name,
            "company_ticker": ticker,
            "title": entry.get("title", "").strip(),
            "link": entry.get("link", "").strip(),
            "published_at": pub,
            "source": entry.get("source", {}).get("title", "Google News"),
            "sentiment": None,
            "sentiment_score": None,
            "summary": None,
        })

    return items


async def fetch_news_batch(companies: list[dict], max_per_company: int = 10) -> list[dict]:
    all_items = []
    for company in companies:
        items = await fetch_news(
            company["name"],
            company.get("ticker"),
            max_per_company,
        )
        for item in items:
            item["company_cnpj"] = company.get("cnpj")
        all_items.extend(items)
    return all_items
