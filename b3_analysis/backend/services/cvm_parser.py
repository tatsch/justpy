"""
Parses raw CVM rows and inserts them into DuckDB.
CVM CSV columns: CNPJ_CIA, DENOM_CIA, DT_FIM_EXERC, CD_CONTA, DS_CONTA,
                 VL_CONTA, ESCALA_MOEDA, ORDEM_EXERC, _statement, _consolidated
"""
import logging
import duckdb
from datetime import datetime

logger = logging.getLogger(__name__)

SCALE_MAP = {"UNIDADE": 1, "MIL": 1000, "MILHÃO": 1_000_000}


def _scale(raw: str) -> int:
    return SCALE_MAP.get(str(raw).upper().strip(), 1000)


def _parse_value(v: str) -> float | None:
    try:
        return float(str(v).replace(",", "."))
    except (ValueError, TypeError):
        return None


def upsert_rows(conn: duckdb.DuckDBPyConnection, rows: list[dict]) -> int:
    """Parse and upsert CVM rows into financial_facts and companies tables."""
    if not rows:
        return 0

    company_seen: set[str] = set()
    fact_rows = []

    for r in rows:
        cnpj = str(r.get("CNPJ_CIA", "")).strip().replace(".", "").replace("/", "").replace("-", "")
        if not cnpj:
            continue

        name = str(r.get("DENOM_CIA", "")).strip()
        period_end = str(r.get("DT_FIM_EXERC", "")).strip()
        account_code = str(r.get("CD_CONTA", "")).strip()
        account_name = str(r.get("DS_CONTA", "")).strip()
        raw_value = r.get("VL_CONTA")
        scale = _scale(r.get("ESCALA_MOEDA", "MIL"))
        statement = str(r.get("_statement", "")).strip()
        is_con = bool(r.get("_consolidated", True))
        report_type = str(r.get("_report_type", "DFP")).strip()

        # Only use most recent period for each fiscal year (ORDEM_EXERC = ÚLTIMO)
        ordem = str(r.get("ORDEM_EXERC", "")).upper().strip()
        if ordem and "LTIMO" not in ordem:
            continue

        value = _parse_value(raw_value)
        if value is None:
            continue

        try:
            period_date = datetime.strptime(period_end, "%Y-%m-%d").date()
        except ValueError:
            continue

        if cnpj not in company_seen:
            company_seen.add(cnpj)
            conn.execute("""
                INSERT INTO companies (cnpj, name, updated_at)
                VALUES (?, ?, now())
                ON CONFLICT (cnpj) DO UPDATE SET name = excluded.name, updated_at = now()
            """, [cnpj, name])

        fact_rows.append((
            cnpj, name, report_type, statement,
            account_code, account_name, period_date,
            value, scale, is_con
        ))

    if fact_rows:
        conn.executemany("""
            INSERT INTO financial_facts
                (cnpj, company_name, report_type, statement, account_code,
                 account_name, period_end, value, scale, is_consolidated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (cnpj, statement, account_code, period_end, is_consolidated)
            DO UPDATE SET value = excluded.value, company_name = excluded.company_name
        """, fact_rows)

    logger.info("Upserted %d fact rows, %d companies", len(fact_rows), len(company_seen))
    return len(fact_rows)
