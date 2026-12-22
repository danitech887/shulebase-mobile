import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { teachersApi } from "@/services/teacher/teacher-api";

type ScreenMode = "overview" | "management";

type TopicItem = {
  id: number | string;
  name: string;
  description?: string;
};

type StrandItem = {
  id: number | string;
  name: string;
  grade: string;
  stream: string;
  subject: string;
  topics: TopicItem[];
};

type AssignmentScope = {
  grade: string;
  stream: string;
  subject: string;
};

type CbcLevelCode = "L1" | "L2" | "L3" | "L4";

type PortfolioFile = {
  uri: string;
  name: string;
  mimeType?: string;
  size?: number;
};

type StudentRow = {
  id: string;
  admission_no: string;
  name: string;
  grade: string;
  stream: string;
  rawScore: string;
  remarks: string;
  portfolioFile: PortfolioFile | null;
  existingPortfolioUrl?: string;
  remarkEdited?: boolean;
};

type PerfRow = {
  subject: string;
  formative_avg: number;
  summative_avg: number;
};

type PickerOption = { label: string; value: string };

const TERM_OPTIONS: PickerOption[] = [
  { label: "Term 1", value: "Term 1" },
  { label: "Term 2", value: "Term 2" },
  { label: "Term 3", value: "Term 3" },
];

const CATEGORY_OPTIONS: PickerOption[] = [
  { label: "Class Work", value: "Class Work" },
  { label: "HomeWork", value: "HomeWork" },
  { label: "Exam", value: "Exam" },
  { label: "SBA-Written", value: "SBA-Written" },
  { label: "SBA-Practical", value: "SBA-Practical" },
  { label: "SBA-Project", value: "SBA-Project" },
  { label: "SBA-Oral", value: "SBA-Oral" },
  { label: "SBA-Observation", value: "SBA-Observation" },
];

const EXAM_TYPE_OPTIONS: PickerOption[] = [
  { label: "Opener", value: "Opener" },
  { label: "Mid Term", value: "Mid Term" },
  { label: "End Term", value: "End Term" },
];

const asArray = (payload: any, keys: string[] = []): any[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const k of [...keys, "results", "data", "items"]) {
    if (Array.isArray(payload[k])) return payload[k];
  }
  return [];
};

const toCleanString = (val: unknown): string => {
  if (typeof val === "string") return val.trim();
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    return String(
      obj.name ?? obj.label ?? obj.title ?? obj.grade ?? obj.stream ?? ""
    ).trim();
  }
  return val == null ? "" : String(val).trim();
};

const normKey = (val: string) =>
  val.replace(/^stream\s+/i, "").trim().toLowerCase();

const matchesGradeOrStream = (
  rowGrade: string,
  rowStream: string,
  targetGrade: string,
  targetStream: string
) => {
  if (targetGrade && rowGrade && normKey(rowGrade) !== normKey(targetGrade)) {
    return false;
  }
  if (targetStream && rowStream && normKey(rowStream) !== normKey(targetStream)) {
    return false;
  }
  return true;
};

const computeCbcLevel = (pct: number) => {
  if (pct >= 80) {
    return {
      code: "L4" as CbcLevelCode,
      label: "Exceeding",
      remark: "Excellent work; demonstrates strong mastery.",
      color: "#166534",
      bg: "#DCFCE7",
    };
  }
  if (pct >= 50) {
    return {
      code: "L3" as CbcLevelCode,
      label: "Meeting",
      remark: "Good progress; meets expected standards.",
      color: "#1E40AF",
      bg: "#DBEAFE",
    };
  }
  if (pct >= 25) {
    return {
      code: "L2" as CbcLevelCode,
      label: "Approaching",
      remark: "Fair attempt; needs guided practice.",
      color: "#92400E",
      bg: "#FEF3C7",
    };
  }
  return {
    code: "L1" as CbcLevelCode,
    label: "Below",
    remark: "Needs improvement; extra support recommended.",
    color: "#991B1B",
    bg: "#FEE2E2",
  };
};

const autoRemarkForScore = (
  rawScore: string,
  maxScore = 100,
  existingRemarks = "",
  remarkEdited = false
): string => {
  const trimmed = rawScore.trim();
  if (!trimmed) return "";
  const num = Number(trimmed);
  if (Number.isNaN(num)) return existingRemarks;
  const max = Math.max(1, maxScore);
  const pct = (num / max) * 100;
  const auto = computeCbcLevel(pct).remark;
  if (remarkEdited && existingRemarks.trim()) return existingRemarks;
  return auto;
};

const normalizeStudent = (raw: any, idx: number, maxScore = 100): StudentRow => {
  const adm = String(
    raw?.admission_no ?? raw?.registration_no ?? raw?.student_id ?? `STU-${idx + 1}`
  );
  const fullName =
    raw?.name ??
    raw?.student_name ??
    [raw?.first_name, raw?.middle_name, raw?.surname].filter(Boolean).join(" ") ??
    adm;
  const existingScore = raw?.raw_score ?? raw?.score ?? raw?.marks ?? raw?.raw ?? "";
  const rawStr =
    existingScore !== "" && existingScore !== null && existingScore !== undefined
      ? String(existingScore)
      : "";
  const existingRemarks = String(raw?.remarks ?? raw?.comment ?? "").trim();
  const existingUrl = toCleanString(
    raw?.portfolio_file ?? raw?.portfolio_url ?? raw?.portfolio ?? ""
  );
  return {
    id: String(raw?.id ?? adm),
    admission_no: adm,
    name: String(fullName),
    grade: toCleanString(
      raw?.grade ?? raw?.grade_name ?? raw?.class_name ?? raw?.class_level ?? ""
    ),
    stream: toCleanString(raw?.stream ?? raw?.stream_name ?? ""),
    rawScore: rawStr,
    remarks:
      existingRemarks ||
      (rawStr ? autoRemarkForScore(rawStr, maxScore, "", false) : ""),
    portfolioFile: null,
    existingPortfolioUrl: existingUrl.startsWith("http") || existingUrl.startsWith("/")
      ? existingUrl
      : "",
    remarkEdited: Boolean(existingRemarks),
  };
};

const hasRoleShape = (item: any): boolean => {
  if (!item || typeof item !== "object") return false;
  return (
    "grade" in item ||
    "grade_name" in item ||
    "class_name" in item ||
    "class_level" in item ||
    "stream" in item ||
    "stream_name" in item ||
    "subject" in item ||
    "subjects" in item ||
    "type_of_teacher" in item
  );
};

const extractAssignments = (
  rolesPayload: any,
  teacherRegNo?: string
): AssignmentScope[] => {
  const parsed: AssignmentScope[] = [];
  const targetReg = (teacherRegNo ?? "").trim().toLowerCase();

  for (const item of asArray(rolesPayload, ["roles", "assignments"])) {
    if (!hasRoleShape(item)) continue;

    const itemReg = toCleanString(item?.registration_no).toLowerCase();
    if (targetReg && itemReg && itemReg !== targetReg) continue;

    const grade = toCleanString(
      item?.grade ?? item?.grade_name ?? item?.class_name ?? item?.class_level
    );
    const stream = toCleanString(item?.stream ?? item?.stream_name);
    const rawSubjects = Array.isArray(item?.subjects)
      ? item.subjects
      : item?.subject
        ? String(item.subject).split(",")
        : [""];

    for (const rawSubj of rawSubjects) {
      const subject = toCleanString(rawSubj);
      if (grade || stream || subject) {
        parsed.push({ grade, stream, subject });
      }
    }
  }

  return parsed;
};

