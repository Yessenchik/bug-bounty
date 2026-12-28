import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import {
  assertSeedAllowed,
  seedDemoPrograms,
} from '../programs/demo/seed-demo.js';
import { ProgramsRepository } from '../programs/programs.repository.js';
import { ProgramsService } from '../programs/programs.service.js';

/**
 * Adds three published demo programs to the catalog. Running it again changes nothing.
 *
 *   npm run build && npm run db:seed:demo
 *   docker compose exec backend node dist/scripts/seed-demo.js --allow-production
 *
 * The Docker image runs with NODE_ENV=production, so the local stack needs the flag.
 */
assertSeedAllowed(process.env.NODE_ENV, process.argv.slice(2));

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});
try {
  const { created, skipped } = await seedDemoPrograms(
    app.get(ProgramsService),
    app.get(ProgramsRepository),
  );
  for (const slug of created) console.log(`created  ${slug}`);
  for (const slug of skipped) console.log(`skipped  ${slug} (already exists)`);
} finally {
  await app.close();
}
