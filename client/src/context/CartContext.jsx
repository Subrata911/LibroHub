import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/http.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], summary: { subtotal: 0, discountTotal: 0, taxTotal: 0, shippingFee: 0, grandTotal: 0, itemCount: 0 } });
  const [wishlistCount, setWishlistCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart({ items: [], summary: { subtotal: 0, discountTotal: 0, taxTotal: 0, shippingFee: 0, grandTotal: 0, itemCount: 0 } });
      setWishlistCount(0);
      return;
    }
    setLoading(true);
    try {
      const [cartData, wishData] = await Promise.all([
        apiRequest('/cart'),
        apiRequest('/wishlist').catch(() => ({ items: [] })),
      ]);
      setCart(cartData);
      setWishlistCount(wishData.items?.length || 0);
    } catch {
      // Keep previous safe state if unauthenticated
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (editionId, quantity = 1) => {
    const data = await apiRequest('/cart/items', {
      method: 'POST',
      body: { editionId, quantity },
    });
    setCart(data);
    return data;
  };

  const updateItemQuantity = async (itemId, quantity) => {
    const data = await apiRequest(`/cart/items/${itemId}`, {
      method: 'PATCH',
      body: { quantity },
    });
    setCart(data);
    return data;
  };

  const removeItem = async (itemId) => {
    const data = await apiRequest(`/cart/items/${itemId}`, {
      method: 'DELETE',
    });
    setCart(data);
    return data;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        wishlistCount,
        loading,
        refreshCart,
        addToCart,
        updateItemQuantity,
        removeItem,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
