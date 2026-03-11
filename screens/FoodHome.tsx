import React, { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from "react-native";
import FoodBannerCarousel from "../components/FoodBannerCarousel";
import { useActiveCart } from "../contexts/ActiveCartContext";

const FOOD_CATEGORIES = [
  { id: "biriyani", name: "Biriyani", icon: "🍛" },
  { id: "fastfood", name: "Fast Food", icon: "🍔" },
  { id: "pizza", name: "Pizza", icon: "🍕" },
  { id: "shawarma", name: "Shawarma", icon: "🌯" },
  { id: "south", name: "South Indian", icon: "🍚" },
  { id: "chinese", name: "Chinese", icon: "🥡" },
];

export default function FoodHome({ navigation }: { navigation: any }) {
  const { setActiveCartType } = useActiveCart();

  const renderItem = ({ item }: any) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() =>
        navigation.navigate("FoodCategoryProducts", {
          categoryId: item.id,
          categoryName: item.name,
        })
      }
    >
      <View style={styles.iconCircle}>
        <Text style={styles.emoji}>{item.icon}</Text>
      </View>
      <Text style={styles.name}>{item.name}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={FOOD_CATEGORIES}
        numColumns={2}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={
          <>
            <FoodBannerCarousel />
            <Text style={styles.header}>Food Categories</Text>
          </>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },

  /* Header */
  header: {
    fontSize: 22,
    fontWeight: "900",
    color: "#111827",
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 12,
  },

  /* FlatList */
  list: {
    paddingTop:45,
    paddingBottom: 24,
  },

  row: {
    paddingHorizontal: 16,
    justifyContent: "space-between",
  },

  /* Category Card */
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingVertical: 16,
    borderRadius: 18,
    marginBottom: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FED7AA",
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
    marginHorizontal: 6,
  },

  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
  },

  emoji: {
    fontSize: 26,
  },

  name: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    marginTop: 8,
    textAlign: "center",
  },
});
