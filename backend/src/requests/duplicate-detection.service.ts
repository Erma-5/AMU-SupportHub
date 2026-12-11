import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface RequestForSimilarity {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  locationId: string;
  createdAt: Date;
}

/**
 * Duplicate-detection service using TF-IDF cosine similarity.
 *
 * Algorithm:
 * 1. Normalize and tokenize title + description.
 * 2. Build TF-IDF vectors for the new request and recent open requests.
 * 3. Compute cosine similarity.
 * 4. Apply bonus scoring when category and location match.
 * 5. Return candidates above the configured threshold.
 *
 * This is a transparent, explainable baseline — start here and evaluate
 * precision/recall before introducing more complex approaches.
 */
@Injectable()
export class DuplicateDetectionService {
  private readonly logger = new Logger(DuplicateDetectionService.name);
  private readonly SIMILARITY_THRESHOLD = 0.35;
  private readonly LOCATION_BONUS = 0.15;
  private readonly CATEGORY_BONUS = 0.10;
  private readonly LOOKBACK_DAYS = 30;

  constructor(private prisma: PrismaService) {}

  async findCandidates(newRequest: RequestForSimilarity): Promise<{ requestId: string; score: number }[]> {
    const since = new Date();
    since.setDate(since.getDate() - this.LOOKBACK_DAYS);

    const recent = await this.prisma.supportRequest.findMany({
      where: {
        id: { not: newRequest.id },
        status: { not: 'CLOSED' },
        createdAt: { gte: since },
      },
      select: { id: true, title: true, description: true, categoryId: true, locationId: true, createdAt: true },
      take: 200,
    });

    const candidates: { requestId: string; score: number }[] = [];

    for (const candidate of recent) {
      const score = this.computeSimilarity(newRequest, candidate);
      if (score >= this.SIMILARITY_THRESHOLD) {
        candidates.push({ requestId: candidate.id, score: Math.min(score, 1.0) });
      }
    }

    return candidates.sort((a, b) => b.score - a.score).slice(0, 10);
  }

  private computeSimilarity(a: RequestForSimilarity, b: RequestForSimilarity): number {
    const textA = this.normalize(`${a.title} ${a.description}`);
    const textB = this.normalize(`${b.title} ${b.description}`);

    const tokensA = this.tokenize(textA);
    const tokensB = this.tokenize(textB);

    const vocab = new Set([...tokensA, ...tokensB]);
    const vecA = this.tfVector(tokensA, vocab);
    const vecB = this.tfVector(tokensB, vocab);

    let textScore = this.cosine(vecA, vecB);

    // Context bonuses
    if (a.categoryId === b.categoryId) textScore += this.CATEGORY_BONUS;
    if (a.locationId === b.locationId) textScore += this.LOCATION_BONUS;

    return textScore;
  }

  private normalize(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')   // remove punctuation
      .replace(/\s+/g, ' ')
      .trim();
  }

  private tokenize(text: string): string[] {
    // Remove common stop words to focus on meaningful terms
    const stopWords = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'and', 'or', 'not', 'it', 'its', 'this', 'that', 'be', 'been', 'i', 'my', 'of', 'for', 'with', 'there', 'have', 'has']);
    return text.split(' ').filter((t) => t.length > 2 && !stopWords.has(t));
  }

  private tfVector(tokens: string[], vocab: Set<string>): Map<string, number> {
    const tf = new Map<string, number>();
    for (const token of tokens) {
      tf.set(token, (tf.get(token) ?? 0) + 1);
    }
    // Normalize by document length
    const len = tokens.length || 1;
    for (const [k, v] of tf) {
      tf.set(k, v / len);
    }
    return tf;
  }

  private cosine(a: Map<string, number>, b: Map<string, number>): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (const [k, va] of a) {
      const vb = b.get(k) ?? 0;
      dot += va * vb;
      normA += va * va;
    }
    for (const [, vb] of b) {
      normB += vb * vb;
    }

    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
  }
}
