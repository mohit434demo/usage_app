import { buildAccessEstate } from '@/data/accessSampleData';
import { CONNECTIONS } from '@/data/connections';
import { REPORTS } from '@/data/sampleData';
import {
  type Comment,
  type Connection,
  type GovernanceState,
  type Principal,
  type Report,
  type UsagePoint,
} from '@/data/types';

import { getRayfinClient } from './rayfinClient';

// ---------------------------------------------------------------------------
// Field projections — must match entity property names in rayfin/data/*.
// ---------------------------------------------------------------------------
const REPORT_FIELDS = [
  'id',
  'name',
  'workspace',
  'type',
  'department',
  'domain',
  'owner',
  'ownerEmail',
  'dataset',
  'tags',
  'columns',
  'measures',
  'createdDate',
  'lastAccessed',
  'views30',
  'views60',
  'views90',
  'totalViews',
  'accessFrequency',
  'trend',
] as const;

const CONNECTION_FIELDS = [
  'id',
  'name',
  'type',
  'gateway',
  'credential',
  'createdBy',
  'createdDate',
  'datasets',
] as const;

// ---------------------------------------------------------------------------
// Mapping helpers — the backend stores variable-length arrays as JSON text and
// dates as datetime; the UI works with string[] and ISO date strings.
// ---------------------------------------------------------------------------
function toIsoDate(value: unknown): string {
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime())
    ? String(value ?? '')
    : d.toISOString().slice(0, 10);
}

function parseJsonArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value !== 'string' || value.length === 0) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

type ReportRow = Record<string, unknown>;
type ConnectionRow = Record<string, unknown>;

function rowToReport(row: ReportRow): Report {
  return {
    id: String(row.id),
    name: String(row.name),
    workspace: String(row.workspace),
    type: row.type as Report['type'],
    department: row.department as Report['department'],
    domain: String(row.domain),
    owner: String(row.owner),
    ownerEmail: String(row.ownerEmail),
    dataset: String(row.dataset),
    tags: parseJsonArray<string>(row.tags),
    columns: parseJsonArray<string>(row.columns),
    measures: parseJsonArray<string>(row.measures),
    createdDate: toIsoDate(row.createdDate),
    lastAccessed: toIsoDate(row.lastAccessed),
    views30: Number(row.views30) || 0,
    views60: Number(row.views60) || 0,
    views90: Number(row.views90) || 0,
    totalViews: Number(row.totalViews) || 0,
    accessFrequency: Number(row.accessFrequency) || 0,
    trend: parseJsonArray<UsagePoint>(row.trend),
  };
}

function rowToConnection(row: ConnectionRow): Connection {
  return {
    id: String(row.id),
    name: String(row.name),
    type: row.type as Connection['type'],
    gateway: String(row.gateway),
    credential: row.credential as Connection['credential'],
    createdBy: String(row.createdBy),
    createdDate: toIsoDate(row.createdDate),
    datasets: parseJsonArray<string>(row.datasets),
  };
}

/** Run `worker` over `items` with bounded concurrency. */
async function mapPool<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      await worker(items[index]);
    }
  });
  await Promise.all(runners);
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------
export async function loadReports(): Promise<Report[]> {
  const client = getRayfinClient();
  const rows = await client.data.Report.select([...REPORT_FIELDS]).execute();
  return (rows as unknown as ReportRow[]).map(rowToReport);
}

export async function loadConnections(): Promise<Connection[]> {
  const client = getRayfinClient();
  const rows = await client.data.Connection.select([
    ...CONNECTION_FIELDS,
  ]).execute();
  return (rows as unknown as ConnectionRow[]).map(rowToConnection);
}

export async function loadGovernance(): Promise<Map<string, GovernanceState>> {
  const client = getRayfinClient();
  const rows = (await client.data.GovernanceAction.select([
    'reportId',
    'state',
  ]).execute()) as Array<{ reportId: string; state: GovernanceState }>;
  const map = new Map<string, GovernanceState>();
  for (const row of rows) map.set(row.reportId, row.state);
  return map;
}

// ---------------------------------------------------------------------------
// Comments — team-wide, append-only discussion threads keyed by report.
// ---------------------------------------------------------------------------
const COMMENT_FIELDS = [
  'id',
  'reportId',
  'body',
  'authorName',
  'authorEmail',
  'createdAt',
] as const;

