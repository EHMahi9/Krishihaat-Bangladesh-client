"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, FileDown, XCircle } from "lucide-react";
import { apiFetch, type Order } from "@/lib/api";
import { downloadOrderInvoice } from "@/lib/invoice";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { toast } from "sonner";
import { getDashboardPath, syncJwtFromSession } from "@/lib/auth-client";

type Result = { order: Order; orders?: Order[]; transactionStatus?: "VALID" | "FAILED" | "CANCELLED" };

function PaymentContent() {
  const tranId = useSearchParams().get("tranId");
  return <PaymentResult key={tranId} tranId={tranId} />;
}

function PaymentResult({ tranId }: { tranId: string | null }) {
  const router = useRouter();
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const order = result?.order;
  const loading = !authorized || (!result && !error);

  useEffect(() => {
    let active = true;
    async function load() {
      const { user } = await syncJwtFromSession();
      if (!active) return;
      if (!user) {
        const target = window.location.pathname + window.location.search;
        router.replace("/login?redirect=" + encodeURIComponent(target));
        return;
      }
      if (user.role !== "user") {
        router.replace(getDashboardPath(user.role));
        return;
      }
      setAuthorized(true);
      if (!tranId) return;
      const data = await apiFetch<Result>("/api/orders/by-tran/" + encodeURIComponent(tranId), { auth: true });
      if (!active) return;
      setResult(data);
      const options = { id: "payment-" + tranId };
      const orders = data.orders?.length ? data.orders : [data.order];
      const anyRefund = orders.some((o) => o.paymentStatus === "refund_pending");
      const anyPaid = orders.some((o) => o.paymentStatus === "paid");
      if (anyRefund) toast.warning("Refund pending for one or more items", options);
      else if (anyPaid) toast.success("Payment confirmed", options);
      else if (data.transactionStatus === "CANCELLED") toast.info("Payment cancelled", options);
      else if (data.order.status === "failed") toast.error("Payment failed", options);
      else toast.info("Payment has not been confirmed.", options);
    }
    load().catch(() => {
      if (active) {
        setError("We could not verify this payment. Check My Orders before paying again.");
        toast.error("Payment verification unavailable.");
      }
    });
    return () => { active = false; };
  }, [router, tranId]);

  if (!authorized) return <p role="status">Checking account…</p>;
  if (!tranId) {
    return (
      <div className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-rose-900/50 dark:bg-slate-900">
        <XCircle className="mx-auto h-12 w-12 text-rose-600 dark:text-rose-400" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">Unable to Verify Order</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Missing transaction ID.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/dashboard/user/orders" className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white">
            My Orders
          </Link>
          <Link href="/batches" className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
            Browse Batches
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="w-full max-w-lg rounded-2xl border bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-700 border-t-transparent" />
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">Verifying your payment receipt...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-rose-900/50 dark:bg-slate-900">
        <XCircle className="mx-auto h-12 w-12 text-rose-600 dark:text-rose-400" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">Unable to Verify Order</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {error || "Please log in with the buyer account that placed this order to view confirmation."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/dashboard/user/orders" className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white">
            My Orders
          </Link>
          <Link href="/batches" className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
            Browse Batches
          </Link>
        </div>
      </div>
    );
  }

  const allOrders = result?.orders?.length ? result.orders : [order];
  const anyConfirmedOrRefund = allOrders.some(
    (o) => o.paymentStatus === "paid" || o.paymentStatus === "refund_pending",
  );
  if (!anyConfirmedOrRefund) {
    const cancelled = result?.transactionStatus === "CANCELLED";
    const failed = order.status === "failed" || cancelled;
    return (
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm dark:bg-slate-900">
        <AlertTriangle className="mx-auto h-12 w-12 text-amber-600" />
        <h1 className="mt-4 text-2xl font-extrabold">
          {cancelled ? "Payment Cancelled" : failed ? "Payment Failed" : "Payment Not Confirmed"}
        </h1>
        <p className="mt-2 text-sm">
          {failed ? "No payment was recorded for this attempt." : "Check My Orders before trying another payment."}
        </p>
        <Link href={failed ? "/batches/" + order.batchId : "/dashboard/user/orders"}
          className="mt-6 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white">
          {failed ? "Back to Batch" : "My Orders"}
        </Link>
      </div>
    );
  }

  const isRefundPending = allOrders.some((o) => o.paymentStatus === "refund_pending");
  const isMulti = allOrders.length > 1;
  const grandTotal = allOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

  return (
    <div className="w-full max-w-lg rounded-2xl border border-emerald-950/10 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {isRefundPending ? (
        <AlertTriangle className="mx-auto h-12 w-12 text-amber-500" />
      ) : (
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600 dark:text-emerald-400" />
      )}

      <h1 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">
        {isRefundPending ? "Harvest Unavailable — Refund Pending" : "Pre-Order Confirmed!"}
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        {isRefundPending
          ? "One or more batches sold out or closed before fulfillment. Those items were marked for refund."
          : isMulti
            ? `Your payment has been validated for ${allOrders.length} harvest batches.`
            : "Your payment has been validated and your harvest share is reserved."}
      </p>

      <div className="mt-6 space-y-3 rounded-xl bg-stone-50 p-4 text-left text-sm dark:bg-slate-800">
        {allOrders.map((o) => (
          <div key={o._id} className="flex items-start justify-between gap-3 border-b border-slate-200 pb-2.5 last:border-0 last:pb-0 dark:border-slate-700">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">{o.batchTitle}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {o.quantityKg} kg · {o.paymentStatus === "refund_pending" ? "Refund Pending" : "Reserved"}
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold text-emerald-800 dark:text-emerald-400">৳{o.totalAmount}</p>
              {isMulti && o.paymentStatus === "paid" && (
                <button
                  type="button"
                  onClick={() => downloadOrderInvoice(o)}
                  className="mt-1 text-[11px] font-semibold text-amber-600 underline dark:text-amber-400"
                >
                  Invoice PDF
                </button>
              )}
            </div>
          </div>
        ))}
        <div className="flex justify-between pt-1 font-extrabold text-slate-900 dark:text-white">
          <span>Total Paid:</span>
          <span>৳{grandTotal}</span>
        </div>
        <p className="break-all text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold">Transaction ID:</span> {tranId}
        </p>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {!isMulti && !isRefundPending && order.paymentStatus === "paid" && (
          <button
            type="button"
            onClick={() => downloadOrderInvoice(order)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-600"
          >
            <FileDown className="h-4 w-4" />
            Download Invoice PDF
          </button>
        )}
        <Link
          href="/dashboard/user/orders"
          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Go to My Orders
        </Link>
        <Link
          href="/batches"
          className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Browse More
        </Link>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <div className="flex min-h-screen flex-col bg-stone-50 dark:bg-slate-950">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense fallback={<div className="h-64 w-full max-w-lg animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}>
          <PaymentContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
