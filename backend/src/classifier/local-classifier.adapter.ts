/**
 * Local rule-based classifier.
 *
 * Works entirely offline with no API key.
 * Uses keyword matching + weight scoring to suggest category and priority.
 * This is the default adapter and the fallback when LLM adapters are unavailable.
 */

import { Injectable } from '@nestjs/common';
import {
  ClassificationInput,
  ClassificationResult,
  ClassifierAdapter,
  HUMAN_REVIEW_THRESHOLD,
} from './classifier.types';

interface RuleSet {
  category: string;
  keywords: string[];
  priority: string;
  weight: number; // higher = stronger signal
}

const RULE_SETS: RuleSet[] = [
  // ── Electrical ──────────────────────────────────────────────────────────
  { category: 'Electrical', priority: 'HIGH',    weight: 3, keywords: ['power', 'electric', 'electricity', 'wiring', 'outlet', 'socket', 'light', 'lighting', 'bulb', 'generator', 'short circuit', 'trip'] },
  { category: 'Electrical', priority: 'CRITICAL', weight: 4, keywords: ['no power', 'blackout', 'power outage', 'fire', 'sparks', 'burning', 'smoke', 'electrocution', 'shock'] },

  // ── Plumbing / Water ────────────────────────────────────────────────────
  { category: 'Plumbing / Water', priority: 'HIGH',    weight: 3, keywords: ['pipe', 'water', 'leak', 'plumbing', 'tap', 'toilet', 'flush', 'drain', 'flood', 'sewage', 'wet', 'dripping'] },
  { category: 'Plumbing / Water', priority: 'CRITICAL', weight: 4, keywords: ['burst pipe', 'flooding', 'sewage overflow', 'no water', 'water cut'] },

  // ── ICT / Network ───────────────────────────────────────────────────────
  { category: 'ICT / Network', priority: 'HIGH',    weight: 3, keywords: ['internet', 'network', 'wifi', 'wi-fi', 'connection', 'router', 'switch', 'ethernet', 'cable', 'broadband', 'access point'] },
  { category: 'ICT / Network', priority: 'MEDIUM',  weight: 2, keywords: ['slow internet', 'disconnected', 'no signal', 'network issue', 'offline'] },

  // ── Computer / Printer ──────────────────────────────────────────────────
  { category: 'Computer / Printer', priority: 'MEDIUM', weight: 2, keywords: ['computer', 'pc', 'laptop', 'printer', 'print', 'monitor', 'screen', 'keyboard', 'mouse', 'usb', 'projector', 'display'] },
  { category: 'Computer / Printer', priority: 'HIGH',   weight: 3, keywords: ['computer crash', 'server down', 'system failure', 'data loss'] },

  // ── Furniture ───────────────────────────────────────────────────────────
  { category: 'Furniture', priority: 'LOW',    weight: 2, keywords: ['chair', 'desk', 'table', 'furniture', 'shelf', 'cabinet', 'cupboard', 'locker', 'broken chair', 'damaged desk'] },
  { category: 'Furniture', priority: 'MEDIUM', weight: 2, keywords: ['unsafe chair', 'broken furniture', 'unstable desk'] },

  // ── Classroom Equipment ─────────────────────────────────────────────────
  { category: 'Classroom Equipment', priority: 'MEDIUM', weight: 2, keywords: ['whiteboard', 'blackboard', 'projector screen', 'classroom', 'lecture', 'audio', 'speaker', 'microphone', 'overhead', 'presentation'] },

  // ── Security ────────────────────────────────────────────────────────────
  { category: 'Security', priority: 'CRITICAL', weight: 5, keywords: ['theft', 'stolen', 'break-in', 'intruder', 'assault', 'violence', 'emergency', 'danger', 'threat', 'suspicious'] },
  { category: 'Security', priority: 'HIGH',     weight: 3, keywords: ['lock', 'door lock', 'access control', 'cctv', 'camera', 'security guard', 'unauthorized'] },

  // ── Other / General ─────────────────────────────────────────────────────
  { category: 'Other', priority: 'LOW',    weight: 1, keywords: ['other', 'general', 'miscellaneous', 'various', 'need help'] },
  { category: 'Other', priority: 'MEDIUM', weight: 1, keywords: ['please fix', 'issue', 'problem', 'repair', 'maintenance'] },
];

