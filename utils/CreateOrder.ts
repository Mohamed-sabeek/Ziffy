import { db, auth } from "../firebaseConfig";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";

export async function createOrder(
  type: "food" | "grocery",
  items: any[],
  totalAmount: number
) {
  const user = auth.currentUser;
  if (!user) throw new Error("User not logged in");

  await addDoc(collection(db, "orders"), {
    orderType: type,
    items,
    totalAmount,
    userId: user.uid,
    status: "pending",
    createdAt: serverTimestamp(),
  });
}
