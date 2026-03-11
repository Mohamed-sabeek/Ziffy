import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Dimensions,
  Alert,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { db, auth } from "../firebaseConfig";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  QuerySnapshot,
  DocumentData,
  query,
  where,
} from "firebase/firestore";
import { CATEGORY_TREE } from "../utils/categoryTree";
import { SUBCATEGORY_IMAGES } from "../utils/subcategoryImages";
import { useFoodCart } from "../contexts/FoodCartContext";
import { useGroceryCart } from "../contexts/GroceryCartContext";
import { useActiveCart } from "../contexts/ActiveCartContext";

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
  subCategory?: string; // 🔥 ADD THIS
  unit: "kg" | "ltr" | "piece" | "pack";
  stockPerUnit: number;
  imageUrl?: string;
  quantityOptions?: QuantityOption[];
  rating?: number;
  managerId: string;
};

type Props = {
  navigation: any;
  route: any;
};

// 🔥 EXACT SAME CARD AS UserDashboard/Favorites
const ProductCard: React.FC<{
  product: Product;
  onPress: () => void;
  isFavorite: boolean;
  onFavoriteToggle: () => void;
  onRatingPress: () => void;
}> = ({ product, onPress, isFavorite, onFavoriteToggle, onRatingPress }) => {
  const getDisplayPrice = () => {
    const options = product.quantityOptions;

    if (!options || options.length === 0) {
      return `₹40/${product.unit}`;
    }

    // 1️⃣ Exact 1-unit option (1kg / 1ltr / 1 piece / 1 pack)
    const oneUnit = options.find((opt) => opt.quantity === 1);
    if (oneUnit) {
      return `₹${oneUnit.pricePerUnit.toFixed(0)}/${product.unit}`;
    }

    // 2️⃣ Convert smallest quantity → per-unit price
    const smallest = options.reduce((a, b) =>
      a.quantity < b.quantity ? a : b
    );

    const perUnitPrice = smallest.pricePerUnit / smallest.quantity;
    return `₹${perUnitPrice.toFixed(0)}/${product.unit}`;
  };

  return (
    <TouchableOpacity
      style={[
        styles.productCard,
        product.stockPerUnit <= 0 && styles.productCardOutOfStock,
      ]}
      onPress={onPress}
      activeOpacity={0.9}
      disabled={product.stockPerUnit <= 0}
    >
      {/* FULL IMAGE - NO CONTAINER VISIBLE */}
      <Image
        source={
          product.imageUrl
            ? { uri: product.imageUrl }
            : require("../assets/ziffy-icon.png")
        }
        style={styles.productImage}
        resizeMode="cover"
      />

      {/* 🔥 HEART TOP-RIGHT - TRANSPARENT */}
      <TouchableOpacity
        style={styles.heartButton}
        onPress={(e) => {
          e.stopPropagation();
          onFavoriteToggle();
        }}
      >
        <Ionicons
          name={isFavorite ? "heart" : "heart-outline"}
          size={22}
          color={isFavorite ? "#FF6B6B" : "#FFFFFF"}
        />
      </TouchableOpacity>

      {/* 🔥 STAR TOP-LEFT */}
      <TouchableOpacity
        style={styles.ratingButton}
        onPress={(e) => {
          e.stopPropagation();
          onRatingPress();
        }}
      >
        <Ionicons name="star" size={20} color="#FFD700" />
        <Text style={styles.ratingText}>{product.rating || 0}</Text>
      </TouchableOpacity>

      {/* 🔥 NAME + PRICE ON IMAGE BOTTOM */}
      <View style={styles.overlayBottom}>
        <Text style={styles.productNameOverlay} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={styles.productPriceOverlay}>{getDisplayPrice()}</Text>
      </View>

      {/* Out of Stock */}
      {product.stockPerUnit <= 0 && (
        <View style={styles.outOfStockOverlay}>
          <Text style={styles.outOfStockText}>Out of Stock</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const CategoryProducts: React.FC<Props> = ({ navigation, route }) => {
  const categoryId: string | undefined = route?.params?.categoryId;
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [currentRatingProduct, setCurrentRatingProduct] =
    useState<Product | null>(null);
  const [tempRating, setTempRating] = useState(0);
  const user = auth.currentUser;
  const foodCart = useFoodCart();
  const groceryCart = useGroceryCart();
  const { activeCartType, setActiveCartType } = useActiveCart();

  // ✅ If opened without category (from bottom tab), show empty state
  if (!categoryId) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Ionicons name="grid-outline" size={64} color="#9CA3AF" />
        <Text style={{ marginTop: 12, color: "#6B7280", fontSize: 16 }}>
          Please select a category
        </Text>
      </View>
    );
  }

  const categoryKey = (categoryId || "").toLowerCase();
  const subList = CATEGORY_TREE[categoryKey]?.subCategories || [];
  const [activeSubCategory, setActiveSubCategory] = useState(
    subList[0]?.id || ""
  );

  const config = CATEGORY_TREE[categoryKey] ?? {
    title: "Category",
    subCategories: [],
  };

  // Invalid category check
  useEffect(() => {
    if (!CATEGORY_TREE[categoryKey]) {
      Alert.alert("Invalid Category", "This category is not available");
      navigation.goBack();
    }
  }, [categoryKey, navigation]);

  // 🔥 Realtime products + favorites
  useEffect(() => {
    if (!activeSubCategory) {
      setProducts([]);
      setLoading(false);
      return;
    }

    // Safer Firestore query - handles missing subCategory field
    const q = query(
      collection(db, "products"),
      where("category", "==", categoryKey)
    );

    const unsubProducts = onSnapshot(q, (snap: QuerySnapshot<DocumentData>) => {
      const list: Product[] = snap.docs
        .map((d) => {
          const data = d.data();

          return {
            id: d.id,
            name: data.name,
            category: data.category,
            subCategory: data.subCategory,
            unit: data.unit,
            stockPerUnit: data.stockPerUnit,
            imageUrl: data.imageUrl,
            quantityOptions: data.quantityOptions,
            rating: data.rating ?? 0,

            managerId: data.managerId ?? "",
          };
        })
        .filter((p) => !p.subCategory || p.subCategory === activeSubCategory)
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
      setProducts(list);
      setLoading(false);
    });

    // User favorites
    if (user) {
      const userRef = doc(db, "users", user.uid);
      const unsubFavorites = onSnapshot(userRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data() as any;
          setFavorites(new Set(data.favorites || []));
        }
      });
      return () => {
        unsubProducts();
        unsubFavorites();
      };
    }

    return () => unsubProducts();
  }, [categoryKey, activeSubCategory, user]);

  // Safety guard against vegetables route
  useEffect(() => {
    if ((categoryId || "").toLowerCase() === "vegetables") {
      navigation.goBack();
    }
  }, [categoryId, navigation]);

  // Reset subcategory when category changes
  useEffect(() => {
    const first = CATEGORY_TREE[categoryKey]?.subCategories[0]?.id;
    if (first) {
      setActiveSubCategory(first);
    }
  }, [categoryKey]);

  // 🔥 Toggle favorite
  const toggleFavorite = async (productId: string) => {
    if (!user) return;
    try {
      const userRef = doc(db, "users", user.uid);
      if (favorites.has(productId)) {
        await updateDoc(userRef, { favorites: arrayRemove(productId) });
      } else {
        await updateDoc(userRef, { favorites: arrayUnion(productId) });
      }
    } catch (error) {
      Alert.alert("Error", "Failed to update favorites");
    }
  };

  // 🔥 Rating modal
  const showRatingModal = (product: Product) => {
    setCurrentRatingProduct(product);
    setTempRating(product.rating || 0);
    setRatingModalVisible(true);
  };

  const saveRating = async () => {
    if (!user || !currentRatingProduct || tempRating === 0) return;
    try {
      const productRef = doc(db, "products", currentRatingProduct.id);
      await updateDoc(productRef, { rating: tempRating });
      setRatingModalVisible(false);
    } catch (error) {
      Alert.alert("Error", "Failed to save rating");
    }
  };

  const handlePressProduct = (product: Product) => {
    // 🚫 Food cart active → ask switch
    if (activeCartType === "food") {
      Alert.alert(
        "Switch cart?",
        "Your cart has food items. Clear cart and switch to grocery?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Switch",
            onPress: () => {
              foodCart.clearCart();
              setActiveCartType("grocery");

              navigation.navigate("ProductDetail", {
                product: {
                  ...product,
                  managerId: product.managerId,
                  itemType: "grocery",
                },
              });
            },
          },
        ]
      );
      return;
    }

    // ✅ Normal grocery flow
    setActiveCartType("grocery");
    navigation.navigate("ProductDetail", {
      product: {
        ...product,
        managerId: product.managerId,
        itemType: "grocery",
      },
    });
  };

  const renderProduct = ({ item }: { item: Product }) => {
    return (
      <ProductCard
        product={item}
        onPress={() => handlePressProduct(item)}
        isFavorite={favorites.has(item.id)}
        onFavoriteToggle={() => toggleFavorite(item.id)}
        onRatingPress={() => showRatingModal(item)}
      />
    );
  };

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>{config.title}</Text>
          <Text style={styles.productCount}>{products.length} items</Text>
        </View>
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#F97316" />
        </View>
      ) : (
        <View style={{ flex: 1, flexDirection: "row" }}>
          {/* ✅ LEFT SIDEBAR — ALWAYS VISIBLE */}
          <View style={styles.sideBar}>
            {config.subCategories.map((sc) => (
              <TouchableOpacity
                key={sc.id}
                style={[
                  styles.sideItem,
                  activeSubCategory === sc.id && styles.sideItemActive,
                ]}
                onPress={() => setActiveSubCategory(sc.id)}
              >
                <Image
                  source={SUBCATEGORY_IMAGES[sc.id]}
                  style={styles.sideImage}
                  resizeMode="cover"
                />
                <Text
                  style={[
                    styles.sideText,
                    activeSubCategory === sc.id && styles.sideTextActive,
                  ]}
                  numberOfLines={2}
                >
                  {sc.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ✅ RIGHT SIDE — CONDITIONAL */}
          <View style={{ flex: 1 }}>
            {products.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="grid-outline" size={64} color="#9CA3AF" />
                <Text style={styles.emptyText}>No products found</Text>
              </View>
            ) : (
              <FlatList
                data={products}
                renderItem={renderProduct}
                keyExtractor={(item) => item.id}
                numColumns={2}
                columnWrapperStyle={{ justifyContent: "space-between" }}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>
        </View>
      )}

      {/* 🔥 RATING MODAL */}
      <Modal
        visible={ratingModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRatingModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.ratingModal}>
            <Text style={styles.modalTitle}>{currentRatingProduct?.name}</Text>
            <View style={styles.starsContainer}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setTempRating(star)}
                  style={styles.starButton}
                >
                  <Ionicons
                    name={tempRating >= star ? "star" : "star-outline"}
                    size={32}
                    color="#FFD700"
                  />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setRatingModalVisible(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={saveRating}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFF7ED" },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 6,
    marginRight: 12,
  },
  headerContent: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#111827" },
  productCount: { fontSize: 14, color: "#6B7280", fontWeight: "600" },

  // Content
  loaderBox: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyBox: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { fontSize: 16, color: "#6B7280", marginTop: 12 },
  listContent: { paddingHorizontal: 12, paddingBottom: 100 },
  productRow: { justifyContent: "space-between" },

  // 🔥 IDENTICAL TO DASHBOARD - IMAGE ONLY!
  productCard: {
    width: (SCREEN_WIDTH - 100 - 24 - 12) / 2,
    height: 180,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#92400E",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
  },
  productCardOutOfStock: { opacity: 0.7 },
  productImage: { width: "100%", height: "100%" },
  heartButton: {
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
  ratingButton: {
    position: "absolute",
    top: 8,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  ratingText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: "700",
    color: "#111827",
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
  productPriceOverlay: { color: "#F97316", fontSize: 12, fontWeight: "900" },
  outOfStockOverlay: {
    position: "absolute",
    top: 50,
    left: 0,
    right: 0,
    backgroundColor: "rgba(239,68,68,0.95)",
    paddingVertical: 8,
    alignItems: "center",
  },
  outOfStockText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },

  // 🔥 RATING MODAL - FIXED
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  ratingModal: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    width: "80%",
    maxWidth: 300,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 20,
  },
  starsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 24,
  },
  starButton: {
    padding: 4,
    marginHorizontal: 2,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    paddingVertical: 12,
    borderRadius: 12,
    marginRight: 8,
    alignItems: "center",
  },
  saveBtn: {
    flex: 1,
    backgroundColor: "#F97316",
    paddingVertical: 12,
    borderRadius: 12,
    marginLeft: 8,
    alignItems: "center",
  },
  cancelText: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "600",
  },
  saveText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },

  // Sidebar
  sideBar: {
    width: 100,
    backgroundColor: "#FFFFFF",
    paddingVertical: 8,
    borderRightWidth: 1,
    borderRightColor: "#FED7AA",
  },
  sideItem: {
    height: 96,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginVertical: 4,
    marginHorizontal: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "transparent",
  },
  sideItemActive: {
    backgroundColor: "#FFF7ED",
    borderColor: "#F97316",
  },
  sideImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginBottom: 6,
  },
  sideText: {
    fontSize: 10,
    color: "#6B7280",
    textAlign: "center",
    fontWeight: "600",
    minHeight: 28,
  },
  sideTextActive: {
    color: "#F97316",
    fontWeight: "700",
  },
});

export default CategoryProducts;
