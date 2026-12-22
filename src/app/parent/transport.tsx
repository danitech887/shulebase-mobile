import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ChildSwitcherBar } from "@/components/parent/child-switcher-bar";
import {
  getChildFullName,
  useParentChild,
} from "@/components/parent/children-context";
import {
  parentApi,
  type ParentTransportPayload,
} from "@/services/parent/parent-api";

export default function ParentTransportScreen() {
  const { selectedChild } = useParentChild();
  const [data, setData] = useState<ParentTransportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTransport = useCallback(
    async (isPull = false) => {
      if (!selectedChild?.registration_no) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await parentApi.getTransport(selectedChild.registration_no);
        setData(res);
      } catch {
        setData(null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedChild?.registration_no]
  );

  useEffect(() => {
    loadTransport();
  }, [loadTransport]);

  const transport = data?.transport;
  const logs = data?.boarding_logs ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadTransport(true)}
          tintColor="#245C3E"
        />
      }
    >
      <ChildSwitcherBar />

      <Text style={styles.heading}>School Transport</Text>
      <Text style={styles.meta}>
        Route assignment and boarding logs for {getChildFullName(selectedChild)}
      </Text>

      {loading ? (
        <ActivityIndicator color="#245C3E" style={{ marginTop: 24 }} />
      ) : !transport ? (
        <View style={styles.card}>
          <Ionicons name="bus-outline" size={28} color="#6B7280" />
          <Text style={styles.cardTitle}>No active transport assignment</Text>
          <Text style={styles.meta}>
            Contact the school office to enroll your child in a transport route.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.label}>ASSIGNED ROUTE</Text>
            <Text style={styles.cardTitle}>
              {transport.route_name} ({transport.route_code})
            </Text>
            <View style={styles.row}>
              <Text style={styles.meta}>Stop</Text>
              <Text style={styles.val}>{transport.stop_name}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.meta}>Morning Pickup</Text>
              <Text style={styles.val}>{transport.morning_pickup_time || "—"}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.meta}>Evening Dropoff</Text>
              <Text style={styles.val}>{transport.evening_dropoff_time || "—"}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.meta}>Trip Type</Text>
              <Text style={styles.val}>{transport.trip_type}</Text>
            </View>
            <View style={[styles.row, { borderBottomWidth: 0 }]}>
              <Text style={styles.meta}>Term Fee</Text>
              <Text style={styles.val}>
                Ksh {Number(transport.agreed_fee ?? 0).toLocaleString()}
              </Text>
            </View>
          </View>

          {transport.vehicle && (
            <View style={styles.card}>
              <Text style={styles.label}>VEHICLE & CREW</Text>
              <Text style={styles.cardTitle}>
                {transport.vehicle.registration_number || "Vehicle"}{" "}
                {transport.vehicle.vehicle_type
                  ? `(${transport.vehicle.vehicle_type})`
                  : ""}
              </Text>
              {transport.vehicle.driver_name && (
                <TouchableOpacity
                  style={styles.contactRow}
                  onPress={() => {
                    if (transport.vehicle?.driver_phone) {
                      Linking.openURL(`tel:${transport.vehicle.driver_phone}`).catch(() => {});
                    }
                  }}
                >
                  <View>
                    <Text style={styles.val}>{transport.vehicle.driver_name}</Text>
                    <Text style={styles.meta}>
                      Driver • {transport.vehicle.driver_phone || "No phone"}
                    </Text>
                  </View>
                  <Ionicons name="call-outline" size={18} color="#245C3E" />
                </TouchableOpacity>
              )}
              {transport.vehicle.attendant_name && (
                <TouchableOpacity
                  style={styles.contactRow}
                  onPress={() => {
                    if (transport.vehicle?.attendant_phone) {
                      Linking.openURL(`tel:${transport.vehicle.attendant_phone}`).catch(() => {});
                    }
                  }}
                >
                  <View>
                    <Text style={styles.val}>{transport.vehicle.attendant_name}</Text>
                    <Text style={styles.meta}>
                      Attendant • {transport.vehicle.attendant_phone || "No phone"}
                    </Text>
                  </View>
                  <Ionicons name="call-outline" size={18} color="#245C3E" />
                </TouchableOpacity>
              )}
            </View>
          )}
        </>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Recent Boarding Logs ({logs.length})</Text>
        {logs.length === 0 ? (
          <Text style={styles.meta}>No boarding logs recorded yet.</Text>
        ) : (
          logs.map((log) => (
            <View key={log.id} style={styles.logRow}>
              <View>
                <Text style={styles.val}>
                  {log.date} • {log.session}
                </Text>
                <Text style={styles.meta}>
                  {log.route_name}
                  {log.remarks ? ` — ${log.remarks}` : ""}
                </Text>
              </View>
              <Text style={styles.badge}>{log.status}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F5EE" },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  heading: { fontSize: 22, fontWeight: "800", color: "#111827" },
  meta: { fontSize: 12, color: "#6B7280" },
  label: { fontSize: 10, fontWeight: "800", color: "#6B7280", letterSpacing: 0.5 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EAE7DA",
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#111827" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  val: { fontSize: 13, fontWeight: "700", color: "#111827" },
  contactRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 10,
    backgroundColor: "#F6F5EE",
    borderRadius: 8,
  },
  logRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  badge: {
    backgroundColor: "#DCFCE7",
    color: "#166534",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
});
