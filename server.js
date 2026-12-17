// Entry file for hosts that start the app with plain node (such as Hostinger's Node.js web
// apps). Run "npm run build" first: it builds the web app and turns the server into
// JavaScript in server/dist. On your own computer, "npm run dev" and "npm start" don't use this.
process.env.NODE_ENV ??= 'production';

import('./server/dist/index.js').catch((err) => {
  console.error('The server could not start. Did "npm run build" run?', err);
  process.exit(1);
});
