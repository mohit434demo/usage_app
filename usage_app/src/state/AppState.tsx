import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { DEFAULT_INACTIVITY_DAYS } from '@/data/analytics';
import { REPORTS } from '@/data/sampleData';
import { type Department, type GovernanceState, type Report } from '@/data/types';

export type Role = 'Admin' | 'Developer' | 'Viewer';
export type TimeWindow = 30 | 60 | 90;

const STORAGE_KEY = 'report-optimizer-actions';

interface PersistedActions {
  flagged: string[];
  markedForDeletion: string[];
}

function loadActions(): PersistedActions {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PersistedActions;
  } catch {
    /* ignore */
  }
  return { flagged: [], markedForDeletion: [] };
}

interface AppStateValue {
  reports: Report[];
  role: Role;
  setRole: (r: Role) => void;
  department: Department | 'All';
  setDepartment: (d: Department | 'All') => void;
  timeWindow: TimeWindow;
  setTimeWindow: (t: TimeWindow) => void;
  inactivityDays: number;
  setInactivityDays: (d: number) => void;
  /** Reports filtered by the global department filter. */
  filteredReports: Report[];
  governanceOf: (id: string) => GovernanceState;
  flagged: Set<string>;
  markedForDeletion: Set<string>;
  setGovernance: (ids: string[], state: GovernanceState) => void;
  departments: (Department | 'All')[];
}

const AppStateContext = createContext<AppStateValue | undefined>(undefined);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>('Admin');
  const [department, setDepartment] = useState<Department | 'All'>('All');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>(90);
  const [inactivityDays, setInactivityDays] = useState<number>(
    DEFAULT_INACTIVITY_DAYS
  );

  const initial = loadActions();
  const [flagged, setFlagged] = useState<Set<string>>(
    new Set(initial.flagged)
  );
  const [markedForDeletion, setMarkedForDeletion] = useState<Set<string>>(
    new Set(initial.markedForDeletion)
  );

  useEffect(() => {
    const payload: PersistedActions = {
      flagged: [...flagged],
      markedForDeletion: [...markedForDeletion],
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }, [flagged, markedForDeletion]);

  const setGovernance = useCallback(
    (ids: string[], state: GovernanceState) => {
      setFlagged((prev) => {
        const next = new Set(prev);
        for (const id of ids) {
          if (state === 'flagged') next.add(id);
          else next.delete(id);
        }
        return next;
      });
      setMarkedForDeletion((prev) => {
        const next = new Set(prev);
        for (const id of ids) {
          if (state === 'marked-for-deletion') next.add(id);
          else next.delete(id);
        }
        return next;
      });
    },
    []
  );

  const governanceOf = useCallback(
    (id: string): GovernanceState => {
      if (markedForDeletion.has(id)) return 'marked-for-deletion';
      if (flagged.has(id)) return 'flagged';
      return 'none';
    },
    [flagged, markedForDeletion]
  );

  const filteredReports = useMemo(
    () =>
      department === 'All'
        ? REPORTS
        : REPORTS.filter((r) => r.department === department),
    [department]
  );

  const departments = useMemo<(Department | 'All')[]>(() => {
    const set = new Set<Department>();
    REPORTS.forEach((r) => set.add(r.department));
    return ['All', ...[...set].sort()];
  }, []);

  const value: AppStateValue = {
    reports: REPORTS,
    role,
    setRole,
    department,
    setDepartment,
    timeWindow,
    setTimeWindow,
    inactivityDays,
    setInactivityDays,
    filteredReports,
    governanceOf,
    flagged,
    markedForDeletion,
    setGovernance,
    departments,
  };

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
