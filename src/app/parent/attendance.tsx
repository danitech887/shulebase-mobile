import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ChildSwitcherBar } from "@/components/parent/child-switcher-bar";
import {
  getChildFullName,
  useParentChild,
} from "@/components/parent/children-context";
import {
  parentApi,
  type ParentAttendanceRecord,
} from "@/services/parent/parent-api";

export default function ParentAttendanceScreen() {
  const { selectedChild } = useParentChild();
  const [records, setRecords] = useState<ParentAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAttendance = useCallback(
    async (isPull = false) => {
      if (!selectedChild?.registration_no) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await parentApi.getAttendance(selectedChild.registration_no);
        setRecords(Array.isArray(res) ? res : []);
      } catch {
        setRecords([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedChild?.registration_no]
  );

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const total = records.length;
  const present = records.filter((r) => r.status === "Present").length;
  const absent = total - present;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadAttendance(true)}
          tintColor="#245C3E"
        />
      }
    >
      <ChildSwitcherBar />

      <Text style={styles.heading}>Attendance</Text>
      <Text style={styles.meta}>
        {getChildFullName(selectedChild)} • Daily attendance records
      </Text>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={styles.grid}>
            <View style={[styles.kpiCard, { borderBottomColor: "#16A34A" }]}>
              <Text style={styles.kpiVal}>{rate}%</Text>
              <Text style={styles.label}>ATTENDANCE RATE</Text>
            </View>
            <View style={[styles.kpiCard, { borderBottomColor: "#16A34A" }]}>
              <Text style={styles.kpiVal}>{present}</Text>
              <Text style={styles.label}>DAYS PRESENT</Text>
            </View>
            <View style={[styles.kpiCard, { borderBottomColor: "#EF4444" }]}>
              <Text style={styles.kpiVal}>{absent}</Text>
              <Text style={styles.label}>DAYS ABSENT</Text>
            </View>
            <View style={[styles.kpiCard, { borderBottomColor: "#245C3E" }]}>
              <Text style={styles.kpiVal}>{total}</Text>
              <Text style={styles.label}>TOTAL DAYS</Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Overall Progress</Text>
              <View style={styles.badgeGreenBg}>
                <Text style={styles.badgeGreenText}>
                  {rate >= 80 ? "On Track" : "Needs Attention"}
                </Text>
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${rate}%` }]} />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Daily Records ({records.length})</Text>
            {records.length === 0 ? (
              <Text style={styles.meta}>No attendance records recorded yet.</Text>
            ) : (
              records.slice(0, 30).map((r) => (
                <View key={r.id} style={styles.recordRow}>
                  <View>
                    <Text style={styles.bold}>{r.date_of_attendance}</Text>
                    <Text style={styles.meta}>
                      {r.term} • {r.year}
                    </Text>
                  </View>
                  <Text
                    style={
                      r.status === "Present"
                        ? styles.statusPresent
                        : styles.statusAbsent
                    }
                  >
                    {r.status}
                  </Text>
                </View>
              ))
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
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  meta: { fontSize: 12, color: "#6B7280" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  kpiCard: {
    width: "48.5%",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    borderBottomWidth: 3,
    alignItems: "center",
    gap: 6,
  },
  kpiVal: { fontSize: 24, fontWeight: "800", color: "#111827" },
  label: { fontSize: 10, fontWeight: "800", color: "#6B7280" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badgeGreenBg: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeGreenText: { color: "#166534", fontSize: 11, fontWeight: "700" },
  bold: { fontSize: 13, fontWeight: "800", color: "#111827" },
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
  },
  fill: { height: "100%", backgroundColor: "#16A34A" },
  recordRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  statusPresent: {
    backgroundColor: "#DCFCE7",
    color: "#166534",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusAbsent: {
    backgroundColor: "#FEE2E2",
    color: "#B91C1C",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
});
