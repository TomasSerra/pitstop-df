/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/calendar", destination: "/historial", permanent: true },
      { source: "/collections", destination: "/configuracion", permanent: true },
      { source: "/configuracion/wishlist", destination: "/wishlist", permanent: true },
      { source: "/mi-auto/wishlist", destination: "/wishlist", permanent: true },
      { source: "/profile", destination: "/configuracion", permanent: true },
      // Documents are a section of the 3D home; "Mi auto" settings became "Configuración".
      { source: "/mi-auto/documentacion", destination: "/?s=documentacion", permanent: true },
      { source: "/mi-auto/:path*", destination: "/configuracion/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
