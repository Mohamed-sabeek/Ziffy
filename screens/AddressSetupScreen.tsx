import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
  BackHandler,
  ScrollView,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { auth, db } from "../firebaseConfig";
import { addDoc, collection, setDoc, doc, getDoc } from "firebase/firestore";

const COMMON_PLACES = [
  "Agni Bazaar",
  "Check Post",
  "L.N Puram",
  "Avuliya Nagar",
  "Periya Kadai Vithi",
  "Viramagali Amman Kovil",
  "XL Theater",
  "Bus Stand",
  "Kallichanthu",
  "Kalappa Kaadu",
];

function AddressSetupScreen({ navigation }: { navigation: any }) {
  const [selectedPlace, setSelectedPlace] = useState("");
  const [extraAddress, setExtraAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [mobileNumber, setMobileNumber] = useState("");

  // 🚫 Disable Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => saving,
    );
    return () => backHandler.remove();
  }, [saving]);

  const handleSave = async () => {

    if (!mobileNumber || mobileNumber.length !== 10) {
      Alert.alert(
        "Invalid mobile",
        "Please enter a valid 10-digit mobile number",
      );
      return;
    }

    if (!selectedPlace) {
      Alert.alert("Select area", "Please select your nearest area");
      return;
    }

    try {
      setSaving(true);

      const uid = auth.currentUser?.uid;
      if (!uid) {
        Alert.alert("Error", "User not logged in");
        return;
      }

      const userSnap = await getDoc(doc(db, "users", uid));
      if (userSnap.data()?.defaultAddress) {
        return;
      }

      const addressData = {
        userId: uid,
        mobileNumber,
        fullAddress: extraAddress
          ? `${selectedPlace}, ${extraAddress}`
          : selectedPlace,
        city: "Aranthangi",
        district: "Pudukkottai",
        state: "Tamil Nadu",
        pincode: "614616",
        isDefault: true,
        createdAt: new Date(),
      };

      // 1️⃣ Save in addresses collection
      const ref = await addDoc(collection(db, "addresses"), addressData);

      // 2️⃣ Save defaultAddress in users collection
      await setDoc(
        doc(db, "users", uid),
        {
          phone: mobileNumber,
          defaultAddress: {
            addressId: ref.id,
            ...addressData,
          },
        },
        { merge: true },
      );
      Alert.alert("Success", "Address saved successfully");
    } catch (error) {
      console.error("Address save error:", error);
      Alert.alert("Error", "Failed to save address. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Delivery Address</Text>
      <Text style={styles.subtitle}>
        We currently deliver only inside Aranthangi town limits
      </Text>

      {/* Fixed fields */}
      <View style={styles.fixedBox}>
        <Text style={styles.label}>City</Text>
        <Text style={styles.fixedValue}>Aranthangi</Text>

        <Text style={styles.label}>District</Text>
        <Text style={styles.fixedValue}>Pudukkottai</Text>

        <Text style={styles.label}>State</Text>
        <Text style={styles.fixedValue}>Tamil Nadu</Text>
      </View>

      <Text style={styles.label}>Mobile Number *</Text>
      <TextInput
        style={styles.input}
        placeholder="Eg: 9876543210"
        value={mobileNumber}
        onChangeText={setMobileNumber}
        keyboardType="phone-pad"
        maxLength={10}
        placeholderTextColor="#9CA3AF"
      />

      {/* Area dropdown */}
      <Text style={styles.label}>Nearest Area *</Text>
      <View style={styles.pickerWrapper}>
        <Picker
          selectedValue={selectedPlace}
          onValueChange={(value) => setSelectedPlace(value)}
        >
          <Picker.Item label="Select your area" value="" />
          {COMMON_PLACES.map((place) => (
            <Picker.Item key={place} label={place} value={place} />
          ))}
        </Picker>
      </View>

      {/* Optional address */}
      <Text style={styles.label}>House / Street / Landmark (optional)</Text>
      <TextInput
        style={styles.input}
        placeholder="Eg: Door No 12, near water tank"
        value={extraAddress}
        onChangeText={setExtraAddress}
        multiline
        placeholderTextColor="#9CA3AF"
      />

      {/* Save button */}
      <TouchableOpacity
        style={[styles.button, saving && styles.buttonDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.buttonText}>
          {saving ? "Saving..." : "Continue"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

export default AddressSetupScreen;

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#FFF7ED",
    padding: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 20,
  },
  fixedBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  label: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 6,
    marginTop: 10,
  },
  fixedValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 8,
  },
  pickerWrapper: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
    marginBottom: 14,
    overflow: "hidden",
  },
  input: {
    minHeight: 48,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    borderWidth: 1,
    borderColor: "#FED7AA",
    color: "#111827",
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#F97316",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
