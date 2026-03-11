// screens/FoodManagerProfile.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  ActivityIndicator,
  Modal,
  TouchableWithoutFeedback,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebaseConfig";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import * as ImagePicker from "expo-image-picker";

export default function FoodManagerProfile({
  navigation,
}: {
  navigation: any;
}) {
  const user = auth.currentUser;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const [originalName, setOriginalName] = useState("");
  const [originalPhone, setOriginalPhone] = useState("");
  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null);

  const [showPreview, setShowPreview] = useState(false);

  const hasChanges =
    name.trim() !== originalName.trim() ||
    phone.trim() !== originalPhone.trim() ||
    photoUrl !== originalPhoto;

  useEffect(() => {
    async function loadProfile() {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const ref = doc(db, "users", user.uid);
        const snap = await getDoc(ref);

        if (snap.exists()) {
          const data = snap.data() as any;
          setName(data.name || "");
          setPhone(data.phone || "");
          setPhotoUrl(data.photoUrl || null);

          setOriginalName(data.name || "");
          setOriginalPhone(data.phone || "");
          setOriginalPhoto(data.photoUrl || null);
        }
      } catch (e: any) {
        Alert.alert("Error", e.message);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [user]);

  const handleSave = async () => {
    if (!user) return;

    if (!name.trim()) {
      Alert.alert("Error", "Name cannot be empty");
      return;
    }

    if (phone && !/^\d{10}$/.test(phone)) {
      Alert.alert("Error", "Phone number must be 10 digits");
      return;
    }

    try {
      setSaving(true);

      await setDoc(
        doc(db, "users", user.uid),
        {
          name: name.trim(),
          phone: phone.trim(),
          photoUrl: photoUrl || null,
          role: "food_manager",
        },
        { merge: true }
      );

      setOriginalName(name);
      setOriginalPhone(phone);
      setOriginalPhoto(photoUrl);
      setIsEditing(false);

      Alert.alert("Success", "Profile updated successfully");
    } catch (e: any) {
      Alert.alert("Save Error", e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePhoto = async () => {
    if (!user) return;

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "Allow photo access");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled) return;

    try {
      setSaving(true);

      const uri = result.assets[0].uri;
      const blob = await (await fetch(uri)).blob();

      const storage = getStorage();
      const imageRef = ref(storage, `foodManagerProfiles/${user.uid}.jpg`);

      await uploadBytes(imageRef, blob);
      const downloadUrl = await getDownloadURL(imageRef);

      setPhotoUrl(downloadUrl);

      await setDoc(
        doc(db, "users", user.uid),
        { photoUrl: downloadUrl },
        { merge: true }
      );
    } catch (e: any) {
      Alert.alert("Upload Error", e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={22} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Food Manager Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.container}>
        <View style={styles.card}>
          {/* Photo */}
          <View style={styles.photoRow}>
            <TouchableOpacity onPress={() => photoUrl && setShowPreview(true)}>
              {photoUrl ? (
                <Image source={{ uri: photoUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.placeholder]}>
                  <Ionicons name="restaurant" size={32} color="#F97316" />
                </View>
              )}
            </TouchableOpacity>

            {isEditing ? (
              <TouchableOpacity
                style={styles.photoBtn}
                onPress={handleChangePhoto}
              >
                <Text style={styles.photoBtnText}>
                  {saving ? "Uploading..." : "Change Photo"}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flex: 1 }} />
            )}
          </View>

          {/* Role */}
          <View style={styles.roleBadge}>
            <Ionicons name="fast-food" size={14} color="#F97316" />
            <Text style={styles.roleText}>FOOD MANAGER</Text>
          </View>

          <Text style={styles.label}>Email</Text>
          <Text style={styles.value}>{user?.email}</Text>

          <Text style={styles.label}>Name</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
            />
          ) : (
            <Text style={styles.value}>{name}</Text>
          )}

          <Text style={styles.label}>Phone</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={10}
            />
          ) : (
            <Text style={styles.value}>{phone || "Not set"}</Text>
          )}

          {/* Actions */}
          <View style={styles.actionRow}>
            {isEditing ? (
              <>
                <TouchableOpacity
                  style={[
                    styles.saveBtn,
                    (!hasChanges || saving) && styles.disabled,
                  ]}
                  disabled={!hasChanges || saving}
                  onPress={handleSave}
                >
                  <Text style={styles.btnText}>Save</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => {
                    setName(originalName);
                    setPhone(originalPhone);
                    setPhotoUrl(originalPhoto);
                    setIsEditing(false);
                  }}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => setIsEditing(true)}
              >
                <Ionicons name="create-outline" size={20} color="#F97316" />
                <Text style={styles.editText}>Edit Profile</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Image Preview */}
      <Modal visible={showPreview} transparent>
        <TouchableWithoutFeedback onPress={() => setShowPreview(false)}>
          <View style={styles.previewBg}>
            {photoUrl && (
              <Image source={{ uri: photoUrl }} style={styles.previewImg} />
            )}
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}
const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
  },

  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingBottom: 10,
    paddingHorizontal: 16,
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
  },

  container: {
    padding: 16,
    alignItems: "center",
  },

  card: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 24,
  },

  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },

  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: "#F97316",
  },

  placeholder: {
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
  },

  photoBtn: {
    marginLeft: 16,
    backgroundColor: "#F97316",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
  },

  photoBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  roleBadge: {
    flexDirection: "row",
    alignSelf: "flex-start",
    backgroundColor: "#FFEDD5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    marginBottom: 20,
  },

  roleText: {
    marginLeft: 6,
    fontWeight: "700",
    color: "#F97316",
  },

  label: {
    marginTop: 16,
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
  },

  value: {
    marginTop: 6,
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },

  input: {
    marginTop: 6,
    backgroundColor: "#FFF7ED",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#FED7AA",
    fontSize: 16,
    color: "#111827",
  },

  actionRow: {
    marginTop: 28,
  },

  editBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    paddingVertical: 14,
    borderRadius: 14,
  },

  editText: {
    marginLeft: 8,
    color: "#F97316",
    fontWeight: "700",
  },

  saveBtn: {
    backgroundColor: "#F97316",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },

  cancelBtn: {
    marginTop: 10,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },

  btnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    textAlign: "center",
  },

  cancelText: {
    fontWeight: "700",
    color: "#4B5563",
  },

  disabled: {
    opacity: 0.5,
  },

  previewBg: {
    flex: 1,
    backgroundColor: "#000000CC",
    justifyContent: "center",
    alignItems: "center",
  },

  previewImg: {
    width: 280,
    height: 280,
    borderRadius: 20,
  },
});
