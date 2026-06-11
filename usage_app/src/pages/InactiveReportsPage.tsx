import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { ReportTable } from '@/components/ReportTable';
import { KPICard } from '@/components/ui/KPICard';
import { Button, Card, SearchInput } from '@/components/ui/primitives';
import { classify } from '@/data/analytics';
import { type Report, type ReportStatus } from '@/data/types';
import { useAppState } from '@/state/AppState';

const FILTERS: (ReportStatus | 'All')[] = ['All', 'Inactive', 'Low Usage', 'Active'];

export function InactiveReportsPage() {
  const {
    filteredReports,
    inactivityDays,
    setInactivityDays,
    setGovernance,
    flagged,
    markedForDeletion,
  } = useAppState();

  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'All'>('Inactive');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<Report | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredReports.filter((r) => {
      const status = classify(r, inactivityDays);
      if (statusFilter !== 'All' && status !== statusFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.owner.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [filteredReports, inactivityDays, statusFilter, search]);

  const counts = useMemo(() => {
    let inactive = 0;
    let low = 0;
    for (const r of filteredReports) {
      const s = classify(r, inactivityDays);
      if (s === 'Inactive') inactive++;
      else if (s === 'Low Usage') low++;
    }
    return { inactive, low };
  }, [filteredReports, inactivityDays]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = (ids: string[], value: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (value ? next.add(id) : next.delete(id)));
      return next;
    });

  const applyAction = (state: 'flagged' | 'marked-for-deletion') => {
    setGovernance([...selected], state);
    setSelected(new Set());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Inactive Reports</h1>
        <p className="mt-1 text-sm text-gray-500">
          Cleanup workspace — classify, review, and retire reports nobody uses.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KPICard label="Inactive" value={counts.inactive.toLocaleString()} tone="rose" />
        <KPICard label="Low Usage" value={counts.low.toLocaleString()} tone="amber" />
        <KPICard label="Flagged" value={flagged.size.toLocaleString()} tone="amber" />
        <KPICard label="Marked for deletion" value={markedForDeletion.size.toLocaleString()} tone="rose" />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gray-700">Inactivity threshold</p>
            <p className="text-xs text-gray-400">
              A report is <span className="font-medium">Inactive</span> when it hasn't been opened in{' '}
              <span className="font-semibold text-gray-700">{inactivityDays} days</span>.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={30}
              max={180}
              step={15}
              value={inactivityDays}
              onChange={(e) => setInactivityDays(Number(e.target.value))}
              className="w-56 accent-blue-600"
            />
            <span className="w-16 text-right text-sm font-semibold text-gray-900">
              {inactivityDays}d
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
          <div className="flex gap-1 rounded-lg border border-gray-200 p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                  statusFilter === f
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="w-72">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by report or owner…" />
          </div>
        </div>

        {selected.size > 0 && (
          <div className="flex items-center gap-3 border-b border-blue-100 bg-blue-50 px-4 py-2.5">
            <span className="text-sm font-medium text-blue-800">
              {selected.size} selected
            </span>
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="primary" onClick={() => applyAction('flagged')}>
                Flag for review
              </Button>
              <Button size="sm" variant="danger" onClick={() => applyAction('marked-for-deletion')}>
                Mark for deletion
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                Clear
              </Button>
            </div>
          </div>
        )}

        <ReportTable
          reports={rows}
          selectable
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAll}
          onRowClick={setActive}
        />
      </Card>

      <ReportDetailDrawer report={active} onClose={() => setActive(null)} />
    </div>
  );
}
