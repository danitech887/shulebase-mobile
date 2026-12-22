import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { ParentChildrenProvider } from "../../components/parent/children-context";

export default function ParentLayout() {
  return (
    <ParentChildrenProvider>
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: "#245C3E" },
          headerTintColor: "#FFFFFF",
          headerTitleStyle: { fontWeight: "700" },
          tabBarActiveTintColor: "#245C3E",
          tabBarInactiveTintColor: "#6B7280",
          tabBarStyle: {
            backgroundColor: "#FFFFFF",
            borderTopColor: "#E5E2D5",
            height: 62,
            paddingBottom: 6,
            paddingTop: 4,
          },
          tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "home" : "home-outline"}
                size={size}
                color={color ? String(color) : "#245C3E"}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="fees"
          options={{
            title: "Fees",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "wallet" : "wallet-outline"}
                size={size}
                color={color ? String(color) : "#245C3E"}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="attendance"
          options={{
            title: "Attendance",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "checkmark-circle" : "checkmark-circle-outline"}
                size={size}
                color={color ? String(color) : "#245C3E"}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="academics"
          options={{
            title: "Academics",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "book" : "book-outline"}
                size={size}
                color={color ? String(color) : "#245C3E"}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="leave"
          options={{
            title: "Leave",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "document-text" : "document-text-outline"}
                size={size}
                color={color ? String(color) : "#245C3E"}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="transport"
          options={{
            title: "Transport",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "bus" : "bus-outline"}
                size={size}
                color={color ? String(color) : "#245C3E"}
              />
            ),
          }}
        />
      </Tabs>
    </ParentChildrenProvider>
  );
}
