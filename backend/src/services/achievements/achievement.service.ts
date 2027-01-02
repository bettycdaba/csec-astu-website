import { checkVersion } from '../../validators/contentLifecycle.validators.js';
import type {
  CreateAchievementInput,
  UpdateAchievementInput,
} from '../../validators/achievement.validators.js';
import type {
  AdminAchievementView,
  PublicAchievementView,
} from '../../types/achievements.js';
import { AppError } from '../../utils/errors.js';
import type { AchievementRecord, AchievementStore } from './achievement.store.js';

function publicView(achievement: AchievementRecord): PublicAchievementView | null {
  const snapshot =
    achievement.status === 'published' ? achievement.publishedData : null;
  if (snapshot?.isVerified !== true) return null;
  return {
    id: achievement.id,
    title:
      typeof snapshot.title === 'string' ? snapshot.title : achievement.title,
    description:
      typeof snapshot.description === 'string'
        ? snapshot.description
        : achievement.description,
    year:
      typeof snapshot.year === 'number'
        ? snapshot.year
        : snapshot.year === null
          ? null
          : achievement.year,
    evidence:
      typeof snapshot.evidence === 'string'
        ? snapshot.evidence
        : snapshot.evidence === null
          ? null
          : achievement.evidence,
    displayOrder:
      typeof snapshot.displayOrder === 'number'
        ? snapshot.displayOrder
        : achievement.displayOrder,
  };
}

function adminView(achievement: AchievementRecord): AdminAchievementView {
  return {
    id: achievement.id,
    title: achievement.title,
    description: achievement.description,
    year: achievement.year,
    evidence: achievement.evidence,
    isVerified: achievement.isVerified,
    displayOrder: achievement.displayOrder,
    status: achievement.status,
    publishedAt: achievement.publishedAt?.toISOString() ?? null,
    version: achievement.version,
  };
}

function unverifiedAchievementError(): AppError {
  return new AppError(
    400,
    'UNVERIFIED_ACHIEVEMENT',
    'Verify the achievement before publishing it.',
    {
      fieldErrors: {
        isVerified: ['Check the evidence and mark this achievement verified before publishing.'],
      },
    },
  );
}

export class AchievementService {
  constructor(
    private readonly store: AchievementStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listPublic(): Promise<PublicAchievementView[]> {
    return (await this.store.listPublic())
      .map(publicView)
      .filter((achievement): achievement is PublicAchievementView => achievement !== null)
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder || a.title.localeCompare(b.title),
      );
  }

  async listAdmin(): Promise<AdminAchievementView[]> {
    return (await this.store.listAdmin()).map(adminView);
  }

  async getAdminById(id: string): Promise<AdminAchievementView> {
    const achievement = await this.store.getAdminById(id);
    if (!achievement) {
      throw new AppError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement not found.');
    }
    return adminView(achievement);
  }

  async create(
    input: CreateAchievementInput,
    actorId: string,
  ): Promise<AdminAchievementView> {
    const result = await this.store.create(input, actorId, this.clock());
    return adminView(result.achievement);
  }

  async update(
    id: string,
    input: UpdateAchievementInput,
    actorId: string,
  ): Promise<AdminAchievementView> {
    const result = await this.store.update(id, input, actorId, this.clock());
    if (result.kind === 'not_found') {
      throw new AppError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement not found.');
    }
    if (result.kind === 'stale') {
      throw new AppError(
        409,
        'STALE_ACHIEVEMENT',
        'This achievement changed after you opened it. Reload it before saving again.',
      );
    }
    if (result.kind === 'cannot_unverify_published') {
      throw new AppError(
        409,
        'PUBLISHED_ACHIEVEMENT_REQUIRES_VERIFICATION',
        'Hide the achievement before removing its verified status.',
        { fieldErrors: { isVerified: ['Hide this item before changing its verified status.'] } },
      );
    }
    return adminView(result.achievement);
  }

  async publish(id: string, actorId: string, version: number): Promise<AdminAchievementView> {
    const current = await this.store.getAdminById(id);
    if (!current) {
      throw new AppError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement not found.');
    }
    checkVersion(current.version, version);
    if (!current.isVerified) throw unverifiedAchievementError();
    const result = await this.store.publish(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement not found.');
    }
    if (result.kind === 'unverified') throw unverifiedAchievementError();
    return adminView(result.achievement);
  }

  async hide(id: string, actorId: string, version: number): Promise<AdminAchievementView> {
    const result = await this.store.hide(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'ACHIEVEMENT_NOT_FOUND', 'Achievement not found.');
    }
    return adminView(result.achievement);
  }
}
