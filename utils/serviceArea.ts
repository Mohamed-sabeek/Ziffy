export const ALLOWED_PINCODES = ["614616"];

export const isServiceAvailable = (
  fullAddress: string,
  pincode?: string,
  city?: string
): boolean => {
  // 1️⃣ Check pincode first (most reliable)
  if (pincode && ALLOWED_PINCODES.includes(pincode)) {
    return true;
  }

  // 2️⃣ Check city name
  if (city && city.toLowerCase() === "aranthangi") {
    return true;
  }

  // 3️⃣ Fallback: check address text
  if (fullAddress.toLowerCase().includes("aranthangi")) {
    return true;
  }

  // ❌ Outside service area
  return false;
};
