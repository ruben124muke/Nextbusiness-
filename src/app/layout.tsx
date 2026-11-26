import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NextBusiness",
  description: "La gestion intelligente de votre entreprise."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
