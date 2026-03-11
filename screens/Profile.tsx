// screens/Profile.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
  BackHandler,
} from "react-native";
import { auth, db } from "../firebaseConfig";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { app } from "../firebaseConfig";
import * as ImagePicker from "expo-image-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const uploadProfileImage = async (uri: string, uid: string) => {
  const response = await fetch(uri);
  const blob = await response.blob();

  const storage = getStorage(app);
  const imageRef = ref(storage, `profile_pictures/${uid}.jpg`);

  await uploadBytes(imageRef, blob, { contentType: "image/jpeg" });
  return await getDownloadURL(imageRef);
};

export default function Profile({ navigation, route }: any) {
  const user = auth.currentUser;
  const insets = useSafeAreaInsets();

  // display state
  const [displayName, setDisplayName] = useState("");
  const [displayPhone, setDisplayPhone] = useState("");
  const [displaySecondaryEmail, setDisplaySecondaryEmail] = useState("");
  const [displayGender, setDisplayGender] = useState("");
  const [displayDob, setDisplayDob] = useState("");
  const [displayPhotoUrl, setDisplayPhotoUrl] = useState<string | null>(null);

  // edit state
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editSecondaryEmail, setEditSecondaryEmail] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editDob, setEditDob] = useState("");
  const [editDobDate, setEditDobDate] = useState<Date | null>(null);
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | null>(null);

  const [showDobPicker, setShowDobPicker] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const hasChanges =
    editName !== displayName ||
    editPhone !== displayPhone ||
    editSecondaryEmail !== displaySecondaryEmail ||
    editGender !== displayGender ||
    editDob !== displayDob ||
    editPhotoUrl !== displayPhotoUrl;

  useEffect(() => {
    const loadProfile = async () => {
      if (!user) return;
      const userDocRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(userDocRef);
      if (docSnap.exists()) {
        const data = docSnap.data() as any;
        setDisplayName(data.name || "");
        setDisplayPhone(data.phone || "");
        setDisplaySecondaryEmail(data.secondaryEmail || "");
        setDisplayGender(data.gender || "");
        setDisplayDob(data.dob || "");
        setDisplayPhotoUrl(data.photoUrl || null);
      }
      // 🔐 Ensure primary email is always saved in Firestore
if (!docSnap.data()?.email && user?.email) {
  await setDoc(
    doc(db, "users", user.uid),
    { email: user.email },
    { merge: true }
  );
}

    };
    loadProfile();
  }, [user]);

  const isPhoneValid = (phone: string) =>
    !phone || /^\d{10}$/.test(phone.replace(/\D/g, ""));

  const isEmailValid = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return !email || emailRegex.test(email);
  };

  const enterEditMode = () => {
    setEditName(displayName);
    setEditPhone(displayPhone);
    setEditSecondaryEmail(displaySecondaryEmail);
    setEditGender(displayGender);
    setEditDob(displayDob);
    setEditPhotoUrl(displayPhotoUrl);

    if (displayDob) {
      const parts = displayDob.split("-");
      if (parts.length === 3) {
        setEditDobDate(
          new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]))
        );
      }
    }
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!user) {
      Alert.alert("Error", "User not found.");
      return;
    }

    if (!hasChanges) {
      setIsEditing(false);
      return;
    }

    if (!editName.trim()) {
      Alert.alert("Error", "Name cannot be empty.");
      return;
    }
    if (editPhone && !isPhoneValid(editPhone)) {
      Alert.alert("Error", "Phone number must be exactly 10 digits.");
      return;
    }
    if (editSecondaryEmail && !isEmailValid(editSecondaryEmail)) {
      Alert.alert("Error", "Please enter a valid secondary email.");
      return;
    }

    try {
      const userDocRef = doc(db, "users", user.uid);

      let finalPhotoUrl = displayPhotoUrl;

      if (editPhotoUrl && editPhotoUrl.startsWith("file://")) {
        finalPhotoUrl = await uploadProfileImage(editPhotoUrl, user.uid);
      }

      await setDoc(
        userDocRef,
        {
          name: editName,
          phone: editPhone,
          secondaryEmail: editSecondaryEmail,
          gender: editGender,
          dob: editDob,
          photoUrl: finalPhotoUrl,
        },
        { merge: true }
      );

      setDisplayName(editName);
      setDisplayPhone(editPhone);
      setDisplaySecondaryEmail(editSecondaryEmail);
      setDisplayGender(editGender);
      setDisplayDob(editDob);
      setDisplayPhotoUrl(finalPhotoUrl);
      setIsEditing(false);
      setShowSuccessModal(true);
    } catch (error: any) {
      Alert.alert("Save error", error.message);
    }
  };

  const handleCancel = () => {
    setEditName(displayName);
    setEditPhone(displayPhone);
    setEditSecondaryEmail(displaySecondaryEmail);
    setEditGender(displayGender);
    setEditDob(displayDob);
    setEditDobDate(null);

    // 🔥 IMPORTANT: reset photo
    setEditPhotoUrl(displayPhotoUrl);

    setIsEditing(false);
  };

  const handleChangePhoto = async () => {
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
    const uri = result.assets[0].uri;
    setEditPhotoUrl(uri);
  };

  const handleDobChange = (_event: any, selectedDate?: Date) => {
    setShowDobPicker(false);
    if (!selectedDate) return;

    setEditDobDate(selectedDate);

    const d = String(selectedDate.getDate()).padStart(2, "0");
    const m = String(selectedDate.getMonth() + 1).padStart(2, "0");
    const y = selectedDate.getFullYear();

    setEditDob(`${d}-${m}-${y}`);
  };

  const renderField = (label: string, children: React.ReactNode) => (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
  useEffect(() => {
    if (!isEditing) return;

    const onBackPress = () => {
      if (!hasChanges) {
        handleCancel();
        navigation.navigate("HomeTabs");
        return true;
      }

      Alert.alert(
        "Discard changes?",
        "You have unsaved changes. Do you want to discard them?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              handleCancel();
              navigation.navigate("HomeTabs");
            },
          },
        ]
      );
      return true;
    };

    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);

    return () => sub.remove();
  }, [isEditing, hasChanges]);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      {/* Header */}
      <View style={styles.headerRow}>
        {!isEditing && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              navigation.navigate("HomeTabs");
            }}
          >
            <Ionicons name="arrow-back-outline" size={22} color="#111827" />
          </TouchableOpacity>
        )}

        <Text style={styles.headerTitle}>Profile</Text>
        {!isEditing && (
          <TouchableOpacity style={styles.editBtn} onPress={enterEditMode}>
            <Ionicons name="create-outline" size={18} color="#FFFFFF" />
            <Text style={styles.editBtnText}>Edit</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: insets.bottom + 120 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* Avatar + name */}
          <View style={styles.photoSection}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                (editPhotoUrl || displayPhotoUrl) && setShowPreview(true)
              }
            >
              {editPhotoUrl || displayPhotoUrl ? (
                <Image
                  source={{ uri: (editPhotoUrl || displayPhotoUrl)! }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  {displayName ? (
                    <Text style={styles.avatarText}>
                      {displayName.charAt(0).toUpperCase()}
                    </Text>
                  ) : (
                    <Ionicons name="person-outline" size={30} color="#9CA3AF" />
                  )}
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.displayName}>{displayName || "Your name"}</Text>

            {isEditing && (
              <TouchableOpacity
                style={styles.changePhotoBtn}
                onPress={handleChangePhoto}
              >
                <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
                <Text style={styles.changePhotoText}>Change photo</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Email (read only) */}
          {renderField(
            "Login email",
            <View style={styles.primaryEmailWrapper}>
              <Ionicons name="mail-outline" size={18} color="#F97316" />
              <Text style={styles.primaryEmail}>{user?.email}</Text>
            </View>
          )}
          <TouchableOpacity
            style={styles.profileLink}
            onPress={() => navigation.navigate("Addresses")}
          >
            <Ionicons name="location-outline" size={20} color="#F97316" />
            <Text style={styles.profileLinkText}>My Addresses</Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          {/* View mode */}
          {!isEditing ? (
            <>
              {renderField(
                "Phone number",
                <Text style={styles.displayValue}>
                  {displayPhone || "Not set"}
                </Text>
              )}
              {renderField(
                "Secondary email",
                <Text style={styles.displayValue}>
                  {displaySecondaryEmail || "Not set"}
                </Text>
              )}
              {renderField(
                "Gender",
                <Text style={styles.displayValue}>
                  {displayGender
                    ? displayGender.charAt(0).toUpperCase() +
                      displayGender.slice(1)
                    : "Not set"}
                </Text>
              )}

              {renderField(
                "Date of birth",
                <Text style={styles.displayValue}>
                  {displayDob || "Not set"}
                </Text>
              )}
            </>
          ) : (
            // Edit mode
            <>
              {renderField(
                "Full name",
                <TextInput
                  style={styles.input}
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Your name"
                  placeholderTextColor="#9CA3AF"
                />
              )}

              {renderField(
                "Phone number",
                <>
                  <TextInput
                    style={[
                      styles.input,
                      editPhone &&
                        !isPhoneValid(editPhone) &&
                        styles.inputError,
                    ]}
                    value={editPhone}
                    onChangeText={setEditPhone}
                    keyboardType="phone-pad"
                    maxLength={10}
                    placeholder="10-digit phone number"
                    placeholderTextColor="#9CA3AF"
                  />
                  {editPhone && !isPhoneValid(editPhone) && (
                    <Text style={styles.errorText}>
                      Enter a valid 10-digit phone number
                    </Text>
                  )}
                </>
              )}

              {renderField(
                "Secondary email",
                <>
                  <TextInput
                    style={[
                      styles.input,
                      editSecondaryEmail &&
                        !isEmailValid(editSecondaryEmail) &&
                        styles.inputError,
                    ]}
                    value={editSecondaryEmail}
                    onChangeText={setEditSecondaryEmail}
                    keyboardType="email-address"
                    placeholder="backup@example.com"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                  />
                  {editSecondaryEmail && !isEmailValid(editSecondaryEmail) && (
                    <Text style={styles.errorText}>
                      Enter a valid email address
                    </Text>
                  )}
                </>
              )}

              {renderField(
                "Gender",
                <TouchableOpacity
                  style={styles.selector}
                  onPress={() => setShowGenderPicker(true)}
                >
                  <Text
                    style={[
                      styles.selectorText,
                      !editGender && styles.selectorPlaceholder,
                    ]}
                  >
                    {editGender === "male"
                      ? "Male"
                      : editGender === "female"
                      ? "Female"
                      : editGender === "other"
                      ? "Other"
                      : "Select gender"}
                  </Text>
                  <Ionicons
                    name="chevron-down-outline"
                    size={18}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              )}

              {renderField(
                "Date of birth",
                <TouchableOpacity
                  style={styles.selector}
                  onPress={() => setShowDobPicker(true)}
                >
                  <Text
                    style={[
                      styles.selectorText,
                      !editDob && styles.selectorPlaceholder,
                    ]}
                  >
                    {editDob || "Choose date"}
                  </Text>
                  <Ionicons name="calendar-outline" size={18} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Bottom actions */}
      {isEditing && (
        <View
          style={[
            styles.bottomActions,
            {
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.saveBtn, !hasChanges && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={!hasChanges}
          >
            <Text style={styles.saveText}>Save</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* DOB picker */}
      {showDobPicker && (
        <DateTimePicker
          value={editDobDate || new Date(2000, 0, 1)}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "calendar"}
          onChange={handleDobChange}
          maximumDate={new Date()}
        />
      )}

      {/* Gender modal */}
      <Modal visible={showGenderPicker} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setShowGenderPicker(false)}>
          <View style={styles.modalBg}>
            <TouchableWithoutFeedback>
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Select gender</Text>
                  <TouchableOpacity onPress={() => setShowGenderPicker(false)}>
                    <Ionicons name="close-outline" size={22} color="#6B7280" />
                  </TouchableOpacity>
                </View>
                {["male", "female", "other"].map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.optionRow,
                      editGender === g && styles.optionRowActive,
                    ]}
                    onPress={() => {
                      setEditGender(g);
                      setShowGenderPicker(false);
                    }}
                  >
                    <Text style={styles.optionText}>
                      {g === "male"
                        ? "Male"
                        : g === "female"
                        ? "Female"
                        : "Other"}
                    </Text>
                    {editGender === g && (
                      <Ionicons
                        name="checkmark-outline"
                        size={18}
                        color="#F97316"
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Success modal */}
      <Modal visible={showSuccessModal} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setShowSuccessModal(false)}>
          <View style={styles.modalBg}>
            <TouchableWithoutFeedback>
              <View style={styles.successCard}>
                <Ionicons name="checkmark-circle" size={60} color="#22C55E" />
                <Text style={styles.successTitle}>Profile updated</Text>
                <Text style={styles.successMsg}>
                  Your profile details have been saved.
                </Text>
                <TouchableOpacity
                  style={styles.successBtn}
                  onPress={() => setShowSuccessModal(false)}
                >
                  <Text style={styles.successBtnText}>OK</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Photo preview */}
      <Modal visible={showPreview} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setShowPreview(false)}>
          <View style={styles.previewBg}>
            {(editPhotoUrl || displayPhotoUrl) && (
              <Image
                source={{ uri: (editPhotoUrl || displayPhotoUrl)! }}
                style={styles.previewImage}
              />
            )}
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

const INPUT_HEIGHT = 50;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    marginLeft: 12,
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F97316",
  },
  editBtnText: {
    marginLeft: 6,
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  photoSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#FFEDD5",
  },
  avatarPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 36,
    fontWeight: "800",
    color: "#92400E",
  },
  displayName: {
    marginTop: 10,
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  changePhotoBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F97316",
  },
  changePhotoText: {
    marginLeft: 6,
    fontSize: 13,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 6,
  },
  primaryEmailWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFEDD5",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: INPUT_HEIGHT,
  },
  primaryEmail: {
    marginLeft: 8,
    fontSize: 15,
    color: "#92400E",
    flex: 1,
  },
  displayValue: {
    height: INPUT_HEIGHT,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
    paddingHorizontal: 12,
    fontSize: 15,
    color: "#111827",
    textAlignVertical: "center", // android
    includeFontPadding: false,
  },

  input: {
    height: INPUT_HEIGHT,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
    paddingHorizontal: 12,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#FFFFFF",
    textAlignVertical: "center", // ✅ ANDROID FIX
  },

  inputError: {
    borderColor: "#EF4444",
    backgroundColor: "#FEF2F2",
  },
  selector: {
    height: INPUT_HEIGHT,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
  },
  selectorText: {
    fontSize: 15,
    color: "#111827",
  },
  selectorPlaceholder: {
    color: "#9CA3AF",
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: "#EF4444",
  },
  bottomActions: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#FED7AA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    backgroundColor: "#FFF7ED",
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#92400E",
  },
  saveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
    backgroundColor: "#F97316",
  },
  saveText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.6)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  optionRowActive: {
    borderBottomWidth: 0.5,
    borderBottomColor: "#F97316",
  },
  optionText: {
    fontSize: 15,
    color: "#111827",
  },
  successCard: {
    width: "100%",
    maxWidth: 320,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    padding: 24,
    alignItems: "center",
  },
  successTitle: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  successMsg: {
    marginTop: 4,
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  successBtn: {
    marginTop: 16,
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 32,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
  },
  successBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  previewBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  previewImage: {
    width: "85%",
    aspectRatio: 1,
    borderRadius: 20,
  },

  profileLink: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
    marginBottom: 12,
  },
  profileLinkText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    fontWeight: "600",
    color: "#92400E",
  },
});
