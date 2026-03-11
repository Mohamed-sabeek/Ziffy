import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Alert,
} from "react-native";
import CartTabs from "../components/cart/CartTabs";
import SwipeCartContainer from "../components/cart/SwipeCartContainer";
import { useFoodCart } from "../contexts/FoodCartContext";
import { useGroceryCart } from "../contexts/GroceryCartContext";
import { createOrder } from "../utils/CreateOrder";

const { width } = Dimensions.get("window");

export default function CartPage() {
  const [active, setActive] = useState<"grocery" | "food">("grocery");
  const food = useFoodCart();
  const grocery = useGroceryCart();

  const checkout = async () => {
    try {
      if (active === "food" && food.items.length) {
        await createOrder("food", food.items, food.totalAmount);
        food.clearCart();
      }
      if (active === "grocery" && grocery.items.length) {
        await createOrder("grocery", grocery.items, grocery.totalAmount);
        grocery.clearCart();
      }
      Alert.alert("Success", "Order placed successfully");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  return (
    <View style={styles.screen}>
      <CartTabs active={active} onChange={setActive} />

      <SwipeCartContainer
        index={active === "grocery" ? 0 : 1}
        onChange={(i: number) => setActive(i === 0 ? "grocery" : "food")}
      >
        <View style={styles.page}>
          <Text>Grocery Items: {grocery.totalItems}</Text>
          <Text>Total: ₹{grocery.totalAmount}</Text>
        </View>

        <View style={styles.page}>
          <Text>Food Items: {food.totalItems}</Text>
          <Text>Total: ₹{food.totalAmount}</Text>
        </View>
      </SwipeCartContainer>

      <TouchableOpacity style={styles.checkout} onPress={checkout}>
        <Text style={styles.checkoutText}>Checkout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  page: {
    width,
    padding: 16,
  },
  checkout: {
    backgroundColor: "#F97316",
    padding: 16,
    margin: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  checkoutText: {
    color: "#FFF",
    fontWeight: "900",
  },
});
