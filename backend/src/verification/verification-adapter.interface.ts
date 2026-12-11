/**
 * Abstraction layer for university identity verification.
 *
 * During development, a MockVerificationAdapter is used.
 * When AMU approves an integration endpoint, replace with AmuApiVerificationAdapter.
 * The rest of the system never calls the adapter directly — only VerificationService does.
 */
export interface OcrResult {
  institutionName?: string;
  fullName?: string;
  universityId?: string;
  department?: string;
  expiryDate?: string;
  confidence: number; // 0–1
  rawText: string;
}

export interface RecordCheckResult {
  found: boolean;
  eligible: boolean;
  matchedName?: string;
  matchedDepartment?: string;
  reason?: string;
}

export interface VerificationAdapter {
  /** Extract printed fields from an ID card image. */
  performOcr(imagePath: string): Promise<OcrResult>;

  /** Check extracted identity details against authoritative university records. */
  checkRecord(universityId: string, userType: 'STUDENT' | 'STAFF', ocrData: OcrResult): Promise<RecordCheckResult>;
}
