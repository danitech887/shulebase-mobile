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
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/auth-context";
import {
  sharedApi,
  type AnnouncementItem,
  type OnlineAssessment,
  type OnlineAssessmentAttempt,
  type ReviewItem,
} from "@/services/shared-api";
import {
  studentApi,
  type StudentLeavePayload,
} from "@/services/student/student-api";
import { ChangePasswordModal } from "@/components/change-password-modal";

const TABS = [
  "Online CATs",
  "Assignments",
  "Leave",
  "Announcements",
  "Reviews",
  "Account",
] as const;

export default function StudentMoreScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [active, setActive] = useState<(typeof TABS)[number]>("Online CATs");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [cats, setCats] = useState<OnlineAssessment[]>([]);
  const [assignments, setAssignments] = useState<OnlineAssessment[]>([]);
  const [leaveData, setLeaveData] = useState<StudentLeavePayload | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  // Leave form
  const [leaveDate, setLeaveDate] = useState(new Date().toISOString().slice(0, 10));
  const [leaveReason, setLeaveReason] = useState("");
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Review form
  const [reviewOpen, setReviewOpen] = useState(false);
  const [revLocation, setRevLocation] = useState("");
  const [revContent, setRevContent] = useState("");
  const [revRating, setRevRating] = useState(5);

  // Password modal
  const [pwOpen, setPwOpen] = useState(false);

  // Active assessment attempt runner
  const [runnerOpen, setRunnerOpen] = useState(false);
  const [runnerAssessment, setRunnerAssessment] = useState<OnlineAssessment | null>(null);
  const [runnerAttempt, setRunnerAttempt] = useState<OnlineAssessmentAttempt | null>(null);
  const [selectedChoices, setSelectedChoices] = useState<Record<number, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<number, string>>({});
  const [submittingAttempt, setSubmittingAttempt] = useState(false);

  const loadAll = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    try {
      const [c, a, lv, ann, rev] = await Promise.all([
        sharedApi.getAssessments({ assessment_type: "cat" }).catch(() => []),
        sharedApi.getAssessments({ assessment_type: "assignment" }).catch(() => []),
        studentApi.getLeaves().catch(() => null),
        sharedApi.getAnnouncements().catch(() => []),
        sharedApi.getReviews().catch(() => []),
      ]);
      setCats(Array.isArray(c) ? c : []);
      setAssignments(Array.isArray(a) ? a : []);
      setLeaveData(lv);
      setAnnouncements(Array.isArray(ann) ? ann : []);
      setReviews(Array.isArray(rev) ? rev : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleStartAssessment = async (item: OnlineAssessment) => {
    try {
      const attempt = await sharedApi.startAssessmentAttempt(item.id);
      setRunnerAssessment(item);
      setRunnerAttempt(attempt);
      setSelectedChoices({});
      setTextAnswers({});
      setRunnerOpen(true);
    } catch (err) {
      Alert.alert(
        "Cannot Start",
        err instanceof Error ? err.message : "Could not start this assessment."
      );
    }
  };

  const handleSubmitAttempt = async () => {
    if (!runnerAssessment || !runnerAttempt) return;
    setSubmittingAttempt(true);
    try {
      const answers = runnerAssessment.questions.map((q) => ({
        question_id: q.id,
        selected_choice_id: selectedChoices[q.id] ?? null,
        text_answer: textAnswers[q.id] ?? "",
      }));
      const res = await sharedApi.submitAssessmentAttempt(runnerAssessment.id, {
        attempt_id: runnerAttempt.id,
        answers,
      });
      setRunnerOpen(false);
      Alert.alert(
        "Submitted",
        `Attempt submitted! Status: ${res.status}. Score: ${res.final_score ?? 0} / ${res.total_marks ?? runnerAssessment.total_marks}`
      );
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Submit Failed",
        err instanceof Error ? err.message : "Could not submit attempt."
      );
    } finally {
      setSubmittingAttempt(false);
    }
  };

  const handleApplyLeave = async () => {
    if (!leaveDate.trim() || !leaveReason.trim()) {
      Alert.alert("Missing Fields", "Enter a date (YYYY-MM-DD) and reason.");
      return;
    }
    setSubmittingLeave(true);
    try {
      await studentApi.applyLeave({
        date_of_leave: leaveDate.trim(),
        reason: leaveReason.trim(),
      });
      setLeaveReason("");
      Alert.alert("Submitted", "Leave application submitted.");
      await loadAll(true);
    } catch (err) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Failed to submit leave."
      );
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!revLocation.trim() || !revContent.trim()) {
      Alert.alert("Missing Fields", "Enter location and review content.");
      return;
    }
    try {
      await sharedApi.createReview({
        location: revLocation.trim(),
        content: revContent.trim(),
        rating: revRating,
      });
      setRevLocation("");
      setRevContent("");
      setReviewOpen(false);
      Alert.alert("Submitted", "Your review has been submitted.");
      await loadAll(true);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to post review.");
    }
  };

  const handleSignOut = () => {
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

  const renderAssessments = (list: OnlineAssessment[], emptyLabel: string) =>
    list.length === 0 ? (
      <View style={styles.card}>
        <Text style={styles.meta}>{emptyLabel}</Text>
      </View>
    ) : (
      list.map((item) => {
        const lastAttempt = item.my_attempts?.[0];
        return (
          <View key={item.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.title, { flex: 1 }]}>{item.title}</Text>
              <Text style={styles.badge}>{item.total_marks} mks</Text>
            </View>
            <Text style={styles.meta}>
              {item.learning_area_name} • {item.questions.length} questions •{" "}
              {item.duration_minutes} mins
            </Text>
            {lastAttempt ? (
              <Text style={styles.scoreNote}>
                Last attempt: {lastAttempt.status} • Score:{" "}
                {lastAttempt.final_score ?? 0}/{item.total_marks}
              </Text>
            ) : null}
            <TouchableOpacity
              style={styles.btn}
              onPress={() => handleStartAssessment(item)}
            >
              <Text style={styles.btnText}>
                {lastAttempt?.status === "in_progress" ? "Resume" : "Start"}
              </Text>
            </TouchableOpacity>
          </View>
        );
      })
    );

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
      <Text style={styles.heading}>Student Hub</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}
      >
        {TABS.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.pill, active === t && styles.pillActive]}
            onPress={() => setActive(t)}
          >
            <Text style={[styles.pillText, active === t && styles.pillTextActive]}>
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
      ) : active === "Online CATs" ? (
        renderAssessments(cats, "No published CATs available right now.")
      ) : active === "Assignments" ? (
        renderAssessments(assignments, "No published assignments available right now.")
      ) : active === "Leave" ? (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>Apply for Leave</Text>
            <TextInput
              style={styles.input}
              placeholder="Date of leave (YYYY-MM-DD)"
              value={leaveDate}
              onChangeText={setLeaveDate}
            />
            <TextInput
              style={[styles.input, { height: 74, textAlignVertical: "top" }]}
              placeholder="Reason for leave..."
              multiline
              value={leaveReason}
              onChangeText={setLeaveReason}
            />
            <TouchableOpacity
              style={styles.btn}
              onPress={handleApplyLeave}
              disabled={submittingLeave}
            >
              <Text style={styles.btnText}>
                {submittingLeave ? "Submitting..." : "Submit Leave"}
              </Text>
            </TouchableOpacity>
          </View>
          {(leaveData?.history ?? []).map((lv) => (
            <View key={lv.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{lv.date}</Text>
                <Text style={styles.badge}>{lv.status}</Text>
              </View>
              <Text style={styles.meta}>{lv.reason || "No reason provided"}</Text>
            </View>
          ))}
        </>
      ) : active === "Announcements" ? (
        announcements.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.meta}>No announcements yet.</Text>
          </View>
        ) : (
          announcements.map((a) => (
            <View key={a.id} style={styles.card}>
              <Text style={styles.title}>{a.title}</Text>
              <Text style={styles.meta}>{a.content}</Text>
              <Text style={styles.date}>{a.created_at?.slice(0, 10)}</Text>
            </View>
          ))
        )
      ) : active === "Reviews" ? (
        <>
          <TouchableOpacity style={styles.btn} onPress={() => setReviewOpen(true)}>
            <Text style={styles.btnText}>+ Write a Review</Text>
          </TouchableOpacity>
          {reviews.map((r) => (
            <View key={r.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{r.full_name}</Text>
                <Text style={styles.badge}>{r.rating}/5</Text>
              </View>
              <Text style={styles.meta}>{r.content}</Text>
            </View>
          ))}
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.title}>{user?.display_name || user?.name}</Text>
          <Text style={styles.meta}>
            {user?.registration_no} • {user?.school_name}
          </Text>
          <TouchableOpacity style={styles.outlineBtn} onPress={() => setPwOpen(true)}>
            <Text style={styles.outlineText}>Change Password</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={runnerOpen} animationType="slide" onRequestClose={() => setRunnerOpen(false)}>
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{runnerAssessment?.title}</Text>
              <Text style={styles.meta}>
                {runnerAssessment?.learning_area_name} • {runnerAssessment?.total_marks} marks
              </Text>
            </View>
            <TouchableOpacity onPress={() => setRunnerOpen(false)}>
              <Ionicons name="close" size={24} color="#111827" />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {(runnerAssessment?.questions ?? []).map((q, idx) => (
              <View key={q.id} style={styles.card}>
                <Text style={styles.title}>
                  Q{idx + 1}. {q.question_text} ({q.marks} mks)
                </Text>
                {q.question_type === "short_answer" ? (
                  <TextInput
                    style={[styles.input, { height: 74, textAlignVertical: "top" }]}
                    placeholder="Type your answer..."
                    multiline
                    value={textAnswers[q.id] ?? ""}
                    onChangeText={(v) => setTextAnswers((p) => ({ ...p, [q.id]: v }))}
                  />
                ) : (
                  q.choices.map((ch) => {
                    const selected = selectedChoices[q.id] === ch.id;
                    return (
                      <TouchableOpacity
                        key={ch.id}
                        style={[styles.choiceBtn, selected && styles.choiceActive]}
                        onPress={() =>
                          setSelectedChoices((p) => ({ ...p, [q.id]: ch.id }))
                        }
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            selected && { color: "#FFFFFF", fontWeight: "700" },
                          ]}
                        >
                          {ch.choice_text}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            ))}
            <TouchableOpacity
              style={styles.btn}
              onPress={handleSubmitAttempt}
              disabled={submittingAttempt}
            >
              <Text style={styles.btnText}>
                {submittingAttempt ? "Submitting..." : "Submit Assessment"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={reviewOpen} transparent animationType="fade" onRequestClose={() => setReviewOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>Write a Review</Text>
            <TextInput
              style={styles.input}
              placeholder="Location"
              value={revLocation}
              onChangeText={setRevLocation}
            />
            <View style={styles.row}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity
                  key={n}
                  style={[styles.starBtn, revRating >= n && styles.starActive]}
                  onPress={() => setRevRating(n)}
                >
                  <Text style={{ fontWeight: "700", fontSize: 12 }}>{n}★</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: "top" }]}
              placeholder="Your message..."
              multiline
              value={revContent}
              onChangeText={setRevContent}
            />
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.outlineBtn, { flex: 1 }]}
                onPress={() => setReviewOpen(false)}
              >
                <Text style={styles.outlineText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={handleSubmitReview}>
                <Text style={styles.btnText}>Submit</Text>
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
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  tabRow: { gap: 8 },
  pill: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillActive: { backgroundColor: "#245C3E", borderColor: "#245C3E" },
  pillText: { fontSize: 13, fontWeight: "700", color: "#374151" },
  pillTextActive: { color: "#FFFFFF" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  row: { flexDirection: "row", gap: 8 },
  title: { fontSize: 15, fontWeight: "800", color: "#111827" },
  meta: { fontSize: 13, color: "#6B7280" },
  date: { fontSize: 11, color: "#9CA3AF" },
  badge: {
    backgroundColor: "#E6F0EA",
    color: "#245C3E",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  scoreNote: { fontSize: 12, fontWeight: "700", color: "#245C3E" },
  btn: {
    backgroundColor: "#2F6F4E",
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 2,
  },
  btnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: "#DCD9CC",
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: "center",
  },
  outlineText: { color: "#111827", fontWeight: "700", fontSize: 13 },
  logoutBtn: {
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: "center",
  },
  logoutText: { color: "#B91C1C", fontWeight: "800", fontSize: 13 },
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
  modalScreen: { flex: 1, backgroundColor: "#F6F5EE" },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E2D5",
  },
  choiceBtn: {
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#F9FAFB",
  },
  choiceActive: { backgroundColor: "#245C3E", borderColor: "#245C3E" },
  choiceText: { fontSize: 13, color: "#111827" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 18, gap: 10 },
  starBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    alignItems: "center",
  },
  starActive: { backgroundColor: "#FEF3C7", borderColor: "#D97706" },
});
