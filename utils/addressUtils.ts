import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";

/**
 * Checks whether the user has a valid default delivery address
 * This is the ENTRY GATE to the app
 */
export async function hasValidDefaultAddress(uid: string): Promise<boolean> {
  try {
    const userRef = doc(db, "users", uid);
    const snap = await getDoc(userRef);

    // User doc not found
    if (!snap.exists()) return false;

    const data = snap.data();
    const address = data.defaultAddress;

    // Address not set
    if (!address) return false;

    // HARD RULES (delivery boundary)
    if (address.city !== "Aranthangi") return false;
    if (address.cityId !== "aranthangi") return false;
    if (!address.area) return false;

    return true;
  } catch (error) {
    console.error("Address check failed:", error);
    return false;
  }
}
