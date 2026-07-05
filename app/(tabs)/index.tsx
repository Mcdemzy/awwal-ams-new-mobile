import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import storage from "../../utils/storage";

export default function DashboardScreen() {
  const [userName, setUserName] = useState("Student");
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const userData = await storage.getItem("user");
      if (userData) {
        const user = JSON.parse(userData);
        setUserName(user.fullName || "Student");
        setUserRole(user.role || "");
      }
    } catch (error) {
      console.error("Failed to load user data:", error);
    }
  };

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            await storage.removeItem("accessToken");
            await storage.removeItem("refreshToken");
            await storage.removeItem("user");
            router.replace("/(auth)/login");
          } catch (error) {
            Alert.alert("Error", "Failed to logout. Please try again.");
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.welcome}>👋 Hello, {userName}!</Text>
        <Text style={styles.subtitle}>Welcome to Awwal AMS</Text>
        {userRole && <Text style={styles.roleBadge}>Role: {userRole}</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>📚 Active Sessions</Text>
        <Text style={styles.cardText}>No active sessions right now</Text>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
    padding: 20,
  },
  header: {
    marginTop: 20,
    marginBottom: 24,
  },
  welcome: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 4,
  },
  roleBadge: {
    fontSize: 12,
    color: "#2563eb",
    marginTop: 4,
    fontWeight: "500",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 8,
  },
  cardText: {
    fontSize: 14,
    color: "#64748b",
  },
  logoutButton: {
    marginTop: 30,
    backgroundColor: "#ef4444",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  logoutText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
