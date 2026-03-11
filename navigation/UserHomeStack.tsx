import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

// 🏠 MAIN HOME
import UserDashboard from "../screens/UserDashboard";
import NotificationsUser from "../screens/NotificationsUser";

// 🔍 SEARCH & PRODUCTS
import SearchScreen from "../screens/SearchScreen";
import ProductDetail from "../screens/ProductDetail";
import MostReviewedItems from "../screens/MostReviewedItems";
import Favorites from "../screens/Favorites";

// 📦 ORDERS
import TrackList from "../screens/TrackList";
import OrderTracking from "../screens/OrderTracking";

// 🛒 CHECKOUT
import Checkout from "../screens/Checkout";

// 📍 ADDRESSES
import Addresses from "../screens/Addresses";
import EditAddress from "../screens/EditAddress";
import AddAddress from "../screens/AddAddress";

// 🆘 SUPPORT
import Support from "../screens/Support";
import PrivacyPolicyScreen from "../screens/PrivacyPolicyScreen";
import TermsScreen from "../screens/TermsScreen";
import SettingsScreen from "../screens/Settings";
import CategoryProducts from "../screens/CategoryProducts";

export type UserHomeStackParamList = {
  UserDashboard: undefined;
  Search: undefined;
  ProductDetail: { product: any };
  CategoryProducts: { categoryId: string };
  MostReviewedItems: undefined;
  Favorites: undefined;
  TrackList: undefined;
  OrderTracking: { orderId: string };
  Checkout: undefined;
  Settings: undefined;

  // 📍 ADDRESSES
  Addresses: undefined;
  EditAddress: { address: any }; // ✅ FIXED
  AddAddress: undefined; // ✅ ADDED
  Notifications: undefined;

  // 🆘 SUPPORT
  CustomerSupport: undefined;
  PrivacyPolicy: undefined;
  Terms: undefined;
};

const Stack = createNativeStackNavigator<UserHomeStackParamList>();

export default function UserHomeStack() {
  return (
    <Stack.Navigator
      initialRouteName="UserDashboard"
      screenOptions={{ headerShown: false }}
    >
      {/* 🏠 HOME */}
      <Stack.Screen name="UserDashboard" component={UserDashboard} />

      {/* 🔍 SEARCH / PRODUCTS */}
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="ProductDetail" component={ProductDetail} />
      <Stack.Screen name="MostReviewedItems" component={MostReviewedItems} />
      <Stack.Screen name="Favorites" component={Favorites} />

      {/* 📦 ORDERS */}
      <Stack.Screen name="TrackList" component={TrackList} />
      <Stack.Screen name="OrderTracking" component={OrderTracking} />
      <Stack.Screen name="Notifications" component={NotificationsUser} />

      {/* 🛒 CHECKOUT */}
      <Stack.Screen name="Checkout" component={Checkout} />

      {/* 📍 ADDRESSES */}
      <Stack.Screen name="Addresses" component={Addresses} />
      <Stack.Screen name="EditAddress" component={EditAddress} />
      <Stack.Screen name="AddAddress" component={AddAddress} />

      {/* 🆘 SUPPORT */}
      <Stack.Screen name="CustomerSupport" component={Support} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="Terms" component={TermsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="CategoryProducts" component={CategoryProducts} />
    </Stack.Navigator>
  );
}
