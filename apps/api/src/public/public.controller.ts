import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AnalysesService } from '../analyses/analyses.service';

@ApiTags('public')
@Controller('public')
export class PublicController {
  constructor(private readonly analyses: AnalysesService) {}

  @Get('catalog')
  @ApiOperation({
    summary: 'Catalogue public des chansons déjà analysées (sans auth)',
  })
  @ApiOkResponse({ description: 'Catalogue' })
  catalog() {
    return this.analyses.listCatalog();
  }

  @Get('analyses/:id')
  @ApiOperation({
    summary: 'Aperçu public d’une analyse (sans paroles ni audio)',
  })
  @ApiOkResponse({ description: 'Aperçu' })
  preview(@Param('id', ParseUUIDPipe) id: string) {
    return this.analyses.getPublicPreview(id);
  }
}
