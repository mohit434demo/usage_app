import {
  classify,
  closestMatch,
  duplicationPairs,
  matchRequest,
  redundantReportCount,
} from '@/data/analytics';
import { type DuplicationPair, type Report } from '@/data/types';

export interface AskAnswer {
  intent: string;
  summary: string;
  reports?: Report[];
  pairs?: DuplicationPair[];
  groups?: { label: string; value: number }[];
  metrics?: { label: string; value: string }[];
  note?: string;
}

const EXAMPLES = [
  'Show me unused reports in the last 90 days',
  'Which 10 reports can be consolidated into 2?',
  'What are the top 5 redundant dashboards by column overlap?',
  'What can I build on Revenue Overview to add 3 more KPIs?',
  'Which departments have the most inactive reports?',
  'How many dashboards do we have, and how many are duplicates?',
];

export const ASK_EXAMPLES = EXAMPLES;

function numberIn(q: string, fallback: number): number {
  const m = q.match(/\b(\d{1,3})\b/);
  return m ? parseInt(m[1], 10) : fallback;
}

export function answerQuestion(
  question: string,
  reports: Report[],
  inactivityDays: number
): AskAnswer {
  const q = question.toLowerCase();

  // --- Inactive / unused reports ----------------------------------------
  if (/(unused|inactive|nobody|not used|stale|idle|dormant)/.test(q)) {
    const days = /last\s+\d+/.test(q) ? numberIn(q, inactivityDays) : inactivityDays;
    const list = reports
      .filter((r) => classify(r, days) === 'Inactive')
      .sort((a, b) => a.views90 - b.views90);
    return {
      intent: 'Inactive reports',
      summary: `${list.length} reports are inactive using a ${days}-day threshold — they haven't been opened recently and are candidates for cleanup.`,
      reports: list,
      note: 'Switch to the Inactive Reports screen to flag or mark these for deletion.',
    };
  }

  // --- Consolidation ----------------------------------------------------
  if (/(consolidate|consolidat|merge|combine)/.test(q)) {
    const pairs = duplicationPairs(reports, 0.6).slice(0, numberIn(q, 8));
    return {
      intent: 'Consolidation candidates',
      summary: `These report pairs share most of their columns and measures. Consolidating each pair into a single report would shrink the estate.`,
      pairs,
      note: 'Open Duplication Insights to review the full similarity matrix.',
    };
  }

  // --- Top redundant ----------------------------------------------------
  if (/(redundant|overlap|duplicat|similar)/.test(q)) {
    const n = numberIn(q, 5);
    const pairs = duplicationPairs(reports, 0.5).slice(0, n);
    const redundant = redundantReportCount(reports);
    return {
      intent: 'Most redundant reports',
      summary: `Top ${pairs.length} most-overlapping report pairs by shared columns and measures. ${redundant} reports across the workspace participate in at least one high-overlap pair.`,
      pairs,
    };
  }

  // --- Build-on / extend an existing report -----------------------------
  if (/(build on|extend|add .* kpi|add .* metric|build .* on)/.test(q)) {
    // Try to find a referenced report by name.
    const target = reports.find((r) => q.includes(r.name.toLowerCase()));
    if (target) {
      const near = closestMatch(target, reports);
      return {
        intent: 'Extend an existing report',
        summary: `"${target.name}" already exposes ${target.columns.length} columns and ${target.measures.length} measures from ${target.dataset}. You can extend it rather than rebuild.`,
        reports: near ? [target, near.match] : [target],
        note: near
          ? `Closest related report: "${near.match.name}" (${Math.round(
              near.similarity * 100
            )}% overlap) — a good source for additional measures.`
          : undefined,
      };
    }
    return {
      intent: 'Extend an existing report',
      summary:
        'Name the base report you want to extend (e.g. "build on Revenue Overview"), or use the Request Assistant to describe the fields you need.',
      note: 'The Request Assistant matches a free-form field list to reusable base reports.',
    };
  }

  // --- Departments with most inactive -----------------------------------
  if (/(department|team|which.*most).*inactiv|inactiv.*department/.test(q) || /which departments/.test(q)) {
    const byDept = new Map<string, number>();
    for (const r of reports) {
      if (classify(r, inactivityDays) === 'Inactive') {
        byDept.set(r.department, (byDept.get(r.department) ?? 0) + 1);
      }
    }
    const groups = [...byDept.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
    return {
      intent: 'Inactive reports by department',
      summary: 'Departments ranked by number of inactive reports in the workspace.',
      groups,
    };
  }

  // --- Counts -----------------------------------------------------------
  if (/(how many|count|total)/.test(q)) {
    const dashboards = reports.filter((r) => r.type === 'Dashboard').length;
    const redundant = redundantReportCount(reports);
    return {
      intent: 'Estate counts',
      summary: 'Headline counts for the workspace.',
      metrics: [
        { label: 'Total items', value: String(reports.length) },
        { label: 'Dashboards', value: String(dashboards) },
        { label: 'Reports', value: String(reports.length - dashboards) },
        { label: 'Redundant (high overlap)', value: String(redundant) },
      ],
    };
  }

  // --- Fallback: keyword search over the catalog ------------------------
  const terms = q
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !['the', 'and', 'for', 'with', 'show', 'list', 'what', 'which'].includes(t));
  const matched = matchRequest(terms, reports).map((m) => m.report);
  if (matched.length) {
    return {
      intent: 'Search results',
      summary: `Reports matching ${terms.map((t) => `"${t}"`).join(', ')}.`,
      reports: matched,
    };
  }

  return {
    intent: 'No match',
    summary:
      "I couldn't map that to the workspace data. Try one of the example questions below.",
  };
}
