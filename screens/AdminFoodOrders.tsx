// screens/FoodOrderManagement.tsx - Sashan themed + back button
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ScrollView,
  Dimensions,
  LayoutAnimation,
  Platform,
  UIManager,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { db } from "../firebaseConfig";
import { collection, getDocs, orderBy, query, where } from "firebase/firestore";
import { useRoute } from "@react-navigation/native";

type OrderItem = {
  id: string;
  name: string;
  count?: number;
  quantityInUnit?: number;
  unit?: "kg" | "ltr" | "piece" | "pack";
};

type OrderStatus =
  | "pending"
  | "preparing"
  | "on_the_way"
  | "delivered"
  | "cancelled";

type Order = {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt?: any;
  items: OrderItem[];
  deliveryId?: string | null;
  deliveryName?: string;
  userId?: string;
  managerId?: string;
};

type DeliveryBoy = {
  id: string;
  name: string;
  phone?: string;
  photoUrl?: string | null;
};

type FilterKey =
  | "pending"
  | "preparing"
  | "on_the_way"
  | "delivered"
  | "cancelled";

const FILTERS: { key: OrderStatus; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "preparing", label: "Preparing" },
  { key: "on_the_way", label: "On the way" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" }, // ✅ ADD
];

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CONTAINER_HORIZONTAL_PADDING = 16;
const PAGE_WIDTH = SCREEN_WIDTH - CONTAINER_HORIZONTAL_PADDING * 2;

