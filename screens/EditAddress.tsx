// screens/EditAddress.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  BackHandler,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { db, auth } from "../firebaseConfig";
import { doc, setDoc } from "firebase/firestore";

type Address = {
  id: string;
  fullAddress: string;
  city: string;
  state: string;
  pincode: string;
  mobileNumber: string;
  district: string;
  isDefault: boolean;
};

export default function EditAddress({ navigation, route }: any) {
  const address: Address = route.params.address;

  const [fullAddress, setFullAddress] = useState(address.fullAddress);
  const [mobileNumber, setMobileNumber] = useState(address.mobileNumber);

  const hasChanges =
    fullAddress !== address.fullAddress ||
    mobileNumber !== address.mobileNumber;

  useEffect(() => {
    const backAction = () => {
      if (!hasChanges) {
        navigation.navigate("Addresses");
        return true;
      }

      Alert.alert(
        "Discard changes?",
        "You have unsaved changes. Do you want to discard them?",
        [
          { text: "No", style: "cancel" },
          {
            text: "Yes",
            style: "destructive",
            onPress: () => navigation.navigate("Addresses"),
          },
        ],
      );
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );

    return () => backHandler.remove();
  }, [hasChanges]);

  const [modal, setModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    isError?: boolean;
  }>({ visible: false, title: "", message: "", isError: false });

  const isValidPhone = (ph: string) => /^\d{10}$/.test(ph.replace(/\D/g, ""));

  const handleSave = async () => {
    if (
      !fullAddress.trim() ||
      !mobileNumber.trim() ||
      !isValidPhone(mobileNumber)
    ) {
      setModal({
        visible: true,
        title: "Error",
        message: "Please enter a valid address and 10-digit mobile number.",
        isError: true,
      });
      return;
    }

    try {
      const ref = doc(db, "addresses", address.id);
      await setDoc(
        ref,
        {
          fullAddress: fullAddress.trim(),
          mobileNumber: mobileNumber.trim(),
        },
        { merge: true },
      );

      // 🔥 ADD THIS PART
      if (address.isDefault) {
        await setDoc(
          doc(db, "users", auth.currentUser?.uid as string),
          {
            defaultAddress: {
              addressId: address.id,
              fullAddress: fullAddress.trim(),
              mobileNumber: mobileNumber.trim(),
              city: address.city,
              district: address.district,
              state: address.state,
              pincode: address.pincode,
              isDefault: true,
            },
          },
          { merge: true },
        );
      }

      setModal({
        visible: true,
        title: "Success",
        message: "Address updated successfully.",
        isError: false,
      });
    } catch (e: any) {
      setModal({
        visible: true,
        title: "Error",
        message: e.message || "Failed to update address.",
        isError: true,
      });
    }
  };

  const closeModalAndGoBackIfSuccess = () => {
    const wasError = modal.isError;
    setModal((m) => ({ ...m, visible: false }));
    if (!wasError) {
      navigation.navigate("Addresses");
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Edit Address</Text>
        <View style={{ width: 48 }} />
      </View>

      <View style={styles.formCard}>
        <Text style={styles.formTitle}>Update Address</Text>

        <View style={styles.locationInfo}>
          <Ionicons name="location" size={20} color="#92400E" />
          <Text style={styles.locationText}>
            {address.city}, {address.district}, {address.state} -{" "}
            {address.pincode}
          </Text>
        </View>

        <TextInput
          style={[styles.input, { height: 90 }]}
          placeholder="Full address (House no., Street, Landmark)"
          value={fullAddress}
          onChangeText={setFullAddress}
          multiline
          textAlignVertical="top"
          placeholderTextColor="#9CA3AF"
        />

        <TextInput
          style={styles.input}
          placeholder="Phone (10 digits)"
          value={mobileNumber}
          onChangeText={setMobileNumber}
          keyboardType="phone-pad"
          maxLength={10}
          placeholderTextColor="#9CA3AF"
        />

        <View style={styles.formButtons}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => {
              if (!hasChanges) {
                navigation.navigate("Addresses");
              } else {
                Alert.alert(
                  "Discard changes?",
                  "You have unsaved changes. Do you want to discard them?",
                  [
                    { text: "No", style: "cancel" },
                    {
                      text: "Yes",
                      style: "destructive",
                      onPress: () => navigation.navigate("Addresses"),
                    },
                  ],
                );
              }
            }}
          >
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.saveBtn,
              (!hasChanges || !isValidPhone(mobileNumber)) &&
                styles.saveBtnDisabled,
            ]}
            onPress={handleSave}
            disabled={!hasChanges || !isValidPhone(mobileNumber)}
          >
            <Text style={styles.saveBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Themed modal alert */}
      {modal.visible && (
        <Modal
          transparent
          animationType="fade"
          visible={modal.visible}
          onRequestClose={closeModalAndGoBackIfSuccess}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={closeModalAndGoBackIfSuccess}
          >
            <Pressable style={styles.modalCard} onPress={() => {}}>
              <Text style={styles.modalTitle}>{modal.title}</Text>
              <Text style={styles.modalMessage}>{modal.message}</Text>

              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={styles.modalPrimaryBtn}
                  onPress={closeModalAndGoBackIfSuccess}
                >
                  <Text style={styles.modalPrimaryText}>OK</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF7ED" },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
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
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    margin: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  formTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 20,
    textAlign: "center",
  },
  locationInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    padding: 12,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  locationText: {
    fontSize: 14,
    color: "#92400E",
    fontWeight: "600",
    marginLeft: 8,
  },
  input: {
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    borderWidth: 2,
    borderColor: "#FED7AA",
    marginBottom: 14,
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
    paddingVertical: 16,
    alignItems: "center",
    marginRight: 10,
    borderWidth: 2,
    borderColor: "#FED7AA",
  },
  cancelBtnText: {
    color: "#92400E",
    fontSize: 16,
    fontWeight: "700",
  },
  saveBtn: {
    flex: 1,
    backgroundColor: "#F97316",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginLeft: 10,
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
    fontSize: 16,
    fontWeight: "700",
  },

  // Modal styles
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
});
