import axios from "axios";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import storage from "../../utils/storage";

const API_URL = "https://awwal-ams-backend.vercel.app/api";

interface Course {
  _id: string;
  courseCode: string;
  courseTitle: string;
  creditUnits: number;
}

export default function DashboardScreen() {
  const [userName, setUserName] = useState("Student");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserData();
    loadEnrolledCourses();
  }, []);

  const loadUserData = async () => {
    try {
      const userData = await storage.getItem("user");
      if (userData) {
        const user = JSON.parse(userData);
        setUserName(user.fullName || "Student");
      }
    } catch (error) {
      console.error("Failed to load user data:", error);
    }
  };

  const loadEnrolledCourses = async () => {
    try {
      const token = await storage.getItem("accessToken");
      const response = await axios.get(`${API_URL}/enrollment/my-courses`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.status === "success") {
        setCourses(response.data.data.courses || []);
      }
    } catch (error) {
      console.error("Failed to load courses:", error);
    } finally {
      setLoading(false);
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

  const renderCourseItem = ({ item }: { item: Course }) => (
    <View style={styles.courseCard}>
      <Text style={styles.courseCode}>{item.courseCode}</Text>
      <Text style={styles.courseTitle}>{item.courseTitle}</Text>
      <Text style={styles.courseUnits}>{item.creditUnits} credits</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.welcome}>👋 Hello, {userName}!</Text>
            <Text style={styles.subtitle}>Welcome to Awwal AMS</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutIcon}>
            <Text style={styles.logoutIconText}>🚪</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📚 My Courses</Text>
        <Text style={styles.sectionSubtitle}>
          {courses.length} courses enrolled
        </Text>

        {courses.length > 0 ? (
          <FlatList
            data={courses}
            keyExtractor={(item) => item._id}
            renderItem={renderCourseItem}
            contentContainerStyle={styles.courseList}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📚</Text>
            <Text style={styles.emptyTitle}>No Courses Enrolled</Text>
            <Text style={styles.emptyText}>
              You haven't enrolled in any courses yet.
            </Text>

            {/* ✅ ADD THIS BUTTON TO GO TO COURSE REGISTRATION */}
            <TouchableOpacity
              style={styles.enrollButton}
              onPress={() => router.push("/(auth)/course-enrollment")}
            >
              <Text style={styles.enrollButtonText}>📝 Enroll in Courses</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={styles.biometricButton}
        onPress={() =>
          Alert.alert(
            "Coming Soon",
            "Biometric enrollment will be available soon!",
          )
        }
      >
        <Text style={styles.biometricButtonText}>🔐 Enroll Biometrics</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    backgroundColor: "#ffffff",
    padding: 20,
    paddingTop: 48,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  welcome: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1e293b",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 2,
  },
  logoutIcon: {
    padding: 8,
  },
  logoutIconText: {
    fontSize: 22,
  },
  section: {
    flex: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1e293b",
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 2,
    marginBottom: 12,
  },
  courseList: {
    gap: 10,
  },
  courseCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  courseCode: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#2563eb",
  },
  courseTitle: {
    fontSize: 15,
    color: "#1e293b",
    marginTop: 2,
  },
  courseUnits: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 4,
  },
  emptyState: {
    alignItems: "center",
    padding: 40,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
  },
  emptyText: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
  },
  enrollButton: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 20,
  },
  enrollButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  biometricButton: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    padding: 16,
    margin: 16,
    alignItems: "center",
  },
  biometricButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
