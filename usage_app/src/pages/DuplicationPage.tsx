import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { KPICard } from '@/components/ui/KPICard';
import { Card, Pill, SectionHeading } from '@/components/ui/primitives';
import {
  duplicationPairs,
  redundantReportCount,
  sharedFields,
  similarity,
} from '@/data/analytics';
import { type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

/** Cell background + readable text color for a given overlap value. */
function cellStyle(v: number): { bg: string; text: string } {
  if (v >= 0.8) return { bg: 'bg-rose-500', text: 'text-white' };
  if (v >= 0.65) return { bg: 'bg-orange-400', text: 'text-white' };
  if (v >= 0.5) return { bg: 'bg-amber-300', text: 'text-amber-900' };
  if (v >= 0.3) return { bg: 'bg-blue-100', text: 'text-blue-800' };
  if (v > 0) return { bg: 'bg-gray-50', text: 'text-gray-400' };
  return { bg: 'bg-gray-50', text: 'text-gray-300' };
}

function overlapLabel(v: number): string {
  if (v >= 0.8) return 'Near-duplicate';
  if (v >= 0.65) return 'Heavy overlap';
  if (v >= 0.5) return 'Moderate overlap';
  if (v >= 0.3) return 'Light overlap';
  return 'Minimal overlap';
}

export function DuplicationPage() {
  const { filteredReports } = useAppState();
  const [active, setActive] = useState<Report | null>(null);

  const pairs = useMemo(
    () => duplicationPairs(filteredReports, 0.5),
    [filteredReports]
  );

  const redundant = useMemo(
    () => redundantReportCount(filteredReports),
    [filteredReports]
  );

  const avgTop = useMemo(() => {
    const top = pairs.slice(0, 10);
    return top.length
      ? Math.round((top.reduce((s, p) => s + p.similarity, 0) / top.length) * 100)
      : 0;
  }, [pairs]);

  // Matrix over the most-overlapping reports.
  const matrixReports = useMemo(() => {
    const ids = new Set<string>();
    const ordered: Report[] = [];
    for (const p of pairs) {
      for (const r of [p.a, p.b]) {
        if (!ids.has(r.id) && ordered.length < 10) {
          ids.add(r.id);
          ordered.push(r);
        }
      }
    }
    return ordered;
  }, [pairs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Duplication Insights</h1>
        <p className="mt-1 text-sm text-gray-500">
          Surface overlapping reports so teams can consolidate instead of rebuild.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KPICard label="High-overlap pairs" value={pairs.length.toLocaleString()} tone="violet" />
        <KPICard label="Redundant reports" value={redundant.toLocaleString()} tone="rose" />
        <KPICard
          label="Duplication ratio"
          value={`${Math.round((redundant / Math.max(1, filteredReports.length)) * 100)}%`}
          tone="amber"
        />
        <KPICard label="Avg overlap (top 10)" value={`${avgTop}%`} tone="blue" />
      </div>

      {matrixReports.length > 1 && (
        <SimilarityMatrix reports={matrixReports} onOpen={setActive} />
      )}

      <Card>
        <div className="border-b border-gray-100 p-4">
          <h3 className="text-sm font-semibold text-gray-900">
            Most redundant report pairs
          </h3>
          <p className="text-xs text-gray-400">
            Ranked by % similarity, with a recommendation for each
          </p>
        </div>
        <div className="divide-y divide-gray-100">
          {pairs.slice(0, 20).map((p, idx) => (
            <div key={idx} className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-8 w-12 items-center justify-center rounded-lg bg-rose-50 text-sm font-semibold text-rose-700">
                  {Math.round(p.similarity * 100)}%
                </span>
                <div className="flex flex-1 flex-wrap items-center gap-2 text-sm">
                  <button
                    onClick={() => setActive(p.a)}
                    className="font-medium text-gray-900 hover:text-blue-700 hover:underline"
                  >
                    {p.a.name}
                  </button>
                  <svg className="h-4 w-4 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h8m0 0l-3-3m3 3l-3 3M16 17H8m0 0l3 3m-3-3l3-3" />
                  </svg>
                  <button
                    onClick={() => setActive(p.b)}
                    className="font-medium text-gray-900 hover:text-blue-700 hover:underline"
                  >
                    {p.b.name}
                  </button>
                </div>
                <RecommendationBadge similarity={p.similarity} sameDataset={p.a.dataset === p.b.dataset} />
              </div>

              <div className="mt-2 grid grid-cols-1 gap-2 pl-[60px] text-xs text-gray-500 sm:grid-cols-2">
                <div>
                  <span className="text-gray-400">Shared columns: </span>
                  {p.sharedColumns.length ? (
                    <span className="inline-flex flex-wrap gap-1">
                      {p.sharedColumns.map((c) => (
                        <Pill key={c} tone="blue">{c}</Pill>
                      ))}
                    </span>
                  ) : (
                    '—'
                  )}
                </div>
                <div>
                  <span className="text-gray-400">Shared measures: </span>
                  {p.sharedMeasures.length ? (
                    <span className="inline-flex flex-wrap gap-1">
                      {p.sharedMeasures.map((m) => (
                        <Pill key={m} tone="violet">{m}</Pill>
                      ))}
                    </span>
                  ) : (
                    '—'
                  )}
                </div>
              </div>
            </div>
          ))}
          {pairs.length === 0 && (
            <div className="p-10 text-center text-sm text-gray-400">
              No high-overlap report pairs in the current filter.
            </div>
          )}
        </div>
      </Card>

      <ReportDetailDrawer report={active} onClose={() => setActive(null)} />
    </div>
  );
}

function SimilarityMatrix({
  reports,
  onOpen,
}: {
  reports: Report[];
  onOpen: (r: Report) => void;
}) {
  // Default the inspector to the strongest off-diagonal pair (row 0, col 1),
  // since `reports` is ordered by descending overlap.
  const [sel, setSel] = useState<{ i: number; j: number }>({ i: 0, j: 1 });

  const rowR = reports[sel.i];
  const colR = reports[sel.j];
  const isSelfPair = sel.i === sel.j;
  const selValue = isSelfPair ? 1 : similarity(rowR, colR);
  const { sharedColumns, sharedMeasures } = isSelfPair
    ? { sharedColumns: [], sharedMeasures: [] }
    : sharedFields(rowR, colR);

  const legend: { v: number; label: string }[] = [
    { v: 0.85, label: 'Near-duplicate (80%+)' },
    { v: 0.7, label: 'Heavy (65–79%)' },
    { v: 0.55, label: 'Moderate (50–64%)' },
    { v: 0.4, label: 'Light (30–49%)' },
    { v: 0.1, label: 'Minimal (<30%)' },
  ];

  return (
    <Card className="p-5">
      <SectionHeading
        title="Similarity matrix"
        subtitle="Overlap across the most-redundant reports. Click any cell to see exactly which columns and measures they share."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Heatmap with numbered axes */}
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="w-56" />
                {reports.map((r, j) => (
                  <th key={r.id} className="p-0 align-bottom">
                    <div
                      className="mx-auto flex h-6 w-9 items-center justify-center rounded-md bg-gray-100 text-[11px] font-semibold text-gray-500"
                      title={r.name}
                    >
                      {j + 1}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reports.map((row, i) => (
                <tr key={row.id}>
                  <td className="py-0 pr-3">
                    <div className="flex items-center justify-end gap-2 whitespace-nowrap text-xs">
                      <span className="font-medium text-gray-700">{row.name}</span>
                      <span className="flex h-5 w-5 flex-none items-center justify-center rounded bg-gray-100 text-[10px] font-semibold text-gray-500">
                        {i + 1}
                      </span>
                    </div>
                  </td>
                  {reports.map((col, j) => {
                    const v = i === j ? 1 : similarity(row, col);
                    const isSel = sel.i === i && sel.j === j;
                    if (i === j) {
                      return (
                        <td key={col.id} className="p-0">
                          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-md bg-gray-900/[0.04] text-xs font-medium text-gray-300">
                            ·
                          </div>
                        </td>
                      );
                    }
                    const { bg, text } = cellStyle(v);
                    return (
                      <td key={col.id} className="p-0">
                        <button
                          type="button"
                          onClick={() => setSel({ i, j })}
                          title={`${row.name} ↔ ${col.name}: ${Math.round(v * 100)}%`}
                          className={`mx-auto flex h-9 w-9 items-center justify-center rounded-md text-xs font-semibold tabular-nums transition ${bg} ${text} ${
                            isSel
                              ? 'ring-2 ring-gray-900 ring-offset-1'
                              : 'hover:ring-2 hover:ring-gray-300'
                          }`}
                        >
                          {Math.round(v * 100)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
            {legend.map((l) => (
              <span key={l.label} className="inline-flex items-center gap-1.5">
                <span className={`h-3 w-3 rounded ${cellStyle(l.v).bg}`} />
                {l.label}
              </span>
            ))}
          </div>
        </div>

        {/* Persistent inspector — the insight without hovering */}
        <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
          {isSelfPair ? (
            <p className="text-sm text-gray-500">
              Select a cell to inspect a report pair.
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
                    Selected pair
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-sm font-semibold ${cellStyle(selValue).bg} ${cellStyle(selValue).text}`}
                  >
                    {Math.round(selValue * 100)}%
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-gray-500">
                  {overlapLabel(selValue)}
                </p>
              </div>

              <div className="space-y-1.5 text-sm">
                <button
                  onClick={() => onOpen(rowR)}
                  className="flex items-center gap-2 text-left font-medium text-gray-900 hover:text-blue-700 hover:underline"
                >
                  <span className="flex h-5 w-5 flex-none items-center justify-center rounded bg-gray-200 text-[10px] font-semibold text-gray-600">
                    {sel.i + 1}
                  </span>
                  {rowR.name}
                </button>
                <button
                  onClick={() => onOpen(colR)}
                  className="flex items-center gap-2 text-left font-medium text-gray-900 hover:text-blue-700 hover:underline"
                >
                  <span className="flex h-5 w-5 flex-none items-center justify-center rounded bg-gray-200 text-[10px] font-semibold text-gray-600">
                    {sel.j + 1}
                  </span>
                  {colR.name}
                </button>
              </div>

              <div>
                <p className="mb-1 text-xs text-gray-400">
                  Shared columns ({sharedColumns.length})
                </p>
                {sharedColumns.length ? (
                  <div className="flex flex-wrap gap-1">
                    {sharedColumns.map((c) => (
                      <Pill key={c} tone="blue">{c}</Pill>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">None</p>
                )}
              </div>

              <div>
                <p className="mb-1 text-xs text-gray-400">
                  Shared measures ({sharedMeasures.length})
                </p>
                {sharedMeasures.length ? (
                  <div className="flex flex-wrap gap-1">
                    {sharedMeasures.map((m) => (
                      <Pill key={m} tone="violet">{m}</Pill>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">None</p>
                )}
              </div>

              <RecommendationBadge
                similarity={selValue}
                sameDataset={rowR.dataset === colR.dataset}
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function RecommendationBadge({
  similarity,
  sameDataset,
}: {
  similarity: number;
  sameDataset: boolean;
}) {
  if (similarity >= 0.8) {
    return <Pill tone="rose">Consolidate — near-duplicate</Pill>;
  }
  if (similarity >= 0.65) {
    return <Pill tone="amber">{sameDataset ? 'Merge into one' : 'Reuse base'}</Pill>;
  }
  return <Pill tone="blue">Extend existing</Pill>;
}
