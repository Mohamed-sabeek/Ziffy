import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFoodCart } from "../contexts/FoodCartContext";
import { useGroceryCart } from "../contexts/GroceryCartContext";
import { useActiveCart } from "../contexts/ActiveCartContext";

interface CartItem {
  id: string;
  name: string;
  unit?: "kg" | "ltr" | "piece" | "pack";
  price: number;
  quantity: number;
  imageUrl?: string;
  optionLabel?: string;
  itemType?: "food" | "grocery";
  managerId?: string;
}

export default function Cart({ navigation }: { navigation: any }) {
  const { activeCartType } = useActiveCart();
  const foodCart = useFoodCart();
  const groceryCart = useGroceryCart();

  // Use context values directly to ensure re-rendering
  const foodItems = foodCart.items;
  const groceryItems = groceryCart.items;

  const currentCart =
    activeCartType === "food"
      ? foodCart
      : activeCartType === "grocery"
      ? groceryCart
      : foodCart.items.length > 0
      ? foodCart
      : groceryCart.items.length > 0
      ? groceryCart
      : null;

  const cartItems = currentCart?.items ?? [];

  if (!currentCart) {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="cart-outline" size={60} color="#9CA3AF" />
        <Text style={styles.emptyText}>Your cart is empty</Text>
      </View>
    );
  }

  const removeItem = (id: string) => {
    Alert.alert("Remove item", "Remove this item from your cart?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => currentCart.removeFromCart(id),
      },
    ]);
  };

  const incrementQuantity = (id: string) => {
    currentCart.increaseQty(id);
  };

  const decrementQuantity = (id: string) => {
    currentCart.decreaseQty(id);
  };

  const totalAmount = currentCart.totalAmount;
  const managerId = cartItems[0]?.managerId ?? "";

  const renderItem = ({ item }: { item: any }) => {
    const unitLabel = item.unit || "pc";
    const lineTotal = item.price * item.quantity;

    return (
      <View style={styles.cartItem}>
        {/* Product image */}
        {item.imageUrl && item.imageUrl !== "" ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.cartImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.cartImagePlaceholder}>
            <Ionicons name="image-outline" size={24} color="#9CA3AF" />
          </View>
        )}

        {/* Product Info */}
        <View style={styles.cartInfo}>
          <Text style={styles.cartName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.cartUnit}>
            Qty: {item.quantity} {unitLabel}
          </Text>
          <Text style={styles.cartLineTotal}>₹{lineTotal.toFixed(2)}</Text>
        </View>

        {/* Quantity Controls */}
        <View style={styles.quantityContainer}>
          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() => decrementQuantity(item.id)}
          >
            <Text style={styles.qtyButtonText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.quantityText}>{item.quantity}</Text>
          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() => incrementQuantity(item.id)}
          >
            <Text style={styles.qtyButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        {/* Delete Button */}
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => removeItem(item.id)}
        >
          <Ionicons name="trash-outline" size={20} color="#EF4444" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.headerRow}>
        {/* Title */}
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>My Cart</Text>
          <Text style={styles.subtitle}>
            {cartItems.length} item{cartItems.length === 1 ? "" : "s"}
          </Text>
          <View style={styles.activeCartBadge}>
            <Ionicons
              name={activeCartType === "food" ? "restaurant" : "basket"}
              size={14}
              color="#FFFFFF"
            />
            <Text style={styles.activeCartText}>
              {activeCartType === "food" ? "Food Cart" : "Grocery Cart"}
            </Text>
          </View>
        </View>
      </View>

      <FlatList
        data={cartItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons
              name="cart-outline"
              size={60}
              color="#9CA3AF"
              style={styles.emptyIcon}
            />
            <Text style={styles.emptyText}>Your cart is empty</Text>
            <Text style={styles.emptySub}>
              {activeCartType === "food"
                ? "Add some delicious food from the home screen."
                : "Add some fresh groceries from the home screen."}
            </Text>
            <TouchableOpacity
              style={styles.backHomeBtn}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.backHomeText}>Browse items</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
      />

      {cartItems.length > 0 && (
        <View style={styles.totalBar}>
          <View>
            <Text style={styles.totalLabel}>Total amount</Text>
            <Text style={styles.totalValue}>₹{totalAmount.toFixed(2)}</Text>
          </View>
          <TouchableOpacity
            style={styles.checkoutButton}
            onPress={() => {
              if (activeCartType === "food" && !managerId) {
                Alert.alert(
                  "Error",
                  "Restaurant information missing. Please re-add the item."
                );
                return;
              }
              navigation.navigate("Home", {
                screen: "Checkout",
              });
            }}
          >
            <Text style={styles.checkoutButtonText}>Checkout</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 140,
    flexGrow: 1,
  },
  cartItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  cartImage: {
    width: 60,
    height: 60,
    borderRadius: 12,
    marginRight: 16,
    backgroundColor: "#F3F4F6",
  },
  cartImagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 12,
    marginRight: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  cartInfo: {
    flex: 1,
  },
  cartName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 2,
  },
  cartOptionLabel: {
    fontSize: 14,
    color: "#F97316",
    fontWeight: "600",
    marginBottom: 4,
  },
  cartUnit: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 4,
  },
  cartLineTotal: {
    fontSize: 16,
    fontWeight: "700",
    color: "#F97316",
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 8,
  },
  qtyButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F97316",
    justifyContent: "center",
    alignItems: "center",
  },
  qtyButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  quantityText: {
    marginHorizontal: 12,
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  deleteButton: {
    padding: 8,
    marginLeft: 8,
  },
  separator: {
    height: 0,
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  emptyIcon: {
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
  },
  backHomeBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: "#F97316",
  },
  backHomeText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  totalBar: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#92400E",
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 12,
  },
  totalLabel: {
    fontSize: 13,
    color: "#FCD34D",
  },
  totalValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    marginTop: 2,
  },
  checkoutButton: {
    backgroundColor: "#F97316",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
  },
  checkoutButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    shadowColor: "#92400E",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  activeCartBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#F97316",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 6,
  },
  activeCartText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 6,
  },
});
