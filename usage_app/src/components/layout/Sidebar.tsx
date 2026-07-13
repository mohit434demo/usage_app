import { WORKSPACE_NAME } from '@/data/types';
import { useAppState } from '@/state/AppState';

import { useNav } from './NavContext';
import { NAV_ITEMS } from './navItems';

export function Sidebar() {
  const { section, go } = useNav();
  const { role } = useAppState();
  const items = NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v18h18M7 14l3-3 3 3 4-5" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-semibold leading-tight text-gray-900">
            Report Optimizer
          </p>
          <p className="text-[11px] leading-tight text-gray-400">
            {WORKSPACE_NAME} tenant · all workspaces
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {items.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => go(item.id)}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span className={active ? 'text-blue-600' : 'text-gray-400'}>
                {item.icon({ className: 'h-5 w-5' })}
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium">{item.label}</span>
                <span className="text-[11px] text-gray-400">
                  {item.description}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-gray-100 px-5 py-3">
        <p className="text-[11px] text-gray-400">
          Daily refresh · last synced today
        </p>
      </div>
    </aside>
  );
}
