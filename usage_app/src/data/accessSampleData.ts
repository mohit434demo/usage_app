import {
  type AccessGrant,
  type AccessLevel,
  type AccessSource,
  type Principal,
  type PrincipalKind,
  WORKSPACES,
} from './types';

import { REPORTS } from './sampleData';

// ---------------------------------------------------------------------------
// Deterministic access estate: principals + effective grants over the sample
// reports. Mirrors the shape produced by the tenant scanner (workspace roles,
// direct item shares, groups, service principals, external guests) so the
// Access matrix and its risk analysis have realistic input in offline preview.
// ---------------------------------------------------------------------------
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260731);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${String(++seq).padStart(4, '0')}`;

const INTERNAL_USERS = [
  'Dana Whitfield',
  'Marcus Reyes',
  'Priya Anand',
  'Owen Delacroix',
  'Sofia Nkema',
  'Liam Ferraro',
  'Grace Okafor',
  'Noah Berman',
  'Aria Castellanos',
  'Ethan Vasquez',
  'Hannah Weiss',
  'Diego Marchetti',
];

const GROUPS = [
  'Finance Analysts',
  'Sales Ops',
  'BI Guild',
  'Executive Staff',
  'Data Platform',
];

const SERVICE_PRINCIPALS = [
  'sp-refresh-orchestrator',
  'sp-embed-portal',
  'sp-lineage-scanner',
];

const EXTERNAL_GUESTS = [
  { name: 'Rachel Adler (Deloitte)', email: 'rachel.adler@deloitte.com' },
  { name: 'Tom Nguyen (KPMG)', email: 'tom.nguyen@kpmg.com' },
  { name: 'Elena Fischer (Contractor)', email: 'elena.fischer@outlook.com' },
];

const ROLE_TO_LEVEL: Record<string, AccessLevel> = {
  Admin: 'owner',
  Member: 'edit',
  Contributor: 'edit',
  Viewer: 'view',
};

function emailFor(name: string): string {
  const handle = name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .trim()
    .replace(/[^a-z]+/g, '.')
    .replace(/^\.|\.$/g, '');
  return `${handle}@contoso.com`;
}

function makePrincipal(
  displayName: string,
  kind: PrincipalKind,
  email: string,
  external: boolean
): Principal {
  return {
    id: nextId('PRIN'),
    principalId: nextId('pid'),
    displayName,
    kind,
    email,
    external,
  };
}

interface AccessEstate {
  principals: Principal[];
  grants: AccessGrant[];
}

/** Build the deterministic access estate for the sample reports. */
export function buildAccessEstate(): AccessEstate {
  seq = 0;
  const principals: Principal[] = [];
  const grants: AccessGrant[] = [];

  const users = INTERNAL_USERS.map((n) =>
    makePrincipal(n, 'user', emailFor(n), false)
  );
  const groups = GROUPS.map((n) =>
    makePrincipal(n, 'group', emailFor(n), false)
  );
  const sps = SERVICE_PRINCIPALS.map((n) =>
    makePrincipal(n, 'servicePrincipal', `${n}@contoso.onmicrosoft.com`, false)
  );
  const guests = EXTERNAL_GUESTS.map((g) =>
    makePrincipal(g.name, 'guest', g.email, true)
  );
  principals.push(...users, ...groups, ...sps, ...guests);

  const grant = (
    workspace: string,
    reportId: string,
    principalRef: string,
    accessLevel: AccessLevel,
    source: AccessSource,
    roleName = ''
  ) =>
    grants.push({
      id: nextId('GRANT'),
      workspace,
      reportId,
      principalRef,
      accessLevel,
      source,
      roleName,
    });

  const reportsByWorkspace = new Map<string, string[]>();
  for (const r of REPORTS) {
    const list = reportsByWorkspace.get(r.workspace) ?? [];
    list.push(r.id);
    reportsByWorkspace.set(r.workspace, list);
  }

  // 1. Workspace-level roles: each workspace gets an admin, some members, a
  //    couple of viewers, and usually one group.
  for (const workspace of WORKSPACES) {
    const admin = pick(users);
    grant(workspace, '', admin.principalId, 'owner', 'workspaceRole', 'Admin');

    const memberCount = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < memberCount; i++) {
      const u = pick(users);
      const role = chance(0.5) ? 'Member' : 'Contributor';
      grant(
        workspace,
        '',
        u.principalId,
        ROLE_TO_LEVEL[role],
        'workspaceRole',
        role
      );
    }

    const viewerCount = 1 + Math.floor(rand() * 2);
    for (let i = 0; i < viewerCount; i++) {
      grant(
        workspace,
        '',
        pick(users).principalId,
        'view',
        'workspaceRole',
        'Viewer'
      );
    }

    if (chance(0.7)) {
      const g = pick(groups);
      grant(workspace, '', g.principalId, 'view', 'group', 'Viewer');
    }
  }

  // 2. Service principals with workspace access (refresh/embed automation).
  for (const sp of sps) {
    const ws = pick([...WORKSPACES]);
    grant(ws, '', sp.principalId, 'edit', 'workspaceRole', 'Member');
  }

  // 3. Item-only direct shares — a principal given ONE report with no
  //    workspace role. These are the over-share / orphan signals.
  //    Guests: external item-only shares (highest risk).
  for (const guest of guests) {
    const ws = pick([...WORKSPACES]);
    const reportIds = reportsByWorkspace.get(ws);
    if (!reportIds || reportIds.length === 0) continue;
    grant(ws, pick(reportIds), guest.principalId, 'view', 'directShare');
  }

  //    A few internal users with item-only shares too (orphaned access).
  const orphanCount = 5;
  for (let i = 0; i < orphanCount; i++) {
    const ws = pick([...WORKSPACES]);
    const reportIds = reportsByWorkspace.get(ws);
    if (!reportIds || reportIds.length === 0) continue;
    const u = pick(users);
    grant(
      ws,
      pick(reportIds),
      u.principalId,
      chance(0.3) ? 'edit' : 'view',
      'directShare'
    );
  }

  // 4. A couple of broad org-link shares on individual reports.
  for (let i = 0; i < 3; i++) {
    const ws = pick([...WORKSPACES]);
    const reportIds = reportsByWorkspace.get(ws);
    if (!reportIds || reportIds.length === 0) continue;
    grant(ws, pick(reportIds), pick(groups).principalId, 'view', 'orgLink');
  }

  return { principals, grants };
}
