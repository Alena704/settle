"use client";

import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type LogoutButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode };

export function LogoutButton({ className, children = "Выйти", ...buttonProps }: LogoutButtonProps) {
  const [error, setError] = useState("");
  const router = useRouter();

  async function logout() {
    setError("");
    const { error: signOutError } = await createClient().auth.signOut();
    if (signOutError) {
      setError("Не удалось выйти. Попробуйте ещё раз.");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <span>
      <button {...buttonProps} className={className} type="button" onClick={logout}>{children}</button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}
