import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { UserType, AuditAction } from '../common/enums';

export interface RegisterUserInput {
  universityId: string;
  userType: UserType;
  fullName: string;
  email?: string;
  department?: string;
}

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ─── Register (admin/registrar only) ─────────────────────────────────────

  async register(input: RegisterUserInput) {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { universityId: input.universityId },
          ...(input.email ? [{ email: input.email }] : []),
        ],
      },
    });

    if (existing) {
      throw new ConflictException(
        'An account already exists for this university ID. Contact support if this is an error.',
      );
    }

    const user = await this.prisma.user.create({
      data: {
        universityId: input.universityId,
        userType: input.userType,
        fullName: input.fullName,
        email: input.email ?? null,
        department: input.department ?? null,
        accountStatus: 'PENDING_VERIFICATION',
      },
    });

    // Assign the basic role for the user type
    const roleName = input.userType === UserType.STUDENT ? 'student' : 'staff';
    const role = await this.prisma.role.findFirst({ where: { name: roleName } });
    if (role) {
      await this.prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    }

    return {
      id: user.id,
      universityId: user.universityId,
      userType: user.userType,
      fullName: user.fullName,
    };
  }

  // ─── Profile ──────────────────────────────────────────────────────────────

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async getProfile(id: string) {
    const user = await this.findById(id);
    return {
      id: user.id,
      universityId: user.universityId,
      userType: user.userType,
      fullName: user.fullName,
      department: user.department,
      email: user.email,
      accountStatus: user.accountStatus,
      roles: user.roles.map((ur) => ur.role.name),
    };
  }

  // ─── List all (admin only) ────────────────────────────────────────────────

  async listAll(filters: { userType?: UserType; status?: string }) {
    const users = await this.prisma.user.findMany({
      where: {
        ...(filters.userType && { userType: filters.userType }),
        ...(filters.status && { accountStatus: filters.status as any }),
      },
      include: {
        roles: { include: { role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map((u) => ({
      id: u.id,
      universityId: u.universityId,
      userType: u.userType,
      fullName: u.fullName,
      department: u.department,
      email: u.email,
      accountStatus: u.accountStatus,
      createdAt: u.createdAt,
      roles: u.roles.map((ur) => ur.role.name),
    }));
  }

  // ─── Suspend ──────────────────────────────────────────────────────────────

  async suspend(targetId: string, actorId: string, reason: string) {
    if (!reason || reason.trim().length < 3) {
      throw new BadRequestException('A reason is required to suspend an account (minimum 3 characters).');
    }

    // Prevent self-suspension
    if (targetId === actorId) {
      throw new ForbiddenException('You cannot suspend your own account.');
    }

    const target = await this.findById(targetId);

    if (target.accountStatus === 'SUSPENDED') {
      throw new BadRequestException('Account is already suspended.');
    }

    // Prevent suspending another admin
    const targetRoles = target.roles.map((ur) => ur.role.name);
    if (targetRoles.includes('admin')) {
      throw new ForbiddenException('Administrator accounts cannot be suspended through this interface. Contact the system administrator.');
    }

    await this.prisma.user.update({
      where: { id: targetId },
      data: { accountStatus: 'SUSPENDED' },
    });

    await this.audit.log({
      actorId,
      action: AuditAction.USER_SUSPENDED,
      entityType: 'User',
      entityId: targetId,
      metadata: { reason, targetUniversityId: target.universityId, targetFullName: target.fullName },
      outcome: 'SUCCESS',
    });

    return { message: `Account for ${target.fullName} has been suspended.` };
  }

  // ─── Reactivate ───────────────────────────────────────────────────────────

  async reactivate(targetId: string, actorId: string) {
    if (targetId === actorId) {
      throw new ForbiddenException('Cannot reactivate your own account via this endpoint.');
    }

    const target = await this.findById(targetId);

    if (target.accountStatus === 'ACTIVE') {
      throw new BadRequestException('Account is already active.');
    }

    await this.prisma.user.update({
      where: { id: targetId },
      data: { accountStatus: 'ACTIVE' },
    });

    await this.audit.log({
      actorId,
      action: AuditAction.ADMIN_ACTION,
      entityType: 'User',
      entityId: targetId,
      metadata: { action: 'REACTIVATE', targetUniversityId: target.universityId },
      outcome: 'SUCCESS',
    });

    return { message: `Account for ${target.fullName} has been reactivated.` };
  }

  // ─── Assign Role ──────────────────────────────────────────────────────────

  async assignRole(targetId: string, roleName: string, actorId: string) {
    // Prevent self-role-assignment
    if (targetId === actorId) {
      throw new ForbiddenException('You cannot assign roles to yourself.');
    }

    const target = await this.findById(targetId);
    const role = await this.prisma.role.findFirst({ where: { name: roleName } });

    if (!role) {
      throw new NotFoundException(`Role "${roleName}" does not exist.`);
    }

    // Check if already has this role
    const existing = target.roles.find((ur) => ur.role.name === roleName);
    if (existing) {
      throw new BadRequestException(`User already has the "${roleName}" role.`);
    }

    await this.prisma.userRole.create({
      data: { userId: targetId, roleId: role.id, grantedBy: actorId },
    });

    await this.audit.log({
      actorId,
      action: AuditAction.ROLE_CHANGED,
      entityType: 'User',
      entityId: targetId,
      metadata: {
        addedRole: roleName,
        targetUniversityId: target.universityId,
        previousRoles: target.roles.map((ur) => ur.role.name),
      },
      outcome: 'SUCCESS',
    });

    return { message: `Role "${roleName}" assigned to ${target.fullName}.` };
  }

  // ─── Remove Role ──────────────────────────────────────────────────────────

  async removeRole(targetId: string, roleName: string, actorId: string) {
    if (targetId === actorId) {
      throw new ForbiddenException('You cannot remove roles from yourself.');
    }

    const target = await this.findById(targetId);
    const roleEntry = target.roles.find((ur) => ur.role.name === roleName);

    if (!roleEntry) {
      throw new BadRequestException(`User does not have the "${roleName}" role.`);
    }

    await this.prisma.userRole.delete({ where: { id: roleEntry.id } });

    await this.audit.log({
      actorId,
      action: AuditAction.ROLE_CHANGED,
      entityType: 'User',
      entityId: targetId,
      metadata: {
        removedRole: roleName,
        targetUniversityId: target.universityId,
      },
      outcome: 'SUCCESS',
    });

    return { message: `Role "${roleName}" removed from ${target.fullName}.` };
  }

  // ─── List all roles ───────────────────────────────────────────────────────

  async listRoles() {
    return this.prisma.role.findMany({ orderBy: { name: 'asc' } });
  }
}
