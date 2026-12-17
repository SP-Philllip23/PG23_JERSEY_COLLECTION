# Putting PG23 online with Hostinger

This puts the app on a subdomain such as `jerseys.aiufoodcourt.com`, using the Node.js web
app hosting that comes with Hostinger web hosting plans (Business/Unlimited and up). Each
app counts as one website on your plan.

Hostinger builds the app from GitHub, so every time you push to GitHub the website updates
by itself.

> **Before you trust it with your real collection, do step 5.** Hostinger replaces the app's
> files on every update. Your database and photos are kept in a separate folder (`DATA_DIR`)
> so updates don't touch them, but Hostinger's documentation doesn't promise that folder is
> kept, so check it once.

## 1. Find your home folder

In hPanel, open **Websites → aiufoodcourt.com → File Manager** (or **Files → File
Manager**). At the top you'll see a path such as `/home/u123456789/`. The part
`u123456789` is your account name. Write the whole path down: your data will live in a
folder inside it, for example:

```
/home/u123456789/pg23-data
```

It must **not** be inside `public_html` or `hbuilds`: Hostinger rewrites those on every
update.

## 2. Make a secret key

On your computer, in the VS Code terminal, run:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the long line it prints. It keeps people logged in; keep it private and never put it
on GitHub.

## 3. Create the app

1. In hPanel go to **Websites → Add website** and choose **Node.js web app** (it may be
   called **Web app** or listed under **Web Apps**).
2. Choose **Import Git repository**, connect GitHub and pick
   `SP-Philllip23/PG23_JERSEY_COLLECTION`, branch `main`.
3. For the domain, choose to use a **subdomain** and enter `jerseys.aiufoodcourt.com` (or
   another name you like). If it only offers a temporary address, use that for now; you can
   connect the subdomain later under the app's **Domains**.
4. Build settings:

   | Setting | Value |
   |---|---|
   | Framework | **Express** (or "Other" if Express isn't offered) |
   | Node.js version | **24** (22 also works) |
   | Root directory | `./` (the top of the repository) |
   | Build script | `build` |
   | Entry file | `server.js` |

5. Environment variables (paste these, with your own values):

   ```
   JWT_SECRET=the-long-line-from-step-2
   DATA_DIR=/home/u123456789/pg23-data
   APP_URL=https://jerseys.aiufoodcourt.com
   TRUST_PROXY=1
   BACKUP_EVERY_DAYS=7
   BACKUP_KEEP=5
   ```

   To send "Forgot password?" emails, also copy the five `SMTP_HOST`, `SMTP_PORT`,
   `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` lines from your `server/.env`. Type them into
   Hostinger yourself; they are never put on GitHub.

   **Don't add `NODE_ENV`.** The app sets it by itself when it starts. If you set it here,
   Hostinger skips installing the tools the build needs and the build fails.

6. Click **Deploy** and wait for the build (a few minutes the first time).

## 4. Claim the site straight away

Open the new address and **Sign up at once**. The first account created becomes the site
owner: its jerseys are the public PG23 Collection on the home page. Use your own email.

## 5. Check your data survives an update

1. Add a test jersey with a photo.
2. In hPanel, open the app and click **Redeploy** (or push any small change to GitHub).
3. When it's done, reload the site. The test jersey and its photo should still be there,
   and you should still be logged in.
4. Also check **File Manager**: your `pg23-data` folder should contain `jerseys.db` and an
   `uploads` folder.

If the jersey has gone, stop here and don't move your real collection over yet.

## 6. Move your collection over

1. On your computer (with the app running), go to **Profile → Download backup**.
2. On the live site, log in, go to **Profile → Restore** and choose that zip. Your jerseys,
   photos, wishlist, goals and matchday memories are added.
3. Delete the test jersey and any sample jerseys you don't want.

## Good to know

- **The first visit can be slow.** Hostinger stops the app after a while without visitors
  and starts it again on the next visit, which takes a few seconds.
- **Automatic backups** are saved in `pg23-data/backups`. Because the app sleeps when nobody
  visits, they run when it wakes up rather than exactly on schedule. Now and then, also use
  **Download backup** in your profile to keep a copy on your own computer.
- **Updating the site**: push to GitHub (or ask Claude to). Hostinger rebuilds it.
- **If email doesn't arrive**, Hostinger may be blocking outgoing mail to Gmail. Everything
  else still works; ask Hostinger support whether port 587 to `smtp.gmail.com` is allowed.
- **If the build fails**, open the deployment's log in hPanel and look at the last red lines.
