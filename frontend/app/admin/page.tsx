"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Film, IndianRupee, Pencil, Plus, Trash2, Tv, Upload, Users } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiError, BACKEND_BASE } from "@/lib/api";
import type { Genre, MediaCard, PaymentRecord, User } from "@/types";

interface Analytics {
  total_users: number;
  active_subscriptions: number;
  total_revenue_inr: number;
  total_movies: number;
  total_shows: number;
}

interface AdminSubRow {
  id: number;
  user_email: string;
  plan_name: string;
  price_inr: number;
  status: string;
  current_period_end?: string | null;
}

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<"movies" | "genres" | "users" | "subscriptions" | "payments">("movies");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [movies, setMovies] = useState<MediaCard[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [subs, setSubs] = useState<AdminSubRow[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [newGenre, setNewGenre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingMovieId, setEditingMovieId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  // Add Movie form
  const [showAddMovie, setShowAddMovie] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [releaseYear, setReleaseYear] = useState(2025);
  const [runtimeMinutes, setRuntimeMinutes] = useState(110);
  const [ageRating, setAgeRating] = useState("PG-13");
  const [posterUrl, setPosterUrl] = useState(
    "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=600&q=80"
  );
  const [backdropUrl, setBackdropUrl] = useState(
    "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1600&q=80"
  );
  const [streamUrl, setStreamUrl] = useState(
    "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
  );

  useEffect(() => {
    if (!authLoading) {
      if (!user) router.replace("/login");
      else if (user.role !== "admin") router.replace("/browse");
    }
  }, [user, authLoading, router]);

  const loadAll = useCallback(async () => {
    if (!user || user.role !== "admin") return;
    try {
      const [an, mv, us, sb, py, gn] = await Promise.all([
        apiFetch<Analytics>("/admin/analytics"),
        apiFetch<MediaCard[]>("/admin/movies"),
        apiFetch<User[]>("/admin/users"),
        apiFetch<AdminSubRow[]>("/admin/subscriptions"),
        apiFetch<PaymentRecord[]>("/admin/payments"),
        apiFetch<Genre[]>("/catalog/genres"),
      ]);
      setAnalytics(an);
      setMovies(mv);
      setUsers(us);
      setSubs(sb);
      setPayments(py);
      setGenres(gn);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load admin data");
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const body = {
        title,
        description,
        release_year: Number(releaseYear),
        runtime_minutes: Number(runtimeMinutes),
        age_rating: ageRating,
        poster_url: posterUrl,
        backdrop_url: backdropUrl,
        stream_url: streamUrl,
        genre_ids: genres.slice(0, 1).map((g) => g.id),
      };
      if (editingMovieId) {
        await apiFetch(`/admin/movies/${editingMovieId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/admin/movies", {
          method: "POST",
          body: JSON.stringify(body),
        });
      }
      setTitle("");
      setDescription("");
      setEditingMovieId(null);
      setShowAddMovie(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save movie");
    }
  };

  const handleUploadAsset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch<{ url: string }>("/admin/upload", {
        method: "POST",
        body: form,
      });
      setStreamUrl(`${BACKEND_BASE}${res.url}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteMovie = async (id: number) => {
    await apiFetch(`/admin/movies/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const handleToggleUser = async (id: number) => {
    try {
      await apiFetch(`/admin/users/${id}/toggle`, { method: "PATCH" });
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Action failed");
    }
  };

  const handleCreateGenre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGenre.trim()) return;
    try {
      await apiFetch("/admin/genres", {
        method: "POST",
        body: JSON.stringify({ name: newGenre.trim() }),
      });
      setNewGenre("");
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add genre");
    }
  };

  if (authLoading || !user || user.role !== "admin") {
    return <div className="min-h-screen bg-[#0a0a0a]" />;
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <Navbar />
      <main className="max-w-[1440px] mx-auto px-4 md:px-10 pt-24 pb-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Admin Control Center</h1>
            <p className="text-sm text-neutral-400">
              Manage catalogue titles, genres, users, subscriptions, and payments.
            </p>
          </div>
          <button
            onClick={() => setShowAddMovie((s) => !s)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#E50914] hover:bg-[#f40612] text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Movie
          </button>
        </div>

        {error && (
          <div className="p-3 rounded bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Analytics Cards */}
        {analytics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#141414] border border-white/10 p-5">
              <div className="flex items-center justify-between text-neutral-400 text-xs uppercase">
                <span>Total Users</span>
                <Users className="w-4 h-4" />
              </div>
              <div className="text-3xl font-black mt-2">{analytics.total_users}</div>
            </div>
            <div className="rounded-xl bg-[#141414] border border-white/10 p-5">
              <div className="flex items-center justify-between text-neutral-400 text-xs uppercase">
                <span>Active Subscriptions</span>
                <Tv className="w-4 h-4" />
              </div>
              <div className="text-3xl font-black mt-2">{analytics.active_subscriptions}</div>
            </div>
            <div className="rounded-xl bg-[#141414] border border-white/10 p-5">
              <div className="flex items-center justify-between text-neutral-400 text-xs uppercase">
                <span>Revenue (INR)</span>
                <IndianRupee className="w-4 h-4" />
              </div>
              <div className="text-3xl font-black mt-2">₹{analytics.total_revenue_inr}</div>
            </div>
            <div className="rounded-xl bg-[#141414] border border-white/10 p-5">
              <div className="flex items-center justify-between text-neutral-400 text-xs uppercase">
                <span>Catalog Titles</span>
                <Film className="w-4 h-4" />
              </div>
              <div className="text-3xl font-black mt-2">
                {analytics.total_movies + analytics.total_shows}
              </div>
            </div>
          </div>
        )}

        {/* Add / Edit Movie Drawer */}
        {showAddMovie && (
          <form
            onSubmit={handleSaveMovie}
            className="rounded-xl bg-[#141414] border border-white/15 p-6 space-y-4"
          >
            <h2 className="text-lg font-bold">
              {editingMovieId ? "Edit Movie Details" : "Publish New Movie"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                required
                placeholder="Movie Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              />
              <input
                type="number"
                required
                value={releaseYear}
                onChange={(e) => setReleaseYear(Number(e.target.value))}
                placeholder="Release Year"
                className="px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              />
              <input
                type="number"
                required
                value={runtimeMinutes}
                onChange={(e) => setRuntimeMinutes(Number(e.target.value))}
                placeholder="Runtime (min)"
                className="px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              />
            </div>
            <textarea
              required
              rows={3}
              placeholder="Synopsis / Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                required
                placeholder="Poster URL"
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                className="px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              />
              <input
                required
                placeholder="Backdrop URL"
                value={backdropUrl}
                onChange={(e) => setBackdropUrl(e.target.value)}
                className="px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              />
              <div className="flex gap-2">
                <input
                  required
                  placeholder="HLS Stream URL (.m3u8)"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  className="flex-1 px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
                />
                <label className="px-3 py-2 rounded bg-white/10 hover:bg-white/20 text-xs flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? "..." : "Upload"}
                  <input type="file" className="hidden" onChange={handleUploadAsset} />
                </label>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <select
                value={ageRating}
                onChange={(e) => setAgeRating(e.target.value)}
                className="px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              >
                <option value="G">G</option>
                <option value="PG">PG</option>
                <option value="PG-13">PG-13</option>
                <option value="TV-MA">TV-MA</option>
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMovie(false);
                    setEditingMovieId(null);
                  }}
                  className="px-4 py-2 rounded bg-white/10 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#E50914] text-sm font-semibold"
                >
                  {editingMovieId ? "Save Changes" : "Create Movie"}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-2">
          {(["movies", "genres", "users", "subscriptions", "payments"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-md text-sm font-medium capitalize transition ${
                tab === t ? "bg-[#E50914] text-white" : "text-neutral-400 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "movies" && (
          <div className="rounded-xl bg-[#141414] border border-white/10 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white/5 text-xs uppercase text-neutral-400">
                <tr>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Year</th>
                  <th className="px-5 py-3">Rating</th>
                  <th className="px-5 py-3">Age</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {movies.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 font-medium">{m.title}</td>
                    <td className="px-5 py-3 text-neutral-400">{m.release_year}</td>
                    <td className="px-5 py-3">★ {m.rating.toFixed(1)}</td>
                    <td className="px-5 py-3">{m.age_rating}</td>
                    <td className="px-5 py-3 text-right space-x-2">
                      <button
                        onClick={() => {
                          setEditingMovieId(m.id);
                          setTitle(m.title);
                          setDescription(m.description);
                          setReleaseYear(m.release_year);
                          setRuntimeMinutes(m.runtime_minutes || 120);
                          setAgeRating(m.age_rating);
                          setPosterUrl(m.poster_url);
                          setBackdropUrl(m.backdrop_url);
                          setShowAddMovie(true);
                        }}
                        className="p-1.5 text-neutral-300 hover:text-white"
                        title="Edit Movie"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteMovie(m.id)}
                        className="p-1.5 text-red-400 hover:text-red-300"
                        title="Delete Movie"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "genres" && (
          <div className="space-y-4">
            <form onSubmit={handleCreateGenre} className="flex gap-3 max-w-md">
              <input
                value={newGenre}
                onChange={(e) => setNewGenre(e.target.value)}
                placeholder="New genre name (e.g., Horror)"
                className="flex-1 px-3 py-2 rounded bg-[#141414] border border-white/15 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#E50914] text-sm font-semibold"
              >
                Add Genre
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {genres.map((g) => (
                <span
                  key={g.id}
                  className="px-3.5 py-1.5 rounded-full bg-[#141414] border border-white/10 text-sm"
                >
                  {g.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {tab === "users" && (
          <div className="rounded-xl bg-[#141414] border border-white/10 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white/5 text-xs uppercase text-neutral-400">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3 font-medium">{u.full_name}</td>
                    <td className="px-5 py-3 text-neutral-300">{u.email}</td>
                    <td className="px-5 py-3 uppercase text-xs">{u.role}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs ${
                          u.is_active
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {u.is_active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {u.role !== "admin" && (
                        <button
                          onClick={() => handleToggleUser(u.id)}
                          className="text-xs px-3 py-1 rounded bg-white/10 hover:bg-white/20"
                        >
                          {u.is_active ? "Disable" : "Enable"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "subscriptions" && (
          <div className="rounded-xl bg-[#141414] border border-white/10 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white/5 text-xs uppercase text-neutral-400">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Price</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Renews / Ends</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {subs.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3">{s.user_email}</td>
                    <td className="px-5 py-3 font-medium">{s.plan_name}</td>
                    <td className="px-5 py-3">₹{s.price_inr}</td>
                    <td className="px-5 py-3">{s.status}</td>
                    <td className="px-5 py-3 text-neutral-400">
                      {s.current_period_end
                        ? new Date(s.current_period_end).toLocaleDateString()
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "payments" && (
          <div className="rounded-xl bg-[#141414] border border-white/10 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white/5 text-xs uppercase text-neutral-400">
                <tr>
                  <th className="px-5 py-3">Order ID</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 font-mono text-xs">{p.razorpay_order_id}</td>
                    <td className="px-5 py-3">₹{p.amount_inr}</td>
                    <td className="px-5 py-3 text-neutral-400">{p.payment_method}</td>
                    <td className="px-5 py-3">{p.status}</td>
                    <td className="px-5 py-3 text-neutral-400">
                      {new Date(p.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
