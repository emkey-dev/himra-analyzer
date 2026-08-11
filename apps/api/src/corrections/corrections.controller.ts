import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type { JwtPayload } from '../auth/types/jwt-payload';
import { CorrectionsService } from './corrections.service';
import {
  submitCorrectionSchema,
  type SubmitCorrectionDto,
} from './dto/corrections.schemas';

@ApiTags('corrections')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('analyses/:analysisId/corrections')
export class CorrectionsController {
  constructor(private readonly corrections: CorrectionsService) {}

  @Get()
  @ApiOperation({ summary: 'Historique des corrections pour une analyse' })
  @ApiOkResponse({ description: 'Liste des soumissions' })
  list(
    @CurrentUser() user: JwtPayload,
    @Param('analysisId', ParseUUIDPipe) analysisId: string,
  ) {
    return this.corrections.listForAnalysis(user.sub, analysisId);
  }

  @Post()
  @ApiOperation({ summary: 'Soumettre une correction de transcription' })
  @ApiOkResponse({ description: 'Correction créée' })
  submit(
    @CurrentUser() user: JwtPayload,
    @Param('analysisId', ParseUUIDPipe) analysisId: string,
    @Body(new ZodValidationPipe(submitCorrectionSchema))
    body: SubmitCorrectionDto,
  ) {
    return this.corrections.submit(user.sub, analysisId, body);
  }
}
