// screens/DeliveryOrderManagement.tsx - ✅ FIXED: FULL ADDRESS + DYNAMIC COLORS
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebaseConfig";
import {
  collection,
  getDocs,
  getDoc,
  deleteDoc,
  query,
  updateDoc,
  doc,
  where,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type OrderItem = { id: string; name: string; quantity: number; price: number };

type OrderStatus = "pending" | "preparing" | "on_the_way" | "delivered";

type Order = {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt?: any;
  items: OrderItem[];
  email?: string;
  otpSent?: boolean;
};

type FilterKey = "active" | "history";

const FILTERS: {
  key: FilterKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "active", label: "Active", icon: "time-outline" },
  { key: "history", label: "Delivered", icon: "checkmark-circle-outline" },
];

export default function DeliveryOrderManagement({ navigation, route }: any) {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [enteredOtp, setEnteredOtp] = useState("");
  const [filter, setFilter] = useState<FilterKey>("active");
  useEffect(() => {
    const forceTab = route?.params?.forceTab;

    if (!forceTab) return;

    let index = 0;

    if (forceTab === "delivered") index = 1;

    setFilter(FILTERS[index].key);

    setTimeout(() => {
      scrollRef.current?.scrollTo({
        x: index * SCREEN_WIDTH,
        animated: true,
      });
    }, 300);
  }, [route?.params?.forceTab]);

  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (
      Platform.OS === "android" &&
      (UIManager as any).setLayoutAnimationEnabledExperimental
    ) {
      (UIManager as any).setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const q = query(
      collection(db, "orders"),
      where("deliveryId", "==", user.uid),
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const mapped: Order[] = snapshot.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          customerName: data.customerName || "Unknown",
          phone: data.phone || "",
          // ✅ FIXED: Use correct address field (full address with city/pincode)
          address:
            data.address || data.customerAddress || "Address not available",
          status: (data.status || "pending") as OrderStatus,
          totalAmount: data.totalAmount || 0,
          createdAt: data.createdAt,
          email: data.email || "",
          otpSent: data.otpSent || false,

          items: (data.items || []).map((it: any) => ({
            id: it.id,
            name: it.name,
            quantity: it.quantityInUnit || it.quantity || 1,
            price: it.pricePerUnit || it.price || 0,
          })),
        };
      });
      setOrders(mapped);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const ordersForKey = (k: FilterKey): Order[] => {
    switch (k) {
      case "active":
        return orders.filter(
          (o) => o.status === "preparing" || o.status === "on_the_way",
        );
      case "history":
        return orders.filter((o) => o.status === "delivered");
      default:
        return orders;
    }
  };

  const scrollToFilter = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(FILTERS[index].key);
    scrollRef.current?.scrollTo({ x: index * SCREEN_WIDTH, animated: true });
  };

  const onMomentumScrollEnd = (e: any) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / SCREEN_WIDTH);
    const key = FILTERS[idx]?.key;
    if (key && key !== filter) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setFilter(key);
    }
  };

  const getStatusColor = (status: OrderStatus): string => {
    switch (status) {
      case "pending":
      case "preparing":
      case "on_the_way":
        return "#F97316";
      case "delivered":
        return "#22C55E";
      default:
        return "#F97316";
    }
  };

  const getStatusLabel = (status: OrderStatus): string => {
    switch (status) {
      case "pending":
        return "Pending";
      case "preparing":
        return "Preparing";
      case "on_the_way":
        return "On the Way";
      case "delivered":
        return "Delivered";
      default:
        return status;
    }
  };

  const formatDate = (createdAt: any): string => {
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

  const openOtpModal = (order: Order) => {
    if (order.status !== "on_the_way" || !order.otpSent) {
      Alert.alert("Not allowed", "Order is not out for delivery yet.");
      return;
    }

    setSelectedOrder(order);
    setEnteredOtp("");
    setOtpModalVisible(true);
  };
  const handleVerifyOtp = async () => {
    if (!selectedOrder) return;

    if (enteredOtp.length !== 6) {
      Alert.alert("Error", "Enter valid 6-digit OTP");
      return;
    }

    try {
      const res = await fetch(
        "https://us-central1-sashan-1730060718.cloudfunctions.net/verifyDeliveryOtp",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: selectedOrder.id,
            otp: enteredOtp,
          }),
        },
      );
      if (!res.ok) {
        const msg = await res.text();
        Alert.alert("OTP Failed", msg);
        return;
      }

      // ✅ UPDATE ORDER STATUS HERE (THIS WAS MISSING)
      await updateDoc(doc(db, "orders", selectedOrder.id), {
        status: "delivered",
        deliveredAt: serverTimestamp(),
      });

      // ✅ DO NOTHING TO FIRESTORE HERE
      // Backend already handled everything

      setOtpModalVisible(false);
      setSelectedOrder(null);
      setEnteredOtp("");

      Alert.alert("Success", "Order delivered successfully ✅");
    } catch (e) {
      Alert.alert("Error", "OTP verification failed");
    }
  };

  const renderOrderCard = ({ item }: { item: Order }) => (
    <TouchableOpacity
      style={[styles.card, { borderLeftColor: getStatusColor(item.status) }]}
      activeOpacity={0.9}
    >
      <View style={styles.cardHeader}>
        <View style={styles.customerInfo}>
          <Text style={styles.customerName}>{item.customerName}</Text>
          <Text style={styles.customerPhone}>📞 {item.phone}</Text>
          {/* ✅ FIXED: FULL ADDRESS DISPLAY (2 lines + complete city/pincode) */}
          <View style={styles.addressContainer}>
            <Ionicons name="location-outline" size={16} color="#F97316" />
            <View style={{ flex: 1 }}>
              <Text
                style={styles.customerAddress}
                numberOfLines={expandedOrderId === item.id ? undefined : 2}
              >
                {item.address}
              </Text>

              {item.address.length > 60 && (
                <TouchableOpacity
                  onPress={() =>
                    setExpandedOrderId(
                      expandedOrderId === item.id ? null : item.id,
                    )
                  }
                >
                  <Text style={styles.showMoreText}>
                    {expandedOrderId === item.id ? "Show less" : "Show more"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(item.status) + "20" },
          ]}
        >
          <Text
            style={[
              styles.statusBadgeText,
              { color: getStatusColor(item.status) },
            ]}
          >
            {getStatusLabel(item.status)}
          </Text>
        </View>
      </View>

      <View style={styles.cardDetails}>
        <View style={styles.detailRow}>
          <Ionicons name="bag-handle-outline" size={16} color="#92400E" />
          <Text style={styles.itemsCount}>{item.items.length} items</Text>
          <Text style={styles.totalAmount}>₹{item.totalAmount.toFixed(0)}</Text>
        </View>
        <Text style={styles.orderDate}>
          Ordered: {formatDate(item.createdAt)}
        </Text>
      </View>

      <View style={styles.cardActions}>
        {item.status === "on_the_way" && item.otpSent && (
          <TouchableOpacity
            style={[styles.actionBtn, styles.verifyBtn]}
            onPress={() => openOtpModal(item)}
          >
            <Ionicons name="key-outline" size={18} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>Verify OTP</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );

  const activeCount = orders.filter(
    (o) => o.status === "preparing" || o.status === "on_the_way",
  ).length;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
        <Text style={styles.loadingText}>Loading deliveries...</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation?.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Ionicons name="bicycle" size={24} color="#F97316" />
          <Text style={styles.headerTitle}>Orders</Text>
        </View>
        {activeCount > 0 && (
          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>{activeCount}</Text>
          </View>
        )}
      </View>

      {/* Filter Chips */}
      <View style={styles.filterRow}>
        {FILTERS.map((f, idx) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => scrollToFilter(idx)}
            >
              <Ionicons
                name={f.icon}
                size={16}
                color={active ? "#FFFFFF" : "#92400E"}
              />
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Orders Scroll */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        contentContainerStyle={{ width: SCREEN_WIDTH * FILTERS.length }}
        style={styles.scrollContainer}
      >
        {FILTERS.map((f) => {
          const pageOrders = ordersForKey(f.key);
          return (
            <View key={f.key} style={styles.pageContainer}>
              <FlatList
                data={pageOrders}
                keyExtractor={(item) => item.id}
                renderItem={renderOrderCard}
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <Ionicons name={f.icon} size={64} color="#D1D5DB" />
                    <Text style={styles.emptyTitle}>
                      No {f.label.toLowerCase()} orders
                    </Text>
                    <Text style={styles.emptySubtitle}>
                      Orders will appear here when assigned
                    </Text>
                  </View>
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            </View>
          );
        })}
      </ScrollView>

      {/* OTP Modal - ✅ FIXED FOR 6 DIGITS */}
      <Modal visible={otpModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Ionicons name="key" size={28} color="#10B981" />
              <Text style={styles.modalTitle}>Verify Delivery</Text>
              <TouchableOpacity
                onPress={() => {
                  setOtpModalVisible(false);
                  setSelectedOrder(null);
                  setEnteredOtp("");
                }}
              >
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {selectedOrder && (
              <>
                <Text style={styles.modalCustomerName}>
                  {selectedOrder.customerName}
                </Text>
                <Text style={styles.modalSubtitle}>
                  "Enter the 6-digit OTP received by the customer"
                </Text>

                <View style={styles.otpInputContainer}>
                  <TextInput
                    style={styles.otpInput}
                    value={enteredOtp}
                    onChangeText={setEnteredOtp}
                    placeholder="••••••"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    maxLength={6}
                    textAlign="center"
                    autoFocus
                  />

                  <TouchableOpacity
                    style={[
                      styles.verifyButton,
                      enteredOtp.length === 6 && styles.verifyButtonActive,
                    ]}
                    onPress={handleVerifyOtp}
                    disabled={enteredOtp.length !== 6}
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color="#FFFFFF"
                    />
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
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
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#92400E",
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 12,
  },
  headerBadge: {
    backgroundColor: "#F97316",
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBadgeText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
  },
  filterChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 4,
    borderRadius: 16,
    backgroundColor: "#FFEDD5",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  filterChipActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#92400E",
    marginLeft: 8,
  },
  filterChipTextActive: {
    color: "#FFFFFF",
  },
  scrollContainer: {
    flex: 1,
  },
  pageContainer: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 16,
  },
  listContent: {
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
    borderLeftWidth: 4,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  customerPhone: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
    marginBottom: 4,
  },
  // ✅ NEW: Enhanced Address Container
  addressContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  customerAddress: {
    marginLeft: 8,
    fontSize: 15,
    color: "#374151",
    lineHeight: 22,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 90,
    alignItems: "center",
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: "700",
  },
  cardDetails: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  itemsCount: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 8,
    marginRight: "auto",
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: "800",
    color: "#F97316",
  },
  orderDate: {
    fontSize: 13,
    color: "#9CA3AF",
  },
  cardActions: {
    flexDirection: "row",
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    marginHorizontal: 4,
  },
  startBtn: {
    backgroundColor: "#F97316",
  },
  verifyBtn: {
    backgroundColor: "#10B981",
  },
  actionBtnDisabled: {
    backgroundColor: "#FED7AA",
  },
  actionBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 6,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginTop: 16,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 20 },
    shadowRadius: 25,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 12,
    flex: 1,
  },
  modalCustomerName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#10B981",
    textAlign: "center",
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
  },
  otpInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  otpInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    paddingVertical: 0,
  },

  verifyButton: {
    backgroundColor: "#6B7280",
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 16,
  },
  verifyButtonActive: {
    backgroundColor: "#10B981",
  },
  showMoreText: {
    fontSize: 13,
    color: "#F97316",
    fontWeight: "700",
    marginTop: 4,
  },
});
