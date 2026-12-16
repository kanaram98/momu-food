import 'reflect-metadata';
import { config } from 'dotenv';

// Load DATABASE_URL etc. from the .env at the top of the repo (on your PC).
// On a host like Render the values come from its settings instead; this then does nothing.
config({ path: '../../.env' });

import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('v1');
  // Hosts like Render pass requests through one proxy: read the visitor's address from it
  // (saved with each consent as proof, doc 05). On your PC there is no proxy; nothing changes.
  app.set('trust proxy', 1);

  // Complaint photos come inside JSON as base64 (up to 2 MB, so about 2.7 MB of text).
  app.useBodyParser('json', { limit: '3mb' });

  // Which websites may call the API. Locally: any. Online: only the addresses in
  // CORS_ORIGINS, e.g. "https://momu-partner.onrender.com" (comma-separated).
  const origins = process.env.CORS_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors(origins?.length ? { origin: origins } : undefined);

  // Hosts tell the app which port to use in PORT; on your PC it is API_PORT or 3000.
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`Momu API on port ${port} (health: /v1/health)`);
}
void bootstrap();
