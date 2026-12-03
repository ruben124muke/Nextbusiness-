"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Inscription() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();

    if (!supabase) {
      setMessage("Le service d'inscription est momentanément indisponible.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const siteUrl = (
        process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
      ).replace(/\/+$/, "");

      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${siteUrl}/connexion`,
        },
      });

      if (error) {
        setMessage(error.message);
      } else {
        setMessage(
          "Votre compte a été créé. Consultez votre boîte e-mail et cliquez sur le lien de confirmation. Vous serez ensuite redirigé vers la connexion NextBusiness."
        );
      }
    } catch {
      setMessage("Une erreur est survenue. Veuillez réessayer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <Link href="/" className="back">
          ← Accueil
        </Link>

        <div className="brand">
          <span className="brand-mark">N</span> NextBusiness
        </div>

        <h1>Créer votre compte</h1>
        <p className="muted">
          Commencez par créer votre accès personnel.
        </p>

        <form onSubmit={submit}>
          <label>Adresse e-mail</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@entreprise.com"
          />

          <label>Mot de passe</label>
          <input
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="8 caractères minimum"
          />

          <button className="button primary full" disabled={busy}>
            {busy ? "Création..." : "Créer mon compte"}
          </button>
        </form>

        {message && <p className="notice">{message}</p>}

        <p className="muted small">
          Vous avez déjà un compte ?{" "}
          <Link href="/connexion">Se connecter</Link>
        </p>
      </div>
    </main>
  );
}
