// screens/TrackList.tsx - FIXED: OTPLabel → otpLabel
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebaseConfig";
import { collection, getDocs, query, where } from "firebase/firestore";
import { CommonActions } from "@react-navigation/native";

type OrderStatus = "pending" | "preparing" | "on_the_way" | "delivered";

interface CartItem {
  id: string;
  name: string;
  unit: "kg" | "ltr" | "piece" | "pack";
  pricePerUnit: number;
  quantityInUnit: number;
}

interface Order {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  orderDate: string;
  items: CartItem[];
  otp?: string;
}

type Props = {
  navigation: any;
};

export default function TrackList({ navigation }: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchOrders() {
      const user = auth.currentUser;
      if (!user) {
        setOrders([]);
        setLoading(false);
        return;
      }
      setLoading(true);

      const ordersRef = collection(db, "orders");
      const q = query(ordersRef, where("userId", "==", user.uid));
      const snapshot = await getDocs(q);

      const fetched: Order[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as any;

        const items: CartItem[] = (data.items || []).map((it: any) => ({
          id: it.id,
          name: it.name,
          unit: (it.unit as CartItem["unit"]) ?? "kg",
          pricePerUnit: it.pricePerUnit ?? it.price ?? 0,
          quantityInUnit: it.quantityInUnit ?? it.quantity ?? 1,
        }));

        let displayDate = "Unknown";
        if (data.createdAt?.toDate) {
          const dt = data.createdAt.toDate();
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

        const normalizedStatus: OrderStatus =
          rawStatus === "todo"
            ? "pending"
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
          items,
          otp: data.otp || undefined,
        };
      });

      const active = fetched.filter(
        (o) =>
          o.status === "pending" ||
          o.status === "preparing" ||
          o.status === "on_the_way"
      );

      active.sort((a, b) =>
        a.orderDate < b.orderDate ? 1 : a.orderDate > b.orderDate ? -1 : 0
      );

      setOrders(active);
      setLoading(false);
    }

    fetchOrders();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Track Orders</Text>
        <View style={styles.headerRight}>
          <Ionicons name="location-outline" size={20} color="#F97316" />
        </View>
      </View>

      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="time-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No active orders</Text>
            <Text style={styles.emptySubtitle}>
              Your orders will appear here when they're being prepared or
              delivered
            </Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() =>
                navigation.dispatch(
                  CommonActions.reset({
                    index: 0,
                    routes: [{ name: "CustomerDrawer" }],
                  })
                )
              }
            >
              <Text style={styles.browseBtnText}>Browse Products</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.9}
            onPress={() =>
              navigation.navigate("OrderTracking", { orderId: item.id })
            }
          >
            <View
              style={[
                styles.statusBadge,
                item.status === "pending" && styles.statusPending,
                item.status === "preparing" && styles.statusPending,
                item.status === "on_the_way" && styles.statusOnTheWay,
              ]}
            >
              <Ionicons
                name={
                  item.status === "pending"
                    ? "time-outline"
                    : item.status === "preparing"
                    ? "restaurant-outline"
                    : "car-outline"
                }
                size={16}
                color="#FFFFFF"
              />
              <Text style={styles.statusBadgeText}>
                {item.status === "pending" && "Pending"}
                {item.status === "preparing" && "Preparing"}
                {item.status === "on_the_way" && "On the way"}
              </Text>
            </View>

            <View style={styles.cardContent}>
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.orderId}>
                    Order #{item.id.slice(0, 6).toUpperCase()}
                  </Text>
                  <Text style={styles.date}>{item.orderDate}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
              </View>

              {/* ✅ FIXED: OTPLabel → otpLabel */}
              {item.otp && (
                <View style={styles.otpContainer}>
                  <View style={styles.otpIcon}>
                    <Ionicons name="key-outline" size={16} color="#FFFFFF" />
                  </View>
                  <View style={styles.otpContent}>
                    <Text style={styles.otpLabel}>Delivery OTP</Text>
                    <Text style={styles.otpCode}>{item.otp}</Text>
                  </View>
                </View>
              )}

              <View style={styles.itemsPreview}>
                {item.items.slice(0, 2).map((p, idx) => (
                  <View key={idx} style={styles.itemPreview}>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={styles.itemQty}>
                      {p.quantityInUnit.toFixed(2)} {p.unit}
                    </Text>
                  </View>
                ))}
                {item.items.length > 2 && (
                  <Text style={styles.moreItems}>
                    +{item.items.length - 2} more items
                  </Text>
                )}
              </View>

              <View style={styles.cardBottom}>
                <View>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalAmount}>
                    ₹{item.totalAmount.toFixed(2)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.trackButton}
                  onPress={() =>
                    navigation.navigate("OrderTracking", { orderId: item.id })
                  }
                >
                  <Text style={styles.trackButtonText}>Track</Text>
                  <Ionicons name="play" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  center: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
    alignItems: "center",
  },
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
  listContent: {
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
  },
  statusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: "center",
    alignSelf: "flex-start",
  },
  statusPending: {
    backgroundColor: "#F97316",
  },
  statusOnTheWay: {
    backgroundColor: "#F97316",
  },
  statusBadgeText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 6,
  },
  cardContent: {
    padding: 20,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  orderId: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  date: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
  },
  // ✅ FIXED: Proper otpLabel style
  otpContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#D1FAE5",
  },
  otpIcon: {
    backgroundColor: "#10B981",
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  otpContent: {
    flex: 1,
  },
  otpLabel: {
    // ✅ FIXED: lowercase 'otpLabel'
    fontSize: 13,
    color: "#047857",
    fontWeight: "600",
    marginBottom: 2,
  },
  otpCode: {
    fontSize: 24,
    fontWeight: "800",
    color: "#065F46",
    letterSpacing: 4,
  },
  itemsPreview: {
    marginBottom: 20,
  },
  itemPreview: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  itemName: {
    flex: 1,
    fontSize: 15,
    color: "#111827",
    fontWeight: "600",
  },
  itemQty: {
    fontSize: 14,
    color: "#F97316",
    fontWeight: "600",
  },
  moreItems: {
    fontSize: 13,
    color: "#9CA3AF",
    marginTop: 4,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 2,
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: "800",
    color: "#F97316",
  },
  trackButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F97316",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
  },
  trackButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingTop: 60,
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
    marginBottom: 24,
  },
  browseBtn: {
    backgroundColor: "#F97316",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
  },
  browseBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
