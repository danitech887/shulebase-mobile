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
import { useRouter } from "expo-router";
import { useAuth } from "@/context/auth-context";
import {
  teachersApi,
  type TeacherLeaveRecord,
} from "@/services/teacher/teacher-api";
import { sharedApi, type TimetablePayload } from "@/services/shared-api";
import { TimetableView } from "@/components/timetable-view";
import { ChangePasswordModal } from "@/components/change-password-modal";

const SUB_TABS = ["My Account", "Timetable", "Leave"] as const;
type SubTab = (typeof SUB_TABS)[number];

const LEAVE_TYPES = [
  "Annual",
  "Sick",
  "Maternity",
  "Paternity",
  "Compassionate",
  "Unpaid",
  "Other",
] as const;

export default function TeacherAccountScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<SubTab>("My Account");

  const [teacher, setTeacher] = useState<Record<string, any> | null>(null);
  const [leaves, setLeaves] = useState<TeacherLeaveRecord[]>([]);
  const [timetable, setTimetable] = useState<TimetablePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Edit profile modal
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ phone: "", email: "", address: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password modal
  const [pwOpen, setPwOpen] = useState(false);

  // Leave form
  const [leaveType, setLeaveType] = useState<(typeof LEAVE_TYPES)[number]>("Annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const loadAll = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    try {
      const [accRes, leaveRes, ttRes] = await Promise.all([
        teachersApi.getAccount().catch(() => null),
        teachersApi.getLeaves().catch(() => []),
        sharedApi.getTeacherTimetable().catch(() => null),
      ]);
      if (accRes?.teacher) {
        setTeacher(accRes.teacher);
        setEditForm({
          phone: accRes.teacher.phone ?? "",
          email: accRes.teacher.email ?? "",
          address: accRes.teacher.address ?? "",
        });
      }
      setLeaves(Array.isArray(leaveRes) ? leaveRes : []);
      setTimetable(ttRes);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const fullName = teacher
    ? [teacher.first_name, teacher.second_name, teacher.surname].filter(Boolean).join(" ")
    : user?.display_name ?? user?.name ?? "Teacher";

  const initials = teacher
    ? `${teacher.first_name?.[0] ?? ""}${teacher.surname?.[0] ?? ""}`.toUpperCase()
    : fullName.slice(0, 2).toUpperCase();

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const res = await teachersApi.updateAccount(editForm);
      if (res?.teacher) setTeacher(res.teacher);
      setEditOpen(false);
      Alert.alert("Updated", "Profile details updated.");
    } catch (err) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Could not update profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const cycleLeaveType = () => {
    const idx = LEAVE_TYPES.indexOf(leaveType);
    setLeaveType(LEAVE_TYPES[(idx + 1) % LEAVE_TYPES.length]);
  };

  const submitLeave = async () => {
    if (!startDate.trim() || !endDate.trim() || !reason.trim()) {
      Alert.alert(
        "Missing Fields",
        "Enter start date (YYYY-MM-DD), end date (YYYY-MM-DD), and reason."
      );
      return;
    }
    setSubmittingLeave(true);
    try {
      await teachersApi.applyLeave({
        leave_type: leaveType,
        start_date: startDate.trim(),
        end_date: endDate.trim(),
        reason: reason.trim(),
      });
      setStartDate("");
      setEndDate("");
      setReason("");
      Alert.alert("Submitted", "Leave application submitted for admin review.");
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Failed to submit leave application."
      );
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleCancelLeave = (leaveId: number) => {
    Alert.alert("Cancel Leave", "Cancel this pending leave request?", [
      { text: "Keep", style: "cancel" },
      {
        text: "Cancel Leave",
        style: "destructive",
        onPress: async () => {
          try {
            await teachersApi.cancelLeave(leaveId);
            await loadAll(true);
          } catch (err) {
            Alert.alert(
              "Error",
              err instanceof Error ? err.message : "Could not cancel leave."
            );
          }
        },
      },
    ]);
  };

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
          refreshing={refreshing}
          onRefresh={() => loadAll(true)}
          tintColor="#245C3E"
        />
      }
    >
      <Text style={styles.screenHeading}>Account, Timetable & Leave</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}
      >
        {SUB_TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.subTab, active && styles.subTabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.subTabText, active && styles.subTabTextActive]}>
                {tab}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
      ) : activeTab === "My Account" ? (
        <View style={styles.section}>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{fullName}</Text>
              <Text style={styles.profileSub}>
                Reg No: {teacher?.registration_no ?? user?.registration_no ?? "—"}
              </Text>
              <Text style={styles.profileSub}>
                {user?.school_name ?? "ShuleBase School"}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>TEACHER DETAILS</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Email</Text>
              <Text style={styles.detailValue}>{teacher?.email || user?.email || "—"}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Phone</Text>
              <Text style={styles.detailValue}>{teacher?.phone || "—"}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Address</Text>
              <Text style={styles.detailValue}>{teacher?.address || "—"}</Text>
            </View>
            <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.detailKey}>Role</Text>
              <Text style={styles.detailValue}>
                {user?.is_class_teacher ? "Class Teacher" : "Teacher"}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>ACCOUNT ACTIONS</Text>
            <TouchableOpacity style={styles.actionItem} onPress={() => setEditOpen(true)}>
              <Text style={styles.actionText}>Edit Profile Details</Text>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionItem, { borderBottomWidth: 0 }]}
              onPress={() => setPwOpen(true)}
            >
              <Text style={styles.actionText}>Change Password</Text>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      ) : activeTab === "Timetable" ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>MY TEACHING TIMETABLE</Text>
          <TimetableView data={timetable} mode="teacher" />
        </View>
      ) : (
        <View style={styles.section}>
          <View style={styles.card}>
            <Text style={styles.pageTitle}>Apply for Leave</Text>
            <Text style={styles.pageSub}>Submit a leave request for admin review.</Text>

            <Text style={styles.inputLabel}>Leave Type (tap to change)</Text>
            <TouchableOpacity style={styles.selectBox} onPress={cycleLeaveType}>
              <Text style={styles.selectText}>{leaveType} ▾</Text>
            </TouchableOpacity>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Start Date</Text>
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#9CA3AF"
                  value={startDate}
                  onChangeText={setStartDate}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>End Date</Text>
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#9CA3AF"
                  value={endDate}
                  onChangeText={setEndDate}
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Reason</Text>
            <TextInput
              style={[styles.input, { height: 76, textAlignVertical: "top" }]}
              placeholder="Brief reason for your leave request..."
              placeholderTextColor="#9CA3AF"
              multiline
              value={reason}
              onChangeText={setReason}
            />

            <TouchableOpacity
              style={[styles.primaryBtn, submittingLeave && { opacity: 0.7 }]}
              onPress={submitLeave}
              disabled={submittingLeave}
            >
              <Text style={styles.primaryBtnText}>
                {submittingLeave ? "Submitting..." : "Submit Application"}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>LEAVE HISTORY ({leaves.length})</Text>
          {leaves.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.pageSub}>No leave applications yet.</Text>
            </View>
          ) : (
            leaves.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{item.leave_type} Leave</Text>
                  <Text
                    style={[
                      styles.statusPill,
                      item.status === "Approved"
                        ? styles.pillGreen
                        : item.status === "Rejected" || item.status === "Cancelled"
                          ? styles.pillRed
                          : styles.pillAmber,
                    ]}
                  >
                    {item.status}
                  </Text>
                </View>
                <Text style={styles.cardMeta}>
                  {item.start_date} – {item.end_date} ({item.duration} day
                  {item.duration === 1 ? "" : "s"})
                </Text>
                {item.reason ? <Text style={styles.cardBody}>{item.reason}</Text> : null}
                {item.admin_note ? (
                  <Text style={styles.pageSub}>Admin note: {item.admin_note}</Text>
                ) : null}
                {item.status === "Pending" && (
                  <TouchableOpacity
                    style={styles.cancelLeaveBtn}
                    onPress={() => handleCancelLeave(item.id)}
                  >
                    <Text style={styles.cancelLeaveText}>Cancel Request</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </View>
      )}

      <Modal visible={editOpen} transparent animationType="fade" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.pageTitle}>Edit Profile Details</Text>
            <TextInput
              style={styles.input}
              placeholder="Phone"
              placeholderTextColor="#9CA3AF"
              value={editForm.phone}
              onChangeText={(v) => setEditForm((p) => ({ ...p, phone: v }))}
            />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              value={editForm.email}
              onChangeText={(v) => setEditForm((p) => ({ ...p, email: v }))}
            />
            <TextInput
              style={styles.input}
              placeholder="Address"
              placeholderTextColor="#9CA3AF"
              value={editForm.address}
              onChangeText={(v) => setEditForm((p) => ({ ...p, address: v }))}
            />
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.modalBtn, { borderWidth: 1, borderColor: "#DCD9CC" }]}
                onPress={() => setEditOpen(false)}
              >
                <Text style={{ fontWeight: "700", color: "#374151" }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#245C3E" }]}
                onPress={handleSaveProfile}
                disabled={savingProfile}
              >
                <Text style={{ fontWeight: "700", color: "#FFFFFF" }}>
                  {savingProfile ? "Saving..." : "Save"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <ChangePasswordModal visible={pwOpen} onClose={() => setPwOpen(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  screenHeading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  tabRow: { gap: 8, paddingVertical: 2 },
  subTab: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  subTabActive: { backgroundColor: "#245C3E", borderColor: "#245C3E" },
  subTabText: { fontSize: 13, fontWeight: "600", color: "#374151" },
  subTabTextActive: { color: "#FFFFFF" },
  section: { gap: 10 },
  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#E6F0EA",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { fontSize: 18, fontWeight: "800", color: "#245C3E" },
  profileName: { fontSize: 18, fontWeight: "800", color: "#111827" },
  profileSub: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  sectionLabel: { fontSize: 11, fontWeight: "800", color: "#6B7280", letterSpacing: 0.6 },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 8,
  },
  detailKey: { fontSize: 13, color: "#6B7280", fontWeight: "600" },
  detailValue: {
    fontSize: 13,
    color: "#111827",
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  actionItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  actionText: { fontSize: 14, fontWeight: "600", color: "#111827" },
  chevron: { fontSize: 20, color: "#9CA3AF" },
  logoutBtn: {
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  logoutText: { color: "#B91C1C", fontWeight: "800", fontSize: 14 },
  pageTitle: { fontSize: 17, fontWeight: "800", color: "#111827" },
  pageSub: { fontSize: 12, color: "#6B7280" },
  inputLabel: { fontSize: 12, fontWeight: "700", color: "#374151", marginTop: 4 },
  selectBox: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectText: { fontSize: 13, fontWeight: "600", color: "#111827" },
  row: { flexDirection: "row", gap: 10 },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#111827",
  },
  primaryBtn: {
    backgroundColor: "#2F6F4E",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 6,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#111827" },
  cardMeta: { fontSize: 12, fontWeight: "600", color: "#245C3E" },
  cardBody: { fontSize: 13, color: "#4B5563" },
  statusPill: {
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillGreen: { backgroundColor: "#DCFCE7", color: "#166534" },
  pillAmber: { backgroundColor: "#FEF3C7", color: "#92400E" },
  pillRed: { backgroundColor: "#FEE2E2", color: "#B91C1C" },
  cancelLeaveBtn: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 2,
  },
  cancelLeaveText: { color: "#B91C1C", fontSize: 12, fontWeight: "700" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 18, gap: 10 },
  modalBtn: { flex: 1, paddingVertical: 11, borderRadius: 8, alignItems: "center" },
});
