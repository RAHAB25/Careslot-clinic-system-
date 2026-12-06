import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(__dirname, '../.env.test'), override: true });
process.env.CLINIC_UTC_OFFSET = '+03:00';

if (!process.env.DATABASE_URL?.includes('_test')) {
  throw new Error(
    'Refusing to run e2e tests: DATABASE_URL must point at a database whose name contains "_test"',
  );
}
