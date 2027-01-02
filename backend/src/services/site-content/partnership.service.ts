import type {
  SiteContentRecord as Row,
  SiteContentStore,
  PartnerWrite,
} from './siteContent.store.js';
import { checkVersion } from '../../validators/contentLifecycle.validators.js';
import { AppError } from '../../utils/errors.js';
import {
  draft,
  update,
  parse,
  lifecycle,
  identifier,
  intro,
  introSnapshot,
  offerSnapshot,
  verified,
  order,
} from '../../validators/partnership.validators.js';

function conflict(message: string): never {
  throw new AppError(409, 'STALE_CONTENT', message);
}
function find(rows: Row[], id: unknown) {
  const target = parse(identifier, id);
  const row = rows.find((r) => r.id === target);
  if (!row)
    throw new AppError(404, 'NOT_FOUND', 'Partnership record not found.');
  return row;
}
function position(row: Row) {
  return Number(row.value.displayOrder);
}
function offers(rows: Row[]) {
  return rows
    .filter((r) => r.key !== intro)
    .sort((a, b) => position(a) - position(b) || a.key.localeCompare(b.key));
}
function copy(row: Row) {
  return row.key === intro
    ? { text: row.value.text }
    : {
        title: row.value.title,
        description: row.value.description,
        displayOrder: position(row),
      };
}
function admin(row: Row) {
  const current = copy(row);
  return {
    id: row.id,
    key: row.key,
    ...current,
    interest: row.key === intro ? null : row.key.slice(8),
    isVerified: row.isVerified,
    evidenceNote: row.value.evidenceNote ?? null,
    status: row.status,
    version: row.version,
    hasDraftChanges:
      row.status === 'published' &&
      Object.entries(current).some(([k, v]) => row.publishedData?.[k] !== v),
  };
}
export class Partnerships {
  constructor(
    private store: SiteContentStore,
    private clock: () => Date,
  ) {}
  async published() {
    const rows = await this.store.listPartners(true);
    const introduction = introSnapshot.safeParse(
      rows.find((r) => r.key === intro)?.publishedData,
    );
    const items = rows
      .flatMap((r) => {
        if (r.key === intro || r.status !== 'published') return [];
        const result = offerSnapshot.safeParse(r.publishedData);
        return result.success
          ? [{ interest: r.key.slice(8), ...result.data }]
          : [];
      })
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder ||
          a.interest.localeCompare(b.interest),
      );
    return { introduction: introduction.data?.text ?? null, offers: items };
  }
  async read(id?: string) {
    const rows = await this.store.listPartners(false);
    return id
      ? { record: admin(find(rows, id)) }
      : {
          records: [
            ...rows.filter((r) => r.key === intro),
            ...offers(rows),
          ].map(admin),
        };
  }
  async write(
    action:
      | 'created'
      | 'updated'
      | 'published'
      | 'hidden'
      | 'saved_order'
      | 'published_order',
    actorId: string,
    body: unknown,
    id?: string,
  ) {
    const plan: PartnerWrite['plan'] = (rows) => {
      if (action === 'saved_order' || action === 'published_order') {
        const { items } = parse(order, body);
        const existing = offers(rows);
        if (existing.length !== items.length)
          conflict('The opportunity list changed. Reload the page.');
        const checked = items.map((item) => {
          const row = find(existing, item.id);
          checkVersion(row.version, item.version);
          if (
            action === 'published_order' &&
            position(row) !== item.displayOrder
          )
            conflict('Save the new order before publishing it.');
          return { row, displayOrder: item.displayOrder };
        });
        return checked
          .filter(
            ({ row }) => action === 'saved_order' || row.status === 'published',
          )
          .map(({ row, displayOrder }) => {
            const { key, id, version } = row;
            // Never read editable copy when publishing an order.
            const data =
              action === 'saved_order'
                ? {
                    value: {
                      ...row.value,
                      displayOrder,
                    } as import('@prisma/client').Prisma.InputJsonObject,
                  }
                : {
                    publishedData: {
                      ...parse(offerSnapshot, row.publishedData),
                      displayOrder,
                    },
                  };
            return { key, id, version, data };
          });
      }
      if (action === 'created' || action === 'updated') {
        const change = action === 'updated' ? parse(update, body) : null;
        const input = change?.draft ?? parse(draft, body);
        const row = change ? find(rows, id) : null;
        if (row && change) {
          checkVersion(row.version, change.version);
          if (row.key !== input.key)
            throw new AppError(
              400,
              'VALIDATION_ERROR',
              'Category cannot be changed.',
            );
        } else if (rows.some((r) => r.key === input.key))
          conflict('This category already exists.');
        const changed =
          row?.isVerified &&
          (input.key === intro
            ? input.text !== row.value.text
            : input.title !== row.value.title ||
              input.description !== row.value.description);
        const value =
          input.key === intro
            ? { text: input.text, evidenceNote: input.evidenceNote }
            : {
                title: input.title,
                description: input.description,
                evidenceNote: input.evidenceNote,
                displayOrder: row ? position(row) : offers(rows).length + 1,
              };
        return [
          {
            key: input.key,
            ...(row ? { id: row.id, version: row.version } : {}),
            data: { value, isVerified: !changed && input.isVerified },
          },
        ];
      }
      const row = find(rows, id);
      checkVersion(row.version, parse(lifecycle, body).version);
      const target = { key: row.key, id: row.id, version: row.version };
      if (action === 'hidden') {
        if (row.status !== 'published')
          conflict('Only published content can be hidden.');
        return [{ ...target, data: { status: 'hidden' } }];
      }
      const snapshot =
        row.key === intro
          ? parse(introSnapshot, copy(row))
          : parse(offerSnapshot, copy(row));
      // Republishing copy must not release a pending reorder.
      if (row.status === 'published' && 'displayOrder' in snapshot) {
        const live = offerSnapshot.safeParse(row.publishedData);
        if (live.success) snapshot.displayOrder = live.data.displayOrder;
      }
      parse(verified, row);
      return [
        { ...target, data: { status: 'published', publishedData: snapshot } },
      ];
    };
    const results = await this.store.writePartners({
      action,
      actorId,
      now: this.clock(),
      plan,
    });
    return { records: results.map(admin) };
  }
}
