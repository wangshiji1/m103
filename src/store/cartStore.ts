import { create } from 'zustand';
import type { CartItem, Product, Member, Coupon } from '../../shared/types';

interface CartState {
  items: CartItem[];
  member: Member | null;
  selectedCoupon: Coupon | null;
  addItem: (product: Product, quantity?: number, weight?: number) => void;
  updateItemQuantity: (productId: number, quantity: number) => void;
  updateItemWeight: (productId: number, weight: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
  setMember: (member: Member | null) => void;
  setSelectedCoupon: (coupon: Coupon | null) => void;
  getTotalAmount: () => number;
  getDiscountAmount: () => number;
  getPayAmount: () => number;
}

const calculateSubtotal = (price: number, quantity: number, weight?: number): number => {
  if (weight !== undefined && weight > 0) {
    return Number((price * weight).toFixed(2));
  }
  return Number((price * quantity).toFixed(2));
};

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  member: null,
  selectedCoupon: null,

  addItem: (product: Product, quantity: number = 1, weight?: number) => {
    set((state) => {
      const existingIndex = state.items.findIndex((item) => item.productId === product.id);

      if (existingIndex >= 0) {
        const updatedItems = [...state.items];
        const existingItem = updatedItems[existingIndex];

        if (product.isWeighed && weight !== undefined) {
          existingItem.weight = weight;
          existingItem.subtotal = calculateSubtotal(product.price, existingItem.quantity, weight);
        } else {
          existingItem.quantity += quantity;
          existingItem.subtotal = calculateSubtotal(
            product.price,
            existingItem.quantity,
            existingItem.weight
          );
        }

        return { items: updatedItems };
      }

      const newItem: CartItem = {
        productId: product.id,
        productName: product.name,
        price: product.price,
        quantity: product.isWeighed ? 1 : quantity,
        weight: product.isWeighed ? weight : undefined,
        subtotal: calculateSubtotal(product.price, quantity, weight),
        isWeighed: product.isWeighed,
      };

      return { items: [...state.items, newItem] };
    });
  },

  updateItemQuantity: (productId: number, quantity: number) => {
    if (quantity <= 0) {
      get().removeItem(productId);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.productId === productId
          ? {
              ...item,
              quantity,
              subtotal: calculateSubtotal(item.price, quantity, item.weight),
            }
          : item
      ),
    }));
  },

  updateItemWeight: (productId: number, weight: number) => {
    if (weight <= 0) {
      get().removeItem(productId);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.productId === productId
          ? {
              ...item,
              weight,
              subtotal: calculateSubtotal(item.price, item.quantity, weight),
            }
          : item
      ),
    }));
  },

  removeItem: (productId: number) => {
    set((state) => ({
      items: state.items.filter((item) => item.productId !== productId),
    }));
  },

  clearCart: () => {
    set({
      items: [],
      member: null,
      selectedCoupon: null,
    });
  },

  setMember: (member: Member | null) => {
    set({ member });
  },

  setSelectedCoupon: (coupon: Coupon | null) => {
    set({ selectedCoupon: coupon });
  },

  getTotalAmount: () => {
    const { items } = get();
    return items.reduce((total, item) => total + item.subtotal, 0);
  },

  getDiscountAmount: () => {
    const { selectedCoupon, getTotalAmount, member } = get();
    const totalAmount = getTotalAmount();
    let discount = 0;

    if (selectedCoupon && totalAmount >= selectedCoupon.minAmount) {
      if (selectedCoupon.type === 'fixed') {
        discount = selectedCoupon.value;
      } else if (selectedCoupon.type === 'discount') {
        discount = Number((totalAmount * (1 - selectedCoupon.value / 100)).toFixed(2));
      }
    }

    if (member) {
      const levelDiscount = member.level * 0.01;
      discount += Number((totalAmount * levelDiscount).toFixed(2));
    }

    return Math.min(discount, totalAmount);
  },

  getPayAmount: () => {
    const { getTotalAmount, getDiscountAmount } = get();
    const totalAmount = getTotalAmount();
    const discountAmount = getDiscountAmount();
    return Number(Math.max(0, totalAmount - discountAmount).toFixed(2));
  },
}));
