import { useTheme } from "../contexts/ThemeContext";
import { StyleSheet } from "react-native";

export const useThemedStyle = (styleConfig = {}) => {
  const theme = useTheme();

  const baseStyles = {
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    card: {
      backgroundColor: theme.colors.card,
      borderColor: theme.colors.border,
    },
    text: {
      color: theme.colors.text,
    },
    textSecondary: {
      color: theme.colors.textSecondary,
    },
    primaryBtn: {
      backgroundColor: theme.colors.primary,
    },
    title: {
      color: theme.colors.text,
      fontWeight: "700",
    },
  };

  const customStyles =
    typeof styleConfig === "function" ? styleConfig(theme.colors) : styleConfig;

  return StyleSheet.create({
    ...baseStyles,
    ...customStyles,
  });
};
