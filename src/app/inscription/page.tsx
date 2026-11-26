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
    if (!supabase) return setMessage("Configurez d’abord les clés Supabase dans .env.local.");
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signUp({ email, password });
    setBusy(false);
    setMessage(error ? error.message : "Compte créé. Vérifiez votre boîte e-mail si la confirmation est activée, puis connectez-vous.");
  }

  return <main className="auth-wrap"><div className="auth-card">
    <Link href="/" className="back">← Accueil</Link>
    <div className="brand"><span className="brand-mark">N</span> NextBusiness</div>
    <h1>Créer votre compte</h1><p className="muted">Commencez par créer votre accès personnel.</p>
    <form onSubmit={submit}>
      <label>Adresse e-mail</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@entreprise.com" />
      <label>Mot de passe</label><input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="8 caractères minimum" />
      <button className="button primary full" disabled={busy}>{busy ? "Création..." : "Créer mon compte"}</button>
    </form>
    {message && <p className="notice">{message}</p>}
    <p className="muted small">Vous avez déjà un compte ? <Link href="/connexion">Se connecter</Link></p>
  </div></main>;
}
