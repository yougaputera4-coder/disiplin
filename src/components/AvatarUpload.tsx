"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

export function AvatarUpload({ userId, currentUrl }: { userId: string; currentUrl?: string | null }) {
  const [url, setUrl] = useState(currentUrl ?? null);
  const [loading, setLoading] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast.error("Maksimal 2MB");
    if (!file.type.startsWith("image/")) return toast.error("File harus gambar");

    setLoading(true);
    const supabase = createClient();
    const ext = file.name.split(".").pop();
    const path = `${userId}/avatar.${ext}`;

    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) { setLoading(false); return toast.error(error.message); }

    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const publicUrl = `${data.publicUrl}?t=${Date.now()}`; // supaya tidak ke-cache

    const { error: dbError } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", userId);
    setLoading(false);
    if (dbError) return toast.error(dbError.message);

    setUrl(publicUrl);
    toast.success("Foto profil diperbarui");
  }

  return (
    <div className="flex items-center gap-4">
      {url
        ? <img src={url} alt="Foto profil" className="h-16 w-16 rounded-full object-cover" />
        : <div className="h-16 w-16 rounded-full bg-gray-300" />}
      <label className="btn cursor-pointer">
        {loading ? "Mengunggah..." : "Ganti foto"}
        <input type="file" accept="image/*" onChange={onChange} className="hidden" disabled={loading} />
      </label>
    </div>
  );
}