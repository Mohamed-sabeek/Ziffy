import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  BackHandler,
} from "react-native";
import { auth, db } from "../firebaseConfig";
import {
  doc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";

interface Address {
  id: string;
  fullAddress: string;
  city: string;
  state: string;
  pincode: string;
  mobileNumber: string;
  district: string;
  isDefault: boolean;
  createdAt?: any;
}

import { SafeAreaView } from "react-native-safe-area-context";
import { orderBy } from "firebase/firestore";

export default function Addresses({ navigation }: { navigation: any }) {
  const user = auth.currentUser;
  useFocusEffect(
    React.useCallback(() => {
      if (!user) return;

      loadAddresses();

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          navigation.navigate("Profile");
          return true;
        },
      );

      return () => subscription.remove();
    }, [user, navigation]),
  );

  const [addresses, setAddresses] = useState<Address[]>([]);

  const [modal, setModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: "info" | "error" | "confirm";
    onConfirm?: () => void;
  }>({ visible: false, title: "", message: "", type: "info" });
  useEffect(() => {
    loadAddresses();
  }, [user]);

  const loadAddresses = async () => {
    if (!user) return;

    try {
      const q = query(
        collection(db, "addresses"),
        where("userId", "==", user.uid),
      );

      const snapshot = await getDocs(q);

      const list = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...d.data(),
        }))
        .sort((a: any, b: any) => {
          if (!a.createdAt || !b.createdAt) return 0;
          return a.createdAt.seconds - b.createdAt.seconds;
        });

      setAddresses(list as Address[]);
    } catch (e: any) {
      setModal({
        visible: true,
        title: "Error",
        message: e.message,
        type: "error",
      });
    }
  };

  const setDefaultAddress = async (id: string) => {
    if (addresses.length <= 1) {
      return;
    }

    try {
      const updated = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
      for (const a of updated) {
        await setDoc(
          doc(db, "addresses", a.id),
          { isDefault: a.isDefault },
          { merge: true },
        );
      }
      const selected = updated.find((a) => a.id === id);

      if (!selected || !user) return;

      await setDoc(
        doc(db, "users", user.uid),
        {
          defaultAddress: {
            addressId: id,
            ...selected,
            isDefault: true,
          },
        },
        { merge: true },
      );

      setAddresses(updated);

      setModal({
        visible: true,
        title: "Success",
        message: "Default address updated",
        type: "info",
      });
    } catch (e: any) {
      setModal({
        visible: true,
        title: "Error",
        message: e.message,
        type: "error",
      });
    }
  };

  const deleteAddress = (id: string) => {
    setModal({
      visible: true,
      title: "Delete address?",
      message: "This address will be removed permanently.",
      type: "confirm",
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, "addresses", id));
          // 🔥 ADD THIS PART
          const deleted = addresses.find((a) => a.id === id);

          if (deleted?.isDefault && addresses.length > 1 && user) {
            const nextDefault = addresses.find((a) => a.id !== id);

            if (nextDefault) {
              await setDoc(
                doc(db, "addresses", nextDefault.id),
                { isDefault: true },
                { merge: true },
              );

              await setDoc(
                doc(db, "users", user.uid),
                {
                  defaultAddress: {
                    addressId: nextDefault.id,
                    ...nextDefault,
                    isDefault: true,
                  },
                },
                { merge: true },
              );
            }
          }

          loadAddresses();
          setModal({
            visible: true,
            title: "Success",
            message: "Address deleted.",
            type: "info",
          });
        } catch (e: any) {
          setModal({
            visible: true,
            title: "Error",
            message: e.message,
            type: "error",
          });
        }
      },
    });
  };

  const dismissKeyboard = () => Keyboard.dismiss();

  const renderAddress = ({ item }: { item: Address }) => (
    <TouchableOpacity onPress={dismissKeyboard} activeOpacity={0.95}>
      <View
        style={[
          styles.addressCard,
          { borderColor: item.isDefault ? "#F97316" : "#FED7AA" },
        ]}
      >
        <View style={styles.addressHeader}>
          <Text style={styles.addressName}>Delivery Address</Text>
          {item.isDefault && (
            <View style={styles.defaultBadge}>
              <Text style={styles.defaultBadgeText}>DEFAULT</Text>
            </View>
          )}
        </View>
        <Text style={styles.addressLine}>{item.fullAddress}</Text>
        <Text style={styles.addressLocation}>
          {item.city}, {item.district}, {item.state} - {item.pincode}
        </Text>
        <View style={styles.phoneRow}>
          <Ionicons name="call-outline" size={16} color="#92400E" />
          <Text style={styles.addressPhone}>
            {item.mobileNumber || "Not set"}
          </Text>
        </View>

        <View style={styles.addressActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => setDefaultAddress(item.id)}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={16}
              color="#F97316"
            />
            <Text style={styles.actionBtnText}>Set Default</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() =>
              navigation.navigate("EditAddress", { address: item })
            }
          >
            <Ionicons name="create-outline" size={18} color="#F97316" />
            <Text style={styles.actionBtnText}>Edit</Text>
          </TouchableOpacity>
          {!item.isDefault && (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => deleteAddress(item.id)}
            >
              <Ionicons name="trash-outline" size={18} color="#EF4444" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyList = () => (
    <TouchableOpacity onPress={dismissKeyboard} activeOpacity={1}>
      <View style={styles.emptyContainer}>
        <Ionicons name="location-outline" size={64} color="#D1D5DB" />
        <Text style={styles.emptyTitle}>No addresses saved</Text>
        <Text style={styles.emptySubtitle}>
          Add your first delivery address
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.navigate("Profile")}
        >
          <Ionicons name="arrow-back-outline" size={24} color="#92400E" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>My Addresses</Text>
        <View style={styles.headerSpacer} />
      </View>
      {/* Service Area Notice */}
      <View style={styles.serviceNotice}>
        <Ionicons name="information-circle-outline" size={20} color="#92400E" />
        <Text style={styles.serviceNoticeText}>
          Currently we deliver only within Aranthangi (614616)
        </Text>
      </View>
      <TouchableOpacity
        style={styles.addAddressBtn}
        onPress={() => navigation.navigate("AddAddress")}
        activeOpacity={0.9}
      >
        <Ionicons name="add-circle-outline" size={28} color="#F97316" />
        <Text style={styles.addAddressText}>Add New Address</Text>
      </TouchableOpacity>

      {/* List */}
      <FlatList
        data={addresses}
        keyExtractor={(item) => item.id}
        renderItem={renderAddress}
        ListEmptyComponent={renderEmptyList}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />

      {/* Custom Modal */}
      {modal.visible && (
        <Modal
          transparent
          animationType="fade"
          visible={modal.visible}
          onRequestClose={() => setModal((m) => ({ ...m, visible: false }))}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setModal((m) => ({ ...m, visible: false }))}
          >
            <Pressable style={styles.modalCard} onPress={() => {}}>
              <Text style={styles.modalTitle}>{modal.title}</Text>
              <Text style={styles.modalMessage}>{modal.message}</Text>

              <View style={styles.modalButtonsRow}>
                {modal.type === "confirm" && (
                  <TouchableOpacity
                    style={styles.modalSecondaryBtn}
                    onPress={() => setModal((m) => ({ ...m, visible: false }))}
                  >
                    <Text style={styles.modalSecondaryText}>Cancel</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.modalPrimaryBtn}
                  onPress={() => {
                    const fn = modal.onConfirm;
                    setModal((m) => ({ ...m, visible: false }));
                    if (modal.type === "confirm" && fn) fn();
                  }}
                >
                  <Text style={styles.modalPrimaryText}>
                    {modal.type === "confirm" ? "Yes" : "OK"}
                  </Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    flex: 1,
    marginLeft: 16,
  },
  headerSpacer: { width: 48 },
  addAddressBtn: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    margin: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 8,
  },
  addAddressText: {
    marginLeft: 16,
    fontSize: 17,
    fontWeight: "700",
    color: "#92400E",
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 28,
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  formTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 20,
    textAlign: "center",
  },
  locationInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "#FED7AA",
  },
  locationText: {
    fontSize: 15,
    color: "#92400E",
    fontWeight: "700",
    marginLeft: 12,
  },
  input: {
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    padding: 18,
    fontSize: 17,
    borderWidth: 2,
    borderColor: "#FED7AA",
    marginBottom: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  inputEmpty: {
    borderColor: "#F97316",
  },
  inputError: {
    borderColor: "#EF4444",
    backgroundColor: "#FEF2F2",
  },
  formButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    marginRight: 12,
    borderWidth: 2,
    borderColor: "#FED7AA",
  },
  cancelBtnText: {
    color: "#92400E",
    fontSize: 17,
    fontWeight: "700",
  },
  saveBtn: {
    flex: 1,
    backgroundColor: "#F97316",
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    marginLeft: 12,
    shadowColor: "#F97316",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 12,
  },
  saveBtnDisabled: {
    backgroundColor: "#FED7AA",
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  addressCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  addressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  addressName: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },
  defaultBadge: {
    backgroundColor: "#F97316",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: "#F97316",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  defaultBadgeText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  addressLine: {
    fontSize: 16,
    color: "#374151",
    lineHeight: 24,
    marginBottom: 8,
  },
  addressLocation: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "600",
    marginBottom: 12,
  },
  addressActions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8, // ⬅ smaller height
    paddingHorizontal: 12, // ⬅ smaller width
    backgroundColor: "#FFF7ED",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
    marginRight: 8,
  },

  actionBtnText: {
    marginLeft: 6,
    fontSize: 13, // ⬅ smaller text
    color: "#92400E",
    fontWeight: "700",
  },

  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#FEF2F2",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#FECACA",
    flex: 1,
  },
  listContainer: {
    flexGrow: 1,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    marginTop: 24,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFF7ED",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    elevation: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 16,
  },
  modalButtonsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  modalSecondaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    marginRight: 12,
  },
  modalSecondaryText: {
    color: "#92400E",
    fontWeight: "700",
  },
  modalPrimaryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#F97316",
  },
  modalPrimaryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  serviceNotice: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    marginHorizontal: 20,
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  serviceNoticeText: {
    marginLeft: 10,
    fontSize: 14,
    color: "#92400E",
    fontWeight: "600",
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  addressPhone: {
    marginLeft: 8,
    fontSize: 16,
    color: "#92400E",
    fontWeight: "600",
  },
});
