import { createInterface } from 'node:readline';
import { PrismaClient, type AdminRole } from '@prisma/client';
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
  const name = getArg('--name')?.trim();
  const rawEmail = getArg('--email')?.trim().toLowerCase();
  const rawRole = (getArg('--role')?.trim() ?? 'content_admin') as AdminRole;

  if (!name || !rawEmail) {
    console.error(
      'Usage: npx tsx scripts/account-setup/create-admin.ts --name "Full Name" --email admin@example.org --role super_admin|content_admin',
    );
    console.error('Set ADMIN_SETUP_PASSWORD in the environment or enter it at the prompt.');
    process.exit(1);
  }
  if (rawRole !== 'super_admin' && rawRole !== 'content_admin') {
    console.error('Role must be "super_admin" or "content_admin".');
    process.exit(1);
  }

  const password =
    process.env.ADMIN_SETUP_PASSWORD ?? (await readHiddenPassword('Password (12-128 chars): '));
  const policyError = assertPasswordPolicy(password);
  if (policyError) {
    console.error(policyError);
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.adminUser.findUnique({ where: { email: rawEmail } });
    if (existing) {
      console.error('An administrator account with that email already exists.');
      process.exit(1);
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.adminUser.create({
        data: {
          name,
          email: rawEmail,
          passwordHash,
          role: rawRole,
          isActive: true,
        },
        select: { id: true, name: true, email: true, role: true, isActive: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: null,
          action: 'account.created_by_script',
          entityType: 'admin_user',
          entityId: user.id,
        },
      });
      return user;
    });

    console.log(`Created ${created.role} account: ${created.email} (id: ${created.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Account setup failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exit(1);
});
