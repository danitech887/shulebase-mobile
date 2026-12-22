import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { TimetablePayload } from "../services/shared-api";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

function shortTime(value?: string): string {
  if (!value) return "";
  return value.slice(0, 5);
}

export function TimetableView({
  data,
  mode,
}: {
  data: TimetablePayload | null;
  mode: "teacher" | "student";
}) {
  const [day, setDay] = useState<(typeof DAYS)[number]>("Monday");

  const slots = useMemo(() => data?.slots ?? [], [data?.slots]);
  const entries = useMemo(() => data?.entries ?? [], [data?.entries]);

  const rows = useMemo(() => {
    const sorted = [...slots].sort((a, b) => a.slot_number - b.slot_number);
    return sorted.map((slot) => {
      const matched = entries.filter(
        (e) =>
          e.slot === slot.id &&
          e.day_of_week?.toLowerCase() === day.toLowerCase()
      );
      return { slot, lessons: matched };
    });
  }, [slots, entries, day]);

  if (!slots.length) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>No bell schedule yet</Text>
        <Text style={styles.emptySub}>
          No timetable slots have been configured for this account.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayRow}
      >
        {DAYS.map((d) => {
          const active = day === d;
          return (
            <TouchableOpacity
              key={d}
              style={[styles.dayPill, active && styles.dayPillActive]}
              onPress={() => setDay(d)}
            >
              <Text style={[styles.dayText, active && styles.dayTextActive]}>
                {d.slice(0, 3)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {rows.map(({ slot, lessons }) => {
        const isBreak = slot.slot_type !== "lesson";
        return (
          <View
            key={slot.id}
            style={[styles.slotCard, isBreak && styles.breakCard]}
          >
            <View style={styles.timeCol}>
              <Text style={styles.timeText}>
                {shortTime(slot.start_time)} - {shortTime(slot.end_time)}
              </Text>
              <Text style={styles.slotLabel}>{slot.label || `Period ${slot.slot_number}`}</Text>
            </View>
            <View style={styles.lessonCol}>
              {isBreak ? (
                <Text style={styles.breakText}>
                  {slot.slot_type.replace(/_/g, " ").toUpperCase()}
                </Text>
              ) : lessons.length === 0 ? (
                <Text style={styles.freeText}>Free period</Text>
              ) : (
                lessons.map((lesson) => (
                  <View key={lesson.id} style={styles.lessonItem}>
                    <Text style={styles.subjectText}>
                      {lesson.learning_area_name || "Lesson"}
                    </Text>
                    <Text style={styles.metaText}>
                      {mode === "teacher"
                        ? `${lesson.grade} • Stream ${lesson.stream}`
                        : lesson.teacher_name || `${lesson.grade} ${lesson.stream}`}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  dayRow: { gap: 8, paddingVertical: 2 },
  dayPill: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  dayPillActive: { backgroundColor: "#245C3E", borderColor: "#245C3E" },
  dayText: { fontSize: 13, fontWeight: "700", color: "#374151" },
  dayTextActive: { color: "#FFFFFF" },
  slotCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  breakCard: { backgroundColor: "#F3F4F6" },
  timeCol: { width: 102, borderRightWidth: 1, borderRightColor: "#E5E7EB", paddingRight: 10 },
  timeText: { fontSize: 12, fontWeight: "800", color: "#245C3E" },
  slotLabel: { fontSize: 11, color: "#6B7280", marginTop: 2 },
  lessonCol: { flex: 1, gap: 4 },
  lessonItem: { gap: 1 },
  subjectText: { fontSize: 14, fontWeight: "800", color: "#111827" },
  metaText: { fontSize: 12, color: "#4B5563" },
  breakText: { fontSize: 12, fontWeight: "800", color: "#6B7280", letterSpacing: 0.6 },
  freeText: { fontSize: 12, color: "#9CA3AF", fontStyle: "italic" },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: "800", color: "#111827" },
  emptySub: { fontSize: 12, color: "#6B7280", textAlign: "center" },
});
