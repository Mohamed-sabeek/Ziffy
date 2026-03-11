import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type ThemeContextType = {
  isDarkMode: boolean;
  toggleTheme: () => void;
  colors: {
    background: string;
    card: string;
    text: string;
    textSecondary: string;
    primary: string;
    primaryDark: string;
    border: string;
    muted: string;
  };
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
};

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem("darkMode");
      setIsDarkMode(savedTheme === "true");
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const toggleTheme = async () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);
    try {
      await AsyncStorage.setItem("darkMode", newTheme.toString());
    } catch {}
  };

  const colors = {
    background: isDarkMode ? "#0B1120" : "#FFF7ED",
    card: isDarkMode ? "#111827" : "#FFFFFF",
    text: isDarkMode ? "#F9FAFB" : "#1F2937",
    textSecondary: isDarkMode ? "#9CA3AF" : "#6B7280",
    primary: isDarkMode ? "#FDBA74" : "#F97316",
    primaryDark: isDarkMode ? "#FB923C" : "#EA580C",
    border: isDarkMode ? "#374151" : "#FED7AA",
    muted: isDarkMode ? "#1F2937" : "#FFEDD5",
  };

  if (loading) return null;

  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleTheme, colors }}>
      {children}
    </ThemeContext.Provider>
  );
};
