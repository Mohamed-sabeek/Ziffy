import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  Alert,
  ActivityIndicator,
  Switch,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import {
  collection,
  addDoc,
  onSnapshot,
  deleteDoc,
  doc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { db } from "../firebaseConfig";

type Banner = {
  id: string;
  imageUrl: string;
  storagePath: string;
  active: boolean;
  order: number;
};

export default function FoodBannerManager({ navigation }: { navigation: any }) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [uploading, setUploading] = useState(false);

  const storage = getStorage();

  // 🔄 Fetch banners (realtime)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "foodBanners"), (snap) => {
      const list: Banner[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .sort(
          (a, b) =>
            (a.order ?? 0) - (b.order ?? 0) ||
            (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0)
        );
      setBanners(list);
    });

    return () => unsub();
  }, []);

  // 📷 Pick & upload banner
  const pickBanner = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission required", "Gallery access is needed");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (result.canceled) return;

    try {
      setUploading(true);

      const uri = result.assets[0].uri;
      const response = await fetch(uri);
      const blob = await response.blob();

      const storagePath = `foodBanners/${Date.now()}.jpg`;
      const fileRef = ref(storage, storagePath);
      await uploadBytes(fileRef, blob);
      const imageUrl = await getDownloadURL(fileRef);

      await addDoc(collection(db, "foodBanners"), {
        imageUrl,
        storagePath,
        active: true,
        order: banners.length + 1,
        orderType: "food",
        createdAt: serverTimestamp(),
      });

      Alert.alert("Success", "Banner uploaded");
    } catch (e: any) {
      Alert.alert("Upload failed", e.message);
    } finally {
      setUploading(false);
    }
  };

  // 🔁 Toggle banner active/inactive
  const toggleBanner = async (id: string, value: boolean) => {
    await updateDoc(doc(db, "foodBanners", id), { active: value });
  };

  // 🗑️ Delete banner
  const deleteBanner = async (banner: Banner) => {
    Alert.alert(
      "Delete Banner",
      "Are you sure?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // delete image from storage
              const imageRef = ref(storage, banner.storagePath);
              await deleteObject(imageRef);

              // delete firestore doc
              await deleteDoc(doc(db, "foodBanners", banner.id));
            } catch (e: any) {
              Alert.alert("Error", e.message);
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const renderItem = ({ item }: { item: Banner }) => (
    <View style={styles.card}>
      <Image source={{ uri: item.imageUrl }} style={styles.image} />
      <View style={styles.cardFooter}>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Active</Text>
          <Switch
            value={item.active}
            onValueChange={(v) => toggleBanner(item.id, v)}
          />
        </View>
        <TouchableOpacity onPress={() => deleteBanner(item)}>
          <Ionicons name="trash-outline" size={22} color="#EF4444" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back-outline" size={24} color="#111827" />
        </TouchableOpacity>

        <Text style={styles.title}>Food Banners</Text>

        <TouchableOpacity style={styles.addBtn} onPress={pickBanner}>
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {uploading && (
        <View style={styles.uploading}>
          <ActivityIndicator size="small" color="#F97316" />
          <Text style={styles.uploadText}>Uploading...</Text>
        </View>
      )}

      {banners.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="images-outline" size={60} color="#CBD5E1" />
          <Text style={styles.emptyText}>No banners added yet</Text>
        </View>
      ) : (
        <FlatList
          data={banners}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: "#111827",
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  uploading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  uploadText: {
    marginLeft: 8,
    fontSize: 13,
    color: "#6B7280",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 12,
    overflow: "hidden",
    elevation: 3,
  },
  image: {
    width: "100%",
    height: 160,
    resizeMode: "cover",
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
    marginRight: 6,
  },
});
