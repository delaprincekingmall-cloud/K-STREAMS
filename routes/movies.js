const express = require('express');
const { db } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function enrich(m) {
  if (!m) return null;
  return {
    ...m,
    genres: db.getMovieGenres(m.id),
    is_premium: !!m.is_premium,
    is_featured: !!m.is_featured
  };
}

router.get('/', (req, res) => {
  const { q, genre, year, access, sort, page = 1 } = req.query;
  const limit = 24;
  const currentPage = Math.max(1, parseInt(page) || 1);
  const offset = (currentPage - 1) * limit;

  let movies = db.getAllMovies().map(enrich);

  if (q) {
    const term = q.toLowerCase();
    movies = movies.filter(m => m.title.toLowerCase().includes(term));
  }
  if (genre) {
    movies = movies.filter(m => m.genres && m.genres.includes(genre));
  }
  if (year) {
    movies = movies.filter(m => m.year == year);
  }
  if (access === 'free') {
    movies = movies.filter(m => !m.is_premium);
  } else if (access === 'premium') {
    movies = movies.filter(m => m.is_premium);
  }

  if (sort === 'title') movies.sort((a, b) => a.title.localeCompare(b.title));
  else if (sort === 'year') movies.sort((a, b) => (b.year || 0) - (a.year || 0));
  else if (sort === 'featured') movies.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
  else if (sort === 'popular') movies.sort((a, b) => (b.views || 0) - (a.views || 0));

  const total = movies.length;
  const paged = movies.slice(offset, offset + limit);

  const genres = db.getAllGenres().map(g => g.name);
  const years = [...new Set(db.getAllMovies().map(m => m.year).filter(Boolean))].sort((a, b) => b - a);

  res.render('catalogue', {
    title: 'Browse Movies',
    movies: paged,
    genres,
    years,
    filters: { q, genre, year, access, sort },
    pagination: {
      page: currentPage,
      totalPages: Math.ceil(total / limit) || 1,
      total
    }
  });
});

router.get('/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(404).render('error', { title: 'Not Found', message: 'Movie not found.' });

  const movie = enrich(db.getMovieById(id));
  if (!movie) return res.status(404).render('error', { title: 'Not Found', message: 'Movie not found.' });

  const related = db.getAllMovies()
    .filter(m => m.id !== id && movie.genres.some(g => db.getMovieGenres(m.id).includes(g)))
    .slice(0, 8)
    .map(enrich);

  let inWatchlist = false;
  if (req.session.userId) {
    inWatchlist = db.isInWatchlist(req.session.userId, id);
  }

  const canWatch = !movie.is_premium ||
    (req.session.userId && (req.session.membership === 'premium' || req.session.role === 'admin'));

  res.render('movie', {
    title: movie.title,
    movie,
    related,
    inWatchlist,
    canWatch
  });
});

router.get('/:id/stream', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const movie = db.getMovieById(id);
  if (!movie) return res.status(404).json({ error: 'Movie not found' });

  if (movie.is_premium && req.session.membership !== 'premium' && req.session.role !== 'admin') {
    return res.status(403).json({ error: 'Premium membership required to watch this title.', code: 'PREMIUM_REQUIRED' });
  }

  try {
    db.addHistory(req.session.userId, id, 0);
    db.incrementViews(id);
  } catch (e) {}

  if (!movie.stream_url) {
    return res.status(404).json({ error: 'No authorized stream configured for this title.' });
  }

  res.json({
    streamUrl: movie.stream_url,
    title: movie.title,
    type: 'video/mp4'
  });
});

router.post('/:id/watchlist', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const added = db.toggleWatchlist(req.session.userId, id);
  res.json({ added });
});

router.post('/:id/progress', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const progress = Math.min(1, Math.max(0, parseFloat(req.body.progress) || 0));
  db.addHistory(req.session.userId, id, progress);
  res.json({ ok: true });
});

module.exports = router;
