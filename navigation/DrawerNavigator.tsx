import React from "react";
import { createDrawerNavigator } from "@react-navigation/drawer";

import UserBottomTabs from "./UserBottomTabs";
import ProfileScreen from "../screens/Profile";
import OrdersScreen from "../screens/Orders";
import Addresses from "../screens/Addresses";
import EditAddress from "../screens/EditAddress";
import AddAddress from "../screens/AddAddress";
import Settings from "../screens/Settings";
import CustomDrawerContent from "./CustomDrawerContent";

const Drawer = createDrawerNavigator();

export default function DrawerNavigator() {
  return (
    <Drawer.Navigator
      initialRouteName="HomeTabs"
      screenOptions={{ headerShown: false }}
      drawerContent={(props) => <CustomDrawerContent {...props} />}
    >
      {/* MAIN SCREENS */}
      <Drawer.Screen name="HomeTabs" component={UserBottomTabs} />
      <Drawer.Screen name="Profile" component={ProfileScreen} />
      <Drawer.Screen name="Orders" component={OrdersScreen} />
      <Drawer.Screen name="Settings" component={Settings} /> 

      {/* HIDDEN SCREENS */}
      <Drawer.Screen
        name="Addresses"
        component={Addresses}
        options={{ drawerItemStyle: { display: "none" } }}
      />
      <Drawer.Screen
        name="EditAddress"
        component={EditAddress}
        options={{ drawerItemStyle: { display: "none" } }}
      />
      <Drawer.Screen
        name="AddAddress"
        component={AddAddress}
        options={{ drawerItemStyle: { display: "none" } }}
      />
    </Drawer.Navigator>
  );
}
