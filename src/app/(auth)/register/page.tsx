"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth-shell";
import { GoogleButton } from "@/components/google-button";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name")).trim();
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    if (name.length < 1 || name.length > 40) return toast.error("Name must be 1–40 characters.");
    if (password.length < 8) return toast.error("Password must be at least 8 characters.");
    setLoading(true);
    const { data, error } = await createClient().auth.signUp({
      email, password,
      options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/auth/callback` },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    if (data.session) { router.replace("/dashboard"); router.refresh(); }
    else toast.success("Check your email to confirm your account.");
  }

  return (
    <AuthShell title="Create your account" subtitle="Start earning XP today.">
      <form onSubmit={onSubmit} className="space-y-3">
        <input name="name" required maxLength={40} placeholder="Display name" className="input" />
        <input name="email" type="email" required autoComplete="email" placeholder="Email" className="input" />
        <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Password (min. 8 chars)" className="input" />
        <button disabled={loading} className="btn btn-primary w-full">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />} Sign up
        </button>
      </form>
      <div className="my-4 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
      <GoogleButton />
      <p className="mt-5 text-center text-sm text-muted">Already have an account? <Link href="/login" className="text-fg hover:underline">Log in</Link></p>
    </AuthShell>
  );
}
