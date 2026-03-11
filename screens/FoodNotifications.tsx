// screens/FoodNotifications.tsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Swipeable } from "react-native-gesture-handler";
import { db, auth } from "../firebaseConfig";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  doc,
  getDocs,
  deleteDoc,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { useFocusEffect } from "@react-navigation/native";
import { writeBatch } from "firebase/firestore";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  orderId?: string;
  read: boolean;
  createdAt?: any;
  targetTab?:
    | "pending"
    | "preparing"
    | "on_the_way"
    | "delivered"
    | "cancelled";
};
function formatTime(createdAt: any): string {
  if (!createdAt?.toDate) return "";

  const date = createdAt.toDate();
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHr < 24) return `${diffHr} hr ago`;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export default function FoodNotifications({ navigation }: { navigation: any }) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [foodManagerId, setFoodManagerId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) setFoodManagerId(user.uid);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!foodManagerId) return;

    const q = query(
      collection(db, "foodManagerNotifications"),
      where("recipientId", "==", foodManagerId),
      orderBy("createdAt", "desc"),
    );

    const unsub = onSnapshot(q, (snap) => {
      const list: NotificationItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      setNotifications(list);
      setLoading(false);
    });

    return () => unsub();
  }, [foodManagerId]);
  useFocusEffect(
    useCallback(() => {
      if (!foodManagerId) return;

      const markAllAsRead = async () => {
        try {
          const q = query(
            collection(db, "foodManagerNotifications"),
            where("recipientId", "==", foodManagerId),
            where("read", "==", false),
          );

          const snap = await getDocs(q);
          if (snap.empty) return;

          const batch = writeBatch(db);
          snap.docs.forEach((d) => {
            batch.update(doc(db, "foodManagerNotifications", d.id), {
              read: true,
            });
          });

          await batch.commit();
        } catch {}
      };

      markAllAsRead();
    }, [foodManagerId]),
  );
  const deleteNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, "foodManagerNotifications", id));
    } catch {}
  };
  const deleteAllNotifications = async () => {
    Alert.alert("Delete all notifications?", "This action cannot be undone", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (!foodManagerId) return;

          try {
            const q = query(
              collection(db, "foodManagerNotifications"),
              where("recipientId", "==", foodManagerId),
            );

            const snap = await getDocs(q);

            if (snap.empty) return;

            await Promise.all(
              snap.docs.map((d) =>
                deleteDoc(doc(db, "foodManagerNotifications", d.id)),
              ),
            );
          } catch {}
        },
      },
    ]);
  };

  const markAsRead = async (item: NotificationItem) => {
    if (item.read) return;

    try {
      await updateDoc(doc(db, "foodManagerNotifications", item.id), {
        read: true,
      });
    } catch {}
  };

  const renderRightActions = (item: NotificationItem) => (
    <TouchableOpacity
      style={styles.deleteBtn}
      onPress={() => deleteNotification(item.id)}
    >
      <Ionicons name="trash-outline" size={22} color="#FFF" />
    </TouchableOpacity>
  );

  const renderItem = ({ item }: { item: NotificationItem }) => (
    <Swipeable renderRightActions={() => renderRightActions(item)}>
      <TouchableOpacity
        style={[styles.card, !item.read && styles.unreadCard]}
        onPress={async () => {
          await markAsRead(item);

          if (!item.orderId) return;

          // ❌ Cancelled → FoodCancelledOrders
          if (item.targetTab === "cancelled") {
            navigation.navigate("FoodCancelledOrders");
            return;
          }

          // ✅ All other statuses → FoodOrderManagement
          navigation.navigate("FoodOrderManagement", {
            orderId: item.orderId,
            initialTab: item.targetTab || "pending",
          });
        }}
      >
        <View style={styles.iconWrap}>
          <Ionicons
            name="notifications-outline"
            size={20}
            color={item.read ? "#6B7280" : "#F97316"}
          />
        </View>

        <View style={styles.textWrap}>
          <Text style={[styles.title, !item.read && styles.unreadTitle]}>
            {item.title}
          </Text>
          <Text style={styles.message}>{item.message}</Text>
          <Text style={styles.time}>{formatTime(item.createdAt)}</Text>
        </View>

        {!item.read && <View style={styles.dot} />}
      </TouchableOpacity>
    </Swipeable>
  );

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={24} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Food Notifications</Text>
        <TouchableOpacity onPress={deleteAllNotifications}>
          <Ionicons name="trash-bin-outline" size={22} color="#EF4444" />
        </TouchableOpacity>
      </View>

      {notifications.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name="notifications-off-outline"
            size={48}
            color="#D1D5DB"
          />
          <Text style={styles.emptyText}>No notifications yet</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  header: {
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  unreadCard: {
    backgroundColor: "#FFFBEB",
  },
  iconWrap: {
    marginRight: 12,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
  },
  unreadTitle: {
    color: "#111827",
  },
  message: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F97316",
  },
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  deleteBtn: {
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
    width: 70,
    marginVertical: 6,
    borderRadius: 14,
  },
  time: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 4,
  },
});
