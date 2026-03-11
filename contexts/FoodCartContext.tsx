import React, {
  createContext,
  useContext,
  useMemo,
  useState,
  ReactNode,
} from "react";
import { Alert } from "react-native";

/* 🔹 Types */
export type FoodCartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  unit?: string;
  itemType: "food";
  managerId: string;
};

type FoodCartContextType = {
  items: FoodCartItem[];
  addToCart: (item: FoodCartItem) => void;
  removeFromCart: (itemId: string) => void;
  increaseQty: (itemId: string) => void;
  decreaseQty: (itemId: string) => void;
  clearCart: () => void;
  totalAmount: number;
  totalItems: number;
};

/* 🔹 Context */
const FoodCartContext = createContext<FoodCartContextType | null>(null);

/* 🔹 Provider */
export function FoodCartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<FoodCartItem[]>([]);

  const addToCart = (item: FoodCartItem) => {
    setItems((prev) => {
      // ❌ Block non-food items
      if (item.itemType !== "food") {
        return prev;
      }

      // ❌ Block mixed managers (CRITICAL)
      if (prev.length > 0 && prev[0].managerId !== item.managerId) {
        Alert.alert(
          "Different Restaurant",
          "You can order from only one restaurant at a time.\nClear cart to switch?"
        );
        return prev;
      }

      const existing = prev.find((p) => p.id === item.id);
      if (existing) {
        const updated = prev.map((p) =>
          p.id === item.id ? { ...p, quantity: p.quantity + 1 } : p
        );
        return updated;
      }

      const newCart = [...prev, item];
      return newCart;
    });
  };

  const removeFromCart = (itemId: string) => {
    setItems((prev) => prev.filter((p) => p.id !== itemId));
  };

  const increaseQty = (itemId: string) => {
    setItems((prev) =>
      prev.map((p) =>
        p.id === itemId ? { ...p, quantity: p.quantity + 1 } : p
      )
    );
  };

  const decreaseQty = (itemId: string) => {
    setItems((prev) =>
      prev.map((p) => {
        if (p.id !== itemId) return p;

        if (p.quantity <= 1) {
          Alert.alert(
            "Minimum quantity reached",
            "Quantity cannot be less than 1. Use the delete icon to remove the item."
          );
          return p;
        }

        return { ...p, quantity: p.quantity - 1 };
      })
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalAmount = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [items]
  );

  const totalItems = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  return (
    <FoodCartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        increaseQty,
        decreaseQty,
        clearCart,
        totalAmount,
        totalItems,
      }}
    >
      {children}
    </FoodCartContext.Provider>
  );
}

/* 🔹 Hook */
export function useFoodCart() {
  const ctx = useContext(FoodCartContext);
  if (!ctx) {
    throw new Error("useFoodCart must be used inside FoodCartProvider");
  }
  return ctx;
}
