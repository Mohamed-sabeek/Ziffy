import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Alert } from "react-native";

export default function DeliveryOtpScreen({ route, navigation }: any) {
  const { orderId, deliveryId } = route.params;

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);

  // ✅ VERIFY DELIVERY OTP (ORDER-SPECIFIC)
  const verifyOtp = async () => {
    if (!otp || otp.length !== 6) {
      Alert.alert("Invalid OTP", "Enter valid 6-digit OTP");
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(
        "https://us-central1-sashan-1730060718.cloudfunctions.net/verifyDeliveryOtp",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            otp,
            deliveryId,
          }),
        }
      );

      if (!res.ok) {
        const msg = await res.text();
        Alert.alert("OTP Failed", msg);
        return;
      }

      Alert.alert("Success", "Order delivered successfully ✅");
      navigation.goBack();
    } catch (e) {
      Alert.alert("Error", "OTP verification failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        padding: 20,
        justifyContent: "center",
        backgroundColor: "#FFF7ED",
      }}
    >
      <Text
        style={{
          fontSize: 20,
          fontWeight: "800",
          marginBottom: 8,
          textAlign: "center",
        }}
      >
        Verify Delivery OTP
      </Text>

      <Text
        style={{
          fontSize: 14,
          color: "#6B7280",
          textAlign: "center",
          marginBottom: 20,
        }}
      >
        Enter the 6-digit OTP sent to the customer email
      </Text>

      <TextInput
        placeholder="Enter 6-digit OTP"
        keyboardType="number-pad"
        maxLength={6}
        value={otp}
        onChangeText={setOtp}
        style={{
          borderWidth: 1.5,
          borderColor: "#FED7AA",
          borderRadius: 12,
          padding: 14,
          fontSize: 18,
          letterSpacing: 6,
          textAlign: "center",
          backgroundColor: "#FFFFFF",
          marginBottom: 16,
        }}
      />

      <TouchableOpacity
        onPress={verifyOtp}
        disabled={loading}
        style={{
          backgroundColor: "#10B981",
          paddingVertical: 14,
          borderRadius: 12,
          opacity: loading ? 0.7 : 1,
        }}
      >
        <Text
          style={{
            color: "#FFFFFF",
            fontWeight: "800",
            fontSize: 16,
            textAlign: "center",
          }}
        >
          Verify & Deliver
        </Text>
      </TouchableOpacity>
    </View>
  );
}
