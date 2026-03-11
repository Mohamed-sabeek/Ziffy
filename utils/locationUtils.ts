// utils/locationUtils.ts
// Aranthangi Delivery App - Location utilities

// ⭐ FIXED Aranthangi Store Coordinates (town center)
export const ARANTHANGI_STORE_COORDS = {
  latitude: 10.15,
  longitude: 78.97,
} as const;

// ⭐ Delivery radius for Aranthangi (covers town + nearby villages)
export const MAX_DELIVERY_RADIUS_KM = 15;

// ⭐ Haversine formula - calculates distance between 2 GPS points
export function getDistanceInKm(
  coords1: { latitude: number; longitude: number },
  coords2: { latitude: number; longitude: number }
): number {
  const R = 6371; // Earth's radius in km

  const dLat = ((coords2.latitude - coords1.latitude) * Math.PI) / 180;
  const dLng = ((coords2.longitude - coords1.longitude) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((coords1.latitude * Math.PI) / 180) *
      Math.cos((coords2.latitude * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ⭐ Check if user is inside Aranthangi delivery area
export function isInsideDeliveryArea(userCoords: {
  latitude: number;
  longitude: number;
}): boolean {
  const distance = getDistanceInKm(ARANTHANGI_STORE_COORDS, userCoords);
  return distance <= MAX_DELIVERY_RADIUS_KM;
}

// ⭐ Get distance message for UI
export function getDistanceMessage(
  fromCoords: { latitude: number; longitude: number },
  toCoords: { latitude: number; longitude: number }
): string {
  const distance = getDistanceInKm(fromCoords, toCoords);
  if (distance < 1) {
    return `${(distance * 1000).toFixed(0)}m away`;
  }
  return `${distance.toFixed(1)}km away`;
}

// ⭐ Check if coords are valid (not null/undefined)
export function isValidCoords(
  coords: any
): coords is { latitude: number; longitude: number } {
  return (
    coords &&
    typeof coords.latitude === "number" &&
    typeof coords.longitude === "number"
  );
}
