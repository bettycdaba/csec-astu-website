import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { it } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { EventService } from '../src/services/events/event.service.js';
import { createPrismaEventStore } from '../src/services/events/event.store.js';
import { createEventSchema } from '../src/validators/event.validators.js';

// Opt in only for a dedicated disposable local PostgreSQL instance. Never use DATABASE_URL.
const enabled = process.env.CSEC_RUN_PUBLISHING_TESTS === '1';
const skip = enabled
  ? false
  : 'Requires an explicitly isolated local PostgreSQL database';

async function isolated(
  run: (db: PrismaClient, actor: string) => Promise<void>,
) {
  assert.equal(process.env.NODE_ENV, 'test');
  const raw = process.env.CSEC_PUBLISHING_TEST_URL;
  if (!raw || !URL.canParse(raw))
    throw new Error('Dedicated test database URL required');
  const url = new URL(raw);
  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '55446' ||
    url.username !== 'csec_test' ||
    url.pathname !== '/csec_publishing_test' ||
    url.search ||
    url.hash ||
    raw === process.env.DATABASE_URL ||
    raw === process.env.DIRECT_URL
  ) {
    throw new Error('Refusing to run outside the isolated publishing database');
  }
  const db = new PrismaClient({ datasourceUrl: url.href });
  try {
    const identity = await db.$queryRaw<Array<{ isolated: boolean }>>`
      SELECT current_database() = 'csec_publishing_test' AND current_user = 'csec_test' AS isolated
    `;
    assert.equal(identity[0]?.isolated, true);
    const actor = await db.adminUser.create({
      data: {
        name: 'Integration fixture',
        isActive: false,
        email: randomUUID() + '@example.invalid',
      },
    });
    try {
      await run(db, actor.id);
    } finally {
      // Only remove records owned by this test's newly generated administrator.
      await db.auditLog.deleteMany({ where: { actorId: actor.id } });
      await db.event.deleteMany({ where: { createdBy: actor.id } });
      await db.adminUser.delete({ where: { id: actor.id } });
    }
  } finally {
    await db.$disconnect();
  }
}

function fixture() {
  return createEventSchema.parse({
    slug: randomUUID(),
    title: 'Integration fixture',
    description: 'Test-only event record',
    startsAt: '2027-01-01T12:00:00Z',
    endsAt: '2027-01-01T13:00:00Z',
    location: 'Test location',
    eventStatus: 'scheduled',
  });
}

it(
  'PostgreSQL: competing drafts commit one edit and one update audit',
  { skip },
  () =>
    isolated(async (db, actor) => {
      const service = new EventService(createPrismaEventStore(db));
      const row = await service.create(fixture(), actor);
      const results = await Promise.allSettled(
        ['First edit', 'Second edit'].map((title) =>
          service.update(row.id, { version: row.version, title }, actor),
        ),
      );
      const winners = results.filter((result) => result.status === 'fulfilled');
      assert.equal(winners.length, 1);
      assert.equal(
        results.find((result) => result.status === 'rejected')?.reason
          .statusCode,
        409,
      );
      const current = await service.getAdminById(row.id);
      assert.equal(current.version, row.version + 1);
      assert.equal(current.title, winners[0].value.title);
      assert.equal(
        await db.auditLog.count({
          where: { entityId: row.id, action: 'event.updated' },
        }),
        1,
      );
    }),
);

it(
  'PostgreSQL: concurrent reservations and active snapshot URL ownership',
  { skip },
  () =>
    isolated(async (db, actor) => {
      const service = new EventService(createPrismaEventStore(db));
      const input = fixture();
      const results = await Promise.allSettled([
        service.create(input, actor),
        service.create(input, actor),
      ]);
      const winners = results.filter((result) => result.status === 'fulfilled');
      assert.equal(winners.length, 1);
      assert.equal(
        results.find((result) => result.status === 'rejected')?.reason
          .statusCode,
        409,
      );
      const row = winners[0].value;
      const live = await service.publish(row.id, actor, row.version);
      const draft = await service.update(
        row.id,
        { version: live.version, slug: randomUUID() },
        actor,
      );
      assert.equal((await service.getPublicBySlug(row.slug))?.id, row.id);
      assert.equal(await service.getPublicBySlug(draft.slug), null);
      await assert.rejects(service.create(input, actor), { statusCode: 409 });
      await service.publish(row.id, actor, draft.version);
      assert.equal(await service.getPublicBySlug(row.slug), null);
      assert.equal((await service.getPublicBySlug(draft.slug))?.id, row.id);
      await assert.rejects(
        db.event.create({
          data: {
            ...input,
            slug: draft.slug,
            createdBy: actor,
            updatedBy: actor,
          },
        }),
        { code: 'P2002' },
      );
    }),
);

it(
  'PostgreSQL: failed audit foreign key rolls back publication and creation',
  { skip },
  () =>
    isolated(async (db, actor) => {
      const service = new EventService(createPrismaEventStore(db));
      const row = await service.create(fixture(), actor);
      const live = await service.publish(row.id, actor, row.version);
      const draft = await service.update(
        row.id,
        { version: live.version, title: 'Changed draft' },
        actor,
      );
      const before = await db.event.findUniqueOrThrow({
        where: { id: row.id },
      });
      const count = await db.auditLog.count({ where: { actorId: actor } });
      // Inject an invalid FK only into audit writes, after the event mutation has succeeded.
      const failing = db.$extends({
        query: {
          auditLog: {
            create({ args, query }) {
              return query({
                ...args,
                data: {
                  actorId: randomUUID(),
                  action: args.data.action,
                  entityType: args.data.entityType,
                  entityId: args.data.entityId,
                },
              });
            },
          },
        },
      });
      const failingService = new EventService(
        createPrismaEventStore(failing as unknown as PrismaClient),
      );
      await assert.rejects(
        failingService.publish(row.id, actor, draft.version),
        { code: 'P2003' },
      );
      assert.deepEqual(
        await db.event.findUnique({ where: { id: row.id } }),
        before,
      );
      const another = fixture();
      await assert.rejects(failingService.create(another, actor), {
        code: 'P2003',
      });
      assert.equal(await db.event.count({ where: { slug: another.slug } }), 0);
      assert.equal(
        await db.auditLog.count({ where: { actorId: actor } }),
        count,
      );
    }),
);
