import os
from contextlib import contextmanager
from dotenv import load_dotenv
from mysql.connector import pooling

load_dotenv()

pool = pooling.MySQLConnectionPool(
    pool_name="perpus_pool",
    pool_size=5,
    host=os.getenv("DB_HOST", "localhost"),
    user=os.getenv("DB_USER", "root"),
    password=os.getenv("DB_PASS", ""),
    database=os.getenv("DB_NAME", "db_perpustakaan"),
    charset="utf8mb4",
    autocommit=True,
)


def get_conn():
    return pool.get_connection()


@contextmanager
def transaksi():
    """Context manager untuk transaksi ACID; otomatis commit atau rollback."""
    conn = get_conn()
    conn.autocommit = False
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.autocommit = True
        conn.close()