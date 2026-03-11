const functions = require("firebase-functions");
const admin = require("firebase-admin");
const { Expo } = require("expo-server-sdk");
const nodemailer = require("nodemailer");

admin.initializeApp();
const db = admin.firestore();
const expo = new Expo();
/* =========================
   🔔 HELPER: CREATE DELIVERY NOTIFICATION (IN-APP)
========================= */
async function createDeliveryNotification(deliveryId, title, message, orderId) {
  if (!deliveryId) return;

  await db
    .collection("users")
    .doc(deliveryId)
    .collection("deliveryNotifications")
    .add({
      title,
      message,
      type: "order",
      orderId,
      targetTab: "delivered",
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
}

// 🔐 Email OTP config (from Firebase env)
const gmailEmail = functions.config().gmail.email;
const gmailPassword = functions.config().gmail.password;

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: gmailEmail,
    pass: gmailPassword,
  },
});

/* =========================
   HELPER: SEND EXPO PUSH (MANAGER)
========================= */
async function sendManagerPush(managerUid, title, body) {
  try {
    const userDoc = await db.doc(`users/${managerUid}`).get();
    if (!userDoc.exists) {
      return;
    }

    const token = userDoc.data().expoPushToken;
    if (!token || !Expo.isExpoPushToken(token)) {
      return;
    }

    const messages = [
      {
        to: token,
        sound: "default",
        title,
        body,
        priority: "high",
      },
    ];

    const chunks = expo.chunkPushNotifications(messages);
    for (const chunk of chunks) {
      await expo.sendPushNotificationsAsync(chunk);
    }
  } catch (err) {
    console.error("🔥 Manager push error:", err);
  }
}

/* =========================
   🆕 NEW ORDER
========================= */
exports.onNewOrder = functions.firestore
  .document("orders/{orderId}")
  .onCreate(async (snap, context) => {
    const order = snap.data();
    const orderId = context.params.orderId;

    if (order.status !== "pending") return;
    if (!order.shopId) return;

    const shopSnap = await db.doc(`shops/${order.shopId}`).get();
    if (!shopSnap.exists) return;

    const managerUid = shopSnap.data().managerId;
    if (!managerUid) return;

    await db.collection("notifications").add({
      recipientId: managerUid,
      title: `🆕 New Order #${orderId.slice(-6)}`,
      message: `${order.items?.length || 0} items • ₹${order.totalAmount || 0}`,
      type: "order",
      orderId,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      read: false,
    });

    await sendManagerPush(
      managerUid,
      "🆕 New Order!",
      "You have received a new order",
    );
  });

/* =========================
   ❌ ORDER CANCELLED
========================= */
exports.onOrderCancelled = functions.firestore
  .document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const orderId = context.params.orderId;

    if (after.status !== "cancelled" || before.status === "cancelled") return;
    if (!after.shopId) return;

    const shopSnap = await db.doc(`shops/${after.shopId}`).get();
    if (!shopSnap.exists) return;

    const managerUid = shopSnap.data().managerId;
    if (!managerUid) return;

    await db.collection("notifications").add({
      recipientId: managerUid,
      title: `❌ Order #${orderId.slice(-6)} Cancelled`,
      message: `${after.customerName || "Customer"} cancelled the order`,
      type: "order",
      orderId,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      read: false,
    });
  });

/* =========================
   ⚠️ LOW STOCK
========================= */
exports.onLowStock = functions.firestore
  .document("products/{productId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    const beforeStock = before.stockPerUnit ?? before.stock ?? 0;
    const afterStock = after.stockPerUnit ?? after.stock ?? 0;

    if (beforeStock >= 5 || afterStock >= 5) return;
    if (!after.shopId) return;

    const shopSnap = await db.doc(`shops/${after.shopId}`).get();
    if (!shopSnap.exists) return;

    const managerUid = shopSnap.data().managerId;
    if (!managerUid) return;

    await db.collection("notifications").add({
      recipientId: managerUid,
      title: `⚠️ Low Stock: ${after.name}`,
      message: `${afterStock} units left`,
      type: "stock",
      productId: context.params.productId,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      read: false,
    });
  });

/* =========================
   ⏰ DELIVERY DELAY
========================= */
exports.onDeliveryDelay = functions.firestore
  .document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const after = change.after.data();
    const orderId = context.params.orderId;

    if (after.status !== "on_the_way") return;
    if (!after.estimatedDelivery) return;
    if (!after.shopId) return;

    const now = new Date();
    const estimated = after.estimatedDelivery.toDate();
    if ((now - estimated) / (1000 * 60 * 60) < 1) return;

    const shopSnap = await db.doc(`shops/${after.shopId}`).get();
    if (!shopSnap.exists) return;

    const managerUid = shopSnap.data().managerId;
    if (!managerUid) return;

    await db.collection("notifications").add({
      recipientId: managerUid,
      title: `⏰ Delivery Delay #${orderId.slice(-6)}`,
      message: "Delivery delayed by more than 1 hour",
      type: "info",
      orderId,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      read: false,
    });
  });
