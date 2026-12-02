import express from 'express';
import { pool } from '../db.js';
import { ambilInputBuku, validasiBuku, paramsBuku } from '../validators.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    let daftar;
    if (q) {
      const like = `%${q}%`;
      [daftar] = await pool.execute(
        'SELECT * FROM buku WHERE judul LIKE ? OR pengarang LIKE ? ORDER BY id_buku',
        [like, like]
      );
    } else {
      [daftar] = await pool.query('SELECT * FROM buku ORDER BY id_buku');
    }
    res.render('buku/index', { title: 'Data Buku', daftar, q });
  } catch (err) {
    next(err);
  }
});

router.get('/tambah', (req, res) => {
  const buku = { id_buku: '', judul: '', pengarang: '', penerbit: '', tahun_terbit: '', stok: '0' };
  res.render('buku/form', { title: 'Tambah Buku', buku, errors: [], mode: 'tambah' });
});

router.post('/tambah', async (req, res, next) => {
  const buku = ambilInputBuku(req.body);
  const errors = validasiBuku(buku);
  if (errors.length > 0) {
    return res.render('buku/form', { title: 'Tambah Buku', buku, errors, mode: 'tambah' });
  }
  try {
    await pool.execute(
      'INSERT INTO buku (id_buku, judul, pengarang, penerbit, tahun_terbit, stok) VALUES (?, ?, ?, ?, ?, ?)',
      paramsBuku(buku, true)
    );
    req.flash('success', 'Buku berhasil ditambahkan.');
    res.redirect('/buku');
  } catch (err) {
    if (err.errno === 1062) {
      return res.render('buku/form', {
        title: 'Tambah Buku',
        buku,
        errors: ['ID buku sudah digunakan.'],
        mode: 'tambah',
      });
    }
    next(err);
  }
});

router.get('/:id/edit', async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM buku WHERE id_buku = ?', [req.params.id]);
    if (rows.length === 0) {
      req.flash('warning', 'Buku tidak ditemukan.');
      return res.redirect('/buku');
    }
    const b = rows[0];
    const buku = {
      id_buku: b.id_buku,
      judul: b.judul,
      pengarang: b.pengarang,
      penerbit: b.penerbit ?? '',
      tahun_terbit: b.tahun_terbit ?? '',
      stok: String(b.stok),
    };
    res.render('buku/form', { title: 'Edit Buku', buku, errors: [], mode: 'edit' });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/edit', async (req, res, next) => {
  const id = req.params.id;
  const buku = ambilInputBuku(req.body);
  buku.id_buku = id;
  const errors = validasiBuku(buku);
  if (errors.length > 0) {
    return res.render('buku/form', { title: 'Edit Buku', buku, errors, mode: 'edit' });
  }
  try {
    await pool.execute(
      'UPDATE buku SET judul=?, pengarang=?, penerbit=?, tahun_terbit=?, stok=? WHERE id_buku=?',
      paramsBuku(buku, false)
    );
    req.flash('success', 'Data buku berhasil diperbarui.');
    res.redirect('/buku');
  } catch (err) {
    next(err);
  }
});

router.post('/:id/hapus', async (req, res, next) => {
  const id = req.params.id;
  try {
    const [result] = await pool.execute('DELETE FROM buku WHERE id_buku = ?', [id]);
    if (result.affectedRows > 0) {
      req.flash('success', `Buku ${id} berhasil dihapus.`);
    } else {
      req.flash('warning', 'Buku tidak ditemukan.');
    }
    res.redirect('/buku');
  } catch (err) {
    if (err.errno === 1451) {
      req.flash('danger', 'Buku tidak dapat dihapus karena memiliki riwayat peminjaman.');
      return res.redirect('/buku');
    }
    next(err);
  }
});

export default router;