import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Standard JWT authentication guard.
 * Attach to any route that requires a logged-in user.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
