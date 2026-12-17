# PG23 Jersey Collection

A personal football jersey collection, built as an installable web app (PWA).
Browse the gallery, search and filter, open any shirt for its full details, and create an
account to build, edit and photograph your own collection. Keep a wishlist, see your
collection's stats and club timelines, and share it on your own public page. It runs on
your own computer, and once installed it opens like a normal app and still works offline.

![Home](docs/home.png)

![My collection](docs/gallery.png)

| Jersey details | Stats (light theme) |
| --- | --- |
| ![Detail](docs/detail.png) | ![Stats](docs/stats.png) |

| Club timeline | Wishlist (light theme) |
| --- | --- |
| ![Timeline](docs/timeline.png) | ![Wishlist](docs/wishlist.png) |

| Public collection page | On a phone-sized screen |
| --- | --- |
| ![Public page](docs/public.png) | ![Mobile](docs/mobile.png) |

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

## Put it online

To run it on a website (for example a subdomain like `jerseys.aiufoodcourt.com` on
Hostinger), follow [docs/HOSTINGER.md](docs/HOSTINGER.md). `npm run build` builds both the
web app and the server, and `node server.js` starts it the way the host does.

## Using it

- **Accounts**: click **Sign up** to create an account with your name, email and password,
  and **Log in** to come back. Everyone gets their own **My collection**, which only they
  can change. The first account is the site owner: their jerseys are the public
  **PG23 Collection** shown on the home page. Only a jersey's owner sees the price paid.
- **Home page shirts**: the site owner can click **Choose these shirts** under the shirts
  at the top of the home page and pick up to five (the first goes in the middle; phones show
  the middle three). Spots left empty show favourites, then the newest shirts.
- **Forgot password?** on the login page sends a reset link that works once and expires in
  1 hour. Until you add email settings to `server/.env` (see `server/.env.example`; Gmail
  works with an App Password), the link is printed in the terminal where the app runs.
- **Add a jersey**: only club and season are required. Add as many photos as you like; the
  first one is the cover (use the star on a photo to make it the cover).
- **League**: pick one of the top six leagues (Premier League, La Liga, Serie A, Bundesliga,
  Ligue 1, Liga Portugal) or leagues you've used before, or just type any other league.
- **Manufacturer** and **Sponsor** work the same way: the big kit makers (Adidas, Nike,
  Puma…) and well-known shirt sponsors (Fly Emirates, Spotify…), plus the ones you've used
  before, or type your own.
- **Colours from the photo**: add the first photo and the shirt's main and second colour are
  read from it (the backdrop is ignored). **Undo** puts the old ones back, and you can also
  choose from common kit colours or any custom colour.
- **No photo yet?** The app draws the shirt in the colours you pick, with the player's name
  and number.
- **Search** looks through club, player, number, season, league, competition, manufacturer,
  sponsor and notes (press **Esc** to clear it). **Filters** narrow by club, season, kit type,
  condition, version, signed and favourites. Filters are kept in the address bar, so you can
  bookmark a view.
- **Already got it?** When you add a jersey or a wish, the app warns you if the same club,
  season and kit is already in your collection or wishlist.
- **Profile**: click your avatar to change your name, picture (drag to position it), email
  or password, or to delete your account. **Add cover** puts your own picture across the
  top; without one, the cover shows a strip of your shirts (favourites first).
- **Wishlist**: keep track of shirts you want, with a priority and budget. **Got it!** turns
  a wish into a jersey in one step.
- **Stats** shows totals, spending, your oldest and newest shirts, and charts by club,
  player, league, kit maker, sponsor, decade, kit and version. Each chart says how many
  shirts have that detail filled in; click a bar to see those shirts. **Club timelines** lay out each club's shirts season by season.
