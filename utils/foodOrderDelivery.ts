import { db } from "../firebaseConfig";
import {
  doc,
  updateDoc,
  addDoc,
  getDoc,
  serverTimestamp,
  collection,
} from "firebase/firestore";
import { sendPushToAnyUser } from "./sendPush";

export async function completeFoodOrderDelivery(
  orderId: string,
  enteredOtp: string
) {
  const orderRef = doc(db, "orders", orderId);
  const snap = await getDoc(orderRef);

  if (!snap.exists()) {
    throw new Error("Order not found");
  }

  const data = snap.data() as any;

  // 🔐 BASIC SAFETY CHECKS
  if (data.status === "delivered") {
    throw new Error("Order already delivered");
  }

  if (data.status !== "on_the_way") {
    throw new Error("Order is not out for delivery");
  }

  // 🔐 OTP VALIDATION
  if (!data.otp) {
    throw new Error("OTP not found for this order");
  }

  if (!enteredOtp || enteredOtp.length !== 6) {
    throw new Error("Invalid OTP format");
  }

  if (data.otp !== enteredOtp) {
    throw new Error("Incorrect OTP");
  }

  if (
    data.otpExpiresAt?.toDate &&
    data.otpExpiresAt.toDate() < new Date()
  ) {
    throw new Error("OTP has expired");
  }

  if (data.otpVerified === true) {
    throw new Error("OTP already used");
  }

  const shortId = orderId.slice(-6);

  // ✅ MARK ORDER AS DELIVERED + CLEAR OTP
  await updateDoc(orderRef, {
    status: "delivered",
    deliveredAt: serverTimestamp(),

    // 🔐 OTP cleanup
    otpVerified: true,
    otp: null,
    otpExpiresAt: null,
  });

  // 2️⃣ USER notification + push
  if (data.userId) {
    await addDoc(collection(db, `users/${data.userId}/userNotifications`), {
      title: "Food Order Delivered ✅",
      message: `Your food order #${shortId} has been delivered.`,
      type: "order",
      read: false,
      createdAt: serverTimestamp(),
      orderId,
    });

    sendPushToAnyUser(
      data.userId,
      "Food Order Delivered ✅",
      `Your food order #${shortId} has been delivered.`,
      { orderId }
    ).catch(() => {});
  }

  // 3️⃣ DELIVERY BOY (FOOD)
  if (data.deliveryId) {
    await addDoc(
      collection(db, `users/${data.deliveryId}/foodDeliveryNotifications`),
      {
        title: "Delivery Completed 🎉",
        message: `You delivered food order #${shortId}.`,
        type: "order",
        read: false,
        visible: true,
        orderId,
        targetTab: "delivered",
        createdAt: serverTimestamp(),
      }
    );

    sendPushToAnyUser(
      data.deliveryId,
      "Delivery Completed 🎉",
      `You delivered food order #${shortId}.`,
      { orderId }
    ).catch(() => {});
  }

  // 4️⃣ FOOD MANAGER notification + push
  if (data.managerId) {
    await addDoc(collection(db, "foodManagerNotifications"), {
      recipientId: data.managerId,
      title: "Food Order Delivered 📦",
      message: `Food order #${shortId} delivered.`,
      type: "order",
      orderType: "food",
      targetTab: "delivered",
      read: false,
      deleted: false,
      createdAt: serverTimestamp(),
      orderId,
    });

    sendPushToAnyUser(
      data.managerId,
      "Food Order Delivered 📦",
      `Food order #${shortId} delivered.`,
      { orderId, type: "food_order_delivered" }
    ).catch(() => {});
  }
}
