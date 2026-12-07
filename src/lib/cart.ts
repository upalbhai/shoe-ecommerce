import { useEffect, useState } from 'react';

export interface CartItem {
  key: string;
  productSlug: string;
  productName: string;
  pricePaise: number;
  compareAtPricePaise?: number | null;
  category?: string;
  size: string;
  colorName: string;
  colorHex: string;
  designCode: string;
  quantity: number;
}

const STORAGE_KEY = 'kix_cart_v1';
const COUPON_KEY = 'vectr_coupon_v1';
const CHANGE_EVENT = 'vectr:cart-change';
const DRAWER_EVENT = 'vectr:cart-drawer-open';

export function readCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCart(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function readSavedCouponCode(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(COUPON_KEY) ?? '';
}

export function writeSavedCouponCode(code: string): void {
  if (typeof window === 'undefined') return;
  const clean = code.trim().toUpperCase();
  if (clean) localStorage.setItem(COUPON_KEY, clean);
  else localStorage.removeItem(COUPON_KEY);
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function addToCart(item: Omit<CartItem, 'key' | 'quantity'>): void {
  const items = readCart();
  const key = `${item.productSlug}::${item.size}::${item.designCode}`;
  const existing = items.find((i) => i.key === key);
  if (existing) {
    existing.quantity += 1;
  } else {
    items.push({ ...item, key, quantity: 1 });
  }
  writeCart(items);
  openCartDrawer();
}

export function updateCartQuantity(key: string, delta: number): void {
  const items = readCart()
    .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
    .filter((i) => i.quantity > 0);
  writeCart(items);
}

export function removeFromCart(key: string): void {
  writeCart(readCart().filter((i) => i.key !== key));
}

export function clearCart(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(COUPON_KEY);
  }
  writeCart([]);
}

export function openCartDrawer(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DRAWER_EVENT));
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [couponCode, setCouponCode] = useState('');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => {
      setItems(readCart());
      setCouponCode(readSavedCouponCode());
    };
    sync();
    setHydrated(true);
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalPaise = items.reduce((sum, i) => sum + i.pricePaise * i.quantity, 0);

  return { items, count, subtotalPaise, couponCode, hydrated };
}
