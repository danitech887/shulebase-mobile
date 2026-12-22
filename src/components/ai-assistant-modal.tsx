import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import { Ionicons } from "@expo/vector-icons";
import { sharedApi, type AiMessage } from "../services/shared-api";

export function AiAssistantModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [prompts, setPrompts] = useState<string[]>([]);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, sessions] = await Promise.all([
        sharedApi.getAiMe().catch(() => null),
        sharedApi.getAiSessions().catch(() => []),
      ]);
      if (me?.starter_prompts) setPrompts(me.starter_prompts);
      if (sessions.length > 0 && !sessionId) {
        const latest = await sharedApi
          .getAiSessionDetail(sessions[0].id)
          .catch(() => null);
        if (latest) {
          setSessionId(latest.id);
          setMessages(latest.messages ?? []);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not connect to ShuleBase AI."
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (visible) bootstrap();
  }, [visible, bootstrap]);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;
    setInput("");
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content }]);
    setSending(true);
    try {
      const res = await sharedApi.sendAiMessage({
        message: content,
        session_id: sessionId,
      });
      setSessionId(res.session_id);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.assistant_message,
          context_sources: res.context_sources,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get AI reply.");
    } finally {
      setSending(false);
    }
  };

  const startNewChat = () => {
    setSessionId(null);
    setMessages([]);
    setError(null);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>ShuleBase AI</Text>
            <Text style={styles.subtitle}>Context-aware school assistant</Text>
          </View>
          <TouchableOpacity style={styles.iconBtn} onPress={startNewChat}>
            <Ionicons name="add" size={20} color="#245C3E" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={onClose}>
            <Ionicons name="close" size={20} color="#111827" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.messages} contentContainerStyle={styles.msgContent}>
          {loading ? (
            <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
          ) : messages.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="sparkles-outline" size={32} color="#245C3E" />
              <Text style={styles.emptyTitle}>Ask anything about your school data</Text>
              <Text style={styles.emptySub}>
                Fees, attendance, performance, timetable, and study guidance.
              </Text>
              <View style={styles.promptWrap}>
                {prompts.map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={styles.promptChip}
                    onPress={() => sendMessage(p)}
                  >
                    <Text style={styles.promptText}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            messages.map((m, idx) => (
              <View
                key={`${m.id ?? idx}-${m.role}`}
                style={[
                  styles.bubble,
                  m.role === "user" ? styles.userBubble : styles.botBubble,
                ]}
              >
                <Text
                  style={[
                    styles.bubbleText,
                    m.role === "user" ? styles.userText : styles.botText,
                  ]}
                >
                  {m.content}
                </Text>
              </View>
            ))
          )}
          {sending && (
            <View style={[styles.bubble, styles.botBubble]}>
              <ActivityIndicator size="small" color="#245C3E" />
            </View>
          )}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder="Ask ShuleBase AI..."
            placeholderTextColor="#9CA3AF"
            value={input}
            onChangeText={setInput}
            multiline
            editable={!sending}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || sending) && styles.disabled]}
            onPress={() => sendMessage()}
            disabled={!input.trim() || sending}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E2D5",
  },
  title: { fontSize: 18, fontWeight: "800", color: "#111827" },
  subtitle: { fontSize: 12, color: "#6B7280" },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EEF5F0",
    alignItems: "center",
    justifyContent: "center",
  },
  messages: { flex: 1 },
  msgContent: { padding: 16, gap: 10, paddingBottom: 24 },
  emptyWrap: { alignItems: "center", paddingTop: 28, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  emptySub: { fontSize: 12, color: "#6B7280", textAlign: "center" },
  promptWrap: { width: "100%", gap: 8, marginTop: 12 },
  promptChip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 10,
    padding: 12,
  },
  promptText: { fontSize: 13, fontWeight: "600", color: "#245C3E" },
  bubble: { maxWidth: "86%", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  userBubble: { alignSelf: "flex-end", backgroundColor: "#245C3E" },
  botBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E2D5",
  },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  userText: { color: "#FFFFFF" },
  botText: { color: "#111827" },
  errorText: { fontSize: 12, color: "#B91C1C", fontWeight: "600", textAlign: "center" },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E2D5",
  },
  input: {
    flex: 1,
    maxHeight: 110,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#DCD9CC",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#111827",
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#245C3E",
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.5 },
});
