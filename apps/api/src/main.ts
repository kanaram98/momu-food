import 'reflect-metadata';
import { config } from 'dotenv';

// Load DATABASE_URL etc. from the .env at the top of the repo.
config({ path: '../../.env' });

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('v1');
  app.enableCors();
  const port = Number(process.env.API_PORT ?? 3000);
  await app.listen(port);
  console.log(`Momu API on http://localhost:${port}/v1/health`);
}
void bootstrap();