function toIsoDateTime(value: unknown): string {
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function rowToComment(row: Record<string, unknown>): Comment {
  return {
    id: String(row.id),
    reportId: String(row.reportId),
    body: String(row.body),
    authorName: String(row.authorName),
    authorEmail: String(row.authorEmail),
    createdAt: toIsoDateTime(row.createdAt),
  };
}

/** Load every comment, oldest first, grouped by `reportId`. */
export async function loadComments(): Promise<Map<string, Comment[]>> {
  const client = getRayfinClient();
  const rows = (await client.data.Comment.select([
    ...COMMENT_FIELDS,
  ]).execute()) as unknown as Array<Record<string, unknown>>;
  const map = new Map<string, Comment[]>();
  for (const row of rows) {
    const comment = rowToComment(row);
    const list = map.get(comment.reportId);
    if (list) list.push(comment);
    else map.set(comment.reportId, [comment]);
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return map;
}

/** Post a new comment on a report and return the persisted row. */
export async function addComment(
  reportId: string,
  body: string,
  author: { name: string; email: string }
): Promise<Comment> {
  const client = getRayfinClient();
  const createdAt = new Date();
  const created = (await client.data.Comment.create({
    reportId,
    body,
    authorName: author.name,
    authorEmail: author.email,
    createdAt,
  })) as unknown as Record<string, unknown>;
  // The backend echoes the row (with its generated id); fall back to local
  // values if a minimal ack is returned.
  return rowToComment({
    id: created.id ?? crypto.randomUUID(),
    reportId,
    body,
    authorName: author.name,
    authorEmail: author.email,
    createdAt,
  });
}

/** Delete a comment by id. */
export async function deleteComment(id: string): Promise<void> {
  const client = getRayfinClient();
  await client.data.Comment.delete({ id });
}

// ---------------------------------------------------------------------------
// First-run seeding — populate the backend from the bundled estate generator.
// Runs once, guarded by "reports table is empty". Uses the authenticated
// session, so it works both locally (mock session) and in the Fabric portal.
// ---------------------------------------------------------------------------
let seedPromise: Promise<boolean> | null = null;

async function doSeed(): Promise<boolean> {
  const client = getRayfinClient();
  const existing = await client.data.Report.select(['id']).first(1).execute();
  if (existing.length > 0) return false;

  await mapPool(CONNECTIONS, 4, async (c) => {
    await client.data.Connection.create({
      name: c.name,
      type: c.type,
      gateway: c.gateway,
      credential: c.credential,
      createdBy: c.createdBy,
      createdDate: new Date(c.createdDate),
      datasets: JSON.stringify(c.datasets),
    });
  });

  await mapPool(REPORTS, 8, async (r) => {
    await client.data.Report.create({
      name: r.name,
      workspace: r.workspace,
      type: r.type,
      department: r.department,
      domain: r.domain,
      owner: r.owner,
      ownerEmail: r.ownerEmail,
      dataset: r.dataset,
      tags: JSON.stringify(r.tags),
      columns: JSON.stringify(r.columns),
      measures: JSON.stringify(r.measures),
      createdDate: new Date(r.createdDate),
      lastAccessed: new Date(r.lastAccessed),
      views30: r.views30,
      views60: r.views60,
      views90: r.views90,
      totalViews: r.totalViews,
      accessFrequency: r.accessFrequency,
      trend: JSON.stringify(r.trend),
    });
  });

  // Access estate — principals and their effective grants. Only seeded from the
  // bundled sample generator when running against an empty backend; in a real
  // tenant these come from the admin-scanner ingest instead.
  const { principals, grants } = buildAccessEstate();
  await mapPool(principals, 8, async (p) => {
    await client.data.Principal.create({
      principalId: p.principalId,
      displayName: p.displayName,
      kind: p.kind,
      email: p.email,
      external: p.external,
    });
  });
  await mapPool(grants, 8, async (g) => {
    await client.data.AccessGrant.create({
      workspace: g.workspace,
      reportId: g.reportId,
      principalRef: g.principalRef,
      accessLevel: g.accessLevel,
      source: g.source,
      roleName: g.roleName,
    });
  });

  return true;
}

/**
 * Seed the estate if the backend has no reports yet. Idempotent and
 * single-flighted within a session. Resolves to `true` when a seed ran.
 */
export function seedEstateIfEmpty(): Promise<boolean> {
  if (!seedPromise) {
    seedPromise = doSeed().catch((err) => {
      seedPromise = null; // allow a retry on the next load
      throw err;
    });
  }
  return seedPromise;
}

// ---------------------------------------------------------------------------
// Governance mutations — team-wide shared state persisted server-side.
// ---------------------------------------------------------------------------
export async function applyGovernance(
  reportIds: string[],
  state: GovernanceState,
  updatedBy: string
): Promise<void> {
  const client = getRayfinClient();
  await mapPool(reportIds, 4, async (reportId) => {
    const existing = (await client.data.GovernanceAction.select(['id'])
      .where({ reportId: { eq: reportId } })
      .execute()) as Array<{ id: string }>;

    if (state === 'none') {
      if (existing.length > 0) {
        await client.data.GovernanceAction.delete({ id: existing[0].id });
      }
      return;
    }

    if (existing.length > 0) {
      await client.data.GovernanceAction.update(
        { id: existing[0].id },
        { state, updatedBy, updatedAt: new Date() }
      );
    } else {
      await client.data.GovernanceAction.create({
        reportId,
        state,
        updatedBy,
        updatedAt: new Date(),
      });
    }
  });
}
