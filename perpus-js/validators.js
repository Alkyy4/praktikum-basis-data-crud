export function ambilInputBuku(body) {
  return {
    id_buku: String(body.id_buku || '').trim().toUpperCase(),
    judul: String(body.judul || '').trim(),
    pengarang: String(body.pengarang || '').trim(),
    penerbit: String(body.penerbit || '').trim(),
    tahun_terbit: String(body.tahun_terbit || '').trim(),
    stok: String(body.stok ?? '0').trim(),
  };
}

export function validasiBuku(b) {
  const err = [];
  if (!/^B\d{3}$/.test(b.id_buku)) {
    err.push('ID buku harus berformat Bxxx, contoh B008.');
  }
  if (!b.judul) err.push('Judul wajib diisi.');
  if (!b.pengarang) err.push('Pengarang wajib diisi.');
  if (b.tahun_terbit && !/^\d+$/.test(b.tahun_terbit)) {
    err.push('Tahun terbit harus berupa angka.');
  }
  if (!/^\d+$/.test(b.stok)) {
    err.push('Stok harus bilangan bulat >= 0.');
  }
  return err;
}

export function paramsBuku(b, sertakanId = true) {
  const penerbit = b.penerbit || null;
  const tahun = b.tahun_terbit ? Number(b.tahun_terbit) : null;
  const stok = Number(b.stok);
  if (sertakanId) {
    return [b.id_buku, b.judul, b.pengarang, penerbit, tahun, stok];
  }
  return [b.judul, b.pengarang, penerbit, tahun, stok, b.id_buku];
}

export function validasiPeminjaman(body) {
  const data = {
    id_anggota: String(body.id_anggota || '').trim(),
    id_buku: String(body.id_buku || '').trim(),
    tgl_pinjam: String(body.tgl_pinjam || '').trim(),
  };
  const err = [];
  if (!data.id_anggota || !data.id_buku) {
    err.push('Anggota dan buku wajib dipilih.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.tgl_pinjam) || Number.isNaN(Date.parse(data.tgl_pinjam))) {
    err.push('Tanggal pinjam tidak valid.');
  }
  return { data, err };
}