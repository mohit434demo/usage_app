import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { ReportTable } from '@/components/ReportTable';
import { LineChart } from '@/components/ui/charts';
import { KPICard } from '@/components/ui/KPICard';
import { Card, SearchInput, SectionHeading } from '@/components/ui/primitives';
import { classify } from '@/data/analytics';
import { type Report, type UsagePoint } from '@/data/types';
import { useAppState } from '@/state/AppState';

export function UsageExplorerPage() {
  const { filteredReports, inactivityDays, timeWindow } = useAppState();
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<Report | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? filteredReports.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.owner.toLowerCase().includes(q) ||
            r.dataset.toLowerCase().includes(q)
        )
      : filteredReports;
  }, [filteredReports, search]);

  const aggregateTrend = useMemo<UsagePoint[]>(() => {
    const buckets = new Map<string, number>();
    for (const r of filteredReports) {
      for (const p of r.trend) {
        buckets.set(p.date, (buckets.get(p.date) ?? 0) + p.views);
      }
    }
    return [...buckets.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, views]) => ({ date, views }));
  }, [filteredReports]);

  const counts = useMemo(() => {
    let activeC = 0;
    let inactiveC = 0;
    for (const r of filteredReports) {
      if (classify(r, inactivityDays) === 'Inactive') inactiveC++;
      else activeC++;
    }
    return { activeC, inactiveC };
  }, [filteredReports, inactivityDays]);

  const totalViews = useMemo(
    () =>
      filteredReports.reduce(
        (s, r) =>
          s + (timeWindow === 30 ? r.views30 : timeWindow === 60 ? r.views60 : r.views90),
        0
      ),
    [filteredReports, timeWindow]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Usage Explorer</h1>
        <p className="mt-1 text-sm text-gray-500">
          Understand how reports are used — drill into any row for access history.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KPICard label={`Total Views (${timeWindow}d)`} value={totalViews.toLocaleString()} tone="blue" />
        <KPICard label="Reports Shown" value={rows.length.toLocaleString()} tone="gray" />
        <KPICard label="Active" value={counts.activeC.toLocaleString()} tone="emerald" />
        <KPICard label="Inactive" value={counts.inactiveC.toLocaleString()} tone="rose" />
      </div>

      <Card className="p-5">
        <SectionHeading
          title="Workspace usage over time"
          subtitle="Total weekly views across the current filter"
        />
        <LineChart series={aggregateTrend} height={240} />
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
