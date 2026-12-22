import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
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
  type ParentFeesPayload,
} from "@/services/parent/parent-api";

const TERMS = ["Term 1", "Term 2", "Term 3"] as const;
const PAYMENT_MODES = ["M-Pesa", "Bank Deposit", "Cheque", "Cash"] as const;

function formatKes(amount: number | string | null | undefined): string {
  return `Ksh ${Number(amount ?? 0).toLocaleString()}`;
}

export default function ParentFeesScreen() {
  const { selectedChild } = useParentChild();
  const [filter, setFilter] = useState<"Confirmed" | "Pending">("Confirmed");
  const [data, setData] = useState<ParentFeesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // M-Pesa STK Push modal
  const [mpesaOpen, setMpesaOpen] = useState(false);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [mpesaAmount, setMpesaAmount] = useState("");
  const [mpesaTerm, setMpesaTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [mpesaSubmitting, setMpesaSubmitting] = useState(false);

  // Report manual payment modal
  const [reportOpen, setReportOpen] = useState(false);
  const [mode, setMode] = useState<(typeof PAYMENT_MODES)[number]>("M-Pesa");
  const [txCode, setTxCode] = useState("");
  const [amount, setAmount] = useState("");
  const [term, setTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [reporting, setReporting] = useState(false);

  const loadFees = useCallback(
    async (isPull = false) => {
      if (!selectedChild?.registration_no) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await parentApi.getFees(selectedChild.registration_no);
        setData(res);
      } catch (err) {
        Alert.alert(
          "Error",
          err instanceof Error ? err.message : "Could not load fee records."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedChild?.registration_no]
  );

  useEffect(() => {
    loadFees();
  }, [loadFees]);

  const handleMpesaPush = async () => {
    if (!selectedChild) return;
    if (!mpesaPhone.trim() || !mpesaAmount.trim()) {
      Alert.alert("Missing Fields", "Enter phone number and amount.");
      return;
    }
    setMpesaSubmitting(true);
    try {
      const res = await parentApi.initiateMpesa(selectedChild.registration_no, {
        phone: mpesaPhone.trim(),
        amount: mpesaAmount.trim(),
        term: mpesaTerm,
      });
      Alert.alert(
        "M-Pesa Request Sent",
        `${res.message}\n\nCheck your phone to complete payment.`
      );
      setMpesaOpen(false);
      setMpesaAmount("");
      await loadFees(true);
    } catch (err) {
      Alert.alert(
        "M-Pesa Failed",
        err instanceof Error ? err.message : "Could not initiate M-Pesa payment."
      );
    } finally {
      setMpesaSubmitting(false);
    }
  };

  const handleReportPayment = async () => {
    if (!selectedChild) return;
    if (!txCode.trim() || !amount.trim() || !payDate.trim()) {
      Alert.alert(
        "Missing Fields",
        "Enter transaction code, amount, and date (YYYY-MM-DD)."
      );
      return;
    }
    setReporting(true);
    try {
      await parentApi.reportPayment(selectedChild.registration_no, {
        mode_of_payment: mode,
        transaction_code: txCode.trim(),
        amount: amount.trim(),
        date_of_payment: payDate.trim(),
        term,
      });
      Alert.alert("Submitted", "Payment reported for bursar verification.");
      setReportOpen(false);
      setTxCode("");
      setAmount("");
      await loadFees(true);
    } catch (err) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Could not report payment."
      );
    } finally {
      setReporting(false);
    }
  };

  const confirmed = data?.confirmed ?? [];
  const pending = data?.pending ?? [];
  const totalPaid = Number(data?.summary?.total_paid ?? 0);
  const expected = Number(data?.expected_fee ?? 0);
  const balance = Math.max(0, expected - totalPaid);
  const pendingTotal = pending.reduce((sum, r) => sum + Number(r.amount ?? 0), 0);
  const activeList = filter === "Confirmed" ? confirmed : pending;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadFees(true)}
          tintColor="#245C3E"
        />
      }
    >
      <ChildSwitcherBar />

      <Text style={styles.heading}>Fee Payments</Text>
      <Text style={styles.meta}>
        {getChildFullName(selectedChild)} ({selectedChild?.registration_no ?? "—"})
      </Text>

      <View style={styles.btnRow}>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => setMpesaOpen(true)}>
          <Text style={styles.primaryText}>Pay with M-Pesa</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => setReportOpen(true)}>
          <Text style={styles.secondaryText}>+ Report Payment</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={[styles.kpiCard, styles.borderGreen]}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>TOTAL CONFIRMED</Text>
              <View style={styles.pillGreenBg}>
                <Text style={styles.pillGreenText}>{confirmed.length} payments</Text>
              </View>
            </View>
            <Text style={styles.kpiVal}>{formatKes(totalPaid)}</Text>
            <Text style={styles.meta}>
              Expected: {formatKes(expected)} • Balance: {formatKes(balance)}
            </Text>
          </View>

          <View style={[styles.kpiCard, styles.borderAmber]}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>PENDING / OTHER</Text>
              <View style={styles.pillAmberBg}>
                <Text style={styles.pillAmberText}>{pending.length} records</Text>
              </View>
            </View>
            <Text style={styles.kpiVal}>{formatKes(pendingTotal)}</Text>
          </View>

          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.filterBtn, filter === "Confirmed" && styles.filterActive]}
              onPress={() => setFilter("Confirmed")}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === "Confirmed" && styles.filterTextActive,
                ]}
              >
                Confirmed ({confirmed.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterBtn, filter === "Pending" && styles.filterActive]}
              onPress={() => setFilter("Pending")}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === "Pending" && styles.filterTextActive,
                ]}
              >
                Pending ({pending.length})
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {filter === "Confirmed" ? "Confirmed Payments" : "Pending / Unconfirmed"}
            </Text>
            {activeList.length === 0 ? (
              <Text style={styles.meta}>No {filter.toLowerCase()} records yet.</Text>
            ) : (
              activeList.map((rec) => (
                <View key={rec.id} style={styles.txBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.txBold}>{rec.date_of_payment || "—"}</Text>
                    <View
                      style={
                        rec.status === "Confirmed"
                          ? styles.pillGreenBg
                          : styles.pillAmberBg
                      }
                    >
                      <Text
                        style={
                          rec.status === "Confirmed"
                            ? styles.pillGreenText
                            : styles.pillAmberText
                        }
                      >
                        {rec.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.txAmt}>{formatKes(rec.amount)}</Text>
                  <Text style={styles.meta}>
                    {rec.mode_of_payment || "Payment"}
                    {rec.transaction_code ? ` • Ref: ${rec.transaction_code}` : ""}
                    {rec.term ? ` • ${rec.term}` : ""}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}

      {/* M-Pesa STK Push Modal */}
      <Modal visible={mpesaOpen} transparent animationType="fade" onRequestClose={() => setMpesaOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Pay via M-Pesa STK Push</Text>
            <TextInput
              style={styles.input}
              placeholder="Phone (e.g. 0712345678)"
              keyboardType="phone-pad"
              value={mpesaPhone}
              onChangeText={setMpesaPhone}
            />
            <TextInput
              style={styles.input}
              placeholder="Amount (whole KES)"
              keyboardType="numeric"
              value={mpesaAmount}
              onChangeText={setMpesaAmount}
            />
            <TouchableOpacity
              style={styles.input}
              onPress={() =>
                setMpesaTerm(TERMS[(TERMS.indexOf(mpesaTerm) + 1) % TERMS.length])
              }
            >
              <Text style={styles.txBold}>Term: {mpesaTerm} ▾</Text>
            </TouchableOpacity>
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setMpesaOpen(false)}
                disabled={mpesaSubmitting}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleMpesaPush}
                disabled={mpesaSubmitting}
              >
                <Text style={styles.primaryText}>
                  {mpesaSubmitting ? "Sending..." : "Send Prompt"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Report Payment Modal */}
      <Modal visible={reportOpen} transparent animationType="fade" onRequestClose={() => setReportOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Report Fee Payment</Text>
            <TouchableOpacity
              style={styles.input}
              onPress={() =>
                setMode(
                  PAYMENT_MODES[(PAYMENT_MODES.indexOf(mode) + 1) % PAYMENT_MODES.length]
                )
              }
            >
              <Text style={styles.txBold}>Mode: {mode} ▾</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.input}
              placeholder="Transaction / Receipt Code"
              autoCapitalize="characters"
              value={txCode}
              onChangeText={setTxCode}
            />
            <TextInput
              style={styles.input}
              placeholder="Amount (KES)"
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />
            <TextInput
              style={styles.input}
              placeholder="Date (YYYY-MM-DD)"
              value={payDate}
              onChangeText={setPayDate}
            />
            <TouchableOpacity
              style={styles.input}
              onPress={() => setTerm(TERMS[(TERMS.indexOf(term) + 1) % TERMS.length])}
            >
              <Text style={styles.txBold}>Term: {term} ▾</Text>
            </TouchableOpacity>
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setReportOpen(false)}
                disabled={reporting}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleReportPayment}
                disabled={reporting}
              >
                <Text style={styles.primaryText}>
                  {reporting ? "Saving..." : "Submit"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  meta: { fontSize: 12, color: "#6B7280" },
  btnRow: { flexDirection: "row", gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: "#2F6F4E",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  primaryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: "#4F7A5D",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  secondaryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  cancelText: { color: "#374151", fontWeight: "700", fontSize: 13 },
  kpiCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    borderBottomWidth: 3,
    gap: 6,
  },
  borderGreen: { borderBottomColor: "#16A34A" },
  borderAmber: { borderBottomColor: "#D97706" },
  kpiVal: { fontSize: 22, fontWeight: "800", color: "#111827" },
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
  pillAmberBg: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillAmberText: { color: "#92400E", fontSize: 11, fontWeight: "700" },
  filterRow: { flexDirection: "row", gap: 8 },
  filterBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  filterActive: { backgroundColor: "#E6F0EA", borderColor: "#245C3E" },
  filterText: { fontSize: 13, fontWeight: "700", color: "#374151" },
  filterTextActive: { color: "#245C3E" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  txBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 4,
  },
  txBold: { fontSize: 13, fontWeight: "700", color: "#111827" },
  txAmt: { fontSize: 16, fontWeight: "800", color: "#16A34A" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 18, gap: 10 },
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
});
