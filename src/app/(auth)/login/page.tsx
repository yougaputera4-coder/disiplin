"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth-shell";
import { GoogleButton } from "@/components/google-button";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    if (!email || !password) return toast.error("Enter your email and password.");
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to continue your streak.">
      <form onSubmit={onSubmit} className="space-y-3">
        <input name="email" type="email" required autoComplete="email" placeholder="Email" className="input" />
        <input name="password" type="password" required autoComplete="current-password" placeholder="Password" className="input" />
        <button disabled={loading} className="btn btn-primary w-full">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />} Log in
        </button>
      </form>
      <div className="my-4 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
      <GoogleButton />
      <div className="mt-5 flex justify-between text-sm text-muted">
        <Link href="/forgot-password" className="hover:text-fg">Forgot password?</Link>
        <Link href="/register" className="hover:text-fg">Create account</Link>
      </div>
    </AuthShell>
  );
}
