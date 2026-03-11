import "react-native-gesture-handler";
import React, { useEffect, useState } from "react";
import {
  NavigationContainer,
  Theme as NavTheme,
  DefaultTheme as NativeDefaultTheme,
  DarkTheme as NativeDarkTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { View, Image, ActivityIndicator, Platform } from "react-native";
import * as ExpoNotifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { GroceryCartProvider } from "./contexts/GroceryCartContext";
import { FoodCartProvider } from "./contexts/FoodCartContext";
import { ActiveCartProvider } from "./contexts/ActiveCartContext";
import { getFirestore, doc, onSnapshot } from "firebase/firestore";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext";
import LoginScreen from "./screens/LoginScreen";
import RegisterScreen from "./screens/RegisterScreen";
import ManageBanners from "./screens/ManageBanners";
import AddProduct from "./screens/AddProduct";
import ManagerProfile from "./screens/ManagerProfile";
import DeliveryBoyList from "./screens/DeliveryBoyList";
import AdminDashboard from "./screens/AdminDashboard";
import FoodManagerDashboard from "./screens/FoodManagerDashboard";
import FoodManageProducts from "./screens/FoodManageProducts";
import FoodOrderManagement from "./screens/FoodOrderManagement";
import FoodManagerProfile from "./screens/FoodManagerProfile";
import FoodManagerAnalytics from "./screens/FoodManagerAnalytics";
import FoodBannerManager from "./screens/FoodBannerManager";
import AdminUsers from "./screens/AdminUsers";
import AdminAnalytics from "./screens/AdminAnalytics";
import CancelledOrders from "./screens/CancelledOrders";
import FoodCancelledOrders from "./screens/FoodCancelledOrders";
import StoreAnnouncements from "./screens/StoreAnnouncements";
import FoodDeliveryBoyList from "./screens/FoodDeliveryBoyList";
import AddressSetupScreen from "./screens/AddressSetupScreen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import DrawerNavigator from "./navigation/DrawerNavigator";
import ManageProducts from "./screens/ManageProducts";
import GroceryManagerStack from "./navigation/GroceryManagerStack";
import DeliveryStack from "./navigation/DeliveryStack";
import FoodNotifications from "./screens/FoodNotifications";
import * as Notifications from "expo-notifications";
import { updateDoc } from "firebase/firestore";
import AddFood from "./screens/AddFood";
import AdminGroceryAnalytics from "./screens/AdminGroceryAnalytics";
import AdminFoodAnalytics from "./screens/AdminFoodAnalytics";
import AdminGroceryOrders from "./screens/AdminGroceryOrders";
import AdminFoodOrders from "./screens/AdminFoodOrders";

const Stack = createNativeStackNavigator();

ExpoNotifications.setNotificationHandler({
  handleNotification:
    async (): Promise<ExpoNotifications.NotificationBehavior> => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
});

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <ActiveCartProvider>
              <FoodCartProvider>
                <GroceryCartProvider>
                  <NavigationContainer>
                    <AppContent />
                  </NavigationContainer>
                </GroceryCartProvider>
              </FoodCartProvider>
            </ActiveCartProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
function FallbackScreen() {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <ActivityIndicator size="large" color="#F97316" />
    </View>
  );
}

