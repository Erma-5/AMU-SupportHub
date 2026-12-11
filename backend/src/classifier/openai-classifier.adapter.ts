/**
 * OpenAI LLM classifier adapter.
 *
 * Only activated when OPENAI_API_KEY is set in the environment.
 * Falls back to the local classifier automatically when unavailable.
 * API key is read from process.env — never exposed to the frontend.
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ClassificationInput,
  ClassificationResult,
  ClassifierAdapter,
  HUMAN_REVIEW_THRESHOLD,
} from './classifier.types';

const VALID_CATEGORIES = [
  'Electrical', 'Plumbing / Water', 'ICT / Network', 'Computer / Printer',
  'Classroom Equipment', 'Furniture', 'Security', 'Other',
];
const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const SYSTEM_PROMPT = `You are a support-ticket classifier for Arba Minch University.
Classify the ticket into one category and one priority.
Valid categories: ${VALID_CATEGORIES.join(', ')}.
Valid priorities: ${VALID_PRIORITIES.join(', ')}.
Reply with valid JSON only, no markdown fences:
{"category":"<category>","priority":"<priority>","confidence":<0.0–1.0>,"reasoning":"<one sentence>"}`;

@Injectable()
export class OpenAIClassifierAdapter implements ClassifierAdapter {
  readonly source = 'openai' as const;
  private readonly logger = new Logger(OpenAIClassifierAdapter.name);
  private readonly apiKey: string | undefined;
  private readonly model: string;

  constructor(private config: ConfigService) {
    this.apiKey = process.env.OPENAI_API_KEY || '';
    this.model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  }

  isAvailable(): boolean {
    return !!(this.apiKey && this.apiKey.startsWith('sk-'));
  }

  async classify(input: ClassificationInput): Promise<ClassificationResult> {
    const start = Date.now();

    const userMessage = `Title: ${input.title}\nDescription: ${input.description}${input.locationHint ? `\nLocation: ${input.locationHint}` : ''}`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
        max_tokens: 150,
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as any;
    const rawText = data.choices?.[0]?.message?.content ?? '';
    const latencyMs = Date.now() - start;

    // Parse and validate the JSON response
    let parsed: { category: string; priority: string; confidence: number };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error(`Could not parse OpenAI response: ${rawText}`);
    }

    // Validate and sanitise values
    const suggestedCategory = VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'Other';
    const suggestedPriority = VALID_PRIORITIES.includes(parsed.priority) ? parsed.priority : 'MEDIUM';
    const confidence = typeof parsed.confidence === 'number'
      ? Math.min(1, Math.max(0, parsed.confidence))
      : 0.5;

    return {
      suggestedCategory,
      suggestedPriority,
      confidence: parseFloat(confidence.toFixed(3)),
      classifierSource: 'openai',
      classifierModel: this.model,
      rawResponse: rawText,
      latencyMs,
      requiresHumanReview: confidence < HUMAN_REVIEW_THRESHOLD,
    };
  }
}
