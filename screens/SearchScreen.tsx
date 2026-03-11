// screens/SearchScreen.tsx - ✅ IMAGES FIXED FOR SEARCH → CART!
import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  collection,
  getDocs,
  DocumentData,
  QueryDocumentSnapshot,
} from "firebase/firestore";
import { ref, getDownloadURL } from "firebase/storage"; // 🔥 Storage imports
import { db, storage } from "../firebaseConfig"; // 🔥 Export storage too!
import AsyncStorage from "@react-native-async-storage/async-storage";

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
  rating?: number;
  imageUrl?: string;
  quantityOptions?: QuantityOption[];
  displayPrice?: number;
  managerId: string;
};

type Props = {
  navigation: any;
};

const RECENT_KEY = "sashan_recent_searches";

const SearchScreen: React.FC<Props> = ({ navigation }) => {
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  type RecentItem = {
    id: string;
    name: string;
    category: string;
  };

  const [recent, setRecent] = useState<RecentItem[]>([]);

  const [loadingImages, setLoadingImages] = useState(false);

  // 🔥 FIXED: Load + convert images to Storage URLs
  useEffect(() => {
    let isMounted = true;

    async function loadProducts() {
      try {
        const snap = await getDocs(collection(db, "products"));
        const rawProducts: any[] = snap.docs.map(
          (d: QueryDocumentSnapshot<DocumentData>) => ({
            id: d.id,
            ...d.data(),
          }),
        );

        // 🔥 Parallel image URL conversion
        setLoadingImages(true);
        const productsWithImages: Product[] = await Promise.all(
          rawProducts.map(async (raw: any) => {
            let finalImageUrl = raw.imageUrl || raw.imageUri || "";

            // 🔥 Convert Storage path → Download URL (fixes file:// & gs://)
            if (finalImageUrl && !finalImageUrl.startsWith("http")) {
              try {
                const imageRef = ref(storage, finalImageUrl);
                finalImageUrl = await getDownloadURL(imageRef);
              } catch (e) {
                console.warn("Image URL failed:", raw.id, finalImageUrl);
                finalImageUrl = ""; // Fallback to placeholder
              }
            }

            const options = raw.quantityOptions as QuantityOption[] | undefined;

            // 🔥 Find 1-unit option (1kg / 1ltr / 1 piece / 1 pack)
            const oneUnitOption = options?.find((opt) => opt.quantity === 1);

            // 🔥 Calculate per-unit price if 1-unit not explicitly present
            let displayPrice = 0;

            if (oneUnitOption) {
              displayPrice = oneUnitOption.pricePerUnit;
            } else if (options && options.length > 0) {
              // convert smallest option → per-unit price
              const smallest = options.reduce((a, b) =>
                a.quantity < b.quantity ? a : b,
              );
              displayPrice = smallest.pricePerUnit / smallest.quantity;
            } else {
              displayPrice = Number(raw.pricePerUnit ?? raw.price ?? 40);
            }

            return {
              id: raw.id,
              name: raw.name || "",
              category: raw.category || "",
              unit: (raw.unit as Product["unit"]) ?? "kg",
              stockPerUnit: Number(raw.stockPerUnit ?? raw.stock ?? 0) || 0,
              rating: Number(raw.rating ?? 0) || 0,
              imageUrl: finalImageUrl, // 🔥 CLEAN HTTPS URL!
              quantityOptions: (raw.quantityOptions as QuantityOption[]) || [],
              displayPrice,
              managerId: raw.managerId,
            };
          }),
        );

        if (isMounted) setAllProducts(productsWithImages);
      } catch (error) {
        console.error("Error loading products:", error);
      } finally {
        setLoadingImages(false);
      }
    }

    loadProducts();
    return () => {
      isMounted = false;
    };
  }, []);
useEffect(() => {
  const loadRecent = async () => {
    try {
      const raw = await AsyncStorage.getItem(RECENT_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw);
      setRecent(parsed);
    } catch {}
  };

  loadRecent();
}, []);
  const saveRecent = useCallback(
    async (product: Product) => {
      try {
        const item = {
          id: product.id,
          name: product.name,
          category: product.category,
        };

        const without = recent.filter((p) => p.id !== product.id);
        const updated = [item, ...without].slice(0, 10);

        setRecent(updated);
        await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      } catch {}
    },
    [recent],
  );

  const clearRecent = async () => {
    setRecent([]);
    await AsyncStorage.removeItem(RECENT_KEY);
  };

  const filtered = useMemo(() => {
    const t = searchTerm.trim().toLowerCase();
    if (!t) return [];
    return allProducts.filter((p) => {
      const name = p.name?.toLowerCase() ?? "";
      const category = p.category?.toLowerCase() ?? "";
      return name.includes(t) || category.includes(t);
    });
  }, [searchTerm, allProducts]);

  const handlePressProduct = useCallback(
    (product: Product) => {
      saveRecent(product);
      navigation.navigate("ProductDetail", { product });
    },
    [saveRecent, navigation],
  );

  return (
    <View style={styles.root}>
      {/* Top search header - unchanged */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products, categories..."
            placeholderTextColor="#9CA3AF"
            value={searchTerm}
            onChangeText={setSearchTerm}
            autoFocus
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity onPress={() => setSearchTerm("")}>
              <Ionicons name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {searchTerm.length === 0 ? (
          recent.length === 0 ? (
            <Text style={styles.helperText}>
              Start typing to search products.
            </Text>
          ) : (
            <View>
              <View style={styles.recentHeader}>
                <Text style={styles.recentTitle}>Recent searches</Text>
                <TouchableOpacity onPress={clearRecent}>
                  <Text style={styles.clearRecent}>Clear</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                data={recent}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.resultItem}
                    onPress={() =>
                      navigation.navigate("ProductDetail", {
                        productId: item.id,
                      })
                    }
                  >
                    <View style={styles.resultIcon}>
                      <Ionicons name="time-outline" size={18} color="#F97316" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.resultCategory} numberOfLines={1}>
                        {item.category}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            </View>
          )
        ) : filtered.length === 0 ? (
          <Text style={styles.helperText}>No products found.</Text>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.resultItem}
                onPress={() => handlePressProduct(item)}
              >
                {item.imageUrl && item.imageUrl.startsWith("http") ? (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.productImage}
                  />
                ) : (
                  <View style={styles.placeholderImage}>
                    <Ionicons name="image-outline" size={20} color="#9CA3AF" />
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.resultName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.resultCategory} numberOfLines={1}>
                    {item.category}
                  </Text>
                </View>
                <Text style={styles.resultPrice}>
                  ₹{item.displayPrice?.toFixed(0)}/{item.unit}
                </Text>
              </TouchableOpacity>
            )}
          />
        )}
      </View>
    </View>
  );
};

export default SearchScreen;

// Styles unchanged
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  headerRow: {
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  searchInput: {
    flex: 1,
    marginHorizontal: 8,
    fontSize: 14,
    color: "#111827",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  helperText: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 10,
  },
  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  recentTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  clearRecent: {
    fontSize: 12,
    color: "#EF4444",
    fontWeight: "500",
  },
  resultItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  productImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  placeholderImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  resultName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
  },
  resultCategory: {
    fontSize: 12,
    color: "#6B7280",
  },
  resultPrice: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: "700",
    color: "#F97316",
  },
});
