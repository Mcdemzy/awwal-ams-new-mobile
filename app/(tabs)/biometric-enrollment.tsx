import axios from "axios";
import * as LocalAuthentication from "expo-local-authentication";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import storage from "../../utils/storage";

const API_URL = "https://awwal-ams-backend.vercel.app/api";

export default function BiometricEnrollmentScreen() {
  const [loading, setLoading] = useState(false);
  const [hasBiometric, setHasBiometric] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [biometricType, setBiometricType] = useState<string>("");

  useEffect(() => {
    checkBiometricAvailability();
    checkExistingEnrollment();
  }, []);

  const checkBiometricAvailability = async () => {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const supportedTypes =
        await LocalAuthentication.supportedAuthenticationTypesAsync();

      setHasBiometric(compatible);
      setIsEnrolled(enrolled);

      // Determine biometric type (iOS vs Android)
      if (Platform.OS === "ios") {
        // On iOS, check for Face ID specifically
        if (
          supportedTypes.includes(
            LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
          )
        ) {
          setBiometricType("Face ID");
        } else if (
          supportedTypes.includes(
            LocalAuthentication.AuthenticationType.FINGERPRINT,
          )
        ) {
          setBiometricType("Touch ID");
        } else {
          setBiometricType("Biometric");
        }
      } else {
        // Android
        if (
          supportedTypes.includes(
            LocalAuthentication.AuthenticationType.FINGERPRINT,
          )
        ) {
          setBiometricType("Fingerprint");
        } else if (
          supportedTypes.includes(
            LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
          )
        ) {
          setBiometricType("Face Unlock");
        } else if (
          supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS)
        ) {
          setBiometricType("Iris Scan");
        } else {
          setBiometricType("Biometric");
        }
      }

      // Generate device ID if not set
      const existingDeviceId = await storage.getItem("deviceId");
      if (existingDeviceId) {
        setDeviceId(existingDeviceId);
      } else {
        const newDeviceId = `device_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        setDeviceId(newDeviceId);
        await storage.setItem("deviceId", newDeviceId);
      }
    } catch (error) {
      console.error("Biometric check error:", error);
    }
  };

  const checkExistingEnrollment = async () => {
    try {
      const token = await storage.getItem("accessToken");
      const response = await axios.get(`${API_URL}/biometric/devices`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.status === "success") {
        const devices = response.data.data.devices || [];
        if (devices.length > 0) {
          const currentDevice = devices.find(
            (d: any) => d.deviceId === deviceId,
          );
          if (currentDevice) {
            Alert.alert(
              "✅ Already Enrolled",
              "This device is already registered for biometric attendance.",
            );
          }
        }
      }
    } catch (error) {
      console.error("Failed to check enrollment:", error);
    }
  };

  const handleEnrollBiometric = async () => {
    if (!hasBiometric) {
      Alert.alert(
        "❌ Not Supported",
        `Your device does not support ${Platform.OS === "ios" ? "Face ID" : "biometric"} authentication.`,
      );
      return;
    }

    if (!isEnrolled) {
      const message =
        Platform.OS === "ios"
          ? "Please set up Face ID in your device settings.\n\nGo to Settings > Face ID & Passcode"
          : `Please set up ${biometricType} in your device settings first.`;

      Alert.alert("⚠️ Biometric Not Set Up", message, [
        { text: "OK", style: "default" },
        {
          text: "Settings",
          onPress: () => {
            if (Platform.OS === "ios") {
              Alert.alert(
                "Open Settings",
                "Please go to Settings > Face ID & Passcode to set up Face ID.",
                [{ text: "OK" }],
              );
            }
          },
        },
      ]);
      return;
    }

    setLoading(true);

    try {
      // iOS-specific authentication
      const authOptions: any = {
        promptMessage: `Enroll your ${biometricType} for attendance`,
        disableDeviceFallback: false,
        fallbackLabel: Platform.OS === "ios" ? "Use Passcode" : "Use passcode",
      };

      // On iOS, we want to prefer biometric but allow passcode fallback
      if (Platform.OS === "ios") {
        authOptions.disableDeviceFallback = false;
      }

      const authResult =
        await LocalAuthentication.authenticateAsync(authOptions);

      if (!authResult.success) {
        if (authResult.error === "user_cancel") {
          Alert.alert("Cancelled", "Biometric setup was cancelled.");
        } else {
          Alert.alert(
            "❌ Failed",
            `Biometric authentication failed.\nError: ${authResult.error || "Unknown"}`,
          );
        }
        setLoading(false);
        return;
      }

      // Device registered successfully
      const publicKey = `PUBLIC_KEY_${deviceId}_${Date.now()}`;

      const token = await storage.getItem("accessToken");
      const response = await axios.post(
        `${API_URL}/biometric/register-device`,
        {
          deviceId: deviceId,
          deviceName: `${biometricType} - ${Platform.OS === "ios" ? "iPhone" : "Android"}`,
          publicKey: publicKey,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (response.data.status === "success") {
        Alert.alert(
          "✅ Enrollment Successful!",
          `Your device has been registered for ${biometricType} attendance.`,
          [
            {
              text: "Go to Dashboard",
              onPress: () => router.replace("/(tabs)"),
            },
          ],
        );
      }
    } catch (error: any) {
      console.error("Enrollment error:", error);
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to enroll biometric";
      Alert.alert("❌ Error", message);
    } finally {
      setLoading(false);
    }
  };

  const getBiometricIcon = () => {
    if (biometricType === "Face ID") return "😊";
    if (biometricType === "Fingerprint") return "🖐️";
    if (biometricType === "Touch ID") return "🖐️";
    if (biometricType === "Iris Scan") return "👁️";
    if (biometricType === "Face Unlock") return "😊";
    return "🔐";
  };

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
        <Text style={styles.title}>🔐 Biometric Enrollment</Text>
        <Text style={styles.subtitle}>
          Secure your attendance with biometrics
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Text style={styles.biometricIcon}>{getBiometricIcon()}</Text>
        </View>

        <Text style={styles.biometricType}>{biometricType}</Text>
        <Text style={styles.deviceInfo}>
          Device: {Platform.OS === "ios" ? "iPhone" : "Android"}
        </Text>
        <Text style={styles.deviceId}>ID: {deviceId.substring(0, 15)}...</Text>

        <View style={styles.statusContainer}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>✅ Hardware Available:</Text>
            <Text
              style={[
                styles.statusValue,
                hasBiometric ? styles.statusSuccess : styles.statusError,
              ]}
            >
              {hasBiometric ? "Yes" : "No"}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>✅ Biometric Enrolled:</Text>
            <Text
              style={[
                styles.statusValue,
                isEnrolled ? styles.statusSuccess : styles.statusError,
              ]}
            >
              {isEnrolled ? "Yes" : "No"}
            </Text>
          </View>
        </View>

        {!hasBiometric && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              ⚠️ Your device does not support biometric authentication.
            </Text>
          </View>
        )}

        {hasBiometric && !isEnrolled && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              ⚠️ Please set up {biometricType} in your device settings.
            </Text>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[
          styles.enrollButton,
          (!hasBiometric || !isEnrolled || loading) &&
            styles.enrollButtonDisabled,
        ]}
        onPress={handleEnrollBiometric}
        disabled={!hasBiometric || !isEnrolled || loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.enrollButtonText}>
            {isEnrolled ? `Enroll ${biometricType}` : "Set Up Biometric First"}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.skipButton}
        onPress={() => router.replace("/(tabs)")}
      >
        <Text style={styles.skipButtonText}>Skip for now</Text>
      </TouchableOpacity>

      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>ℹ️ How it works</Text>
        <Text style={styles.infoText}>
          1. Your device's native biometric (Face ID or Fingerprint) is used
        </Text>
        <Text style={styles.infoText}>
          2. We NEVER store your fingerprint or face data on our servers
        </Text>
        <Text style={styles.infoText}>
          3. Your device securely verifies your identity locally
        </Text>
        <Text style={styles.infoText}>
          4. We only receive a success/failure response from your device
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
    padding: 20,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    marginTop: 20,
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 4,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    marginBottom: 20,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#eff6ff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  biometricIcon: {
    fontSize: 40,
  },
  biometricType: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1e293b",
  },
  deviceInfo: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 4,
  },
  deviceId: {
    fontSize: 12,
    color: "#94a3b8",
    marginTop: 2,
  },
  statusContainer: {
    width: "100%",
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  statusLabel: {
    fontSize: 14,
    color: "#64748b",
  },
  statusValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  statusSuccess: {
    color: "#22c55e",
  },
  statusError: {
    color: "#ef4444",
  },
  warningBox: {
    backgroundColor: "#fef3c7",
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    width: "100%",
  },
  warningText: {
    color: "#92400e",
    fontSize: 13,
    textAlign: "center",
  },
  enrollButton: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  enrollButtonDisabled: {
    opacity: 0.5,
  },
  enrollButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  skipButton: {
    padding: 12,
    alignItems: "center",
  },
  skipButtonText: {
    color: "#64748b",
    fontSize: 14,
  },
  infoBox: {
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 8,
  },
  infoText: {
    fontSize: 13,
    color: "#64748b",
    marginBottom: 4,
  },
});
