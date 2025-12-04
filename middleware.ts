import { NextResponse, type NextRequest } from "next/server";

export function middleware(_request: NextRequest) {
  // Firebase Auth se maneja del lado del cliente con AuthProvider
  // El middleware solo filtra assets estáticos
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
