// Runs a `prisma migrate` command against the test database (.env.test).
// Usage: node test/migrate-test-db.js            (applies all migrations)
//        node test/migrate-test-db.js status
const { config } = require('dotenv');
const { execSync } = require('child_process');
const { resolve } = require('path');

config({ path: resolve(__dirname, '../.env.test'), override: true, quiet: true });

if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.includes('_test')) {
  console.error('DATABASE_URL in .env.test must point at a database whose name contains "_test".');
  process.exit(1);
}

const args = process.argv.slice(2);
const command = args.length > 0 ? args.join(' ') : 'deploy';
execSync(`npx prisma migrate ${command}`, { stdio: 'inherit', env: process.env });
