import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { KPICard } from '@/components/ui/KPICard';
import {
  Card,
  EmptyState,
  Pill,
  SearchInput,
  StatusBadge,
} from '@/components/ui/primitives';
import { classify } from '@/data/analytics';
import { type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

export function CatalogPage() {
  const { filteredReports, inactivityDays } = useAppState();
  const [search, setSearch] = useState('');
  const [dataset, setDataset] = useState('All');
  const [domain, setDomain] = useState('All');
  const [active, setActive] = useState<Report | null>(null);

  const datasets = useMemo(
    () => ['All', ...[...new Set(filteredReports.map((r) => r.dataset))].sort()],
    [filteredReports]
  );
  const domains = useMemo(
    () => ['All', ...[...new Set(filteredReports.map((r) => r.domain))].sort()],
    [filteredReports]
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredReports.filter((r) => {
      if (dataset !== 'All' && r.dataset !== dataset) return false;
      if (domain !== 'All' && r.domain !== domain) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.owner.toLowerCase().includes(q) ||
        r.dataset.toLowerCase().includes(q) ||
        r.tags.some((t) => t.includes(q)) ||
        r.columns.some((c) => c.toLowerCase().includes(q)) ||
        r.measures.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [filteredReports, search, dataset, domain]);

  const uniqueDatasets = datasets.length - 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Report Catalog</h1>
        <p className="mt-1 text-sm text-gray-500">
          A searchable index of everything in the workspace — discover before you rebuild.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KPICard label="Catalogued items" value={filteredReports.length.toLocaleString()} tone="blue" />
        <KPICard label="Semantic models" value={uniqueDatasets.toLocaleString()} tone="violet" />
        <KPICard label="Business domains" value={(domains.length - 1).toLocaleString()} tone="emerald" />
        <KPICard label="Matching search" value={rows.length.toLocaleString()} tone="gray" />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-72 flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, owner, dataset, tag, column, or measure…"
            />
          </div>
          <select
            value={dataset}
            onChange={(e) => setDataset(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-8 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
          >
            {datasets.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All datasets' : d}
              </option>
            ))}
          </select>
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-8 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
          >
            {domains.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All domains' : d}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {rows.length === 0 ? (
        <Card>
          <EmptyState message="No catalog entries match your search and filters." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.slice(0, 60).map((r) => (
            <button
              key={r.id}
              onClick={() => setActive(r)}
              className="flex flex-col rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-gray-900">{r.name}</p>
                  <p className="text-[11px] text-gray-400">
                    {r.id} · {r.dataset}
                  </p>
                </div>
                {r.type === 'Dashboard' && <Pill tone="violet">Dashboard</Pill>}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <StatusBadge status={classify(r, inactivityDays)} />
                <span className="text-xs text-gray-400">{r.department}</span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <span className="rounded bg-blue-50 px-2 py-1 text-blue-700">
                  {r.columns.length} columns
                </span>
                <span className="rounded bg-violet-50 px-2 py-1 text-violet-700">
                  {r.measures.length} measures
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1">
                {r.tags.slice(0, 3).map((t) => (
                  <Pill key={t}>{t}</Pill>
                ))}
              </div>

              <p className="mt-3 text-[11px] text-gray-400">
                Owner · {r.owner}
              </p>
            </button>
          ))}
        </div>
      )}
      {rows.length > 60 && (
        <p className="text-center text-xs text-gray-400">
          Showing first 60 of {rows.length} — refine your search to narrow further.
        </p>
      )}

      <ReportDetailDrawer report={active} onClose={() => setActive(null)} />
    </div>
  );
}
