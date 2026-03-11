// screens/OrderTracking.tsx - NO MAP + PERFECT CAR POSITIONING
import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Easing,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Linking,
  Alert,
} from "react-native";
import { db } from "../firebaseConfig";
import { doc, onSnapshot, getDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import {
  ARANTHANGI_STORE_COORDS,
  getDistanceInKm,
  getDistanceMessage,
  isValidCoords,
} from "../utils/locationUtils";
import { sendPushToUser } from "../utils/sendPush";
import { Image } from "react-native";

const { width, height } = Dimensions.get("window");

type OrderStatus =
  | "pending"
  | "preparing"
  | "on_the_way"
  | "delivered"
  | "cancelled";

type LocationCoords = {
  latitude: number;
  longitude: number;
};

type OrderData = {
  status: OrderStatus;
  deliveryId?: string | null;
  deliveryName?: string;
  deliveryPhotoUrl?: string | null;
  storeLocation?: LocationCoords;
  customerLocation?: LocationCoords;
  deliveryLocation?: LocationCoords;
};

type Props = {
  route: { params?: { orderId?: string } };
  navigation: any;
};

export default function OrderTracking({ route, navigation }: Props) {
  const orderId = route?.params?.orderId;
  const [order, setOrder] = useState<OrderData | null>(null);
  const [deliveryPhone, setDeliveryPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // ✅ FIXED: Reset animation on status change
  const vehicleAnim = useRef(new Animated.Value(0)).current;
  const deliveredOnce = useRef(false);

  // ✅ PERFECT POSITION MAPPING - TERMINAL DEBUG ONLY
  const animateVehicleToStep = (status: OrderStatus, rawStatus: string) => {
    let targetPosition: number;

    switch (status) {
      case "pending":
      case "preparing":
        targetPosition = 0;
        break;
      case "on_the_way":
        targetPosition = 0.5;
        break;
      case "delivered":
        targetPosition = 1.0;
        break;
      default:
        targetPosition = 0;
    }

    // Reset animation first, then animate
    vehicleAnim.setValue(0);
    Animated.timing(vehicleAnim, {
      toValue: targetPosition,
      duration: 1200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start((finished) => {});
  };

  useEffect(() => {
    if (!orderId) return;

    const ref = doc(db, "orders", orderId);
    const unsub = onSnapshot(ref, async (snap) => {
      if (!snap.exists()) {
        Alert.alert("Order cancelled", "This order no longer exists.");
        navigation.goBack();
        return;
      }

      const data = snap.data() as any;
      const rawStatus = data.status;
      const normalizedStatus: OrderStatus =
        rawStatus === "todo"
          ? "pending"
          : rawStatus === "preparing"
          ? "preparing"
          : rawStatus === "in_progress"
          ? "on_the_way"
          : rawStatus === "on the way"
          ? "on_the_way"
          : rawStatus;

      const next: OrderData = {
        status: normalizedStatus,
        deliveryId: data.deliveryId ?? null,
        deliveryName: data.deliveryName ?? "",
        deliveryPhotoUrl: data.deliveryPhotoUrl ?? null,
        storeLocation: data.storeLocation,
        customerLocation: data.customerLocation,
        deliveryLocation: data.deliveryLocation,
      };

      setOrder(next);

      // 🔔 SEND EXPO NOTIFICATION WHEN ORDER IS DELIVERED
      if (
        normalizedStatus === "delivered" &&
        !deliveredOnce.current &&
        rawStatus !== "delivered"
      ) {
        deliveredOnce.current = true;
        try {
          await sendPushToUser(
            snap.data()?.userId,
            "Order Delivered 🎉",
            "Your order has been delivered successfully.",
            { orderId, type: "order_delivered" }
          );
        } catch {}
      }

      // Animate AFTER state is set
      animateVehicleToStep(next.status, rawStatus);

      if (data.deliveryId) {
        try {
          const dSnap = await getDoc(doc(db, "users", data.deliveryId));
          if (dSnap.exists()) {
            const u = dSnap.data() as any;
            setDeliveryPhone(u.phone ?? null);
          }
        } catch {}
      } else {
        setDeliveryPhone(null);
      }

      setLoading(false);
    });

    return () => unsub();
  }, [orderId]);

  if (!orderId) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={64} color="#F97316" />
        <Text style={styles.errorText}>No order selected</Text>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
        <Text style={styles.loadingText}>Loading order...</Text>
      </View>
    );
  }

  // Handle cancelled orders
  if (order?.status === "cancelled") {
    return (
      <View style={styles.root}>
        <View style={styles.card}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={24} color="#111827" />
            </TouchableOpacity>
            <Text style={styles.title}>Order Cancelled</Text>
            <View style={{ width: 24 }} />
          </View>
          <View style={styles.cancelCard}>
            <Ionicons name="close-circle" size={64} color="#EF4444" />
            <Text style={styles.cancelTitle}>Order Cancelled</Text>
            <Text style={styles.cancelText}>
              This order was cancelled and cannot be tracked.
            </Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() =>
                navigation.navigate("Orders", { forceTab: "cancelled" })
              }
            >
              <Text style={styles.actionBtnText}>View Cancelled Orders</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const status = order!.status;
  const stepPending = status === "pending" || status === "preparing";
  const stepOnTheWay = status === "on_the_way";
  const stepDelivered = status === "delivered";

  // ✅ PERFECT 3-DOT POSITIONING
  const trackWidth = width * 0.65;
  const leftPadding = 24;
  const dotPositions = [
    leftPadding, // Dot 1
    leftPadding + trackWidth * 0.5, // Dot 2 (MIDDLE)
    leftPadding + trackWidth, // Dot 3
  ];

  const vehicleTranslateX = vehicleAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [
      dotPositions[0] - 20,
      dotPositions[1] - 20,
      dotPositions[2] - 20,
    ],
    extrapolate: "clamp",
  });

  return (
    <View style={styles.root}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={24} color="#111827" />
            </TouchableOpacity>
            <Text style={styles.title}>Track Order</Text>
            <View style={{ width: 24 }} />
          </View>

          <View style={styles.orderIdContainer}>
            <Text style={styles.orderId}>
              #{orderId.slice(0, 6).toUpperCase()}
            </Text>
          </View>

          {/* 🔥 TRACKER - MATHEMATICALLY PERFECT */}
          <View style={styles.trackWrapper}>
            <View
              style={[
                styles.trackLine,
                { width: trackWidth, left: leftPadding },
              ]}
            />
            <View style={styles.trackDots}>
              <View style={[styles.dot, stepPending && styles.dotActive]} />
              <View style={[styles.dot, stepOnTheWay && styles.dotActive]} />
              <View style={[styles.dot, stepDelivered && styles.dotActive]} />
            </View>
            <Animated.View
              style={[
                styles.vehicle,
                { transform: [{ translateX: vehicleTranslateX }] },
              ]}
            >
              <Ionicons name="car-sport" size={20} color="#FFFFFF" />
            </Animated.View>
          </View>

          <View style={styles.steps}>
            <View style={styles.step}>
              <Text
                style={[styles.stepText, stepPending && styles.stepTextActive]}
              >
                {status === "preparing" ? "Order Confirmed" : "Preparing Order"}
              </Text>
            </View>
            <View style={styles.step}>
              <Text
                style={[styles.stepText, stepOnTheWay && styles.stepTextActive]}
              >
                On the Way
              </Text>
            </View>
            <View style={styles.step}>
              <Text
                style={[
                  styles.stepText,
                  stepDelivered && styles.stepTextActive,
                ]}
              >
                Delivered
              </Text>
            </View>
          </View>

          <View style={styles.statusCard}>
            <View
              style={[
                styles.statusIcon,
                { backgroundColor: getStatusColor(status) },
              ]}
            >
              <Ionicons
                name={getStatusIcon(status)}
                size={24}
                color="#FFFFFF"
              />
            </View>
            <View style={styles.statusInfo}>
              <Text style={styles.statusTitle}>{getStatusTitle(status)}</Text>
              <Text style={styles.statusDesc}>{getStatusDesc(status)}</Text>
            </View>
          </View>

          {order?.deliveryId && (
            <View style={styles.deliveryCard}>
              <View style={styles.deliveryAvatar}>
                {order.deliveryPhotoUrl ? (
                  <Image
                    source={{ uri: order.deliveryPhotoUrl }}
                    style={{ width: 56, height: 56, borderRadius: 28 }}
                  />
                ) : (
                  <Ionicons name="person" size={24} color="#92400E" />
                )}
              </View>
              <View style={styles.deliveryInfo}>
                <Text style={styles.deliveryTitle}>Delivery Partner</Text>
                <Text style={styles.deliveryName}>
                  {order.deliveryName || "Rider"}
                </Text>
                {deliveryPhone && (
                  <Text style={styles.deliveryPhone}>📞 {deliveryPhone}</Text>
                )}
              </View>
              {deliveryPhone && (
                <TouchableOpacity
                  style={styles.callButton}
                  onPress={() => Linking.openURL(`tel:${deliveryPhone}`)}
                >
                  <Ionicons name="call-outline" size={24} color="#22C55E" />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

// Status helpers (unchanged)
function getStatusColor(status: OrderStatus): string {
  switch (status) {
    case "pending":
      return "#F97316";
    case "preparing":
      return "#F97316";
    case "on_the_way":
      return "#F97316";
    case "delivered":
      return "#22C55E";
    default:
      return "#F97316";
  }
}

function getStatusIcon(status: OrderStatus): any {
  switch (status) {
    case "pending":
      return "time-outline";
    case "preparing":
      return "checkmark-outline";
    case "on_the_way":
      return "car-sport-outline";
    case "delivered":
      return "checkmark-circle-outline";
    default:
      return "time-outline";
  }
}

function getStatusTitle(status: OrderStatus): string {
  switch (status) {
    case "pending":
      return "Order Received";
    case "preparing":
      return "Order Confirmed";
    case "on_the_way":
      return "On the Way";
    case "delivered":
      return "Delivered";
    default:
      return "Processing";
  }
}

function getStatusDesc(status: OrderStatus): string {
  switch (status) {
    case "pending":
      return "We have received your order";
    case "preparing":
      return "Your order has been confirmed and is being prepared";
    case "on_the_way":
      return "Rider is coming to you";
    case "delivered":
      return "Order delivered successfully";
    default:
      return "Your order is being processed";
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  scroll: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
    backgroundColor: "#FFF7ED",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 24,
    padding: 24,
    margin: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
    marginLeft: 12,
  },
  orderIdContainer: {
    backgroundColor: "#FFEDD5",
    padding: 24,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 32,
  },
  orderId: {
    fontSize: 28,
    fontWeight: "800",
    color: "#92400E",
  },
  trackWrapper: {
    position: "relative",
    alignItems: "flex-start",
    height: 60,
    marginBottom: 24,
  },
  trackLine: {
    position: "absolute",
    height: 6,
    backgroundColor: "#FED7AA",
    borderRadius: 3,
    top: 26,
  },
  trackDots: {
    position: "absolute",
    top: 22,
    left: 24,
    right: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    width: width * 0.65,
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: "#FED7AA",
    backgroundColor: "white",
  },
  dotActive: {
    borderColor: "#F97316",
    backgroundColor: "#FED7AA",
  },
  vehicle: {
    position: "absolute",
    top: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  steps: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 32,
  },
  step: {
    flex: 1,
    alignItems: "center",
  },
  stepText: {
    fontSize: 14,
    color: "#9CA3AF",
    fontWeight: "600",
    textAlign: "center",
  },
  stepTextActive: {
    color: "#92400E",
    fontWeight: "700",
  },
  statusCard: {
    flexDirection: "row",
    backgroundColor: "#FFEDD5",
    padding: 24,
    borderRadius: 16,
    marginBottom: 24,
    alignItems: "center",
  },
  statusIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  statusInfo: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  statusDesc: {
    fontSize: 15,
    color: "#6B7280",
  },
  deliveryCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#FED7AA",
    justifyContent: "space-between",
  },
  deliveryAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
  },
  deliveryInfo: {
    flex: 1,
    marginLeft: 16,
    marginRight: 12,
  },
  deliveryTitle: {
    fontSize: 13,
    color: "#92400E",
    fontWeight: "600",
    marginBottom: 4,
  },
  deliveryName: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  deliveryPhone: {
    fontSize: 15,
    color: "#6B7280",
    marginTop: 4,
  },
  callButton: {
    backgroundColor: "#ECFDF5",
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelCard: {
    alignItems: "center",
    padding: 40,
  },
  cancelTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#DC2626",
    marginTop: 16,
    marginBottom: 12,
  },
  cancelText: {
    fontSize: 16,
    color: "#7F1D1D",
    textAlign: "center",
    marginBottom: 32,
  },
  actionBtn: {
    backgroundColor: "#F97316",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 16,
  },
  actionBtnText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  errorText: {
    fontSize: 18,
    color: "#92400E",
    textAlign: "center",
    marginTop: 16,
    marginBottom: 24,
  },
  loadingText: {
    fontSize: 16,
    color: "#6B7280",
    marginTop: 16,
  },
  backBtn: {
    backgroundColor: "#F97316",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
  },
  backBtnText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
});
