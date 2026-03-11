// screens/FoodDeliveryBoyList.tsx
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  TouchableOpacity,
  Alert,
  ScrollView,
  Dimensions,
  Platform,
  UIManager,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebaseConfig";

type DeliveryBoy = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  today: number;
  month: number;
  year: number;
  all: number;
};

type RangeKey = "today" | "month" | "year" | "all";

const FILTERS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "month", label: "This Month" },
  { key: "year", label: "This Year" },
  { key: "all", label: "All Time" },
];

const SCREEN_WIDTH = Dimensions.get("window").width;
const HORIZONTAL_PADDING = 16;

export default function FoodDeliveryBoyList({
  navigation,
}: {
  navigation: any;
}) {
  const [loading, setLoading] = useState(true);
  const [deliveryBoys, setDeliveryBoys] = useState<DeliveryBoy[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [range, setRange] = useState<RangeKey>("today");
  const scrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    if (
      Platform.OS === "android" &&
      (UIManager as any).setLayoutAnimationEnabledExperimental
    ) {
      (UIManager as any).setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const usersSnap = await getDocs(collection(db, "users"));
      const deliveryMap = new Map<
        string,
        { name: string; email: string; phone?: string }
      >();
      usersSnap.forEach((u) => {
        const d = u.data() as any;

        const role = (d.role || "").toLowerCase();

        // ✅ FOOD DELIVERY BOYS ONLY
        if (role === "food_delivery") {
          deliveryMap.set(u.id, {
            name: d.name || "No name",
            email: d.email || "",
            phone: d.phone || "",
          });
        }
      });

      const ordersSnap = await getDocs(collection(db, "orders"));
      const now = new Date();
      const startToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      );
      const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startYear = new Date(now.getFullYear(), 0, 1);

      const counters = new Map<
        string,
        { today: number; month: number; year: number; all: number }
      >();

      ordersSnap.forEach((o) => {
        const data = o.data() as any;

        // ✅ FOOD ONLY FILTER (THIS WAS MISSING)
        if (data.orderType !== "food") return;

        if (data.status !== "delivered") return;
        if (!data.deliveryId || !data.createdAt?.toDate) return;

        const dt: Date = data.createdAt.toDate();
        const id = data.deliveryId;
        if (!counters.has(id)) {
          counters.set(id, { today: 0, month: 0, year: 0, all: 0 });
        }
        const c = counters.get(id)!;
        if (dt >= startToday) c.today++;
        if (dt >= startMonth) c.month++;
        if (dt >= startYear) c.year++;
        c.all++;
      });

      const list: DeliveryBoy[] = Array.from(deliveryMap.entries()).map(
        ([id, info]) => {
          const c = counters.get(id) || {
            today: 0,
            month: 0,
            year: 0,
            all: 0,
          };
          return {
            id,
            name: info.name,
            email: info.email,
            phone: info.phone,
            today: c.today,
            month: c.month,
            year: c.year,
            all: c.all,
          };
        }
      );

      list.sort((a, b) => a.name.localeCompare(b.name));
      setDeliveryBoys(list);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData().then(() => {
      setTimeout(() => {
        const idx = FILTERS.findIndex((f) => f.key === range);
        if (idx >= 0) {
          scrollRef.current?.scrollTo({
            x: idx * SCREEN_WIDTH,
            animated: false,
          });
        }
      }, 50);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const scrollToPage = (index: number) => {
    setRange(FILTERS[index].key);
    scrollRef.current?.scrollTo({ x: index * SCREEN_WIDTH, animated: true });
  };

  const onMomentumScrollEnd = (e: any) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    const key = FILTERS[index]?.key;
    if (key && key !== range) setRange(key);
  };

  const getCount = (item: DeliveryBoy, r: RangeKey) => item[r];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Header with back button */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.85}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={22} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Food Delivery Partners</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.root}>
        <View style={styles.headerWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsContainer}
            style={{ marginTop: 8 }}
          >
            {FILTERS.map((f, idx) => {
              const active = f.key === range;
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => scrollToPage(idx)}
                  style={[styles.rangeChip, active && styles.rangeChipActive]}
                >
                  <Text
                    style={[styles.rangeText, active && styles.rangeTextActive]}
                  >
                    {f.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          ref={scrollRef}
          onMomentumScrollEnd={onMomentumScrollEnd}
          contentContainerStyle={{ width: SCREEN_WIDTH * FILTERS.length }}
        >
          {FILTERS.map((f) => (
            <View key={f.key} style={{ width: SCREEN_WIDTH }}>
              <View
                style={{
                  paddingHorizontal: HORIZONTAL_PADDING,
                  paddingTop: 12,
                }}
              >
                <FlatList
                  data={deliveryBoys}
                  keyExtractor={(item) => item.id}
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  contentContainerStyle={{ paddingBottom: 24 }}
                  renderItem={({ item }) => (
                    <View style={styles.card}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.name}>{item.name}</Text>
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>
                            {getCount(item, f.key)}
                          </Text>
                        </View>
                      </View>
                      {item.email ? (
                        <Text style={styles.line}>{item.email}</Text>
                      ) : (
                        <Text style={styles.line}>📞 {item.phone}</Text>
                      )}

                      <Text style={styles.rangeLine}>
                        Delivered ({f.label})
                      </Text>
                    </View>
                  )}
                  nestedScrollEnabled
                  removeClippedSubviews={false}
                />
              </View>
            </View>
          ))}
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
  root: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
    alignItems: "center",
  },
  headerWrapper: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 16,
    paddingBottom: 4,
  },
  chipsContainer: {
    paddingVertical: 8,
    paddingRight: 8,
    alignItems: "center",
  },
  rangeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#FED7AA",
    backgroundColor: "#FFEDD5",
    marginRight: 8,
  },
  rangeChipActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  rangeText: {
    fontSize: 12,
    color: "#92400E",
    fontWeight: "600",
  },
  rangeTextActive: {
    color: "#FFFFFF",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: "#92400E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  badge: {
    backgroundColor: "#FFEDD5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#F97316",
  },
  line: {
    fontSize: 13,
    color: "#4B5563",
  },
  rangeLine: {
    marginTop: 6,
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "600",
  },
});
