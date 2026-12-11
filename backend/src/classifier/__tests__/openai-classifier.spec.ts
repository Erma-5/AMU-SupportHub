/**
 * Unit tests for OpenAIClassifierAdapter.
 * Uses fetch mocking — no real API calls are made.
 */
import { OpenAIClassifierAdapter } from '../openai-classifier.adapter';
import { ConfigService } from '@nestjs/config';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeAdapter(apiKey = 'sk-test-key') {
  const originalEnv = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = apiKey;
  const config = new ConfigService();
  const adapter = new OpenAIClassifierAdapter(config);
  process.env.OPENAI_API_KEY = originalEnv;
  return adapter;
}

function mockFetch(responseBody: object, status = 200) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: async () => responseBody,
  }) as any;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('OpenAIClassifierAdapter', () => {
  afterEach(() => jest.restoreAllMocks());

  describe('isAvailable()', () => {
    it('returns true when API key starts with sk-', () => {
      const adapter = makeAdapter('sk-proj-abc123');
      expect(adapter.isAvailable()).toBe(true);
    });

    it('returns false when API key is empty', () => {
      const adapter = makeAdapter('');
      expect(adapter.isAvailable()).toBe(false);
    });

    it('returns false when API key does not start with sk-', () => {
      const adapter = makeAdapter('not-a-real-key');
      expect(adapter.isAvailable()).toBe(false);
    });
  });

  describe('classify()', () => {
    it('parses a valid OpenAI response', async () => {
      const adapter = makeAdapter('sk-test');
      mockFetch({
        choices: [{
          message: {
            content: JSON.stringify({
              category: 'Electrical',
              priority: 'HIGH',
              confidence: 0.92,
              reasoning: 'Keywords indicate electrical issue',
            }),
          },
        }],
      });

      const result = await adapter.classify({
        title: 'Lights broken in lab',
        description: 'Power outlet not working',
      });

      expect(result.suggestedCategory).toBe('Electrical');
      expect(result.suggestedPriority).toBe('HIGH');
      expect(result.confidence).toBe(0.92);
      expect(result.classifierSource).toBe('openai');
    });

    it('sanitises invalid category to "Other"', async () => {
      const adapter = makeAdapter('sk-test');
      mockFetch({
        choices: [{ message: { content: JSON.stringify({ category: 'InvalidCat', priority: 'HIGH', confidence: 0.7 }) } }],
      });
      const result = await adapter.classify({ title: 'Test', description: 'Test' });
      expect(result.suggestedCategory).toBe('Other');
    });

    it('sanitises invalid priority to "MEDIUM"', async () => {
      const adapter = makeAdapter('sk-test');
      mockFetch({
        choices: [{ message: { content: JSON.stringify({ category: 'Electrical', priority: 'SUPER_HIGH', confidence: 0.7 }) } }],
      });
      const result = await adapter.classify({ title: 'Test', description: 'Test' });
      expect(result.suggestedPriority).toBe('MEDIUM');
    });

    it('clips confidence above 1.0 to 1.0', async () => {
      const adapter = makeAdapter('sk-test');
      mockFetch({
        choices: [{ message: { content: JSON.stringify({ category: 'Electrical', priority: 'HIGH', confidence: 1.5 }) } }],
      });
      const result = await adapter.classify({ title: 'Test', description: 'Test' });
      expect(result.confidence).toBeLessThanOrEqual(1.0);
    });

    it('throws on non-200 API response', async () => {
      const adapter = makeAdapter('sk-test');
      mockFetch({}, 429);
      await expect(
        adapter.classify({ title: 'Test', description: 'Test' })
      ).rejects.toThrow('OpenAI API error: 429');
    });

    it('throws on malformed JSON response', async () => {
      const adapter = makeAdapter('sk-test');
      mockFetch({ choices: [{ message: { content: 'not valid json' } }] });
      await expect(
        adapter.classify({ title: 'Test', description: 'Test' })
      ).rejects.toThrow('Could not parse OpenAI response');
    });
  });
});
