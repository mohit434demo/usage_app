import {
  type AccessGrant,
  type AccessLevel,
  type AccessRisk,
  type Principal,
  type Report,
} from './types';

// ---------------------------------------------------------------------------
// Access analysis — turns raw principals + grants into the effective-access
// views the Access matrix renders, and flags over-share / orphan risk.
// ---------------------------------------------------------------------------

export interface PrincipalAccess {
  principal: Principal;
  /** Workspaces where the principal has a workspace-level role. */
  workspaceRoles: { workspace: string; level: AccessLevel; roleName: string }[];
  /** Individual reports shared directly to the principal (item-only or extra). */
  itemGrants: {
    workspace: string;
    reportId: string;
    reportName: string;
    level: AccessLevel;
    /** True when the principal has NO workspace role in this workspace. */
    itemOnly: boolean;
  }[];
  /** Distinct workspaces the principal can reach at any level. */
  workspaceCount: number;
  /** Distinct reports the principal can reach (workspace + item grants). */
  reportReach: number;
  risks: AccessRisk[];
}

export interface ObjectAccess {
  /** '' for a workspace-level object, otherwise the report id. */
  reportId: string;
  reportName: string;
  workspace: string;
  principals: {
    principal: Principal;
    level: AccessLevel;
    source: AccessGrant['source'];
    itemOnly: boolean;
  }[];
}

export interface AccessSummary {
  principals: number;
  externalGuests: number;
  servicePrincipals: number;
  itemOnlyShares: number;
  workspaceAdmins: number;
}

export interface AccessAnalysis {
  byPrincipal: PrincipalAccess[];
  byWorkspace: ObjectAccess[];
  summary: AccessSummary;
  risky: PrincipalAccess[];
}

const RISK_LABELS: Record<AccessRisk, string> = {
  externalGuest: 'External guest',
  servicePrincipal: 'Service principal',
  itemOnlyShare: 'Item-only share',
  broadOwner: 'Broad owner',
};

export function riskLabel(risk: AccessRisk): string {
  return RISK_LABELS[risk];
}

/**
 * Compute the full access analysis from principals, grants, and reports.
 */
export function analyzeAccess(
  principals: Principal[],
  grants: AccessGrant[],
  reports: Report[]
): AccessAnalysis {
  const principalById = new Map(principals.map((p) => [p.principalId, p]));
  const reportById = new Map(reports.map((r) => [r.id, r]));

  // Set of "principal has a workspace-level role in workspace".
  const wsRoleKey = (ref: string, ws: string) => `${ref}\u0000${ws}`;
  const hasWorkspaceRole = new Set<string>();
  for (const g of grants) {
    if (g.reportId === '') hasWorkspaceRole.add(wsRoleKey(g.principalRef, g.workspace));
  }

  // Reports per workspace (for reach counting).
  const reportsPerWorkspace = new Map<string, number>();
  for (const r of reports) {
    reportsPerWorkspace.set(
      r.workspace,
      (reportsPerWorkspace.get(r.workspace) ?? 0) + 1
    );
  }

  const accById = new Map<string, PrincipalAccess>();
  const ensure = (ref: string): PrincipalAccess | null => {
    const principal = principalById.get(ref);
    if (!principal) return null;
    let acc = accById.get(ref);
    if (!acc) {
      acc = {
        principal,
        workspaceRoles: [],
        itemGrants: [],
        workspaceCount: 0,
        reportReach: 0,
        risks: [],
      };
      accById.set(ref, acc);
    }
    return acc;
  };

  const objByKey = new Map<string, ObjectAccess>();
  const ensureObject = (workspace: string): ObjectAccess => {
    let o = objByKey.get(workspace);
    if (!o) {
      o = { reportId: '', reportName: '', workspace, principals: [] };
      objByKey.set(workspace, o);
    }
    return o;
  };

  for (const g of grants) {
    const acc = ensure(g.principalRef);
    if (!acc) continue;

    if (g.reportId === '') {
      acc.workspaceRoles.push({
        workspace: g.workspace,
        level: g.accessLevel,
        roleName: g.roleName || '—',
      });
      ensureObject(g.workspace).principals.push({
        principal: acc.principal,
        level: g.accessLevel,
        source: g.source,
        itemOnly: false,
      });
    } else {
      const itemOnly = !hasWorkspaceRole.has(
        wsRoleKey(g.principalRef, g.workspace)
      );
      acc.itemGrants.push({
        workspace: g.workspace,
        reportId: g.reportId,
        reportName: reportById.get(g.reportId)?.name ?? g.reportId,
        level: g.accessLevel,
        itemOnly,
      });
    }
  }

  // Finalise each principal: reach, risks.
  for (const acc of accById.values()) {
    const workspaces = new Set<string>();
    let reach = 0;
    for (const wr of acc.workspaceRoles) {
      workspaces.add(wr.workspace);
      reach += reportsPerWorkspace.get(wr.workspace) ?? 0;
    }
    for (const ig of acc.itemGrants) {
      workspaces.add(ig.workspace);
      if (ig.itemOnly) reach += 1; // item-only reports aren't in a ws role
    }
    acc.workspaceCount = workspaces.size;
    acc.reportReach = reach;

    const risks: AccessRisk[] = [];
    if (acc.principal.kind === 'guest' || acc.principal.external)
      risks.push('externalGuest');
    if (acc.principal.kind === 'servicePrincipal') risks.push('servicePrincipal');
    if (acc.itemGrants.some((g) => g.itemOnly)) risks.push('itemOnlyShare');
    if (
      acc.workspaceRoles.filter((r) => r.level === 'owner').length >= 3
    )
      risks.push('broadOwner');
    acc.risks = risks;
  }

  const byPrincipal = [...accById.values()].sort(
    (a, b) => b.reportReach - a.reportReach
  );

  // Object view: attach item-only shares to their workspace bucket too, so a
  // workspace shows both members and item-only guests.
  for (const g of grants) {
    if (g.reportId === '') continue;
    const principal = principalById.get(g.principalRef);
    if (!principal) continue;
    const itemOnly = !hasWorkspaceRole.has(
      wsRoleKey(g.principalRef, g.workspace)
    );
    if (!itemOnly) continue;
    ensureObject(g.workspace).principals.push({
      principal,
      level: g.accessLevel,
      source: g.source,
      itemOnly: true,
    });
  }

  const byWorkspace = [...objByKey.values()].sort((a, b) =>
    a.workspace.localeCompare(b.workspace)
  );

  const summary: AccessSummary = {
    principals: byPrincipal.length,
    externalGuests: byPrincipal.filter((p) =>
      p.risks.includes('externalGuest')
    ).length,
    servicePrincipals: byPrincipal.filter((p) =>
      p.risks.includes('servicePrincipal')
    ).length,
    itemOnlyShares: byPrincipal.reduce(
      (n, p) => n + p.itemGrants.filter((g) => g.itemOnly).length,
      0
    ),
    workspaceAdmins: byPrincipal.filter((p) =>
      p.workspaceRoles.some((r) => r.level === 'owner')
    ).length,
  };

  const risky = byPrincipal
    .filter((p) => p.risks.length > 0)
    .sort((a, b) => b.risks.length - a.risks.length);

  return { byPrincipal, byWorkspace, summary, risky };
}
