// screens/NotificationsDelivery.tsx
// ✅ LIVE FIRESTORE + UNREAD DOT + SWIPE DELETE (DELIVERY BOY)

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  where,
  getDocs,
  writeBatch,
} from "firebase/firestore";
import { db, auth } from "../firebaseConfig";

/* ---------- Time helper ---------- */
function getRelativeTime(date: Date) {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHour < 24) return `${diffHour} hr ago`;
  if (diffDay === 1) return "Yesterday";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* ---------- Types ---------- */
type DeliveryNotification = {
  id: string;
  title: string;
  message: string;
  type: "order" | "info";
  read: boolean;
  orderId?: string;
  targetTab?: "pending" | "on_the_way" | "delivered";
  createdAt?: any;
};

export default function NotificationsDelivery({
  navigation,
}: {
  navigation: any;
}) {
  const [notifications, setNotifications] = useState<DeliveryNotification[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [undoItem, setUndoItem] = useState<DeliveryNotification | null>(null);
  const undoTimer = React.useRef<number | null>(null);

  const uid = auth.currentUser?.uid || "";
  const deliveryId = uid;

  /* ---------- LIVE SNAPSHOT ---------- */
  useEffect(() => {
    if (!deliveryId) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, `users/${deliveryId}/deliveryNotifications`),
      orderBy("createdAt", "desc"),
    );

    const unsub = onSnapshot(q, (snap) => {
      setLoading(false); // stop loader

      const list: DeliveryNotification[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return { id: d.id, ...data };
      });

      setNotifications(list);
    });

    return unsub;
  }, [deliveryId]);

  useEffect(() => {
    if (!deliveryId) return;
    if (notifications.length === 0) return;

    const markAllAsRead = async () => {
      const unread = notifications.filter((n) => !n.read);
      if (unread.length === 0) return;

      const batch = writeBatch(db);

      unread.forEach((n) => {
        const ref = doc(db, `users/${deliveryId}/deliveryNotifications`, n.id);
        batch.update(ref, { read: true });
      });

      await batch.commit();
    };

    markAllAsRead();
  }, [notifications, deliveryId]);

  // Auto delete after 30 days
  useEffect(() => {
    if (!deliveryId) return;

    const autoDeleteOld = async () => {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 30);

      const q = query(
        collection(db, `users/${deliveryId}/deliveryNotifications`),
        where("createdAt", "<", cutoff),
      );

      const snap = await getDocs(q);
      if (snap.empty) return;

      const batch = writeBatch(db);
      snap.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
    };

    setTimeout(() => {
      autoDeleteOld();
    }, 200);
  }, [deliveryId]);

  /* ---------- Helpers ---------- */
  const handleDeleteWithUndo = (item: DeliveryNotification) => {
    // 1️⃣ Remove immediately from UI
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));

    // 2️⃣ Show undo bar
    setUndoItem(item);

    // 3️⃣ Schedule Firestore delete
    undoTimer.current = setTimeout(async () => {
      try {
        await deleteDoc(
          doc(db, `users/${deliveryId}/deliveryNotifications`, item.id),
        );
      } catch {}
      setUndoItem(null);
    }, 4000); // ✅ 4 seconds
  };
  const markAsRead = async (id: string) => {
    await updateDoc(doc(db, `users/${deliveryId}/deliveryNotifications`, id), {
      read: true,
    });
  };

  const deleteAllNotifications = async () => {
    Alert.alert(
      "Delete all notifications",
      "This will remove all notifications permanently.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete All",
          style: "destructive",
          onPress: async () => {
            if (!deliveryId) return;

            const q = query(
              collection(db, `users/${deliveryId}/deliveryNotifications`),
            );

            const snap = await getDocs(q);
            if (snap.empty) return;

            const batch = writeBatch(db);
            snap.forEach((docSnap) => batch.delete(docSnap.ref));
            await batch.commit();
          },
        },
      ],
    );
  };

  const openNotification = async (item: DeliveryNotification) => {
    if (!item.read) {
      await updateDoc(
        doc(db, `users/${deliveryId}/deliveryNotifications`, item.id),
        { read: true },
      );
    }

    if (item.type === "order" && item.orderId) {
      navigation.navigate("DeliveryOrderManagement", {
        orderId: item.orderId,
        forceTab: item.targetTab ?? "pending",
      });
    }
  };

  /* ---------- Swipe delete ---------- */
  const renderRightActions = (item: DeliveryNotification) => (
    <TouchableOpacity
      style={styles.swipeDelete}
      onPress={() => handleDeleteWithUndo(item)}
    >
      <Ionicons name="trash-outline" size={22} color="#FFF" />
      <Text style={styles.swipeText}>Delete</Text>
    </TouchableOpacity>
  );

  /* ---------- Render item ---------- */
  const renderItem = ({ item }: { item: DeliveryNotification }) => (
    <Swipeable
      overshootRight={false}
      renderRightActions={() => renderRightActions(item)}
    >
      <TouchableOpacity
        style={[styles.card, !item.read && styles.unreadCard]}
        activeOpacity={0.85}
        onPress={() => {
          if (item.type === "order" && item.orderId) {
            openNotification(item);
          }
        }}
      >
        <View style={styles.iconCircle}>
          <Ionicons
            name={
              item.type === "order"
                ? "cube-outline"
                : "information-circle-outline"
            }
            size={20}
            color="#F97316"
          />
          {!item.read && <View style={styles.unreadDot} />}
        </View>

        <View style={styles.textBlock}>
          <Text
            style={[styles.title, !item.read && styles.unreadTitle]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text style={styles.message} numberOfLines={2}>
            {item.message}
          </Text>
          <Text style={styles.time}>
            {item.createdAt?.toDate
              ? getRelativeTime(item.createdAt.toDate())
              : ""}
          </Text>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );

  /* ---------- UI ---------- */
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
        <Text style={styles.loadingText}>Loading notifications…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#92400E" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Notifications</Text>

        {notifications.length > 0 && (
          <TouchableOpacity onPress={deleteAllNotifications}>
            <Ionicons name="trash-outline" size={22} color="#EF4444" />
          </TouchableOpacity>
        )}
      </View>

      {notifications.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name="notifications-off-outline"
            size={48}
            color="#FDBA74"
          />
          <Text style={styles.emptyTitle}>No notifications</Text>
          <Text style={styles.emptyText}>
            Delivery updates will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {undoItem && (
        <View style={styles.undoBar}>
          <Text style={styles.undoText}>Notification deleted</Text>
          <TouchableOpacity
            onPress={() => {
              if (undoTimer.current) {
                clearTimeout(undoTimer.current);
              }

              if (undoItem) {
                setNotifications((prev) => [undoItem, ...prev]);
              }

              setUndoItem(null);
            }}
          >
            <Text style={styles.undoAction}>UNDO</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

/* ---------- Styles ---------- */
const styles = StyleSheet.create({
  container: {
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
    marginTop: 12,
    color: "#6B7280",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginLeft: 12,
  },

  card: {
    flexDirection: "row",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  unreadCard: {
    borderColor: "#F97316",
  },

  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFEDD5",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  unreadDot: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#EF4444",
  },

  textBlock: { flex: 1 },
  title: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  unreadTitle: {
    fontWeight: "900",
  },
  message: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  time: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 4,
  },

  swipeDelete: {
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
    width: 90,
    marginBottom: 10,
    borderRadius: 16,
  },
  swipeText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },

  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginTop: 12,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 6,
  },
  undoBar: {
    position: "absolute",
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: "#111827",
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  undoText: {
    color: "#FFFFFF",
    fontSize: 14,
  },
  undoAction: {
    color: "#F97316",
    fontWeight: "800",
  },
});
