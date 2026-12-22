import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  parentApi,
  type ParentChildInfo,
  type ParentDashboardPayload,
} from "../../services/parent/parent-api";

export type ParentDashboardStats = ParentDashboardPayload["stats"];

type ParentContextValue = {
  schoolName: string;
  parentName: string;
  childrenList: ParentChildInfo[];
  selectedChild: ParentChildInfo | null;
  stats: ParentDashboardStats | null;
  loading: boolean;
  error: string | null;
  selectChild: (registrationNo: string) => void;
  refreshDashboard: (registrationNo?: string) => Promise<void>;
};

const ParentContext = createContext<ParentContextValue | null>(null);

export function getChildFullName(child?: ParentChildInfo | null): string {
  if (!child) return "Student";
  return [child.first_name, child.surname].filter(Boolean).join(" ").trim() || child.registration_no;
}

export function getChildInitials(child?: ParentChildInfo | null): string {
  if (!child) return "ST";
  const a = child.first_name?.[0] ?? "";
  const b = child.surname?.[0] ?? "";
  return (a + b).toUpperCase() || child.registration_no.slice(0, 2).toUpperCase();
}

export function ParentChildrenProvider({ children }: { children: ReactNode }) {
  const [schoolName, setSchoolName] = useState("ShuleBase School");
  const [parentName, setParentName] = useState("Parent");
  const [childrenList, setChildrenList] = useState<ParentChildInfo[]>([]);
  const [selectedChild, setSelectedChild] = useState<ParentChildInfo | null>(null);
  const [stats, setStats] = useState<ParentDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshDashboard = useCallback(async (studentId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await parentApi.getDashboard(studentId);
      setSchoolName(data.school_name || "ShuleBase School");
      setParentName(data.parent_name || "Parent");
      setChildrenList(data.children || []);
      setSelectedChild(data.selected_child || data.children?.[0] || null);
      setStats(data.stats || null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load parent dashboard. Please check your connection."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  const selectChild = useCallback(
    (registrationNo: string) => {
      const match = childrenList.find((c) => c.registration_no === registrationNo);
      if (match) setSelectedChild(match);
      refreshDashboard(registrationNo);
    },
    [childrenList, refreshDashboard]
  );

  const value = useMemo(
    () => ({
      schoolName,
      parentName,
      childrenList,
      selectedChild,
      stats,
      loading,
      error,
      selectChild,
      refreshDashboard,
    }),
    [
      schoolName,
      parentName,
      childrenList,
      selectedChild,
      stats,
      loading,
      error,
      selectChild,
      refreshDashboard,
    ]
  );

  return <ParentContext.Provider value={value}>{children}</ParentContext.Provider>;
}

export function useParentChild() {
  const ctx = useContext(ParentContext);
  if (!ctx) throw new Error("useParentChild must be used inside ParentChildrenProvider");
  return ctx;
}
