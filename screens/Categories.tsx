import React from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CATEGORY_TREE } from "../utils/categoryTree";
import { CATEGORY_IMAGES } from "../utils/categoryImages";

type Props = {
  navigation: any;
};

const Categories: React.FC<Props> = ({ navigation }) => {
  const categories = Object.entries(CATEGORY_TREE).map(([id, value]) => ({
    id,
    title: value.title,
  }));

  const openCategory = (categoryId: string) => {
    navigation.navigate("Home", {
      screen: "CategoryProducts",
      params: { categoryId },
    });
  };

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Categories</Text>
      </View>

      <FlatList
        data={categories}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => openCategory(item.id)}
            activeOpacity={0.85}
          >
            <View style={styles.imageWrapper}>
              <Image source={CATEGORY_IMAGES[item.id]} style={styles.image} />
            </View>

            <Text style={styles.label} numberOfLines={2}>
              {item.title}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

export default Categories;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  header: {
    paddingTop: 50,
    paddingBottom: 16,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  list: {
    padding: 16,
  },
  card: {
    flex: 1,
    margin: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    alignItems: "center",
    paddingVertical: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  imageWrapper: {
    width: 72,
    height: 72,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#FFF7ED",
    marginBottom: 10,
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
    lineHeight: 16,
  },
});
