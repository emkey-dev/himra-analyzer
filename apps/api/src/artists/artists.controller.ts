import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ArtistsService } from './artists.service';
import {
  createArtistSchema,
  type CreateArtistDto,
} from './dto/artists.schemas';

@ApiTags('artists')
@Controller('artists')
export class ArtistsController {
  constructor(private readonly artistsService: ArtistsService) {}

  @Get()
  @ApiOperation({ summary: 'List artists' })
  @ApiOkResponse({ description: 'Artist list' })
  list() {
    return this.artistsService.list();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get artist by id' })
  @ApiOkResponse({ description: 'Artist details' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.artistsService.getById(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create an artist' })
  @ApiCreatedResponse({ description: 'Artist created' })
  create(
    @Body(new ZodValidationPipe(createArtistSchema)) body: CreateArtistDto,
  ) {
    return this.artistsService.create(body);
  }
}
