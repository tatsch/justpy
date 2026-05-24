from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
import duckdb

from database import get_db

router = APIRouter(prefix="/companies", tags=["companies"])


class Company(BaseModel):
    cnpj: str
    name: str
    ticker: str | None
    sector: str | None
    subsector: str | None


@router.get("", response_model=list[Company])
def list_companies(
    q: str | None = Query(None, description="Filter by name or ticker"),
    limit: int = Query(100, le=500),
    conn: duckdb.DuckDBPyConnection = Depends(get_db),
):
    if q:
        rows = conn.execute("""
            SELECT cnpj, name, ticker, sector, subsector FROM companies
            WHERE lower(name) LIKE lower(?) OR lower(ticker) LIKE lower(?)
            ORDER BY name LIMIT ?
        """, [f"%{q}%", f"%{q}%", limit]).fetchall()
    else:
        rows = conn.execute("""
            SELECT cnpj, name, ticker, sector, subsector FROM companies
            ORDER BY name LIMIT ?
        """, [limit]).fetchall()

    return [Company(cnpj=r[0], name=r[1], ticker=r[2], sector=r[3], subsector=r[4]) for r in rows]


@router.get("/{cnpj}", response_model=Company)
def get_company(cnpj: str, conn: duckdb.DuckDBPyConnection = Depends(get_db)):
    row = conn.execute("""
        SELECT cnpj, name, ticker, sector, subsector FROM companies WHERE cnpj = ?
    """, [cnpj]).fetchone()
    if not row:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Company not found")
    return Company(cnpj=row[0], name=row[1], ticker=row[2], sector=row[3], subsector=row[4])


@router.patch("/{cnpj}/ticker")
def update_ticker(cnpj: str, ticker: str, conn: duckdb.DuckDBPyConnection = Depends(get_db)):
    conn.execute("UPDATE companies SET ticker = ? WHERE cnpj = ?", [ticker.upper(), cnpj])
    return {"ok": True}
