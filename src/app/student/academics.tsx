import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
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
import {
  studentApi,
  type StudentAcademicsPayload,
  type StudentResourceItem,
  type StudentStrandItem,
} from "@/services/student/student-api";
import { sharedApi, type TimetablePayload } from "@/services/shared-api";
import { TimetableView } from "@/components/timetable-view";

const TERMS = ["Term 1", "Term 2", "Term 3"] as const;

export default function StudentAcademicsScreen() {
  const [view, setView] = useState<"Performance" | "Timetable">("Performance");
  const [tab, setTab] = useState<"Subjects" | "Competencies" | "Resources">("Subjects");
  const [term, setTerm] = useState<(typeof TERMS)[number]>("Term 1");
  const [system, setSystem] = useState<"CBA" | "Summative">("CBA");
  const [year, setYear] = useState<string>(String(new Date().getFullYear()));

  const [data, setData] = useState<StudentAcademicsPayload | null>(null);
  const [resources, setResources] = useState<StudentResourceItem[]>([]);
  const [timetable, setTimetable] = useState<TimetablePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Subject Strands modal
  const [strandsOpen, setStrandsOpen] = useState(false);
  const [strandsTitle, setStrandsTitle] = useState("");
  const [strandsList, setStrandsList] = useState<StudentStrandItem[]>([]);
  const [loadingStrands, setLoadingStrands] = useState(false);

  // Study note modal
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteResource, setNoteResource] = useState<StudentResourceItem | null>(null);
  const [noteText, setNoteText] = useState("");

  const loadAll = useCallback(
    async (isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      try {
        const [acad, resList, tt] = await Promise.all([
          studentApi.getAcademics({ term, year, system }).catch(() => null),
          studentApi.getResources({ term }).catch(() => []),
          sharedApi.getStudentTimetable({ term, year }).catch(() => null),
        ]);
        setData(acad);
        setResources(Array.isArray(resList) ? resList : []);
        setTimetable(tt);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [term, year, system]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openStrands = async (subject: string) => {
    setStrandsTitle(subject);
    setStrandsOpen(true);
    setLoadingStrands(true);
    try {
      const res = await studentApi.getSubjectStrands({ subject, term, year });
      setStrandsList(res.strands ?? []);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not load strands.");
      setStrandsList([]);
    } finally {
      setLoadingStrands(false);
    }
  };

  const openNote = async (resource: StudentResourceItem) => {
    setNoteResource(resource);
    setNoteOpen(true);
    try {
      const res = await studentApi.getNote(resource.id);
      setNoteText(res.content ?? "");
    } catch {
      setNoteText("");
    }
  };

  const handleSaveNote = async () => {
    if (!noteResource) return;
    try {
      await studentApi.saveNote(noteResource.id, noteText);
      Alert.alert("Saved", "Study note saved.");
      setNoteOpen(false);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save note.");
    }
  };

  const subjects = data?.subjects ?? [];
  const competencies = data?.competencies ?? [];

  const cycleTerm = () => setTerm(TERMS[(TERMS.indexOf(term) + 1) % TERMS.length]);
  const cycleYear = () => {
    const choices = data?.year_choices?.map(String) ?? [String(new Date().getFullYear())];
    if (choices.length <= 1) return;
    const idx = choices.indexOf(year);
    setYear(choices[(idx + 1) % choices.length]);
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
      <View style={styles.segRow}>
        <TouchableOpacity
          style={[styles.segBtn, view === "Performance" && styles.segActive]}
          onPress={() => setView("Performance")}
        >
          <Text style={[styles.segText, view === "Performance" && styles.segTextActive]}>
            Performance
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, view === "Timetable" && styles.segActive]}
          onPress={() => setView("Timetable")}
        >
          <Text style={[styles.segText, view === "Timetable" && styles.segTextActive]}>
            My Timetable
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        <TouchableOpacity style={styles.filterChip} onPress={cycleTerm}>
          <Text style={styles.filterText}>{term} ▾</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.filterChip} onPress={cycleYear}>
          <Text style={styles.filterText}>{year} ▾</Text>
        </TouchableOpacity>
        {view === "Performance" && (
          <TouchableOpacity
            style={styles.filterChip}
            onPress={() => setSystem((s) => (s === "CBA" ? "Summative" : "CBA"))}
          >
            <Text style={styles.filterText}>{system} ▾</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 28 }} />
      ) : view === "Performance" ? (
        <>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.meCircle}>
                <Text style={styles.meText}>
                  {system === "CBA" ? data?.overall_rating || "N/A" : "AVG"}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>OVERALL PERFORMANCE ({system})</Text>
                <Text style={styles.meTitle}>
                  {system === "CBA"
                    ? data?.overall_remark || "No data yet"
                    : `${data?.overall_mean_score ?? 0}%`}
                </Text>
                <Text style={styles.meta}>
                  Mean Level: {data?.overall_mean_level ?? 0} • Mean Score:{" "}
                  {data?.overall_mean_score ?? 0}%
                </Text>
              </View>
            </View>
            {data?.class_teacher_comment ? (
              <Text style={styles.commentBox}>
                Class Teacher: {data.class_teacher_comment}
              </Text>
            ) : null}
            {data?.headteacher_comment ? (
              <Text style={styles.commentBox}>
                Headteacher: {data.headteacher_comment}
              </Text>
            ) : null}
          </View>

          <View style={styles.tabRow}>
            {(["Subjects", "Competencies", "Resources"] as const).map((t) => (
              <TouchableOpacity key={t} style={styles.tabItem} onPress={() => setTab(t)}>
                <Text style={[styles.tabLabel, tab === t && styles.tabLabelActive]}>
                  {t === "Subjects"
                    ? `Subjects (${subjects.length})`
                    : t === "Competencies"
                      ? `Competencies (${competencies.length})`
                      : `Resources (${resources.length})`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {tab === "Subjects" ? (
            subjects.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.subName}>No subject marks recorded yet.</Text>
              </View>
            ) : (
              subjects.map((s) => {
                const pct = Math.min(100, Math.max(0, Math.round(Number(s.score ?? 0))));
                return (
                  <View key={s.subject} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.subName}>{s.subject}</Text>
                        <Text style={styles.meta}>Teacher: {s.teacher}</Text>
                      </View>
                      <Text style={styles.bandChip}>
                        {system === "Summative" ? s.grade || "—" : s.rating || "N/A"}
                      </Text>
                    </View>
                    {s.level != null && (
                      <Text style={styles.levelText}>L{Number(s.level).toFixed(1)}</Text>
                    )}
                    <Text style={styles.pctText}>Score: {Number(s.score ?? 0).toFixed(1)}%</Text>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${pct}%` }]} />
                    </View>
                    <View style={styles.btnRow}>
                      <TouchableOpacity
                        style={styles.outlineBtn}
                        onPress={() => openStrands(s.subject)}
                      >
                        <Text style={styles.outlineText}>View Strands</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )
          ) : tab === "Competencies" ? (
            competencies.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.subName}>No competency ratings yet.</Text>
              </View>
            ) : (
              competencies.map((c, idx) => (
                <View key={`${c.competency}-${idx}`} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.subName}>{c.competency}</Text>
                    <Text style={styles.bandChip}>{c.rating}</Text>
                  </View>
                  <Text style={styles.meta}>Level {c.level} / 4</Text>
                  {c.comment ? <Text style={styles.commentBox}>{c.comment}</Text> : null}
                </View>
              ))
            )
          ) : resources.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.subName}>No learning resources for {term}.</Text>
            </View>
          ) : (
            resources.map((r) => (
              <View key={r.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.subName, { flex: 1 }]}>{r.title}</Text>
                  <Text style={styles.bandChip}>{r.type}</Text>
                </View>
                <Text style={styles.meta}>
                  {r.subject} • Progress: {r.progress?.progress ?? 0}%
                </Text>
                <View style={styles.btnRow}>
                  <TouchableOpacity
                    style={styles.outlineBtn}
                    onPress={() => {
                      if (r.url_or_file) Linking.openURL(r.url_or_file).catch(() => {});
                    }}
                  >
                    <Text style={styles.outlineText}>Open</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.solidBtn} onPress={() => openNote(r)}>
                    <Text style={styles.solidText}>Study Note</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </>
      ) : (
        <TimetableView data={timetable} mode="student" />
      )}

      <Modal
        visible={strandsOpen}
        animationType="slide"
        onRequestClose={() => setStrandsOpen(false)}
      >
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <Text style={styles.heading}>{strandsTitle} Strands</Text>
            <TouchableOpacity onPress={() => setStrandsOpen(false)}>
              <Ionicons name="close" size={24} color="#111827" />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
            {loadingStrands ? (
              <ActivityIndicator color="#245C3E" />
            ) : strandsList.length === 0 ? (
              <Text style={styles.meta}>No strands recorded for this subject.</Text>
            ) : (
              strandsList.map((st) => (
                <View key={st.id} style={styles.card}>
                  <Text style={styles.subName}>{st.name}</Text>
                  {st.sub_strands.map((ss) => (
                    <View key={ss.id} style={styles.subStrandRow}>
                      <Text style={styles.ssName}>{ss.name}</Text>
                      <Text style={styles.meta}>
                        {ss.score != null
                          ? `Score: ${ss.score}% • Level ${ss.level ?? "—"}`
                          : "Not yet scored"}
                      </Text>
                      {ss.remark ? <Text style={styles.meta}>{ss.remark}</Text> : null}
                    </View>
                  ))}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={noteOpen} transparent animationType="fade" onRequestClose={() => setNoteOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.subName}>Study Note — {noteResource?.title}</Text>
            <TextInput
              style={styles.noteInput}
              multiline
              placeholder="Write your notes here..."
              value={noteText}
              onChangeText={setNoteText}
            />
            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.outlineBtn} onPress={() => setNoteOpen(false)}>
                <Text style={styles.outlineText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.solidBtn} onPress={handleSaveNote}>
                <Text style={styles.solidText}>Save Note</Text>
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
  segRow: { flexDirection: "row", gap: 8 },
  segBtn: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  segActive: { backgroundColor: "#245C3E", borderColor: "#245C3E" },
  segText: { fontWeight: "700", color: "#374151", fontSize: 13 },
  segTextActive: { color: "#FFFFFF" },
  filterRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  filterChip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterText: { fontSize: 12, fontWeight: "700", color: "#111827" },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  heading: { fontSize: 20, fontWeight: "800", color: "#111827" },
  meta: { fontSize: 12, color: "#6B7280" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  meCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    borderColor: "#86EFAC",
    justifyContent: "center",
    alignItems: "center",
  },
  meText: { fontSize: 15, fontWeight: "800", color: "#3D6B4F" },
  label: { fontSize: 10, fontWeight: "800", color: "#6B7280" },
  meTitle: { fontSize: 18, fontWeight: "800", color: "#3D6B4F" },
  commentBox: {
    fontSize: 12,
    color: "#374151",
    backgroundColor: "#F6F5EE",
    padding: 10,
    borderRadius: 8,
  },
  tabRow: {
    flexDirection: "row",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E2D5",
    paddingBottom: 8,
  },
  tabItem: { paddingVertical: 4 },
  tabLabel: { fontSize: 13, fontWeight: "600", color: "#6B7280" },
  tabLabelActive: { color: "#245C3E", fontWeight: "800" },
  subName: { fontSize: 16, fontWeight: "800", color: "#111827" },
  bandChip: {
    backgroundColor: "#DCFCE7",
    color: "#166534",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  levelText: { fontSize: 22, fontWeight: "800", color: "#16A34A" },
  pctText: { fontSize: 12, fontWeight: "700", color: "#374151" },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
  },
  fill: { height: "100%", backgroundColor: "#16A34A" },
  btnRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  outlineBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  outlineText: { fontWeight: "700", color: "#1F2937", fontSize: 12 },
  solidBtn: {
    flex: 1,
    backgroundColor: "#3D6B4F",
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  solidText: { fontWeight: "700", color: "#FFFFFF", fontSize: 12 },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    alignItems: "center",
    gap: 4,
  },
  modalScreen: { flex: 1, backgroundColor: "#F6F5EE" },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E2D5",
  },
  subStrandRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    gap: 2,
  },
  ssName: { fontSize: 13, fontWeight: "700", color: "#111827" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 18, gap: 10 },
  noteInput: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    padding: 12,
    height: 120,
    textAlignVertical: "top",
    color: "#111827",
  },
});
