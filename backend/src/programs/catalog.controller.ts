import { Controller, Get, Headers, Param, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiZodQuery } from '../common/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe.js';
import { Public } from '../identity/authorization/decorators.js';
import { CatalogService } from './catalog.service.js';
import { pickLocale } from './domain/locales.js';
import {
  catalogQuerySchema,
  programQuerySchema,
  type CatalogQuery,
  type ProgramQuery,
} from './programs.schemas.js';

@ApiTags('programs (public catalog)')
@Controller('programs')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @ApiOperation({
    summary: 'Active public programs with their reward range',
    description:
      'No login. Texts come in `lang`, else Accept-Language, else English. `intake` says ' +
      'whether the program takes reports now, and if not, why.',
  })
  @ApiZodQuery(catalogQuerySchema)
  @Public()
  @Get()
  list(
    @Query(new ZodValidationPipe(catalogQuerySchema)) query: CatalogQuery,
    @Headers('accept-language') acceptLanguage: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.vary('Accept-Language');
    return this.catalog.list(query, pickLocale(query.lang, acceptLanguage));
  }

  @ApiOperation({
    summary: 'One program: scope, rules, rewards and Safe Harbor text',
    description:
      'The current published version, or an older one with `version`. Private and unpublished programs answer 404.',
  })
  @ApiZodQuery(programQuerySchema)
  @Public()
  @Get(':slug')
  get(
    @Param('slug') slug: string,
    @Query(new ZodValidationPipe(programQuerySchema)) query: ProgramQuery,
    @Headers('accept-language') acceptLanguage: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.vary('Accept-Language');
    return this.catalog.get(
      slug,
      query.version,
      pickLocale(query.lang, acceptLanguage),
    );
  }

  @ApiOperation({
    summary: 'Change history of a program, newest version first',
  })
  @Public()
  @Get(':slug/versions')
  versions(@Param('slug') slug: string) {
    return this.catalog.versions(slug);
  }
}
