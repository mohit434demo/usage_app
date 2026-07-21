/**
 * In-memory stand-in for the Rayfin client, used ONLY by the offline preview
 * harness (`npm run preview:offline`). It implements the small slice of the
 * client surface the app actually uses — a chainable query builder over an
 * in-memory table per entity, plus a pre-authenticated mock auth session — so
 * the entire app runs with sample data and no Fabric/DAB backend.
 *
 * This file is not imported by the production app; it exists purely so the team
 * can click through the UI (including the new Comments thread) locally.
 */
import { CONNECTIONS } from '@/data/connections';
import { REPORTS } from '@/data/sampleData';
import type { Comment } from '@/data/types';

type Row = Record<string, unknown>;

const uuid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}`;

class Table {
  rows: Row[] = [];

  select(_fields?: readonly string[]) {
    let working = [...this.rows];
    const builder = {
      where(pred: Record<string, { eq: unknown }>) {
        working = working.filter((r) =>
          Object.entries(pred).every(([k, v]) => r[k] === v.eq)
        );
        return builder;
      },
      first(n: number) {
        working = working.slice(0, n);
        return builder;
      },
      async execute() {
        return working;
      },
    };
    return builder;
  }

  async create(data: Row) {
    const row = { id: data.id ?? uuid(), ...data };
    this.rows.push(row);
    return row;
  }

  async update(key: { id: string }, patch: Row) {
    const row = this.rows.find((r) => r.id === key.id);
    if (row) Object.assign(row, patch);
    return row;
  }

  async delete(key: { id: string }) {
    this.rows = this.rows.filter((r) => r.id !== key.id);
  }
}

const MOCK_USER = {
  id: 'dev-user',
  email: 'dev@contoso.com',
  name: 'Dev User',
};

function seedComments(reportId: string): Comment[] {
  const now = Date.now();
  return [
    {
      id: uuid(),
      reportId,
      body: 'Nobody in Finance has opened this in 60+ days. Proposing we flag it for review before the Q3 cleanup.',
      authorName: 'Priya Anand',
      authorEmail: 'priya.anand@contoso.com',
      createdAt: new Date(now - 26 * 3600_000).toISOString(),
    },
    {
      id: uuid(),
      reportId,
      body: 'Agreed — it overlaps heavily with "Premium Overview". Let\'s consolidate rather than maintain both.',
      authorName: 'Marcus Reyes',
      authorEmail: 'marcus.reyes@contoso.com',
      createdAt: new Date(now - 3 * 3600_000).toISOString(),
    },
  ];
}

export function createMockRayfinClient() {
  const tables: Record<string, Table> = {
    Report: new Table(),
    Connection: new Table(),
    GovernanceAction: new Table(),
    Comment: new Table(),
  };

  // Seed the estate straight into the in-memory tables.
  tables.Report.rows = REPORTS.map((r) => ({
    ...r,
    tags: JSON.stringify(r.tags),
    columns: JSON.stringify(r.columns),
    measures: JSON.stringify(r.measures),
    createdDate: new Date(r.createdDate),
    lastAccessed: new Date(r.lastAccessed),
    trend: JSON.stringify(r.trend),
  }));
  tables.Connection.rows = CONNECTIONS.map((c) => ({
    ...c,
    createdDate: new Date(c.createdDate),
    datasets: JSON.stringify(c.datasets),
  }));

  // Seed a lively discussion on the first couple of reports so the thread
  // isn't empty on first open.
  const first = REPORTS[0]?.id;
  const second = REPORTS[3]?.id;
  if (first) tables.Comment.rows.push(...(seedComments(first) as unknown as Row[]));
  if (second)
    tables.Comment.rows.push({
      id: uuid(),
      reportId: second,
      body: 'Keep this one — Exec reviews it in the Monday standup.',
      authorName: 'Dana Whitfield',
      authorEmail: 'dana.whitfield@contoso.com',
      createdAt: new Date(Date.now() - 90 * 60_000).toISOString(),
    });

  const auth = {
    async signIn() {
      return { isAuthenticated: true, user: MOCK_USER };
    },
    async signUp() {
      return { isAuthenticated: true, user: MOCK_USER };
    },
    async signOut() {
      /* no-op */
    },
    getSession() {
      return { isAuthenticated: true, user: MOCK_USER };
    },
  };

  // Shape-compatible with the subset of RayfinClient the app calls.
  return { data: tables, auth } as unknown as import('@microsoft/rayfin-client').RayfinClient<
    import('../../rayfin/data/schema').AppSchema
  >;
}
