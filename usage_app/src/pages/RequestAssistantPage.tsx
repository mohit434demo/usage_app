import { useMemo, useState } from 'react';

import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { Button, Card, Pill, SectionHeading } from '@/components/ui/primitives';
import { matchRequest, type RequestMatch } from '@/data/analytics';
import { type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

const EXAMPLE_REQUESTS = [
  'Total Revenue, YoY Growth %, Region, Product, Gross Margin',
  'Pipeline Value, Win Rate %, Stage, Owner, Forecast',
  'Headcount, Attrition %, Department, New Hires',
  'Sessions, Conversion %, Channel, Campaign, Bounce Rate %',
];

export function RequestAssistantPage() {
  const { reports } = useAppState();
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [active, setActive] = useState<Report | null>(null);

  const fields = useMemo(
    () =>
      submitted
        .split(/[,\n]/)
        .map((f) => f.trim())
        .filter(Boolean),
    [submitted]
  );

  const matches = useMemo(
    () => (fields.length ? matchRequest(fields, reports) : []),
    [fields, reports]
  );

  const best = matches[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Request Assistant</h1>
        <p className="mt-1 text-sm text-gray-500">
          Turn a new reporting request into a reuse decision — match it to an existing base report.
        </p>
      </div>

      <Card className="p-5">
        <SectionHeading
          title="Describe the new report request"
          subtitle="List the fields and metrics you need, separated by commas or new lines."
        />
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={3}
          placeholder="e.g. Total Revenue, YoY Growth %, Region, Product, Gross Margin"
          className="w-full resize-none rounded-lg border border-gray-300 p-3 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => setSubmitted(input)}>
            Find reusable base
          </Button>
          <span className="text-xs text-gray-400">Try:</span>
          {EXAMPLE_REQUESTS.map((ex) => (
            <button
              key={ex}
              onClick={() => {
                setInput(ex);
                setSubmitted(ex);
              }}
              className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-200"
            >
              {ex.split(',').slice(0, 2).join(', ')}…
            </button>
          ))}
        </div>
      </Card>

      {submitted && best && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-gray-100 bg-blue-50 px-5 py-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-blue-700">
                Recommended base report
              </p>
              <button
                onClick={() => setActive(best.report)}
                className="text-lg font-semibold text-gray-900 hover:underline"
              >
                {best.report.name}
              </button>
              <p className="text-xs text-gray-500">
                {best.report.dataset} · {best.report.department}
              </p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-semibold text-blue-700">
                {Math.round(best.similarity * 100)}%
              </p>
              <p className="text-xs text-gray-500">of your request covered</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-0 sm:grid-cols-2">
            <div className="border-r border-gray-100 p-5">
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Already available ({best.covered.length}) — reuse these
              </p>
              <div className="flex flex-wrap gap-1.5">
                {best.covered.map((c) => (
                  <Pill key={c} tone="emerald">{c}</Pill>
                ))}
                {best.covered.length === 0 && (
                  <span className="text-xs text-gray-400">None</span>
                )}
              </div>
            </div>
            <div className="p-5">
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-amber-700">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Delta to build ({best.missing.length}) — the only new work
              </p>
              <div className="flex flex-wrap gap-1.5">
                {best.missing.map((m) => (
                  <Pill key={m} tone="amber">{m}</Pill>
                ))}
                {best.missing.length === 0 && (
                  <span className="text-xs text-emerald-600">
                    Fully covered — no new build needed!
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-gray-100 bg-gray-50 px-5 py-3 text-xs text-gray-500">
            {best.missing.length === 0
              ? 'This request is already satisfied by an existing report. Point the requester here instead of building anything new.'
              : `Extend "${best.report.name}" with ${best.missing.length} additional field(s) rather than rebuilding from scratch.`}
          </div>
        </Card>
      )}

      {submitted && matches.length > 1 && (
        <Card>
          <div className="border-b border-gray-100 p-4">
            <h3 className="text-sm font-semibold text-gray-900">Other reuse candidates</h3>
          </div>
          <div className="divide-y divide-gray-100">
            {matches.slice(1).map((m: RequestMatch) => (
              <button
                key={m.report.id}
                onClick={() => setActive(m.report)}
                className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-gray-50"
              >
                <span className="flex h-8 w-12 items-center justify-center rounded-lg bg-blue-50 text-sm font-semibold text-blue-700">
                  {Math.round(m.similarity * 100)}%
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{m.report.name}</p>
                  <p className="text-xs text-gray-400">
                    {m.report.dataset} · covers {m.covered.length}, missing {m.missing.length}
                  </p>
                </div>
                <span className="text-xs text-gray-300">View →</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {submitted && matches.length === 0 && (
        <Card className="p-8 text-center text-sm text-gray-500">
          No existing report covers those fields — this looks like genuinely new
          content worth building.
        </Card>
      )}

      <ReportDetailDrawer report={active} onClose={() => setActive(null)} />
    </div>
  );
}
