import { useMemo } from 'react';

import { useNav } from '@/components/layout/NavContext';
import { DonutChart, HBarChart } from '@/components/ui/charts';
import { KPICard } from '@/components/ui/KPICard';
import { Button, Card, SectionHeading } from '@/components/ui/primitives';
import { estateSummary } from '@/data/analytics';
import { WORKSPACE_NAME } from '@/data/types';
import { useAppState } from '@/state/AppState';

export function OverviewPage() {
  const { filteredReports, inactivityDays, flagged, timeWindow } = useAppState();
  const { go } = useNav();

  const summary = useMemo(
    () =>
      estateSummary(
        filteredReports,
        inactivityDays,
        filteredReports.filter((r) => flagged.has(r.id)).length
      ),
    [filteredReports, inactivityDays, flagged]
  );

  const viewsFor = (r: (typeof filteredReports)[number]) =>
    timeWindow === 30 ? r.views30 : timeWindow === 60 ? r.views60 : r.views90;

  const mostUsed = useMemo(
    () =>
      [...filteredReports]
        .sort((a, b) => viewsFor(b) - viewsFor(a))
        .slice(0, 6)
        .map((r) => ({ label: r.name, value: viewsFor(r) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredReports, timeWindow]
  );

  const leastUsed = useMemo(
    () =>
      [...filteredReports]
        .filter((r) => viewsFor(r) > 0)
        .sort((a, b) => viewsFor(a) - viewsFor(b))
        .slice(0, 6)
        .map((r) => ({ label: r.name, value: viewsFor(r), color: '#f59e0b' })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredReports, timeWindow]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Estate Overview</h1>
        <p className="mt-1 text-sm text-gray-500">
          Health snapshot across the {WORKSPACE_NAME} tenant · all workspaces ·{' '}
          {timeWindow}-day window
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <KPICard
          label="Total Reports"
          value={summary.total.toLocaleString()}
          sub={`In ${WORKSPACE_NAME}`}
          tone="blue"
        />
        <KPICard
          label="Active"
          value={summary.active.toLocaleString()}
          sub={`${Math.round((summary.active / summary.total) * 100)}% of estate`}
          tone="emerald"
        />
        <KPICard
          label="% Inactive"
          value={`${summary.pctInactive.toFixed(0)}%`}
          sub={`${summary.inactive} reports`}
          tone="rose"
        />
        <KPICard
          label="Duplication Ratio"
          value={`${summary.duplicationRatio.toFixed(0)}%`}
          sub="High-overlap reports"
          tone="violet"
        />
        <KPICard
          label="Trending Up"
          value={summary.trendingUp.toLocaleString()}
          sub="Rising usage"
          tone="emerald"
        />
        <KPICard
          label="Flagged for Review"
          value={summary.flaggedForReview.toLocaleString()}
          sub="Pending governance"
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <SectionHeading
            title="Estate health"
            subtitle="Active / Low Usage / Inactive"
          />
          <DonutChart
            data={[
              { label: 'Active', value: summary.active, color: '#10b981' },
              { label: 'Low Usage', value: summary.lowUsage, color: '#f59e0b' },
              { label: 'Inactive', value: summary.inactive, color: '#ef4444' },
            ]}
          />
          <div className="mt-5 flex gap-2">
            <Button variant="primary" size="sm" onClick={() => go('inactive')}>
              Clean up inactive
            </Button>
            <Button variant="secondary" size="sm" onClick={() => go('catalog')}>
              Browse catalog
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <SectionHeading title="Most-used reports" subtitle={`Top views · ${timeWindow}d`} />
          <HBarChart data={mostUsed} height={200} />
        </Card>

        <Card className="p-5">
          <SectionHeading title="Least-used reports" subtitle="Lowest non-zero views" />
          <HBarChart data={leastUsed} height={200} />
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeading
          title="Where to focus"
          subtitle="Jump straight into cleanup and discovery"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ShortcutTile
            tone="rose"
            title={`${summary.inactive} inactive reports`}
            body="Classified by your inactivity threshold — review, flag, or retire in bulk."
            action="Open Inactive Reports"
            onClick={() => go('inactive')}
          />
          <ShortcutTile
            tone="violet"
            title={`${summary.duplicationRatio.toFixed(0)}% duplication`}
            body="Reports that overlap heavily on columns and measures. Consolidate to reduce clutter."
            action="Open Duplication Insights"
            onClick={() => go('duplication')}
          />
          <ShortcutTile
            tone="blue"
            title="Reuse before you rebuild"
            body="Describe a new reporting request and match it to an existing base report."
            action="Open Request Assistant"
            onClick={() => go('request')}
          />
        </div>
      </Card>
    </div>
  );
}

function ShortcutTile({
  tone,
  title,
  body,
  action,
  onClick,
}: {
  tone: 'rose' | 'violet' | 'blue';
  title: string;
  body: string;
  action: string;
  onClick: () => void;
}) {
  const tones = {
    rose: 'border-rose-100 bg-rose-50',
    violet: 'border-violet-100 bg-violet-50',
    blue: 'border-blue-100 bg-blue-50',
  };
  return (
    <div className={`flex flex-col rounded-xl border p-4 ${tones[tone]}`}>
      <p className="text-sm font-semibold text-gray-900">{title}</p>
      <p className="mt-1 flex-1 text-xs text-gray-600">{body}</p>
      <button
        onClick={onClick}
        className="mt-3 text-left text-xs font-medium text-blue-700 hover:underline"
      >
        {action} →
      </button>
    </div>
  );
}
