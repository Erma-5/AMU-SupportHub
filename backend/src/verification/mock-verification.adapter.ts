import { Injectable, Logger } from '@nestjs/common';
import { VerificationAdapter, OcrResult, RecordCheckResult } from './verification-adapter.interface';

/**
 * Mock adapter for development and testing.
 *
 * IMPORTANT: This adapter does NOT perform real OCR or real record checks.
 * It simulates the verification flow so the rest of the system can be built
 * and tested without requiring an approved AMU integration.
 *
 * Replace this with AmuApiVerificationAdapter when the university approves
 * and provides access to the official record source.
 */
@Injectable()
export class MockVerificationAdapter implements VerificationAdapter {
  private readonly logger = new Logger(MockVerificationAdapter.name);

  // Test IDs that will pass verification in the mock environment
  private readonly validStudentIds = new Set(['AMU/2022/001', 'AMU/2023/100', 'AMU/2024/050']);
  private readonly validStaffIds   = new Set(['EMP-0042', 'EMP-0100', 'EMP-0200']);

  async performOcr(imagePath: string): Promise<OcrResult> {
    this.logger.debug(`[MOCK] OCR called for: ${imagePath}`);
    // Simulate processing delay
    await new Promise((r) => setTimeout(r, 300));

    // In real implementation this would call a cloud OCR service or local Tesseract
    return {
      institutionName: 'Arba Minch University',
      fullName: 'Test User',
      universityId: 'AMU/2022/001',
      department: 'Computer Science',
      expiryDate: '2027-09',
      confidence: 0.92,
      rawText: '[MOCK OCR OUTPUT]',
    };
  }

  async checkRecord(
    universityId: string,
    userType: 'STUDENT' | 'STAFF',
    _ocrData: OcrResult,
  ): Promise<RecordCheckResult> {
    this.logger.debug(`[MOCK] Record check for ${userType}: ${universityId}`);
    await new Promise((r) => setTimeout(r, 200));

    const validSet = userType === 'STUDENT' ? this.validStudentIds : this.validStaffIds;

    if (validSet.has(universityId)) {
      return { found: true, eligible: true, matchedName: 'Test User', matchedDepartment: 'Computer Science' };
    }

    return {
      found: false,
      eligible: false,
      reason: 'University ID not found in test records. In production this checks AMU\'s authoritative record source.',
    };
  }
}
