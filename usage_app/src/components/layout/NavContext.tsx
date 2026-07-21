import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Section =
  | 'overview'
  | 'usage'
  | 'inactive'
  | 'catalog'
  | 'duplication'
  | 'access'
  | 'connections'
  | 'request'
  | 'ask';

interface NavOptions {
  reportId?: string;
  query?: string;
}

interface NavValue {
  section: Section;
  focusReportId?: string;
  askQuery?: string;
  go: (section: Section, opts?: NavOptions) => void;
  clearFocus: () => void;
}

const NavContext = createContext<NavValue | undefined>(undefined);

export function NavProvider({ children }: { children: ReactNode }) {
  const [section, setSection] = useState<Section>('overview');
  const [focusReportId, setFocusReportId] = useState<string | undefined>();
  const [askQuery, setAskQuery] = useState<string | undefined>();

  const go = useCallback((next: Section, opts?: NavOptions) => {
    setSection(next);
    setFocusReportId(opts?.reportId);
    if (next === 'ask') setAskQuery(opts?.query);
    window.scrollTo({ top: 0 });
  }, []);

  const clearFocus = useCallback(() => setFocusReportId(undefined), []);

  const value = useMemo(
    () => ({ section, focusReportId, askQuery, go, clearFocus }),
    [section, focusReportId, askQuery, go, clearFocus]
  );

  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNav(): NavValue {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error('useNav must be used within NavProvider');
  return ctx;
}
