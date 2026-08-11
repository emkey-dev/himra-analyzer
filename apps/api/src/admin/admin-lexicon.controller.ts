import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AdminLexiconService } from './admin-lexicon.service';
import {
  createLexiconSchema,
  updateLexiconSchema,
  type CreateLexiconDto,
  type UpdateLexiconDto,
} from './dto/lexicon.schemas';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.EDITOR)
@Controller('admin/nouchi-lexicon')
export class AdminLexiconController {
  constructor(private readonly lexicon: AdminLexiconService) {}

  @Get()
  @ApiOperation({ summary: 'List Nouchi lexicon entries (admin)' })
  @ApiOkResponse({ description: 'Lexicon list' })
  list(
    @Query('q') q?: string,
    @Query('active') active?: string,
  ) {
    const activeFilter =
      active === 'true' ? true : active === 'false' ? false : undefined;
    return this.lexicon.list({ q, active: activeFilter });
  }

  @Post()
  @ApiOperation({ summary: 'Create a Nouchi lexicon entry' })
  create(
    @Body(new ZodValidationPipe(createLexiconSchema)) body: CreateLexiconDto,
  ) {
    return this.lexicon.create(body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a Nouchi lexicon entry' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateLexiconSchema)) body: UpdateLexiconDto,
  ) {
    return this.lexicon.update(id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a Nouchi lexicon entry' })
  deactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.lexicon.deactivate(id);
  }
}
