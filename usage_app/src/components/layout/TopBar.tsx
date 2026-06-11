import { useState } from 'react';

import { useAuth } from '@/hooks/AuthContext';
import { type Department } from '@/data/types';
import { type Role, type TimeWindow, useAppState } from '@/state/AppState';

import { useNav } from './NavContext';

const ROLES: Role[] = ['Admin', 'Developer', 'Viewer'];
const WINDOWS: TimeWindow[] = [30, 60, 90];

export function TopBar() {
  const { signOut, user } = useAuth();
  const { go } = useNav();
  const {
    role,
    setRole,
    department,
    setDepartment,
    departments,
    timeWindow,
    setTimeWindow,
  } = useAppState();
  const [ask, setAsk] = useState('');

  const submitAsk = () => {
    const q = ask.trim();
    if (q) go('ask', { query: q });
    setAsk('');
  };

  return (
    <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-200 bg-white/90 px-6 py-3 backdrop-blur">
      {/* Persistent natural-language Q&A box */}
      <div className="relative flex-1 max-w-xl">
        <svg
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5M21 12a9 9 0 01-13 8.1L3 21l1-4.5A9 9 0 1121 12z" />
        </svg>
        <input
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submitAsk()}
          placeholder="Ask a question — e.g. “Show unused reports in the last 90 days”"
          className="w-full rounded-full border border-gray-300 bg-gray-50 py-2 pl-10 pr-4 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        {/* Department filter */}
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value as Department | 'All')}
          className="rounded-lg border border-gray-300 bg-white py-1.5 pl-3 pr-8 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
          title="Department filter"
        >
          {departments.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All departments' : d}
            </option>
          ))}
        </select>

        {/* Time window filter */}
        <div className="flex rounded-lg border border-gray-300 bg-white p-0.5 text-sm">
          {WINDOWS.map((w) => (
            <button
              key={w}
              onClick={() => setTimeWindow(w)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                timeWindow === w
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {w}d
            </button>
          ))}
        </div>

        {/* Role switcher */}
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          className="rounded-lg border border-gray-300 bg-white py-1.5 pl-3 pr-8 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
          title="Role view"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <div className="ml-1 flex items-center gap-2 border-l border-gray-200 pl-3">
          <div className="hidden text-right sm:block">
            <p className="text-xs font-medium leading-tight text-gray-700">
              {user?.name ?? 'Signed in'}
            </p>
            <p className="text-[11px] leading-tight text-gray-400">{role} view</p>
          </div>
          <button
            onClick={() => void signOut()}
            title="Sign out"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12H3m0 0l4-4m-4 4l4 4M21 4v16" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
