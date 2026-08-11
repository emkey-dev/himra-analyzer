import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { JwtPayload } from '../auth/types/jwt-payload';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { askChatSchema, type AskChatDto } from '../chat/dto/chat.schemas';
import { AnalysesService } from './analyses.service';
import {
  createAnalysisSchema,
  type CreateAnalysisDto,
} from './dto/analyses.schemas';

@ApiTags('analyses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('analyses')
export class AnalysesController {
  constructor(private readonly analysesService: AnalysesService) {}

  @Post()
  @ApiOperation({ summary: 'Queue a new analysis for a track' })
  @ApiCreatedResponse({ description: 'Analysis queued' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(createAnalysisSchema)) body: CreateAnalysisDto,
  ) {
    return this.analysesService.create(user.sub, body);
  }

  @Get()
  @ApiOperation({ summary: 'Liste des analyses de l’utilisateur' })
  @ApiOkResponse({ description: 'Analyses list' })
  list(@CurrentUser() user: JwtPayload) {
    return this.analysesService.listForUser(user.sub);
  }

  @Get('catalog')
  @ApiOperation({
    summary: 'Catalogue partagé des chansons déjà analysées',
  })
  @ApiOkResponse({ description: 'Catalogue' })
  catalog() {
    return this.analysesService.listCatalog();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get analysis details including playback URLs' })
  @ApiOkResponse({ description: 'Analysis details' })
  getById(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getForUser(user.sub, id);
  }

  @Get(':id/status')
  @ApiOperation({ summary: 'Get analysis status and progress' })
  @ApiOkResponse({ description: 'Status payload' })
  getStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getStatus(user.sub, id);
  }

  @Get(':id/transcript')
  @ApiOperation({ summary: 'Get analysis transcript' })
  @ApiOkResponse({ description: 'Transcript with segments' })
  getTranscript(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getTranscript(user.sub, id);
  }

  @Get(':id/audio-features')
  @ApiOperation({ summary: 'Get musical audio features (BPM, energy, peak)' })
  @ApiOkResponse({ description: 'Audio features payload' })
  getAudioFeatures(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getAudioFeatures(user.sub, id);
  }

  @Get(':id/nouchi')
  @ApiOperation({
    summary: 'Get Nouchi lexicon detections for an analysis transcript',
  })
  @ApiOkResponse({ description: 'Nouchi detection summary' })
  getNouchi(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getNouchi(user.sub, id);
  }

  @Get(':id/flow')
  @ApiOperation({
    summary: 'Get heuristic flow density (words/syllables per second)',
  })
  @ApiOkResponse({ description: 'Flow feature payload' })
  getFlow(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getFlow(user.sub, id);
  }

  @Get(':id/structure')
  @ApiOperation({
    summary:
      'Get hybrid musical structure (intro/verse/hook/bridge/outro heuristic)',
  })
  @ApiOkResponse({ description: 'Structure feature payload' })
  getStructure(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getStructure(user.sub, id);
  }

  @Get(':id/insight')
  @ApiOperation({
    summary: 'Get grounded AI insight (template or optional LLM)',
  })
  @ApiOkResponse({ description: 'Insight payload with epistemic claims' })
  getInsight(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.getInsight(user.sub, id);
  }

  @Get(':id/chat')
  @ApiOperation({
    summary: 'List Ask AI messages for this analysis (user thread)',
  })
  @ApiOkResponse({ description: 'Chat messages' })
  listChat(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.listChat(user.sub, id);
  }

  @Post(':id/chat')
  @ApiOperation({
    summary: 'Ask a grounded question about this analysis only',
  })
  @ApiCreatedResponse({ description: 'User + assistant messages' })
  askChat(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(askChatSchema)) body: AskChatDto,
  ) {
    return this.analysesService.askChat(user.sub, id, body.message);
  }

  @Delete(':id/chat')
  @ApiOperation({ summary: 'Clear Ask AI thread for this analysis' })
  @ApiOkResponse({ description: 'Deleted count' })
  clearChat(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.analysesService.clearChat(user.sub, id);
  }

  @Get(':id/audio')
  @ApiOperation({
    summary: 'Stream analysis audio via authenticated same-origin proxy',
  })
  @ApiProduces('audio/*')
  @Header('Accept-Ranges', 'bytes')
  @Header('Cache-Control', 'private, max-age=60')
  async streamAudio(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const audio = await this.analysesService.getAudioForUser(user.sub, id);
    res.setHeader('Content-Type', audio.contentType);
    res.setHeader('Content-Length', String(audio.contentLength));
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${audio.filename.replace(/"/g, '')}"`,
    );
    return new StreamableFile(audio.body);
  }
}
