import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  TextInput,
  Image,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useAuth } from "../contexts/AuthContext";
import { db } from "../firebaseConfig";

import { collection, addDoc, doc, getDoc, updateDoc } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { app } from "../firebaseConfig";
import * as ImagePicker from "expo-image-picker";
import { CATEGORY_TREE } from "../utils/categoryTree";
import { auth } from "../firebaseConfig";

type RouteParams = {
  category: string;
  productId?: string;
};

type QuantityOption = {
  label: string;
  quantity: number;
  pricePerUnit: number;
};

const uploadImageToFirebase = async (
  uri: string,
  productId: string
): Promise<string> => {
  const response = await fetch(uri);
  const blob = await response.blob();

  const storage = getStorage(app);
  const fileName = `products/${productId}.jpg`;
  const storageRef = ref(storage, fileName);

  await uploadBytes(storageRef, blob, {
    contentType: "image/jpeg",
  });

  return await getDownloadURL(storageRef);
};

export default function AddProduct() {
  const navigation = useNavigation();
  const route = useRoute();
  const { category, productId } = route.params as RouteParams;
  const isEditMode = !!productId;
  const { userRole } = useAuth();

  // 🔥 Normalize category key
  const categoryKey = (category || "").toLowerCase();

  // Block vegetables at route level
  const isCategoryDisabled = (key: string) => key === "vegetables";

  useEffect(() => {
    if (isCategoryDisabled(categoryKey)) {
      Alert.alert(
        "Category Disabled",
        "Vegetables category is currently disabled."
      );
      navigation.goBack();
    }
  }, [categoryKey, navigation]);

  // 🔥 Get subcategories for current category
  const categoryConfig = CATEGORY_TREE[categoryKey];
  const subCategories = categoryConfig ? categoryConfig.subCategories : [];

  const [name, setName] = useState("");
  const [stockPerUnit, setStockPerUnit] = useState("");
  const [unit, setUnit] = useState<"kg" | "ltr" | "piece" | "pack">("kg");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [quantityOptions, setQuantityOptions] = useState<QuantityOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingProduct, setLoadingProduct] = useState<boolean>(!!productId);
  const [tempOption, setTempOption] = useState({
    label: "",
    quantity: "",
    price: "",
  });
  const [subCategory, setSubCategory] = useState<string>("");
  const [isTopProduct, setIsTopProduct] = useState(false);

  // Auto-clear quantity options when unit changes
  useEffect(() => {
    if (isEditMode) return;
    setQuantityOptions([]);
    setTempOption({ label: "", quantity: "", price: "" });
  }, [unit, isEditMode]);

  // Reset subcategory when category changes
  useEffect(() => {
    if (subCategories.length > 0) {
      setSubCategory(subCategories[0].id);
    }
  }, [categoryKey, subCategories]);

  const UNIT_OPTIONS = [
    { label: "Kilogram (kg)", value: "kg" as const },
    { label: "Litre (ltr)", value: "ltr" as const },
    { label: "Piece (pc)", value: "piece" as const },
    { label: "Pack", value: "pack" as const },
  ];

  // Load existing product when editing
  useEffect(() => {
    const loadProduct = async () => {
      if (!productId) return;
      try {
        const ref = doc(db, "products", productId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as any;
          setName(data.name || "");
          setStockPerUnit(
            data.stockPerUnit != null ? String(data.stockPerUnit) : ""
          );
          if (data.unit && ["kg", "ltr", "piece", "pack"].includes(data.unit)) {
            setUnit(data.unit);
          }
          if (data.imageUrl) {
            setExistingImageUrl(data.imageUrl); // store Firebase URL
          }
          setImageUri(null); // reset local image
          // Load quantity options
          if (data.quantityOptions && Array.isArray(data.quantityOptions)) {
            setQuantityOptions(data.quantityOptions);
          }
          if (data.subCategory) {
            setSubCategory(data.subCategory);
          }
          setIsTopProduct(data.isTopProduct ?? false);
        } else {
          Alert.alert("Not found", "Product no longer exists");
          navigation.goBack();
        }
      } catch (e: any) {
        Alert.alert("Error", e.message);
      } finally {
        setLoadingProduct(false);
      }
    };

    loadProduct();
  }, [productId]);

  const handleImagePick = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow photo access");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
    }
  };

  const addQuantityOption = () => {
    const qty = parseFloat(tempOption.quantity);
    const price = parseFloat(tempOption.price);

    if (!tempOption.label.trim() || isNaN(qty) || isNaN(price)) {
      Alert.alert("Invalid option", "Please fill all fields correctly");
      return;
    }

    // 🔥 unit-based validation
    if ((unit === "piece" || unit === "pack") && !Number.isInteger(qty)) {
      Alert.alert(
        "Invalid Quantity",
        "For piece or pack, quantity must be a whole number"
      );
      return;
    }

    if (qty <= 0 || price <= 0) {
      Alert.alert(
        "Invalid value",
        "Quantity and price must be greater than zero"
      );
      return;
    }

    setQuantityOptions((prev) => [
      ...prev,
      {
        label: tempOption.label.trim(),
        quantity: qty,
        pricePerUnit: price,
      },
    ]);

    setTempOption({ label: "", quantity: "", price: "" });
  };

  const removeQuantityOption = (index: number) => {
    const newOptions = quantityOptions.filter((_, i) => i !== index);
    setQuantityOptions(newOptions);
  };

  const handleSave = async () => {
    // Safety check before saving
    if (isCategoryDisabled(categoryKey)) {
      Alert.alert("Action Blocked", "Cannot add products to this category.");
      return;
    }

    if (!name.trim() || !stockPerUnit || quantityOptions.length === 0) {
      Alert.alert(
        "Validation Error",
        "Please fill all required fields and add at least one quantity option"
      );
      return;
    }

    if (!subCategory) {
      Alert.alert("Validation Error", "Please select a sub category");
      return;
    }

    // Validate subcategory before save
    if (
      !CATEGORY_TREE[categoryKey]?.subCategories.some(
        (sc) => sc.id === subCategory
      )
    ) {
      Alert.alert("Error", "Invalid sub category selected");
      return;
    }

    const productType = userRole === "foodmanager" ? "food" : "grocery";

    setSaving(true);

    try {
      const stockNum = parseInt(stockPerUnit);

      if (isNaN(stockNum) || stockNum < 0) {
        Alert.alert("Error", "Stock must be a valid non-negative number");
        setSaving(false);
        return;
      }

      if (productId) {
        let imageUrl = existingImageUrl;

        // 🔥 upload ONLY if user picked a NEW image
        if (imageUri && productId) {
          imageUrl = await uploadImageToFirebase(imageUri, productId);
        }

        const payload = {
          name: name.trim(),
          category: categoryKey,
          subCategory,
          unit,
          stockPerUnit: stockNum,
          quantityOptions,
          imageUrl,
          isTopProduct,
          type: productType,
        };

        await updateDoc(doc(db, "products", productId), payload);
        Alert.alert("Updated", "Product updated successfully");
      } else {
        // CREATE new product
        const docRef = await addDoc(collection(db, "products"), {
          name: name.trim(),
          category: categoryKey,
          subCategory,
          unit,
          stockPerUnit: stockNum,
          stock: stockNum,
          quantityOptions,
          imageUrl: null,
          isTopProduct,
          type: productType,
          managerId: auth.currentUser?.uid,
          createdAt: new Date(),
        });

        if (imageUri) {
          const imageUrl = await uploadImageToFirebase(imageUri, docRef.id);
          await updateDoc(doc(db, "products", docRef.id), { imageUrl });
        }

        Alert.alert("Success", "Product added successfully");
      }

      navigation.goBack();
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setSaving(false);
    }
  };

  const titlePrefix = productId ? "Edit " : "Add ";
  const safeCategory = category === "vegetables" ? "" : category;

  return (
    <View style={styles.screen}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={22} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {titlePrefix}
          {safeCategory}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Image Picker */}
        <TouchableOpacity
          style={styles.imageContainer}
          onPress={handleImagePick}
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} />
          ) : existingImageUrl ? (
            <Image source={{ uri: existingImageUrl }} style={styles.image} />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="image-outline" size={40} color="#9CA3AF" />
              <Text style={styles.imagePlaceholderText}>Tap to add photo</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Product Name */}
        <TextInput
          style={styles.input}
          placeholder="Product Name (e.g. Tomato, Rice) *"
          placeholderTextColor="#9CA3AF"
          value={name}
          onChangeText={setName}
        />

        {/* Sub Category – FOR ALL CATEGORIES */}
        {subCategories.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Sub Category *</Text>
            <View style={styles.subCategoryWrap}>
              {subCategories.map((sc) => (
                <TouchableOpacity
                  key={sc.id}
                  style={[
                    styles.subCategoryItem,
                    subCategory === sc.id && styles.subCategoryItemActive,
                  ]}
                  onPress={() => setSubCategory(sc.id)}
                >
                  <Text
                    style={[
                      styles.subCategoryText,
                      subCategory === sc.id && styles.subCategoryTextActive,
                    ]}
                  >
                    {sc.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Total Stock */}
        <TextInput
          style={styles.input}
          placeholder="Total Stock (e.g. 10 for 10kg total) *"
          placeholderTextColor="#9CA3AF"
          keyboardType="numeric"
          value={stockPerUnit}
          onChangeText={setStockPerUnit}
        />

        {/* Unit Picker */}
        <View style={styles.unitPicker}>
          <Text style={styles.unitLabel}>Unit Type</Text>
          <View style={styles.unitOptions}>
            {UNIT_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.unitOption,
                  unit === option.value && styles.unitOptionActive,
                ]}
                onPress={() => setUnit(option.value)}
              >
                <Text
                  style={[
                    styles.unitOptionText,
                    unit === option.value && styles.unitOptionTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Quantity Options Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quantity Options *</Text>
          <Text style={styles.sectionSubtitle}>
            {unit === "kg" && "Example: 250g, 500g, 1kg"}
            {unit === "ltr" && "Example: 500ml, 1L"}
            {(unit === "piece" || unit === "pack") && "Example: 1, 2, 3"}
          </Text>

          {/* Add New Option Form */}
          <View style={styles.optionInputRow}>
            <TextInput
              style={[styles.inputSmall, { flex: 1, marginRight: 8 }]}
              placeholder="Label (e.g. 250g)"
              placeholderTextColor="#9CA3AF"
              value={tempOption.label}
              onChangeText={(text) =>
                setTempOption({ ...tempOption, label: text })
              }
            />
            <TextInput
              style={[styles.inputSmall, { flex: 1, marginRight: 8 }]}
              placeholder={
                unit === "kg"
                  ? "Qty (e.g. 0.25)"
                  : unit === "ltr"
                  ? "Qty (e.g. 0.5)"
                  : "Qty (e.g. 1)"
              }
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              value={tempOption.quantity}
              onChangeText={(text) => {
                // 🔥 allow only integers for piece & pack
                if (unit === "piece" || unit === "pack") {
                  if (!/^\d*$/.test(text)) return;
                }
                setTempOption({ ...tempOption, quantity: text });
              }}
            />
            <TextInput
              style={[styles.inputSmall, { flex: 1 }]}
              placeholder="Price (e.g. 40)"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              value={tempOption.price}
              onChangeText={(text) =>
                setTempOption({ ...tempOption, price: text })
              }
            />
            <TouchableOpacity
              style={styles.addOptionBtn}
              onPress={addQuantityOption}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Existing Options List */}
          <View style={styles.optionsList}>
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
              {quantityOptions.map((item, index) => (
                <View key={`opt-${index}`} style={styles.optionItem}>
                  <View style={styles.optionInfo}>
                    <Text style={styles.optionLabel}>{item.label}</Text>
                    <Text style={styles.optionDetails}>
                      {item.quantity.toFixed(2)} {unit} • ₹
                      {item.pricePerUnit.toFixed(0)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.removeOptionBtn}
                    onPress={() => removeQuantityOption(index)}
                  >
                    <Ionicons name="close" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* Top Product Toggle */}
        <TouchableOpacity
          style={styles.topProductToggle}
          onPress={() => setIsTopProduct((prev) => !prev)}
        >
          <Ionicons
            name={isTopProduct ? "star" : "star-outline"}
            size={22}
            color={isTopProduct ? "#F97316" : "#9CA3AF"}
          />
          <Text style={styles.topProductText}>
            {isTopProduct ? "Marked as Top Product" : "Mark as Top Product"}
          </Text>
        </TouchableOpacity>

        {/* Save Button */}
        <TouchableOpacity
          style={[
            styles.saveButton,
            (saving ||
              loadingProduct ||
              quantityOptions.length === 0 ||
              !subCategory) &&
              styles.saveButtonDisabled,
          ]}
          onPress={handleSave}
          disabled={
            saving ||
            loadingProduct ||
            quantityOptions.length === 0 ||
            !subCategory
          }
        >
          <Text style={styles.saveButtonText}>
            {loadingProduct
              ? "Loading..."
              : saving
              ? productId
                ? "Updating..."
                : "Adding..."
              : productId
              ? "Update Product"
              : "Add Product"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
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
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  container: {
    flex: 1,
    padding: 20,
  },
  imageContainer: {
    width: 140,
    height: 140,
    alignSelf: "center",
    marginBottom: 24,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  imagePlaceholderText: {
    marginTop: 8,
    color: "#9CA3AF",
    fontSize: 14,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#111827",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  inputSmall: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#111827",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  unitPicker: {
    marginBottom: 24,
  },
  unitLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 12,
  },
  unitOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  unitOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#F3F4F6",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  unitOptionActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  unitOptionText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },
  unitOptionTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  section: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 16,
  },
  optionInputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  addOptionBtn: {
    backgroundColor: "#F97316",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  optionsList: {
    maxHeight: 200,
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    marginBottom: 8,
  },
  optionInfo: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  optionDetails: {
    fontSize: 12,
    color: "#6B7280",
  },
  removeOptionBtn: {
    padding: 6,
  },
  saveButton: {
    backgroundColor: "#F97316",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 4,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
  },
  subCategoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  subCategoryItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  subCategoryItemActive: {
    backgroundColor: "#F97316",
    borderColor: "#F97316",
  },
  subCategoryText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "600",
  },
  subCategoryTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  topProductToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF7ED",
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  topProductText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
});
