import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/auth-context";
import { teachersApi } from "@/services/teacher/teacher-api";
import { AiAssistantModal } from "@/components/ai-assistant-modal";

type TeacherProfile = {
  registration_no: string;
  date_of_registration?: string;
  first_name: string;
  second_name?: string;
  surname: string;
  gender?: string;
  phone?: string;
  email?: string;
  address?: string;
  school?: number;
};

type SubjectPerformance = {
  subject: string;
  summative_avg: number;
  formative_avg: number;
};

type SubjectProgressItem = {
  subject: string;
  grade: string;
  stream: string;
  completed: number;
  total: number;
  percent: number;
};

type AttendanceTrendPoint = {
  date: string;
  present: number;
  absent: number;
  rate: number | null;
};

type TeacherDashboardPayload = {
  teacher?: TeacherProfile;
  is_class_teacher?: boolean;
  subjects?: string[];
  performance?: SubjectPerformance[];
  subject_progress?: SubjectProgressItem[];
  present_today?: number;
  absent_today?: number;
  total_students?: number;
  completed?: number;
  ongoing?: number;
  attendance_rate?: number | null;
  attendance_by_term?: Record<string, number | null>;
  attendance_trend?: AttendanceTrendPoint[];
};

const formatRate = (value: number | null | undefined) => {
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
};

