import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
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
import { acceptSafeHarborExample } from './programs.examples.js';
import {
  acceptSafeHarborSchema,
  type AcceptSafeHarborDto,
} from './programs.schemas.js';
import { SafeHarborService } from './safe-harbor.service.js';

@ApiTags('safe harbor')
@Controller('programs/:slug/safe-harbor')
export class SafeHarborController {
  constructor(private readonly safeHarbor: SafeHarborService) {}

  @ApiOperation({
    summary: 'Have I accepted the current version? (researcher)',
    description:
      '`lastAcceptedVersionNo` below `current.versionNo` means the terms changed since.',
  })
  @RequirePermissions('safe-harbor:accept')
  @Get()
  status(@CurrentUser() user: AuthUser, @Param('slug') slug: string) {
    return this.safeHarbor.status(user.id, slug);
  }

  @ApiOperation({
    summary: 'Accept the Safe Harbor terms of the current version (researcher)',
    description:
      'Send `contentSha256` and `safeHarbor.locale` from the program page you read. ' +
      '409 `terms_changed` means a newer version was published: read it first.',
  })
  @ApiZodBody(acceptSafeHarborSchema, acceptSafeHarborExample)
  @RequirePermissions('safe-harbor:accept')
  @Post()
  @HttpCode(HttpStatus.OK)
  accept(
    @CurrentUser() user: AuthUser,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(acceptSafeHarborSchema))
    dto: AcceptSafeHarborDto,
  ) {
    return this.safeHarbor.accept(
      { id: user.id, ip, userAgent: userAgent ?? null },
      slug,
      dto,
    );
  }
}
