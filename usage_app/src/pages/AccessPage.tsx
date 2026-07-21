import { Fragment, useMemo, useState } from 'react';

import { KPICard } from '@/components/ui/KPICard';
import { Card, Pill, SectionHeading } from '@/components/ui/primitives';
import {
  type ObjectAccess,
  type PrincipalAccess,
  analyzeAccess,
  riskLabel,
} from '@/data/accessAnalytics';
import {
  type AccessLevel,
  type AccessRisk,
  type PrincipalKind,
} from '@/data/types';
import { useAppState } from '@/state/AppState';

type View = 'principal' | 'object';

const KIND_TONE: Record<PrincipalKind, Parameters<typeof Pill>[0]['tone']> = {
  user: 'blue',
  group: 'violet',
  servicePrincipal: 'amber',
  guest: 'rose',
};

const KIND_LABEL: Record<PrincipalKind, string> = {
  user: 'User',
  group: 'Group',
  servicePrincipal: 'Service principal',
  guest: 'Guest',
};

const LEVEL_TONE: Record<AccessLevel, Parameters<typeof Pill>[0]['tone']> = {
  owner: 'rose',
  edit: 'amber',
  view: 'gray',
};

function riskTone(risk: AccessRisk): Parameters<typeof Pill>[0]['tone'] {
  switch (risk) {
    case 'externalGuest':
      return 'rose';
    case 'servicePrincipal':
      return 'amber';
    case 'itemOnlyShare':
      return 'violet';
    case 'broadOwner':
      return 'blue';
  }
}

