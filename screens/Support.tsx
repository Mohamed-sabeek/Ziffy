// screens/Support.tsx

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { db } from "../firebaseConfig";
import { collection, query, where, getDocs } from "firebase/firestore";

type Manager = {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  disabled?: boolean;
  role: "manager" | "food_manager";
};

const Support = ({ navigation }: { navigation: any }) => {
  const [activeTab, setActiveTab] = useState<"grocery" | "food">("grocery");
  const [managers, setManagers] = useState<Manager[]>([]);

  const groceryManager = managers.find((m) => m.role === "manager");
  const foodManager = managers.find((m) => m.role === "food_manager");

  const activeManager = activeTab === "grocery" ? groceryManager : foodManager;

  /* ---------------- FETCH MANAGERS ---------------- */
  useEffect(() => {
    const fetchManagers = async () => {
      const q = query(
        collection(db, "users"),
        where("role", "in", ["manager", "food_manager"])
      );

      const snap = await getDocs(q);

      const data: Manager[] = snap.docs
        .map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<Manager, "id">),
        }))
        .filter((m) => m.disabled !== true); // 👈 works even if field missing

      setManagers(data);
    };

    fetchManagers();
  }, []);

  /* ---------------- ACTIONS ---------------- */
  const callManager = () => {
    if (!activeManager?.phone) return;
    Linking.openURL(`tel:${activeManager.phone}`);
  };

  const whatsappManager = () => {
    if (!activeManager?.phone) return;
    const num = activeManager.phone.replace("+", "");
    Linking.openURL(`https://wa.me/${num}`);
  };

  const emailManager = () => {
    if (!activeManager?.email) return;
    Linking.openURL(`mailto:${activeManager.email}`);
  };

  /* ---------------- UI ---------------- */
  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#92400E" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Customer Support</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* TABS */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "grocery" && styles.activeTab]}
          onPress={() => setActiveTab("grocery")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "grocery" && styles.activeTabText,
            ]}
          >
            Grocery Support
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "food" && styles.activeTab]}
          onPress={() => setActiveTab("food")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "food" && styles.activeTabText,
            ]}
          >
            Food Support
          </Text>
        </TouchableOpacity>
      </View>

      {/* NO MANAGER */}
      {!activeManager && (
        <Text style={styles.noSupport}>Support information not available</Text>
      )}

      {/* MANAGER CARD */}
      {activeManager && (
        <View style={styles.hero}>
          {activeManager.photoUrl ? (
            <Image
              source={{ uri: activeManager.photoUrl }}
              style={styles.managerImage}
            />
          ) : (
            <View style={[styles.managerImage, styles.imageFallback]}>
              <Ionicons name="person" size={48} color="#9CA3AF" />
            </View>
          )}

          <Text style={styles.heroTitle}>{activeManager.name}</Text>
          <Text style={styles.heroSubtitle}>
            {activeTab === "grocery"
              ? "Grocery Manager • 10 AM – 10 PM"
              : "Food Manager • 10 AM – 10 PM"}
          </Text>

          <TouchableOpacity style={styles.contactBtn} onPress={callManager}>
            <Ionicons name="call-outline" size={20} color="#FFF" />
            <Text style={styles.contactBtnText}>Contact Now</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ACTIONS */}
      {activeManager && (
        <View style={{ marginTop: 12 }}>
          <TouchableOpacity style={styles.actionBtn} onPress={whatsappManager}>
            <Ionicons name="logo-whatsapp" size={22} color="#22C55E" />
            <Text style={styles.actionText}>WhatsApp</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={emailManager}>
            <Ionicons name="mail-outline" size={22} color="#F97316" />
            <Text style={styles.actionText}>Email</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={{ height: 60 }} />
    </ScrollView>
  );
};

export default Support;

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 20,
  },

  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
  },

  tabs: {
    flexDirection: "row",
    marginHorizontal: 24,
    backgroundColor: "#FFE4CC",
    borderRadius: 24,
    padding: 6,
  },

  tab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: "center",
  },

  activeTab: {
    backgroundColor: "#F97316",
  },

  tabText: {
    fontWeight: "700",
    color: "#92400E",
  },

  activeTabText: {
    color: "#FFFFFF",
  },

  noSupport: {
    marginTop: 40,
    textAlign: "center",
    color: "#6B7280",
    fontWeight: "600",
  },

  hero: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 24,
    marginTop: 24,
    borderRadius: 28,
    padding: 32,
    alignItems: "center",
    elevation: 12,
  },

  managerImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: "#FFEDD5",
    marginBottom: 16,
  },

  imageFallback: {
    backgroundColor: "#FED7AA",
    alignItems: "center",
    justifyContent: "center",
  },

  heroTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: "#111827",
  },

  heroSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    marginVertical: 8,
  },

  contactBtn: {
    flexDirection: "row",
    backgroundColor: "#F97316",
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 24,
    marginTop: 12,
    alignItems: "center",
  },

  contactBtnText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 16,
    marginLeft: 10,
  },

  actionBtn: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    marginHorizontal: 24,
    marginTop: 12,
    padding: 16,
    borderRadius: 20,
    alignItems: "center",
  },

  actionText: {
    marginLeft: 12,
    fontWeight: "700",
    color: "#111827",
  },
});
