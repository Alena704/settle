"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type LogoutButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode };

export function LogoutButton({ className, children = "Выйти", ...buttonProps }: LogoutButtonProps) {
  const [error, setError] = useState("");
  const [isReady, setIsReady] = useState(false);
  const router = useRouter();

  useEffect(() => setIsReady(true), []);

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
      <button {...buttonProps} className={className} type="button" onClick={logout} disabled={!isReady || buttonProps.disabled}>{children}</button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}
