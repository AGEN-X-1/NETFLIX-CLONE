"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  CheckoutOrder,
  PaymentRecord,
  Subscription,
  SubscriptionPlan,
} from "@/types";

export default function SubscriptionsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [currentSub, setCurrentSub] = useState<Subscription | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [processingPlanId, setProcessingPlanId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [user, authLoading, router]);

  const loadBilling = useCallback(async () => {
    if (!user) return;
    try {
      const [pl, sub, pay] = await Promise.all([
        apiFetch<SubscriptionPlan[]>("/subscriptions/plans"),
        apiFetch<Subscription | null>("/subscriptions/current"),
        apiFetch<PaymentRecord[]>("/subscriptions/payments"),
      ]);
      setPlans(pl);
      setCurrentSub(sub);
      setPayments(pay);
    } catch {
      // handled
    }
  }, [user]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const handleCheckout = async (planId: number) => {
    setError(null);
    setMessage(null);
    setProcessingPlanId(planId);
    try {
      const order = await apiFetch<CheckoutOrder>("/subscriptions/checkout", {
        method: "POST",
        body: JSON.stringify({ plan_id: planId }),
      });

      if (order.dev_mode && order.dev_payment_id && order.dev_signature) {
        // Verify HMAC signature on backend
        const verified = await apiFetch<Subscription>("/subscriptions/verify", {
          method: "POST",
          body: JSON.stringify({
            razorpay_order_id: order.order_id,
            razorpay_payment_id: order.dev_payment_id,
            razorpay_signature: order.dev_signature,
            plan_id: planId,
          }),
        });
        setCurrentSub(verified);
        setMessage(`Activated ${verified.plan.name} plan (Razorpay Test Mode verified).`);
        await loadBilling();
      } else {
        setMessage(
          `Razorpay order ${order.order_id} created. Complete checkout in Razorpay modal.`
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Payment failed");
    } finally {
      setProcessingPlanId(null);
    }
  };

  const handleCancel = async () => {
    setError(null);
    try {
      await apiFetch("/subscriptions/cancel", { method: "POST" });
      setMessage("Subscription cancelled.");
      await loadBilling();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Cancellation failed");
    }
  };

  if (authLoading || !user) return <div className="min-h-screen bg-[#0a0a0a]" />;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <Navbar />
      <main className="max-w-[1200px] mx-auto px-4 md:px-10 pt-24 pb-16 space-y-10">
        <div>
          <h1 className="text-3xl font-bold">Subscription & Billing</h1>
          <p className="text-sm text-neutral-400 mt-1">
            Secure Razorpay checkout with backend HMAC-SHA256 verification.
          </p>
        </div>

        {message && (
          <div className="p-4 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" />
            {message}
          </div>
        )}
        {error && (
          <div className="p-4 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Current Plan */}
        <section className="rounded-xl bg-[#141414] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider text-neutral-400">
              Current Plan
            </span>
            {currentSub ? (
              <>
                <h2 className="text-2xl font-bold mt-1">
                  {currentSub.plan.name} — ₹{currentSub.plan.price_inr}/mo
                </h2>
                <p className="text-sm text-neutral-400 mt-1">
                  {currentSub.plan.resolution} • Up to {currentSub.plan.max_devices} device(s) •
                  Status: <span className="text-emerald-400 font-medium">{currentSub.status}</span>
                </p>
              </>
            ) : (
              <p className="text-neutral-300 mt-1">No active subscription. Select a plan below.</p>
            )}
          </div>
          {currentSub && currentSub.status === "active" && (
            <button
              onClick={handleCancel}
              className="px-4 py-2 rounded border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm font-medium transition"
            >
              Cancel Subscription
            </button>
          )}
        </section>

        {/* Plans */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isCurrent = currentSub?.plan.id === plan.id && currentSub.status === "active";
            return (
              <div
                key={plan.id}
                className={`rounded-xl p-6 border flex flex-col justify-between ${
                  isCurrent
                    ? "bg-[#1a1a1a] border-[#E50914]"
                    : "bg-[#141414] border-white/10"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold">{plan.name}</h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-white/10">
                      {plan.resolution}
                    </span>
                  </div>
                  <div className="mt-4 text-3xl font-black">
                    ₹{plan.price_inr}
                    <span className="text-sm font-normal text-neutral-400">/month</span>
                  </div>
                  <ul className="mt-5 space-y-2.5 text-sm text-neutral-300">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#E50914] mt-0.5 flex-shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  disabled={isCurrent || processingPlanId === plan.id}
                  onClick={() => handleCheckout(plan.id)}
                  className="mt-8 w-full py-2.5 rounded bg-[#E50914] hover:bg-[#f40612] disabled:bg-neutral-700 disabled:text-neutral-400 font-semibold text-sm flex items-center justify-center gap-2 transition"
                >
                  {processingPlanId === plan.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )}
                  {isCurrent ? "Current Plan" : `Subscribe to ${plan.name}`}
                </button>
              </div>
            );
          })}
        </section>

        {/* Payment History */}
        <section className="rounded-xl bg-[#141414] border border-white/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10">
            <h2 className="font-bold">Payment History</h2>
          </div>
          {payments.length === 0 ? (
            <div className="p-6 text-sm text-neutral-400">No payments recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-white/5 text-xs uppercase text-neutral-400">
                  <tr>
                    <th className="px-6 py-3">Order ID</th>
                    <th className="px-6 py-3">Amount</th>
                    <th className="px-6 py-3">Method</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-6 py-3 font-mono text-xs">{p.razorpay_order_id}</td>
                      <td className="px-6 py-3">₹{p.amount_inr}</td>
                      <td className="px-6 py-3 text-neutral-400">{p.payment_method}</td>
                      <td className="px-6 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${
                            p.status === "captured"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-neutral-400">
                        {new Date(p.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
