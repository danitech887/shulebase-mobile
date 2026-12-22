import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/auth-context";
import { resolveMediaUrl } from "@/services/api";
import {
  studentApi,
  type StudentDashboardPayload,
} from "@/services/student/student-api";
import { AiAssistantModal } from "@/components/ai-assistant-modal";

const DEFAULT_TERMS = ["Term 1", "Term 2", "Term 3"];

export default function StudentDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [term, setTerm] = useState("Term 1");
  const [data, setData] = useState<StudentDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const loadDashboard = useCallback(
    async (targetTerm = term, isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await studentApi.getDashboard({ term: targetTerm });
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load student dashboard."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [term]
  );

  useEffect(() => {
    loadDashboard(term);
  }, [term, loadDashboard]);

  const terms = data?.term_choices?.length ? data.term_choices : DEFAULT_TERMS;
  const cycleTerm = () => {
    const idx = terms.indexOf(term);
    setTerm(terms[(idx + 1) % terms.length]);
  };

  const fees = data?.summary?.fees;
  const expected = Number(fees?.expected ?? 0);
  const paid = Number(fees?.paid ?? 0);
  const balance = Number(fees?.balance ?? 0);
  const paidPct = expected > 0 ? Math.min(100, Math.round((paid / expected) * 100)) : 0;

  const attendance = data?.summary?.attendance;
  const attPct = Math.round(attendance?.percentage ?? 0);
  const leaves = data?.summary?.leaves;

  const studentName = data?.student_name || user?.display_name || user?.name || "Student";
  const initials = studentName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const avatarUrl = resolveMediaUrl(data?.profile_image);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadDashboard(term, true)}
          tintColor="#245C3E"
        />
      }
    >
      <View style={styles.schoolBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.schoolTitle}>
            {user?.school_name || "SHULEBASE SCHOOL"}
          </Text>
          <Text style={styles.meta}>
            {studentName}
            {user?.registration_no ? ` • ${user.registration_no}` : ""}
          </Text>
        </View>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || "ST"}</Text>
          </View>
        )}
      </View>

      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>Welcome, {studentName}</Text>
          <Text style={styles.meta}>
            Academic Year {data?.current_year ?? new Date().getFullYear()} — overview of your progress
          </Text>
          {data?.class_teacher ? (
            <Text style={styles.teacherText}>
              Class Teacher: {data.class_teacher}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.termChip} onPress={cycleTerm}>
          <Text style={styles.termText}>{term} ▾</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 28 }} />
      ) : error ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => loadDashboard(term)}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={[styles.card, { borderTopColor: "#16A34A" }]}>
            <Text style={styles.label}>FEE STATUS ({term.toUpperCase()})</Text>
            <Text style={styles.bigVal}>KES {paid.toLocaleString()}</Text>
            <Text style={styles.meta}>of KES {expected.toLocaleString()} expected</Text>
            <View style={styles.track}>
              <View
                style={[styles.fill, { width: `${paidPct}%`, backgroundColor: "#16A34A" }]}
              />
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.paidText}>{paidPct}% paid</Text>
              <Text style={[styles.balText, balance <= 0 && { color: "#16A34A" }]}>
                Balance: KES {balance.toLocaleString()}
              </Text>
            </View>
          </View>

          <View style={[styles.card, { borderTopColor: "#245C3E" }]}>
            <Text style={styles.label}>ATTENDANCE</Text>
            <View style={styles.attRow}>
              <View style={styles.ring}>
                <Text style={styles.ringText}>{attPct}%</Text>
              </View>
              <View style={{ gap: 6 }}>
                <Text style={styles.presentPill}>
                  Present: {attendance?.present ?? 0}
                </Text>
                <Text style={styles.absentPill}>
                  Absent: {attendance?.absent ?? 0}
                </Text>
              </View>
            </View>
          </View>

          <View style={[styles.card, { borderTopColor: "#D97706" }]}>
            <Text style={styles.label}>LEAVE APPLICATIONS</Text>
            <Text style={styles.bigVal}>{leaves?.total ?? 0}</Text>
            <Text style={styles.meta}>Total applications</Text>
            <View style={styles.pillRow}>
              <Text style={styles.okPill}>{leaves?.approved ?? 0} Approved</Text>
              <Text style={styles.waitPill}>{leaves?.pending ?? 0} Pending</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>QUICK NAVIGATION</Text>
            <View style={styles.quickRow}>
              <TouchableOpacity
                style={[styles.quickBtn, { backgroundColor: "#DCFCE7" }]}
                onPress={() => router.push("/student/fees")}
              >
                <Text style={[styles.quickText, { color: "#166534" }]}>
                  Fee Records
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickBtn, { backgroundColor: "#F3F4F6" }]}
                onPress={() => router.push("/student/attendance")}
              >
                <Text style={[styles.quickText, { color: "#1F2937" }]}>
                  Attendance
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickBtn, { backgroundColor: "#DBEAFE" }]}
                onPress={() => router.push("/student/academics")}
              >
                <Text style={[styles.quickText, { color: "#1E40AF" }]}>
                  Academics
                </Text>
              </TouchableOpacity>
            </View>
          </View>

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
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  schoolBar: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  schoolTitle: { fontSize: 15, fontWeight: "800", color: "#1F2937" },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E6F0EA",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImg: { width: 38, height: 38, borderRadius: 19 },
  avatarText: { fontWeight: "800", color: "#245C3E", fontSize: 12 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  teacherText: { fontSize: 12, fontWeight: "700", color: "#374151", marginTop: 2 },
  meta: { fontSize: 12, color: "#6B7280" },
  termChip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  termText: { fontSize: 13, fontWeight: "700", color: "#111827" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    borderTopWidth: 4,
    gap: 6,
  },
  errorText: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
  retryBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#245C3E",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  label: { fontSize: 11, fontWeight: "800", color: "#6B7280", letterSpacing: 0.6 },
  bigVal: { fontSize: 26, fontWeight: "800", color: "#111827" },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
    marginTop: 4,
  },
  fill: { height: "100%" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
  paidText: { fontSize: 12, color: "#4B5563", fontWeight: "600" },
  balText: { fontSize: 12, color: "#DC2626", fontWeight: "700" },
  attRow: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 4 },
  ring: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 7,
    borderColor: "#16A34A",
    justifyContent: "center",
    alignItems: "center",
  },
  ringText: { fontSize: 16, fontWeight: "800", color: "#166534" },
  presentPill: {
    backgroundColor: "#DCFCE7",
    color: "#166534",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    fontSize: 12,
    fontWeight: "700",
  },
  absentPill: {
    backgroundColor: "#FEE2E2",
    color: "#B91C1C",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    fontSize: 12,
    fontWeight: "700",
  },
  pillRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  okPill: {
    backgroundColor: "#DCFCE7",
    color: "#166534",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: "700",
  },
  waitPill: {
    backgroundColor: "#FEF3C7",
    color: "#92400E",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: "700",
  },
  quickRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  quickBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: "center" },
  quickText: { fontSize: 12, fontWeight: "800" },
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
