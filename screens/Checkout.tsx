// screens/Checkout.tsx - ✅ LIVE FIRESTORE NOTIFICATIONS + PUSH + MANAGER 🔔! (FULLY TYPED & FIXED)
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useRoute } from "@react-navigation/native";
import { db, auth } from "../firebaseConfig";
import { useFoodCart } from "../contexts/FoodCartContext";
import { useGroceryCart } from "../contexts/GroceryCartContext";
import { useActiveCart } from "../contexts/ActiveCartContext";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  updateDoc,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { isServiceAvailable } from "../utils/serviceArea";
import { sendPushToUser, sendPushToAnyUser } from "../utils/sendPush";

// ✅ TYPE DEFINITIONS
interface CheckoutRouteParams {
  shopId?: string;
}

// ✅ Creates LIVE Firestore notification (shows instantly in NotificationsUser)
async function createOrderNotification(
  userId: string,
  orderId: string,
  orderTotal: number,
  orderType: "food" | "grocery",
): Promise<void> {
  try {
    await addDoc(collection(db, `users/${userId}/userNotifications`), {
      title: "Order placed successfully ✅",
      message:
        orderType === "food"
          ? `Your food order worth ₹${orderTotal} is being prepared 🍽️`
          : `Your groceries worth ₹${orderTotal} are being prepared 🛒`,
      type: "order" as const,
      read: false,
      createdAt: serverTimestamp(),
      orderId,
    });
  } catch (e) {
    console.log("Push error:", e);
  }
}

