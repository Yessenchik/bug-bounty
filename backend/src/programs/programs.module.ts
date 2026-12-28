import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { OrganizationsController } from './organizations.controller.js';
import { ProgramsController } from './programs.controller.js';
import { ProgramsRepository } from './programs.repository.js';
import { ProgramsService } from './programs.service.js';

/**
 * Programs, scope, rewards and Safe Harbor (T16, ADR 0005). So far the operator API and
 * the public catalog; Safe Harbor acceptance builds on them.
 */
@Module({
  controllers: [CatalogController, ProgramsController, OrganizationsController],
  providers: [ProgramsRepository, ProgramsService, CatalogService],
  exports: [ProgramsRepository],
})
export class ProgramsModule {}
