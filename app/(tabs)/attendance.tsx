import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as LocalAuthentication from "expo-local-authentication";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import storage from "../../utils/storage";

const API_URL = "https://awwal-ams-backend.vercel.app/api";

interface Session {
  _id: string;
  courseCode: string;
  courseTitle: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  qrEnabled: boolean;
  qrToken?: string;
  status: "upcoming" | "live" | "ended";
  markedCount: number;
  totalStudents: number;
}

export default function AttendanceScreen() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [markingAttendance, setMarkingAttendance] = useState(false);
  const [deviceId, setDeviceId] = useState("");

  useEffect(() => {
    loadDeviceId();
    loadSessions();
  }, []);

  const loadDeviceId = async () => {
    let id = await storage.getItem("deviceId");
    if (!id) {
      id = `device_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      await storage.setItem("deviceId", id);
    }
    setDeviceId(id);
  };

  const loadSessions = async () => {
    try {
      const token = await storage.getItem("accessToken");
      const response = await axios.get(`${API_URL}/sessions/student/active`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.status === "success") {
        setSessions(response.data.data.sessions || []);
      }
    } catch (error) {
      console.error("Failed to load sessions:", error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSessions();
    setRefreshing(false);
  };

  const handleBiometricMark = async (session: Session) => {
    // Check if device has biometric
    const hasBiometric = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();

    if (!hasBiometric || !isEnrolled) {
      Alert.alert(
        "Biometric Not Available",
        "Please set up biometric (Face ID/Fingerprint) in your device settings first.",
        [
          {
            text: "Enroll Biometrics",
            onPress: () => router.push("/(tabs)/biometric-enrollment"),
          },
          { text: "Cancel", style: "cancel" },
        ],
      );
      return;
    }

    setMarkingAttendance(true);

    try {
      // Step 1: Get challenge from backend
      const token = await storage.getItem("accessToken");
      const challengeResponse = await axios.get(
        `${API_URL}/biometric/challenge?deviceId=${deviceId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (challengeResponse.data.status !== "success") {
        Alert.alert("Error", "Failed to get biometric challenge");
        setMarkingAttendance(false);
        return;
      }

      const challenge = challengeResponse.data.data.challenge;

      // Step 2: Authenticate with device biometric
      const authResult = await LocalAuthentication.authenticateAsync({
        promptMessage: `Mark attendance for ${session.courseCode}`,
        disableDeviceFallback: false,
        fallbackLabel: "Use passcode",
      });

      if (!authResult.success) {
        if (authResult.error !== "user_cancel") {
          Alert.alert("❌ Failed", "Biometric authentication failed.");
        }
        setMarkingAttendance(false);
        return;
      }

      // Step 3: Send signed challenge to backend
      const markResponse = await axios.post(
        `${API_URL}/attendance/mark/biometric`,
        {
          sessionId: session._id,
          deviceId: deviceId,
          signature: challenge, // In production, this would be signed with private key
          timestamp: new Date().toISOString(),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (markResponse.data.status === "success") {
        Alert.alert(
          "✅ Success",
          `Attendance marked for ${session.courseCode}!`,
        );
        await loadSessions(); // Refresh sessions
      }
    } catch (error: any) {
      console.error("Biometric attendance error:", error);
      const message =
        error.response?.data?.message || "Failed to mark attendance";
      Alert.alert("❌ Error", message);
    } finally {
      setMarkingAttendance(false);
    }
  };

  const handleQRMark = async (qrToken: string) => {
    setShowQRScanner(false);

    try {
      const token = await storage.getItem("accessToken");
      const response = await axios.post(
        `${API_URL}/attendance/mark/qr`,
        {
          qrToken: qrToken,
          timestamp: new Date().toISOString(),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (response.data.status === "success") {
        Alert.alert("✅ Success", "Attendance marked via QR code!");
        await loadSessions();
      }
    } catch (error: any) {
      console.error("QR attendance error:", error);
      const message = error.response?.data?.message || "Invalid QR code";
      Alert.alert("❌ Error", message);
    }
  };

  const handleQRScan = async () => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        Alert.alert(
          "Permission Required",
          "Camera permission is needed to scan QR codes.",
        );
        return;
      }
    }
    setShowQRScanner(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "live":
        return "#22c55e";
      case "upcoming":
        return "#3b82f6";
      case "ended":
        return "#ef4444";
      default:
        return "#64748b";
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "live":
        return "🟢 LIVE";
      case "upcoming":
        return "🔵 UPCOMING";
      case "ended":
        return "⚫ ENDED";
      default:
        return status.toUpperCase();
    }
  };

  const renderSessionItem = ({ item }: { item: Session }) => (
    <View style={styles.sessionCard}>
      <View style={styles.sessionHeader}>
        <View>
          <Text style={styles.sessionCourse}>{item.courseCode}</Text>
          <Text style={styles.sessionTitle}>{item.courseTitle}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(item.status) + "20" },
          ]}
        >
          <Text
            style={[styles.statusText, { color: getStatusColor(item.status) }]}
          >
            {getStatusBadge(item.status)}
          </Text>
        </View>
      </View>

      <View style={styles.sessionMeta}>
        <Text style={styles.sessionTime}>
          ⏰ {new Date(item.startTime).toLocaleTimeString()} -{" "}
          {new Date(item.endTime).toLocaleTimeString()}
        </Text>
        <Text style={styles.sessionCount}>
          👤 {item.markedCount || 0}/{item.totalStudents || 0} marked
        </Text>
      </View>

      {item.status === "live" && (
        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={[styles.actionButton, styles.biometricButton]}
            onPress={() => handleBiometricMark(item)}
            disabled={markingAttendance}
          >
            {markingAttendance ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="finger-print-outline" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Biometric</Text>
              </>
            )}
          </TouchableOpacity>

          {item.qrEnabled && (
            <TouchableOpacity
              style={[styles.actionButton, styles.qrButton]}
              onPress={handleQRScan}
            >
              <Ionicons name="qr-code-outline" size={20} color="#fff" />
              <Text style={styles.actionButtonText}>QR Code</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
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
        <Text style={styles.title}>📋 Mark Attendance</Text>
        <Text style={styles.subtitle}>
          {sessions.filter((s) => s.status === "live").length} active sessions
        </Text>
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item) => item._id}
        renderItem={renderSessionItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📅</Text>
            <Text style={styles.emptyTitle}>No Active Sessions</Text>
            <Text style={styles.emptyText}>
              There are no active attendance sessions right now.
            </Text>
            <Text style={styles.emptySubtext}>
              Pull down to refresh or check back later.
            </Text>
          </View>
        }
      />

      {/* QR Scanner Modal */}
      <Modal visible={showQRScanner} animationType="slide" transparent={false}>
        <View style={styles.qrContainer}>
          <View style={styles.qrHeader}>
            <Text style={styles.qrTitle}>Scan QR Code</Text>
            <TouchableOpacity
              onPress={() => setShowQRScanner(false)}
              style={styles.qrClose}
            >
              <Text style={styles.qrCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          <CameraView
            style={styles.qrCamera}
            facing="back"
            onBarcodeScanned={({ data }) => {
              if (data && !markingAttendance) {
                handleQRMark(data);
              }
            }}
          >
            <View style={styles.qrOverlay}>
              <View style={styles.qrFrame} />
            </View>
          </CameraView>

          <Text style={styles.qrHint}>Position the QR code in the frame</Text>
        </View>
      </Modal>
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
    padding: 20,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 2,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  sessionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  sessionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  sessionCourse: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#2563eb",
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  sessionMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  sessionTime: {
    fontSize: 13,
    color: "#64748b",
  },
  sessionCount: {
    fontSize: 13,
    color: "#64748b",
  },
  actionContainer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  biometricButton: {
    backgroundColor: "#2563eb",
  },
  qrButton: {
    backgroundColor: "#8b5cf6",
  },
  actionButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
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
  },
  emptySubtext: {
    fontSize: 13,
    color: "#94a3b8",
    marginTop: 4,
  },
  qrContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  qrHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#000",
    paddingTop: 50,
  },
  qrTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#fff",
  },
  qrClose: {
    padding: 8,
  },
  qrCloseText: {
    fontSize: 24,
    color: "#fff",
  },
  qrCamera: {
    flex: 1,
  },
  qrOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  qrFrame: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: "#fff",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
  },
  qrHint: {
    color: "#94a3b8",
    textAlign: "center",
    padding: 20,
    backgroundColor: "#000",
    fontSize: 14,
  },
});
