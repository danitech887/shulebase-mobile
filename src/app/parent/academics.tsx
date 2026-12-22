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
import { ChildSwitcherBar } from "@/components/parent/child-switcher-bar";
import {
  getChildFullName,
  useParentChild,
} from "@/components/parent/children-context";
import {
  parentApi,
  type ParentAcademicsPayload,
} from "@/services/parent/parent-api";

const TERMS = ["Term 1", "Term 2", "Term 3"] as const;

export default function ParentAcademicsScreen() {
  const { selectedChild } = useParentChild();
  const [term, setTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [system, setSystem] = useState<"CBA" | "Summative">("CBA");
  const [year] = useState(String(new Date().getFullYear()));
  const [data, setData] = useState<ParentAcademicsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadResults = useCallback(
    async (isPull = false) => {
      if (!selectedChild?.registration_no) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await parentApi.getAcademics({
          student_id: selectedChild.registration_no,
          term,
          year,
          system,
        });
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load academic performance."
        );
        setData(null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedChild?.registration_no, term, year, system]
  );

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const perf = data?.performance ?? [];
  const avgScore =
    perf.length > 0
      ? (perf.reduce((s, p) => s + Number(p.score ?? 0), 0) / perf.length).toFixed(1)
      : "—";
  const best =
    perf.length > 0
      ? [...perf].sort((a, b) => Number(b.score) - Number(a.score))[0]
      : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadResults(true)}
          tintColor="#245C3E"
        />
      }
    >
      <ChildSwitcherBar />

      <Text style={styles.heading}>Academic Performance</Text>
      <Text style={styles.meta}>
        {getChildFullName(selectedChild)} • {term} {year}
      </Text>

      <View style={styles.btnRow}>
        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => setTerm(TERMS[(TERMS.indexOf(term) + 1) % TERMS.length])}
        >
          <Text style={styles.filterText}>{term} ▾</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => setSystem((s) => (s === "CBA" ? "Summative" : "CBA"))}
        >
          <Text style={styles.filterText}>{system} ▾</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
      ) : error ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <>
          <View style={[styles.kpiCard, { borderBottomColor: "#16A34A" }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>AVERAGE SCORE</Text>
              <View style={styles.pillGreenBg}>
                <Text style={styles.pillGreenText}>
                  {term} {year}
                </Text>
              </View>
            </View>
            <Text style={styles.kpiVal}>{avgScore}</Text>
          </View>

          {best && (
            <View style={[styles.kpiCard, { borderBottomColor: "#245C3E" }]}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>BEST SUBJECT</Text>
                <View style={styles.pillGreenBg}>
                  <Text style={styles.pillGreenText}>{best.score} pts</Text>
                </View>
              </View>
              <Text style={styles.kpiVal}>{best.subject}</Text>
            </View>
          )}

          {(data?.class_teacher_comment || data?.headteacher_comment) && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Report Card Remarks</Text>
              {data.class_teacher_comment ? (
                <Text style={styles.commentBox}>
                  Class Teacher: {data.class_teacher_comment}
                </Text>
              ) : null}
              {data.headteacher_comment ? (
                <Text style={styles.commentBox}>
                  Headteacher: {data.headteacher_comment}
                </Text>
              ) : null}
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Subject Performance ({perf.length})</Text>
            {perf.length === 0 ? (
              <Text style={styles.meta}>No results published for {term} {year}.</Text>
            ) : (
              perf.map((sub) => (
                <View key={sub.subject} style={styles.subCard}>
                  <Text style={styles.label}>{sub.subject.toUpperCase()}</Text>
                  <Text style={styles.subScore}>{sub.score}</Text>
                  <View style={styles.rowBetween}>
                    <Text style={styles.band}>{sub.rating}</Text>
                    <Text style={styles.meta}>{sub.remark}</Text>
                  </View>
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
  errorText: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
  btnRow: { flexDirection: "row", gap: 10 },
  filterBtn: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  filterText: { color: "#111827", fontWeight: "700", fontSize: 13 },
  kpiCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    borderBottomWidth: 3,
    gap: 6,
  },
  kpiVal: { fontSize: 24, fontWeight: "800", color: "#111827" },
  label: { fontSize: 11, fontWeight: "800", color: "#6B7280" },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pillGreenBg: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillGreenText: { color: "#166534", fontSize: 11, fontWeight: "700" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  commentBox: {
    fontSize: 12,
    color: "#374151",
    backgroundColor: "#F6F5EE",
    padding: 10,
    borderRadius: 8,
  },
  subCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderBottomWidth: 3,
    borderBottomColor: "#245C3E",
    gap: 4,
  },
  subScore: { fontSize: 22, fontWeight: "800", color: "#111827" },
  band: { fontSize: 13, fontWeight: "800", color: "#166534" },
});
