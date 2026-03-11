import React, {
  createContext,
  useContext,
  useMemo,
  useState,
  useEffect,
  ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";

/* 🔹 Types */
export type GroceryCartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  stock: number;
  unit?: string;
  imageUrl?: string;
  itemType: "grocery";
  managerId: string;
};

type GroceryCartContextType = {
  items: GroceryCartItem[];
  addToCart: (item: GroceryCartItem) => void;
  removeFromCart: (itemId: string) => void;
  decreaseQty: (itemId: string) => void;
  increaseQty: (itemId: string) => void;
  clearCart: () => Promise<void>;
  totalAmount: number;
  totalItems: number;
};

/* 🔹 Context */
const GroceryCartContext = createContext<GroceryCartContextType | null>(null);
const GROCERY_CART_KEY = "@grocery_cart";

/* 🔹 Provider */
export function GroceryCartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<GroceryCartItem[]>([]);
  useEffect(() => {
    const loadCart = async () => {
      try {
        const savedCart = await AsyncStorage.getItem(GROCERY_CART_KEY);
        if (savedCart) {
          setItems(JSON.parse(savedCart));
        }
      } catch {}
    };

    loadCart();
  }, []);
  useEffect(() => {
    const saveCart = async () => {
      try {
        await AsyncStorage.setItem(GROCERY_CART_KEY, JSON.stringify(items));
      } catch {}
    };

    saveCart();
  }, [items]);

  const addToCart = (item: GroceryCartItem) => {
    setItems((prev) => {
      const exists = prev.find((p) => p.id === item.id);

      if (exists) {
        return prev.map((p) => {
          if (p.id !== item.id) return p;

          const newQty = p.quantity + item.quantity;

          if (newQty > p.stock) {
            Alert.alert(
              "Stock limit reached",
              `Only ${p.stock} ${p.unit ?? "unit"} is available for this item.`
            );
            return p; // ❌ do not exceed stock
          }

          return { ...p, quantity: newQty }; // ✅ safe increment
        });
      }

      // First time add → also protect against over-stock
      if (item.quantity > item.stock) {
        Alert.alert(
          "Stock limit reached",
          `Only ${item.stock} ${
            item.unit ?? "unit"
          } is available for this item.`
        );
        return prev;
      }

      return [...prev, item];
    });
  };

  /* ➖ Remove item completely */
  const removeFromCart = (itemId: string) => {
    setItems((prev) => prev.filter((p) => p.id !== itemId));
  };

  /* ➕ Increase qty */
  const increaseQty = (itemId: string) => {
    setItems((prev) =>
      prev.map((p) => {
        if (p.id !== itemId) return p;

        if (p.quantity >= p.stock) {
          Alert.alert(
            "Stock limit reached",
            `Only ${p.stock} ${p.unit ?? "unit"} is available for this item.`
          );
          return p;
        }

        return { ...p, quantity: p.quantity + 1 };
      })
    );
  };

  /* ➖ Decrease qty */
  const decreaseQty = (itemId: string) => {
    setItems((prev) =>
      prev.map((p) => {
        if (p.id !== itemId) return p;

        if (p.quantity <= 1) {
          Alert.alert(
            "Minimum quantity reached",
            "Quantity cannot be less than 1. Use the delete icon if you want to remove the item."
          );
          return p;
        }

        return { ...p, quantity: p.quantity - 1 };
      })
    );
  };

  /* 🧹 Clear grocery cart */
  const clearCart = async () => {
    setItems([]);
    await AsyncStorage.removeItem(GROCERY_CART_KEY);
  };

  /* 💰 Totals */
  const totalAmount = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [items]
  );

  const totalItems = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );
  const value: GroceryCartContextType = {
    items,
    addToCart,
    removeFromCart,
    increaseQty,
    decreaseQty,
    clearCart,
    totalAmount,
    totalItems,
  };

  return (
    <GroceryCartContext.Provider value={value}>
      {children}
    </GroceryCartContext.Provider>
  );
}

/* 🔹 Hook */
export function useGroceryCart() {
  const ctx = useContext(GroceryCartContext);
  if (!ctx) {
    throw new Error("useGroceryCart must be used inside GroceryCartProvider");
  }
  return ctx;
}
