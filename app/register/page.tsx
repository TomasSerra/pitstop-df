"use client"

import type React from "react"

import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth"
import { auth } from "@/lib/firebase/config"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthShell } from "@/components/auth-shell"
import { AuthDivider, GoogleSignInButton } from "@/components/auth/google-sign-in-button"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function RegisterPage() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [repeatPassword, setRepeatPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const router = useRouter()

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    if (password !== repeatPassword) {
      setError("Las contraseñas no coinciden")
      setIsLoading(false)
      return
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password)

      // Guardar el nombre en el perfil del usuario
      await updateProfile(userCredential.user, {
        displayName: name,
      })

      router.push("/")
    } catch (error: unknown) {
      const firebaseError = error as { code?: string; message?: string }
      // Mapear errores de Firebase a mensajes en español
      const errorMessages: Record<string, string> = {
        "auth/email-already-in-use": "Este email ya está registrado",
        "auth/invalid-email": "Email inválido",
        "auth/weak-password": "La contraseña debe tener al menos 6 caracteres",
        "auth/operation-not-allowed": "Operación no permitida",
      }
      setError(errorMessages[firebaseError.code || ""] || firebaseError.message || "Error al crear la cuenta")
      setIsLoading(false)
    }
  }

  return (
    <AuthShell>
      <Card className="glass-strong short:gap-4">
          <CardHeader className="short:gap-1.5">
            <CardTitle className="text-2xl">Crear Cuenta</CardTitle>
            <CardDescription>Regístrate con Google o con tus datos</CardDescription>
          </CardHeader>
          <CardContent>
            <GoogleSignInButton
              disabled={isLoading}
              onError={setError}
              onLoadingChange={setGoogleLoading}
            />
            <AuthDivider />
            <form onSubmit={handleSignUp}>
              <div className="flex flex-col gap-6 short:gap-4">
                <div className="grid gap-2 short:gap-1.5">
                  <Label htmlFor="name">Nombre</Label>
                  <Input
                    className="tiny:h-11"
                    id="name"
                    type="text"
                    placeholder="Tu nombre"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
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
                <div className="grid gap-2 short:gap-1.5">
                  <Label htmlFor="repeat-password">Repetir Contraseña</Label>
                  <Input
                    className="tiny:h-11"
                    id="repeat-password"
                    type="password"
                    required
                    value={repeatPassword}
                    onChange={(e) => setRepeatPassword(e.target.value)}
                  />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" size="lg" className="w-full tiny:h-11" disabled={isLoading || googleLoading}>
                  {isLoading ? "Creando cuenta..." : "Crear Cuenta"}
                </Button>
              </div>
              <div className="mt-4 text-center text-sm short:mt-3">
                ¿Ya tienes cuenta?{" "}
                <Link href="/login" className="font-semibold text-primary underline-offset-2 hover:underline">
                  Inicia Sesión
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
    </AuthShell>
  )
}
