import {
  type DuplicationPair,
  type EstateSummary,
  type Report,
  type ReportStatus,
  type TrendDirection,
} from './types';

/** Default inactivity threshold (days) — configurable in the UI. */
export const DEFAULT_INACTIVITY_DAYS = 90;

export function daysSince(iso: string, today = new Date('2026-06-10')): number {
  const then = new Date(iso);
  return Math.round((today.getTime() - then.getTime()) / 86_400_000);
}

/**
 * Classify a report's activity. A report is Inactive when it hasn't been
 * opened within the configurable threshold, Low Usage when it's lightly used,
 * otherwise Active. The same definition is used on every screen.
 */
export function classify(
  report: Report,
  thresholdDays = DEFAULT_INACTIVITY_DAYS
): ReportStatus {
  const idle = daysSince(report.lastAccessed);
  if (idle > thresholdDays || report.views90 === 0) return 'Inactive';
  if (report.views90 < 60 || idle > thresholdDays / 2) return 'Low Usage';
  return 'Active';
}

export function trendDirection(report: Report): TrendDirection {
  const t = report.trend;
  if (t.length < 4) return 'flat';
  const firstHalf = t.slice(0, t.length / 2).reduce((s, p) => s + p.views, 0);
  const secondHalf = t.slice(t.length / 2).reduce((s, p) => s + p.views, 0);
  if (firstHalf === 0 && secondHalf === 0) return 'flat';
  const change = (secondHalf - firstHalf) / Math.max(1, firstHalf);
  if (change > 0.15) return 'up';
  if (change < -0.15) return 'down';
  return 'flat';
}

function fingerprint(report: Report): Set<string> {
  return new Set([
    ...report.columns.map((c) => `c:${c}`),
    ...report.measures.map((m) => `m:${m}`),
  ]);
}

/** Jaccard similarity over the union of columns + measures. */
export function similarity(a: Report, b: Report): number {
  const fa = fingerprint(a);
  const fb = fingerprint(b);
  let inter = 0;
  for (const x of fa) if (fb.has(x)) inter++;
  const union = fa.size + fb.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function sharedFields(a: Report, b: Report) {
  const sharedColumns = a.columns.filter((c) => b.columns.includes(c));
  const sharedMeasures = a.measures.filter((m) => b.measures.includes(m));
  return { sharedColumns, sharedMeasures };
}

/** All report pairs above a similarity threshold, ranked descending. */
export function duplicationPairs(
  reports: Report[],
  minSimilarity = 0.5
): DuplicationPair[] {
  const pairs: DuplicationPair[] = [];
  for (let i = 0; i < reports.length; i++) {
    for (let j = i + 1; j < reports.length; j++) {
      const a = reports[i];
      const b = reports[j];
      const sim = similarity(a, b);
      if (sim >= minSimilarity) {
        const { sharedColumns, sharedMeasures } = sharedFields(a, b);
        pairs.push({ a, b, similarity: sim, sharedColumns, sharedMeasures });
      }
    }
  }
  return pairs.sort((x, y) => y.similarity - x.similarity);
}

/** The closest existing report to a given one (excluding itself). */
export function closestMatch(
  report: Report,
  reports: Report[]
): { match: Report; similarity: number } | null {
  let best: Report | null = null;
  let bestSim = 0;
  for (const other of reports) {
    if (other.id === report.id) continue;
    const sim = similarity(report, other);
    if (sim > bestSim) {
      bestSim = sim;
      best = other;
    }
  }
  return best ? { match: best, similarity: bestSim } : null;
}

/** Count of reports that participate in at least one high-overlap pair. */
export function redundantReportCount(
  reports: Report[],
  minSimilarity = 0.6
): number {
  const ids = new Set<string>();
  for (const p of duplicationPairs(reports, minSimilarity)) {
    ids.add(p.a.id);
    ids.add(p.b.id);
  }
  return ids.size;
}

export function estateSummary(
  reports: Report[],
  thresholdDays: number,
  flaggedCount: number
): EstateSummary {
  let active = 0;
  let lowUsage = 0;
  let inactive = 0;
  let trendingUp = 0;
  let totalViews90 = 0;
  for (const r of reports) {
    const status = classify(r, thresholdDays);
    if (status === 'Active') active++;
    else if (status === 'Low Usage') lowUsage++;
    else inactive++;
    if (trendDirection(r) === 'up') trendingUp++;
    totalViews90 += r.views90;
  }
  const total = reports.length;
  const redundant = redundantReportCount(reports);
  return {
    total,
    active,
    lowUsage,
    inactive,
    pctInactive: total ? (inactive / total) * 100 : 0,
    duplicationRatio: total ? (redundant / total) * 100 : 0,
    trendingUp,
    flaggedForReview: flaggedCount,
    totalViews90,
  };
}

export interface RequestMatch {
  report: Report;
  similarity: number;
  /** Requested fields already covered by this report. */
  covered: string[];
  /** Requested fields still missing — the delta to build. */
  missing: string[];
}

/**
 * Match a free-form list of requested fields/metrics against the estate and
 * rank existing reports as reuse candidates.
 */
export function matchRequest(
  requestedFields: string[],
  reports: Report[]
): RequestMatch[] {
  const norm = (s: string) => s.trim().toLowerCase();
  const requested = requestedFields.map(norm).filter(Boolean);
  if (requested.length === 0) return [];

  const matches: RequestMatch[] = reports.map((report) => {
    const available = new Set(
      [...report.columns, ...report.measures].map(norm)
    );
    const covered: string[] = [];
    const missing: string[] = [];
    for (let i = 0; i < requested.length; i++) {
      const field = requestedFields[i].trim();
      const present = [...available].some(
        (a) => a.includes(requested[i]) || requested[i].includes(a)
      );
      if (present) covered.push(field);
      else missing.push(field);
    }
    return {
      report,
      similarity: requested.length ? covered.length / requested.length : 0,
      covered,
      missing,
    };
  });

  return matches
    .filter((m) => m.covered.length > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 6);
}

export function statusColor(status: ReportStatus): string {
  switch (status) {
    case 'Active':
      return 'emerald';
    case 'Low Usage':
      return 'amber';
    case 'Inactive':
      return 'rose';
  }
}
