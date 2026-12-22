import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  studentApi,
  type StudentAttendancePayload,
} from "@/services/student/student-api";

const TERMS = ["Term 1", "Term 2", "Term 3"] as const;

export default function StudentAttendanceScreen() {
  const [term, setTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [data, setData] = useState<StudentAttendancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAttendance = useCallback(
    async (targetTerm = term, isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await studentApi.getAttendance({ term: targetTerm });
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load attendance record."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [term]
  );

  useEffect(() => {
    loadAttendance(term);
  }, [term, loadAttendance]);

  const present = data?.stats?.present ?? 0;
  const absent = data?.stats?.absent ?? 0;
  const total = present + absent;
  const pct = Math.round(data?.stats?.percentage ?? 0);
  const records = data?.records ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadAttendance(term, true)}
          tintColor="#245C3E"
        />
      }
    >
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.heading}>Attendance Record</Text>
          <Text style={styles.meta}>
            Class Teacher: {data?.class_teacher || "N/A"}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.termChip}
          onPress={() => setTerm(TERMS[(TERMS.indexOf(term) + 1) % TERMS.length])}
        >
          <Text style={styles.termText}>{term} ▾</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 28 }} />
      ) : error ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <View style={styles.summaryRow}>
              <View style={styles.ring}>
                <Text style={styles.ringText}>{pct}%</Text>
                <Text style={styles.ringSub}>Attendance</Text>
              </View>
              <View style={styles.summaryStats}>
                <Text style={styles.label}>PRESENT DAYS</Text>
                <Text style={styles.green}>{present}</Text>
                <Text style={[styles.label, styles.mt8]}>ABSENT DAYS</Text>
                <Text style={styles.red}>{absent}</Text>
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${pct}%` }]} />
            </View>
          </View>

          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, styles.kpiGreen]}>
              <Text style={styles.label}>TOTAL</Text>
              <Text style={styles.dark}>{total}</Text>
            </View>
            <View style={[styles.kpiCard, styles.kpiGreen]}>
              <Text style={styles.label}>PRESENT</Text>
              <Text style={styles.dark}>{present}</Text>
            </View>
            <View style={[styles.kpiCard, styles.kpiRed]}>
              <Text style={styles.label}>ABSENT</Text>
              <Text style={styles.dark}>{absent}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>DAILY RECORDS</Text>
              <View style={styles.legendRow}>
                <Text style={styles.legendGreen}>■ Present</Text>
                <Text style={styles.legendRed}>■ Absent</Text>
              </View>
            </View>

            {records.length === 0 ? (
              <Text style={styles.meta}>No attendance records for {term}.</Text>
            ) : (
              <View style={styles.grid}>
                {records.map((item, idx) => {
                  const isPresent = item.status === "Present";
                  const dayNum = item.date?.slice(-2) ?? String(idx + 1);
                  return (
                    <View
                      key={`${item.date}-${idx}`}
                      style={[
                        styles.dayCell,
                        isPresent ? styles.dayPresent : styles.dayAbsent,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          isPresent
                            ? styles.dayPresentText
                            : styles.dayAbsentText,
                        ]}
                      >
                        {dayNum}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  meta: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  errorText: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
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
    gap: 12,
  },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 18 },
  summaryStats: { flex: 1 },
  ring: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 10,
    borderColor: "#3D6B4F",
    justifyContent: "center",
    alignItems: "center",
  },
  ringText: { fontSize: 18, fontWeight: "800", color: "#245C3E" },
  ringSub: { fontSize: 10, color: "#6B7280" },
  label: { fontSize: 11, fontWeight: "800", color: "#6B7280", letterSpacing: 0.6 },
  mt8: { marginTop: 8 },
  green: { fontSize: 22, fontWeight: "800", color: "#16A34A" },
  red: { fontSize: 22, fontWeight: "800", color: "#EF4444" },
  dark: { fontSize: 22, fontWeight: "800", color: "#111827", marginTop: 4 },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
  },
  fill: { height: "100%", backgroundColor: "#16A34A" },
  kpiRow: { flexDirection: "row", gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    borderTopWidth: 3,
  },
  kpiGreen: { borderTopColor: "#245C3E" },
  kpiRed: { borderTopColor: "#EF4444" },
  legendRow: { flexDirection: "row", gap: 8 },
  legendGreen: { fontSize: 11, color: "#166534", fontWeight: "700" },
  legendRed: { fontSize: 11, color: "#B91C1C", fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -3 },
  dayCell: {
    width: 34,
    height: 34,
    margin: 3,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  dayPresent: { backgroundColor: "#DCFCE7" },
  dayAbsent: { backgroundColor: "#FEE2E2" },
  dayText: { fontSize: 12, fontWeight: "700" },
  dayPresentText: { color: "#166534" },
  dayAbsentText: { color: "#B91C1C" },
});
