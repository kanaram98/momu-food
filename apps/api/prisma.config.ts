import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Read the shared .env from the repo root (two folders up).
config({ path: '../../.env' });

export default defineConfig({
  schema: 'prisma/schema.prisma',
    migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: { url: process.env.DATABASE_URL },
});