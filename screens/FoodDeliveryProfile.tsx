// screens/DeliveryProfile.tsx - FIXED: Perfect Round Outline Avatar + Letter
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  TouchableOpacity,
  Image,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebaseConfig";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import * as ImagePicker from "expo-image-picker";

export default function DeliveryProfile({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [originalName, setOriginalName] = useState("");
  const [originalPhone, setOriginalPhone] = useState("");
  const [originalPhotoUrl, setOriginalPhotoUrl] = useState<string | null>(null);
  const [tempPhotoUri, setTempPhotoUri] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const hasChanges =
    name.trim() !== originalName ||
    phone.trim() !== originalPhone ||
    photoUrl !== originalPhotoUrl ||
    tempPhotoUri !== null;

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          Alert.alert("Error", "No logged in user.");
          return;
        }

        const userId = currentUser.uid;
        setUid(userId);

        const userDoc = await getDoc(doc(db, "users", userId));
        if (!userDoc.exists()) {
          Alert.alert("Error", "Profile not found.");
          return;
        }

        const data = userDoc.data() as any;
        setName(data.name || "Delivery Partner");
        setEmail(data.email || currentUser.email || "");
        setPhone(data.phone || "");
        setPhotoUrl(data.photoUrl || null);

        // Store originals
        setOriginalName(data.name || "Delivery Partner");
        setOriginalPhone(data.phone || "");
        setOriginalPhotoUrl(data.photoUrl || null);
      } catch (e: any) {
        Alert.alert("Error", e.message);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const isPhoneValid = () => {
    if (!phone) return true;
    const digitsOnly = phone.replace(/\s/g, "");
    return /^\d{10}$/.test(digitsOnly);
  };

  const handleSave = async () => {
    if (!uid) return;

    if (!name.trim()) {
      Alert.alert("Error", "Name cannot be empty.");
      return;
    }

    if (!isPhoneValid()) {
      Alert.alert("Error", "Phone number must be exactly 10 digits.");
      return;
    }

    try {
      setSaving(true);

      let finalPhotoUrl = photoUrl;

      // Upload ONLY if user selected a new image
      if (tempPhotoUri) {
        const response = await fetch(tempPhotoUri);
        const blob = await response.blob();

        const { getStorage, ref, uploadBytes, getDownloadURL } = await import(
          "firebase/storage"
        );

        const storage = getStorage();
        const imageRef = ref(storage, `deliveryProfiles/${uid}.jpg`);

        await uploadBytes(imageRef, blob);
        finalPhotoUrl = await getDownloadURL(imageRef);
      }

      await updateDoc(doc(db, "users", uid), {
        name: name.trim(),
        phone: phone.trim(),
        photoUrl: finalPhotoUrl || null,
      });

      // Reset originals
      setPhotoUrl(finalPhotoUrl || null);
      setTempPhotoUri(null);
      setOriginalName(name.trim());
      setOriginalPhone(phone.trim());
      setOriginalPhotoUrl(finalPhotoUrl || null);

      setIsEditing(false);
      Alert.alert("Success", "Profile updated successfully! ✅");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "Please allow access to your photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled) return;

    setTempPhotoUri(result.assets[0].uri); // LOCAL ONLY
  };

  const getAvatarInitial = () => {
    if (!name || name.trim() === "") return "?";
    return name.charAt(0).toUpperCase();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Profile</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* Avatar Section */}
          <View style={styles.avatarSection}>
            <TouchableOpacity
              style={[
                styles.avatarContainer,
                isEditing && styles.avatarContainerEditable,
              ]}
              onPress={
                isEditing
                  ? handleChangePhoto
                  : photoUrl || tempPhotoUri
                  ? () => setShowPreview(true)
                  : undefined
              }
              activeOpacity={0.8}
              disabled={!isEditing && !photoUrl && !tempPhotoUri}
            >
              {tempPhotoUri || photoUrl ? (
                <Image
                  source={{ uri: tempPhotoUri ?? photoUrl ?? undefined }}
                  style={styles.avatar}
                />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Ionicons name="bicycle" size={32} color="#F97316" />
                </View>
              )}
            </TouchableOpacity>

            {isEditing && (
              <TouchableOpacity
                style={styles.changePhotoBtn}
                onPress={handleChangePhoto}
              >
                <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                <Text style={styles.changePhotoText}>Change Photo</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Profile Fields */}
          <View style={styles.fieldsContainer}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                style={[
                  styles.fieldInput,
                  isEditing && styles.fieldInputActive,
                ]}
                value={name}
                onChangeText={setName}
                placeholder="Enter your name"
                editable={isEditing}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Phone</Text>
              <TextInput
                style={[
                  styles.fieldInput,
                  isEditing && styles.fieldInputActive,
                  phone && !isPhoneValid() && styles.fieldInputError,
                ]}
                value={phone}
                onChangeText={setPhone}
                placeholder="10-digit phone number"
                keyboardType="phone-pad"
                maxLength={10}
                editable={isEditing}
              />
              {phone && !isPhoneValid() && (
                <Text style={styles.errorText}>
                  Enter valid 10-digit phone number
                </Text>
              )}
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Email</Text>
              <Text style={styles.fieldValue}>{email}</Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Role</Text>
              <Text style={styles.fieldValue}>Delivery Partner</Text>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            {isEditing ? (
              <>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    styles.saveBtn,
                    (!hasChanges || saving) && { opacity: 0.6 },
                  ]}
                  onPress={handleSave}
                  disabled={!hasChanges || saving}
                >
                  <Text style={styles.actionBtnText}>
                    {saving ? "Saving..." : "Save Changes"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.cancelBtn]}
                  disabled={saving}
                  onPress={() => {
                    setName(originalName);
                    setPhone(originalPhone);
                    setPhotoUrl(originalPhotoUrl);
                    setTempPhotoUri(null);
                    setIsEditing(false);
                  }}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, styles.editBtn]}
                onPress={() => setIsEditing(true)}
              >
                <Ionicons name="create-outline" size={20} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Edit Profile</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Photo Preview Modal */}
      <Modal visible={showPreview} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setShowPreview(false)}>
          <View style={styles.previewOverlay}>
            {(tempPhotoUri || photoUrl) && (
              <Image
                source={{ uri: tempPhotoUri ?? photoUrl ?? undefined }}
                style={styles.previewImage}
              />
            )}
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF7ED",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#92400E",
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 12,
  },
  scrollContainer: {
    flex: 1,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    margin: 20,
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 32,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatarContainerEditable: {
    borderWidth: 4,
    borderColor: "#F97316",
    borderRadius: 54,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#F97316",
  },
  avatarPlaceholder: {
    backgroundColor: "#FFEDD5",
    justifyContent: "center",
    alignItems: "center",
  },
  changePhotoBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F97316",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
  },
  changePhotoText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },
  fieldsContainer: {
    marginBottom: 24,
  },
  field: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 14,
    color: "#92400E",
    fontWeight: "600",
    marginBottom: 8,
  },
  fieldInput: {
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: "#FFF7ED",
    color: "#111827",
  },
  fieldInputActive: {
    borderColor: "#F97316",
    backgroundColor: "#FFFFFF",
  },
  fieldInputError: {
    borderColor: "#EF4444",
  },
  fieldValue: {
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: "#FFF7ED",
    color: "#111827",
    fontWeight: "600",
  },
  errorText: {
    color: "#EF4444",
    fontSize: 13,
    marginTop: 6,
    fontWeight: "500",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 6,
  },
  editBtn: {
    backgroundColor: "#F97316",
  },
  saveBtn: {
    backgroundColor: "#10B981",
  },
  cancelBtn: {
    backgroundColor: "#FED7AA",
  },
  actionBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 8,
  },
  cancelBtnText: {
    color: "#92400E",
    fontSize: 16,
    fontWeight: "700",
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: {
    width: 280,
    height: 280,
    borderRadius: 20,
  },
});
