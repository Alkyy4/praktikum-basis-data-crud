import os
from datetime import date
from flask import Flask, render_template, request, redirect, url_for, flash
from mysql.connector import Error
from dotenv import load_dotenv

from db import get_conn, transaksi
from validators import ambil_input_buku, validasi_buku, tuple_buku, validasi_peminjaman

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "dev-secret-key")


@app.route("/")
def index():
    return redirect(url_for("buku_index"))


# ==================== MODUL BUKU ====================

@app.route("/buku/")
def buku_index():
    q = (request.args.get("q") or "").strip()
    conn = get_conn()
    try:
        cur = conn.cursor(dictionary=True)
        if q:
            like = f"%{q}%"
            cur.execute(
                "SELECT * FROM buku WHERE judul LIKE %s OR pengarang LIKE %s ORDER BY id_buku",
                (like, like),
            )
        else:
            cur.execute("SELECT * FROM buku ORDER BY id_buku")
        daftar = cur.fetchall()
    finally:
        conn.close()
    return render_template("buku/index.html", daftar=daftar, q=q)


@app.route("/buku/tambah", methods=["GET", "POST"])
def buku_tambah():
    buku = {"id_buku": "", "judul": "", "pengarang": "", "penerbit": "", "tahun_terbit": "", "stok": "0"}
    errors = []

    if request.method == "POST":
        buku = ambil_input_buku(request.form)
        errors = validasi_buku(buku)
        if not errors:
            conn = get_conn()
            try:
                cur = conn.cursor()
                cur.execute(
                    "INSERT INTO buku (id_buku, judul, pengarang, penerbit, tahun_terbit, stok) "
                    "VALUES (%s, %s, %s, %s, %s, %s)",
                    tuple_buku(buku, sertakan_id=True),
                )
                flash("Buku berhasil ditambahkan.", "success")
                return redirect(url_for("buku_index"))
            except Error as e:
                if e.errno == 1062:
                    errors.append("ID buku sudah digunakan.")
                else:
                    raise
            finally:
                conn.close()

    return render_template("buku/form.html", buku=buku, errors=errors, mode="tambah")


@app.route("/buku/<id_buku>/edit", methods=["GET", "POST"])
def buku_edit(id_buku):
    conn = get_conn()
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT * FROM buku WHERE id_buku = %s", (id_buku,))
        buku = cur.fetchone()
    finally:
        conn.close()

    if not buku:
        flash("Buku tidak ditemukan.", "warning")
        return redirect(url_for("buku_index"))

    buku = {k: ("" if v is None else str(v)) for k, v in buku.items()}
    errors = []

    if request.method == "POST":
        buku = ambil_input_buku(request.form)
        buku["id_buku"] = id_buku
        errors = validasi_buku(buku)
        if not errors:
            conn = get_conn()
            try:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE buku SET judul=%s, pengarang=%s, penerbit=%s, tahun_terbit=%s, stok=%s "
                    "WHERE id_buku=%s",
                    tuple_buku(buku, sertakan_id=False),
                )
                flash("Data buku berhasil diperbarui.", "success")
                return redirect(url_for("buku_index"))
            finally:
                conn.close()

    return render_template("buku/form.html", buku=buku, errors=errors, mode="edit")


@app.route("/buku/<id_buku>/hapus", methods=["POST"])
def buku_hapus(id_buku):
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM buku WHERE id_buku = %s", (id_buku,))
        if cur.rowcount > 0:
            flash(f"Buku {id_buku} berhasil dihapus.", "success")
        else:
            flash("Buku tidak ditemukan.", "warning")
    except Error as e:
        if e.errno == 1451:
            flash("Buku tidak dapat dihapus karena memiliki riwayat peminjaman.", "danger")
        else:
            raise
    finally:
        conn.close()
    return redirect(url_for("buku_index"))


# ==================== MODUL PEMINJAMAN ====================

