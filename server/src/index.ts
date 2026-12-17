import { existsSync } from 'node:fs';
import { app } from './app.js';
import { startAutoBackups } from './autobackup.js';
import {
  AUTO_BACKUP,
  CLIENT_DIST,
  DATA_DIR,
  EMAIL_ENABLED,
  IS_PROD,
  PORT,
  SMTP,
  USING_RANDOM_SECRET,
} from './config.js';
import { seedIfEmpty } from './seed.js';

seedIfEmpty();

app.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(IS_PROD ? `\n  Jersey collection running at ${url}\n` : `  API ready at ${url}/api`);
  console.log(`  Data folder: ${DATA_DIR}`);
  console.log(
    EMAIL_ENABLED
      ? `  Email: sending from ${SMTP.from} via ${SMTP.host}`
      : '  Email: not set up, so reset and confirmation links are printed here',
  );
  console.log(
    AUTO_BACKUP.everyDays
      ? `  Automatic backups: every ${AUTO_BACKUP.everyDays} day(s), keeping ${AUTO_BACKUP.keep}, in ${AUTO_BACKUP.dir}`
      : '  Automatic backups: off',
  );
  startAutoBackups();
  if (USING_RANDOM_SECRET) {
    console.warn(
      '  ⚠  No JWT_SECRET in server/.env, so everyone is logged out when the server restarts.',
    );
  }
  if (IS_PROD && !process.env.DATA_DIR) {
    console.warn('  ⚠  DATA_DIR is not set. Online, set it to a folder outside the app, or updates may wipe your data.');
  }
  if (IS_PROD && !existsSync(CLIENT_DIST)) {
    console.warn('  ⚠  No built web app found. Run "npm run build" first.');
  }
});
