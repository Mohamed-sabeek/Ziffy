// screens/NotificationsManager.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Swipeable } from "react-native-gesture-handler";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  QueryDocumentSnapshot,
  deleteDoc,
  doc,
  writeBatch,
  getDocs,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { useAuth } from "../contexts/AuthContext";

function formatRelativeTime(createdAt: any): string {
  if (!createdAt?.toDate) return "";

  const now = new Date();
  const time = createdAt.toDate();
  const diffMs = now.getTime() - time.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);

  if (diffSec < 30) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHr < 24)
    return time.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

  return (
    time.toLocaleDateString() +
    " " +
    time.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  );
}

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  time: string;
  type: "order" | "promo" | "info" | "stock";
  read?: boolean;
  orderId?: string;
  orderType?: "grocery";
  target?: "cancelled";
  targetTab?:
    | "pending"
    | "preparing"
    | "on_the_way"
    | "delivered"
    | "cancelled";
};

export default function NotificationsManager({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) {
  const { user } = useAuth();
  const managerId = user?.uid;
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [undoItem, setUndoItem] = useState<NotificationItem | null>(null);
  const undoTimer = React.useRef<number | null>(null);

  useEffect(() => {
    if (!managerId) return;

    const q = query(
      collection(db, "managerNotifications"),
      where("recipientId", "==", managerId),
      where("orderType", "==", "grocery"),
      orderBy("createdAt", "desc"),
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setLoading(false);

      const data: NotificationItem[] = [];
      snapshot.forEach((doc: QueryDocumentSnapshot) => {
        const notif = doc.data();

        data.push({
          id: doc.id,
          title: notif.title || "Notification",
          message: notif.message || "",
          time: formatRelativeTime(notif.createdAt),
          type: notif.type || "info",
          read: notif.read || false,
          orderId: notif.orderId,
          orderType: notif.orderType,
          target: notif.target,
          targetTab: notif.targetTab,
        });
      });

      setNotifications(data);
    });

    return () => unsubscribe();
  }, [managerId]);

  // Auto delete after 30 days
  useEffect(() => {
    if (!managerId) return;

    const autoDeleteOld = async () => {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 30);

      const q = query(
        collection(db, "managerNotifications"),
        where("recipientId", "==", managerId),
        where("orderType", "==", "grocery"),
        where("createdAt", "<", cutoff),
      );

      const snap = await getDocs(q);
      if (snap.empty) return;

      const batch = writeBatch(db);
      snap.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
    };

    autoDeleteOld();
  }, [managerId]);

  const deleteAllNotifications = async () => {
    if (!managerId) return;

    Alert.alert(
      "Delete all notifications",
      "This will remove all notifications permanently.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete All",
          style: "destructive",
          onPress: async () => {
            const q = query(
              collection(db, "managerNotifications"),
              where("recipientId", "==", managerId),
              where("orderType", "==", "grocery"),
            );

            const snap = await getDocs(q);
            if (snap.empty) return;

            const batch = writeBatch(db);
            snap.forEach((docSnap) => {
              batch.delete(docSnap.ref);
            });

            await batch.commit();
          },
        },
      ],
    );
  };

  const handleDeleteWithUndo = (item: NotificationItem) => {
    // Remove immediately from UI
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));

    setUndoItem(item);

    undoTimer.current = setTimeout(async () => {
      try {
        await deleteDoc(doc(db, "managerNotifications", item.id));
      } catch {}
      setUndoItem(null);
    }, 4000);
  };

  const renderItem = ({ item }: { item: NotificationItem }) => (
    <Swipeable
      overshootRight={false}
      renderRightActions={() => (
        <TouchableOpacity
          style={styles.swipeDelete}
          onPress={() => handleDeleteWithUndo(item)}
        >
          <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      )}
    >
      <TouchableOpacity
        style={[styles.card, item.read && styles.readCard]}
        activeOpacity={0.9}
        onPress={() => {
          if (!item.orderId) return;

          // ✅ Cancelled order → CancelledOrders page
          if (item.targetTab === "cancelled") {
            navigation.navigate("CancelledOrders");
            return;
          }

          navigation.navigate("OrderManagement", {
            orderId: item.orderId,
            forceTab: item.targetTab,
          });
        }}
      >
        <View style={styles.iconCircle}>
          <Ionicons name="receipt-outline" size={20} color="#F97316" />
        </View>

        <View style={styles.textBlock}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.cardMessage} numberOfLines={2}>
            {item.message}
          </Text>
          <Text style={styles.cardTime}>{item.time}</Text>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );

  const isEmpty = notifications.length === 0 && !loading;

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("ManagerDashboard");
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={22} color="#92400E" />
        </TouchableOpacity>
        <Text style={styles.title}>Notifications </Text>
        <TouchableOpacity onPress={deleteAllNotifications}>
          <Ionicons name="trash-outline" size={22} color="#EF4444" />
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#F97316" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : isEmpty ? (
        <View style={styles.emptyWrapper}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="notifications-outline" size={40} color="#FDBA74" />
          </View>
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptySubtitle}>
            New orders appear here automatically.
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF7ED" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 6,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: "900",
    color: "#111827",
    marginLeft: 12,
  },
  headerRightSpacer: { width: 44 },
  swipeDelete: {
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: 20,
    marginBottom: 10,
    borderRadius: 16,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 32,
    flexGrow: 1,
  },
  card: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  readCard: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  textBlock: { flex: 1 },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  cardMessage: { fontSize: 12, color: "#6B7280", marginBottom: 6 },
  cardTime: { fontSize: 11, color: "#9CA3AF", fontWeight: "600" },
  emptyWrapper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    shadowColor: "#FDBA74",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 10,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#6B7280",
    marginTop: 12,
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