@app.route("/peminjaman/")
def peminjaman_index():
    status = request.args.get("status", "")
    sql = """
        SELECT p.id_pinjam, a.nama, b.judul, p.tgl_pinjam, p.tgl_kembali, p.status,
               CASE WHEN p.status = 'dipinjam'
                    THEN GREATEST(DATEDIFF(CURDATE(), p.tgl_pinjam) - 7, 0)
                    ELSE 0 END AS hari_terlambat
        FROM peminjaman p
        INNER JOIN anggota a ON a.id_anggota = p.id_anggota
        INNER JOIN buku b    ON b.id_buku    = p.id_buku
    """
    params = []
    if status in ("dipinjam", "kembali"):
        sql += " WHERE p.status = %s"
        params.append(status)
    sql += " ORDER BY p.tgl_pinjam DESC, p.id_pinjam DESC"

    conn = get_conn()
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute(sql, tuple(params))
        daftar = cur.fetchall()
    finally:
        conn.close()

    return render_template("peminjaman/index.html", daftar=daftar, status=status)


@app.route("/peminjaman/tambah", methods=["GET", "POST"])
def peminjaman_tambah():
    data = {"id_anggota": "", "id_buku": "", "tgl_pinjam": date.today().isoformat()}
    errors = []

    if request.method == "POST":
        data, errors = validasi_peminjaman(request.form)
        if not errors:
            try:
                with transaksi() as conn:
                    cur = conn.cursor()
                    cur.execute("SELECT stok FROM buku WHERE id_buku = %s FOR UPDATE", (data["id_buku"],))
                    row = cur.fetchone()
                    if not row or row[0] < 1:
                        raise ValueError("Stok buku habis atau buku tidak ditemukan.")

                    cur.execute(
                        "INSERT INTO peminjaman (id_anggota, id_buku, tgl_pinjam, status) "
                        "VALUES (%s, %s, %s, 'dipinjam')",
                        (data["id_anggota"], data["id_buku"], data["tgl_pinjam"]),
                    )
                    cur.execute("UPDATE buku SET stok = stok - 1 WHERE id_buku = %s", (data["id_buku"],))

                flash("Peminjaman berhasil dicatat.", "success")
                return redirect(url_for("peminjaman_index"))
            except ValueError as e:
                errors.append(str(e))

    conn = get_conn()
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT id_anggota, nama FROM anggota ORDER BY id_anggota")
        anggota = cur.fetchall()
        cur.execute("SELECT id_buku, judul, stok FROM buku WHERE stok > 0 ORDER BY judul")
        buku = cur.fetchall()
    finally:
        conn.close()

    return render_template("peminjaman/tambah.html", data=data, errors=errors, anggota=anggota, buku=buku)


@app.route("/peminjaman/<int:id_pinjam>/kembalikan", methods=["POST"])
def peminjaman_kembalikan(id_pinjam):
    try:
        with transaksi() as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT id_buku, status FROM peminjaman WHERE id_pinjam = %s FOR UPDATE", (id_pinjam,))
            p = cur.fetchone()
            if not p or p["status"] != "dipinjam":
                raise ValueError("Transaksi tidak ditemukan atau sudah dikembalikan.")

            cur.execute(
                "UPDATE peminjaman SET status = 'kembali', tgl_kembali = CURDATE() WHERE id_pinjam = %s",
                (id_pinjam,),
            )
            cur.execute("UPDATE buku SET stok = stok + 1 WHERE id_buku = %s", (p["id_buku"],))

        flash("Buku berhasil dikembalikan.", "success")
    except ValueError as e:
        flash(str(e), "danger")
    return redirect(url_for("peminjaman_index"))


@app.route("/peminjaman/<int:id_pinjam>/hapus", methods=["POST"])
def peminjaman_hapus(id_pinjam):
    try:
        with transaksi() as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT id_buku, status FROM peminjaman WHERE id_pinjam = %s FOR UPDATE", (id_pinjam,))
            p = cur.fetchone()
            if not p:
                raise ValueError("Transaksi tidak ditemukan.")

            if p["status"] == "dipinjam":
                cur.execute("UPDATE buku SET stok = stok + 1 WHERE id_buku = %s", (p["id_buku"],))
            cur.execute("DELETE FROM peminjaman WHERE id_pinjam = %s", (id_pinjam,))

        flash("Transaksi berhasil dihapus.", "success")
    except ValueError as e:
        flash(str(e), "danger")
    return redirect(url_for("peminjaman_index"))


if __name__ == "__main__":
    app.run(debug=True, port=5000)