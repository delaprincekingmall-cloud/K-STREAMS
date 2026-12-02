# Deploy K STREAMS (Node.js) to Render

This is the original full Express + EJS application.  
It runs as a normal Node.js server and keeps its own JSON database + file uploads.

## Why Render?

- Free tier available
- Supports persistent disk (needed for the JSON database and uploads)
- Simple Node.js support
- Automatic HTTPS

## Step-by-step deployment

### 1. Push the code to GitHub

1. Create a new GitHub repository
2. Upload / push the entire `k-streams-node` folder contents to it

```bash
cd k-streams-node
git init
git add .
git commit -m "K STREAMS v1.4 ready for Render"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/k-streams.git
git push -u origin main
```

### 2. Create a Render account

Go to https://render.com and sign up (GitHub login is easiest).

### 3. Create a new Web Service

1. Click **New +** → **Web Service**
2. Connect your GitHub repository
3. Configure:

| Setting          | Value                          |
|------------------|--------------------------------|
| Name             | `k-streams`                    |
| Region           | Choose closest to you          |
| Runtime          | Node                           |
| Build Command    | `npm install`                  |
| Start Command    | `node server.js`               |
| Instance Type    | Free                           |

### 4. Add Environment Variables

In the Render dashboard → Environment:

```
NODE_ENV=production
SESSION_SECRET=          ← click "Generate" or put a long random string
ADMIN_EMAIL=admin@kstreams.local
ADMIN_PASSWORD=Admin@KStreams2026!
```

**Important:** Change the admin password after first login.

### 5. Add Persistent Disk (required)

Because the app stores data in a local JSON file:

1. In the service settings go to **Disks**
2. Add a disk:
   - Name: `kstreams-data`
   - Mount Path: `/opt/render/project/src/data`
   - Size: 1 GB (free tier limit)

### 6. Deploy

Click **Create Web Service**.  
Render will build and start the app.  
After a few minutes you will get a URL like:

`https://k-streams-xxxx.onrender.com`

### 7. First login

- Go to the URL
- Sign in with:
  - Email: `admin@kstreams.local`
  - Password: `Admin@KStreams2026!`
- Immediately change the password in production.

## Notes

- Free tier services spin down after ~15 minutes of inactivity (first request after sleep can take 30–50 seconds).
- For a always-on service you need a paid plan.
- Uploads and the database will persist thanks to the disk you attached.
- The Supabase keys you provided earlier are **not used** in this version (this is the original self-contained app).

## Alternative hosts

You can also deploy the same code to:

- **Railway** (very easy)
- **Fly.io**
- **DigitalOcean App Platform**
- Any VPS (Ubuntu + Node + PM2 + Nginx)

---

If you want me to also prepare a version that uses **Supabase as the database** while still running as a Node.js Express server, tell me and I’ll do that next.
