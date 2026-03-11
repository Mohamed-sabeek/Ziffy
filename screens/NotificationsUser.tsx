// screens/NotificationsUser.tsx - ✅ LIVE FIRESTORE + UNREAD ORANGE + MARK READ! (TS FIXED)
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert, // ✅ ADDED MISSING IMPORT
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

function getRelativeTime(date: Date) {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHour < 24) return `${diffHour} hr ago`;
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay} days ago`;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: "order" | "promo" | "info" | "stock";
  read: boolean;
  orderId?: string;
  createdAt?: any;
};

export default function NotificationsUser({ navigation }: { navigation: any }) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentlyDeleted, setRecentlyDeleted] =
    useState<NotificationItem | null>(null);
  const undoTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const userId = auth.currentUser?.uid || "";

  // ✅ Single navigation function - no duplication
  const navigatingRef = React.useRef(false);
  const openOrderFromNotification = (item: NotificationItem) => {
    if (!item.orderId) return;

    const message = item.message.toLowerCase();

    // ❌ Cancelled → Orders page, cancelled tab
    if (message.includes("cancel")) {
      navigation.navigate("Orders", {
        forceTab: "cancelled",
        orderId: item.orderId,
      });
      return;
    }

    // ✅ Delivered → Orders page, delivered tab
    if (message.includes("deliver")) {
      navigation.navigate("Orders", {
        forceTab: "delivered",
        orderId: item.orderId,
      });
      return;
    }

    // 🔄 Default (pending / preparing / on the way)
    navigation.navigate("Orders", {
      orderId: item.orderId,
    });
  };

  // ✅ LIVE FIRESTORE SNAPSHOT - Unread first (orange), newest first
  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, `users/${userId}/userNotifications`),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setLoading(false);

      const data: NotificationItem[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as any),
      }));

      setNotifications(data);
    });
    return unsubscribe;
  }, [userId]);

  // Auto-delete old notifications
  useEffect(() => {
    if (!userId) return;

    const autoDeleteOldNotifications = async () => {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 30);

      const q = query(
        collection(db, `users/${userId}/userNotifications`),
        where("createdAt", "<", cutoff)
      );

      const snap = await getDocs(q);
      if (snap.empty) return;

      const batch = writeBatch(db);
      snap.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });

      await batch.commit();
    };

    setTimeout(() => {
      autoDeleteOldNotifications();
    }, 200);
  }, [userId]);

  // ✅ MARK AS READ on tap
  const markAsRead = async (id: string) => {
    const notificationRef = doc(db, `users/${userId}/userNotifications`, id);
    try {
      await updateDoc(notificationRef, { read: true });
    } catch {}
  };

  const deleteNotificationWithUndo = async (item: NotificationItem) => {
    try {
      // Remove from UI instantly
      setNotifications((prev) => prev.filter((n) => n.id !== item.id));

      // Store deleted item
      setRecentlyDeleted(item);

      // Start timer for permanent delete
      const timer = setTimeout(async () => {
        try {
          await deleteDoc(
            doc(db, `users/${userId}/userNotifications`, item.id)
          );
        } catch {}
        setRecentlyDeleted(null);
      }, 4000);

      undoTimer.current = timer;
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const undoDelete = async () => {
    if (!recentlyDeleted) return;

    if (undoTimer.current) clearTimeout(undoTimer.current);

    setNotifications((prev) =>
      [...prev, recentlyDeleted].sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      )
    );
    setRecentlyDeleted(null);
  };

  // ✅ DELETE ALL NOTIFICATIONS
  const deleteAllNotifications = async () => {
    Alert.alert(
      "Delete all notifications",
      "This will permanently remove all notifications. Are you sure?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete All",
          style: "destructive",
          onPress: async () => {
            try {
              const q = query(
                collection(db, `users/${userId}/userNotifications`)
              );

              const snap = await getDocs(q);

              if (snap.empty) {
                Alert.alert("Info", "No notifications to delete");
                return;
              }

              const batch = writeBatch(db);
              snap.forEach((docSnap) => {
                batch.delete(docSnap.ref);
              });

              await batch.commit();
            } catch (e: any) {
              Alert.alert("Error", e.message);
            }
          },
        },
      ]
    );
  };

  // Render swipe delete action
  const renderRightActions = (item: NotificationItem) => (
    <TouchableOpacity
      style={styles.swipeDelete}
      onPress={() => deleteNotificationWithUndo(item)}
    >
      <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
      <Text style={styles.swipeDeleteText}>Delete</Text>
    </TouchableOpacity>
  );

  const renderItem = ({ item }: { item: NotificationItem }) => (
    <Swipeable
      overshootRight={false}
      renderRightActions={() => renderRightActions(item)}
    >
      <TouchableOpacity
        style={[styles.card, !item.read && styles.unreadCard]}
        activeOpacity={0.8}
        onPress={async () => {
          if (!item.read) {
            await markAsRead(item.id);
          }
          if (item.orderId) {
            openOrderFromNotification(item);
          }
        }}
      >
        <View style={styles.iconCircle}>
          <Ionicons
            name={
              item.type === "order"
                ? "receipt-outline"
                : item.type === "promo"
                ? "pricetag-outline"
                : item.type === "stock"
                ? "archive-outline"
                : "information-circle-outline"
            }
            size={20}
            color="#F97316"
          />
          {!item.read && <View style={styles.unreadDot} />}
        </View>
        <View style={styles.textBlock}>
          <Text
            style={[styles.cardTitle, !item.read && styles.unreadTitle]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text style={styles.cardMessage} numberOfLines={2}>
            {item.message}
          </Text>
          <Text style={styles.cardTime}>
            {item.createdAt?.toDate
              ? getRelativeTime(item.createdAt.toDate())
              : ""}
          </Text>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.reset({
  index: 0,
  routes: [{ name: "UserBottomTabs" }],
});

    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F97316" />
        <Text style={styles.loadingText}>Loading notifications...</Text>
      </View>
    );
  }

  const isEmpty = notifications.length === 0;
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <View style={styles.container}>
      {/* Header with unread badge */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={22} color="#92400E" />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
        {/* ✅ DELETE ALL BUTTON */}
        {notifications.length > 0 && (
          <TouchableOpacity
            onPress={deleteAllNotifications}
            style={styles.clearAllBtn}
          >
            <Ionicons name="trash-outline" size={20} color="#EF4444" />
          </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      {isEmpty ? (
        <View style={styles.emptyWrapper}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="notifications-outline" size={40} color="#FDBA74" />
          </View>
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptySubtitle}>
            Order updates, promotions, and stock alerts will appear here.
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

      {/* Undo bar */}
      {recentlyDeleted && (
        <View style={styles.undoBar}>
          <Text style={styles.undoText}>Notification deleted</Text>
          <TouchableOpacity onPress={undoDelete}>
            <Text style={styles.undoBtn}>UNDO</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF7ED" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "500",
  },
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
  clearAllBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  titleContainer: {
    flex: 1,
    marginLeft: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: "#111827",
  },
  unreadBadge: {
    backgroundColor: "#F97316",
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    marginLeft: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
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
  unreadCard: {
    borderColor: "#F97316",
    shadowColor: "#F97316",
    shadowOpacity: 0.2,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    position: "relative",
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
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  unreadTitle: {
    fontWeight: "900",
  },
  cardMessage: { fontSize: 12, color: "#6B7280", marginBottom: 6 },
  orderLink: {
    marginBottom: 4,
  },
  orderLinkText: {
    fontSize: 12,
    color: "#F97316",
    fontWeight: "600",
  },
  cardTime: { fontSize: 11, color: "#9CA3AF", fontWeight: "600" },
  swipeDelete: {
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
    width: 90,
    marginBottom: 10,
    borderRadius: 16,
  },
  swipeDeleteText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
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
  undoBtn: {
    color: "#F97316",
    fontSize: 14,
    fontWeight: "800",
  },
});
