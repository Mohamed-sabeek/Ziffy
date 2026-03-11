// screens/ManagerProfile.tsx - Sashan themed with edit mode toggle (fixed button layout)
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

export default function ManagerProfile({ navigation }: { navigation: any }) {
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
        const userDocRef = doc(db, "users", user.uid);
        const snap = await getDoc(userDocRef);
        if (snap.exists()) {
          const data = snap.data() as any;
          setName(data.name || "");
          setPhone(data.phone || "");
          setPhotoUrl(data.photoUrl || null);
          setOriginalName(data.name || "");
          setOriginalPhone(data.phone || "");
          setOriginalPhoto(data.photoUrl || null);
        } else {
          setName(user.displayName || "");
          setOriginalName(user.displayName || "");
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
      Alert.alert("Error", "Name cannot be empty.");
      return;
    }

    const phoneDigitsOnly = phone.trim();
    const phoneRegex = /^\d{10}$/;

    if (phoneDigitsOnly && !phoneRegex.test(phoneDigitsOnly)) {
      Alert.alert("Error", "Phone number must be exactly 10 digits.");
      return;
    }

    try {
      setSaving(true);
      const userDocRef = doc(db, "users", user.uid);
      await setDoc(
        userDocRef,
        {
          name: name.trim(),
          phone: phoneDigitsOnly,
          photoUrl: photoUrl || null,
          role: "manager",
        },
        { merge: true }
      );

      // ✅ UPDATE ORIGINAL VALUES
      setOriginalName(name.trim());
      setOriginalPhone(phoneDigitsOnly);
      setOriginalPhoto(photoUrl);

      setIsEditing(false);
      Alert.alert("Profile Updated", "Your profile details have been saved.");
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
      Alert.alert(
        "Permission required",
        "Please allow access to your photos to change profile picture."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled) return;

    try {
      setSaving(true);

      const uri = result.assets[0].uri;
      const response = await fetch(uri);
      const blob = await response.blob();

      const storage = getStorage();
      const imageRef = ref(storage, `managerProfiles/${user.uid}.jpg`);

      await uploadBytes(imageRef, blob);
      const downloadUrl = await getDownloadURL(imageRef);

      setPhotoUrl(downloadUrl);

      // Save immediately so it's never lost
      await setDoc(
        doc(db, "users", user.uid),
        { photoUrl: downloadUrl },
        { merge: true }
      );
    } catch (e: any) {
      Alert.alert("Image Upload Error", e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Header with back button */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.85}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={22} color="#F97316" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manager Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.container}>
        <View style={styles.card}>
          {/* Photo row */}
          <View style={styles.photoRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (photoUrl) setShowPreview(true);
              }}
            >
              {photoUrl ? (
                <Image source={{ uri: photoUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Ionicons name="business" size={32} color="#F97316" />
                </View>
              )}
            </TouchableOpacity>

            {isEditing ? (
              <TouchableOpacity
                style={styles.photoBtn}
                onPress={handleChangePhoto}
                disabled={saving}
              >
                <Text style={styles.photoBtnText}>
                  {saving ? "Uploading..." : "Change Photo"}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.photoSpacer} />
            )}
          </View>

          {/* Role Badge */}
          <View style={styles.roleBadge}>
            <Ionicons name="shield-checkmark" size={14} color="#F97316" />
            <Text style={styles.roleText}>MANAGER</Text>
          </View>

          <Text style={styles.label}>Email</Text>
          <Text style={styles.value}>{user?.email}</Text>

          <Text style={styles.label}>Name</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              placeholder="Manager Name"
              placeholderTextColor="#9CA3AF"
              value={name}
              onChangeText={setName}
            />
          ) : (
            <Text style={styles.value}>{name || "Not set"}</Text>
          )}

          <Text style={styles.label}>Phone</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              placeholder="Manager Phone"
              placeholderTextColor="#9CA3AF"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={10}
            />
          ) : (
            <Text style={styles.value}>
              {phone ? `+91 ${phone}` : "Not set"}
            </Text>
          )}

          {/* Edit/Save buttons */}
          <View style={styles.actionRow}>
            {isEditing ? (
              <View style={styles.editModeButtons}>
                <TouchableOpacity
                  style={[
                    styles.saveBtn,
                    (!hasChanges || saving) && styles.saveBtnDisabled,
                  ]}
                  onPress={handleSave}
                  disabled={!hasChanges || saving}
                >
                  <Text style={styles.btnText}>
                    {saving ? "Saving..." : "Save"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  disabled={saving}
                  onPress={() => {
                    setName(originalName);
                    setPhone(originalPhone);
                    setPhotoUrl(originalPhoto);
                    setIsEditing(false);
                  }}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => setIsEditing(true)}
              >
                <Ionicons name="create-outline" size={20} color="#F97316" />
                <Text style={styles.editBtnText}>Edit Profile</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Full-screen photo preview */}
        <Modal visible={showPreview} transparent animationType="fade">
          <TouchableWithoutFeedback onPress={() => setShowPreview(false)}>
            <View style={styles.previewBg}>
              {photoUrl && (
                <Image source={{ uri: photoUrl }} style={styles.previewImage} />
              )}
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
    alignItems: "center",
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
    marginRight: 8,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 4,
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
    alignItems: "center",
    padding: 16,
  },
  card: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    borderRadius: 18,
    padding: 24,
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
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
  avatarPlaceholder: {
    backgroundColor: "#FFEDD5",
    justifyContent: "center",
    alignItems: "center",
  },
  photoBtn: {
    marginLeft: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: "#F97316",
  },
  photoBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },
  photoSpacer: {
    flex: 1,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#FFEDD5",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  roleText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#F97316",
    marginLeft: 4,
  },
  label: {
    fontWeight: "700",
    marginTop: 20,
    fontSize: 13,
    color: "#6B7280",
  },
  value: {
    fontSize: 16,
    marginTop: 8,
    color: "#111827",
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
    fontSize: 16,
    color: "#111827",
  },
  actionRow: {
    marginTop: 28,
    width: "100%",
  },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFEDD5",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  editBtnText: {
    color: "#F97316",
    fontWeight: "700",
    fontSize: 15,
    marginLeft: 8,
  },
  editModeButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  saveBtn: {
    flex: 1,
    backgroundColor: "#F97316",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 5,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  cancelBtn: {
    flex: 1,
    marginLeft: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  cancelText: {
    color: "#4B5563",
    fontWeight: "700",
    fontSize: 15,
  },
  previewBg: {
    flex: 1,
    backgroundColor: "#000000CC",
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: {
    width: 280,
    height: 280,
    borderRadius: 20,
  },
});