export default function Checkout({ navigation }: { navigation: any }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [placing, setPlacing] = useState(false);
  const [useDefaultAddress, setUseDefaultAddress] = useState(true);
  const [defaultAddress, setDefaultAddress] = useState<any>(null);
  const [loadingDefault, setLoadingDefault] = useState(true);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const foodCart = useFoodCart();
  const groceryCart = useGroceryCart();
  const { activeCartType, clearActiveCart } = useActiveCart();

  const items = activeCartType === "food" ? foodCart.items : groceryCart.items;
  const orderType = activeCartType;
  const managerId = items[0]?.managerId || null;

  // ✅ AUTO-LOAD DEFAULT ADDRESS
  useEffect(() => {
    loadDefaultAddress();
  }, []);

  const loadDefaultAddress = async () => {
    try {
      setLoadingDefault(true);
      const user = auth.currentUser;
      if (!user) return;

      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) return;

      // ✅ DEFINE userData HERE
      const userData = userSnap.data();
      const defaultAddr = userData.defaultAddress;

      if (defaultAddr) {
        setDefaultAddress(defaultAddr);
        setName(userData.name || "");
        setPhone(defaultAddr.phone || userData.phone || "");
        setAddress(defaultAddr.fullAddress || "");
      }
      if (userData.email) {
  setEmail(userData.email);
}
    } catch (e) {
      console.log("Failed to load default address", e);
    } finally {
      setLoadingDefault(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (placing) return;

    if (!name || !phone || !email) {
  setInlineError("Please fill in name, phone number and email.");
  return;
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
if (!emailRegex.test(email)) {
  setInlineError("Please enter a valid email address.");
  return;
}

    if (!useDefaultAddress && !address) {
      setInlineError("Please enter a delivery address.");
      return;
    }

    setInlineError(null);

    const phoneDigitsOnly = phone.trim().replace(/\D/g, "");
    if (!/^\d{10}$/.test(phoneDigitsOnly)) {
      setInlineError("Phone number must be exactly 10 digits.");
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      Alert.alert("Error", "You must be logged in to place an order.");
      return;
    }
    // 🚫 BLOCK CHECKOUT IF NO SAVED ADDRESS
    if (useDefaultAddress && !defaultAddress) {
      Alert.alert(
        "Address Required",
        "Please add a delivery address before placing an order.",
      );
      return;
    }

    // 📍 Decide final address (default or manual)
    // 📍 Decide final address (default or manual)
    const finalAddressText =
      useDefaultAddress && defaultAddress
        ? `${defaultAddress.fullAddress}, ${defaultAddress.city}, ${defaultAddress.district}, ${defaultAddress.state} - ${defaultAddress.pincode}`
        : `${address}, Aranthangi, Pudukkottai, Tamil Nadu - 614616`;

    const finalCity = "Aranthangi";
    const finalPincode = "614616";

    // 🚫 SERVICE AREA CHECK
    const canDeliver = isServiceAvailable(
      finalAddressText,
      finalPincode,
      finalCity,
    );

    if (!canDeliver) {
      Alert.alert(
        "Service Unavailable",
        "Sorry, we currently deliver only within Aranthangi.",
      );
      setPlacing(false);
      return; // ⛔ STOP ORDER HERE
    }

    try {
      setPlacing(true);
      const finalOrderType = orderType as "food" | "grocery";

      if (!items || items.length === 0) {
        Alert.alert("Cart Empty", "Your cart is empty.");
        setPlacing(false);
        return;
      }

      const activeItemsType = items[0]?.itemType;

      if (finalOrderType !== activeItemsType) {
        Alert.alert(
          "Cart Error",
          "Your cart contains items from a different category. Please clear the cart.",
        );
        setPlacing(false);
        return;
      }

      // 🔐 BOTH food & grocery MUST have managerId
      if (!managerId) {
        Alert.alert(
          "Product error",
          "This product is not linked to a manager. Please contact support.",
        );
        setPlacing(false);
        return;
      }

      // ✅ 2) Validate stock (FIXED)
      for (const item of items) {
        const productRef = doc(
          db,
          finalOrderType === "food" ? "food_products" : "products",
          item.id,
        );

        const snap = await getDoc(productRef);

        if (!snap.exists()) {
          Alert.alert("Error", `"${item.name}" is no longer available.`);
          setPlacing(false);
          return;
        }

        // 🍽️ FOOD availability check
        if (finalOrderType === "food") {
          if (snap.data().available !== true) {
            Alert.alert(
              "Unavailable",
              `"${item.name}" is currently unavailable.`,
            );
            setPlacing(false);
            return;
          }
        }

        // 🛒 GROCERY stock check (🔥 THIS WAS MISSING)
        if (finalOrderType === "grocery") {
          const stock = snap.data().stockPerUnit ?? 0;
          if (stock < item.quantity) {
            Alert.alert(
              "Out of stock",
              `"${item.name}" has insufficient stock.`,
            );
            setPlacing(false);
            return;
          }
        }
      }

      // ✅ 3) Compute total (CORRECT)
      const computedTotal = items.reduce(
        (sum: number, it: any) => sum + it.price * it.quantity,
        0,
      );

      // ✅ NORMALIZE ITEMS (MUST BE ABOVE addDoc)
      const cleanItems = items.map((item: any) => ({
        id: item.id,
        name: item.name,
        unit: item.unit ?? "piece",
        quantityInUnit: Number(item.quantity),
        pricePerUnit: Number(item.price),
      }));

      // ⬇️ continue order creation below (unchanged)

      // 5) Create order - CLEAN ARCHITECTURE!
      const orderRef = await addDoc(collection(db, "orders"), {
        userId: user.uid,
        managerId: managerId,
        items: cleanItems,
        totalAmount: computedTotal,
        customerName: name,
        phone: `+91${phoneDigitsOnly}`,
        email: email || "",
        address:
          useDefaultAddress && defaultAddress
            ? `${defaultAddress.fullAddress}, ${defaultAddress.city}, ${defaultAddress.district}, ${defaultAddress.state} - ${defaultAddress.pincode}`
            : address,
        orderType: finalOrderType, // ✅ ONLY THIS
        status: "pending",
        createdAt: serverTimestamp(),
        deliveryId: null,
        deliveryName: "",
      });

      // 🔔 MANAGER NOTIFICATION (NEW ORDER) - Only for food orders with managerId
      const managerRecipientId = managerId; // manager UID (food or grocery)

      if (managerRecipientId) {
        const managerNotificationCollection =
          finalOrderType === "food"
            ? "foodManagerNotifications"
            : "managerNotifications";

        await addDoc(collection(db, managerNotificationCollection), {
          recipientId: managerRecipientId,
          orderType: finalOrderType,
          type: "order_placed",
          title:
            finalOrderType === "food"
              ? "New Food Order 🍽️"
              : "New Grocery Order 🛒",
          message:
            finalOrderType === "food"
              ? `New food order placed by ${name}`
              : `New grocery order placed by ${name}`,
          orderId: orderRef.id,
          targetTab: "pending",
          read: false,
          deleted: false,
          createdAt: serverTimestamp(),
        });

        sendPushToAnyUser(
          managerRecipientId,
          finalOrderType === "food"
            ? "New Food Order 🍽️"
            : "New Grocery Order 🛒",
          `New order placed by ${name}`,
          {
            orderId: orderRef.id,
            screen:
              finalOrderType === "food"
                ? "FoodOrderManagement"
                : "OrderManagement",
            type: "order_received",
          },
        );
      }

      // ✅ LIVE FIRESTORE NOTIFICATION
      await createOrderNotification(
        user.uid,
        orderRef.id,
        computedTotal,
        finalOrderType,
      );
      sendPushToUser(
        user.uid,
        "Order Placed 🎉",
        finalOrderType === "food"
          ? "Your food order is being prepared 🍽️"
          : "Your grocery order is being prepared 🛒",
        {
          orderId: orderRef.id,
          screen: "Orders",
          type: "order_placed",
        },
      );

      // 6) Decrement stock (grocery only)
      if (finalOrderType === "grocery") {
        for (const item of items) {
          const productRef = doc(db, "products", item.id);

          const snap = await getDoc(productRef);
          if (snap.exists()) {
            const currentStock = snap.data().stockPerUnit ?? 0;
            await updateDoc(productRef, {
              stockPerUnit: Math.max(currentStock - item.quantity, 0),
            });
          }
        }
      }

      // 7) Clear cart
      foodCart.clearCart();
      groceryCart.clearCart();
      clearActiveCart();
      Alert.alert(
        "Order Placed ✅",
        `Your order has been placed successfully!\n\nOrder ID: ${orderRef.id.slice(-6)}`,
      );

      navigation.navigate("Orders");
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.screen}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back-outline" size={24} color="#92400E" />
          </TouchableOpacity>
          <Text style={styles.title}>Checkout</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Inline Error */}
        {inlineError && (
          <View style={styles.inlineErrorCard}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color="#B45309"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.inlineErrorText}>{inlineError}</Text>
          </View>
        )}

        {/* Main Card */}
        <View style={styles.cardShell}>
          <Text style={styles.sectionTitle}>Delivery Details</Text>

          {/* Name */}
          <View style={styles.inputGroup}>
            <View style={styles.inputRow}>
              <Ionicons name="person-outline" size={20} color="#D1D5DB" />
              <TextInput
                style={styles.input}
                placeholder="Full name"
                value={name}
                onChangeText={setName}
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>
          {/* Email */}
<View style={styles.inputGroup}>
  <View style={styles.inputRow}>
    <Ionicons name="mail-outline" size={20} color="#D1D5DB" />
    <TextInput
      style={styles.input}
      placeholder="Email (for OTP & receipt)"
      value={email}
      onChangeText={setEmail}
      keyboardType="email-address"
      autoCapitalize="none"
      placeholderTextColor="#9CA3AF"
    />
  </View>
</View>


          {/* Phone */}
          <View style={styles.inputGroup}>
            <View style={styles.inputRow}>
              <Ionicons name="call-outline" size={20} color="#D1D5DB" />
              <TextInput
                style={styles.input}
                placeholder="Phone number (10 digits)"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                maxLength={10}
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>

          {/* Default Address Section */}
          <View style={styles.addressSection}>
            {loadingDefault ? (
              <View style={styles.loadingAddress}>
                <Ionicons name="location-outline" size={20} color="#D1D5DB" />
                <Text style={styles.loadingText}>Loading saved address...</Text>
              </View>
            ) : defaultAddress ? (
              <>
                <TouchableOpacity
                  style={styles.defaultAddressCard}
                  onPress={() => setUseDefaultAddress(true)}
                >
                  <View style={styles.defaultAddressContent}>
                    <Ionicons name="home" size={20} color="#22C55E" />
                    <View style={styles.defaultAddressInfo}>
                      <Text style={styles.defaultAddressName}>
                        {defaultAddress.name}
                      </Text>
                      <Text style={styles.defaultAddressLine}>
                        {defaultAddress.fullAddress}
                      </Text>
                      <Text style={styles.defaultAddressLocation}>
                        {defaultAddress.city}, {defaultAddress.district},{" "}
                        {defaultAddress.state} - {defaultAddress.pincode}
                      </Text>
                    </View>
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                    </View>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.toggleButton}
                  onPress={() => setUseDefaultAddress(!useDefaultAddress)}
                >
                  <Ionicons
                    name={useDefaultAddress ? "pencil" : "home"}
                    size={20}
                    color="#F97316"
                  />
                  <Text style={styles.toggleButtonText}>
                    {useDefaultAddress
                      ? "Use different address"
                      : "Use saved address"}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <Text style={styles.noAddressText}>
                No saved addresses. Add one in Settings.
              </Text>
            )}

            {/* Custom Address */}
            {!useDefaultAddress && (
              <View style={styles.inputGroup}>
                <View style={styles.inputRow}>
                  <Ionicons name="location-outline" size={20} color="#D1D5DB" />
                  <TextInput
                    style={[styles.input, styles.addressInput]}
                    placeholder="Enter full delivery address"
                    value={address}
                    onChangeText={setAddress}
                    multiline
                    textAlignVertical="top"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </View>
            )}
          </View>

          {/* Payment */}
          <View style={styles.paymentRow}>
            <Ionicons name="cash-outline" size={20} color="#F97316" />
            <Text style={styles.paymentText}>Cash on Delivery</Text>
          </View>
        </View>

        {/* Place Order Button */}
        <TouchableOpacity
          style={[
            styles.placeOrderBtn,
            placing && styles.placeOrderBtnDisabled,
          ]}
          onPress={handlePlaceOrder}
          disabled={
            placing || loadingDefault || (!defaultAddress && useDefaultAddress)
          }
        >
          <Text style={styles.placeOrderBtnText}>
            {placing ? "Placing Order..." : "Place Order (Cash on Delivery)"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: 100,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
    textAlign: "center",
  },
  placeholder: {
    width: 40,
    height: 40,
  },
  inlineErrorCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 13,
    color: "#92400E",
    fontWeight: "500",
  },
  cardShell: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 20,
    marginBottom: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFF7ED",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
    marginLeft: 12,
    paddingTop: 2,
  },
  addressInput: {
    minHeight: 100,
    maxHeight: 120,
  },
  addressSection: {
    marginBottom: 16,
  },
  loadingAddress: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  loadingText: {
    marginLeft: 12,
    fontSize: 15,
    color: "#92400E",
  },
  defaultAddressCard: {
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "#22C55E",
  },
  defaultAddressContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  defaultAddressInfo: {
    flex: 1,
    marginLeft: 12,
  },
  defaultAddressName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#166534",
    marginBottom: 4,
  },
  defaultAddressLine: {
    fontSize: 14,
    color: "#047857",
    marginBottom: 2,
  },
  defaultAddressLocation: {
    fontSize: 13,
    color: "#065F46",
  },
  defaultBadge: {
    backgroundColor: "#22C55E",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  defaultBadgeText: {
    color: "white",
    fontSize: 12,
    fontWeight: "700",
  },
  toggleButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  toggleButtonText: {
    marginLeft: 12,
    fontSize: 15,
    fontWeight: "600",
    color: "#92400E",
  },
  noAddressText: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 14,
    padding: 20,
    backgroundColor: "#FFF7ED",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    backgroundColor: "#FFEDD5",
    borderRadius: 12,
    marginTop: 8,
  },
  paymentText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#92400E",
    marginLeft: 12,
  },
  placeOrderBtn: {
    backgroundColor: "#F97316",
    marginHorizontal: 16,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  placeOrderBtnDisabled: {
    backgroundColor: "#FED7AA",
  },
  placeOrderBtnText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
});