// Priority urgency words that override the category-level priority
const URGENCY_OVERRIDES: { keywords: string[]; priority: string; boost: number }[] = [
  { priority: 'CRITICAL', boost: 0.15, keywords: ['urgent', 'emergency', 'immediately', 'critical', 'danger', 'life-threatening', 'asap', 'today', 'now', 'burning', 'fire'] },
  { priority: 'HIGH',     boost: 0.08, keywords: ['serious', 'important', 'affecting many', 'multiple', 'everyone', 'all students', 'class disruption', 'exam'] },
  { priority: 'LOW',      boost: 0.00, keywords: ['minor', 'small', 'not urgent', 'when possible', 'convenient'] },
];

@Injectable()
export class LocalClassifierAdapter implements ClassifierAdapter {
  readonly source = 'local' as const;

  classify(input: ClassificationInput): Promise<ClassificationResult> {
    const start = Date.now();
    const text = `${input.title} ${input.description}`.toLowerCase();

    // ── Score each rule set ────────────────────────────────────────────────
    const scores: Map<string, { score: number; priority: string; weight: number }> = new Map();

    for (const rule of RULE_SETS) {
      const matches = rule.keywords.filter((kw) => text.includes(kw.toLowerCase()));
      if (matches.length === 0) continue;

      const key = rule.category;
      const score = (matches.length / rule.keywords.length) * rule.weight;

      const existing = scores.get(key);
      if (!existing || score > existing.score) {
        scores.set(key, { score, priority: rule.priority, weight: rule.weight });
      }
    }

    // ── Pick best category ─────────────────────────────────────────────────
    let bestCategory = 'Other';
    let bestScore = 0;
    let bestPriority = 'MEDIUM';

    for (const [cat, data] of scores.entries()) {
      if (data.score > bestScore) {
        bestScore = data.score;
        bestCategory = cat;
        bestPriority = data.priority;
      }
    }

    // ── Check urgency overrides ───────────────────────────────────────────
    let confidenceBoost = 0;
    for (const override of URGENCY_OVERRIDES) {
      const hit = override.keywords.find((kw) => text.includes(kw));
      if (hit) {
        // Upgrade priority if the urgency word implies higher severity
        const priorityOrder = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
        if (priorityOrder.indexOf(override.priority) > priorityOrder.indexOf(bestPriority)) {
          bestPriority = override.priority;
        }
        confidenceBoost = Math.max(confidenceBoost, override.boost);
        break;
      }
    }

    // ── Normalise confidence ──────────────────────────────────────────────
    // Normalise against the *matched* rule's max weight to get a fair confidence.
    // bestScore can exceed the matched rule's weight when multiple keyword subsets match.
    // Cap at 1.0.
    const matchedWeight = bestScore > 0
      ? Math.max(...RULE_SETS.filter((r) => r.category === bestCategory).map((r) => r.weight))
      : 1;
    let confidence = Math.min(1, (bestScore / matchedWeight) + confidenceBoost);

    // Low score = low confidence → send to human review
    if (bestScore === 0) {
      confidence = 0.1;
      bestCategory = 'Other';
      bestPriority = 'MEDIUM';
    }

    const latencyMs = Date.now() - start;

    return Promise.resolve({
      suggestedCategory: bestCategory,
      suggestedPriority: bestPriority,
      confidence: parseFloat(confidence.toFixed(3)),
      classifierSource: 'local',
      classifierModel: 'rules-v1',
      latencyMs,
      requiresHumanReview: confidence < HUMAN_REVIEW_THRESHOLD,
    });
  }

  isAvailable(): boolean {
    return true; // always available
  }
}
