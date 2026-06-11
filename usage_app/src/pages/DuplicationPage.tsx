import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { KPICard } from '@/components/ui/KPICard';
import { Card, Pill, SectionHeading } from '@/components/ui/primitives';
import {
  duplicationPairs,
  redundantReportCount,
  similarity,
} from '@/data/analytics';
import { type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

function simColor(v: number): string {
  if (v >= 0.8) return 'bg-rose-500';
  if (v >= 0.65) return 'bg-orange-400';
  if (v >= 0.5) return 'bg-amber-300';
  if (v >= 0.3) return 'bg-blue-200';
  return 'bg-gray-100';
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
        <Card className="p-5">
          <SectionHeading
            title="Similarity matrix"
            subtitle="Overlap across the most-redundant reports (columns + measures)"
          />
          <div className="overflow-x-auto">
            <table className="border-separate border-spacing-0.5">
              <tbody>
                {matrixReports.map((rowR, i) => (
                  <tr key={rowR.id}>
                    <td className="pr-3 text-right text-xs text-gray-500 whitespace-nowrap">
                      {rowR.name}
                    </td>
                    {matrixReports.map((colR, j) => {
                      const v = i === j ? 1 : similarity(rowR, colR);
                      return (
                        <td key={colR.id}>
                          <div
                            title={`${rowR.name} ↔ ${colR.name}: ${Math.round(v * 100)}%`}
                            className={`flex h-9 w-9 items-center justify-center rounded text-[10px] font-medium text-gray-700 ${
                              i === j ? 'bg-gray-200' : simColor(v)
                            }`}
                          >
                            {i === j ? '–' : Math.round(v * 100)}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-gray-400">
            <span>Lower</span>
            <span className="h-3 w-6 rounded bg-gray-100" />
            <span className="h-3 w-6 rounded bg-blue-200" />
            <span className="h-3 w-6 rounded bg-amber-300" />
            <span className="h-3 w-6 rounded bg-orange-400" />
            <span className="h-3 w-6 rounded bg-rose-500" />
            <span>Higher overlap</span>
          </div>
        </Card>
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
