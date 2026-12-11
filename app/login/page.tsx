"use client";

import type React from "react";

import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase/config";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth-shell"
import { AuthDivider, GoogleSignInButton } from "@/components/auth/google-sign-in-button"
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.push("/");
    } catch (error: unknown) {
      const firebaseError = error as { code?: string; message?: string };
      // Mapear errores de Firebase a mensajes en español
      const errorMessages: Record<string, string> = {
        "auth/user-not-found": "Usuario no encontrado",
        "auth/wrong-password": "Contraseña incorrecta",
        "auth/invalid-email": "Email inválido",
        "auth/invalid-credential": "Credenciales inválidas",
        "auth/too-many-requests": "Demasiados intentos. Intenta más tarde",
      };
      setError(
        errorMessages[firebaseError.code || ""] ||
          firebaseError.message ||
          "Error al iniciar sesión"
      );
      setIsLoading(false);
    }
  };

  return (
    <AuthShell>
      <Card className="glass-strong short:gap-4">
          <CardHeader className="short:gap-1.5">
            <CardTitle className="text-2xl">Iniciar Sesión</CardTitle>
            <CardDescription>
              Ingresa con Google o con tu email
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GoogleSignInButton
              disabled={isLoading}
              onError={setError}
              onLoadingChange={setGoogleLoading}
            />
            <AuthDivider />
            <form onSubmit={handleLogin}>
              <div className="flex flex-col gap-6 short:gap-4">
                <div className="grid gap-2 short:gap-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    className="tiny:h-11"
                    id="email"
                    type="email"
                    placeholder="tu@email.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="grid gap-2 short:gap-1.5">
                  <Label htmlFor="password">Contraseña</Label>
                  <Input
                    className="tiny:h-11"
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" size="lg" className="w-full tiny:h-11" disabled={isLoading || googleLoading}>
                  {isLoading ? "Iniciando sesión..." : "Iniciar Sesión"}
                </Button>
              </div>
              <div className="mt-4 text-center text-sm short:mt-3">
                ¿No tienes cuenta?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Regístrate
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
    </AuthShell>
  );
}
