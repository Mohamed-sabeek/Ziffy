import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";

/**
 * Small in-memory deduplication cache
 * Prevents same push from firing multiple times in a short window
 */
const sentCache = new Set<string>();

function isValidExpoToken(token: string) {
  return (
    typeof token === "string" &&
    (token.startsWith("ExponentPushToken") ||
      token.startsWith("ExpoPushToken"))
  );
}

/**
 * 🔔 Send push notification to CUSTOMER (respects notification settings)
 */
export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  data: any = {}
) {
  if (!userId) return;

  try {
    const userSnap = await getDoc(doc(db, "users", userId));
    if (!userSnap.exists()) return;

    const user = userSnap.data() as any;

    if (!user.pushToken || !isValidExpoToken(user.pushToken)) return;

    // ✅ Deduplication key (prevents duplicate push)
    const dedupeKey = `${userId}_${title}_${data?.orderId || ""}`;
    if (sentCache.has(dedupeKey)) return;
    sentCache.add(dedupeKey);
    setTimeout(() => sentCache.delete(dedupeKey), 5000);

    const role = (user.role || "").toLowerCase();

    // 🔕 Respect notification settings ONLY for customers
    if (role === "customer") {
      if (user.notifications === false) return;
      if (user.orderUpdates === false) return;
    }

    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: user.pushToken,
        sound: "default",
        priority: "high",
        title,
        body,
        data: {
          ...data,
          screen: data?.screen || "Orders",
          orderId: data?.orderId || "",
        },
      }),
    });

    const json = await res.json();

    if (json?.data?.status === "error") {
      console.warn("🚨 Expo push error (user):", json.data);
    }
  } catch (err) {
    console.warn("🚨 sendPushToUser error:", err);
  }
}

/**
 * 🔔 Send push notification to ANY user
 * (food manager, grocery manager, delivery, admin)
 */
export async function sendPushToAnyUser(
  userId: string,
  title: string,
  body: string,
  data: any = {}
) {
  if (!userId) return;

  try {
    const userSnap = await getDoc(doc(db, "users", userId));
    if (!userSnap.exists()) return;

    const user = userSnap.data() as any;

    if (!user.pushToken || !isValidExpoToken(user.pushToken)) return;

    // ✅ Deduplication key
    const dedupeKey = `${userId}_${title}_${data?.orderId || ""}`;
    if (sentCache.has(dedupeKey)) return;
    sentCache.add(dedupeKey);
    setTimeout(() => sentCache.delete(dedupeKey), 5000);

    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: user.pushToken,
        sound: "default",
        priority: "high",
        title,
        body,
        data: {
          ...data,
          screen: data?.screen || "Orders",
          orderId: data?.orderId || "",
        },
      }),
    });

    const json = await res.json();

    if (json?.data?.status === "error") {
      console.warn("🚨 Expo push error (any user):", json.data);
    }
  } catch (err) {
    console.warn("🚨 sendPushToAnyUser error:", err);
  }
}
