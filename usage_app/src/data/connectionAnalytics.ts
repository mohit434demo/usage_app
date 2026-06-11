import { classify, daysSince } from './analytics';
import {
  type Connection,
  type ConnectionStatus,
  type ConnectionSummary,
  type ConnectionUsage,
  type RemovalLevel,
  type Report,
  type UsagePoint,
} from './types';

/** Build a map of dataset name → reports that use it. */
function reportsByDataset(reports: Report[]): Map<string, Report[]> {
  const map = new Map<string, Report[]>();
  for (const r of reports) {
    const list = map.get(r.dataset) ?? [];
    list.push(r);
    map.set(r.dataset, list);
  }
  return map;
}

/** Reports flowing through a connection = reports whose dataset is bound to it. */
function connectionReports(
  connection: Connection,
  byDataset: Map<string, Report[]>
): Report[] {
  const out: Report[] = [];
  for (const ds of connection.datasets) {
    out.push(...(byDataset.get(ds) ?? []));
  }
  return out;
}

/** Sum weekly usage across reports, aligning trend points by week index. */
function aggregateTrend(reports: Report[]): UsagePoint[] {
  if (reports.length === 0) return [];
  const weeks = reports[0].trend.length;
  const points: UsagePoint[] = [];
  for (let w = 0; w < weeks; w++) {
    let views = 0;
    for (const r of reports) views += r.trend[w]?.views ?? 0;
    points.push({ date: reports[0].trend[w].date, views });
  }
  return points;
}

function removalRecommendation(
  connection: Connection,
  reports: Report[],
  activeReports: number,
  views90: number,
  lastUsed: string | null,
  thresholdDays: number
): { level: RemovalLevel; reason: string } {
  if (connection.datasets.length === 0) {
    return {
      level: 'Remove',
      reason: 'Orphaned — not bound to any semantic model in the workspace.',
    };
  }
  if (reports.length === 0) {
    return {
      level: 'Remove',
      reason: 'Bound models exist but no reports consume them.',
    };
  }
  if (views90 === 0 || activeReports === 0) {
    return {
      level: 'Remove',
      reason: 'Only feeds inactive reports — no views in the last 90 days.',
    };
  }
  if (lastUsed && daysSince(lastUsed) > thresholdDays) {
    return {
      level: 'Review',
      reason: `Last used ${daysSince(lastUsed)} days ago — past the ${thresholdDays}-day threshold.`,
    };
  }
  if (activeReports <= 1 && views90 < 60) {
    return {
      level: 'Review',
      reason: 'Lightly used — backs a single low-traffic report.',
    };
  }
  return { level: 'Keep', reason: 'Actively used by current reports.' };
}

function connectionStatus(
  reports: Report[],
  views90: number,
  lastUsed: string | null,
  thresholdDays: number
): ConnectionStatus {
  if (reports.length === 0 || views90 === 0) return 'Unused';
  if (lastUsed && daysSince(lastUsed) > thresholdDays) return 'Unused';
  if (views90 < 120) return 'Low Usage';
  return 'Active';
}

/** Compute the full usage profile for one connection. */
export function connectionUsage(
  connection: Connection,
  reports: Report[],
  thresholdDays: number
): ConnectionUsage {
  const byDataset = reportsByDataset(reports);
  const flowing = connectionReports(connection, byDataset);

  let activeReports = 0;
  let inactiveReports = 0;
  let totalViews90 = 0;
  let views30 = 0;
  let lastUsed: string | null = null;
  let lastUsedBy: string | null = null;
  let lastUsedReport: string | null = null;
  const consumers = new Set<string>();

  for (const r of flowing) {
    totalViews90 += r.views90;
    views30 += r.views30;
    consumers.add(r.owner);
    if (classify(r, thresholdDays) === 'Inactive') inactiveReports++;
    else activeReports++;
    if (!lastUsed || r.lastAccessed > lastUsed) {
      lastUsed = r.lastAccessed;
      lastUsedBy = r.owner;
      lastUsedReport = r.name;
    }
  }

  return {
    connection,
    datasets: connection.datasets,
    reportCount: flowing.length,
    activeReports,
    inactiveReports,
    totalViews90,
    views30,
    lastUsed,
    lastUsedBy,
    lastUsedReport,
    consumers: [...consumers].sort(),
    status: connectionStatus(flowing, totalViews90, lastUsed, thresholdDays),
    trend: aggregateTrend(flowing),
    removal: removalRecommendation(
      connection,
      flowing,
      activeReports,
      totalViews90,
      lastUsed,
      thresholdDays
    ),
  };
}

/** Usage profiles for every connection, ranked by total views (desc). */
export function allConnectionUsage(
  connections: Connection[],
  reports: Report[],
  thresholdDays: number
): ConnectionUsage[] {
  return connections
    .map((c) => connectionUsage(c, reports, thresholdDays))
    .sort((a, b) => b.totalViews90 - a.totalViews90);
}

export function connectionSummary(
  usages: ConnectionUsage[]
): ConnectionSummary {
  let active = 0;
  let lowUsage = 0;
  let unused = 0;
  let orphaned = 0;
  let reviewable = 0;
  let removable = 0;
  for (const u of usages) {
    if (u.status === 'Active') active++;
    else if (u.status === 'Low Usage') lowUsage++;
    else unused++;
    if (u.connection.datasets.length === 0) orphaned++;
    if (u.removal.level === 'Review') reviewable++;
    if (u.removal.level === 'Remove') removable++;
  }
  return {
    total: usages.length,
    active,
    lowUsage,
    unused,
    orphaned,
    reviewable,
    removable,
  };
}

export function connectionStatusColor(status: ConnectionStatus): string {
  switch (status) {
    case 'Active':
      return 'emerald';
    case 'Low Usage':
      return 'amber';
    case 'Unused':
      return 'rose';
  }
}

export function removalColor(level: RemovalLevel): string {
  switch (level) {
    case 'Keep':
      return 'emerald';
    case 'Review':
      return 'amber';
    case 'Remove':
      return 'rose';
  }
}
