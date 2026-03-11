import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import DeliveryHome from "../screens/DeliveryHome";
import NotificationsDelivery from "../screens/NotificationsDelivery";
import FoodDeliveryNotifications from "../screens/FoodDeliveryNotifications";
import DeliveryOrderManagement from "../screens/DeliveryOrderManagement";
import DeliveryProfile from "../screens/DeliveryProfile";

const Stack = createNativeStackNavigator();

export default function DeliveryStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DeliveryHome" component={DeliveryHome} />

      {/* Grocery delivery notifications */}
      <Stack.Screen
        name="NotificationsDelivery"
        component={NotificationsDelivery}
      />

      {/* ✅ Food delivery notifications */}
      <Stack.Screen
        name="FoodDeliveryNotifications"
        component={FoodDeliveryNotifications}
      />

      <Stack.Screen
        name="DeliveryOrderManagement"
        component={DeliveryOrderManagement}
      />

      <Stack.Screen name="DeliveryProfile" component={DeliveryProfile} />
    </Stack.Navigator>
  );
}
