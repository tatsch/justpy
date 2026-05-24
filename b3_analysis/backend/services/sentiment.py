"""
Sentiment analysis for Brazilian financial news using Claude API.
Batches requests for efficiency.
"""
import os
import json
import logging
import anthropic

logger = logging.getLogger(__name__)

client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

SYSTEM_PROMPT = """Você é um analista financeiro especializado no mercado brasileiro.
Analise o sentimento de notícias financeiras sobre empresas listadas na B3.

Para cada notícia, responda APENAS com JSON válido no formato:
{"sentiment": "positive"|"negative"|"neutral", "score": <float entre -1.0 e 1.0>, "summary": "<resumo em 1 frase>"}

Critérios:
- positive: lucro, crescimento, expansão, dividendos, resultado acima do esperado, novos contratos
- negative: prejuízo, queda, endividamento, investigação, resultado abaixo do esperado, layoffs
- neutral: comunicados rotineiros, assembleias, mudanças sem impacto claro
"""


async def analyze_batch(news_items: list[dict]) -> list[dict]:
    """Analyze sentiment for a batch of news items. Returns items with sentiment filled in."""
    if not news_items:
        return []

    titles = [f"{i+1}. {item['title']}" for i, item in enumerate(news_items)]
    prompt = "Analise o sentimento de cada notícia abaixo:\n\n" + "\n".join(titles)
    prompt += f"\n\nResponda com um array JSON de {len(news_items)} objetos na mesma ordem."

    try:
        message = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=1024,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        )
        raw = message.content[0].text.strip()
        # Strip markdown code fences if present
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        results = json.loads(raw)
        if not isinstance(results, list):
            results = [results]
    except Exception as e:
        logger.error("Sentiment analysis failed: %s", e)
        return news_items

    for i, item in enumerate(news_items):
        if i < len(results):
            r = results[i]
            item["sentiment"] = r.get("sentiment", "neutral")
            item["sentiment_score"] = float(r.get("score", 0.0))
            item["summary"] = r.get("summary", "")

    return news_items


async def analyze_news(news_items: list[dict], batch_size: int = 10) -> list[dict]:
    """Analyze sentiment in batches of batch_size."""
    results = []
    for i in range(0, len(news_items), batch_size):
        batch = news_items[i : i + batch_size]
        analyzed = await analyze_batch(batch)
        results.extend(analyzed)
    return results
