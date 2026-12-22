import { useCallback, useEffect, useMemo, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { teachersApi } from "@/services/teacher/teacher-api";
import {
  sharedApi,
  type OnlineAssessment,
  type OnlineAssessmentAttempt,
} from "@/services/shared-api";

const SUB_TABS = ["Take Attendance", "History", "Assessments"] as const;
type SubTab = (typeof SUB_TABS)[number];
const TERMS = ["Term 1", "Term 2", "Term 3"] as const;

type AttendanceStatus = "Present" | "Absent";

type PupilRow = {
  registration_no: string;
  first_name: string;
  surname: string;
  grade: string;
  stream: string;
};

type AttendanceRecord = {
  id: number;
  registration_no: string;
  date_of_attendance: string;
  status: string;
  term: string;
};

export default function TeacherAttendanceScreen() {
  const [activeTab, setActiveTab] = useState<SubTab>("Take Attendance");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [grades, setGrades] = useState<string[]>([]);
  const [streams, setStreams] = useState<string[]>([]);
  const [grade, setGrade] = useState("");
  const [stream, setStream] = useState("");
  const [term, setTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [search, setSearch] = useState("");

  const [pupils, setPupils] = useState<PupilRow[]>([]);
  const [recordedSet, setRecordedSet] = useState<Set<string>>(new Set());
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  // Online Assessments (CATs / Assignments)
  const [assessments, setAssessments] = useState<OnlineAssessment[]>([]);
  const [attemptsModalOpen, setAttemptsModalOpen] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState<OnlineAssessment | null>(
    null
  );
  const [attempts, setAttempts] = useState<OnlineAssessmentAttempt[]>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(false);
  const [manualScores, setManualScores] = useState<Record<number, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<number, string>>({});

  const loadAttendance = useCallback(
    async (
      opts?: { grade?: string; stream?: string; term?: string; date?: string },
      isPull = false
    ) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await teachersApi.getAttendance({
          grade: opts?.grade ?? (grade || undefined),
          stream: opts?.stream ?? (stream || undefined),
          filter_term: opts?.term ?? term,
          date_of_attendance: opts?.date ?? selectedDate,
        });

        const nextGrades = Array.isArray(res?.grades) ? res.grades : [];
        const nextStreams = Array.isArray(res?.streams) ? res.streams : [];
        setGrades(nextGrades);
        setStreams(nextStreams);
        if (res?.grade) setGrade(res.grade);
        if (res?.stream) setStream(res.stream);
        if (res?.selected_date) setSelectedDate(res.selected_date);

        const nextPupils: PupilRow[] = Array.isArray(res?.pupils) ? res.pupils : [];
        setPupils(nextPupils);

        const recorded: string[] = Array.isArray(res?.attendance_recorded)
          ? res.attendance_recorded.map(String)
          : [];
        setRecordedSet(new Set(recorded));

        const nextRecords: AttendanceRecord[] = Array.isArray(res?.attendance_records)
          ? res.attendance_records
          : [];
        setRecords(nextRecords);

        // Pre-populate statuses (default Present for unrecorded pupils)
        const nextStatuses: Record<string, AttendanceStatus> = {};
        for (const p of nextPupils) {
          const existing = nextRecords.find(
            (r) =>
              String(r.registration_no) === String(p.registration_no) &&
              r.date_of_attendance === (res?.selected_date ?? selectedDate)
          );
          nextStatuses[p.registration_no] =
            existing?.status === "Absent" ? "Absent" : "Present";
        }
        setStatuses(nextStatuses);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load attendance data."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [grade, stream, term, selectedDate]
  );

  const loadAssessments = useCallback(async () => {
    try {
      const list = await sharedApi.getAssessments();
      setAssessments(Array.isArray(list) ? list : []);
    } catch {
      setAssessments([]);
    }
  }, []);

  useEffect(() => {
    loadAttendance();
    loadAssessments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cycleValue = (list: string[], current: string, onPick: (v: string) => void) => {
    if (!list.length) return;
    const idx = list.indexOf(current);
    onPick(list[(idx + 1) % list.length]);
  };

  const setPupilStatus = (regNo: string, value: AttendanceStatus) => {
    setStatuses((prev) => ({ ...prev, [regNo]: value }));
  };

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    for (const p of pupils) next[p.registration_no] = "Present";
    setStatuses(next);
  };

  const filteredPupils = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pupils;
    return pupils.filter((p) => {
      const fullName = `${p.first_name} ${p.surname}`.toLowerCase();
      return (
        fullName.includes(q) || p.registration_no.toLowerCase().includes(q)
      );
    });
  }, [pupils, search]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const p of pupils) {
      if (statuses[p.registration_no] === "Absent") absent += 1;
      else present += 1;
    }
    return { present, absent };
  }, [pupils, statuses]);

  const historyGroups = useMemo(() => {
    const map = new Map<string, { date: string; term: string; present: number; absent: number }>();
    for (const r of records) {
      const key = `${r.date_of_attendance}|${r.term}`;
      const existing = map.get(key) ?? {
        date: r.date_of_attendance,
        term: r.term || term,
        present: 0,
        absent: 0,
      };
      if (r.status === "Present") existing.present += 1;
      else existing.absent += 1;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [records, term]);

  const saveAttendance = async () => {
    if (!grade || !stream) {
      Alert.alert("No Class Selected", "Select your assigned class first.");
      return;
    }
    if (!pupils.length) {
      Alert.alert("No Learners", "There are no learners in this class.");
      return;
    }
    setSaving(true);
    try {
      const res = await teachersApi.saveAttendance({
        grade,
        stream,
        term_select: term,
        date_of_attendance: selectedDate,
        statuses,
      });
      Alert.alert("Saved", res.detail || "Attendance saved successfully.");
      await loadAttendance({ grade, stream, term, date: selectedDate }, true);
    } catch (err) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not save attendance."
      );
    } finally {
      setSaving(false);
    }
  };

  const openAttempts = async (assessment: OnlineAssessment) => {
    setActiveAssessment(assessment);
    setAttemptsModalOpen(true);
    setLoadingAttempts(true);
    try {
      const list = await sharedApi.getAssessmentAttempts(assessment.id);
      setAttempts(Array.isArray(list) ? list : []);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to load attempts.");
      setAttempts([]);
    } finally {
      setLoadingAttempts(false);
    }
  };

  const togglePublish = async (assessment: OnlineAssessment) => {
    try {
      await sharedApi.updateAssessment(assessment.id, {
        is_published: !assessment.is_published,
      });
      await loadAssessments();
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not update status.");
    }
  };

  const handleGradeAttempt = async (attempt: OnlineAssessmentAttempt) => {
    try {
      await sharedApi.gradeAttempt(attempt.id, {
        manual_score: manualScores[attempt.id] ?? attempt.manual_score ?? 0,
        teacher_feedback: feedbacks[attempt.id] ?? attempt.teacher_feedback ?? "",
      });
      Alert.alert("Graded", "Attempt score and feedback updated.");
      if (activeAssessment) openAttempts(activeAssessment);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Grading failed.");
    }
  };

  const renderTakeAttendance = () => (
    <View style={styles.section}>
      <View style={styles.headerCard}>
        <Text style={styles.pageTitle}>
          Roll Call — {grade && stream ? `${grade} ${stream}` : "Class Teacher Only"}
        </Text>
        <Text style={styles.pageSub}>
          Tap P (Present) or A (Absent) for each learner, then submit.
        </Text>

        <View style={styles.filterRow}>
          {grades.length > 0 && (
            <TouchableOpacity
              style={styles.filterChip}
              onPress={() =>
                cycleValue(grades, grade, (g) => {
                  setGrade(g);
                  loadAttendance({ grade: g, stream, term, date: selectedDate });
                })
              }
            >
              <Text style={styles.filterText}>{grade || "Grade"} ▾</Text>
            </TouchableOpacity>
          )}
          {streams.length > 0 && (
            <TouchableOpacity
              style={styles.filterChip}
              onPress={() =>
                cycleValue(streams, stream, (s) => {
                  setStream(s);
                  loadAttendance({ grade, stream: s, term, date: selectedDate });
                })
              }
            >
              <Text style={styles.filterText}>Stream {stream || "-"} ▾</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.filterChip}
            onPress={() =>
              cycleValue([...TERMS], term, (t) => {
                setTerm(t as (typeof TERMS)[number]);
                loadAttendance({ grade, stream, term: t, date: selectedDate });
              })
            }
          >
            <Text style={styles.filterText}>{term} ▾</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryChip} onPress={markAllPresent}>
            <Text style={styles.secondaryChipText}>All Present</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.dateRow}>
          <TextInput
            style={[styles.searchInput, { flex: 1 }]}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#9CA3AF"
            value={selectedDate}
            onChangeText={setSelectedDate}
          />
          <TouchableOpacity
            style={styles.loadBtn}
            onPress={() => loadAttendance({ grade, stream, term, date: selectedDate })}
          >
            <Text style={styles.loadBtnText}>Load</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.searchInput}
          placeholder="Search learner name or reg no..."
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.summaryRow}>
        <View style={[styles.summaryBox, { borderTopColor: "#16A34A" }]}>
          <Text style={styles.summaryValue}>{counts.present}</Text>
          <Text style={styles.summaryLabel}>Present</Text>
        </View>
        <View style={[styles.summaryBox, { borderTopColor: "#DC2626" }]}>
          <Text style={styles.summaryValue}>{counts.absent}</Text>
          <Text style={styles.summaryLabel}>Absent</Text>
        </View>
        <View style={[styles.summaryBox, { borderTopColor: "#245C3E" }]}>
          <Text style={styles.summaryValue}>{recordedSet.size}</Text>
          <Text style={styles.summaryLabel}>Saved</Text>
        </View>
      </View>

      {!loading && filteredPupils.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No pupils found</Text>
          <Text style={styles.cardDate}>
            Attendance roll call requires being assigned as Class Teacher for a grade & stream.
          </Text>
        </View>
      ) : (
        filteredPupils.map((p) => {
          const st = statuses[p.registration_no] ?? "Present";
          const already = recordedSet.has(String(p.registration_no));
          return (
            <View key={p.registration_no} style={styles.listCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>
                  {p.first_name} {p.surname}
                </Text>
                <Text style={styles.cardDate}>
                  {p.registration_no}
                  {already ? " • Recorded" : ""}
                </Text>
              </View>
              <View style={styles.statusGroup}>
                {(["Present", "Absent"] as const).map((opt) => {
                  const active = st === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.statusBtn,
                        active && opt === "Present" && styles.statusPresent,
                        active && opt === "Absent" && styles.statusAbsent,
                      ]}
                      onPress={() => setPupilStatus(p.registration_no, opt)}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          active && styles.statusTextActive,
                        ]}
                      >
                        {opt[0]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })
      )}

      {pupils.length > 0 && (
        <TouchableOpacity
          style={[styles.primaryBtn, saving && { opacity: 0.7 }]}
          onPress={saveAttendance}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Save Attendance</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );

  const renderHistory = () => (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>RECORDED ATTENDANCE SESSIONS</Text>
      {historyGroups.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No attendance history yet</Text>
          <Text style={styles.cardDate}>
            Saved daily roll calls for your class will appear here.
          </Text>
        </View>
      ) : (
        historyGroups.map((h) => (
          <View key={`${h.date}-${h.term}`} style={styles.historyCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{h.date}</Text>
              <Text style={styles.avgPill}>{h.term}</Text>
            </View>
            <Text style={styles.cardMeta}>
              Present: {h.present} • Absent: {h.absent}
            </Text>
          </View>
        ))
      )}
    </View>
  );

  const renderAssessments = () => (
    <View style={styles.section}>
      <View style={styles.rowBetween}>
        <Text style={styles.sectionLabel}>ONLINE CATs & ASSIGNMENTS</Text>
        <TouchableOpacity onPress={loadAssessments}>
          <Ionicons name="refresh" size={18} color="#245C3E" />
        </TouchableOpacity>
      </View>

      {assessments.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No online assessments found</Text>
          <Text style={styles.cardDate}>
            Online CATs and assignments you create will appear here for publishing & grading.
          </Text>
        </View>
      ) : (
        assessments.map((a) => (
          <View key={a.id} style={styles.historyCard}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { flex: 1 }]}>{a.title}</Text>
              <Text
                style={[
                  styles.avgPill,
                  !a.is_published && { backgroundColor: "#FEF3C7", color: "#92400E" },
                ]}
              >
                {a.is_published ? "Published" : "Draft"}
              </Text>
            </View>
            <Text style={styles.cardMeta}>
              {a.learning_area_name} • {a.grade} {a.stream} • {a.assessment_type.toUpperCase()}
            </Text>
            <Text style={styles.cardDate}>
              {a.term} {a.year} • {a.question_count ?? a.questions?.length ?? 0} Qs •{" "}
              {a.attempt_count ?? 0} attempts • {a.total_marks} marks
            </Text>
            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.outlineBtn} onPress={() => togglePublish(a)}>
                <Text style={styles.outlineBtnText}>
                  {a.is_published ? "Unpublish" : "Publish"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.solidSmBtn} onPress={() => openAttempts(a)}>
                <Text style={styles.solidSmText}>View Attempts</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </View>
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            loadAttendance(undefined, true);
            loadAssessments();
          }}
          tintColor="#245C3E"
        />
      }
    >
      <Text style={styles.screenHeading}>Attendance & Assessments</Text>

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

      {loading && activeTab !== "Assessments" ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
      ) : (
        <>
          {activeTab === "Take Attendance" && renderTakeAttendance()}
          {activeTab === "History" && renderHistory()}
          {activeTab === "Assessments" && renderAssessments()}
        </>
      )}

      <Modal
        visible={attemptsModalOpen}
        animationType="slide"
        onRequestClose={() => setAttemptsModalOpen(false)}
      >
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{activeAssessment?.title}</Text>
              <Text style={styles.cardDate}>Student Attempts & Grading</Text>
            </View>
            <TouchableOpacity onPress={() => setAttemptsModalOpen(false)}>
              <Ionicons name="close" size={24} color="#111827" />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
            {loadingAttempts ? (
              <ActivityIndicator color="#245C3E" />
            ) : attempts.length === 0 ? (
              <Text style={styles.cardDate}>No student attempts submitted yet.</Text>
            ) : (
              attempts.map((att) => (
                <View key={att.id} style={styles.historyCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      {att.student_name || att.admission_number}
                    </Text>
                    <Text style={styles.avgPill}>{att.status}</Text>
                  </View>
                  <Text style={styles.cardMeta}>
                    Score: {att.final_score ?? 0} / {att.total_marks ?? 0} (Auto:{" "}
                    {att.auto_score ?? 0})
                  </Text>
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Manual score for short answers"
                    keyboardType="numeric"
                    value={
                      manualScores[att.id] ??
                      (att.manual_score != null ? String(att.manual_score) : "")
                    }
                    onChangeText={(v) =>
                      setManualScores((p) => ({ ...p, [att.id]: v }))
                    }
                  />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Teacher feedback..."
                    value={feedbacks[att.id] ?? att.teacher_feedback ?? ""}
                    onChangeText={(v) =>
                      setFeedbacks((p) => ({ ...p, [att.id]: v }))
                    }
                  />
                  <TouchableOpacity
                    style={styles.solidSmBtn}
                    onPress={() => handleGradeAttempt(att)}
                  >
                    <Text style={styles.solidSmText}>Save Grade</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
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
  headerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 10,
  },
  pageTitle: { fontSize: 18, fontWeight: "800", color: "#111827" },
  pageSub: { fontSize: 12, color: "#6B7280" },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: {
    backgroundColor: "#F6F5EE",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterText: { fontSize: 12, fontWeight: "600", color: "#1F2937" },
  secondaryChip: {
    backgroundColor: "#E6F0EA",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  secondaryChipText: { fontSize: 12, fontWeight: "700", color: "#245C3E" },
  dateRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  loadBtn: {
    backgroundColor: "#245C3E",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  loadBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  searchInput: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#111827",
  },
  errorText: { color: "#B91C1C", fontSize: 13, fontWeight: "600" },
  summaryRow: { flexDirection: "row", gap: 8 },
  summaryBox: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 10,
    borderTopWidth: 3,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    alignItems: "center",
  },
  summaryValue: { fontSize: 20, fontWeight: "800", color: "#111827" },
  summaryLabel: { fontSize: 11, color: "#6B7280", fontWeight: "600" },
  listCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  historyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 6,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#CBD5C0",
    alignItems: "center",
    gap: 4,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#111827" },
  cardMeta: { fontSize: 13, color: "#4B5563" },
  cardDate: { fontSize: 12, color: "#6B7280" },
  statusGroup: { flexDirection: "row", gap: 6 },
  statusBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    justifyContent: "center",
    alignItems: "center",
  },
  statusPresent: { backgroundColor: "#16A34A", borderColor: "#16A34A" },
  statusAbsent: { backgroundColor: "#DC2626", borderColor: "#DC2626" },
  statusText: { fontSize: 13, fontWeight: "700", color: "#374151" },
  statusTextActive: { color: "#FFFFFF" },
  primaryBtn: {
    backgroundColor: "#2F6F4E",
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#6B7280",
    letterSpacing: 0.6,
  },
  avgPill: {
    fontSize: 11,
    fontWeight: "800",
    color: "#245C3E",
    backgroundColor: "#E6F0EA",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  btnRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  outlineBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  outlineBtnText: { fontSize: 12, fontWeight: "700", color: "#111827" },
  solidSmBtn: {
    flex: 1,
    backgroundColor: "#245C3E",
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  solidSmText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
  modalScreen: { flex: 1, backgroundColor: "#F6F5EE" },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E2D5",
  },
  modalTitle: { fontSize: 17, fontWeight: "800", color: "#111827" },
});
