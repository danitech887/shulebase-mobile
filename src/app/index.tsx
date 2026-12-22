import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "../context/auth-context";
import { portalRouteForRole } from "../services/api";

export default function IndexScreen() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#245C3E" />
        <Text style={styles.label}>Loading ShuleBase...</Text>
      </View>
    );
  }

  if (user) {
    return <Redirect href={portalRouteForRole(user.role)} />;
  }

  return <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#F6F5EE",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  label: { color: "#245C3E", fontSize: 13, fontWeight: "700" },
});
