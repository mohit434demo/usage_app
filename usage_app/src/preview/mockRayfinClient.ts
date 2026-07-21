/**
 * In-memory stand-in for the Rayfin client, used ONLY by the offline preview
 * harness (`npm run preview:offline`). It implements the small slice of the
 * client surface the app actually uses — a chainable query builder over an
 * in-memory table per entity, plus a pre-authenticated mock auth session — so
 * the entire app runs with sample data and no Fabric/DAB backend.
 *
 * This file is not imported by the production app; it exists purely so the team
 * can click through the UI (including the new Access matrix) locally.
 */
import { buildAccessEstate } from '@/data/accessSampleData';
import { CONNECTIONS } from '@/data/connections';
import { REPORTS } from '@/data/sampleData';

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

export function createMockRayfinClient() {
  const tables: Record<string, Table> = {
    Report: new Table(),
    Connection: new Table(),
    GovernanceAction: new Table(),
    Principal: new Table(),
    AccessGrant: new Table(),
  };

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

  const { principals, grants } = buildAccessEstate();
  tables.Principal.rows = principals.map((p) => ({ ...p }));
  tables.AccessGrant.rows = grants.map((g) => ({ ...g }));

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

  return { data: tables, auth } as unknown as import('@microsoft/rayfin-client').RayfinClient<
    import('../../rayfin/data/schema').AppSchema
  >;
}
