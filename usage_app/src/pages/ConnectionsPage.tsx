import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { ReportTable } from '@/components/ReportTable';
import { HBarChart, LineChart } from '@/components/ui/charts';
import { KPICard } from '@/components/ui/KPICard';
import {
  Button,
  Card,
  Pill,
  SearchInput,
  SectionHeading,
} from '@/components/ui/primitives';
import {
  allConnectionUsage,
  connectionStatusColor,
  connectionSummary,
  removalColor,
} from '@/data/connectionAnalytics';
import { CONNECTIONS } from '@/data/connections';
import {
  type ConnectionUsage,
  type Report,
  WORKSPACE_NAME,
} from '@/data/types';
import { useAppState } from '@/state/AppState';

type RemovalFilter = 'all' | 'Keep' | 'Review' | 'Remove';

function fmtDate(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function daysAgoLabel(iso: string | null): string {
  if (!iso) return '';
  const days = Math.round(
    (new Date('2026-06-10').getTime() - new Date(iso).getTime()) / 86_400_000
  );
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

function StatusPill({ usage }: { usage: ConnectionUsage }) {
  const tone = connectionStatusColor(usage.status) as
    | 'emerald'
    | 'amber'
    | 'rose';
  return <Pill tone={tone}>{usage.status}</Pill>;
}

function RemovalPill({ usage }: { usage: ConnectionUsage }) {
  const tone = removalColor(usage.removal.level) as 'emerald' | 'amber' | 'rose';
  const label =
    usage.removal.level === 'Remove'
      ? 'Safe to remove'
      : usage.removal.level === 'Review'
        ? 'Review'
        : 'Keep';
  return <Pill tone={tone}>{label}</Pill>;
}

export function ConnectionsPage() {
  const { reports, inactivityDays } = useAppState();
  const [search, setSearch] = useState('');
  const [removalFilter, setRemovalFilter] = useState<RemovalFilter>('all');
  const [active, setActive] = useState<ConnectionUsage | null>(null);

  const usages = useMemo(
    () => allConnectionUsage(CONNECTIONS, reports, inactivityDays),
    [reports, inactivityDays]
  );

  const summary = useMemo(() => connectionSummary(usages), [usages]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return usages.filter((u) => {
      if (removalFilter !== 'all' && u.removal.level !== removalFilter)
        return false;
      if (!q) return true;
      return (
        u.connection.name.toLowerCase().includes(q) ||
        u.connection.type.toLowerCase().includes(q) ||
        u.datasets.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [usages, search, removalFilter]);

  const topUsed = useMemo(
    () =>
      usages
        .filter((u) => u.totalViews90 > 0)
        .slice(0, 8)
        .map((u) => ({ label: u.connection.name, value: u.totalViews90 })),
    [usages]
  );

  const removable = useMemo(
    () => usages.filter((u) => u.removal.level === 'Remove'),
    [usages]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Connections</h1>
        <p className="mt-1 text-sm text-gray-500">
          Which data-source connections power the {WORKSPACE_NAME} workspace, who
          uses them, and which are safe to remove.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <KPICard label="Connections" value={summary.total.toLocaleString()} tone="blue" />
        <KPICard label="Active" value={summary.active.toLocaleString()} tone="emerald" />
        <KPICard label="Low usage" value={summary.lowUsage.toLocaleString()} tone="amber" />
        <KPICard label="Unused" value={summary.unused.toLocaleString()} tone="rose" />
        <KPICard label="Orphaned" value={summary.orphaned.toLocaleString()} tone="gray" />
        <KPICard
          label="Safe to remove"
          value={summary.removable.toLocaleString()}
          tone="rose"
          onClick={() => setRemovalFilter('Remove')}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <SectionHeading
            title="Most-used connections"
            subtitle="By report views in the last 90 days"
          />
          {topUsed.length ? (
            <HBarChart data={topUsed} height={topUsed.length * 34} />
          ) : (
            <p className="py-8 text-center text-sm text-gray-400">No usage data.</p>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <SectionHeading
            title="Cleanup candidates"
            subtitle={`${removable.length} connection(s) safe to remove`}
          />
          <div className="space-y-3">
            {removable.slice(0, 6).map((u) => (
              <button
                key={u.connection.id}
                onClick={() => setActive(u)}
                className="flex w-full items-start gap-3 rounded-lg border border-rose-100 bg-rose-50/50 p-3 text-left hover:bg-rose-50"
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.9 12.1A2 2 0 0116.1 21H7.9a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">
                    {u.connection.name}
                  </p>
                  <p className="text-xs text-gray-500">{u.removal.reason}</p>
                </div>
              </button>
            ))}
            {removable.length === 0 && (
              <p className="py-6 text-center text-sm text-gray-400">
                Nothing to clean up — every connection is in use.
              </p>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1">
            {(['all', 'Remove', 'Review', 'Keep'] as RemovalFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setRemovalFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  removalFilter === f
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {f === 'all'
                  ? 'All'
                  : f === 'Remove'
                    ? 'Safe to remove'
                    : f}
              </button>
            ))}
          </div>
          <div className="sm:w-72">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search connections, types, models…"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400">
                <th className="px-4 py-2.5 font-medium">Connection</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Models</th>
                <th className="px-4 py-2.5 font-medium">Reports</th>
                <th className="px-4 py-2.5 text-right font-medium">Views 90d</th>
                <th className="px-4 py-2.5 font-medium">Last used</th>
                <th className="px-4 py-2.5 font-medium">Last used by</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((u) => (
                <tr
                  key={u.connection.id}
                  onClick={() => setActive(u)}
                  className="cursor-pointer hover:bg-gray-50"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">
                      {u.connection.name}
                    </div>
                    <div className="text-xs text-gray-400">
                      {u.connection.gateway === 'Cloud'
                        ? 'Cloud'
                        : `Gateway: ${u.connection.gateway}`}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{u.connection.type}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.datasets.length || <span className="text-gray-300">0</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{u.reportCount}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-700">
                    {u.totalViews90.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {fmtDate(u.lastUsed)}
                    {u.lastUsed && (
                      <div className="text-xs text-gray-400">
                        {daysAgoLabel(u.lastUsed)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.lastUsedBy ?? <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill usage={u} />
                  </td>
                  <td className="px-4 py-3">
                    <RemovalPill usage={u} />
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-gray-400">
                    No connections match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConnectionDetailDrawer
        usage={active}
        reports={reports}
        onClose={() => setActive(null)}
      />
    </div>
  );
}

function ConnectionDetailDrawer({
  usage,
  reports,
  onClose,
}: {
  usage: ConnectionUsage | null;
  reports: Report[];
  onClose: () => void;
}) {
  const [activeReport, setActiveReport] = useState<Report | null>(null);

  const flowing = useMemo(() => {
    if (!usage) return [];
    const set = new Set(usage.datasets);
    return reports.filter((r) => set.has(r.dataset));
  }, [usage, reports]);

  if (!usage) return null;
  const c = usage.connection;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-gray-900/30"
        onClick={onClose}
        aria-hidden
      />
      <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-100 p-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-gray-900">{c.name}</h2>
              <StatusPill usage={usage} />
            </div>
            <p className="mt-0.5 text-sm text-gray-500">
              {c.type} ·{' '}
              {c.gateway === 'Cloud' ? 'Cloud' : `Gateway: ${c.gateway}`} ·{' '}
              {c.credential}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <div
            className={`rounded-xl border p-4 ${
              usage.removal.level === 'Remove'
                ? 'border-rose-200 bg-rose-50'
                : usage.removal.level === 'Review'
                  ? 'border-amber-200 bg-amber-50'
                  : 'border-emerald-200 bg-emerald-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <RemovalPill usage={usage} />
              <span className="text-sm font-medium text-gray-800">
                Recommendation
              </span>
            </div>
            <p className="mt-1.5 text-sm text-gray-600">{usage.removal.reason}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Metric label="Models" value={`${usage.datasets.length}`} />
            <Metric label="Reports" value={`${usage.reportCount}`} />
            <Metric label="Views 90d" value={usage.totalViews90.toLocaleString()} />
            <Metric label="Consumers" value={`${usage.consumers.length}`} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Last used">
              {fmtDate(usage.lastUsed)}
              {usage.lastUsed && (
                <span className="text-gray-400"> · {daysAgoLabel(usage.lastUsed)}</span>
              )}
            </Field>
            <Field label="Last used by">
              {usage.lastUsedBy ?? '—'}
              {usage.lastUsedReport && (
                <span className="block text-xs text-gray-400">
                  via “{usage.lastUsedReport}”
                </span>
              )}
            </Field>
            <Field label="Created by">{c.createdBy}</Field>
            <Field label="Created">{fmtDate(c.createdDate)}</Field>
          </div>

          {usage.trend.some((p) => p.views > 0) && (
            <div>
              <SectionHeading title="Usage trend" subtitle="Weekly views across this connection" />
              <LineChart series={usage.trend} height={180} />
            </div>
          )}

          <div>
            <SectionHeading title="Semantic models" subtitle="Models bound to this connection" />
            {usage.datasets.length ? (
              <div className="flex flex-wrap gap-2">
                {usage.datasets.map((d) => (
                  <Pill key={d} tone="violet">{d}</Pill>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400">
                No semantic model is bound to this connection.
              </p>
            )}
          </div>

          {usage.consumers.length > 0 && (
            <div>
              <SectionHeading title="Who uses it" subtitle="Distinct report owners" />
              <div className="flex flex-wrap gap-2">
                {usage.consumers.map((owner) => (
                  <Pill key={owner} tone="blue">{owner}</Pill>
                ))}
              </div>
            </div>
          )}

          {flowing.length > 0 && (
            <div>
              <SectionHeading
                title="Reports using this connection"
                subtitle={`${flowing.length} report(s)`}
              />
              <ReportTable reports={flowing} onRowClick={setActiveReport} />
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 p-4">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      <ReportDetailDrawer
        report={activeReport}
        onClose={() => setActiveReport(null)}
      />
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-50 p-3">
      <p className="text-xs uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-1 text-lg font-semibold text-gray-900">{value}</p>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-0.5 text-sm text-gray-700">{children}</p>
    </div>
  );
}
