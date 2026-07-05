import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

// For web, use localStorage as fallback
const webStorage = {
  getItem: async (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.error("Storage error:", error);
    }
  },
  removeItem: async (key: string) => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error("Storage error:", error);
    }
  },
};

// Use AsyncStorage on native, localStorage on web
const storage = Platform.OS === "web" ? webStorage : AsyncStorage;

export default storage;
