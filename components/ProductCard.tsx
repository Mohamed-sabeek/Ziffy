import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  doc,
  setDoc,
  serverTimestamp,
  deleteDoc,
  getDoc,
} from "firebase/firestore";
import { db, auth } from "../firebaseConfig";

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
  imageUrl?: string;
  imagePath?: string;
  quantityOptions?: QuantityOption[];
  rating?: number;
};

type ProductCardProps = {
  product: Product;
  onPress?: (product: Product) => void;
  showAddToCart?: boolean;
};

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
  showAddToCart = false,
}) => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);

  // ✅ Calculate price range from quantityOptions
  const getPriceRange = () => {
    if (product.quantityOptions && product.quantityOptions.length > 0) {
      const prices = product.quantityOptions.map((opt) => opt.pricePerUnit);
      return {
        min: Math.min(...prices),
        max: Math.max(...prices),
      };
    }
    return { min: 0, max: 0 };
  };

  const priceRange = getPriceRange();
  const hasPriceRange = priceRange.min > 0 && priceRange.max > priceRange.min;
  const displayPrice = Math.floor(priceRange.min);
  const displayMaxPrice = Math.floor(priceRange.max);

  useEffect(() => {
    checkIfFavorite();
    loadProductImage();
  }, [product.id, product.imageUrl, product.imagePath]);

  const loadProductImage = () => {
    if (product.imageUrl) {
      setImageUri(product.imageUrl);
    } else if (product.imagePath) {
      setImageUri(product.imagePath);
    } else {
      setImageUri(null);
    }
  };

  const checkIfFavorite = async () => {
    if (!auth.currentUser) return;
    try {
      const favoriteId = `${auth.currentUser.uid}_${product.id}`;
      const snap = await getDoc(doc(db, "favorites", favoriteId));
      setIsFavorite(snap.exists());
    } catch {}
  };

  const toggleFavorite = async () => {
    if (!auth.currentUser) {
      Alert.alert("Login Required", "Please login to save favorites");
      return;
    }

    try {
      const favoriteId = `${auth.currentUser.uid}_${product.id}`;

      if (isFavorite) {
        await deleteDoc(doc(db, "favorites", favoriteId));
        setIsFavorite(false);
      } else {
        await setDoc(doc(db, "favorites", favoriteId), {
          userId: auth.currentUser.uid,
          productId: product.id,
          product,
          createdAt: serverTimestamp(),
        });
        setIsFavorite(true);
      }
    } catch {}
  };

  const unitLabel = (unit: string) =>
    unit === "kg"
      ? "kg"
      : unit === "ltr"
      ? "L"
      : unit === "piece"
      ? "pc"
      : "pack";

  return (
    <TouchableOpacity
      style={[styles.card, product.stockPerUnit <= 0 && styles.cardOutOfStock]}
      activeOpacity={product.stockPerUnit > 0 ? 0.9 : 0.7}
      onPress={() => onPress?.(product)}
      disabled={product.stockPerUnit <= 0}
    >
      <View style={styles.imageContainer}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.productImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.placeholderImage}>
            <Ionicons name="image-outline" size={48} color="#FED7AA" />
          </View>
        )}

        <TouchableOpacity
          style={[styles.heartBtn, isFavorite && styles.heartBtnActive]}
          onPress={(e) => {
            e.stopPropagation();
            toggleFavorite();
          }}
        >
          <Ionicons
            name={isFavorite ? "heart" : "heart-outline"}
            size={20}
            color={isFavorite ? "#FFFFFF" : "#92400E"}
          />
        </TouchableOpacity>

        {product.stockPerUnit === 0 ? (
          <View style={styles.outOfStockBadge}>
            <Text style={styles.outOfStockText}>OUT</Text>
          </View>
        ) : product.stockPerUnit < 5 ? (
          <View style={styles.lowStockBadge}>
            <Text style={styles.lowStockText}>LOW</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.productInfo}>
        <Text style={styles.productName} numberOfLines={2}>
          {product.name || "No name"}
        </Text>
        <Text style={styles.productCategory}>
          {product.category || "No category"}
        </Text>

        {product.rating ? (
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={styles.ratingText}>{product.rating.toFixed(1)}</Text>
          </View>
        ) : (
          <View style={styles.ratingRowSpacer} />
        )}

        {/* ✅ NEW PRICE RANGE DISPLAY */}
        <View style={styles.priceContainer}>
          {hasPriceRange ? (
            <>
              <Text style={styles.originalPrice}>₹{displayMaxPrice}</Text>
              <Text style={styles.price}>₹{displayPrice}</Text>
            </>
          ) : (
            <Text style={styles.price}>₹{displayPrice}</Text>
          )}
          <Text style={styles.unitText}>/{unitLabel(product.unit)}</Text>
        </View>

        {/* ✅ Price range hint */}
        {hasPriceRange && (
          <Text style={styles.priceRangeHint} numberOfLines={1}>
            {product.quantityOptions?.[0]?.label || "Multiple sizes"}
          </Text>
        )}
      </View>

      {showAddToCart && product.stockPerUnit > 0 && (
        <TouchableOpacity
          style={styles.addBtn}
          onPress={(e) => {
            e.stopPropagation();
          }}
        >
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

export default ProductCard;

const styles = StyleSheet.create({
  card: {
    flex: 1,
    width: 180,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 18,
    shadowColor: "#92400E",
    shadowOpacity: 0.14,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
    overflow: "hidden",
  },
  cardOutOfStock: {
    opacity: 0.6,
  },
  imageContainer: {
    width: "100%",
    height: 136,
    borderRadius: 20,
    overflow: "hidden",
    position: "relative",
    marginBottom: 14,
    backgroundColor: "#FFEDD5",
  },
  productImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  placeholderImage: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  heartBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 6,
  },
  heartBtnActive: {
    backgroundColor: "#F97316",
    shadowColor: "#F97316",
    shadowOpacity: 0.45,
  },
  outOfStockBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(239, 68, 68, 0.96)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 18,
    shadowColor: "#EF4444",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 6,
  },
  outOfStockText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  lowStockBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(245, 158, 11, 0.96)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 18,
    shadowColor: "#F59E0B",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 6,
  },
  lowStockText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
    lineHeight: 20,
  },
  productCategory: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
    marginBottom: 6,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  ratingRowSpacer: {
    height: 14,
    marginBottom: 10,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#111827",
    marginLeft: 6,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 4,
  },
  originalPrice: {
    fontSize: 14,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
    marginRight: 6,
  },
  price: {
    fontSize: 22,
    fontWeight: "900",
    color: "#F97316",
    marginRight: 4,
  },
  unitText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "700",
  },
  priceRangeHint: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
  },
  addBtn: {
    marginTop: 6,
    backgroundColor: "#F97316",
    paddingVertical: 12,
    borderRadius: 18,
    alignItems: "center",
    shadowColor: "#F97316",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 14,
    elevation: 10,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
});
