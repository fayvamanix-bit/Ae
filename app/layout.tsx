import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShopManager — Gérez votre boutique, contrôlez vos pertes",
  description:
    "Vente, stock, finance, sécurité anti-pertes et pilotage multi-boutiques pour commerçants.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
