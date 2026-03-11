// screens/FoodManagerDashboard.tsx
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Animated,
  ScrollView,
  Dimensions,
  RefreshControl,
  SafeAreaView,
  Alert,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebaseConfig";
import { signOut } from "firebase/auth";
import {
  collection,
  getDocs,
  onSnapshot,
  doc,
  query,
  where,
} from "firebase/firestore";
import { Audio } from "expo-av";
import { useActiveCart } from "../contexts/ActiveCartContext"; // ✅ ADDED

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SIDEBAR_WIDTH = SCREEN_WIDTH * 0.82;

type FoodStats = {
  foodProducts: number;
  foodOrders: number;
  pendingOrders: number;
  totalRevenue: number;
};

type DeliveryPerformance = {
  id: string;
  name: string;
  todayDelivered: number;
};

export default function FoodManagerDashboard({
  navigation,
}: {
  navigation: any;
}) {
  const [stats, setStats] = useState<FoodStats>({
    foodProducts: 0,
    foodOrders: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  });

  const [deliveryPerf, setDeliveryPerf] = useState<DeliveryPerformance[]>([]);
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [managerPhoto, setManagerPhoto] = useState<string | null>(null);
  const [managerName, setManagerName] = useState("Food Manager");

  const sidebarAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const soundRef = useRef<Audio.Sound | null>(null);
  const [soundLoaded, setSoundLoaded] = useState(false);

  const { setActiveCartType } = useActiveCart(); // ✅ ADDED

  // ✅ Tell app this is FOOD flow
  useEffect(() => {
    setActiveCartType("food");
  }, [setActiveCartType]);

  // 🔹 Sidebar items (FOOD ONLY)
  const sidebarItems = [
    {
      id: "products",
      icon: "restaurant-outline",
      label: "Manage Food Items",
      screen: "FoodManageProducts",
    },
    {
      id: "orders",
      icon: "receipt-outline",
      label: "Food Orders",
      screen: "FoodOrderManagement",
    },
    {
      id: "analytics",
      icon: "bar-chart-outline",
      label: "Analytics",
      screen: "FoodManagerAnalytics",
    },
    {
      id: "banners",
      icon: "images-outline",
      label: "Food Banners",
      screen: "FoodBannerManager",
    },
    {
      id: "delivery",
      icon: "bicycle-outline",
      label: "Delivery Partners",
      screen: "FoodDeliveryBoyList",
    },
    {
      id: "profile",
      icon: "person-outline",
      label: "Profile",
      screen: "FoodManagerProfile",
    },
  ];

  // 🔥 FOOD STATS - FIXED: Manager-specific filtering
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    // FIXED: Only count this manager's food products
    const foodProductsQuery = query(
      collection(db, "food_products"),
      where("createdBy", "==", user.uid)
    );

    const prodUnsub = onSnapshot(foodProductsQuery, (snap) => {
      setStats((prev) => ({ ...prev, foodProducts: snap.size }));
    });

    // FIXED: Only count this manager's food orders
    const ordersQuery = query(
      collection(db, "orders"),
      where("orderType", "==", "food"),
      where("managerId", "==", user.uid)
    );

    const ordersUnsub = onSnapshot(ordersQuery, (snap) => {
      let totalOrders = 0;
      let pending = 0;
      let revenue = 0;

      snap.docs.forEach((d) => {
        const data = d.data() as any;
        totalOrders++;

        if (data.status === "delivered") {
          revenue += Number(data.totalAmount || 0);
        }

        if (
          data.status === "pending" ||
          data.status === "preparing" ||
          data.status === "on_the_way"
        ) {
          pending++;
        }
      });

      setStats((prev) => ({
        ...prev,
        foodOrders: totalOrders,
        pendingOrders: pending,
        totalRevenue: revenue,
      }));
    });

    return () => {
      prodUnsub();
      ordersUnsub();
    };
  }, []);

  // 🔔 FOOD MANAGER NOTIFICATIONS
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const qNotif = query(
      collection(db, "foodManagerNotifications"),
      where("recipientId", "==", user.uid),
      where("orderType", "==", "food"),
      where("read", "==", false),
      where("deleted", "==", false)
    );

    return onSnapshot(qNotif, (snap) => setUnreadCount(snap.size));
  }, []);

  // 👤 FOOD MANAGER PROFILE
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    return onSnapshot(doc(db, "users", user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        setManagerName(data.name || "Food Manager");
        setManagerPhoto(data.photoUrl || null);
      }
    });
  }, []);

  // 🔊 NEW FOOD ORDER SOUND
  useEffect(() => {
    let isMounted = true;

    const loadSound = async () => {
      try {
        const { sound } = await Audio.Sound.createAsync(
          require("../assets/new-order.mp3")
        );
        if (isMounted) {
          soundRef.current = sound;
          setSoundLoaded(true);
        }
      } catch {}
    };

    loadSound();

    return () => {
      isMounted = false;
      if (soundRef.current) {
        soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, []);

  // FIXED: Order sound listener - Manager-specific filtering
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    let first = true;
    const ordersQuery = query(
      collection(db, "orders"),
      where("orderType", "==", "food"),
      where("managerId", "==", user.uid)
    );

    return onSnapshot(ordersQuery, (snap) => {
      if (first) {
        first = false;
        return;
      }
      snap.docChanges().forEach((c) => {
        if (
          c.type === "added" &&
          c.doc.data().status === "pending" &&
          soundLoaded
        ) {
          soundRef.current?.replayAsync();
        }
      });
    });
  }, [soundLoaded]);

  const toggleSidebar = () => {
    const toValue = sidebarVisible ? -SIDEBAR_WIDTH : 0;
    setSidebarVisible(!sidebarVisible);
    Animated.timing(sidebarAnim, {
      toValue,
      duration: 260,
      useNativeDriver: true,
    }).start();
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Logout from Food Manager?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: () => signOut(auth) },
    ]);
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Overlay */}
      {sidebarVisible && (
        <Animated.View
          style={[
            styles.sidebarOverlay,
            {
              opacity: sidebarAnim.interpolate({
                inputRange: [-SIDEBAR_WIDTH, 0],
                outputRange: [0, 1],
              }),
            },
          ]}
          pointerEvents="auto"
        >
          <TouchableOpacity
            style={styles.overlayTouchable}
            onPress={toggleSidebar}
          />
        </Animated.View>
      )}

      {/* Sidebar */}
      <Animated.View
        style={[styles.sidebar, { transform: [{ translateX: sidebarAnim }] }]}
      >
        <View style={styles.sidebarHeader}>
          <TouchableOpacity style={styles.closeButton} onPress={toggleSidebar}>
            <Ionicons name="close-outline" size={26} color="#111827" />
          </TouchableOpacity>

          <View style={styles.userInfo}>
            <View style={styles.avatarWrapper}>
              {managerPhoto ? (
                <Image
                  source={{ uri: managerPhoto }}
                  style={styles.sidebarAvatar}
                />
              ) : (
                <View style={styles.avatar}>
                  <Ionicons name="restaurant-outline" size={30} color="#FFF" />
                </View>
              )}
            </View>
            <Text style={styles.userName}>{managerName}</Text>
            <Text style={styles.userEmail}>{auth.currentUser?.email}</Text>
          </View>
        </View>

        <FlatList
          data={sidebarItems}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.sidebarListContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.sidebarItem}
              onPress={() => {
                navigation.navigate(item.screen);
                toggleSidebar();
              }}
            >
              <Ionicons name={item.icon as any} size={22} color="#92400E" />
              <Text style={styles.sidebarLabel}>{item.label}</Text>

              {item.id === "orders" && stats.pendingOrders > 0 && (
                <View style={styles.orderBadge}>
                  <Text style={styles.orderBadgeText}>
                    {stats.pendingOrders > 9 ? "9+" : stats.pendingOrders}
                  </Text>
                </View>
              )}

              <Ionicons name="chevron-forward" size={18} color="#FED7AA" />
            </TouchableOpacity>
          )}
        />

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color="#EF4444" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* MAIN */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        scrollEnabled={!sidebarVisible}
      >
        <View style={styles.headerContainer}>
          <TouchableOpacity style={styles.menuBtn} onPress={toggleSidebar}>
            <Ionicons name="menu-outline" size={24} color="#111827" />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Food Manager Dashboard</Text>
            <Text style={styles.headerSubtitle}>Manage food operations</Text>
          </View>

          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => navigation.navigate("FoodNotifications")}
          >
            <Ionicons name="notifications-outline" size={22} color="#92400E" />

            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* STATS */}
        <View style={styles.statsGrid}>
          <StatCard
            label="Food Items"
            value={stats.foodProducts.toString()}
            icon="restaurant-outline"
          />
          <StatCard
            label="Orders"
            value={stats.foodOrders.toString()}
            icon="receipt-outline"
          />
        </View>
        <View style={styles.statsGrid}>
          <StatCard
            label="Pending"
            value={stats.pendingOrders.toString()}
            icon="time-outline"
          />
          <StatCard
            label="Revenue"
            value={`₹${stats.totalRevenue}`}
            icon="cash-outline"
          />
        </View>

        {/* QUICK ACTIONS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionRow}>
            <ActionButton
              icon="restaurant-outline"
              label="Food Items"
              onPress={() => navigation.navigate("FoodManageProducts")}
            />
            <ActionButton
              icon="receipt-outline"
              label="Food Orders"
              badge={stats.pendingOrders}
              onPress={() => navigation.navigate("FoodOrderManagement")}
            />
            <ActionButton
              icon="bar-chart-outline"
              label="Analytics"
              onPress={() => navigation.navigate("FoodManagerAnalytics")}
            />
            <ActionButton
              icon="close-circle-outline"
              label="Cancelled"
              onPress={() => navigation.navigate("FoodCancelledOrders")}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* 🔹 Reusable components */
const StatCard = ({ label, value, icon }: any) => (
  <View style={styles.statCard}>
    <Ionicons name={icon} size={22} color="#F97316" />
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const ActionButton = ({ icon, label, onPress, badge }: any) => (
  <TouchableOpacity style={styles.actionBtn} onPress={onPress}>
    <View style={styles.actionIcon}>
      <Ionicons name={icon} size={24} color="#FFF" />

      {badge > 0 && (
        <View style={styles.actionBadge}>
          <Text style={styles.actionBadgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      )}
    </View>

    <Text style={styles.actionLabel}>{label}</Text>
  </TouchableOpacity>
);

/* 🔹 Styles reused */
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },

  scrollContent: {
    paddingBottom: 120,
  },

  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },

  headerSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },

  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
  },

  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },

  badgeText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "800",
  },

  orderBadge: {
    backgroundColor: "#EF4444",
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    marginRight: 6,
  },

  orderBadgeText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "800",
  },

  actionBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: "#EF4444",
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },

  actionBadgeText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "800",
  },

  statsGrid: {
    flexDirection: "row",
    paddingHorizontal: 16,
  },

  statCard: {
    flex: 1,
    backgroundColor: "#FFF",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    margin: 4,
  },

  statValue: {
    fontSize: 20,
    fontWeight: "900",
    color: "#111827",
  },

  statLabel: {
    fontSize: 12,
    color: "#6B7280",
  },

  section: {
    marginHorizontal: 16,
    marginTop: 16,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },

  actionRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    marginTop: 10,
  },

  actionBtn: {
    alignItems: "center",
  },

  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
  },

  actionLabel: {
    fontSize: 11,
    fontWeight: "700",
    marginTop: 4,
  },

  sidebar: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    width: SIDEBAR_WIDTH,
    maxWidth: 280,
    backgroundColor: "#FFF",
    zIndex: 1000,
    elevation: 20,
  },

  sidebarOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
    zIndex: 999,
  },

  overlayTouchable: {
    flex: 1,
  },

  sidebarHeader: {
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
  },

  closeButton: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 1,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
  },

  userInfo: {
    alignItems: "center",
  },

  avatarWrapper: {
    marginBottom: 12,
  },

  sidebarAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },

  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
  },

  userName: {
    fontSize: 18,
    fontWeight: "900",
  },

  userEmail: {
    fontSize: 12,
    color: "#6B7280",
  },

  sidebarListContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexGrow: 1,
  },

  sidebarItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 8,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },

  sidebarLabel: {
    marginLeft: 12,
    fontWeight: "800",
    flex: 1,
  },

  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    margin: 16,
    borderRadius: 14,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },

  logoutText: {
    marginLeft: 8,
    fontWeight: "800",
    color: "#DC2626",
  },
});
