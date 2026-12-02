"use client";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

// Works only after enabling the Google provider in Supabase (see README).
export function GoogleButton() {
  async function go() {
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
    if (error) toast.error(error.message);
  }
  return (
    <button type="button" onClick={go} className="btn w-full">Continue with Google</button>
  );
}