const buildAssignmentsFromDashboardAndStrands = (
  mergedDash: Record<string, any>,
  strandsRes: any
): AssignmentScope[] => {
  const scopes: AssignmentScope[] = [];
  const seen = new Set<string>();

  const pushScope = (grade: string, stream: string, subject: string) => {
    const g = toCleanString(grade);
    const s = toCleanString(stream);
    const sub = toCleanString(subject);
    if (!g && !s && !sub) return;
    const key = `${normKey(g)}|${normKey(s)}|${sub.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    scopes.push({ grade: g, stream: s, subject: sub });
  };

  if (Array.isArray(strandsRes?.assigned_subjects)) {
    for (const entry of strandsRes.assigned_subjects) {
      pushScope(entry?.grade, entry?.stream, entry?.subject);
    }
  }

  const dashGrades = asArray(mergedDash?.grades).map(toCleanString).filter(Boolean);
  const dashStreams = asArray(mergedDash?.streams).map(toCleanString).filter(Boolean);
  const dashSubjects = asArray(mergedDash?.subjects).map(toCleanString).filter(Boolean);

  if (
    scopes.length === 0 &&
    (dashGrades.length || dashStreams.length || dashSubjects.length)
  ) {
    const count = Math.max(dashGrades.length, dashStreams.length, 1);
    for (let i = 0; i < count; i++) {
      const g = dashGrades[i] ?? dashGrades[0] ?? "";
      const s = dashStreams[i] ?? dashStreams[0] ?? "";
      if (dashSubjects.length > 0) {
        for (const sub of dashSubjects) {
          pushScope(g, s, sub);
        }
      } else {
        pushScope(g, s, "");
      }
    }
  }

  return scopes;
};

function DropdownField({
  label,
  value,
  options,
  placeholder = "Select",
  disabled = false,
  onSelect,
}: {
  label?: string;
  value: string;
  options: PickerOption[];
  placeholder?: string;
  disabled?: boolean;
  onSelect: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedLabel =
    options.find((o) => o.value === value)?.label || value || placeholder;

  return (
    <View style={styles.fieldCol}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TouchableOpacity
        style={[styles.dropdownBtn, disabled && styles.dropdownDisabled]}
        disabled={disabled}
        onPress={() => setOpen(true)}
      >
        <Text
          numberOfLines={1}
          style={[styles.dropdownText, !value && styles.placeholderText]}
        >
          {selectedLabel}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#4B5563" />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <View style={styles.pickerCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.modalTitle}>{label || "Select Option"}</Text>
            <ScrollView style={styles.pickerScroll} nestedScrollEnabled>
              {options.length === 0 ? (
                <Text style={styles.muted}>No options available.</Text>
              ) : (
                options.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <TouchableOpacity
                      key={opt.value || "__empty__"}
                      style={[styles.pickerItem, active && styles.pickerItemActive]}
                      onPress={() => {
                        onSelect(opt.value);
                        setOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.pickerItemText,
                          active && styles.pickerItemTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {active && (
                        <Ionicons name="checkmark" size={18} color="#245C3E" />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export default function TeacherAcademicsScreen() {
  const [mode, setMode] = useState<ScreenMode>("overview");

  const [dashboard, setDashboard] = useState<Record<string, any> | null>(null);
  const [assignments, setAssignments] = useState<AssignmentScope[]>([]);
  const [teacherStudents, setTeacherStudents] = useState<StudentRow[]>([]);
  const [gradeFilter, setGradeFilter] = useState<string>("");
  const [streamFilter, setStreamFilter] = useState<string>("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");

  const [strands, setStrands] = useState<StrandItem[]>([]);
  const [expandedStrandIds, setExpandedStrandIds] = useState<Record<string, boolean>>({});
  const [strandMenuTarget, setStrandMenuTarget] = useState<StrandItem | null>(null);
  const [topicMenuTarget, setTopicMenuTarget] = useState<{
    strand: StrandItem;
    topic: TopicItem;
  } | null>(null);

  const [strandModalOpen, setStrandModalOpen] = useState(false);
  const [editingStrand, setEditingStrand] = useState<StrandItem | null>(null);
  const [strandForm, setStrandForm] = useState({
    name: "",
    subject: "",
    grade: "",
    stream: "",
  });

  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopicCtx, setEditingTopicCtx] = useState<{
    strand: StrandItem;
    topic: TopicItem | null;
  } | null>(null);
  const [topicForm, setTopicForm] = useState({ name: "", description: "" });

  const [remarksModalOpen, setRemarksModalOpen] = useState(false);
  const [remarkText, setRemarkText] = useState("");
  const [remarkStudentAdm, setRemarkStudentAdm] = useState("");

  const [summativeOpen, setSummativeOpen] = useState(false);
  const [sumScope, setSumScope] = useState({
    grade: "",
    stream: "",
    subject: "",
    term: "Term 1",
    examType: "Opener",
    year: String(new Date().getFullYear()),
    date: new Date().toISOString().slice(0, 10),
    search: "",
  });
  const [sumRows, setSumRows] = useState<StudentRow[]>([]);
  const [learningAreas, setLearningAreas] = useState<
    Array<{ id: number; name: string; grade?: string }>
  >([]);
  const [loadingSumRows, setLoadingSumRows] = useState(false);
  const [savingSum, setSavingSum] = useState(false);

  const [scoresModalOpen, setScoresModalOpen] = useState(false);
  const [scoreCtx, setScoreCtx] = useState<{
    strand: StrandItem;
    topic: TopicItem;
    term: string;
    category: string;
    date: string;
    maxScore: string;
  } | null>(null);
  const [cbcRows, setCbcRows] = useState<StudentRow[]>([]);
  const [loadingCbcRows, setLoadingCbcRows] = useState(false);
  const [savingCbc, setSavingCbc] = useState(false);

  const [perfModalOpen, setPerfModalOpen] = useState(false);
  const [perfData, setPerfData] = useState<{
    title: string;
    rows: StudentRow[];
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const initializedRef = useRef(false);

  const hasExplicitRoles = assignments.length > 0;

  const teacherRegNo = useMemo(
    () =>
      toCleanString(
        dashboard?.teacher?.registration_no ?? dashboard?.registration_no ?? ""
      ),
    [dashboard]
  );

  const gradeOptions = useMemo(() => {
    const set = new Set<string>();
    assignments.forEach((a) => a.grade && set.add(a.grade));
    return Array.from(set);
  }, [assignments]);

  const getStreamsForGrade = useCallback(
    (grade: string): string[] => {
      if (!grade) return [];
      const set = new Set<string>();
      const target = normKey(grade);
      assignments
        .filter((a) => normKey(a.grade) === target && a.stream)
        .forEach((a) => set.add(a.stream));
      return Array.from(set);
    },
    [assignments]
  );

  const getSubjectsForScope = useCallback(
    (grade?: string, stream?: string): string[] => {
      const set = new Set<string>();
      assignments
        .filter(
          (a) =>
            (!grade || !a.grade || normKey(a.grade) === normKey(grade)) &&
            (!stream || !a.stream || normKey(a.stream) === normKey(stream))
        )
        .forEach((a) => a.subject && set.add(a.subject));
      return Array.from(set);
    },
    [assignments]
  );

  const handleSelectTopGrade = (nextGrade: string) => {
    setGradeFilter(nextGrade);
    setStreamFilter("");
  };

  const handleSelectSumGrade = (nextGrade: string) => {
    const availableSubjects = getSubjectsForScope(nextGrade, "");
    setSumScope((prev) => ({
      ...prev,
      grade: nextGrade,
      stream: "",
      subject: availableSubjects.includes(prev.subject)
        ? prev.subject
        : availableSubjects[0] ?? "",
    }));
  };

  const handleSelectSumStream = (nextStream: string) => {
    const availableSubjects = getSubjectsForScope(sumScope.grade, nextStream);
    setSumScope((prev) => ({
      ...prev,
      stream: nextStream,
      subject: availableSubjects.includes(prev.subject)
        ? prev.subject
        : availableSubjects[0] ?? "",
    }));
  };

  const loadAcademics = useCallback(
    async (isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);

      try {
        const [dashRes, accountRes, rolesRes, strandsRes, marksMetaRes] =
          await Promise.all([
            teachersApi.getDashboard().catch(() => null),
            teachersApi.getAccount().catch(() => null),
            teachersApi.getRoles().catch(() => null),
            teachersApi
              .getStrands({
                grade: gradeFilter || undefined,
                stream: streamFilter || undefined,
                mine: true,
              })
              .catch(() => []),
            teachersApi
              .getLearningAreaMarks({
                grade: gradeFilter || undefined,
                stream: streamFilter || undefined,
              })
              .catch(() => null),
          ]);
        const studentsRes = marksMetaRes?.students ?? [];
        if (Array.isArray(marksMetaRes?.subjects)) {
          setLearningAreas(marksMetaRes.subjects);
        }

        const mergedDash: Record<string, any> = {
          ...(accountRes && typeof accountRes === "object" ? accountRes : {}),
          ...(dashRes && typeof dashRes === "object" ? dashRes : {}),
        };
        setDashboard(mergedDash);

        const rolesPayload =
          rolesRes && typeof rolesRes === "object" && "data" in rolesRes
            ? rolesRes.data
            : rolesRes;
        const regNo = toCleanString(
          mergedDash?.teacher?.registration_no ?? mergedDash?.registration_no ?? ""
        );

        const roleRows = extractAssignments(rolesPayload, regNo);
        const portalScopes = buildAssignmentsFromDashboardAndStrands(
          mergedDash,
          strandsRes
        );
        const parsedAssignments =
          portalScopes.length > 0 ? portalScopes : roleRows;
        setAssignments(parsedAssignments);

        const hasRoles = parsedAssignments.length > 0;

        const rawStrands = hasRoles ? asArray(strandsRes, ["strands"]) : [];
        const mapped: StrandItem[] = rawStrands
          .filter((s) => {
            if (!regNo) return true;
            const owner = toCleanString(
              s?.teacher_registration_no ?? s?.registration_no ?? s?.teacher_reg_no ?? ""
            );
            return !owner || owner === regNo;
          })
          .map((s, idx) => {
            const topics = asArray(s?.sub_strands ?? s?.substrands ?? s?.topics).map(
              (t, tIdx) => ({
                id: t?.id ?? `${s?.id ?? idx}-t-${tIdx}`,
                name: toCleanString(t?.name ?? t?.title) || `Topic ${tIdx + 1}`,
                description: toCleanString(t?.description),
              })
            );
            return {
              id: s?.id ?? idx,
              name: toCleanString(s?.name ?? s?.title) || `Strand ${idx + 1}`,
              grade: toCleanString(s?.grade ?? s?.grade_name),
              stream: toCleanString(s?.stream ?? s?.stream_name),
              subject: toCleanString(s?.subject ?? s?.learning_area),
              topics,
            };
          });
        setStrands(mapped);

        const rawStudents = hasRoles
          ? asArray(studentsRes, ["students", "learners", "records"])
          : [];
        const mappedStudents = rawStudents.map((r, i) => normalizeStudent(r, i, 100));

        const scopedStudents = mappedStudents.filter((st) => {
          const inAssignedRole = parsedAssignments.some((a) =>
            matchesGradeOrStream(st.grade, st.stream, a.grade, a.stream)
          );
          if (!inAssignedRole) return false;
          return matchesGradeOrStream(st.grade, st.stream, gradeFilter, streamFilter);
        });
        setTeacherStudents(scopedStudents);

        if (!initializedRef.current) {
          const firstRole =
            parsedAssignments.find((a) => a.grade) ?? parsedAssignments[0];
          const initialGrade = firstRole?.grade ?? "";
          const initialStream = firstRole?.stream ?? "";
          const initialSubject = firstRole?.subject ?? "";

          setGradeFilter(initialGrade);
          setStreamFilter(initialStream);
          setSumScope((prev) => ({
            ...prev,
            grade: initialGrade,
            stream: initialStream,
            subject: initialSubject,
          }));
          initializedRef.current = true;
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [gradeFilter, streamFilter]
  );

  useEffect(() => {
    loadAcademics(false);
  }, [loadAcademics]);

  const subjects = useMemo(
    () => getSubjectsForScope(gradeFilter || undefined, streamFilter || undefined),
    [getSubjectsForScope, gradeFilter, streamFilter]
  );

  const filteredStudents = useMemo(
    () =>
      teacherStudents.filter((st) =>
        matchesGradeOrStream(st.grade, st.stream, gradeFilter, streamFilter)
      ),
    [teacherStudents, gradeFilter, streamFilter]
  );

  const groupedSubjects = useMemo(() => {
    const filtered = strands.filter((s) => {
      if (selectedSubject && s.subject !== selectedSubject) return false;
      return matchesGradeOrStream(s.grade, s.stream, gradeFilter, streamFilter);
    });

    const map = new Map<string, StrandItem[]>();
    for (const subj of subjects) {
      if (selectedSubject && subj !== selectedSubject) continue;
      map.set(subj, []);
    }
    for (const strand of filtered) {
      if (!strand.subject) continue;
      const list = map.get(strand.subject) ?? [];
      list.push(strand);
      map.set(strand.subject, list);
    }
    return Array.from(map.entries());
  }, [strands, subjects, selectedSubject, gradeFilter, streamFilter]);

  const totals = useMemo(() => {
    const subjectCount = groupedSubjects.length;
    const strandCount = strands.length;
    const topicCount = strands.reduce((acc, s) => acc + s.topics.length, 0);
    return { subjectCount, strandCount, topicCount };
  }, [groupedSubjects, strands]);

  const loadSummativeRows = useCallback(
    async (scope = sumScope) => {
      const targetGrade = scope.grade || gradeFilter || "";
      if (!hasExplicitRoles || !targetGrade) {
        setSumRows([]);
        return;
      }
      setLoadingSumRows(true);
      try {
        const matchedArea = learningAreas.find(
          (a) => a.name.toLowerCase() === (scope.subject || "").toLowerCase()
        );
        const res = await teachersApi.getLearningAreaMarks({
          grade: targetGrade,
          stream: scope.stream || undefined,
          learning_area_id: matchedArea?.id,
          term: scope.term,
          exam_type: scope.examType,
          year: scope.year,
        });
        if (Array.isArray(res?.subjects)) {
          setLearningAreas(res.subjects);
        }
        const studentsList = asArray(res?.students, ["students", "records"]);
        const marksMap: Record<string, { marks?: number; remark?: string }> =
          res?.marks && typeof res.marks === "object" && !Array.isArray(res.marks)
            ? res.marks
            : {};
        if (studentsList.length > 0) {
          setSumRows(
            studentsList.map((r, i) => {
              const base = normalizeStudent(r, i, 100);
              const existing = marksMap[base.admission_no];
              const existingScore =
                existing?.marks !== undefined && existing?.marks !== null
                  ? String(existing.marks)
                  : base.rawScore;
              const existingRemark = existing?.remark ?? base.remarks;
              return {
                ...base,
                rawScore: existingScore,
                remarks:
                  existingRemark ||
                  (existingScore ? autoRemarkForScore(existingScore, 100, "", false) : ""),
                remarkEdited: Boolean(existingRemark),
              };
            })
          );
        } else {
          setSumRows(
            teacherStudents
              .filter((st) =>
                matchesGradeOrStream(st.grade, st.stream, targetGrade, scope.stream)
              )
              .map((st) => ({
                ...st,
                rawScore: "",
                remarks: "",
                portfolioFile: null,
                remarkEdited: false,
              }))
          );
        }
      } catch {
        setSumRows([]);
      } finally {
        setLoadingSumRows(false);
      }
    },
    [sumScope, gradeFilter, hasExplicitRoles, learningAreas, teacherStudents]
  );

  useEffect(() => {
    if (summativeOpen) {
      loadSummativeRows(sumScope);
    }
  }, [
    summativeOpen,
    sumScope.grade,
    sumScope.stream,
    sumScope.subject,
    sumScope.term,
    sumScope.examType,
    sumScope.year,
    loadSummativeRows,
  ]);

  const handleSaveSummative = async () => {
    const matchedArea = learningAreas.find(
      (a) => a.name.toLowerCase() === (sumScope.subject || "").toLowerCase()
    );
    if (!matchedArea) {
      Alert.alert(
        "Learning Area Missing",
        `Could not find learning area ID for "${sumScope.subject}". Ensure it is configured for this grade.`
      );
      return;
    }
    setSavingSum(true);
    try {
      const marksMap: Record<string, { marks: number | string; remark: string }> = {};
      for (const r of sumRows) {
        if (r.rawScore === "") continue;
        marksMap[r.admission_no] = {
          marks: Number(r.rawScore),
          remark: autoRemarkForScore(r.rawScore, 100, r.remarks, Boolean(r.remarkEdited)),
        };
      }
      await teachersApi.saveLearningAreaMarks({
        grade: sumScope.grade || gradeFilter,
        stream: sumScope.stream || streamFilter || "",
        learning_area_id: matchedArea.id,
        term: sumScope.term,
        exam_type: sumScope.examType,
        year: Number(sumScope.year) || new Date().getFullYear(),
        assessment_date: sumScope.date,
        marks: marksMap,
      });
      Alert.alert("Saved", "Summative marks saved.");
      setSummativeOpen(false);
      loadAcademics(true);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save marks.");
    } finally {
      setSavingSum(false);
    }
  };

  const openRecordScores = async (strand: StrandItem, topic: TopicItem) => {
    const initialCtx = {
      strand,
      topic,
      term: "Term 1",
      category: "Class Work",
      date: new Date().toISOString().slice(0, 10),
      maxScore: "100",
    };
    setScoreCtx(initialCtx);
    setScoresModalOpen(true);
    setLoadingCbcRows(true);

    const targetGrade = strand.grade || gradeFilter || "";
    try {
      const res = await teachersApi.getSubStrandScores(
        topic.id,
        targetGrade,
        strand.stream || "",
        { term: initialCtx.term }
      );
      const studentsList = asArray(res?.students, ["students", "records"]);
      const scoresMap: Record<string, number> = res?.scores && !Array.isArray(res.scores) ? res.scores : {};
      const rawMap: Record<string, number> = res?.raw_marks && !Array.isArray(res.raw_marks) ? res.raw_marks : {};
      const remarkMap: Record<string, string> = res?.remarks && !Array.isArray(res.remarks) ? res.remarks : {};
      if (studentsList.length > 0) {
        setCbcRows(
          studentsList.map((r, i) => {
            const base = normalizeStudent(r, i, 100);
            const rawVal = rawMap[base.admission_no] ?? scoresMap[base.admission_no];
            const rawStr = rawVal !== undefined && rawVal !== null ? String(rawVal) : "";
            const rem = remarkMap[base.admission_no] ?? "";
            return {
              ...base,
              rawScore: rawStr,
              remarks: rem || (rawStr ? autoRemarkForScore(rawStr, 100, "", false) : ""),
              remarkEdited: Boolean(rem),
            };
          })
        );
      } else {
        setCbcRows(
          teacherStudents
            .filter((st) =>
              matchesGradeOrStream(st.grade, st.stream, targetGrade, strand.stream)
            )
            .map((st) => ({
              ...st,
              rawScore: "",
              remarks: "",
              portfolioFile: null,
              remarkEdited: false,
            }))
        );
      }
    } catch {
      setCbcRows([]);
    } finally {
      setLoadingCbcRows(false);
    }
  };

  const handlePickPortfolioFile = async (studentId: string) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const picked: PortfolioFile = {
        uri: asset.uri,
        name: asset.name || "portfolio-file",
        mimeType: asset.mimeType,
        size: asset.size,
      };
      setCbcRows((prev) =>
        prev.map((item) =>
          item.id === studentId ? { ...item, portfolioFile: picked } : item
        )
      );
    } catch {
      Alert.alert("Upload Error", "Could not pick portfolio file.");
    }
  };

  const handleSaveCbcScores = async () => {
    if (!scoreCtx) return;
    setSavingCbc(true);
    try {
      const max = Math.max(1, Number(scoreCtx.maxScore) || 100);
      const scoresMap: Record<string, number> = {};
      const rawMarksMap: Record<string, number> = {};
      const remarksMap: Record<string, string> = {};
      const levelsMap: Record<string, number> = {};

      for (const r of cbcRows) {
        if (r.rawScore === "") continue;
        const raw = Number(r.rawScore);
        if (Number.isNaN(raw)) continue;
        const pct = Math.round((raw / max) * 1000) / 10;
        const lvl = computeCbcLevel(pct).code;
        const numericLevel = Number(lvl.replace("L", "")) || 1;
        scoresMap[r.admission_no] = pct;
        rawMarksMap[r.admission_no] = raw;
        levelsMap[r.admission_no] = numericLevel;
        remarksMap[r.admission_no] = autoRemarkForScore(
          r.rawScore,
          max,
          r.remarks,
          Boolean(r.remarkEdited)
        );
      }

      await teachersApi.saveSubStrandScores(
        scoreCtx.topic.id,
        scoreCtx.strand.grade || gradeFilter || "",
        scoreCtx.strand.stream || "",
        {
          term: scoreCtx.term,
          assessment_date: scoreCtx.date,
          out_of: max,
          assessement_type: scoreCtx.category,
          scores: scoresMap,
          raw_marks: rawMarksMap,
          remarks: remarksMap,
          levels: levelsMap,
        }
      );

      Alert.alert("Saved", `Scores saved for ${scoreCtx.topic.name}.`);
      setScoresModalOpen(false);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save scores.");
    } finally {
      setSavingCbc(false);
    }
  };

  const openAddStrand = (subject: string) => {
    const defaultGrade = gradeFilter || gradeOptions[0] || "";
    setEditingStrand(null);
    setStrandForm({
      name: "",
      subject,
      grade: defaultGrade,
      stream: streamFilter || "",
    });
    setStrandModalOpen(true);
  };

  const openEditStrand = (strand: StrandItem) => {
    setStrandMenuTarget(null);
    setEditingStrand(strand);
    setStrandForm({
      name: strand.name,
      subject: strand.subject,
      grade: strand.grade,
      stream: strand.stream,
    });
    setStrandModalOpen(true);
  };

  const handleSaveStrand = async () => {
    if (!strandForm.name.trim()) {
      Alert.alert("Required", "Enter a strand name.");
      return;
    }
    setBusyAction(true);
    try {
      const payload = {
        ...strandForm,
        stream: strandForm.stream || undefined,
        teacher_reg_no: teacherRegNo || undefined,
      };
      if (editingStrand) {
        await teachersApi.updateStrand(editingStrand.id, payload);
      } else {
        await teachersApi.createStrand(payload);
      }
      setStrandModalOpen(false);
      await loadAcademics(true);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save strand.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteStrand = (strand: StrandItem) => {
    setStrandMenuTarget(null);
    Alert.alert("Delete Strand", `Delete "${strand.name}" and its topics?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await teachersApi.deleteStrand(strand.id);
            await loadAcademics(true);
          } catch (err) {
            Alert.alert("Error", err instanceof Error ? err.message : "Delete failed.");
          }
        },
      },
    ]);
  };

  const openAddTopic = (strand: StrandItem) => {
    setStrandMenuTarget(null);
    setExpandedStrandIds((prev) => ({ ...prev, [String(strand.id)]: true }));
    setEditingTopicCtx({ strand, topic: null });
    setTopicForm({ name: "", description: "" });
    setTopicModalOpen(true);
  };

  const openPerformanceReport = async (strand: StrandItem, topic: TopicItem) => {
    setTopicMenuTarget(null);
    try {
      const res = await teachersApi.getSubStrandScores(
        topic.id,
        strand.grade || gradeFilter || "",
        strand.stream || ""
      );
      const studentsList = asArray(res?.students, ["students", "records"]);
      const scoresMap: Record<string, number> = res?.scores && !Array.isArray(res.scores) ? res.scores : {};
      const remarkMap: Record<string, string> = res?.remarks && !Array.isArray(res.remarks) ? res.remarks : {};
      const rows = studentsList.map((r, i) => {
        const base = normalizeStudent(r, i, 100);
        const scoreVal = scoresMap[base.admission_no];
        return {
          ...base,
          rawScore: scoreVal !== undefined && scoreVal !== null ? String(scoreVal) : "",
          remarks: remarkMap[base.admission_no] ?? base.remarks,
        };
      });
      setPerfData({
        title: `${topic.name} (${strand.grade}${
          strand.stream ? ` · ${strand.stream}` : ""
        })`,
        rows,
      });
      setPerfModalOpen(true);
    } catch {
      setPerfData({ title: topic.name, rows: [] });
      setPerfModalOpen(true);
    }
  };

  const openEditTopic = (strand: StrandItem, topic: TopicItem) => {
    setTopicMenuTarget(null);
    setEditingTopicCtx({ strand, topic });
    setTopicForm({ name: topic.name, description: topic.description ?? "" });
    setTopicModalOpen(true);
  };

  const handleSaveTopic = async () => {
    if (!editingTopicCtx || !topicForm.name.trim()) {
      Alert.alert("Required", "Enter a sub-strand / topic name.");
      return;
    }
    setBusyAction(true);
    try {
      const payload = {
        name: topicForm.name.trim(),
        description: topicForm.description.trim(),
      };
      if (editingTopicCtx.topic) {
        await teachersApi.updateSubStrand(editingTopicCtx.topic.id, payload);
      } else {
        const strand = editingTopicCtx.strand;
        await teachersApi.createSubStrand(
          strand.id,
          strand.grade || gradeFilter || "",
          strand.stream || streamFilter || "",
          payload
        );
      }
      setTopicModalOpen(false);
      setEditingTopicCtx(null);
      await loadAcademics(true);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save topic.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteTopic = (_strand: StrandItem, topic: TopicItem) => {
    setTopicMenuTarget(null);
    Alert.alert("Delete Topic", `Delete topic "${topic.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await teachersApi.deleteSubStrand(topic.id);
            await loadAcademics(true);
          } catch (err) {
            Alert.alert("Error", err instanceof Error ? err.message : "Delete failed.");
          }
        },
      },
    ]);
  };

  const handleSaveRemark = async () => {
    if (!remarkStudentAdm.trim() || !remarkText.trim()) {
      Alert.alert("Required", "Enter both Student Admission No and remark.");
      return;
    }
    setBusyAction(true);
    try {
      await teachersApi.saveReportComment({
        student_id: remarkStudentAdm.trim(),
        term: sumScope.term || "Term 1",
        year: Number(sumScope.year) || new Date().getFullYear(),
        class_teacher_comment: remarkText.trim(),
      });
      Alert.alert("Saved", "Class teacher report remark saved.");
      setRemarkText("");
      setRemarkStudentAdm("");
      setRemarksModalOpen(false);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save remark.");
    } finally {
      setBusyAction(false);
    }
  };

  const filteredSumRows = useMemo(() => {
    const q = sumScope.search.trim().toLowerCase();
    if (!q) return sumRows;
    return sumRows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) || r.admission_no.toLowerCase().includes(q)
    );
  }, [sumRows, sumScope.search]);

  const gradePickerOptions: PickerOption[] = useMemo(
    () => gradeOptions.map((g) => ({ label: g, value: g })),
    [gradeOptions]
  );

  const topStreamOptions: PickerOption[] = useMemo(
    () =>
      getStreamsForGrade(gradeFilter).map((s) => ({
        label: `Stream ${s}`,
        value: s,
      })),
    [gradeFilter, getStreamsForGrade]
  );

  const sumStreamOptions: PickerOption[] = useMemo(
    () => [
      { label: "All Streams", value: "" },
      ...getStreamsForGrade(sumScope.grade).map((s) => ({
        label: s,
        value: s,
      })),
    ],
    [sumScope.grade, getStreamsForGrade]
  );

  const sumSubjectOptions: PickerOption[] = useMemo(
    () =>
      getSubjectsForScope(sumScope.grade, sumScope.stream).map((subj) => ({
        label: subj,
        value: subj,
      })),
    [sumScope.grade, sumScope.stream, getSubjectsForScope]
  );

  const perfList: PerfRow[] =
    hasExplicitRoles && Array.isArray(dashboard?.performance)
      ? dashboard.performance
      : [];
  const termEntries = hasExplicitRoles
    ? Object.entries(dashboard?.attendance_by_term ?? {})
    : [];
  const trendList: any[] =
    hasExplicitRoles && Array.isArray(dashboard?.attendance_trend)
      ? dashboard.attendance_trend.slice(-7).reverse()
      : [];

  const activeMaxScore = Math.max(1, Number(scoreCtx?.maxScore) || 100);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadAcademics(true)}
          tintColor="#245C3E"
        />
      }
    >
      <View style={styles.topBar}>
        <View style={styles.flex1}>
          <Text style={styles.title}>
            {mode === "overview" ? "Teacher Dashboard" : "Subject Management"}
          </Text>
          <Text style={styles.subtitle}>
            {teacherRegNo ? `${teacherRegNo} • ` : ""}
            {mode === "overview"
              ? "My performance, classes & students"
              : "My CBC strands, topics & assessments"}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() =>
            setMode((m) => (m === "overview" ? "management" : "overview"))
          }
        >
          <Ionicons
            name={mode === "overview" ? "book-outline" : "grid-outline"}
            size={16}
            color="#FFFFFF"
          />
          <Text style={styles.primaryBtnText}>
            {mode === "overview" ? "Subject Management" : "Dashboard"}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={styles.loader} />
      ) : !hasExplicitRoles ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No Teaching Roles Assigned</Text>
          <Text style={styles.muted}>
            Your account does not have any assigned grades, streams, or subjects in the
            database yet. Once an administrator assigns a teaching role, your students,
            strands, and assessments will appear here.
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterStrip}
          >
            <DropdownField
              value={gradeFilter}
              placeholder="All Grades"
              options={[{ label: "All Grades", value: "" }, ...gradePickerOptions]}
              onSelect={handleSelectTopGrade}
            />
            <DropdownField
              value={streamFilter}
              placeholder="All Streams"
              disabled={!gradeFilter}
              options={[{ label: "All Streams", value: "" }, ...topStreamOptions]}
              onSelect={setStreamFilter}
            />
            <DropdownField
              value={selectedSubject}
              placeholder="All Subjects"
              options={[
                { label: "All Subjects", value: "" },
                ...subjects.map((s) => ({ label: s, value: s })),
              ]}
              onSelect={setSelectedSubject}
            />
          </ScrollView>

          <View style={styles.scopeCard}>
            <Text style={styles.scopeLabel}>MY TEACHING SCOPE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                {gradeOptions.map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.scopeChip,
                      gradeFilter === g && styles.scopeChipActive,
                    ]}
                    onPress={() => handleSelectTopGrade(gradeFilter === g ? "" : g)}
                  >
                    <Text
                      style={[
                        styles.scopeChipText,
                        gradeFilter === g && styles.scopeChipTextActive,
                      ]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                ))}
                {subjects.map((subj) => (
                  <TouchableOpacity
                    key={subj}
                    style={[
                      styles.scopeChip,
                      selectedSubject === subj && styles.scopeChipActive,
                    ]}
                    onPress={() =>
                      setSelectedSubject((prev) => (prev === subj ? "" : subj))
                    }
                  >
                    <Text
                      style={[
                        styles.scopeChipText,
                        selectedSubject === subj && styles.scopeChipTextActive,
                      ]}
                    >
                      {subj}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {mode === "overview" ? (
            <>
              <View style={styles.kpiRow}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>TODAY&apos;S ATTENDANCE</Text>
                  <Text style={styles.kpiValue}>
                    {dashboard?.present_today ?? 0} /{" "}
                    {dashboard?.total_students ?? filteredStudents.length}
                  </Text>
                </View>
                <View style={styles.kpiCard}>
                  <View style={styles.kpiHeader}>
                    <Text style={styles.kpiLabel}>MY LEARNERS</Text>
                    <Text style={styles.viewAll}>{subjects.length} SUBJ</Text>
                  </View>
                  <Text style={styles.kpiValue}>{filteredStudents.length}</Text>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.greeting}>
                  Hello, {dashboard?.teacher?.first_name ?? "Teacher"}!
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.quickRow}>
                    <TouchableOpacity
                      style={styles.quickBtn}
                      onPress={() => setSummativeOpen(true)}
                    >
                      <Text style={styles.quickBtnText}>Record Marks</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.quickBtn}
                      onPress={() => setMode("management")}
                    >
                      <Text style={styles.quickBtnText}>Manage Topics</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.quickBtn}
                      onPress={() => setRemarksModalOpen(true)}
                    >
                      <Text style={styles.quickBtnText}>Class Remarks</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>
                    My Students{gradeFilter ? ` · ${gradeFilter}` : ""}
                  </Text>
                  <Text style={styles.muted}>{filteredStudents.length} shown</Text>
                </View>
                {filteredStudents.length === 0 ? (
                  <Text style={styles.muted}>
                    No learners returned for the current grade/stream filter.
                  </Text>
                ) : (
                  <ScrollView
                    style={styles.innerScroll}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator
                  >
                    {filteredStudents.map((st) => (
                      <View key={st.id} style={styles.studentListRow}>
                        <View style={styles.flex1}>
                          <Text style={styles.bold}>{st.name}</Text>
                          <Text style={styles.muted}>{st.admission_no}</Text>
                        </View>
                        <Text style={styles.badgeText}>
                          {[st.grade, st.stream].filter(Boolean).join(" · ") || "—"}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Subject Performance Overview</Text>
                {perfList.length === 0 ? (
                  <Text style={styles.muted}>No subject averages recorded yet.</Text>
                ) : (
                  perfList.map((p) => {
                    const avg =
                      Math.round(((p.formative_avg + p.summative_avg) / 2) * 10) / 10;
                    return (
                      <View key={p.subject} style={styles.perfItem}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.bold}>{p.subject}</Text>
                          <Text style={styles.accent}>{avg}% Avg</Text>
                        </View>
                        <Text style={styles.muted}>
                          Formative: {p.formative_avg}% • Summative: {p.summative_avg}%
                        </Text>
                      </View>
                    );
                  })
                )}
              </View>

              {termEntries.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Termly Participation</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.termGrid}>
                      {termEntries.map(([term, val]) => (
                        <View key={term} style={styles.termCard}>
                          <Text style={styles.kpiLabel}>{term.toUpperCase()}</Text>
                          <Text style={styles.termVal}>
                            {typeof val === "number" ? `${val.toFixed(1)}%` : "—"}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </ScrollView>
                </View>
              )}

              {trendList.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Attendance Trend (Recent Days)</Text>
                  {trendList.map((pt, idx) => (
                    <View key={pt?.date ?? idx} style={styles.trendRow}>
                      <Text style={styles.bold}>{pt?.date}</Text>
                      <Text style={styles.muted}>
                        P: {pt?.present ?? 0} • A: {pt?.absent ?? 0}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          ) : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.statStrip}>
                  <View style={styles.statPill}>
                    <Text style={styles.statNum}>{totals.subjectCount}</Text>
                    <Text style={styles.statLbl}>SUBJECTS</Text>
                  </View>
                  <View style={styles.statPill}>
                    <Text style={styles.statNum}>{totals.strandCount}</Text>
                    <Text style={styles.statLbl}>STRANDS</Text>
                  </View>
                  <View style={styles.statPill}>
                    <Text style={styles.statNum}>{totals.topicCount}</Text>
                    <Text style={styles.statLbl}>TOPICS</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.summativeBtn}
                    onPress={() => setSummativeOpen(true)}
                  >
                    <Text style={styles.summativeBtnText}>+ Summative Marks</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>

              {groupedSubjects.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.muted}>
                    No subjects found for the selected grade/stream role.
                  </Text>
                </View>
              ) : (
                groupedSubjects.map(([subj, subjStrands]) => (
                  <View key={subj} style={styles.card}>
                    <View style={styles.subjHeader}>
                      <Text style={styles.subjTitle}>{subj}</Text>
                      <View style={styles.subjActions}>
                        <TouchableOpacity
                          style={styles.smallOutlineBtn}
                          onPress={() => openAddStrand(subj)}
                        >
                          <Text style={styles.smallOutlineText}>+ Strand</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.smallGreenBtn}
                          onPress={() => {
                            setSumScope((p) => ({ ...p, subject: subj }));
                            setSummativeOpen(true);
                          }}
                        >
                          <Text style={styles.smallGreenText}>Reports</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {subjStrands.length === 0 ? (
                      <Text style={styles.muted}>
                        No strands yet. Tap + Strand to add one.
                      </Text>
                    ) : (
                      subjStrands.map((strand) => {
                        const key = String(strand.id);
                        const isOpen = Boolean(expandedStrandIds[key]);
                        return (
                          <View key={key} style={styles.strandBox}>
                            <View style={styles.strandTop}>
                              <TouchableOpacity
                                style={styles.flex1}
                                onPress={() =>
                                  setExpandedStrandIds((prev) => ({
                                    ...prev,
                                    [key]: !prev[key],
                                  }))
                                }
                              >
                                <Text style={styles.bold}>{strand.name}</Text>
                                <Text style={styles.muted}>
                                  {strand.grade}
                                  {strand.stream ? ` · ${strand.stream}` : ""} (
                                  {strand.topics.length} topics)
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.smallOutlineBtn}
                                onPress={() => openAddTopic(strand)}
                              >
                                <Text style={styles.smallOutlineText}>+ Topic</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.dotsBtn}
                                onPress={() => setStrandMenuTarget(strand)}
                              >
                                <Ionicons
                                  name="ellipsis-horizontal"
                                  size={16}
                                  color="#FFFFFF"
                                />
                              </TouchableOpacity>
                            </View>

                            {isOpen && (
                              <View style={styles.topicList}>
                                {strand.topics.length === 0 ? (
                                  <Text style={styles.muted}>
                                    No topics yet. Tap + Topic to add one.
                                  </Text>
                                ) : (
                                  strand.topics.map((topic) => (
                                    <View key={String(topic.id)} style={styles.topicRow}>
                                      <View style={styles.flex1}>
                                        <Text style={styles.topicName}>{topic.name}</Text>
                                        {topic.description ? (
                                          <Text style={styles.muted}>
                                            {topic.description}
                                          </Text>
                                        ) : null}
                                      </View>
                                      <TouchableOpacity
                                        style={styles.topicDotsBtn}
                                        onPress={() =>
                                          setTopicMenuTarget({ strand, topic })
                                        }
                                      >
                                        <Ionicons
                                          name="ellipsis-horizontal"
                                          size={15}
                                          color="#245C3E"
                                        />
                                      </TouchableOpacity>
                                    </View>
                                  ))
                                )}
                              </View>
                            )}
                          </View>
                        );
                      })
                    )}
                  </View>
                ))
              )}
            </>
          )}
        </>
      )}

      {/* Strand Menu */}
      <Modal
        visible={Boolean(strandMenuTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setStrandMenuTarget(null)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => setStrandMenuTarget(null)}
        >
          <View style={styles.menuCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.menuTitle}>{strandMenuTarget?.name}</Text>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => strandMenuTarget && openAddTopic(strandMenuTarget)}
            >
              <Ionicons name="add-circle-outline" size={18} color="#245C3E" />
              <Text style={styles.menuItemText}>Add Topic / Sub-Strand</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => strandMenuTarget && openEditStrand(strandMenuTarget)}
            >
              <Ionicons name="pencil-outline" size={18} color="#111827" />
              <Text style={styles.menuItemText}>Edit Strand</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => strandMenuTarget && handleDeleteStrand(strandMenuTarget)}
            >
              <Ionicons name="trash-outline" size={18} color="#B91C1C" />
              <Text style={[styles.menuItemText, { color: "#B91C1C" }]}>
                Delete Strand
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Topic Menu */}
      <Modal
        visible={Boolean(topicMenuTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setTopicMenuTarget(null)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => setTopicMenuTarget(null)}
        >
          <View style={styles.menuCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.menuTitle}>{topicMenuTarget?.topic.name}</Text>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                const ctx = topicMenuTarget;
                setTopicMenuTarget(null);
                if (ctx) openRecordScores(ctx.strand, ctx.topic);
              }}
            >
              <Ionicons name="grid-outline" size={18} color="#245C3E" />
              <Text style={styles.menuItemText}>Record Scores</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() =>
                topicMenuTarget &&
                openPerformanceReport(topicMenuTarget.strand, topicMenuTarget.topic)
              }
            >
              <Ionicons name="stats-chart-outline" size={18} color="#111827" />
              <Text style={styles.menuItemText}>Performance Report</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() =>
                topicMenuTarget &&
                openEditTopic(topicMenuTarget.strand, topicMenuTarget.topic)
              }
            >
              <Ionicons name="pencil-outline" size={18} color="#111827" />
              <Text style={styles.menuItemText}>Edit Topic</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() =>
                topicMenuTarget &&
                handleDeleteTopic(topicMenuTarget.strand, topicMenuTarget.topic)
              }
            >
              <Ionicons name="trash-outline" size={18} color="#B91C1C" />
              <Text style={[styles.menuItemText, { color: "#B91C1C" }]}>Delete</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Strand Modal */}
      <Modal
        visible={strandModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setStrandModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.backdrop}
        >
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {editingStrand ? "Edit Strand" : "Add Strand"}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Strand name"
                value={strandForm.name}
                onChangeText={(v) => setStrandForm((p) => ({ ...p, name: v }))}
              />
              <View style={styles.grid2}>
                <DropdownField
                  label="Grade"
                  value={strandForm.grade}
                  options={gradePickerOptions}
                  onSelect={(grade) =>
                    setStrandForm((p) => ({ ...p, grade, stream: "" }))
                  }
                />
                <DropdownField
                  label="Stream"
                  value={strandForm.stream}
                  disabled={!strandForm.grade}
                  options={[
                    { label: "All Streams", value: "" },
                    ...getStreamsForGrade(strandForm.grade).map((s) => ({
                      label: s,
                      value: s,
                    })),
                  ]}
                  onSelect={(stream) => setStrandForm((p) => ({ ...p, stream }))}
                />
              </View>
              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setStrandModalOpen(false)}
                >
                  <Text style={styles.cancelText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveStrand}
                  disabled={busyAction}
                >
                  <Text style={styles.saveText}>
                    {busyAction ? "Saving..." : "Save Strand"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Topic Modal */}
      <Modal
        visible={topicModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTopicModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.backdrop}
        >
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {editingTopicCtx?.topic ? "Edit Topic" : "Add Topic / Sub-Strand"}
              </Text>
              {editingTopicCtx?.strand ? (
                <Text style={styles.muted}>
                  Strand: {editingTopicCtx.strand.name}
                </Text>
              ) : null}
              <TextInput
                style={styles.input}
                placeholder="Topic name"
                value={topicForm.name}
                onChangeText={(v) => setTopicForm((p) => ({ ...p, name: v }))}
              />
              <TextInput
                style={[styles.input, { height: 80 }]}
                multiline
                placeholder="Description"
                value={topicForm.description}
                onChangeText={(v) => setTopicForm((p) => ({ ...p, description: v }))}
              />
              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setTopicModalOpen(false)}
                >
                  <Text style={styles.cancelText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveTopic}
                  disabled={busyAction}
                >
                  <Text style={styles.saveText}>
                    {busyAction ? "Saving..." : "Save Topic"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Summative Modal (with auto remarks) */}
      <Modal
        visible={summativeOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSummativeOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.backdrop}
        >
          <View style={[styles.modalCard, styles.largeModal]}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Summative Assessment</Text>
              <TouchableOpacity onPress={() => setSummativeOpen(false)}>
                <Ionicons name="close" size={22} color="#374151" />
              </TouchableOpacity>
            </View>

            <ScrollView nestedScrollEnabled style={styles.flexShrink1}>
              <View style={styles.grid2}>
                <DropdownField
                  label="Grade"
                  value={sumScope.grade}
                  options={gradePickerOptions}
                  onSelect={handleSelectSumGrade}
                />
                <DropdownField
                  label="Stream"
                  value={sumScope.stream}
                  disabled={!sumScope.grade}
                  options={sumStreamOptions}
                  onSelect={handleSelectSumStream}
                />
                <DropdownField
                  label="Subject"
                  value={sumScope.subject}
                  options={sumSubjectOptions}
                  onSelect={(subject) => setSumScope((p) => ({ ...p, subject }))}
                />
                <DropdownField
                  label="Term"
                  value={sumScope.term}
                  options={TERM_OPTIONS}
                  onSelect={(term) => setSumScope((p) => ({ ...p, term }))}
                />
                <DropdownField
                  label="Exam Type"
                  value={sumScope.examType}
                  options={EXAM_TYPE_OPTIONS}
                  onSelect={(examType) => setSumScope((p) => ({ ...p, examType }))}
                />
                <View style={styles.fieldCol}>
                  <Text style={styles.fieldLabel}>Year</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Year"
                    keyboardType="numeric"
                    value={sumScope.year}
                    onChangeText={(v) => setSumScope((p) => ({ ...p, year: v }))}
                  />
                </View>
              </View>

              <TextInput
                style={[styles.input, { marginTop: 8 }]}
                placeholder="Search student in this class..."
                value={sumScope.search}
                onChangeText={(v) => setSumScope((p) => ({ ...p, search: v }))}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator
                style={{ marginTop: 8 }}
              >
                <View style={{ minWidth: 520 }}>
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.thText, { width: 170 }]}>STUDENT</Text>
                    <Text style={[styles.thText, { width: 76, textAlign: "center" }]}>
                      SCORE
                    </Text>
                    <Text style={[styles.thText, { width: 64, textAlign: "center" }]}>
                      LEVEL
                    </Text>
                    <Text style={[styles.thText, { width: 200 }]}>REMARKS</Text>
                  </View>

                  {loadingSumRows ? (
                    <ActivityIndicator color="#245C3E" style={{ marginVertical: 16 }} />
                  ) : filteredSumRows.length === 0 ? (
                    <Text style={styles.emptyModalText}>
                      No students found for this grade.
                    </Text>
                  ) : (
                    filteredSumRows.map((row) => {
                      const num = row.rawScore === "" ? null : Number(row.rawScore);
                      const level =
                        num === null || Number.isNaN(num)
                          ? null
                          : computeCbcLevel(num);
                      return (
                        <View key={row.id} style={styles.sumTableRow}>
                          <View style={{ width: 170 }}>
                            <Text style={styles.bold} numberOfLines={1}>
                              {row.name}
                            </Text>
                            <Text style={styles.muted}>
                              {row.admission_no}
                              {row.stream ? ` · ${row.stream}` : ""}
                            </Text>
                          </View>
                          <View style={{ width: 76, alignItems: "center" }}>
                            <TextInput
                              style={styles.scoreInput}
                              keyboardType="numeric"
                              placeholder="0-100"
                              value={row.rawScore}
                              onChangeText={(v) =>
                                setSumRows((prev) =>
                                  prev.map((item) =>
                                    item.id === row.id
                                      ? {
                                          ...item,
                                          rawScore: v,
                                          remarks: autoRemarkForScore(
                                            v,
                                            100,
                                            item.remarks,
                                            Boolean(item.remarkEdited)
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                            />
                          </View>
                          <View style={{ width: 64, alignItems: "center" }}>
                            {level ? (
                              <View
                                style={[
                                  styles.levelBadge,
                                  { backgroundColor: level.bg },
                                ]}
                              >
                                <Text
                                  style={{
                                    color: level.color,
                                    fontWeight: "800",
                                    fontSize: 11,
                                  }}
                                >
                                  {level.code}
                                </Text>
                              </View>
                            ) : (
                              <Text style={styles.muted}>—</Text>
                            )}
                          </View>
                          <View style={{ width: 200 }}>
                            <TextInput
                              style={styles.remarkInputWide}
                              placeholder="Auto remark from score"
                              value={row.remarks}
                              onChangeText={(v) =>
                                setSumRows((prev) =>
                                  prev.map((item) =>
                                    item.id === row.id
                                      ? { ...item, remarks: v, remarkEdited: true }
                                      : item
                                  )
                                )
                              }
                            />
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              </ScrollView>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setSummativeOpen(false)}
              >
                <Text style={styles.cancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveSummative}
                disabled={savingSum}
              >
                <Text style={styles.saveText}>
                  {savingSum ? "Saving..." : "Save All Marks"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Record Scores Modal (assessment types + portfolio file upload + L1-L4 + auto remarks) */}
      <Modal
        visible={scoresModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setScoresModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.backdrop}
        >
          <View style={[styles.modalCard, styles.largeModal]}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                Record Scores — {scoreCtx?.topic.name ?? "Topic"}
              </Text>
              <TouchableOpacity onPress={() => setScoresModalOpen(false)}>
                <Ionicons name="close" size={22} color="#374151" />
              </TouchableOpacity>
            </View>

            {scoreCtx && (
              <View style={styles.metaStrip}>
                <View style={styles.classPill}>
                  <Text style={styles.muted}>Class </Text>
                  <Text style={styles.bold}>
                    {scoreCtx.strand.grade || gradeFilter || "—"}
                    {scoreCtx.strand.stream ? ` · ${scoreCtx.strand.stream}` : ""}
                  </Text>
                </View>
                <DropdownField
                  label="TERM"
                  value={scoreCtx.term}
                  options={TERM_OPTIONS}
                  onSelect={(term) =>
                    setScoreCtx((p) => (p ? { ...p, term } : p))
                  }
                />
                <DropdownField
                  label="ASSESSMENT TYPE"
                  value={scoreCtx.category}
                  options={CATEGORY_OPTIONS}
                  onSelect={(category) =>
                    setScoreCtx((p) => (p ? { ...p, category } : p))
                  }
                />
                <View style={styles.fieldCol}>
                  <Text style={styles.fieldLabel}>ASSESSMENT DATE</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="YYYY-MM-DD"
                    value={scoreCtx.date}
                    onChangeText={(date) =>
                      setScoreCtx((p) => (p ? { ...p, date } : p))
                    }
                  />
                </View>
                <View style={styles.fieldCol}>
                  <Text style={styles.fieldLabel}>MAX SCORE</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="100"
                    keyboardType="numeric"
                    value={scoreCtx.maxScore}
                    onChangeText={(maxScore) =>
                      setScoreCtx((p) => (p ? { ...p, maxScore } : p))
                    }
                  />
                </View>
              </View>
            )}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              style={styles.flexShrink1}
            >
              <View style={{ minWidth: 740 }}>
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thText, { width: 170 }]}>STUDENT</Text>
                  <Text style={[styles.thText, { width: 84, textAlign: "center" }]}>
                    RAW /{activeMaxScore}
                  </Text>
                  <Text style={[styles.thText, { width: 72, textAlign: "center" }]}>
                    PCT %
                  </Text>
                  <Text style={[styles.thText, { width: 68, textAlign: "center" }]}>
                    LEVEL
                  </Text>
                  <Text style={[styles.thText, { width: 148, textAlign: "center" }]}>
                    PORTFOLIO
                  </Text>
                  <Text style={[styles.thText, { width: 184 }]}>REMARKS</Text>
                </View>

                <ScrollView nestedScrollEnabled style={{ maxHeight: 280 }}>
                  {loadingCbcRows ? (
                    <ActivityIndicator color="#245C3E" style={{ marginVertical: 16 }} />
                  ) : cbcRows.length === 0 ? (
                    <Text style={styles.emptyModalText}>
                      No students found for this class.
                    </Text>
                  ) : (
                    cbcRows.map((row) => {
                      const rawNum =
                        row.rawScore === "" ? null : Number(row.rawScore);
                      const pct =
                        rawNum === null || Number.isNaN(rawNum)
                          ? null
                          : Math.round((rawNum / activeMaxScore) * 1000) / 10;
                      const level = pct === null ? null : computeCbcLevel(pct);
                      const fileLabel =
                        row.portfolioFile?.name ||
                        (row.existingPortfolioUrl
                          ? row.existingPortfolioUrl.split("/").pop()
                          : "");
                      return (
                        <View key={row.id} style={styles.cbcTableRow}>
                          <View style={{ width: 170 }}>
                            <Text style={styles.bold} numberOfLines={1}>
                              {row.name}
                            </Text>
                            <Text style={styles.muted}>{row.admission_no}</Text>
                          </View>
                          <View style={{ width: 84, alignItems: "center" }}>
                            <TextInput
                              style={styles.scoreInput}
                              keyboardType="numeric"
                              placeholder={`0-${activeMaxScore}`}
                              value={row.rawScore}
                              onChangeText={(v) =>
                                setCbcRows((prev) =>
                                  prev.map((item) =>
                                    item.id === row.id
                                      ? {
                                          ...item,
                                          rawScore: v,
                                          remarks: autoRemarkForScore(
                                            v,
                                            activeMaxScore,
                                            item.remarks,
                                            Boolean(item.remarkEdited)
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                            />
                          </View>
                          <View style={{ width: 72, alignItems: "center" }}>
                            <Text style={styles.bold}>
                              {pct !== null ? `${pct}%` : "—"}
                            </Text>
                          </View>
                          <View style={{ width: 68, alignItems: "center" }}>
                            {level ? (
                              <View
                                style={[
                                  styles.levelBadge,
                                  { backgroundColor: level.bg },
                                ]}
                              >
                                <Text
                                  style={{
                                    color: level.color,
                                    fontWeight: "800",
                                    fontSize: 11,
                                  }}
                                >
                                  {level.code}
                                </Text>
                              </View>
                            ) : (
                              <Text style={styles.muted}>—</Text>
                            )}
                          </View>
                          <View style={{ width: 148, alignItems: "center", gap: 4 }}>
                            <TouchableOpacity
                              style={[
                                styles.uploadBtn,
                                (row.portfolioFile || row.existingPortfolioUrl) &&
                                  styles.uploadBtnActive,
                              ]}
                              onPress={() => handlePickPortfolioFile(row.id)}
                            >
                              <Ionicons
                                name="cloud-upload-outline"
                                size={14}
                                color={
                                  row.portfolioFile || row.existingPortfolioUrl
                                    ? "#FFFFFF"
                                    : "#245C3E"
                                }
                              />
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.uploadBtnText,
                                  (row.portfolioFile || row.existingPortfolioUrl) &&
                                    styles.uploadBtnTextActive,
                                ]}
                              >
                                {fileLabel || "Upload File"}
                              </Text>
                            </TouchableOpacity>
                            {row.portfolioFile ? (
                              <TouchableOpacity
                                onPress={() =>
                                  setCbcRows((prev) =>
                                    prev.map((item) =>
                                      item.id === row.id
                                        ? { ...item, portfolioFile: null }
                                        : item
                                    )
                                  )
                                }
                              >
                                <Text style={styles.removeFileText}>Remove</Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                          <View style={{ width: 184 }}>
                            <TextInput
                              style={styles.remarkInputWide}
                              placeholder="Auto remark from %"
                              value={row.remarks}
                              onChangeText={(v) =>
                                setCbcRows((prev) =>
                                  prev.map((item) =>
                                    item.id === row.id
                                      ? { ...item, remarks: v, remarkEdited: true }
                                      : item
                                  )
                                )
                              }
                            />
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setScoresModalOpen(false)}
              >
                <Text style={styles.cancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveCbcScores}
                disabled={savingCbc}
              >
                <Text style={styles.saveText}>
                  {savingCbc ? "Saving..." : "Save Scores"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Performance Report Modal */}
      <Modal
        visible={perfModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPerfModalOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Performance Report — {perfData?.title}
            </Text>
            <ScrollView nestedScrollEnabled style={{ maxHeight: 260 }}>
              {(perfData?.rows ?? []).length === 0 ? (
                <Text style={styles.emptyModalText}>No score records yet.</Text>
              ) : (
                perfData!.rows.map((r) => {
                  const num = r.rawScore === "" ? null : Number(r.rawScore);
                  const level =
                    num === null || Number.isNaN(num) ? null : computeCbcLevel(num);
                  return (
                    <View key={r.id} style={styles.trendRow}>
                      <View style={styles.flex1}>
                        <Text style={styles.bold}>{r.name}</Text>
                        {r.remarks ? (
                          <Text style={styles.muted}>{r.remarks}</Text>
                        ) : null}
                      </View>
                      <Text style={styles.accent}>
                        {r.rawScore || "—"}
                        {level ? ` (${level.code})` : ""}
                      </Text>
                    </View>
                  );
                })
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setPerfModalOpen(false)}
            >
              <Text style={styles.cancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Class Remarks Modal */}
      <Modal
        visible={remarksModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setRemarksModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.backdrop}
        >
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Class Remarks</Text>
              <TextInput
                style={styles.input}
                placeholder="Admission No (optional for whole class)"
                value={remarkStudentAdm}
                onChangeText={setRemarkStudentAdm}
              />
              <TextInput
                style={[styles.input, { height: 90 }]}
                multiline
                placeholder="Write teacher remark..."
                value={remarkText}
                onChangeText={setRemarkText}
              />
              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setRemarksModalOpen(false)}
                >
                  <Text style={styles.cancelText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveRemark}
                  disabled={busyAction}
                >
                  <Text style={styles.saveText}>Save Remark</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  content: { padding: 14, gap: 12, paddingBottom: 48 },
  flex1: { flex: 1 },
  flexShrink1: { flexShrink: 1 },
  loader: { marginTop: 28 },
  topBar: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 20, fontWeight: "800", color: "#111827" },
  subtitle: { fontSize: 12, color: "#6B7280" },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#245C3E",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
  filterStrip: { flexDirection: "row", gap: 8, paddingRight: 8 },
  fieldCol: { minWidth: 132, width: "48%" },
  fieldLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#6B7280",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  dropdownBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  dropdownDisabled: { opacity: 0.5 },
  dropdownText: { fontSize: 12, fontWeight: "700", color: "#111827", flex: 1 },
  placeholderText: { color: "#6B7280" },
  scopeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    gap: 6,
  },
  scopeLabel: { fontSize: 10, fontWeight: "800", color: "#6B7280" },
  chipRow: { flexDirection: "row", gap: 6 },
  scopeChip: {
    backgroundColor: "#F6F5EE",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  scopeChipActive: { backgroundColor: "#245C3E", borderColor: "#245C3E" },
  scopeChipText: { fontSize: 11, fontWeight: "700", color: "#374151" },
  scopeChipTextActive: { color: "#FFFFFF" },
  pickerCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 16, gap: 8 },
  pickerScroll: { maxHeight: 300 },
  pickerItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  pickerItemActive: { backgroundColor: "#EEF5F0", borderRadius: 8 },
  pickerItemText: { fontSize: 14, fontWeight: "600", color: "#111827" },
  pickerItemTextActive: { color: "#245C3E", fontWeight: "800" },
  kpiRow: { flexDirection: "row", gap: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    gap: 4,
  },
  kpiHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  kpiLabel: { fontSize: 10, fontWeight: "800", color: "#6B7280" },
  kpiValue: { fontSize: 20, fontWeight: "800", color: "#111827" },
  viewAll: { fontSize: 10, fontWeight: "800", color: "#245C3E" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    gap: 10,
  },
  greeting: { fontSize: 18, fontWeight: "800", color: "#111827" },
  quickRow: { flexDirection: "row", gap: 8 },
  quickBtn: {
    minWidth: 112,
    backgroundColor: "#F6F5EE",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: "center",
  },
  quickBtnText: { fontSize: 11, fontWeight: "700", color: "#245C3E" },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#111827" },
  innerScroll: { maxHeight: 210 },
  studentListRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#245C3E",
    backgroundColor: "#EEF5F0",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  perfItem: { paddingTop: 8, borderTopWidth: 1, borderTopColor: "#F3F4F6", gap: 2 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  bold: { fontSize: 13, fontWeight: "700", color: "#111827" },
  accent: { fontSize: 13, fontWeight: "800", color: "#245C3E" },
  muted: { fontSize: 12, color: "#6B7280" },
  termGrid: { flexDirection: "row", gap: 8 },
  termCard: {
    minWidth: 96,
    backgroundColor: "#F6F5EE",
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
  },
  termVal: { fontSize: 15, fontWeight: "800", color: "#245C3E" },
  trendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  statStrip: { flexDirection: "row", alignItems: "center", gap: 6 },
  statPill: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E5E2D5",
    alignItems: "center",
  },
  statNum: { fontSize: 14, fontWeight: "800", color: "#111827" },
  statLbl: { fontSize: 9, fontWeight: "700", color: "#6B7280" },
  summativeBtn: {
    backgroundColor: "#245C3E",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  summativeBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
  subjHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  subjTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  subjActions: { flexDirection: "row", gap: 6 },
  smallOutlineBtn: {
    borderWidth: 1,
    borderColor: "#245C3E",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  smallOutlineText: { fontSize: 11, fontWeight: "700", color: "#245C3E" },
  smallGreenBtn: {
    backgroundColor: "#245C3E",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  smallGreenText: { fontSize: 11, fontWeight: "700", color: "#FFFFFF" },
  strandBox: {
    backgroundColor: "#FAF9F4",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  strandTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  dotsBtn: {
    backgroundColor: "#245C3E",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  topicList: { borderTopWidth: 1, borderTopColor: "#EAE7DA", paddingTop: 8, gap: 6 },
  topicRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topicName: { fontSize: 13, fontWeight: "600", color: "#1F2937" },
  topicDotsBtn: {
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#FFFFFF",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 16,
  },
  modalScrollWrap: { flexGrow: 1, justifyContent: "center" },
  menuCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, gap: 6 },
  menuTitle: { fontSize: 15, fontWeight: "800", color: "#111827", marginBottom: 4 },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  menuItemText: { fontSize: 14, fontWeight: "600", color: "#111827" },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 16, gap: 10 },
  largeModal: { maxHeight: "90%" },
  modalTitle: { fontSize: 17, fontWeight: "800", color: "#111827" },
  metaStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    gap: 8,
    backgroundColor: "#FAF9F4",
    borderWidth: 1,
    borderColor: "#E5E2D5",
    borderRadius: 10,
    padding: 10,
  },
  classPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EEF5F0",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tableHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F4F5EE",
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 8,
    gap: 8,
  },
  thText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#5A655E",
    letterSpacing: 0.4,
  },
  sumTableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  cbcTableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "#245C3E",
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: "#EEF5F0",
    maxWidth: 144,
  },
  uploadBtnActive: {
    backgroundColor: "#245C3E",
    borderColor: "#245C3E",
  },
  uploadBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#245C3E",
    flexShrink: 1,
  },
  uploadBtnTextActive: { color: "#FFFFFF" },
  removeFileText: { fontSize: 10, fontWeight: "700", color: "#B91C1C" },
  input: {
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: "#FAF9F4",
    color: "#111827",
  },
  grid2: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
  },
  scoreInput: {
    width: 66,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 6,
    fontSize: 12,
    textAlign: "center",
    backgroundColor: "#FAF9F4",
    color: "#111827",
  },
  remarkInputWide: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 12,
    backgroundColor: "#FAF9F4",
    color: "#111827",
  },
  levelBadge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 },
  emptyModalText: {
    textAlign: "center",
    color: "#6B7280",
    paddingVertical: 20,
    fontSize: 13,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 4,
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
  },
  cancelText: { fontWeight: "700", color: "#374151", fontSize: 13 },
  saveBtn: {
    backgroundColor: "#245C3E",
    borderRadius: 9,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
  },
  saveText: { fontWeight: "700", color: "#FFFFFF", fontSize: 13 },
});