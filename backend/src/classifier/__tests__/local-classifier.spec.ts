/**
 * Unit tests for the local rule-based classifier.
 * These run entirely offline with no external dependencies.
 */
import { LocalClassifierAdapter } from '../local-classifier.adapter';
import { HUMAN_REVIEW_THRESHOLD } from '../classifier.types';

describe('LocalClassifierAdapter', () => {
  let adapter: LocalClassifierAdapter;

  beforeEach(() => {
    adapter = new LocalClassifierAdapter();
  });

  // ─── isAvailable ──────────────────────────────────────────────────────────
  describe('isAvailable()', () => {
    it('always returns true', () => {
      expect(adapter.isAvailable()).toBe(true);
    });
  });

  // ─── source identifier ────────────────────────────────────────────────────
  describe('source', () => {
    it('identifies itself as "local"', () => {
      expect(adapter.source).toBe('local');
    });
  });

  // ─── Electrical ───────────────────────────────────────────────────────────
  describe('Electrical classification', () => {
    it('detects an electrical fault from title keywords', async () => {
      const result = await adapter.classify({
        title: 'Lights not working in Lab 101',
        description: 'The ceiling lights have been off for two days.',
      });
      expect(result.suggestedCategory).toBe('Electrical');
      expect(['MEDIUM', 'HIGH', 'CRITICAL']).toContain(result.suggestedPriority);
    });

    it('upgrades priority to CRITICAL for fire/smoke keywords', async () => {
      const result = await adapter.classify({
        title: 'Burning smell from socket',
        description: 'There is smoke coming from the electrical outlet near the window.',
      });
      expect(result.suggestedCategory).toBe('Electrical');
      expect(result.suggestedPriority).toBe('CRITICAL');
    });
  });

  // ─── Plumbing ─────────────────────────────────────────────────────────────
  describe('Plumbing / Water classification', () => {
    it('detects a water leak', async () => {
      const result = await adapter.classify({
        title: 'Water pipe leaking near computer lab',
        description: 'Water is dripping from a pipe and flooding the floor.',
      });
      expect(result.suggestedCategory).toBe('Plumbing / Water');
    });

    it('marks burst pipe as CRITICAL', async () => {
      const result = await adapter.classify({
        title: 'Burst pipe flooding the corridor',
        description: 'There is a burst pipe in dormitory block A.',
      });
      expect(result.suggestedPriority).toBe('CRITICAL');
    });
  });

  // ─── ICT / Network ────────────────────────────────────────────────────────
  describe('ICT / Network classification', () => {
    it('detects wifi issues', async () => {
      const result = await adapter.classify({
        title: 'Wi-Fi not working in the library',
        description: 'Students cannot connect to the internet since yesterday.',
      });
      expect(result.suggestedCategory).toBe('ICT / Network');
    });
  });

  // ─── Security ─────────────────────────────────────────────────────────────
  describe('Security classification', () => {
    it('classifies theft reports as CRITICAL', async () => {
      const result = await adapter.classify({
        title: 'Laptop stolen from classroom',
        description: 'A laptop was stolen from classroom 201 this morning.',
      });
      expect(result.suggestedCategory).toBe('Security');
      expect(result.suggestedPriority).toBe('CRITICAL');
    });
  });

  // ─── Urgency override ─────────────────────────────────────────────────────
  describe('Urgency override', () => {
    it('upgrades priority when "urgent" appears in description', async () => {
      const result = await adapter.classify({
        title: 'Printer not working',
        description: 'The printer is broken — this is urgent because exams are tomorrow.',
      });
      // Priority should be upgraded due to "urgent" + "exams"
      expect(['HIGH', 'CRITICAL']).toContain(result.suggestedPriority);
    });
  });

  // ─── Low confidence / fallback ────────────────────────────────────────────
  describe('Low-confidence handling', () => {
    it('returns Other category for completely unrecognised input', async () => {
      const result = await adapter.classify({
        title: 'aaaaa bbbbb ccccc',
        description: 'xyz xyz xyz xyz xyz',
      });
      expect(result.suggestedCategory).toBe('Other');
      expect(result.confidence).toBeLessThan(HUMAN_REVIEW_THRESHOLD);
      expect(result.requiresHumanReview).toBe(true);
    });

    it('marks requiresHumanReview=false for high-confidence results', async () => {
      const result = await adapter.classify({
        title: 'Power outage blackout emergency no power',
        description: 'Complete power failure affecting all buildings. Emergency.',
      });
      expect(result.requiresHumanReview).toBe(false);
      expect(result.confidence).toBeGreaterThanOrEqual(HUMAN_REVIEW_THRESHOLD);
    });
  });

  // ─── Result shape ─────────────────────────────────────────────────────────
  describe('Result shape', () => {
    it('always returns a valid ClassificationResult', async () => {
      const result = await adapter.classify({
        title: 'Test request',
        description: 'Some description',
      });
      expect(result).toHaveProperty('suggestedCategory');
      expect(result).toHaveProperty('suggestedPriority');
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
      expect(result.classifierSource).toBe('local');
      expect(result.classifierModel).toBe('rules-v1');
      expect(typeof result.latencyMs).toBe('number');
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('confidence is always between 0 and 1', async () => {
      const cases = [
        { title: 'broken lights', description: 'lights not working' },
        { title: 'flood emergency', description: 'burst pipe flooding everything urgent danger' },
        { title: 'xyz', description: 'xyz' },
      ];
      for (const c of cases) {
        const r = await adapter.classify(c);
        expect(r.confidence).toBeGreaterThanOrEqual(0);
        expect(r.confidence).toBeLessThanOrEqual(1);
      }
    });
  });
});
