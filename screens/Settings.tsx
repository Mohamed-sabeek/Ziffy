// screens/Settings.tsx
import React, { useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";
import { auth, db } from "../firebaseConfig";
import {
  doc,
  getDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { Ionicons } from "@expo/vector-icons";
import { getStorage, ref, deleteObject } from "firebase/storage";
import { useFocusEffect } from "@react-navigation/native";
import { BackHandler } from "react-native";

export default function Settings({ navigation }: { navigation: any }) {
  const user = auth.currentUser;

  const showSimpleAlert = (title: string, message: string) => {
    Alert.alert(title, message, [{ text: "OK" }]);
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Do you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut(auth);
          } catch (error: any) {
            showSimpleAlert("Error", error.message || "Logout failed.");
          }
        },
      },
    ]);
  };
  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This will permanently delete your account and all data.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const user = auth.currentUser;
            if (!user) return;

            const uid = user.uid;

            try {
              const storage = getStorage();

              // 1️⃣ Delete profile image (if exists)
              const userDocRef = doc(db, "users", uid);
              const userSnap = await getDoc(userDocRef);

              if (userSnap.exists()) {
                const data = userSnap.data();
                if (data.photoUrl) {
                  const imageRef = ref(storage, data.photoUrl);
                  await deleteObject(imageRef).catch(() => {});
                }
              }

              // 2️⃣ Delete cart
              await deleteDoc(doc(db, "carts", uid)).catch(() => {});

              // 3️⃣ 🔥 DELETE ALL ADDRESSES (CORRECT WAY)
              const addressQuery = query(
                collection(db, "addresses"),
                where("userId", "==", uid),
              );

              const addressSnap = await getDocs(addressQuery);

              const deleteAddressPromises = addressSnap.docs.map((d) =>
                deleteDoc(doc(db, "addresses", d.id)),
              );

              await Promise.all(deleteAddressPromises);

              // 4️⃣ Delete user document
              await deleteDoc(doc(db, "users", uid));

              // 5️⃣ Delete auth account
              await user.delete();

              Alert.alert(
                "Account deleted",
                "Your account has been deleted successfully.",
              );
            } catch (error: any) {
              Alert.alert(
                "Error",
                error.message || "Could not delete account. Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  const openHelpCenter = () => {
    navigation.navigate("CustomerSupport");
  };

  const openPrivacyPolicy = () => {
    navigation.navigate("PrivacyPolicy");
  };

  const openTermsOfService = () => {
    navigation.navigate("Terms");
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back-outline" size={24} color="#92400E" />
          </TouchableOpacity>
          <Text style={styles.title}>Settings</Text>
          <View style={styles.headerSpacer} />
        </View>
        {/* Help & Legal */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Help & Legal</Text>

          <TouchableOpacity style={styles.optionRow} onPress={openHelpCenter}>
            <Ionicons name="help-circle-outline" size={24} color="#F97316" />
            <Text style={styles.optionText}>Customer Support</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={20}
              color="#FED7AA"
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionRow}
            onPress={openPrivacyPolicy}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={24}
              color="#F59E0B"
            />
            <Text style={styles.optionText}>Privacy Policy</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={20}
              color="#FED7AA"
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionRow}
            onPress={openTermsOfService}
          >
            <Ionicons name="document-text-outline" size={24} color="#92400E" />
            <Text style={styles.optionText}>Terms of Service</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={20}
              color="#FED7AA"
            />
          </TouchableOpacity>
        </View>

        {/* Danger Zone */}
        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>Danger Zone</Text>

          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color="#EF4444" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDeleteAccount}
          >
            <Ionicons name="trash-outline" size={24} color="#FFFFFF" />
            <Text style={styles.deleteText}>Delete Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    paddingTop: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
    paddingTop: 40,
    paddingBottom: 12,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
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
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    color: "#111827",
    flex: 1,
    marginLeft: 16,
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
  section: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 18,
    marginBottom: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 6,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 12,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#FFF7ED",
  },
  optionText: {
    fontSize: 16,
    color: "#111827",
    fontWeight: "600",
    flex: 1,
    marginLeft: 16,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#FFF7ED",
    justifyContent: "space-between",
  },
  toggleContent: {
    flex: 1,
    paddingRight: 10,
  },
  toggleTitle: {
    fontSize: 16,
    color: "#111827",
    fontWeight: "700",
    marginBottom: 2,
  },
  toggleSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
    lineHeight: 18,
  },
  dangerZone: {
    backgroundColor: "#FEF2F2",
    borderRadius: 20,
    padding: 20,
    marginTop: 8,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#FECACA",
    shadowColor: "#EF4444",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 6,
  },
  dangerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#991B1B",
    marginBottom: 16,
    textAlign: "center",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
    marginBottom: 12,
  },
  logoutText: {
    fontSize: 16,
    color: "#EF4444",
    fontWeight: "800",
    marginLeft: 16,
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: "#EF4444",
    borderRadius: 16,
  },
  deleteText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "900",
    marginLeft: 16,
  },
});
