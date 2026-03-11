// screens/PopularCategoriesScreen.tsx
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  navigation: any;
};

const PopularCategoriesScreen: React.FC<Props> = ({ navigation }) => {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Popular Categories</Text>
      </View>

      {/* Content – for now just reuse CategoriesList */}
      <View style={styles.content}>
        {/* If you already have CategoriesList screen, you can navigate there: */}
        <TouchableOpacity
          style={styles.viewAllBtn}
          onPress={() => navigation.navigate("CategoriesList")}
        >
          <Text style={styles.viewAllText}>View all categories</Text>
          <Ionicons name="grid-outline" size={18} color="#F97316" />
        </TouchableOpacity>

        <Text style={styles.helper}>
          This page can later show top-selling or most-viewed categories.
        </Text>
      </View>
    </View>
  );
};

export default PopularCategoriesScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED", // orange-50
  },
  headerRow: {
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FED7AA", // orange-200
  },
  viewAllText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#F97316", // orange-500
  },
  helper: {
    marginTop: 12,
    fontSize: 13,
    color: "#6B7280",
  },
});
