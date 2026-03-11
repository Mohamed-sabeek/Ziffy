import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from "react-native";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";

type UserDoc = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  disabled?: boolean;
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "customer", label: "Customers" },
  { key: "manager", label: "Managers" },
  { key: "delivery", label: "Delivery" },
  { key: "admin", label: "Admin" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

export default function AdminUsers() {
  const [users, setUsers] = useState<UserDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("all");

  const load = async () => {
    setLoading(true);
    const snap = await getDocs(collection(db, "users"));
    const list: UserDoc[] = snap.docs.map((d) => {
      const data = d.data() as any;
      return {
        id: d.id,
        name: data.name || "No name",
        email: data.email || "",
        role: data.role || "customer",
        phone: data.phone || "",
        disabled: !!data.disabled,
      };
    });
    setUsers(list);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleDisable = async (u: UserDoc) => {
    try {
      await updateDoc(doc(db, "users", u.id), { disabled: !u.disabled });
      Alert.alert("Updated", u.disabled ? "User enabled" : "User disabled");
      load();
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const filteredUsers =
    filter === "all"
      ? users
      : users.filter((u) => {
          const r = (u.role || "").toLowerCase();

          if (filter === "customer") {
            return r === "customer" || r === "user";
          }

          if (filter === "manager") {
            return r === "manager" || r === "food_manager";
          }

          if (filter === "delivery") {
            return r === "delivery" || r === "food_delivery";
          }

          return r === filter;
        });

  const displayRole = (role: string) => {
    const r = (role || "").toLowerCase();
    if (r === "customer" || r === "user") return "Customer";
    if (r === "delivery") return "Delivery";
    if (r === "manager") return "Manager";
    if (r === "admin") return "Admin";
    return role;
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>All Users</Text>

      {/* Filter tabs */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#2563eb"
          style={{ marginTop: 24 }}
        />
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 16, paddingTop: 8 }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No users for this filter.</Text>
          }
          renderItem={({ item }) => (
            <View style={[styles.card, item.disabled && { opacity: 0.6 }]}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.line}>{item.email}</Text>
                  {item.phone ? (
                    <Text style={styles.line}>📞 {item.phone}</Text>
                  ) : null}
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>
                    {displayRole(item.role)}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.btn,
                  item.disabled && { backgroundColor: "#10b981" },
                ]}
                onPress={() => toggleDisable(item)}
              >
                <Text style={styles.btnText}>
                  {item.disabled ? "Enable" : "Disable"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#eef2fa", padding: 16 },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    color: "#2563eb",
    marginBottom: 8,
  },
  filterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 8,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#e5e7eb",
    marginHorizontal: 2,
  },
  filterChipActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
  },
  filterText: {
    fontSize: 12,
    color: "#374151",
    fontWeight: "500",
  },
  filterTextActive: {
    color: "#ffffff",
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 32,
    fontSize: 14,
  },
  card: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  name: { fontSize: 17, fontWeight: "600", marginBottom: 2 },
  line: { fontSize: 13, color: "#4b5563" },
  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#e0ecff",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  roleBadgeText: {
    fontSize: 11,
    color: "#2563eb",
    fontWeight: "600",
    textTransform: "capitalize",
  },
  btn: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: "#ef4444",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  btnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
});
