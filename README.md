# K STREAMS – Complete Movie Streaming Platform

A professional, modern movie discovery and streaming platform with full admin control over content, servers, users and memberships.

**Brand:** Deep black / dark charcoal backgrounds, gold accents, cinematic UI.

## Features

- **Homepage** – Hero, featured, trending, recently added, genre browsing
- **Catalogue** – Search, genre/year/access filters, sorting, pagination
- **Movie detail** – Poster, metadata, watchlist, authorized video player (MP4 / compatible streams)
- **Membership** – Free vs Premium access control (admin-managed upgrades)
- **User accounts** – Register, login, profile, watch history, watchlist
- **Admin dashboard**
  - Overview stats
  - Movie CRUD (posters, genres, premium/featured flags, stream URLs)
  - **Server management** – Add/edit/disable your own authorized streaming sources
  - User management – Upgrade/downgrade membership, suspend, delete
  - Platform settings
- **Security** – bcrypt passwords, sessions, rate limiting, helmet, role-based admin routes
- **SQLite** database (schema ready for later PostgreSQL migration)
- Responsive design (mobile / tablet / desktop)

## Requirements

- Node.js 18+ (recommended 20+)
- npm

## Quick Start

```bash
cd k-streams
cp .env.example .env   # edit secrets if needed
npm install
npm start
```

Open **http://localhost:3000**

### Default Admin

- Email: `admin@kstreams.local` (or value in `.env`)
- Password: `Admin@KStreams2026!` (or value in `.env`)

**Change the admin password immediately after first login in production.**

## Environment Variables

| Variable        | Description                          | Default                          |
|-----------------|--------------------------------------|----------------------------------|
| `PORT`          | HTTP port                            | `3000`                           |
| `SESSION_SECRET`| Session signing secret               | (set a long random string)       |
| `ADMIN_EMAIL`   | Initial admin email                  | `admin@kstreams.local`           |
| `ADMIN_PASSWORD`| Initial admin password               | `Admin@KStreams2026!`            |
| `DATABASE_PATH` | SQLite file path                     | `./data/kstreams.db`             |
| `NODE_ENV`      | `development` or `production`        | `development`                    |

## Sample Content

On first run the app seeds:

- Default genres
- One demo server pointing at public Google sample bucket
- Several **authorized public-domain / open-movie demo titles** (Big Buck Bunny, Sintel, Tears of Steel, etc.) with working MP4 streams

**These are for testing the player only.** Replace them with your own licensed or owned content via the Admin → Movies and Admin → Servers sections.

## Admin Workflow

1. Sign in as admin → open **Admin** in the header.
2. **Servers** – Add your media server base URL or direct host. Mark active/inactive. Notes stay private.
3. **Movies** – Add title, year, description, poster (upload or URL), assign server, paste the **authorized** full stream URL (or path), set Free/Premium and Featured, choose genres.
4. **Users** – Search, upgrade to Premium, downgrade, suspend or delete accounts.
5. **Settings** – Site name, hero text, etc.

Stream URLs are only returned to authenticated users who have the required membership. Private server credentials must never be placed in frontend code.

## Deployment (VPS / Cloud)

1. Clone or upload the project.
2. Install Node.js 18+.
3. `npm install --production`
4. Set strong `SESSION_SECRET`, `ADMIN_PASSWORD`, and `NODE_ENV=production` in `.env`.
5. Use a process manager (PM2 recommended):

```bash
npm install -g pm2
pm2 start server.js --name k-streams
pm2 save
pm2 startup
```

