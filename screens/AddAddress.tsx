import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  BackHandler,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { auth, db } from "../firebaseConfig";
import {
  addDoc,
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { serverTimestamp } from "firebase/firestore";

export default function AddAddress({ navigation }: any) {
  const user = auth.currentUser;

  const [name, setName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [phone, setPhone] = useState("");
  useFocusEffect(
    React.useCallback(() => {
      // 🔥 RESET FORM EVERY TIME SCREEN OPENS
      setName("");
      setFullAddress("");
      setPhone("");

      return () => {};
    }, [])
  );

  // fixed service area
  const CITY = "Aranthangi";
  const DISTRICT = "Pudukkottai";
  const STATE = "Tamil Nadu";
  const PINCODE = "614616";
  const confirmDiscard = () => {
    if (!name && !fullAddress && !phone) {
      navigation.navigate("Addresses");
      return;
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
      ]
    );
  };

  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        confirmDiscard();
        return true; // block default behavior
      };

      const sub = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress
      );

      return () => sub.remove();
    }, [name, fullAddress, phone])
  );

  const isValidPhone = (p: string) => /^\d{10}$/.test(p);
  const isFormValid =
    name.trim().length > 0 &&
    fullAddress.trim().length > 0 &&
    isValidPhone(phone);

  const handleSave = async () => {
    if (!user) return;

    try {
      // 🔥 check if this is the first address
      const q = query(
        collection(db, "addresses"),
        where("userId", "==", user.uid)
      );
      const snap = await getDocs(q);
      const isFirstAddress = snap.empty;

      const data = {
        userId: user.uid,
        name: name.trim(),
        fullAddress: fullAddress.trim(),
        phone,
        city: CITY,
        district: DISTRICT,
        state: STATE,
        pincode: PINCODE,
        isDefault: isFirstAddress,
        createdAt: serverTimestamp(),
      };

      const ref = await addDoc(collection(db, "addresses"), data);

      // sync default address to user
      if (isFirstAddress) {
        await setDoc(
          doc(db, "users", user.uid),
          {
            defaultAddress: {
              addressId: ref.id,
              ...data,
            },
          },
          { merge: true }
        );
      }

      navigation.navigate("Addresses");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Add Address</Text>
        <View style={{ width: 48 }} />
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>New Delivery Address</Text>

        <View style={styles.locationBox}>
          <Ionicons name="location" size={20} color="#92400E" />
          <Text style={styles.locationText}>
            {CITY}, {DISTRICT}, {STATE} - {PINCODE}
          </Text>
        </View>

        <TextInput
          style={styles.input}
          placeholder="Name (Home, Work, etc.)"
          value={name}
          onChangeText={setName}
          placeholderTextColor="#9CA3AF"
        />

        <TextInput
          style={[styles.input, { height: 90 }]}
          placeholder="Full address"
          value={fullAddress}
          onChangeText={setFullAddress}
          multiline
          textAlignVertical="top"
          placeholderTextColor="#9CA3AF"
        />

        <TextInput
          style={styles.input}
          placeholder="Phone (10 digits)"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          maxLength={10}
          placeholderTextColor="#9CA3AF"
        />

        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelBtn} onPress={confirmDiscard}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.saveBtn,
              !isFormValid && { backgroundColor: "#FED7AA" },
            ]}
            disabled={!isFormValid}
            onPress={handleSave}
          >
            <Text style={styles.saveText}>Save</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF7ED" },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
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
  },
  headerTitle: {
    flex: 1,
    marginLeft: 16,
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },

  card: {
    margin: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 20,
    textAlign: "center",
  },

  locationBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    padding: 14,
    borderRadius: 14,
    marginBottom: 20,
  },
  locationText: {
    marginLeft: 10,
    fontSize: 14,
    fontWeight: "700",
    color: "#92400E",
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

  actions: {
    flexDirection: "row",
    marginTop: 12,
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FED7AA",
    marginRight: 10,
  },
  cancelText: {
    color: "#92400E",
    fontWeight: "700",
  },
  saveBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    backgroundColor: "#F97316",
    marginLeft: 10,
  },
  saveText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
