import { type ComponentRef, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/auth-context";
import { API_BASE_URL, portalRouteForRole } from "../services/api";
import { sharedApi } from "../services/shared-api";
import type { UserRole } from "../services/auth-storage";

const SHULEBASE_LOGO = require("@/assets/images/shulebase-logo.png");

type RoleOption = {
  key: "auto" | UserRole;
  label: string;
  placeholder: string;
  hint: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const ROLE_OPTIONS: RoleOption[] = [
  {
    key: "auto",
    label: "All",
    placeholder: "Reg no, username, or phone",
    hint: "Use your Teacher reg no, Student admission no, or Parent phone.",
    icon: "sparkles-outline",
  },
  {
    key: "teacher",
    label: "Teacher",
    placeholder: "e.g. TCH-001",
    hint: "Sign in with your staff registration number or username.",
    icon: "school-outline",
  },
  {
    key: "student",
    label: "Student",
    placeholder: "e.g. ADM-2026-003",
    hint: "Sign in with your student admission number.",
    icon: "book-outline",
  },
  {
    key: "parent",
    label: "Parent",
    placeholder: "e.g. 0712345678",
    hint: "Sign in with the phone number registered at school.",
    icon: "people-outline",
  },
];

const PORTAL_HIGHLIGHTS = [
  {
    title: "Teacher Portal",
    subtitle: "Roll call, CBC strands, marks, timetable, online CATs & leave.",
    icon: "school" as const,
    color: "#245C3E",
    bg: "#E6F0EA",
  },
  {
    title: "Student Portal",
    subtitle: "Progress, online CATs, study notes, fees, attendance & AI tutor.",
    icon: "book" as const,
    color: "#0067A5",
    bg: "#E0F2FE",
  },
  {
    title: "Parent Portal",
    subtitle: "Multi-child switcher, M-Pesa fee payments, reports & transport.",
    icon: "people" as const,
    color: "#0F766E",
    bg: "#CCFBF1",
  },
];

const FEATURE_PILLS = [
  { icon: "ribbon-outline" as const, title: "CBC & Summative", desc: "Strands, rubrics & report remarks" },
  { icon: "wallet-outline" as const, title: "M-Pesa Fees", desc: "STK push & verified receipts" },
  { icon: "checkmark-done-outline" as const, title: "Live Attendance", desc: "Daily roll call & term trends" },
  { icon: "chatbubbles-outline" as const, title: "ShuleBase AI", desc: "Role-aware school assistant" },
];

export default function LandingLoginScreen() {
  const router = useRouter();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { signIn } = useAuth();

  const [roleChoice, setRoleChoice] = useState<"auto" | UserRole>("auto");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Forgot password modal
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSending, setResetSending] = useState(false);

  const selectedRole =
    ROLE_OPTIONS.find((r) => r.key === roleChoice) ?? ROLE_OPTIONS[0];

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      setErrorMsg("Enter your username/registration number and password.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const user = await signIn(
        identifier,
        password,
        roleChoice === "auto" ? null : roleChoice
      );
      router.replace(portalRouteForRole(user.role));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not sign in. Check your credentials.";
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail.trim()) {
      Alert.alert("Email Required", "Enter the email linked to your account.");
      return;
    }
    setResetSending(true);
    try {
      const res = await sharedApi.requestPasswordReset(resetEmail);
      Alert.alert(
        "Check Your Email",
        res.message ||
          "If an account exists with this email, a reset link has been sent."
      );
      setResetEmail("");
      setResetOpen(false);
    } catch (err) {
      Alert.alert(
        "Request Failed",
        err instanceof Error ? err.message : "Could not send reset email."
      );
    } finally {
      setResetSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Brand Bar */}
          <View style={styles.topBar}>
            <View style={styles.logoPill}>
              <Image
                source={SHULEBASE_LOGO}
                style={styles.navLogo}
                resizeMode="contain"
                accessibilityLabel="ShuleBase Logo"
              />
            </View>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>Mobile</Text>
            </View>
          </View>

          {/* Hero Section */}
          <View style={styles.heroCard}>
            <View style={styles.heroEyebrowWrap}>
              <Ionicons name="shield-checkmark-outline" size={14} color="#86EFAC" />
              <Text style={styles.heroEyebrow}>
                SMART SCHOOL MANAGEMENT
              </Text>
            </View>
            <Text style={styles.heroTitle}>
              Your school, connected in one place.
            </Text>
            <Text style={styles.heroSubtitle}>
              Live attendance, CBC & summative results, fee payments, timetables,
              online CATs, transport logs, and ShuleBase AI — right from your phone.
            </Text>
            <View style={styles.heroStatsRow}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatVal}>3</Text>
                <Text style={styles.heroStatLabel}>Portals</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatVal}>CBC</Text>
                <Text style={styles.heroStatLabel}>& Exams</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatVal}>AI</Text>
                <Text style={styles.heroStatLabel}>Assistant</Text>
              </View>
            </View>
          </View>

          {/* Embedded Login Card */}
          <View style={styles.loginCard}>
            <View style={styles.loginHeader}>
              <Image
                source={SHULEBASE_LOGO}
                style={styles.cardLogo}
                resizeMode="contain"
                accessibilityLabel="ShuleBase"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.loginTitle}>Sign in to ShuleBase</Text>
                <Text style={styles.loginSubtitle}>{selectedRole.hint}</Text>
              </View>
            </View>

            {/* Role Filter Chips */}
            <View style={styles.roleRow}>
              {ROLE_OPTIONS.map((opt) => {
                const active = roleChoice === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.roleChip, active && styles.roleChipActive]}
                    onPress={() => {
                      setRoleChoice(opt.key);
                      setErrorMsg(null);
                    }}
                    disabled={submitting}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={14}
                      color={active ? "#FFFFFF" : "#374151"}
                    />
                    <Text
                      style={[
                        styles.roleChipText,
                        active && styles.roleChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={16} color="#B91C1C" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>
                {roleChoice === "parent"
                  ? "Parent Phone Number"
                  : roleChoice === "student"
                    ? "Admission Number"
                    : roleChoice === "teacher"
                      ? "Staff Reg No / Username"
                      : "Username / Reg No / Phone"}
              </Text>
              <View style={styles.inputRow}>
                <Ionicons name="person-outline" size={18} color="#6B7280" />
                <TextInput
                  style={styles.input}
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder={selectedRole.placeholder}
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!submitting}
                  returnKeyType="next"
                />
              </View>
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Password</Text>
                <TouchableOpacity
                  onPress={() => setResetOpen(true)}
                  disabled={submitting}
                >
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.inputRow}>
                <Ionicons name="lock-closed-outline" size={18} color="#6B7280" />
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter password"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showPassword}
                  editable={!submitting}
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#4B5563"
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, submitting && styles.disabledBtn]}
              onPress={handleLogin}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.primaryText}>Sign In to Portal</Text>
                  <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Three Portals Overview */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTag}>ONE PLATFORM</Text>
            <Text style={styles.sectionTitle}>Built for every role</Text>
          </View>

          <View style={styles.portalList}>
            {PORTAL_HIGHLIGHTS.map((item) => (
              <TouchableOpacity
                key={item.title}
                style={styles.portalCard}
                onPress={() => {
                  const key = item.title.split(" ")[0].toLowerCase() as UserRole;
                  setRoleChoice(key);
                  setErrorMsg(null);
                  scrollRef.current?.scrollTo({ y: 0, animated: true });
                }}
              >
                <View style={[styles.portalIcon, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon} size={22} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.portalTitle}>{item.title}</Text>
                  <Text style={styles.portalSub}>{item.subtitle}</Text>
                </View>
                <Ionicons name="chevron-up" size={16} color="#9CA3AF" />
              </TouchableOpacity>
            ))}
          </View>

          {/* Feature Highlights Grid */}
          <View style={styles.featureGrid}>
            {FEATURE_PILLS.map((f) => (
              <View key={f.title} style={styles.featureTile}>
                <Ionicons name={f.icon} size={20} color="#0067A5" />
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureDesc}>{f.desc}</Text>
              </View>
            ))}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerBrand}>ShuleBase • School Management System</Text>
            <Text style={styles.footerMeta}>API: {API_BASE_URL}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal
        visible={resetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setResetOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset Password</Text>
            <Text style={styles.loginSubtitle}>
              Enter the email registered with your school account to receive a reset link.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={resetEmail}
              onChangeText={setResetEmail}
              placeholder="name@school.sc.ke"
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!resetSending}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setResetOpen(false)}
                disabled={resetSending}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sendResetBtn, resetSending && styles.disabledBtn]}
                onPress={handleForgotPassword}
                disabled={resetSending}
              >
                {resetSending ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.primaryText}>Send Link</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F6F5EE" },
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  content: { padding: 16, paddingBottom: 32, gap: 14 },

  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logoPill: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E5E2D5",
  },
  navLogo: { width: 126, height: 42 },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E6F0EA",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#16A34A",
  },
  liveText: { fontSize: 12, fontWeight: "700", color: "#245C3E" },

  heroCard: {
    backgroundColor: "#0B1B3D",
    borderRadius: 18,
    padding: 20,
    gap: 10,
  },
  heroEyebrowWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "rgba(36, 92, 62, 0.55)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: "#DCFCE7",
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 31,
  },
  heroSubtitle: {
    fontSize: 13,
    color: "#CBD5E1",
    lineHeight: 19,
  },
  heroStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 4,
  },
  heroStat: { flex: 1, alignItems: "center" },
  heroStatVal: { fontSize: 16, fontWeight: "800", color: "#38BDF8" },
  heroStatLabel: { fontSize: 11, color: "#E2E8F0", fontWeight: "600" },
  heroStatDivider: { width: 1, height: 24, backgroundColor: "rgba(255,255,255,0.16)" },

  loginCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    gap: 12,
    shadowColor: "#0B1B3D",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  loginHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardLogo: { width: 64, height: 42 },
  loginTitle: { fontSize: 19, fontWeight: "800", color: "#0B1B3D" },
  loginSubtitle: { fontSize: 12, color: "#6B7280", lineHeight: 17, marginTop: 1 },

  roleRow: { flexDirection: "row", gap: 6 },
  roleChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "#F6F5EE",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 10,
    paddingVertical: 8,
  },
  roleChipActive: { backgroundColor: "#245C3E", borderColor: "#245C3E" },
  roleChipText: { fontSize: 11, fontWeight: "700", color: "#374151" },
  roleChipTextActive: { color: "#FFFFFF" },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    borderRadius: 10,
    padding: 10,
  },
  errorText: { flex: 1, fontSize: 12, fontWeight: "600", color: "#B91C1C" },

  field: { gap: 5 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: 12, fontWeight: "700", color: "#374151" },
  forgotText: { fontSize: 12, fontWeight: "700", color: "#0067A5" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: "#111827",
  },
  primaryBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#245C3E",
    borderRadius: 11,
    paddingVertical: 14,
    marginTop: 4,
  },
  disabledBtn: { opacity: 0.7 },
  primaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },

  sectionHeader: { gap: 2, marginTop: 4 },
  sectionTag: { fontSize: 10, fontWeight: "800", color: "#0067A5", letterSpacing: 0.8 },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: "#0B1B3D" },

  portalList: { gap: 8 },
  portalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  portalIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  portalTitle: { fontSize: 14, fontWeight: "800", color: "#111827" },
  portalSub: { fontSize: 12, color: "#6B7280", lineHeight: 16, marginTop: 1 },

  featureGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  featureTile: {
    width: "48.6%",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 4,
  },
  featureTitle: { fontSize: 13, fontWeight: "800", color: "#0B1B3D" },
  featureDesc: { fontSize: 11, color: "#6B7280", lineHeight: 15 },

  footer: { alignItems: "center", paddingTop: 6, gap: 2 },
  footerBrand: { fontSize: 12, fontWeight: "700", color: "#374151" },
  footerMeta: { fontSize: 11, color: "#9CA3AF" },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(11,27,61,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 20, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: "800", color: "#0B1B3D" },
  modalInput: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: "#111827",
  },
  modalBtnRow: { flexDirection: "row", gap: 10 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelText: { fontSize: 14, fontWeight: "700", color: "#374151" },
  sendResetBtn: {
    flex: 1,
    backgroundColor: "#245C3E",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
});
