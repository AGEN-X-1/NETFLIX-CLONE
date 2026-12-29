"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Play, Sparkles, Tv } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ContentRow } from "@/components/ContentRow";
import { SkeletonRow } from "@/components/SkeletonRow";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api";
import type { HomeCatalog, SubscriptionPlan } from "@/types";

const FAQS = [
  {
    q: "What is StreamFlix?",
    a: "StreamFlix is a streaming service offering adaptive HD and 4K movies, original series, and documentaries across TV, web, and mobile.",
  },
  {
    q: "How much does StreamFlix cost?",
    a: "Plans start at ₹199/month for Basic (SD, 1 device), ₹499/month for Standard (Full HD, 2 devices), and ₹649/month for Premium (4K HDR, 4 devices).",
  },
  {
    q: "Can I create separate profiles for Kids?",
    a: "Yes. Every account supports up to 5 profiles, including dedicated Kids profiles with automatic age-rating filtering.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. There are no contracts or cancellation fees. Manage or cancel your subscription anytime from your Billing page.",
  },
];

export default function LandingPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [catalog, setCatalog] = useState<HomeCatalog | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/browse");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    async function load() {
      try {
        const [cat, pl] = await Promise.all([
          apiFetch<HomeCatalog>("/catalog/landing"),
          apiFetch<SubscriptionPlan[]>("/subscriptions/plans"),
        ]);
        setCatalog(cat);
        setPlans(pl);
      } catch {
        // handled via empty fallback
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const featured = catalog?.featured;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <Navbar />

      {/* Cinematic Hero */}
      <section className="relative min-h-[82vh] flex items-end pb-16 pt-28 overflow-hidden">
        {featured ? (
          <img
            src={featured.backdrop_url}
            alt={featured.title}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-neutral-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/60 to-black/40" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a]/45 to-transparent" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 md:px-10 w-full">
          <div className="max-w-2xl space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E50914]/20 border border-[#E50914]/40 text-[#E50914] text-xs font-semibold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              Unlimited Movies, Series & More
            </span>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.05]">
              Cinema-grade streaming, built for every screen.
            </h1>
            <p className="text-base sm:text-lg text-neutral-300 leading-relaxed">
              Watch trending originals, blockbuster films, and documentaries in adaptive HLS streaming. Start in seconds.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded bg-[#E50914] hover:bg-[#f40612] text-white font-bold text-base transition shadow-lg"
              >
                <Play className="w-5 h-5 fill-white" />
                Start Watching
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded bg-white/15 hover:bg-white/25 text-white font-semibold text-base backdrop-blur transition"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Previews */}
      <div className="space-y-4 pb-12">
        {loading ? (
          <>
            <SkeletonRow />
            <SkeletonRow />
          </>
        ) : (
          catalog?.rows.map((row) => (
            <ContentRow key={row.key} title={row.title} items={row.items} />
          ))
        )}
      </div>

      {/* Subscription Plans */}
      <section className="max-w-[1440px] mx-auto px-4 md:px-10 py-16 border-t border-white/10">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
            Choose the plan that fits your screen
          </h2>
          <p className="text-neutral-400 mt-2">
            Upgrade, downgrade, or cancel anytime with transparent INR pricing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-xl p-6 border flex flex-col justify-between transition ${
                plan.slug === "premium"
                  ? "bg-[#161616] border-[#E50914]"
                  : "bg-[#121212] border-white/10 hover:border-white/25"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold">{plan.name}</h3>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-white/10 text-neutral-200">
                    {plan.resolution}
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-black">₹{plan.price_inr}</span>
                  <span className="text-sm text-neutral-400">/month</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-neutral-300">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#E50914] mt-0.5 flex-shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register"
                className="mt-8 block text-center py-2.5 rounded font-semibold bg-[#E50914] hover:bg-[#f40612] text-white transition"
              >
                Choose {plan.name}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 py-16 border-t border-white/10">
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => (
            <div
              key={idx}
              className="rounded-lg bg-[#141414] border border-white/10 overflow-hidden"
            >
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left font-medium text-white hover:bg-white/5 transition"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-neutral-400 transition-transform ${
                    openFaq === idx ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openFaq === idx && (
                <div className="px-5 pb-4 text-sm text-neutral-300 leading-relaxed">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/10 py-8 text-center text-xs text-neutral-500">
        <div className="flex items-center justify-center gap-2 mb-2 text-neutral-400">
          <Tv className="w-4 h-4 text-[#E50914]" />
          <span className="font-semibold">StreamFlix</span>
        </div>
        <p>Full-stack streaming platform built with Next.js, FastAPI, PostgreSQL & HLS.</p>
      </footer>
    </div>
  );
}
