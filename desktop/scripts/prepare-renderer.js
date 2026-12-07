const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const desktopDir = path.resolve(__dirname, '..');
const frontendDir = path.resolve(desktopDir, '..', 'frontend');
const frontendDist = path.join(frontendDir, 'dist');
const rendererDir = path.join(desktopDir, 'renderer');

console.log('Building frontend for desktop (VITE_BASE=./)...');
execSync('npm run build', {
  cwd: frontendDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_BASE: './',
  },
});

if (fs.existsSync(rendererDir)) {
  fs.rmSync(rendererDir, { recursive: true, force: true });
}
fs.cpSync(frontendDist, rendererDir, { recursive: true });
console.log('Copied frontend/dist -> desktop/renderer');
