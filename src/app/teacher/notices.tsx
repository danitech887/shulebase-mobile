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
import {
  sharedApi,
  type AnnouncementItem,
  type ReviewItem,
} from "@/services/shared-api";

const SUB_TABS = ["Announcements", "Reviews"] as const;
type SubTab = (typeof SUB_TABS)[number];

function formatDate(iso?: string): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export default function TeacherNoticesScreen() {
  const [activeTab, setActiveTab] = useState<SubTab>("Announcements");
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [location, setLocation] = useState("");
  const [content, setContent] = useState("");
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ann, rev] = await Promise.all([
        sharedApi.getAnnouncements(),
        sharedApi.getReviews(),
      ]);
      setAnnouncements(Array.isArray(ann) ? ann : []);
      setReviews(Array.isArray(rev) ? rev : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load notices and reviews."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitReview = async () => {
    if (!location.trim() || !content.trim()) {
      Alert.alert("Missing Fields", "Enter your location and review message.");
      return;
    }
    setSubmitting(true);
    try {
      await sharedApi.createReview({
        location: location.trim(),
        content: content.trim(),
        rating,
      });
      setLocation("");
      setContent("");
      setRating(5);
      setReviewModalOpen(false);
      Alert.alert("Submitted", "Thank you! Your review has been submitted.");
      await loadData(true);
    } catch (err) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Failed to submit review."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadData(true)}
          tintColor="#245C3E"
        />
      }
    >
      <Text style={styles.screenHeading}>Notices & Reviews</Text>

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
      ) : error ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : activeTab === "Announcements" ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            SCHOOL ANNOUNCEMENTS ({announcements.length})
          </Text>
          {announcements.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No announcements yet</Text>
              <Text style={styles.emptySub}>
                School notices targeted to teachers will appear here.
              </Text>
            </View>
          ) : (
            announcements.map((item) => (
              <View key={item.id} style={styles.card}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardBody}>{item.content}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.audiencePill}>{item.target_audience}</Text>
                  <Text style={styles.cardDate}>{formatDate(item.created_at)}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      ) : (
        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionLabel}>REVIEWS ({reviews.length})</Text>
            <TouchableOpacity
              style={styles.smallAddBtn}
              onPress={() => setReviewModalOpen(true)}
            >
              <Text style={styles.smallAddText}>+ Write Review</Text>
            </TouchableOpacity>
          </View>
          {reviews.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No reviews yet</Text>
              <Text style={styles.emptySub}>
                Approved reviews and your submissions will show here.
              </Text>
            </View>
          ) : (
            reviews.map((r) => (
              <View key={r.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { flex: 1 }]}>{r.full_name}</Text>
                  <Text style={styles.ratingPill}>{r.rating}/5</Text>
                </View>
                <Text style={styles.cardMeta}>
                  {r.user_type} • {r.location}
                  {!r.is_approved ? " • Pending approval" : ""}
                </Text>
                <Text style={styles.cardBody}>{r.content}</Text>
                <Text style={styles.cardDate}>{formatDate(r.created_at)}</Text>
              </View>
            ))
          )}
        </View>
      )}

      <Modal
        visible={reviewModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReviewModalOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Share a School Review</Text>
            <TextInput
              style={styles.input}
              placeholder="Location (e.g. Nairobi, Kenya)"
              placeholderTextColor="#9CA3AF"
              value={location}
              onChangeText={setLocation}
            />
            <View style={styles.ratingRow}>
              {[1, 2, 3, 4, 5].map((num) => (
                <TouchableOpacity
                  key={num}
                  style={[styles.starBtn, rating >= num && styles.starBtnActive]}
                  onPress={() => setRating(num)}
                >
                  <Text
                    style={[
                      styles.starText,
                      rating >= num && styles.starTextActive,
                    ]}
                  >
                    {num}★
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { height: 84, textAlignVertical: "top" }]}
              placeholder="Write your feedback..."
              placeholderTextColor="#9CA3AF"
              multiline
              value={content}
              onChangeText={setContent}
            />
            <View style={styles.ratingRow}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setReviewModalOpen(false)}
                disabled={submitting}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.submitBtn]}
                onPress={handleSubmitReview}
                disabled={submitting}
              >
                <Text style={styles.submitText}>
                  {submitting ? "Sending..." : "Submit"}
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
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#6B7280",
    letterSpacing: 0.6,
  },
  smallAddBtn: {
    backgroundColor: "#2F6F4E",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  smallAddText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 6,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#111827" },
  cardMeta: { fontSize: 12, fontWeight: "600", color: "#245C3E" },
  cardBody: { fontSize: 13, color: "#4B5563", lineHeight: 19 },
  cardDate: { fontSize: 11, color: "#6B7280" },
  errorText: { fontSize: 13, color: "#B91C1C", fontWeight: "600" },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  audiencePill: {
    fontSize: 11,
    fontWeight: "700",
    color: "#245C3E",
    backgroundColor: "#E6F0EA",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ratingPill: {
    fontSize: 12,
    fontWeight: "800",
    color: "#166534",
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#CBD5C0",
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: { fontSize: 14, fontWeight: "700", color: "#1F2937" },
  emptySub: { fontSize: 12, color: "#6B7280", textAlign: "center" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 18,
    gap: 10,
  },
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
  ratingRow: { flexDirection: "row", gap: 8 },
  starBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DCD9CC",
    alignItems: "center",
  },
  starBtnActive: { backgroundColor: "#FEF3C7", borderColor: "#D97706" },
  starText: { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  starTextActive: { color: "#92400E" },
  modalBtn: { flex: 1, paddingVertical: 11, borderRadius: 8, alignItems: "center" },
  cancelBtn: { borderWidth: 1, borderColor: "#DCD9CC" },
  cancelText: { fontSize: 13, fontWeight: "700", color: "#374151" },
  submitBtn: { backgroundColor: "#245C3E" },
  submitText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
});
