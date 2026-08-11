import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { CorrectionStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type { JwtPayload } from '../auth/types/jwt-payload';
import { CorrectionsService } from '../corrections/corrections.service';
import {
  reviewCorrectionSchema,
  type ReviewCorrectionDto,
} from '../corrections/dto/corrections.schemas';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.EDITOR)
@Controller('admin/corrections')
export class AdminCorrectionsController {
  constructor(private readonly corrections: CorrectionsService) {}

  @Get()
  @ApiOperation({ summary: 'Liste des corrections (admin)' })
  @ApiOkResponse({ description: 'Corrections' })
  list(@Query('status') status?: string) {
    const parsed =
      status === 'PENDING' || status === 'APPROVED' || status === 'REJECTED'
        ? (status as CorrectionStatus)
        : undefined;
    return this.corrections.listAdmin({ status: parsed });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Détail correction + diff' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.corrections.getAdmin(id);
  }

  @Post(':id/review')
  @ApiOperation({ summary: 'Valider ou rejeter une correction' })
  review(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(reviewCorrectionSchema))
    body: ReviewCorrectionDto,
  ) {
    return this.corrections.review(user.sub, id, body);
  }
}
