/**
 * ClassifierService — orchestrator for the hybrid classification pipeline.
 *
 * Strategy:
 *  1. Try the configured LLM adapter if it is available.
 *  2. If the LLM call fails or is unavailable, fall back to the local adapter.
 *  3. Persist the result to request_classifications.
 *  4. If confidence < HUMAN_REVIEW_THRESHOLD, mark requiresHumanReview = true.
 *
 * Authentication + authorisation are handled at the controller layer.
 * This service never reads or trusts user-supplied role information.
 */

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LocalClassifierAdapter } from './local-classifier.adapter';
import { OpenAIClassifierAdapter } from './openai-classifier.adapter';
import {
  ClassificationInput,
  ClassificationResult,
  HUMAN_REVIEW_THRESHOLD,
} from './classifier.types';

export interface ReviewClassificationDto {
  approved: boolean;
  correctedCategory?: string;
  correctedPriority?: string;
  correctionReason?: string;
}

@Injectable()
export class ClassifierService {
  private readonly logger = new Logger(ClassifierService.name);

  constructor(
    private prisma: PrismaService,
    private local: LocalClassifierAdapter,
    private openai: OpenAIClassifierAdapter,
  ) {}

  // ─── Classify a request and persist the result ────────────────────────────

  async classifyAndStore(requestId: string, input: ClassificationInput): Promise<ClassificationResult> {
    let result: ClassificationResult;

    // Try LLM adapter first if available
    if (this.openai.isAvailable()) {
      try {
        this.logger.log(`Using OpenAI for request ${requestId}`);
        result = await this.openai.classify(input);
      } catch (err: any) {
        this.logger.warn(`OpenAI failed (${err.message}), falling back to local classifier`);
        result = await this.local.classify(input);
        // Note that this was a fallback
        result = { ...result, rawResponse: `[OpenAI failed: ${err.message}] ${result.rawResponse ?? ''}` };
      }
    } else {
      result = await this.local.classify(input);
    }

    // Persist to DB (upsert in case classify is called twice for the same request)
    await this.prisma.requestClassification.upsert({
      where: { requestId },
      create: {
        requestId,
        suggestedCategory: result.suggestedCategory,
        suggestedPriority: result.suggestedPriority,
        confidence: result.confidence,
        classifierSource: result.classifierSource,
        classifierModel: result.classifierModel,
        rawResponse: result.rawResponse ?? null,
        latencyMs: result.latencyMs,
        reviewStatus: result.requiresHumanReview ? 'PENDING' : 'SKIPPED',
      },
      update: {
        suggestedCategory: result.suggestedCategory,
        suggestedPriority: result.suggestedPriority,
        confidence: result.confidence,
        classifierSource: result.classifierSource,
        classifierModel: result.classifierModel,
        rawResponse: result.rawResponse ?? null,
        latencyMs: result.latencyMs,
        reviewStatus: result.requiresHumanReview ? 'PENDING' : 'SKIPPED',
        reviewedBy: null,
        reviewedAt: null,
      },
    });

    return result;
  }

  // ─── Get classification for a specific request ────────────────────────────

  async getForRequest(requestId: string) {
    return this.prisma.requestClassification.findUnique({ where: { requestId } });
  }

  // ─── List all classifications pending human review ────────────────────────

  async getPendingReview() {
    return this.prisma.requestClassification.findMany({
      where: { reviewStatus: 'PENDING' },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ─── Human approves or corrects a classification ─────────────────────────

  async reviewClassification(
    requestId: string,
    reviewerId: string,
    dto: ReviewClassificationDto,
  ) {
    const existing = await this.prisma.requestClassification.findUnique({ where: { requestId } });
    if (!existing) {
      throw new Error(`No classification found for request ${requestId}`);
    }

    const isCorrection = !dto.approved && (dto.correctedCategory || dto.correctedPriority);

    await this.prisma.requestClassification.update({
      where: { requestId },
      data: {
        reviewStatus: isCorrection ? 'CORRECTED' : 'APPROVED',
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
        correctedCategory: dto.correctedCategory ?? null,
        correctedPriority: dto.correctedPriority ?? null,
        correctionReason: dto.correctionReason ?? null,
      },
    });

    // If corrected, also update the request's category and priority
    if (isCorrection) {
      const update: any = {};
      if (dto.correctedPriority) update.priority = dto.correctedPriority;
      // Note: correcting category would require looking up the categoryId from the name
      // We store the name-level correction for now and the coordinator applies it via the normal update flow
      if (Object.keys(update).length > 0) {
        await this.prisma.supportRequest.update({ where: { id: requestId }, data: update });
      }
    }

    return { message: isCorrection ? 'Classification corrected.' : 'Classification approved.' };
  }

  // ─── Accuracy and cost metrics ───────────────────────────────────────────

  async getMetrics() {
    const all = await this.prisma.requestClassification.findMany();
    const total = all.length;
    if (total === 0) return { total: 0, message: 'No classifications yet.' };

    const bySource = {
      local: all.filter((c) => c.classifierSource === 'local').length,
      openai: all.filter((c) => c.classifierSource === 'openai').length,
      gemini: all.filter((c) => c.classifierSource === 'gemini').length,
    };

    const corrected  = all.filter((c) => c.reviewStatus === 'CORRECTED').length;
    const approved   = all.filter((c) => c.reviewStatus === 'APPROVED').length;
    const pending    = all.filter((c) => c.reviewStatus === 'PENDING').length;
    const reviewed   = corrected + approved;

    const accuracy = reviewed > 0
      ? parseFloat(((approved / reviewed) * 100).toFixed(1))
      : null;

    const avgConfidence = parseFloat(
      (all.reduce((s, c) => s + c.confidence, 0) / total).toFixed(3)
    );

    const latencies = all.filter((c) => c.latencyMs != null).map((c) => c.latencyMs!);
    const avgLatencyMs = latencies.length > 0
      ? Math.round(latencies.reduce((s, l) => s + l, 0) / latencies.length)
      : null;

    const belowThreshold = all.filter((c) => c.confidence < HUMAN_REVIEW_THRESHOLD).length;

    return {
      total,
      bySource,
      reviewStatus: { pending, approved, corrected, skipped: total - pending - approved - corrected },
      accuracy: accuracy !== null ? `${accuracy}%` : 'Not enough reviewed data',
      avgConfidence,
      avgLatencyMs,
      lowConfidenceRate: `${parseFloat(((belowThreshold / total) * 100).toFixed(1))}%`,
    };
  }
}
