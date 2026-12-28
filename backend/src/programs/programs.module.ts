import { Module } from '@nestjs/common';
import { OrganizationsController } from './organizations.controller.js';
import { ProgramsController } from './programs.controller.js';
import { ProgramsRepository } from './programs.repository.js';
import { ProgramsService } from './programs.service.js';

/**
 * Programs, scope, rewards and Safe Harbor (T16, ADR 0005). So far the persistence layer and
 * the operator API; the public catalog and Safe Harbor acceptance build on them.
 */
@Module({
  controllers: [ProgramsController, OrganizationsController],
  providers: [ProgramsRepository, ProgramsService],
  exports: [ProgramsRepository],
})
export class ProgramsModule {}
