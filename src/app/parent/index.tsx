import { useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/auth-context";
import {
  getChildFullName,
  useParentChild,
} from "@/components/parent/children-context";
import { ChildSwitcherBar } from "@/components/parent/child-switcher-bar";
import { AiAssistantModal } from "@/components/ai-assistant-modal";
import { ChangePasswordModal } from "@/components/change-password-modal";

export default function ParentDashboard() {
  const router = useRouter();
  const { signOut } = useAuth();
  const {
    schoolName,
    parentName,
    selectedChild,
    stats,
    loading,
    error,
    refreshDashboard,
  } = useParentChild();

  const [aiOpen, setAiOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  const initials = parentName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const attRate = Number(stats?.attendance_rate ?? 0);
  const feeBalance = Number(stats?.fee_balance ?? 0);
  const pendingLeaves = Number(stats?.pending_leaves ?? 0);

  const handleLogout = () => {
    Alert.alert("Sign Out", "Sign out of ShuleBase?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/login");
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={() => refreshDashboard(selectedChild?.registration_no)}
          tintColor="#245C3E"
        />
      }
    >
      <View style={styles.schoolBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.schoolTitle}>{schoolName}</Text>
          <Text style={styles.meta}>
            {parentName} • Parent Portal
          </Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials || "PA"}</Text>
        </View>
      </View>

      <ChildSwitcherBar />

      {loading && !selectedChild ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 28 }} />
      ) : error ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => refreshDashboard()}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : selectedChild ? (
        <>
          <View>
            <Text style={styles.heading}>Welcome, {parentName}</Text>
            <Text style={styles.meta}>
              Monitoring {getChildFullName(selectedChild)} ({selectedChild.registration_no})
            </Text>
          </View>

          <View style={styles.grid}>
            <View style={[styles.kpiCard, { borderBottomColor: "#16A34A" }]}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>ATTENDANCE</Text>
                <Text style={styles.badgeGreen}>
                  {attRate >= 80 ? "On Track" : "Review"}
                </Text>
              </View>
              <Text style={styles.kpiVal}>{attRate.toFixed(1)}%</Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                { borderBottomColor: feeBalance > 0 ? "#D97706" : "#16A34A" },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.label}>FEE BALANCE</Text>
                <Text style={feeBalance > 0 ? styles.badgeAmber : styles.badgeGreen}>
                  {feeBalance > 0 ? "Due" : "Cleared"}
                </Text>
              </View>
              <Text style={styles.kpiVal}>Ksh {feeBalance.toLocaleString()}</Text>
            </View>

            <View style={[styles.kpiCard, { borderBottomColor: "#245C3E" }]}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>PENDING LEAVES</Text>
                <Text style={styles.badgeNeutral}>
                  {pendingLeaves === 0 ? "None" : "Active"}
                </Text>
              </View>
              <Text style={styles.kpiVal}>{pendingLeaves}</Text>
            </View>

            <View style={[styles.kpiCard, { borderBottomColor: "#2563EB" }]}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>GRADE</Text>
                <Text style={styles.badgeBlue}>{selectedChild.stream}</Text>
              </View>
              <Text style={styles.kpiVal}>{selectedChild.grade}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Quick Actions</Text>
            <Text style={styles.meta}>
              Navigate to key sections for {getChildFullName(selectedChild)}
            </Text>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push("/parent/fees")}
              >
                <Text style={styles.actionTitle}>Pay Fees</Text>
                <Text style={styles.meta}>M-Pesa or report payment</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push("/parent/leave")}
              >
                <Text style={styles.actionTitle}>Apply Leave</Text>
                <Text style={styles.meta}>Submit a leave request</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Student Profile</Text>
              <Text style={styles.meta}>{selectedChild.registration_no}</Text>
            </View>
            <View style={styles.profileRow}>
              <Text style={styles.meta}>Full Name</Text>
              <Text style={styles.profileVal}>{getChildFullName(selectedChild)}</Text>
            </View>
            <View style={styles.profileRow}>
              <Text style={styles.meta}>Reg. Number</Text>
              <Text style={styles.profileVal}>{selectedChild.registration_no}</Text>
            </View>
            <View style={styles.profileRow}>
              <Text style={styles.meta}>Grade / Stream</Text>
              <Text style={styles.profileVal}>
                {selectedChild.grade} • {selectedChild.stream}
              </Text>
            </View>
            <View style={[styles.profileRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.meta}>Class Teacher</Text>
              <Text style={styles.profileVal}>
                {selectedChild.class_teacher_name || "N/A"}
              </Text>
            </View>
          </View>

          <View style={styles.accountRow}>
            <TouchableOpacity style={styles.accountBtn} onPress={() => setPwOpen(true)}>
              <Text style={styles.accountBtnText}>Change Password</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.aiPill} onPress={() => setAiOpen(true)}>
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
            <Text style={styles.aiText}>ShuleBase AI</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No students linked</Text>
          <Text style={styles.meta}>
            Contact your school administrator to link your child to this account.
          </Text>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      )}

      <AiAssistantModal visible={aiOpen} onClose={() => setAiOpen(false)} />
      <ChangePasswordModal visible={pwOpen} onClose={() => setPwOpen(false)} />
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
  meta: { fontSize: 12, color: "#6B7280" },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E6F0EA",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { fontWeight: "800", color: "#245C3E", fontSize: 12 },
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  errorText: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
  retryBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#245C3E",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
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
    gap: 6,
  },
  kpiVal: { fontSize: 18, fontWeight: "800", color: "#111827" },
  label: { fontSize: 10, fontWeight: "800", color: "#6B7280", letterSpacing: 0.5 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  badgeGreen: {
    backgroundColor: "#DCFCE7",
    color: "#166534",
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeAmber: {
    backgroundColor: "#FEF3C7",
    color: "#92400E",
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeNeutral: {
    backgroundColor: "#E6F0EA",
    color: "#245C3E",
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeBlue: {
    backgroundColor: "#DBEAFE",
    color: "#1E40AF",
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  actionCard: {
    flex: 1,
    backgroundColor: "#F6F5EE",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    borderBottomWidth: 3,
    borderBottomColor: "#2F6F4E",
    gap: 4,
  },
  actionTitle: { fontSize: 14, fontWeight: "800", color: "#111827" },
  profileRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  profileVal: { fontSize: 13, fontWeight: "700", color: "#111827" },
  accountRow: { flexDirection: "row", gap: 10 },
  accountBtn: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  accountBtnText: { fontSize: 13, fontWeight: "700", color: "#111827" },
  logoutBtn: {
    flex: 1,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  logoutText: { color: "#B91C1C", fontWeight: "800", fontSize: 13 },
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
