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

export async function completeOrderDelivery(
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

  // ✅ MARK ORDER AS DELIVERED + CLEAR OTP
  await updateDoc(orderRef, {
    status: "delivered",
    orderType: "grocery",
    deliveredAt: serverTimestamp(),

    // 🔐 OTP cleanup
    otpVerified: true,
    otp: null,
    otpExpiresAt: null,
  });

  const shortId = orderId.slice(-6);

  // 2️⃣ USER notification + push
  if (data.userId) {
    await addDoc(collection(db, `users/${data.userId}/userNotifications`), {
      title: "Order Delivered ✅",
      message: `Your order #${shortId} has been delivered successfully.`,
      type: "order",
      read: false,
      createdAt: serverTimestamp(),
      orderId,
    });

    sendPushToAnyUser(
      data.userId,
      "Order Delivered ✅",
      `Your order #${shortId} has been delivered successfully.`,
      { orderId }
    ).catch(() => {});
  }

  // 3️⃣ DELIVERY BOY notification + push
  if (data.deliveryId) {
    await addDoc(
      collection(db, `users/${data.deliveryId}/deliveryNotifications`),
      {
        title: "Delivery Completed 🎉",
        message: `Order #${shortId} marked as delivered.`,
        type: "order",
        read: false,
        orderId,
        targetTab: "delivered",
        createdAt: serverTimestamp(),
      }
    );

    sendPushToAnyUser(
      data.deliveryId,
      "Delivery Completed 🎉",
      `Order #${shortId} delivered successfully.`,
      { orderId }
    ).catch(() => {});
  }

  // 4️⃣ MANAGER notification + push
  if (data.managerId) {
    await addDoc(collection(db, "managerNotifications"), {
      recipientId: data.managerId,
      title: "Order Delivered 📦",
      message: `Order #${shortId} has been delivered.`,
      type: "order",
      orderType: "grocery",
      targetTab: "delivered",
      read: false,
      createdAt: serverTimestamp(),
      orderId,
    });

    sendPushToAnyUser(
      data.managerId,
      "Order Delivered 📦",
      `Order #${shortId} has been delivered.`,
      { orderId, type: "order_delivered" }
    ).catch(() => {});
  }
}
