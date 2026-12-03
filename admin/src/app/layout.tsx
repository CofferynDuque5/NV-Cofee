import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NV Coffe Admin",
  description: "Sistema de administración para cafeterías: POS, inventario, recetas, caja y más.",
  icons: { icon: "/isotipo.svg" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2b1a12" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
