import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import {
  collection,
  onSnapshot,
  query,
  where,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db, auth } from "../firebaseConfig";
import { useActiveCart } from "../contexts/ActiveCartContext";

/* ---------------- TYPES ---------------- */
type FoodProduct = {
  id: string;
  name: string;
  price: number;
  category: string; // ✅ FIX
  managerId: string;
  imageUrl?: string;
  available: boolean;
};

const FOOD_CATEGORIES = [
  { id: "biriyani", name: "Biriyani" },
  { id: "pizza", name: "Pizza" },
  { id: "fastfood", name: "Fast Food" },
  { id: "shawarma", name: "Shawarma" },
  { id: "south", name: "South Indian" },
  { id: "chinese", name: "Chinese" },
];

export default function FoodManageProducts() {
  const navigation = useNavigation<any>();
  const { setActiveCartType } = useActiveCart();

  const [selectedCategory, setSelectedCategory] = useState<string>("biriyani");
  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const filteredProducts = products.filter((item) =>
    (item.name || "").toLowerCase().includes(searchText.toLowerCase()),
  );

  /* ---------------- FORCE FOOD MODE ---------------- */
  useEffect(() => {
    setActiveCartType("food");
  }, [setActiveCartType]);

  /* ---------------- LOAD PRODUCTS BY CATEGORY ---------------- */
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    setLoading(true);

    let q;

    if (searchText.trim().length > 0) {
      // 🔍 GLOBAL SEARCH → ignore category
      q = query(
        collection(db, "food_products"),
        where("managerId", "==", user.uid),
      );
    } else {
      // 📂 CATEGORY VIEW
      q = query(
        collection(db, "food_products"),
        where("managerId", "==", user.uid),
        where("category", "==", selectedCategory),
      );
    }

    const unsub = onSnapshot(q, (snap) => {
      const list: FoodProduct[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      setProducts(list);
      setLoading(false);
    });

    return () => unsub();
  }, [selectedCategory, searchText]);

  /* ---------------- DELETE ---------------- */
  const confirmDelete = (product: FoodProduct) => {
    if (product.available) {
      Alert.alert("Disable First", "Mark item unavailable before deleting.");
      return;
    }

    Alert.alert(
      "Delete Product",
      "Are you sure you want to delete this food item?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteDoc(doc(db, "food_products", product.id));
          },
        },
      ],
    );
  };

  /* ---------------- PRODUCT CARD ---------------- */
  const renderItem = ({ item }: { item: FoodProduct }) => (
    <View style={styles.card}>
      <Image
        source={
          item.imageUrl
            ? { uri: item.imageUrl }
            : require("../assets/ziffy-icon.png")
        }
        style={styles.image}
      />

      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.stock}>
          ₹{item.price} • {item.available ? "Available" : "Unavailable"}
        </Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate("AddFood", {
              foodId: item.id,
            })
          }
        >
          <Ionicons name="create-outline" size={22} color="#2563EB" />
        </TouchableOpacity>

        <TouchableOpacity onPress={() => confirmDelete(item)}>
          <Ionicons name="trash-outline" size={22} color="#DC2626" />
        </TouchableOpacity>
      </View>
    </View>
  );

  /* ---------------- UI ---------------- */
  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>

        <Text style={styles.title}>Food Products</Text>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() =>
            navigation.navigate("AddFood", {
              categoryId: selectedCategory,
            })
          }
        >
          <Ionicons name="add" size={22} color="#FFF" />
        </TouchableOpacity>
      </View>
      {/* SEARCH BAR */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color="#9CA3AF" />
        <TextInput
          placeholder="Search food items..."
          value={searchText}
          onChangeText={setSearchText}
          style={styles.searchInput}
          placeholderTextColor="#9CA3AF"
        />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText("")}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* BODY */}
      <View style={styles.row}>
        {/* LEFT CATEGORY SIDEBAR */}
        <View style={styles.sidebar}>
          {FOOD_CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.categoryItem,
                selectedCategory === cat.id && styles.categoryActive,
              ]}
              onPress={() => setSelectedCategory(cat.id)}
            >
              <Text
                style={[
                  styles.categoryText,
                  selectedCategory === cat.id && styles.categoryTextActive,
                ]}
              >
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* RIGHT PRODUCT LIST */}
        <View style={styles.productArea}>
          {loading ? (
            <ActivityIndicator size="large" color="#F97316" />
          ) : filteredProducts.length === 0 ? (
            <View style={styles.center}>
              <Text style={styles.emptyText}>No items in this category</Text>
            </View>
          ) : (
            <FlatList
              data={filteredProducts}
              keyExtractor={(i) => i.id}
              renderItem={renderItem}
              contentContainerStyle={{ paddingBottom: 40 }}
            />
          )}
        </View>
      </View>
    </View>
  );
}

/* ---------------- STYLES ---------------- */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    padding: 16,
    paddingTop: 24,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },

  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    flex: 1,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },

  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
  },

  row: {
    flex: 1,
    flexDirection: "row",
  },

  sidebar: {
    width: 110,
    backgroundColor: "#FFF",
    borderRightWidth: 1,
    borderColor: "#FED7AA",
  },

  categoryItem: {
    paddingVertical: 14,
    paddingHorizontal: 10,
  },

  categoryActive: {
    backgroundColor: "#FFEDD5",
  },

  categoryText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },

  categoryTextActive: {
    color: "#F97316",
    fontWeight: "800",
  },

  productArea: {
    flex: 1,
    paddingLeft: 12,
  },

  card: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 14,
    marginBottom: 12,
    alignItems: "center",
    elevation: 3,
  },

  image: {
    width: 56,
    height: 56,
    borderRadius: 12,
    marginRight: 12,
  },

  name: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },

  stock: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
  },

  actions: {
    flexDirection: "row",
    gap: 14,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  emptyText: {
    fontSize: 15,
    color: "#6B7280",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#111827",
  },
});
