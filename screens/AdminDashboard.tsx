import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { signOut } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebaseConfig";
/* ---------------- TYPES ---------------- */

type DomainStats = {
  groceryCustomers: number;
  foodCustomers: number;

  groceryManagers: number;
  foodManagers: number;

  groceryProducts: number;
  foodProducts: number;

  groceryOrders: number;
  foodOrders: number;
};

/* ---------------- COMPONENT ---------------- */

export default function AdminDashboard({ navigation }: { navigation: any }) {
  const [stats, setStats] = useState<DomainStats | null>(null);
  const [loading, setLoading] = useState(true);

  /* ---------------- LOGOUT ---------------- */

  const handleLogout = async () => {
    Alert.alert("Logout", "Do you want to logout from admin?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await signOut(auth);
          navigation.reset({
            index: 0,
            routes: [{ name: "Login" }],
          });
        },
      },
    ]);
  };

  /* ---------------- LOAD STATS ---------------- */

  const loadStats = async () => {
    const groceryCustomerSet = new Set<string>();
    const foodCustomerSet = new Set<string>();

    try {
      setLoading(true);

      let groceryCustomers = 0;
      let foodCustomers = 0;

      let groceryManagers = 0;
      let foodManagers = 0;

      let groceryProducts = 0;
      let foodProducts = 0;

      let groceryOrders = 0;
      let foodOrders = 0;

      /* -------- USERS (MANAGERS) -------- */
      const usersSnap = await getDocs(collection(db, "users"));
      usersSnap.forEach((doc) => {
        const role = (doc.data().role || "").toLowerCase();

        if (role === "manager") groceryManagers++;
        if (role === "food_manager") foodManagers++;
      });

      /* -------- PRODUCTS -------- */
      // PRODUCTS

      // Grocery products → products collection (type = grocery)
      const groceryProductsSnap = await getDocs(collection(db, "products"));
      groceryProductsSnap.forEach((doc) => {
        const type = (doc.data().type || "").toLowerCase();
        if (type === "grocery") {
          groceryProducts++;
        }
      });

      // Food products → food_products collection
      const foodProductsSnap = await getDocs(collection(db, "food_products"));
      foodProducts = foodProductsSnap.size;

      /* -------- ORDERS (DELIVERED ONLY) -------- */
      const ordersSnap = await getDocs(collection(db, "orders"));
      ordersSnap.forEach((doc) => {
        const { domain, userId, status } = doc.data();

        if (status !== "delivered") return;

        if (domain === "grocery") {
          groceryOrders++;
          if (userId) groceryCustomerSet.add(userId);
        }

        if (domain === "food") {
          foodOrders++;
          if (userId) foodCustomerSet.add(userId);
        }
      });

      groceryCustomers = groceryCustomerSet.size;
      foodCustomers = foodCustomerSet.size;

      setStats({
        groceryCustomers,
        foodCustomers,
        groceryManagers,
        foodManagers,
        groceryProducts,
        foodProducts,
        groceryOrders,
        foodOrders,
      });
    } catch (err) {
      Alert.alert("Error", "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  /* ---------------- UI ---------------- */

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 30 }}
    >
      <Text style={styles.title}>Admin Dashboard</Text>
      <Text style={styles.subtitle}>Grocery & Food Monitoring</Text>

      {loading || !stats ? (
        <ActivityIndicator size="large" color={COLORS.primary} />
      ) : (
        <>
          <Section title="Customers">
            <StatCard
              label="Grocery Customers"
              value={stats.groceryCustomers}
              icon="basket"
            />
            <StatCard
              label="Food Customers"
              value={stats.foodCustomers}
              icon="fast-food"
            />
          </Section>

          <Section title="Managers">
            <StatCard
              label="Grocery Managers"
              value={stats.groceryManagers}
              icon="storefront"
            />
            <StatCard
              label="Food Managers"
              value={stats.foodManagers}
              icon="restaurant"
            />
          </Section>

          <Section title="Products">
            <StatCard
              label="Grocery Products"
              value={stats.groceryProducts}
              icon="cube"
            />
            <StatCard
              label="Food Products"
              value={stats.foodProducts}
              icon="pizza"
            />
          </Section>

          <Section title="Orders">
            <StatCard
              label="Grocery Orders"
              value={stats.groceryOrders}
              icon="receipt"
            />
            <StatCard
              label="Food Orders"
              value={stats.foodOrders}
              icon="receipt-outline"
            />
          </Section>
        </>
      )}

      <TouchableOpacity
        style={styles.actionCard}
        onPress={() => navigation.navigate("GroceryAnalytics")}
      >
        <Ionicons name="analytics" size={24} color={COLORS.primary} />
        <Text style={styles.actionText}>Grocery Analytics</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.actionCard}
        onPress={() => navigation.navigate("FoodAnalytics")}
      >
        <Ionicons name="bar-chart" size={24} color={COLORS.primary} />
        <Text style={styles.actionText}>Food Analytics</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.actionCard}
        onPress={() => navigation.navigate("AdminUsers")}
      >
        <Ionicons name="people" size={24} color={COLORS.primary} />
        <Text style={styles.actionText}>User Management</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.actionCard}
        onPress={() => navigation.navigate("GroceryAnalytics")}
      >
        <Ionicons name="analytics" size={24} color={COLORS.primary} />
        <Text style={styles.actionText}>Grocery Analytics</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.actionCard}
        onPress={() => navigation.navigate("FoodAnalytics")}
      >
        <Ionicons name="bar-chart" size={24} color={COLORS.primary} />
        <Text style={styles.actionText}>Food Analytics</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutCard} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={22} color="#b91c1c" />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

/* ---------------- REUSABLE UI ---------------- */

const Section = ({ title, children }: any) => (
  <View style={{ marginBottom: 18 }}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.grid}>{children}</View>
  </View>
);

const StatCard = ({ label, value, icon }: any) => (
  <View style={styles.card}>
    <Ionicons name={icon} size={22} color={COLORS.primary} />
    <Text style={styles.value}>{value}</Text>
    <Text style={styles.label}>{label}</Text>
  </View>
);

/* ---------------- THEME ---------------- */

const COLORS = {
  primary: "#2563eb",
  bg: "#f4f6fb",
  card: "#ffffff",
  text: "#111827",
  muted: "#6b7280",
};

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    padding: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.primary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 8,
  },
  grid: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  card: {
    width: "48%",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    elevation: 3,
  },
  value: {
    fontSize: 20,
    fontWeight: "800",
    marginTop: 6,
    color: COLORS.text,
  },
  label: {
    fontSize: 12,
    color: COLORS.muted,
  },
  actionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginTop: 12,
    elevation: 4,
  },
  actionText: {
    marginLeft: 10,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  logoutCard: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fee2e2",
    borderRadius: 18,
    padding: 16,
    marginTop: 20,
  },
  logoutText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: "700",
    color: "#b91c1c",
  },
});
