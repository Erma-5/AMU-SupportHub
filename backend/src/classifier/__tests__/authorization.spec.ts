/**
 * Authorization tests — verify that:
 * 1. Students cannot access other users' request classifications.
 * 2. Privileged staff CAN access any classification.
 * 3. The ownership check in RequestsService.findOne works correctly.
 *
 * These are unit tests that stub PrismaService so no real DB is needed.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RequestsService } from '../../requests/requests.service';

function makeRequest(reporterId: string, assignedToId: string | null = null) {
  return {
    id: 'req-1',
    requestNumber: 'SR-2026-00001-abcd',
    title: 'Test',
    description: 'Test',
    status: 'SUBMITTED',
    priority: 'MEDIUM',
    reporterId,
    assignedToId,
    categoryId: 'cat-1',
    locationId: 'loc-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    category: null,
    location: null,
    reporter: null,
    assignedTo: null,
    history: [],
    attachments: [],
    slaEvents: [],
    feedback: null,
  };
}

function makeMockService(requestOwnerId: string) {
  const mockPrisma = {
    supportRequest: {
      findUnique: jest.fn().mockResolvedValue(makeRequest(requestOwnerId)),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
    },
    requestHistory: { create: jest.fn(), createMany: jest.fn() },
    duplicateLink: { findMany: jest.fn().mockResolvedValue([]) },
    requestFeedback: { upsert: jest.fn() },
  };
  const mockNotifications = { create: jest.fn() };
  const mockDuplicateDetection = { findCandidates: jest.fn().mockResolvedValue([]) };
  const mockAudit = { log: jest.fn() };
  const mockClassifier = {
    classifyAndStore: jest.fn().mockResolvedValue({}),
    getForRequest: jest.fn().mockResolvedValue(null),
    reviewClassification: jest.fn(),
  };

  const service = new RequestsService(
    mockPrisma as any,
    mockNotifications as any,
    mockDuplicateDetection as any,
    mockAudit as any,
    mockClassifier as any,
  );

  return { service, mockPrisma };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RequestsService — ownership enforcement', () => {
  const ownerId = 'user-owner';
  const otherId = 'user-other';
  const privilegedRoles = ['service_desk', 'supervisor', 'admin'];
  const basicRoles = ['student'];

  describe('findOne() with ownership check', () => {
    it('allows the reporter to view their own request', async () => {
      const { service } = makeMockService(ownerId);
      await expect(service.findOne('req-1', ownerId, basicRoles)).resolves.toBeDefined();
    });

    it('throws ForbiddenException when a student views another student\'s request', async () => {
      const { service } = makeMockService(ownerId);
      await expect(service.findOne('req-1', otherId, basicRoles)).rejects.toThrow(ForbiddenException);
    });

    it('allows service desk to view any request', async () => {
      const { service } = makeMockService(ownerId);
      await expect(service.findOne('req-1', otherId, privilegedRoles)).resolves.toBeDefined();
    });

    it('allows supervisor to view any request', async () => {
      const { service } = makeMockService(ownerId);
      await expect(service.findOne('req-1', otherId, ['supervisor'])).resolves.toBeDefined();
    });

    it('allows admin to view any request', async () => {
      const { service } = makeMockService(ownerId);
      await expect(service.findOne('req-1', otherId, ['admin'])).resolves.toBeDefined();
    });

    it('throws NotFoundException when request does not exist', async () => {
      const { service, mockPrisma } = makeMockService(ownerId);
      mockPrisma.supportRequest.findUnique.mockResolvedValue(null);
      await expect(service.findOne('nonexistent', ownerId, basicRoles)).rejects.toThrow(NotFoundException);
    });

    it('allows the assignee to view the request', async () => {
      const mockPrisma = {
        supportRequest: {
          findUnique: jest.fn().mockResolvedValue(makeRequest(ownerId, otherId)),
        },
        requestHistory: { create: jest.fn() },
      };
      const service = new RequestsService(
        mockPrisma as any,
        { create: jest.fn() } as any,
        { findCandidates: jest.fn().mockResolvedValue([]) } as any,
        { log: jest.fn() } as any,
        { classifyAndStore: jest.fn(), getForRequest: jest.fn(), reviewClassification: jest.fn() } as any,
      );
      // otherId is the assignee
      await expect(service.findOne('req-1', otherId, basicRoles)).resolves.toBeDefined();
    });
  });
});
