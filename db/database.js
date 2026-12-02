const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, '..', 'data');
const dbPath = path.join(dataDir, 'kstreams.json');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const defaultData = {
  users: [],
  movies: [],
  genres: [
    { id: 1, name: 'Action' }, { id: 2, name: 'Adventure' }, { id: 3, name: 'Animation' },
    { id: 4, name: 'Comedy' }, { id: 5, name: 'Crime' }, { id: 6, name: 'Documentary' },
    { id: 7, name: 'Drama' }, { id: 8, name: 'Fantasy' }, { id: 9, name: 'Horror' },
    { id: 10, name: 'Mystery' }, { id: 11, name: 'Romance' }, { id: 12, name: 'Sci-Fi' },
    { id: 13, name: 'Thriller' }, { id: 14, name: 'War' }, { id: 15, name: 'Western' },
    { id: 16, name: 'Family' }
  ],
  servers: [],
  movie_genres: [],
  watch_history: [],
  watchlist: [],
  settings: {
    site_name: 'K STREAMS',
    site_tagline: 'Stream the Extraordinary',
    logo_url: '/images/logo.svg',
    homepage_hero_title: 'Welcome to K STREAMS',
    homepage_hero_subtitle: 'Discover premium cinematic experiences',
    membership_info: 'Upgrade to Premium for unlimited access to exclusive titles.'
  },
  activity_logs: [],
  nextId: { users: 1, movies: 1, servers: 1, watch_history: 1, activity_logs: 1 }
};

function loadDB() {
  try {
    if (fs.existsSync(dbPath)) {
      return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    }
  } catch (e) {
    console.error('Error reading database, creating new one');
  }
  return JSON.parse(JSON.stringify(defaultData));
}

function saveDB(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
}

let store = loadDB();

function getNextId(table) {
  const id = store.nextId[table] || 1;
  store.nextId[table] = id + 1;
  return id;
}

