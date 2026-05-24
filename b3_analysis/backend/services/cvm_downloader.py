"""
Downloads structured financial data from CVM open data portal.
DFP = annual reports, ITR = quarterly reports.
"""
import os
import io
import zipfile
import logging
import httpx
from datetime import datetime

logger = logging.getLogger(__name__)

CVM_DFP_BASE = "https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/DFP/DADOS"
CVM_ITR_BASE = "https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/ITR/DADOS"

DATA_DIR = os.path.join(os.path.dirname(__file__), "../../data/raw")

STATEMENTS = ["BPA", "BPP", "DRE", "DFC_MD", "DFC_MI", "DVA"]
CONSOLIDATION = ["con", "ind"]


def _zip_url(base: str, year: int, report: str) -> str:
    prefix = "dfp" if "DFP" in base else "itr"
    return f"{base}/{prefix}_cia_aberta_{year}.zip"


def _csv_name(year: int, stmt: str, cons: str, is_dfp: bool) -> str:
    prefix = "dfp" if is_dfp else "itr"
    return f"{prefix}_cia_aberta_{stmt}_{cons}_{year}.csv"


async def download_year(year: int, report_type: str = "DFP") -> list[dict]:
    """Download and parse all statement CSVs for a given year."""
    base = CVM_DFP_BASE if report_type == "DFP" else CVM_ITR_BASE
    is_dfp = report_type == "DFP"
    url = _zip_url(base, year, report_type)

    os.makedirs(DATA_DIR, exist_ok=True)
    cache_path = os.path.join(DATA_DIR, f"{report_type.lower()}_{year}.zip")

    if os.path.exists(cache_path):
        logger.info("Using cached %s %d", report_type, year)
        with open(cache_path, "rb") as f:
            zip_data = f.read()
    else:
        logger.info("Downloading %s %d from CVM...", report_type, year)
        async with httpx.AsyncClient(timeout=120.0, follow_redirects=True) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            zip_data = resp.content
        with open(cache_path, "wb") as f:
            f.write(zip_data)

    rows = []
    with zipfile.ZipFile(io.BytesIO(zip_data)) as z:
        for stmt in STATEMENTS:
            for cons in CONSOLIDATION:
                name = _csv_name(year, stmt, cons, is_dfp)
                if name not in z.namelist():
                    continue
                with z.open(name) as f:
                    import pandas as pd
                    df = pd.read_csv(f, sep=";", encoding="latin1", dtype=str)
                    df["_statement"] = stmt
                    df["_consolidated"] = cons == "con"
                    df["_report_type"] = report_type
                    rows.append(df)

    if not rows:
        return []

    import pandas as pd
    combined = pd.concat(rows, ignore_index=True)
    return combined.to_dict("records")


async def download_years(years: list[int], report_type: str = "DFP") -> list[dict]:
    all_rows = []
    for year in years:
        try:
            rows = await download_year(year, report_type)
            all_rows.extend(rows)
            logger.info("Downloaded %d rows for %s %d", len(rows), report_type, year)
        except Exception as e:
            logger.error("Failed %s %d: %s", report_type, year, e)
    return all_rows
