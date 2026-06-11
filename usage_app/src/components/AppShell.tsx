import { Sidebar } from './layout/Sidebar';
import { TopBar } from './layout/TopBar';
import { useNav } from './layout/NavContext';
import { AskPage } from '@/pages/AskPage';
import { CatalogPage } from '@/pages/CatalogPage';
import { ConnectionsPage } from '@/pages/ConnectionsPage';
import { DuplicationPage } from '@/pages/DuplicationPage';
import { InactiveReportsPage } from '@/pages/InactiveReportsPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { RequestAssistantPage } from '@/pages/RequestAssistantPage';
import { UsageExplorerPage } from '@/pages/UsageExplorerPage';
import { useAppState } from '@/state/AppState';

export function AppShell() {
  const { section } = useNav();
  const { role } = useAppState();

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
