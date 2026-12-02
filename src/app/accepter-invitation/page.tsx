"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AccepterInvitation() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("Vérification de votre invitation...");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      const { data } = await supabase.auth.getSession();

      if (!active) return;

      if (data.session) {
        setReady(true);
        setMessage("Votre invitation est validée. Choisissez votre mot de passe.");
      } else {
        setMessage(
          "Invitation non détectée. Vérifiez que vous avez ouvert le lien reçu par e-mail."
        );
      }
    }

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      checkSession();
    });

    checkSession();

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    if (password !== confirmation) {
      setMessage("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setBusy(true);

    const { error } = await supabase.auth.updateUser({ password });

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Mot de passe défini. Votre accès est activé.");
    router.replace("/dashboard");
  }

  return (
    <main style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      padding: "20px",
      background: "#f5f7fb",
    }}>
      <section style={{
        width: "100%",
        maxWidth: "430px",
        padding: "30px",
        background: "white",
        borderRadius: "15px",
        border: "1px solid #e5eaf2",
      }}>
        <div style={{ color: "#2563ff", fontWeight: 800, fontSize: "20px" }}>
          NextBusiness
        </div>
        <h1 style={{ fontSize: "24px", marginBottom: "10px" }}>
          Activer mon accès
        </h1>
        <p style={{ color: "#64748b", fontSize: "13px" }}>{message}</p>

        {ready && (
          <form onSubmit={submit}>
            <label style={{ display: "block", margin: "15px 0 7px", fontSize: "13px" }}>
              Nouveau mot de passe
            </label>
            <input
              type="password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: "100%", padding: "12px", border: "1px solid #dce3ef", borderRadius: "8px" }}
            />

            <label style={{ display: "block", margin: "15px 0 7px", fontSize: "13px" }}>
              Confirmer le mot de passe
            </label>
            <input
              type="password"
              minLength={8}
              required
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              style={{ width: "100%", padding: "12px", border: "1px solid #dce3ef", borderRadius: "8px" }}
            />

            <button
              disabled={busy}
              style={{ width: "100%", marginTop: "20px", padding: "13px", background: "#2563ff", color: "white", border: 0, borderRadius: "8px", fontWeight: 700 }}
            >
              {busy ? "Activation..." : "Activer mon compte"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
