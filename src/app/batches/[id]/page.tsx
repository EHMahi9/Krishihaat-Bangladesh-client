"use client";

import Image from "next/image";
import { isExternalPhoto } from "@/lib/photos";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  MapPin,
  Sprout,
  Store,
  ShieldCheck,
  Truck,
  ArrowLeft,
  AlertCircle,
  Package,
  Sparkles,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, type Batch, type BatchReview } from "@/lib/api";
import { authClient, syncJwtFromSession, type AppUser } from "@/lib/auth-client";
import { BD_DISTRICTS } from "@/lib/districts";
import { SaveHarvest, useStock } from "@/components/HarvestTools";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";
import { useCart } from "@/components/CartDrawer";
import { ShoppingCart } from "lucide-react";

export default function BatchDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { lang, t } = useLanguage();
  const { addItem, setOpen: openCart } = useCart();
  const id = params?.id as string;

  const { data: session, isPending: sessionPending } = authClient.useSession();

  const [initialBatch, setBatch] = useState<Batch | null>(null);
  const stock = useStock(initialBatch?._id || "");
  const batch = initialBatch && { ...initialBatch, ...stock?.rows[0] };
  const [reviews, setReviews] = useState<BatchReview[]>([]);
  const [aiTips, setAiTips] = useState<string | null>(null);
  const [loadingTips, setLoadingTips] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFoundState, setNotFoundState] = useState(false);
  const [dbRole, setDbRole] = useState<string | null>(null);

  // Order form state
  const [quantityKg, setQuantityKg] = useState<number>(1);
  const [deliveryDistrict, setDeliveryDistrict] = useState<string>("Dhaka");
  const [deliveryAddress, setDeliveryAddress] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [paymentMethods, setPaymentMethods] = useState<{ sslcommerz: boolean; stripe: boolean }>({
    sslcommerz: false,
    stripe: false,
  });
  const [methodsLoaded, setMethodsLoaded] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"sslcommerz" | "stripe">("stripe");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ success: boolean; sslcommerz: boolean; stripe: boolean }>("/api/payments/methods")
      .then((res) => {
        const next = { sslcommerz: Boolean(res.sslcommerz), stripe: Boolean(res.stripe) };
        setPaymentMethods(next);
        if (next.sslcommerz) {
          setPaymentMethod("sslcommerz");
        } else if (next.stripe) {
          setPaymentMethod("stripe");
        }
      })
      .catch(() => {})
      .finally(() => setMethodsLoaded(true));
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    apiFetch<{ success: boolean; batch: Batch; reviews?: BatchReview[] }>(`/api/batches/${id}`)
      .then((res) => {
        if (!active) return;
        if (!res.batch) {
          setNotFoundState(true);
        } else {
          setBatch(res.batch);
          setReviews(res.reviews || []);
          setQuantityKg(res.batch.minOrderKg || 1);
        }
      })
      .catch(() => {
        if (active) setNotFoundState(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  // Sync JWT when session is available
  useEffect(() => {
    if (session) {
      syncJwtFromSession()
        .then(({ user }) => {
          if (user?.role) setDbRole(user.role);
        })
        .catch(() => {});
    }
  }, [session]);

  if (loading || sessionPending) {
    return (
      <div className="flex min-h-screen flex-col bg-stone-50 dark:bg-slate-950">
        <Navbar />
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-700 border-t-transparent" />
        </div>
        <Footer />
      </div>
    );
  }

  if (notFoundState || !batch) {
    return (
      <div className="flex min-h-screen flex-col bg-stone-50 dark:bg-slate-950">
        <Navbar />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center max-w-md w-full shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">{t.batchNotFound}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {t.batchNotFoundSub}
            </p>
            <Link
              href="/batches"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.backToBatches}
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Pre-order validations & rules
  const role = dbRole || (session?.user as unknown as AppUser)?.role || "user";
  const userLoggedIn = !!session?.user;

  const harvestPassed = new Date(batch.harvestDate) <= new Date();
  const soldOut = batch.availableKg < batch.minOrderKg;
  const stockLabel = batch.availableKg === 0 ? t.soldOut : t.belowMinOrder;
  const batchClosed = batch.status !== "open" || (!!stock && !stock.stale && !stock.rows.length);

  const isSoldOutOrClosed = soldOut || batchClosed || harvestPassed;

  const harvestLabel = new Date(batch.harvestDate).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const progressPercent = Math.min(
    100,
    Math.max(0, ((batch.totalKg - batch.availableKg) / (batch.totalKg || 1)) * 100)
  );

  const subtotal = quantityKg * batch.pricePerKg;
  const discountAmount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const totalPrice = Math.max(1, Number((subtotal + batch.deliveryCharge - discountAmount).toFixed(2)));

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    if (!userLoggedIn) {
      toast.info("Please log in to apply a promo code.");
      return;
    }
    setApplyingCoupon(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        coupon: { code: string };
        discountAmount: number;
      }>("/api/coupons/validate", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ code, subtotal, deliveryTotal: batch.deliveryCharge }),
      });
      setAppliedCoupon({ code: res.coupon.code, discountAmount: res.discountAmount });
      toast.success(`Promo ${res.coupon.code} applied (-৳${res.discountAmount})`);
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(err instanceof Error ? err.message : "Invalid promo code.");
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userLoggedIn) {
      router.push(`/login?redirect=/batches/${id}`);
      return;
    }

    if (role === "operator" || role === "admin") {
      toast.error("Only buyers can place orders.");
      return;
    }

    if (quantityKg < batch.minOrderKg || quantityKg > batch.availableKg) {
      toast.error(`Quantity must be between ${batch.minOrderKg} kg and ${batch.availableKg} kg.`);
      return;
    }

    if (!phone || !deliveryAddress || !deliveryDistrict) {
      toast.error("Please fill in all delivery details (Phone, Address, District).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ success: boolean; gatewayUrl: string }>("/api/orders", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          batchId: batch._id,
          quantityKg,
          deliveryDistrict,
          deliveryAddress,
          buyerPhone: phone,
          paymentMethod,
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
        }),
      });

      if (res.success && res.gatewayUrl) {
        toast.success("Order placed successfully! Redirecting to payment gateway...");
        window.location.href = res.gatewayUrl;
      } else {
        throw new Error("Failed to initialize payment gateway.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to place order. Please try again.");
      setSubmitting(false);
    }
  };

  const handleGetTips = async () => {
    if (!batch) return;
    if (!userLoggedIn) {
      toast.info("Please log in to get AI storage & recipe tips.");
      return;
    }
    setLoadingTips(true);
    try {
      const res = await apiFetch<{ success: boolean; reply: string }>("/api/ai/assist", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          message: `Give 2 short storage tips and 1 quick Bangladeshi recipe idea for fresh ${batch.cropName}.`,
          language: lang,
        }),
      });
      setAiTips(res.reply);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load tips right now.");
    } finally {
      setLoadingTips(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 dark:bg-slate-950">
      <Navbar />

      <main className="flex-1 py-10">
        <div className="mx-auto max-w-6xl px-4">
          <Link
            href="/batches"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-800 dark:text-slate-400 dark:hover:text-emerald-400"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.backToBatches}
          </Link>

          <div className="mt-6 grid gap-10 lg:grid-cols-3">
            {/* Left 2 columns: Batch Details */}
            <div className="lg:col-span-2 space-y-6">
              {/* Image & Title Card */}
              <div className="overflow-hidden rounded-2xl border border-emerald-950/10 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-emerald-50 dark:bg-slate-800">
                  <Image fill sizes="(max-width: 1024px) 100vw, 60vw" unoptimized={isExternalPhoto(batch.image)}
                    src={batch.image || "/crops/himsagar-mango.jpg"}
                    alt={batch.title}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm dark:bg-slate-900/90 dark:text-emerald-300">
                    {batch.category}
                  </span>
                  <span
                    className={`absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm ${
                      soldOut ? "bg-rose-600" : batch.status !== "open" ? "bg-amber-600" : "bg-emerald-700"
                    }`}
                  >
                    {soldOut ? stockLabel : batch.status !== "open" ? `Status: ${batch.status}` : `${batch.availableKg} ${t.availableSuffix}`}
                  </span>
                </div>

                <div className="p-6 sm:p-8">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <Sprout className="h-4 w-4" />
                    <span>{batch.cropName}</span>
                  </div>

                  <h1 className="mt-2 text-2xl font-extrabold leading-tight text-slate-900 dark:text-white sm:text-3xl">
                    {batch.title}
                  </h1>

                  <p className="mt-4 text-sm leading-relaxed text-slate-600 whitespace-pre-line dark:text-slate-300">
                    {batch.description}
                  </p>

                  {/* Progress bar */}
                  <div className="mt-8 rounded-xl border border-slate-100 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>{t.preOrderedLabel}: {batch.totalKg - batch.availableKg} kg</span>
                      <span>{t.totalBatchLabel}: {batch.totalKg} kg</span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{t.minOrderLabel}: {batch.minOrderKg} kg</span>
                      <span className="font-bold text-emerald-800 dark:text-emerald-400">{batch.availableKg} {t.leftSuffix}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Specifications & Operator Summary */}
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.harvestDetails}</h3>
                  <div className="mt-4 space-y-3 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <span className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {t.districtLabel}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">{batch.district}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <span className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {t.harvestDateLabel}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">{harvestLabel}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <span className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-slate-400" />
                        {t.pricePerKgLabel}
                      </span>
                      <span className="font-semibold text-emerald-800 dark:text-emerald-400">৳{batch.pricePerKg}</span>
                    </div>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="flex items-center gap-2">
                        <Truck className="h-4 w-4 text-slate-400" />
                        {t.deliveryChargeLabel}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">৳{batch.deliveryCharge}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.operatorAndFarm}</h3>
                  <div className="mt-4 space-y-3 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <span className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-slate-400" />
                        {t.farmNameLabel}
                      </span>
                      <Link href={"/farms/" + batch._id} className="font-semibold text-emerald-700 underline dark:text-emerald-400">{batch.farmName} →</Link>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-slate-400" />
                        {t.operatorLabel}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">{batch.operatorName}</span>
                    </div>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {t.locationLabel}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">{batch.district}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Storage & Recipe Tips */}
              <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {t.aiTipsTitle}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.aiTipsSub} {batch.cropName}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGetTips}
                    disabled={loadingTips}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {loadingTips ? t.loadingBtn : aiTips ? t.refreshTips : t.getAiTips}
                  </button>
                </div>
                {aiTips && (
                  <p className="mt-4 whitespace-pre-line rounded-xl bg-stone-50 p-4 text-sm leading-relaxed text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {aiTips}
                  </p>
                )}
              </div>

              {/* Buyer Reviews */}
              <div className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.buyerReviewsTitle}</h3>
                  {(batch.reviewCount || 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {batch.averageRating} / 5 ({batch.reviewCount})
                    </span>
                  )}
                </div>
                {reviews.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    {t.noReviewsYet}
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {reviews.map((rev, idx) => (
                      <div key={idx} className="rounded-xl bg-stone-50 p-4 dark:bg-slate-800">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900 dark:text-white">{rev.buyerName}</span>
                          <span className="font-semibold text-amber-600 dark:text-amber-400">★ {rev.rating}/5</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{rev.review}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Pre-order Section / Form */}
            <div className="space-y-6">
              <div className="sticky top-20 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t.preorderHarvestTitle}</h3>
                  <SaveHarvest batch={batch} />
                </div>
                <p className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400" role="status">
                  {stock?.stale ? t.stockPaused : stock && !stock.rows.length ? t.harvestRemoved : `${batch.availableKg} ${t.leftSuffix} · ${t.updatesEvery20s}`}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {t.preorderSub}
                </p>

                {!userLoggedIn ? (
                  <div className="mt-6 space-y-4">
                    <div className="rounded-xl bg-amber-50 p-4 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      {t.loginToPreorderPrompt}
                    </div>
                    <Link
                      href={`/login?redirect=/batches/${id}`}
                      className="block w-full rounded-xl bg-emerald-700 py-3 text-center text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800"
                    >
                      {t.loginToPreorderBtn}
                    </Link>
                  </div>
                ) : role === "operator" || role === "admin" ? (
                  <div className="mt-6 space-y-4">
                    <div className="rounded-xl bg-rose-50 p-4 text-xs text-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
                      {t.onlyBuyersCanOrder}
                    </div>
                    <button
                      disabled
                      className="w-full rounded-xl bg-slate-100 py-3 text-center text-xs font-bold text-slate-400 cursor-not-allowed dark:bg-slate-800"
                    >
                      {t.preorderUnavailable}
                    </button>
                  </div>
                ) : isSoldOutOrClosed ? (
                  <div className="mt-6 space-y-4">
                    <div className="rounded-xl bg-rose-50 p-4 text-xs text-rose-800 font-semibold dark:bg-rose-950/50 dark:text-rose-300">
                      {soldOut
                        ? stockLabel
                        : harvestPassed
                        ? t.harvestDatePassed
                        : t.batchClosed}
                    </div>
                    <button
                      disabled
                      className="w-full rounded-xl bg-slate-100 py-3 text-center text-xs font-bold text-slate-400 cursor-not-allowed dark:bg-slate-800"
                    >
                      {t.cannotPlaceOrder}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleOrderSubmit} className="mt-6 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{t.buyerNameLabel}</label>
                      <input
                        type="text"
                        disabled
                        value={session?.user?.name || ""}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-stone-100 py-2.5 px-3 text-xs text-slate-600 cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{t.buyerEmailLabel}</label>
                      <input
                        type="email"
                        disabled
                        value={session?.user?.email || ""}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-stone-100 py-2.5 px-3 text-xs text-slate-600 cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{t.phoneLabel}</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={t.phonePlaceholder}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-stone-50/50 py-2.5 px-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{t.deliveryDistrictLabel}</label>
                      <select
                        value={deliveryDistrict}
                        onChange={(e) => setDeliveryDistrict(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-stone-50/50 py-2.5 px-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                      >
                        {BD_DISTRICTS.map((dist) => (
                          <option key={dist} value={dist}>
                            {dist}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{t.deliveryAddressLabel}</label>
                      <textarea
                        required
                        rows={2}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder={t.deliveryAddressPlaceholder}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-stone-50/50 py-2 px-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.quantityKgLabel} <span className="text-slate-400 font-normal">(Min: {batch.minOrderKg} kg, Max: {batch.availableKg} kg)</span>
                      </label>
                      <input
                        type="number"
                        min={batch.minOrderKg}
                        max={batch.availableKg}
                        step="1"
                        required
                        value={quantityKg}
                        onChange={(e) => setQuantityKg(parseInt(e.target.value) || batch.minOrderKg)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-stone-50/50 py-2.5 px-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
                      />
                    </div>

                    {/* Payment Gateway Selector */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.paymentGatewayLabel}
                      </label>
                      <div className="mt-1.5 grid grid-cols-1 gap-2">
                        {[
                          {
                            id: "sslcommerz" as const,
                            label: t.sslLabel,
                            active: paymentMethods.sslcommerz,
                            badge: !methodsLoaded ? t.checkingLabel : paymentMethods.sslcommerz ? t.activeLabel : t.sandboxOfflineLabel,
                          },
                          {
                            id: "stripe" as const,
                            label: t.stripeLabel,
                            active: paymentMethods.stripe,
                            badge: !methodsLoaded ? t.checkingLabel : paymentMethods.stripe ? t.activeLabel : t.notConfiguredLabel,
                          },
                        ].map((gw) => {
                          const selected = paymentMethod === gw.id;
                          return (
                            <button
                              key={gw.id}
                              type="button"
                              onClick={() => setPaymentMethod(gw.id)}
                              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                                selected
                                  ? "border-emerald-600 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-white"
                                  : "border-slate-200 bg-stone-50/50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
                          );
                        })}
                      </div>
                      {paymentMethod === "sslcommerz" && !paymentMethods.sslcommerz && (
                        <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                          {t.sslOfflineNote}
                        </p>
                      )}
                    </div>

                    {/* Promo Code */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Promo code (optional)"
                        className="flex-1 rounded-xl border border-slate-200 bg-stone-50/50 py-2 px-3 text-xs uppercase text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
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

                    {/* Live summary */}
                    <div className="rounded-xl border border-emerald-950/10 bg-emerald-50/60 p-4 space-y-2 text-xs dark:border-emerald-900 dark:bg-emerald-950/40">
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>{t.quantityXPrice}</span>
                        <span>{quantityKg} kg × ৳{batch.pricePerKg} = ৳{quantityKg * batch.pricePerKg}</span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>{t.deliveryChargeLabel}:</span>
                        <span>৳{batch.deliveryCharge}</span>
                      </div>
                      {appliedCoupon && (
                        <div className="flex justify-between font-semibold text-emerald-700 dark:text-emerald-400">
                          <span>Promo ({appliedCoupon.code}):</span>
                          <span>-৳{discountAmount}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-emerald-950/10 pt-2 font-extrabold text-emerald-950 text-sm dark:border-emerald-900 dark:text-emerald-300">
                        <span>{t.totalAmountLabel}</span>
                        <span>৳{totalPrice}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-xl bg-emerald-700 py-3 text-center text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {submitting ? t.processingLabel : `${t.proceedPaymentBtn} (৳${totalPrice})`}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await addItem(batch._id, quantityKg);
                        if (ok) openCart(true);
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-700 py-2.5 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      Add to Cart
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
