// utils/categoryImages.ts
// 🔥 Centralized category → image mapping
// ✅ MUST match categoryTree.ts keys exactly

export const CATEGORY_IMAGES: Record<string, any> = {
  groceries: require("../assets/categories/groceries.jpg"),

  dairy: require("../assets/categories/dairy.jpg"),

  snacks: require("../assets/categories/snacks.jpg"),

  drinks: require("../assets/categories/drinks.jpg"),

  household: require("../assets/categories/household.jpg"),

  personalcare: require("../assets/categories/personalcare.jpg"),

  masala: require("../assets/categories/masala.jpg"),

  nuts: require("../assets/categories/nuts.jpg"),

  chocolates: require("../assets/categories/chocolates.jpg"),

  kitchenware: require("../assets/categories/kitchen.jpg"),

  petcare: require("../assets/categories/petcare.jpg"),

  babycare: require("../assets/categories/babycare.png"),

  womencare: require("../assets/categories/womencare.png"),

  stationery: require("../assets/categories/stationery.jpg"),
};
