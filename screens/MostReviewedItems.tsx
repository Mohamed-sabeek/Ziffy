// screens/MostReviewedItems.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  FlatList,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  getDocs,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { Ionicons } from "@expo/vector-icons";

type Product = {
  id: string;
  name: string;
  category: string;
  unit: "kg" | "ltr" | "piece" | "pack";
  pricePerUnit: number;
  stockPerUnit: number;
  rating?: number;
  reviewCount?: number;
  imageUri?: string | null;
};

const MostReviewedItems = ({ navigation }: { navigation: any }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        // Try to get products ordered by reviewCount
        const q = query(
          collection(db, "products"),
          orderBy("reviewCount", "desc"),
          limit(20)
        );

        const unsubscribe = onSnapshot(
          q,
          (snapshot) => {
            const productsList = snapshot.docs.map((doc) => ({
              id: doc.id,
              ...doc.data(),
            })) as Product[];
            setProducts(productsList);
            setLoading(false);
          },
          async (error) => {
            const fallbackSnap = await getDocs(collection(db, "products"));
            const productsList = fallbackSnap.docs.map((doc) => ({
              id: doc.id,
              ...doc.data(),
            })) as Product[];
            setProducts(productsList.slice(0, 20));
            setLoading(false);
          }
        );

        return () => unsubscribe();
      } catch {
        setLoading(false);
      }
    };

    loadProducts();
  }, []);

  const unitLabel = (unit: Product["unit"]) =>
    unit === "kg"
      ? "kg"
      : unit === "ltr"
      ? "ltr"
      : unit === "piece"
      ? "pc"
      : "pack";

  const renderProduct = ({ item }: { item: Product }) => (
    <TouchableOpacity
      style={styles.productCard}
      onPress={() => navigation.navigate("ProductDetail", { product: item })}
      activeOpacity={0.9}
    >
      {/* Product Image */}
      <View style={styles.imageContainer}>
        <Ionicons
          name="image-outline"
          size={48}
          color="#FED7AA"
          style={styles.imagePlaceholder}
        />
        <View
          style={[
            styles.stockBadge,
            { backgroundColor: item.stockPerUnit > 0 ? "#22C55E" : "#EF4444" },
          ]}
        >
          <Text style={styles.stockText}>
            {item.stockPerUnit > 0 ? `${item.stockPerUnit}+` : "OUT"}
          </Text>
        </View>
      </View>

      {/* Product Info */}
      <View style={styles.productInfo}>
        <Text style={styles.productName} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.productCategory}>{item.category}</Text>

        {/* Rating & Reviews */}
        <View style={styles.ratingRow}>
          <View style={styles.starContainer}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Ionicons name="star-half" size={14} color="#F59E0B" />
          </View>
          <Text style={styles.ratingText}>
            {item.rating?.toFixed(1) || "0.0"}
          </Text>
          <Text style={styles.reviewCount}>({item.reviewCount || 0})</Text>
        </View>

        {/* Price */}
        <View style={styles.priceContainer}>
          <Text style={styles.price}>₹{item.pricePerUnit.toFixed(0)}</Text>
          <Text style={styles.unitText}>/{unitLabel(item.unit)}</Text>
        </View>
      </View>

      {/* Reviews Badge */}
      <View style={styles.reviewBadge}>
        <Ionicons
          name="chatbubble-ellipses-outline"
          size={12}
          color="#FFFFFF"
        />
        <Text style={styles.reviewBadgeText}>Most Reviewed</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#0F172A" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Most Reviewed</Text>
          <Text style={styles.headerSubtitle}>
            Top customer favorites ({products.length})
          </Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="star" size={24} color="#F97316" />
        </View>
      </View>

      {/* Loading State */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <Ionicons name="star-outline" size={48} color="#FED7AA" />
          <Text style={styles.loadingText}>Loading top products...</Text>
        </View>
      ) : (
        <FlatList
          data={products}
          renderItem={renderProduct}
          keyExtractor={(item) => item.id}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="star-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>No reviews yet</Text>
              <Text style={styles.emptySubtitle}>
                Be the first to review our products!
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED", // orange-50
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#FFF7ED", // orange-50
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA", // orange-200
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFEDD5", // orange-100
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  loadingText: {
    fontSize: 16,
    color: "#6B7280",
    marginTop: 16,
    fontWeight: "500",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 48,
    paddingTop: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
  },
  productCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    margin: 8,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
    position: "relative",
    overflow: "hidden",
  },
  imageContainer: {
    width: "100%",
    height: 120,
    backgroundColor: "#FFEDD5", // orange-100
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    position: "relative",
    overflow: "hidden",
  },
  imagePlaceholder: {
    opacity: 0.3,
  },
  stockBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#22C55E", // Will be overridden dynamically
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    minWidth: 48,
    alignItems: "center",
  },
  stockText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
    lineHeight: 20,
  },
  productCategory: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
    marginBottom: 12,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  starContainer: {
    flexDirection: "row",
    marginRight: 8,
  },
  ratingText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  reviewCount: {
    fontSize: 12,
    color: "#9CA3AF",
    marginLeft: 4,
    fontWeight: "500",
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  price: {
    fontSize: 20,
    fontWeight: "800",
    color: "#F97316", // orange-500
    marginRight: 4,
  },
  unitText: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
  },
  reviewBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F97316", // orange-500
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  reviewBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 4,
  },
});

export default MostReviewedItems;
