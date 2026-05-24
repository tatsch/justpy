"""
Financial data endpoints: time series, comparison, available metrics.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from pydantic import BaseModel
from datetime import date
import duckdb

from database import get_db

router = APIRouter(prefix="/financials", tags=["financials"])

# Curated set of commonly compared financial metrics with their CVM account codes.
# Using consolidated (con) statements as primary source.
METRICS_CATALOG = {
    "receita_liquida": {
        "label": "Receita Líquida",
        "statement": "DRE",
        "code": "3.01",
        "unit": "R$ mil",
    },
    "lucro_bruto": {
        "label": "Lucro Bruto",
        "statement": "DRE",
        "code": "3.03",
        "unit": "R$ mil",
    },
    "ebit": {
        "label": "EBIT",
        "statement": "DRE",
        "code": "3.05",
        "unit": "R$ mil",
    },
    "lucro_liquido": {
        "label": "Lucro Líquido",
        "statement": "DRE",
        "code": "3.11",
        "unit": "R$ mil",
    },
    "ativo_total": {
        "label": "Ativo Total",
        "statement": "BPA",
        "code": "1",
        "unit": "R$ mil",
    },
    "caixa": {
        "label": "Caixa e Equiv.",
        "statement": "BPA",
        "code": "1.01.01",
        "unit": "R$ mil",
    },
    "patrimonio_liquido": {
        "label": "Patrimônio Líquido",
        "statement": "BPP",
        "code": "2.03",
        "unit": "R$ mil",
    },
    "divida_bruta_cp": {
        "label": "Dívida Bruta CP",
        "statement": "BPP",
        "code": "2.01.04",
        "unit": "R$ mil",
    },
    "divida_bruta_lp": {
        "label": "Dívida Bruta LP",
        "statement": "BPP",
        "code": "2.02.01",
        "unit": "R$ mil",
    },
    "fcx_operacional": {
        "label": "FCX Operacional",
        "statement": "DFC_MD",
        "code": "6.01",
        "unit": "R$ mil",
    },
}


class MetricMeta(BaseModel):
    key: str
    label: str
    statement: str
    code: str
    unit: str


class TimeSeriesPoint(BaseModel):
    period_end: date
    value: float
    value_scaled: float


class CompanyTimeSeries(BaseModel):
    cnpj: str
    company_name: str
    metric: str
    points: list[TimeSeriesPoint]


class ComparisonPoint(BaseModel):
    cnpj: str
    company_name: str
    period_end: date
    value: float
    value_scaled: float


@router.get("/metrics", response_model=list[MetricMeta])
def list_metrics():
    return [MetricMeta(key=k, **v) for k, v in METRICS_CATALOG.items()]


@router.get("/timeseries/{cnpj}/{metric_key}", response_model=CompanyTimeSeries)
def get_timeseries(
    cnpj: str,
    metric_key: str,
    consolidated: bool = True,
    conn: duckdb.DuckDBPyConnection = Depends(get_db),
):
    meta = METRICS_CATALOG.get(metric_key)
    if not meta:
        raise HTTPException(status_code=404, detail=f"Unknown metric: {metric_key}")

    rows = conn.execute("""
        SELECT f.period_end, f.value, f.scale, c.name
        FROM financial_facts f
        JOIN companies c ON c.cnpj = f.cnpj
        WHERE f.cnpj = ?
          AND f.statement = ?
          AND f.account_code = ?
          AND f.is_consolidated = ?
        ORDER BY f.period_end
    """, [cnpj, meta["statement"], meta["code"], consolidated]).fetchall()

    if not rows:
        raise HTTPException(status_code=404, detail="No data found")

    company_name = rows[0][3]
    points = [
        TimeSeriesPoint(period_end=r[0], value=r[1], value_scaled=r[1] * r[2])
        for r in rows
    ]
    return CompanyTimeSeries(cnpj=cnpj, company_name=company_name, metric=metric_key, points=points)


@router.get("/compare/{metric_key}", response_model=list[ComparisonPoint])
def compare_companies(
    metric_key: str,
    cnpjs: str = Query(..., description="Comma-separated CNPJ list"),
    period_end: date | None = None,
    consolidated: bool = True,
    conn: duckdb.DuckDBPyConnection = Depends(get_db),
):
    meta = METRICS_CATALOG.get(metric_key)
    if not meta:
        raise HTTPException(status_code=404, detail=f"Unknown metric: {metric_key}")

    cnpj_list = [c.strip() for c in cnpjs.split(",") if c.strip()]

    if period_end:
        rows = conn.execute("""
            SELECT f.cnpj, c.name, f.period_end, f.value, f.scale
            FROM financial_facts f
            JOIN companies c ON c.cnpj = f.cnpj
            WHERE f.cnpj IN ({})
              AND f.statement = ?
              AND f.account_code = ?
              AND f.is_consolidated = ?
              AND f.period_end = ?
            ORDER BY f.value DESC
        """.format(",".join(["?"] * len(cnpj_list))),
            cnpj_list + [meta["statement"], meta["code"], consolidated, period_end]
        ).fetchall()
    else:
        # Latest period per company
        rows = conn.execute("""
            SELECT f.cnpj, c.name, f.period_end, f.value, f.scale
            FROM financial_facts f
            JOIN companies c ON c.cnpj = f.cnpj
            WHERE f.cnpj IN ({})
              AND f.statement = ?
              AND f.account_code = ?
              AND f.is_consolidated = ?
              AND (f.cnpj, f.period_end) IN (
                  SELECT cnpj, max(period_end)
                  FROM financial_facts
                  WHERE statement = ? AND account_code = ? AND is_consolidated = ?
                    AND cnpj IN ({})
                  GROUP BY cnpj
              )
            ORDER BY f.value DESC
        """.format(
            ",".join(["?"] * len(cnpj_list)),
            ",".join(["?"] * len(cnpj_list)),
        ),
            cnpj_list + [meta["statement"], meta["code"], consolidated,
                         meta["statement"], meta["code"], consolidated] + cnpj_list
        ).fetchall()

    return [
        ComparisonPoint(cnpj=r[0], company_name=r[1], period_end=r[2], value=r[3], value_scaled=r[3] * r[4])
        for r in rows
    ]


@router.get("/periods/{cnpj}")
def get_available_periods(
    cnpj: str,
    consolidated: bool = True,
    conn: duckdb.DuckDBPyConnection = Depends(get_db),
):
    rows = conn.execute("""
        SELECT DISTINCT period_end FROM financial_facts
        WHERE cnpj = ? AND is_consolidated = ?
        ORDER BY period_end DESC
    """, [cnpj, consolidated]).fetchall()
    return [r[0] for r in rows]


@router.get("/summary/{cnpj}")
def get_company_summary(
    cnpj: str,
    consolidated: bool = True,
    conn: duckdb.DuckDBPyConnection = Depends(get_db),
):
    """Return latest value for all curated metrics for a company."""
    results = {}
    for key, meta in METRICS_CATALOG.items():
        row = conn.execute("""
            SELECT value, scale, period_end FROM financial_facts
            WHERE cnpj = ? AND statement = ? AND account_code = ? AND is_consolidated = ?
            ORDER BY period_end DESC LIMIT 1
        """, [cnpj, meta["statement"], meta["code"], consolidated]).fetchone()
        if row:
            results[key] = {
                "value": row[0],
                "value_scaled": row[0] * row[1],
                "period_end": str(row[2]),
                "label": meta["label"],
                "unit": meta["unit"],
            }
    return results
