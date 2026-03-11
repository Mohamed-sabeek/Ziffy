// screens/ProductDetail.tsx - ✅ CONTEXT-BASED CART SYSTEM
import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useGroceryCart } from "../contexts/GroceryCartContext";
import { useActiveCart } from "../contexts/ActiveCartContext";
import { useFoodCart } from "../contexts/FoodCartContext";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { useEffect } from "react";

type QuantityOption = {
  label: string;
  quantity: number;
  pricePerUnit: number;
};

type Product = {
  id: string;
  name: string;
  category: string;
  unit: "kg" | "ltr" | "piece" | "pack";
  stockPerUnit: number;
  imageUrl?: string | null;
  quantityOptions?: QuantityOption[];
  managerId?: string;
};

export default function ProductDetail({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  // ---------- hooks FIRST ----------
  const foodCart = useFoodCart();
  const groceryCart = useGroceryCart();
  const { activeCartType, setActiveCartType } = useActiveCart();

  const passedProduct: Product | undefined = route?.params?.product;
  const productId: string | undefined = route?.params?.productId;

  const [product, setProduct] = useState<Product | null>(passedProduct ?? null);
  const [selectedOption, setSelectedOption] = useState<QuantityOption | null>(
    null,
  );

  useEffect(() => {
    setActiveCartType("grocery");
  }, [setActiveCartType]);

  useEffect(() => {
    if (passedProduct) return;
    if (!productId) return;

    const fetchProduct = async () => {
      const ref = doc(db, "products", productId);
      const snap = await getDoc(ref);
      setProduct(
        snap.exists() ? ({ id: snap.id, ...snap.data() } as Product) : null,
      );
    };

    fetchProduct();
  }, [productId, passedProduct]);

  const unitLabel =
    product?.unit === "kg"
      ? "kg"
      : product?.unit === "ltr"
        ? "ltr"
        : product?.unit === "piece"
          ? "pc"
          : "pack";

  const availableOptions: QuantityOption[] = useMemo(() => {
    if (!product) return [];

    if (product.quantityOptions?.length) {
      return [...product.quantityOptions]
        .filter((o) => o.quantity <= product.stockPerUnit)
        .sort((a, b) => a.quantity - b.quantity);
    }

    return product.stockPerUnit > 0
      ? [{ label: `1 ${unitLabel}`, quantity: 1, pricePerUnit: 40 }]
      : [];
  }, [product, unitLabel]);

  useEffect(() => {
    if (!product) return;
    if (!selectedOption && availableOptions.length > 0) {
      setSelectedOption(
        availableOptions.find((o) => o.quantity === 1) ?? availableOptions[0],
      );
    }
  }, [availableOptions, product]);

  // ---------- ONLY NOW conditional return ----------
  if (!product) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text>Product not found</Text>
      </View>
    );
  }

  const handleSelectOption = (option: QuantityOption) => {
    if (option.quantity > product.stockPerUnit) {
      Alert.alert(
        "Out of stock",
        `Only ${product.stockPerUnit.toFixed(2)} ${unitLabel} available.`,
      );
      return;
    }
    setSelectedOption(option);
  };

  const addItem = () => {
    if (!product.managerId) {
      Alert.alert(
        "Product error",
        "This product is not linked to a manager. Please contact support.",
      );
      return;
    }

    groceryCart.addToCart({
      id: product.id,
      name: product.name,
      price: selectedOption!.pricePerUnit,
      quantity: selectedOption!.quantity,
      stock: product.stockPerUnit,
      unit: product.unit, // ✅ FIXED (see problem 2)
      imageUrl: product.imageUrl || "",
      itemType: "grocery",
      managerId: product.managerId, // ✅ GUARANTEED
    });

    Alert.alert("Added to cart", `${product.name} added to cart`);
    navigation.goBack();
  };

  const handleAddToCart = () => {
    if (!selectedOption) {
      Alert.alert("Please select", "Choose a quantity option first");
      return;
    }

    if (product.stockPerUnit <= 0) {
      Alert.alert("Out of stock", "This product is currently out of stock.");
      return;
    }

    // 🛑 Food cart exists → ask user to switch
    if (activeCartType === "food") {
      Alert.alert(
        "Switch cart?",
        "Your cart has food items. Clear cart and switch to grocery?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Switch",
            style: "destructive",
            onPress: () => {
              foodCart.clearCart(); // ✅ CLEAR FOOD CART
              setActiveCartType("grocery");
              addItem();
            },
          },
        ],
      );
      return;
    }

    // 🟢 No conflict → add normally
    setActiveCartType("grocery");
    addItem();
  };

  // ✅ FIXED: Better image handling
  const imageSource =
    product.imageUrl && product.imageUrl !== ""
      ? { uri: product.imageUrl }
      : require("../assets/ziffy-icon.png");

  const isOutOfStock = product.stockPerUnit <= 0;

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.container}>
        {/* Product Image */}
        <Image source={imageSource} style={styles.image} resizeMode="cover" />

        {/* Product Info */}
        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.category}>{product.category}</Text>

        {/* Availability */}
        <View
          style={[
            styles.stockContainer,
            isOutOfStock ? styles.outOfStock : styles.inStock,
          ]}
        >
          <Text style={styles.stockText}>
            {isOutOfStock
              ? "Out of stock"
              : `Available: ${product.stockPerUnit.toFixed(2)} ${unitLabel}`}
          </Text>
        </View>

        {/* Quantity Options */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Quantity</Text>
          <View style={styles.optionsGrid}>
            {availableOptions.map((option) => (
              <TouchableOpacity
                key={option.label}
                style={[
                  styles.optionPill,
                  selectedOption?.label === option.label &&
                    styles.optionPillActive,
                  option.quantity > product.stockPerUnit &&
                    styles.optionPillDisabled,
                  isOutOfStock && styles.optionPillDisabled,
                ]}
                onPress={() => !isOutOfStock && handleSelectOption(option)}
                disabled={
                  isOutOfStock || option.quantity > product.stockPerUnit
                }
              >
                <Text
                  style={[
                    styles.optionLabelText,
                    selectedOption?.label === option.label &&
                      styles.optionLabelTextActive,
                    (isOutOfStock || option.quantity > product.stockPerUnit) &&
                      styles.optionLabelTextDisabled,
                  ]}
                >
                  {option.label}
                </Text>
                <Text
                  style={[
                    styles.optionPriceText,
                    selectedOption?.label === option.label &&
                      styles.optionPriceTextActive,
                    (isOutOfStock || option.quantity > product.stockPerUnit) &&
                      styles.optionPriceTextDisabled,
                  ]}
                >
                  ₹{option.pricePerUnit.toFixed(0)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Selected Option Preview */}
          {selectedOption && (
            <View style={styles.selectedPreview}>
              <Text style={styles.selectedText}>
                Selected: {selectedOption.label} • ₹
                {selectedOption.pricePerUnit.toFixed(0)}
              </Text>
            </View>
          )}
        </View>

        {/* Add to Cart Button */}
        <TouchableOpacity
          style={[
            styles.addBtn,
            (!selectedOption || isOutOfStock) && styles.addBtnDisabled,
          ]}
          onPress={handleAddToCart}
          disabled={!selectedOption || isOutOfStock}
        >
          <Text
            style={[
              styles.addBtnText,
              (!selectedOption || isOutOfStock) && styles.addBtnTextDisabled,
            ]}
          >
            {isOutOfStock
              ? "Out of Stock"
              : selectedOption
                ? "Add to Cart"
                : "Select Quantity"}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    backgroundColor: "#FFF7ED",
  },
  container: {
    flex: 1,
    padding: 20,
    alignItems: "center",
  },
  image: {
    width: 240,
    height: 240,
    marginBottom: 24,
    borderRadius: 20,
    backgroundColor: "#FFEDD5",
  },
  name: {
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 4,
    color: "#111827",
    textAlign: "center",
  },
  category: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 20,
    textAlign: "center",
  },
  stockContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 24,
  },
  inStock: {
    backgroundColor: "#ECFDF5",
  },
  outOfStock: {
    backgroundColor: "#FEF2F2",
  },
  stockText: {
    fontSize: 14,
    fontWeight: "600",
  },
  section: {
    width: "100%",
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
    textAlign: "center",
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  optionPill: {
    width: "30%",
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  optionPillActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
    shadowColor: "#F97316",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 8,
  },
  optionPillDisabled: {
    backgroundColor: "#F9FAFB",
    borderColor: "#E5E7EB",
    opacity: 0.5,
  },
  optionLabelText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  optionLabelTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  optionLabelTextDisabled: {
    color: "#9CA3AF",
  },
  optionPriceText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginTop: 2,
  },
  optionPriceTextActive: {
    color: "#FFFFFF",
  },
  optionPriceTextDisabled: {
    color: "#9CA3AF",
  },
  selectedPreview: {
    backgroundColor: "#F0F9FF",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#0EA5E9",
    marginTop: 16,
  },
  selectedText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0369A1",
    textAlign: "center",
  },
  addBtn: {
    width: "100%",
    backgroundColor: "#F97316",
    paddingVertical: 18,
    borderRadius: 20,
    alignItems: "center",
    shadowColor: "#F97316",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 12,
  },
  addBtnDisabled: {
    backgroundColor: "#FCD34D",
    shadowOpacity: 0.2,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  addBtnTextDisabled: {
    color: "#92400E",
  },
});
