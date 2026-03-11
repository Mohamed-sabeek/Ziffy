import { useFoodCart } from '../contexts/FoodCartContext';
import { useGroceryCart } from '../contexts/GroceryCartContext';

export function useCartTotals() {
  const foodCart = useFoodCart();
  const groceryCart = useGroceryCart();

  return {
    food: {
      items: foodCart.items,
      totalAmount: foodCart.totalAmount,
      totalItems: foodCart.totalItems,
    },
    grocery: {
      items: groceryCart.items,
      totalAmount: groceryCart.totalAmount,
      totalItems: groceryCart.totalItems,
    },
  };
}
