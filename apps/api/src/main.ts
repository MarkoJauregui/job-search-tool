import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Runs onModuleDestroy on Ctrl+C or SIGTERM, so Prisma closes its connections.
  app.enableShutdownHooks();

  const port = process.env.PORT ?? 3001;
  // Localhost only, like Postgres in docker-compose.yml: /pipeline holds where
  // I applied and has no auth. Open it up only once auth is in front of it.
  await app.listen(port, '127.0.0.1');
  Logger.log(`API listening on http://localhost:${port}`, 'Bootstrap');
}
await bootstrap();
