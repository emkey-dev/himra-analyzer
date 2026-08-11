import { Injectable } from '@nestjs/common';
import { AnalysisStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminMetricsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardMetrics() {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      usersTotal,
      usersNew7d,
      tracksTotal,
      analysesTotal,
      analysesCompleted,
      analysesFailed,
      analysesActive,
      analysesCompleted24h,
      analysesCompleted7d,
      nouchiTerms,
      nouchiDetections,
      recentAnalyses,
      statusGroups,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      this.prisma.track.count(),
      this.prisma.analysis.count(),
      this.prisma.analysis.count({
        where: { status: AnalysisStatus.COMPLETED },
      }),
      this.prisma.analysis.count({
        where: { status: AnalysisStatus.FAILED },
      }),
      this.prisma.analysis.count({
        where: {
          status: {
            in: [
              AnalysisStatus.QUEUED,
              AnalysisStatus.PREPROCESSING,
              AnalysisStatus.TRANSCRIBING,
              AnalysisStatus.AUDIO_ANALYZING,
              AnalysisStatus.LANGUAGE_ANALYZING,
              AnalysisStatus.LYRICAL_ANALYZING,
              AnalysisStatus.FLOW_ANALYZING,
              AnalysisStatus.THEME_ANALYZING,
              AnalysisStatus.FINALIZING,
            ],
          },
        },
      }),
      this.prisma.analysis.count({
        where: {
          status: AnalysisStatus.COMPLETED,
          completedAt: { gte: dayAgo },
        },
      }),
      this.prisma.analysis.count({
        where: {
          status: AnalysisStatus.COMPLETED,
          completedAt: { gte: weekAgo },
        },
      }),
      this.prisma.nouchiLexicon.count({ where: { active: true } }),
      this.prisma.languageSegment.count(),
      this.prisma.analysis.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          track: { select: { title: true } },
          requestedBy: { select: { email: true, displayName: true } },
        },
      }),
      this.prisma.analysis.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const completionRate =
      analysesTotal === 0
        ? 0
        : Number(((analysesCompleted / analysesTotal) * 100).toFixed(1));

    const byStatus = Object.fromEntries(
      statusGroups.map((row) => [row.status, row._count._all]),
    ) as Record<string, number>;

    return {
      generatedAt: now.toISOString(),
      kpis: {
        usersTotal,
        usersNew7d,
        tracksTotal,
        analysesTotal,
        analysesCompleted,
        analysesFailed,
        analysesActive,
        analysesCompleted24h,
        analysesCompleted7d,
        completionRate,
        nouchiTerms,
        nouchiDetections,
      },
      byStatus,
      recentAnalyses: recentAnalyses.map((analysis) => ({
        id: analysis.id,
        status: analysis.status,
        progress: analysis.progress,
        trackTitle: analysis.track.title,
        requestedBy:
          analysis.requestedBy.displayName ?? analysis.requestedBy.email,
        createdAt: analysis.createdAt,
        completedAt: analysis.completedAt,
      })),
    };
  }
}
