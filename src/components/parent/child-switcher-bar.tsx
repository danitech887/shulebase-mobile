import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import {
  getChildFullName,
  getChildInitials,
  useParentChild,
} from "./children-context";

export function ChildSwitcherBar() {
  const { childrenList, selectedChild, selectChild } = useParentChild();

  if (!childrenList.length) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>
        ACTIVE CHILD ({childrenList.length} ENROLLED)
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {childrenList.map((child) => {
          const active = child.registration_no === selectedChild?.registration_no;
          return (
            <TouchableOpacity
              key={child.registration_no}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => selectChild(child.registration_no)}
            >
              <View style={[styles.avatar, active && styles.avatarActive]}>
                <Text style={[styles.avatarText, active && styles.avatarTextActive]}>
                  {getChildInitials(child)}
                </Text>
              </View>
              <View>
                <Text style={[styles.name, active && styles.nameActive]}>
                  {getChildFullName(child)}
                </Text>
                <Text style={[styles.meta, active && styles.metaActive]}>
                  {child.grade} {child.stream} • {child.registration_no}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  label: {
    fontSize: 10,
    fontWeight: "800",
    color: "#6B7280",
    letterSpacing: 0.6,
  },
  row: { gap: 8 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    backgroundColor: "#F9FAFB",
  },
  pillActive: {
    backgroundColor: "#245C3E",
    borderColor: "#245C3E",
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#E6F0EA",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarActive: { backgroundColor: "#FFFFFF" },
  avatarText: { fontSize: 11, fontWeight: "800", color: "#245C3E" },
  avatarTextActive: { color: "#245C3E" },
  name: { fontSize: 13, fontWeight: "700", color: "#111827" },
  nameActive: { color: "#FFFFFF" },
  meta: { fontSize: 11, color: "#6B7280" },
  metaActive: { color: "#DCFCE7" },
});
