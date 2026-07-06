import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import storage from "../../utils/storage";

const API_URL = "https://awwal-ams-backend.vercel.app/api";

interface AttendanceRecord {
  _id: string;
  sessionId: {
    courseCode: string;
    courseTitle: string;
    startTime: string;
    endTime: string;
  };
  timestamp: string;
  method: "biometric" | "qr" | "offline";
}

export default function HistoryScreen() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    totalAttendance: 0,
    byMethod: [] as { _id: string; count: number }[],
  });

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const token = await storage.getItem("accessToken");
      const response = await axios.get(
        `${API_URL}/attendance/history?limit=50`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (response.data.status === "success") {
        setRecords(response.data.data.records || []);
        setStats(
          response.data.data.stats || { totalAttendance: 0, byMethod: [] },
        );
      }
    } catch (error) {
      console.error("Failed to load history:", error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const getMethodIcon = (method: string) => {
    switch (method) {
      case "biometric":
        return "finger-print-outline";
      case "qr":
        return "qr-code-outline";
      case "offline":
        return "cloud-offline-outline";
      default:
        return "checkmark-circle-outline";
    }
  };

  const getMethodColor = (method: string) => {
    switch (method) {
      case "biometric":
        return "#2563eb";
      case "qr":
        return "#8b5cf6";
      case "offline":
        return "#f59e0b";
      default:
        return "#64748b";
    }
  };

  const renderRecordItem = ({ item }: { item: AttendanceRecord }) => (
    <View style={styles.recordCard}>
      <View style={styles.recordHeader}>
        <View>
          <Text style={styles.recordCourse}>
            {item.sessionId?.courseCode || "Unknown"}
          </Text>
          <Text style={styles.recordTitle}>
            {item.sessionId?.courseTitle || "Unknown"}
          </Text>
        </View>
        <View
          style={[
            styles.methodBadge,
            { backgroundColor: getMethodColor(item.method) + "20" },
          ]}
        >
          <Ionicons
            name={getMethodIcon(item.method)}
            size={14}
            color={getMethodColor(item.method)}
          />
          <Text
            style={[styles.methodText, { color: getMethodColor(item.method) }]}
          >
            {item.method.toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.recordFooter}>
        <Text style={styles.recordDate}>
          {new Date(item.timestamp).toLocaleDateString()}
        </Text>
        <Text style={styles.recordTime}>
          {new Date(item.timestamp).toLocaleTimeString()}
        </Text>
      </View>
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
        <Text style={styles.title}>📋 Attendance History</Text>
        <Text style={styles.subtitle}>
          {stats.totalAttendance} total records
        </Text>
      </View>

      {/* Stats Summary */}
      {stats.byMethod.length > 0 && (
        <View style={styles.statsContainer}>
          {stats.byMethod.map((item) => (
            <View key={item._id} style={styles.statItem}>
              <Text style={styles.statCount}>{item.count}</Text>
              <Text style={styles.statLabel}>{item._id.toUpperCase()}</Text>
            </View>
          ))}
        </View>
      )}

      <FlatList
        data={records}
        keyExtractor={(item) => item._id}
        renderItem={renderRecordItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyTitle}>No Records</Text>
            <Text style={styles.emptyText}>
              You haven't marked any attendance yet.
            </Text>
          </View>
        }
      />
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
  statsContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
  },
  statItem: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  statCount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1e293b",
  },
  statLabel: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  recordCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  recordHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  recordCourse: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#2563eb",
  },
  recordTitle: {
    fontSize: 15,
    color: "#1e293b",
    marginTop: 2,
  },
  methodBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 4,
  },
  methodText: {
    fontSize: 11,
    fontWeight: "600",
  },
  recordFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  recordDate: {
    fontSize: 13,
    color: "#64748b",
  },
  recordTime: {
    fontSize: 13,
    color: "#64748b",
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
});
