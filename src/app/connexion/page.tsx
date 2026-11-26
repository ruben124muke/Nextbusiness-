"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Connexion() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return setMessage("Configurez d’abord les clés Supabase dans .env.local.");
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMessage(error.message);
    else router.push("/entreprise");
  }

  return <main className="auth-wrap"><div className="auth-card">
    <Link href="/" className="back">← Accueil</Link>
    <div className="brand"><span className="brand-mark">N</span> NextBusiness</div>
    <h1>Bienvenue</h1><p className="muted">Connectez-vous à votre espace.</p>
    <form onSubmit={submit}>
      <label>Adresse e-mail</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@entreprise.com" />
      <label>Mot de passe</label><input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Votre mot de passe" />
      <button className="button primary full" disabled={busy}>{busy ? "Connexion..." : "Se connecter"}</button>
    </form>
    {message && <p className="notice">{message}</p>}
    <p className="muted small">Pas encore de compte ? <Link href="/inscription">Créer un compte</Link></p>
  </div></main>;
}
