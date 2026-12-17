// Runs after "npm install". Hosts such as Hostinger's Express apps install the project but
// have no build step, so the web app and server are built here. GitHub's tests (CI) build
// in their own step, so they skip it.
import { execSync } from 'node:child_process';

if (process.env.CI || process.env.SKIP_BUILD_ON_INSTALL) {
  console.log('postinstall: skipping the build.');
} else {
  console.log('postinstall: building the web app and server…');
  execSync('npm run build', { stdio: 'inherit' });
}
