// utils/categoryTree.ts
// 🔥 SINGLE SOURCE OF TRUTH FOR ALL CATEGORIES & SUBCATEGORIES

export type SubCategory = {
  id: string;
  label: string;
};

export type CategoryConfig = {
  title: string;
  subCategories: SubCategory[];
};

export const CATEGORY_TREE: Record<string, CategoryConfig> = {
  groceries: {
    title: "Groceries",
    subCategories: [
      { id: "rice", label: "Rice & Rice Products" },
      { id: "atta", label: "Atta, Flour & Sooji" },
      { id: "pulses", label: "Pulses & Dals" },
      { id: "oil", label: "Cooking Oils & Ghee" },
      { id: "sugar", label: "Sugar, Salt & Jaggery" },
    ],
  },

  dairy: {
    title: "Dairy & Eggs",
    subCategories: [
      { id: "milk", label: "Milk" },
      { id: "egg", label: "Eggs" },
      { id: "curd", label: "Curd & Yogurt" },
      { id: "butter", label: "Butter & Cheese" },
      { id: "paneer", label: "Paneer & Tofu" },
      { id: "cream", label: "Cream & Whitener" },
    ],
  },

  snacks: {
    title: "Snacks & Bakery",
    subCategories: [
      { id: "biscuits", label: "Biscuits & Cookies" },
      { id: "chips", label: "Chips & Namkeen" },
      { id: "bakery", label: "Bakery Items" },
      { id: "instant", label: "Instant Snacks" },
      { id: "sweets", label: "Sweets" },
    ],
  },

  drinks: {
    title: "Drinks & Beverages",
    subCategories: [
      { id: "softdrinks", label: "Soft Drinks" },
      { id: "juices", label: "Fruit Juices" },
      { id: "tea", label: "Tea & Coffee" },
      { id: "healthdrinks", label: "Health Drinks" },
    ],
  },

  household: {
    title: "Household Essentials",
    subCategories: [
      { id: "cleaning", label: "Cleaning Supplies" },
      { id: "laundry", label: "Laundry" },
      { id: "paper", label: "Paper & Disposables" },
    ],
  },

  personalcare: {
    title: "Personal Care",
    subCategories: [
      { id: "bath", label: "Bath & Body" },
      { id: "hair", label: "Hair Care" },
      { id: "oral", label: "Oral Care" },
    ],
  },

  masala: {
    title: "Masala & Spices",
    subCategories: [
      { id: "whole", label: "Whole Spices" },
      { id: "powdered", label: "Powdered Spices" },
      { id: "blended", label: "Blended Masala" },
    ],
  },

  nuts: {
    title: "Nuts & Dry Fruits",
    subCategories: [
      { id: "nuts", label: "Nuts" },
      { id: "dryfruits", label: "Dry Fruits" },
      { id: "seeds", label: "Seeds" },
      { id: "roasted", label: "Roasted & Flavored" },
    ],
  },

  chocolates: {
    title: "Chocolates & Confectionery",
    subCategories: [
      { id: "chocolates", label: "Chocolates" },
      { id: "candies", label: "Candies & Toffees" },
      { id: "gum", label: "Gum & Mints" },
      { id: "giftpacks", label: "Gift Packs" },
    ],
  },

  babycare: {
    title: "Baby Care",
    subCategories: [
      { id: "nutrition", label: "Baby Nutrition" },
      { id: "diapers", label: "Diapers" },
      { id: "hygiene", label: "Baby Hygiene" },
    ],
  },

  womencare: {
    title: "Women Hygiene & Care",
    subCategories: [
      { id: "pads", label: "Sanitary Pads" },
      { id: "tampons", label: "Tampons" },
      { id: "wellness", label: "Wellness Products" },
    ],
  },

  kitchenware: {
    title: "Kitchenware & Utilities",
    subCategories: [
      { id: "vessels", label: "Vessels & Cookware" },
      { id: "plastic", label: "Plastic Items" },
      { id: "tools", label: "Kitchen Tools" },
      { id: "dining", label: "Dining & Serving" },
      { id: "gas", label: "Gas & Stove Accessories" },
    ],
  },

  petcare: {
    title: "Pet Care",
    subCategories: [
      { id: "petfood", label: "Pet Food" },
      { id: "pethygiene", label: "Pet Hygiene" },
      { id: "accessories", label: "Pet Accessories" },
    ],
  },

  stationery: {
    title: "Stationery & Office",
    subCategories: [
      { id: "writing", label: "Writing Instruments" },
      { id: "paperproducts", label: "Paper Products" },
      { id: "school", label: "School Supplies" },
    ],
  },
};