/* =========================
   🚚 AUTO SEND DELIVERY OTP WHEN ORDER IS ON THE WAY
========================= */
exports.onOrderOnTheWay = functions.firestore
  .document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const orderId = context.params.orderId;

    // Trigger only on status change → on_the_way
    if (before.status === after.status) return;
    if (after.status !== "on_the_way") return;

    // Hard lock
    if (after.otpSent === true) return;

    // ✅ Resolve customer email safely
    const customerEmail =
      after.email ||
      after.customerEmail ||
      after.userEmail;

    if (!customerEmail) {
      console.error("❌ No customer email for order:", orderId);
      return;
    }

    // ✅ Generate OTP ONLY after email is confirmed
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    try {
      await change.after.ref.update({
        deliveryOtp: otp,
        otpVerified: false,
        otpSent: true,
        otpSentAt: admin.firestore.FieldValue.serverTimestamp(),
        otpExpiresAt: admin.firestore.Timestamp.fromMillis(
          Date.now() + 30 * 60 * 1000
        ),
      });

      console.log("📧 Sending delivery OTP to:", customerEmail);

      await transporter.sendMail({
        from: `Ziffy <${gmailEmail}>`,
        to: customerEmail,
        subject: "Ziffy Delivery OTP",
        text: `Your delivery OTP is ${otp}\nValid for 30 minutes.`,
      });

      console.log("✅ DELIVERY OTP SENT for order:", orderId);
    } catch (err) {
      console.error("❌ DELIVERY OTP EMAIL FAILED:", err);
    }
  });
/* =========================
   📧 SEND EMAIL OTP
========================= */
exports.sendEmailOtp = functions.https.onRequest(async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).send("Email required");

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    await db
      .collection("emailOtps")
      .doc(email)
      .set({
        otp,
        expiry: admin.firestore.Timestamp.fromMillis(
          Date.now() + 30 * 60 * 1000, // ✅ 30 minutes
        ),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    await transporter.sendMail({
      from: `Ziffy <${gmailEmail}>`,
      to: email,
      subject: "Ziffy OTP",
      text: `Your OTP is ${otp}`,
    });

    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).send("Failed");
  }
});

/* =========================
   ✅ VERIFY EMAIL OTP
========================= */
exports.verifyEmailOtp = functions.https.onRequest(async (req, res) => {
  try {
    const { email, otp } = req.body;

    const ref = db.collection("emailOtps").doc(email);
    const snap = await ref.get();

    if (!snap.exists) return res.status(400).send("OTP not found");

    const data = snap.data();

    if (Date.now() > data.expiry.toMillis()) {
      await ref.delete();
      return res.status(400).send("OTP expired");
    }

    if (data.otp !== otp) {
      return res.status(400).send("Invalid OTP");
    }

    await ref.delete(); // delete after success
    res.json({ success: true });
  } catch (err) {
    console.error("❌ Verify OTP error:", err);
    res.status(500).send("Verification failed");
  }
});
async function createManagerNotification(managerId, title, message, orderId) {
  if (!managerId) return;

  await db
    .collection("users")
    .doc(managerId)
    .collection("userNotifications")
    .add({
      title,
      message,
      type: "order",
      orderId,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
}

async function createCustomerNotification(userId, title, message, orderId) {
  if (!userId) return;

  await db.collection("users").doc(userId).collection("userNotifications").add({
    title,
    message,
    type: "order",
    orderId,
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
}
exports.onOrderDelivered = functions.firestore
  .document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const orderId = context.params.orderId;

    if (before.status === "delivered") return;
    if (after.status !== "delivered") return;
    if (!after.otpVerified) {
      console.error("❌ Order delivered without OTP verification:", orderId);
      return;
    }

    // 1️⃣ Delivery boy
    if (after.deliveryId) {
      await createDeliveryNotification(
        after.deliveryId,
        "Delivery Completed",
        "You have successfully delivered the order",
        orderId,
      );
    }

    // 2️⃣ Manager
    if (after.managerId) {
      await createManagerNotification(
        after.managerId,
        "Order Delivered",
        "An order has been delivered successfully",
        orderId,
      );
    }

    // 3️⃣ Customer
    if (after.userId) {
      await createCustomerNotification(
        after.userId,
        "Order Delivered",
        "Your order has been delivered successfully",
        orderId,
      );
    }
  });

/* =========================
   ✅ VERIFY DELIVERY OTP (ORDER-SPECIFIC)
========================= */
exports.verifyDeliveryOtp = functions.https.onRequest(async (req, res) => {
  try {
    const { orderId, otp, deliveryId } = req.body;

    if (!orderId || !otp || !deliveryId) {
      return res.status(400).send("Order ID, OTP and Delivery ID required");
    }

    const orderRef = db.doc(`orders/${orderId}`);
    const snap = await orderRef.get();
    if (!snap.exists) return res.status(404).send("Order not found");

    const order = snap.data();

    // ✅ SECURITY CHECK (NOW SAFE)
    if (order.deliveryId !== deliveryId) {
      return res.status(403).send("Unauthorized delivery person");
    }

    if (!order.deliveryOtp) {
      return res.status(400).send("OTP not generated");
    }

    if (!order.otpExpiresAt || Date.now() > order.otpExpiresAt.toMillis()) {
      return res.status(400).send("OTP expired");
    }

    if (String(order.deliveryOtp) !== String(otp)) {
      return res.status(400).send("Invalid OTP");
    }

    await orderRef.update({
      otpVerified: true,
      status: "delivered",
      deliveredAt: admin.firestore.FieldValue.serverTimestamp(),
      deliveryOtp: admin.firestore.FieldValue.delete(),
      otpExpiresAt: admin.firestore.FieldValue.delete(),
      otpSent: false,
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).send("Delivery OTP verification failed");
  }
});
