import { useContext } from 'react';
import { CartContext } from './cartContext';
import type { CartContextValue } from './cartContext';

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
