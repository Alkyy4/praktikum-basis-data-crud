import re
from datetime import datetime


def ambil_input_buku(form):
    return {
        "id_buku": (form.get("id_buku") or "").strip().upper(),
        "judul": (form.get("judul") or "").strip(),
        "pengarang": (form.get("pengarang") or "").strip(),
        "penerbit": (form.get("penerbit") or "").strip(),
        "tahun_terbit": (form.get("tahun_terbit") or "").strip(),
        "stok": (form.get("stok") or "0").strip(),
    }


def validasi_buku(b):
    err = []
    if not re.match(r"^B\d{3}$", b["id_buku"]):
        err.append("ID buku harus berformat Bxxx, contoh B008.")
    if not b["judul"]:
        err.append("Judul wajib diisi.")
    if not b["pengarang"]:
        err.append("Pengarang wajib diisi.")
    if b["tahun_terbit"] and not b["tahun_terbit"].isdigit():
        err.append("Tahun terbit harus berupa angka.")
    if not b["stok"].isdigit():
        err.append("Stok harus bilangan bulat >= 0.")
    return err


def tuple_buku(b, sertakan_id=True):
    penerbit = b["penerbit"] or None
    tahun = int(b["tahun_terbit"]) if b["tahun_terbit"] else None
    stok = int(b["stok"])
    if sertakan_id:
        return (b["id_buku"], b["judul"], b["pengarang"], penerbit, tahun, stok)
    return (b["judul"], b["pengarang"], penerbit, tahun, stok, b["id_buku"])


def validasi_peminjaman(form):
    data = {
        "id_anggota": (form.get("id_anggota") or "").strip(),
        "id_buku": (form.get("id_buku") or "").strip(),
        "tgl_pinjam": (form.get("tgl_pinjam") or "").strip(),
    }
    err = []
    if not data["id_anggota"] or not data["id_buku"]:
        err.append("Anggota dan buku wajib dipilih.")
    try:
        datetime.strptime(data["tgl_pinjam"], "%Y-%m-%d")
    except ValueError:
        err.append("Tanggal pinjam tidak valid.")
    return data, err