"use client";

import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { auth } from "@/lib/firebase/config";
import { Button } from "@/components/ui/button";

// Popup instead of redirect: the app isn't served from the Firebase authDomain,
// and redirect sign-in breaks on Safari/iOS (partitioned storage), PWA included.
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

/** Errors the user caused on purpose (closed the popup): no message. */
const SILENT_ERRORS = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

const ERROR_MESSAGES: Record<string, string> = {
  "auth/popup-blocked":
    "El navegador bloqueó la ventana de Google. Habilitá los popups e intentá de nuevo",
  "auth/account-exists-with-different-credential":
    "Ya existe una cuenta con este email. Iniciá sesión con tu contraseña",
  "auth/unauthorized-domain": "Este dominio no está autorizado para iniciar sesión con Google",
  "auth/network-request-failed": "Error de conexión. Intentá de nuevo",
};

interface GoogleSignInButtonProps {
  disabled?: boolean;
  /** Called with a message to show, or null to clear a previous error. */
  onError: (message: string | null) => void;
  onLoadingChange?: (loading: boolean) => void;
}

export function GoogleSignInButton({ disabled, onError, onLoadingChange }: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const setBusy = (busy: boolean) => {
    setLoading(busy);
    onLoadingChange?.(busy);
  };

  const handleClick = async () => {
    setBusy(true);
    onError(null);
    try {
      await signInWithPopup(auth, provider);
      router.push("/");
    } catch (error: unknown) {
      const code = (error as { code?: string }).code ?? "";
      if (!SILENT_ERRORS.has(code)) {
        onError(ERROR_MESSAGES[code] ?? "Error al iniciar sesión con Google");
      }
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="w-full tiny:h-11"
      disabled={disabled || loading}
      onClick={handleClick}
    >
      <GoogleIcon />
      {loading ? "Conectando..." : "Continuar con Google"}
    </Button>
  );
}

/** Horizontal rule with a centered "o" between sign-in options. */
export function AuthDivider() {
  return (
    <div className="my-6 flex items-center gap-3 short:my-4 text-sm text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      o
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
