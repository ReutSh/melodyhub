// A normal production build must not contain the demo tools (specs/stage-1.md §14.2).
// Runs after `vite build` in `npm run build`; skipped for builds made with VITE_DEMO_TOOLS=true.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnv } from 'vite';

const MARKER = 'Demo tools'; // the dialog's title, which appears nowhere else
const outDir = process.argv[2] ?? 'dist';

// Read the flag the way `vite build` does: the shell, then .env, .env.production and their .local files.
const env = loadEnv('production', process.cwd(), 'VITE_');
if (env.VITE_DEMO_TOOLS === 'true') {
  console.log('check-no-demo-tools: skipped (VITE_DEMO_TOOLS=true)');
  process.exit(0);
}

const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(js|html|css)$/.test(entry.name))
  .map((entry) => join(entry.parentPath, entry.name));
const found = files.filter((file) => readFileSync(file, 'utf8').includes(MARKER));

if (found.length > 0) {
  console.error(`check-no-demo-tools: "${MARKER}" found in the production build:\n  ${found.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-no-demo-tools: ok (${String(files.length)} files, no demo tools)`);
