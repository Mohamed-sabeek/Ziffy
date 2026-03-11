// screens/ManagerAnalytics.tsx - ✅ FIXED: ONLY COMPLETED ORDERS FOR ACCURATE ANALYTICS
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  FlatList,
} from "react-native";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { db } from "../firebaseConfig";

type OrderItem = {
  name: string;
  price: number;
  quantity: number;
};

type Order = {
  id: string;
  createdAt: Timestamp;
  items: OrderItem[];
  customerName: string;
  phone: string;
  totalAmount: number;
  status: string;
};

type ProductStat = {
  name: string;
  quantity: number;
  revenue: number;
};

type CustomerStat = {
  name: string;
  orders: number;
  spent: number;
};

type Tab = "products" | "customers";

export default function FoodManagerAnalytics({
  navigation,
}: {
  navigation: any;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [productStats, setProductStats] = useState<ProductStat[]>([]);
  const [customerStats, setCustomerStats] = useState<CustomerStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("products");
  const [timeRange, setTimeRange] = useState<
    "today" | "week" | "month" | "all"
  >("today");

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const q = query(
        collection(db, "orders"),
        where("orderType", "==", "food"),
        orderBy("createdAt", "desc")
      );
      const snapshot = await getDocs(q);

      const loadedOrders: Order[] = [];
      snapshot.docs.forEach((doc) => {
        const data = doc.data();

        // ✅ FIXED: ONLY include COMPLETED/DELIVERED orders for analytics
        // No more pending/processing orders that might get cancelled!
        if (
          (data.status === "completed" || data.status === "delivered") &&
          data.createdAt
        ) {
          loadedOrders.push({
            id: doc.id,
            createdAt: data.createdAt,
            // ✅ FIXED: Handle both pricePerUnit/quantityInUnit AND price/quantity
            items: (data.items || []).map((item: any) => ({
              name: item.name || "Unknown",
              price: Number(item.pricePerUnit) || Number(item.price) || 0,
              quantity:
                Number(item.quantityInUnit) || Number(item.quantity) || 0,
            })),
            customerName: data.customerName || data.phone || "Unknown",
            phone: data.phone || "",
            totalAmount: Number(data.totalAmount) || 0,
            status: data.status || "completed",
          });
        }
      });

      setOrders(loadedOrders);
    } catch (error) {
      console.error("Error loading orders:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const calculateStats = useCallback(() => {
    const now = new Date();
    let startDate: Date;

    switch (timeRange) {
      case "today":
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case "week":
        const daysSinceMonday = now.getDay() === 0 ? 6 : now.getDay() - 1;
        startDate = new Date(
          now.getTime() - daysSinceMonday * 24 * 60 * 60 * 1000
        );
        startDate.setHours(0, 0, 0, 0);
        break;
      case "month":
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case "all":
        startDate = new Date(0);
        break;
    }

    const filteredOrders = orders.filter(
      (order) => order.createdAt.toDate() >= startDate
    );

    // ✅ FIXED: Product stats - Full name + proper validation
    const productMap = new Map<string, ProductStat>();
    filteredOrders.forEach((order) => {
      order.items.forEach((item) => {
        if (item.price > 0 && item.quantity > 0 && item.name) {
          const productKey = item.name.toLowerCase().trim();
          const itemRevenue = item.price * item.quantity;

          if (productMap.has(productKey)) {
            const stat = productMap.get(productKey)!;
            stat.quantity += item.quantity;
            stat.revenue += itemRevenue;
          } else {
            productMap.set(productKey, {
              name: item.name,
              quantity: item.quantity,
              revenue: itemRevenue,
            });
          }
        }
      });
    });

    // ✅ FIXED: Customer stats - Better key handling
    const customerMap = new Map<string, CustomerStat>();
    filteredOrders.forEach((order) => {
      const customerKey = (order.customerName || order.phone || "")
        .toLowerCase()
        .trim();
      if (customerKey) {
        if (customerMap.has(customerKey)) {
          const stat = customerMap.get(customerKey)!;
          stat.orders += 1;
          stat.spent += order.totalAmount;
        } else {
          customerMap.set(customerKey, {
            name: order.customerName || order.phone || "Unknown",
            orders: 1,
            spent: order.totalAmount,
          });
        }
      }
    });

    const sortedProducts = Array.from(productMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );
    const sortedCustomers = Array.from(customerMap.values()).sort(
      (a, b) => b.spent - a.spent
    );

    setProductStats(sortedProducts);
    setCustomerStats(sortedCustomers);
  }, [orders, timeRange]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    calculateStats();
  }, [calculateStats]);

  const TIME_RANGES = [
    { key: "today" as const, label: "Today" },
    { key: "week" as const, label: "Week" },
    { key: "month" as const, label: "Month" },
    { key: "all" as const, label: "All" },
  ];

  const renderProductItem = ({
    item,
    index,
  }: {
    item: ProductStat;
    index: number;
  }) => (
    <View style={styles.statCard}>
      <View style={styles.cardHeader}>
        <Text style={styles.rank}>#{index + 1}</Text>
        <Text style={styles.productName}>{item.name}</Text>
      </View>
      <View style={styles.statRow}>
        <Text style={styles.statLabel}>Quantity</Text>
        <Text style={styles.statValue}>{item.quantity.toFixed(2)}kg</Text>
      </View>
      <View style={styles.statRow}>
        <Text style={styles.statLabel}>Revenue</Text>
        <Text style={styles.statValue}>₹{item.revenue.toLocaleString()}</Text>
      </View>
    </View>
  );

  const renderCustomerItem = ({
    item,
    index,
  }: {
    item: CustomerStat;
    index: number;
  }) => (
    <View style={styles.statCard}>
      <View style={styles.cardHeader}>
        <Text style={styles.rank}>#{index + 1}</Text>
        <Text style={styles.customerName}>{item.name}</Text>
      </View>
      <View style={styles.statRow}>
        <Text style={styles.statLabel}>Orders</Text>
        <Text style={styles.statValue}>{item.orders}</Text>
      </View>
      <View style={styles.statRow}>
        <Text style={styles.statLabel}>Spent</Text>
        <Text style={styles.statValue}>₹{item.spent.toLocaleString()}</Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.screen}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F97316" />
          <Text style={styles.loadingText}>Loading analytics...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.title}>Food Analytics</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.content}>
        {/* Time Range Filter */}
        <View style={styles.filterRow}>
          {TIME_RANGES.map((range) => (
            <TouchableOpacity
              key={range.key}
              style={[
                styles.filterButton,
                timeRange === range.key && styles.filterButtonActive,
              ]}
              onPress={() => setTimeRange(range.key)}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  timeRange === range.key && styles.filterButtonTextActive,
                ]}
              >
                {range.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Buttons */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "products" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("products")}
          >
            <Text
              style={[
                styles.tabButtonText,
                activeTab === "products" && styles.tabButtonTextActive,
              ]}
            >
              Products ({productStats.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "customers" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("customers")}
          >
            <Text
              style={[
                styles.tabButtonText,
                activeTab === "customers" && styles.tabButtonTextActive,
              ]}
            >
              Customers ({customerStats.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* ✅ Content */}
        <View style={styles.listContainer}>
          {activeTab === "products" ? (
            productStats.length > 0 ? (
              <FlatList
                data={productStats}
                renderItem={renderProductItem}
                keyExtractor={(item, index) => `product-${index}`}
                contentContainerStyle={styles.list}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="trending-down" size={64} color="#D1D5DB" />
                <Text style={styles.emptyTitle}>
                  No completed food orders yet
                </Text>
                <Text style={styles.emptySubtitle}>
                  Delivered food orders will appear here
                </Text>
              </View>
            )
          ) : customerStats.length > 0 ? (
            <FlatList
              data={customerStats}
              renderItem={renderCustomerItem}
              keyExtractor={(item, index) => `customer-${index}`}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="people" size={64} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>
                No completed food customers yet
              </Text>
              <Text style={styles.emptySubtitle}>
                Food customers with completed orders will appear here
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  title: {
    flex: 1,
    fontSize: 24,
    fontWeight: "bold",
    color: "#1F2937",
    textAlign: "center",
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  filterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "white",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#FCD34D",
    alignItems: "center",
    marginHorizontal: 4,
  },
  filterButtonActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#92400E",
  },
  filterButtonTextActive: {
    color: "white",
  },
  tabRow: {
    flexDirection: "row",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 4,
    marginBottom: 24,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: "center",
  },
  tabButtonActive: {
    backgroundColor: "#F97316",
  },
  tabButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
  tabButtonTextActive: {
    color: "white",
  },
  listContainer: {
    flex: 1,
  },
  list: {
    paddingBottom: 100,
  },
  statCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#92400E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  rank: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#F97316",
    width: 40,
  },
  productName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    flex: 1,
  },
  customerName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    flex: 1,
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
  },
  statValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#6B7280",
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#9CA3AF",
    textAlign: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6B7280",
  },
});
