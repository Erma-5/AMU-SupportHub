import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * Marks a route as requiring one or more named roles.
 * Usage: @Roles('service_desk', 'supervisor')
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
