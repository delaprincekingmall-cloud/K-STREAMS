const express = require('express');
const { db } = require('../db/database');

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
  const all = db.getAllMovies().map(enrich);
  const featured = all.filter(m => m.is_featured).slice(0, 8);
  const trending = [...all].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 12);
  const recent = all.slice(0, 12);
  const free = all.filter(m => !m.is_premium).slice(0, 8);
  const genres = db.getAllGenres().map(g => g.name);
  const settings = db.getSettings();

  res.render('index', {
    title: settings.site_name || 'K STREAMS',
    featured,
    trending,
    recent,
    free,
    genres,
    settings
  });
});

router.get('/search', (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.redirect('/movies');
  res.redirect('/movies?q=' + encodeURIComponent(q));
});

module.exports = router;
