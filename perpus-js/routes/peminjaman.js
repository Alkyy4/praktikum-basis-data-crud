import express from 'express';
import { pool, denganTransaksi } from '../db.js';
import { validasiPeminjaman } from '../validators.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const status = String(req.query.status || '');
    let sql = `
      SELECT p.id_pinjam, a.nama, b.judul,
             DATE_FORMAT(p.tgl_pinjam, '%Y-%m-%d') AS tgl_pinjam,
             DATE_FORMAT(p.tgl_kembali, '%Y-%m-%d') AS tgl_kembali,
             p.status,
             CASE WHEN p.status = 'dipinjam'
                  THEN GREATEST(DATEDIFF(CURDATE(), p.tgl_pinjam) - 7, 0)
                  ELSE 0 END AS hari_terlambat
      FROM peminjaman p
      INNER JOIN anggota a ON a.id_anggota = p.id_anggota
      INNER JOIN buku b    ON b.id_buku    = p.id_buku
    `;
    const params = [];
    if (status === 'dipinjam' || status === 'kembali') {
      sql += ' WHERE p.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY p.tgl_pinjam DESC, p.id_pinjam DESC';

    const [daftar] = await pool.execute(sql, params);
    res.render('peminjaman/index', { title: 'Data Peminjaman', daftar, status });
  } catch (err) {
    next(err);
  }
});

router.get('/tambah', async (req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const data = { id_anggota: '', id_buku: '', tgl_pinjam: today };
    const [anggota] = await pool.query('SELECT id_anggota, nama FROM anggota ORDER BY id_anggota');
    const [buku] = await pool.query('SELECT id_buku, judul, stok FROM buku WHERE stok > 0 ORDER BY judul');
    res.render('peminjaman/tambah', { title: 'Pinjam Buku', data, errors: [], anggota, buku });
  } catch (err) {
    next(err);
  }
});

router.post('/tambah', async (req, res, next) => {
  const { data, err } = validasiPeminjaman(req.body);
  if (err.length === 0) {
    try {
      await denganTransaksi(async (conn) => {
        const [rows] = await conn.execute(
          'SELECT stok FROM buku WHERE id_buku = ? FOR UPDATE',
          [data.id_buku]
        );
        if (rows.length === 0 || rows[0].stok < 1) {
          const e = new Error('Stok buku habis atau buku tidak ditemukan.');
          e.isUserError = true;
          throw e;
        }
        await conn.execute(
          "INSERT INTO peminjaman (id_anggota, id_buku, tgl_pinjam, status) VALUES (?, ?, ?, 'dipinjam')",
          [data.id_anggota, data.id_buku, data.tgl_pinjam]
        );
        await conn.execute('UPDATE buku SET stok = stok - 1 WHERE id_buku = ?', [data.id_buku]);
      });
      req.flash('success', 'Peminjaman berhasil dicatat.');
      return res.redirect('/peminjaman');
    } catch (e) {
      if (e.isUserError) {
        err.push(e.message);
      } else {
        return next(e);
      }
    }
  }

  try {
    const [anggota] = await pool.query('SELECT id_anggota, nama FROM anggota ORDER BY id_anggota');
    const [buku] = await pool.query('SELECT id_buku, judul, stok FROM buku WHERE stok > 0 ORDER BY judul');
    res.render('peminjaman/tambah', { title: 'Pinjam Buku', data, errors: err, anggota, buku });
  } catch (e) {
    next(e);
  }
});

router.post('/:id/kembalikan', async (req, res, next) => {
  const id = Number(req.params.id);
  try {
    await denganTransaksi(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT id_buku, status FROM peminjaman WHERE id_pinjam = ? FOR UPDATE',
        [id]
      );
      if (rows.length === 0 || rows[0].status !== 'dipinjam') {
        const e = new Error('Transaksi tidak ditemukan atau sudah dikembalikan.');
        e.isUserError = true;
        throw e;
      }
      await conn.execute(
        "UPDATE peminjaman SET status = 'kembali', tgl_kembali = CURDATE() WHERE id_pinjam = ?",
        [id]
      );
      await conn.execute('UPDATE buku SET stok = stok + 1 WHERE id_buku = ?', [rows[0].id_buku]);
    });
    req.flash('success', 'Buku berhasil dikembalikan.');
    res.redirect('/peminjaman');
  } catch (e) {
    if (e.isUserError) {
      req.flash('danger', e.message);
      return res.redirect('/peminjaman');
    }
    next(e);
  }
});

router.post('/:id/hapus', async (req, res, next) => {
  const id = Number(req.params.id);
  try {
    await denganTransaksi(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT id_buku, status FROM peminjaman WHERE id_pinjam = ? FOR UPDATE',
        [id]
      );
      if (rows.length === 0) {
        const e = new Error('Transaksi tidak ditemukan.');
        e.isUserError = true;
        throw e;
      }
      if (rows[0].status === 'dipinjam') {
        await conn.execute('UPDATE buku SET stok = stok + 1 WHERE id_buku = ?', [rows[0].id_buku]);
      }
      await conn.execute('DELETE FROM peminjaman WHERE id_pinjam = ?', [id]);
    });
    req.flash('success', 'Transaksi berhasil dihapus.');
    res.redirect('/peminjaman');
  } catch (e) {
    if (e.isUserError) {
      req.flash('danger', e.message);
      return res.redirect('/peminjaman');
    }
    next(e);
  }
});

export default router;