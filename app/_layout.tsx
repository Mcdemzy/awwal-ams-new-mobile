import axios from "axios";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import storage from "../utils/storage";

const API_URL = "https://awwal-ams-backend.vercel.app/api";

export default function RootLayout() {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [hasEnrolled, setHasEnrolled] = useState(false);

  useEffect(() => {
    checkAuthAndEnrollment();
  }, []);

  const checkAuthAndEnrollment = async () => {
    try {
      const token = await storage.getItem("accessToken");

      if (!token) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      setIsAuthenticated(true);

      // Check if user has enrolled in courses
      try {
        const response = await axios.get(`${API_URL}/enrollment/my-courses`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const enrolledCourses = response.data.data?.courses || [];
        setHasEnrolled(enrolledCourses.length > 0);
      } catch (error) {
        // If API fails, assume not enrolled
        setHasEnrolled(false);
      }
    } catch (error) {
      console.error("Auth check error:", error);
      setIsAuthenticated(false);
      setHasEnrolled(false);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#fff",
        }}
      >
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <Stack>
        {isAuthenticated ? (
          // If authenticated, check enrollment
          !hasEnrolled ? (
            // User is authenticated but not enrolled → show enrollment screen
            <Stack.Screen
              name="(auth)/course-enrollment"
              options={{ headerShown: false }}
            />
          ) : (
            // User is authenticated AND enrolled → show dashboard
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          )
        ) : (
          // Not authenticated → show auth screens
          <>
            <Stack.Screen
              name="(auth)/login"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="(auth)/register"
              options={{ headerShown: false }}
            />
          </>
        )}
      </Stack>
    </SafeAreaProvider>
  );
}
