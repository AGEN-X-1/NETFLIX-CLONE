"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiError } from "@/lib/api";
import type { Profile } from "@/types";

const AVATAR_PRESETS = [
  "https://api.dicebear.com/9.x/avataaars/svg?seed=Aarav&backgroundColor=1d4ed8",
  "https://api.dicebear.com/9.x/avataaars/svg?seed=Riya&backgroundColor=7e22ce",
  "https://api.dicebear.com/9.x/avataaars/svg?seed=Kids&backgroundColor=15803d",
  "https://api.dicebear.com/9.x/avataaars/svg?seed=Leo&backgroundColor=b91c1c",
  "https://api.dicebear.com/9.x/avataaars/svg?seed=Zoe&backgroundColor=d97706",
];

export default function ProfilesPage() {
  const { user, profiles, loading, selectProfile, refreshProfiles } = useAuth();
  const router = useRouter();

  const [manageMode, setManageMode] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(AVATAR_PRESETS[0]);
  const [isKids, setIsKids] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  const openCreate = () => {
    setEditingProfile(null);
    setName("");
    setAvatarUrl(AVATAR_PRESETS[profiles.length % AVATAR_PRESETS.length]);
    setIsKids(false);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Profile) => {
    setEditingProfile(p);
    setName(p.name);
    setAvatarUrl(p.avatar_url);
    setIsKids(p.is_kids);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingProfile) {
        await apiFetch(`/profiles/${editingProfile.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name, avatar_url: avatarUrl, is_kids: isKids }),
        });
      } else {
        await apiFetch("/profiles", {
          method: "POST",
          body: JSON.stringify({ name, avatar_url: avatarUrl, is_kids: isKids }),
        });
      }
      await refreshProfiles();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save profile");
    }
  };

  const handleDelete = async (id: number) => {
    setError(null);
    try {
      await apiFetch(`/profiles/${id}`, { method: "DELETE" });
      await refreshProfiles();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete profile");
    }
  };

  if (loading || !user) {
    return <div className="min-h-screen bg-[#0a0a0a]" />;
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <Navbar />
      <main className="flex-1 flex flex-col items-center justify-center px-4 pt-20 pb-12">
        <h1 className="text-3xl md:text-5xl font-bold mb-10 text-center">
          {manageMode ? "Manage Profiles" : "Who's watching?"}
        </h1>

        {error && (
          <div className="mb-6 px-4 py-2.5 rounded bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-6 md:gap-8 max-w-4xl">
          {profiles.map((profile) => (
            <div key={profile.id} className="group flex flex-col items-center gap-3 relative">
              <button
                onClick={() => {
                  if (manageMode) {
                    openEdit(profile);
                  } else {
                    selectProfile(profile);
                    router.push("/browse");
                  }
                }}
                className="relative w-28 h-28 md:w-36 md:h-36 rounded-lg overflow-hidden border-2 border-transparent group-hover:border-white transition bg-[#181818]"
              >
                <img
                  src={profile.avatar_url}
                  alt={profile.name}
                  className={`w-full h-full object-cover ${
                    manageMode ? "opacity-50" : ""
                  }`}
                />
                {manageMode && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Pencil className="w-8 h-8 text-white" />
                  </div>
                )}
                {profile.is_kids && (
                  <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-emerald-600 text-[10px] font-bold">
                    KIDS
                  </span>
                )}
              </button>

              <span className="text-sm md:text-base text-neutral-300 group-hover:text-white font-medium">
                {profile.name}
              </span>

              {manageMode && profiles.length > 1 && (
                <button
                  onClick={() => handleDelete(profile.id)}
                  className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
          ))}

          {profiles.length < 5 && (
            <button
              onClick={openCreate}
              className="group flex flex-col items-center gap-3"
            >
              <div className="w-28 h-28 md:w-36 md:h-36 rounded-lg border-2 border-dashed border-neutral-600 group-hover:border-white flex items-center justify-center bg-[#141414] transition">
                <Plus className="w-10 h-10 text-neutral-400 group-hover:text-white" />
              </div>
              <span className="text-sm md:text-base text-neutral-400 group-hover:text-white">
                Add Profile
              </span>
            </button>
          )}
        </div>

        <button
          onClick={() => setManageMode((m) => !m)}
          className="mt-12 px-6 py-2 border border-neutral-500 hover:border-white text-neutral-300 hover:text-white text-sm font-medium tracking-wide uppercase transition"
        >
          {manageMode ? "Done" : "Manage Profiles"}
        </button>

        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <form
              onSubmit={handleSave}
              className="w-full max-w-md rounded-xl bg-[#161616] border border-white/15 p-6 space-y-5"
            >
              <h2 className="text-xl font-bold">
                {editingProfile ? "Edit Profile" : "Add Profile"}
              </h2>

              <div>
                <label className="block text-xs text-neutral-400 mb-1.5">
                  Profile Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded bg-[#222] border border-white/15 text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-400 mb-2">
                  Choose Avatar
                </label>
                <div className="flex gap-3">
                  {AVATAR_PRESETS.map((url) => (
                    <button
                      type="button"
                      key={url}
                      onClick={() => setAvatarUrl(url)}
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 ${
                        avatarUrl === url ? "border-[#E50914]" : "border-transparent"
                      }`}
                    >
                      <img src={url} alt="Avatar" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-neutral-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isKids}
                  onChange={(e) => setIsKids(e.target.checked)}
                  className="w-4 h-4 accent-[#E50914]"
                />
                Kids Profile (restricts mature titles)
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded bg-white/10 hover:bg-white/20 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#E50914] hover:bg-[#f40612] text-sm font-semibold"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