- **Players**: every name on the back of a shirt gets a page (from **Players** on the
  collection page, or by clicking the player's name on a jersey) with their shirts in season
  order, the numbers they wore and their career in shirts, such as Sporting CP → Manchester
  United → Real Madrid.
- **Player name** suggests the players you already have, so their shirts stay together on one
  page, and fills in the number they usually wear (at that club if you have one, otherwise
  their most common number). A number you type yourself is never changed.
- **Zoom into photos**: click a jersey's photo to see it full screen. Scroll, pinch or
  double-click to zoom in, drag to look around, and swipe or use the arrow keys for the next
  photo.
- **Share your collection**: on your profile, switch on **Public collection** and choose a
  link name. Your page at `/u/<link-name>` shows your shirts, but never prices, your email
  or your wishlist. Every public collection is listed on the **Members** page.
- **Import from a spreadsheet**: in **My collection**, click **Import** and choose a CSV file
  (in Excel: **File → Save As → CSV**). Download the template to see the columns. Shirts
  already in your collection are skipped.
- **Light or dark**: the sun/moon button in the top bar switches the theme.
- **Estimated value**: next to the price paid, note what a shirt is worth today. **Stats**
  then shows the collection's total value and your gain or loss. Only you see both numbers.
- **Likes**: tap the ❤ on shirts in other members' public collections. The **Members** page
  shows the most-liked shirts.
- **Export**: in **My collection**, **Export** downloads your whole collection as a CSV file
  that opens in Excel (and can be imported again).
- **Collection goals**: on **Goals**, pick a club, a kit (or any kit) and a run of seasons,
  such as every United home shirt from 2000/01 to 2024/25. Each goal shows how many seasons
  you have, and which are missing; one tap adds a missing season to your wishlist.
- **Matchday memories**: on any of your jerseys, **Add a match** records a game you wore it
  to or watched it in: date, opponent, competition, ground, score and what you remember.
  They show as a timeline on the jersey and on its print card, and are kept in backups.
- **Print card**: on any jersey, **Print card** opens a one-page sheet with its photo and
  details, for a display frame or insurance records.
- **Photos are shrunk automatically** before upload (to 2000 pixels on the long side), so
  phone photos don't fill your disk or slow the app down.
- **iPhone photos (HEIC) work too**: pick them straight from your phone or a folder and the
  app turns them into JPEGs in your browser, the right way up. The converter (about 3 MB) is
  only downloaded the first time you pick one. JPEG, PNG, WebP, AVIF and GIF also work.

## Where your data lives

Everything is stored on your computer, in `server/data/` unless you set `DATA_DIR` in
`server/.env` to another folder. The server prints the folder it uses when it starts.

- `jerseys.db`: the database (SQLite). The **SQLite Viewer** VS Code extension can open it.
- `uploads/`: your photos and profile pictures.

**Keep the data folder out of OneDrive, Dropbox or similar.** Sync apps can copy the
database while it's being written and damage it. A folder such as
`C:/Users/<you>/JerseyCollectionData` is a good choice.

**Back up from your profile**: **Download backup** saves a zip with your jerseys, photos,
wishlist, profile picture and cover. **Restore** adds a backup back into your account (anything
already there is skipped). The data folder is deliberately not committed to GitHub (see
`.gitignore`), so your photos and prices stay private.

**Automatic backups**: every 7 days the app also saves a zip of *everything* (all accounts,
jerseys and photos) to a `backups` folder inside the data folder, keeping the newest 5. The
site owner can see them and click **Back up now** on their profile. To restore one, stop the
app and unzip it into the data folder. Change the schedule, how many are kept, or the folder
with `BACKUP_EVERY_DAYS`, `BACKUP_KEEP` and `BACKUP_DIR` in `server/.env`; pointing
`BACKUP_DIR` at another drive or a OneDrive folder keeps a copy safe if this disk fails.

## How it's built

| Part | Technology |
| --- | --- |
| Front end | React 19, TypeScript, Vite, Tailwind CSS 4, React Router |
| App install and offline | vite-plugin-pwa (web app manifest + Workbox service worker) |
| Back end | Node.js, Express 5, TypeScript (run with `tsx`) |
| Database | SQLite, built into Node.js (`node:sqlite`) |
| Photos | Uploaded with `multer`, stored as files |
| Accounts | scrypt-hashed passwords, signed http-only cookie (JWT) |
| Email | `nodemailer` (optional; links are printed in the terminal without it) |
| Backups | Zip files made with `fflate` |

```
client/                 React app (the part you see)
  src/pages/            Home, gallery, jersey detail and form, accounts, profile,
                        wishlist, stats, timeline, import, members, public pages
  src/components/       Cards, shirt illustration, layout, charts, avatar cropper
  src/lib/types.ts      Kit types, conditions, versions and sizes (edit these lists freely)
  test/                 Tests of the app's own logic (npm test)
  public/               App icons
server/                 API and database
  src/db.ts             Database tables and queries
  src/routes.ts         API endpoints (jerseys, accounts, wishlist, backup, members)
  src/backup.ts         Backup, restore and spreadsheet import
  src/autobackup.ts     Scheduled whole-site backups
  test/                 API tests (npm test)
  src/mail.ts           Password-reset and email-change messages
  src/seed.ts           The sample jerseys
  .env.example          Settings template
```

### Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API (port 3001) and web app (port 5173) with live reload |
| `npm run build` | Builds the web app, and the server for hosting (`node server.js`) |
| `npm start` | Runs the built app on http://localhost:3000 |
| `npm run typecheck` | Checks the TypeScript code for errors |
| `npm test` | Runs the automated tests (uses a temporary folder, never your real data) |

The same checks run on GitHub every time code is pushed (see the **Actions** tab, and
`.github/workflows/test.yml`). If one fails, GitHub emails you and marks the commit with a red ✗.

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
- Forgot your password? Use **Forgot password?** on the login page. Without email settings,
  the reset link appears in the terminal where the app runs.
