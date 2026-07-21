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
import {
  type Comment,
  type Connection,
  type Department,
  type GovernanceState,
  type Principal,
  type Report,
} from '@/data/types';
import { useAuth } from '@/hooks/AuthContext';
import {
  addComment,
  applyGovernance,
  deleteComment,
  loadComments,
  loadConnections,
  loadGovernance,
  loadPrincipals,
  loadReports,
  seedEstateIfEmpty,
} from '@/services/estate';

export type Role = 'Admin' | 'Developer' | 'Viewer';
export type TimeWindow = 30 | 60 | 90;

/** Lifecycle of the estate load — `seeding` is the one-time first-run import. */
export type EstateStatus = 'loading' | 'seeding' | 'ready' | 'error';

function governanceToSets(
  governance: Map<string, GovernanceState>
): { flagged: Set<string>; markedForDeletion: Set<string> } {
  const flagged = new Set<string>();
  const markedForDeletion = new Set<string>();
  for (const [reportId, state] of governance) {
    if (state === 'flagged') flagged.add(reportId);
    else if (state === 'marked-for-deletion') markedForDeletion.add(reportId);
  }
  return { flagged, markedForDeletion };
}

interface AppStateValue {
  reports: Report[];
  connections: Connection[];
  status: EstateStatus;
  error: string | null;
  reload: () => void;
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
  /** Comments on a report, oldest first. */
  commentsOf: (reportId: string) => Comment[];
  /** Total comment count for a report. */
  commentCountOf: (reportId: string) => number;
  postComment: (reportId: string, body: string) => Promise<void>;
  removeComment: (reportId: string, commentId: string) => Promise<void>;
  departments: (Department | 'All')[];
}

const AppStateContext = createContext<AppStateValue | undefined>(undefined);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const updatedBy = user?.email ?? user?.name ?? 'unknown';

  const [role, setRole] = useState<Role>('Admin');
  const [department, setDepartment] = useState<Department | 'All'>('All');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>(90);
  const [inactivityDays, setInactivityDays] = useState<number>(
    DEFAULT_INACTIVITY_DAYS
  );

  const [reports, setReports] = useState<Report[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [status, setStatus] = useState<EstateStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [markedForDeletion, setMarkedForDeletion] = useState<Set<string>>(
    new Set()
  );
  const [comments, setComments] = useState<Map<string, Comment[]>>(new Map());

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Load the estate from the backend, seeding it on first run.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError(null);
      setStatus('loading');
      try {
        let reportList = await loadReports();
        if (cancelled) return;

        if (reportList.length === 0) {
          setStatus('seeding');
          await seedEstateIfEmpty();
          if (cancelled) return;
          reportList = await loadReports();
          if (cancelled) return;
        }

        const [loadedConnections, governance, loadedComments] =
          await Promise.all([
            loadConnections(),
            loadGovernance(),
            loadComments(),
          ]);
        if (cancelled) return;

        setReports(reportList);
        setConnections(loadedConnections);
        const sets = governanceToSets(governance);
        setFlagged(sets.flagged);
        setMarkedForDeletion(sets.markedForDeletion);
        setComments(loadedComments);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load estate.');
        setStatus('error');
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const setGovernance = useCallback(
    (ids: string[], state: GovernanceState) => {
      // Optimistic local update.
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
      // Persist server-side; resync from the backend if the write fails.
      applyGovernance(ids, state, updatedBy).catch(() => {
        loadGovernance()
          .then((governance) => {
            const sets = governanceToSets(governance);
            setFlagged(sets.flagged);
            setMarkedForDeletion(sets.markedForDeletion);
          })
          .catch(() => {
            /* leave optimistic state in place */
          });
      });
    },
    [updatedBy]
  );

  const governanceOf = useCallback(
    (id: string): GovernanceState => {
      if (markedForDeletion.has(id)) return 'marked-for-deletion';
      if (flagged.has(id)) return 'flagged';
      return 'none';
    },
    [flagged, markedForDeletion]
  );

  const commentsOf = useCallback(
    (reportId: string): Comment[] => comments.get(reportId) ?? [],
    [comments]
  );

  const commentCountOf = useCallback(
    (reportId: string): number => comments.get(reportId)?.length ?? 0,
    [comments]
  );

  const postComment = useCallback(
    async (reportId: string, body: string) => {
      const trimmed = body.trim();
      if (!trimmed) return;
      const created = await addComment(reportId, trimmed, {
        name: user?.name ?? updatedBy,
        email: user?.email ?? updatedBy,
      });
      setComments((prev) => {
        const next = new Map(prev);
        next.set(reportId, [...(next.get(reportId) ?? []), created]);
        return next;
      });
    },
    [updatedBy, user?.email, user?.name]
  );

  const removeComment = useCallback(
    async (reportId: string, commentId: string) => {
      await deleteComment(commentId);
      setComments((prev) => {
        const next = new Map(prev);
        const list = (next.get(reportId) ?? []).filter(
          (c) => c.id !== commentId
        );
        if (list.length) next.set(reportId, list);
        else next.delete(reportId);
        return next;
      });
    },
    []
  );

  const filteredReports = useMemo(
    () =>
      department === 'All'
        ? reports
        : reports.filter((r) => r.department === department),
    [department, reports]
  );

  const departments = useMemo<(Department | 'All')[]>(() => {
    const set = new Set<Department>();
    reports.forEach((r) => set.add(r.department));
    return ['All', ...[...set].sort()];
  }, [reports]);

  const value: AppStateValue = {
    reports,
    connections,
    status,
    error,
    reload,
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
    commentsOf,
    commentCountOf,
    postComment,
    removeComment,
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
