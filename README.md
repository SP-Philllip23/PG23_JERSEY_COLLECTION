# PG23 Jersey Collection

A personal football jersey collection, built as an installable web app (PWA).
Browse the gallery, search and filter, open any shirt for its full details, and create an
account to build, edit and photograph your own collection. It runs on your own computer, and
once installed it opens like a normal app and still works offline.

![Gallery](docs/gallery.png)

| Jersey details | On a phone-sized screen |
| --- | --- |
| ![Detail](docs/detail.png) | ![Mobile](docs/mobile.png) |

## What you need

- **Node.js 22.13 or newer** (the LTS version from [nodejs.org](https://nodejs.org) is fine; Node 24 works)
- **Visual Studio Code**

No C++ compiler or Visual Studio build tools are needed: the database is the SQLite that
comes built into Node.js.

## Run it in Visual Studio Code

1. Open this folder in VS Code (**File → Open Folder…**).
2. Open a terminal (**Terminal → New Terminal**) and install everything once:
   ```bash
   npm install
   ```
3. Copy `server/.env.example` to `server/.env` and set `JWT_SECRET` to any long random
   text. (If you skip this, everyone is logged out whenever the server restarts.)
4. Start the app:
   ```bash
   npm run dev
   ```
5. Open **http://localhost:5173** in your browser.

You can also press **Ctrl+Shift+B** (Cmd+Shift+B on Mac) to run `npm run dev` from VS Code.
Stop the app with **Ctrl+C** in the terminal.

The first time it starts, the app adds 6 **sample** jerseys so the gallery isn't empty.
The first person to **Sign up** becomes the site owner and gets these jerseys; click
**Remove samples** in **My collection** when you're ready to add your own.

## Install it as an app

Development mode (`npm run dev`) is for working on the code. To use the collection as an
installed app:

```bash
npm run build
npm start
```

Then open **http://localhost:3000** in Chrome or Edge and click **Install app** in the top
bar (or the install icon in the address bar). It gets its own window and Start menu / Dock
icon, and keeps showing your collection and photos when you're offline.
The installed app needs `npm start` running to add or edit jerseys.

## Using it

- **Accounts**: click **Sign up** to create an account with your name, email and password,
  and **Log in** to come back. Everyone gets their own **My collection**, which only they
  can change. The first account is the site owner: their jerseys are the public
  **PG23 Collection** shown on the home page. Only a jersey's owner sees the price paid.
- **Forgot password?** on the login page sends a reset link that works once and expires in
  1 hour. Until you add email settings to `server/.env` (see `server/.env.example`; Gmail
  works with an App Password), the link is printed in the terminal where the app runs.
- **Add a jersey**: only club and season are required. Add as many photos as you like; the
  first one is the cover (use the star on a photo to make it the cover).
- **No photo yet?** The app draws the shirt in the colours you pick, with the player's name
  and number.
- **Search** looks through club, player, number, season, league, competition, manufacturer,
  sponsor and notes. **Filters** narrow by club, season, kit type, condition, version, signed
  and favourites. Filters are kept in the address bar, so you can bookmark a view.

## Where your data lives

Everything is stored on your computer in `server/data/`:

- `server/data/jerseys.db`: the database (SQLite). The **SQLite Viewer** VS Code extension
  can open it.
- `server/data/uploads/`: your photos.

**Back up the `server/data` folder** to keep your collection safe. It is deliberately not
committed to GitHub (see `.gitignore`), so your photos and prices stay private.

## How it's built

| Part | Technology |
| --- | --- |
| Front end | React 19, TypeScript, Vite, Tailwind CSS 4, React Router |
| App install and offline | vite-plugin-pwa (web app manifest + Workbox service worker) |
| Back end | Node.js, Express 5, TypeScript (run with `tsx`) |
| Database | SQLite, built into Node.js (`node:sqlite`) |
| Photos | Uploaded with `multer`, stored as files |
| Owner login | Password in `server/.env`, signed http-only cookie (JWT) |

```
client/                 React app (the part you see)
  src/pages/            Gallery, jersey detail, add/edit form, login
  src/components/       Cards, shirt illustration, layout, install button
  src/lib/types.ts      Kit types, conditions, versions and sizes (edit these lists freely)
  public/               App icons
server/                 API and database
  src/db.ts             Database tables and queries
  src/routes.ts         API endpoints (/api/jerseys, /api/auth, photos)
  src/seed.ts           The sample jerseys
  .env.example          Settings template
```

### Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API (port 3001) and web app (port 5173) with live reload |
| `npm run build` | Builds the web app for installing |
| `npm start` | Runs the built app on http://localhost:3000 |
| `npm run typecheck` | Checks the TypeScript code for errors |

### Jersey fields

Club, season, kit type (home, away, third, fourth, goalkeeper, special edition, retro,
training), player name and number, league, competition, manufacturer, sponsor, size,
condition, version (replica, authentic, player issue, match worn), signed, favourite, main
and second colour, date acquired, price paid (owner only), story & notes, and photos.

## Troubleshooting

- **`gyp ERR! find VS` or "missing any VC++ toolset" during `npm install`**: you have an
  older copy of the code. Get the latest from GitHub, delete the `node_modules` folder, and
  run `npm install` again. This version doesn't compile anything.
- **`EPERM` or "operation not permitted" errors on Windows**: OneDrive can lock files while
  it syncs `node_modules`. Move the project to a folder outside OneDrive, such as
  `C:\Projects\PG23_JERSEY_COLLECTION`, or pause OneDrive syncing while you install.
- **"node:sqlite" not found**: update Node.js to 22.13 or newer (`node -v` shows your version).

## Notes

- To look at the collection from a phone on the same Wi-Fi, run `npm start` and open
  `http://<your-computer's-IP>:3000` on the phone. It works as a website there; installing
  on a phone needs HTTPS, which a local setup doesn't have.
- If you forget your password, change `OWNER_PASSWORD` in `server/.env` and restart.
