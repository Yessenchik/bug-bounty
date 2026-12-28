import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { OrganizationsController } from './organizations.controller.js';
import { ProgramsController } from './programs.controller.js';
import { ProgramsRepository } from './programs.repository.js';
import { ProgramsService } from './programs.service.js';
import { SafeHarborController } from './safe-harbor.controller.js';
import { SafeHarborService } from './safe-harbor.service.js';

/**
 * Programs, scope, rewards and Safe Harbor (T16, ADR 0005). Report intake (T18) uses
 * SafeHarborService.assertCanSubmit.
 */
@Module({
  controllers: [
    CatalogController,
    ProgramsController,
    OrganizationsController,
    SafeHarborController,
  ],
  providers: [
    ProgramsRepository,
    ProgramsService,
    CatalogService,
    SafeHarborService,
  ],
  exports: [ProgramsRepository, SafeHarborService],
})
export class ProgramsModule {}
