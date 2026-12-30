import type { AppConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';

type AttemptBucket = {
  failures: number[];
  blockedUntil: number;
};

/**
 * In-memory sign-in failure limiter (NFR-015).
 * SRS section 6 has no login-attempt table, so this tracks attempts per
 * normalized email AND client IP inside the single API process.
 * Trade-off: state resets on API restart or redeploy.
 */
export class LoginRateLimiter {
  private readonly buckets = new Map<string, AttemptBucket>();

  constructor(
    private readonly config: AppConfig,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  private keys(email: string, ip: string): string[] {
    return [`email:${email.trim().toLowerCase()}`, `ip:${ip || 'unknown'}`];
  }

  private prune(bucket: AttemptBucket, now: number): void {
    const cutoff = now - this.config.loginWindowMs;
    bucket.failures = bucket.failures.filter((timestamp) => timestamp > cutoff);
    if (bucket.blockedUntil <= now) {
      bucket.blockedUntil = 0;
    }
  }

  check(email: string, ip: string): void {
    const now = this.clock();
    let maxBlockedUntil = 0;

    for (const key of this.keys(email, ip)) {
      const bucket = this.buckets.get(key);
      if (!bucket) {
        continue;
      }
      this.prune(bucket, now);
      if (bucket.blockedUntil > maxBlockedUntil) {
        maxBlockedUntil = bucket.blockedUntil;
      }
      if (bucket.failures.length === 0 && bucket.blockedUntil === 0) {
        this.buckets.delete(key);
      }
    }

    if (maxBlockedUntil > now) {
      const retryAfterSeconds = Math.max(1, Math.ceil((maxBlockedUntil - now) / 1000));
      throw new AppError(
        429,
        'TOO_MANY_ATTEMPTS',
        'Too many failed sign-in attempts. Please wait and try again.',
        { retryAfterSeconds },
      );
    }
  }

  recordFailure(email: string, ip: string): void {
    const now = this.clock();
    for (const key of this.keys(email, ip)) {
      const existing = this.buckets.get(key) ?? { failures: [], blockedUntil: 0 };
      this.prune(existing, now);
      existing.failures.push(now);
      if (existing.failures.length >= this.config.loginMaxAttempts) {
        existing.blockedUntil = now + this.config.loginLockMs;
      }
      this.buckets.set(key, existing);
    }
  }

  recordSuccess(email: string, ip: string): void {
    // Clear the account bucket on valid sign-in; keep the IP bucket intact
    // against password spraying from the same client address.
    const [emailKey] = this.keys(email, ip);
    if (emailKey) {
      this.buckets.delete(emailKey);
    }
  }

  reset(): void {
    this.buckets.clear();
  }
}
