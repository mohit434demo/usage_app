import { Sidebar } from './layout/Sidebar';
import { TopBar } from './layout/TopBar';
import { useNav } from './layout/NavContext';
import { AskPage } from '@/pages/AskPage';
import { AccessPage } from '@/pages/AccessPage';
import { CatalogPage } from '@/pages/CatalogPage';
import { ConnectionsPage } from '@/pages/ConnectionsPage';
import { DuplicationPage } from '@/pages/DuplicationPage';
import { InactiveReportsPage } from '@/pages/InactiveReportsPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { RequestAssistantPage } from '@/pages/RequestAssistantPage';
import { UsageExplorerPage } from '@/pages/UsageExplorerPage';
import { type EstateStatus, useAppState } from '@/state/AppState';

/** Full-screen state shown while the tenant estate loads, seeds, or errors. */
function EstateGate({
  status,
  error,
  onRetry,
}: {
  status: EstateStatus;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="flex h-screen items-center justify-center bg-gray-50 px-6 text-center">
      <div className="max-w-md">
        {status === 'error' ? (
          <>
            <div className="mb-2 text-lg font-semibold text-gray-900">
              Couldn’t load the estate
            </div>
            <p className="mb-4 text-sm text-gray-500">
              {error ?? 'Something went wrong talking to the backend.'}
            </p>
            <button
              onClick={onRetry}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Retry
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-indigo-600" />
            <div className="text-sm font-medium text-gray-700">
              {status === 'seeding'
                ? 'Preparing the tenant estate for first use…'
                : 'Loading the tenant estate…'}
            </div>
            {status === 'seeding' && (
              <p className="mt-1 text-xs text-gray-500">
                Populating reports, dashboards, and connections. This runs once.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function AppShell() {
  const { section } = useNav();
  const { role, status, error, reload } = useAppState();

  if (status !== 'ready') {
    return <EstateGate status={status} error={error} onRetry={reload} />;
  }

  const renderSection = () => {
    switch (section) {
      case 'overview':
        return <OverviewPage />;
      case 'usage':
        return <UsageExplorerPage />;
      case 'inactive':
        // Cleanup/bulk governance is Admin-only.
        return role === 'Admin' ? <InactiveReportsPage /> : <OverviewPage />;
      case 'catalog':
        return <CatalogPage />;
      case 'duplication':
        return <DuplicationPage />;
      case 'access':
        // Access review is Admin/Developer only (matches nav item roles).
        return role === 'Viewer' ? <OverviewPage /> : <AccessPage />;
      case 'connections':
        return role === 'Viewer' ? <OverviewPage /> : <ConnectionsPage />;
      case 'request':
        return role === 'Viewer' ? <OverviewPage /> : <RequestAssistantPage />;
      case 'ask':
        return <AskPage />;
      default:
        return <OverviewPage />;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 text-gray-900">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto max-w-7xl">{renderSection()}</div>
        </main>
      </div>
    </div>
  );
}
