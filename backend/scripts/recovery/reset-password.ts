import { createInterface } from 'node:readline';
import { PrismaClient } from '@prisma/client';
import { assertPasswordPolicy, hashPassword } from '../../src/utils/crypto.js';

function getArg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) {
    return undefined;
  }
  return process.argv[index + 1];
}

function readHiddenPassword(promptText: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: process.stdin.isTTY,
    });
    const mutable = rl as unknown as {
      _writeToOutput?: (text: string) => void;
      stdoutMuted?: boolean;
    };
    const originalWrite = mutable._writeToOutput?.bind(rl);
    mutable.stdoutMuted = false;
    mutable._writeToOutput = (text: string) => {
      if (!mutable.stdoutMuted || text.includes('\n') || text.includes('\r')) {
        originalWrite?.(text);
      }
    };
    rl.question(promptText, (answer) => {
      mutable.stdoutMuted = false;
      rl.close();
      if (process.stdin.isTTY) {
        process.stdout.write('\n');
      }
      resolve(answer);
    });
    mutable.stdoutMuted = Boolean(process.stdin.isTTY);
    rl.on('SIGINT', () => {
      rl.close();
      reject(new Error('Cancelled.'));
    });
  });
}

async function main(): Promise<void> {
  const rawEmail = getArg('--email')?.trim().toLowerCase();
  if (!rawEmail) {
    console.error(
      'Usage: npx tsx scripts/recovery/reset-password.ts --email admin@example.org',
    );
    console.error('Set RECOVERY_PASSWORD in the environment or enter it at the prompt.');
    process.exit(1);
  }

  const password =
    process.env.RECOVERY_PASSWORD ?? (await readHiddenPassword('New password (12-128 chars): '));
  const policyError = assertPasswordPolicy(password);
  if (policyError) {
    console.error(policyError);
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.adminUser.findUnique({ where: { email: rawEmail } });
    if (!user) {
      console.error('No administrator account found with that email.');
      process.exit(1);
    }
    if (!user.isActive) {
      console.error(
        'This account is deactivated. Per BR-14, password recovery never activates a deactivated account.',
      );
      process.exit(1);
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();
    const revokedCount = await prisma.$transaction(async (tx) => {
      await tx.adminUser.update({
        where: { id: user.id },
        data: { passwordHash },
      });
      const revoked = await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.auditLog.create({
        data: {
          actorId: null,
          action: 'account.password_recovered_by_script',
          entityType: 'admin_user',
          entityId: user.id,
        },
      });
      return revoked.count;
    });

    console.log(
      `Password reset for ${user.email}. Revoked ${revokedCount} active session(s).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Password recovery failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exit(1);
});
