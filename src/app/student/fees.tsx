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
  type StudentFeesPayload,
} from "@/services/student/student-api";

const TERMS = ["Term 1", "Term 2", "Term 3"] as const;

export default function StudentFeesScreen() {
  const [term, setTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [data, setData] = useState<StudentFeesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFees = useCallback(
    async (targetTerm = term, isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await studentApi.getFees({ term: targetTerm });
        setData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load fee records.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [term]
  );

  useEffect(() => {
    loadFees(term);
  }, [term, loadFees]);

  const expected = Number(data?.expected_fee ?? 0);
  const paid = Number(data?.total_paid ?? 0);
  const balance = Number(data?.balance ?? 0);
  const paidPct = expected > 0 ? Math.min(100, Math.round((paid / expected) * 100)) : 0;
  const history = data?.history ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadFees(term, true)}
          tintColor="#245C3E"
        />
      }
    >
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.heading}>Fee Records</Text>
          <Text style={styles.meta}>Track your school fee payments</Text>
        </View>
        <TouchableOpacity
          style={styles.chip}
          onPress={() => setTerm(TERMS[(TERMS.indexOf(term) + 1) % TERMS.length])}
        >
          <Text style={styles.chipText}>{term} ▾</Text>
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
              <View
                style={[
                  styles.donut,
                  { borderColor: paidPct >= 100 ? "#16A34A" : paidPct >= 50 ? "#D97706" : "#EF4444" },
                ]}
              >
                <Text style={styles.donutNum}>{paidPct}%</Text>
                <Text style={styles.donutSub}>Paid</Text>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.label}>EXPECTED FEE</Text>
                <Text style={styles.valDark}>KES {expected.toLocaleString()}</Text>
                <Text style={styles.label}>TOTAL PAID</Text>
                <Text style={styles.valGreen}>KES {paid.toLocaleString()}</Text>
                <Text style={styles.label}>BALANCE</Text>
                <Text style={[styles.valRed, balance <= 0 && { color: "#16A34A" }]}>
                  KES {balance.toLocaleString()}
                </Text>
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${paidPct}%` }]} />
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>PAYMENT HISTORY</Text>
              <Text style={styles.meta}>{history.length} records</Text>
            </View>
            {history.length === 0 ? (
              <Text style={styles.meta}>No confirmed payments recorded for {term}.</Text>
            ) : (
              history.map((f, idx) => (
                <View key={f.id} style={styles.txRow}>
                  <Text style={styles.txText}>#{idx + 1}</Text>
                  <Text style={styles.txText}>{f.date}</Text>
                  <Text style={styles.termBadge}>{f.term}</Text>
                  <Text style={styles.txAmt}>
                    KES {Number(f.amount).toLocaleString()}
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
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  meta: { fontSize: 12, color: "#6B7280" },
  chip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "700", color: "#111827" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 10,
  },
  errorText: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  donut: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  donutNum: { fontSize: 18, fontWeight: "800", color: "#111827" },
  donutSub: { fontSize: 11, color: "#6B7280" },
  label: { fontSize: 11, fontWeight: "800", color: "#6B7280", letterSpacing: 0.6 },
  valDark: { fontSize: 20, fontWeight: "800", color: "#111827" },
  valGreen: { fontSize: 18, fontWeight: "800", color: "#16A34A" },
  valRed: { fontSize: 18, fontWeight: "800", color: "#EF4444" },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
  },
  fill: { height: "100%", backgroundColor: "#16A34A" },
  txRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    gap: 6,
  },
  txText: { fontSize: 13, color: "#111827", fontWeight: "600" },
  txAmt: { fontSize: 13, color: "#16A34A", fontWeight: "800" },
  termBadge: {
    backgroundColor: "#DCFCE7",
    color: "#166534",
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
});
