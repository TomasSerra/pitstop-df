import type { ReactNode } from "react";
import { authViewport } from "@/lib/auth-theme";

export const viewport = authViewport;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return children;
}
