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
  getDoc,
  query,
  where,
} from "firebase/firestore";
import { Audio } from "expo-av";
import { updateDoc } from "firebase/firestore";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SIDEBAR_WIDTH = SCREEN_WIDTH * 0.82;

type ManagerStats = {
  customers: number;
  delivery: number;
  products: number;
  orders: number;
  pendingOrders: number;
  totalRevenue: number;
};

type DeliveryPerformance = {
  id: string;
  name: string;
  todayDelivered: number;
};

export default function ManagerDashboard({ navigation }: { navigation: any }) {
  const [stats, setStats] = useState<ManagerStats>({
    customers: 0,
    delivery: 0,
    products: 0,
    orders: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  });
  const [deliveryPerf, setDeliveryPerf] = useState<DeliveryPerformance[]>([]);
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasPendingOrders, setHasPendingOrders] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [managerPhoto, setManagerPhoto] = useState<string | null>(null);
  const [managerName, setManagerName] = useState<string>("Manager");

  const soundRef = useRef<Audio.Sound | null>(null);
  const [soundLoaded, setSoundLoaded] = useState(false);
  const sidebarAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;

  // ✅ UPDATED: ManageProducts replaces ProductManagement
  const sidebarItems = [
    {
      id: "products",
      icon: "cube-outline",
      label: "Manage Products",
      screen: "ManageProducts",
    },
    {
      id: "banners",
      icon: "images-outline",
      label: "Manage Banners",
      screen: "ManageBanners",
    },
    {
      id: "orders",
      icon: "receipt-outline",
      label: "Manage Orders",
      screen: "OrderManagement",
      badge: stats.pendingOrders,
    },
    {
      id: "delivery",
      icon: "bicycle-outline",
      label: "Delivery Boys",
      screen: "DeliveryBoyList",
    },
    {
      id: "announcements",
      icon: "megaphone-outline",
      label: "Store Announcements",
      screen: "StoreAnnouncements",
    },
    {
      id: "analytics",
      icon: "bar-chart-outline",
      label: "Analytics",
      screen: "ManagerAnalytics",
    },
    {
      id: "profile",
      icon: "person-outline",
      label: "Profile",
      screen: "ManagerProfile",
    },
  ];

  // Stats realtime - FIXED: Manager-specific filtering
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    // FIXED: Count customers who ordered from this manager
    const ordersQuery = query(
      collection(db, "orders"),
      where("managerId", "==", user.uid),
      where("orderType", "==", "grocery")
    );

    const ordersUnsub = onSnapshot(ordersQuery, (snap) => {
      const uniqueCustomers = new Set();
      let totalOrders = 0;
      let pending = 0;
      let revenue = 0;
      let hasPending = false;

      snap.docs.forEach((d) => {
        const data = d.data() as any;
        uniqueCustomers.add(data.userId);
        totalOrders++;
        if (data.status === "delivered")
          revenue += Number(data.totalAmount) || 0;
        if (
          data.status === "pending" ||
          data.status === "confirmed" ||
          data.status === "preparing" ||
          data.status === "on_the_way"
        ) {
          pending++;
          hasPending = true;
        }
      });

      setStats((prev) => ({
        ...prev,
        customers: uniqueCustomers.size,
        orders: totalOrders,
        pendingOrders: pending,
        totalRevenue: revenue,
      }));
      setHasPendingOrders(hasPending);
    });

    // FIXED: Count only this manager's grocery products
    const productsQuery = query(
      collection(db, "products"),
      where("managerId", "==", user.uid),
      where("type", "==", "grocery")
    );

    const productsUnsub = onSnapshot(productsQuery, (snap) => {
      setStats((prev) => ({ ...prev, products: snap.size }));
    });

    // Count delivery boys
    const usersRef = collection(db, "users");
    const usersUnsub = onSnapshot(usersRef, (snap) => {
      let delivery = 0;
      snap.docs.forEach((d) => {
        const data = d.data() as any;
        const role = (data.role || "").toLowerCase();
        if (role === "delivery") delivery++;
      });
      setStats((prev) => ({ ...prev, delivery }));
    });

    return () => {
      ordersUnsub();
      productsUnsub();
      usersUnsub();
    };
  }, []);

  // Manager notifications listener - FIXED to only show grocery notifications
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const notifQuery = query(
      collection(db, "managerNotifications"),
      where("recipientId", "==", user.uid),
      where("orderType", "==", "grocery"),
      where("read", "==", false)
    );

    const unsub = onSnapshot(notifQuery, (snap) => {
      setUnreadCount(snap.size);
    });

    return () => unsub();
  }, []);

  // Manager profile listener
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const unsub = onSnapshot(doc(db, "users", user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        setManagerPhoto(data.photoUrl || null);
        setManagerName(data.name || "Manager");
      }
    });

    return () => unsub();
  }, []);

  // Delivery performance (today) - FIXED: Manager-specific filtering
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const usersRef = collection(db, "users");
    const deliveryMap = new Map<string, { name: string }>();

    getDocs(usersRef).then((snap) => {
      snap.docs.forEach((d) => {
        const data = d.data() as any;
        if ((data.role || "").toLowerCase() === "delivery") {
          deliveryMap.set(d.id, { name: data.name || "No name" });
        }
      });

      // FIXED: Only count deliveries for this manager's grocery orders
      const ordersQuery = query(
        collection(db, "orders"),
        where("managerId", "==", user.uid),
        where("orderType", "==", "grocery"),
        where("status", "==", "delivered")
      );

      getDocs(ordersQuery).then((ordersSnap) => {
        const perfCounter = new Map<string, number>();
        ordersSnap.docs.forEach((d) => {
          const data = d.data() as any;
          if (!data.deliveryId || !data.createdAt?.toDate()) return;
          const orderDate = data.createdAt.toDate();
          if (orderDate.getTime() >= today.getTime()) {
            const current = perfCounter.get(data.deliveryId) || 0;
            perfCounter.set(data.deliveryId, current + 1);
          }
        });

        const list: DeliveryPerformance[] = Array.from(deliveryMap.entries())
          .map(([id, info]) => ({
            id,
            name: info.name,
            todayDelivered: perfCounter.get(id) || 0,
          }))
          .sort((a, b) => b.todayDelivered - a.todayDelivered);

        setDeliveryPerf(list);
      });
    });
  }, []);

  // New order sound
  useEffect(() => {
    const loadSound = async () => {
      try {
        const { sound } = await Audio.Sound.createAsync(
          require("../assets/new-order.mp3")
        );
        soundRef.current = sound;
        setSoundLoaded(true);
      } catch {}
    };

    loadSound();

    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  // FIXED: Order sound listener - Manager-specific filtering
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    let isFirstSnapshot = true;
    const ordersQuery = query(
      collection(db, "orders"),
      where("managerId", "==", user.uid),
      where("orderType", "==", "grocery")
    );

    const unsubscribe = onSnapshot(ordersQuery, (snapshot) => {
      if (isFirstSnapshot) {
        isFirstSnapshot = false;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type === "added") {
          const data = change.doc.data() as any;

          if (
            data.status === "pending" &&
            data.createdAt?.toDate &&
            Date.now() - data.createdAt.toDate().getTime() < 5000 &&
            soundLoaded &&
            soundRef.current
          ) {
            soundRef.current.replayAsync();
          }
        }
      });
    });

    return () => unsubscribe();
  }, [soundLoaded]);

  const handleLogout = () => {
    Alert.alert(
      "Logout Confirmation",
      "Are you sure you want to logout from Manager Panel?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Yes, Logout",
          style: "destructive",
          onPress: async () => {
            try {
              await signOut(auth);
              // App.tsx auto-reroutes to Login on auth state change
            } catch (error: any) {
              Alert.alert("Logout Error", error.message);
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setRefreshing(false);
  };

  const toggleSidebar = () => {
    if (sidebarVisible) {
      Animated.timing(sidebarAnim, {
        toValue: -SIDEBAR_WIDTH,
        duration: 260,
        useNativeDriver: true,
      }).start(() => setSidebarVisible(false));
    } else {
      setSidebarVisible(true);
      Animated.timing(sidebarAnim, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }).start();
    }
  };

  const navigateToScreen = (screen: string) => {
    // ✅ TypeScript safe navigation
    (navigation as any).navigate(screen);
    toggleSidebar();
  };

  const handleNotificationsPress = async () => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const notifQuery = query(
        collection(db, "managerNotifications"),
        where("recipientId", "==", user.uid),
        where("orderType", "==", "grocery"),
        where("read", "==", false)
      );

      const snap = await getDocs(notifQuery);

      // ✅ Mark all as read
      await Promise.all(
        snap.docs.map((d) =>
          updateDoc(doc(db, "managerNotifications", d.id), {
            read: true,
          })
        )
      );

      // Navigate AFTER marking read
      (navigation as any).navigate("NotificationsManager");
    } catch {}
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Sidebar overlay */}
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
          pointerEvents={sidebarVisible ? "auto" : "none"}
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
          <TouchableOpacity style={styles.sidebarClose} onPress={toggleSidebar}>
            <Ionicons name="close-outline" size={24} color="#111827" />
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
                  <Ionicons name="business-outline" size={32} color="#FFFFFF" />
                </View>
              )}
            </View>
            <Text style={styles.userName}>{managerName}</Text>
            <Text style={styles.userEmail}>{auth.currentUser?.email}</Text>
          </View>
        </View>

        <FlatList
          data={sidebarItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.sidebarListContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.sidebarItem}
              onPress={() => navigateToScreen(item.screen)}
            >
              <Ionicons name={item.icon as any} size={22} color="#92400E" />

              <Text style={styles.sidebarLabel}>{item.label}</Text>

              {(item.badge ?? 0) > 0 && (
                <View style={styles.sidebarBadge}>
                  <Text style={styles.sidebarBadgeText}>
                    {(item.badge ?? 0) > 9 ? "9+" : item.badge}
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

      {/* Main content */}
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#F97316"]}
            />
          }
        >
          {/* Header */}
          <View style={styles.headerContainer}>
            <TouchableOpacity style={styles.menuBtn} onPress={toggleSidebar}>
              <Ionicons name="menu-outline" size={24} color="#111827" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Manager Dashboard</Text>
              <Text style={styles.headerSubtitle}>Welcome back!</Text>
            </View>
            <TouchableOpacity
              style={styles.notifBtn}
              onPress={handleNotificationsPress}
            >
              <Ionicons
                name="notifications-outline"
                size={22}
                color={unreadCount > 0 ? "#EF4444" : "#92400E"}
              />

              {unreadCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Stats - 2 per row for mobile */}
          <View style={styles.statsGrid}>
            <StatCard
              label="Customers"
              value={stats.customers.toString()}
              color="#3B82F6"
              icon="people-outline"
            />
            <StatCard
              label="Orders"
              value={stats.orders.toString()}
              color="#F97316"
              icon="receipt-outline"
            />
          </View>
          <View style={styles.statsGrid}>
            <StatCard
              label={hasPendingOrders ? "Pending Orders" : "Products"}
              value={
                hasPendingOrders
                  ? stats.pendingOrders.toString()
                  : stats.products.toString()
              }
              color={hasPendingOrders ? "#EF4444" : "#10B981"}
              icon={hasPendingOrders ? "time-outline" : "cube-outline"}
            />
            <StatCard
              label="Revenue"
              value={`₹${stats.totalRevenue.toLocaleString()}`}
              color="#8B5CF6"
              icon="cash-outline"
            />
          </View>

          {/* Delivery performance */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Today's Delivery Performance
            </Text>
            {deliveryPerf.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="bicycle-outline" size={48} color="#D1D5DB" />
                <Text style={styles.emptyTitle}>No delivery boys yet</Text>
              </View>
            ) : (
              <FlatList
                data={deliveryPerf.slice(0, 5)}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.perfList}
                renderItem={({ item }) => (
                  <View style={styles.perfCard}>
                    <Text style={styles.perfName}>{item.name}</Text>
                    <Text style={styles.perfValue}>{item.todayDelivered}</Text>
                    <Text style={styles.perfLabel}>Delivered Today</Text>
                  </View>
                )}
              />
            )}
          </View>

          {/* ✅ UPDATED Quick Actions - Manage Products */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionRow}>
              <ActionButton
                icon="cube-outline"
                label="Manage Products"
                onPress={() => (navigation as any).navigate("ManageProducts")} // ✅ NEW
              />
              <ActionButton
                icon="receipt-outline"
                label="Manage Orders"
                badge={stats.pendingOrders}
                onPress={() => (navigation as any).navigate("OrderManagement")}
              />
              <ActionButton
                icon="close-circle-outline"
                label="Cancelled Orders"
                onPress={() => (navigation as any).navigate("CancelledOrders")}
              />
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// Components (UNCHANGED)
const StatCard = ({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
}) => (
  <View style={styles.statCard}>
    <View style={[styles.statIcon, { backgroundColor: color + "20" }]}>
      <Ionicons name={icon} size={20} color={color} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const ActionButton = ({
  icon,
  label,
  onPress,
  badge = 0,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  badge?: number;
}) => (
  <TouchableOpacity style={styles.actionBtn} onPress={onPress}>
    <View style={styles.actionIcon}>
      <Ionicons name={icon} size={24} color="#FFFFFF" />
      {badge > 0 && (
        <View style={styles.actionBadge}>
          <Text style={styles.actionBadgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      )}
    </View>
    <Text style={styles.actionLabel}>{label}</Text>
  </TouchableOpacity>
);

// Styles (UNCHANGED - same as before)
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  scrollContent: {
    paddingBottom: 120,
  },
  // Header
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    shadowColor: "#92400E",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  notifBadge: {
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

  notifBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  // Stats grid
  statsGrid: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginTop: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    paddingVertical: 16,
    borderRadius: 16,
    marginHorizontal: 4,
    marginBottom: 8,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "900",
    color: "#111827",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
  },
  // Sections
  section: {
    marginHorizontal: 16,
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    padding: 28,
    borderRadius: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 8,
  },
  perfList: {
    paddingRight: 16,
  },
  perfCard: {
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 16,
    marginRight: 12,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
    minWidth: 130,
  },
  perfName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  perfValue: {
    fontSize: 26,
    fontWeight: "900",
    color: "#F97316",
  },
  perfLabel: {
    fontSize: 11,
    color: "#6B7280",
  },
  // Quick actions
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    marginTop: 8,
  },
  actionBtn: {
    alignItems: "center",
    width: 90,
  },
  actionIcon: {
    position: "relative",
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    shadowColor: "#92400E",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 10,
  },
  actionBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
  },
  actionBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  // Sidebar
  sidebarOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  overlayTouchable: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.6)",
  },
  sidebar: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    width: SIDEBAR_WIDTH,
    maxWidth: 280,
    backgroundColor: "#FFFFFF",
    zIndex: 1001,
    shadowColor: "#92400E",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 12,
  },
  sidebarHeader: {
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
  },
  sidebarClose: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  userInfo: {
    alignItems: "center",
    marginTop: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  avatarWrapper: {
    marginBottom: 10,
  },
  sidebarAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "#F97316",
  },
  userName: {
    fontSize: 18,
    fontWeight: "900",
    color: "#111827",
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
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
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    color: "#111827",
    marginLeft: 12,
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
    fontSize: 14,
    fontWeight: "800",
    color: "#DC2626",
    marginLeft: 12,
  },
  sidebarBadge: {
    backgroundColor: "#EF4444",
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    marginRight: 6,
  },

  sidebarBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
});
