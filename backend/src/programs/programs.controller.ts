import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiZodBody, ApiZodQuery } from '../common/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe.js';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../identity/authorization/decorators.js';
import {
  closeProgramExample,
  createProgramExample,
  saveDraftExample,
} from './programs.examples.js';
import {
  closeProgramSchema,
  createProgramSchema,
  listProgramsQuerySchema,
  saveDraftSchema,
  type CloseProgramDto,
  type CreateProgramDto,
  type ListProgramsQuery,
  type SaveDraftDto,
} from './programs.schemas.js';
import { ProgramsService } from './programs.service.js';

@ApiTags('programs (operator)')
@Controller()
export class ProgramsController {
  constructor(private readonly programs: ProgramsService) {}

  @ApiOperation({
    summary: 'List all programs, drafts and private ones included (operator)',
  })
  @ApiZodQuery(listProgramsQuerySchema)
  @RequirePermissions('programs:manage')
  @Get('operator/programs')
  list(
    @Query(new ZodValidationPipe(listProgramsQuerySchema))
    query: ListProgramsQuery,
  ) {
    return this.programs.list(query);
  }

  @ApiOperation({ summary: 'Create a program with its first draft (operator)' })
  @ApiZodBody(createProgramSchema, createProgramExample)
  @RequirePermissions('programs:manage')
  @Post('programs')
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Body(new ZodValidationPipe(createProgramSchema)) dto: CreateProgramDto,
  ) {
    return this.programs.create({ id: user.id, ip }, dto);
  }

  @ApiOperation({
    summary: 'Get the draft and the published version (operator)',
    description:
      '`draft` is null after a publish, `current` is null before the first one.',
  })
  @RequirePermissions('programs:manage')
  @Get('programs/:slug/draft')
  getDraft(@Param('slug') slug: string) {
    return this.programs.getDraft(slug);
  }

  @ApiOperation({
    summary: 'Save the draft, or open the next version (operator)',
    description:
      'Replaces the whole draft. It may be incomplete: the rules are checked on publish.',
  })
  @ApiZodBody(saveDraftSchema, saveDraftExample)
  @RequirePermissions('programs:manage')
  @Put('programs/:slug/draft')
  saveDraft(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(saveDraftSchema)) dto: SaveDraftDto,
  ) {
    return this.programs.saveDraft({ id: user.id, ip }, slug, dto);
  }

  @ApiOperation({
    summary: 'Publish the draft as the new current version (operator)',
    description:
      'The version can never be changed afterwards. 400 lists every problem of the draft; ' +
      '409 means there is no draft or the program is closed.',
  })
  @RequirePermissions('programs:manage')
  @Post('programs/:slug/publish')
  @HttpCode(HttpStatus.OK)
  publish(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Param('slug') slug: string,
  ) {
    return this.programs.publish({ id: user.id, ip }, slug);
  }

  @ApiOperation({ summary: 'Pause an active program (operator)' })
  @RequirePermissions('programs:manage')
  @Post('programs/:slug/pause')
  @HttpCode(HttpStatus.OK)
  pause(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Param('slug') slug: string,
  ) {
    return this.programs.pause({ id: user.id, ip }, slug);
  }

  @ApiOperation({ summary: 'Resume a paused program (operator)' })
  @RequirePermissions('programs:manage')
  @Post('programs/:slug/resume')
  @HttpCode(HttpStatus.OK)
  resume(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Param('slug') slug: string,
  ) {
    return this.programs.resume({ id: user.id, ip }, slug);
  }

  @ApiOperation({
    summary: 'Close a program for good, with a reason (operator)',
  })
  @ApiZodBody(closeProgramSchema, closeProgramExample)
  @RequirePermissions('programs:manage')
  @Post('programs/:slug/close')
  @HttpCode(HttpStatus.OK)
  close(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(closeProgramSchema)) dto: CloseProgramDto,
  ) {
    return this.programs.close({ id: user.id, ip }, slug, dto.reason);
  }
}
