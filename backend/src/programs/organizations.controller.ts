import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiZodBody } from '../common/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe.js';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../identity/authorization/decorators.js';
import { createOrganizationExample } from './programs.examples.js';
import {
  createOrganizationSchema,
  type CreateOrganizationDto,
} from './programs.schemas.js';
import { ProgramsService } from './programs.service.js';

@ApiTags('organizations')
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly programs: ProgramsService) {}

  @ApiOperation({
    summary: 'List the organizations that own programs (operator)',
  })
  @RequirePermissions('programs:manage')
  @Get()
  list() {
    return this.programs.listOrganizations();
  }

  @ApiOperation({ summary: 'Add an organization (operator)' })
  @ApiZodBody(createOrganizationSchema, createOrganizationExample)
  @RequirePermissions('programs:manage')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Body(new ZodValidationPipe(createOrganizationSchema))
    dto: CreateOrganizationDto,
  ) {
    return this.programs.createOrganization({ id: user.id, ip }, dto);
  }
}
