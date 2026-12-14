"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth } from "./config";
import { useRouter, usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import Image from "next/image";
import splashLogo from "@/public/logo-splash.png";

interface AuthContextType {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Effect 1: Auth listener - only runs once on mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/register");
  // Dev-only tools (app/dev/*) work signed out.
  const isDevPage = process.env.NODE_ENV !== "production" && pathname.startsWith("/dev/");

  // Effect 2: Navigation - runs when auth state or pathname changes
  useEffect(() => {
    if (loading) return; // Wait for auth to initialize

    if (!user && !isAuthPage && !isDevPage) {
      router.push("/login");
    } else if (user && isAuthPage) {
      router.push("/");
    }
  }, [user, loading, isAuthPage, isDevPage, router]);

  // Never render the app without a session (nor the login to a signed-in user):
  // until auth resolves, and while the redirect above is on its way, show a
  // splash instead of the page.
  const blocked = !isDevPage && (loading || (isAuthPage ? !!user : !user));

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {blocked ? <AuthSplash /> : children}
    </AuthContext.Provider>
  );
}

/**
 * Continues the iOS launch image (scripts/build-splash.mjs): the logo has the same
 * size and is exactly centered, so only the spinner seems to appear. Installed on
 * iOS, dvh leaves out the status bar and would center it higher: lvh is the full screen.
 */
function AuthSplash() {
  return (
    <div
      className="relative flex min-h-dvh items-center justify-center [@media(display-mode:standalone)]:min-h-lvh"
      role="status"
      aria-live="polite"
    >
      <Image
        src={splashLogo}
        alt="PitStop"
        width={146}
        height={104}
        priority
        className="h-auto w-[146px] mix-blend-multiply"
      />
      <Loader2
        className="absolute top-[calc(50%+84px)] size-7 animate-spin text-primary"
        aria-hidden
      />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}

export const useAuth = () => useContext(AuthContext);