6. Put Nginx (or Caddy) in front with HTTPS (Let’s Encrypt). Example Nginx location:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
}
```

7. For production sessions at scale, replace the default MemoryStore with a Redis or SQLite session store.

## Important Legal Note

K STREAMS is designed so **you** configure only content and streams you own, have permission to distribute, or are licensed to stream. Do not scrape third-party platforms, bypass DRM, or host unauthorized copyrighted material.

## Future-Ready Architecture

The codebase is structured to accept later:

- M-Pesa / card payment gateways (membership activation after verified payment)
- Ratings, reviews, comments
- Multiple qualities / subtitles
- Recommendations & notifications
- PWA manifest
- Analytics
- Multiple admin roles

Payment and external provider features are **not** faked; they require real credentials and approval when you implement them.

## Project Structure

```
k-streams/
├── server.js              # Entry point
├── db/
│   ├── schema.sql
│   └── database.js        # SQLite init + seed
├── routes/
│   ├── home.js
│   ├── auth.js
│   ├── movies.js
│   └── admin.js
├── middleware/auth.js
├── views/                 # EJS templates
├── public/                # CSS, JS, images, uploads
├── data/                  # SQLite file (created at runtime)
├── .env.example
└── README.md
```

## License

MIT – use and adapt for your authorized streaming service.


## Free movies and external downloads

K STREAMS includes a separate `/free-movies` shelf with selected public-domain Internet Archive titles. The Watch links use the Archive's embedded player, while Download opens the Archive item's official download listing (available formats depend on the item). No movie files are stored in the K STREAMS database.

The first-run catalogue now seeds His Girl Friday and Plan 9 from Outer Space as free-source examples. The startup migration removes the old Google sample-bucket demo movies and their broken stream URLs. To add more titles, confirm the source item's rights statement and playback/download availability, then add its Archive identifier to `routes/free-movies.js`. Copyright status can differ by country.

## Expanded free-movie catalogue (v1.2)

The `/free-movies` page now queries the Internet Archive Advanced Search API at runtime. It requests movie records from the `feature_films` collection whose uploader-supplied `licenseurl` metadata contains `publicdomain`, sorts by Archive download counts or recently added date, and paginates 24 records at a time (up to 100 pages). This makes the catalogue capable of displaying well over 100 records without inserting movie records or media files into the K STREAMS database.

Each result links to the Internet Archive embedded player and source item page. Its Download button calls the item metadata endpoint, lists available non-private video files, and links to the source-hosted file; if no direct video file is listed, it falls back to the official download directory. Poster thumbnails are loaded from the Archive thumbnail service. Search is title-based; genre chips filter the currently loaded page using Archive subject metadata. The page also links to other free/legal catalogues (Library of Congress, Blender Open Movies, Wikimedia Commons, Plex and Tubi); those services have their own playback and download restrictions and are not scraped or presented as direct download servers.

**Rights and availability:** public-domain licence metadata is supplied by uploaders and is not a legal guarantee. Users should inspect each source item's rights statement and local rules before reuse or redistribution. Some records may have no playable video file, and some download options may be unavailable. K STREAMS does not proxy, re-host, or bypass access controls on third-party media.

**Runtime:** Node.js 18 or later is required for the built-in `fetch` and `AbortSignal.timeout` used by the live catalogue. The free-movie API caches each search for 10 minutes in memory. Internet Archive availability and rate limits are outside K STREAMS' control.

## In-app MP4 playback and downloads (v1.3)

The Free Movies catalogue now delivers supported MP4 files through K STREAMS itself:

- **Play in K STREAMS** loads a native HTML5 video player in the movie card. It does not open a separate browser tab or send the viewer to the Archive page.
- **Download MP4** lists MP4 files and starts a download from a same-origin K STREAMS URL. The server streams the file from Internet Archive with an attachment response.
- The delivery route forwards HTTP byte-range requests and range response headers, which allows seeking in the in-page player when the upstream host supports ranges.
- The server looks up each item in Internet Archive metadata and only serves MP4 files whose item metadata contains a public-domain licence URL. This metadata is supplied by uploaders and is not a legal guarantee; users should review the source rights statement.
- K STREAMS does not store the movie files in its database or on the app server. The app proxies the media while it is watched or downloaded, so bandwidth is used by the K STREAMS host.
- Only direct MP4 files are offered in the in-app player/download list. Items without a suitable MP4 cannot be played through this route; choose another title or use its source page to review available formats.

This proxy uses the fixed `archive.org` upstream host and validates the requested filename against the item's metadata; it is not a general-purpose URL proxy.


## Cinema player controls (v1.4)

The in-app MP4 player opens in a cinema-style fullscreen overlay (subject to browser fullscreen permission) and includes play/pause, seek bar, elapsed/total time, volume, mute, playback speed, fullscreen toggle, Picture-in-Picture where supported, minimize-to-floating-player, restore, and close. Keyboard shortcuts: Space/K play or pause, F fullscreen, M mute, Left/Right seek 10 seconds. On browsers that do not support Picture-in-Picture, the PiP control falls back to the floating mini-player.
