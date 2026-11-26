"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Company = {
  id: string;
  name: string;
  business_type: string | null;
  currency: string;
};

export default function Entreprise() {
  const [company, setCompany] = useState<Company | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState("Commerce de détail");
  const [currency, setCurrency] = useState("CDF");
  const [message, setMessage] = useState("Chargement...");
  const [busy, setBusy] = useState(false);

  const router = useRouter();

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.push("/connexion");
      return;
    }

    const { data, error } = await supabase
      .from("company_members")
      .select("companies(id,name,business_type,currency)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (error) {
      setMessage(error.message);
      return;
    }

    const c = data?.companies as unknown as Company | null;

    if (c) {
      setCompany(c);
      setMessage("");
    } else {
      setMessage("Créez votre espace professionnel pour commencer.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createCompany(e: FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      setMessage("Veuillez saisir le nom de votre entreprise.");
      return;
    }

    setBusy(true);
    setMessage("");

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setBusy(false);
      router.push("/connexion");
      return;
    }

    // Création via la fonction sécurisée Supabase
    const { data: companyId, error: createError } =
      await supabase.rpc("create_company", {
        p_name: name.trim(),
        p_business_type: type,
        p_currency: currency
      });

    if (createError || !companyId) {
      setMessage(createError?.message ?? "Création impossible.");
      setBusy(false);
      return;
    }

    // Récupération de l'entreprise créée
    const { data: created, error: fetchError } = await supabase
      .from("companies")
      .select("id,name,business_type,currency")
      .eq("id", companyId)
      .single();

    setBusy(false);

    if (fetchError || !created) {
      setMessage(
        "Entreprise créée, mais impossible de charger ses informations : " +
        (fetchError?.message ?? "")
      );
      return;
    }

    setCompany(created);
    setMessage("");
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push("/");
  }

  return (
    <main className="dashboard">
      <nav className="nav">
        <Link href="/" className="brand">
          <span className="brand-mark">N</span>
          NextBusiness
        </Link>

        <button className="text-button" onClick={logout}>
          Déconnexion
        </button>
      </nav>

      <section className="panel">
        <div className="eyebrow">VOTRE ESPACE PROFESSIONNEL</div>

        {company ? (
          <>
            <h1>Bienvenue chez {company.name}</h1>

            <p className="muted">
              Votre espace professionnel est créé.
            </p>

            <div className="stats">
              <div>
                <span>Entreprise</span>
                <b>{company.name}</b>
              </div>

              <div>
                <span>Activité</span>
                <b>{company.business_type ?? "Non précisée"}</b>
              </div>

              <div>
                <span>Devise principale</span>
                <b>{company.currency}</b>
              </div>
            </div>

            <div className="coming">
              <b>Bienvenue sur NextBusiness</b>
              <p>
                Votre espace de gestion commerciale est prêt
                à accueillir les prochains modules.
              </p>
            </div>
          </>
        ) : (
          <>
            <h1>Configurez votre entreprise</h1>

            <p className="muted">
              Renseignez les informations de votre activité.
            </p>

            <form onSubmit={createCompany}>
              <label>Nom de l'entreprise</label>

              <input
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ex. Boutique Espoir"
              />

              <label>Type d'activité</label>

              <select
                value={type}
                onChange={e => setType(e.target.value)}
              >
                <option>Commerce de détail</option>
                <option>Alimentation</option>
                <option>Vêtements et chaussures</option>
                <option>Cosmétiques</option>
                <option>Électronique</option>
                <option>Quincaillerie</option>
                <option>Commerce de gros</option>
                <option>Autre</option>
              </select>

              <label>Devise principale</label>

              <select
                value={currency}
                onChange={e => setCurrency(e.target.value)}
              >
                <option value="CDF">Franc congolais (CDF)</option>
                <option value="USD">Dollar américain (USD)</option>
              </select>

              <button
                className="button primary"
                disabled={busy}
              >
                {busy ? "Création..." : "Créer mon espace entreprise"}
              </button>
            </form>
          </>
        )}

        {message && <p className="notice">{message}</p>}
      </section>
    </main>
  );
}
