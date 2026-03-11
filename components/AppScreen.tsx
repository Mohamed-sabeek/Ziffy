import React from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Props = {
  children: React.ReactNode;
  backgroundColor?: string;
};

export default function AppScreen({
  children,
  backgroundColor,
}: Props) {
  return (
    <SafeAreaView
      style={[
        styles.container,
        backgroundColor ? { backgroundColor } : null,
      ]}
      edges={["top", "bottom", "left", "right"]}
    >
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
