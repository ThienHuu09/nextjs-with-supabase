"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartItem, Print3dCartConfig } from "@/lib/types";

export interface ActivePaymentInfo {
  paymentCode: string;
  publicToken?: string;
  totalVnd: number;
  qrUrl: string;
  bank: string;
  acc: string;
  holder: string;
  store?: string;
}

interface AddToCartInput {
  serviceId: string;
  serviceName: string;
  basePriceVnd: number;
  addonIds: string[];
  addonNames: string[];
  addonsTotalVnd: number;
  isRush: boolean;
  rushMultiplier: number;
  quantity?: number;
  print3d?: Print3dCartConfig;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  totalVnd: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (input: AddToCartInput) => void;
  updateQuantity: (cartItemId: string, delta: number) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
  activePayment: ActivePaymentInfo | null;
  setActivePayment: (payment: ActivePaymentInfo | null) => void;
  shippingAddress: string;
  setShippingAddress: (address: string) => void;
}

const STORAGE_KEY = "studio_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function computeCartItemUnitPrice(item: {
  basePriceVnd: number;
  addonsTotalVnd: number;
  isRush: boolean;
  rushMultiplier: number;
}): number {
  const multiplier = item.isRush ? Number(item.rushMultiplier || 2) : 1;
  return Math.round((item.basePriceVnd + item.addonsTotalVnd) * multiplier);
}

function makeCartItemId(
  serviceId: string,
  addonIds: string[],
  isRush: boolean,
  print3d?: Print3dCartConfig,
): string {
  if (print3d) {
    return `print3d::${print3d.fileName}::${print3d.materialId}::${print3d.color}::${print3d.infill}::${print3d.layerHeight}::${print3d.weightGrams}`;
  }
  const sortedAddons = [...addonIds].sort().join(",");
  return `${serviceId}::${sortedAddons}::${isRush ? "rush" : "std"}`;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activePayment, setActivePayment] = useState<ActivePaymentInfo | null>(
    null,
  );
  const [shippingAddress, setShippingAddress] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed as CartItem[]);
        }
      }
    } catch {
      // Ignore invalid localStorage state
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((input: AddToCartInput) => {
    const addQty = Math.max(1, Math.min(20, input.quantity ?? 1));
    const cartItemId = makeCartItemId(
      input.serviceId,
      input.addonIds,
      input.isRush,
      input.print3d,
    );
    setItems((prev) => {
      const existing = prev.find((i) => i.cartItemId === cartItemId);
      if (existing) {
        return prev.map((i) =>
          i.cartItemId === cartItemId
            ? { ...i, quantity: Math.min(20, i.quantity + addQty) }
            : i,
        );
      }
      return [
        ...prev,
        {
          cartItemId,
          serviceId: input.serviceId,
          serviceName: input.serviceName,
          basePriceVnd: input.basePriceVnd,
          addonIds: input.addonIds,
          addonNames: input.addonNames,
          addonsTotalVnd: input.addonsTotalVnd,
          isRush: input.isRush,
          rushMultiplier: input.rushMultiplier,
          quantity: addQty,
          print3d: input.print3d,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((cartItemId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: Math.min(20, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const removeItem = useCallback((cartItemId: string) => {
    setItems((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const totalVnd = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + computeCartItemUnitPrice(item) * item.quantity,
        0,
      ),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      totalVnd,
      isOpen,
      openCart,
      closeCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      activePayment,
      setActivePayment,
      shippingAddress,
      setShippingAddress,
    }),
    [
      items,
      itemCount,
      totalVnd,
      isOpen,
      openCart,
      closeCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      activePayment,
      shippingAddress,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
