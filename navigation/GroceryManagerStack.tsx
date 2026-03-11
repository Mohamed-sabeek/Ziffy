import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

// Manager screens
import ManagerDashboard from "../screens/ManagerDashboard";
import ManageProducts from "../screens/ManageProducts";
import ManageBanners from "../screens/ManageBanners";
import OrderManagement from "../screens/OrderManagement";
import CancelledOrders from "../screens/CancelledOrders";
import DeliveryBoyList from "../screens/DeliveryBoyList";
import StoreAnnouncements from "../screens/StoreAnnouncements";
import ManagerProfile from "../screens/ManagerProfile";
import NotificationsManager from "../screens/NotificationsManager";
import ManagerAnalytics from "../screens/ManagerAnalytics";
import DeliveryOtpScreen from "../screens/DeliveryOtpScreen";

const Stack = createNativeStackNavigator();

export default function GroceryManagerStack() {
  return (
    <Stack.Navigator
      initialRouteName="ManagerDashboard"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="ManagerDashboard" component={ManagerDashboard} />
      <Stack.Screen name="ManageProducts" component={ManageProducts} />
      <Stack.Screen name="ManageBanners" component={ManageBanners} />
      <Stack.Screen name="OrderManagement" component={OrderManagement} />
      <Stack.Screen name="CancelledOrders" component={CancelledOrders} />
      <Stack.Screen name="DeliveryBoyList" component={DeliveryBoyList} />
      <Stack.Screen name="StoreAnnouncements" component={StoreAnnouncements} />
      <Stack.Screen name="ManagerProfile" component={ManagerProfile} />
      <Stack.Screen name="ManagerAnalytics" component={ManagerAnalytics} />

      <Stack.Screen
        name="NotificationsManager"
        component={NotificationsManager}
      />
      <Stack.Screen name="DeliveryOtp" component={DeliveryOtpScreen} />
    </Stack.Navigator>
  );
}
