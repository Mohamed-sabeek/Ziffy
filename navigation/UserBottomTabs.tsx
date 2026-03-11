import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import UserHomeStack from "./UserHomeStack";
import Categories from "../screens/Categories";
import Cart from "../screens/Cart";
import FoodFlowStack from "./FoodFlowStack";

const Tab = createBottomTabNavigator();

export default function UserBottomTabs() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: "#FF7A00",
        tabBarInactiveTintColor: "#9CA3AF",
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: 6 + insets.bottom,
        },
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          switch (route.name) {
            case "Home":
              iconName = "home-outline";
              break;
            case "Categories":
              iconName = "grid-outline";
              break;
            case "Food":
              iconName = "restaurant-outline";
              break;
            case "Cart":
              iconName = "cart-outline";
              break;
            default:
              iconName = "ellipse-outline";
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={UserHomeStack} />
      <Tab.Screen name="Categories" component={Categories} />
      <Tab.Screen name="Food" component={FoodFlowStack} />
      <Tab.Screen name="Cart" component={Cart} />
    </Tab.Navigator>
  );
}
