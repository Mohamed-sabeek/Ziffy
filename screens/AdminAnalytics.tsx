import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  FlatList,
} from "react-native";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebaseConfig";

type OrderItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

type OrderDoc = {
  id: string;
  createdAt?: any;
  items: OrderItem[];
};

type ProductStat = {
  id: string;
  name: string;
  totalQty: number;
  totalRevenue: number;
};

type RangeKey = "today" | "month" | "year" | "all";

const RANGE_FILTERS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "month", label: "This Month" },
  { key: "year", label: "This Year" },
  { key: "all", label: "All Time" },
];

export default function AdminAnalytics() {
  const [orders, setOrders] = useState<OrderDoc[]>([]);
  const [stats, setStats] = useState<ProductStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<RangeKey>("month");

  useEffect(() => {
    const loadOrders = async () => {
      setLoading(true);
      const snap = await getDocs(collection(db, "orders"));
      const list: OrderDoc[] = snap.docs.map((d) => {
        const data = d.data() as any;
        const items: OrderItem[] = (data.items || []).map((it: any) => ({
          id: it.id,
          name: it.name,
          price: Number(it.price) || 0,
          quantity: Number(it.quantity) || 0,
        }));
        return {
          id: d.id,
          createdAt: data.createdAt,
          items,
        };
      });
      setOrders(list);
      setLoading(false);
    };

    loadOrders();
  }, []);

  useEffect(() => {
    computeStats(range);
  }, [orders, range]);

  const computeStats = (r: RangeKey) => {
    if (!orders.length) {
      setStats([]);
      return;
    }

    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const withinRange = (createdAt: any) => {
      if (!createdAt?.toDate) return false;
      const dt: Date = createdAt.toDate();
      if (r === "today") return dt >= startOfToday;
      if (r === "month") return dt >= startOfMonth;
      if (r === "year") return dt >= startOfYear;
      return true;
    };

    const map = new Map<string, ProductStat>();

    orders.forEach((o) => {
      if (!withinRange(o.createdAt)) return;
      o.items.forEach((it) => {
        if (!it.id) return;
        const key = it.id;
        const existing = map.get(key);
        const lineRevenue = it.price * it.quantity;
        if (existing) {
          existing.totalQty += it.quantity;
          existing.totalRevenue += lineRevenue;
        } else {
          map.set(key, {
            id: key,
            name: it.name || "Unnamed product",
            totalQty: it.quantity,
            totalRevenue: lineRevenue,
          });
        }
      });
    });

    const arr = Array.from(map.values()).sort(
      (a, b) => b.totalQty - a.totalQty
    );

    setStats(arr);
  };

  const totalQtyAll = stats.reduce((sum, s) => sum + s.totalQty, 0);
  const totalRevenueAll = stats.reduce((sum, s) => sum + s.totalRevenue, 0);

  const renderItem = ({
    item,
    index,
  }: {
    item: ProductStat;
    index: number;
  }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.rank}>#{index + 1}</Text>
        <Text style={styles.name}>{item.name}</Text>
      </View>
      <Text style={styles.line}>Sold: {item.totalQty} pcs</Text>
      <Text style={styles.line}>Revenue: ₹{item.totalRevenue.toFixed(2)}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sales Analytics</Text>

      {/* Range selector */}
      <View style={styles.rangeRow}>
        {RANGE_FILTERS.map((f) => {
          const active = f.key === range;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.rangeChip, active && styles.rangeChipActive]}
              onPress={() => setRange(f.key)}
            >
              <Text
                style={[styles.rangeText, active && styles.rangeTextActive]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Summary */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total Units</Text>
          <Text style={styles.summaryValue}>{totalQtyAll}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total Revenue</Text>
          <Text style={styles.summaryValue}>₹{totalRevenueAll.toFixed(2)}</Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#2563eb"
          style={{ marginTop: 32 }}
        />
      ) : stats.length === 0 ? (
        <Text style={styles.emptyText}>No sales in this period.</Text>
      ) : (
        <FlatList
          data={stats}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 16, paddingTop: 8 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#eef2fa", padding: 16 },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#2563eb",
    textAlign: "center",
    marginBottom: 12,
  },
  rangeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  rangeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#e5e7eb",
    marginHorizontal: 2,
  },
  rangeChipActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
  },
  rangeText: {
    fontSize: 12,
    color: "#374151",
    fontWeight: "500",
  },
  rangeTextActive: {
    color: "#ffffff",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 10,
    marginHorizontal: 4,
    elevation: 2,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#6b7280",
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginTop: 4,
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 32,
    fontSize: 14,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  rank: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2563eb",
    marginRight: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  line: {
    fontSize: 13,
    color: "#4b5563",
  },
});
