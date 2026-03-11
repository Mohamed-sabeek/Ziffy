// screens/Orders.tsx - ✅ LIVE STATUS NOTIFICATIONS + FULL ADDRESS!
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useRoute } from "@react-navigation/native";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  doc,
  updateDoc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  addDoc,
} from "firebase/firestore";
import { db, auth } from "../firebaseConfig";
import { Ionicons } from "@expo/vector-icons";

interface CartItem {
  id: string;
  name: string;
  unit: "kg" | "ltr" | "piece" | "pack";
  pricePerUnit: number;
  quantityInUnit: number;
}

interface Order {
  id: string;
  status: "pending" | "preparing" | "on_the_way" | "delivered" | "cancelled";
  totalAmount: number;
  orderDate: string;
  createdAt: Date;
  items: CartItem[];
  otp: string;
  customerName: string;
  phone: string;
  address: string;
}

type FilterKey = "current" | "delivered" | "cancelled";

function getStatusLabel(status: string) {
  switch (status) {
    case "pending":
      return "Pending";
    case "preparing":
      return "Preparing";
    case "on_the_way":
      return "On the way";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

function getStatusColor(status: string) {
  switch (status) {
    case "pending":
      return "#F97316";
    case "preparing":
      return "#F97316";
    case "on_the_way":
      return "#F97316";
    case "delivered":
      return "#22C55E";
    case "cancelled":
      return "#EF4444";
    default:
      return "#F97316";
  }
}

export default function Orders({ navigation }: { navigation: any }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("current");
  const route = useRoute() as any;

  // Handle forceTab from navigation params
  useEffect(() => {
    if (route.params?.forceTab) {
      setFilter(route.params.forceTab);
    }
  }, [route.params]);

  // ✅ LIVE REAL-TIME UPDATES with onSnapshot
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }

    const ordersRef = collection(db, "orders");
    const q = query(
      ordersRef,
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedOrders: Order[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as any;

        const items: CartItem[] = (data.items || []).map((it: any) => ({
          id: it.id,
          name: it.name,
          unit: (it.unit as CartItem["unit"]) ?? "kg",
          pricePerUnit: it.pricePerUnit ?? it.price ?? 0,
          quantityInUnit: it.quantityInUnit ?? it.quantity ?? 1,
        }));

        let displayDate = "Unknown";
        let createdAtDate = new Date(0);

        if (data.createdAt?.toDate) {
          const dt = data.createdAt.toDate();
          createdAtDate = dt;
          displayDate =
            dt.toLocaleDateString("en-IN") +
            " " +
            dt.toLocaleTimeString("en-IN", {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            });
        }

        const rawStatus = (data.status || "pending").toLowerCase();

        const normalizedStatus: Order["status"] =
          rawStatus === "todo"
            ? "pending"
            : rawStatus === "confirmed"
            ? "preparing"
            : rawStatus === "preparing"
            ? "preparing"
            : rawStatus === "in_progress"
            ? "on_the_way"
            : rawStatus === "on the way"
            ? "on_the_way"
            : rawStatus;

        return {
          id: docSnap.id,
          status: normalizedStatus,
          totalAmount: data.totalAmount || 0,
          orderDate: displayDate,
          createdAt: createdAtDate,
          items,
          otp: data.otp || "",
          customerName: data.customerName || "",
          phone: data.phone || "",
          address: data.address || "",
        };
      });

      fetchedOrders.sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );

      setOrders(fetchedOrders);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const filteredOrders = orders.filter((o) => {
    if (filter === "current") {
      return (
        o.status === "pending" ||
        o.status === "preparing" || // ✅ ADD
        o.status === "on_the_way"
      );
    }
    if (filter === "delivered") return o.status === "delivered";
    if (filter === "cancelled") return o.status === "cancelled";
    return true;
  });

  const handleCancelOrder = async (order: Order) => {
    if (order.status !== "pending") {
      Alert.alert("Cannot cancel", "This order is already being processed.");
      return;
    }

    Alert.alert("Cancel order", "Are you sure you want to cancel this order?", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, cancel",
        style: "destructive",
        onPress: async () => {
          try {
            const user = auth.currentUser;
            if (!user) return;
            // ✅ Fetch customer name from profile (CORRECT PLACE)
            const userSnap = await getDoc(doc(db, "users", user.uid));
            const profileName =
              userSnap.exists() && userSnap.data().name
                ? userSnap.data().name
                : "Customer";

            // 🔔 Create Firestore notification
            await addDoc(
              collection(db, `users/${user.uid}/userNotifications`),
              {
                title: "Order cancelled ❌",
                message: "Your order has been cancelled successfully.",
                type: "order",
                read: false,
                createdAt: serverTimestamp(),
                orderId: order.id,
              }
            )

            // ✅ Update order status (keep order, don't delete)
            await updateDoc(doc(db, "orders", order.id), {
              status: "cancelled",
              cancelledAt: serverTimestamp(),
              cancelledBy: "customer",
              cancelledByName: profileName,
            });

            // Get order data to find shopId/managerId
            const orderDoc = await getDoc(doc(db, "orders", order.id));
            const orderData = orderDoc.data();
            const orderType = orderData?.orderType; // 'food' | 'grocery'
            const managerId = orderData?.managerId; // ✅ ALWAYS correct

            if (!orderType || !managerId) return;

            const managerCollection =
              orderType === "food"
                ? "foodManagerNotifications"
                : "managerNotifications";

            await addDoc(collection(db, managerCollection), {
              recipientId: managerId,
              orderType,
              type: "order",
              title:
                orderType === "food"
                  ? "Food Order Cancelled ❌"
                  : "Grocery Order Cancelled ❌",
              message: `Order cancelled by ${profileName}`,
              orderId: order.id,
              targetTab: "cancelled",
              read: false,
              deleted: false,
              createdAt: serverTimestamp(),
            });

            Alert.alert(
              "Order cancelled",
              "Your order has been cancelled successfully."
            );
          } catch (e: any) {
            Alert.alert("Error", e.message);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* header same style as Track Orders */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Orders</Text>
        <View style={styles.headerRight}>
          <Ionicons name="receipt-outline" size={20} color="#F97316" />
        </View>
      </View>

      {/* small info card below header */}
      <View style={styles.headerCard}>
        <View>
          <Text style={styles.title}>My Orders</Text>
          <Text style={styles.subtitle}>See your current and past orders</Text>
        </View>
      </View>

      {/* filters */}
      <View style={styles.filterRow}>
        <FilterChip
          label="Current orders"
          active={filter === "current"}
          onPress={() => setFilter("current")}
        />
        <FilterChip
          label="Delivered"
          active={filter === "delivered"}
          onPress={() => setFilter("delivered")}
        />
        <FilterChip
          label="Cancelled"
          active={filter === "cancelled"}
          onPress={() => setFilter("cancelled")}
        />
      </View>

      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="bag-outline" size={60} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No orders yet</Text>
            <Text style={styles.emptySubtitle}>
              Place your first order and it will appear here for easy tracking.
            </Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() =>
                navigation.navigate("HomeTabs", { screen: "Home" })
              }
            >
              <Text style={styles.browseBtnText}>Browse Products</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const color = getStatusColor(item.status);
          return (
            <TouchableOpacity
              style={styles.orderCard}
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate("HomeTabs", {
                  screen: "Home",
                  params: {
                    screen: "OrderTracking",
                    params: { orderId: item.id },
                  },
                })
              }
            >
              {/* top row */}
              <View style={styles.orderTopRow}>
                <View>
                  <Text style={styles.orderId}>
                    Order #{item.id.slice(0, 6).toUpperCase()}
                  </Text>
                  <Text style={styles.dateText}>{item.orderDate}</Text>
                </View>
                <View
                  style={[styles.statusPill, { backgroundColor: color + "1A" }]}
                >
                  <View
                    style={[styles.statusDot, { backgroundColor: color }]}
                  />
                  <Text style={[styles.statusPillText, { color }]}>
                    {getStatusLabel(item.status)}
                  </Text>
                </View>
              </View>

              {/* ✅ NEW: Customer & Full Address Section */}
              <View style={styles.customerSection}>
                <View style={styles.customerInfo}>
                  <Ionicons name="person-outline" size={16} color="#6B7280" />
                  <Text style={styles.customerName}>{item.customerName}</Text>
                </View>
                <View style={styles.addressContainer}>
                  <Ionicons name="location-outline" size={16} color="#F97316" />
                  <Text style={styles.addressText} numberOfLines={2}>
                    {item.address || "Address not available"}
                  </Text>
                </View>
              </View>

              {/* middle: items */}
              <View style={styles.itemsRow}>
                {item.items.slice(0, 2).map((p, idx) => (
                  <Text key={idx} style={styles.productLine} numberOfLines={1}>
                    {p.name}{" "}
                    <Text style={styles.productQty}>
                      x{" "}
                      {Number.isInteger(p.quantityInUnit)
                        ? p.quantityInUnit
                        : p.quantityInUnit.toFixed(2)}{" "}
                      {p.unit.replace(/[0-9.]/g, "").trim()}
                    </Text>
                  </Text>
                ))}
                {item.items.length > 2 && (
                  <Text style={styles.moreText}>
                    +{item.items.length - 2} more items
                  </Text>
                )}
              </View>

              {/* bottom row */}
              <View style={styles.footerRow}>
                {/* LEFT */}
                <View style={styles.footerLeft}>
                  <Text style={styles.totalText}>
                    Total{" "}
                    <Text style={styles.totalAmount}>
                      ₹{item.totalAmount.toFixed(2)}
                    </Text>
                  </Text>
                </View>

                {/* RIGHT */}
                <View style={styles.footerRight}>
                  {item.status !== "cancelled" && (
                    <TouchableOpacity
                      style={styles.trackChip}
                      onPress={() =>
                        navigation.navigate("HomeTabs", {
                          screen: "Home",
                          params: {
                            screen: "OrderTracking",
                            params: { orderId: item.id },
                          },
                        })
                      }
                    >
                      <Text style={styles.trackChipText}>Track</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={14}
                        color="#F97316"
                        style={{ marginLeft: 4 }}
                      />
                    </TouchableOpacity>
                  )}

                  {filter === "current" && item.status === "pending" && (
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => handleCancelOrder(item)}
                    >
                      <Text style={styles.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                  )}

                  {item.otp && item.status !== "cancelled" && (
                    <View style={styles.otpPill}>
                      <Ionicons name="key-outline" size={14} color="#111827" />
                      <Text style={styles.otpTextLabel}> OTP:</Text>
                      <Text style={styles.otpValue}>{item.otp}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

type FilterChipProps = {
  label: string;
  active: boolean;
  onPress: () => void;
};

function FilterChip({ label, active, onPress }: FilterChipProps) {
  return (
    <TouchableOpacity
      style={[styles.filterChip, active && styles.filterChipActive]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <Text style={[styles.filterText, active && styles.filterTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
    alignItems: "center",
  },

  /* header like Track Orders */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backBtn: {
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
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  headerRight: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
  },

  headerCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: { fontSize: 16, fontWeight: "600", color: "#111827" },
  subtitle: { fontSize: 12, color: "#6B7280", marginTop: 2 },

  filterRow: {
    flexDirection: "row",
    marginVertical: 8,
    paddingHorizontal: 20,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#FED7AA",
    backgroundColor: "#FFFFFF",
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  filterText: { fontSize: 13, color: "#6B7280", fontWeight: "500" },
  filterTextActive: { color: "#FFFFFF" },

  listContent: {
    paddingTop: 4,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  emptyContainer: {
    marginTop: 60,
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 20,
  },
  browseBtn: {
    backgroundColor: "#F97316",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 16,
  },
  browseBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  orderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  orderTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  orderId: { fontSize: 15, fontWeight: "600", color: "#111827" },
  dateText: { fontSize: 13, color: "#6B7280", marginTop: 2 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusPillText: { fontSize: 13, fontWeight: "600" },

  // ✅ NEW: Customer & Address Styles
  customerSection: {
    marginBottom: 12,
    padding: 12,
    backgroundColor: "#FFF7ED",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  customerInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  customerName: {
    marginLeft: 8,
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
  addressContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  addressText: {
    marginLeft: 8,
    fontSize: 14,
    color: "#374151",
    flex: 1,
    lineHeight: 20,
  },

  itemsRow: { marginBottom: 12 },
  productLine: { fontSize: 14, color: "#111827", marginBottom: 2 },
  productQty: { color: "#F97316", fontSize: 13, fontWeight: "600" },
  moreText: { marginTop: 4, fontSize: 13, color: "#6B7280" },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  footerLeft: {
    flex: 1,
  },
  footerRight: {
    flexDirection: "row",
    flexWrap: "wrap", // ✅ allows buttons to move to next line
    justifyContent: "flex-end",
    gap: 8,
    maxWidth: "65%", // ✅ prevents overflow on small phones
  },

  totalText: { fontSize: 14, color: "#4B5563" },
  totalAmount: { fontWeight: "700", color: "#F97316", fontSize: 16 },
  trackChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#F97316",
    backgroundColor: "#FFEDD5",
  },
  trackChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#92400E",
  },
  otpPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#FFEDD5",
    marginLeft: 8,
  },
  otpTextLabel: {
    fontSize: 12,
    color: "#92400E",
    marginRight: 4,
  },
  otpValue: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111827",
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#EF4444",
    backgroundColor: "#FEF2F2",
    marginLeft: 8,
  },
  cancelText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "600",
  },
});
