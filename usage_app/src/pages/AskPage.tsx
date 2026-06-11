import { useEffect, useMemo, useState } from 'react';

import { useNav } from '@/components/layout/NavContext';
import { ReportDetailDrawer } from '@/components/ReportDetailDrawer';
import { ReportTable } from '@/components/ReportTable';
import { HBarChart } from '@/components/ui/charts';
import { KPICard } from '@/components/ui/KPICard';
import { Button, Card, Pill } from '@/components/ui/primitives';
import { answerQuestion, ASK_EXAMPLES } from '@/lib/ask';
import { type Report } from '@/data/types';
import { useAppState } from '@/state/AppState';

export function AskPage() {
  const { reports, inactivityDays } = useAppState();
  const { askQuery } = useNav();
  const [input, setInput] = useState('');
  const [question, setQuestion] = useState('');
  const [active, setActive] = useState<Report | null>(null);

  useEffect(() => {
    if (askQuery) {
      setInput(askQuery);
      setQuestion(askQuery);
    }
  }, [askQuery]);

  const result = useMemo(
    () => (question ? answerQuestion(question, reports, inactivityDays) : null),
    [question, reports, inactivityDays]
  );

  const ask = () => setQuestion(input);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Ask a Question</h1>
        <p className="mt-1 text-sm text-gray-500">
          Type a plain-English question and get answers, lists, and visuals — no queries required.
        </p>
      </div>

      <Card className="p-5">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ask()}
            placeholder="Ask about usage, inactivity, duplication, or reuse…"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <Button variant="primary" onClick={ask}>
            Ask
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {ASK_EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => {
                setInput(ex);
                setQuestion(ex);
              }}
              className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600 hover:bg-gray-200"
            >
              {ex}
            </button>
          ))}
        </div>
      </Card>

      {result && (
        <Card className="overflow-hidden">
          <div className="border-b border-gray-100 bg-blue-50/60 px-5 py-4">
            <div className="flex items-center gap-2">
              <Pill tone="blue">{result.intent}</Pill>
              <span className="text-xs text-gray-400">“{question}”</span>
            </div>
            <p className="mt-2 text-sm text-gray-700">{result.summary}</p>
            {result.note && (
              <p className="mt-1 text-xs text-gray-400">{result.note}</p>
            )}
          </div>

          <div className="p-5">
            {result.metrics && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {result.metrics.map((m) => (
                  <KPICard key={m.label} label={m.label} value={m.value} tone="blue" />
                ))}
              </div>
            )}

            {result.groups && (
              <HBarChart
                data={result.groups.map((g) => ({ label: g.label, value: g.value }))}
                height={Math.max(120, result.groups.length * 34)}
                valueFormatter={(v) => `${v}`}
              />
            )}

            {result.pairs && (
              <div className="divide-y divide-gray-100">
                {result.pairs.map((p, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="flex h-8 w-12 items-center justify-center rounded-lg bg-rose-50 text-sm font-semibold text-rose-700">
                      {Math.round(p.similarity * 100)}%
                    </span>
                    <button
                      onClick={() => setActive(p.a)}
                      className="text-sm font-medium text-gray-900 hover:underline"
                    >
                      {p.a.name}
                    </button>
                    <span className="text-gray-300">↔</span>
                    <button
                      onClick={() => setActive(p.b)}
                      className="text-sm font-medium text-gray-900 hover:underline"
                    >
                      {p.b.name}
                    </button>
                    <span className="ml-auto text-xs text-gray-400">
                      {p.sharedColumns.length + p.sharedMeasures.length} shared fields
                    </span>
                  </div>
                ))}
              </div>
            )}

            {result.reports && result.reports.length > 0 && (
              <div className="-mx-5 -mb-5">
                <ReportTable reports={result.reports} onRowClick={setActive} />
              </div>
            )}

            {result.reports &&
              result.reports.length === 0 &&
              !result.metrics &&
              !result.groups &&
              !result.pairs && (
                <p className="text-sm text-gray-400">No matching reports.</p>
              )}
          </div>
        </Card>
      )}

      <ReportDetailDrawer report={active} onClose={() => setActive(null)} />
    </div>
  );
}