export default function TeacherDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [data, setData] = useState<TeacherDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const loadDashboard = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const payload = (await teachersApi.getDashboard()) as TeacherDashboardPayload;
      setData(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load teacher dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const teacherName = useMemo(() => {
    const t = data?.teacher;
    if (t) {
      return [t.first_name, t.second_name, t.surname].filter(Boolean).join(" ");
    }
    return user?.display_name ?? user?.name ?? "Teacher";
  }, [data?.teacher, user?.display_name, user?.name]);

  const termEntries = useMemo(() => {
    const byTerm = data?.attendance_by_term ?? {};
    return Object.entries(byTerm);
  }, [data?.attendance_by_term]);

  const recentTrend = useMemo(() => {
    return (data?.attendance_trend ?? []).slice(-5).reverse();
  }, [data?.attendance_trend]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadDashboard(true)}
          tintColor="#245C3E"
        />
      }
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>
              {data?.teacher?.registration_no ?? "TEACHER PORTAL"}
            </Text>
            <Text style={styles.heading}>Welcome, {teacherName}</Text>
            <Text style={styles.subMeta}>
              {data?.is_class_teacher ? "Class Teacher" : "Subject Teacher"}
              {user?.school_name ? ` • ${user.school_name}` : ""}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => loadDashboard(true)}
            disabled={refreshing || loading}
          >
            <Ionicons name="refresh" size={18} color="#245C3E" />
          </TouchableOpacity>
        </View>

        {data?.subjects && data.subjects.length > 0 && (
          <View style={styles.chipRow}>
            {data.subjects.map((subj) => (
              <View key={subj} style={styles.chip}>
                <Text style={styles.chipText}>{subj}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 28 }} />
      ) : error ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => loadDashboard(false)}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{data?.total_students ?? 0}</Text>
              <Text style={styles.kpiLabel}>STUDENTS</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{data?.present_today ?? 0}</Text>
              <Text style={styles.kpiLabel}>PRESENT TODAY</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, styles.absentVal]}>
                {data?.absent_today ?? 0}
              </Text>
              <Text style={styles.kpiLabel}>ABSENT TODAY</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>
                {formatRate(data?.attendance_rate)}
              </Text>
              <Text style={styles.kpiLabel}>ATTENDANCE</Text>
            </View>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => router.push("/teacher/attendance")}
            >
              <Ionicons name="checkmark-done-outline" size={18} color="#FFFFFF" />
              <Text style={styles.actionText}>Mark Attendance</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.secondaryActionBtn]}
              onPress={() => router.push("/teacher/academics")}
            >
              <Ionicons name="book-outline" size={18} color="#245C3E" />
              <Text style={[styles.actionText, styles.secondaryActionText]}>
                Academics
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Subject Performance</Text>
            {!data?.performance?.length ? (
              <Text style={styles.muted}>No subject averages recorded yet.</Text>
            ) : (
              data.performance.map((item) => (
                <View key={item.subject} style={styles.perfRow}>
                  <Text style={styles.perfSubject}>{item.subject}</Text>
                  <View style={styles.perfMetrics}>
                    <Text style={styles.perfBadge}>
                      Formative: {item.formative_avg}
                    </Text>
                    <Text style={styles.perfBadge}>
                      Summative: {item.summative_avg}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {data?.subject_progress && data.subject_progress.length > 0 && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Teaching Progress</Text>
                <Text style={styles.muted}>
                  {data.completed ?? 0} Done • {data.ongoing ?? 0} Ongoing
                </Text>
              </View>
              {data.subject_progress.map((sp) => (
                <View
                  key={`${sp.grade}-${sp.stream}-${sp.subject}`}
                  style={styles.progressItem}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.perfSubject}>
                      {sp.subject} ({sp.grade} {sp.stream})
                    </Text>
                    <Text style={styles.trendRate}>{sp.percent}%</Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.min(100, Math.max(0, sp.percent))}%` },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}

          {termEntries.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Attendance by Term</Text>
              <View style={styles.termRow}>
                {termEntries.map(([term, rate]) => (
                  <View key={term} style={styles.termBox}>
                    <Text style={styles.termLabel}>{term}</Text>
                    <Text style={styles.termVal}>{formatRate(rate)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {recentTrend.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Recent Attendance Trend</Text>
              {recentTrend.map((point) => (
                <View key={point.date} style={styles.trendRow}>
                  <Text style={styles.trendDate}>{point.date}</Text>
                  <Text style={styles.trendMeta}>
                    P: {point.present} • A: {point.absent}
                  </Text>
                  <Text style={styles.trendRate}>{formatRate(point.rate)}</Text>
                </View>
              ))}
            </View>
          )}

          <TouchableOpacity style={styles.aiPill} onPress={() => setAiOpen(true)}>
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
            <Text style={styles.aiText}>ShuleBase AI</Text>
          </TouchableOpacity>
        </>
      )}

      <AiAssistantModal visible={aiOpen} onClose={() => setAiOpen(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    gap: 10,
  },
  heroTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    color: "#245C3E",
    letterSpacing: 0.7,
  },
  heading: { fontSize: 21, fontWeight: "800", color: "#111827", marginTop: 2 },
  subMeta: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EEF5F0",
    alignItems: "center",
    justifyContent: "center",
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    backgroundColor: "#EEF5F0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  chipText: { fontSize: 12, fontWeight: "700", color: "#245C3E" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  kpiCard: {
    width: "48.6%",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    gap: 4,
  },
  kpiVal: { fontSize: 22, fontWeight: "800", color: "#245C3E" },
  absentVal: { color: "#B91C1C" },
  kpiLabel: { fontSize: 10, fontWeight: "700", color: "#6B7280", letterSpacing: 0.5 },
  actionsRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#245C3E",
    paddingVertical: 12,
    borderRadius: 10,
  },
  secondaryActionBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#245C3E",
  },
  actionText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  secondaryActionText: { color: "#245C3E" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    gap: 10,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#111827" },
  muted: { fontSize: 12, color: "#6B7280" },
  errorText: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
  retryBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#245C3E",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  perfRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    gap: 8,
  },
  perfSubject: { fontSize: 13, fontWeight: "700", color: "#111827", flexShrink: 1 },
  perfMetrics: { flexDirection: "row", gap: 6 },
  perfBadge: {
    fontSize: 11,
    fontWeight: "600",
    color: "#374151",
    backgroundColor: "#F6F5EE",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  progressItem: { gap: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  track: { height: 6, borderRadius: 999, backgroundColor: "#E5E7EB", overflow: "hidden" },
  fill: { height: "100%", backgroundColor: "#245C3E" },
  termRow: { flexDirection: "row", gap: 8 },
  termBox: {
    flex: 1,
    backgroundColor: "#F6F5EE",
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
    gap: 2,
  },
  termLabel: { fontSize: 11, fontWeight: "700", color: "#6B7280" },
  termVal: { fontSize: 15, fontWeight: "800", color: "#245C3E" },
  trendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  trendDate: { fontSize: 12, fontWeight: "700", color: "#111827" },
  trendMeta: { fontSize: 12, color: "#6B7280" },
  trendRate: { fontSize: 12, fontWeight: "800", color: "#245C3E" },
  aiPill: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#245C3E",
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
  },
  aiText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
});
