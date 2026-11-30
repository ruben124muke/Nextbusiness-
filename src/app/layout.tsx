import type { Metadata } from "next";
import "./globals.css";
import AppNavigation from "@/components/AppNavigation";

export const metadata: Metadata = {
  title: "NextBusiness",
  description: "La gestion intelligente de votre entreprise.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>
        <AppNavigation>
          {children}
        </AppNavigation>
      </body>
    </html>
  );
}
