// screens/FoodDeliveryHome.tsx - ✅ CLEANED: No Live Tracking
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
} from "react-native";
import { auth, db } from "../firebaseConfig";
import { signOut } from "firebase/auth";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../contexts/AuthContext";

type DeliveryStats = {
  inProgress: number;
  deliveredToday: number;
  deliveredThisMonth: number;
  totalDelivered: number;
};

export default function FoodDeliveryHome({ navigation }: { navigation: any }) {
  const [name, setName] = useState<string>("Delivery Partner");
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState<DeliveryStats | null>(null);
  const [hasPending, setHasPending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Extracted load function
  const loadAll = async () => {
    try {
      setStatsLoading(true);

      const currentUser = auth.currentUser;
      if (!currentUser) {
        setLoading(false);
        setStatsLoading(false);
        return;
      }
      const uid = currentUser.uid;

      // Load profile name
      try {
        const userDoc = await getDoc(doc(db, "users", uid));
        if (userDoc.exists()) {
          const data = userDoc.data() as any;
          if (data.name) {
            setName(data.name);
          }
        }
      } catch {}

      // Load order stats
      const ordersRef = collection(db, "orders");
      const qOrders = query(
        ordersRef,
        where("deliveryId", "==", uid),
        where("orderType", "==", "food")
      );
      const snap = await getDocs(qOrders);

      let inProgress = 0;
      let deliveredToday = 0;
      let deliveredThisMonth = 0;
      let totalDelivered = 0;
      let activeOrders = 0;

      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth();

      snap.forEach((d) => {
        const data = d.data() as any;
        const status = data.status || "pending";

        if (status === "preparing" || status === "on_the_way") {
          inProgress += 1;
          activeOrders += 1;
        }

        if (status === "delivered") {
          totalDelivered += 1;

          if (data.createdAt?.toDate) {
            const dt: Date = data.createdAt.toDate();

            if (
              dt.getFullYear() === currentYear &&
              dt.getMonth() === currentMonth &&
              dt.getDate() === today.getDate()
            ) {
              deliveredToday += 1;
            }

            if (
              dt.getFullYear() === currentYear &&
              dt.getMonth() === currentMonth
            ) {
              deliveredThisMonth += 1;
            }
          }
        }
      });

      setHasPending(activeOrders > 0);
      setStats({
        inProgress,
        deliveredToday,
        deliveredThisMonth,
        totalDelivered,
      });
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setLoading(false);
      setStatsLoading(false);
    }
  };
  useEffect(() => {
    const unsubAuth = auth.onAuthStateChanged((user) => {
      if (!user) {
        setUnreadCount(0);
        setLoading(false);
        return;
      }

      // ✅ LOAD DATA AFTER LOGIN
      loadAll();

      const q = query(
        collection(db, `users/${user.uid}/foodDeliveryNotifications`),
        where("read", "==", false)
      );

      const unsubSnap = onSnapshot(q, (snap) => {
        setUnreadCount(snap.size);
      });

      return () => unsubSnap();
    });

    return () => unsubAuth();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadAll();
    } catch {
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout? You will need to login again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            try {
              await signOut(auth);
              navigation.getParent()?.reset({
                index: 0,
                routes: [{ name: "LoginScreen" }],
              });
            } catch (e: any) {
              Alert.alert("Logout Error", e.message);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#F97316"
          colors={["#F97316"]}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.welcomeInline}>
          Welcome back, <Text style={styles.nameInline}>{name}</Text>
        </Text>

        <TouchableOpacity
          style={styles.notificationBtn}
          onPress={() => navigation.navigate("FoodDeliveryNotifications")}
        >
          <Ionicons name="notifications-outline" size={24} color="#F97316" />
          {unreadCount > 0 && (
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationBadgeText}>
                {unreadCount > 9 ? "9+" : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsCard}>
        <Text style={styles.statsTitle}>Your Orders Today</Text>
        {statsLoading || !stats ? (
          <ActivityIndicator size="small" color="#F97316" />
        ) : (
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.inProgress}</Text>
              <Text style={styles.statLabel}>In Progress</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.deliveredToday}</Text>
              <Text style={styles.statLabel}>Today</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.deliveredThisMonth}</Text>
              <Text style={styles.statLabel}>This Month</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.totalDelivered}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
          </View>
        )}
      </View>

      {/* Action Cards */}
      <View style={styles.cardsContainer}>
        <TouchableOpacity
          style={[styles.card, hasPending && styles.cardActive]}
          onPress={() => navigation.navigate("FoodDeliveryOrderManagement")}
        >
          <View style={styles.cardIconContainer}>
            <Ionicons name="cube-outline" size={28} color="#F97316" />
            {hasPending && <View style={styles.badge} />}
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>View Orders</Text>
            <Text style={styles.cardSubtitle}>Check pending deliveries</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate("DeliveryProfile")}
        >
          <View style={styles.cardIconContainer}>
            <Ionicons name="person-outline" size={28} color="#92400E" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Profile</Text>
            <Text style={styles.cardSubtitle}>Update details & earnings</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.logoutCard]}
          onPress={handleLogout}
        >
          <View style={styles.cardIconContainer}>
            <Ionicons name="log-out-outline" size={28} color="#EF4444" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Logout</Text>
            <Text style={styles.cardSubtitle}>Sign out of account</Text>
          </View>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#FFF7ED",
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  center: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#6B7280",
    marginTop: 16,
  },
  header: {
    alignItems: "center",
    marginBottom: 32,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 32,
  },
  welcomeInline: {
    fontSize: 20,
    color: "#6B7280",
    fontWeight: "600",
  },
  nameInline: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 4,
  },
  notificationDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#EF4444",
  },

  statsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  statItem: {
    alignItems: "center",
    flexBasis: "48%",
    paddingVertical: 16,
  },
  statNumber: {
    fontSize: 32,
    fontWeight: "800",
    color: "#F97316",
  },
  statLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 4,
  },
  cardsContainer: {
    alignItems: "center",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    width: "100%",
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  cardActive: {
    borderWidth: 2,
    borderColor: "#F97316",
  },
  cardIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  badge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#10B981",
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#6B7280",
  },
  logoutCard: {
    backgroundColor: "#FEF2F2",
  },
  notificationBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
});
