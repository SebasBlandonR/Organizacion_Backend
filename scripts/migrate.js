const setupDb = require('../src/database/setup');
const pool = require('../src/config/database');
const fs = require('node:fs/promises');
const path = require('node:path');

const runMigrations = async () => {
  await setupDb();
  const migrationDir = path.join(__dirname, '..', 'src', 'database', 'migrations');
  const files = (await fs.readdir(migrationDir)).filter((file) => file.endsWith('.sql')).sort();
  for (const file of files) {
    await pool.query(await fs.readFile(path.join(migrationDir, file), 'utf8'));
    console.log(`Migración aplicada: ${file}`);
  }
};

runMigrations()
  .then(() => pool.end())
  .catch(async (error) => {
    console.error('Migración fallida:', error.message);
    await pool.end();
    process.exitCode = 1;
  });