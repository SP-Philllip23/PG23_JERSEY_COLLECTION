import { existsSync } from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  CLIENT_DIST,
  DATA_DIR,
  EMAIL_ENABLED,
  IS_PROD,
  PORT,
  SMTP,
  UPLOADS_DIR,
  USING_RANDOM_SECRET,
} from './config.js';
import { api } from './routes.js';
import { seedIfEmpty } from './seed.js';

seedIfEmpty();

const app = express();
app.disable('x-powered-by');
// Spreadsheet imports can be large; everything else stays small.
app.use('/api/jerseys/import', express.json({ limit: '5mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use(
  '/uploads',
  express.static(UPLOADS_DIR, { maxAge: '365d', immutable: true, fallthrough: false }),
);
app.use('/api', api);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// In "npm start" mode, the same server also serves the built web app.
if (IS_PROD && existsSync(CLIENT_DIST)) {
  app.use(
    express.static(CLIENT_DIST, {
      setHeaders: (res, file) => {
        if (file.endsWith('sw.js') || file.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );
  app.get('/{*splat}', (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
}

app.use((err: Error & { code?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'That photo is too big. Try a smaller image.' });
    return;
  }
  if ('status' in err && err.status === 404) {
    res.status(404).end();
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(IS_PROD ? `\n  Jersey collection running at ${url}\n` : `  API ready at ${url}/api`);
  console.log(`  Data folder: ${DATA_DIR}`);
  console.log(
    EMAIL_ENABLED
      ? `  Email: sending from ${SMTP.from} via ${SMTP.host}`
      : '  Email: not set up, so reset and confirmation links are printed here',
  );
  if (USING_RANDOM_SECRET) {
    console.warn(
      '  ⚠  No JWT_SECRET in server/.env, so everyone is logged out when the server restarts.',
    );
  }
  if (IS_PROD && !existsSync(CLIENT_DIST)) {
    console.warn('  ⚠  No built web app found. Run "npm run build" first.');
  }
});
