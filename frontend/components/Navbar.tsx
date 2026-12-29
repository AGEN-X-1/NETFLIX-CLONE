"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  CreditCard,
  LogOut,
  Menu,
  Search,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export function Navbar() {
  const { user, activeProfile, profiles, selectProfile, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navLinks = [
    { href: "/browse", label: "Home" },
    { href: "/search?type=tv", label: "TV Shows" },
    { href: "/search?type=movie", label: "Movies" },
    { href: "/my-list", label: "My List" },
    { href: "/subscriptions", label: "Plans" },
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        scrolled
          ? "bg-[#0a0a0a]/95 backdrop-blur-md border-b border-white/10"
          : "bg-gradient-to-b from-black/85 via-black/40 to-transparent"
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 md:px-10 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link
            href={user ? "/browse" : "/"}
            className="text-2xl font-black tracking-tighter text-[#E50914] select-none"
          >
            STREAMFLIX
          </Link>

          {user && (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              {navLinks.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`transition-colors ${
                      active ? "text-white font-semibold" : "text-neutral-300 hover:text-white"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className={`flex items-center gap-1.5 transition-colors ${
                    pathname.startsWith("/admin")
                      ? "text-[#E50914] font-semibold"
                      : "text-neutral-300 hover:text-white"
                  }`}
                >
                  <Shield className="w-4 h-4" />
                  Admin
                </Link>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <Link
                href="/search"
                aria-label="Search"
                className="p-2 text-neutral-200 hover:text-white transition-colors"
              >
                <Search className="w-5 h-5" />
              </Link>

              <div className="relative">
                <button
                  onClick={() => setDropdownOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-md py-1 px-1.5 hover:bg-white/10 transition"
                >
                  <img
                    src={
                      activeProfile?.avatar_url ||
                      "https://api.dicebear.com/9.x/avataaars/svg?seed=User"
                    }
                    alt={activeProfile?.name || "Profile"}
                    className="w-8 h-8 rounded object-cover bg-neutral-800"
                  />
                  <span className="hidden sm:inline text-sm font-medium text-neutral-200">
                    {activeProfile?.name || user.full_name}
                  </span>
                  <ChevronDown className="w-4 h-4 text-neutral-400" />
                </button>

                {dropdownOpen && (
                  <div
                    onMouseLeave={() => setDropdownOpen(false)}
                    className="absolute right-0 mt-2 w-60 rounded-lg bg-[#141414] border border-white/15 shadow-2xl py-2 z-50"
                  >
                    <div className="px-3 py-1.5 text-xs uppercase tracking-wider text-neutral-400">
                      Switch Profile
                    </div>
                    {profiles.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          selectProfile(p);
                          setDropdownOpen(false);
                          router.refresh();
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-white/10 transition ${
                          activeProfile?.id === p.id ? "text-white font-semibold" : "text-neutral-300"
                        }`}
                      >
                        <img
                          src={p.avatar_url}
                          alt={p.name}
                          className="w-6 h-6 rounded bg-neutral-800"
                        />
                        <span className="flex-1 truncate">{p.name}</span>
                        {p.is_kids && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300">
                            KIDS
                          </span>
                        )}
                      </button>
                    ))}
                    <div className="my-1.5 border-t border-white/10" />
                    <Link
                      href="/profiles"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-300 hover:bg-white/10 hover:text-white"
                    >
                      <Users className="w-4 h-4" />
                      Manage Profiles
                    </Link>
                    <Link
                      href="/subscriptions"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-300 hover:bg-white/10 hover:text-white"
                    >
                      <CreditCard className="w-4 h-4" />
                      Subscription & Billing
                    </Link>
                    {user.role === "admin" && (
                      <Link
                        href="/admin"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-300 hover:bg-white/10 hover:text-white"
                      >
                        <Shield className="w-4 h-4 text-[#E50914]" />
                        Admin Dashboard
                      </Link>
                    )}
                    <div className="my-1.5 border-t border-white/10" />
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-400 hover:bg-white/10 text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={() => setMobileMenuOpen((m) => !m)}
                className="md:hidden p-2 text-neutral-200"
                aria-label="Toggle Menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                href="/login"
                className="px-4 py-1.5 text-sm font-medium text-white hover:text-neutral-200 transition"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-4 py-1.5 text-sm font-semibold rounded bg-[#E50914] hover:bg-[#f40612] text-white transition"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>

      {user && mobileMenuOpen && (
        <div className="md:hidden bg-[#141414] border-b border-white/10 px-4 py-3 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-1.5 text-sm text-neutral-200 hover:text-white"
            >
              {link.label}
            </Link>
          ))}
          {user.role === "admin" && (
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-1.5 text-sm text-[#E50914] font-medium"
            >
              Admin Dashboard
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
