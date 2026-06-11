import { useMemo, useState } from 'react';

import { Sparkline } from '@/components/ui/charts';
import { Pill, StatusBadge } from '@/components/ui/primitives';
import { classify, daysSince, trendDirection } from '@/data/analytics';
import { type GovernanceState, type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

type SortKey = 'name' | 'department' | 'owner' | 'views' | 'lastAccessed' | 'status';

const PAGE_SIZE = 12;

function viewsFor(r: Report, win: 30 | 60 | 90): number {
  return win === 30 ? r.views30 : win === 60 ? r.views60 : r.views90;
}

function GovernanceTag({ state }: { state: GovernanceState }) {
  if (state === 'flagged') return <Pill tone="amber">Flagged</Pill>;
  if (state === 'marked-for-deletion') return <Pill tone="rose">For deletion</Pill>;
  return null;
}

export function ReportTable({
  reports,
  selectable = false,
  selected,
  onToggle,
  onToggleAll,
  onRowClick,
}: {
  reports: Report[];
  selectable?: boolean;
  selected?: Set<string>;
  onToggle?: (id: string) => void;
  onToggleAll?: (ids: string[], value: boolean) => void;
  onRowClick?: (r: Report) => void;
}) {
  const { inactivityDays, timeWindow, governanceOf } = useAppState();
  const [sortKey, setSortKey] = useState<SortKey>('views');
  const [asc, setAsc] = useState(false);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const copy = [...reports];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'department':
          cmp = a.department.localeCompare(b.department);
          break;
        case 'owner':
          cmp = a.owner.localeCompare(b.owner);
          break;
        case 'views':
          cmp = viewsFor(a, timeWindow) - viewsFor(b, timeWindow);
          break;
        case 'lastAccessed':
          cmp = daysSince(b.lastAccessed) - daysSince(a.lastAccessed);
          break;
        case 'status':
          cmp = classify(a, inactivityDays).localeCompare(
            classify(b, inactivityDays)
          );
          break;
      }
      return asc ? cmp : -cmp;
    });
    return copy;
  }, [reports, sortKey, asc, timeWindow, inactivityDays]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = sorted.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE
  );
  const pageIds = pageRows.map((r) => r.id);
  const allSelected =
    selectable && pageIds.length > 0 && pageIds.every((id) => selected?.has(id));

  const sortHeader = (key: SortKey, label: string, align = 'left') => (
    <th
      className={`cursor-pointer select-none px-3 py-2 text-${align} font-medium text-gray-500 hover:text-gray-700`}
      onClick={() => {
        if (sortKey === key) setAsc(!asc);
        else {
          setSortKey(key);
          setAsc(false);
        }
      }}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {sortKey === key && (
          <span className="text-gray-400">{asc ? '▲' : '▼'}</span>
        )}
      </span>
    </th>
  );

  return (
    <div className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50/60 text-xs">
              {selectable && (
                <th className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => onToggleAll?.(pageIds, e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </th>
              )}
              {sortHeader('name', 'Report')}
              {sortHeader('department', 'Department')}
              {sortHeader('owner', 'Owner')}
              {sortHeader('status', 'Status')}
              {sortHeader('views', `Views (${timeWindow}d)`, 'right')}
              {sortHeader('lastAccessed', 'Last accessed')}
              <th className="px-3 py-2 text-left font-medium text-gray-500">
                Trend
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {pageRows.map((r) => {
              const status = classify(r, inactivityDays);
              const dir = trendDirection(r);
              const gov = governanceOf(r.id);
              return (
                <tr
                  key={r.id}
                  className={`hover:bg-blue-50/40 ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                  onClick={() => onRowClick?.(r)}
                >
                  {selectable && (
                    <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected?.has(r.id) ?? false}
                        onChange={() => onToggle?.(r.id)}
                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                  )}
                  <td className="px-3 py-2.5">
                    <div className="flex flex-col">
                      <span className="flex items-center gap-2 font-medium text-gray-900">
                        {r.name}
                        {r.type === 'Dashboard' && <Pill tone="violet">Dashboard</Pill>}
                        <GovernanceTag state={gov} />
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {r.id} · {r.dataset}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600">{r.department}</td>
                  <td className="px-3 py-2.5 text-gray-600">{r.owner}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={status} />
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium tabular-nums text-gray-700">
                    {viewsFor(r, timeWindow).toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-gray-600">
                    {daysSince(r.lastAccessed)}d ago
                  </td>
                  <td className="px-3 py-2.5">
                    <Sparkline
                      data={r.trend.map((p) => p.views)}
                      color={
                        dir === 'up'
                          ? '#10b981'
                          : dir === 'down'
                            ? '#ef4444'
                            : '#94a3b8'
                      }
                    />
                  </td>
                </tr>
              );
            })}
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={selectable ? 8 : 7} className="px-3 py-10 text-center text-gray-400">
                  No reports match the current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {sorted.length > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t border-gray-100 px-3 py-2 text-xs text-gray-500">
          <span>
            Showing {safePage * PAGE_SIZE + 1}–
            {Math.min(sorted.length, safePage * PAGE_SIZE + PAGE_SIZE)} of{' '}
            {sorted.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(Math.max(0, safePage - 1))}
              disabled={safePage === 0}
              className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="px-1">
              {safePage + 1} / {pageCount}
            </span>
            <button
              onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
              disabled={safePage >= pageCount - 1}
              className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
