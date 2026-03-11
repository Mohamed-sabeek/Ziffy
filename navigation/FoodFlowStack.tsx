import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import FoodHome from '../screens/FoodHome';
import FoodCategoryProducts from '../screens/FoodCategoryProducts';
import Cart from '../screens/Cart';
import Checkout from '../screens/Checkout';

const Stack = createNativeStackNavigator();

export default function FoodFlowStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="FoodHome" component={FoodHome} />
      <Stack.Screen
        name="FoodCategoryProducts"
        component={FoodCategoryProducts}
      />
      <Stack.Screen name="Cart" component={Cart} />
      <Stack.Screen name="Checkout" component={Checkout} />
    </Stack.Navigator>
  );
}
