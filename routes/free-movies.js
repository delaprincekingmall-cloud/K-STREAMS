const express = require('express');
const router = express.Router();

const IA_SEARCH = 'https://archive.org/advancedsearch.php';
const PAGE_SIZE = 24;
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

function cleanText(value, max = 500) {
  if (Array.isArray(value)) value = value.join(', ');
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function escapeSolr(value) {
  return value.replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, '\\$&');
}
function mapItem(doc) {
  const id = cleanText(doc.identifier, 160);
  return {
    id,
    title: cleanText(doc.title, 180) || id,
    year: cleanText(doc.year, 12),
    creator: cleanText(doc.creator, 120),
    description: cleanText(doc.description, 340) || 'Open the source item for its full description and rights information.',
    subjects: cleanText(doc.subject, 400),
    downloads: Number(doc.downloads || 0),
    licenseUrl: cleanText(doc.licenseurl, 300),
    posterUrl: `https://archive.org/services/img/${encodeURIComponent(id)}`,
    watchUrl: `https://archive.org/embed/${encodeURIComponent(id)}`,
    detailsUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
    downloadUrl: `https://archive.org/download/${encodeURIComponent(id)}/`
  };
}

async function searchArchive({ q, page, sort }) {
  const safePage = Math.max(1, Math.min(100, Number(page) || 1));
  const safeSort = sort === 'newest' ? 'publicdate desc' : 'downloads desc';
  const queryParts = ['mediatype:movies', 'collection:feature_films', 'licenseurl:*publicdomain*'];
  if (q) queryParts.push(`title:(${escapeSolr(q.slice(0, 80))})`);
  const params = new URLSearchParams({
    q: queryParts.join(' AND '),
    rows: String(PAGE_SIZE),
    page: String(safePage),
    output: 'json',
    'sort[]': safeSort
  });
  for (const field of ['identifier', 'title', 'year', 'creator', 'description', 'subject', 'downloads', 'licenseurl']) params.append('fl[]', field);
  const response = await fetch(`${IA_SEARCH}?${params}`, {
    headers: { 'User-Agent': 'KStreams/1.2 (free public-domain catalogue)' },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`Internet Archive search returned ${response.status}`);
  const payload = await response.json();
  const docs = payload?.response?.docs || [];
  return {
    total: Number(payload?.response?.numFound || 0),
    page: safePage,
    pageSize: PAGE_SIZE,
    movies: docs.map(mapItem).filter(movie => movie.id)
  };
}

router.get('/free-movies', (req, res) => {
  res.render('free-movies', { title: 'Free Movies' });
});

router.get('/api/free-movies', async (req, res) => {
  const q = cleanText(req.query.q, 80);
  const page = Math.max(1, Math.min(100, Number.parseInt(req.query.page, 10) || 1));
  const sort = req.query.sort === 'newest' ? 'newest' : 'popular';
  const key = `${q.toLowerCase()}|${page}|${sort}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return res.json(cached.data);
  try {
    const data = await searchArchive({ q, page, sort });
    cache.set(key, { at: Date.now(), data });
    res.set('Cache-Control', 'public, max-age=300').json(data);
  } catch (error) {
    console.error('Free movie catalogue:', error.message);
    res.status(502).json({ error: 'The free movie catalogue is temporarily unavailable. Please try again shortly.' });
  }
});


async function getVerifiedMp4Files(id) {
  const response = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, {
    headers: { 'User-Agent': 'KStreams/1.3 (in-app public-domain movie playback)' },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Metadata request returned ${response.status}`);
  const metadata = await response.json();
  const license = String(metadata?.metadata?.licenseurl || '').toLowerCase();
  if (!license.includes('publicdomain')) {
    const error = new Error('This item does not currently show public-domain licence metadata.');
    error.status = 403;
    throw error;
  }
  const files = (metadata.files || []).filter(file => {
    const name = String(file.name || '');
    return /\.mp4$/i.test(name) && file.private !== true && file.private !== 'true' &&
      !name.includes('/') && !name.startsWith('.') && Number(file.size || 0) > 0;
  }).map(file => ({
    name: String(file.name),
    format: cleanText(file.format, 80),
    size: Number(file.size || 0),
    url: `/api/free-movies/${encodeURIComponent(id)}/file/${encodeURIComponent(String(file.name))}`
  })).sort((a, b) => {
    // Prefer a reasonably sized MP4; smaller files are more practical on mobile connections.
    return a.size - b.size;
  });
  return { files, directoryUrl: `https://archive.org/download/${encodeURIComponent(id)}/` };
}

router.get('/api/free-movies/:id/downloads', async (req, res) => {
  const id = String(req.params.id || '');
  if (!/^[A-Za-z0-9._-]{1,160}$/.test(id)) return res.status(400).json({ error: 'Invalid movie identifier.' });
  try {
    const data = await getVerifiedMp4Files(id);
    res.set('Cache-Control', 'public, max-age=600').json(data);
  } catch (error) {
    console.error('Free movie MP4 options:', error.message);
    res.status(error.status || 502).json({ error: error.status ? error.message : 'Could not load MP4 files from the source. Please try again.' });
  }
});

// Stream or download the selected MP4 through K STREAMS. The upstream host is fixed
// to archive.org and the filename must exist in the item's verified metadata.
router.get('/api/free-movies/:id/file/:filename', async (req, res) => {
  const id = String(req.params.id || '');
  const filename = String(req.params.filename || '');
  if (!/^[A-Za-z0-9._-]{1,160}$/.test(id) || !/^[A-Za-z0-9._-]{1,240}\.mp4$/i.test(filename)) {
    return res.status(400).send('Invalid movie file.');
  }
  let upstream;
  try {
    const { files } = await getVerifiedMp4Files(id);
    if (!files.some(file => file.name === filename)) return res.status(404).send('MP4 file not found for this movie.');

    const upstreamUrl = `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(filename)}`;
    const headers = {};
    if (req.headers.range) headers.Range = req.headers.range;
    upstream = await fetch(upstreamUrl, { headers, redirect: 'follow' });
    const finalHost = new URL(upstream.url).hostname.toLowerCase();
    if (!(finalHost === 'archive.org' || finalHost.endsWith('.archive.org'))) {
      if (upstream.body) await upstream.body.cancel().catch(() => {});
      return res.status(502).send('The source redirected to an unsupported media host.');
    }
    if (![200, 206].includes(upstream.status) || !upstream.body) {
      return res.status(upstream.status === 404 ? 404 : 502).send('The source MP4 is currently unavailable.');
    }

    res.status(upstream.status);
    res.set('Content-Type', 'video/mp4');
    res.set('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    for (const header of ['content-length', 'content-range', 'last-modified', 'etag']) {
      const value = upstream.headers.get(header);
      if (value) res.set(header, value);
    }
    res.set('Cache-Control', 'private, max-age=300');
    const asDownload = req.query.download === '1';
    const safeName = filename.replace(/[\r\n"\\]/g, '_');
    res.set('Content-Disposition', `${asDownload ? 'attachment' : 'inline'}; filename="${safeName}"`);
    const { Readable } = require('node:stream');
    const { pipeline } = require('node:stream/promises');
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    if (!res.headersSent) {
      console.error('In-app MP4 delivery:', error.message);
      res.status(502).send('Unable to stream this MP4 right now. Please try another source file.');
    } else {
      res.destroy(error);
    }
  }
});

module.exports = router;