function AppContent() {
  useEffect(() => {
    SplashScreen.preventAutoHideAsync().catch(() => {});
  }, []);

  const [appIsReady, setAppIsReady] = useState(false);
  const { user, userRole, loading } = useAuth() as {
    user: import("firebase/auth").User | null;
    userRole: string | null;
    loading: boolean;
  };
  useEffect(() => {
    async function registerPushToken() {
      if (!user || userRole !== "customer") return;

      // Ask permission
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") return;

      // Get Expo push token
      const token = (await Notifications.getExpoPushTokenAsync()).data;

      // Save token to Firestore
      const db = getFirestore();
      await updateDoc(doc(db, "users", user.uid), {
        pushToken: token,
      });
    }

    registerPushToken();
  }, [user, userRole]);

  const [checkingAddress, setCheckingAddress] = useState(true);
  const [needsAddress, setNeedsAddress] = useState(false);

  const { isDarkMode, colors } = useTheme();
  useEffect(() => {
    setCheckingAddress(true);
    // 🔥 USER NOT LOGGED IN → STOP EVERYTHING
    if (!user) {
      setNeedsAddress(false);
      setCheckingAddress(false);
      return;
    }

    const db = getFirestore();
    const ref = doc(db, "users", user.uid);

    const unsubscribe = onSnapshot(ref, (snap) => {
      const data = snap.data();

      if (data?.role === "customer") {
        setNeedsAddress(!data?.defaultAddress);
      } else {
        setNeedsAddress(false);
      }

      // ✅ ALWAYS STOP LOADING
      setCheckingAddress(false);
    });

    return () => unsubscribe();
  }, [user]);
  // 🔥 Android notification channel for popup
  useEffect(() => {
    if (Platform.OS === "android") {
      ExpoNotifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: ExpoNotifications.AndroidImportance.MAX,
        sound: "default",
        vibrationPattern: [0, 250, 250, 250],
        enableVibrate: true,
        enableLights: true,
        lightColor: "#F97316",
        lockscreenVisibility:
          ExpoNotifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
  }, []);
  useEffect(() => {
    async function prepare() {
      try {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      } finally {
        setAppIsReady(true);

        // ✅ FORCE HIDE SPLASH (SAFE)
        setTimeout(() => {
          SplashScreen.hideAsync().catch(() => {});
        }, 100);
      }
    }
    prepare();
  }, []);

  const customLightTheme: NavTheme = {
    ...NativeDefaultTheme,
    colors: {
      ...NativeDefaultTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.primary,
    },
  };

  const customDarkTheme: NavTheme = {
    ...NativeDarkTheme,
    colors: {
      ...NativeDarkTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.primary,
    },
  };

  // 🔥 ROUND ZIFFY LOGO SCREEN (2SEC) - PRESERVED
  if (!appIsReady) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#FFF7ED",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: 200,
            height: 200,
            borderRadius: 100,
            backgroundColor: "#FF6B35",
            justifyContent: "center",
            alignItems: "center",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 10,
            borderWidth: 4,
            borderColor: "rgba(255, 107, 53, 0.3)",
          }}
        >
          <Image
            source={require("./assets/ziffy-icon.png")}
            style={{
              width: 160,
              height: 160,
              borderRadius: 80,
              resizeMode: "contain",
            }}
          />
        </View>
      </View>
    );
  }

  // 🔥 Auth Loading Spinner (0.2s)
  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: isDarkMode ? "#111827" : "#FFF7ED",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style={isDarkMode ? "light" : "dark"} />
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="LoginScreen" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </Stack.Navigator>
      </>
    );
  }

  if (user && checkingAddress) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#FFF7ED",
        }}
      >
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  if (user && !userRole) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#FFF7ED",
        }}
      >
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDarkMode ? "light" : "dark"} />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* HOME / DASHBOARD SCREENS */}
        {userRole === "customer" && needsAddress && (
          <Stack.Screen name="AddressSetup" component={AddressSetupScreen} />
        )}
        {userRole === "customer" && !needsAddress && (
          <Stack.Screen name="CustomerDrawer" component={DrawerNavigator} />
        )}
        {userRole === "manager" && (
          <Stack.Screen name="GroceryManager" component={GroceryManagerStack} />
        )}

        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodManagerDashboard"
            component={FoodManagerDashboard}
          />
        )}
        {userRole === "food_manager" && (
          <Stack.Screen name="AddFood" component={AddFood} />
        )}

        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodNotifications"
            component={FoodNotifications} // or FoodNotifications screen
          />
        )}

        {userRole === "admin" && (
          <Stack.Screen name="AdminDashboard" component={AdminDashboard} />
        )}
        {/* OTHER SCREENS */}
        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodManageProducts"
            component={FoodManageProducts}
          />
        )}

        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodOrderManagement"
            component={FoodOrderManagement}
          />
        )}
        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodManagerProfile"
            component={FoodManagerProfile}
          />
        )}
        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodManagerAnalytics"
            component={FoodManagerAnalytics}
          />
        )}
        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodBannerManager"
            component={FoodBannerManager}
          />
        )}
        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodDeliveryBoyList"
            component={FoodDeliveryBoyList}
          />
        )}
        {userRole === "manager" && (
          <Stack.Screen name="ManageBanners" component={ManageBanners} />
        )}
        {userRole === "manager" && (
          <Stack.Screen name="AddProduct" component={AddProduct} />
        )}
        {userRole === "manager" && (
          <Stack.Screen name="ManagerProfile" component={ManagerProfile} />
        )}
        {userRole === "manager" && (
          <Stack.Screen name="DeliveryBoyList" component={DeliveryBoyList} />
        )}
        {userRole === "manager" && (
          <Stack.Screen name="ManageProducts" component={ManageProducts} />
        )}
        {userRole === "admin" && (
          <Stack.Screen name="AdminUsers" component={AdminUsers} />
        )}

        {userRole === "admin" && (
          <Stack.Screen name="AdminAnalytics" component={AdminAnalytics} />
        )}
        {userRole === "manager" && (
          <Stack.Screen name="CancelledOrders" component={CancelledOrders} />
        )}
        {userRole === "food_manager" && (
          <Stack.Screen
            name="FoodCancelledOrders"
            component={FoodCancelledOrders}
          />
        )}
        {(userRole === "admin" || userRole === "manager") && (
          <Stack.Screen
            name="StoreAnnouncements"
            component={StoreAnnouncements}
          />
        )}
        {userRole === "food_delivery" && (
          <Stack.Screen name="DeliveryStack" component={DeliveryStack} />
        )}
        <Stack.Screen name="Fallback" component={FallbackScreen} />
        {userRole === "admin" && (
          <Stack.Screen
            name="GroceryAnalytics"
            component={AdminGroceryAnalytics}
          />
        )}
        <Stack.Screen
          name="AdminGroceryOrders"
          component={AdminGroceryOrders}
        />

        <Stack.Screen name="AdminFoodOrders" component={AdminFoodOrders} />

        {userRole === "admin" && (
          <Stack.Screen name="FoodAnalytics" component={AdminFoodAnalytics} />
        )}
      </Stack.Navigator>
    </>
  );
}
