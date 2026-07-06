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

        // LOG THE RESPONSE TO SEE WHAT WE'RE GETTING
        console.log(
          "Enrollment response:",
          JSON.stringify(response.data, null, 2),
        );

        // Check if user has courses
        let enrolledCourses = [];

        // Try different response structures
        if (response.data?.data?.courses) {
          enrolledCourses = response.data.data.courses;
        } else if (response.data?.data && Array.isArray(response.data.data)) {
          enrolledCourses = response.data.data;
        } else if (Array.isArray(response.data)) {
          enrolledCourses = response.data;
        }

        console.log("Enrolled courses count:", enrolledCourses.length);
        setHasEnrolled(enrolledCourses.length > 0);
      } catch (error: any) {
        console.error("Enrollment check error:", error);
        console.error("Error response:", error.response?.data);
        console.error("Error status:", error.response?.status);

        // If 403, user is not authorized to view courses (might not be student)
        if (error.response?.status === 403) {
          // Try to get user data to check role
          try {
            const userResponse = await axios.get(`${API_URL}/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const user = userResponse.data?.data?.user;
            if (user?.role === "student") {
              // Student with no courses yet
              setHasEnrolled(false);
            } else {
              // Not a student
              setHasEnrolled(true);
            }
          } catch (userError) {
            console.error("Failed to get user data:", userError);
            setHasEnrolled(false);
          }
        } else {
          // Other errors - assume not enrolled to be safe
          setHasEnrolled(false);
        }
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
          !hasEnrolled ? (
            <Stack.Screen
              name="(auth)/course-enrollment"
              options={{ headerShown: false }}
            />
          ) : (
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          )
        ) : (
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
