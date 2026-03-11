// screens/Favorites.tsx - ✅ IMAGE-ONLY DESIGN LIKE UserDashboard!
import React, { useState, useEffect } from "react";
import {
  View,
  FlatList,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  doc,
  collection,
  onSnapshot,
  QuerySnapshot,
  DocumentData,
  updateDoc,
  arrayRemove,
} from "firebase/firestore";
import { db, auth } from "../firebaseConfig";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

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
  pricePerUnit?: number;
  stockPerUnit?: number;
  imageUrl?: string;
  quantityOptions?: QuantityOption[];
  rating?: number;
};

// 🔥 SAME IMAGE-ONLY CARD AS UserDashboard
const FavoriteProductCard: React.FC<{
  product: Product;
  onPress: () => void;
  onFavoriteToggle: () => void;
}> = ({ product, onPress, onFavoriteToggle }) => {
  const getDisplayPrice = () => {
    if (!product.quantityOptions?.length) return "₹--";

    // ✅ 1️⃣ Prefer exact 1 unit price (BEST)
    const exactUnit = product.quantityOptions.find((opt) => opt.quantity === 1);

    if (exactUnit) {
      return `₹${exactUnit.pricePerUnit}/${product.unit}`;
    }

    // ✅ 2️⃣ Fallback: calculate per-unit price
    const opt = product.quantityOptions[0];
    const perUnitPrice = opt.pricePerUnit / opt.quantity;

    return `₹${perUnitPrice.toFixed(0)}/${product.unit}`;
  };

  return (
    <TouchableOpacity
      style={styles.productCard}
      onPress={onPress}
      activeOpacity={0.9}
    >
      {/* FULL IMAGE - NO VISIBLE CONTAINER */}
      <Image
        source={{ uri: product.imageUrl || "" }}
        style={styles.productImage}
        resizeMode="cover"
      />

      {/* 🔥 REMOVE HEART - TOP RIGHT (RED) */}
      <TouchableOpacity
        style={styles.removeHeartButton}
        onPress={(e) => {
          e.stopPropagation();
          onFavoriteToggle();
        }}
      >
        <Ionicons name="heart" size={22} color="#FF6B6B" />
      </TouchableOpacity>

      {/* 🔥 NAME + PRICE OVERLAY - BOTTOM */}
      <View style={styles.overlayBottom}>
        <Text style={styles.productNameOverlay} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={styles.productPriceOverlay}>{getDisplayPrice()}</Text>
      </View>
    </TouchableOpacity>
  );
};

const Favorites = ({ navigation }: { navigation: any }) => {
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [favoritesIds, setFavoritesIds] = useState<string[]>([]);
  const user = auth.currentUser;

  // 🔥 Load user's favorites array
  useEffect(() => {
    if (!user) return;

    const userRef = doc(db, "users", user.uid);
    const unsubUser = onSnapshot(userRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as any;
      const userFavorites: string[] = data.favorites || [];
      setFavoritesIds(userFavorites);
    });

    return () => unsubUser();
  }, [user]);

  // 🔥 Load ALL products
  useEffect(() => {
    const productsRef = collection(db, "products");
    const unsubProducts = onSnapshot(
      productsRef,
      (snap: QuerySnapshot<DocumentData>) => {
        const productList: Product[] = snap.docs.map(
          (d: any) =>
            ({
              id: d.id,
              ...d.data(),
            } as Product)
        );
        setAllProducts(productList);
        setLoading(false);
      }
    );

    return () => unsubProducts();
  }, []);

  // 🔥 Filter favorites
  const favoriteProducts = allProducts.filter((p) =>
    favoritesIds.includes(p.id)
  );

  const removeFavorite = async (productId: string) => {
    if (!user) return;

    Alert.alert("Remove Favorite", "Remove from favorites?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            const userRef = doc(db, "users", user.uid);
            await updateDoc(userRef, {
              favorites: arrayRemove(productId),
            });
          } catch (error) {
            Alert.alert("Error", "Failed to remove");
          }
        },
      },
    ]);
  };

  const renderProduct = ({ item }: { item: Product }) => (
    <FavoriteProductCard
      product={item}
      onPress={() => navigation.navigate("ProductDetail", { product: item })}
      onFavoriteToggle={() => removeFavorite(item.id)}
    />
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <Ionicons name="heart-outline" size={72} color="#FED7AA" />
        <Text style={styles.loadingText}>Loading favorites...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#92400E" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Favorites</Text>
          <Text style={styles.headerSubtitle}>
            {favoriteProducts.length} items
          </Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="heart" size={26} color="#F97316" />
        </View>
      </View>

      <FlatList
        data={favoriteProducts}
        renderItem={renderProduct}
        keyExtractor={(item) => item.id}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="heart-outline" size={96} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No favorites yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap ❤️ on products to save them here
            </Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.browseBtnText}>Browse Products</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF7ED" },

  // Header (unchanged)
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 6,
  },
  headerContent: { flex: 1, marginLeft: 14 },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 2,
  },
  headerSubtitle: { fontSize: 14, color: "#6B7280", fontWeight: "600" },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#F97316",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 6,
  },

  // 🔥 SAME AS USERDASHBOARD - IMAGE ONLY!
  listContent: { paddingHorizontal: 12, paddingBottom: 24 },
  productCard: {
    width: (SCREEN_WIDTH - 32 - 8) / 2,
    height: 180,
    marginBottom: 12,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#92400E",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
    // NO BACKGROUND - PURE IMAGE!
  },
  productImage: {
    width: "100%",
    height: "100%",
    // FULL IMAGE FILL - NO CONTAINER!
  },
  removeHeartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  overlayBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.7)",
    padding: 10,
  },
  productNameOverlay: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 2,
  },
  productPriceOverlay: {
    color: "#F97316",
    fontSize: 12,
    fontWeight: "900",
  },

  // Empty/Loading (unchanged)
  center: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  loadingText: {
    fontSize: 18,
    color: "#6B7280",
    marginTop: 20,
    fontWeight: "600",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 60,
    paddingTop: 80,
  },
  emptyTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
    marginTop: 32,
    marginBottom: 12,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 17,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 26,
    marginBottom: 36,
  },
  browseBtn: {
    backgroundColor: "#F97316",
    paddingHorizontal: 36,
    paddingVertical: 18,
    borderRadius: 24,
    shadowColor: "#F97316",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 12,
  },
  browseBtnText: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
});

export default Favorites;
