const fs = require('fs');
const path = require('path');
const root = path.join(process.cwd(), 'src', 'modules');
function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile() && full.endsWith('.routes.js')) {
      try {
        require(full);
        console.log('OK:', path.relative(process.cwd(), full));
      } catch (err) {
        console.error('ERROR:', path.relative(process.cwd(), full), err.message);
        process.exitCode = 1;
      }
    }
  }
}
walk(root);
