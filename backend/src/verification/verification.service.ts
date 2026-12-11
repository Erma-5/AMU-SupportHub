import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { MockVerificationAdapter } from './mock-verification.adapter';
import { VerificationAdapter } from './verification-adapter.interface';
import { UserType, VerificationStatus, AuditAction } from '../common/enums';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as fs from 'fs';

const OCR_CONFIDENCE_THRESHOLD = 0.7;

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);
  private readonly adapter: VerificationAdapter;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private audit: AuditService,
    private mockAdapter: MockVerificationAdapter,
  ) {
    // Select adapter based on configuration.
    // When AMU provides an approved integration, swap in AmuApiVerificationAdapter here.
    const adapterType = this.config.get<string>('app.idVerification.adapterType');
    this.adapter = adapterType === 'mock' ? this.mockAdapter : this.mockAdapter;
    this.logger.log(`Using identity verification adapter: ${adapterType}`);
  }

  /**
   * Initiate the verification flow for a newly registered user.
   * Called after the user uploads their ID card image.
   */
  async initiateVerification(
    userId: string,
    userType: UserType,
    imageStoragePath: string,
  ): Promise<{ status: VerificationStatus; message: string }> {

    // Check for existing active verification case
    const existing = await this.prisma.verificationCase.findUnique({ where: { userId } });
    if (existing && existing.verificationStatus === VerificationStatus.VERIFIED) {
      throw new BadRequestException('Account is already verified.');
    }

    // Step 1: OCR
    let ocrResult;
    try {
      ocrResult = await this.adapter.performOcr(imageStoragePath);
    } catch (err) {
      this.logger.error('OCR failed', err);
      await this.upsertCase(userId, userType, imageStoragePath, {
        status: VerificationStatus.MANUAL_REVIEW,
        failureReason: 'OCR service unavailable',
        ocrResult: null,
        ocrConfidence: null,
      });
      return { status: VerificationStatus.MANUAL_REVIEW, message: 'Automatic verification could not be completed. Your registration is pending review.' };
    }

    // Step 2: Check OCR confidence
    if (ocrResult.confidence < OCR_CONFIDENCE_THRESHOLD) {
      await this.upsertCase(userId, userType, imageStoragePath, {
        status: VerificationStatus.FAILED,
        failureReason: `OCR confidence too low (${(ocrResult.confidence * 100).toFixed(0)}%)`,
        ocrResult,
        ocrConfidence: ocrResult.confidence,
      });
      return { status: VerificationStatus.FAILED, message: 'We could not read the ID clearly. Please upload a sharper image with all required details visible.' };
    }

    // Step 3: Record check against university records
    let recordCheck;
    try {
      recordCheck = await this.adapter.checkRecord(
        ocrResult.universityId || '',
        userType === UserType.STUDENT ? 'STUDENT' : 'STAFF',
        ocrResult,
      );
    } catch (err) {
      this.logger.error('Record check failed', err);
      await this.upsertCase(userId, userType, imageStoragePath, {
        status: VerificationStatus.MANUAL_REVIEW,
        failureReason: 'Record verification service unavailable',
        ocrResult,
        ocrConfidence: ocrResult.confidence,
      });
      return { status: VerificationStatus.MANUAL_REVIEW, message: 'Automatic verification could not be completed. Your registration is pending review.' };
    }

    if (!recordCheck.found || !recordCheck.eligible) {
      await this.upsertCase(userId, userType, imageStoragePath, {
        status: VerificationStatus.FAILED,
        failureReason: recordCheck.reason || 'Record not found or ineligible',
        ocrResult,
        ocrConfidence: ocrResult.confidence,
      });
      await this.audit.log({ actorId: userId, action: AuditAction.VERIFICATION_FAILED, outcome: 'FAILURE' });
      return { status: VerificationStatus.FAILED, message: 'We could not verify these details against university records. Check the image or request manual review.' };
    }

    // Step 4: Check for duplicate accounts
    const duplicate = await this.prisma.user.findFirst({
      where: {
        universityId: ocrResult.universityId,
        id: { not: userId },
        accountStatus: 'ACTIVE',
      },
    });
    if (duplicate) {
      await this.upsertCase(userId, userType, imageStoragePath, {
        status: VerificationStatus.REJECTED,
        failureReason: 'Duplicate account detected',
        ocrResult,
        ocrConfidence: ocrResult.confidence,
      });
      return { status: VerificationStatus.REJECTED, message: 'An account may already exist for this university ID. Please use account recovery or contact support.' };
    }

    // Step 5: All checks passed — mark verified
    await this.upsertCase(userId, userType, imageStoragePath, {
      status: VerificationStatus.VERIFIED,
      ocrResult,
      ocrConfidence: ocrResult.confidence,
    });

    // Update user record with verified name and university ID from authoritative source
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        universityId: ocrResult.universityId || undefined,
        fullName: recordCheck.matchedName || ocrResult.fullName || undefined,
        department: recordCheck.matchedDepartment || undefined,
        // Stay PENDING_VERIFICATION until user sets their password
        accountStatus: 'PENDING_VERIFICATION',
      },
    });

    await this.audit.log({ actorId: userId, action: AuditAction.VERIFICATION_PASSED, outcome: 'SUCCESS' });
    return { status: VerificationStatus.VERIFIED, message: 'Your university identity was verified. You can continue setting up your account.' };
  }

  async getCase(userId: string) {
    const c = await this.prisma.verificationCase.findUnique({ where: { userId } });
    if (!c) throw new NotFoundException('No verification case found');
    return c;
  }

  /** List pending manual-review cases — accessible only to authorized reviewers. */
  async listPendingReview() {
    return this.prisma.verificationCase.findMany({
      where: { verificationStatus: VerificationStatus.MANUAL_REVIEW },
      include: { user: { select: { id: true, userType: true, createdAt: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async manualReview(
    caseUserId: string,
    reviewerId: string,
    approved: boolean,
    notes: string,
  ) {
    const newStatus = approved ? VerificationStatus.VERIFIED : VerificationStatus.REJECTED;
    await this.prisma.verificationCase.update({
      where: { userId: caseUserId },
      data: { verificationStatus: newStatus, reviewedBy: reviewerId, reviewNotes: notes },
    });

    if (approved) {
      await this.prisma.user.update({
        where: { id: caseUserId },
        data: { accountStatus: 'PENDING_VERIFICATION' },
      });
    }

    await this.audit.log({
      actorId: reviewerId,
      action: approved ? AuditAction.VERIFICATION_PASSED : AuditAction.VERIFICATION_FAILED,
      entityId: caseUserId,
      outcome: 'SUCCESS',
      metadata: { manual: true, approved, notes },
    });

    return { status: newStatus };
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async upsertCase(
    userId: string,
    userType: UserType,
    imageStoragePath: string,
    data: {
      status: VerificationStatus;
      failureReason?: string;
      ocrResult?: any;
      ocrConfidence?: number | null;
    },
  ) {
    const existing = await this.prisma.verificationCase.findUnique({ where: { userId } });
    const payload = {
      userType,
      idImageStoragePath: imageStoragePath,
      ocrResult: data.ocrResult ?? undefined,
      ocrConfidence: data.ocrConfidence ?? null,
      verificationStatus: data.status,
      failureReason: data.failureReason ?? null,
      attemptCount: (existing?.attemptCount ?? 0) + 1,
    };

    if (existing) {
      await this.prisma.verificationCase.update({ where: { userId }, data: payload });
    } else {
      await this.prisma.verificationCase.create({ data: { ...payload, userId } });
    }
  }
}
