import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, db, storage } from "../firebaseConfig";
import { FOOD_CATEGORIES } from "../constants/foodCategories";

type RouteParams = {
  foodId?: string;
};

export default function AddFood() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { foodId } = route.params || {};

  const isEdit = !!foodId;

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [available, setAvailable] = useState(true);
  const [image, setImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(isEdit);

  /* 🔹 Load existing food (EDIT MODE) */
  useEffect(() => {
    if (!foodId) return;

    const loadFood = async () => {
      try {
        const snap = await getDoc(doc(db, "food_products", foodId));
        if (snap.exists()) {
          const data = snap.data();
          setName(data.name);
          setPrice(String(data.price));
          setCategoryId(data.categoryId || data.category);
          setAvailable(data.available);
          setImage(data.imageUrl || null);
        }
      } catch (e) {
        Alert.alert("Error", "Failed to load food item");
      } finally {
        setLoading(false);
      }
    };

    loadFood();
  }, [foodId]);

  /* 🔹 Pick image */
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  /* 🔹 Upload image */
  const uploadImage = async (uri: string) => {
    const response = await fetch(uri);
    const blob = await response.blob();

    const filename = `food/${Date.now()}.jpg`;
    const imageRef = ref(storage, filename);

    await uploadBytes(imageRef, blob);
    return await getDownloadURL(imageRef);
  };

  /* 🔹 Save food */
  const handleSave = async () => {
    if (!name || !price || !categoryId) {
      Alert.alert("Validation", "Please fill all fields");
      return;
    }

    if (!categoryId) {
      Alert.alert("Validation", "Please select a category");
      return;
    }

    if (isNaN(Number(price))) {
      Alert.alert("Validation", "Price must be a number");
      return;
    }

    setUploading(true);

    try {
      let imageUrl = image;

      if (image && image.startsWith("file")) {
        imageUrl = await uploadImage(image);
      }

      const payload = {
        name,
        price: Number(price),
        category: categoryId,
        available,
        imageUrl: imageUrl || null,
        updatedAt: serverTimestamp(),
      };

      if (isEdit) {
        await updateDoc(doc(db, "food_products", foodId), payload);
      } else {
        await addDoc(collection(db, "food_products"), {
          ...payload,
          managerId: auth.currentUser?.uid,
          createdBy: auth.currentUser?.uid,
          createdAt: serverTimestamp(),
        });
      }

      navigation.goBack();
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to save food");
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <View style={styles.headerContainer}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.title}>
          {isEdit ? "Edit Food Item" : "Add Food Item"}
        </Text>
      </View>

      {/* Image */}
      <TouchableOpacity style={styles.imageBox} onPress={pickImage}>
        {image ? (
          <Image source={{ uri: image }} style={styles.image} />
        ) : (
          <Ionicons name="image-outline" size={36} color="#9CA3AF" />
        )}
      </TouchableOpacity>

      {/* Name */}
      <TextInput
        placeholder="Food Name"
        style={styles.input}
        value={name}
        onChangeText={setName}
      />

      {/* Category */}
      <Text style={styles.label}>Category</Text>
      <View style={styles.categoryWrap}>
        {FOOD_CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.categoryChip,
              categoryId === cat.id && styles.categoryChipActive,
            ]}
            onPress={() => setCategoryId(cat.id)}
          >
            <Text
              style={[
                styles.categoryText,
                categoryId === cat.id && styles.categoryTextActive,
              ]}
            >
              {cat.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Price */}
      <TextInput
        placeholder="Price"
        style={styles.input}
        keyboardType="numeric"
        value={price}
        onChangeText={setPrice}
      />

      {/* Availability */}
      <TouchableOpacity
        style={styles.toggle}
        onPress={() => setAvailable(!available)}
      >
        <Ionicons
          name={available ? "checkmark-circle" : "close-circle"}
          size={22}
          color={available ? "#10B981" : "#EF4444"}
        />
        <Text style={styles.toggleText}>
          {available ? "Available" : "Unavailable"}
        </Text>
      </TouchableOpacity>

      {/* Save */}
      <TouchableOpacity
        style={styles.saveBtn}
        onPress={handleSave}
        disabled={uploading}
      >
        {uploading ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.saveText}>
            {isEdit ? "Update Food" : "Add Food"}
          </Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

/* 🔹 Styles */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    padding: 16,
    paddingTop: 24,
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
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
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  imageBox: {
    height: 160,
    borderRadius: 16,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  image: {
    width: "100%",
    height: "100%",
    borderRadius: 16,
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 12,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  saveBtn: {
    backgroundColor: "#F97316",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 20,
  },
  saveText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "800",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  categoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  categoryChipActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  categoryText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#92400E",
  },
  categoryTextActive: {
    color: "#FFF",
  },
});
