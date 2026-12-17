// Entry file for hosts that start the app with plain node (such as Hostinger's Node.js web
// apps). "npm install" builds the app (see scripts/postinstall.mjs); if the built files are
// missing anyway, they're built here once before starting. On your own computer,
// "npm run dev" and "npm start" don't use this file.
const { existsSync } = require('node:fs');
const { execSync } = require('node:child_process');
const path = require('node:path');

process.env.NODE_ENV ??= 'production';

const built = ['server/dist/index.js', 'client/dist/index.html'].every((f) =>
  existsSync(path.join(__dirname, f)),
);
if (!built) {
  console.log('The app has not been built yet: building it now (this takes a minute)…');
  execSync('npm run build', { cwd: __dirname, stdio: 'inherit' });
}

import('./server/dist/index.js').catch((err) => {
  console.error('The server could not start.', err);
  process.exit(1);
});
