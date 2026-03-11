// screens/FoodCategoryProducts.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { useFoodCart } from "../contexts/FoodCartContext";
import { useGroceryCart } from "../contexts/GroceryCartContext";
import { useActiveCart } from "../contexts/ActiveCartContext";

type FoodItem = {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  managerId: string;
};

export default function FoodCategoryProducts({ route }: any) {
  const { categoryId, categoryName } = route.params;
  const navigation = useNavigation();

  const foodCart = useFoodCart();
  const groceryCart = useGroceryCart();
  const { activeCartType, setActiveCartType } = useActiveCart();

  const [items, setItems] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);

  // ❌ DO NOT auto-switch cart here (THIS CAUSED YOUR BUG)
  // Cart type should change ONLY when user adds item

  useEffect(() => {
    const q = query(
      collection(db, "food_products"),
      where("category", "==", categoryId),
      where("available", "==", true)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: FoodItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as any;
        return {
          id: docSnap.id,
          name: d.name,
          price: Number(d.price ?? d.pricePerUnit ?? 0),
          imageUrl: d.imageUrl || "",
          managerId: d.managerId,
        };
      });

      setItems(list);
      setLoading(false);
    });

    return unsubscribe;
  }, [categoryId]);

  const addToCart = (item: FoodItem) => {
    // 🛑 Grocery cart active → ask switch
    if (activeCartType === "grocery") {
      Alert.alert(
        "Switch cart?",
        "Your cart has grocery items. Clear cart and switch to food?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Switch",
            onPress: () => {
              groceryCart.clearCart();
              setActiveCartType("food");

              const cartItem = {
                id: item.id,
                name: item.name,
                price: item.price,
                quantity: 1,
                unit: "piece",
                imageUrl: item.imageUrl,
                itemType: "food" as const,
                managerId: item.managerId,
              };
              foodCart.addToCart(cartItem);
            },
          },
        ]
      );
      return;
    }

    // ✅ Normal food add
    setActiveCartType("food");

    const cartItem = {
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: 1,
      unit: "piece",
      imageUrl: item.imageUrl,
      itemType: "food" as const,
      managerId: item.managerId,
    };
    foodCart.addToCart(cartItem);
    Alert.alert("Added to cart 🍽️", `${item.name} added to cart`);
  };

  const renderItem = ({ item }: { item: FoodItem }) => (
    <View style={styles.card}>
      <Image
        source={
          item.imageUrl
            ? { uri: item.imageUrl }
            : require("../assets/food-placeholder.png")
        }
        style={styles.image}
      />

      <View style={styles.info}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.price}>₹{item.price}</Text>
      </View>

      <TouchableOpacity style={styles.addBtn} onPress={() => addToCart(item)}>
        <Ionicons name="add" size={20} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No food items available</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.headerContainer}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.header}>{categoryName}</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    padding: 16,
    paddingTop: 24,
  },
  headerContainer: {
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
    marginRight: 12,
  },
  header: {
    fontSize: 22,
    fontWeight: "900",
    color: "#111827",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 3,
  },
  image: {
    width: 70,
    height: 70,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
    marginRight: 12,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  price: {
    fontSize: 14,
    fontWeight: "700",
    color: "#F97316",
    marginTop: 4,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6B7280",
  },
});
