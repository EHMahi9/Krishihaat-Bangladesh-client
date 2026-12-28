"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Minus, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { authClient, syncJwtFromSession, type AppUser } from "@/lib/auth-client";
import { BD_DISTRICTS } from "@/lib/districts";
import { isExternalPhoto } from "@/lib/photos";

export interface CartItem {
  batchId: string;
  quantityKg: number;
  title: string;
  cropName: string;
  category: string;
  image: string;
  farmName: string;
  district: string;
  harvestDate: string;
  pricePerKg: number;
  deliveryCharge: number;
  minOrderKg: number;
  availableKg: number;
  itemSubtotal: number;
  available: boolean;
  reason?: string;
}

interface CartState {
  items: CartItem[];
  subtotal: number;
  deliveryTotal: number;
  totalAmount: number;
  count: number;
}

const EMPTY_CART: CartState = { items: [], subtotal: 0, deliveryTotal: 0, totalAmount: 0, count: 0 };

interface CartContextValue {
  cart: CartState;
  loading: boolean;
  isBuyer: boolean;
  open: boolean;
  setOpen: (v: boolean) => void;
  refresh: () => Promise<void>;
  addItem: (batchId: string, quantityKg: number) => Promise<boolean>;
  removeItem: (batchId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [dbRole, setDbRole] = useState<string | null>(null);
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  // Checkout state
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Dhaka");
  const [address, setAddress] = useState("");
  const [paymentMethods, setPaymentMethods] = useState({ sslcommerz: false, stripe: false });
  const [methodsLoaded, setMethodsLoaded] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"sslcommerz" | "stripe">("stripe");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const role = dbRole || (session?.user as unknown as AppUser)?.role || "user";
  const isBuyer = Boolean(session?.user) && role === "user";

  const refresh = useCallback(async () => {
    if (!session?.user) {
      setCart(EMPTY_CART);
      return;
    }
    setLoading(true);
    try {
      const { user } = await syncJwtFromSession();
      if (user?.role) setDbRole(user.role);
      if (user?.role !== "user") {
        setCart(EMPTY_CART);
        return;
      }
      const data = await apiFetch<{ success: boolean } & CartState>("/api/cart", { auth: true });
      setCart({
        items: data.items || [],
        subtotal: data.subtotal || 0,
        deliveryTotal: data.deliveryTotal || 0,
        totalAmount: data.totalAmount || 0,
        count: data.count || 0,
      });
    } catch {
      // ignore background sync failures when logged out / offline
    } finally {
      setLoading(false);
    }
  }, [session?.user]);

  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    syncJwtFromSession()
      .then(async ({ user }) => {
        if (!active) return;
        if (user?.role) setDbRole(user.role);
        if (user?.role !== "user") {
          setCart(EMPTY_CART);
          return;
        }
        const data = await apiFetch<{ success: boolean } & CartState>("/api/cart", { auth: true });
        if (!active) return;
        setCart({
          items: data.items || [],
          subtotal: data.subtotal || 0,
          deliveryTotal: data.deliveryTotal || 0,
          totalAmount: data.totalAmount || 0,
          count: data.count || 0,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session?.user]);

  useEffect(() => {
    if (!open || methodsLoaded) return;
    apiFetch<{ success: boolean; sslcommerz: boolean; stripe: boolean }>("/api/payments/methods")
      .then((res) => {
        const next = { sslcommerz: Boolean(res.sslcommerz), stripe: Boolean(res.stripe) };
        setPaymentMethods(next);
        if (next.sslcommerz) setPaymentMethod("sslcommerz");
        else if (next.stripe) setPaymentMethod("stripe");
      })
      .catch(() => {})
      .finally(() => setMethodsLoaded(true));
  }, [open, methodsLoaded]);

  const addItem = useCallback(
    async (batchId: string, quantityKg: number) => {
      if (!session?.user) {
        toast.info("Please log in as a buyer to add items to your cart.");
        router.push(`/login?redirect=/batches/${batchId}`);
        return false;
      }
      if (!isBuyer) {
        toast.error("Only buyer accounts can use the cart.");
        return false;
      }
      try {
        const data = await apiFetch<{ success: boolean } & CartState>("/api/cart/items", {
          method: "PUT",
          auth: true,
          body: JSON.stringify({ batchId, quantityKg }),
        });
        setCart({
          items: data.items || [],
          subtotal: data.subtotal || 0,
          deliveryTotal: data.deliveryTotal || 0,
          totalAmount: data.totalAmount || 0,
          count: data.count || 0,
        });
        toast.success("Added to cart.");
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not update cart.");
        return false;
      }
    },
    [session?.user, isBuyer, router],
  );

  const removeItem = useCallback(async (batchId: string) => {
    try {
      const data = await apiFetch<{ success: boolean } & CartState>(`/api/cart/items/${batchId}`, {
        method: "DELETE",
        auth: true,
      });
      setCart({
        items: data.items || [],
        subtotal: data.subtotal || 0,
        deliveryTotal: data.deliveryTotal || 0,
        totalAmount: data.totalAmount || 0,
        count: data.count || 0,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove item.");
    }
  }, []);

  const clearCart = useCallback(async () => {
    try {
      await apiFetch("/api/cart", { method: "DELETE", auth: true });
      setCart(EMPTY_CART);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not clear cart.");
    }
  }, []);

  const hasUnavailable = cart.items.some((item) => !item.available);
  const discountAmount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, cart.subtotal) : 0;
  const finalTotal = Math.max(1, Number((cart.totalAmount - discountAmount).toFixed(2)));

  async function handleApplyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setApplyingCoupon(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        coupon: { code: string };
        discountAmount: number;
      }>("/api/coupons/validate", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ code, subtotal: cart.subtotal, deliveryTotal: cart.deliveryTotal }),
      });
      setAppliedCoupon({ code: res.coupon.code, discountAmount: res.discountAmount });
      toast.success(`Promo ${res.coupon.code} applied (-৳${res.discountAmount})`);
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(err instanceof Error ? err.message : "Invalid promo code.");
    } finally {
      setApplyingCoupon(false);
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!cart.items.length || hasUnavailable) {
      toast.error("Please remove unavailable items before checking out.");
      return;
    }
    if (!phone.trim() || !address.trim() || !district.trim()) {
      toast.error("Please fill in your phone number, district, and delivery address.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ success: boolean; gatewayUrl: string }>("/api/cart/checkout", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          buyerPhone: phone.trim(),
          deliveryDistrict: district,
          deliveryAddress: address.trim(),
          paymentMethod,
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
        }),
      });
      if (res.success && res.gatewayUrl) {
        toast.success("Redirecting to payment gateway...");
        window.location.href = res.gatewayUrl;
      } else {
        throw new Error("Payment initialization failed.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Checkout failed. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <CartContext.Provider
      value={{ cart, loading, isBuyer, open, setOpen, refresh, addItem, removeItem, clearCart }}
    >
      {children}

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-label="Harvest Cart"
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Harvest Cart ({cart.count})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close cart"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {loading && cart.items.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">Loading cart...</p>
              ) : cart.items.length === 0 ? (
                <div className="py-12 text-center">
                  <ShoppingCart className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                  <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Your cart is empty
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Add harvest batches to check out together in one payment.
                  </p>
                  <Link
                    href="/batches"
                    onClick={() => setOpen(false)}
                    className="mt-5 inline-block rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    Browse Harvests
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.items.map((item) => (
                    <div
                      key={item.batchId}
                      className={`rounded-xl border p-3 ${
                        item.available
                          ? "border-slate-200 bg-stone-50/70 dark:border-slate-700 dark:bg-slate-800/70"
                          : "border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30"
                      }`}
                    >
                      <div className="flex gap-3">
                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-emerald-50 dark:bg-slate-800">
                          <Image
                            fill
                            sizes="64px"
                            unoptimized={isExternalPhoto(item.image)}
                            src={item.image || "/crops/himsagar-mango.jpg"}
                            alt={item.title}
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/batches/${item.batchId}`}
                              onClick={() => setOpen(false)}
                              className="line-clamp-1 text-xs font-bold text-slate-900 hover:text-emerald-700 dark:text-white dark:hover:text-emerald-400"
                            >
                              {item.title}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeItem(item.batchId)}
                              aria-label={`Remove ${item.title}`}
                              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.farmName} · ৳{item.pricePerKg}/kg · +৳{item.deliveryCharge} delivery
                          </p>
                          {!item.available && item.reason && (
                            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              {item.reason}
                            </p>
                          )}
                          <div className="mt-2 flex items-center justify-between">
                            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900">
                              <button
                                type="button"
                                disabled={item.quantityKg <= item.minOrderKg}
                                onClick={() => addItem(item.batchId, item.quantityKg - 1)}
                                className="p-1 text-slate-600 disabled:opacity-30 dark:text-slate-300"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="px-2 text-xs font-bold text-slate-900 dark:text-white">
                                {item.quantityKg} kg
                              </span>
                              <button
                                type="button"
                                disabled={item.quantityKg >= item.availableKg}
                                onClick={() => addItem(item.batchId, item.quantityKg + 1)}
                                className="p-1 text-slate-600 disabled:opacity-30 dark:text-slate-300"
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-400">
                              ৳{item.itemSubtotal}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  <form onSubmit={handleCheckout} className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Delivery &amp; Payment
                    </h3>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Phone number (e.g. 01700000000)"
                      className="w-full rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                    />
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                    >
                      {BD_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <textarea
                      required
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House/Street, Area, Thana..."
                      className="w-full rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                    />

                    <div className="grid gap-2">
                      {[
                        {
                          id: "sslcommerz" as const,
                          label: "SSLCommerz (bKash, Nagad, Cards)",
                          active: paymentMethods.sslcommerz,
                          badge: !methodsLoaded ? "Checking..." : paymentMethods.sslcommerz ? "Active" : "Offline",
                        },
                        {
                          id: "stripe" as const,
                          label: "Stripe Checkout (Cards — BDT)",
                          active: paymentMethods.stripe,
                          badge: !methodsLoaded ? "Checking..." : paymentMethods.stripe ? "Active" : "Unset",
                        },
                      ].map((gw) => (
                        <button
                          key={gw.id}
                          type="button"
                          onClick={() => setPaymentMethod(gw.id)}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${
                            paymentMethod === gw.id
                              ? "border-emerald-600 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-white"
                              : "border-slate-200 bg-stone-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          <span className="font-semibold">{gw.label}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              gw.active
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                            }`}
                          >
                            {gw.badge}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Promo code"
                        className="flex-1 rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs uppercase text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                      />
                      {appliedCoupon ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponInput("");
                          }}
                          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={applyingCoupon || !couponInput.trim()}
                          onClick={handleApplyCoupon}
                          className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                        >
                          {applyingCoupon ? "..." : "Apply"}
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5 rounded-xl bg-emerald-50/70 p-3 text-xs dark:bg-emerald-950/40">
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Subtotal</span>
                        <span>৳{cart.subtotal}</span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Delivery ({cart.items.length} batches)</span>
                        <span>৳{cart.deliveryTotal}</span>
                      </div>
                      {appliedCoupon && (
                        <div className="flex justify-between font-semibold text-emerald-700 dark:text-emerald-400">
                          <span>Promo ({appliedCoupon.code})</span>
                          <span>-৳{discountAmount}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-emerald-950/10 pt-1.5 text-sm font-extrabold text-emerald-900 dark:border-emerald-900 dark:text-emerald-300">
                        <span>Total</span>
                        <span>৳{appliedCoupon ? finalTotal : cart.totalAmount}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || hasUnavailable}
                      className="w-full rounded-xl bg-emerald-700 py-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting ? "Processing..." : `Checkout All (৳${appliedCoupon ? finalTotal : cart.totalAmount})`}
                    </button>
                    <button
                      type="button"
                      onClick={clearCart}
                      className="w-full py-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400"
                    >
                      Clear cart
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

export function CartButton() {
  const { cart, isBuyer, setOpen } = useCart();
  if (!isBuyer) return null;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={`Open cart, ${cart.count} items`}
      className="relative rounded-xl border border-slate-200 bg-slate-100/80 p-2 text-slate-700 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
    >
      <ShoppingCart className="h-4 w-4" />
      {cart.count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-bold text-white">
          {cart.count}
        </span>
      )}
    </button>
  );
}