function initDatabase() {
  const adminExists = store.users.find(u => u.role === 'admin');
  if (!adminExists) {
    const email = process.env.ADMIN_EMAIL || 'admin@kstreams.local';
    const password = process.env.ADMIN_PASSWORD || 'Admin@KStreams2026!';
    const hash = bcrypt.hashSync(password, 12);
    store.users.push({
      id: getNextId('users'),
      username: 'admin',
      email: email.toLowerCase(),
      password_hash: hash,
      role: 'admin',
      membership: 'premium',
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    console.log('Default admin created:', email);
  }

  // Remove the old Google sample-bucket demo entries: those URLs are no longer reliable.
  const brokenTitles = new Set(['For Bigger Blazes', 'For Bigger Escapes']);
  const removedIds = store.movies.filter(m => brokenTitles.has(m.title) || String(m.stream_url || '').includes('gtv-videos-bucket')).map(m => m.id);
  if (removedIds.length) {
    store.movies = store.movies.filter(m => !removedIds.includes(m.id));
    store.movie_genres = store.movie_genres.filter(mg => !removedIds.includes(mg.movie_id));
  }
  store.servers = store.servers.filter(server => !String(server.base_url || '').includes('gtv-videos-bucket'));

  if (store.movies.length === 0) {
    const serverId = getNextId('servers');
    store.servers.push({
      id: serverId,
      name: 'Internet Archive Public-Domain Library',
      base_url: 'https://archive.org',
      type: 'embed',
      notes: 'Public-domain / freely licensed catalogue. Check each item page for its rights statement and available download formats.',
      is_active: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    const samples = [
      { title: 'His Girl Friday', year: 1940, description: 'A fast-talking newspaper editor tries to keep his former wife, a reporter, on one last story. Free public-domain copy listed by the Internet Archive.', poster_url: '', is_premium: 0, is_featured: 1, stream_url: 'https://archive.org/embed/his_girl_friday', genres: ['Comedy', 'Romance'] },
      { title: 'Plan 9 from Outer Space', year: 1959, description: 'A cult science-fiction horror film. Free public-domain copy listed by the Internet Archive.', poster_url: '', is_premium: 0, is_featured: 1, stream_url: 'https://archive.org/embed/plan-9-from-outer-space-1959', genres: ['Sci-Fi', 'Horror'] }
    ];

    for (const m of samples) {
      const movieId = getNextId('movies');
      store.movies.push({
        id: movieId, title: m.title, year: m.year, description: m.description,
        poster_url: m.poster_url, is_premium: 0, is_featured: m.is_featured,
        server_id: serverId, stream_path: null, stream_url: m.stream_url,
        download_url: m.stream_url.replace('/embed/', '/download/'),
        source_url: m.stream_url.replace('/embed/', '/details/'), views: 0,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString()
      });
      for (const gName of m.genres) {
        const genre = store.genres.find(g => g.name === gName);
        if (genre) store.movie_genres.push({ movie_id: movieId, genre_id: genre.id });
      }
    }
    console.log('Public-domain starter movies seeded from Internet Archive.');
  }

  saveDB(store);
  console.log('Database initialized successfully (JSON version - works on Windows).');
}

// API that the routes will use
const api = {
  getUserByEmail(email) {
    return store.users.find(u => u.email.toLowerCase() === String(email).toLowerCase()) || null;
  },
  getUserById(id) {
    return store.users.find(u => u.id === parseInt(id)) || null;
  },
  createUser({ username, email, password_hash }) {
    const user = {
      id: getNextId('users'), username, email: email.toLowerCase(), password_hash,
      role: 'user', membership: 'free', status: 'active',
      created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    };
    store.users.push(user);
    saveDB(store);
    return user;
  },
  updateUser(id, updates) {
    const user = store.users.find(u => u.id === parseInt(id));
    if (!user) return null;
    Object.assign(user, updates, { updated_at: new Date().toISOString() });
    saveDB(store);
    return user;
  },
  deleteUser(id) {
    store.users = store.users.filter(u => u.id !== parseInt(id));
    saveDB(store);
  },
  getAllUsers() {
    return store.users.map(u => ({
      id: u.id, username: u.username, email: u.email, role: u.role,
      membership: u.membership, status: u.status, created_at: u.created_at
    }));
  },

  getAllMovies() {
    return store.movies.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },
  getMovieById(id) {
    return store.movies.find(m => m.id === parseInt(id)) || null;
  },
  getMovieGenres(movieId) {
    return store.movie_genres
      .filter(mg => mg.movie_id === parseInt(movieId))
      .map(l => {
        const g = store.genres.find(x => x.id === l.genre_id);
        return g ? g.name : null;
      }).filter(Boolean);
  },
  createMovie(data) {
    const movie = {
      id: getNextId('movies'), title: data.title, year: data.year || null,
      description: data.description || null, poster_url: data.poster_url || null,
      is_premium: data.is_premium ? 1 : 0, is_featured: data.is_featured ? 1 : 0,
      server_id: data.server_id || null, stream_path: data.stream_path || null,
      stream_url: data.stream_url || null, views: 0,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    };
    store.movies.push(movie);
    if (data.genres && Array.isArray(data.genres)) {
      data.genres.forEach(gid => store.movie_genres.push({ movie_id: movie.id, genre_id: parseInt(gid) }));
    }
    saveDB(store);
    return movie;
  },
  updateMovie(id, data) {
    const movie = store.movies.find(m => m.id === parseInt(id));
    if (!movie) return null;
    movie.title = data.title;
    movie.year = data.year || null;
    movie.description = data.description || null;
    movie.poster_url = data.poster_url || movie.poster_url;
    movie.is_premium = data.is_premium ? 1 : 0;
    movie.is_featured = data.is_featured ? 1 : 0;
    movie.server_id = data.server_id || null;
    movie.stream_path = data.stream_path || null;
    movie.stream_url = data.stream_url || null;
    movie.updated_at = new Date().toISOString();
    store.movie_genres = store.movie_genres.filter(mg => mg.movie_id !== movie.id);
    if (data.genres && Array.isArray(data.genres)) {
      data.genres.forEach(gid => store.movie_genres.push({ movie_id: movie.id, genre_id: parseInt(gid) }));
    }
    saveDB(store);
    return movie;
  },
  deleteMovie(id) {
    store.movies = store.movies.filter(m => m.id !== parseInt(id));
    store.movie_genres = store.movie_genres.filter(mg => mg.movie_id !== parseInt(id));
    saveDB(store);
  },
  incrementViews(id) {
    const movie = store.movies.find(m => m.id === parseInt(id));
    if (movie) { movie.views = (movie.views || 0) + 1; saveDB(store); }
  },

  getAllServers() {
    return store.servers.map(s => ({
      ...s,
      movie_count: store.movies.filter(m => m.server_id === s.id).length
    }));
  },
  getServerById(id) {
    return store.servers.find(s => s.id === parseInt(id)) || null;
  },
  createServer(data) {
    const server = {
      id: getNextId('servers'), name: data.name, base_url: data.base_url,
      type: data.type || 'mp4', notes: data.notes || null,
      is_active: data.is_active ? 1 : 0,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    };
    store.servers.push(server);
    saveDB(store);
    return server;
  },
  updateServer(id, data) {
    const server = store.servers.find(s => s.id === parseInt(id));
    if (!server) return null;
    Object.assign(server, {
      name: data.name, base_url: data.base_url, type: data.type || 'mp4',
      notes: data.notes || null, is_active: data.is_active ? 1 : 0,
      updated_at: new Date().toISOString()
    });
    saveDB(store);
    return server;
  },
  deleteServer(id) {
    store.movies.forEach(m => { if (m.server_id === parseInt(id)) m.server_id = null; });
    store.servers = store.servers.filter(s => s.id !== parseInt(id));
    saveDB(store);
  },

  getAllGenres() { return store.genres; },

  isInWatchlist(userId, movieId) {
    return store.watchlist.some(w => w.user_id === parseInt(userId) && w.movie_id === parseInt(movieId));
  },
  toggleWatchlist(userId, movieId) {
    const idx = store.watchlist.findIndex(w => w.user_id === parseInt(userId) && w.movie_id === parseInt(movieId));
    if (idx >= 0) {
      store.watchlist.splice(idx, 1);
      saveDB(store);
      return false;
    }
    store.watchlist.push({ user_id: parseInt(userId), movie_id: parseInt(movieId), added_at: new Date().toISOString() });
    saveDB(store);
    return true;
  },
  getWatchlist(userId) {
    return store.watchlist
      .filter(w => w.user_id === parseInt(userId))
      .map(w => {
        const m = store.movies.find(x => x.id === w.movie_id);
        return m ? { ...m, added_at: w.added_at } : null;
      }).filter(Boolean);
  },

  addHistory(userId, movieId, progress = 0) {
    store.watch_history.push({
      id: getNextId('watch_history'),
      user_id: parseInt(userId), movie_id: parseInt(movieId),
      progress, watched_at: new Date().toISOString()
    });
    saveDB(store);
  },
  getHistory(userId, limit = 20) {
    return store.watch_history
      .filter(h => h.user_id === parseInt(userId))
      .sort((a, b) => new Date(b.watched_at) - new Date(a.watched_at))
      .slice(0, limit)
      .map(h => {
        const m = store.movies.find(x => x.id === h.movie_id);
        return m ? { ...m, watched_at: h.watched_at, progress: h.progress } : null;
      }).filter(Boolean);
  },

  getSettings() { return { ...store.settings }; },
  updateSettings(updates) {
    Object.assign(store.settings, updates);
    saveDB(store);
  },

  logActivity(adminId, action, details, ip) {
    store.activity_logs.unshift({
      id: getNextId('activity_logs'), admin_id: adminId, action, details,
      ip_address: ip || null, created_at: new Date().toISOString()
    });
    if (store.activity_logs.length > 100) store.activity_logs = store.activity_logs.slice(0, 100);
    saveDB(store);
  },
  getRecentLogs(limit = 10) {
    return store.activity_logs.slice(0, limit).map(l => {
      const admin = store.users.find(u => u.id === l.admin_id);
      return { ...l, username: admin ? admin.username : null };
    });
  },

  getStats() {
    return {
      users: store.users.length,
      movies: store.movies.length,
      freeMovies: store.movies.filter(m => !m.is_premium).length,
      premiumMovies: store.movies.filter(m => m.is_premium).length,
      servers: store.servers.length,
      activeServers: store.servers.filter(s => s.is_active).length,
      premiumMembers: store.users.filter(u => u.membership === 'premium').length,
      suspended: store.users.filter(u => u.status === 'suspended').length
    };
  }
};

module.exports = { db: api, initDatabase };
