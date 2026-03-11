import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { DrawerContentScrollView } from "@react-navigation/drawer";
import { Ionicons } from "@expo/vector-icons";

export default function CustomDrawerContent(props: any) {
  const { navigation } = props;

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={styles.container}>
      {/* HOME */}
      <TouchableOpacity
        style={styles.item}
        onPress={() => navigation.navigate("HomeTabs")}
      >
        <Ionicons name="home-outline" size={22} color="#92400E" />
        <Text style={styles.label}>Home</Text>
      </TouchableOpacity>

      {/* PROFILE (opened from dashboard) */}
      <TouchableOpacity
        style={styles.item}
        onPress={() =>
          navigation.navigate("Profile")
        }
      >
        <Ionicons name="person-outline" size={22} color="#92400E" />
        <Text style={styles.label}>Profile</Text>
      </TouchableOpacity>

      {/* ORDERS */}
      <TouchableOpacity
        style={styles.item}
        onPress={() => navigation.navigate("Orders")}
      >
        <Ionicons name="receipt-outline" size={22} color="#92400E" />
        <Text style={styles.label}>Orders</Text>
      </TouchableOpacity>

      {/* SETTINGS */}
      <TouchableOpacity
        style={styles.item}
        onPress={() => navigation.navigate("Settings")}
      >
        <Ionicons name="settings-outline" size={22} color="#92400E" />
        <Text style={styles.label}>Settings</Text>
      </TouchableOpacity>
    </DrawerContentScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 20,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  label: {
    marginLeft: 16,
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
});
