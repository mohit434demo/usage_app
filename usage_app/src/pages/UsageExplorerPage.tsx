import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { ReportTable } from '@/components/ReportTable';
import { HBarChart } from '@/components/ui/charts';
import { KPICard } from '@/components/ui/KPICard';
import { Card, SearchInput, SectionHeading } from '@/components/ui/primitives';
import { classify } from '@/data/analytics';
import { type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

export function UsageExplorerPage() {
  const { filteredReports, inactivityDays, timeWindow } = useAppState();
  const [search, setSearch] = useState('');
  const [workspaceFilter, setWorkspaceFilter] = useState<string>('All');
  const [active, setActive] = useState<Report | null>(null);

  // Workspaces present under the current department/time filter, alphabetical.
  const workspaces = useMemo(
    () =>
      [...new Set(filteredReports.map((r) => r.workspace))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [filteredReports]
  );
  // Guard against a stale selection when the department filter changes.
  const activeWorkspace = workspaces.includes(workspaceFilter) ? workspaceFilter : 'All';

  // KPIs and the report table scope to the selected workspace…
  const scopedReports = useMemo(
    () =>
      activeWorkspace === 'All'
        ? filteredReports
        : filteredReports.filter((r) => r.workspace === activeWorkspace),
    [filteredReports, activeWorkspace]
  );

  // …but the ranking always compares ALL workspaces so the pick stays in context.
  const workspaceUsage = useMemo(() => {
    const buckets = new Map<string, number>();
    for (const r of filteredReports) {
      const v = timeWindow === 30 ? r.views30 : timeWindow === 60 ? r.views60 : r.views90;
      buckets.set(r.workspace, (buckets.get(r.workspace) ?? 0) + v);
    }
    const entries = [...buckets.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
    const total = entries.reduce((s, e) => s + e.value, 0);
    return { entries, total };
  }, [filteredReports, timeWindow]);

  const barData = useMemo(
    () =>
      workspaceUsage.entries.map((e) => ({
        label: e.label,
        value: e.value,
        color:
          activeWorkspace === 'All' || e.label === activeWorkspace ? '#2563eb' : '#cbd5e1',
      })),
    [workspaceUsage, activeWorkspace]
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? scopedReports.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.owner.toLowerCase().includes(q) ||
            r.dataset.toLowerCase().includes(q)
        )
      : scopedReports;
  }, [scopedReports, search]);

  const counts = useMemo(() => {
    let activeC = 0;
    let inactiveC = 0;
    for (const r of scopedReports) {
      if (classify(r, inactivityDays) === 'Inactive') inactiveC++;
      else activeC++;
    }
    return { activeC, inactiveC };
  }, [scopedReports, inactivityDays]);

  const totalViews = useMemo(
    () =>
      scopedReports.reduce(
        (s, r) =>
          s + (timeWindow === 30 ? r.views30 : timeWindow === 60 ? r.views60 : r.views90),
        0
      ),
    [scopedReports, timeWindow]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Usage Explorer</h1>
          <p className="mt-1 text-sm text-gray-500">
            Understand how reports are used — drill into any row for access history.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-500">
          <span className="whitespace-nowrap">Workspace</span>
          <select
            value={activeWorkspace}
            onChange={(e) => setWorkspaceFilter(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white py-1.5 pl-3 pr-8 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
            title="Filter this page by workspace"
          >
            <option value="All">All workspaces</option>
            {workspaces.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KPICard label={`Total Views (${timeWindow}d)`} value={totalViews.toLocaleString()} tone="blue" />
        <KPICard label="Reports Shown" value={rows.length.toLocaleString()} tone="gray" />
        <KPICard label="Active" value={counts.activeC.toLocaleString()} tone="emerald" />
        <KPICard label="Inactive" value={counts.inactiveC.toLocaleString()} tone="rose" />
      </div>

      <Card className="p-5">
        <SectionHeading
          title="Usage by workspace"
          subtitle={
            activeWorkspace === 'All'
              ? `Total ${timeWindow}-day views per workspace — ranked to show where usage concentrates`
              : `Total ${timeWindow}-day views per workspace — “${activeWorkspace}” highlighted for context`
          }
        />
        {workspaceUsage.total > 0 ? (
          <HBarChart
            data={barData}
            height={Math.max(160, barData.length * 32)}
            valueFormatter={(v) =>
              `${v.toLocaleString()} · ${Math.round((v / workspaceUsage.total) * 100)}%`
            }
          />
        ) : (
          <p className="py-10 text-center text-sm text-gray-400">
            No recorded views in the selected {timeWindow}-day window yet.
          </p>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-4 border-b border-gray-100 p-4">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Report-level usage</h3>
            <p className="text-xs text-gray-400">
              Views, access frequency, and active vs. inactive status
            </p>
          </div>
          <div className="w-72">
            <SearchInput value={search} onChange={setSearch} placeholder="Search reports, owners, datasets…" />
          </div>
        </div>
        <ReportTable reports={rows} onRowClick={setActive} />
      </Card>

      <ReportDetailDrawer report={active} onClose={() => setActive(null)} />
    </div>
  );
}
