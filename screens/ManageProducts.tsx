// screens/ManageProducts.tsx - Popular-categories style + image + edit/delete
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  Image,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { db } from "../firebaseConfig";
import {
  collection,
  onSnapshot,
  QueryDocumentSnapshot,
  doc,
  deleteDoc,
  query,
  where,
} from "firebase/firestore";
import { getStorage, ref, deleteObject } from "firebase/storage";
import { app } from "../firebaseConfig";

import { CATEGORY_TREE } from "../utils/categoryTree";

// 🔥 Use same category names you use on user side (Popular Categories)
const CATEGORIES = Object.entries(CATEGORY_TREE).map(([key, value]) => ({
  id: key,
  label: value.title,
  icon: "pricetag-outline", // same icon for now (clean UI)
}));

type Product = {
  id: string;
  name: string;
  category: string;
  pricePerUnit?: number;
  unit?: string;
  imageUri?: string | null;
  isTopProduct?: boolean; // 🔥 ADD
};

export default function ManageProducts() {
  const navigation = useNavigation();
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0]?.id || "");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");

  // Listen products
  useEffect(() => {
    const q = query(
      collection(db, "products"),
      where("type", "==", "grocery") // 🔥 ONLY supermarket products
    );

    const unsub = onSnapshot(q, (snap) => {
      const list: Product[] = snap.docs.map((d: QueryDocumentSnapshot) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name || "Unnamed",
          category: (data.category || "").toLowerCase(),
          pricePerUnit: data.pricePerUnit,
          unit: data.unit,
          imageUri: data.imageUri || data.imageUrl || null,
        };
      });
      setProducts(list);
    });

    return () => unsub();
  }, []);

  const handleAddProduct = (category: string) => {
    if (category === "vegetables") {
      Alert.alert(
        "Category Disabled",
        "Vegetables category is currently disabled."
      );
      return;
    }

    (navigation as any).navigate("AddProduct", { category });
  };

  const handleEditProduct = (product: Product) => {
    if (product.category === "vegetables") {
      Alert.alert("Category Disabled", "Vegetables products cannot be edited.");
      return;
    }

    (navigation as any).navigate("AddProduct", {
      category: product.category,
      productId: product.id,
    });
  };

  const handleDeleteProduct = (product: Product) => {
    Alert.alert(
      "Delete product",
      `Are you sure you want to delete "${product.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const storage = getStorage(app);
              const imageRef = ref(storage, `products/${product.id}.jpg`);

              // 1️⃣ Delete image (safe)
              try {
                await deleteObject(imageRef);
              } catch (e: any) {
                // ignore if image does not exist
                if (e.code !== "storage/object-not-found") {
                  throw e;
                }
              }

              // 2️⃣ Delete Firestore document
              await deleteDoc(doc(db, "products", product.id));
            } catch (e: any) {
              Alert.alert("Error", e.message);
            }
          },
        },
      ]
    );
  };

  const activeLabel =
    CATEGORIES.find((c) => c.id === activeCategory)?.label || "Category";

  // Filter products for current category with vegetables hard-blocked
  const filtered = products.filter((p) => {
    // Block vegetables globally
    if (p.category === "vegetables") return false;

    // 🔍 If search is active → search ALL categories
    if (search.trim()) {
      return p.name.toLowerCase().includes(search.toLowerCase());
    }

    // 📂 If no search → filter by selected category
    return p.category === activeCategory.toLowerCase();
  });

  const renderProduct = ({ item }: { item: Product }) => (
    <View style={styles.productRow}>
      {item.imageUri ? (
        <Image
          source={{ uri: item.imageUri }}
          style={styles.productImage}
          resizeMode="cover"
        />
      ) : (
        <View style={styles.productImagePlaceholder}>
          <Ionicons name="image-outline" size={16} color="#D1D5DB" />
        </View>
      )}

      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={styles.productName}>{item.name}</Text>
        {item.pricePerUnit != null && (
          <Text style={styles.productMeta}>
            ₹{item.pricePerUnit} {item.unit ? ` / ${item.unit}` : ""}
          </Text>
        )}
      </View>

      <View style={styles.rowActions}>
        <TouchableOpacity
          style={[styles.iconBtn, styles.editBtn]}
          onPress={() => handleEditProduct(item)}
        >
          <Ionicons name="create-outline" size={16} color="#2563EB" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.iconBtn, styles.deleteBtn]}
          onPress={() => handleDeleteProduct(item)}
        >
          <Ionicons name="trash-outline" size={16} color="#DC2626" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={20} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manage Products</Text>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.mainRow}>
        {/* LEFT SIDEBAR */}
        <View style={styles.sideBar}>
          <FlatList
            data={CATEGORIES}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const active = activeCategory === item.id;
              return (
                <TouchableOpacity
                  style={[styles.sideItem, active && styles.sideItemActive]}
                  onPress={() => setActiveCategory(item.id)}
                >
                  <Ionicons
                    name={item.icon as any}
                    size={18}
                    color={active ? "#F97316" : "#6B7280"}
                  />
                  <Text
                    style={[styles.sideText, active && styles.sideTextActive]}
                    numberOfLines={2}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* RIGHT CONTENT */}
        <View style={styles.contentArea}>
          {/* Search */}
          <TextInput
            style={styles.searchInput}
            placeholder="Search product name"
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
          />

          {/* Title + Add */}
          <View style={styles.topRow}>
            <Text style={styles.categoryTitle}>{activeLabel}</Text>
            <TouchableOpacity
              style={styles.addBtnSmall}
              onPress={() => handleAddProduct(activeCategory)}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          </View>

          {/* Product List */}
          {filtered.length === 0 ? (
            <View style={styles.emptyMini}>
              <Ionicons name="cube-outline" size={26} color="#D1D5DB" />
              <Text style={styles.emptyMiniText}>
                No products in {activeLabel}
              </Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={renderProduct}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </View>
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
    paddingTop: 48,
    paddingBottom: 10,
    paddingHorizontal: 16,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  mainRow: {
    flex: 1,
    flexDirection: "row",
  },
  sideBar: {
    width: 110,
    backgroundColor: "#FFFFFF",
    borderRightWidth: 1,
    borderRightColor: "#FED7AA",
    paddingVertical: 8,
  },
  sideItem: {
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 6,
    marginVertical: 4,
    marginHorizontal: 6,
    borderRadius: 12,
  },
  sideItemActive: {
    backgroundColor: "#FFF7ED",
    borderWidth: 2,
    borderColor: "#F97316",
  },
  sideText: {
    fontSize: 11,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 4,
    fontWeight: "600",
  },
  sideTextActive: {
    color: "#F97316",
    fontWeight: "700",
  },
  contentArea: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  addBtnSmall: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F97316",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 4,
  },
  listContent: {
    paddingTop: 12,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginBottom: 6,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
  },
  productImage: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#E5E7EB",
  },
  productImagePlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  productMeta: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 2,
  },
  rowActions: {
    flexDirection: "row",
    gap: 6,
    marginLeft: 10,
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
  },
  editBtn: {
    backgroundColor: "#DBEAFE",
  },
  deleteBtn: {
    backgroundColor: "#FEE2E2",
  },
  emptyMini: {
    marginTop: 18,
    alignItems: "center",
  },
  emptyMiniText: {
    marginTop: 6,
    fontSize: 12,
    color: "#6B7280",
  },
  searchInput: {
    marginTop: 0,
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "#FED7AA",
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: "#111827",
  },
});
