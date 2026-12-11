/**
 * Shared types for the hybrid classifier system.
 * Both the local rule-based engine and the LLM adapter conform to these interfaces.
 */

export interface ClassificationInput {
  title: string;
  description: string;
  locationHint?: string; // optional campus location context
}

export interface ClassificationResult {
  suggestedCategory: string;    // category name, e.g. "Electrical"
  suggestedPriority: string;    // "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  confidence: number;           // 0.0 – 1.0
  classifierSource: 'local' | 'openai' | 'gemini';
  classifierModel: string;      // e.g. "rules-v1", "gpt-4o-mini"
  rawResponse?: string;         // serialised raw LLM output for debugging
  latencyMs: number;
  requiresHumanReview: boolean; // true when confidence < threshold
}

/** Any classifier adapter must implement this interface */
export interface ClassifierAdapter {
  readonly source: 'local' | 'openai' | 'gemini';
  classify(input: ClassificationInput): Promise<ClassificationResult>;
  isAvailable(): boolean;
}

/** Confidence below this threshold triggers human review */
export const HUMAN_REVIEW_THRESHOLD = 0.65;
