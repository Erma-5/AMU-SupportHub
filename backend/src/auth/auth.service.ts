import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoginDto } from './dto/login.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { JwtPayload } from './strategies/jwt.strategy';
import { AuditAction } from '../common/enums';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private audit: AuditService,
  ) {}

  // ─── Login ────────────────────────────────────────────────────────────────

  async login(dto: LoginDto, ip?: string) {
    const user = await this.prisma.user.findUnique({
      where: { universityId: dto.universityId },
      include: { roles: { include: { role: true } } },
    });

    // Use constant-time comparison to avoid timing attacks
    if (!user || !user.passwordHash) {
      await bcrypt.compare(dto.password, '$2b$12$invalidhashfortimingprotection');
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      await this.audit.log({
        actorId: user.id,
        action: AuditAction.LOGIN,
        outcome: 'FAILURE',
        ipAddress: ip,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.accountStatus !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active. Please complete verification or contact support.');
    }

    const roles = user.roles.map((ur) => ur.role.name);
    const tokens = await this.generateTokens(user.id, user.universityId, user.userType, roles);

    // Store hashed refresh token
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        refreshTokenHash: await bcrypt.hash(tokens.refreshToken, BCRYPT_ROUNDS),
        lastLoginAt: new Date(),
      },
    });

    await this.audit.log({
      actorId: user.id,
      action: AuditAction.LOGIN,
      outcome: 'SUCCESS',
      ipAddress: ip,
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        universityId: user.universityId,
        userType: user.userType,
        roles,
      },
    };
  }

  // ─── Refresh Tokens ───────────────────────────────────────────────────────

  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: true } } },
    });

    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('Access denied');
    }

    const tokenMatches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!tokenMatches) {
      throw new UnauthorizedException('Access denied');
    }

    const roles = user.roles.map((ur) => ur.role.name);
    const tokens = await this.generateTokens(user.id, user.universityId, user.userType, roles);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshTokenHash: await bcrypt.hash(tokens.refreshToken, BCRYPT_ROUNDS) },
    });

    return tokens;
  }

  // ─── Logout ───────────────────────────────────────────────────────────────

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });
    await this.audit.log({ actorId: userId, action: AuditAction.LOGOUT, outcome: 'SUCCESS' });
  }

  // ─── Set Password (after verification) ───────────────────────────────────

  async setPassword(userId: string, dto: SetPasswordDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new BadRequestException('User not found');

    if (user.accountStatus !== 'PENDING_VERIFICATION' && user.accountStatus !== 'ACTIVE') {
      throw new BadRequestException('Cannot set password for this account status');
    }

    const hash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: hash, accountStatus: 'ACTIVE' },
    });

    return { message: 'Password set successfully. You can now log in.' };
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async generateTokens(
    userId: string,
    universityId: string,
    userType: string,
    roles: string[],
  ) {
    const payload: JwtPayload = { sub: userId, universityId, userType, roles };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.get<string>('app.jwt.accessSecret'),
        expiresIn: this.config.get<string>('app.jwt.accessExpiresIn'),
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.get<string>('app.jwt.refreshSecret'),
        expiresIn: this.config.get<string>('app.jwt.refreshExpiresIn'),
      }),
    ]);

    return { accessToken, refreshToken };
  }
}
