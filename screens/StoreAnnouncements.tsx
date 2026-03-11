// screens/StoreAnnouncements.tsx - Manager creates store announcements
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { db } from "../firebaseConfig";
import { sendPushToAnyUser } from "../utils/sendPush";
import {
  collection,
  addDoc,
  getDocs,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  where,
} from "firebase/firestore";

type Announcement = {
  id: string;
  title: string;
  message: string;
  createdAt: any;
};

export default function StoreAnnouncements({
  navigation,
}: {
  navigation: any;
}) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, "announcements"),
      orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: Announcement[] = snapshot.docs
        .filter((docSnap) => !docSnap.data().deleted)
        .map((docSnap) => ({
          id: docSnap.id,
          title: docSnap.data().title || "",
          message: docSnap.data().message || "",
          createdAt: docSnap.data().createdAt,
        }));
      setAnnouncements(list);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const handleSendAnnouncement = async () => {
    if (!title.trim() || !message.trim()) {
      Alert.alert("Error", "Please fill in both title and message.");
      return;
    }

    try {
      setSending(true);

      // A. Create announcement document
      await addDoc(collection(db, "announcements"), {
        title: title.trim(),
        message: message.trim(),
        createdAt: serverTimestamp(),
      });

      // B. Send to ALL CUSTOMERS only
      const usersSnap = await getDocs(
        query(collection(db, "users"), where("role", "==", "customer"))
      );

      if (usersSnap.size === 0) {
        Alert.alert(
          "Info",
          'No customers found with role "customer". Check Firestore user documents.'
        );
        return;
      }

      for (const user of usersSnap.docs) {
        const userId = user.id;

        // 1️⃣ In-app notification (already working)
        await addDoc(collection(db, `users/${userId}/userNotifications`), {
          title: "Store Update 📢",
          message: message.trim(),
          type: "announcement",
          read: false,
          createdAt: serverTimestamp(),
        });

        // 2️⃣ Expo push notification (NEW)
        sendPushToAnyUser(userId, "Store Update 📢", message.trim(), {
          type: "announcement",
        }).catch(() => {});
      }

      setTitle("");
      setMessage("");
      Alert.alert("Success", "Announcement sent to all users!");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setSending(false);
    }
  };

  const formatDate = (createdAt: any) => {
    if (createdAt?.toDate) {
      const dt = createdAt.toDate();
      return (
        dt.toLocaleDateString("en-IN") +
        " " +
        dt.toLocaleTimeString("en-IN", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true, // ✅ FORCE 12-HOUR
        })
      );
    }
    return "Unknown";
  };

  const deleteAnnouncement = async (id: string) => {
    Alert.alert(
      "Delete Announcement",
      "Are you sure you want to delete this announcement?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const { updateDoc, doc } = await import("firebase/firestore");
              await updateDoc(doc(db, "announcements", id), {
                deleted: true,
              });
            } catch (e: any) {
              Alert.alert("Error", e.message);
            }
          },
        },
      ]
    );
  };

  const renderAnnouncement = ({ item }: { item: Announcement }) => (
    <View style={styles.announcementCard}>
      <View style={styles.announcementHeader}>
        <Text style={styles.announcementTitle}>{item.title}</Text>
      </View>
      <Text style={styles.announcementMessage}>{item.message}</Text>
      <Text style={styles.announcementDate}>{formatDate(item.createdAt)}</Text>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.deleteBtn]}
          onPress={() => deleteAnnouncement(item.id)}
        >
          <Ionicons name="trash-outline" size={16} color="#EF4444" />
          <Text style={styles.deleteBtnText}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={22} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Store Announcements</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.container}>
        {/* Create Announcement Form */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>📢 Create New Announcement</Text>

          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Store Update, Special Offer"
            value={title}
            onChangeText={setTitle}
            maxLength={50}
          />

          <Text style={styles.label}>Message</Text>
          <TextInput
            style={[styles.input, styles.messageInput]}
            placeholder="e.g., Free delivery today! Order now."
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={200}
          />

          <TouchableOpacity
            style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
            onPress={handleSendAnnouncement}
            disabled={sending}
          >
            <Ionicons name="megaphone" size={20} color="#FFFFFF" />
            <Text style={styles.sendBtnText}>
              {sending ? "Sending..." : "Send to All Users"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Previous Announcements */}
        <Text style={styles.sectionTitle}>Previous Announcements</Text>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#F97316"
            style={{ marginTop: 20 }}
          />
        ) : (
          <FlatList
            data={announcements}
            keyExtractor={(item) => item.id}
            renderItem={renderAnnouncement}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No announcements yet</Text>
            }
            showsVerticalScrollIndicator={false}
          />
        )}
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
    padding: 16,
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: "#FFF7ED",
    color: "#111827",
  },
  messageInput: {
    height: 80,
    textAlignVertical: "top",
  },
  sendBtn: {
    flexDirection: "row",
    backgroundColor: "#F97316",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    shadowColor: "#F97316",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
  },
  sendBtnDisabled: {
    opacity: 0.6,
  },
  sendBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 12,
  },
  announcementCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#92400E",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  announcementHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  announcementTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  announcementMessage: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
    marginBottom: 8,
  },
  announcementDate: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 12,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    flex: 0.48,
    justifyContent: "center",
  },
  toggleBtn: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  toggleBtnText: {
    color: "#F97316",
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 4,
  },
  deleteBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  deleteBtnText: {
    color: "#EF4444",
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 4,
  },
  emptyText: {
    textAlign: "center",
    color: "#9CA3AF",
    fontSize: 16,
    marginTop: 40,
  },
});
