import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import bukuRouter from './routes/buku.js';
import peminjamanRouter from './routes/peminjaman.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Flash message ringan berbasis cookie (tanpa dependensi tambahan)
app.use((req, res, next) => {
  const rawCookie = req.headers.cookie || '';
  const match = rawCookie.split('; ').find((c) => c.startsWith('flash='));
  let flashData = null;
  if (match) {
    try {
      flashData = JSON.parse(decodeURIComponent(match.split('=')[1]));
    } catch {}
    res.setHeader('Set-Cookie', 'flash=; Path=/; Max-Age=0');
  }
  res.locals.flash = flashData;
  req.flash = (type, message) => {
    const payload = encodeURIComponent(JSON.stringify({ type, message }));
    res.setHeader('Set-Cookie', `flash=${payload}; Path=/; HttpOnly`);
  };
  next();
});

app.get('/', (req, res) => res.redirect('/buku'));
app.use('/buku', bukuRouter);
app.use('/peminjaman', peminjamanRouter);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send(`<pre>Terjadi kesalahan server:\n${err.message}</pre>`);
});

app.listen(PORT, () => {
  console.log(`Server Perpustakaan (Node.js) berjalan di http://localhost:${PORT}`);
});