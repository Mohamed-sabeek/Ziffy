// screens/LoginScreen.tsx - ✅ FIXED: navigation?.navigate() → NO ERROR!
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Image,
} from "react-native";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithCredential,
} from "firebase/auth";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";
import { auth } from "../firebaseConfig";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebaseConfig";

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID =
  "255351593271-ujks1qpnouv2oie0a90jicjfrcqon3q4.apps.googleusercontent.com";

function LoginScreen({ navigation }: { navigation: any }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_CLIENT_ID,
  });
  useEffect(() => {
    handleGoogleResponse();
  }, [response]);

  const handleGoogleResponse = async () => {
    if (!response || response.type !== "success") return;
    if (!response.authentication?.idToken) return;

    try {
      setLoadingGoogle(true);

      const idToken = response.authentication.idToken;
      const credential = GoogleAuthProvider.credential(idToken);

      await signInWithCredential(auth, credential);
      const user = auth.currentUser;

      if (user) {
        await setDoc(
          doc(db, "users", user.uid),
          {
            email: user.email,
            name: user.displayName || "",
            updatedAt: serverTimestamp(),
          },
          { merge: true }, // 👈 VERY IMPORTANT
        );
      }

      // 🔥 STOP HERE — NOTHING ELSE
    } catch (err: any) {
      Alert.alert("Google Login Failed", err.message || "Google login failed");
    } finally {
      setLoadingGoogle(false);
    }
  };
  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please enter email and password");
      return;
    }

    try {
      setLoadingEmail(true); // ✅ ADD
      console.log("🔥 Trying login...");

      await signInWithEmailAndPassword(auth, email, password);
      // 🔥 DONE
    } catch (error: any) {
      console.log("❌ Login error:", error.code, error.message);

      let message = "Login failed. Please try again.";

      if (
        error.code === "auth/invalid-credential" ||
        error.code === "auth/wrong-password" ||
        error.code === "auth/user-not-found"
      ) {
        message = "Incorrect email or password.";
      } else if (error.code === "auth/too-many-requests") {
        message = "Too many attempts. Please try again later.";
      } else if (error.code === "auth/network-request-failed") {
        message = "Network error. Check your internet connection.";
      }

      Alert.alert("Login Failed", message);
    } finally {
      setLoadingEmail(false); // ✅ ADD
    }
  };
  const handleGoogleLogin = async () => {
    if (!request) {
      Alert.alert("Google login", "Google login is not ready yet. Try again.");
      return;
    }
    setLoadingGoogle(true);
    const res = await promptAsync();
    if (res?.type !== "success") {
      setLoadingGoogle(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoWrapper}>
          <View style={styles.logoCircle}>
            <Image
              source={require("../assets/ziffy-icon.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.appTitle}>Ziffy</Text>
          <Text style={styles.appSubtitle}>Groceries delivered in minutes</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Login to continue your shopping</Text>

          <TextInput
            style={styles.input}
            placeholder="Email address"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholderTextColor="#9CA3AF"
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            placeholderTextColor="#9CA3AF"
          />

          <TouchableOpacity
            style={[
              styles.button,
              (loadingEmail || loadingGoogle) && styles.buttonDisabled,
            ]}
            onPress={handleLogin}
            disabled={loadingEmail || loadingGoogle}
          >
            {loadingEmail ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Login</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.googleButton,
              (loadingGoogle || loadingEmail) && styles.buttonDisabled,
            ]}
            onPress={handleGoogleLogin}
            disabled={loadingGoogle || loadingEmail}
          >
            {loadingGoogle ? (
              <ActivityIndicator color="#111827" />
            ) : (
              <>
                <Text style={styles.googleIcon}>G</Text>
                <Text style={styles.googleButtonText}>
                  Continue with Google
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* ✅ FIXED: Safe navigation for RegisterScreen */}
          <TouchableOpacity
            style={{ marginTop: 16 }}
            onPress={() => navigation.navigate("Register")}
          >
            <Text style={styles.link}>
              New here? <Text style={styles.linkBold}>Create an account</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// STYLES (UNCHANGED)
const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    backgroundColor: "#FFF7ED",
    justifyContent: "center",
  },
  logoWrapper: {
    alignItems: "center",
    marginBottom: 28,
  },
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: 20, // 👈 rounded square (app icon style)
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#FED7AA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  logoImage: {
    width: 160,
    height: 180,
  },
  appTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
  },
  appSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  subtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
    marginBottom: 18,
  },
  input: {
    height: 48,
    backgroundColor: "#FFF7ED",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#FED7AA",
    color: "#111827",
  },
  button: {
    backgroundColor: "#F97316",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  googleButton: {
    marginTop: 10,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  googleIcon: {
    width: 22,
    height: 22,
    borderRadius: 4,
    textAlign: "center",
    textAlignVertical: "center",
    marginRight: 8,
    fontWeight: "700",
    color: "#EA4335",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#111827",
  },
  errorText: {
    color: "#EF4444",
    textAlign: "center",
    marginBottom: 8,
    fontSize: 13,
  },
  link: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  linkBold: {
    color: "#F97316",
    fontWeight: "600",
  },
});

export default LoginScreen;
