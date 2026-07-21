import { useNav } from '@/components/layout/NavContext';
import { CommentThread } from '@/components/CommentThread';
import { LineChart } from '@/components/ui/charts';
import { Button, Pill, StatusBadge } from '@/components/ui/primitives';
import {
  classify,
  closestMatch,
  daysSince,
  trendDirection,
} from '@/data/analytics';
import { type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

export function ReportDetailDrawer({
  report,
  onClose,
}: {
  report: Report | null;
  onClose: () => void;
}) {
  const { reports, inactivityDays, governanceOf, setGovernance } = useAppState();
  const { go } = useNav();

  if (!report) return null;

  const status = classify(report, inactivityDays);
  const dir = trendDirection(report);
  const gov = governanceOf(report.id);
  const near = closestMatch(report, reports);

  return (
    <div className="fixed inset-0 z-30 flex justify-end">
      <div
        className="absolute inset-0 bg-gray-900/30 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-200 px-6 py-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-gray-900">
                {report.name}
              </h2>
              {report.type === 'Dashboard' && <Pill tone="violet">Dashboard</Pill>}
            </div>
            <p className="mt-1 text-xs text-gray-400">
              {report.id} · {report.workspace} · {report.dataset}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <StatusBadge status={status} />
              <span className="text-xs text-gray-500">
                Trend {dir === 'up' ? '↑ rising' : dir === 'down' ? '↓ declining' : '→ steady'}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="space-y-6 px-6 py-5">
          <div className="grid grid-cols-3 gap-3">
            <Metric label="Views (90d)" value={report.views90.toLocaleString()} />
            <Metric label="Access freq." value={`${report.accessFrequency} days`} />
            <Metric label="Last accessed" value={`${daysSince(report.lastAccessed)}d ago`} />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">Usage trend</p>
            <div className="rounded-lg border border-gray-200 p-3">
              <LineChart series={report.trend} height={200} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <MetaBlock label="Owner" value={report.owner} sub={report.ownerEmail} />
            <MetaBlock label="Department" value={report.department} sub={report.domain} />
          </div>

          <FieldList label={`Columns used (${report.columns.length})`} items={report.columns} tone="blue" />
          <FieldList label={`Measures / calculations (${report.measures.length})`} items={report.measures} tone="violet" />

          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">Business-domain tags</p>
            <div className="flex flex-wrap gap-1.5">
              {report.tags.map((t) => (
                <Pill key={t}>{t}</Pill>
              ))}
            </div>
          </div>

          {near && near.similarity > 0.4 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-medium text-amber-800">
                Possible duplicate detected
              </p>
              <p className="mt-1 text-xs text-amber-700">
                {Math.round(near.similarity * 100)}% overlap with{' '}
                <span className="font-medium">"{near.match.name}"</span>. Consider
                reusing or consolidating instead of maintaining both.
              </p>
              <button
                onClick={() => {
                  onClose();
                  go('duplication');
                }}
                className="mt-2 text-xs font-medium text-amber-800 hover:underline"
              >
                Open Duplication Insights →
              </button>
            </div>
          )}

          <div className="border-t border-gray-200 pt-5">
            <CommentThread reportId={report.id} />
          </div>
        </div>

        <div className="mt-auto flex items-center gap-2 border-t border-gray-200 px-6 py-4">
          <Button
            variant={gov === 'flagged' ? 'secondary' : 'primary'}
            onClick={() =>
              setGovernance([report.id], gov === 'flagged' ? 'none' : 'flagged')
            }
          >
            {gov === 'flagged' ? 'Unflag' : 'Flag for review'}
          </Button>
          <Button
            variant={gov === 'marked-for-deletion' ? 'secondary' : 'danger'}
            onClick={() =>
              setGovernance(
                [report.id],
                gov === 'marked-for-deletion' ? 'none' : 'marked-for-deletion'
              )
            }
          >
            {gov === 'marked-for-deletion' ? 'Unmark' : 'Mark for deletion'}
          </Button>
          <Button variant="ghost" onClick={() => { onClose(); go('request'); }}>
            Reuse in request →
          </Button>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-50 p-3">
      <p className="text-[11px] uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-0.5 text-base font-semibold text-gray-900">{value}</p>
    </div>
  );
}

function MetaBlock({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-gray-900">{value}</p>
      <p className="text-xs text-gray-400">{sub}</p>
    </div>
  );
}

function FieldList({
  label,
  items,
  tone,
}: {
  label: string;
  items: string[];
  tone: 'blue' | 'violet';
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-700">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((i) => (
          <Pill key={i} tone={tone}>
            {i}
          </Pill>
        ))}
      </div>
    </div>
  );
}