export default function FoodOrderManagement({
  navigation,
}: {
  navigation: any;
}) {
  const route = useRoute<any>();
  const initialTab = route.params?.initialTab || "pending";

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<OrderStatus>(
    (initialTab as OrderStatus) || "pending",
  );

  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const scrollRef = useRef<ScrollView | null>(null);

  const hasOrdersForStatus = (status: OrderStatus) => {
    return orders.some((o) => o.status === status);
  };

  useEffect(() => {
    if (
      Platform.OS === "android" &&
      (UIManager as any).setLayoutAnimationEnabledExperimental
    ) {
      (UIManager as any).setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    const q = query(
      collection(db, "orders"),
      where("orderType", "==", "food"),
      orderBy("createdAt", "desc")
    );
    const snapshot = await getDocs(q);
    const list: Order[] = snapshot.docs.map((d) => {
      const data = d.data() as any;
      return {
        id: d.id,
        customerName: data.customerName || "Unknown",
        phone: data.phone || "",
        address: data.address || "",
        status: (data.status || "pending") as OrderStatus,
        totalAmount: data.totalAmount || 0,
        createdAt: data.createdAt,
        items: (data.items || []).map((it: any) => ({
          id: it.id,
          name: it.name,
          count: it.count,
          quantityInUnit: it.quantityInUnit ?? it.quantity ?? 1,
          unit: it.unit ?? "kg",
        })),
        deliveryId: data.deliveryId || null,
        deliveryName: data.deliveryName || "",
        userId: data.userId || "",
        managerId: data.managerId || "",
      };
    });

    setOrders(list);
    setLoading(false);
  };

  const initialLoad = async () => {
    try {
      setRefreshing(true);
      await fetchOrders(); // ✅ ONLY THIS
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    (async () => {
      await initialLoad();

      const index = FILTERS.findIndex((f) => f.key === initialTab);
      if (index >= 0 && scrollRef.current) {
        scrollRef.current.scrollTo({
          x: index * PAGE_WIDTH,
          animated: false,
        });
      }
    })();
  }, []);

  const getStatusLabel = (status: string) => {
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
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "#F97316";
      case "preparing":
        return "#F97316";
      case "on_the_way":
        return "#F97316";
      case "delivered":
        return "#10B981";
      case "cancelled":
        return "#DC2626"; // red

      default:
        return "#F97316";
    }
  };

  const formatDate = (createdAt: any) => {
    if (createdAt?.toDate) {
      const dt = createdAt.toDate();
      return (
        dt.toLocaleDateString("en-IN") +
        " " +
        dt.toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        })
      );
    }
    return "Unknown";
  };

  const totalOrders = orders.length;
  const today = new Date();
  const todayOrders = orders.filter((o) => {
    if (!o.createdAt?.toDate) return false;
    const dt = o.createdAt.toDate();
    return (
      dt.getFullYear() === today.getFullYear() &&
      dt.getMonth() === today.getMonth() &&
      dt.getDate() === today.getDate()
    );
  }).length;
  const deliveredCount = orders.filter((o) => o.status === "delivered").length;

  const ordersForKey = (k: OrderStatus) => {
    return orders.filter((o) => o.status === k);
  };

  const scrollToFilter = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(FILTERS[index].key);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ x: index * PAGE_WIDTH, animated: true });
    }
  };

  const onMomentumScrollEnd = (e: any) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / PAGE_WIDTH);
    const key = FILTERS[idx]?.key;
    if (key && key !== filter) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setFilter(key);
    }
  };
  const renderItem = React.useCallback(({ item }: { item: Order }) => {
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.customerName}>{item.customerName}</Text>
            <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>
              Order #{item.id.slice(0, 6).toUpperCase()}
            </Text>
            <Text style={styles.detailText}>Phone: {item.phone}</Text>
            <Text style={styles.detailText}>Address: {item.address}</Text>
            {item.deliveryName ? (
              <Text style={[styles.detailText, { marginTop: 2 }]}>
                Delivery boy: {item.deliveryName}
              </Text>
            ) : null}
          </View>

          <Text
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(item.status) },
            ]}
          >
            {getStatusLabel(item.status)}
          </Text>
        </View>

        <Text style={styles.detailText}>
          Total: <Text style={styles.totalValue}>₹{item.totalAmount}</Text>
        </Text>

        <Text style={styles.dateText}>
          Ordered on: {formatDate(item.createdAt)}
        </Text>

        <Text style={[styles.detailText, { marginTop: 6 }]}>Items</Text>
        {item.items.map((p) => (
          <Text key={p.id} style={styles.itemLine}>
            • {p.name} × {p.count ?? p.quantityInUnit ?? 1} {p.unit ?? ""}
          </Text>
        ))}
      </View>
    );
  }, []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* custom header with back button */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.85}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={22} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Food Orders</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.container}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Total</Text>
            <Text style={styles.summaryValue}>{totalOrders}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Today</Text>
            <Text style={styles.summaryValue}>{todayOrders}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Delivered</Text>
            <Text style={styles.summaryValue}>{deliveredCount}</Text>
          </View>
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, order ID, or phone"
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
        />

        <View style={styles.filterRow}>
          {FILTERS.map((f, idx) => {
            const active = filter === f.key;
            const showDot = hasOrdersForStatus(f.key);
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => scrollToFilter(idx)}
              >
                <View style={styles.filterContent}>
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                  {showDot && <View style={styles.dot} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumScrollEnd}
          contentContainerStyle={{ width: PAGE_WIDTH * FILTERS.length }}
        >
          {FILTERS.map((f) => {
            const base = ordersForKey(f.key);
            const low = search.trim().toLowerCase();

            const pageOrders =
              low.length === 0
                ? base
                : base.filter((o) => {
                    const name = (o.customerName || "").toLowerCase();
                    const phone = (o.phone || "").toLowerCase();
                    const orderId = (o.id || "").toLowerCase();

                    return (
                      name.includes(low) ||
                      phone.includes(low) ||
                      orderId.includes(low)
                    );
                  });

            return (
              <View
                key={f.key}
                style={{ width: PAGE_WIDTH, paddingHorizontal: 0 }}
              >
                <FlatList
                  data={pageOrders}
                  keyExtractor={(item) => item.id}
                  renderItem={renderItem}
                  ListEmptyComponent={
                    <Text style={styles.emptyText}>
                      No food orders for this filter.
                    </Text>
                  }
                  contentContainerStyle={
                    pageOrders.length === 0
                      ? { flex: 1, justifyContent: "center" }
                      : {}
                  }
                  refreshing={refreshing}
                  onRefresh={initialLoad}
                  nestedScrollEnabled
                />
              </View>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingBottom: 10,
    paddingHorizontal: 16,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 4,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    paddingTop: 16,
    paddingHorizontal: CONTAINER_HORIZONTAL_PADDING,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "#FFF7ED",
  },
  header: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginHorizontal: 4,
    shadowColor: "#92400E",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  summaryLabel: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "600",
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
    marginTop: 4,
  },
  searchInput: {
    marginTop: 4,
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "#FED7AA",
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: "#111827",
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#FED7AA",
    backgroundColor: "#FFEDE5",
    marginRight: 6,
    marginBottom: 6,
  },
  filterChipActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  filterContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  filterText: {
    fontSize: 12,
    color: "#92400E",
    fontWeight: "600",
  },
  filterTextActive: {
    color: "#FFFFFF",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ff8000ff",
    marginLeft: 4,
  },
  emptyText: {
    color: "#9CA3AF",
    fontSize: 15,
    textAlign: "center",
    marginTop: 40,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#92400E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  customerName: {
    fontSize: 18,
    color: "#111827",
    fontWeight: "800",
  },
  statusBadge: {
    color: "#FFFFFF",
    fontWeight: "700",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    fontSize: 12,
    overflow: "hidden",
  },
  detailText: {
    fontSize: 14,
    color: "#4B5563",
    marginBottom: 2,
  },
  totalValue: {
    fontWeight: "700",
    color: "#111827",
  },
  dateText: {
    marginTop: 4,
    fontSize: 12,
    color: "#9CA3AF",
    fontStyle: "italic",
  },
  itemLine: {
    fontSize: 13,
    color: "#4B5563",
  },
  assignRow: {
    marginTop: 8,
    marginBottom: 6,
  },
  assignLabel: {
    fontSize: 13,
    color: "#4B5563",
    marginBottom: 4,
    fontWeight: "600",
  },
  assignChips: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  assignChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F3F4F6",
    marginRight: 6,
    marginBottom: 6,
  },
  assignChipActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  assignChipText: {
    fontSize: 12,
    color: "#374151",
  },
  assignChipTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  actionsRow: {
    flexDirection: "row",
    marginTop: 10,
    justifyContent: "space-between",
  },
  actionBtn: {
    flex: 1,
    marginRight: 6,
    backgroundColor: "#F97316",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  actionBtnDisabled: {
    backgroundColor: "#D1D5DB",
  },
  actionBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
  actionBtnSecondary: {
    flex: 1,
    marginLeft: 6,
    borderWidth: 1.5,
    borderColor: "#F97316",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "#FFEDD5",
  },
  actionBtnSecondaryText: {
    color: "#F97316",
    fontWeight: "700",
    fontSize: 13,
  },
  cancelBtn: {
    marginTop: 10,
    alignSelf: "flex-end",
  },
  cancelText: {
    fontSize: 12,
    color: "#DC2626",
    fontWeight: "700",
  },
  modalBg: {
    flex: 1,
    backgroundColor: "#00000066",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    width: "90%",
    borderRadius: 18,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  modalInfo: {
    fontSize: 14,
    color: "#4B5563",
    marginBottom: 16,
  },
  otpInput: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
    color: "#111827",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  modalBtnPrimary: {
    flex: 1,
    marginRight: 8,
    backgroundColor: "#10B981",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  modalBtnPrimaryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  modalBtnSecondary: {
    flex: 1,
    marginLeft: 8,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#6B7280",
  },
  modalBtnSecondaryText: {
    color: "#374151",
    fontWeight: "700",
  },
});