export function AccessPage() {
  const { principals, accessGrants, reports } = useAppState();
  const [view, setView] = useState<View>('principal');
  const [query, setQuery] = useState('');

  const analysis = useMemo(
    () => analyzeAccess(principals, accessGrants, reports),
    [principals, accessGrants, reports]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Access</h1>
        <p className="mt-1 text-sm text-gray-500">
          Effective access across the tenant, computed from real grants — with
          over-share and orphan risk called out.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KPICard
          label="Principals"
          value={String(analysis.summary.principals)}
          sub="With any access"
          tone="blue"
        />
        <KPICard
          label="External guests"
          value={String(analysis.summary.externalGuests)}
          sub="Outside the tenant"
          tone="rose"
        />
        <KPICard
          label="Service principals"
          value={String(analysis.summary.servicePrincipals)}
          sub="App / automation identities"
          tone="amber"
        />
        <KPICard
          label="Item-only shares"
          value={String(analysis.summary.itemOnlyShares)}
          sub="No workspace role"
          tone="violet"
        />
        <KPICard
          label="Workspace admins"
          value={String(analysis.summary.workspaceAdmins)}
          sub="Owner-level access"
          tone="gray"
        />
      </div>

      {analysis.risky.length > 0 && <RiskPanel risky={analysis.risky} />}

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
            <ToggleButton
              active={view === 'principal'}
              onClick={() => setView('principal')}
            >
              By principal
            </ToggleButton>
            <ToggleButton
              active={view === 'object'}
              onClick={() => setView('object')}
            >
              By object
            </ToggleButton>
          </div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              view === 'principal'
                ? 'Filter people, groups, guests…'
                : 'Filter workspaces…'
            }
            className="w-72 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {view === 'principal' ? (
          <PrincipalView rows={analysis.byPrincipal} query={query} />
        ) : (
          <ObjectView rows={analysis.byWorkspace} query={query} />
        )}
      </Card>
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? 'bg-white text-gray-900 shadow-sm'
          : 'text-gray-500 hover:text-gray-700'
      }`}
    >
      {children}
    </button>
  );
}

function RiskPanel({ risky }: { risky: PrincipalAccess[] }) {
  return (
    <Card className="border-amber-200 bg-amber-50/40 p-5">
      <SectionHeading
        title="Access risk"
        subtitle="Principals worth a second look before the next access review"
      />
      <div className="space-y-2">
        {risky.slice(0, 8).map((p) => (
          <div
            key={p.principal.id}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-100 bg-white px-3 py-2"
          >
            <span className="text-sm font-medium text-gray-900">
              {p.principal.displayName}
            </span>
            <Pill tone={KIND_TONE[p.principal.kind]}>
              {KIND_LABEL[p.principal.kind]}
            </Pill>
            <span className="text-xs text-gray-400">{p.principal.email}</span>
            <span className="ml-auto flex flex-wrap gap-1.5">
              {p.risks.map((r) => (
                <Pill key={r} tone={riskTone(r)}>
                  {riskLabel(r)}
                </Pill>
              ))}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function PrincipalView({
  rows,
  query,
}: {
  rows: PrincipalAccess[];
  query: string;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          r.principal.displayName.toLowerCase().includes(q) ||
          r.principal.email.toLowerCase().includes(q)
      )
    : rows;

  if (filtered.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-400">No matches.</p>;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-4 py-2 font-medium">Principal</th>
            <th className="px-4 py-2 font-medium">Type</th>
            <th className="px-4 py-2 font-medium">Workspaces</th>
            <th className="px-4 py-2 font-medium">Report reach</th>
            <th className="px-4 py-2 font-medium">Risk</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {filtered.map((p) => {
            const open = expanded === p.principal.id;
            return (
              <Fragment key={p.principal.id}>
                <tr
                  onClick={() =>
                    setExpanded(open ? null : p.principal.id)
                  }
                  className="cursor-pointer hover:bg-gray-50"
                >
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-gray-900">
                      {p.principal.displayName}
                    </div>
                    <div className="text-xs text-gray-400">
                      {p.principal.email}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <Pill tone={KIND_TONE[p.principal.kind]}>
                      {KIND_LABEL[p.principal.kind]}
                    </Pill>
                  </td>
                  <td className="px-4 py-2.5 text-gray-700">
                    {p.workspaceCount}
                  </td>
                  <td className="px-4 py-2.5 text-gray-700">
                    {p.reportReach}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {p.risks.length === 0 ? (
                        <span className="text-xs text-gray-300">—</span>
                      ) : (
                        p.risks.map((r) => (
                          <Pill key={r} tone={riskTone(r)}>
                            {riskLabel(r)}
                          </Pill>
                        ))
                      )}
                    </div>
                  </td>
                </tr>
                {open && (
                  <tr className="bg-gray-50/60">
                    <td colSpan={5} className="px-4 py-3">
                      <PrincipalDetail access={p} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PrincipalDetail({ access }: { access: PrincipalAccess }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Workspace roles ({access.workspaceRoles.length})
        </p>
        {access.workspaceRoles.length === 0 ? (
          <p className="text-xs text-gray-400">None.</p>
        ) : (
          <ul className="space-y-1">
            {access.workspaceRoles.map((wr, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <Pill tone={LEVEL_TONE[wr.level]}>{wr.roleName}</Pill>
                <span className="text-gray-700">{wr.workspace}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Direct report shares ({access.itemGrants.length})
        </p>
        {access.itemGrants.length === 0 ? (
          <p className="text-xs text-gray-400">None.</p>
        ) : (
          <ul className="space-y-1">
            {access.itemGrants.map((ig, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <Pill tone={LEVEL_TONE[ig.level]}>{ig.level}</Pill>
                <span className="text-gray-700">{ig.reportName}</span>
                <span className="text-xs text-gray-400">{ig.workspace}</span>
                {ig.itemOnly && <Pill tone="violet">Item-only</Pill>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ObjectView({ rows, query }: { rows: ObjectAccess[]; query: string }) {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter((r) => r.workspace.toLowerCase().includes(q))
    : rows;

  if (filtered.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-400">No matches.</p>;
  }

  return (
    <div className="space-y-4">
      {filtered.map((o) => {
        const members = o.principals.filter((p) => !p.itemOnly);
        const itemOnly = o.principals.filter((p) => p.itemOnly);
        return (
          <div
            key={o.workspace}
            className="overflow-hidden rounded-lg border border-gray-200"
          >
            <div className="flex items-center justify-between bg-gray-50 px-4 py-2.5">
              <span className="font-medium text-gray-900">{o.workspace}</span>
              <span className="text-xs text-gray-500">
                {members.length} member{members.length === 1 ? '' : 's'}
                {itemOnly.length > 0 && (
                  <>
                    {' · '}
                    <span className="text-violet-600">
                      {itemOnly.length} item-only
                    </span>
                  </>
                )}
              </span>
            </div>
            <div className="divide-y divide-gray-100">
              {[...members, ...itemOnly].map((p, i) => (
                <div
                  key={`${p.principal.id}-${i}`}
                  className="flex flex-wrap items-center gap-2 px-4 py-2"
                >
                  <span className="text-sm text-gray-900">
                    {p.principal.displayName}
                  </span>
                  <Pill tone={KIND_TONE[p.principal.kind]}>
                    {KIND_LABEL[p.principal.kind]}
                  </Pill>
                  <Pill tone={LEVEL_TONE[p.level]}>{p.level}</Pill>
                  {p.itemOnly && <Pill tone="violet">Item-only share</Pill>}
                  <span className="ml-auto text-xs text-gray-400">
                    {p.source}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
