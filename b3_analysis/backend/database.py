import duckdb
import os
from contextlib import contextmanager

DB_PATH = os.environ.get("DB_PATH", os.path.join(os.path.dirname(__file__), "../data/financial.db"))


@contextmanager
def get_db_connection():
    conn = duckdb.connect(DB_PATH)
    try:
        yield conn
    finally:
        conn.close()


def get_db():
    with get_db_connection() as conn:
        yield conn


def init_db():
    os.makedirs(os.path.dirname(os.path.abspath(DB_PATH)), exist_ok=True)
    conn = duckdb.connect(DB_PATH)

    conn.execute("""
        CREATE TABLE IF NOT EXISTS companies (
            cnpj       VARCHAR PRIMARY KEY,
            name       VARCHAR NOT NULL,
            ticker     VARCHAR,
            sector     VARCHAR,
            subsector  VARCHAR,
            updated_at TIMESTAMP DEFAULT now()
        )
    """)

    conn.execute("""
        CREATE TABLE IF NOT EXISTS financial_facts (
            cnpj           VARCHAR  NOT NULL,
            company_name   VARCHAR,
            report_type    VARCHAR,
            statement      VARCHAR,
            account_code   VARCHAR  NOT NULL,
            account_name   VARCHAR  NOT NULL,
            period_end     DATE     NOT NULL,
            value          DOUBLE,
            scale          BIGINT   DEFAULT 1000,
            is_consolidated BOOLEAN DEFAULT TRUE,
            created_at     TIMESTAMP DEFAULT now(),
            PRIMARY KEY (cnpj, statement, account_code, period_end, is_consolidated)
        )
    """)

    conn.execute("""
        CREATE TABLE IF NOT EXISTS news_items (
            id              VARCHAR PRIMARY KEY,
            company_cnpj    VARCHAR,
            company_ticker  VARCHAR,
            company_name    VARCHAR NOT NULL,
            title           VARCHAR NOT NULL,
            link            VARCHAR NOT NULL,
            published_at    TIMESTAMP,
            source          VARCHAR,
            sentiment       VARCHAR,
            sentiment_score DOUBLE,
            summary         VARCHAR,
            fetched_at      TIMESTAMP DEFAULT now()
        )
    """)

    conn.execute("""
        CREATE TABLE IF NOT EXISTS sync_log (
            id                BIGINT,
            sync_type         VARCHAR NOT NULL,
            started_at        TIMESTAMP DEFAULT now(),
            completed_at      TIMESTAMP,
            status            VARCHAR,
            records_processed INTEGER,
            error_message     VARCHAR
        )
    """)

    conn.execute("""
        CREATE SEQUENCE IF NOT EXISTS sync_log_seq START 1
    """)

    conn.close()
