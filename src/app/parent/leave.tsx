import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
  type ParentLeaveRecord,
} from "@/services/parent/parent-api";

const TERMS = ["Term 1", "Term 2", "Term 3"] as const;
const REASONS = ["Sick", "Family Emergency", "Medical Checkup", "Other Reason"] as const;

export default function ParentLeaveScreen() {
  const { selectedChild } = useParentChild();
  const [leaves, setLeaves] = useState<ParentLeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]>("Sick");
  const [otherReason, setOtherReason] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [returnDate, setReturnDate] = useState("");
  const [term, setTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [submitting, setSubmitting] = useState(false);

  const loadLeaves = useCallback(
    async (isPull = false) => {
      if (!selectedChild?.registration_no) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await parentApi.getLeaves(selectedChild.registration_no);
        setLeaves(Array.isArray(res) ? res : []);
      } catch {
        setLeaves([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedChild?.registration_no]
  );

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const submit = async () => {
    if (!selectedChild) return;
    if (!startDate.trim()) {
      Alert.alert("Missing Date", "Enter the date of leave (YYYY-MM-DD).");
      return;
    }
    setSubmitting(true);
    try {
      await parentApi.applyLeave(selectedChild.registration_no, {
        reason,
        other_reason: otherReason.trim() || undefined,
        date_of_leave: startDate.trim(),
        return_date: returnDate.trim() || undefined,
        term,
      });
      Alert.alert("Submitted", "Leave request submitted successfully.");
      setOtherReason("");
      setReturnDate("");
      setShowForm(false);
      await loadLeaves(true);
    } catch (err) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Could not submit leave request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const total = leaves.length;
  const approved = leaves.filter((l) => l.status === "approved").length;
  const pending = leaves.filter((l) => l.status === "pending").length;
  const rate = total > 0 ? Math.round((approved / total) * 100) : 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadLeaves(true)}
          tintColor="#245C3E"
        />
      }
    >
      <ChildSwitcherBar />

      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>Leave Applications</Text>
          <Text style={styles.meta}>
            Apply and track leave for {getChildFullName(selectedChild)}
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowForm((v) => !v)}>
          <Text style={styles.addText}>{showForm ? "Close" : "+ Apply Leave"}</Text>
        </TouchableOpacity>
      </View>

      {showForm && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            New Leave Request ({getChildFullName(selectedChild)})
          </Text>
          <TouchableOpacity
            style={styles.input}
            onPress={() =>
              setReason(REASONS[(REASONS.indexOf(reason) + 1) % REASONS.length])
            }
          >
            <Text style={styles.selectText}>Reason: {reason} ▾</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.input}
            onPress={() => setTerm(TERMS[(TERMS.indexOf(term) + 1) % TERMS.length])}
          >
            <Text style={styles.selectText}>Term: {term} ▾</Text>
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            placeholder="Start Date (YYYY-MM-DD)"
            value={startDate}
            onChangeText={setStartDate}
          />
          <TextInput
            style={styles.input}
            placeholder="Return Date (YYYY-MM-DD, optional)"
            value={returnDate}
            onChangeText={setReturnDate}
          />
          <TextInput
            style={[styles.input, { height: 74, textAlignVertical: "top" }]}
            placeholder="Additional details..."
            multiline
            value={otherReason}
            onChangeText={setOtherReason}
          />
          <TouchableOpacity
            style={styles.submitBtn}
            onPress={submit}
            disabled={submitting}
          >
            <Text style={styles.submitText}>
              {submitting ? "Submitting..." : "Submit Request"}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={[styles.kpiCard, { borderBottomColor: "#245C3E" }]}>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>TOTAL LEAVES</Text>
          <View style={styles.pillNeutralBg}>
            <Text style={styles.pillNeutralText}>All time</Text>
          </View>
        </View>
        <Text style={styles.kpiVal}>{total}</Text>
      </View>

      <View style={[styles.kpiCard, { borderBottomColor: "#16A34A" }]}>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>APPROVED</Text>
          <View style={styles.pillGreenBg}>
            <Text style={styles.pillGreenText}>{rate}% rate</Text>
          </View>
        </View>
        <Text style={styles.kpiVal}>{approved}</Text>
      </View>

      <View style={[styles.kpiCard, { borderBottomColor: "#D97706" }]}>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>PENDING</Text>
          <View style={styles.pillAmberBg}>
            <Text style={styles.pillAmberText}>
              {pending === 0 ? "None" : "Awaiting"}
            </Text>
          </View>
        </View>
        <Text style={styles.kpiVal}>{pending}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Leave History</Text>
        {loading ? (
          <ActivityIndicator color="#245C3E" />
        ) : leaves.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.meta}>No leave records found for this child.</Text>
          </View>
        ) : (
          leaves.map((lv) => (
            <View key={lv.id} style={styles.leaveRow}>
              <View style={styles.rowBetween}>
                <Text style={styles.selectText}>
                  {lv.startDate || "—"}
                  {lv.endDate ? ` → ${lv.endDate}` : ""}
                </Text>
                <View
                  style={
                    lv.status === "approved"
                      ? styles.pillGreenBg
                      : lv.status === "rejected"
                        ? styles.pillRedBg
                        : styles.pillAmberBg
                  }
                >
                  <Text
                    style={
                      lv.status === "approved"
                        ? styles.pillGreenText
                        : lv.status === "rejected"
                          ? styles.pillRedText
                          : styles.pillAmberText
                    }
                  >
                    {lv.status}
                  </Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {lv.reason || "Leave"}
                {lv.otherReason ? ` — ${lv.otherReason}` : ""}
              </Text>
            </View>
          ))
        )}
      </View>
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
  meta: { fontSize: 12, color: "#6B7280" },
  addBtn: {
    backgroundColor: "#2F6F4E",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  selectText: { fontSize: 13, fontWeight: "700", color: "#111827" },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#111827",
  },
  submitBtn: {
    backgroundColor: "#2F6F4E",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  submitText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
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
  pillNeutralBg: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillNeutralText: { color: "#374151", fontSize: 11, fontWeight: "700" },
  pillGreenBg: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillGreenText: { color: "#166534", fontSize: 11, fontWeight: "700" },
  pillAmberBg: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillAmberText: { color: "#92400E", fontSize: 11, fontWeight: "700" },
  pillRedBg: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillRedText: { color: "#B91C1C", fontSize: 11, fontWeight: "700" },
  emptyBox: { paddingVertical: 20, alignItems: "center" },
  leaveRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    gap: 4,
  },
});
