import type { AdminRole } from '@prisma/client';
import { AppError } from '../../utils/errors.js';
import type { AuthStore, PublicAdminUser } from './auth.store.js';

export class UsersService {
  constructor(
    private readonly store: AuthStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listUsers(): Promise<PublicAdminUser[]> {
    return this.store.listUsers();
  }

  async updateUser(input: {
    actorId: string;
    targetId: string;
    role?: AdminRole;
    isActive?: boolean;
  }): Promise<{ user: PublicAdminUser; sessionsRevoked: boolean }> {
    const result = await this.store.updateUserWithSuperAdminGuard({
      ...input,
      now: this.clock(),
    });

    if (result.kind === 'not_found') {
      throw new AppError(404, 'USER_NOT_FOUND', 'Administrator account not found.');
    }
    if (result.kind === 'last_super_admin') {
      throw new AppError(
        409,
        'LAST_SUPER_ADMIN',
        'At least one active Super Administrator must remain.',
      );
    }

    return { user: result.user, sessionsRevoked: result.sessionsRevoked };
  }
}
