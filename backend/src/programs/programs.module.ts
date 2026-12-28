import { Module } from '@nestjs/common';
import { ProgramsRepository } from './programs.repository.js';

/**
 * Programs, scope, rewards and Safe Harbor (T16, ADR 0005). This step holds the persistence
 * layer; the operator API, the public catalog and Safe Harbor acceptance build on it.
 */
@Module({
  providers: [ProgramsRepository],
  exports: [ProgramsRepository],
})
export class ProgramsModule {}
