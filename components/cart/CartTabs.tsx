import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

type Props = {
  active: "grocery" | "food";
  onChange: (tab: "grocery" | "food") => void;
};

export default function CartTabs({ active, onChange }: Props) {
  return (
    <View style={styles.container}>
      {["grocery", "food"].map((tab) => (
        <TouchableOpacity
          key={tab}
          onPress={() => onChange(tab as any)}
          style={[styles.tab, active === tab && styles.activeTab]}
        >
          <Text style={[styles.text, active === tab && styles.activeText]}>
            {tab === "grocery" ? "Grocery Cart" : "Food Cart"}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    margin: 16,
    borderRadius: 12,
    backgroundColor: "#FFEDE5",
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
  },
  activeTab: {
    backgroundColor: "#F97316",
    borderRadius: 12,
  },
  text: {
    fontWeight: "700",
    color: "#92400E",
    fontSize: 14,
  },
  activeText: {
    color: "#FFF",
  },
});
