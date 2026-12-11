/**
 * Unit tests for ClassifierService — covers:
 * - Fallback to local when LLM unavailable
 * - Fallback when LLM throws
 * - DB persistence (mocked PrismaService)
 * - Human review flag propagation
 * - Metrics calculation
 */
import { ClassifierService } from '../classifier.service';
import { LocalClassifierAdapter } from '../local-classifier.adapter';
import { OpenAIClassifierAdapter } from '../openai-classifier.adapter';
import { ClassificationResult, HUMAN_REVIEW_THRESHOLD } from '../classifier.types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeLocalResult(overrides: Partial<ClassificationResult> = {}): ClassificationResult {
  return {
    suggestedCategory: 'Electrical',
    suggestedPriority: 'HIGH',
    confidence: 0.8,
    classifierSource: 'local',
    classifierModel: 'rules-v1',
    latencyMs: 5,
    requiresHumanReview: false,
    ...overrides,
  };
}

function makeMockPrisma() {
  return {
    requestClassification: {
      upsert: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
    },
    supportRequest: {
      update: jest.fn().mockResolvedValue({}),
    },
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ClassifierService', () => {
  let service: ClassifierService;
  let localAdapter: jest.Mocked<LocalClassifierAdapter>;
  let openaiAdapter: jest.Mocked<OpenAIClassifierAdapter>;
  let prisma: ReturnType<typeof makeMockPrisma>;

  beforeEach(() => {
    localAdapter = {
      source: 'local',
      isAvailable: jest.fn().mockReturnValue(true),
      classify: jest.fn().mockResolvedValue(makeLocalResult()),
    } as any;

    openaiAdapter = {
      source: 'openai',
      isAvailable: jest.fn().mockReturnValue(false),
      classify: jest.fn(),
    } as any;

    prisma = makeMockPrisma();
    service = new ClassifierService(prisma as any, localAdapter, openaiAdapter);
  });

  // ─── classifyAndStore ──────────────────────────────────────────────────────
  describe('classifyAndStore()', () => {
    it('uses local classifier when OpenAI is unavailable', async () => {
      openaiAdapter.isAvailable.mockReturnValue(false);
      const result = await service.classifyAndStore('req-1', { title: 'Lights', description: 'Broken' });
      expect(localAdapter.classify).toHaveBeenCalledTimes(1);
      expect(openaiAdapter.classify).not.toHaveBeenCalled();
      expect(result.classifierSource).toBe('local');
    });

    it('uses OpenAI when available and succeeds', async () => {
      const openaiResult: ClassificationResult = {
        suggestedCategory: 'ICT / Network',
        suggestedPriority: 'MEDIUM',
        confidence: 0.9,
        classifierSource: 'openai',
        classifierModel: 'gpt-4o-mini',
        latencyMs: 450,
        requiresHumanReview: false,
      };
      openaiAdapter.isAvailable.mockReturnValue(true);
      openaiAdapter.classify.mockResolvedValue(openaiResult);

      const result = await service.classifyAndStore('req-2', { title: 'WiFi down', description: 'Cannot connect' });
      expect(openaiAdapter.classify).toHaveBeenCalledTimes(1);
      expect(localAdapter.classify).not.toHaveBeenCalled();
      expect(result.classifierSource).toBe('openai');
    });

    it('falls back to local when OpenAI throws', async () => {
      openaiAdapter.isAvailable.mockReturnValue(true);
      openaiAdapter.classify.mockRejectedValue(new Error('Rate limit exceeded'));

      const result = await service.classifyAndStore('req-3', { title: 'Pipe leak', description: 'Water everywhere' });
      expect(localAdapter.classify).toHaveBeenCalledTimes(1);
      expect(result.classifierSource).toBe('local');
    });

    it('persists result to DB via upsert', async () => {
      await service.classifyAndStore('req-4', { title: 'Test', description: 'Test description' });
      expect(prisma.requestClassification.upsert).toHaveBeenCalledTimes(1);
      const call = prisma.requestClassification.upsert.mock.calls[0][0];
      expect(call.where).toEqual({ requestId: 'req-4' });
      expect(call.create.requestId).toBe('req-4');
    });

    it('sets reviewStatus=PENDING when confidence is below threshold', async () => {
      const lowConfResult = makeLocalResult({
        confidence: HUMAN_REVIEW_THRESHOLD - 0.1,
        requiresHumanReview: true,
      });
      localAdapter.classify.mockResolvedValue(lowConfResult);

      await service.classifyAndStore('req-5', { title: 'Something', description: 'Unknown issue' });
      const call = prisma.requestClassification.upsert.mock.calls[0][0];
      expect(call.create.reviewStatus).toBe('PENDING');
    });

    it('sets reviewStatus=SKIPPED when confidence is above threshold', async () => {
      await service.classifyAndStore('req-6', { title: 'Electrical', description: 'Power issue' });
      const call = prisma.requestClassification.upsert.mock.calls[0][0];
      expect(call.create.reviewStatus).toBe('SKIPPED');
    });
  });

  // ─── reviewClassification ─────────────────────────────────────────────────
  describe('reviewClassification()', () => {
    it('throws if no classification exists for the request', async () => {
      prisma.requestClassification.findUnique.mockResolvedValue(null);
      await expect(
        service.reviewClassification('no-such-id', 'reviewer-1', { approved: true })
      ).rejects.toThrow('No classification found');
    });

    it('sets reviewStatus=APPROVED on approval', async () => {
      prisma.requestClassification.findUnique.mockResolvedValue({ requestId: 'req-7', reviewStatus: 'PENDING' } as any);
      await service.reviewClassification('req-7', 'reviewer-1', { approved: true });
      const call = prisma.requestClassification.update.mock.calls[0][0];
      expect(call.data.reviewStatus).toBe('APPROVED');
      expect(call.data.reviewedBy).toBe('reviewer-1');
    });

    it('sets reviewStatus=CORRECTED and saves corrections', async () => {
      prisma.requestClassification.findUnique.mockResolvedValue({ requestId: 'req-8', reviewStatus: 'PENDING' } as any);
      await service.reviewClassification('req-8', 'reviewer-2', {
        approved: false,
        correctedCategory: 'Plumbing / Water',
        correctedPriority: 'CRITICAL',
        correctionReason: 'Wrong category',
      });
      const call = prisma.requestClassification.update.mock.calls[0][0];
      expect(call.data.reviewStatus).toBe('CORRECTED');
      expect(call.data.correctedCategory).toBe('Plumbing / Water');
      expect(call.data.correctedPriority).toBe('CRITICAL');
    });
  });

  // ─── getMetrics ───────────────────────────────────────────────────────────
  describe('getMetrics()', () => {
    it('returns no-data message when empty', async () => {
      prisma.requestClassification.findMany.mockResolvedValue([]);
      const metrics = await service.getMetrics();
      expect(metrics).toMatchObject({ total: 0 });
    });

    it('calculates accuracy correctly', async () => {
      prisma.requestClassification.findMany.mockResolvedValue([
        { classifierSource: 'local', confidence: 0.9, reviewStatus: 'APPROVED', latencyMs: 5 },
        { classifierSource: 'local', confidence: 0.8, reviewStatus: 'APPROVED', latencyMs: 4 },
        { classifierSource: 'openai', confidence: 0.7, reviewStatus: 'CORRECTED', latencyMs: 400 },
        { classifierSource: 'local', confidence: 0.3, reviewStatus: 'PENDING', latencyMs: 3 },
      ] as any[]);

      const metrics = await service.getMetrics();
      expect(metrics.total).toBe(4);
      // 2 approved out of 3 reviewed = 66.7%
      expect(metrics.accuracy).toBe('66.7%');
      expect(metrics.bySource.local).toBe(3);
      expect(metrics.bySource.openai).toBe(1);
      expect(metrics.reviewStatus.pending).toBe(1);
    });
  });
});
