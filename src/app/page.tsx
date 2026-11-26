"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  return (
    <main className="page">
      <nav className="nav">
        <div className="brand"><span className="brand-mark">N</span> NextBusiness</div>
        <div className="nav-actions">
          {email ? <span className="muted">{email}</span> : <Link href="/connexion">Se connecter</Link>}
        </div>
      </nav>
      <section className="hero">
        <div className="eyebrow">GESTION • PERFORMANCE • CROISSANCE</div>
        <h1>Pilotez votre entreprise<br /><span>en toute simplicité.</span></h1>
        <p>Ventes, stocks et finances réunis dans un seul espace de gestion.</p>
        <div className="actions">
          <Link className="button primary" href={email ? "/entreprise" : "/inscription"}>Commencer</Link>
          <Link className="button secondary" href="/connexion">J’ai déjà un compte</Link>
        </div>
        <div className="feature-grid">
          <article><b>Ventes</b><span>Suivez vos opérations commerciales.</span></article>
          <article><b>Stocks</b><span>Gardez le contrôle de vos produits.</span></article>
          <article><b>Finances</b><span>Comprenez vos recettes et dépenses.</span></article>
        </div>
      </section>
      <footer>© {new Date().getFullYear()} NextBusiness — Votre entreprise, mieux pilotée.</footer>
    </main>
  );
}
