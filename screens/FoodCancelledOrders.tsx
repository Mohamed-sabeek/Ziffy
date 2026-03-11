// screens/FoodCancelledOrders.tsx - Food Manager view (READ ONLY)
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
import { db } from "../firebaseConfig";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore";

/* ---------- helpers ---------- */
const formatRelativeTime = (ts: any) => {
  if (!ts?.toDate) return "—";

  const now = new Date();
  const time = ts.toDate();
  const diff = Math.floor((now.getTime() - time.getTime()) / 1000);

  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;

  return (
    time.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) +
    " • " +
    time.toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  );
};

/* ---------- types ---------- */
type OrderItem = {
  id: string;
  name: string;
  quantity: number;
};

type Order = {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  totalAmount: number;
  createdAt?: any;
  cancelledAt?: any;
  cancelledBy?: "customer" | "food_manager";
  cancelledByName?: string;
  items: OrderItem[];
};

/* ---------- screen ---------- */
export default function FoodCancelledOrders({
  navigation,
}: {
  navigation: any;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "customer" | "food_manager">(
    "all",
  );
  const filteredOrders =
    filter === "all" ? orders : orders.filter((o) => o.cancelledBy === filter);

  /* 🔴 listen only FOOD + CANCELLED orders */
  useEffect(() => {
    const q = query(
      collection(db, "orders"),
      where("status", "==", "cancelled"),
      where("orderType", "==", "food"),
      orderBy("createdAt", "desc"),
    );

    const unsub = onSnapshot(q, (snap) => {
      const list: Order[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          customerName: data.customerName || "Unknown",
          phone: data.phone || "",
          address: data.address || "Address not available",
          totalAmount: data.totalAmount || 0,
          createdAt: data.createdAt,
          cancelledAt: data.cancelledAt,
          cancelledBy: data.cancelledBy || "customer",
          cancelledByName: data.cancelledByName || "",
          items: (data.items || []).map((it: any) => ({
            id: it.id,
            name: it.name,
            quantity: it.quantityInUnit || it.quantity || 1,
          })),
        };
      });

      setOrders(list);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  /* ---------- render ---------- */
  const renderItem = ({ item }: { item: Order }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.customerName}>{item.customerName}</Text>
          <Text style={styles.phone}>📞 {item.phone}</Text>

          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={14} color="#DC2626" />
            <Text style={styles.address} numberOfLines={2}>
              {item.address}
            </Text>
          </View>
        </View>
        <View style={styles.statusBadge}>
          <Ionicons name="close-circle" size={14} color="#DC2626" />
          <Text style={styles.statusText}>Cancelled</Text>
        </View>
      </View>
      <Text style={[styles.meta, { marginTop: 6 }]}>
        Cancelled by:{" "}
        {item.cancelledBy === "food_manager"
          ? "Food Manager"
          : item.cancelledByName || item.customerName}
      </Text>

      <View style={styles.details}>
        <Text style={styles.meta}>
          Ordered: {formatRelativeTime(item.createdAt)}
        </Text>
        <Text style={styles.meta}>
          Cancelled: {formatRelativeTime(item.cancelledAt)}
        </Text>
      </View>

      <View style={styles.items}>
        <Text style={styles.itemsTitle}>Items</Text>
        {item.items.map((p) => (
          <Text key={p.id} style={styles.itemLine}>
            • {p.name} × {p.quantity}
          </Text>
        ))}
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Order Total</Text>
        <Text style={styles.totalValue}>₹{item.totalAmount}</Text>
      </View>
    </View>
  );

  /* ---------- states ---------- */
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#DC2626" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cancelled Food Orders</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, filter === "all" && styles.filterActive]}
          onPress={() => setFilter("all")}
        >
          <Text style={styles.filterText}>All</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterChip,
            filter === "customer" && styles.filterActive,
          ]}
          onPress={() => setFilter("customer")}
        >
          <Text style={styles.filterText}>Customer</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterChip,
            filter === "food_manager" && styles.filterActive,
          ]}
          onPress={() => setFilter("food_manager")}
        >
          <Text style={styles.filterText}>Manager</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="restaurant-outline" size={60} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No cancelled food orders</Text>
            <Text style={styles.emptySub}>
              Cancelled food orders will appear here
            </Text>
          </View>
        }
        contentContainerStyle={
          filteredOrders.length === 0 ? { flex: 1 } : { paddingBottom: 40 }
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  card: {
    backgroundColor: "#FFF5F5",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#FCA5A5",
    shadowColor: "#92400E",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  customerName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
  },
  phone: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 2,
  },
  addressRow: {
    flexDirection: "row",
    marginTop: 4,
    alignItems: "flex-start",
  },
  address: {
    marginLeft: 6,
    fontSize: 14,
    color: "#374151",
    flex: 1,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  statusText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: "700",
    color: "#DC2626",
  },
  details: {
    marginTop: 8,
  },
  meta: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  items: {
    marginTop: 10,
  },
  itemsTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  itemLine: {
    fontSize: 13,
    color: "#4B5563",
  },
  totalRow: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalLabel: {
    fontSize: 14,
    color: "#6B7280",
  },
  totalValue: {
    fontSize: 16,
    fontWeight: "800",
    color: "#B91C1C",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 16,
    color: "#111827",
  },
  emptySub: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 4,
    textAlign: "center",
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#FED7AA",
    backgroundColor: "#FFFFFF",
    marginRight: 8,
  },
  filterActive: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },
  filterText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
  },
});
